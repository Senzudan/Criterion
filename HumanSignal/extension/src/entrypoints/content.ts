import { analyzeComments, MAX_COMMENTS, MAX_COMMENT_LENGTH } from "../core/detector";
import { DEFAULT_SETTINGS, type CommentRecord, type DetectionResult, type UserSettings } from "../core/types";
import { shouldCollapse } from "../core/policy";

export default defineContentScript({
  matches: ["https://www.youtube.com/*"],
  runAt: "document_idle",
  main() {
    const STYLE_ID = "humansignal-style";
    const PANEL_ID = "humansignal-panel";
    const ids = new WeakMap<HTMLElement, string>();
    const overrides = new Map<string, boolean>();
    let sequence = 0;
    let scheduled = false;
    let processing = false;
    let rerunRequested = false;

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

    function readText(root: HTMLElement): string {
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      let text = "";
      let visited = 0;
      while (text.length < MAX_COMMENT_LENGTH + 1 && visited < 256) {
        const node = walker.nextNode();
        if (!node) break;
        visited++;
        text += (node.nodeValue ?? "").slice(0, MAX_COMMENT_LENGTH + 1 - text.length);
      }
      return text.trim();
    }

    function getComments(): CommentRecord[] {
      const elements = Array.from(document.querySelectorAll<HTMLElement>("ytd-comment-thread-renderer"))
        .slice(0, MAX_COMMENTS);
      const comments = elements.map((element) => {
        let id = ids.get(element);
        if (!id) {
          id = `hs-${++sequence}`;
          ids.set(element, id);
        }
        const content = element.querySelector<HTMLElement>("#content-text");
        return { id, text: content ? readText(content) : "", element };
      }).filter((comment) => comment.text.length > 0);
      const active = new Set(comments.map((comment) => comment.id));
      for (const id of overrides.keys()) if (!active.has(id)) overrides.delete(id);
      return comments;
    }

    function updateComment(
      result: DetectionResult,
      comment: CommentRecord,
      settings: UserSettings,
      onVisibilityChange: () => void,
    ): void {
      const content = comment.element.querySelector<HTMLElement>("#content-text");
      const existing = comment.element.querySelector<HTMLElement>(".hs-review");
      if (!content) return;
      if (!settings.enabled || !settings.showLabels || !result.suspicious) {
        existing?.remove();
        content.classList.remove("hs-hidden");
        overrides.delete(comment.id);
        return;
      }

      const card = existing ?? document.createElement("section");
      card.className = "hs-review";
      card.setAttribute("aria-label", "HumanSignal detection explanation");
      card.replaceChildren();
      const badge = document.createElement("span");
      badge.className = "hs-badge";
      badge.textContent = "HumanSignal · suspicious pattern";
      card.append(badge);
      const details = document.createElement("ul");
      for (const signal of result.signals) {
        const item = document.createElement("li");
        item.textContent = `${signal.strength.toUpperCase()}: ${signal.explanation}`;
        details.append(item);
      }
      card.append(details);

      const toggle = document.createElement("button");
      toggle.type = "button";
      toggle.className = "hs-action";
      const sync = () => {
        const hidden = content.classList.contains("hs-hidden");
        toggle.textContent = hidden ? "Show comment" : "Hide comment";
        toggle.setAttribute("aria-expanded", String(!hidden));
      };
      toggle.addEventListener("click", () => {
        const hide = !content.classList.contains("hs-hidden");
        content.classList.toggle("hs-hidden", hide);
        overrides.set(comment.id, hide);
        sync();
        onVisibilityChange();
      });
      card.append(toggle);
      const note = document.createElement("span");
      note.className = "hs-muted";
      note.textContent = " Pattern evidence only — not proof of automation.";
      card.append(note);
      if (!existing) {
        const header = comment.element.querySelector<HTMLElement>("#header") ?? comment.element.firstElementChild;
        if (!header) return;
        header.append(card);
      }
      content.classList.toggle("hs-hidden", overrides.get(comment.id) ?? shouldCollapse(result, settings));
      sync();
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
        overrides.get(result.commentId) ?? shouldCollapse(result, settings),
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
          overrides.set(comment.id, false);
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
      const safeFallback: UserSettings = { ...DEFAULT_SETTINGS, enabled: false, showLabels: false };
      return new Promise((resolve) => chrome.storage.local.get(DEFAULT_SETTINGS, (value: Partial<UserSettings>) => {
        if (chrome.runtime.lastError) return resolve(safeFallback);
        resolve({ ...DEFAULT_SETTINGS, ...value });
      }));
    }

    async function scan(): Promise<void> {
      if (processing) {
        scheduled = false;
        rerunRequested = true;
        return;
      }
      processing = true;
      scheduled = false;
      try {
        installStyles();
        const settings = await readSettings();
        if (!settings.enabled || !settings.showLabels) overrides.clear();
        const comments = getComments();
        if (!comments.length) {
          document.getElementById(PANEL_ID)?.remove();
          return;
        }
        const results = analyzeComments(comments);
        const byId = new Map(comments.map((comment) => [comment.id, comment]));
        for (const result of results) {
          const comment = byId.get(result.commentId);
          if (comment) updateComment(result, comment, settings, () => updateSummary(comments, results, settings));
        }
        updateSummary(comments, results, settings);
      } catch {
        // Fail open: analysis or UI failures must never hide page comments.
        document.querySelectorAll<HTMLElement>("#content-text.hs-hidden").forEach((node) => node.classList.remove("hs-hidden"));
        document.getElementById(PANEL_ID)?.remove();
      } finally {
        processing = false;
        if (rerunRequested) {
          rerunRequested = false;
          schedule();
        }
      }
    }

    function schedule(): void {
      if (scheduled) return;
      scheduled = true;
      window.setTimeout(() => void scan(), 400);
    }

    const observer = new MutationObserver((records) => {
      const changed = records.some((record) => {
        const target = record.target instanceof Element ? record.target : record.target.parentElement;
        if (target?.closest(".hs-review, #humansignal-panel, #humansignal-style")) return false;
        if (record.type === "characterData") {
          return Boolean(target?.closest("ytd-comment-thread-renderer #content-text"));
        }
        const nodes = [...Array.from(record.addedNodes), ...Array.from(record.removedNodes)];
        return nodes.some((node) => !(node instanceof Element) ||
          !node.matches(".hs-review, #humansignal-panel, #humansignal-style"));
      });
      if (changed) schedule();
    });
    observer.observe(document.documentElement, { childList: true, characterData: true, subtree: true });

    chrome.storage.onChanged.addListener((changes: Record<string, chrome.storage.StorageChange>, area: string) => {
      if (area === "local" && ("enabled" in changes || "collapseThreshold" in changes || "showLabels" in changes)) schedule();
    });
    schedule();
  },
});
