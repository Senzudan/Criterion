# Detection policy

Criterion detects content patterns, not authors, identities, intent, viewpoints or authorship.

| Signal | Evidence rule | Strength | Default action |
|---|---|---|---|
| Exact repeat | 2 copies above 6-word or 30-character floor | Weak | Badge |
| Exact repeat | 3–4 copies | Moderate | Badge in Clean; optional collapse in Focus |
| Exact repeat | 5+ copies | Strong | Collapse in Clean/Focus except first copy and in-view comments |
| Near repeat | 2 similar comments by 3-word-shingle Jaccard >= 0.85 | Weak | Badge |
| Near repeat | Group of 3+ | Moderate, never strong alone | Badge in Clean; optional collapse in Focus |
| Emoji present | Any detected emoji grapheme in text or image alt | Weak cue | Badge only |
| Repeated emoji sequence | Same 3+ emoji sequence across 3+ comments | Moderate, never strong alone | Badge in Clean; optional collapse in Focus |
| Promotional link | Promotional phrase plus external host once | Moderate | Badge in Clean; optional collapse in Focus |
| Repeated promotional link | Same phrase and host across 3+ comments | Strong | Collapse in Clean/Focus except first copy and in-view comments |
| Campaign solicitation | Financial context + ticker-like code + action, or off-platform contact invitation + action | Moderate | Badge in Clean; optional collapse in Focus |
| Repeated campaign | Same ticker or same contact-method key across 3+ comments | Strong | Collapse in Clean/Focus except first copy and in-view comments |
| Link alone / ticker alone / crypto discussion alone | No qualifying combination | No signal | Show |

Emoji count, emoji-only status, emoji share or expressive emoji use are not spam labels. A repeated emoji template is a group pattern to review; context distinguishes spam from memes, celebrations, chants and normal reactions. Emoji presence and density never collapse comments.

Campaign guardrails:
- Do not flag crypto words, a ticker, financial discussion or WhatsApp/Telegram mention alone.
- Financial cue requires financial context + ticker-like code + call to action.
- Contact cue requires an off-platform method + invitation such as join, message, contact or DM. A link is not required.
- NFKC and a narrow set of look-alike characters are normalized for this pattern check only.
- Strength labels are rule tiers, not probabilities or proof of coordination.

## Disallowed standalone evidence

- Political, religious, identity or demographic information.
- Grammar, spelling, language, brevity, writing quality or emotional tone.
- Emoji count/density by itself.
- Positive, negative, controversial or unpopular viewpoints.
- AI-assisted phrasing or supposed AI writing style.
- Account names, channel handles, profile images or inferred author identity.

## Reader control

- Keep one first-rendered/observed copy in each repeat group visible; do not claim it is earliest post time.
- Never automatically collapse a comment currently in the viewport.
- A user-shown comment remains shown for the current video session.
- “This was wrong” restores the comment and increments only a local aggregate counter.
- Off restores hidden comments and clears page-session state.
- Insert explanations as text, never HTML.

## User-facing language

Use “emoji present”, “repeated wording”, “similar wording”, “promotional link pattern”, “financial campaign cue” and “off-platform invitation”. Never say “bot”, “fake person”, “AI-written”, “human verified” or “confirmed manipulation”.
