import type { CommentRecord, DetectionResult, DetectionSignal, SignalStrength } from "./types";

// Limits apply to each analysis batch. The adapter exposes the batch position to the reader.
export const MAX_COMMENTS = 250;
export const MAX_COMMENT_LENGTH = 2_000;
export const MIN_REPEAT_CHARACTERS = 30;
export const MIN_REPEAT_WORDS = 6;
export const NEAR_DUPLICATE_THRESHOLD = 0.85;
const ZERO_WIDTH = /[\u200B-\u200D\u2060\uFEFF]/gu;
const EMOJI_GRAPHEME = /[\p{Extended_Pictographic}\p{Regional_Indicator}\u20E3]/u;
const PROMOTIONAL_LANGUAGE = /\b(giveaway|free gift|investment opportunity|telegram|whatsapp|claim now|visit my channel|dm me|limited offer|earn money|airdrop)\b/i;

export function normalizeForMatch(text: string): string {
  return text.normalize("NFKC")
    .replace(ZERO_WIDTH, "")
    .toLowerCase()
    .replace(/(.)\1{3,}/gu, "$1$1$1")
    .replace(/\s+/gu, " ")
    .trim();
}

function wordTokens(text: string): string[] {
  if (typeof Intl.Segmenter === "function") {
    const segmenter = new Intl.Segmenter("und", { granularity: "word" });
    return Array.from(segmenter.segment(text))
      .filter((part) => part.isWordLike)
      .map((part) => part.segment.toLowerCase());
  }
  return text.match(/[\p{L}\p{N}]+/gu)?.map((part) => part.toLowerCase()) ?? [];
}

function graphemes(text: string): string[] {
  if (typeof Intl.Segmenter === "function") {
    const segmenter = new Intl.Segmenter("und", { granularity: "grapheme" });
    return Array.from(segmenter.segment(text), (part) => part.segment);
  }
  return Array.from(text);
}

function emojiParts(text: string): string[] {
  return graphemes(text).filter((part) => EMOJI_GRAPHEME.test(part));
}

function emojiShare(text: string, emojiCount: number): number {
  const nonWhitespace = graphemes(text).filter((part) => !/^\s+$/u.test(part)).length;
  return emojiCount / Math.max(1, nonWhitespace);
}

function hasRepeatableLength(text: string, tokens: string[]): boolean {
  return text.length >= MIN_REPEAT_CHARACTERS || tokens.length >= MIN_REPEAT_WORDS;
}

function shingles(tokens: string[]): Set<string> {
  const values = new Set<string>();
  for (let index = 0; index <= tokens.length - 3; index++) {
    values.add(tokens.slice(index, index + 3).join("\u0001"));
  }
  return values;
}

function jaccard(left: Set<string>, right: Set<string>): number {
  if (!left.size || !right.size) return 0;
  let intersection = 0;
  for (const item of left) if (right.has(item)) intersection++;
  return intersection / (left.size + right.size - intersection);
}

function stableHash(value: string): string {
  // FNV-1a is used only for an opaque, page-local group identifier.
  let hash = 0x811c9dc5;
  for (let index = 0; index < value.length; index++) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16);
}

function repeatStrength(count: number): SignalStrength {
  if (count >= 5) return "strong";
  if (count >= 3) return "moderate";
  return "weak";
}

function attachGroupSignal(
  results: DetectionResult[],
  indices: number[],
  kind: DetectionSignal["kind"],
  strength: SignalStrength,
  groupId: string,
  explanation: string,
  evidenceCode: string,
  host?: string,
): void {
  const count = indices.length;
  indices.forEach((index, position) => {
    const result = results[index];
    if (!result) return;
    result.firstInGroup = result.signals.length === 0 && position === 0 ? true : result.firstInGroup || position === 0;
    result.groupSize = Math.max(result.groupSize, count);
    const signal: DetectionSignal = {
      kind,
      strength,
      groupId,
      evidence: { code: evidenceCode, count, ...(host ? { host } : {}) },
      explanation,
    };
    result.signals.push(signal);
  });
}

