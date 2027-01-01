# Labelling guide

## Purpose

Label observable comment content in context, not the author. The task is spam-pattern classification. Do not infer whether a person is human, a bot or using AI.

## Labels

- Spam — clearly unsolicited, repetitive, deceptive or primarily designed to redirect viewers to unrelated promotions, scams or engagement bait.
- Benign — a normal response, question, opinion, joke, emoji reaction, meme, useful link or legitimate promotion relevant to the video/conversation.
- Unsure — context is missing or two reasonable reviewers may disagree.

## Review process

1. Review the comment and its surrounding group/conversation where lawfully available.
2. Two reviewers label each item independently.
3. A third reviewer resolves disagreements; preserve both original labels and disagreement rate.
4. Record reason codes, not an author judgement.
5. Remove usernames, channel IDs, profile links and other direct identifiers before import.
6. Keep source/video group metadata so train, validation and test splits can be grouped by source.
7. Retain raw text only as allowed by source terms and approved retention.

## Suggested reason codes

- repeated_copy
- financial_solicitation
- off_platform_contact
- impersonation
- engagement_bait
- emoji_reaction
- meme_or_community_phrase
- ordinary_discussion
- useful_link
- legitimate_promotion
- language_uncertain
- other

## Important emoji rule

Emoji count, emoji-only comments, emoji share or expressive emoji use are not spam labels by themselves. A repeated emoji template across many comments may be a pattern to review, but context determines whether it is spam or a community meme, celebration, chant or normal reaction.

A high-quality evaluation deliberately includes benign emoji-heavy samples. Otherwise the classifier can learn the dangerous shortcut “emoji means spam”.

## Quality checks

- Include single-emoji comments, emoji-only reactions, long emoji strings, repeated chains, memes and celebrations.
- Include Tamil-English, Kannada-English, Malayalam-English, Romanized Tamil, Hinglish and mixed-script samples only where labels and permissions fit.
- Include tickers, money terms, suspicious contact invitations and benign financial discussion.
- Include short phrases, copied quotations, useful links and legitimate promotions.
- Track reviewer agreement and the Unsure share. Do not discard disagreement to improve metrics.
