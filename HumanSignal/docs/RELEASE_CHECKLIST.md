# Release checklist

## Automated quality

- [ ] Python engine tests pass on 3.11, 3.12 and 3.13.
- [ ] Extension typecheck, Vitest and production build pass on Node 24 and 26.
- [ ] Research classifier CSV/feature tests pass.
- [ ] Static site syntax and asset checks pass.
- [ ] Repository hygiene rejects raw comment corpora, API keys, caches and local data exports.

## Browser validation

- [ ] Install unpacked extension in a clean Chrome profile.
- [ ] Test current top-level YouTube comment selectors against live markup.
- [ ] Verify text nodes and image alt text both expose emoji.
- [ ] Verify 250-item batches and next-batch control.
- [ ] Verify progressive load, edit, element reuse, navigation and sort changes.
- [ ] Verify first rendered duplicate remains visible.
- [ ] Verify in-viewport comments are badged, never automatically collapsed.
- [ ] Verify Clean, Focus, Label only, Inspect and Off.
- [ ] Verify user's Show choice remains sticky for the video session.
- [ ] Verify “This was wrong” restores content and increments only a local aggregate counter.
- [ ] Verify Restore all and Off restore every hidden comment.
- [ ] Inject storage/selector/detector failures and confirm fail-open.
- [ ] Inspect network activity and confirm no comment body or link destination leaves the browser.

## Data, privacy and distribution

- [ ] Review dataset provenance, licence, collection terms, retention, personal-data fields and label validity.
- [ ] Include benign emoji-heavy comments and multiple languages in held-out evaluation.
- [ ] Complete two-reviewer annotation and report disagreement.
- [ ] Publish precision, benign false-positive rate, recall, confidence intervals and limitations.
- [ ] Review YouTube Terms and Chrome Web Store requirements for a page-modifying extension.
- [ ] Publish first-run disclosure and privacy policy matching the code.
- [ ] Enable required branch protection/checks for main.
- [ ] Deploy the static project portal only after GitHub Pages is enabled and hosted site is smoke-tested.

## Release rule

Criterion is a heuristic content-pattern reader, not a bot detector or human-authenticity classifier. No measured accuracy claims or store release before automated, browser, data, privacy and platform gates pass.
