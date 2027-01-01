#!/usr/bin/env python3
"""Validate Criterion's small, synthetic-only comment evaluation fixture."""
from __future__ import annotations
import json
import sys
from collections import Counter
from pathlib import Path
from typing import Any

MAX_DATASET_BYTES = 8 * 1024
MAX_RECORDS = 32
MAX_TEXT_LENGTH = 280
ALLOWED_LABELS = {"Spam", "Benign", "Unsure"}
RECORD_FIELDS = {"id", "label", "sourceGroup", "language", "scenario", "text"}


def _contains_emoji(text: str) -> bool:
    return any(
        0x1F000 <= ord(char) <= 0x1FAFF
        or 0x2600 <= ord(char) <= 0x27BF
        or 0x1F1E6 <= ord(char) <= 0x1F1FF
        for char in text
    )


def validate_dataset(raw: bytes) -> dict[str, Any]:
    if len(raw) > MAX_DATASET_BYTES:
        raise ValueError(f"dataset is {len(raw)} bytes; limit is {MAX_DATASET_BYTES}")
    try:
        payload = json.loads(raw.decode("utf-8"))
    except (UnicodeDecodeError, json.JSONDecodeError) as error:
        raise ValueError("dataset must be valid UTF-8 JSON") from error
    if not isinstance(payload, dict) or payload.get("schemaVersion") != 1:
        raise ValueError("unsupported dataset schema")
    if payload.get("syntheticOnly") is not True:
        raise ValueError("only explicitly synthetic fixtures may be committed")
    records = payload.get("records")
    if not isinstance(records, list) or not 1 <= len(records) <= MAX_RECORDS:
        raise ValueError(f"record count must be between 1 and {MAX_RECORDS}")

    identifiers: set[str] = set()
    labels: Counter[str] = Counter()
    benign_emoji = 0
    source_groups: set[str] = set()
    for index, record in enumerate(records):
        if not isinstance(record, dict) or set(record) != RECORD_FIELDS:
            raise ValueError(f"record {index} has missing or unexpected fields")
        identifier = record["id"]
        if not isinstance(identifier, str) or not identifier or identifier in identifiers:
            raise ValueError(f"record {index} has an empty or duplicate id")
        identifiers.add(identifier)
        label = record["label"]
        if label not in ALLOWED_LABELS:
            raise ValueError(f"record {index} has an unsupported label")
        labels[label] += 1
        for field in ("sourceGroup", "language", "scenario", "text"):
            value = record[field]
            if not isinstance(value, str) or not value.strip():
                raise ValueError(f"record {index} has an empty {field}")
        if len(record["text"]) > MAX_TEXT_LENGTH:
            raise ValueError(f"record {index} exceeds the text-length limit")
        source_groups.add(record["sourceGroup"])
        if label == "Benign" and _contains_emoji(record["text"]):
            benign_emoji += 1
    if labels["Spam"] < 8 or labels["Benign"] < 8 or labels["Unsure"] < 4:
        raise ValueError("fixture must retain spam, benign and unsure coverage")
    if benign_emoji < 5:
        raise ValueError("fixture needs at least five benign emoji-bearing examples")
    return {
        "bytes": len(raw), "records": len(records), "labels": dict(labels),
        "benignEmoji": benign_emoji, "sourceGroups": len(source_groups)
    }


def main() -> int:
    path = Path(__file__).with_name("compact_corpus.json")
    try:
        summary = validate_dataset(path.read_bytes())
    except (OSError, ValueError) as error:
        print(f"Dataset validation failed: {error}", file=sys.stderr)
        return 1
    print(
        "Compact synthetic corpus OK: "
        f"{summary['records']} rows, {summary['bytes']} bytes, "
        f"{summary['benignEmoji']} benign emoji-bearing rows."
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
