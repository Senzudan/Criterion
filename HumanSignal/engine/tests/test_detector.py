from humansignal.detector import analyze, normalize


NEAR_COPIES = [
    "This camera review compares real world performance across daylight and indoor conditions and records image detail color balance noise battery life charging speed thermal behaviour focus accuracy stabilization microphone clarity motion handling low light performance portrait separation exposure consistency dynamic range video sharpness frame pacing autofocus transitions skin tones white balance rolling shutter storage usage and sustained recording limits. The test sequence follows the same route under similar lighting conditions for every device to make comparisons repeatable and useful for readers planning an upgrade today.",
    "This camera review compares real world performance across sunlight and indoor conditions and records image detail color balance noise battery life charging speed thermal behaviour focus accuracy stabilization microphone clarity motion handling low light performance portrait separation exposure consistency dynamic range video sharpness frame pacing autofocus transitions skin tones white balance rolling shutter storage usage and sustained recording limits. The test sequence follows the same route under similar lighting conditions for every device to make comparisons repeatable and useful for readers planning an upgrade today.",
    "This camera review compares real world performance across overcast and indoor conditions and records image detail color balance noise battery life charging speed thermal behaviour focus accuracy stabilization microphone clarity motion handling low light performance portrait separation exposure consistency dynamic range video sharpness frame pacing autofocus transitions skin tones white balance rolling shutter storage usage and sustained recording limits. The test sequence follows the same route under similar lighting conditions for every device to make comparisons repeatable and useful for readers planning an upgrade today.",
]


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


def test_emoji_comment_gets_weak_cue():
    result = analyze([("a", "I loved this so much 😂😂😂✨✨")])[0]
    signal = next(signal for signal in result.signals if signal.code == "emoji-style")
    assert signal.strength == "weak"


def test_repeated_emoji_sequence_inside_longer_comments_is_moderate():
    texts = [
        "That was an excellent explanation 🔥🔥🔥🚀🚀🚀 thanks for sharing the full test.",
        "I enjoyed the examples 🔥🔥🔥🚀🚀🚀 and the details were useful.",
        "This was clear 🔥🔥🔥🚀🚀🚀 and helpful for beginners.",
    ]
    results = analyze([(str(i), text) for i, text in enumerate(texts)])
    assert any(s.code == "emoji-pattern" and s.strength == "moderate" for s in results[0].signals)


def test_single_emoji_is_only_a_weak_style_cue():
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
    results = analyze([(str(i), text) for i, text in enumerate(NEAR_COPIES)])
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


def test_detects_link_free_financial_ticker_pitch():
    result = analyze([("a", "Buy SPX85K token now for huge crypto profits")])[0]
    signal = next(signal for signal in result.signals if signal.code == "campaign-solicitation")
    assert signal.strength == "moderate"


def test_detects_obfuscated_whatsapp_invitation_without_url():
    result = analyze([("a", "Join my WһatsApp group for trading signals")])[0]
    assert any(signal.code == "campaign-solicitation" for signal in result.signals)


def test_does_not_flag_ordinary_crypto_discussion_or_ticker_alone():
    results = analyze([
        ("a", "Crypto markets were volatile today and I enjoyed the discussion."),
        ("b", "SPX85K"),
    ])
    assert all(signal.code != "campaign-solicitation" for row in results for signal in row.signals)


def test_repeated_link_free_campaign_group_is_strong():
    texts = [
        "Buy SPX85K token now for huge crypto profits",
        "Invest in SPX85K coin today for huge returns",
        "Join the SPX85K token opportunity and buy now",
    ]
    results = analyze([(str(i), text) for i, text in enumerate(texts)])
    signal = next(signal for signal in results[0].signals if signal.code == "campaign-solicitation")
    assert signal.strength == "strong"

