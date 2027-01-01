export type SignalKind = "exact-repeat" | "near-repeat" | "promo-link" | "emoji-pattern" | "emoji-style" | "campaign-solicitation";
export type SignalStrength = "weak" | "moderate" | "strong";
export type ViewMode = "clean" | "focus" | "label-only" | "inspect" | "off";
export type Decision = "show" | "badge" | "collapse";

export interface CommentRecord {
  id: string;
  text: string;
  linkHosts: string[];
  element: HTMLElement;
}

export interface DetectionSignal {
  kind: SignalKind;
  strength: SignalStrength;
  groupId?: string;
  evidence: { code: string; count?: number; host?: string };
  explanation: string;
}

export interface DetectionResult {
  commentId: string;
  signals: DetectionSignal[];
  firstInGroup: boolean;
  groupSize: number;
  skipped?: "too-long";
}

export interface UserSettings {
  viewMode: ViewMode;
  showLabels: boolean;
  disclosureAccepted: boolean;
}

export const DEFAULT_SETTINGS: UserSettings = {
  viewMode: "clean",
  showLabels: true,
  disclosureAccepted: false,
};
