# Criterion second-review guide

This guide is for the 120-row second-review queue. It is deliberately separate from the source project's historical policy labels.

## Labels

- **Spam** — the comment's main purpose is unsolicited promotion, a deceptive solicitation, an off-platform recruitment/contact push, a repetitive campaign message or another clear attempt to obtain clicks, views, subscriptions, money or personal details.
- **Benign** — ordinary discussion, a relevant link, a joke, a fan reaction, a meme, an emoji reaction, or legitimate promotion that is part of the discussion.
- **Unsure** — the text lacks enough context, language nuance changes the interpretation, or the available evidence does not support either decision.

Judge the comment, not the person. Never infer account automation, bot identity, intent beyond the words, or whether a human or AI wrote it.

## Review procedure

1. Read the comment as supplied. Do not look up the author or destination of a link.
2. Choose exactly one label.
3. Add one or more reason tags from the workbench. Add a short note for Unsure.
4. Do not discuss labels with the other reviewer before both exports are saved.
5. Preserve the same imported queue order in both workbench sessions.
6. Merge the two exports. The merge tool checks exact queue coverage, valid reason tags and queue safety. It does not verify reviewer identity or independence. Any disagreement goes to a third reviewer for adjudication.

## Reason tags

- `self_promotion` — unrelated promotion of the author's channel, work or content.
- `off_platform_contact` — an invitation to follow, join, visit or contact on an external platform.
- `financial_solicitation` — an offer, referral or request involving money or rewards.
- `engagement_bait` — a like, view or subscriber target used to solicit engagement.
- `legitimate_promotion` — a relevant fan or community announcement.
- `useful_link` — a link that appears relevant to the discussion.
- `ordinary_discussion`, `emoji_reaction` and `meme_or_community_phrase` — ordinary discussion or fan expression.
- `language_uncertain` and `other` — insufficient context or a supported reason not covered above.

## False-positive safeguards

- Emoji presence is not spam evidence.
- A ticker or financial word alone is not spam evidence.
- Mentioning WhatsApp or Telegram alone is not spam evidence.
- A useful link is not automatically spam.
- Short comments and ordinary enthusiasm are not automatically spam.
- A model score or rule match never overrides the reviewer's evidence.

## Reporting

Report the three label counts, unsure share, raw agreement and Cohen's kappa between the submitted exports. These statistics do not prove that the exports came from distinct human reviewers. Show disagreement reasons and adjudicated results separately. Keep original reviewer answers; never overwrite them with the adjudicated label. Do not use the AI provisional annotation file as a reviewer export or hidden adjudicator.
