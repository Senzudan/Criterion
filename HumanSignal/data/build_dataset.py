#!/usr/bin/env python3
"""Build Criterion's compact, privacy-minimised review dataset from pinned CC BY 4.0 sources."""
from __future__ import annotations

import argparse
import csv
import html
import json
import re
import tempfile
import urllib.request
from collections import Counter
from pathlib import Path
from typing import Any
from urllib.parse import urlsplit

SOURCE_REPOSITORY = "PritRai75/yt-comment-spam"
SOURCE_COMMIT = "513b1aeab22b88fea57322de7a94b68b793deadd"
SOURCE_FILES = ("train.csv", "validation.csv", "test.csv")
RAW_BASE_URL = (
    f"https://raw.githubusercontent.com/{SOURCE_REPOSITORY}/"
    f"{SOURCE_COMMIT}/release/huggingface/data/"
)
REVIEW_TO_LABEL = {
    "scam": "Spam", "link": "Spam", "self_promotion": "Spam", "bulk": "Spam",
    "not_spam": "Benign", "unsure": "Unsure",
}
SAFETY_TEXT = re.compile(
    r"\b(?:sexy|sexual|sex|nude|porn|explicit|fuck(?:ing)?|shit|bitch|asshole)\b",
    re.IGNORECASE,
)
SAFETY_EXCLUSIONS = (
    re.compile(r"\b(?:suicid(?:e|al)|self[- ]harm|kill myself|end my life|want to die|cut myself)\b", re.IGNORECASE),
    re.compile(r"\b(?:murder|kill you|shoot you|bomb|stab|torture|behead)\b", re.IGNORECASE),
    re.compile(r"\b(?:nigger|faggot|retard)\b", re.IGNORECASE),
)

# The annotation queue is narrower than the historical audit corpus. Keep
# age-inappropriate or dangerous-stunt material out of the review workbench.
QUEUE_WITHHOLD_PATTERNS = (
    re.compile(
        r"\b(?:adult[- ]only|adult content|adult product|sexual(?:ly)? explicit|sex|sextoy|"
        r"nude|porn|explicit|penis|dick|cock|boobs?|b[o0]{2,}b+s?|tits|erection|orgasm|"
        r"enlargement|xxx|nuts|balls)\b",
        re.IGNORECASE,
    ),
    re.compile(r"\b(?:taz{1,2}(?:e|er|ed|ing)?|electrocut\w*)\b", re.IGNORECASE),
    re.compile(r"\b(?:shock|stun)\b.{0,30}\bmyself\b|\bmyself\b.{0,30}\b(?:shock|stun)\b", re.IGNORECASE),
    re.compile(
        r"\b(?:pour(?:ing)?|dump(?:ing)?|throw(?:ing)?)\b.{0,100}\b(?:bucket of )?(?:ice[- ]water|cold water)\b"
        r".{0,100}\b(?:people|strangers?|friends?|someone)\b",
        re.IGNORECASE,
    ),
    re.compile(
        r"\b(?:i am|i'm|im|i was|i've been)\b.{0,100}\b(?:homeless|alcoholic|addict(?:ion)?)\b",
        re.IGNORECASE,
    ),
    re.compile(
        r"\b(?:i am|i'm|im)\b.{0,30}\b(?:bisexual|gay|lesbian|transgender)\b",
        re.IGNORECASE,
    ),
    re.compile(r"\b(?:wipe|whipe|wiping|whiping)\b.{0,30}\bface of (?:the )?earth\b", re.IGNORECASE),
    re.compile(
        r"\b(?:win|winning|chance)\b.{0,120}\b(?:sell|market|resale)\b|"
        r"\b(?:sell|market|resale)\b.{0,120}\b(?:win|winning|chance)\b",
        re.IGNORECASE,
    ),
)


def contains_safety_exclusion(value: str) -> bool:
    plain = html.unescape(TAG.sub(" ", str(value or "")))
    return any(pattern.search(plain) for pattern in SAFETY_EXCLUSIONS)


def contains_queue_safety_exclusion(value: str) -> bool:
    """Return true when comment text must not enter the annotation workbench."""
    plain = html.unescape(TAG.sub(" ", str(value or "")))
    return contains_safety_exclusion(plain) or any(
        pattern.search(plain) for pattern in QUEUE_WITHHOLD_PATTERNS
    )

