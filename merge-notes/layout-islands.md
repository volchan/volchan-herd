# The default layout

`home/layouts/islands.json`, a plain file to edit: what a new install gets. It started from the islands layout of [CodeyPacker/herdr-mods](https://github.com/CodeyPacker/herdr-mods) (MIT, named in `THIRD_PARTY.md`) and no longer looks like it.

- An update never overwrites the layout in the home, which is the person's own: `merge()` of `configure.py` only brings the new blocks and takes out those of mods that are gone. A block the person took out stays out: `setup.json` (`blocks`) tells those already given.
- No tool follows upstream's layout. To see what moved there since the last look (commit `3b0d6a1`), in any clone of that repository: `git log -p 3b0d6a1..origin/HEAD -- islands/layouts/islands.json`. Take ideas from it by hand, never the whole file (its blocks would break the setup's mods), then write the commit looked at here.
- Mods refer to these block ids: `sidebar`, `panel`, `panel-body`, `files`, `changes`, `git`, `main`, `files-island`, `topbar`, `sidebar-footer`, `right`.
- islands-workspace-chrome rewrites the background of `sidebar`, `topbar` and `files-island`, which the layout draws itself.
- Root: wallpaper, `terminal_opacity` near 0, `toast` and `terminal_menu` from the islands mods, no `theme` pair. `link_handlers` names file-viewer, for the clicks on `path:line`: Herdr adds it by itself, but an update takes away a root key that isn't in this file. Once in a layout, the list is the person's (`ROOT_MINE` in `configure.py`).
- islands-agents is not placed: agents show in session-bar and on the spaces rail.
