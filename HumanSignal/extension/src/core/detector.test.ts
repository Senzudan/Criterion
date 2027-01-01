import { describe, expect, it } from "vitest";
import { analyzeComments, normalizeForMatch } from "./detector";
import type { CommentRecord, DetectionResult } from "./types";

function comment(id: string, text: string, linkHosts: string[] = []): CommentRecord {
  return { id, text, linkHosts, element: {} as HTMLElement };
}

function first(results: DetectionResult[]): DetectionResult {
  const value = results[0];
  if (!value) throw new Error("Expected a detector result.");
  return value;
}

const nearCopies = [
  "This camera review compares real world performance across daylight and indoor conditions and records image detail color balance noise battery life charging speed thermal behaviour focus accuracy stabilization microphone clarity motion handling low light performance portrait separation exposure consistency dynamic range video sharpness frame pacing autofocus transitions skin tones white balance rolling shutter storage usage and sustained recording limits. The test sequence follows the same route under similar lighting conditions for every device to make comparisons repeatable and useful for readers planning an upgrade today.",
  "This camera review compares real world performance across sunlight and indoor conditions and records image detail color balance noise battery life charging speed thermal behaviour focus accuracy stabilization microphone clarity motion handling low light performance portrait separation exposure consistency dynamic range video sharpness frame pacing autofocus transitions skin tones white balance rolling shutter storage usage and sustained recording limits. The test sequence follows the same route under similar lighting conditions for every device to make comparisons repeatable and useful for readers planning an upgrade today.",
  "This camera review compares real world performance across overcast and indoor conditions and records image detail color balance noise battery life charging speed thermal behaviour focus accuracy stabilization microphone clarity motion handling low light performance portrait separation exposure consistency dynamic range video sharpness frame pacing autofocus transitions skin tones white balance rolling shutter storage usage and sustained recording limits. The test sequence follows the same route under similar lighting conditions for every device to make comparisons repeatable and useful for readers planning an upgrade today.",
];

