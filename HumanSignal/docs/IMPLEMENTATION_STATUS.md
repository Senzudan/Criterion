# Implementation status

Status snapshot: 2027-01-01.

## Implemented in this workspace

- YouTube-targeted WXT browser extension source.
- Local TypeScript detector for exact duplicates, lexical near-duplicates and narrow promotional-link patterns.
- Strong-only default collapse policy and optional moderate threshold.
- Explanation labels, per-comment restore and restore-all UI.
- Local settings in browser extension storage.
- Bounded processing: at most 250 comment threads, 2,000 text characters and 256 text nodes per comment.
- Python reference detector and tests, aligned with TypeScript near-duplicate scoring.
- Fail-open content-script error handling and bounded DOM text extraction.
- GitHub Actions CI matrix for Node.js 24/26 and Python 3.11/3.12/3.13.
- Tagged GitHub Release workflow for validated Chrome ZIP packages.
- Weekly Dependabot updates for npm, pip and GitHub Actions.
- Product spec, research notes, privacy, threat model, safe-code rules, roadmap and release checklist.

## Verified here

- Python test suite: 11 passed.
- Python detector compiles and imports.
- TypeScript core modules: strict TypeScript check passed.
- Content script plus core: strict TypeScript check passed using a small local declaration stub for WXT/Chrome APIs.
- Compiled TypeScript detector runtime checks: 7 passed.

## Not verified

- Full WXT/Vitest dependency installation: npm install timed out twice in this environment; no local extension build/test was completed.
- Full extension `npm run typecheck`, `npm test` and `npm run build` using project dependencies.
- Live YouTube DOM compatibility and browser interaction.
- Firefox compatibility.
- Independent real-world benchmark performance.
- Store policy review and publication readiness.

## Repository delivery

HumanSignal is organized to live under `HumanSignal/` within `Senzudan/Criterion`, preserving the repository root README and MIT license. The repository submission and remote Actions checks are tracked separately from the local verification listed above. This workspace cannot claim live browser validation or measured real-world accuracy.
