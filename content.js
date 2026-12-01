(() => {
  const root = document.documentElement;
  root.classList.add("cl-pending");

  const LOCKED_TITLE = "Locked chat";
  const RELOCK_AFTER_HIDDEN_MS = 2 * 60 * 1000;

  let locked = {};
  let hasAuth = false;
  let ready = false;
  let lastId = null;
  let lastHref = "";
  let realTitle = "";
  let hiddenAt = 0;
  const unlocked = new Set(); // chats unlocked in this tab until you leave them
  let host = null;
  let ui = null;

  async function load() {
    const s = await CL.state();
    locked = s.locked;
    hasAuth = !!s.auth;
    ready = true;
  }

  const isLockedNow = () => {
    const id = CL.chatId(location.href);
    return !!(id && hasAuth && locked[id] && !unlocked.has(id));
  };

  function evaluate() {
    if (!ready) return;
    lastHref = location.href;
    const id = CL.chatId(location.href);
    if (id !== lastId) {
      if (lastId) unlocked.delete(lastId); // relock a chat once you leave it
      lastId = id;
    }
    if (isLockedNow()) showOverlay();
    else hideOverlay();
    root.classList.remove("cl-pending");
    maskLinks();
  }

  // ---------- lock screen ----------
  function buildOverlay() {
    host = document.createElement("div");
    host.id = "chatlock-overlay";
    host.style.cssText = "all:initial;position:fixed;inset:0;z-index:2147483647;";
    const shadow = host.attachShadow({ mode: "closed" });
    shadow.innerHTML = `
      <style>
        :host { all: initial; }
        .wrap { position: fixed; inset: 0; display: grid; place-items: center;
          background: #f6f5f1; color: #1f1e1b; font: 15px/1.45 system-ui, -apple-system, "Segoe UI", sans-serif; }
        @media (prefers-color-scheme: dark) { .wrap { background: #1d1c1a; color: #ecebe6; }
          .card { background: #262522 !important; border-color: #3a3833 !important; }
          input { background: #1d1c1a !important; color: #ecebe6 !important; border-color: #4a4842 !important; }
          .muted { color: #a3a199 !important; } a { color: #c9c6bc !important; } }
        .card { width: min(360px, calc(100vw - 32px)); box-sizing: border-box; padding: 28px 24px;
          background: #fff; border: 1px solid #e3e1da; border-radius: 16px; text-align: center;
          box-shadow: 0 10px 40px rgba(0,0,0,.08); }
        .icon { width: 44px; height: 44px; margin: 0 auto 12px; border-radius: 12px; display: grid; place-items: center;
          background: #4f46e5; color: #fff; }
        h1 { font-size: 18px; margin: 0 0 4px; font-weight: 600; }
        .muted { color: #6b6960; margin: 0 0 18px; font-size: 14px; }
        form { display: flex; flex-direction: column; gap: 10px; }
        input { font: inherit; padding: 10px 12px; border-radius: 10px; border: 1px solid #d6d3ca; outline: none; }
        input:focus { border-color: #4f46e5; box-shadow: 0 0 0 3px rgba(79,70,229,.2); }
        button { font: inherit; font-weight: 600; padding: 10px 12px; border: 0; border-radius: 10px;
          background: #4f46e5; color: #fff; cursor: pointer; }
        button:disabled { opacity: .6; cursor: default; }
        .err { color: #c2410c; font-size: 13px; min-height: 18px; margin: 2px 0 0; }
        a { display: inline-block; margin-top: 14px; color: #55534c; font-size: 13px; }
      </style>
      <div class="wrap" role="dialog" aria-modal="true" aria-labelledby="t">
        <div class="card">
          <div class="icon" aria-hidden="true">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>
          </div>
          <h1 id="t">This chat is locked</h1>
          <p class="muted">Enter your ChatLock password to view it.</p>
          <form>
            <input type="password" autocomplete="current-password" placeholder="Password" aria-label="Password" required>
            <button type="submit">Unlock</button>
            <p class="err" role="alert"></p>
          </form>
          <a href="https://claude.ai/new">Start a new chat instead</a>
        </div>
      </div>`;
    const form = shadow.querySelector("form");
    const input = shadow.querySelector("input");
    const btn = shadow.querySelector("button");
    const err = shadow.querySelector(".err");
    // Keep keystrokes away from claude.ai's own shortcuts.
    ["keydown", "keyup", "keypress"].forEach((t) => host.addEventListener(t, (e) => e.stopPropagation()));
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      btn.disabled = true;
      err.textContent = "";
      const res = await CL.verify(input.value);
      btn.disabled = false;
      input.value = "";
      if (res.ok) {
        const id = CL.chatId(location.href);
        if (id) unlocked.add(id);
        evaluate();
      } else {
        err.textContent = res.wait ? `Too many attempts. Try again in ${res.wait}s.` : "Wrong password.";
        input.focus();
      }
    });
    ui = { input, err };
  }

  function showOverlay() {
    if (!host) buildOverlay();
    root.classList.add("cl-locked");
    if (!host.isConnected) {
      root.appendChild(host);
      ui.err.textContent = "";
      setTimeout(() => ui.input.focus(), 0);
    }
    enforceTitle();
  }

  function hideOverlay() {
    root.classList.remove("cl-locked");
    if (host && host.isConnected) {
      host.remove();
      if (realTitle && document.title === LOCKED_TITLE) document.title = realTitle;
    }
  }

  // Don't leak the chat's name in the browser tab while it is locked.
  function enforceTitle() {
    if (document.title !== LOCKED_TITLE) {
      realTitle = document.title;
      document.title = LOCKED_TITLE;
    }
  }

  // ---------- sidebar masking ----------
  function maskLinks() {
    if (!document.body) return;
    let titlesFound = null;
    document.querySelectorAll('a[href*="/chat/"]').forEach((a) => {
      const id = CL.chatId(a.getAttribute("href"));
      const isLocked = !!(id && hasAuth && locked[id]);
      if (isLocked && !a.hasAttribute("data-cl-masked")) a.setAttribute("data-cl-masked", "");
      if (!isLocked && a.hasAttribute("data-cl-masked")) a.removeAttribute("data-cl-masked");
      // Fill in a title for chats locked from a right-click menu.
      if (isLocked && !locked[id].title) {
        const text = a.textContent.trim();
        if (text) (titlesFound ||= {})[id] = text.slice(0, 120);
      }
    });
    if (titlesFound) {
      chrome.storage.local.get("locked").then(({ locked: l = {} }) => {
        for (const [id, t] of Object.entries(titlesFound)) if (l[id] && !l[id].title) l[id].title = t;
        chrome.storage.local.set({ locked: l });
      });
    }
  }

  // ---------- wiring ----------
  // claude.ai is a single-page app: watch DOM changes and URL changes.
  let scheduled = false;
  const observer = new MutationObserver(() => {
    if (location.href !== lastHref) evaluate(); // runs before paint, so content never flashes
    else if (root.classList.contains("cl-locked")) enforceTitle();
    if (!scheduled) {
      scheduled = true;
      requestAnimationFrame(() => { scheduled = false; maskLinks(); });
    }
  });
  observer.observe(root, { childList: true, subtree: true, characterData: true });
  setInterval(() => { if (location.href !== lastHref) evaluate(); }, 250);
  window.addEventListener("popstate", evaluate);

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) hiddenAt = Date.now();
    else if (hiddenAt && Date.now() - hiddenAt > RELOCK_AFTER_HIDDEN_MS) {
      unlocked.clear();
      evaluate();
    }
  });

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local" || !(changes.locked || changes.auth)) return;
    load().then(evaluate);
  });

  load().then(evaluate).catch(() => root.classList.remove("cl-pending"));
})();
