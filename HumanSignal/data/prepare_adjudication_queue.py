#!/usr/bin/env python3
"""Create a text-only queue for third-person adjudication of reviewer disagreements."""
from __future__ import annotations

import argparse
import base64
import csv
import hashlib
from pathlib import Path

REQUIRED = {
    "row_index", "source_group", "reviewer_a_label", "reviewer_b_label",
    "needs_adjudication", "comment_text_base64",
}


def prepare_queue(merged_path: Path, output_path: Path) -> int:
    with merged_path.open("r", encoding="utf-8-sig", newline="") as handle:
        reader = csv.DictReader(handle)
        if not reader.fieldnames or not REQUIRED.issubset(reader.fieldnames):
            raise ValueError("Merged reviewer file is missing required columns.")
        rows = list(reader)

    disagreements = [row for row in rows if row["needs_adjudication"].strip().lower() == "true"]
    if not disagreements:
        raise ValueError("There are no reviewer disagreements to adjudicate.")

    seen: set[tuple[str, str]] = set()
    output_rows = []
    for index, row in enumerate(disagreements, start=1):
        try:
            text = base64.b64decode(row["comment_text_base64"], validate=True)
            text.decode("utf-8")
        except (ValueError, UnicodeDecodeError) as error:
            raise ValueError("Merged reviewer file contains invalid comment text.") from error
        key = (
            row["source_group"],
            hashlib.sha256(text).hexdigest(),
        )
        if key in seen:
            raise ValueError("Duplicate text within a source group cannot be safely adjudicated.")
        seen.add(key)
        output_rows.append((f"adjudicate-{index:03d}", row["source_group"], "en", text.decode("utf-8")))

    output_path.parent.mkdir(parents=True, exist_ok=True)
    with output_path.open("w", encoding="utf-8", newline="") as handle:
        writer = csv.writer(handle, quoting=csv.QUOTE_ALL, lineterminator="\r\n")
        writer.writerow(["item_id", "source_group", "language", "text"])
        writer.writerows(output_rows)
    return len(output_rows)


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--merged", type=Path, required=True)
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    count = prepare_queue(args.merged, args.output)
    print(f"Prepared {count} disagreement(s) for independent adjudication.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
