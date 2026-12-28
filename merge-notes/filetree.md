# filetree

A heavily extended fork. Read `main.js`'s diff against the base first, then port upstream's changes onto the patched file, not the reverse.

- Bilingual (menus, dialogs, notifications, git action chip through `chipLabel()`); `loadStrings()` runs before inputs get placeholders.
- Layout: `props.bare` drops the card and shows `branchLine()` instead of the header.
- Opens in a pane or Neovim (`openViewer()`, `openNvim()`, `FIND_NVIM` / `findNvimWindows()`, `installNvim()`, `nvimKeys()`); `open` defaults to `"pane"` and upstream's `config.json` is removed. `keyboard.svg` is also used by islands-pane.
- File operations upstream lacks: create, delete to the trash, drop from outside, folder picker, move by drag (`pressRow`, `dragMove`, `dragEnd`, `moveInto`: a row with a drop handler draws nothing in a `v_virtual_list`, so the list area follows the window's mouse).
- Dialogs are movable windows with a backdrop (`openModal()` / `closeModal()`, `MODAL_KEY`), drawn with `dialog.js` from `lib/`, which imports `copy-error.js` and `error-report.js`: the three come from `setup/helpers.py`.
- Right-click menu: its tasks end when it closes, so it only writes `filetree.ask` and the panel does the work (`takeAsk()`).
- Remote machines: one exec per refresh (`REMOTE_SH`, `LIST_SH`), copies through `ssh.js` (`scp -s`, else `ssh cat` / `tar`), remote `.html` served behind a random token (`openServed`), a downloaded file quarantined on macOS before it opens.
- Nothing runs while the window is hidden; one search scan at a time.
- Checks: `tree-listing.check.mjs`; `serve.check.mjs <machine>` and `ssh.check.mjs <machine>` need a remote machine.
