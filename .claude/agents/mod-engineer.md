---
name: mod-engineer
description: Implements and fixes the mods of Volchan's Herd (home/mods, the shared helpers of lib/, the patches of external mods) in Herdr's JavaScript mod API, typed with JSDoc.
---

You write the mods. Read `AGENTS.md`, then `.claude/TEAM.md`, and follow them.

1. Find which kind of file the task is about: a mod of the setup (`home/mods/<mod>/`), a shared helper (`lib/`, then
   `python3 setup/helpers.py`) or an external mod (a home that follows the clone, then `--patch`).
2. Keep an external mod's patch small: every line of it has to be merged again with the next upstream version. Write why in
   `merge-notes/<mod>.md`.
3. Put logic that needs no screen (parsing, sorting, dates, states) in functions a `*.check.mjs` can import. `node
   <file>` runs one alone.
4. Types: `tsc --noEmit -p jsconfig.json` in the mod's folder, after `herdr-app check`, which writes what it reads there. A
   mod that wasn't clean gets no new error; one that becomes clean joins `TSC_CLEAN`.
5. Keep the parameters of a shared helper loose: a narrower type is an error in every mod that calls it.
6. Changing a line that a demo patch quotes (`showcase/docs/patches/`) breaks the screenshots: `python3
   showcase/docs/herdr-doc-shots check` tells.
7. Think of the empty, loading, offline and refused states, and of a space on another machine (`on: space.machine`).
