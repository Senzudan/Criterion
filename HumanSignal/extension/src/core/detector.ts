import type { CommentRecord, DetectionResult, DetectionSignal, SignalStrength } from "./types";

export const MAX_COMMENTS = 250;
export const MAX_COMMENT_LENGTH = 2_000;
export const MIN_REPEAT_CHARACTERS = 30;
export const MIN_REPEAT_WORDS = 6;
export const NEAR_DUPLICATE_THRESHOLD = 0.85;

const ZERO_WIDTH = /[\u200B-\u200D\u2060\uFEFF]/gu;
const EMOJI_GRAPHEME = /[\p{Extended_Pictographic}\p{Regional_Indicator}\u20E3]/u;
const PROMOTIONAL_LANGUAGE = /\b(giveaway|free gift|investment opportunity|telegram|whatsapp|claim now|visit my channel|dm me|limited offer|earn money|airdrop)\b/i;
const CONFUSABLES: Record<string, string> = {
  "а":"a", "е":"e", "о":"o", "р":"p", "с":"c", "х":"x", "і":"i", "ј":"j",
  "ѕ":"s", "һ":"h", "у":"y", "к":"k", "м":"m", "т":"t",
  "А":"A", "В":"B", "Е":"E", "К":"K", "М":"M", "Н":"H", "О":"O", "Р":"P", "С":"C", "Т":"T", "Х":"X"
};
const CONFUSABLE_CHARS = /[аепсхіјѕһукмтАВЕКМНОРСТХ]/gu;
const FINANCIAL_CONTEXT = /\b(crypto|cryptocurrency|coin|token|ticker|trading|trade|invest|investment|profit|profits|wallet|presale|airdrop|stock|forex|market signal)\b/i;
const CAMPAIGN_ACTION = /\b(buy|invest|join|contact|dm|message|text|send|claim|reach|ping|follow|check|visit)\b/i;
const TICKER_PATTERN = /\${1,2}[A-Z]{2,8}\d{1,8}[A-Z]?|\b[A-Z]{2,8}\d{1,8}[A-Z]?\b/u;

export function normalizeForMatch(text: string): string {
  return text.normalize("NFKC")
    .replace(ZERO_WIDTH, "")
    .toLowerCase()
    .replace(/(.)\1{3,}/gu, "$1$1$1")
    .replace(/\s+/gu, " ")
    .trim();
}

export function wordTokens(text: string): string[] {
  if (typeof Intl.Segmenter === "function") {
    const segmenter = new Intl.Segmenter("und", { granularity: "word" });
    return Array.from(segmenter.segment(text))
      .filter((part) => part.isWordLike)
      .map((part) => part.segment.toLowerCase());
  }
  return text.match(/[\p{L}\p{N}]+/gu)?.map((part) => part.toLowerCase()) ?? [];
}

