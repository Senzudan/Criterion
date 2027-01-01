import base64
import csv
import tempfile
import unittest
from pathlib import Path

from build_dataset import clean_content, fnv1a, reviewed_record, select_review_queue
from evaluate_predictions import evaluate, metrics
from merge_reviewers import cohen_kappa, merge_exports
from validate_dataset import validate


class DataPipelineTests(unittest.TestCase):
    def test_cleaning_keeps_host_only_and_removes_direct_identifiers(self):
        raw = (
            '<a href="https://example.org/account/path?q=1">visit this page</a> '
            'and see https://example.net/private/page?token=hidden; '
            'contact demo@example.org @somehandle 12345678901'
        )
        cleaned, flags = clean_content(raw)
        self.assertIn("visit this page", cleaned)
        self.assertIn("URL_DOMAIN=example.org", cleaned)
        self.assertNotIn("/account/path", cleaned)
        self.assertNotIn("?q=1", cleaned)
        self.assertIn("URL_DOMAIN=example.net", cleaned)
        self.assertNotIn("/private/page", cleaned)
        self.assertNotIn("token=hidden", cleaned)
        self.assertIn("[EMAIL]", cleaned)
        self.assertIn("@USER", cleaned)
        self.assertIn("[PHONE]", cleaned)
        self.assertEqual(set(flags), {"url_path_removed", "email", "handle", "phone"})

    def test_cleaning_withholds_a_safety_filtered_record(self):
        cleaned, flags = clean_content("suicidal")
        self.assertEqual(cleaned, "[CONTENT_WITHHELD]")
        self.assertEqual(flags, ["content_withheld_safety_filter"])

    def test_reviewed_record_keeps_original_and_review_labels_separate(self):
        row = {
            "row_id": "Psy:007",
            "video": "Psy",
            "split": "dev",
            "content": "A normal comment 😊",
            "label_original": "1",
            "review": "not_spam",
            "corrected": "true",
        }
        result = reviewed_record(row)
        self.assertEqual(result["original_label"], "Spam")
        self.assertEqual(result["review_label"], "Benign")
        self.assertEqual(result["evaluation_role"], "validation")
        self.assertEqual(result["reviewer_count"], 1)
        self.assertTrue(result["scoring_eligible"])

    def test_queue_sampling_is_stable_and_balanced_by_video_and_source_label(self):
        rows = []
        for video in ("Psy", "KatyPerry"):
            for label in ("0", "1"):
                for index in range(31):
                    rows.append({
                        "row_id": f"{video}:{label}{index:02d}",
                        "video": video,
                        "split": "train",
                        "label_original": label,
                        "review": "",
                        "content": "A short review candidate.",
                    })
        first = select_review_queue(rows)
        second = select_review_queue(rows)
        self.assertEqual([row["row_id"] for row in first], [row["row_id"] for row in second])
        self.assertEqual(len(first), 120)
        self.assertEqual(len({row["row_id"] for row in first}), 120)

    def test_hash_is_stable(self):
        self.assertEqual(fnv1a("criterion"), fnv1a("criterion"))

    def test_metrics_count_false_positives_separately(self):
        result = metrics(["Spam", "Spam", "Benign", "Benign"], ["Spam", "Benign", "Spam", "Benign"])
        self.assertEqual((result["tp"], result["fp"], result["tn"], result["fn"]), (1, 1, 1, 1))
        self.assertEqual(result["false_positive_rate"], 0.5)
        self.assertEqual(result["f1"], 0.5)

    def test_evaluator_rejects_predictions_from_the_wrong_split(self):
        rows = [
            {"id":"a","evaluation_role":"test","review_label":"Spam","source_group":"VideoA"},
            {"id":"b","evaluation_role":"test","review_label":"Benign","source_group":"VideoA"},
        ]
        with self.assertRaisesRegex(ValueError, "do not match"):
            evaluate(rows, {"a":"Spam"}, "test")

    def test_kappa_is_one_for_perfect_agreement(self):
        self.assertEqual(cohen_kappa(["Spam","Benign","Unsure"], ["Spam","Benign","Unsure"]), 1.0)

    def test_merge_exports_marks_disagreement_for_adjudication(self):
        with tempfile.TemporaryDirectory() as folder:
            first = Path(folder) / "a.csv"
            second = Path(folder) / "b.csv"
            text = base64.b64encode("same comment".encode()).decode()
            header = ["row_index","source_group","language","label","reasons","comment_text_base64"]
            for path, label in ((first,"Spam"),(second,"Benign")):
                with path.open("w",encoding="utf-8",newline="") as handle:
                    writer = csv.writer(handle)
                    writer.writerow(header)
                    writer.writerow(["1","Psy","en",label,"ordinary_discussion",text])
            merged, summary = merge_exports(first, second)
            self.assertEqual(len(merged), 1)
            self.assertTrue(merged[0]["needs_adjudication"])
            self.assertEqual(summary["adjudication_required"], 1)

    def test_committed_dataset_and_queue_validate(self):
        summary = validate(Path(__file__).parent)
        self.assertEqual(summary["reviewed_rows"], 866)
        self.assertEqual(summary["queue_rows"], 120)
        self.assertEqual(summary["excluded_rows"], 3)


if __name__ == "__main__":
    unittest.main()
