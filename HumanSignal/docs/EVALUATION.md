# Evaluation plan

Do not claim that the baseline detects bots. It detects selected textual patterns.

## Dataset requirements
- Record source, collection date, licence/permissions, annotation protocol, and known biases.
- Keep private or identifying data out of published fixtures.
- Include ordinary human repetition, memes, multilingual text, short comments, copied quotations, and legitimate promotions.
- Split by source/thread/time to reduce leakage.

## Metrics
- Precision among hidden comments (primary safety metric).
- Recall on labelled spam/suspicious patterns.
- False-positive rate on legitimate human comments.
- Coverage by language and comment length.
- Median and p95 processing latency; memory/CPU overhead.
- User restore rate and disagreement feedback.

## Release gate
Do not enable automatic collapse by default until a representative independent test set demonstrates an acceptably low false-positive rate and the team publishes the threshold rationale. Until then, default to labels or user-enabled collapsing.
