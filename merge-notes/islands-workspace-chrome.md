# islands-workspace-chrome

`main.js` is in effect the setup's own: keep it and port small upstream fixes by hand. Never take upstream's `render()` / `init()`.

- Roles by props: `lights` (window buttons), `top` (command box, island opacity), `footer` (rail buttons: Reviews, Containers, Revive if installed, Volchan's Herd, Add a machine, Herdr settings). `footH()` is the only source of the foot's height.
- Footer services: setup update check and its count pill (`setupDue()`: neither pill nor notification for a version the person left), container runtime and its updates, `reviews-queue.js` (from `lib/`, shares `reviews.queue` with the spaces' mark), first-launch welcome, palette entries of `mod.json`.
- The layout is written only for the islands' opacity and the main pane's background, through `herdr-app do layout.set` (too deep for a host call), from a fresh `layout()`, taking turns with Volchan's Herd through `layout.lock`. Never write the whole layout from a snapshot.
- Rail drawer shared with islands-spaces (`slideRail()`, `rail.*` keys): change both.
- `settings.json` opacity is 0.95 (upstream 0.85). The person's choice is in `data/islands-workspace-chrome/opacity.json`: a write under `mods/` would reload every copy.
- Upstream's header (logo, search, sidebar toggle) and unused SVGs are removed.
- Check: `chrome.check.mjs`.
