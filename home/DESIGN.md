# Herdr setup: design system

Every mod in this setup follows this file. Read it before touching any UI, and give it to any agent you hand UI work to.
Values come from the mods as they are (calendar-day, stats-panel, timesheet, pull-requests, gh-project, volchan-herd…): when in doubt, copy the closest existing pattern instead of inventing one.

## 1. Principles

- **Quiet by default, loud when it matters.** Nothing moves, blinks or shouts when all is well. What needs the person comes first and in colour; the rest is dim.
- **One obvious action.** A card, a dialog or a step has one primary button. Secondary actions are soft or ghost.
- **One spontaneous opening in the whole setup**: the welcome at the first launch after a first install. Everything else opens on a click, or chained right after a click (one window, once). A daily or recurring window is a setting, off unless the person turns it on.
- **Never lose what was shown.** A failed refresh (network, GitHub rate limit) keeps the last data and says so (amber counter, message). Only a real answer changes what is shown or whether a block is visible. No folding, no flashing empty.
- **What is folded or out of view keeps a sign.** A folded group shows its name, its number of items and the most urgent state it holds; an agent that waits for an answer is never folded and stays visible under its group; a list that overflows shows, at the edge concerned, a pill (24 high: state and count) that leads to what waits for the person; a machine that can't be reached is marked `offline` and what it still shows half dimmed.
- **Live, no restart.** Mods hot-reload, bin scripts run fresh: never ask to restart Herdr. Say "Appliqué, déjà actif" / "Applied, already active".
- **Plain words, in French and English.** Short, concrete, no jargon, for anyone who uses the shared setup (see 9).

## 2. Colour

Theme tokens only: `const t = theme()`. Never hard-code a hex colour in a mod; the palette lives in `settings.json` (`colors`) and the glass in `mods/islands-workspace-chrome/settings.json`.

| Token | Use |
|---|---|
| `t.foreground` | Main text, titles, values |
| `t.muted` | Secondary text, descriptions |
| `t.dim` | Meta, hints, labels, inactive icons, timestamps |
| `t.accent` | Primary action, selection, focus, links, "to do" |
| `t.ansi2` | Success, up to date, done |
| `t.ansi3` / `t.working` | Warning, in progress, stale data, rate limit |
| `t.blocked` | Error, failed, destructive (also: an agent waiting) |
| `t.ansi9` | A plain red that is not a state: a GitHub field, a syntax colour, a 95 % gauge |
| `t.ansi1` | Terminal output only (`mods/volchan-herd/theme.check.mjs` lists the cases) |
| `t.border` | Island and dialog borders |
| `t.popover` | Dialog / popup background |
| `t.hover` | Row hover |

Tints are the token plus a hex alpha suffix (the codebase scale):

| Alpha | Use |
|---|---|
| `0d` (5 %) | Card / input fill on the dialog background |
| `14` (8 %) | Tinted message background (error, warning) |
| `1f`–`26` (12–15 %) | Selected row, soft button |
| `33` (20 %) | Soft accent button, chip |
| `24` | Input / card border on `foreground` |
| `40`–`55` | Tinted border (error card, highlighted card) |

Island fills go through the `islandFill(t.chrome | t.surface)` helper (`lib/island.js`; respects the islands opacity). Don't stack two tints.

## 3. Type

UI font: the app's UI sans (default). Monospace: `font_family("JetBrainsMono Nerd Font")` for code, diffs, versions, paths, branch/repo names, counters, ports, times in tables.

| Size | Weight | Use |
|---|---|---|
| 18 | bold | Dialog title |
| 13–14 | bold / semibold | Island title, card title, section title |
| 12–12.5 | regular / semibold | Body, rows, buttons |
| 11–11.5 | regular | Secondary lines, descriptions, empty-state hints |
| 10.5 | mono | Meta: repo, "il y a 2 min", versions in headers |
| 9.5 | mono | The rail's machine boxes and the line over the machines without a space |
| 11 | semibold, UPPERCASE, `t.dim` | Section label in a dialog |

Line height for wrapped text: `line_height("16px")` at 11.5–12. Truncate single-line titles (`.truncate()` + `min_w(0)`) and put the full text in a `.tooltip()`.

## 4. Space, size, shape

