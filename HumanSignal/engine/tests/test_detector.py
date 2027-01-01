from humansignal.detector import analyze, normalize


def test_exact_repeat_pair_is_weak_and_keeps_first_copy():
    text = "This is a sufficiently long repeated comment."
    results = analyze([("a", text), ("b", text)])
    signal = next(signal for signal in results[0].signals if signal.code == "exact-repeat")
    assert signal.strength == "weak"
    assert results[0].first_in_group is True
    assert results[1].first_in_group is False


def test_short_common_phrases_are_not_repetition_evidence():
    results = analyze([(str(i), "First") for i in range(50)])
    assert all(not result.suspicious_pattern for result in results)


def test_exact_repeat_three_is_moderate_and_five_is_strong():
    text = "A sufficiently long repeated phrase that passes the word floor."
    three = analyze([(str(i), text) for i in range(3)])
    five = analyze([(str(i), text) for i in range(5)])
    assert next(s for s in three[0].signals if s.code == "exact-repeat").strength == "moderate"
    assert next(s for s in five[0].signals if s.code == "exact-repeat").strength == "strong"


def test_zero_width_and_character_runs_normalize():
    assert normalize("He\u200Blllllllo!!!!!") == "Helllo!!!"


def test_emoji_comment_gets_weak_cue_but_not_automation_verdict():
    result = analyze([("a", "I loved this so much 😂😂😂✨✨")])[0]
    signal = next(signal for signal in result.signals if signal.code == "emoji-style")
    assert signal.strength == "weak"


def test_repeated_emoji_sequence_across_three_comments_is_moderate():
    results = analyze([(str(i), "🔥🔥🔥🚀🚀🚀") for i in range(3)])
    assert any(s.code == "emoji-pattern" and s.strength == "moderate" for s in results[0].signals)


def test_single_emoji_is_only_a_style_cue():
    result = analyze([("a", "Great work 😊")])[0]
    assert result.signals[0].code == "emoji-style"
    assert result.signals[0].strength == "weak"


def test_link_alone_is_not_a_signal():
    result = analyze([("a", "Here is the documentation https://docs.example.org")])[0]
    assert not result.suspicious_pattern


def test_promotional_phrase_with_link_is_moderate_once():
    result = analyze([("a", "Claim now and visit my channel https://promo.example")])[0]
    signal = next(signal for signal in result.signals if signal.code == "promo-link")
    assert signal.strength == "moderate"
    assert signal.host == "promo.example"


def test_repeated_promotional_phrase_and_host_is_strong():
    items = [(str(i), "Claim now at my channel https://promo.example") for i in range(3)]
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
    assert any(s.code == "near-repeat" and s.strength == "moderate" for s in results[0].signals)
    assert all(s.strength != "strong" for row in results for s in row.signals if s.code == "near-repeat")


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
    assert all(not result.suspicious_pattern for result in results)


def test_near_duplicate_floor_excludes_common_short_text():
    results = analyze([("a", "Happy New Year"), ("b", "Happy New Year")])
    assert all(not result.suspicious_pattern for result in results)


def test_group_ids_are_deterministic_across_calls():
    text = "This is a sufficiently long repeated comment."
    first = analyze([("a", text), ("b", text)])[0].signals[0].group_id
    second = analyze([("a", text), ("b", text)])[0].signals[0].group_id
    assert first == second


def test_exact_repeat_does_not_merge_different_link_hosts():
    text = "This is a sufficiently long repeated comment."
    results = analyze([("a", text, ["first.example"]), ("b", text, ["second.example"])])
    assert all(signal.code != "exact-repeat" for result in results for signal in result.signals)