describe("Criterion detector", () => {
  it("does not count short common comments as exact repeats", () => {
    const results = analyzeComments(Array.from({ length: 50 }, (_, i) => comment(String(i), "First")));
    expect(results.every((result) => result.signals.every((signal) => signal.kind !== "exact-repeat"))).toBe(true);
  });

  it("uses the 6-word or 30-character floor", () => {
    const results = analyzeComments([comment("a", "Happy New Year"), comment("b", "Happy New Year")]);
    expect(results.every((result) => result.signals.every((signal) => signal.kind !== "exact-repeat"))).toBe(true);
  });

  it("normalizes zero-width characters and long character runs", () => {
    expect(normalizeForMatch("He\u200Blllllllo!!!!!")).toBe("helllo!!!");
  });

  it("keeps the first rendered exact copy as the representative", () => {
    const text = "This repeated comment contains enough words to pass the safety floor.";
    const results = analyzeComments([comment("a", text), comment("b", text), comment("c", text)]);
    expect(first(results).firstInGroup).toBe(true);
    expect(results[1]?.firstInGroup).toBe(false);
    expect(first(results).signals.find((signal) => signal.kind === "exact-repeat")?.strength).toBe("moderate");
  });

  it("marks a five-copy exact group as strong", () => {
    const text = "This repeated comment contains enough words to pass the safety floor.";
    const results = analyzeComments(Array.from({ length: 5 }, (_, i) => comment(String(i), text)));
    expect(first(results).signals.find((signal) => signal.kind === "exact-repeat")?.strength).toBe("strong");
  });

  it("flags every emoji-bearing comment with a weak style cue", () => {
    const one = first(analyzeComments([comment("one", "Great work 😊")]));
    const cluster = first(analyzeComments([comment("two", "I loved this so much 😂😂😂✨✨")]));
    expect(one.signals.some((signal) => signal.kind === "emoji-style" && signal.strength === "weak")).toBe(true);
    expect(cluster.signals.some((signal) => signal.kind === "emoji-style" && signal.strength === "weak")).toBe(true);
  });

  it("detects a repeated emoji sequence inside longer comments", () => {
    const messages = [
      "That was an excellent explanation 🔥🔥🔥🚀🚀🚀 thanks for sharing the full test.",
      "I enjoyed the examples 🔥🔥🔥🚀🚀🚀 and the details were useful.",
      "This was clear 🔥🔥🔥🚀🚀🚀 and helpful for beginners.",
    ];
    const results = analyzeComments(messages.map((text, index) => comment(String(index), text)));
    expect(first(results).signals.some((signal) => signal.kind === "emoji-pattern" && signal.strength === "moderate")).toBe(true);
  });

  it("does not turn an emoji cue into an automatic strong signal", () => {
    const result = first(analyzeComments([comment("a", "Great work 😊")]));
    expect(result.signals.every((signal) => signal.strength === "weak")).toBe(true);
  });

  it("requires promotional wording and an external link", () => {
    const noLink = first(analyzeComments([comment("a", "Claim now and visit my channel")]));
    const linkOnly = first(analyzeComments([comment("b", "The documentation is here", ["docs.example.org"])]));
    expect(noLink.signals.length).toBe(0);
    expect(linkOnly.signals.length).toBe(0);
  });

  it("treats one promotional link as moderate evidence", () => {
    const result = first(analyzeComments([comment("a", "Claim now and visit my channel", ["promo.example"])]));
    expect(result.signals.some((signal) => signal.kind === "promo-link" && signal.strength === "moderate")).toBe(true);
  });

  it("makes repeated promotional host and phrase evidence strong", () => {
    const text = "Claim now at my channel";
    const results = analyzeComments([0, 1, 2].map((i) => comment(String(i), text, ["promo.example"])));
    expect(first(results).signals.find((signal) => signal.kind === "promo-link")?.strength).toBe("strong");
  });

  it("near-duplicate groups of three are moderate, never strong alone", () => {
    const results = analyzeComments(nearCopies.map((text, index) => comment(String(index), text)));
    expect(first(results).signals.some((signal) => signal.kind === "near-repeat" && signal.strength === "moderate")).toBe(true);
    expect(results.every((result) => result.signals.filter((signal) => signal.kind === "near-repeat").every((signal) => signal.strength !== "strong"))).toBe(true);
  });

  it("bounds each analysis batch to 250 comments", () => {
    const values = Array.from({ length: 260 }, (_, i) => comment(String(i), "Unique message with enough words for this test."));
    expect(analyzeComments(values)).toHaveLength(250);
  });

  it("skips overlong text instead of comparing it", () => {
    const result = first(analyzeComments([comment("huge", "x".repeat(2_001))]));
    expect(result.skipped).toBe("too-long");
    expect(result.signals.length).toBe(0);
  });

  it("does not make repeated evidence from duplicate adapter IDs", () => {
    const text = "This repeated comment contains enough words to pass the safety floor.";
    const results = analyzeComments([comment("same", text), comment("same", text)]);
    expect(results.every((result) => result.signals.length === 0)).toBe(true);
  });

  it("does not group identical wording when external link destinations differ", () => {
    const text = "This repeated comment contains enough words to pass the safety floor.";
    const results = analyzeComments([
      comment("a", text, ["first.example"]),
      comment("b", text, ["second.example"]),
    ]);
    expect(results.every((result) => !result.signals.some((signal) => signal.kind === "exact-repeat"))).toBe(true);
  });
  it("detects a link-free financial ticker pitch with a call to action", () => {
    const result = first(analyzeComments([comment("a", "Buy SPX85K token now for huge crypto profits")]));
    expect(result.signals.some((signal) => signal.kind === "campaign-solicitation" && signal.strength === "moderate")).toBe(true);
  });

  it("detects an obfuscated WhatsApp invitation without a URL", () => {
    const result = first(analyzeComments([comment("a", "Join my WһatsApp group for trading signals")]));
    expect(result.signals.some((signal) => signal.kind === "campaign-solicitation")).toBe(true);
  });

  it("does not flag ordinary crypto discussion or a ticker alone", () => {
    const results = analyzeComments([
      comment("a", "Crypto markets were volatile today and I enjoyed the discussion."),
      comment("b", "SPX85K")
    ]);
    expect(results.every((result) => result.signals.every((signal) => signal.kind !== "campaign-solicitation"))).toBe(true);
  });

  it("raises repeated link-free campaign patterns to strong evidence", () => {
    const messages = [
      "Buy SPX85K token now for huge crypto profits",
      "Invest in SPX85K coin today for huge returns",
      "Join the SPX85K token opportunity and buy now"
    ];
    const results = analyzeComments(messages.map((text, index) => comment(String(index), text)));
    expect(results[0]?.signals.some((signal) => signal.kind === "campaign-solicitation" && signal.strength === "strong")).toBe(true);
  });

});
