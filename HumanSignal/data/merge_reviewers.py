#!/usr/bin/env python3
"""Join two independent Criterion annotation-workbench exports and compute Cohen's kappa."""
from __future__ import annotations

import argparse
import base64
import csv
import hashlib
import json
from pathlib import Path
from typing import Any

LABELS = ("Spam", "Benign", "Unsure")
REQUIRED = {"row_index", "source_group", "language", "label", "reasons", "comment_text_base64"}


def load_export(path: Path) -> dict[tuple[str, str, str], dict[str, str]]:
    with path.open("r", encoding="utf-8-sig", newline="") as handle:
        reader = csv.DictReader(handle)
        if not reader.fieldnames or not REQUIRED.issubset(reader.fieldnames):
            raise ValueError(f"{path} is not a Criterion workbench export.")
        result = {}
        for row in reader:
            if row["label"] not in LABELS:
                raise ValueError(f"Unexpected label in {path}: {row['label']!r}")
            try:
                decoded = base64.b64decode(row["comment_text_base64"], validate=True)
                decoded.decode("utf-8")
            except (ValueError, UnicodeDecodeError) as error:
                raise ValueError(f"Invalid comment text in {path}.") from error
            digest = hashlib.sha256(decoded).hexdigest()
            key = (row["row_index"], row["source_group"], digest)
            if key in result:
                raise ValueError(f"Duplicate annotation row in {path}.")
            result[key] = row
        return result


def load_expected_queue_keys(queue_path: Path) -> set[tuple[str, str, str]]:
    """Build the exact workbench key set from the canonical queue file."""
    expected: set[tuple[str, str, str]] = set()
    with queue_path.open("r", encoding="utf-8-sig", newline="") as handle:
        reader = csv.DictReader(handle)
        required = {"source_group", "content"}
        if not reader.fieldnames or not required.issubset(reader.fieldnames):
            raise ValueError("Canonical queue requires source_group and content columns.")
        for row_index, row in enumerate(reader, start=1):
            text = row["content"]
            group = row["source_group"].strip()
            if not text.strip() or not group:
                raise ValueError("Canonical queue contains an empty item.")
            digest = hashlib.sha256(text.encode("utf-8")).hexdigest()
            expected.add((str(row_index), group, digest))
    if not expected:
        raise ValueError("Canonical queue is empty.")
    return expected


def cohen_kappa(left: list[str], right: list[str]) -> float:
    if not left or len(left) != len(right):
        raise ValueError("Reviewer lists must have the same non-zero length.")
    n = len(left)
    observed = sum(a == b for a, b in zip(left, right)) / n
    left_counts = {label: left.count(label) for label in LABELS}
    right_counts = {label: right.count(label) for label in LABELS}
    expected = sum(left_counts[label] * right_counts[label] for label in LABELS) / (n * n)
    if expected == 1:
        return 1.0 if observed == 1 else 0.0
    return (observed - expected) / (1 - expected)


def merge_exports(\n    first_path: Path,\n    second_path: Path,\n    *,\n    queue_path: Path | None = None,\n) -> tuple[list[dict[str, Any]], dict[str, Any]]:
    first = load_export(first_path)
    second = load_export(second_path)
    if not first or first.keys() != second.keys():
        raise ValueError("Reviewer exports must contain exactly the same non-empty item set.")
    if queue_path is not None:
        expected = load_expected_queue_keys(queue_path)
        if first.keys() != expected or second.keys() != expected:
            raise ValueError("Reviewer exports must cover the complete queue with exactly one label per item.")
    merged = []
    left_labels = []
    right_labels = []
    for key in sorted(first, key=lambda value: (int(value[0]), value[1], value[2])):
        a, b = first[key], second[key]
        left_labels.append(a["label"])
        right_labels.append(b["label"])
        merged.append({
            "row_index": a["row_index"],
            "source_group": a["source_group"],
            "reviewer_a_label": a["label"],
            "reviewer_b_label": b["label"],
            "agreement": a["label"] == b["label"],
            "needs_adjudication": a["label"] != b["label"],
            "reviewer_a_reasons": a["reasons"],
            "reviewer_b_reasons": b["reasons"],
            "comment_text_base64": a["comment_text_base64"],
        })
    agreements = sum(a == b for a, b in zip(left_labels, right_labels))
    summary = {
        "items": len(merged),
        "agreements": agreements,
        "disagreements": len(merged) - agreements,
        "observed_agreement": agreements / len(merged),
        "cohen_kappa_three_labels": cohen_kappa(left_labels, right_labels),
        "adjudication_required": len(merged) - agreements,
    }
    return merged, summary


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--reviewer-a", type=Path, required=True)
    parser.add_argument("--reviewer-b", type=Path, required=True)
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--queue", type=Path, default=Path(__file__).with_name("review_queue.csv"))
    args = parser.parse_args()
    rows, summary = merge_exports(args.reviewer_a, args.reviewer_b, queue_path=args.queue)
    with args.output.open("w", encoding="utf-8", newline="") as handle:
        writer = csv.DictWriter(handle, fieldnames=list(rows[0]), lineterminator="\n")
        writer.writeheader()
        writer.writerows(rows)
    print(json.dumps(summary, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