- Spacing steps: 2, 4, 6, 8, 10, 12, 16, 20. Gaps inside a row 6–8; between cards 8–12; between dialog sections 16–18. Island padding 10; dialog padding 20; card padding 10–12.
- Heights: row 30 (40 with a second line), button 26 small / 30 normal, input 30, island header 20, dialog header ~52–68.
- Radii: island 13–14, card / dialog block 10, row / button / input 7–8, chip / icon button 5–6, tiny marks 2–4. `rounded_full()` for pills and counters.

## 5. Icons

- **Lucide only**, as SVG files in the mod folder (`svg("mods/<mod>/<name>.svg")`), fetched from the official repo: `gh api repos/lucide-icons/lucide/contents/icons/<name>.svg -q .content | base64 -d` (strip comments). Sizes 12 (inline), 13–14 (titles, buttons), 16+ (dialog header tiles). Colour with `.text_color(token)`.
- **App icons are content**: a browser's own icon (Volchan's Herd › Rules by folder) is drawn from its PNG with `image()` (from the app's `data/browser-icons/`, made by `bin/herdr-open-url --detect`), the one exception to Lucide only; without one, a letter tile.
- **State marks** use the shared ring set `state-icons/<state>.svg`: working, waiting, done, idle, queued, refresh, refreshing, success, failed, warning, info, paused, stopped, offline, none. "refreshing" is the working drawing. One mark is not a ring: "review" (Lucide clipboard-check, `t.accent`), a Plannotator review waiting for the person. Helper (`lib/state-icon.js`):
  `const stateIcon = (t, state, size = 12) => svg(\`state-icons/${state}.svg\`).size(size).flex_none().text_color(t[STATE_TOKEN[state]]);`
- **No emoji. No `.spin()`, no `.loop()`**: a static state icon shows activity (spinners redraw the window at ~30 fps).

## 6. Components

**Island block** (sidebar / side column panel)
- Root: `rounded(13)`, `bg(islandFill(t.chrome))`, `border_1().border_color(t.border)`, padding 10, gap 4, `overflow_hidden`.
- Header, 20 high: title 13 bold · meta (repo, folder) mono 10.5 `t.dim`, truncating · "il y a X" counter mono 10.5 (amber when stale) · icon buttons (refresh, open) at 12, `t.dim`. The header is the drag handle (`cursor_grab` + `dragPress`).
- Empty / not applicable: one quiet line, icon + text 11.5 `t.dim` (e.g. "Pas de dépôt git").
- Failure: keep the data; the counter turns amber with a tooltip; a tinted card only when there is no data to show.
- Under 300 px, a row leaves its person, agent or issue number to its card, never "you", a mark or a count.
- A panel takes the keyboard from a command, never from a click: accent border, the lit row `t.accent + "1f"`, ↑ / ↓ and Tab (bound in its own `key_context`, or Herdr takes it and the keyboard is lost), Enter as a click, Esc closes what is open inside, then gives it back to the terminal.

**Rail** (islands-spaces): one drawing, two widths, which list the same rows. Wider, it is the folded rail with a column of text at the right: tiles, boxes and marks keep their place, size and colour, as do the tints but for the shown space's frame: one frame round its row (accent tint and border), its tile without a border. The row under the pointer gets the same frame in `t.hover`, without a border, and its tile no tint of its own. A frame is 4 from its tile or box on the left as above and below, and as far from the rail's right edge as from its left one; a name ends 10 inside it. A row is as high in both.
A machine is one box, folded or not, with or without spaces: its name (mono 9.5, cut in the middle when too long, both ends kept), then a chevron (down: unfolded, right: folded), its number of spaces and its own mark or, folded, the most urgent state folded in it. No line ties its tiles to it, no rule parts two machines. The wider rail writes its whole name beside the box ("mac", "pc", "local" for this machine), then its spaces and its state. Alone, this machine has no box.
A tile carries two characters, unique on its machine: the initials of its first two words; when taken, of its first and last word; else its first two letters; else a digit. The shortest name chooses first, so the rail's order changes no tile. A tile put forward is tinted with its state wherever it is. The shown space has a bar at the rail's edge.
"+" always makes a space, and its place says where: a dashed tile closes each unfolded machine's list, on this machine or another. A folded machine has none: unfold it to add. Without a space, another machine's "+" is in its box, and this machine keeps its tile. A machine that can't be reached has none. Machines without a known space come last under one line, "6 others", which folds as a machine does: unfolded at first, remembered, and unfolded again when a machine is added.
What matters is written or marked, never in a tooltip only. A state put forward (a blocked agent always; finished agents and reviews if chosen) comes out of a folded machine, is counted by the edge's pill (the most urgent state only) and reached by the shortcut: red, then violet, then blue. Gathered, two or more of one state share one tile with the number of agents, as in the pill. A finished agent never hides one still working: the tile has both marks. Under the pointer, the rows under a box keep their order, and only a blocked agent adds one; still for 30 s, it counts as gone (the window doesn't hear it leave by its edge).

