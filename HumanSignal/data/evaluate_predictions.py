#!/usr/bin/env python3
"""Score a prediction CSV against the reviewed labels for one frozen video split."""
from __future__ import annotations

import argparse
import csv
import json
from collections import defaultdict
from pathlib import Path
from typing import Any

HERE = Path(__file__).parent
BINARY = {"Spam", "Benign"}


def metrics(gold: list[str], predicted: list[str]) -> dict[str, Any]:
    if len(gold) != len(predicted) or not gold:
        raise ValueError("Gold and predictions must have the same non-zero length.")
    tp = sum(g == "Spam" and p == "Spam" for g, p in zip(gold, predicted))
    fp = sum(g == "Benign" and p == "Spam" for g, p in zip(gold, predicted))
    tn = sum(g == "Benign" and p == "Benign" for g, p in zip(gold, predicted))
    fn = sum(g == "Spam" and p == "Benign" for g, p in zip(gold, predicted))
    precision = tp / (tp + fp) if tp + fp else 0.0
    recall = tp / (tp + fn) if tp + fn else 0.0
    f1 = 2 * precision * recall / (precision + recall) if precision + recall else 0.0
    fpr = fp / (fp + tn) if fp + tn else 0.0
    return {
        "n": len(gold), "tp": tp, "fp": fp, "tn": tn, "fn": fn,
        "precision": precision, "recall": recall, "f1": f1,
        "false_positive_rate": fpr,
    }


def evaluate(records: list[dict[str, Any]], predictions: dict[str, str], split: str) -> dict[str, Any]:
    role = {"validation": "validation", "test": "test"}.get(split)
    if role is None:
        raise ValueError("Only frozen validation or test can be scored.")
    gold_rows = [
        row for row in records
        if row["evaluation_role"] == role and row["review_label"] in BINARY and row.get("scoring_eligible", True) is True
    ]
    if not gold_rows:
        raise ValueError("No reviewed binary labels exist in this split.")
    expected_ids = {row["id"] for row in gold_rows}
    if set(predictions) != expected_ids:
        missing = len(expected_ids - set(predictions))
        extra = len(set(predictions) - expected_ids)
        raise ValueError(f"Prediction IDs do not match split (missing={missing}, extra={extra}).")
    if any(value not in BINARY for value in predictions.values()):
        raise ValueError("Predictions must be Spam or Benign; do not force-label Unsure.")

    gold = [row["review_label"] for row in gold_rows]
    guesses = [predictions[row["id"]] for row in gold_rows]
    grouped: dict[str, tuple[list[str], list[str]]] = {}
    for row, guess in zip(gold_rows, guesses):
        group = row["source_group"]
        if group not in grouped:
            grouped[group] = ([], [])
        grouped[group][0].append(row["review_label"])
        grouped[group][1].append(guess)
    return {
        "split": split,
        "label_source": "single-reviewer policy audit; not independent ground truth",
        "overall": metrics(gold, guesses),
        "by_source_group": {
            key: metrics(values[0], values[1])
            for key, values in sorted(grouped.items())
        },
    }


def load_predictions(path: Path) -> dict[str, str]:
    with path.open("r", encoding="utf-8-sig", newline="") as handle:
        reader = csv.DictReader(handle)
        if not reader.fieldnames or not {"id", "prediction"}.issubset(reader.fieldnames):
            raise ValueError("Prediction CSV requires id and prediction columns.")
        result: dict[str, str] = {}
        for row in reader:
            identifier = row["id"].strip()
            if not identifier or identifier in result:
                raise ValueError("Prediction IDs must be non-empty and unique.")
            result[identifier] = row["prediction"].strip()
        return result


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--split", choices=("validation", "test"), required=True)
    parser.add_argument("--predictions", type=Path, required=True)
    parser.add_argument("--data-dir", type=Path, default=HERE)
    args = parser.parse_args()
    records = [
        json.loads(line)
        for line in (args.data_dir / "reviewed_comments.jsonl").read_text(encoding="utf-8").splitlines()
        if line.strip()
    ]
    print(json.dumps(evaluate(records, load_predictions(args.predictions), args.split), indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
