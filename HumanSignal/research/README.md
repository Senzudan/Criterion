# Criterion Research Lab

Offline-only research utilities. This directory does not download comments, store an included corpus, or export a deployable model. Keep any labelled data outside Git.

## Candidate dataset inventory

| Dataset | Size / coverage | Label quality / task | Status |
|---|---|---|---|
| UCI YouTube Spam Collection | 1,956 comments from 5 videos; source data from 2015, donated 2017 | Historical spam/ham labels | Smoke test only; not current enough to benchmark modern emoji-rich comments |
| YouTube Comments Dataset 45K | 45,005 rows, 5,918 videos, 66 channels, 55 detected languages | Dataset card says spam labels were generated with regex/score rules; sentiment/toxicity labels are automated | Quarantined candidate. Source card says YouTube Data API v3 and includes author fields. Not ground truth. |
| YouTube Comment Exposure v1/v2 | 1.345M v1 rows; 7.15M v2 bulk rows across English, Japanese and Chinese; collected 2026 | Comment exposure/timing/rank/likes, not spam labels | Modern context only; source card flags API terms and searchable-text privacy concerns. Not a ready-to-train Criterion corpus. |
| UCI Hinglish YouTube cookery comments | 9,800 comments from 2 Indian cooking channels; donated 2019 | 7 manual topic categories, not spam/benign labels | Multilingual false-positive examples only; never map topic categories to spam |
| SPAMID-PAIR | 72,874 Indonesian Instagram post-comment pairs; published 2022 | Two human labelers, spam label, Unicode/emoji fields | Cross-platform transfer research only; not YouTube data |

Do not import raw rows from these sources into this repository. Read docs/RESEARCH_NOTES.md and docs/DATA_AND_EVALUATION.md before considering any dataset.

## Classifier baseline

The script train_classifier.py expects CSV columns id, video_id (or video_name), text, and label. Labels accepted are spam/1 and benign/ham/0; unsure rows are excluded.

Run only after source rights and collection terms are reviewed:

    python -m pip install -r research/requirements.txt
    python research/train_classifier.py path/to/rights-cleared-labels.csv --rights-cleared

It uses character TF-IDF n-grams (1–4 characters), emoji/structure metadata and Logistic Regression. Validation is GroupKFold by video/source. It prints out-of-fold precision, benign false-positive rate, recall and source slices. Scores are decision scores, not calibrated probabilities. The flag --rights-cleared is an operator reminder, not legal permission.

No training output is automatically connected to the browser extension. A future model may only be proposed after held-out evaluation demonstrates lower false-positive risk than the deterministic baseline.
