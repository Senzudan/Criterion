from __future__ import annotations

import re
import unicodedata
from dataclasses import dataclass

MAX_COMMENTS = 250
MAX_COMMENT_LENGTH = 2_000
NEAR_DUPLICATE_THRESHOLD = 0.88
URL = re.compile(r"https?://\S+", re.I)
PROMO = re.compile(r"\b(giveaway|free gift|investment opportunity|telegram|whatsapp|claim now|visit my channel|dm me)\b", re.I)


@dataclass(frozen=True)
class Signal:
    code: str
    explanation: str
    strength: str = "weak"


@dataclass(frozen=True)
class Result:
    comment_id: str
    signals: tuple[Signal, ...]

    @property
    def suspicious_pattern(self) -> bool:
        return bool(self.signals)


def normalize(text: str) -> str:
    text = unicodedata.normalize("NFKC", text).lower()
    text = URL.sub(" <url> ", text)
    return " ".join(re.findall(r"[^\W_]+", text, flags=re.UNICODE))


def token_jaccard(left: str, right: str) -> float:
    left_tokens = set(left.split())
    right_tokens = set(right.split())
    if not left_tokens or not right_tokens:
        return 0.0
    return len(left_tokens & right_tokens) / len(left_tokens | right_tokens)


def analyze(comments: list[tuple[str, str]]) -> list[Result]:
    """Return bounded, explainable content-pattern signals for a single sample."""
    sample = comments[:MAX_COMMENTS]
    normalized = [
        (comment_id, original, normalize(original) if len(original) <= MAX_COMMENT_LENGTH else "")
        for comment_id, original in sample
    ]
    ids_by_text: dict[str, set[str]] = {}
    for comment_id, _, text in normalized:
        if len(text) >= 24:
            ids_by_text.setdefault(text, set()).add(comment_id)
    frequencies = {text: len(ids) for text, ids in ids_by_text.items()}

    results: list[Result] = []
    for comment_id, original, text in normalized:
        signals: list[Signal] = []
        if not text:
            results.append(Result(comment_id, ()))
            continue

        copies = max(0, frequencies.get(text, 1) - 1) if len(text) >= 24 else 0
        if copies:
            strength = "strong" if copies >= 3 else "moderate" if copies >= 2 else "weak"
            signals.append(Signal("duplicate", f"Same normalized wording appears in {copies} other comment(s) in the supplied sample.", strength))

        if len(text) >= 40:
            similar_ids = {
                other_id for other_id, _, other in normalized
                if other_id != comment_id and len(other) >= 40 and other != text
                and token_jaccard(text, other) >= NEAR_DUPLICATE_THRESHOLD
            }
            if similar_ids:
                strength = "moderate" if len(similar_ids) >= 2 else "weak"
                signals.append(Signal("near_duplicate", f"Highly similar wording appears in {len(similar_ids)} other comment(s) in the supplied sample.", strength))

        if URL.search(original) and PROMO.search(original):
            signals.append(Signal("promotional_link", "External link combined with promotional wording; this can also be legitimate."))
        results.append(Result(comment_id, tuple(signals)))
    return results
