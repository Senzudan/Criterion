# Criterion Research Lab

This is an offline evaluation workspace. It does not download comments or include a raw comment corpus. Keep any rights-cleared labelled data outside Git.

## Candidate sources

| Dataset | Size and scope | Best use | Limitation |
|---|---|---|---|
| [UCI YouTube Spam Collection](https://archive.ics.uci.edu/dataset/380/youtube+spam+collection) | 1,956 comments from five YouTube videos; created in 2015, donated in 2017; CC BY 4.0 | Historical pipeline smoke test for spam/benign labels | Very small and old; not a modern emoji or multilingual benchmark |
| [UCI YouTube cookery comments in Hinglish](https://archive.ics.uci.edu/dataset/535/youtube+cookery+channels+viewers+comments+in+hinglish) | 9,800 comments from two Indian cooking channels; donated in 2019; seven manually assigned topical categories; CC BY 4.0 | Language/register coverage and false-positive testing | Labels are comment-topic categories, not spam labels; do not relabel categories as spam |
| [SPAMID-PAIR](https://data.mendeley.com/datasets/fj5pbdf95t/1) | 72,874 Indonesian Instagram post/comment pairs; 2022; CC BY 4.0; contains emoji-related fields and spam labels | Emoji-aware feature experiments and transfer testing | Different platform/language and post-comment relevance task; not a YouTube benchmark |
| [YouTube comment sentiment corpus](https://zenodo.org/records/19013450) | 16,652 comments from 180 videos across 2019–2024; deposited in 2026; comment text is excluded; sentiment labels are model-generated with a human-annotated subset | Understanding annotation disagreement, not training spam detection | No raw text in the deposit, and sentiment labels are not spam labels |

The public UCI YouTube spam dataset is a smoke test, not a modern target dataset. A current, rights-cleared, human-labelled YouTube spam corpus was not identified in this review. More rows from a mismatched source do not fix that gap.

## Why the API collector is not part of this workflow

Do not run the uploaded YouTube API collector or use API-derived comment features for classifier training until the intended use has been reviewed and YouTube has confirmed it is permitted in writing. The current YouTube API Developer Policies restrict creating new or derived data/metrics from API Data, limit temporary storage of other API data to 30 days, prohibit scraping YouTube applications, and require prior written approval for changes to YouTube interfaces. See the [official policies](https://developers.google.com/youtube/terms/developer-policies) and [revision history](https://developers.google.com/youtube/terms/revision-history).

That restriction applies even if a script hashes IDs or deletes text later. A 30-day deletion rule is not blanket permission to train a model or derive emoji/spam metrics.

## Baseline classifier

The research classifier uses character TF-IDF n-grams (1–4 characters), Logistic Regression, and GroupKFold by video/source. Character n-grams retain punctuation, misspellings, emoji sequences, and mixed-script fragments. It also adds explicit emoji/structure features and reports out-of-fold precision, benign false-positive rate, recall, and source slices.

Run only with data whose licence, consent, collection method, and target use have been checked:

    python -m pip install -r HumanSignal/research/requirements.txt
    python HumanSignal/research/train_classifier.py path/to/rights-cleared-labels.csv --rights-cleared

Expected CSV columns are id, video_id, text, and label. The UCI YouTube spam CSV column names are also recognized. Labels may be spam/benign, 1/0, or spam/ham.

The model outputs a decision score, not a calibrated probability. The threshold is a research parameter. Do not connect it to automatic collapsing or ship a model until it passes separate held-out evaluation with strong benign emoji coverage.

## Data hygiene

- Do not commit raw comments, IDs, usernames, channel links, API keys, or labels containing personal data.
- Keep source licence, collection basis, collection date, annotation protocol, and deletion date with each private dataset.
- Split by source/video before fitting.
- Use two independent annotators and keep an Unsure label.
- Report language, video/topic, comment-length, and emoji-density slices.
- A public dataset being downloadable does not automatically mean every downstream use is suitable; verify its licence and task fit.
