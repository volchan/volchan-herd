# islands-spaces

Redesigned as one left rail, folded or wide: `main.js` diverges a lot from upstream. Keep it and port upstream fixes by hand.

- Bilingual.
- One drawing: every row is the folded rail's column, and a wider rail writes text beside it (`line()`). Upstream's list
  (`grouped()`, `row()`), its space colours and its header are gone: don't bring them back, a second drawing drifts from
  the first. A tile takes the clicks when folded; when wide, what is behind its row does (`highlight()`: drag to reorder,
  click, right click), higher than the row so that no click is lost between two.
  In it is the row's frame, shown space and hover (`frameX()`: 4 px round the tile or the folder, as far from both edges
  of the rail; clicks are heard from 8 px of them, `REACH`): when wide, the tile and the folder have no hover of their own, and the tile no selected border.
  The frame keeps its id: Herdr redraws nothing when the pointer enters or leaves a `.hover()` without one, so the
  highlight came seconds late, with the rail's next draw.
- A press on a row ends with the button, wherever it is let go (`letsGo()`): the rail's release, a release elsewhere in
  the window, or a move without the button when the window heard none. Upstream resets on the rows and the scroll area only.
- A machine's state follows its name, at the start of the wider rail's text; the name is what is cut.
- Neutral tiles, the active one tinted, agent state in a corner, machines folded in `localStorage`; a hover card when
  the rail will not unfold.
- What is put forward (`forward.js`, a copy of `lib/forward.js`; chosen in Volchan's Herd, shared "rail.forward", saved in
  `data/islands-spaces/config.json`): `rail.js` says what comes out, gathers it (`under()`, which also keeps the rows in
  place under the pointer, but for the person's own drop: `droppedIn()`, `holding()`) and what a folder counts
  (`folderInside()`: only what stays in it), and `main.js` draws the tiles (`manyRow()`). A click on a tile put forward opens its agent (`opens()`), where upstream selects the space.
  No timer or poll of its own: the rail draws when it did before, once when the choice is read or changed, and once when
  the 250 ms watchdog finds the pointer gone unheard (`pointerAt()`: 30 s without a move), so that nothing stays held back for good.
- Drawer: hover intent (`rest` / `intends` / `open` / `unfold`), `slideRail()`, and a 250 ms watchdog that folds it. The
  same code and `rail.*` shared keys are in islands-workspace-chrome: change both.
- Nothing folded or out of view goes without a sign (`rail.js`, the setup's own, read by `main.js`): `railPlan()` lists
  the rows, the same in both widths, then, wide only and after the "+", the machines without a known space (lost, empty,
  loading), so nothing above them moves. A folded machine is a folder with its number of spaces and most urgent state, the
  shown and blocked spaces come out under it (and go back only once the pointer has left the rail), a lost machine is
  marked and dimmed, pills count the blocked agents above and below, and the rail scrolls to the shown space when it
  changes, not under the pointer. Upstream has no scroll handle: keep `track_scroll` on the rail's scroll area, its direct
  children one per row, each as high as `HEIGHT` says (`rail.js`; a row under its folder takes `mt(-GAP)`). The 250 ms
  watchdog also redraws the pills.
- Command `islands-spaces.next-waiting` (`keys.json`): shows the next blocked agent, then the reviews and the finished
  agents put forward (`nextWaiting`). It needs the rail shown.
- `mod.json`: the palette entry of that command (the palette lists no mod command by itself). `lib/palette.check.mjs`
  fails without it.
- A space waiting for a Plannotator review has a violet mark (`reviews.queue`), unless its agent is blocked.
- Context menu is `islands-menu`, not `menu`.
- Cheap polling: only while visible. Upstream finds a folder's repo once and reads its branch only when the pill shows; ours only adds `--ignore-submodules` to that `status`.
- Check: `spaces.check.mjs`.
