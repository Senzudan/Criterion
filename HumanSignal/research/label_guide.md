# Labelling guide

## Purpose

Label the observable comment pattern, not the author. The task is to identify spam-like content in context. Do not infer whether a person is human, a bot, or using AI.

## Labels

- Spam — clearly unsolicited, repetitive, deceptive, or primarily designed to redirect users to unrelated promotions, scams, or engagement bait.
- Benign — normal response, question, opinion, joke, emoji reaction, meme, or legitimate promotion relevant to the video/conversation.
- Unsure — evidence is ambiguous, context is missing, or reasonable reviewers may disagree.

## Review process

1. Review the comment and the surrounding group/conversation where lawful context is available.
2. Two reviewers label each item independently.
3. A third reviewer resolves disagreements; preserve the initial disagreement rate.
4. Record a short reason code, not an author judgement.
5. Remove usernames, channel IDs, profile links, and other direct identifiers from the labelling export.
6. Keep original text in private access-controlled storage only where source terms and rights allow it.

## Emoji rule

Emoji count, emoji-only comments, emoji share, or expressive emoji use are not spam labels by themselves. A repeated emoji template across many comments may be a pattern to review, but group context determines whether it is spam or a community meme, celebration, chant, or legitimate call-and-response.

## Quality checks

- Include benign emoji-heavy examples.
- Include short phrases, multilingual comments, transliteration, useful links, copied quotations, memes, and legitimate promotions.
- Track label agreement and the proportion marked Unsure.
- Do not discard disagreement to make scores look better.
- Split train, calibration and test sets by video/source.