**Dialog** (`lib/dialog.js`: `openDialog`, `closeDialog`, `markDialog` / `unmarkDialog`, `dialogKit`)
- A native Herdr dialog: `openOverlay({ mod, kind: "dialog", width, height?, props })`, centred over the dimmed app. Without a height it takes its content's (at most `maxDialogH()`: 720, and the app's height less 40). It is not draggable; Esc, a click beside it and its own buttons close it (the view's `close(cx)` runs then). Esc first closes what is open inside. `modal: true` when closing would cut a running job (Clean up branches): a click beside it does nothing. It is set at the opening only: a dialog that runs such a job now and then (Volchan's Herd during an update) calls `lockDialog(true)`, then `lockDialog(false)` at the end, whatever it is. Meanwhile Esc, × and a click beside it do nothing, the next dialog opens over it, and the footer's hint says so (`toClose`). Every lock has a time limit, and a dialog reloaded or opened again takes the job up where it is. A locked dialog takes the presses beside it: a toast acts on the release then.
- One at a time, however often and from wherever it is asked: a dialog that opens closes the one already there (`markDialog`), unless that one was used: it may hold a text or run a job, so the next one opens over it (`holdDialog`: the kit calls it at the first click in it, Tab or Enter; a mod calls it when a field that has the keyboard as the dialog opens changes). `openDialog` from one of the mod's dialogs opens the next one, then closes the first (the app stays dimmed). Openers in other mods call `openOverlay` the same way (e.g. Volchan's Herd: `{ mod: "volchan-herd", kind: "dialog", width, height, props: { page, width } }`, 960 x 720 clamped to `shared("app.viewport")` less 40). Herdr closes a dialog at a press beside it, the second of a double click too: a notification, often double-clicked, opens its dialog 300 ms after the click and takes the other presses until then. An Agents window under another one closes, unless it holds a text, an answer on its way or one that failed.
- The open dialog marks itself in `init` with `markDialog(cx)` and clears it in `close` with `unmarkDialog()`: `shared("ui.modal")` = `{ mod, modal, held? }` (`modal`: the overlay id), read with `dialogOpen()` by what waits until no dialog is open.
- Keys: `keys(el, handle, { esc, enter, side })` of the kit, never a handler of its own (a root that has one takes `onTab` too). Tab and Shift+Tab go round the text fields drawn, never out of the dialog; without a field they do nothing. A mod's own `Input.new` or `Textarea.new` takes `tabStop(input)`, watched by `watchFocus`; a field is built only where it is placed, else Tab gives it the keyboard unseen; a button or a switch isn't a stop, as nothing shows that it has the keyboard. When the dialog over it closes, the field that had the keyboard takes it back, else the dialog: a root with its own handler gives its handle to `onTab(el, handle)`, and a list inside that holds the keyboard is `inner`. The Enter that closed it, held or pressed twice, runs nothing there (a `Textarea` still gets its line break): a field's `submit` takes `onEnter(…)`, as does Enter in a handler of its own, with ⌘ or Ctrl too. Enter runs the footer's primary button; `enter: null` when that button deletes, stops, restarts or publishes, and while a confirmation or a menu is open: those take a click. ↑ / ↓ move in a side bar (`side`). A text field keeps its keys.
- `t.popover` background, padding 20. Header (`head`): optional icon tile, title 18 bold, one-line state summary under it (coloured by state), close "x" button top right.
- Opened from Volchan's Herd (a mod's Settings in Mods, `props.from === "volchan-herd"`): the header gets `back: { label: t("dialog.backHerd"), go: () => openHerd("mods") }`, a ghost "Volchan's Herd" link before the "x" that reopens Mods (`openHerd(page)` in `lib/dialog.js`, this dialog making way).
- Body in a scroll area (`overflow_y_scrollbar()`, content wrapped in `v_flex().flex_none()`), sections with UPPERCASE 11 labels.
- Footer (`footer`, 55 high): "Échap pour fermer" hint left (key in a small bordered box), actions right, primary last.
- List + detail (two panes) when items have long details (diffs, notes): list left with selection (`t.accent + "1f"`), detail right, arrow keys move the selection.

