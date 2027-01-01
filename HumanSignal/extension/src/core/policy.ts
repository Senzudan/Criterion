import type { DetectionResult, UserSettings } from "./types";

/** Only moderate/strong content-pattern evidence can trigger automatic collapsing. */
export function shouldCollapse(result: DetectionResult, settings: UserSettings): boolean {
  if (!settings.enabled) return false;
  return result.signals.some((signal) => signal.strength === "strong" ||
    (settings.collapseThreshold === "moderate" && signal.strength === "moderate"));
}
