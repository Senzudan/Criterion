export const COMPACT_PATTERN_PACK = {
  schemaVersion: 1,
  promotionalPhrases: [
    "giveaway", "free gift", "investment opportunity", "telegram", "whatsapp",
    "claim now", "visit my channel", "dm me", "limited offer", "earn money", "airdrop"
  ],
  financialTerms: [
    "crypto", "cryptocurrency", "coin", "token", "ticker", "trading", "trade",
    "invest", "investment", "profit", "profits", "wallet", "presale", "airdrop",
    "stock", "forex", "market signal"
  ],
  actionTerms: [
    "buy", "invest", "join", "contact", "dm", "message", "text", "send",
    "claim", "reach", "ping", "follow", "check", "visit"
  ],
  contactMethods: ["whatsapp", "telegram"],
  confusables: {
    "а":"a", "е":"e", "о":"o", "р":"p", "с":"c", "х":"x", "і":"i", "ј":"j",
    "ѕ":"s", "һ":"h", "у":"y", "к":"k", "м":"m", "т":"t",
    "А":"A", "В":"B", "Е":"E", "К":"K", "М":"M", "Н":"H", "О":"O",
    "Р":"P", "С":"C", "Т":"T", "Х":"X"
  }
} as const;

export const COMPACT_PATTERN_PACK_BYTES =
  new TextEncoder().encode(JSON.stringify(COMPACT_PATTERN_PACK)).byteLength;

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^$()|[\]\\]/gu, "\\$&");
}

export function createWordMatcher(terms: readonly string[]): RegExp {
  const alternatives = [...terms]
    .sort((left, right) => right.length - left.length)
    .map(escapeRegex)
    .join("|");
  return new RegExp("\\b(?:" + alternatives + ")\\b", "i");
}
