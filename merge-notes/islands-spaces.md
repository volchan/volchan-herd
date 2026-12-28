# islands-spaces

Redesigned as a left rail and a hover drawer: `main.js` diverges a lot from upstream. Keep it and port upstream fixes by hand.

- Bilingual.
- Rail: neutral tiles, the active one tinted, agent state in a corner, machines folded in `localStorage`; a hover card when the drawer will not open. Upstream's space colours are removed.
- Drawer: hover intent (`rest` / `intends` / `open` / `unfold`), `slideRail()`, and a 250 ms watchdog that folds it. The same code and `rail.*` shared keys are in islands-workspace-chrome: change both.
- A space waiting for a Plannotator review has a violet mark (`reviews.queue`), unless its agent is blocked.
- Context menu is `islands-menu`, not `menu`.
- Cheap polling: only while visible. Upstream finds a folder's repo once and reads its branch only when the pill shows; ours only adds `--ignore-submodules` to that `status`.
- Check: `spaces.check.mjs`.
