from __future__ import annotations

import hashlib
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
CONFUSABLES = str.maketrans({
    "а": "a", "е": "e", "о": "o", "р": "p", "с": "c", "х": "x", "і": "i",
    "ј": "j", "ѕ": "s", "һ": "h", "у": "y", "к": "k", "м": "m", "т": "t",
    "А": "A", "В": "B", "Е": "E", "К": "K", "М": "M", "Н": "H", "О": "O",
    "Р": "P", "С": "C", "Т": "T", "Х": "X",
})
FINANCIAL_CONTEXT = re.compile(
    r"\b(crypto|cryptocurrency|coin|token|ticker|trading|trade|invest|investment|"
    r"profit|profits|wallet|presale|airdrop|stock|forex|market signal)\b", re.I
)
CAMPAIGN_ACTION = re.compile(
    r"\b(buy|invest|join|contact|dm|message|text|send|claim|reach|ping|follow|check|visit)\b", re.I
)
TICKER_PATTERN = re.compile(r"\${1,2}[A-Z]{2,8}\d{1,8}[A-Z]?|\b[A-Z]{2,8}\d{1,8}[A-Z]?\b")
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


def is_repeatable(text: str) -> bool:
    return len(text) >= MIN_REPEAT_CHARACTERS or len(word_tokens(text)) >= MIN_REPEAT_WORDS


def emoji_parts(text: str) -> list[str]:
    return EMOJI.findall(text)


