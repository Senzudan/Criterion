import { analyzeComments, MAX_COMMENTS, MAX_COMMENT_LENGTH } from "../core/detector";
import type { CommentRecord, DetectionResult, UserSettings } from "../core/types";
import { DEFAULT_SETTINGS } from "../core/types";
import { shouldCollapse } from "../core/policy";

const STYLE_ID = "humansignal-style";
const PANEL_ID = "humansignal-panel";
const BADGE_CLASS = "hs-badge";
let scheduled = false;
let processing = false;
let observer: MutationObserver | undefined;
let commentSequence = 0;
const ids = new WeakMap<HTMLElement, string>();
const visibilityOverrides = new Map<string, boolean>();

function installStyles(): void {
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement("style");
  style.id = STYLE_ID;
  style.textContent = `
    #${PANEL_ID}{font:12px Arial,sans-serif;color:var(--yt-spec-text-secondary);margin:8px 0;padding:10px;border:1px solid var(--yt-spec-10-percent-layer);border-radius:10px;background:var(--yt-spec-badge-chip-background)}
    #${PANEL_ID} .hs-summary{display:flex;gap:12px;flex-wrap:wrap;margin:6px 0;color:var(--yt-spec-text-primary)}
    .hs-review{font:12px Arial,sans-serif;color:var(--yt-spec-text-secondary);margin:7px 0;padding:8px 10px;border:1px solid var(--yt-spec-10-percent-layer);border-radius:8px}
    .hs-badge{display:inline-block;font-size:11px;padding:3px 7px;border-radius:10px;background:var(--yt-spec-badge-chip-background);margin:0 5px 5px 0}
    .hs-hidden{display:none!important}.hs-action{cursor:pointer;border:0;background:transparent;color:var(--yt-spec-call-to-action);font:inherit;padding:5px 8px}
    .hs-action:focus-visible{outline:2px solid var(--yt-spec-call-to-action);outline-offset:2px}
    .hs-muted{opacity:.8}.hs-review ul{margin:5px 0 7px;padding-left:18px}
  `;
  document.documentElement.append(style);
}

function readBoundedText(root: HTMLElement, limit: number): string {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let result = "";
  let visited = 0;
  while (result.length < limit && visited < 256) {
    const node = walker.nextNode();
    if (!node) break;
    visited++;
    const value = node.nodeValue ?? "";
    result += value.slice(0, limit - result.length);
  }
  return result.trim();
}

function getComments(): CommentRecord[] {
  const nodes = Array.from(document.querySelectorAll<HTMLElement>("ytd-comment-thread-renderer"))
    .slice(0, MAX_COMMENTS);
  const comments = nodes.map((element) => {
    let id = ids.get(element);
    if (!id) {
      id = `hs-${++commentSequence}`;
      ids.set(element, id);
    }
    const content = element.querySelector<HTMLElement>("#content-text");
    const text = content ? readBoundedText(content, MAX_COMMENT_LENGTH + 1) : "";
    return { id, text, element };
  }).filter((item) => item.text.length > 0);
  const currentIds = new Set(comments.map((comment) => comment.id));
  for (const id of visibilityOverrides.keys()) {
    if (!currentIds.has(id)) visibilityOverrides.delete(id);
  }
  return comments;
}

function updateComment(result: DetectionResult, comment: CommentRecord, settings: UserSettings): void {
  const oldPanel = comment.element.querySelector<HTMLElement>(".hs-review");
  const content = comment.element.querySelector<HTMLElement>("#content-text");
  if (!content) return;
  if (!settings.enabled || !result.suspicious || !settings.showLabels) {
    oldPanel?.remove();
    content.classList.remove("hs-hidden");
    visibilityOverrides.delete(comment.id);
    return;
  }

  const panel = oldPanel ?? document.createElement("section");
  panel.className = "hs-review";
  panel.setAttribute("aria-label", "HumanSignal detection explanation");
  panel.replaceChildren();
  const badge = document.createElement("span");
  badge.className = BADGE_CLASS;
  badge.textContent = "HumanSignal · suspicious pattern";
  panel.append(badge);

  const list = document.createElement("ul");
  for (const signal of result.signals) {
    const item = document.createElement("li");
    item.textContent = `${signal.strength.toUpperCase()}: ${signal.explanation}`;
    list.append(item);
  }
  panel.append(list);

  const toggle = document.createElement("button");
  toggle.type = "button";
  toggle.className = "hs-action";
  const syncButton = (): void => {
    const hidden = content.classList.contains("hs-hidden");
    toggle.textContent = hidden ? "Show comment" : "Hide comment";
    toggle.setAttribute("aria-expanded", String(!hidden));
  };
  toggle.addEventListener("click", () => {
    const hidden = !content.classList.contains("hs-hidden");
    content.classList.toggle("hs-hidden", hidden);
    visibilityOverrides.set(comment.id, hidden);
    syncButton();
  });
  panel.append(toggle);

  const disclaimer = document.createElement("span");
  disclaimer.className = "hs-muted";
  disclaimer.textContent = " Pattern evidence only — not proof of automation.";
  panel.append(disclaimer);
  if (!oldPanel) {
    const header = comment.element.querySelector<HTMLElement>("#header") ?? comment.element.firstElementChild;
    if (!header) return;
    header.append(panel);
  }

  const hidden = visibilityOverrides.get(comment.id) ?? shouldCollapse(result, settings);
  content.classList.toggle("hs-hidden", hidden);
  syncButton();
}

