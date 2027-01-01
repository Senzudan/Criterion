#!/usr/bin/env python3
"""Validate Criterion's committed, privacy-minimised review dataset and queue."""
from __future__ import annotations

import csv
import json
import re
from collections import Counter
from pathlib import Path
from typing import Any

HERE = Path(__file__).parent
EXPECTED_ROWS = 866
EXPECTED_LABELS = {"Spam": 576, "Benign": 289, "Unsure": 1}
EXPECTED_ROLES = {"train_audit_flags_only": 11, "validation": 274, "test": 581}
FORBIDDEN_FIELDS = {"comment_id", "author", "author_name", "username", "channel_id", "email"}
FULL_URL = re.compile(r"\bhttps?://", re.IGNORECASE)
EMAIL = re.compile(r"[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}", re.IGNORECASE)


def load_jsonl(path: Path) -> list[dict[str, Any]]:
    rows = []
    with path.open("r", encoding="utf-8") as handle:
        for line_number, line in enumerate(handle, start=1):
            if not line.strip():
                continue
            try:
                row = json.loads(line)
            except json.JSONDecodeError as error:
                raise ValueError(f"Invalid JSONL at line {line_number}") from error
            if not isinstance(row, dict):
                raise ValueError(f"JSONL line {line_number} is not an object")
            rows.append(row)
    return rows


def validate(data_dir: Path = HERE) -> dict[str, Any]:
    manifest = json.loads((data_dir / "manifest.json").read_text(encoding="utf-8"))
    dataset_path = data_dir / "reviewed_comments.jsonl"
    queue_path = data_dir / "review_queue.csv"
    records = load_jsonl(dataset_path)
    identifiers = [row.get("id") for row in records]
    if len(records) != EXPECTED_ROWS or len(set(identifiers)) != len(identifiers):
        raise ValueError("Reviewed-row count or unique record IDs do not match the frozen dataset.")
    labels = Counter(row.get("review_label") for row in records)
    roles = Counter(row.get("evaluation_role") for row in records)
    if dict(labels) != EXPECTED_LABELS:
        raise ValueError(f"Unexpected review-label counts: {dict(labels)}")
    if dict(roles) != EXPECTED_ROLES:
        raise ValueError(f"Unexpected source split counts: {dict(roles)}")

    for row in records:
        if FORBIDDEN_FIELDS.intersection(key.lower() for key in row):
            raise ValueError("An identifying source field is present.")
        if row.get("reviewer_count") != 1:
            raise ValueError("Single-reviewer provenance marker is missing.")
        eligible = row.get("scoring_eligible")
        if not isinstance(eligible, bool):
            raise ValueError("Every row must have an explicit scoring_eligible flag.")
        if not eligible and (
            row.get("text") != "[CONTENT_WITHHELD]"
            or row.get("withheld_reason") != "safety_filter"
            or "content_withheld_safety_filter" not in row.get("text_redactions", [])
        ):
            raise ValueError("Withheld rows must not retain comment text.")
        if eligible and row.get("withheld_reason"):
            raise ValueError("Eligible rows cannot carry a withholding reason.")
        if row.get("review_label") not in {"Spam", "Benign", "Unsure"}:
            raise ValueError("Unknown review label.")
        if row.get("source_split") == "train" and row.get("evaluation_role") != "train_audit_flags_only":
            raise ValueError("Flagged training comments must not be treated as training data.")
        if row.get("source_split") == "dev" and row.get("evaluation_role") != "validation":
            raise ValueError("Validation grouping changed.")
        if row.get("source_split") == "test" and row.get("evaluation_role") != "test":
            raise ValueError("Test grouping changed.")
        text = row.get("text", "")
        if not isinstance(text, str) or not text or len(text) > 10_000:
            raise ValueError("Comment text is empty or exceeds the workbench limit.")
        if FULL_URL.search(text) or EMAIL.search(text):
            raise ValueError("A full URL or email address was not redacted.")

    validation_groups = {r["source_group"] for r in records if r["evaluation_role"] == "validation"}
    test_groups = {r["source_group"] for r in records if r["evaluation_role"] == "test"}
    if validation_groups.intersection(test_groups):
        raise ValueError("Validation and test source groups overlap.")

    with queue_path.open("r", encoding="utf-8-sig", newline="") as handle:
        reader = csv.DictReader(handle)
        required = {"item_id", "source_group", "language", "content"}
        if not reader.fieldnames or set(reader.fieldnames) != required:
            raise ValueError("Queue columns changed or a label column leaked into the queue.")
        queue = list(reader)
    if len(queue) != 120 or len({row["item_id"] for row in queue}) != 120:
        raise ValueError("Second-review queue must contain 120 unique items.")
    if any(not row["content"].strip() or not row["source_group"].strip() for row in queue):
        raise ValueError("Queue contains an empty comment or source group.")

    if dataset_path.stat().st_size > 500_000 or queue_path.stat().st_size > 32_768:
        raise ValueError("A data file exceeded its repository size budget.")
    if manifest.get("audit_method", {}).get("reviewer_count") != 1:
        raise ValueError("Manifest must disclose the single reviewer.")
    if manifest.get("counts", {}).get("review_labels") != EXPECTED_LABELS:
        raise ValueError("Manifest label counts do not match the dataset.")
    if manifest.get("annotation_queue", {}).get("labels_included") is not False:
        raise ValueError("Queue must not expose source labels.")
    excluded = [row for row in records if not row["scoring_eligible"]]
    if len(excluded) != manifest.get("audit_method", {}).get("safety_withheld_rows"):
        raise ValueError("Safety withholding count differs from manifest.")
    safety_patterns = (
        re.compile(r"\b(?:suicid(?:e|al)|self[- ]harm|kill myself|end my life|want to die|cut myself)\b", re.IGNORECASE),
        re.compile(r"\b(?:murder|kill you|shoot you|bomb|stab|torture|behead)\b", re.IGNORECASE),
        re.compile(r"\b(?:nigger|faggot|retard)\b", re.IGNORECASE),
    )
    if any(pattern.search(row["content"]) for row in queue for pattern in safety_patterns):
        raise ValueError("Review queue contains content excluded by the safety filter.")

    return {
        "reviewed_rows": len(records),
        "labels": dict(labels),
        "evaluation_roles": dict(roles),
        "queue_rows": len(queue),
        "reviewed_bytes": dataset_path.stat().st_size,
        "queue_bytes": queue_path.stat().st_size,
        "excluded_rows": len(excluded),
        "scoring_eligible_rows": len(records) - len(excluded),
    }


def main() -> int:
    print(json.dumps(validate(), indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
