import csv

from train_classifier import metric_counts, metadata_features, read_rows


def test_metadata_features_keep_emoji_as_a_feature():
    rows = metadata_features(["Great work 😊😂", "First"])
    assert rows[0]["emoji_count"] == 2.0
    assert rows[0]["emoji_share"] > 0.0
    assert rows[1]["emoji_count"] == 0.0


def test_read_rows_accepts_expected_labels_and_skips_unsure(tmp_path):
    path = tmp_path / "labels.csv"
    with path.open("w", newline="", encoding="utf-8") as handle:
        writer = csv.DictWriter(handle, fieldnames=["ID", "video_name", "Comment text", "Final label"])
        writer.writeheader()
        writer.writerow({"ID": "1", "video_name": "video-a", "Comment text": "A spam comment", "Final label": "Spam"})
        writer.writerow({"ID": "2", "video_name": "video-b", "Comment text": "A normal emoji 😊", "Final label": "Benign"})
        writer.writerow({"ID": "3", "video_name": "video-c", "Comment text": "Not sure", "Final label": "Unsure"})

    rows = read_rows(path)
    assert len(rows) == 2
    assert {row["label"] for row in rows} == {"0", "1"}
    assert rows[1]["text"] == "A normal emoji 😊"
    assert rows[0]["video_id"] == "video-a"


def test_metric_counts_are_well_defined():
    import numpy as np

    tp, fp, fn, tn = metric_counts(
        np.asarray([1, 0, 1, 0]),
        np.asarray([1, 1, 0, 0]),
    )
    assert (tp, fp, fn, tn) == (1, 1, 1, 1)


def test_read_rows_accepts_workbench_base64_text_and_source_group(tmp_path):
    import base64

    path = tmp_path / "workbench.csv"
    original = "A finance discussion 😊, with a comma"
    encoded = base64.b64encode(original.encode("utf-8")).decode("ascii")
    with path.open("w", newline="", encoding="utf-8") as handle:
        writer = csv.DictWriter(handle, fieldnames=["row_index", "source_group", "language", "label", "reasons", "comment_text_base64"])
        writer.writeheader()
        writer.writerow({
            "row_index": "1",
            "source_group": "video-a",
            "language": "en",
            "label": "Benign",
            "reasons": "emoji_reaction",
            "comment_text_base64": encoded,
        })
    rows = read_rows(path)
    assert len(rows) == 1
    assert rows[0]["video_id"] == "video-a"
    assert rows[0]["text"] == original


def test_metadata_features_observe_link_free_campaign_cues():
    row = metadata_features(["Buy SPX85K token now and join my WһatsApp group"])[0]
    assert row["ticker_like"] == 1.0
    assert row["financial_campaign_cue"] == 1.0
    assert row["contact_campaign_cue"] == 1.0


def test_emoji_bearing_metadata_is_not_a_spam_label():
    rows = metadata_features(["Great work 😊😂", "First"])
    assert rows[0]["emoji_count"] == 2.0
    assert rows[1]["emoji_count"] == 0.0

