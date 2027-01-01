# Compact evaluation fixture

This directory contains a 32-row, hand-authored synthetic fixture for regression checks and reviewer-workflow examples. It is not scraped from YouTube, is not a real-world benchmark and is not training data.

- 10 synthetic Spam examples.
- 14 synthetic Benign examples, including emoji-bearing and code-mixed comments.
- 8 synthetic Unsure examples that deliberately need more context.
- No usernames, author IDs, channel IDs, video IDs or raw platform metadata.
- Maximum fixture size: 8 KiB; maximum comment text length: 280 characters.

Run:

    python HumanSignal/evaluation/validate_compact_corpus.py
    python -m unittest discover -s HumanSignal/evaluation -p 'test_*.py'

The extension does not load this corpus. Its runtime uses only the versioned vocabulary in extension/src/core/pattern-pack.ts, capped at 2 KiB of serialized data. This fixture is outside the extension build.

The pattern pack contains short phrases and confusable-character mappings, not a list of people, channels, URLs or account reputations. A match still requires the detector's existing combination rules; one word or emoji is never a standalone spam verdict.
