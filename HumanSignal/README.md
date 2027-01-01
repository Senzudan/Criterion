# HumanSignal

**Bring the human internet back.**  
*Less artificial noise. More human voices.*

HumanSignal is a privacy-first browser extension project that reduces repetitive and deceptive promotional noise in public comment sections while preserving legitimate speech. It detects observable content patterns, not people, identities or opinions.

## Current prototype: YouTube

The extension currently:

- Analyses up to 250 currently rendered YouTube comment threads per scan.
- Detects repeated normalized wording, high-overlap near-duplicates and a narrow promotional-link pattern.
- Shows an explanation for each flagged comment.
- Collapses only strong signals by default; moderate filtering is optional.
- Provides per-comment show/hide and a restore-all action.
- Stores user settings locally and does not send comment text to a service.
- Bounds comment count, text length and text-node traversal to keep page-controlled input manageable. It fails open by restoring comment visibility if processing errors occur.

This is a **heuristic content-pattern filter**, not a validated bot detector. It cannot prove automation, identify accounts or establish intent. The synthetic fixtures are not evidence of real-world accuracy.

## Run the Python reference engine

Requirements: Python 3.11+.

```bash
cd engine
python -m pip install -e '.[test]'
python -m pytest -q
```

## Run the browser extension

Requirements: Node.js 24 or 26 and npm. Dependencies must be installed first.

```bash
cd extension
npm install
npm run typecheck
npm test
npm run build
```

Load the generated `extension/.output/chrome-mv3` directory as an unpacked extension in Chrome. Open a YouTube video, expand comments and verify the current page layout. YouTube's DOM can change, so live compatibility must be checked before relying on it.

## Project structure

- `extension/` — WXT, React and TypeScript browser extension.
- `engine/` — small Python reference implementation and tests.
- `evaluation/` — synthetic fixtures only; not a representative benchmark.
- `docs/` — product spec, research notes, architecture, privacy, detection policy, threat model and roadmap.

## Non-negotiable safety rules

1. Never classify an opinion or viewpoint as a bot.
2. Never infer a person's identity or maintain account blacklists.
3. Never report, block, reply to or vote on a user's behalf.
4. Never treat AI-assisted writing as proof of spam or automation.
5. Explain every flag and make every filtering action reversible.
6. Keep processing local; no hidden telemetry or comment-text uploads.
7. Fail open: if analysis fails, leave comments visible.
8. Do not claim measured accuracy until independent evaluation supports it.

See the [CI/CD guide](docs/CI_CD.md) for automated checks and tagged GitHub Releases. Read [the product specification](docs/PRODUCT_SPEC.md), [safe-code rules](docs/SAFE_CODE.md), [research notes](docs/RESEARCH_NOTES.md), [privacy policy](docs/PRIVACY.md) and [roadmap](docs/ROADMAP.md).

## License

Apache-2.0. See [LICENSE](LICENSE).