def stable_hash(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8")).hexdigest()[:12]


def shingles(tokens: list[str]) -> set[tuple[str, str, str]]:
    return {
        (tokens[index], tokens[index + 1], tokens[index + 2])
        for index in range(max(0, len(tokens) - 2))
    }


def jaccard(left: set[tuple], right: set[tuple]) -> float:
    if not left or not right:
        return 0.0
    return len(left & right) / len(left | right)


def external_hosts(text: str, supplied: list[str] | tuple[str, ...] | None = None) -> list[str]:
    hosts = {str(host).lower().removeprefix("www.") for host in (supplied or []) if host}
    for match in LINK.findall(text):
        value = match if match.lower().startswith(("http://", "https://")) else f"https://{match}"
        try:
            host = (urlparse(value).hostname or "").lower().removeprefix("www.")
        except ValueError:
            continue
        if host and host != "youtube.com" and not host.endswith(".youtube.com") and host != "youtu.be":
            hosts.add(host)
    return sorted(hosts)


def append_group(results: list[Result], indices: list[int], signal: Signal) -> None:
    for position, index in enumerate(indices):
        current = results[index]
        results[index] = Result(
            current.comment_id,
            current.signals + (signal,),
            current.first_in_group or position == 0,
            max(current.group_size, len(indices)),
            current.skipped,
        )


def detect_campaign(text: str) -> tuple[str, str] | None:
    original = unicodedata.normalize("NFKC", text)
    folded = normalize(text).translate(CONFUSABLES)
    compact = re.sub(r"[^\w]", "", folded, flags=re.UNICODE)
    action_match = CAMPAIGN_ACTION.search(folded)
    if not action_match:
        return None
    action = action_match.group(0).casefold()
    contact = "whatsapp" if "whatsapp" in compact else "telegram" if "telegram" in compact else ""
    ticker_match = TICKER_PATTERN.search(original)
    ticker = ticker_match.group(0).upper() if ticker_match else ""
    financial = bool(FINANCIAL_CONTEXT.search(folded))
    if contact:
        return (
            f"contact:{contact}:{action}",
            f"An invitation to move the conversation to {contact} appears with a call to action. "
            "Look-alike characters are normalized for this check; inspect the context before deciding.",
        )
    if financial and ticker:
        return (
            f"financial:{ticker}:{action}",
            f"Financial-promotion wording and a ticker-like code ({ticker}) appear with a call to action. "
            "A symbol or financial discussion alone is not enough to trigger this signal.",
        )
    return None


def analyze(
    comments: list[tuple[str, str] | tuple[str, str, list[str] | tuple[str, ...]]],
) -> list[Result]:
    """Return deterministic, bounded content-pattern evidence, never identity/authorship labels."""
    rows: list[dict[str, object]] = []
    results: list[Result] = []
    id_counts: dict[str, int] = defaultdict(int)
    sample = comments[:MAX_COMMENTS]
    for comment in sample:
        id_counts[str(comment[0])] += 1

    for item in sample:
        comment_id = str(item[0])
        original = str(item[1])
        supplied = item[2] if len(item) >= 3 else ()
        skipped = "too-long" if len(original) > MAX_COMMENT_LENGTH else None
        normalized = normalize(original) if skipped is None else ""
        rows.append({
            "id": comment_id,
            "text": original,
            "normalized": normalized,
            "tokens": word_tokens(normalized),
            "emoji": emoji_parts(original) if skipped is None else [],
            "hosts": external_hosts(original, supplied if isinstance(supplied, (list, tuple)) else []) if skipped is None else [],
            "skipped": skipped,
            "unique_id": id_counts[comment_id] == 1,
        })
        results.append(Result(comment_id, (), skipped=skipped))

    exact_groups: dict[str, list[int]] = defaultdict(list)
    for index, row in enumerate(rows):
        normalized = str(row["normalized"])
        if row["unique_id"] and normalized and is_repeatable(normalized):
            link_key = ",".join(row["hosts"])
            exact_groups[normalized + "\0" + link_key].append(index)
    for fingerprint, indices in exact_groups.items():
        if len(indices) < 2:
            continue
        count = len(indices)
        strength = "strong" if count >= 5 else "moderate" if count >= 3 else "weak"
        append_group(
            results,
            indices,
            Signal(
                "exact-repeat",
                f"The same normalized wording and link destinations appear in {count} currently loaded comments. The first rendered copy stays visible.",
                strength,
                f"exact-{stable_hash(fingerprint)}",
                count,
            ),
        )

    emoji_groups: dict[str, list[int]] = defaultdict(list)
    for index, row in enumerate(rows):
        if not row["unique_id"]:
            continue
        emojis = row["emoji"]
        if not emojis:
            continue
        current = results[index]
        results[index] = Result(
            current.comment_id,
            current.signals + (
                Signal(
                    "emoji-style",
                    f"{len(emojis)} emoji grapheme(s) are present. This is a style cue only, not evidence of spam or AI authorship.",
                    "weak",
                    count=len(emojis),
                ),
            ),
            current.first_in_group,
            current.group_size,
            current.skipped,
        )
        if len(emojis) >= 3:
            emoji_groups["".join(emojis)].append(index)

    for signature, indices in emoji_groups.items():
        if len(indices) < 3:
            continue
        append_group(
            results,
            indices,
            Signal(
                "emoji-pattern",
                f"The same sequence of 3 or more emoji appears in {len(indices)} comments. Repetition is review evidence; emoji use alone is not.",
                "moderate",
                f"emoji-{stable_hash(signature)}",
                len(indices),
            ),
        )

    promo_groups: dict[tuple[str, str], list[int]] = defaultdict(list)
    for index, row in enumerate(rows):
        if not row["unique_id"] or row["skipped"]:
            continue
        match = PROMO.search(str(row["text"]))
        hosts = row["hosts"]
        if match and hosts:
            promo_groups[(str(hosts[0]), match.group(0).casefold())].append(index)
    for (host, phrase), indices in promo_groups.items():
        count = len(indices)
        append_group(
            results,
            indices,
            Signal(
                "promo-link",
                f"Promotional wording ({phrase}) appears with an external link ({host}); legitimate promotion is possible.",
                "strong" if count >= 3 else "moderate",
                f"promo-{stable_hash(host + '|' + phrase)}",
                count,
                host,
            ),
        )

    campaign_groups: dict[str, list[int]] = defaultdict(list)
    campaign_explanations: dict[str, str] = {}
    for index, row in enumerate(rows):
        if not row["unique_id"] or row["skipped"]:
            continue
        campaign = detect_campaign(str(row["text"]))
        if campaign:
            key, explanation = campaign
            campaign_groups[key].append(index)
            campaign_explanations[key] = explanation
    for key, indices in campaign_groups.items():
        count = len(indices)
        append_group(
            results,
            indices,
            Signal(
                "campaign-solicitation",
                campaign_explanations[key] + f" Seen in {count} comments in this analysis group.",
                "strong" if count >= 3 else "moderate",
                f"campaign-{stable_hash(key)}",
                count,
            ),
        )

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

    shingle_sets: list[set[tuple[str, str, str]]] = []
    for row in rows:
        tokens = row["tokens"] if row["unique_id"] and row["normalized"] and is_repeatable(str(row["normalized"])) else []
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
    for index, values in enumerate(shingle_sets):
        if values:
            near_groups[find(index)].append(index)
    for indices in near_groups.values():
        if len(indices) < 2:
            continue
        append_group(
            results,
            indices,
            Signal(
                "near-repeat",
                f"High 3-word-shingle overlap with {len(indices)} comments; lexical similarity can also occur in normal conversation.",
                "moderate" if len(indices) >= 3 else "weak",
                f"near-{stable_hash('|'.join(sorted(str(rows[i]['normalized']) for i in indices)))}",
                len(indices),
            ),
        )

    return results
