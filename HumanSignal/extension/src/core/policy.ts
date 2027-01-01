import type { Decision, DetectionResult, UserSettings } from "./types";

export interface DecisionContext {
  inViewport: boolean;
  userShown: boolean;
}

/** Apply the reader's mode after detection. The reader's explicit show choice always wins. */
export function decideAction(
  result: DetectionResult,
  settings: UserSettings,
  context: DecisionContext,
): Decision {
  if (settings.viewMode === "off" || !settings.showLabels || result.signals.length === 0) return "show";
  if (context.userShown || context.inViewport || result.firstInGroup) return "badge";

  const hasStrong = result.signals.some((signal) => signal.strength === "strong");
  const hasModerate = result.signals.some((signal) => signal.strength === "moderate");

  if (settings.viewMode === "clean" && hasStrong) return "collapse";
  if (settings.viewMode === "focus" && (hasStrong || hasModerate)) return "collapse";
  return "badge";
}