EMAIL = re.compile(r"[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}", re.IGNORECASE)
PHONE = re.compile(r"(?<!\w)\+?\d[\d().\s-]{7,}\d(?!\w)")
HANDLE = re.compile(r"@[a-z0-9_][a-z0-9_.-]{1,30}", re.IGNORECASE)
URL = re.compile(r"\b(?:https?://|www\.)[^\s<>()]+", re.IGNORECASE)
BARE_DOMAIN = re.compile(
    r"(?<![A-Z0-9_=/@])(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+"
    r"(?:com|net|org|edu|gov|io|co|info|biz|me|tv|ly|in|uk|ca|de|app|dev)"
    r"(?:/[^\s]*)?",
    re.IGNORECASE,
)
ANCHOR = re.compile(
    r"<a\b[^>]*href\s*=\s*(['\"])(.*?)\1[^>]*>(.*?)</a>",
    re.IGNORECASE | re.DOTALL,
)
TAG = re.compile(r"<[^>]*>")


def url_host(value: str) -> str:
    candidate = value if re.match(r"^https?://", value, re.IGNORECASE) else "https://" + value
    try:
        host = (urlsplit(candidate).hostname or "").lower()
    except ValueError:
        host = ""
    return host.removeprefix("www.") if re.fullmatch(r"[a-z0-9.-]+", host) else ""


def clean_content(raw: str) -> tuple[str, list[str]]:
    """Keep comment text while removing link paths and direct identifiers."""
    text = str(raw or "")
    if contains_safety_exclusion(text):
        return "[CONTENT_WITHHELD]", ["content_withheld_safety_filter"]
    redactions: set[str] = set()
    hosts: list[str] = []

    def placeholder(host: str) -> str:
        hosts.append(host)
        return f"__LINK_HOST_{len(hosts) - 1}__"

    def replace_anchor(match: re.Match[str]) -> str:
        host = url_host(html.unescape(match.group(2)))
        visible = TAG.sub(" ", match.group(3))
        return f"{visible} {placeholder(host) if host else '__LINK__'}"

    text = ANCHOR.sub(replace_anchor, text)
    text = html.unescape(TAG.sub(" ", text))

    def replace_url(match: re.Match[str]) -> str:
        host = url_host(match.group(0).rstrip("),.!?;:"))
        redactions.add("url_path_removed")
        return placeholder(host) if host else "__LINK__"

    text = URL.sub(replace_url, text)

    def replace_domain(match: re.Match[str]) -> str:
        host = url_host(match.group(0))
        redactions.add("url_path_removed")
        return placeholder(host) if host else "__LINK__"

    text = BARE_DOMAIN.sub(replace_domain, text)
    if EMAIL.search(text):
        text = EMAIL.sub("__EMAIL__", text)
        redactions.add("email")
    if PHONE.search(text):
        text = PHONE.sub(" __PHONE__ ", text)
        redactions.add("phone")
    if HANDLE.search(text):
        text = HANDLE.sub("@USER", text)
        redactions.add("handle")
    if SAFETY_TEXT.search(text):
        text = SAFETY_TEXT.sub("__REDACTED__", text)
        redactions.add("sensitive_language")

    for index, host in enumerate(hosts):
        text = text.replace(f"__LINK_HOST_{index}__", f"URL_DOMAIN={host}")
    text = text.replace("__EMAIL__", "[EMAIL]").replace("__PHONE__", "[PHONE]")
    text = text.replace("__LINK__", "[LINK]").replace("__REDACTED__", "[REDACTED]")
    text = re.sub(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]", " ", text)
    return re.sub(r"\s+", " ", text).strip(), sorted(redactions)


def fnv1a(value: str) -> int:
    result = 0x811C9DC5
    for character in value:
        result ^= ord(character)
        result = (result * 0x01000193) & 0xFFFFFFFF
    return result


def read_source_rows(source_dir: Path) -> list[dict[str, str]]:
    rows = []
    for filename in SOURCE_FILES:
        with (source_dir / filename).open("r", encoding="utf-8-sig", newline="") as handle:
            reader = csv.DictReader(handle)
            required = {"row_id", "video", "split", "content", "label_original", "review", "corrected"}
            if not reader.fieldnames or not required.issubset(reader.fieldnames):
                raise ValueError(f"Unexpected source CSV schema: {filename}")
            rows.extend(dict(row) for row in reader)
    return rows


