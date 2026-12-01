importScripts("lib.js");

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: "cl-lock-link",
      title: "Lock this chat",
      contexts: ["link"],
      targetUrlPatterns: ["https://claude.ai/chat/*"],
      documentUrlPatterns: ["https://claude.ai/*"],
    });
    chrome.contextMenus.create({
      id: "cl-lock-page",
      title: "Lock this chat",
      contexts: ["page"],
      documentUrlPatterns: ["https://claude.ai/chat/*"],
    });
  });
  chrome.storage.local.get("auth").then(({ auth }) => {
    if (!auth) chrome.tabs.create({ url: chrome.runtime.getURL("popup.html?setup=1") });
  });
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  const url = info.menuItemId === "cl-lock-link" ? info.linkUrl : info.pageUrl;
  const id = CL.chatId(url);
  if (!id) return;
  const { auth } = await CL.state();
  if (!auth) {
    chrome.tabs.create({ url: chrome.runtime.getURL("popup.html?setup=1") });
    return;
  }
  const title = info.menuItemId === "cl-lock-page" ? CL.cleanTitle(tab && tab.title) : "";
  await CL.lockChat(id, title);
});
