import { describe, expect, it } from "vitest";
import { shouldCollapse } from "./policy";
import { DEFAULT_SETTINGS, type DetectionResult } from "./types";

const result = (strength: "weak" | "moderate" | "strong"): DetectionResult => ({
  commentId: "c1",
  suspicious: true,
  signals: [{ code: "duplicate", explanation: "Repeated text", strength }],
});

describe("shouldCollapse", () => {
  it("keeps weak signals visible even with moderate filtering", () => {
    expect(shouldCollapse(result("weak"), { ...DEFAULT_SETTINGS, collapseThreshold: "moderate" })).toBe(false);
  });
  it("keeps moderate signals visible at the default strong threshold", () => {
    expect(shouldCollapse(result("moderate"), DEFAULT_SETTINGS)).toBe(false);
  });
  it("collapses strong signals at the default threshold", () => {
    expect(shouldCollapse(result("strong"), DEFAULT_SETTINGS)).toBe(true);
  });
  it("collapses moderate signals when the user selects the moderate threshold", () => {
    expect(shouldCollapse(result("moderate"), { ...DEFAULT_SETTINGS, collapseThreshold: "moderate" })).toBe(true);
  });
  it("never collapses comments when filtering is disabled", () => {
    expect(shouldCollapse(result("strong"), { ...DEFAULT_SETTINGS, enabled: false })).toBe(false);
  });
});
