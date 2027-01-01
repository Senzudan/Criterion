# CI and release automation

## CI checks

GitHub Actions runs separate jobs:

- Extension: Node.js 24 and 26; dependency install, WXT/TypeScript typecheck, Vitest and production build.
- Python engine: Python 3.11, 3.12 and 3.13; package install, pytest and compile.
- Research classifier: Python 3.12; scikit-learn/numpy install, CSV/feature tests and compile.
- Static site: JavaScript syntax and required Projects/Wiki/site asset checks.
- Repository hygiene: rejects dependency caches, local data exports and attribution/co-author strings.

The workflow runs on every branch push and pull request with read-only repository permissions and cancellation of obsolete runs for a ref.

## Release automation

A tag named humansignal-vX.Y.Z runs the extension package and GitHub Release workflow. The archive is a Chrome extension ZIP; it does not publish to the Chrome Web Store, deploy a backend or upload comment data. A store submission remains a separate reviewed process. Rename the tag convention in a future release cycle to criterion-vX.Y.Z once the legacy workflow file is retired.

## Static project portal

Projects and Wiki tabs are source-controlled in site/. The site is dependency-free and validated by CI. This does not mean it is publicly hosted. GitHub Pages must be enabled in repository settings and the deployed URL smoke-tested.

## Branch protection

Require PRs and passing extension, engine, research, site and hygiene jobs on main. Disable force pushes and branch deletion. The current GitHub connection did not confirm legacy branch-protection settings; configure and verify them in repository settings.

## Release gate

Do not publish until the release commit passes CI; the extension is tested in a clean Chrome profile; navigation/progressive loading/node reuse/viewport/restore paths pass; network inspection confirms no comment body or link destination leaves the browser; a rights-cleared held-out dataset supports measured error rates; and YouTube Terms, Chrome Web Store rules, permissions, disclosure and privacy policy have been reviewed.
