# Safe-code rules

These rules apply to every contribution.

## Keep the code simple

- Prefer small pure functions with explicit input and output types.
- Keep platform DOM selectors in the adapter; keep detection independent of the DOM.
- Avoid dependencies unless a concrete requirement cannot be met safely with platform APIs.
- Do not add an ML model, backend, database, or framework without an evidence-backed need.
- Put limits beside the code that enforces them and test the limits.

## Treat page content as hostile input

- Comment text and page attributes are untrusted data.
- Use `textContent` and text nodes; never pass comment content to `innerHTML`, `eval`, `Function`, or a dynamic import.
- Bound the number of comments and characters processed per scan.
- Never trust DOM IDs, usernames, links, or metadata as proof of identity or automation.
- Fail open: if parsing or detection fails, leave the comment visible.

## Privacy and permissions

- Process comment text locally.
- Do not send comment text, usernames, URLs, or browsing history to a server.
- No telemetry, analytics, crash reporting or remote model calls by default.
- Request only permissions needed for the current feature.
- Store only user settings and short-lived page state; do not persist comment bodies.

## Safe decisions

- Detect content patterns, not opinions, protected traits, or political positions.
- Never identify a user as a bot.
- Never create account blacklists or cross-platform identity profiles.
- Never automatically report, block, reply to, or vote on a user's behalf.
- Keep filtering reversible and show the evidence for each action.
- Weak signals never trigger automatic collapsing.

## Engineering checks

- Add a failing test before changing detection behaviour.
- Test benign edge cases and false positives, not only spam examples.
- Test restore, disable, and settings-change paths.
- Run typecheck, unit tests, Python tests and production build before release.
- Review dependency changes and extension permissions.
- Never claim a feature is working until the relevant test or manual check has passed.
