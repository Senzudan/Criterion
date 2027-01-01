# Architecture

## Data flow

YouTube page → bounded adapter → text/alt-text/link extraction → page-session fingerprint index → pure detector → policy → explanation and reversible controls.

## Boundaries

- Platform selectors, navigation hints, DOM observation, link parsing and rendering stay in the adapter.
- The detector has no browser APIs and does not mutate the page.
- The detector returns content evidence, not author labels or moderation actions.
- Policy receives signal tiers, reading mode, viewport status, first-in-group status and user-shown override.
- Page-provided text is rendered as text, never HTML.
- The session index stores opaque IDs and hashed fingerprints, never comment bodies.

## Extraction and privacy

- Read top-level rendered comments only; replies are excluded.
- Read text nodes and image alt text so platform-rendered emoji are not lost.
- Read up to 20 anchor hrefs per comment and parse hosts locally. Unwrap YouTube redirect targets without requesting them.
- No comment text or link destination is sent to Criterion.
- Settings and aggregate wrong-hide count are kept in local browser storage only.

## Bounds and live updates

- At most 250 comment threads per user-selected batch.
- At most 2,000 characters and 256 DOM nodes per comment.
- Users explicitly move to the next 250 loaded top-level comments; the UI states the current batch and excludes replies.
- Fingerprints are rechecked whenever a comment element is read. If YouTube reuses a DOM element for different text, old session grouping and user overrides for that element are cleared.
- Video navigation clears session duplicate state and user overrides.
- The session duplicate index retains at most 10,000 opaque IDs/fingerprints and no source text.
- Mutation observation responds to rendered text edits and progressive loads; a rerun flag avoids dropping a page-change request while a scan is active.

## Detection signals

- Exact repeated normalized wording above the six-word or 30-character floor.
- Three-word-shingle overlap at Jaccard >= 0.85.
- A weak emoji-present cue for every comment containing a detected emoji grapheme.
- A moderate repeated-emoji-sequence signal when the same sequence appears across 3+ comments.
- Promotional phrase combined with an external host.
- External link hosts are part of exact-repeat grouping, so identical text with different destinations is not merged.

Signal strengths are policy categories, not probabilities. Emoji cues never collapse a comment. Clean mode collapses strong patterns only; Focus mode optionally collapses moderate patterns. First rendered copies and comments in the viewport stay visible.

## Fail-open behaviour

If storage cannot be read, the extension falls back to Off. If selector, detector or rendering logic throws, all hidden comments are restored, Criterion annotations are removed and the page remains visible.

## Known limitations

- The selectors have not been validated against a live current YouTube page in Chrome.
- Only rendered top-level comments are considered; users advance batches manually.
- Near-repeat matching is lexical and can group ordinary templates or miss paraphrases.
- Promotional phrases are narrow and may miss scams or flag legitimate promotion.
- Repeated emoji can be a community meme or chant; it is not proof of coordination.
- No independently labelled modern YouTube spam benchmark has been validated for Criterion.
