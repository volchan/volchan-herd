# layout:islands

The setup replaced upstream's tree entirely: treat upstream changes as hints and port them by hand. Never take the whole file (its blocks would break the setup's mods).

- `herdr-mod-update` shows what moved (`status`, `details layout:islands`) but does not apply it: the layout in the home is the person's own. `configure.py --patch` does not make `setup/patches/layout_islands.patch` either.
- To change the default layout, edit that patch: apply it to upstream's `islands/layouts/islands.json` at the `base` of `home/upstream.json`, edit, diff again. After porting an upstream change, diff against its commit and make that the `base`: `status` shows the layout as behind until then.
- Mods refer to these block ids: `sidebar`, `panel`, `panel-body`, `files`, `changes`, `git`, `main`, `files-island`, `topbar`, `sidebar-footer`, `right`.
- islands-workspace-chrome rewrites the background of `sidebar`, `topbar` and `files-island`, which the layout draws itself.
- Root: wallpaper, `terminal_opacity` near 0, `toast` and `terminal_menu` from the islands mods, no `theme` pair.
- islands-agents is not placed: agents show in session-bar and on the spaces rail.
