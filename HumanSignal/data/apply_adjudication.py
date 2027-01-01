#!/usr/bin/env python3
"""Apply a third-person adjudication export to the exact disagreements in two reviewer exports."""
from __future__ import annotations

import argparse
import base64
import csv
import hashlib
import json
from pathlib import Path
from typing import Any

LABELS = {"Spam", "Benign", "Unsure"}
MERGED_REQUIRED = {
    "row_index", "source_group", "reviewer_a_label", "reviewer_b_label",
    "needs_adjudication", "comment_text_base64",
}
EXPORT_REQUIRED = {
    "row_index", "source_group", "language", "label", "reasons", "comment_text_base64",
}


def decode_text(value: str) -> bytes:
    try:
        raw = base64.b64decode(value, validate=True)
        raw.decode("utf-8")
    except (ValueError, UnicodeDecodeError) as error:
        raise ValueError("Invalid Base64/UTF-8 comment text in reviewer file.") from error
    return raw


def identity(source_group: str, text_bytes: bytes) -> tuple[str, str]:
    return source_group, hashlib.sha256(text_bytes).hexdigest()


def apply_adjudication(merged_path: Path, adjudication_path: Path, output_path: Path) -> dict[str, Any]:
    with merged_path.open("r", encoding="utf-8-sig", newline="") as handle:
        reader = csv.DictReader(handle)
        if not reader.fieldnames or not MERGED_REQUIRED.issubset(reader.fieldnames):
            raise ValueError("Merged first/second reviewer file has an invalid schema.")
        merged = list(reader)

    expected: dict[tuple[str, str], dict[str, str]] = {}
    for row in merged:
        if row["reviewer_a_label"] not in LABELS or row["reviewer_b_label"] not in LABELS:
            raise ValueError("An original reviewer label is invalid.")
        if row["needs_adjudication"].strip().lower() != "true":
            continue
        key = identity(row["source_group"], decode_text(row["comment_text_base64"]))
        if key in expected:
            raise ValueError("The merged file contains duplicate disagreement text.")
        expected[key] = row

    if not expected:
        raise ValueError("The merged reviewer file has no disagreements.")

    with adjudication_path.open("r", encoding="utf-8-sig", newline="") as handle:
        reader = csv.DictReader(handle)
        if not reader.fieldnames or not EXPORT_REQUIRED.issubset(reader.fieldnames):
            raise ValueError("Adjudication file is not a Criterion annotation export.")
        adjudicator_rows = list(reader)

    actual: dict[tuple[str, str], dict[str, str]] = {}
    for row in adjudicator_rows:
        if row["label"] not in LABELS:
            raise ValueError("Adjudicator label is not Spam, Benign or Unsure.")
        key = identity(row["source_group"], decode_text(row["comment_text_base64"]))
        if key in actual:
            raise ValueError("Adjudication export contains duplicate items.")
        actual[key] = row

    if actual.keys() != expected.keys():
        missing = len(expected.keys() - actual.keys())
        extra = len(actual.keys() - expected.keys())
        raise ValueError(f"Adjudication rows do not match the disagreement set (missing={missing}, extra={extra}).")

    output_rows = []
    counts = {label: 0 for label in sorted(LABELS)}
    for key in sorted(expected):
        original = expected[key]
        adjudicated = actual[key]
        decision = adjudicated["label"]
        counts[decision] += 1
        output_rows.append({
            "row_index": original["row_index"],
            "source_group": original["source_group"],
            "reviewer_a_label": original["reviewer_a_label"],
            "reviewer_b_label": original["reviewer_b_label"],
            "adjudicator_label": decision,
            "final_label": decision,
            "adjudication_reasons": adjudicated["reasons"],
            "comment_text_base64": original["comment_text_base64"],
        })

    output_path.parent.mkdir(parents=True, exist_ok=True)
    with output_path.open("w", encoding="utf-8", newline="") as handle:
        writer = csv.DictWriter(
            handle,
            fieldnames=list(output_rows[0]),
            quoting=csv.QUOTE_ALL,
            lineterminator="\r\n",
        )
        writer.writeheader()
        writer.writerows(output_rows)

    return {
        "adjudicated_items": len(output_rows),
        "final_label_counts": counts,
        "all_disagreements_resolved": True,
        "final_labels_are_adjudicator_decisions": True,
    }


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--merged", type=Path, required=True)
    parser.add_argument("--adjudicator", type=Path, required=True)
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    result = apply_adjudication(args.merged, args.adjudicator, args.output)
    print(json.dumps(result, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
