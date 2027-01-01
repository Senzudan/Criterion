# Labelling guide

## Purpose

Label the observable comment pattern, not the author. The task is to identify spam-like content in context. Do not infer whether a person is human, a bot, or using AI.

## Labels

- **Spam** — a comment that is clearly unsolicited, repetitive, deceptive, or primarily designed to redirect users to unrelated promotions, scams, or engagement bait.
- **Benign** — a normal response, question, opinion, joke, emoji reaction, or legitimate promotion relevant to the video or conversation.
- **Unsure** — the evidence is ambiguous, context is missing, or two reasonable reviewers may disagree.

## Review process

1. Review the comment and surrounding conversation where lawful context is available.
2. Two reviewers label each item independently.
3. A third reviewer resolves disagreements; preserve the initial disagreement rate.
4. Record a short reason code, not an author judgement.
5. Remove usernames, channel IDs, profile links, and other direct identifiers from the labelling export.
6. Keep original text in access-controlled local storage only where the source licence and collection terms permit it.

## Important emoji rule

Emoji count, emoji-only comments, emoji share, or expressive emoji use are not spam labels by themselves. A repeated emoji template across many comments may be a pattern to review, but group context determines whether it is spam or a community meme, celebration, chant, or legitimate call-and-response.

## Quality checks

- Include benign emoji-heavy examples.
- Include short phrases, multilingual comments, transliteration, links to relevant resources, and copied quotations.
- Track label agreement and the proportion marked Unsure.
- Do not discard disagreement to make scores look better.
- Keep train, calibration, and test splits separate by video or source.
