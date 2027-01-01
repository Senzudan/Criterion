import { isRepeatableText, normalizeForMatch } from "./detector";
import type { SignalStrength } from "./types";

export interface SessionDuplicateGroup {
  fingerprint: string;
  count: number;
  firstId: string;
  strength: SignalStrength;
}

/** Keeps short-lived fingerprints and opaque page-local IDs, never comment text. */
export class SessionDuplicateIndex {
  private readonly commentFingerprints = new Map<string, string>();
  private readonly groups = new Map<string, { ids: Set<string>; firstId: string }>();

  constructor(private readonly maxTrackedComments = 10_000) {}

  observe(commentId: string, text: string, contextKey = ""): SessionDuplicateGroup | null {
    const normalized = normalizeForMatch(text);
    const fingerprint = text.length <= 2_000 && isRepeatableText(normalized)
      ? this.hash(normalized + "\u0000" + contextKey)
      : "";

    const previous = this.commentFingerprints.get(commentId);
    if (previous === fingerprint) return fingerprint ? this.toGroup(fingerprint) : null;
    if (previous) this.removeFromGroup(commentId, previous);
    this.commentFingerprints.delete(commentId);
    if (!fingerprint) return null;

    let group = this.groups.get(fingerprint);
    if (!group) {
      group = { ids: new Set<string>(), firstId: commentId };
      this.groups.set(fingerprint, group);
    }
    group.ids.add(commentId);
    this.commentFingerprints.set(commentId, fingerprint);

    while (this.commentFingerprints.size > this.maxTrackedComments) {
      const oldestId = this.commentFingerprints.keys().next().value as string | undefined;
      if (!oldestId) break;
      const oldestFingerprint = this.commentFingerprints.get(oldestId);
      this.commentFingerprints.delete(oldestId);
      if (oldestFingerprint) this.removeFromGroup(oldestId, oldestFingerprint);
    }
    return this.toGroup(fingerprint);
  }

  clear(): void {
    this.commentFingerprints.clear();
    this.groups.clear();
  }

  private removeFromGroup(commentId: string, fingerprint: string): void {
    const group = this.groups.get(fingerprint);
    if (!group) return;
    group.ids.delete(commentId);
    if (group.firstId === commentId) group.firstId = group.ids.values().next().value ?? "";
    if (group.ids.size === 0) this.groups.delete(fingerprint);
  }

  private toGroup(fingerprint: string): SessionDuplicateGroup | null {
    const group = this.groups.get(fingerprint);
    if (!group || group.ids.size < 2) return null;
    const count = group.ids.size;
    return {
      fingerprint,
      count,
      firstId: group.firstId,
      strength: count >= 5 ? "strong" : count >= 3 ? "moderate" : "weak",
    };
  }

  private hash(value: string): string {
    let hash = 0x811c9dc5;
    for (let index = 0; index < value.length; index++) {
      hash ^= value.charCodeAt(index);
      hash = Math.imul(hash, 0x01000193);
    }
    return (hash >>> 0).toString(16).padStart(8, "0");
  }
}
