import { describe, expect, it } from "vitest";
import { analyzeComments } from "./detector";
import type { CommentRecord, DetectionResult } from "./types";

function comment(id: string, text: string): CommentRecord {
  return { id, text, element: {} as HTMLElement };
}

function firstResult(results: DetectionResult[]): DetectionResult {
  const result = results[0];
  if (!result) throw new Error("Expected the detector to return a result");
  return result;
}

describe("analyzeComments", () => {
  it("does not flag ordinary unique comments", () => {
    const results = analyzeComments([
      comment("a", "I liked the camera comparison in this review."),
      comment("b", "The battery test was useful, thanks for including it."),
    ]);
    expect(results.every((result) => !result.suspicious)).toBe(true);
  });

  it("finds exact duplicates after normalizing case and whitespace", () => {
    const results = analyzeComments([
      comment("a", "This is a repeated comment with enough characters."),
      comment("b", " THIS   IS A REPEATED COMMENT WITH ENOUGH CHARACTERS. "),
    ]);
    expect(firstResult(results).signals.map((signal) => signal.code)).toContain("duplicate");
  });

  it("marks a repeated cluster as strong only when several copies exist", () => {
    const results = analyzeComments([
      comment("a", "Amazing video, subscribe for more useful content today."),
      comment("b", "Amazing video, subscribe for more useful content today."),
      comment("c", "Amazing video, subscribe for more useful content today."),
      comment("d", "Amazing video, subscribe for more useful content today."),
    ]);
    expect(firstResult(results).signals[0]?.strength).toBe("strong");
  });

  it("does not elevate one near-duplicate pair beyond weak evidence", () => {
    const result = firstResult(analyzeComments([
      comment("a", "The camera quality was excellent and the battery lasted throughout the entire test."),
      comment("b", "The camera quality was excellent and the battery lasted throughout this entire test."),
    ]));
    expect(result.signals.every((signal) => signal.strength === "weak")).toBe(true);
  });

  it("flags promotional links as weak evidence rather than proof of automation", () => {
    const result = firstResult(analyzeComments([comment("a", "Visit my channel and claim now https://example.test")]));
    expect(result.signals[0]).toMatchObject({ code: "promotional_link", strength: "weak" });
  });

  it("does not treat a link by itself as suspicious", () => {
    const result = firstResult(analyzeComments([comment("a", "Here is the documentation https://example.test/docs")]));
    expect(result.suspicious).toBe(false);
  });

  it("does not compare a comment with another record sharing its id", () => {
    const results = analyzeComments([
      comment("same", "A sufficiently long comment that is intentionally repeated."),
      comment("same", "A sufficiently long comment that is intentionally repeated."),
    ]);
    expect(results.every((result) => result.signals.length === 0)).toBe(true);
  });

  it("normalizes Unicode compatibility forms before duplicate comparison", () => {
    const results = analyzeComments([
      comment("a", "Ａ full-width comment contains repeated characters."),
      comment("b", "A full-width comment contains repeated characters."),
    ]);
    expect(firstResult(results).signals.map((signal) => signal.code)).toContain("duplicate");
  });

  it("bounds the number of comments processed", () => {
    const comments = Array.from({ length: 260 }, (_, index) => comment(String(index), `Unique comment number ${index} with enough detail.`));
    expect(analyzeComments(comments)).toHaveLength(250);
  });

  it("bounds text length before similarity work", () => {
    const huge = "x".repeat(100_000);
    const result = firstResult(analyzeComments([comment("huge", huge)]));
    expect(result.signals).toHaveLength(0);
  });
});