**Buttons**
- Primary: `bg(t.accent)`, `text_color(t.accent_foreground ?? t.background)`, 12–12.5 semibold, `rounded(8)`, h 30.
- Soft: `bg(t.accent + "33")`, `t.foreground`, used for card actions.
- Ghost / icon: no fill, `t.dim` → `t.foreground` on hover, `hover(s => s.bg(t.hover))`.
- Destructive: `t.blocked` text or tint (on a `t.blocked` fill, text in `t.background`), only with a confirmation step. Going back to an older version is one: its button is soft, the confirmation an amber card in the same place, which lists what may be lost.
- Disabled: its own colours (no grey variant) at `opacity(0.45)` + `cursor_default()` + a tooltip that says why. A row or an option whose own text already says why needs no tooltip. On the light `t.solid` fill, the text would no longer be readable: `t.raised` with `t.dim` text instead.

**Result in a terminal tab** (the uninstall): what removes or restarts the very thing that shows it reports in a terminal tab of this machine, which stays: one line per step (`…` then `✓`), last the result and what to do, then it waits for Enter (try again when something is left, else close the tab); Ctrl+C is always safe. The window that starts it closes at once.

**Card**: `bg(t.foreground + "0d")`, `border_1().border_color(t.foreground + "24")`, `rounded(10)`, padding 10–12; highlighted (needs action) with `border_color(t.accent + "55")`.

**Unfolding row** (a long list inside a card list, e.g. Updates › All versions): row 30, `chevron-right` / `chevron-down` 12 `t.dim` first, title, an optional chip, a count or a state 11.5 `t.dim` on the right; a click unfolds the detail under the row, its soft action last, one row open at a time. A row without its action has a `t.dim` title and says why on the right. Past the first 10 rows, a last row 30 high, centred, `chevron-down` + "Afficher 10 versions de plus" / "Show 10 more versions" (12 semibold, `t.muted`), adds 10 per click. Only the rows shown are built.

**Message card** (error / warning): `bg(color + "14")`, `border_color(color + "40")`, `rounded(8)`, icon 13–14 + title 11.5 semibold in `color` + text 11.5 `t.muted`. Red for errors, amber for "recovers by itself" (rate limit, offline). A failure, red or amber, gets `report`: a ghost "Copier l'erreur" / "Copy the error" under the text, then what was masked (with an amber line when the machines' names could not be read) and the copied text, folded. None on a card that only says what to do.

**Error of one line** (panel, footer, field): the line, then at its end the same copy as a 20 px icon button (`copy` 12 `t.dim`, tooltip "Copier l'erreur" / "Copy the error"): `errorLine` of `copy-error.js`. After the click, `check` in green and "Copiée · 2 éléments masqués" / "Copied · 2 items masked" under the line for 4 s, then the count alone in `t.dim`; instead, one amber line when the machines' names could not be read. None on a line that only says what to do. A message that hides by itself stays while it is copied.

**Notification that stays** (a copy between machines: a long job that lives without its window). A window without a frame, 380 wide, on `t.popover`, drawn as Herdr's own toasts (28 px icon tile, title 13 semibold, text 12 `t.muted`), at the bottom right: 12 from the right edge and **180** from the bottom one, above the message field of an agent (both follow the zoom: a window's `at` is not zoomed, its `width` is). A long title wraps. Only one: several jobs are lines in it, and what waits for someone comes first, alone, with its buttons. It isn't dragged, and never takes the keyboard by itself: its palette command gives it, then Tab goes from one button to the next (a `t.foreground` border), Enter presses, Esc gives it back to the pane, and a last line says so. The keyboard starts on the button that loses nothing ("Garder les deux" / "Keep both", "Retour" / "Back", "Réduire" / "Minimize"), never on "Annuler" / "Cancel". "Réduire" / "Minimize" makes it a pill 30 high in the same corner (progress, else "1 question" in amber, "Arrêtée" / "Stopped" in red): a question, a failure or the end opens it again, once. A success leaves after 10 s in sight, not while the pointer is on it, and a thin line at the bottom says how long is left; a question, a failure, or anything that was left behind stays. A button does nothing in its first 0.5 s: the click was meant for what was there before. Replacing a folder takes a second question, with a red button. A finished job that only added files can be undone from its card, without a question: "Retirer la copie" / "Remove the copy" deletes only what it created and nobody changed since, names what it keeps, and is absent when something was replaced. With nothing running, the palette shows the last one again.