export function isRepeatableText(text: string): boolean {
  if (text.length < MIN_REPEAT_CHARACTERS) return wordTokens(text).length >= MIN_REPEAT_WORDS;
  return true;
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

function foldConfusables(text: string): string {
  return normalizeForMatch(text).replace(CONFUSABLE_CHARS, (character) => CONFUSABLES[character] ?? character);
}

function detectCampaign(text: string): { key: string; explanation: string } | null {
  const original = text.normalize("NFKC");
  const folded = foldConfusables(text);
  const compact = folded.replace(/[^\p{L}\p{N}]+/gu, "");
  const action = folded.match(CAMPAIGN_ACTION)?.[0]?.toLowerCase();
  if (!action) return null;
  const contact = compact.includes("whatsapp") ? "whatsapp" : compact.includes("telegram") ? "telegram" : "";
  const ticker = original.match(TICKER_PATTERN)?.[0]?.toUpperCase() ?? "";
  const financial = FINANCIAL_CONTEXT.test(folded);
  if (contact) {
    return {
      key: "contact:" + contact + ":" + action,
      explanation: "An invitation to move the conversation to " + contact + " appears with a call to action. Look-alike characters are normalized for this check; inspect the context before deciding.",
    };
  }
  if (financial && ticker) {
    return {
      key: "financial:" + ticker + ":" + action,
      explanation: "Financial-promotion wording and a ticker-like code (" + ticker + ") appear with a call to action. A symbol or financial discussion alone is not enough to trigger this signal.",
    };
  }
  return null;
}

function stableHash(value: string): string {
  let hash = 0x811c9dc5;
  for (let index = 0; index < value.length; index++) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

function exactStrength(count: number): SignalStrength {
  if (count >= 5) return "strong";
  if (count >= 3) return "moderate";
  return "weak";
}

function appendGroupSignal(
  results: DetectionResult[],
  indices: number[],
  signal: DetectionSignal,
): void {
  indices.forEach((index, position) => {
    const result = results[index];
    if (!result) return;
    result.firstInGroup = result.firstInGroup || position === 0;
    result.groupSize = Math.max(result.groupSize, indices.length);
    result.signals.push(signal);
  });
}

/** Deterministic, bounded content-pattern detection. It does not infer authorship or intent. */
export function analyzeComments(input: CommentRecord[]): DetectionResult[] {
  const comments = input.slice(0, MAX_COMMENTS);
  const idCounts = new Map<string, number>();
  for (const comment of comments) {
    idCounts.set(comment.id, (idCounts.get(comment.id) ?? 0) + 1);
  }
  const uniqueRecord = comments.map((comment) => idCounts.get(comment.id) === 1);
  const normalized = comments.map((comment) => ({
    comment,
    text: comment.text.length <= MAX_COMMENT_LENGTH ? normalizeForMatch(comment.text) : "",
  }));
  const tokens = normalized.map((item) => item.text ? wordTokens(item.text) : []);
  const repeatable = normalized.map((item, index) =>
    uniqueRecord[index] && item.text.length > 0 && isRepeatableText(item.text),
  );

  const results: DetectionResult[] = comments.map((comment) => ({
    commentId: comment.id,
    signals: [],
    firstInGroup: false,
    groupSize: 1,
    ...(comment.text.length > MAX_COMMENT_LENGTH ? { skipped: "too-long" as const } : {}),
  }));

  const exactGroups = new Map<string, number[]>();
  normalized.forEach((item, index) => {
    if (!repeatable[index] || !item.text) return;
    const fingerprint = item.text + "\u0000" + item.comment.linkHosts.slice().sort().join(",");
    const group = exactGroups.get(fingerprint) ?? [];
    group.push(index);
    exactGroups.set(fingerprint, group);
  });
  for (const [fingerprint, indices] of exactGroups) {
    if (indices.length < 2) continue;
    const count = indices.length;
    appendGroupSignal(results, indices, {
      kind: "exact-repeat",
      strength: exactStrength(count),
      groupId: "exact-" + stableHash(fingerprint),
      evidence: { code: "exact-text-count", count },
      explanation: "The same normalized wording and external link hosts appear in " + count + " currently loaded comments. The first rendered copy stays visible.",
    });
  }

  const emojiGroups = new Map<string, number[]>();
  normalized.forEach((item, index) => {
    if (!uniqueRecord[index] || !item.text) return;
    const emojis = emojiParts(item.text);
    if (emojis.length === 0) return;

    results[index]?.signals.push({
      kind: "emoji-style",
      strength: "weak",
      evidence: { code: "emoji-present", count: emojis.length },
      explanation: emojis.length + " emoji grapheme(s) are present. This is a style cue only, not evidence of spam or AI authorship.",
    });

    if (emojis.length >= 3) {
      const signature = emojis.join("");
      const group = emojiGroups.get(signature) ?? [];
      group.push(index);
      emojiGroups.set(signature, group);
    }
  });
  for (const [signature, indices] of emojiGroups) {
    const count = new Set(indices.map((index) => comments[index]?.id)).size;
    if (count < 3) continue;
    appendGroupSignal(results, indices, {
      kind: "emoji-pattern",
      strength: "moderate",
      groupId: "emoji-" + stableHash(signature),
      evidence: { code: "repeated-emoji-sequence", count },
      explanation: "The same sequence of 3 or more emoji appears in " + count + " comments. Repetition is a review signal; emoji use alone is not.",
    });
  }

  const promoGroups = new Map<string, { indices: number[]; host: string; phrase: string }>();
  normalized.forEach((item, index) => {
    if (!uniqueRecord[index]) return;
    const match = PROMOTIONAL_LANGUAGE.exec(item.text);
    const host = comments[index]?.linkHosts.find((value) => value.length > 0);
    if (!match || !host) return;
    const phrase = match[0].toLowerCase();
    const key = host.toLowerCase() + "\u0000" + phrase;
    const group = promoGroups.get(key) ?? { indices: [], host, phrase };
    group.indices.push(index);
    promoGroups.set(key, group);
  });
  for (const [key, group] of promoGroups) {
    const count = group.indices.length;
    appendGroupSignal(results, group.indices, {
      kind: "promo-link",
      strength: count >= 3 ? "strong" : "moderate",
      groupId: "promo-" + stableHash(key),
      evidence: { code: "promotional-phrase-and-link", count, host: group.host },
      explanation: "Promotional wording (" + group.phrase + ") appears with an external link (" + group.host + "). This can still be legitimate.",
    });
  }

  // Link-free campaign cues require an explicit action plus financial/ticker context
  // or an invitation to move the conversation off-platform.
  const campaignGroups = new Map<string, { indices: number[]; explanation: string }>();
  normalized.forEach((item, index) => {
    if (!uniqueRecord[index] || !item.text) return;
    const campaign = detectCampaign(item.comment.text);
    if (!campaign) return;
    const group = campaignGroups.get(campaign.key) ?? { indices: [], explanation: campaign.explanation };
    group.indices.push(index);
    campaignGroups.set(campaign.key, group);
  });
  for (const [key, group] of campaignGroups) {
    const count = group.indices.length;
    appendGroupSignal(results, group.indices, {
      kind: "campaign-solicitation",
      strength: count >= 3 ? "strong" : "moderate",
      groupId: "campaign-" + stableHash(key),
      evidence: { code: "campaign-call-to-action", count },
      explanation: group.explanation + " Seen in " + count + " comments in this analysis group.",
    });
  }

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
  const shingleSets = tokens.map((values, index) => repeatable[index] ? shingles(values) : new Set<string>());
  for (let left = 0; left < comments.length; left++) {
    if (!shingleSets[left]?.size) continue;
    for (let right = left + 1; right < comments.length; right++) {
      if (!shingleSets[right]?.size || normalized[left]?.text === normalized[right]?.text) continue;
      if (jaccard(shingleSets[left] ?? new Set(), shingleSets[right] ?? new Set()) >= NEAR_DUPLICATE_THRESHOLD) {
        union(left, right);
      }
    }
  }
  const nearGroups = new Map<number, number[]>();
  for (let index = 0; index < comments.length; index++) {
    if (!shingleSets[index]?.size) continue;
    const root = find(index);
    const group = nearGroups.get(root) ?? [];
    group.push(index);
    nearGroups.set(root, group);
  }
  for (const indices of nearGroups.values()) {
    if (indices.length < 2) continue;
    const texts = indices.map((index) => normalized[index]?.text ?? "").sort().join("\u0000");
    appendGroupSignal(results, indices, {
      kind: "near-repeat",
      strength: indices.length >= 3 ? "moderate" : "weak",
      groupId: "near-" + stableHash(texts),
      evidence: { code: "three-word-shingle-overlap", count: indices.length },
      explanation: "High 3-word-shingle overlap with " + indices.length + " comments. Lexical similarity can also occur in normal conversation.",
    });
  }

  return results;
}
