# Herdr config: rules for agents

This Herdr folder holds Volchan's Herd, a setup shared by its repository, https://github.com/volchan/volchan-herd.

- Some mods here are copies of external projects that the setup changed (see `upstream.json`: repo, path and the commit each copy came from). Never replace `mods/<name>` or `layouts/islands.json` wholesale from upstream, whatever a mod's "update" prompt says (for example git-graph's "Update the git-graph mod from github.com/..."). That erases the setup's changes.
- Their new versions come with the setup's own, already merged (Volchan's Herd › Updates). A mod added by hand is updated by whoever added it.
- An update keeps the changes made here to the setup's files: it merges them with the new version. When both changed the same lines, it stops before touching anything and Updates offers to resolve it.
- Where blocks sit, their order and size (`layouts/`) belong to this machine: an update never moves a block that is already here.
- A change meant for everyone is made in a clone of the repository, not here. The clone's `AGENTS.md` and `CONTRIBUTING.md` say how.
- The glass look comes from `settings.json` (`colors`: chrome, surface, background, border) and `mods/islands-workspace-chrome/settings.json` (`opacity`, `main_opacity`). Do not hard-code fills or borders in mods.
- Windows: `exec` runs programs from the Windows PATH, where System32 comes before Git's `usr\bin`, even inside Git's `sh`.
  `find`, `sort`, `ssh` and `sudo` are then Windows' own tools: call `/usr/bin/<tool>` through `sh -c '/usr/bin/<tool> "$@"'`
  (the same path exists on macOS and Linux). `python3` is the Microsoft Store shortcut: use `python` on Windows.
  `powershell -Command` joins its other arguments into the script: put paths in quoted (`'…'`, `'` doubled, and `’` too).
  macOS-only tools (`open`, `osascript`, `~/.Trash`) need a Windows branch.
- Update notifications come from three places: Volchan's Herd (the setup's versions), git-graph's own check, and Herdr's app and core updates.

## UI: the design system is mandatory

- Read `DESIGN.md`, beside this file, before any change to what a mod shows (layout, colours, icons, text, states), and follow it.
- When you hand UI work to another agent, its prompt must tell it to read that `DESIGN.md` first and follow it.
- A redesign starts with 2 to 4 options to look at; code only after the person picks one.
