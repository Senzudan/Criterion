# Architecture

## Data flow

1. The YouTube adapter reads visible comment text from rendered comment elements.
2. The adapter assigns page-lifetime opaque IDs with a `WeakMap`; it does not store usernames or comment bodies.
3. The pure TypeScript detector normalizes text and computes content-level repetition and promotional-link signals.
4. A small policy function decides whether a signal tier may collapse a comment.
5. The UI adds a plain-text explanation and reversible show/hide controls.

## Boundaries

- Platform selectors and DOM mutation stay in the adapter.
- Detection code has no browser APIs and does not mutate the page.
- Detection returns evidence, not moderation actions or identity labels.
- The UI never interprets a score as proof of automation.
- No remote transmission, telemetry or comment-body persistence in the MVP.

## Safety limits

- At most 250 rendered comments per scan.
- At most 2,000 characters and 256 text nodes per comment are read.
- Untrusted comment text is inserted only as text, never HTML.
- If a comment exceeds the text bound, it is left unflagged and visible.
- Storage errors use a filtering-disabled fallback; other processing failures restore hidden comments and remove HumanSignal UI, leaving the page visible.
- The adapter watches rendered comment text changes and coalesces overlapping scans.
- IDs are page-scoped and held in a `WeakMap`.

## Current detection signals

- Exact normalized duplicates.
- High token-overlap near-duplicates.
- A narrow promotional-language-plus-external-link pattern.

Signal strengths are ordinal policy tiers, not probabilities. A weak signal is never collapsed automatically. Strong-only is the default.

## Known limitations

- The adapter relies on YouTube's current DOM structure and needs live browser compatibility testing.
- Only currently rendered comments are analysed; this is not a full-video or cross-video view.
- Similarity is lexical and can miss paraphrases or flag common wording.
- Promotional phrases are narrow and may miss scams or flag legitimate promotion.
- No independently labelled real-world benchmark exists yet.
