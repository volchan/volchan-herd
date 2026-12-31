# filetree

A heavily extended fork. Read `main.js`'s diff against the base first, then port upstream's changes onto the patched file, not the reverse.

- Bilingual (menus, dialogs, notifications, git action chip through `chipLabel()`); `loadStrings()` runs before inputs get placeholders.
- Layout: `props.bare` drops the card and shows `branchLine()` instead of the header.
- Opens in a pane or Neovim (`openViewer()`, `openNvim()`, `FIND_NVIM` / `findNvimWindows()`, `installNvim()`, `nvimKeys()`); `open` defaults to `"pane"` and upstream's `config.json` is removed. `keyboard.svg` is also used by islands-pane.
- File operations upstream lacks: create, delete to the trash, drop from outside, move by drag (`pressRow`, `dragMove`, `dragEnd`, `moveInto`: a row with a drop handler draws nothing in a `v_virtual_list`, so the list area follows the window's mouse).
- Files dropped from outside: `dragOver()` / `dragWait()` light the folder under the pointer, `drop()` takes that one, else `choose` turns the list into the question (`rows()`, `press()`, `key()` and `wanted()` look at it first, so the tree stays on that machine). `press()` finds "Copy here" by where the row was pressed. `leave()` ends the choice and gives the keyboard back, unless the tree had it before. A folder of this computer: `copyInto()`. Another machine: `startCopy()`.
- Copies to another machine and downloads from one: ours alone, in `card.js` (the card, its pill, the commands) and `transfers.js` (what a state means, the words, where a drag is; no Herdr in it). `home/bin/herdr-copy` does the work: its text at the top is the contract. What is followed is in the shared `filetree.transfers`; the tree's `tick()` opens the card (`watchCopies()`; the card's window and its last sign of life are on `globalThis`, as a tree of the build before may still run after a reload; only the last card made ticks), and `filetree.refresh` says what arrived or went (`asksRefresh()` alone writes it; `came`: every copy of the last 15 s, as several can end between two looks of the tree; `n` only grows, and each tree keeps the last it saw). `filetree.lastTransfer` is the last one that ended well.
- The palette's command is `mod.open` of this mod, as a `nextCommand()` reaches a shown tree only: a view whose only prop is `overlay` (`this.asked`) calls `showCopies()` and closes itself at once. Hence the 1 px window of `mod.json`; the mod's own `openOverlay()` calls give their size.
- Only on another machine: `D` / `download()` and `C` / `upload()` (the system's picker, then the same copy as a drop).
- Dialogs are movable windows with a backdrop (`openModal()` / `closeModal()`, `MODAL_KEY`), drawn with `dialog.js` from `lib/`, which imports `copy-error.js` and `error-report.js`: the three come from `setup/helpers.py`.
- Right-click menu: its tasks end when it closes, so it only writes `filetree.ask` and the panel does the work (`takeAsk()`).
- Remote machines: one exec per refresh (`REMOTE_SH`, `LIST_SH`), downloads through `ssh.js` (`scp -s`, else `ssh cat`), remote `.html` served behind a random token (`openServed`), a downloaded file quarantined on macOS before it opens.
- Nothing runs while the window is hidden; one search scan at a time.
- Checks: `tree-listing.check.mjs`, `transfers.check.mjs`; `serve.check.mjs <machine>` and `ssh.check.mjs <machine>` need a remote machine.
