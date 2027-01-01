# Research notes and evidence

This document records the evidence that informs the current scope. Research is not proof that this prototype detects bots.

## Findings that affect the design

- YouTube defines comment spam to include high-volume, repetitive or deceptive comments used to drive traffic or engagement. Its examples include posting identical or similar promotional messages across videos. This supports targeting observable repetition and deceptive promotion rather than viewpoint.
- A study on YouTube spam detection describes promotional and contextually irrelevant comments and discusses n-gram features. It also notes that link-only filtering is easy to evade. This supports combining multiple modest signals rather than treating links as a standalone rule.
- A PLOS ONE study of Botometer reports imprecision and threshold variation, including false positives and false negatives, particularly across languages. This supports conservative defaults and avoiding universal bot labels.
- CommentBlock is an existing open-source YouTube extension for spam/scam comments. Its project notes describe more sophisticated scam conversations, illustrating that obvious keyword filtering is not a complete solution.
- Reddit's policy describes vote manipulation and coordinated activity. This is relevant to future research, but does not justify account-level detection in the first browser-extension release.

## Sources

1. YouTube Help, Spam Policies: https://support.google.com/youtube/answer/2801973
2. N-Gram Assisted YouTube Spam Comment Detection: https://www.sciencedirect.com/science/article/pii/S1877050918309153
3. The False positive problem of automatic bot detection in social science research, PLOS ONE: https://journals.plos.org/plosone/article?id=10.1371/journal.pone.0241045
4. CommentBlock source repository: https://github.com/xenova/commentblock
5. Reddit Help, Disrupting Communities: https://support.reddithelp.com/hc/en-us/articles/360043066412-Disrupting-Communities

## Evidence limitations

The cited research and policies support the problem framing and caution around false positives. They do not validate HumanSignal's current rules, thresholds, cross-language performance, or real-world accuracy. The existing fixture set is synthetic. No real-world performance claim should be made until data collection rights, labelling protocol, sampling and independent evaluation are completed.
