# Contributing

1. Open an issue describing the problem and expected behaviour.
2. Keep platform extraction, detection, and UI policy separate.
3. Add tests for both positive and negative examples.
4. Explain every new detection signal and its expected failure modes.
5. Never add opinion, identity, or demographic inference.
6. Do not add telemetry or remote transmission without a privacy review.
7. Run `npm test`, `npm run typecheck`, and `npm run build` from `extension/`.

Contributions that increase false positives without a measurable user benefit should not be merged.
