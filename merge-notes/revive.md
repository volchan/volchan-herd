# revive

`lib/`, `revive.mjs` and the agent plugins stay upstream's: never edit them. One exception, the self-updater: `lib/install-update.js` is deleted, and `revive.mjs` loses its import and its four `update-*` commands.

- Bilingual window. `ago()` is local; `engine-fr.js` maps the engine's English texts to French: add new or reworded engine texts there.
- Settings and reboot messages live in Volchan's Herd (Revive section): upstream's messages page is gone, the settings button opens that window. Port upstream changes to the messages logic into `home/mods/volchan-herd` (`rv*` methods).
- "Warn the agents" stays here: footer button (key P) and a confirmation above the footer (`warnStrip()`); it takes the keys only on the sessions page.
- Upstream's updater (release check, Update now, automatic updates, Restore, the Updates page) is removed from the window and the engine: it replaces the folder with the latest release, which drops the patch and skips the pinned commit. `engine-fr.check.mjs` fails if any of it comes back. A change upstream to `install-update.js` blocks the next merge on purpose: delete it again.
- Theme tokens: errors in `t.blocked` (upstream: `t.ansi1`), a tint where upstream uses `t.raised` in the session list; the switch thumb is `t.foreground`, not white.
- Session list: those that need attention come first (`sessionRows()`).
- `sessionLabel()` drops the number Automatic titles puts before a tab's name ("2 · api › Fix login").
- From a remote space, this machine's sessions can still be chosen, resumed, focused and forked (upstream: `localSpace()` in `selectSession()`, `focusSession()`, the picker and stopped forks). `run()` returns null and Herdr moves after the call, so `await run("pane.focus")` proves nothing, while `terminal.open` follows the space shown: `forksHere()` turns the fork off for a terminal without a pane, and `fork()` waits for `localSpace()` before it opens. `readySession()` refuses the terminals of other machines, which `hc ls` lists too.
- Focus, a double-click, Resume and the Recovery row's Focus go through `show()` (upstream: `run("pane.focus")`, silent on a terminal without a pane): it peeks such a terminal (`terminal.peek` changes nothing, unlike `terminal.keep`), and keeps the window open with a note when the terminal isn't live. Recovery draws that note as well (`noteStrip()`; upstream: the sessions page only).
- "Close fork tab" turns red on the confirming click.
- A `.merge/` folder older than the last change to the patch loses that change: merge again, or merge the patch's later changes into it.
- Check: `engine-fr.check.mjs`, which fails on a text or key not ported.
- `mod.json`: a palette entry opens the Revive window (Herdr lists no mod by itself). Keep it.
- One setup dialog at a time: `oneDialog()`, `hold()` and `close()` mark the window in "ui.modal", as `markDialog` and `holdDialog` of `lib/dialog.js` do. `hold()` comes from the first click in it (`render()`, around upstream's, renamed `drawn()`) or key (`key()`): a text or a running job is not lost to another dialog. `onTop()` takes the mark and the keyboard back once that one is gone. `lib/dialog.check.mjs` reads them here once the mod is built (`setup/checks`).
