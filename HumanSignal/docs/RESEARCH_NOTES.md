# Research notes and dataset review

Review date: 2027-01-01

## Dataset candidates

| Source | Size / date | Labels | Criterion use |
|---|---|---|---|
| [UCI YouTube Spam Collection](https://archive.ics.uci.edu/dataset/380) | 1,956 comments, five videos; 2015 corpus, donated 2017 | Spam/ham | Historical smoke test only |
| [YTCommentVerse paper](https://arxiv.org/html/2509.11057) and [Zenodo data record](https://zenodo.org/records/15678816) | 32.2M comments, 178,027 videos, 15 categories, 50+ languages; 2025 paper | No spam labels | Multilingual context only if permitted. Paper says custom web scraping. arXiv paper indicates CC BY-NC-SA 4.0 while Zenodo record metadata says CC BY 4.0; reconcile licence scope and collection basis before reuse |
| [DravidianCodeMix](https://arxiv.org/abs/2106.09460) | More than 60K Tamil-English, Kannada-English and Malayalam-English YouTube comments | Sentiment/offensive-language labels | Code-mixed false-positive challenge after data-rights review |
| [TamHateX v4](https://data.mendeley.com/datasets/rr8s9v3kg9/4) | 5,313 Tamil comments collected Sep 2025–Mar 2026 | Hate/non-hate; licence not clearly surfaced in this review | Language challenge only after rights review; non-hate is not non-spam |
| [Indonesian Emoji Emotion Comments](https://github.com/Dime07/indonesian-emoji-emotion-comments) | 13,074 YouTube/TikTok comments, all containing emoji; collected 2026 | Seven emotions; label/annotation data CC BY-NC 4.0 | Emoji-rich challenge only after platform rights review; not spam labels |
| [YouTube Comment Exposure](https://huggingface.co/datasets/brianhliou/youtube-comment-exposure) | 1.345M v1 and 7.15M v2 rows, 2026 | Timing/rank/likes, no spam labels | Context research only; searchable text and pseudonymous identifiers have privacy implications |
| [UCI Hinglish cookery comments](https://archive.ics.uci.edu/dataset/535) | 9,800 comments, two Indian cooking channels | Seven topic labels | Language/register challenge only |
| [SPAMID-PAIR](https://data.mendeley.com/datasets/fj5pbdf95t/1) | 72,874 Indonesian Instagram pairs | Two human spam annotators, emoji fields | Cross-platform only |
| [RemoveSpam 2026 report](https://removespam.app/research/youtube-comment-spam-2026) | 1.59M comments from 30 selected client channels, Oct 2025–Nov 2026 | Vendor detector decisions, no public comment-level data; report CC BY-NC 4.0 | Threat-intel hypotheses only, not independent labels |

No recent YouTube corpus with independent human spam labels and an intentionally emoji-rich benign split has been verified. Do not merge emotion, hate, sentiment, topical or vendor-generated labels into a spam target.

## Modern campaign hypotheses

The RemoveSpam report covers its own protected client channels, mostly crypto/finance/tech, so it is not representative of all YouTube. It says its own detector classified the spam and that none of a random sample of 200 recent spam comments contained a link; ticker mentions and obfuscated contact wording were observed. This supports testing link-free campaign rules, not adopting vendor labels as truth.

Criterion's heuristic requires either financial wording + ticker-like code + call to action, or off-platform contact invitation + call to action. Crypto terms, tickers, contact-app mentions and emoji alone never trigger it.

## Classifier baseline

- Character TF-IDF n-grams 1–4.
- Explicit emoji count/share/emoji-only features.
- Inspectable features for ticker shape, financial terms, calls to action, off-platform contact and Unicode confusables.
- Logistic Regression with class balancing.
- GroupKFold by video/source, not random comment splits.
- Report precision, benign false-positive rate and recall, including emoji-bearing and emoji-dense slices.
- Scores are decision-function values, not calibrated probabilities.
- No human-vs-AI authorship classifier; keep heuristics separate from model output.

## Platform and data-use boundary

The uploaded collector uses YouTube Data API v3 and derives emoji/repetition metrics. The current default API policy limits covered comment-text retention to 30 calendar days before deletion or refresh and generally prohibits API Clients from using API Data to create new/derived data or metrics. YouTube now publishes a separate conditional amendment for specific additional metrics: an audited developer with an accepted analytics use case must apply for and accept that amendment. The approved examples include selected analytics, content tags and viewer sentiment; they are not blanket permission for arbitrary model training or Criterion's custom spam/campaign metrics. Even under the amendment, comment text and other non-statistical content remain subject to the 30-day refresh/delete rule. Keep the collector paused until YouTube has confirmed that this exact use case qualifies and all required audit/amendment steps are complete.

The restrictions on scraping YouTube Applications and modifying their interfaces are written for API Clients. Criterion's current extension does not call the YouTube Data API, so we should not describe it as an API Client solely because it reads an ordinary page. That distinction does not establish permission: review YouTube's general Terms and browser-store policies separately before public distribution. The current API policy pages and amendment are linked below.

The commentThreads.list endpoint is a paginated retrieval interface, not a spam-labelled corpus. Do not rely on the deprecated likelySpam moderationStatus as a label source.

## Software comparison and licence boundary

- [YT-Spammer-Purge](https://github.com/ThioJoe/YT-Spammer-Purge) is GPL-3.0; do not copy its implementation into Criterion's MIT codebase.
- [YT-Spam-Lists](https://github.com/ThioJoe/YT-Spam-Lists) was described as MIT in secondary indexes, but upstream was not retrievable during this review. Re-check the current LICENSE and list provenance before bundling.
- [CommentBlock](https://github.com/xenova/commentblock), [YouTube Spam Remover](https://addons.mozilla.org/en-US/firefox/addon/youtube-spam-remover), and [SpamBlocker for YouTube](https://chromewebstore.google.com/detail/dcafikajbklbbchdagbjlnffpaaohblk) are comparison targets only. No code was copied.

## References

- YouTube API policies: https://developers.google.com/youtube/terms/developer-policies
- Additional policies for approved derived metrics: https://developers.google.com/youtube/terms/derived-metrics-policy
- YouTube API audit and quota extension form: https://support.google.com/youtube/contact/yt_api_form
- YouTube commentThreads.list: https://developers.google.com/youtube/data/reference/rest/v3/commentThreads/list
- Chrome Web Store policy updates: https://developer.chrome.com/blog/cws-policy-updates-2026
- YTCommentVerse paper: https://arxiv.org/html/2509.11057
- YTCommentVerse deposit: https://zenodo.org/records/15678816
