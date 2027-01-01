export type SignalCode = "duplicate" | "near_duplicate" | "promotional_link";
export type SignalStrength = "weak" | "moderate" | "strong";

export interface CommentRecord {
  id: string;
  text: string;
  element: HTMLElement;
}

export interface DetectionSignal {
  code: SignalCode;
  explanation: string;
  strength: SignalStrength;
}

export interface DetectionResult {
  commentId: string;
  suspicious: boolean;
  signals: DetectionSignal[];
}

export interface UserSettings {
  enabled: boolean;
  collapseThreshold: "moderate" | "strong";
  showLabels: boolean;
}

export const DEFAULT_SETTINGS: UserSettings = {
  enabled: true,
  collapseThreshold: "strong",
  showLabels: true,
};
