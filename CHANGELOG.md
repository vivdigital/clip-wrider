# Changelog
## 1.1.1 — 2026-12-31
- Added a Report a problem link at the bottom that opens a prefilled GitHub issue for you to review and submit.
## 1.1.0 — 2026-12-31
- Selection clips keep the text you selected, including lines that name a social network and blocks whose class contains "share". Elsewhere, share widgets are removed only when the class or id is a share control, or the text is a whole share label such as "Share on X".
- Shortcut, right-click, and picker clips copy through an offscreen document, so http pages copy as well as https pages. The toolbar badge shows OK or ! for success or failure.
- Strip links drops links while converting to Markdown, so images stay images and links with parentheses stay intact.
- Fenced code blocks keep lone # lines and repeated blank lines.
- Pick Area selects the parent table or code block when you click a cell or a code token. Up arrow widens the selection and Down arrow narrows it.
- Download after changing clip mode saves the new mode instead of the earlier clip.
- Links keep ?ref= parameters. YAML titles escape backslashes. Downloaded filenames keep non-Latin letters.
- Adds the offscreen permission for clipboard writes. No host permissions and no network calls.
## 1.0.5 — 2026-12-29
- Brighter, larger toolbar icons in Wrider crimson. The 16, 32, 48 and 128px icons are now bright crimson shapes with large white glyphs, replacing the dark-tile badges. No behavior or permission changes.
## 1.0.4 — 2026-12-27
- Added a gentle, optional review invitation at the bottom of the popup: "Enjoying Clip Wrider? Help others find it" with a muted crimson Rate button (opens the Chrome Web Store reviews page in a new tab) and a dismiss button. It appears only after at least 3 days and 5 uses, never on first launch, never blocks any feature, and never appears again once dismissed or once Rate is clicked. No new permissions; the counts stay in local storage. Shown only when installed from the Chrome Web Store, so unpacked copies never link to a missing listing.
## 1.0.3 — 2026-12-27
- High-contrast v2 16px and 32px toolbar icons: solid white silhouettes with vivid Wrider Red scanner bars and a thin dark outline, so the icon stands out on black, dark, and light Chrome toolbars. The 48px and 128px dark-tile badges are unchanged.
## 1.0.2 — 2026-12-26
- New full-bleed 16px and 32px toolbar icons, so the icon reads clearly on dark and light Chrome toolbars. The 48px and 128px dark-tile badges are unchanged.
## 1.0.1 — 2026-12-26
Applied the finalized Wrider Family Style Guide: italic bold Wrider wordmark, cool crimson 9-LED Wrider Scanner, Neutral Obsidian surfaces, Machined Soft-Square controls, and muted crimson buttons.
## 1.0.0 — 2026-12-25
First release: Article/Selection/Full Page/Element Picker modes, Markdown copy
(Alt+Shift+C) with prompt wrappers, .md download with YAML frontmatter, smart
cleanup (tracking params, absolute URLs, GFM tables, code languages), token
readout, last-10 local history, context menus. Minimal permissions, zero network.
