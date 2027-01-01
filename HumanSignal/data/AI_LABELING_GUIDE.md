# Criterion provisional AI annotation guide

## Purpose

This file defines the label policy used for the separate provisional annotations in `ai_annotations.json`. The annotations are linked to the exact label-hidden queue revision by SHA-256 hashes. The file stores no comment text.

These labels are a single-model research aid. They are not human annotations, independent ground truth, or a measure of Criterion's classifier performance.

## Labels

| Label | Use when |
|---|---|
| **Spam** | The comment clearly makes an unsolicited, unrelated promotion or solicitation: channel growth, off-platform follows, unrelated app or product promotion, referral-style financial offers, or engagement bait. |
| **Benign** | The comment is not spam: ordinary on-topic discussion, criticism, a joke, a fan reaction, a relevant link, or a relevant fan/community announcement. This is a spam label only; it does not endorse the comment's tone, accuracy or quality. |
| **Unsure** | The text does not establish intent or destination. Use it for bare links, ambiguous fundraising requests, unclear fragments, or claims that cannot be verified from the comment alone. |

Do not infer bot identity, automation, account ownership, author intent beyond the visible comment, or whether a person or model wrote it.

## False-positive safeguards

- Emoji presence, short length, enthusiasm, spelling errors and capitalization are not spam evidence by themselves.
- Negative opinions and criticism are not spam merely because they are hostile or unpopular.
- A link is not automatically spam. Consider whether the text establishes a relevant destination and promotional purpose.
- A personal fundraiser may be legitimate. Do not call it deceptive without evidence.
- Fan voting, fan art, birthday events and relevant community announcements can be legitimate promotion.
- A request for subscriptions or follows to an unrelated channel is promotional even when phrased politely.
- If the context does not decide the case, use **Unsure**.

## Reason codes

| Code | Meaning |
|---|---|
| `self_promotion` | Unrelated promotion of the author's channel, work or content. |
| `off_platform_contact` | Request to follow, join, visit or contact on an external platform. |
| `financial_solicitation` | Product sales, referral offers or requests involving money or rewards. |
| `engagement_bait` | A subscriber, like or view target used to solicit engagement. |
| `legitimate_promotion` | Relevant fan/community event or announcement. |
| `useful_link` | A link that appears relevant to the discussion. |
| `ordinary_discussion` | Ordinary opinion, question, criticism or conversation. |
| `emoji_reaction` | An ordinary reaction where emoji are part of the expression. |
| `meme_or_community_phrase` | A recognizable community phrase or joke. |
| `language_uncertain` | The text or context is too unclear for a firm label. |
| `repeated_copy` | Repeated copy is evident within the supplied source context. |
| `impersonation` | Clear impersonation evidence is present in the comment text. |
| `other` | A supported reason not covered above. |

## Confidence bands

`high`, `medium` and `low` are qualitative review bands. They are not calibrated probabilities and must not be converted into confidence scores or thresholds.

## Review and provenance

Each record received a primary label and a same-model adversarial false-positive check. That second pass asks whether an ordinary-discussion or legitimate-promotion interpretation is stronger. It is a self-check, not an independent annotator. The versioned process is in `AI_REVIEW_PROTOCOL.md`.

The manifest records one model reviewer, zero independent reviewers and no human review. The annotation file explicitly records `ground_truth: false` and `independent_annotation: false`.

## Permitted and prohibited use

Permitted: annotation-workflow development, qualitative smoke tests, and discussion of false-positive policy.

Do not use these labels as a gold dataset, independent agreement measurement, validation/test truth, production training labels, or evidence of current YouTube performance. Do not calculate or publish classifier accuracy, precision, recall, F1 or false-positive rate against these provisional labels.

Human review remains a separate process. Any later human exports must be kept separate, checked for complete queue coverage, compared after both reviews are finished, and adjudicated without treating this AI file as a hidden third reviewer.
