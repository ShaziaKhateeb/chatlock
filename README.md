# ChatLock: lock individual chats on claude.ai

A browser extension for Chrome, Edge, Brave and other Chromium browsers. It password-protects individual chats on claude.ai.

## Features
- **Lock any chat.** Use the toolbar button, or right-click a chat in the sidebar and choose **Lock this chat**.
- **Lock screen.** Opening a locked chat shows a password screen. The chat content stays hidden, and so does its name in the browser tab.
- **Blurred sidebar.** Titles of locked chats are blurred in the sidebar.
- **Relocks automatically.** A chat locks again when you leave it, or after the tab has been in the background for 2 minutes.
- **Brute-force protection.** After 5 wrong passwords there's a lockout, and it gets longer with each further wrong try.
- **Manage locks.** See all your locked chats and unlock them, or change your password. Both need the password.
- The password is stored only as a salted PBKDF2 hash. Nothing leaves your browser.

## How to install
1. Download the extension, either way works:
   - **Releases:** download `chatlock.zip` from the [Releases page](https://github.com/ShaziaKhateeb/chatlock/releases) and unzip it.
   - **Code:** click the green **Code** button, then **Download ZIP**, and unzip it.
2. Go to `chrome://extensions` (or `edge://extensions` / `brave://extensions`).
3. Turn on **Developer mode** (top right).
4. Click **Load unpacked** and pick the unzipped folder (the one that contains `manifest.json`).
5. A setup tab opens. Create your password.
6. Open a chat on claude.ai, click the ChatLock icon and choose **Lock this chat**.

## Publishing to a store (optional)
1. Make a Chrome Web Store developer account at https://chrome.google.com/webstore/devconsole (one-time $5 fee).
2. Click **New item** and upload `chatlock.zip`.
3. Fill in the listing:
   - Description and screenshots (1280×800).
   - The 128px icon from `icons/128.png`.
   - The privacy policy: host `PRIVACY.md` publicly (for example on GitHub Pages) and paste its URL.
4. Permission justifications:
   - `storage`: saves the password hash and the list of locked chats.
   - `contextMenus`: adds the right-click "Lock this chat" option.
   - host `claude.ai`: shows the lock screen on locked chats.
5. Submit for review. Approval usually takes a few days.

The same zip can also be submitted to Microsoft Edge Add-ons.

## Limitations
This is a privacy screen against people using your computer. It is not encryption:
- Your chats still exist on your Claude account. They stay visible in the Claude mobile and desktop apps, in other browsers, and through claude.ai search or the project pages.
- Someone with access to your browser could disable or remove the extension. Removing it also deletes all locks.
- A forgotten password can't be recovered. Reinstall the extension to reset it.

## Files
| File | Purpose |
|---|---|
| `manifest.json` | Extension config (Manifest V3) |
| `lib.js` | Password hashing, throttling and storage helpers |
| `content.js` / `content.css` | Lock screen and sidebar blurring on claude.ai |
| `background.js` | Right-click menu and first-run setup |
| `popup.html/.css/.js` | Toolbar popup |