def reviewed_record(row: dict[str, str]) -> dict[str, Any]:
    review = (row.get("review") or "").strip()
    if review not in REVIEW_TO_LABEL:
        raise ValueError(f"Unknown review label: {review!r}")
    match = re.fullmatch(r"([^:]+):(\d+)", row["row_id"])
    if not match:
        raise ValueError("Source row_id is not in the expected video:row form.")
    clean_text, redactions = clean_content(row.get("content", ""))
    scoring_eligible = "content_withheld_safety_filter" not in redactions
    role = {"train": "train_audit_flags_only", "dev": "validation", "test": "test"}.get(row["split"])
    if role is None:
        raise ValueError(f"Unexpected source split: {row['split']}")
    return {
        "id": f"uci380-{row['video'].lower()}-{int(match.group(2)):03d}",
        "source_group": row["video"],
        "source_split": row["split"],
        "evaluation_role": role,
        "text": clean_text,
        "original_label": "Spam" if row["label_original"] == "1" else "Benign",
        "review_label": REVIEW_TO_LABEL[review],
        "review_subtype": review,
        "correction_applied": (row.get("corrected") or "").lower() == "true",
        "review_policy": "yt-comment-spam policy v1.1 (2026-11-25)",
        "reviewer_count": 1,
        "text_redactions": redactions,
        "scoring_eligible": scoring_eligible,
        **({"withheld_reason": "safety_filter"} if not scoring_eligible else {}),
    }


def select_review_queue(rows: list[dict[str, str]]) -> list[dict[str, str]]:
    candidates = [
        row for row in rows
        if row.get("split") == "train"
        and not (row.get("review") or "").strip()
        and not contains_queue_safety_exclusion(row.get("content", ""))
    ]
    selected = []
    for video in ("Psy", "KatyPerry"):
        for original_label in ("0", "1"):
            group = [
                row for row in candidates
                if row["video"] == video and row["label_original"] == original_label
            ]
            group.sort(key=lambda row: fnv1a(f"criterion-second-review-v1:{row['row_id']}"))
            if len(group) < 30:
                raise ValueError(f"Need at least 30 candidates in {video}/{original_label}.")
            selected.extend(group[:30])
    selected.sort(key=lambda row: fnv1a(f"criterion-queue-order-v1:{row['row_id']}"))
    return selected


def build_manifest(rows: list[dict[str, Any]], queue_count: int) -> dict[str, Any]:
    labels = Counter(row["review_label"] for row in rows)
    roles = Counter(row["evaluation_role"] for row in rows)
    subtypes = Counter(row["review_subtype"] for row in rows)
    redactions = Counter(flag for row in rows for flag in row["text_redactions"])
    eligible = [row for row in rows if row.get("scoring_eligible", True)]
    return {
        "schema_version": 1,
        "dataset_id": "criterion-youtube-single-review-audit-v1",
        "created_utc": "2027-01-01",
        "purpose": "Historical single-reviewer audit reference and independent second-review pilot.",
        "license": "CC BY 4.0",
        "attribution": [
            "Alberto, T. & Lochter, J. (2015). YouTube Spam Collection [Dataset]. UCI Machine Learning Repository. https://doi.org/10.24432/C58885",
            "Prit Raithatha, yt-comment-spam, audited labels and review decisions under policy v1.1. https://github.com/PritRai75/yt-comment-spam",
        ],
        "sources": {
            "original_dataset": "https://archive.ics.uci.edu/dataset/380/youtube+spam+collection",
            "audit_dataset": "https://huggingface.co/datasets/PritRai75/youtube-spam-collection-audited",
            "audit_code_and_policy": f"https://github.com/{SOURCE_REPOSITORY}/tree/{SOURCE_COMMIT}",
        },
        "pinned_audit_source": {
            "repository": SOURCE_REPOSITORY,
            "commit": SOURCE_COMMIT,
            "files": [f"release/huggingface/data/{name}" for name in SOURCE_FILES],
        },
        "source_scope": {
            "comments_in_source": 1956,
            "videos": 5,
            "collection_period": "2013-2015",
            "languages": ["English"],
        },
        "audit_method": {
            "reviewer_count": 1,
            "policy_version": "1.1",
            "policy_date": "2026-11-25",
            "reviewed_rows": len(rows),
            "definite_review_labels": sum(row["review_label"] != "Unsure" for row in rows),
            "safety_withheld_rows": len(rows) - len(eligible),
            "warning": "One reviewer also wrote the policy. This is not independent multi-annotator ground truth.",
        },
        "counts": {
            "review_labels": dict(sorted(labels.items())),
            "review_subtypes": dict(sorted(subtypes.items())),
            "evaluation_roles": dict(sorted(roles.items())),
            "text_redactions": dict(sorted(redactions.items())),
            "scoring_eligible_by_role": dict(sorted(Counter(row["evaluation_role"] for row in eligible).items())),
        },
        "scoring": {
            "eligible_rows": len(eligible),
            "excluded_rows": len(rows) - len(eligible),
            "excluded_reason": "Sensitive comment text is withheld from the public repository snapshot and excluded from text-based scoring.",
            "eligible_binary_test_rows": sum(row["evaluation_role"] == "test" and row["review_label"] != "Unsure" for row in eligible),
            "eligible_binary_validation_rows": sum(row["evaluation_role"] == "validation" and row["review_label"] != "Unsure" for row in eligible),
        },
        "annotation_queue": {
            "file": "review_queue.csv",
            "rows": queue_count,
            "language": "English",
            "labels_included": False,
            "purpose": "Label-hidden second-review pilot; give the same queue independently to two reviewers and keep exports separate.",
            "caution": "Original labels are public upstream; the queue omits labels but is not cryptographically blinded.",
            "safety_screen": "queue safety screen v3; age-sensitive, dangerous-stunt and sensitive personal-disclosure text is excluded before sampling.",
        },
        "ai_annotations": {
            "file": "ai_annotations.json",
            "records": queue_count,
            "status": "provisional AI-assisted labels",
            "reviewer_count": 1,
            "independent_reviewers": 0,
            "human_reviewed": False,
            "ground_truth": False,
            "warning": "Single-model labels with a same-model self-check; not human agreement or independent ground truth.",
        },
        "data_minimisation": [
            "Author names and comment IDs removed.",
            "Record IDs identify a source row within a video, not an author.",
            "URLs reduced to host-only markers; paths, query strings and fragments removed.",
            "Email addresses, phone-like strings and @handles redacted.",
            "A narrow set of sensitive terms replaced with [REDACTED].",
        ],
        "limitations": [
            "Five music-video threads; English; comments collected during 2013-2015.",
            "One reviewer performed the audit and wrote the policy; no second labeller.",
            "The training split contains only 11 review-flagged rows and is not representative training data.",
            "Validation rows come from one video; test rows come from two videos.",
            "Labels describe comment-level spam under one written policy, not identity, bot status or authorship.",
        ],
    }


