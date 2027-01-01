#!/usr/bin/env python3
"""Evaluate an emoji-aware comment-pattern baseline on an approved local CSV.

Required columns (case-insensitive aliases accepted): id, video_id, text, label.
Labels: spam/1 or benign/ham/0. Unsure rows are excluded.

This script never downloads comments, writes raw text, or exports a model.
"""
from __future__ import annotations

import argparse
import csv
import re
import sys
import unicodedata
from pathlib import Path
from typing import Iterable

import numpy as np
from sklearn.feature_extraction import DictVectorizer
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.pipeline import FeatureUnion, Pipeline, make_pipeline
from sklearn.preprocessing import FunctionTransformer
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import GroupKFold, cross_val_predict

_EMOJI_BASE = r"[\U0001F300-\U0001F3FA\U0001F400-\U0001FAFF\u2600-\u27BF\u2B00-\u2BFF]"
_EMOJI_MOD = r"[\uFE0F\U0001F3FB-\U0001F3FF]*"
EMOJI = re.compile(
    rf"[\U0001F1E6-\U0001F1FF]{{2}}|{_EMOJI_BASE}{_EMOJI_MOD}(?:\u200D{_EMOJI_BASE}{_EMOJI_MOD})*"
)
URL = re.compile(r"https?://|www\.|\bt\.me/|\bwa\.me/", re.I)


def _normalise_header(value: str) -> str:
    return re.sub(r"[^a-z0-9]+", "", value.casefold())


def _parse_label(value: str) -> int | None:
    label = value.strip().casefold()
    if label in {"spam", "1", "true", "yes"}:
        return 1
    if label in {"benign", "ham", "not spam", "notspam", "0", "false", "no"}:
        return 0
    return None


def read_rows(path: Path) -> list[dict[str, str]]:
    with path.open(newline="", encoding="utf-8-sig") as handle:
        reader = csv.DictReader(handle)
        if not reader.fieldnames:
            raise ValueError("The CSV is missing a header row.")
        columns = {_normalise_header(name): name for name in reader.fieldnames}

        def column(*names: str) -> str | None:
            return next((columns[name] for name in names if name in columns), None)

        id_col = column("id", "commentid")
        video_col = column("videoid", "video", "groupid", "sourceid")
        text_col = column("text", "commenttext", "content")
        label_col = column("label", "finallabel", "class", "tag")
        missing = [
            name for name, value in (
                ("id", id_col), ("video_id", video_col), ("text", text_col), ("label", label_col)
            ) if value is None
        ]
        if missing:
            raise ValueError("Missing required CSV columns: " + ", ".join(missing))

        rows: list[dict[str, str]] = []
        for row in reader:
            text = (row.get(text_col) or "").strip()
            video = (row.get(video_col) or "").strip()
            label = _parse_label(row.get(label_col) or "")
            if not text or not video or label is None:
                continue
            rows.append({
                "id": (row.get(id_col) or "").strip(),
                "video_id": video,
                "text": unicodedata.normalize("NFKC", text),
                "label": str(label),
            })
        return rows


def metadata_features(texts: Iterable[str]) -> list[dict[str, float]]:
    rows = []
    for value in np.asarray(list(texts), dtype=object).reshape(-1):
        text = str(value)
        emoji = EMOJI.findall(text)
        compact = "".join(text.split())
        letters = [char for char in text if char.isalpha()]
        uppercase = sum(char.isupper() for char in letters)
        repeated_run = max(
            (len(match.group(0)) for match in re.finditer(r"(.)\1+", text)),
            default=1,
        )
        rows.append({
            "emoji_count": float(len(emoji)),
            "emoji_share": len(emoji) / max(1, len(compact)),
            "emoji_only": float(bool(emoji) and not EMOJI.sub("", text).strip()),
            "has_link": float(bool(URL.search(text))),
            "exclamation_count": float(text.count("!")),
            "question_count": float(text.count("?")),
            "uppercase_share": uppercase / max(1, len(letters)),
            "repeated_character_run": float(repeated_run),
            "character_count": float(len(text)),
            "word_like_count": float(len(re.findall(r"[\w]+", text, flags=re.UNICODE))),
        })
    return rows


