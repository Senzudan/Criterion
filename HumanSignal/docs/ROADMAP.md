# HumanSignal development roadmap

## Phase 0 — Safe foundation (current)

- Finalise product contract, threat model and safe-code rules.
- Keep detection local and content-level.
- Add bounded processing and deterministic tests.
- Deliver a YouTube extension with explanations and reversible filtering.

**Exit gate:** Python tests and extension tests/typecheck/build pass; extension manually verified against current YouTube DOM; no comment-text network egress; all collapse paths restore correctly.

## Phase 1 — YouTube alpha hardening

- Add browser-level tests against saved DOM fixtures.
- Test progressive loading, nested replies, navigation without reload and DOM changes.
- Add accessibility checks and keyboard testing.
- Add a small opt-in local review workflow for users to mark false positives; keep labels local unless the user explicitly exports them.
- Profile large threads and ensure bounded work.

**Exit gate:** No known critical false-positive pattern in reviewed benign samples; performance budget documented; release checklist completed.

## Phase 2 — Evidence and evaluation

- Review dataset licences and terms before acquisition.
- Use public research datasets only when provenance, licence and platform rules permit.
- Build a documented annotation guide with at least two reviewers for ambiguous examples.
- Separate train, calibration and held-out evaluation data by source/thread to prevent leakage.
- Report precision, recall, false-positive rate, confidence intervals and language/topic slices.
- Do not call ordinal heuristic tiers calibrated probabilities.

**Exit gate:** Independently reviewed benchmark and published limitations; default threshold chosen from measured false-positive costs.

## Phase 3 — Stronger local signals

- Add character n-gram or shingle similarity only if the benchmark shows useful gains.
- Consider multilingual methods only after language-specific false-positive review.
- Explore within-thread temporal or coordination cues only where public data is available and privacy impact is justified.
- Keep each signal inspectable and independently disableable.

**Exit gate:** Each new signal improves held-out results without unacceptable harm to benign comments.

## Phase 4 — Additional platform adapter

- Research platform rules and technical access before implementation.
- Start with Reddit only after confirming allowed access and stable page structures.
- Reuse the pure detection core; keep each site's DOM integration isolated.
- Do not scrape private data or circumvent platform controls.

## Phase 5 — Optional platform service

A hosted intelligence service or developer API is not part of the current product. Revisit only if user need, lawful data access, privacy review, security design and independent evidence justify it. Never make remote processing a hidden default.
