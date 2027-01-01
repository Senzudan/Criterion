from humansignal.detector import analyze

def test_duplicate_has_explanation():
    results = analyze([("a", "This is a sufficiently long repeated comment."), ("b", "This is a sufficiently long repeated comment.")])
    assert results[0].signals[0].code == "duplicate"
    assert "supplied sample" in results[0].signals[0].explanation

def test_isolated_opinion_is_not_flagged():
    result = analyze([("a", "I disagree, but the public transport argument is interesting.")])[0]
    assert not result.suspicious_pattern

def test_short_repetition_is_not_flagged():
    results = analyze([("a", "Nice video!"), ("b", "Nice video!")])
    assert all(not result.suspicious_pattern for result in results)

def test_repeated_cluster_is_strong():
    text = "Amazing video, subscribe for more useful content today."
    results = analyze([(str(i), text) for i in range(4)])
    assert results[0].signals[0].strength == "strong"


def test_promotional_link_is_weak_evidence():
    result = analyze([("a", "Visit my channel and claim now https://example.test")])[0]
    assert result.signals[0].code == "promotional_link"
    assert result.signals[0].strength == "weak"


def test_link_without_promotional_language_is_not_flagged():
    result = analyze([("a", "Here is the documentation https://example.test/docs")])[0]
    assert not result.suspicious_pattern


def test_comment_sample_is_bounded():
    comments = [(str(i), f"Unique comment number {i} with enough detail.") for i in range(260)]
    assert len(analyze(comments)) == 250


def test_oversized_comment_is_ignored():
    result = analyze([("a", "x" * 100_000)])[0]
    assert not result.suspicious_pattern


def test_duplicate_ids_do_not_create_duplicate_evidence():
    text = "A sufficiently long comment that is intentionally repeated."
    results = analyze([("same", text), ("same", text)])
    assert all(not result.suspicious_pattern for result in results)


def test_near_duplicate_uses_same_weak_threshold_as_extension():
    results = analyze([
        ("a", "The camera quality was excellent and the battery lasted throughout the entire test."),
        ("b", "The camera quality was excellent and the battery lasted throughout this entire test."),
    ])
    assert all(signal.strength == "weak" for signal in results[0].signals)


def test_unicode_compatibility_normalization_collapses_equivalent_text():
    results = analyze([
        ("a", "Ａ full-width comment contains repeated characters."),
        ("b", "A full-width comment contains repeated characters."),
    ])
    assert results[0].signals[0].code == "duplicate"
