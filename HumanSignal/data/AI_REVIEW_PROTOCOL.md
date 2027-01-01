# Criterion AI annotation protocol v1

## Scope

This protocol applies only to the 120-row `review_queue.csv` pilot. The annotation pass uses only the sanitised comment text, source-group name and language supplied in that queue. It does not use the source dataset's original labels, author metadata, author identity, or link destinations.

The result is a provisional single-model annotation artifact. The same model performed the primary pass and the adversarial false-positive check. This is not independent annotation, human review, consensus, or ground truth.

## Primary decision

For each row, assign exactly one label:

- **Spam**: clear unsolicited, off-topic promotion or solicitation, such as channel growth, off-platform follows, unrelated app or product promotion, referral-style offers, or engagement bait.
- **Benign**: not spam. This includes ordinary discussion, relevant fan participation, criticism, jokes, emoji reactions and relevant links. Benign is not an endorsement of a comment's tone, truth or quality.
- **Unsure**: the supplied text does not establish the destination, intent or relevance well enough to support either binary label.

Do not infer bot identity, automation, authorship, account ownership or intent beyond the supplied text. Do not visit links or reconstruct removed URL paths.

## Reason codes

Use one or more supported reason codes:

- `self_promotion`
- `off_platform_contact`
- `financial_solicitation`
- `engagement_bait`
- `legitimate_promotion`
- `useful_link`
- `ordinary_discussion`
- `emoji_reaction`
- `meme_or_community_phrase`
- `language_uncertain`
- `repeated_copy`
- `impersonation`
- `other`

A reason code identifies the evidence category; it does not independently determine the label.

## False-positive challenge

After the first label, challenge it before recording it:

1. For **Spam**, ask whether the text could instead be ordinary discussion, a relevant link, a fan/community event, legitimate promotion, or an uncertain fundraiser. Downgrade to **Unsure** when that alternative cannot be ruled out from the supplied text.
2. For **Benign**, ask whether the comment contains a clear unrelated call to visit, follow, subscribe, buy, download, or sign up. Change the label only when the promotional action is explicit in the text.
3. For **Unsure**, ask whether the text itself resolves relevance or intent. Keep **Unsure** when it does not.
4. Never use emoji, spelling quality, capitalization, short length, enthusiasm or negative sentiment alone as spam evidence.

## Confidence band

Record `high`, `medium` or `low` as a qualitative review band. It is not a probability, is not calibrated, and must not be used to set a classifier threshold.

## Required record fields

Each record stores:

- Queue item ID, source group and language.
- SHA-256 of the exact sanitised queue text.
- One label, one or more reason codes, a qualitative confidence band and a concise rationale.
- A same-model self-review status and note.

Comment text is not duplicated in `ai_annotations.json`.

## Limits

- The annotation file is visible in this repository; it is not a blinded human-review key.
- Original source labels are also public upstream.
- The annotation process cannot prove reviewer independence or human agreement.
- No classifier metrics may be computed against these provisional labels.
- Do not use these annotations as production training labels or as a claim about current YouTube performance.
- The safety screen is conservative and incomplete; its checks do not replace a full semantic moderation review.