**Files dropped from the system**: a row lights up (accent tint and border) only when the drop goes in it, and a line at the bottom names the folder and the machine. A closed folder opens after 1 s, the list scrolls near its edges. The system doesn't say that a drag has left: without news for 0.5 s, nothing is lit any more. A drop where nothing was lit asks for the folder in the list itself, not in a window, and nothing starts before. A `v_virtual_list` row takes no drop handler: work from the pointer (`overAt`, `landing` in filetree's `transfers.js`).

**Inputs**: h 30, `bg(t.foreground + "0d")`, `border_color(t.foreground + "24")`, `rounded(7)`, text 12.5. The active one has `border_color(t.accent)`, the width unchanged (`watchFocus(input)` once, then `focused(input)`; `field` does it). `InputState` is created in `init`, never in render. Secrets are shown masked.

**Keys**: a shortcut is one bordered box, in the UI font at 12, regular (px 7, line 18, `rounded(6)`, the card's border colour); two shortcuts of a command sit 12 apart, and "none" lines up with the keys' text. A Mac sets the symbols 2 px apart in the box (`⌥⌘J`), Windows and Linux join the names with + (`Ctrl+Alt+J`); a window shows the current system's only, the docs show both. The dialog footer's Esc hint keeps its own smaller box, mono 10.5.

**Search in a page**: the field doesn't take the keyboard when the page opens, so ↑ / ↓ keep moving in the side bar. ⌘F (Ctrl+F elsewhere) enters it, Esc empties it, then leaves it. The field stays under the header, between two hairlines: the cards and the list scroll under it, and a new query starts them at the top.

**Toggles**: the base `Switch`, row h 30 (40 with a description), label 12.5, description 11.5 `t.muted`.

**Chips / counters**: `rounded_full()`, px 7, 11, `bg(t.foreground + "0d")` or a token tint, `t.muted`.

**Answering an agent outside its terminal**
- An answer goes back to the request that asked, or nowhere: nothing is typed into a terminal, and no command of the palette or of `herdr-app` answers, as an agent could call it.
- What would run is shown whole, wrapped: every field the tool gets, unknown ones too, with control, direction and invisible characters as codes (`⟨U+202E⟩`), right-to-left letters too, which move the text around them. What the agent says about it is named as its own words. A request that can't be read exactly has no answer button, only "Ouvrir le terminal" / "Open the terminal".
- Allow stays off until the end has been on screen, and while a part is past an edge of the app: measured, not assumed from the layout.
- Enter never allows: ⌘↩ (Ctrl+Enter) allows, ⌘⌫ (Ctrl+Backspace) denies, a held key does nothing. An answer leaves once, and not in the first 0.5 s of its request on screen; what takes the buttons' place waits as long.
- Neither a request nor an answer is written anywhere: not in a log, a report or `setShared`, which Herdr keeps on the disk.

**A key that gives the keyboard to a terminal** acts when it goes up, where a held one could answer a question there: `Press` of agents-window. Without ⌘, on a Mac too: macOS never says that a key went up under it.

**Hover cards / tooltips**: `.tooltip()` for truncated text and icon buttons; `HoverCard` / `Popup` for richer previews, built only while hovered.

## 7. States

| State | Show |
|---|---|
| Waiting | what was read for this folder or machine shows at once, as old as its header says, its actions off until read again; live measures older than 10 s half dimmed, anything kept past 10 min too (not Timesheet's month, read once a day: a save asks Atiméüs again first). With nothing to show: nothing for 300 ms, then still rows at the height of what comes, `refreshing` in the header; after 8 s "{who} is slow to answer" in their place, with Retry unless the reading under way can't be left (with data: the age turns `t.ansi3`, its tooltip says it); at the reading's time limit, the error. Never an empty state before an answer; a block is not shown, hidden or resized before one (`lib/waiting.js`). One-line waits in dialogs (a file, a diff): "Chargement…" 11.5 `t.dim` |
| Refreshing | header icon `refreshing`; keep the content |
| Up to date / done | `success` icon `t.ansi2`, short calm line |
| Needs action | `t.accent` (highlighted border or icon), first in the list |
| Warning / stale / limited | `t.ansi3`, keep data, say when it retries |
| Error | `t.blocked` message card with what failed and what to do |
| Empty / not applicable | one quiet dim line |

## 8. Motion

Only `.transition` on value changes (widths, colours) and short slides of a block's size. No looping animation. Redraw only when something visible changes (timers check before `cx.notify()`).

## 9. Words (every UI text in French and English)

- **Both languages, always.** Every text a setup mod shows lives in the mod's `i18n/fr.json` and `i18n/en.json` (same keys, flat and dotted: `header.title`; plurals `key.one` / `key.other` with `{n}`; placeholders `{name}`), shown with `t("key", { n, name })` from the mod's `i18n.js` (the same file in every mod but its mod name). No UI text as a literal in the code, tooltips and notifications included. The language is `setup.json`'s `"lang"`, else the system's; the installer's messages are in `setup/i18n/` of the setup repository.
- **Every command of the palette has a name and a sentence** in both languages in Volchan's Herd (`cmd.<action>.name` / `.line`), shown in its Commands section: `commands.check.mjs` fails without them.
- **Nobody is called "tu".** The setup is shared: French uses neutral, impersonal or infinitive forms ("Réessayer dans un moment", "Choisir une image", "Rien ne s'installe sans accord"), English avoids "you" / "your". What the setup changed is "modifications du setup" / "the setup's changes", never "tes modifications".
- **The name is "Volchan's Herd"**, in both languages, never translated and never doubled with another label. "Setup Herdr" is gone; "le setup" / "the setup" stays a common noun.
- Sentence case, no final period on labels and buttons. Buttons are verbs: "Mettre à jour" / "Update", "Relire le code" / "Review the code", "Installer" / "Install", "Réessayer" / "Retry".
- "Copie" / "copy" goes to another machine, "téléchargement" / "download" comes to this computer, "transfert" / "transfer" is both. Not "envoi", nor "upload".
- Say what happened and what to do: "GitHub limite les requêtes : nouvel essai dans 2 min" / "GitHub is limiting requests: next try in 2 min", not "Error 403".
- Times relative in meta ("il y a 3 min" / "3 min ago"), absolute in tooltips ("Mis à jour à 14:32" / "Updated at 14:32").
- In French, no English UI word when a French one exists; product names (Docker, GitHub, Claude Code) stay as they are. No technical IDs in titles (put them in tooltips), no real people's names or personal data in demos.
- **One word per thing (French).** The machine: "ce Mac" / "ce PC" / "cette machine" (Linux), never "ce poste" or "cet ordinateur" (`machineWord()` in volchan-herd gives the key suffix `.mac` / `.pc` / `.linux`). A part of a window: "section", not "volet". A Herdr space: "espace", not "space". The optional mods' list: "Mods", not "catalogue". The machine the setup is published from: "machine éditrice" ("publishing machine"), not "Mac source". Browser and Claude account per folder: "Règles par dossier" ("Rules by folder"), a "règle" ("rule"), not "exception". Reading something again: "Actualiser" ("Refresh"); looking for a new version or testing an account: "Vérifier à nouveau" ("Check again"). Approving: "Approuver" ("Approve"), not "Valider". A timed calendar entry: "réunion" ("meeting"), not "rendez-vous"; any entry, all day included: "événement" ("event"). Files sent to another machine or received from it: "copie" ("copy") towards it, "téléchargement" ("download") from it, "transfert" ("transfer") for both, never "envoi" nor "upload". A calendar that is read: "agenda". A forwarded port: "redirigé", not "transféré". A block of the side columns: "bloc" ("block"), not "carte" or "panneau", which only Files, Changes and Git keep ("panneau Git"). Herdr's pane: "pane". A comment Claude drafts: "suggestion", not "proposition".

## 10. Technical rules that shape the UI

- Herdr silently stops a mod's synchronous JS after ~0.5 s: long work yields with `await cx.sleep(0)` (not `await null`).
- A hidden block's mod doesn't run: a block that hides itself needs another visible mod to show it again.
- Direct children of a scroll area shrink: wrap them in `v_flex().flex_none()`.
- Windows: no macOS-only tools; see `AGENTS.local.md`.
