# Criterion Research Lab

Offline-only research utilities. This directory does not download comments, store an included corpus or export a deployable model. Keep labelled data private and outside Git unless source terms explicitly permit otherwise.

## Candidate dataset inventory

| Dataset | What it contains | Labels / fit for Criterion | Current use decision |
|---|---|---|---|
| [UCI YouTube Spam Collection](https://archive.ics.uci.edu/dataset/380) | 1,956 comments from five videos; source comments from 2015, donated 2017 | Spam/ham; historical baseline | Pipeline smoke test, not a modern benchmark |
| [YTCommentVerse](https://zenodo.org/records/15678816) | 32.2M comments, 178,027 videos, 15 categories, 50+ languages; ~10.8 GB SQLite | No spam labels | No import until rights review. Paper says CC BY-NC-SA 4.0 while Zenodo metadata says CC BY 4.0; reconcile licence scope and custom web-scraping origin first |
| [DravidianCodeMix](https://arxiv.org/abs/2106.09460) | More than 60K comments across Tamil-English, Kannada-English and Malayalam-English | Sentiment/offensive-language labels, not spam | Candidate language false-positive challenge after dataset licence/source review |
| [TamHateX v4](https://data.mendeley.com/datasets/rr8s9v3kg9/4) | 5,313 Tamil comments collected Sep 2025–Mar 2026; Tamil script, Romanized Tamil and code-mix | Hate/non-hate, not spam; licence unclear in this review | Quarantine pending licence/source review; non-hate is not non-spam |
| [Indonesian Emoji Emotion Comments](https://github.com/Dime07/indonesian-emoji-emotion-comments) | 13,074 YouTube/TikTok comments, all emoji-bearing, collected in 2026 | Seven emotion labels, not spam; annotation/label data CC BY-NC 4.0 | Non-commercial challenge set only after rights review; platform terms still apply to comment text |
| [YouTube Comment Exposure](https://huggingface.co/datasets/brianhliou/youtube-comment-exposure) | 1.345M v1 and 7.15M v2 rows collected in 2026 | Timing/rank/likes, no spam labels | Context only after terms/privacy review; not a default training corpus |
| [UCI Hinglish cookery comments](https://archive.ics.uci.edu/dataset/535) | 9,800 comments from two Indian cooking channels | Seven topic categories, not spam | Language/register challenge only |
| [SPAMID-PAIR](https://data.mendeley.com/datasets/fj5pbdf95t/1) | 72,874 Indonesian Instagram post/comment pairs | Two human spam reviewers; emoji fields | Cross-platform transfer study, not YouTube |
| [RemoveSpam 2026 report](https://removespam.app/research/youtube-comment-spam-2026) | Aggregate report: 1.59M comments on 30 selected client channels, Oct 2025–Nov 2026 | Provider-generated spam decisions; no public comment-level corpus; CC BY-NC 4.0 report | Threat-intel context only, not ground truth; commercial use needs permission |

No recent YouTube corpus with independent human spam labels and an intentionally emoji-rich benign split has been verified. Do not merge emotion, hate, sentiment, topic or vendor-generated labels into a spam target.

## Modern campaign patterns

RemoveSpam's report is based on its own protected channels, mainly crypto, finance and tech; it is not representative of all YouTube. Its own detector defined spam, and a random sample of 200 recent spam comments had no links; many named ticker symbols or used obfuscated contact text. Treat these as hypotheses and test fixtures, not independent labels.

Criterion now has a conservative link-free campaign cue: financial context + ticker-like code + call to action, or off-platform contact invitation + call to action. A ticker, crypto discussion, WhatsApp mention or emoji alone never triggers it. One qualifying comment is a review cue; repeated same-key patterns in a group can be stronger.

## Annotation and model workflow

1. Use only data whose text and intended use have been reviewed and approved.
2. Keep a source/video group field to prevent train/test leakage.
3. Label Spam, Benign or Unsure in context. Use two independent reviewers and adjudicate disagreements.
4. Include benign emoji-heavy comments, memes, emoji-only reactions, code-mixed text and useful links.
5. Use the site research-lab page for local-only CSV annotation. It has no backend, network calls, telemetry or auto-save.
6. The offline classifier reports emoji-bearing and emoji-dense error slices.

## Classifier baseline

The script train_classifier.py uses character TF-IDF n-grams (1–4), emoji/structure/campaign features, Logistic Regression and GroupKFold by video/source. It accepts id, video_id (or video_name/source_group), text (or the workbench comment_text_base64) and label.

    python -m pip install -r research/requirements.txt
    python research/train_classifier.py path/to/labelled.csv --rights-cleared

The flag is an operator reminder, not legal permission. Scores are decision-function scores, not calibrated probabilities. The model is not an authorship detector and is not connected to the extension.


## Compact extension data pack

The extension bundles only the short, versioned vocabulary in extension/src/core/pattern-pack.ts, with a 2 KiB serialized budget. The hand-authored 32-row synthetic regression fixture lives outside the extension build in HumanSignal/evaluation and is not training data or a benchmark.


## Curated evaluation reference

A separate 866-row minimised audit reference and a 120-row second-review queue now live in HumanSignal/data. Use the reviewer-limited source labels only for historical validation, not as modern ground truth. The train portion contains only 11 audit-flag rows. Keep the validation and test video groups untouched; the local annotation workbench is described in HumanSignal/data/README.md.
