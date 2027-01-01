from __future__ import annotations

import re
import unicodedata
from collections import defaultdict
from dataclasses import dataclass
from urllib.parse import urlparse

MAX_COMMENTS = 250
MAX_COMMENT_LENGTH = 2_000
MIN_REPEAT_CHARACTERS = 30
MIN_REPEAT_WORDS = 6
NEAR_DUPLICATE_THRESHOLD = 0.85

_EMOJI_BASE = r"[\U0001F300-\U0001F3FA\U0001F400-\U0001FAFF\u2600-\u27BF\u2B00-\u2BFF]"
_EMOJI_MOD = r"[\uFE0F\U0001F3FB-\U0001F3FF]*"
EMOJI = re.compile(
    rf"[\U0001F1E6-\U0001F1FF]{{2}}|{_EMOJI_BASE}{_EMOJI_MOD}(?:\u200D{_EMOJI_BASE}{_EMOJI_MOD})*"
)
LINK = re.compile(r"https?://\S+|www\.\S+|\bt\.me/\S+|\bwa\.me/\S+", re.I)
PROMO = re.compile(
    r"\b(giveaway|free gift|investment opportunity|telegram|whatsapp|claim now|"
    r"visit my channel|dm me|limited offer|earn money|airdrop)\b",
    re.I,
)
ZERO_WIDTH = re.compile("[\u200B-\u200D\u2060\uFEFF]")


@dataclass(frozen=True)
class Signal:
    code: str
    explanation: str
    strength: str = "weak"
    group_id: str | None = None
    count: int | None = None
    host: str | None = None


@dataclass(frozen=True)
class Result:
    comment_id: str
    signals: tuple[Signal, ...]
    first_in_group: bool = False
    group_size: int = 1
    skipped: str | None = None

    @property
    def suspicious_pattern(self) -> bool:
        return bool(self.signals)


def normalize(text: str) -> str:
    text = unicodedata.normalize("NFKC", text).casefold()
    text = ZERO_WIDTH.sub("", text)
    text = re.sub(r"(.)\1{3,}", r"\1\1\1", text, flags=re.DOTALL)
    return " ".join(text.split())


def word_tokens(text: str) -> list[str]:
    return re.findall(r"[^\W_]+", text, flags=re.UNICODE)


def emoji_parts(text: str) -> list[str]:
    return EMOJI.findall(text)


def emoji_share(text: str, emoji_count: int) -> float:
    compact = "".join(text.split())
    grapheme_approx = max(1, len(compact))
    return emoji_count / grapheme_approx


def repeat_strength(count: int) -> str:
    if count >= 5:
        return "strong"
    if count >= 3:
        return "moderate"
    return "weak"


def shingles(tokens: list[str]) -> set[tuple[str, str, str]]:
    return {
        (tokens[index], tokens[index + 1], tokens[index + 2])
        for index in range(max(0, len(tokens) - 2))
    }


def jaccard(left: set[tuple], right: set[tuple]) -> float:
    if not left or not right:
        return 0.0
    return len(left & right) / len(left | right)


def link_hosts(text: str, supplied: tuple[str, ...] | list[str] | None = None) -> list[str]:
    hosts = {host.lower().removeprefix("www.") for host in (supplied or []) if host}
    for match in LINK.findall(text):
        value = match if match.lower().startswith(("http://", "https://")) else f"https://{match}"
        try:
            host = (urlparse(value).hostname or "").lower().removeprefix("www.")
        except ValueError:
            continue
        if host and host != "youtube.com" and not host.endswith(".youtube.com") and host != "youtu.be":
            hosts.add(host)
    return sorted(hosts)


def _attach_group(
    results: list[Result],
    indices: list[int],
    signal: Signal,
) -> None:
    if not indices:
        return
    for position, index in enumerate(indices):
        existing = results[index]
        results[index] = Result(
            comment_id=existing.comment_id,
            signals=existing.signals + (signal,),
            first_in_group=existing.first_in_group or position == 0,
            group_size=max(existing.group_size, len(indices)),
            skipped=existing.skipped,
        )


