# Data and evaluation plan

## Dataset roles

See RESEARCH_NOTES.md for source-level facts and licence gaps.

- UCI YouTube Spam: historical spam/ham smoke test.
- YTCommentVerse: multilingual style/context; no spam labels, scraped data and paper/deposit licence discrepancy.
- DravidianCodeMix: code-mixed sentiment/offensive labels; language challenge only.
- TamHateX v4: recent Tamil hate/non-hate labels; licence unresolved and task differs.
- Indonesian Emoji Emotion Comments: emoji-rich emotion labels; non-commercial annotation-data licence; platform terms still apply.
- YouTube Comment Exposure: modern context without spam labels; privacy and terms review required.
- RemoveSpam 2026: vendor-detected aggregate report from selected channels; threat-intel only, not ground truth.

## Annotation

Use Spam, Benign and Unsure. The unit is a comment in its conversation context, not an account. Two reviewers label independently; a third resolves disagreement. Remove author identifiers and keep source/video grouping for leakage-safe splits. The local annotation page holds the CSV in tab memory only; there is no upload or auto-save. Its labelled export uses a Base64 text column to prevent spreadsheet formula execution.

## Sampling

- Sample across many videos, channels, topics, dates and comment volumes.
- Deliberately oversample benign emoji-heavy and emoji-only reactions.
- Include memes, celebrations, fan chants, multilingual/transliterated comments, short phrases, copied quotations, useful links and legitimate promotions.
- Include link-free ticker/financial campaign hypotheses with benign financial discussion as hard negatives.
- Include obfuscated contact names and legitimate WhatsApp/Telegram discussion as hard negatives.
- Keep related videos and repeated templates grouped.
- Separate train, tuning/calibration and held-out evaluation by video/source.

## Baseline model

Character TF-IDF n-grams (1–4), emoji/structure/campaign metadata, Logistic Regression and GroupKFold by video/source. Keep deterministic duplicate, near-repeat, promotion and campaign rules separate and inspectable. The script reports emoji-bearing and emoji-dense error slices; scores are decision-function values, not calibrated probabilities.

## Metrics

- Precision among comments collapsed in each reading mode.
- False-positive rate among all benign comments, and separately among benign emoji-bearing / emoji-dense samples.
- Spam recall, inter-annotator agreement and Unsure share.
- Per-video/source, language, topic, comment-length and emoji-density slices.
- Sample sizes and 95% confidence intervals.
- Runtime p50/p95 and memory under 250-comment batches.

Do not tune on held-out test data. Do not claim human authenticity or AI authorship. No real-world accuracy claim until a rights-cleared, independent, held-out benchmark exists.

## Rights and retention

The research classifier has no downloader. API-derived data is not automatically approved for training or derived features. The --rights-cleared flag is an operator acknowledgement, not permission. Keep raw corpora private and follow source terms, legal review and documented retention/deletion schedules.


## Compact extension data pack

The extension bundles only a versioned vocabulary of promotional phrases, financial terms, action terms, contact methods and a narrow confusable-character map. Its serialized data has a hard ceiling of 2 KiB and is compiled into a few matchers once at module load. It contains no comment examples, URLs, usernames or channel data.

The 32-row synthetic fixture in HumanSignal/evaluation is outside the extension build, capped at 8 KiB, and is not training data or a real-world benchmark.


## Historical reviewed reference set

Criterion includes a minimised 866-row review reference derived from the UCI YouTube Spam Collection and a published single-reviewer audit. It contains 576 Spam, 289 Benign and 1 Unsure review decisions. The 274-row validation subset comes from one video and the 581-row test subset comes from two videos; the 11 reviewed training rows are audit flags only and must not be used as a representative training set. The source auditor was one reviewer who also wrote the policy, so this is not independent multi-annotator ground truth.

A separate 120-row label-hidden queue is provided for two independent Criterion reviewers. Its source labels are public upstream, so it is not cryptographically blinded. The queue is not considered newly labelled until both exports exist and disagreements are adjudicated. See HumanSignal/data/README.md and docs/LABELING_GUIDE.md.
