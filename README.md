# Clip Wrider

One-click, local-first web clipper. Strips ads, navs, and clutter from any webpage and copies clean, structured Markdown ready to paste into AI chats, Notion, or Docs.

Part of the Wrider family — https://wrider.dev

## Features
- **Article mode** (Mozilla Readability) — default one-click clip
- **Selection mode** — auto-detected when text is highlighted
- **Full Page (cleaned)** — nav/footer/aside/cookie/share blocks stripped
- **Element Picker** — hover, click any section/table/thread to clip just that block
- Copy as Markdown (Alt+Shift+C), prompt-wrapper presets + custom, download `.md` with YAML frontmatter
- Smart cleanup: tracking parameters stripped, absolute URLs, link/image toggles, code languages and GFM tables preserved
- Word/character/token readout; last 10 clips in local history (re-copy/download/clear)
- Right-click: "Clip page as Markdown" / "Clip selection as Markdown"

## Privacy
100% local. Permissions: `activeTab`, `scripting`, `clipboardWrite`, `storage`, `contextMenus`, and `offscreen` (used to copy on http pages).
No host permissions, no accounts, no analytics. Clipping makes no network calls. Dependencies bundled in `vendor/`
(@mozilla/readability, turndown, turndown-plugin-gfm — licenses preserved there).

If you choose **Report a problem**, Clip Wrider opens a prefilled GitHub issue containing your note, the extension name, its version and your browser. The extension does not add page URLs, page content or browsing history. Nothing is opened until you press Send, and the issue is published only when you submit it on GitHub. GitHub handles the visit under its own privacy policy. See the [Wrider Privacy Policy](https://wrider.dev/privacy/).

## Develop
Vanilla JS, no build step (Wrider family pattern; brief's TS/Vite noted as deviation).
`npm test` runs unit tests. Load unpacked via `chrome://extensions` → Developer mode.

Apache 2.0 licensed.