def metric_counts(truth: np.ndarray, predicted: np.ndarray) -> tuple[int, int, int, int]:
    tp = int(np.sum((truth == 1) & (predicted == 1)))
    fp = int(np.sum((truth == 0) & (predicted == 1)))
    fn = int(np.sum((truth == 1) & (predicted == 0)))
    tn = int(np.sum((truth == 0) & (predicted == 0)))
    return tp, fp, fn, tn


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("labelled_csv", type=Path)
    parser.add_argument("--rights-cleared", action="store_true",
                        help="confirm the source licence, collection terms, and intended use were reviewed")
    parser.add_argument("--threshold", type=float, default=0.0,
                        help="decision-function cutoff (not a probability); default 0.0")
    args = parser.parse_args()

    if not args.rights_cleared:
        parser.error("Review source rights and collection terms first, then pass --rights-cleared.")
    try:
        rows = read_rows(args.labelled_csv)
    except (OSError, ValueError) as error:
        parser.error(str(error))

    groups = [row["video_id"] for row in rows]
    texts = [row["text"] for row in rows]
    truth = np.asarray([int(row["label"]) for row in rows], dtype=int)
    spam = int(np.sum(truth == 1))
    benign = int(np.sum(truth == 0))
    videos = len(set(groups))
    if videos < 5 or min(spam, benign) < 50:
        print(
            f"Not enough labelled data: {spam} spam, {benign} benign, {videos} video/source groups. "
            "Need at least 50 per class across 5 or more groups.",
            file=sys.stderr,
        )
        return 2

    combined = FeatureUnion([
        ("character_ngrams", TfidfVectorizer(
            analyzer="char", ngram_range=(1, 4), min_df=2,
            sublinear_tf=True, max_features=180_000,
        )),
        ("emoji_and_structure", Pipeline([
            ("extract", FunctionTransformer(metadata_features, validate=False)),
            ("vectorize", DictVectorizer()),
        ])),
    ])
    model = make_pipeline(
        combined,
        LogisticRegression(max_iter=2_000, class_weight="balanced", random_state=17),
    )
    folds = min(5, videos)
    splitter = GroupKFold(n_splits=folds)
    splits = list(splitter.split(texts, truth, groups))
    for fold_number, (train_indices, _test_indices) in enumerate(splits, start=1):
        if len(set(truth[train_indices].tolist())) < 2:
            print(
                f"Fold {fold_number} has only one class in its training partition. "
                "Add better-balanced video/source groups; do not fall back to a random row split.",
                file=sys.stderr,
            )
            return 2
    scores = cross_val_predict(
        model,
        texts,
        truth,
        groups=groups,
        cv=splits,
        method="decision_function",
        n_jobs=1,
    )
    predicted = (scores >= args.threshold).astype(int)
    tp, fp, fn, tn = metric_counts(truth, predicted)
    precision = tp / (tp + fp) if tp + fp else 0.0
    false_positive_rate = fp / (fp + tn) if fp + tn else 0.0
    recall = tp / (tp + fn) if tp + fn else 0.0

    print(f"Rows evaluated: {len(rows)} | Spam: {spam} | Benign: {benign} | Groups: {videos}")
    print(f"Validation: {folds}-fold GroupKFold by video/source")
    print(f"Decision threshold: {args.threshold:.3f} (decision score, not a probability)")
    print(f"Hidden predictions: {tp} spam, {fp} benign")
    print(f"Precision: {precision:.1%}")
    print(f"Benign false-positive rate: {false_positive_rate:.1%}")
    print(f"Spam recall: {recall:.1%}")
    print("Per-video/source slice:")
    for group in sorted(set(groups)):
        mask = np.asarray([value == group for value in groups])
        gtp, gfp, gfn, gtn = metric_counts(truth[mask], predicted[mask])
        gprecision = gtp / (gtp + gfp) if gtp + gfp else 0.0
        gfpr = gfp / (gfp + gtn) if gfp + gtn else 0.0
        print(f"  {group}: precision={gprecision:.1%}, benign FPR={gfpr:.1%}, hidden={gtp + gfp}")
    print("Offline research baseline only. It is not an authorship detector or a deployable extension model.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
