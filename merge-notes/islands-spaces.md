# islands-spaces

Redesigned as a left rail and a hover drawer: `main.js` diverges a lot from upstream. Keep it and port upstream fixes by hand.

- Bilingual.
- Rail: neutral tiles, the active one tinted, agent state in a corner, machines folded in `localStorage`; a hover card when the drawer will not open. Upstream's space colours are removed.
- Drawer: hover intent (`rest` / `intends` / `open` / `unfold`), `slideRail()`, and a 250 ms watchdog that folds it. The same code and `rail.*` shared keys are in islands-workspace-chrome: change both.
- Nothing folded or out of view goes without a sign (`rail.js`, the setup's own, read by `main.js`): a folded machine
  is a folder (`folder()`, also in the drawer's `grouped()`) with its number of spaces and most urgent state, the
  shown and waiting spaces come out under it (and go back only once the pointer has left the rail), a lost machine is
  marked and dimmed, a machine without a known space, lost too, leaves the rail (not the drawer) unless they are
  loading, pills count the blocked agents above and below, and the rail scrolls to the shown space when it changes,
  not under the pointer. Upstream has no scroll handle: keep `track_scroll` on the rail's scroll area, its direct
  children the ones `rail.js` measures (15 px label, 5 px rule, 40 px tile, 38 px folder, 48 px tile under its folder
  with `mt(-GAP)`, 8 px gap). A new kind of child, or another height, goes in `rail.js` too. The 250 ms watchdog also
  redraws the pills.
- Command `islands-spaces.next-waiting` (`keys.json`): shows the next blocked agent. It needs the rail shown.
- `mod.json`: the palette entry of that command (the palette lists no mod command by itself). `lib/palette.check.mjs`
  fails without it.
- A space waiting for a Plannotator review has a violet mark (`reviews.queue`), unless its agent is blocked.
- Context menu is `islands-menu`, not `menu`.
- Cheap polling: only while visible. Upstream finds a folder's repo once and reads its branch only when the pill shows; ours only adds `--ignore-submodules` to that `status`.
- Check: `spaces.check.mjs`.
