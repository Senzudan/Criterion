# Criterion reviewed data card

**Dataset:** `criterion-youtube-single-review-audit-v1`  
**Status:** historical single-reviewer reference plus an unlabelled second-review pilot  
**Version:** 1  
**Licence stated by the upstream sources:** CC BY 4.0 (attribution is recorded in `manifest.json`)

## Summary

This is a compact research reference built from the UCI YouTube Spam Collection and a published audit of its labels. It is separate from the browser extension and is never loaded by the extension.

| Measure | Value |
|---|---:|
| Original corpus | 1,956 comments |
| Original source videos | 5 |
| Time period | 2013–2015 |
| Source language | English |
| Rows with an explicit audit decision | 866 |
| Spam / Benign / Unsure review decisions | 576 / 289 / 1 |
| Corrected source labels in the reviewed subset | 88 |
| Text records available for scoring | 863 |
| Records with text withheld by repository safety filtering | 3 |

## Label and split breakdown

| Role | Spam | Benign | Unsure | Text-eligible |
|---|---:|---:|---:|---:|
| Train audit flags only | 6 | 5 | 0 | 11 |
| Validation (one source video) | 157 | 117 | 0 | 273 |
| Test (two source videos) | 413 | 167 | 1 | 579 |

The train rows are a small subset of records selected for label auditing. They are **not** a representative training set and must not be used as one. For binary scoring, the single `Unsure` row is excluded, leaving 578 text-eligible test labels. Validation has 273 text-eligible binary labels.

The source review labels are one person's application of an external policy. The reviewer also wrote that policy. They are not an independent consensus label set, nor Criterion product-policy labels.

## Annotation and provenance

The upstream audit reviewed selected comments using a written spam policy. In the reviewed subset, 576 were classified Spam, 289 Benign and one Unsure. The source audit reports 88 corrections to the original labels in the full reviewed release. Both the original source label and the audit decision are retained as separate fields.

The 120-row `review_queue.csv` is a separate pilot drawn from previously unaudited training rows, stratified by two videos and the original source label. It contains no label column. The original source labels are publicly available upstream, so this is label-hidden but not cryptographically blinded.

Two reviewers should annotate the exact same queue independently. Their exports are compared with observed agreement and three-label Cohen's kappa. Disagreements can be exported to a third reviewer; the third reviewer's decision becomes the recorded adjudication. No new Criterion double-reviewed labels are claimed until those human exports exist.

## Privacy and safety handling

- Author names and comment IDs are not included.
- URLs are reduced to host-only evidence; URL paths, queries and fragments are removed.
- Email addresses, phone-like strings and @handles are redacted.
- A narrow set of sensitive terms is masked.
- Three complete comment texts are withheld by the repository safety filter. Their source labels are retained in counts, but the rows are ineligible for text-based scoring.
- The review queue is scanned by the same safety exclusion rules before inclusion.

The filtering is deliberately conservative and is not a complete personal-data detector. Before using the corpus outside this repository, review the upstream licence and terms, the data minimisation choices and the applicable privacy requirements.

## Intended use

Use this set for historical label-quality inspection, data-pipeline tests, annotation-workflow development and limited smoke testing of comment-level spam classifications under the source policy.

Do **not** use it to claim current YouTube spam performance, multilingual performance, emoji-rich performance, bot detection, human-versus-AI authorship detection or production readiness. It contains only five old English-language music-video threads, and only 24 reviewed rows contain emoji. This is not a representative emoji-heavy benign set.

Do not treat the external audit policy as Criterion's product policy. Do not train and evaluate on rows from the same source video. Keep the validation and test source groups untouched when tuning thresholds.

## Files

- `reviewed_comments.jsonl` — 866 audit decisions with separate original and review labels.
- `review_queue.csv` — 120 label-hidden second-review candidates.
- `manifest.json` — pinned sources, attribution, counts, exclusions and limitations.
- `build_dataset.py` — deterministic builder from pinned source files.
- `validate_dataset.py` — privacy, schema, split and size validation.
- `evaluate_predictions.py` — split-safe prediction scoring.
- `merge_reviewers.py` — independent export comparison and kappa.
- `prepare_adjudication_queue.py` / `apply_adjudication.py` — third-review workflow.

See `LABELING_GUIDE.md` for review instructions and `README.md` for commands.