def analyze(comments: list[tuple[str, str] | tuple[str, str, list[str] | tuple[str, ...]]]) -> list[Result]:
    """Analyse one bounded batch. Outputs content evidence, never author or authenticity labels."""
    sample = comments[:MAX_COMMENTS]
    rows: list[dict[str, object]] = []
    results: list[Result] = []
    seen_ids: set[str] = set()

    for item in sample:
        comment_id = str(item[0])
        text = str(item[1])
        supplied_hosts = item[2] if len(item) >= 3 else ()
        duplicate_id = comment_id in seen_ids
        seen_ids.add(comment_id)
        skipped = "too-long" if len(text) > MAX_COMMENT_LENGTH else None
        normalized = normalize(text) if skipped is None else ""
        tokens = word_tokens(normalized)
        emoji = emoji_parts(text)
        hosts = link_hosts(text, supplied_hosts if isinstance(supplied_hosts, (list, tuple)) else [])
        rows.append({
            "id": comment_id,
            "text": text,
            "normalized": normalized,
            "tokens": tokens,
            "emoji": emoji,
            "hosts": hosts,
            "duplicate_id": duplicate_id,
        })
        results.append(Result(comment_id, (), skipped=skipped))

    # Exact text groups exclude short, common phrases and repeated adapter IDs.
    exact_groups: dict[str, list[int]] = defaultdict(list)
    for index, row in enumerate(rows):
        if row["duplicate_id"] or not row["normalized"]:
            continue
        tokens = row["tokens"]
        text = str(row["normalized"])
        if len(text) >= MIN_REPEAT_CHARACTERS or len(tokens) >= MIN_REPEAT_WORDS:
            exact_groups[text].append(index)
    for fingerprint, indices in exact_groups.items():
        if len(indices) < 2:
            continue
        count = len(indices)
        _attach_group(
            results,
            indices,
            Signal(
                "exact-repeat",
                f"The same normalized wording appears in {count} currently loaded comments. The first rendered copy stays visible.",
                repeat_strength(count),
                f"exact-{hash(fingerprint) & 0xFFFFFFFF:08x}",
                count,
            ),
        )

    # Emoji presence is a weak observation; identical emoji sequences across a group are stronger.
    emoji_groups: dict[str, list[int]] = defaultdict(list)
    for index, row in enumerate(rows):
        if row["duplicate_id"]:
            continue
        parts = row["emoji"]
        if len(parts) >= 3:
            signature = "".join(parts)
            emoji_groups[signature].append(index)
            share = emoji_share(str(row["text"]), len(parts))
            if share >= 0.25:
                existing = results[index]
                results[index] = Result(
                    existing.comment_id,
                    existing.signals + (
                        Signal(
                            "emoji-style",
                            f"Emoji-rich wording ({len(parts)} emoji grapheme(s)); this is a review cue, not spam proof.",
                            "weak",
                            count=len(parts),
                        ),
                    ),
                    existing.first_in_group,
                    existing.group_size,
                    existing.skipped,
                )
    for signature, indices in emoji_groups.items():
        unique_indices = list(dict.fromkeys(indices))
        if len({str(rows[index]["id"]) for index in unique_indices}) < 3:
            continue
        _attach_group(
            results,
            unique_indices,
            Signal(
                "emoji-pattern",
                f"The same sequence of 3 or more emoji appears in {len(unique_indices)} comments. Repetition is review evidence; emoji use alone is not.",
                "moderate",
                f"emoji-{hash(signature) & 0xFFFFFFFF:08x}",
                len(unique_indices),
            ),
        )

    # Promotional phrase plus external link; a link alone never triggers a signal.
    promo_groups: dict[tuple[str, str], list[int]] = defaultdict(list)
    for index, row in enumerate(rows):
        if row["duplicate_id"]:
            continue
        match = PROMO.search(str(row["text"]))
        hosts = row["hosts"]
        if not match or not hosts:
            continue
        host = str(hosts[0])
        promo_groups[(host, match.group(0).casefold())].append(index)
    for (host, phrase), indices in promo_groups.items():
        count = len(indices)
        strength = "strong" if count >= 3 else "moderate"
        _attach_group(
            results,
            indices,
            Signal(
                "promo-link",
                f"Promotional wording ({phrase}) appears with an external link ({host}); legitimate promotion is possible.",
                strength,
                f"promo-{host}-{phrase}",
                count,
                host,
            ),
        )

    # Near-duplicate groups use 3-word shingles. They are never strong on their own.
    parents = list(range(len(rows)))

    def find(value: int) -> int:
        while parents[value] != value:
            parents[value] = parents[parents[value]]
            value = parents[value]
        return value

    def union(left: int, right: int) -> None:
        a, b = find(left), find(right)
        if a != b:
            parents[b] = a

    shingle_sets = []
    for row in rows:
        tokens = row["tokens"] if not row["duplicate_id"] else []
        shingle_sets.append(shingles(tokens))
    for left in range(len(rows)):
        if not shingle_sets[left]:
            continue
        for right in range(left + 1, len(rows)):
            if not shingle_sets[right] or rows[left]["normalized"] == rows[right]["normalized"]:
                continue
            if jaccard(shingle_sets[left], shingle_sets[right]) >= NEAR_DUPLICATE_THRESHOLD:
                union(left, right)
    near_groups: dict[int, list[int]] = defaultdict(list)
    for index, tokens in enumerate(shingle_sets):
        if tokens:
            near_groups[find(index)].append(index)
    for indices in near_groups.values():
        unique_indices = list(dict.fromkeys(indices))
        if len(unique_indices) < 2:
            continue
        count = len(unique_indices)
        _attach_group(
            results,
            unique_indices,
            Signal(
                "near-repeat",
                f"High 3-word-shingle overlap with {count} comments; lexical similarity can also occur in normal conversation.",
                "moderate" if count >= 3 else "weak",
                f"near-{min(unique_indices)}-{max(unique_indices)}",
                count,
            ),
        )

    return results