/** Deterministic, bounded content-pattern detection. It does not infer authorship or intent. */
export function analyzeComments(input: CommentRecord[]): DetectionResult[] {
  const comments = input.slice(0, MAX_COMMENTS);
  const normalized = comments.map((comment) => ({
    comment,
    text: comment.text.length <= MAX_COMMENT_LENGTH ? normalizeForMatch(comment.text) : "",
  }));
  const tokenLists = normalized.map((item) => item.text ? wordTokens(item.text) : []);
  const repeatEligible = normalized.map((item, index) =>
    Boolean(item.text) && hasRepeatableLength(item.text, tokenLists[index] ?? []),
  );
  const results: DetectionResult[] = comments.map((comment, index) => ({
    commentId: comment.id,
    signals: [],
    firstInGroup: false,
    groupSize: 1,
    ...(comment.text.length > MAX_COMMENT_LENGTH ? { skipped: "too-long" as const } : {}),
  }));

  // Exact repeat groups. Short common phrases are deliberately excluded.
  const exactGroups = new Map<string, number[]>();
  normalized.forEach((item, index) => {
    if (!repeatEligible[index] || !item.text) return;
    const group = exactGroups.get(item.text) ?? [];
    group.push(index);
    exactGroups.set(item.text, group);
  });
  for (const [fingerprint, indices] of exactGroups) {
    if (indices.length < 2) continue;
    const id = `exact-${stableHash(fingerprint)}`;
    const strength = repeatStrength(indices.length);
    attachGroupSignal(
      results, indices, "exact-repeat", strength, id,
      `The same normalized wording appears in ${indices.length} currently loaded comments. The first rendered copy is kept as the example.`,
      "exact-text-count",
    );
  }

  // Repeated emoji signatures. Emoji presence alone is a weak review cue, never a collapse rule.
  const emojiGroups = new Map<string, number[]>();
  normalized.forEach((item, index) => {
    if (!item.text) return;
    const emojis = emojiParts(item.text);
    if (emojis.length >= 3) {
      const signature = emojis.join("");
      const group = emojiGroups.get(signature) ?? [];
      group.push(index);
      emojiGroups.set(signature, group);
    }
    if (emojis.length >= 3 && emojiShare(item.text, emojis.length) >= 0.25) {
      const result = results[index];
      result?.signals.push({
        kind: "emoji-style",
        strength: "weak",
        evidence: { code: "emoji-dense", count: emojis.length },
        explanation: `This comment is emoji-rich (${emojis.length} emoji grapheme(s)). This is a review cue only, not evidence that the author is automated.`,
      });
    }
  });
  for (const [signature, indices] of emojiGroups) {
    const uniqueIds = new Set(indices.map((index) => comments[index]?.id).filter(Boolean));
    if (uniqueIds.size < 3) continue;
    const distinct = indices.filter((index, position) =>
      indices.findIndex((other) => comments[other]?.id === comments[index]?.id) === position,
    );
    attachGroupSignal(
      results, distinct, "emoji-pattern", "moderate",
      `emoji-${stableHash(signature)}`,
      `The same sequence of 3 or more emoji appears in ${uniqueIds.size} comments. Repetition is evidence to review; emoji use alone is not.`,
      "repeated-emoji-sequence",
    );
  }

  // Promotional copy combined with an external link. A link by itself is not evidence.
  const promoGroups = new Map<string, { indices: number[]; host: string; phrase: string }>();
  normalized.forEach((item, index) => {
    if (!item.text || !PROMOTIONAL_LANGUAGE.test(item.text)) return;
    const host = comments[index]?.linkHosts?.find((value) => value.length > 0);
    if (!host) return;
    const phrase = item.text.match(PROMOTIONAL_LANGUAGE)?.[0]?.toLowerCase() ?? "promotion";
    const key = `${host.toLowerCase()}\u0000${phrase}`;
    const group = promoGroups.get(key) ?? { indices: [], host, phrase };
    group.indices.push(index);
    promoGroups.set(key, group);
  });
  for (const [key, group] of promoGroups) {
    const strength: SignalStrength = group.indices.length >= 3 ? "strong" : "moderate";
    attachGroupSignal(
      results, group.indices, "promo-link", strength,
      `promo-${stableHash(key)}`,
      `Promotional wording (“${group.phrase}”) appears with an external link (${group.host}). This can still be legitimate; inspect the destination before deciding.`,
      "promotional-phrase-and-link",
      group.host,
    );
  }

  // Near-duplicate groups use 3-word shingles and a conservative overlap threshold.
  // Identical text was already handled above.
  const parents = comments.map((_, index) => index);
  const find = (value: number): number => {
    let root = value;
    while (parents[root] !== root) root = parents[root] ?? root;
    while (parents[value] !== value) {
      const next = parents[value] ?? value;
      parents[value] = root;
      value = next;
    }
    return root;
  };
  const union = (left: number, right: number): void => {
    const a = find(left);
    const b = find(right);
    if (a !== b) parents[b] = a;
  };
  const shingleSets = tokenLists.map((tokens, index) =>
    repeatEligible[index] ? shingles(tokens) : new Set<string>(),
  );
  for (let left = 0; left < comments.length; left++) {
    if (!repeatEligible[left] || !shingleSets[left]?.size) continue;
    for (let right = left + 1; right < comments.length; right++) {
      if (!repeatEligible[right] || normalized[left]?.text === normalized[right]?.text) continue;
      if (jaccard(shingleSets[left] ?? new Set(), shingleSets[right] ?? new Set()) >= NEAR_DUPLICATE_THRESHOLD) {
        union(left, right);
      }
    }
  }
  const nearGroups = new Map<number, number[]>();
  for (let index = 0; index < comments.length; index++) {
    if (!repeatEligible[index] || !shingleSets[index]?.size) continue;
    const root = find(index);
    const group = nearGroups.get(root) ?? [];
    group.push(index);
    nearGroups.set(root, group);
  }
  for (const indices of nearGroups.values()) {
    const uniqueIds = new Set(indices.map((index) => comments[index]?.id));
    if (uniqueIds.size < 2) continue;
    const strength: SignalStrength = uniqueIds.size >= 3 ? "moderate" : "weak";
    attachGroupSignal(
      results, indices, "near-repeat", strength,
      `near-${stableHash(indices.map((index) => normalized[index]?.text ?? "").sort().join("\u0000"))}`,
      `This wording has high 3-word-shingle overlap with ${uniqueIds.size} comments. Similarity is lexical and can match ordinary phrases.`,
      "three-word-shingle-overlap",
    );
  }

  // Duplicate IDs indicate adapter reuse; they must not manufacture repeated evidence.
  const seenIds = new Set<string>();
  for (const result of results) {
    if (seenIds.has(result.commentId)) {
      result.signals = [];
      result.groupSize = 1;
      result.firstInGroup = false;
    }
    seenIds.add(result.commentId);
  }
  return results;
}