def download_sources(source_dir: Path) -> None:
    source_dir.mkdir(parents=True, exist_ok=True)
    for filename in SOURCE_FILES:
        destination = source_dir / filename
        if destination.exists() and destination.stat().st_size:
            continue
        request = urllib.request.Request(
            RAW_BASE_URL + filename,
            headers={"User-Agent": "Criterion-dataset-builder/1.0"},
        )
        with urllib.request.urlopen(request, timeout=30) as response:
            data = response.read(2_000_000)
        if not data or len(data) >= 2_000_000:
            raise ValueError(f"Unexpected source size for {filename}.")
        destination.write_bytes(data)


def build(source_dir: Path, output_dir: Path) -> dict[str, Any]:
    raw_rows = read_source_rows(source_dir)
    rows = [reviewed_record(row) for row in raw_rows if (row.get("review") or "").strip()]
    queue = select_review_queue(raw_rows)
    output_dir.mkdir(parents=True, exist_ok=True)

    with (output_dir / "reviewed_comments.jsonl").open("w", encoding="utf-8", newline="\n") as handle:
        for row in rows:
            handle.write(json.dumps(row, ensure_ascii=False, separators=(",", ":")) + "\n")

    with (output_dir / "review_queue.csv").open("w", encoding="utf-8", newline="") as handle:
        writer = csv.writer(handle, quoting=csv.QUOTE_ALL, lineterminator="\r\n")
        writer.writerow(["item_id", "source_group", "language", "content"])
        for index, row in enumerate(queue, start=1):
            text, _ = clean_content(row.get("content", ""))
            if text[:1] in ("=", "+", "-", "@"):
                text = "'" + text
            writer.writerow([f"review-{index:03d}", row["video"], "en", text])

    manifest = build_manifest(rows, len(queue))
    (output_dir / "manifest.json").write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    return {
        "source_rows": len(raw_rows),
        "reviewed_rows": len(rows),
        "queue_rows": len(queue),
        "manifest": manifest,
    }


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source-dir", type=Path, help="Directory with the three pinned upstream CSV files.")
    parser.add_argument("--output-dir", type=Path, default=Path(__file__).parent)
    args = parser.parse_args()
    if args.source_dir:
        result = build(args.source_dir, args.output_dir)
    else:
        with tempfile.TemporaryDirectory(prefix="criterion-source-") as temporary:
            source_dir = Path(temporary)
            download_sources(source_dir)
            result = build(source_dir, args.output_dir)
    print(json.dumps({
        "source_rows": result["source_rows"],
        "reviewed_rows": result["reviewed_rows"],
        "queue_rows": result["queue_rows"],
        "review_labels": result["manifest"]["counts"]["review_labels"],
        "evaluation_roles": result["manifest"]["counts"]["evaluation_roles"],
    }, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
