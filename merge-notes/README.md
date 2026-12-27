# Merge notes

One note per external mod, and one for the default layout: what `setup/patches/<mod>.patch` changes, and what a new upstream version must not undo.

## Merging a new upstream version

Only a machine that holds the setup's signing key can: `herdr-mod-update` refuses elsewhere. The Herdr home follows a clone, on a branch, and has the mod (`configure.py --add <mod>` for an optional one: `status` lists only what is installed):

```
python3 setup/configure.py --dev                       # from the clone; leave it running
U=~/.config/herdr-app/bin/herdr-mod-update
python3 $U status --fetch                              # what moved upstream
python3 $U details <mod>                               # commits, effect on each file, head
python3 $U update <mod> --head <head>                  # merge and apply
python3 setup/configure.py --patch <mod>               # from the same clone
```

- On conflicts `update` applies nothing: fix the files in `~/.config/herdr-app/.merge/<mod>/`, then `python3 $U apply <mod>`. `home/prompts/resolve-update-conflicts.en.md`, with the mod's name at its end, asks an agent to do it.
- `--patch` writes `setup/patches/<mod>.patch` and the new `base` of `home/upstream.json` into the clone. Until then `--dev` keeps the mod and `upstream.json` as they are in the home and names them: never copy that `upstream.json` into the clone, it lacks the mods not installed.
- Commit the patch, `home/upstream.json` and this folder's note together.
- The default layout is not merged this way: see `layout-islands.md`.

## In every patched mod

- Strings are English and French: `tr("key")`, a key in both `i18n/en.json` and `i18n/fr.json`. Never take an upstream literal as it is. English never says "you" or "your"; French says "cette machine", "espace" (DESIGN.md §9).
- DESIGN.md applies: theme tokens only, Lucide icons, no `.spin()`, errors in `t.blocked`.
- Upstream's see-through / wallpaper opacity helpers are gone on purpose: do not bring them back.
- Files copied from `lib/` (`setup/helpers.py --check` lists differences) are edited in `lib/`, then `python3 setup/helpers.py`. Keep the calls to them.
- The JSDoc on the patched lines keeps them clean under `tsc`; upstream lines stay untyped.
- A `*.check.mjs` is the setup's own: run `node mods/<mod>/<name>.check.mjs` in the home after a merge. Some read functions out of `main.js`'s source: update their patterns if those move.
