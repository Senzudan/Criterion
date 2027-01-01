# MVP scope and current behaviour

## Supported surface

The prototype targets YouTube comment threads rendered by the current desktop web interface. It is not a general-purpose cross-platform detector yet. The adapter is isolated in `extension/src/entrypoints/content.ts` so additional platform adapters can be added without coupling platform DOM selectors to detection logic.

## What it currently detects

- Exact normalized text repetition among comment threads currently loaded in the page.
- Very high token-overlap near-duplicates among currently loaded comment threads.
- External links combined with a small set of promotional phrases.
- Link-free campaign cues requiring financial context + ticker-shaped code + a call to action, or an off-platform contact invitation + a call to action. The vocabulary is shipped as a compact pattern pack capped at 2 KiB.

The system does not infer author identity, account automation, intent, political position, or whether an opinion is authentic. Signals are content-level indicators only.

## Filtering policy

- Weak signals are labelled but never automatically collapsed.
- Moderate signals are collapsed only when the user selects the moderate threshold.
- Strong signals are collapsed at either threshold.
- The default threshold is strong.
- Users can restore an individual collapsed comment.
- Disabling filtering restores visible content; disabling labels removes HumanSignal annotations.

## Known limitations

- The current sample is the set of comments rendered in the browser, not all comments on a video.
- YouTube DOM structure changes and must be regression-tested against current pages.
- Similarity is lexical, not semantic. It can miss paraphrases and can flag common phrases.
- Promotional phrase matching is deliberately narrow and may miss scams or flag legitimate promotion.
- The prototype does not use account-level or cross-video behaviour.
- The 32-row synthetic fixture is only a regression sample, not a benchmark. The extension does not bundle it. It has not been evaluated on a representative, independently labelled dataset. Do not publish accuracy claims.

## Next engineering gates

1. Add DOM adapter fixtures and browser-level tests for current YouTube markup.
2. Add language-aware normalization and a reviewed false-positive benchmark.
3. Add cluster summaries that explain group size without exposing account-level blacklists.
4. Evaluate precision/recall by language and comment type before changing default thresholds.
5. Add another platform only after its data access and platform rules have been reviewed.
