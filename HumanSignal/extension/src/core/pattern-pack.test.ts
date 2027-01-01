import { describe, expect, it } from "vitest";
import { COMPACT_PATTERN_PACK, COMPACT_PATTERN_PACK_BYTES } from "./pattern-pack";

describe("compact extension pattern pack", () => {
  it("stays within the 2 KiB runtime-data budget", () => {
    expect(COMPACT_PATTERN_PACK_BYTES).toBeLessThanOrEqual(2 * 1024);
  });

  it("keeps every matcher vocabulary deliberately small", () => {
    expect(COMPACT_PATTERN_PACK.promotionalPhrases.length).toBeLessThanOrEqual(12);
    expect(COMPACT_PATTERN_PACK.financialTerms.length).toBeLessThanOrEqual(18);
    expect(COMPACT_PATTERN_PACK.actionTerms.length).toBeLessThanOrEqual(16);
    expect(COMPACT_PATTERN_PACK.contactMethods).toEqual(["whatsapp", "telegram"]);
    expect(Object.keys(COMPACT_PATTERN_PACK.confusables).length).toBeLessThanOrEqual(24);
  });

  it("contains no standalone generic praise or greeting triggers", () => {
    const terms = [
      ...COMPACT_PATTERN_PACK.promotionalPhrases,
      ...COMPACT_PATTERN_PACK.financialTerms,
      ...COMPACT_PATTERN_PACK.actionTerms,
      ...COMPACT_PATTERN_PACK.contactMethods,
    ];
    for (const broadTerm of ["hello", "nice", "great", "thanks", "subscribe"]) {
      expect(terms).not.toContain(broadTerm);
    }
  });

  it("has a versioned schema and bounded content", () => {
    expect(COMPACT_PATTERN_PACK.schemaVersion).toBe(1);
    expect(COMPACT_PATTERN_PACK.promotionalPhrases.length).toBeGreaterThan(0);
    expect(COMPACT_PATTERN_PACK.financialTerms.length).toBeGreaterThan(0);
    expect(COMPACT_PATTERN_PACK.actionTerms.length).toBeGreaterThan(0);
    expect(COMPACT_PATTERN_PACK_BYTES).toBeGreaterThan(0);
  });
});
