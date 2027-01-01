#!/usr/bin/env python3
"""Validate provisional AI annotations against the exact, privacy-minimised queue."""
from __future__ import annotations

import csv
import hashlib
import json
import re
from collections import Counter
from pathlib import Path
from typing import Any

HERE = Path(__file__).parent
LABELS = {"Spam", "Benign", "Unsure"}
CONFIDENCE_BANDS = {"high", "medium", "low"}
REASON_CODES = {
    "repeated_copy",
    "self_promotion",
    "financial_solicitation",
    "off_platform_contact",
    "impersonation",
    "engagement_bait",
    "emoji_reaction",
    "meme_or_community_phrase",
    "ordinary_discussion",
    "useful_link",
    "legitimate_promotion",
    "language_uncertain",
    "other",
}

SPAM_REASONS = {
    "self_promotion", "financial_solicitation", "off_platform_contact",
    "engagement_bait", "repeated_copy", "impersonation",
}
BENIGN_REASONS = {
    "ordinary_discussion", "useful_link", "legitimate_promotion",
    "emoji_reaction", "meme_or_community_phrase",
}
UNSURE_REASONS = {"language_uncertain", "financial_solicitation", "other"}
RECORD_FIELDS = {
    "item_id",
    "source_group",
    "language",
    "content_sha256",
    "label",
    "reason_codes",
    "confidence_band",
    "rationale",
    "self_review",
}
SELF_REVIEW_FIELDS = {"method", "status", "outcome", "note"}
RATIONALE_URL = re.compile(r"(?:https?://|www\.)|[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}", re.IGNORECASE)


