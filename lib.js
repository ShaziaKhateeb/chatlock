// Shared helpers: password hashing, throttling, storage access.
// Loaded by the content script, the popup and the background worker.
const CL = (() => {
  const enc = new TextEncoder();
  const ITERATIONS = 250000;
  const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
  const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

  async function derive(password, salt, iterations) {
    const key = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
    const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations }, key, 256);
    return b64(bits);
  }

  function safeEqual(a, b) {
    if (a.length !== b.length) return false;
    let diff = 0;
    for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
    return diff === 0;
  }

  // Only a salted PBKDF2 hash of the password is stored, never the password.
  async function makeAuth(password) {
    const salt = crypto.getRandomValues(new Uint8Array(16));
    return { salt: b64(salt), iterations: ITERATIONS, hash: await derive(password, salt, ITERATIONS) };
  }

  // Checks a password, with an increasing lockout after 5 wrong tries.
  async function verify(password) {
    const { auth, throttle = { fails: 0, until: 0 } } = await chrome.storage.local.get(["auth", "throttle"]);
    if (!auth) return { ok: false, wait: 0 };
    const now = Date.now();
    if (now < throttle.until) return { ok: false, wait: Math.ceil((throttle.until - now) / 1000) };
    const ok = safeEqual(await derive(password, unb64(auth.salt), auth.iterations), auth.hash);
    if (ok) {
      await chrome.storage.local.set({ throttle: { fails: 0, until: 0 } });
      return { ok: true, wait: 0 };
    }
    throttle.fails += 1;
    if (throttle.fails >= 5) throttle.until = now + 30000 * 2 ** Math.min(throttle.fails - 5, 5);
    await chrome.storage.local.set({ throttle });
    return { ok: false, wait: throttle.until > now ? Math.ceil((throttle.until - now) / 1000) : 0 };
  }

  function chatId(url) {
    try {
      const m = new URL(url, "https://claude.ai").pathname.match(/^\/chat\/([0-9a-f-]{36})/i);
      return m ? m[1].toLowerCase() : null;
    } catch {
      return null;
    }
  }

  async function state() {
    const { auth = null, locked = {} } = await chrome.storage.local.get(["auth", "locked"]);
    return { auth, locked };
  }

  async function lockChat(id, title) {
    const { locked = {} } = await chrome.storage.local.get("locked");
    locked[id] = { title: title || "", lockedAt: Date.now() };
    await chrome.storage.local.set({ locked });
  }

  async function unlockChat(id) {
    const { locked = {} } = await chrome.storage.local.get("locked");
    delete locked[id];
    await chrome.storage.local.set({ locked });
  }

  const cleanTitle = (t) => (t || "").replace(/\s*[-–|]\s*Claude\s*$/i, "").trim();

  return { makeAuth, verify, chatId, state, lockChat, unlockChat, cleanTitle };
})();
