# Detection policy

Criterion detects content patterns, not authors, identities, intent, viewpoints or authorship.

| Signal | Evidence rule | Strength | Default action |
|---|---|---|---|
| Exact repeat | 2 copies above 6-word or 30-character floor | Weak | Badge |
| Exact repeat | 3–4 copies | Moderate | Badge in Clean; optional collapse in Focus |
| Exact repeat | 5+ copies | Strong | Collapse in Clean/Focus except first copy and in-view comments |
| Near repeat | 2 similar comments by 3-word-shingle Jaccard >= 0.85 | Weak | Badge |
| Near repeat | Group of 3+ | Moderate, never strong alone | Badge in Clean; optional collapse in Focus |
| Emoji present | Any detected emoji grapheme in text or image alt | Weak style cue | Badge only |
| Repeated emoji sequence | Same 3+ emoji sequence across 3+ comments | Moderate, never strong alone | Badge in Clean; optional collapse in Focus |
| Promotional link | Promotional phrase plus external host once | Moderate | Badge in Clean; optional collapse in Focus |
| Repeated promotional link | Same phrase and host across 3+ comments | Strong | Collapse in Clean/Focus except first copy and in-view comments |
| Link alone | Any link without promo phrase rule | No signal | Show |
| Short common phrase | Below 6 word-like segments and below 30 chars | No exact-repeat signal | Show |

Emoji presence is visible to the reader because modern comments use emoji as part of tone and structure. It is not proof of spam. The weak emoji cue must never collapse content.

## Disallowed standalone evidence

- Political, religious, identity or demographic information.
- Grammar, spelling, language, brevity, writing quality or emotional tone.
- Emoji count or emoji density by itself.
- A comment being unpopular, controversial, positive or negative.
- AI-assisted phrasing or a supposed AI writing style.
- Account names, channel handles, profile images or inferred author identity.

## Reader control

- Keep one first-rendered/observed copy in each repeat group visible. Do not claim it is the earliest posted comment.
- Never automatically collapse comments currently in the viewport.
- A user-shown comment remains shown for the current video session.
- “This was wrong” restores the comment and increments only a local aggregate counter.
- Off restores hidden comments and clears page-session state.
- Insert all explanation text as text, never HTML.

## User-facing language

Use “emoji present”, “repeated wording”, “similar wording”, “promotional link pattern” and “review cue”. Never say “bot”, “fake person”, “AI-written”, “human verified” or “confirmed manipulation”.
