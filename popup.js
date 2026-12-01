const $ = (id) => document.getElementById(id);
const views = ["setup", "main", "ask", "manage", "change"];
let pending = null; // action to run after the password check

if (new URLSearchParams(location.search).has("setup")) document.body.classList.add("page");

function show(name) {
  views.forEach((v) => ($("v-" + v).hidden = v !== name));
  const first = $("v-" + name).querySelector("input");
  if (first) first.focus();
}

document.querySelectorAll("[data-back]").forEach((b) => b.addEventListener("click", () => { pending = null; render(); }));

async function activeTab() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    return tab;
  } catch {
    return null;
  }
}

async function render() {
  const { auth, locked } = await CL.state();
  if (!auth) return show("setup");

  const tab = await activeTab();
  const id = tab && tab.url ? CL.chatId(tab.url) : null;
  const cur = $("current");
  cur.replaceChildren();
  const n = Object.keys(locked).length;
  $("count").textContent = n === 1 ? "1 chat locked" : `${n} chats locked`;

  if (!id) {
    const p = document.createElement("p");
    p.className = "status";
    p.style.margin = "0";
    p.textContent = "Open a chat on claude.ai to lock it.";
    cur.append(p);
  } else {
    const isLocked = !!locked[id];
    const title = document.createElement("p");
    title.className = "title";
    title.textContent = isLocked ? "Current chat" : CL.cleanTitle(tab.title) || "Current chat";
    const status = document.createElement("p");
    status.className = "status" + (isLocked ? " on" : "");
    status.textContent = isLocked ? "🔒 Locked" : "Not locked";
    const btn = document.createElement("button");
    if (isLocked) {
      btn.textContent = "Remove lock";
      btn.className = "danger";
      btn.onclick = () => ask("Enter password to remove the lock", () => CL.unlockChat(id).then(render));
    } else {
      btn.textContent = "Lock this chat";
      btn.onclick = async () => { await CL.lockChat(id, CL.cleanTitle(tab.title)); render(); };
    }
    cur.append(title, status, btn);
  }
  show("main");
}

function ask(title, action) {
  $("a-title").textContent = title;
  $("a-err").textContent = "";
  $("a-pw").value = "";
  pending = action;
  show("ask");
}

$("f-ask").addEventListener("submit", async (e) => {
  e.preventDefault();
  const btn = e.submitter;
  btn.disabled = true;
  const res = await CL.verify($("a-pw").value);
  btn.disabled = false;
  $("a-pw").value = "";
  if (!res.ok) {
    $("a-err").textContent = res.wait ? `Too many attempts. Try again in ${res.wait}s.` : "Wrong password.";
    return;
  }
  const action = pending;
  pending = null;
  if (action) await action();
});

$("f-setup").addEventListener("submit", async (e) => {
  e.preventDefault();
  const pw = $("s-pw").value;
  if (pw.length < 4) return ($("s-err").textContent = "Use at least 4 characters.");
  if (pw !== $("s-pw2").value) return ($("s-err").textContent = "Passwords don't match.");
  await chrome.storage.local.set({ auth: await CL.makeAuth(pw), throttle: { fails: 0, until: 0 } });
  if (document.body.classList.contains("page")) {
    $("v-setup").innerHTML = "<h2>You're all set</h2><p class='muted'>Open a chat on claude.ai, then click the ChatLock icon in your toolbar (or right-click a chat in the sidebar) to lock it.</p>";
    return;
  }
  render();
});

$("b-manage").addEventListener("click", () => ask("Enter password to see locked chats", renderList));

async function renderList() {
  const { locked } = await CL.state();
  const list = $("list");
  list.replaceChildren();
  const entries = Object.entries(locked).sort((a, b) => b[1].lockedAt - a[1].lockedAt);
  if (!entries.length) {
    const li = document.createElement("p");
    li.className = "empty";
    li.textContent = "No locked chats yet.";
    list.append(li);
  }
  for (const [id, info] of entries) {
    const li = document.createElement("li");
    const a = document.createElement("a");
    a.href = `https://claude.ai/chat/${id}`;
    a.target = "_blank";
    a.textContent = info.title || "Untitled chat";
    const small = document.createElement("small");
    small.textContent = "Locked " + new Date(info.lockedAt).toLocaleDateString();
    a.append(small);
    const rm = document.createElement("button");
    rm.className = "danger";
    rm.textContent = "Unlock";
    rm.title = "Remove the lock from this chat";
    rm.onclick = async () => { await CL.unlockChat(id); renderList(); };
    li.append(a, rm);
    list.append(li);
  }
  show("manage");
}

$("b-change").addEventListener("click", () => {
  ["c-old", "c-new", "c-new2"].forEach((i) => ($(i).value = ""));
  $("c-err").textContent = "";
  show("change");
});

$("f-change").addEventListener("submit", async (e) => {
  e.preventDefault();
  const err = $("c-err");
  if ($("c-new").value.length < 4) return (err.textContent = "Use at least 4 characters.");
  if ($("c-new").value !== $("c-new2").value) return (err.textContent = "New passwords don't match.");
  const res = await CL.verify($("c-old").value);
  if (!res.ok) return (err.textContent = res.wait ? `Too many attempts. Try again in ${res.wait}s.` : "Current password is wrong.");
  await chrome.storage.local.set({ auth: await CL.makeAuth($("c-new").value) });
  render();
});

render();