def validate(data_dir: Path = HERE) -> dict[str, Any]:
    queue_path = data_dir / "review_queue.csv"
    annotation_path = data_dir / "ai_annotations.json"
    queue_bytes = queue_path.read_bytes()
    queue_hash = hashlib.sha256(queue_bytes).hexdigest()
    queue_rows: dict[str, tuple[str, str, str]] = {}
    queue_order: list[str] = []

    with queue_path.open("r", encoding="utf-8-sig", newline="") as handle:
        reader = csv.DictReader(handle)
        required = {"item_id", "source_group", "language", "content"}
        if not reader.fieldnames or set(reader.fieldnames) != required:
            raise ValueError("Canonical queue schema changed.")
        for row in reader:
            item_id = row["item_id"].strip()
            group = row["source_group"].strip()
            language = row["language"].strip().lower()
            content = row["content"]
            if not item_id or not group or not language or not content.strip():
                raise ValueError("Canonical queue contains an incomplete row.")
            if item_id in queue_rows:
                raise ValueError("Canonical queue contains duplicate item IDs.")
            queue_order.append(item_id)
            queue_rows[item_id] = (
                group,
                language,
                hashlib.sha256(content.encode("utf-8")).hexdigest(),
            )

    payload = json.loads(annotation_path.read_text(encoding="utf-8"))
    if payload.get("schema_version") != 1:
        raise ValueError("Unsupported annotation schema version.")
    if payload.get("label_policy_version") != "criterion-provisional-comment-spam-v1":
        raise ValueError("Annotation label-policy version is missing or unsupported.")
    if payload.get("prompt_version") != "criterion-ai-label-review-v1":
        raise ValueError("Annotation prompt version is missing or unsupported.")
    protocol_file = payload.get("protocol_file")
    if protocol_file != "AI_REVIEW_PROTOCOL.md" or not (data_dir / protocol_file).is_file():
        raise ValueError("Versioned AI review protocol is missing.")
    if payload.get("queue_file") != "review_queue.csv":
        raise ValueError("Annotations are not linked to the canonical queue.")
    if payload.get("queue_version") != "safety-screen-v3":
        raise ValueError("Annotation queue version does not match the safety-reviewed queue.")
    if payload.get("source_queue_sha256") != queue_hash:
        raise ValueError("Annotation file was created for a different queue revision.")

    provenance = payload.get("provenance", {})
    required_provenance = {
        "annotator_type": "ai_single_model",
        "reviewer_count": 1,
        "independent_reviewers": 0,
        "independent_annotation": False,
        "human_reviewed": False,
        "ground_truth": False,
        "calibrated_confidence": False,
    }
    for key, expected in required_provenance.items():
        if provenance.get(key) != expected:
            raise ValueError(f"Invalid annotation provenance field: {key}.")
    if "same-model" not in str(provenance.get("second_pass", "")):
        raise ValueError("The self-review method must be disclosed as same-model.")

    records = payload.get("records")
    if not isinstance(records, list) or len(records) != len(queue_rows):
        raise ValueError("Annotations must cover the entire canonical queue.")
    if payload.get("record_count") != len(queue_rows):
        raise ValueError("Annotation record_count does not match the queue.")
    if payload.get("contains_comment_text") is not False:
        raise ValueError("AI annotation file must not duplicate comment text.")

    seen: set[str] = set()
    record_order: list[str] = []
    observed_counts: Counter[str] = Counter()
    confidence_counts: Counter[str] = Counter()
    reason_counts: Counter[str] = Counter()
    source_group_counts: dict[str, Counter[str]] = {}
    for record in records:
        if not isinstance(record, dict) or set(record) != RECORD_FIELDS:
            raise ValueError("Annotation record schema contains unexpected or missing fields.")
        item_id = record["item_id"]
        if item_id in seen or item_id not in queue_rows:
            raise ValueError("Annotation IDs must exactly match unique queue IDs.")
        seen.add(item_id)
        record_order.append(item_id)

        group, language, digest = queue_rows[item_id]
        if record["source_group"] != group or record["language"] != language:
            raise ValueError(f"Annotation source metadata mismatch for {item_id}.")
        if record["content_sha256"] != digest:
            raise ValueError(f"Annotation text hash mismatch for {item_id}.")
        if record["label"] not in LABELS:
            raise ValueError(f"Unsupported label for {item_id}.")
        if record["confidence_band"] not in CONFIDENCE_BANDS:
            raise ValueError(f"Unsupported confidence band for {item_id}.")
        reasons = record["reason_codes"]
        if (
            not isinstance(reasons, list)
            or not reasons
            or any(reason not in REASON_CODES for reason in reasons)
            or len(set(reasons)) != len(reasons)
        ):
            raise ValueError(f"Invalid reason codes for {item_id}.")
        if record["label"] == "Spam" and not set(reasons).intersection(SPAM_REASONS):
            raise ValueError(f"Spam label has no spam-related reason for {item_id}.")
        if record["label"] == "Benign" and not set(reasons).intersection(BENIGN_REASONS):
            raise ValueError(f"Benign label has no non-spam reason for {item_id}.")
        if record["label"] == "Unsure" and not set(reasons).intersection(UNSURE_REASONS):
            raise ValueError(f"Unsure label has no uncertainty reason for {item_id}.")
        for reason in reasons:
            reason_counts[reason] += 1
        confidence_counts[record["confidence_band"]] += 1
        source_group_counts.setdefault(group, Counter())[record["label"]] += 1
        rationale = record["rationale"]
        if not isinstance(rationale, str) or not rationale.strip() or len(rationale) > 280:
            raise ValueError(f"Invalid rationale for {item_id}.")
        if RATIONALE_URL.search(rationale):
            raise ValueError(f"Rationale contains an external identifier for {item_id}.")

        review = record["self_review"]
        if not isinstance(review, dict) or set(review) != SELF_REVIEW_FIELDS:
            raise ValueError(f"Self-review schema mismatch for {item_id}.")
        if review.get("method") != "same_model_adversarial_false_positive_check":
            raise ValueError(f"Self-review method mismatch for {item_id}.")
        if (
            review.get("status") != "completed"
            or not isinstance(review.get("note"), str)
            or not review["note"].strip()
            or len(review["note"]) > 300
        ):
            raise ValueError(f"Self-review is incomplete for {item_id}.")
        expected_outcome = "retained_unsure" if record["label"] == "Unsure" else "confirmed"
        if review.get("outcome") != expected_outcome:
            raise ValueError(f"Self-review outcome does not match label for {item_id}.")

        observed_counts[record["label"]] += 1

    if seen != set(queue_rows):
        raise ValueError("Some canonical queue items have no annotation.")
    if record_order != queue_order:
        raise ValueError("Annotation records must preserve canonical queue order.")
    expected_counts = dict(sorted(observed_counts.items()))
    expected_confidence_counts = dict(sorted(confidence_counts.items()))
    expected_reason_counts = dict(sorted(reason_counts.items()))
    expected_group_counts = {
        group: dict(sorted(label_counts.items()))
        for group, label_counts in sorted(source_group_counts.items())
    }
    if payload.get("counts") != expected_counts:
        raise ValueError("Annotation label counts do not match the records.")
    if payload.get("confidence_band_counts") != expected_confidence_counts:
        raise ValueError("Annotation confidence-band counts do not match the records.")
    if payload.get("reason_counts") != expected_reason_counts:
        raise ValueError("Annotation reason counts do not match the records.")
    if payload.get("label_counts_by_source_group") != expected_group_counts:
        raise ValueError("Annotation source-group counts do not match the records.")

    return {
        "queue_rows": len(queue_rows),
        "annotation_rows": len(records),
        "label_counts": expected_counts,
        "confidence_band_counts": expected_confidence_counts,
        "reason_counts": expected_reason_counts,
        "label_counts_by_source_group": expected_group_counts,
        "queue_sha256": queue_hash,
        "annotations_sha256": hashlib.sha256(annotation_path.read_bytes()).hexdigest(),
        "independent_reviewers": provenance["independent_reviewers"],
        "ground_truth": provenance["ground_truth"],
    }


if __name__ == "__main__":
    print(json.dumps(validate(), indent=2))
