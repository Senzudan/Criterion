# CI and release automation

## Pull request and push checks

GitHub Actions runs three independent CI jobs:

- Extension: Node.js 24 and 26, dependency installation, WXT/TypeScript type-check, Vitest unit tests and production build.
- Python engine: Python 3.11, 3.12 and 3.13, package installation, pytest and bytecode compilation.
- Repository hygiene: rejects committed dependency directories, interpreter caches and local OS metadata.

The workflow has read-only repository permissions and cancels obsolete runs for the same ref. CI runs on every branch push and pull request.

## Release automation

Creating a tag named `humansignal-vX.Y.Z` runs the release workflow. The workflow repeats extension type-checking and tests, builds the Chrome extension, creates a WXT ZIP package, verifies that a ZIP exists, uploads the package as a temporary Actions artifact, then publishes a GitHub Release with generated notes and the ZIP attached.

The release workflow does not publish to the Chrome Web Store, request broader browser permissions, deploy a server, or upload comment data. Store publication remains a separate, manually reviewed process.

## Dependency updates

Dependabot checks npm, pip and GitHub Actions dependencies weekly. Dependency updates still require passing CI and human review. Do not merge automated updates solely because the bot opened a pull request.

## Branch protection recommendation

On the repository default branch, require pull requests and require all three CI jobs to pass before merge. Disable force pushes and deletion of the default branch. Keep administrator bypass deliberate and limited. These controls are repository settings and cannot be enabled by a workflow file alone.

## Release gate

Do not publish the extension to a browser store until all of the following have been completed:

1. CI passes on the intended release commit.
2. The built package is installed in a clean Chrome profile and tested against current YouTube comment markup.
3. Filtering can be disabled and every hidden comment restored.
4. No comment content leaves the browser; verify the network panel during a test session.
5. Manual false-positive review is completed on a labelled, rights-cleared dataset.
6. Store listing permissions and privacy disclosures match the actual extension.
