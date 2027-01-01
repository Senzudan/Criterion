# Research notes and dataset review

**Review date:** 2027-01-01  
**Purpose:** choose evidence sources without mistaking dataset size, automated labels or public downloads for permission.

## What the datasets offer

| Source | Size / recency | Labels and signals | Criterion use |
|---|---|---|---|
| UCI YouTube Spam Collection | 1,956 comments, five videos; collected in 2015, donated 2017 | Spam/ham labels | Historical smoke test only; too small and old for a current benchmark |
| YouTube Comments Dataset 45K | 45,005 rows; 5,918 videos; 66 channels; 55 detected languages; dates through 2025 | Card describes spam labels from regex/score rules and automated sentiment/toxicity labels; includes author, ID and channel/video fields | Audit candidate, not ground truth. Quarantine pending provenance, API terms, privacy and label review |
| YouTube Comment Exposure | v1: 1,345,353 comments from 633 videos; v2: 7,152,754 rows across 6,240 videos, English/Japanese/Chinese, collected 2026 | Timing, likes, ranks and limited hashed author fields; no spam labels | Modern context study only if terms permit; not a spam classifier corpus |
| UCI Hinglish cookery comments | 9,800 comments from two Indian cooking channels; donated 2019 | Seven manually assigned topic categories, not spam/benign labels | Language/register false-positive tests; never remap topic labels to spam |
| SPAMID-PAIR | 72,874 Indonesian Instagram post/comment pairs, 2022 | Two reviewers labelled spam; Unicode and emoji fields | Cross-platform emoji research, not a YouTube corpus |

A recent YouTube corpus with usable human spam labels was not established by this review. The 45K source is a candidate for audit; automated labels and API-derived fields make it unsuitable as a ready-made gold benchmark.

## Emoji and modern writing

Emoji can convey tone, humour, group identity, turn-taking, sarcasm, emphasis and short-form reactions. Criterion therefore applies two levels:
1. Any detected emoji gets a weak “emoji present” cue. It is visible but never causes hiding.
2. The same 3+ emoji sequence across at least three comments gets a separate moderate group pattern. It is not strong by itself.

Character n-grams retain emoji and punctuation for the offline baseline. A reviewer must distinguish spam from community memes, chants, celebrations and ordinary reactions.

## Recommended classifier baseline

- Character TF-IDF n-grams from 1–4 characters.
- Logistic Regression with class balancing.
- Explicit emoji count/share/emoji-only, links, punctuation, uppercase share, repeated-character run and text-length features.
- Keep deterministic repetition/group rules separate and inspectable.
- GroupKFold by video/source; never random-split comments from one video across train and test.
- Treat classifier outputs as decision scores, not calibrated probabilities.
- No human-vs-AI classifier and no authorship score.

The offline research script requires a local CSV and a --rights-cleared acknowledgement. That flag is an operator reminder, not legal permission.

## YouTube API and browser-policy boundary

The uploaded collector uses YouTube Data API v3 and derives emoji counts, duplicate counts and review-priority features. Current YouTube API Services Developer Policies restrict API-client storage of covered API Data (including a 30-calendar-day refresh/delete requirement) and prohibit API clients from creating new/derived data or metrics from API Data. They also restrict scraping YouTube applications and API-client changes to the YouTube interface without prior written approval.

Those clauses govern API clients and API Data. Criterion's extension does not call the YouTube Data API. That does not settle whether a page-modifying extension is permitted under YouTube's separate Terms, Chrome Web Store rules or other requirements. Keep the uploaded API collector paused pending written policy review; separately review the extension before public distribution.

## Annotation and evaluation

- Labels: Spam, Benign, Unsure.
- Two independent annotators label in context; a third resolves disagreements.
- Never label authors or infer identity.
- Include benign emoji-heavy messages, multilingual comments, copied quotations, short comments, relevant links, memes and legitimate promotions.
- Split by video/source to prevent near-duplicate leakage.
- Report precision among collapsed comments, benign false-positive rate, recall, annotator agreement, confidence intervals, and language/topic/emoji-density slices.
- Keep raw comments, usernames, IDs and channel identifiers out of Git unless rights and retention are explicit.

## References

1. YouTube API Services Developer Policies: https://developers.google.com/youtube/terms/developer-policies
2. UCI YouTube Spam Collection: https://archive.ics.uci.edu/dataset/380/youtube+spam+collection
3. UCI Hinglish cookery comments: https://archive.ics.uci.edu/dataset/535/youtube+cookery+channels+viewers+comments+in+hinglish
4. SPAMID-PAIR: https://data.mendeley.com/datasets/fj5pbdf95t/1
5. YouTube Comments Dataset 45K: https://huggingface.co/datasets/atakshat11/YouTube-Comments-Dataset-45k-rows
6. YouTube Comment Exposure: https://huggingface.co/datasets/brianhliou/youtube-comment-exposure

Dataset pages are source descriptions, not an independent audit of provenance, privacy or label correctness.
