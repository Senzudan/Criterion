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

describe("Criterion detector", () => {
  it("does not count short common comments as exact repeats", () => {
    const results = analyzeComments(Array.from({ length: 50 }, (_, i) => comment(String(i), "First")));
    expect(results.every((result) => result.signals.every((signal) => signal.kind !== "exact-repeat"))).toBe(true);
  });

  it("uses the 6-word or 30-character floor", () => {
    const results = analyzeComments([
      comment("a", "Happy New Year"),
      comment("b", "Happy New Year"),
    ]);
    expect(results.every((result) => result.signals.length === 0)).toBe(true);
  });

  it("normalizes zero-width characters and long character runs", () => {
    expect(normalizeForMatch("He​lllllllo!!!!!")).toBe("Helllo!!!");
  });

  it("keeps the first rendered exact copy as the representative", () => {
    const text = "This repeated comment contains enough words to pass the safety floor.";
    const results = analyzeComments([comment("a", text), comment("b", text), comment("c", text)]);
    expect(first(results).firstInGroup).toBe(true);
    expect(results[1]?.firstInGroup).toBe(false);
    expect(first(results).signals[0]?.strength).toBe("moderate");
  });

  it("marks a five-copy group as strong", () => {
    const text = "This repeated comment contains enough words to pass the safety floor.";
    const results = analyzeComments(Array.from({ length: 5 }, (_, i) => comment(String(i), text)));
    expect(first(results).signals[0]?.strength).toBe("strong");
  });

  it("adds a weak emoji-rich review cue without making it strong evidence", () => {
    const result = first(analyzeComments([comment("a", "I loved this so much 😂😂😂✨✨")]));
    expect(result.signals.some((signal) => signal.kind === "emoji-style" && signal.strength === "weak")).toBe(true);
  });

  it("detects a repeated emoji sequence across multiple comments", () => {
    const messages = ["🔥🔥🔥🚀🚀🚀", "🔥🔥🔥🚀🚀🚀", "🔥🔥🔥🚀🚀🚀"];
    const results = analyzeComments(messages.map((text, index) => comment(String(index), text)));
    expect(first(results).signals.some((signal) => signal.kind === "emoji-pattern" && signal.strength === "moderate")).toBe(true);
  });

  it("does not treat a single emoji comment as suspicious", () => {
    const result = first(analyzeComments([comment("a", "Great work 😊")]));
    expect(result.signals.length).toBe(0);
  });

  it("requires an external link and promotional wording", () => {
    const noLink = first(analyzeComments([comment("a", "Claim now and visit my channel")]));
    const linkOnly = first(analyzeComments([comment("b", "The documentation is here", ["docs.example.org"])]));
    expect(noLink.signals.length).toBe(0);
    expect(linkOnly.signals.length).toBe(0);
  });

  it("treats one promotional link as moderate evidence", () => {
    const result = first(analyzeComments([
      comment("a", "Claim now and visit my channel", ["promo.example"]),
    ]));
    expect(result.signals.some((signal) => signal.kind === "promo-link" && signal.strength === "moderate")).toBe(true);
  });

  it("makes a repeated promotional host and phrase strong", () => {
    const texts = ["Claim now at my channel", "Claim now at my channel", "Claim now at my channel"];
    const results = analyzeComments(texts.map((text, i) => comment(String(i), text, ["promo.example"])));
    expect(first(results).signals.find((signal) => signal.kind === "promo-link")?.strength).toBe("strong");
  });

  it("near-duplicate groups of three are moderate, never strong alone", () => {
    const texts = [
      "The camera quality was excellent and the battery lasted throughout the entire test today.",
      "The camera quality was excellent and the battery lasted throughout this entire test today.",
      "The camera quality was excellent and the battery lasted throughout the complete test today.",
    ];
    const results = analyzeComments(texts.map((text, i) => comment(String(i), text)));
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
});
