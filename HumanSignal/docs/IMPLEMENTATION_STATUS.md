# Implementation status

Snapshot: 2027-01-01. Check the current GitHub Actions run on the pull request for authoritative status of the latest revision.

## Implemented in the source branch

- Criterion branding, double-chevron mark, and static project portal with Overview, Projects, Wiki, Research and About tabs.
- WXT/React YouTube extension with first-run disclosure, Clean/Focus/Label only/Inspect/Off modes, local settings and reversible actions.
- Bounded top-level comment reader with image alt-text extraction, external-host parsing and local YouTube redirect unwrapping.
- Exact repetition across 250-comment batches using a page-session fingerprint index; first observed copy stays visible.
- Near-repeat, emoji-present, repeated-emoji-sequence and promotional-link signals.
- Python reference detector and offline classifier baseline with character n-grams, emoji/structure features and video-grouped validation.
- Research source inventory and annotation guide; no raw platform corpus committed.
- A 32-row synthetic regression fixture outside the extension package, plus a 2 KiB-capped runtime pattern vocabulary.
- GitHub Actions extension, engine, research and static-site validation jobs.

## Verification limitations

- Live YouTube browser/DOM compatibility has not been validated in a real Chrome profile.
- Real-browser network-panel verification is still required.
- Dataset candidates have not been cleared for Criterion training. The checked-in 32-row fixture is synthetic only; the compact runtime pattern pack is not a trained model.
- No validated modern human-labelled training set exists yet.
- Static portal source is committed, but GitHub Pages is not known to be enabled or deployed.
- Native GitHub Wiki is not enabled; the repository site contains a version-controlled Wiki tab instead.
- No store release or version tag has been created.

## Claims

No real-world precision, false-positive rate, recall, human-authenticity detection or AI-authorship detection is claimed. Synthetic fixtures and automated dataset labels are not a representative benchmark.
