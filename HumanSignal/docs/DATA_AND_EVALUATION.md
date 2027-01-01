# Data and evaluation plan

## Dataset roles

See RESEARCH_NOTES.md for the source-by-source review.

- Historical spam labels: UCI YouTube Spam Collection.
- Indian language/register coverage: UCI Hinglish comment corpus (topic labels only).
- Emoji-aware cross-platform research: SPAMID-PAIR (Instagram, not YouTube).
- Modern candidate requiring provenance/API/label audit: the 45K YouTube comments dataset.
- Modern temporal context without spam labels: YouTube Comment Exposure v1/v2.

## Annotation

Use Spam, Benign and Unsure. The unit is a comment in visible conversation context, not an account. Two reviewers label independently; a third resolves disagreement. Store reason codes and annotator agreement; do not store author names or channel IDs in published artifacts.

## Sampling

- Sample across many videos, channels, topics, dates and comment volumes.
- Include benign emoji-heavy comments so the model cannot learn “emoji means spam”.
- Include single emoji, emoji-only reactions, repeated emoji chains, memes, celebrations, multilingual/transliterated comments, short phrases, quotations, useful links and legitimate promotions.
- Keep related videos and repeated templates grouped to avoid leakage.
- Separate train, tuning/calibration and held-out evaluation by video/source.

## Baseline model

Character TF-IDF n-grams (1–4) plus emoji/structure metadata and Logistic Regression. Keep deterministic duplicate/near-duplicate/host rules separate. Character n-grams retain punctuation, misspellings, mixed scripts and emoji sequences without assuming English word boundaries.

## Metrics

- Precision among comments collapsed by each reading mode.
- False-positive rate among benign comments, especially benign emoji-heavy content.
- Recall on labelled spam.
- Inter-annotator agreement and Unsure share.
- Per-video/source, language, topic, comment-length and emoji-density slices.
- 95% confidence intervals and sample sizes.
- Runtime p50/p95 and memory under 250-comment batches.

Do not tune on held-out test data. Do not describe decision scores as calibrated probabilities. Do not claim authorship or authenticity scores.

## Rights and retention

The research classifier is offline-only and has no downloader. API-derived data is not automatically approved for ML training or derived features. The --rights-cleared flag is an operator acknowledgement; it does not create permission. Obtain written legal/platform review where required and keep raw corpora private with documented retention/deletion.