function updateSummary(comments: CommentRecord[], results: DetectionResult[], settings: UserSettings): void {
  let panel = document.getElementById(PANEL_ID);
  if (!panel) {
    panel = document.createElement("section");
    panel.id = PANEL_ID;
    const target = document.querySelector<HTMLElement>("#comments #header") ??
      document.querySelector<HTMLElement>("ytd-comments");
    target?.prepend(panel);
  }
  if (!panel) return;

  const flagged = results.filter((result) => result.suspicious).length;
  const collapsed = results.filter((result) =>
    visibilityOverrides.get(result.commentId) ?? shouldCollapse(result, settings),
  ).length;
  panel.replaceChildren();

  const title = document.createElement("strong");
  title.textContent = "HumanSignal · Conversation overview";
  const summary = document.createElement("div");
  summary.className = "hs-summary";
  summary.textContent = `${comments.length} comments checked · ${flagged} with patterns · ${collapsed} collapsed`;
  const note = document.createElement("div");
  note.className = "hs-muted";
  note.textContent = "Patterns are not proof of bots. Filtering is local and reversible.";
  const restore = document.createElement("button");
  restore.type = "button";
  restore.className = "hs-action";
  restore.textContent = "Restore all comments";
  restore.addEventListener("click", () => {
    for (const comment of comments) {
      visibilityOverrides.set(comment.id, false);
      comment.element.querySelector<HTMLElement>("#content-text")?.classList.remove("hs-hidden");
      const button = comment.element.querySelector<HTMLButtonElement>(".hs-review .hs-action");
      if (button) {
        button.textContent = "Hide comment";
        button.setAttribute("aria-expanded", "true");
      }
    }
    updateSummary(comments, results, settings);
  });
  panel.append(title, summary, note, restore);
}

function readSettings(): Promise<UserSettings> {
  return new Promise((resolve) => chrome.storage.local.get(DEFAULT_SETTINGS, (value: Partial<UserSettings>) => {
    if (chrome.runtime.lastError) {
      resolve(DEFAULT_SETTINGS);
      return;
    }
    resolve({ ...DEFAULT_SETTINGS, ...value });
  }));
}

async function process(): Promise<void> {
  if (processing) {
    schedule();
    return;
  }
  processing = true;
  scheduled = false;
  try {
    installStyles();
    const settings = await readSettings();
    if (!settings.enabled || !settings.showLabels) visibilityOverrides.clear();
    const comments = getComments();
    if (!comments.length) {
      document.getElementById(PANEL_ID)?.remove();
      return;
    }
    const results = analyzeComments(comments);
    const byId = new Map(comments.map((comment) => [comment.id, comment]));
    for (const result of results) {
      const comment = byId.get(result.commentId);
      if (comment) updateComment(result, comment, settings);
    }
    updateSummary(comments, results, settings);
  } catch {
    // Fail open: analysis/UI failures must never hide page comments.
    document.querySelectorAll<HTMLElement>("#content-text.hs-hidden").forEach((node) => node.classList.remove("hs-hidden"));
    document.getElementById(PANEL_ID)?.remove();
  } finally {
    processing = false;
  }
}

function schedule(): void {
  if (scheduled) return;
  scheduled = true;
  window.setTimeout(() => void process(), 400);
}

function start(): void {
  observer?.disconnect();
  observer = new MutationObserver((records) => {
    const pageChanged = records.some((record) => {
      const target = record.target instanceof Element ? record.target : record.target.parentElement;
      if (target?.closest(".hs-review, #humansignal-panel, #humansignal-style")) return false;
      const changedNodes = [...Array.from(record.addedNodes), ...Array.from(record.removedNodes)];
      return changedNodes.some((node) => !(node instanceof Element) ||
        !node.matches(".hs-review, #humansignal-panel, #humansignal-style"));
    });
    if (pageChanged) schedule();
  });
  observer.observe(document.documentElement, { childList: true, subtree: true });
  schedule();
}

chrome.storage.onChanged.addListener((changes: Record<string, chrome.storage.StorageChange>, area: string) => {
  if (area === "local" && ("enabled" in changes || "collapseThreshold" in changes || "showLabels" in changes)) {
    schedule();
  }
});

start();
