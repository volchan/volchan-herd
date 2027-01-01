# session-bar

The layout's bottom status bar. Port upstream's changes onto the patched `main.js`.

- Bilingual (`gitRun()` takes a verb key).
- Agent chips moved here from the sidebar (`agentChips()`, most urgent first, `+n`). One that waits and `+n` open the agents window (`openAgents()`), the others their pane. Without the `agents-window` mod (`findWindow()`, every 30 s), all go to their pane, a hover card lists them, and git's counts keep their order (`inOrder()`). "+n" is never silent on a waiting agent it hides (`waits`, and `marks` for its width). Nothing here answers an agent.
- Look: mono 11.5 px dim bar, pill chips, filled with the islands' opacity (`islandFill()`).
- Claude account chip from `claude-accounts.js` (from `lib/`): shown with two accounts or more, amber when the folder's rule names another. Read for remote terminals too: never take back the early return on `host/id` in `readInfo`.
- Git popup: its tasks end when it closes, so it only writes `session-bar.git` and the bar runs git (`takeGit()`).
- Cheap polling: nothing while the window is hidden, slower for remote or watched repositories. Never take back the unconditional 8 s timer.
- Quotas from `quota.js`: the forecast is the average pace since the window began, from one figure and its `resetsAt`, nothing kept. Its chip comes first on the right side, so the meters don't move. "–" after a reset, dimmed after 10 minutes. No `resetsAt` (older plugin): the bar as before.
- `fit.js` picks what fits whole, from estimated widths (the bar's font is mono), in this order: git's counts, the agents that wait, staged and stash (`minor`, drawn last: with the agents window only), the other agents. The forecast never folds a waiting agent. A chip added to the bar needs its width there.
- Checks: `bar-state.check.mjs`, `quota.check.mjs`, `fit.check.mjs`.
