from humansignal.detector import analyze, normalize


def test_exact_repeat_has_explanation_and_weak_pair_strength():
    text = "This is a sufficiently long repeated comment."
    results = analyze([("a", text), ("b", text)])
    assert results[0].signals[0].code == "exact-repeat"
    assert results[0].signals[0].strength == "weak"
    assert "first rendered copy" in results[0].signals[0].explanation


def test_short_common_phrases_are_not_repetition_evidence():
    results = analyze([(str(i), "First") for i in range(50)])
    assert all(not result.suspicious_pattern for result in results)


def test_exact_repeat_three_is_moderate_and_five_is_strong():
    text = "A sufficiently long repeated phrase that passes the word floor."
    three = analyze([(str(i), text) for i in range(3)])
    five = analyze([(str(i), text) for i in range(5)])
    assert three[0].signals[0].strength == "moderate"
    assert five[0].signals[0].strength == "strong"
    assert three[0].first_in_group is True
    assert three[1].first_in_group is False


def test_zero_width_and_character_runs_normalize():
    assert normalize("He\u200Blllllllo!!!!!") == "Helllo!!!"


def test_emoji_dense_comment_gets_weak_review_cue():
    result = analyze([("a", "I loved this so much 😂😂😂✨✨")])[0]
    signal = next(signal for signal in result.signals if signal.code == "emoji-style")
    assert signal.strength == "weak"


def test_repeated_emoji_sequence_across_three_comments_is_moderate():
    texts = ["🔥🔥🔥🚀🚀🚀"] * 3
    results = analyze([(str(i), text) for i, text in enumerate(texts)])
    assert any(signal.code == "emoji-pattern" and signal.strength == "moderate" for signal in results[0].signals)


def test_single_emoji_is_not_flagged():
    result = analyze([("a", "Great work 😊")])[0]
    assert not result.suspicious_pattern


def test_link_alone_is_not_a_signal():
    result = analyze([("a", "Here is the documentation https://docs.example.org")])[0]
    assert not result.suspicious_pattern


def test_promotional_phrase_with_link_is_moderate_once():
    result = analyze([("a", "Claim now and visit my channel https://promo.example")])[0]
    signal = next(signal for signal in result.signals if signal.code == "promo-link")
    assert signal.strength == "moderate"
    assert signal.host == "promo.example"


def test_repeated_promotional_phrase_and_host_is_strong():
    items = [(str(i), "Claim now at my channel", ["promo.example"]) for i in range(3)]
    results = analyze(items)
    signal = next(signal for signal in results[0].signals if signal.code == "promo-link")
    assert signal.strength == "strong"


def test_near_duplicate_group_of_three_is_moderate_not_strong():
    texts = [
        "The camera quality was excellent and the battery lasted throughout the entire test today.",
        "The camera quality was excellent and the battery lasted throughout this entire test today.",
        "The camera quality was excellent and the battery lasted throughout the complete test today.",
    ]
    results = analyze([(str(i), text) for i, text in enumerate(texts)])
    assert any(signal.code == "near-repeat" and signal.strength == "moderate" for signal in results[0].signals)
    assert all(signal.strength != "strong" for result in results for signal in result.signals if signal.code == "near-repeat")


def test_overlong_comment_is_skipped():
    result = analyze([("a", "x" * 2_001)])[0]
    assert result.skipped == "too-long"
    assert not result.signals


def test_batch_is_limited_to_250():
    comments = [(str(i), f"Unique message number {i} with enough words for this test.") for i in range(260)]
    assert len(analyze(comments)) == 250


def test_duplicate_adapter_ids_do_not_inflate_exact_group():
    text = "This is a sufficiently long repeated comment."
    results = analyze([("same", text), ("same", text)])
    assert not results[0].suspicious_pattern
    assert not results[1].suspicious_pattern
