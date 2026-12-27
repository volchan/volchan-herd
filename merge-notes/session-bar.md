# session-bar

The layout's bottom status bar. Port upstream's changes onto the patched `main.js`.

- Bilingual (`gitRun()` takes a verb key).
- Agent chips moved here from the sidebar (`agentChips()`, most urgent first, `+n`, hover card).
- Look: mono 11.5 px dim bar, pill chips, filled with the islands' opacity (`islandFill()`).
- Claude account chip from `claude-accounts.js` (from `lib/`): shown with two accounts or more, amber when the folder's rule names another. Read for remote terminals too: never take back the early return on `host/id` in `readInfo`.
- Git popup: its tasks end when it closes, so it only writes `session-bar.git` and the bar runs git (`takeGit()`).
- Cheap polling: nothing while the window is hidden, slower for remote or watched repositories. Never take back the unconditional 8 s timer.
- Check: `bar-state.check.mjs`.
