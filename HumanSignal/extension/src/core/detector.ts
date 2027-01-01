import type { CommentRecord, DetectionResult, DetectionSignal } from "./types";

// Hard limits keep page-controlled input and per-thread work predictable.
export const MAX_COMMENTS = 250;
export const MAX_COMMENT_LENGTH = 2_000;

function normalize(text: string): string {
  return text.normalize("NFKC").toLowerCase()
    .replace(/https?:\/\/\S+/g, " <url> ")
    .replace(/[^\p{L}\p{N}]+/gu, " ").trim().replace(/\s+/g, " ");
}

function tokenJaccard(a: string, b: string): number {
  const aa = new Set(a.split(" ").filter(Boolean));
  const bb = new Set(b.split(" ").filter(Boolean));
  if (!aa.size || !bb.size) return 0;
  let intersection = 0;
  for (const token of aa) if (bb.has(token)) intersection++;
  return intersection / (aa.size + bb.size - intersection);
}

const PROMOTIONAL_LANGUAGE = /\b(giveaway|free gift|investment opportunity|telegram|whatsapp|claim now|visit my channel|dm me)\b/i;

/**
 * Detects content patterns in a bounded sample of rendered comments.
 * Signals are not proof of automation and must never be used for identity decisions.
 */
export function analyzeComments(input: CommentRecord[]): DetectionResult[] {
  const comments = input.slice(0, MAX_COMMENTS);
  const eligible = comments.map((comment) => ({
    comment,
    text: comment.text.length <= MAX_COMMENT_LENGTH ? normalize(comment.text) : "",
  }));

  const frequency = new Map<string, Set<string>>();
  for (const { comment, text } of eligible) {
    if (text.length < 24) continue;
    const ids = frequency.get(text) ?? new Set<string>();
    ids.add(comment.id);
    frequency.set(text, ids);
  }

  return eligible.map(({ comment, text }) => {
    const signals: DetectionSignal[] = [];
    if (!text) return { commentId: comment.id, suspicious: false, signals };

    const copies = Math.max(0, (frequency.get(text)?.size ?? 1) - 1);
    if (copies > 0) {
      const strength = copies >= 3 ? "strong" : copies >= 2 ? "moderate" : "weak";
      signals.push({
        code: "duplicate",
        explanation: `Same normalized wording appears in ${copies} other currently loaded comment(s).`,
        strength,
      });
    }

    if (text.length >= 40) {
      const similarIds = new Set<string>();
      for (const other of eligible) {
        if (other.comment.id === comment.id || other.text.length < 40 || other.text === text) continue;
        if (tokenJaccard(text, other.text) >= 0.88) similarIds.add(other.comment.id);
      }
      if (similarIds.size > 0) {
        signals.push({
          code: "near_duplicate",
          explanation: `Highly similar wording appears in ${similarIds.size} other currently loaded comment(s).`,
          strength: similarIds.size >= 2 ? "moderate" : "weak",
        });
      }
    }

    if (/https?:\/\//i.test(comment.text) && PROMOTIONAL_LANGUAGE.test(comment.text)) {
      signals.push({
        code: "promotional_link",
        explanation: "An external link appears alongside common promotional language; this can also be legitimate.",
        strength: "weak",
      });
    }

    return { commentId: comment.id, suspicious: signals.length > 0, signals };
  });
}
