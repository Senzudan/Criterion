# Criterion product specification

**Owner:** Senzudan  
**Mission:** Bring the human internet back.  
**Product promise:** Less repetitive noise. Every hidden comment explained and one click away.

## Problem and initial user

A person reading public YouTube comments wants repetitive clutter to take less attention while remaining able to inspect, show and restore every comment. Criterion detects observable content patterns, never people, identity, intent or viewpoint.

## MVP

- Local analysis of rendered top-level YouTube comments only; replies are excluded.
- Read text nodes and image alt text; read anchor destinations locally, never fetch them.
- Detect exact repetition, conservative 3-word-shingle similarity, emoji-present cues, repeated emoji sequences, promotional phrase plus external-link patterns, and narrow link-free financial/contact campaign patterns.
- Every comment containing a detected emoji receives a weak “emoji present” cue. A repeated identical 3+ emoji sequence across at least three comments receives a separate moderate group signal.
- Explain every signal, keep a first-rendered example visible, and provide per-comment show/hide, “This was wrong”, and restore-all.
- Process 250 comments per user-selected batch; text over 2,000 characters is skipped and left visible.
- Keep settings and a local aggregate wrong-hide count in browser storage. Do not persist or transmit comment bodies, usernames, author IDs or browsing history.
- Show a first-run disclosure and offer Clean, Focus, Label only, Inspect and Off modes.

## Reading modes

- **Clean (default):** collapse only strong duplicate/promotional patterns, only when the comment is outside the viewport and is not the first rendered example.
- **Focus:** also collapse moderate patterns, by explicit user choice.
- **Label only:** show explanations; never collapse automatically.
- **Inspect:** show detailed evidence; never collapse automatically.
- **Off:** restore comments, clear session state and leave the page untouched.

Weak cues, including emoji presence, never trigger automatic collapsing in any mode. User-shown comments stay shown for the current video session.

## Rule contract

- Exact normalized same text: 2 copies = weak; 3–4 = moderate; 5+ = strong. Text must have at least 30 characters or six word-like segments.
- Near-duplicate group of 2 = weak; 3+ = moderate; never strong by itself.
- Campaign solicitation = moderate only when financial context + ticker-like code + call to action appear together, or an off-platform contact invitation + call to action appear together. A repeated ticker/contact key across 3+ comments is strong.
- Emoji present = weak review cue only. Same emoji sequence in 3+ comments = moderate, never strong by itself.
- Promotional phrase plus external host once = moderate; same phrase and host in 3+ comments = strong.
- Link alone, ticker alone, crypto discussion alone, contact-app mention alone, emoji alone, short common phrases and viewpoint are not spam signals.
- Exact-repeat grouping includes external link hosts so identical text with different destinations is not merged.

Strength labels are policy tiers, not probabilities. Never emit bot, human, AI-authorship, identity or intent judgements.

## Explicitly excluded

- Human-vs-AI authorship scores or authenticity badges.
- Political, religious, identity, demographic, sentiment or viewpoint classification.
- Account reputation, blacklists, cross-site identity matching or public accusations.
- Automatic reporting, blocking, voting, replying or other actions for the user.
- Remote model calls, telemetry, hidden collection or comment-text uploads.
- Training on YouTube API data without a compliance review for the intended derived use.

## Quality gates

1. The first rendered duplicate remains visible; render order is not claimed to be publish order.
2. No comment already in the reader's viewport is automatically collapsed.
3. A reader's show choice beats automated policy for the current video.
4. Every collapse has an explanation and working restore action.
5. Treat page text as untrusted input; render as text, never HTML.
6. If settings, selectors or analysis fail, fail open.
7. No comment text or link destination is sent to Criterion.
8. No new browser permission without a documented need and review.
9. Live browser validation, network/privacy review and representative held-out evaluation are release gates.

## Evidence and success measures

Prototype success is bounded work, deterministic rules, a working restore path, zero comment-text network egress, accessibility and clear explanations. Later measures include precision at each mode, benign false-positive rate, spam recall, annotator agreement, confidence intervals, source/video slices, language/emoji-density slices and p95 processing time. No real-world accuracy claim is made from synthetic fixtures or automated labels.
