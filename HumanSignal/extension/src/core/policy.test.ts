import { describe, expect, it } from "vitest";
import { decideAction } from "./policy";
import { DEFAULT_SETTINGS, type DetectionResult, type SignalStrength } from "./types";

const result = (strength: SignalStrength, firstInGroup = false): DetectionResult => ({
  commentId: "c1",
  signals: [{ kind: "exact-repeat", strength, evidence: { code: "exact-text-count", count: 5 }, explanation: "Repeated wording" }],
  firstInGroup,
  groupSize: 5,
});

describe("decision policy", () => {
  it("collapses strong evidence in Clean mode when the copy is not first or in view", () => {
    expect(decideAction(result("strong"), DEFAULT_SETTINGS, { inViewport: false, userShown: false })).toBe("collapse");
  });
  it("keeps the first group copy visible", () => {
    expect(decideAction(result("strong", true), DEFAULT_SETTINGS, { inViewport: false, userShown: false })).toBe("badge");
  });
  it("never auto-collapses a comment in the viewport", () => {
    expect(decideAction(result("strong"), DEFAULT_SETTINGS, { inViewport: true, userShown: false })).toBe("badge");
  });
  it("respects a user-shown override", () => {
    expect(decideAction(result("strong"), DEFAULT_SETTINGS, { inViewport: false, userShown: true })).toBe("badge");
  });
  it("only collapses moderate evidence in explicit Focus mode", () => {
    expect(decideAction(result("moderate"), { ...DEFAULT_SETTINGS, viewMode: "focus" }, { inViewport: false, userShown: false })).toBe("collapse");
    expect(decideAction(result("moderate"), DEFAULT_SETTINGS, { inViewport: false, userShown: false })).toBe("badge");
  });
  it("label-only and inspect do not collapse", () => {
    for (const viewMode of ["label-only", "inspect"] as const) {
      expect(decideAction(result("strong"), { ...DEFAULT_SETTINGS, viewMode }, { inViewport: false, userShown: false })).toBe("badge");
    }
  });
  it("Off leaves the page untouched", () => {
    expect(decideAction(result("strong"), { ...DEFAULT_SETTINGS, viewMode: "off" }, { inViewport: false, userShown: false })).toBe("show");
  });
});
