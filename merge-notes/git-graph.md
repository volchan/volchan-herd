# git-graph

- Bilingual in every file. `git.js`, `execute.js`, `copy-message.js` and `repos.js` import nothing from Herdr (node tests): they translate through `tr` / `tx` of `git.js`, set by `useTexts()`. Upstream's `ago()`, `count()` and `repositories()` became keys.
- `panelHidden()` and `window().visible`: a hidden or covered Git tab reads nothing, then refreshes when it shows.
- Repository search runs `/usr/bin/find` through `sh -c`: on Windows a bare `find` is find.exe. Never take back `exec("find", …)`.
- `props.bare` leaves the card to the layout; island titles are 13 px bold.
- `dialog.js` is upstream's file (not the one of `lib/`), redrawn in the setup's window frame (`dialogFrame()`, `dialogHeight()`).
- Links open through `openLink()` of `open-url.js`, not `cx.open_url`.
- Check: `panel-find.check.mjs`.
- One setup dialog at a time: `oneDialog()` and `close()` in `main.js` mark the dialog and the update window in "ui.modal" and close the one marked there, as `markDialog` of `lib/dialog.js` does; `hold()` in `dialog.js` is its `holdDialog`: once clicked in, typed in or at work, a dialog is no longer closed by the next one. `onTop()` takes the mark and the keyboard back once the dialog above is gone. Keep them in step: `lib/dialog.check.mjs` reads them here once the mod is built (`setup/checks`).
