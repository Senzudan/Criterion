import base64
import csv
import json
import tempfile
import unittest
from pathlib import Path

from build_dataset import build, clean_content, contains_queue_safety_exclusion, fnv1a, reviewed_record, select_review_queue
from evaluate_predictions import evaluate, metrics
from merge_reviewers import cohen_kappa, merge_exports
from prepare_adjudication_queue import prepare_queue
from apply_adjudication import apply_adjudication
from validate_dataset import validate
from validate_ai_annotations import validate as validate_ai_annotations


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

    def test_merge_accepts_self_promotion_reason_code(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            queue = root / "queue.csv"
            first = root / "a.csv"
            second = root / "b.csv"
            encoded = base64.b64encode("same comment".encode()).decode()
            header = ["row_index", "source_group", "language", "label", "reasons", "comment_text_base64"]
            with queue.open("w", encoding="utf-8", newline="") as handle:
                writer = csv.writer(handle)
                writer.writerow(["item_id", "source_group", "language", "content"])
                writer.writerow(["review-001", "Psy", "en", "same comment"])
            for path, label in ((first, "Spam"), (second, "Spam")):
                with path.open("w", encoding="utf-8", newline="") as handle:
                    writer = csv.writer(handle)
                    writer.writerow(header)
                    writer.writerow(["1", "Psy", "en", label, "self_promotion", encoded])
            merged, summary = merge_exports(first, second, queue_path=queue)
            self.assertEqual(len(merged), 1)
            self.assertEqual(summary["agreements"], 1)
            self.assertFalse(summary["reviewer_independence_verified"])

    def test_merge_rejects_safety_excluded_queue_content(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            queue = root / "queue.csv"
            first = root / "a.csv"
            second = root / "b.csv"
            encoded = base64.b64encode("Adult-only promotion".encode()).decode()
            header = ["row_index", "source_group", "language", "label", "reasons", "comment_text_base64"]
            with queue.open("w", encoding="utf-8", newline="") as handle:
                writer = csv.writer(handle)
                writer.writerow(["item_id", "source_group", "language", "content"])
                writer.writerow(["review-001", "Psy", "en", "Adult-only promotion"])
            for path in (first, second):
                with path.open("w", encoding="utf-8", newline="") as handle:
                    writer = csv.writer(handle)
                    writer.writerow(header)
                    writer.writerow(["1", "Psy", "en", "Unsure", "language_uncertain", encoded])
            with self.assertRaisesRegex(ValueError, "safety-excluded"):
                merge_exports(first, second, queue_path=queue)

    def test_merge_rejects_missing_reason_codes(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            queue = root / "queue.csv"
            first = root / "a.csv"
            second = root / "b.csv"
            encoded = base64.b64encode("same comment".encode()).decode()
            header = ["row_index", "source_group", "language", "label", "reasons", "comment_text_base64"]
            with queue.open("w", encoding="utf-8", newline="") as handle:
                writer = csv.writer(handle)
                writer.writerow(["item_id", "source_group", "language", "content"])
                writer.writerow(["review-001", "Psy", "en", "same comment"])
            for path in (first, second):
                with path.open("w", encoding="utf-8", newline="") as handle:
                    writer = csv.writer(handle)
                    writer.writerow(header)
                    writer.writerow(["1", "Psy", "en", "Benign", "", encoded])
            with self.assertRaisesRegex(ValueError, "at least one reason"):
                merge_exports(first, second, queue_path=queue)

    def test_merge_exports_marks_disagreement_for_adjudication(self):
        with tempfile.TemporaryDirectory() as folder:
            first = Path(folder) / "a.csv"
            second = Path(folder) / "b.csv"
            queue = Path(folder) / "queue.csv"
            text = base64.b64encode("same comment".encode()).decode()
            header = ["row_index","source_group","language","label","reasons","comment_text_base64"]
            with queue.open("w", encoding="utf-8", newline="") as handle:
                writer = csv.writer(handle)
                writer.writerow(["item_id", "source_group", "language", "content"])
                writer.writerow(["review-001", "Psy", "en", "same comment"])
            for path, label in ((first,"Spam"),(second,"Benign")):
                with path.open("w",encoding="utf-8",newline="") as handle:
                    writer = csv.writer(handle)
                    writer.writerow(header)
                    writer.writerow(["1","Psy","en",label,"ordinary_discussion",text])
            merged, summary = merge_exports(first, second, queue_path=queue)
            self.assertEqual(len(merged), 1)
            self.assertTrue(merged[0]["needs_adjudication"])
            self.assertEqual(summary["adjudication_required"], 1)

 
    def test_prepare_adjudication_queue_contains_only_disagreements(self):
        with tempfile.TemporaryDirectory() as folder:
            merged = Path(folder) / "merged.csv"
            queue = Path(folder) / "queue.csv"
            text_a = base64.b64encode("one disputed item".encode()).decode()
            text_b = base64.b64encode("one agreed item".encode()).decode()
            header = [
                "row_index", "source_group", "reviewer_a_label", "reviewer_b_label",
                "needs_adjudication", "comment_text_base64"
            ]
            with merged.open("w", encoding="utf-8", newline="") as handle:
                writer = csv.writer(handle)
                writer.writerow(header)
                writer.writerow(["1", "Psy", "Spam", "Benign", "True", text_a])
                writer.writerow(["2", "Psy", "Benign", "Benign", "False", text_b])
            self.assertEqual(prepare_queue(merged, queue), 1)
            with queue.open("r", encoding="utf-8", newline="") as handle:
                rows = list(csv.DictReader(handle))
            self.assertEqual(len(rows), 1)
            self.assertEqual(rows[0]["text"], "one disputed item")

    def test_apply_adjudication_requires_exact_disagreement_set(self):
        with tempfile.TemporaryDirectory() as folder:
            merged = Path(folder) / "merged.csv"
            export = Path(folder) / "adjudicator.csv"
            output = Path(folder) / "final.csv"
            encoded = base64.b64encode("disputed item".encode()).decode()
            with merged.open("w", encoding="utf-8", newline="") as handle:
                writer = csv.writer(handle)
                writer.writerow([
                    "row_index", "source_group", "reviewer_a_label",
                    "reviewer_b_label", "needs_adjudication",
                    "reviewer_a_reasons", "reviewer_b_reasons",
                    "comment_text_base64"
                ])
                writer.writerow(["7", "Psy", "Spam", "Benign", "True", "", "", encoded])
            with export.open("w", encoding="utf-8", newline="") as handle:
                writer = csv.writer(handle)
                writer.writerow([
                    "row_index", "source_group", "language", "label",
                    "reasons", "comment_text_base64"
                ])
                writer.writerow(["1", "Psy", "en", "Unsure", "language_uncertain", encoded])
            summary = apply_adjudication(merged, export, output)
            self.assertEqual(summary["adjudicated_items"], 1)
            with output.open("r", encoding="utf-8", newline="") as handle:
                rows = list(csv.DictReader(handle))
            self.assertEqual(rows[0]["final_label"], "Unsure")
            self.assertEqual(rows[0]["reviewer_a_label"], "Spam")
            self.assertEqual(rows[0]["reviewer_b_label"], "Benign")

 
    def test_evaluator_excludes_safety_withheld_rows(self):
        records = [
            {"id":"safe","evaluation_role":"test","review_label":"Spam",
             "source_group":"VideoA","scoring_eligible":True},
            {"id":"withheld","evaluation_role":"test","review_label":"Spam",
             "source_group":"VideoA","scoring_eligible":False},
        ]
        result = evaluate(records, {"safe":"Spam"}, "test")
        self.assertEqual(result["overall"]["n"], 1)
        with self.assertRaisesRegex(ValueError, "extra"):
            evaluate(records, {"safe":"Spam","withheld":"Spam"}, "test")

    def test_builder_generates_a_small_repeatable_fixture(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            source = root / "source"
            output = root / "output"
            source.mkdir()
            headers = [
                "row_id", "comment_id", "video", "split", "content",
                "label_original", "review", "corrected"
            ]
            train_rows = []
            for video in ("Psy", "KatyPerry"):
                for label in ("0", "1"):
                    for index in range(30):
                        train_rows.append({
                            "row_id": f"{video}:{label}{index:02d}",
                            "comment_id": "not-copied",
                            "video": video,
                            "split": "train",
                            "content": "A synthetic review queue example.",
                            "label_original": label,
                            "review": "",
                            "corrected": "false",
                        })
            validation_rows = [{
                "row_id":"Shakira:001","comment_id":"not-copied",
                "video":"Shakira","split":"dev","content":"Synthetic reviewed example.",
                "label_original":"1","review":"scam","corrected":"false",
            }]
            test_rows = [{
                "row_id":"LMFAO:001","comment_id":"not-copied",
                "video":"LMFAO","split":"test","content":"A benign synthetic example.",
                "label_original":"0","review":"not_spam","corrected":"false",
            }]
            for filename, rows in (
                ("train.csv", train_rows),
                ("validation.csv", validation_rows),
                ("test.csv", test_rows),
            ):
                with (source / filename).open("w", encoding="utf-8", newline="") as handle:
                    writer = csv.DictWriter(handle, fieldnames=headers)
                    writer.writeheader()
                    writer.writerows(rows)

            result = build(source, output)
            self.assertEqual(result["source_rows"], 122)
            self.assertEqual(result["reviewed_rows"], 2)
            self.assertEqual(result["queue_rows"], 120)
            manifest = json.loads((output / "manifest.json").read_text(encoding="utf-8"))
            self.assertEqual(manifest["audit_method"]["reviewer_count"], 1)
            self.assertEqual(manifest["scoring"]["eligible_rows"], 2)
            built = [
                json.loads(line)
                for line in (output / "reviewed_comments.jsonl").read_text(encoding="utf-8").splitlines()
            ]
            self.assertEqual([row["review_label"] for row in built], ["Spam", "Benign"])
            self.assertTrue(all(row["scoring_eligible"] for row in built))
            self.assertFalse(any("comment_id" in row for row in built))

    def test_committed_dataset_and_queue_validate(self):
        summary = validate(Path(__file__).parent)
        self.assertEqual(summary["reviewed_rows"], 866)
        self.assertEqual(summary["queue_rows"], 120)
        self.assertEqual(summary["excluded_rows"], 3)
        self.assertEqual(summary["scoring_eligible_rows"], 863)

    def test_ai_provisional_annotations_cover_the_exact_queue(self):
        summary = validate_ai_annotations(Path(__file__).parent)
        self.assertEqual(summary["queue_rows"], 120)
        self.assertEqual(summary["annotation_rows"], 120)
        self.assertEqual(summary["label_counts"], {"Benign": 63, "Spam": 40, "Unsure": 17})
        self.assertEqual(summary["independent_reviewers"], 0)
        self.assertFalse(summary["ground_truth"])

    def test_ai_annotation_validator_rejects_stale_text_hashes(self):
        source_dir = Path(__file__).parent
        with tempfile.TemporaryDirectory() as folder:
            target = Path(folder)
            (target / "review_queue.csv").write_bytes((source_dir / "review_queue.csv").read_bytes())
            payload = json.loads((source_dir / "ai_annotations.json").read_text(encoding="utf-8"))
            payload["records"][0]["content_sha256"] = "0" * 64
            (target / "ai_annotations.json").write_text(json.dumps(payload), encoding="utf-8")
            with self.assertRaisesRegex(ValueError, "text hash mismatch"):
                validate_ai_annotations(target)


    def test_queue_safety_screen_withholds_ineligible_content(self):
        self.assertTrue(contains_queue_safety_exclusion("Adult-only promotion"))
        self.assertTrue(contains_queue_safety_exclusion("This comment promotes tazzing"))
        self.assertFalse(contains_queue_safety_exclusion("I love this song and its soundtrack"))

    def test_reviewer_merge_rejects_matching_but_incomplete_exports(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            queue = root / "queue.csv"
            first = root / "a.csv"
            second = root / "b.csv"
            with queue.open("w", encoding="utf-8", newline="") as handle:
                writer = csv.writer(handle)
                writer.writerow(["item_id", "source_group", "language", "content"])
                writer.writerow(["review-001", "Psy", "en", "first comment"])
                writer.writerow(["review-002", "Psy", "en", "second comment"])
            encoded = base64.b64encode("first comment".encode()).decode()
            header = ["row_index", "source_group", "language", "label", "reasons", "comment_text_base64"]
            for path in (first, second):
                with path.open("w", encoding="utf-8", newline="") as handle:
                    writer = csv.writer(handle)
                    writer.writerow(header)
                    writer.writerow(["1", "Psy", "en", "Benign", "ordinary_discussion", encoded])
            with self.assertRaisesRegex(ValueError, "complete queue"):
                merge_exports(first, second, queue_path=queue)


    def test_queue_screen_withholds_adult_and_sensitive_personal_disclosures(self):
        self.assertTrue(contains_queue_safety_exclusion("Adult-only promotion"))
        self.assertTrue(contains_queue_safety_exclusion("I am bisexual and I am promoting a channel"))
        self.assertTrue(contains_queue_safety_exclusion("I am homeless and asking strangers for help"))
        self.assertFalse(contains_queue_safety_exclusion("I love this song and its soundtrack"))

    def test_queue_screen_withholds_dangerous_prank_challenges(self):
        self.assertTrue(
            contains_queue_safety_exclusion(
                "A prank involving pouring a bucket of ice water over strangers"
            )
        )
        self.assertTrue(contains_queue_safety_exclusion("A comment about whiping someone from the face of earth"))

    def test_merge_rejects_partial_exports_when_queue_argument_is_omitted(self):
        queue_path = Path(__file__).with_name("review_queue.csv")
        with queue_path.open("r", encoding="utf-8-sig", newline="") as handle:
            first_queue_row = next(csv.DictReader(handle))
        encoded = base64.b64encode(first_queue_row["content"].encode()).decode()
        with tempfile.TemporaryDirectory() as folder:
            first = Path(folder) / "a.csv"
            second = Path(folder) / "b.csv"
            header = ["row_index", "source_group", "language", "label", "reasons", "comment_text_base64"]
            for path in (first, second):
                with path.open("w", encoding="utf-8", newline="") as handle:
                    writer = csv.writer(handle)
                    writer.writerow(header)
                    writer.writerow(["1", first_queue_row["source_group"], "en", "Benign", "ordinary_discussion", encoded])
            with self.assertRaisesRegex(ValueError, "complete queue"):
                merge_exports(first, second)


if __name__ == "__main__":
    unittest.main()
