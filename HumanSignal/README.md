# Criterion

**Bring the human internet back.**  
**Less repetitive noise. Every hidden comment explained and one click away.**

Criterion is a local-first browser extension project that surfaces repeated wording, repeated emoji sequences and promotional-link patterns in rendered YouTube top-level comments. It explains the evidence and makes every intervention reversible.

## Current prototype: YouTube

- Clean, Focus, Label only, Inspect and Off reading modes.
- Every comment containing a detected emoji receives a weak emoji-present review cue. This cue never collapses a comment.
- A repeated identical 3+ emoji sequence across at least three comments gets a separate moderate group signal.
- Exact-repeat thresholds: 2 = weak, 3–4 = moderate, 5+ = strong.
- Near-duplicate groups of 3+ are moderate and never strong alone.
- Promotional phrase plus external host once = moderate; repeated same phrase/host across 3+ comments = strong.
- First rendered/observed copy stays visible. Comments already in the viewport are badged, not automatically collapsed.
- Reads emoji text from image alt text and parses external link hosts locally without requesting destinations.
- Top-level comments only; users advance through batches of 250 loaded comments. Replies are excluded.
- Settings and wrong-hide aggregate count stay in local browser storage; comment bodies are not sent to a service.
- Unexpected processing errors restore hidden comments and remove Criterion UI. Storage failures fall back to Off.

The detector identifies content patterns, not people, identity, intent, “human writing” or AI authorship. A weak emoji cue is not a spam verdict. The current heuristics have not been validated on a representative modern labelled YouTube dataset.

## Run the Python reference engine

Python 3.11+:

    cd engine
    python -m pip install -e '.[test]'
    python -m pytest -q

## Run the browser extension

Node.js 24 or 26:

    cd extension
    npm install
    npm run typecheck
    npm test
    npm run build

Load extension/.output/chrome-mv3 as an unpacked extension in Chrome. Live YouTube DOM compatibility has not yet been verified; run the release checklist before depending on the extension.

## Local annotation workbench

Open the repository's static portal and choose Research → Open local annotation workbench. It reads a local rights-cleared CSV in the current browser tab, supports Spam / Benign / Unsure labels and exports labelled rows only when requested. No comment body is uploaded or auto-saved. The workbench ignores extra author-related CSV columns and exports the text as Base64 for spreadsheet safety.

## Dataset and labelling

The extension bundles only its versioned pattern vocabulary capped at 2 KiB serialized. Outside the extension, HumanSignal/data contains a compact 866-row single-reviewer historical audit reference and a 120-row label-hidden second-review queue. The data folder is not loaded at runtime. See data/README.md and docs/LABELING_GUIDE.md. The 32-row synthetic fixture remains in evaluation/ and is not training data.

## Research baseline

The offline research classifier is in research/train_classifier.py. It uses character TF-IDF n-grams, emoji/structure features, Logistic Regression and GroupKFold by video/source. It requires a reviewed rights-cleared local CSV and does not download comments or export a model. Read research/README.md and docs/DATA_AND_EVALUATION.md first.

Do not run the supplied YouTube API collector or train on API-derived comments/metrics without a separate source-terms and YouTube API policy review. A public download or CC BY dataset card is not a complete permission check.

## Structure

- extension/ — WXT, React and TypeScript browser extension.
- engine/ — Python reference detector.
- research/ — offline classifier, dataset source inventory and labelling guide; no raw comments.
- data/ — minimised historical audit reference, second-review queue, validation and evaluation utilities.
- evaluation/ — small synthetic regression fixtures, not a representative benchmark.
- docs/ — product, privacy, threat model, roadmap and release gates.

## Non-negotiable rules

1. Never label a person, account, viewpoint or authorship as bot/human/AI.
2. Emoji presence alone must never collapse a comment.
3. Keep a first rendered duplicate visible and do not collapse comments in the viewport.
4. Explain every flag and make every action reversible.
5. Keep processing local; no hidden telemetry or comment-text uploads.
6. Fail open if processing or selectors break.
7. Do not claim measured accuracy without a held-out, independently labelled evaluation.

See docs/PRODUCT_SPEC.md, docs/DETECTION_POLICY.md, docs/SAFE_CODE.md, docs/PRIVACY.md, docs/THREAT_MODEL.md, docs/DATA_AND_EVALUATION.md and docs/RELEASE_CHECKLIST.md.
