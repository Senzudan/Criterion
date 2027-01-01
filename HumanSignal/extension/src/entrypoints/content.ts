import { analyzeComments, MAX_COMMENTS, MAX_COMMENT_LENGTH, normalizeForMatch } from "../core/detector";
import { DEFAULT_SETTINGS, type CommentRecord, type DetectionResult, type UserSettings } from "../core/types";
import { decideAction } from "../core/policy";
import { SessionDuplicateIndex } from "../core/session";

function el(tag: string, className = "", text = ""): HTMLElement {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

export default defineContentScript({
  matches: ["https://www.youtube.com/*"],
  runAt: "document_idle",
  main() {
    const STYLE_ID = "criterion-style";
    const PANEL_ID = "criterion-summary";
    const ids = new WeakMap<HTMLElement, { id: string; fingerprint: string }>();
    const manuallyHidden = new Set<string>();
    const userShown = new Set<string>();
    const sessionDuplicates = new SessionDuplicateIndex(10_000);
    let sequence = 0;
    let batchStart = 0;
    let currentVideo = videoKey();
    let scheduled = false;
    let processing = false;
    let rerunRequested = false;

    function videoKey(): string {
      try {
        const url = new URL(location.href);
        return url.searchParams.get("v") ?? `${url.pathname}${url.search}`;
      } catch {
        return location.pathname;
      }
    }

    function installStyles(): void {
      if (document.getElementById(STYLE_ID)) return;
      const style = document.createElement("style");
      style.id = STYLE_ID;
      style.textContent = `
        #${PANEL_ID}{font:12px Arial,sans-serif;color:var(--yt-spec-text-secondary);margin:8px 0;padding:12px;border:1px solid var(--yt-spec-10-percent-layer);border-radius:12px;background:var(--yt-spec-badge-chip-background)}
        #${PANEL_ID} .criterion-row{display:flex;align-items:center;gap:9px;flex-wrap:wrap;margin-top:8px}
        #${PANEL_ID} .criterion-count{color:var(--yt-spec-text-primary);font-weight:650}
        .criterion-review{font:12px Arial,sans-serif;color:var(--yt-spec-text-secondary);margin:7px 0;padding:9px 11px;border:1px solid var(--yt-spec-10-percent-layer);border-radius:9px;background:var(--yt-spec-badge-chip-background)}
        .criterion-review strong{font-weight:650;color:var(--yt-spec-text-primary)}
        .criterion-label{display:inline-block;font-size:10px;letter-spacing:.03em;padding:3px 7px;border-radius:10px;background:var(--yt-spec-badge-chip-background);border:1px solid var(--yt-spec-10-percent-layer);margin:0 5px 5px 0}
        .criterion-hidden{display:none!important}
        .criterion-action{cursor:pointer;border:0;background:transparent;color:var(--yt-spec-call-to-action);font:inherit;padding:5px 8px;border-radius:6px}
        .criterion-action:focus-visible{outline:2px solid var(--yt-spec-call-to-action);outline-offset:2px}
        .criterion-muted{opacity:.8;line-height:1.45}
        .criterion-review ul{margin:6px 0 7px;padding-left:18px}
        .criterion-review li{margin:2px 0}
      `;
      document.documentElement.append(style);
    }

    function readCommentText(root: HTMLElement): string {
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
      let text = "";
      let visited = 0;
      while (text.length < MAX_COMMENT_LENGTH + 1 && visited < 256) {
        const node = walker.nextNode();
        if (!node) break;
        visited++;
        if (node.nodeType === Node.TEXT_NODE) {
          text += (node.nodeValue ?? "").slice(0, MAX_COMMENT_LENGTH + 1 - text.length);
        } else if (node instanceof HTMLImageElement && node.alt.trim()) {
          text += ` ${node.alt.trim()} `;
        }
      }
      return text.trim().slice(0, MAX_COMMENT_LENGTH + 1);
    }

    function externalHost(rawHref: string): string | null {
      try {
        let url = new URL(rawHref, location.href);
        if (url.hostname.endsWith("youtube.com") && url.pathname === "/redirect") {
          const target = url.searchParams.get("q") ?? url.searchParams.get("url");
          if (!target) return null;
          url = new URL(target);
        }
        if (url.protocol !== "https:" && url.protocol !== "http:") return null;
        const host = url.hostname.toLowerCase().replace(/^www\./, "");
        if (!host || host === "youtube.com" || host.endsWith(".youtube.com") || host === "youtu.be") return null;
        return host;
      } catch {
        return null;
      }
    }

    function linkHosts(content: HTMLElement): string[] {
      const hosts = new Set<string>();
      for (const anchor of Array.from(content.querySelectorAll<HTMLAnchorElement>("a[href]")).slice(0, 20)) {
        const host = externalHost(anchor.getAttribute("href") ?? anchor.href);
        if (host) hosts.add(host);
      }
      return Array.from(hosts);
    }

    function hashFingerprint(text: string, hosts: string[]): string {
      const value = `${normalizeForMatch(text)}\u0000${hosts.slice().sort().join(",")}`;
      let hash = 0x811c9dc5;
      for (let index = 0; index < value.length; index++) {
        hash ^= value.charCodeAt(index);
        hash = Math.imul(hash, 0x01000193);
      }
      return (hash >>> 0).toString(16);
    }

    function isInViewport(element: HTMLElement): boolean {
      const rect = element.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0 && rect.bottom > 0 && rect.top < window.innerHeight;
    }

    function clearReview(element: HTMLElement): void {
      element.querySelector<HTMLElement>("#content-text")?.classList.remove("criterion-hidden");
      element.querySelector(".criterion-review")?.remove();
    }

    function resetVideoSession(): void {
      document.querySelectorAll<HTMLElement>("ytd-comment-thread-renderer").forEach(clearReview);
      document.getElementById(PANEL_ID)?.remove();
      manuallyHidden.clear();
      userShown.clear();
      sessionDuplicates.clear();
      batchStart = 0;
      sequence = 0;
    }

    function getComments(): { comments: CommentRecord[]; total: number; batchEnd: number } {
      const elements = Array.from(document.querySelectorAll<HTMLElement>("ytd-comment-thread-renderer"));
      const total = elements.length;
      if (batchStart >= total) batchStart = Math.max(0, Math.floor(Math.max(0, total - 1) / MAX_COMMENTS) * MAX_COMMENTS);
      const selected = elements.slice(batchStart, batchStart + MAX_COMMENTS);
      const comments = selected.map((element) => {
        const content = element.querySelector<HTMLElement>("#content-text");
        const text = content ? readCommentText(content) : "";
        const hosts = content ? linkHosts(content) : [];
        const fingerprint = hashFingerprint(text, hosts);
        let session = ids.get(element);
        if (session && session.fingerprint !== fingerprint) {
          clearReview(element);
          manuallyHidden.delete(session.id);
          userShown.delete(session.id);
          session.fingerprint = fingerprint;
        }
        if (!session) {
          session = { id: `criterion-${++sequence}`, fingerprint };
          ids.set(element, session);
        }
        return { id: session.id, text, linkHosts: hosts, element };
      }).filter((comment) => comment.text.length > 0);
      return { comments, total, batchEnd: Math.min(total, batchStart + selected.length) };
    }

    function remember(set: Set<string>, id: string): void {
      set.add(id);
      while (set.size > 10_000) {
        const oldest = set.values().next().value as string | undefined;
        if (!oldest) break;
        set.delete(oldest);
      }
    }

    function syncActionButton(button: HTMLButtonElement, hidden: boolean): void {
      button.textContent = hidden ? "Show comment" : "Hide comment";
      button.setAttribute("aria-expanded", String(!hidden));
    }

    function showComment(comment: CommentRecord, persistOverride: boolean): void {
      comment.element.querySelector<HTMLElement>("#content-text")?.classList.remove("criterion-hidden");
      if (persistOverride) {
        remember(userShown, comment.id);
        manuallyHidden.delete(comment.id);
      }
      const button = comment.element.querySelector<HTMLButtonElement>(".criterion-review .criterion-toggle");
      if (button) syncActionButton(button, false);
    }

    function hideComment(comment: CommentRecord): void {
      comment.element.querySelector<HTMLElement>("#content-text")?.classList.add("criterion-hidden");
      remember(manuallyHidden, comment.id);
      userShown.delete(comment.id);
      const button = comment.element.querySelector<HTMLButtonElement>(".criterion-review .criterion-toggle");
      if (button) syncActionButton(button, true);
    }

    function noteWrongHide(comment: CommentRecord): void {
      showComment(comment, true);
      chrome.storage.local.get({ wrongHideCount: 0 }, (value: { wrongHideCount: number }) => {
        const count = Number.isFinite(value.wrongHideCount) ? value.wrongHideCount : 0;
        chrome.storage.local.set({ wrongHideCount: count + 1 });
      });
    }

    function updateComment(
      result: DetectionResult,
      comment: CommentRecord,
      settings: UserSettings,
    ): boolean {
      const content = comment.element.querySelector<HTMLElement>("#content-text");
      const existing = comment.element.querySelector<HTMLElement>(".criterion-review");
      if (!content) return false;

      if (settings.viewMode === "off" || !settings.showLabels || result.signals.length === 0) {
        existing?.remove();
        content.classList.toggle("criterion-hidden", manuallyHidden.has(comment.id) && !userShown.has(comment.id));
        return false;
      }

      const action = decideAction(result, settings, {
        inViewport: isInViewport(comment.element),
        userShown: userShown.has(comment.id),
      });
      const hidden = userShown.has(comment.id) ? false : manuallyHidden.has(comment.id) || action === "collapse";

      const panel = existing ?? document.createElement("section");
      panel.className = "criterion-review";
      panel.setAttribute("aria-label", "Criterion pattern explanation");
      panel.replaceChildren();

      const label = document.createElement("span");
      label.className = "criterion-label";
      label.textContent = result.firstInGroup && result.groupSize > 1
        ? `Example kept visible · ${result.groupSize} similar comments`
        : hidden ? "Criterion · repeated pattern" : "Criterion · review cue";
      panel.append(label);

      const list = document.createElement("ul");
      for (const signal of result.signals) {
        const item = document.createElement("li");
        item.textContent = `${signal.strength.toUpperCase()}: ${signal.explanation}`;
        list.append(item);
      }
      panel.append(list);

      const toggle = document.createElement("button");
      toggle.type = "button";
      toggle.className = "criterion-action criterion-toggle";
      syncActionButton(toggle, hidden);
      toggle.addEventListener("click", () => {
        const isHidden = content.classList.contains("criterion-hidden");
        if (isHidden) {
          showComment(comment, true);
          panel.querySelector(".criterion-wrong")?.remove();
        } else {
          hideComment(comment);
          if (!panel.querySelector(".criterion-wrong")) {
            const wrong = document.createElement("button");
            wrong.type = "button";
            wrong.className = "criterion-action criterion-wrong";
            wrong.textContent = "This was wrong";
            wrong.addEventListener("click", () => {
              noteWrongHide(comment);
              panel.querySelector(".criterion-wrong")?.remove();
              updateSummary(lastComments, lastResults, settings, lastTotal, lastBatchEnd);
            });
            panel.append(wrong);
          }
        }
        updateSummary(lastComments, lastResults, settings, lastTotal, lastBatchEnd);
      });
      panel.append(toggle);

      if (hidden) {
        const wrong = document.createElement("button");
        wrong.type = "button";
        wrong.className = "criterion-action criterion-wrong";
        wrong.textContent = "This was wrong";
        wrong.addEventListener("click", () => {
          noteWrongHide(comment);
          updateSummary(lastComments, lastResults, settings, lastTotal, lastBatchEnd);
        });
        panel.append(wrong);
      }

      const note = document.createElement("span");
      note.className = "criterion-muted";
      note.textContent = "Content pattern only — not proof of automation or AI authorship.";
      panel.append(note);

      if (!existing) {
        const header = comment.element.querySelector<HTMLElement>("#header") ?? comment.element.firstElementChild;
        if (!header) return false;
        header.append(panel);
      }
      content.classList.toggle("criterion-hidden", hidden);
      syncActionButton(toggle, hidden);
      return hidden;
    }

    let lastComments: CommentRecord[] = [];
    let lastResults: DetectionResult[] = [];
    let lastTotal = 0;
    let lastBatchEnd = 0;

    function updateSummary(
      comments: CommentRecord[],
      results: DetectionResult[],
      settings: UserSettings,
      total: number,
      batchEnd: number,
    ): void {
      let panel = document.getElementById(PANEL_ID);
      if (!panel) {
        panel = document.createElement("section");
        panel.id = PANEL_ID;
        const target = document.querySelector<HTMLElement>("#comments #header") ??
          document.querySelector<HTMLElement>("ytd-comments");
        target?.prepend(panel);
      }
      if (!panel) return;
      const flagged = results.filter((result) => result.signals.length > 0).length;
      const collapsed = comments.filter((comment) =>
        comment.element.querySelector<HTMLElement>("#content-text")?.classList.contains("criterion-hidden"),
      ).length;
      panel.replaceChildren();
      panel.append(el("strong", "", "Criterion · comment review"));
      const summary = el("div", "criterion-count", `${comments.length} comments checked in this batch · ${flagged} with review signals · ${collapsed} collapsed`);
      panel.append(summary);
      const info = el("div", "criterion-muted",
        total > MAX_COMMENTS
          ? `Batch ${Math.floor(batchStart / MAX_COMMENTS) + 1} · checked through item ${batchEnd} of ${total} loaded top-level comments. Replies are not included.`
          : `${total} loaded top-level comments in this view. Replies are not included.`);
      panel.append(info);
      const row = el("div", "criterion-row");
      const restore = document.createElement("button");
      restore.type = "button";
      restore.className = "criterion-action";
      restore.textContent = "Restore all in this batch";
      restore.addEventListener("click", () => {
        for (const comment of comments) showComment(comment, true);
        updateSummary(comments, results, settings, total, batchEnd);
      });
      row.append(restore);
      if (batchEnd < total) {
        const next = document.createElement("button");
        next.type = "button";
        next.className = "criterion-action";
        next.textContent = "Check next 250";
        next.addEventListener("click", () => {
          batchStart += MAX_COMMENTS;
          schedule();
        });
        row.append(next);
      }
      if (batchStart > 0) {
        const first = document.createElement("button");
        first.type = "button";
        first.className = "criterion-action";
        first.textContent = "Back to first batch";
        first.addEventListener("click", () => {
          batchStart = 0;
          schedule();
        });
        row.append(first);
      }
      panel.append(row);
    }

    function readSettings(): Promise<UserSettings> {
      const safeFallback: UserSettings = { ...DEFAULT_SETTINGS, viewMode: "off", showLabels: false, disclosureAccepted: false };
      return new Promise((resolve) => chrome.storage.local.get(DEFAULT_SETTINGS, (value: Partial<UserSettings> & { enabled?: boolean; collapseThreshold?: string }) => {
        if (chrome.runtime.lastError) return resolve(safeFallback);
        const validModes = ["clean", "focus", "label-only", "inspect", "off"];
        let viewMode = value.viewMode;
        if (!validModes.includes(String(viewMode))) {
          viewMode = value.enabled === false ? "off" : value.collapseThreshold === "moderate" ? "focus" : "clean";
        }
        resolve({
          ...DEFAULT_SETTINGS,
          ...value,
          viewMode: viewMode as UserSettings["viewMode"],
          showLabels: value.showLabels !== false,
          disclosureAccepted: value.disclosureAccepted === true,
        });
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
        const newVideo = videoKey();
        if (newVideo !== currentVideo) {
          resetVideoSession();
          currentVideo = newVideo;
        }
        const settings = await readSettings();
        if (!settings.disclosureAccepted || settings.viewMode === "off") {
          manuallyHidden.clear();
          userShown.clear();
          sessionDuplicates.clear();
          batchStart = 0;
          document.querySelectorAll<HTMLElement>("ytd-comment-thread-renderer").forEach((element) => {
            const content = element.querySelector<HTMLElement>("#content-text");
            content?.classList.remove("criterion-hidden");
            element.querySelector(".criterion-review")?.remove();
          });
          document.getElementById(PANEL_ID)?.remove();
          return;
        }
        installStyles();
        const { comments, total, batchEnd } = getComments();
        if (!comments.length) {
          document.getElementById(PANEL_ID)?.remove();
          return;
        }
        const results = analyzeComments(comments);
        const byId = new Map(comments.map((comment) => [comment.id, comment]));

        // Populate the session index before rendering so the first item receives
        // the group's final count as well as every later copy.
        for (const comment of comments) {
          const contextKey = comment.linkHosts.slice().sort().join(",");
          sessionDuplicates.observe(comment.id, comment.text, contextKey);
        }

        for (const result of results) {
          const comment = byId.get(result.commentId);
          if (!comment) continue;
          const contextKey = comment.linkHosts.slice().sort().join(",");
          const group = sessionDuplicates.observe(comment.id, comment.text, contextKey);
          result.signals = result.signals.filter((signal) => signal.kind !== "exact-repeat");
          result.firstInGroup = Boolean(group && comment.id === group.firstId);
          if (group) {
            result.groupSize = group.count;
            result.signals.push({
              kind: "exact-repeat",
              strength: group.strength,
              groupId: "session-exact-" + group.fingerprint,
              evidence: { code: "session-exact-text-count", count: group.count },
              explanation: "The same normalized wording and link destinations appear in " + group.count + " comments checked in this video session. The first rendered copy stays visible.",
            });
          }
          updateComment(result, comment, settings);
        }
        lastComments = comments;
        lastResults = results;
        lastTotal = total;
        lastBatchEnd = batchEnd;
        updateSummary(comments, results, settings, total, batchEnd);
      } catch {
        // Fail open: never leave comments hidden if analysis or rendering fails.
        document.querySelectorAll<HTMLElement>("#content-text.criterion-hidden").forEach((node) => node.classList.remove("criterion-hidden"));
        document.querySelectorAll(".criterion-review").forEach((node) => node.remove());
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
      window.setTimeout(() => void scan(), 350);
    }

    const observer = new MutationObserver((records) => {
      const changed = records.some((record) => {
        const target = record.target instanceof Element ? record.target : record.target.parentElement;
        if (target?.closest(".criterion-review, #criterion-summary, #criterion-style")) return false;
        if (record.type === "characterData") {
          return Boolean(target?.closest("ytd-comment-thread-renderer #content-text"));
        }
        const nodes = [...Array.from(record.addedNodes), ...Array.from(record.removedNodes)];
        return nodes.some((node) => !(node instanceof Element) ||
          !node.matches(".criterion-review, #criterion-summary, #criterion-style"));
      });
      if (changed) schedule();
    });
    observer.observe(document.documentElement, { childList: true, characterData: true, subtree: true });
    window.addEventListener("yt-navigate-finish", schedule);
    window.addEventListener("popstate", schedule);
    chrome.storage.onChanged.addListener((changes: Record<string, chrome.storage.StorageChange>, area: string) => {
      if (area === "local" && ("viewMode" in changes || "showLabels" in changes || "disclosureAccepted" in changes)) schedule();
    });
    schedule();
  },
});
