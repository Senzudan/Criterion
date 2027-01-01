# Criterion reviewed dataset pilot

This folder contains a historical audit reference, a label-free human-review queue, and a separate provisional AI annotation file. None is loaded by the browser extension.

Read [DATA_CARD.md](DATA_CARD.md) first for scope, counts, provenance, limits and permitted use.

## 1. Historical single-reviewer audit reference

reviewed_comments.jsonl contains **866 comments with an explicit review decision** from the published YouTube Spam Collection audit:

- 576 Spam, 289 Benign and 1 Unsure.
- 274 reviewed validation rows from one video.
- 581 reviewed test rows from two videos.
- 11 reviewed training rows are only audit-flag examples; they are not a representative training set.

The source audit describes one reviewer who also wrote the policy. It is not a two-reviewer dataset and must not be described as independent ground truth. Three records have their text withheld in this repository snapshot and are excluded from text-based scoring; their source review labels remain in the manifest totals. The original dataset contains 1,956 English comments from five music videos collected during 2013–2015. It is useful as a historical label-quality baseline, not as evidence of modern spam performance.

Each record keeps the original source label separate from the review label. Do not silently substitute the reviewed label for the original one. The reviewer used the external project's policy v1.1; this policy is not Criterion's product policy.

## 2. Label-hidden second-review pilot

review_queue.csv contains 120 previously unaudited comments sampled from the original training portion, balanced across the two source groups and both original labels. No source labels are included in the CSV. The upstream labels are public, so this is not cryptographically blinded; reviewers must not look them up.

Give the exact same CSV independently to two reviewers. They should not discuss or reveal their labels until both exports are complete. The repository also contains a separate provisional AI annotation file for this queue, so reviewers with repository access must finish and export their own labels before opening that file. The merge tool cannot verify that the two exports came from distinct people.

1. Open site/research-lab/index.html in a browser.
2. Import HumanSignal/data/review_queue.csv.
3. Label Spam, Benign or Unsure and select reason tags.
4. Export each reviewer's work to separate files. Do not overwrite either export.
5. Join them with:

       python HumanSignal/data/merge_reviewers.py \
         --reviewer-a labels/reviewer-a.csv \
         --reviewer-b labels/reviewer-b.csv \
         --output labels/merged.csv

The merge reports observed agreement and three-label Cohen's kappa between the submitted exports. It enforces full queue coverage and valid reason tags, but it cannot verify reviewer identities or independence. Disagreements are marked for a third-person adjudication; do not auto-resolve them by majority vote when only two reviewers exist.

6. Prepare only the disagreement rows for the third reviewer:

       python HumanSignal/data/prepare_adjudication_queue.py \
         --merged labels/merged.csv \
         --output labels/adjudication_queue.csv

7. The third reviewer imports that queue into the same local workbench and exports labels. Apply those adjudications with:

       python HumanSignal/data/apply_adjudication.py \
         --merged labels/merged.csv \
         --adjudicator labels/adjudicator.csv \
         --output labels/adjudicated.csv

The final file preserves both initial labels and the third reviewer's decision. The third reviewer, not a majority-vote rule, supplies the final label for each disagreement.

## 3. Provisional AI annotations

`ai_annotations.json` contains provisional labels for the exact 120-row queue revision recorded by SHA-256:

- 38 Spam, 61 Benign and 21 Unsure.
- Each record stores the queue item ID, source group, language, text hash, reason codes, a short rationale and a qualitative confidence band. It does not duplicate comment text.
- A same-model adversarial false-positive check was used as a self-review. It is not an independent second reviewer.
- Provenance records one model reviewer, zero independent reviewers and no human review. These labels are not ground truth.

Do not use these annotations to report classifier accuracy, precision, recall, F1, false-positive rate or inter-annotator agreement. They are for workflow development and qualitative policy review only. The label-free CSV remains separate, but the companion annotation file is visible in this repository; human reviewers should complete their own pass before looking at it. Upstream source labels are public, so the queue is not cryptographically blinded.

Validate the annotations independently with:

    python HumanSignal/data/validate_ai_annotations.py

`validate_dataset.py` also checks that the annotation hashes and queue revision still match.

See [AI_LABELING_GUIDE.md](AI_LABELING_GUIDE.md) for label definitions and safeguards, and [AI_REVIEW_PROTOCOL.md](AI_REVIEW_PROTOCOL.md) for the versioned annotation procedure.

## Build and validate

The builder downloads only the three pinned CSV files from the audited source repository. It uses no YouTube API and does not scrape live comments. Raw source CSVs are temporary unless a source directory is explicitly supplied.

    python HumanSignal/data/build_dataset.py
    python HumanSignal/data/validate_dataset.py
    python -m unittest discover -s HumanSignal/data -p 'test_*.py'

To score a classifier, write a CSV with columns id,prediction, where prediction is Spam or Benign. Then run:

    python HumanSignal/data/evaluate_predictions.py \
      --split test \
      --predictions predictions.csv

The evaluator refuses to score Unsure rows, refuses incomplete or extra IDs, and reports both overall and per-video metrics. Keep the test split untouched until the detector and thresholds are frozen.

## Data minimisation and licence

The UCI source data and the published audited release identify CC BY 4.0. Attribution is recorded in manifest.json. Author names and comment IDs are removed; full URL paths and query strings are reduced to host-only markers; email addresses, phone-like strings and @handles are redacted. A narrow set of sensitive terms is masked. Three entire comment texts selected by the repository safety filter are replaced with a neutral withholding marker and excluded from scoring. Labels and source-group identity are retained for evaluation.

Do not commit private reviewer exports, workbooks, raw source CSVs or any new user identifiers. The source files are pinned to one upstream commit for reproducibility.

## Boundaries

- The extension uses only its existing small pattern vocabulary; it does not load this folder.
- This reference set is single-reviewer and historical. It cannot support claims about present-day multilingual or emoji-heavy YouTube spam.
- The queue CSV itself remains label-free; the companion AI file contains provisional single-model labels only. Do not claim Criterion double-reviewed or human-adjudicated labels until real human exports are received and adjudicated.
- Three historical source records are retained for audit counts but their text is withheld by a safety filter and excluded from text-based scoring.
