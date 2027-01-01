# HumanSignal product specification

**Owner:** Senzudan  
**Mission:** Bring the human internet back.  
**Product promise:** Less artificial noise. More human voices.

## Problem

Comment sections can be degraded by repetitive, deceptive, promotional and coordinated activity. A comment that looks unusual, uses AI assistance, contains a link, or expresses an unpopular opinion is not by itself evidence of automation. HumanSignal therefore detects observable content patterns, not people or beliefs.

## Initial user and job

A person reading public YouTube comments wants obvious repetitive and promotional spam to take up less attention, while retaining the ability to inspect and restore anything HumanSignal changes.

## MVP: YouTube browser extension

### Included

- Local analysis of up to 250 currently rendered comment threads per scan.
- Exact normalized repetition, conservative near-duplicate similarity and a narrow promotional-link signal.
- Evidence labels with plain-language explanations.
- Strong-only automatic collapsing by default; moderate threshold is an explicit user choice.
- Per-comment show/hide and restore-all actions.
- Local settings; no remote service, telemetry or comment upload.
- Clear notice that signals are not proof of automation.

### Explicitly excluded

- Declaring a person or account to be a bot.
- Political, religious, identity, sentiment or viewpoint classification.
- Account reputation scores, account blacklists or cross-site identity linking.
- Automatic reporting, blocking, voting, replying or other platform actions.
- Remote model calls, hidden telemetry or collection of private account data.
- Claims of measured accuracy before representative evaluation.

## User experience

Default mode is a clean reading experience with strong signals collapsed and a visible explanation. Users can show any individual comment or restore all comments. Moderate signals are visible but not collapsed unless the user chooses the moderate threshold. Weak signals are never automatically collapsed.

## Detection contract

The engine accepts plain comment text and opaque per-page IDs. It returns content-level signals with evidence descriptions and ordinal strength (`weak`, `moderate`, `strong`). Strength is a policy tier, not a calibrated probability. The engine must not emit `bot=true`, identity labels, or inferred intent.

## Product quality gates

1. Every automated collapse has a visible explanation and a working restore action.
2. A benign link alone never triggers a flag.
3. A single repeated pair is weak and stays visible by default.
4. Untrusted text is rendered only as text, never HTML.
5. Comment processing has explicit size and count bounds.
6. No network request contains comment text.
7. The extension's permissions are limited to storage and YouTube pages.
8. Before public release, evaluate precision and false-positive rates on independently labelled, representative data, with language and topic slices.

## Success measures

For the prototype: correctness of rules, successful restore actions, bounded processing time, zero comment-text network egress, and transparent evidence. For a later release: precision at the chosen filtering threshold, false-positive rate on benign comments, recall on labelled spam, calibration where probabilities are introduced, accessibility, and stability across YouTube layout changes. Do not set numeric performance targets until baseline data exists.
