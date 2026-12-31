# Volchan's Herd: rules for agents

For whoever changes this repository with a coding agent, and for the agent. [CONTRIBUTING.md](CONTRIBUTING.md) is the
guide: read it first, this file only adds to it. On Windows, `python3` is `python`.

This repository holds the whole setup, and `main` is its source. Installs never follow `main`: they take only signed
releases, which the maintainer publishes when needed, each in one channel (alpha, beta, rc or stable).

## What to read

| Before you change | Read |
|-------------------|------|
| Anything | CONTRIBUTING.md: where to change what, the shared helpers, the checks |
| What a mod shows | [home/DESIGN.md](home/DESIGN.md) |
| A mod's code | Herdr's own guide, `AGENTS.md` in the Herdr folder (`~/.config/herdr-app`), with `herdr.d.ts` and `gpui-kit.d.ts` beside it; `herdr-app commands` |
| Anything that runs a program | The Windows rules of [home/AGENTS.local.md](home/AGENTS.local.md) |
| An external mod, the default layout | [merge-notes/README.md](merge-notes/README.md), then the mod's note |
| A screenshot | [showcase/docs/README.md](showcase/docs/README.md) |
| The installer, updates, a release | The text at the top of `setup/configure.py`, `setup/dev.py` or `setup/release` |

## Where things are

- `home/` is what an install puts in the Herdr folder. Its `AGENTS.local.md` and `CLAUDE.md` speak to those who use the
  setup: a rule for working on it goes here instead.
- `lib/`, `merge-notes/`, `showcase/`, `.claude/` and this file only serve development. `setup/release-files.txt` names
  what a release holds, and all the rest stays out: a new file that installs need gets its line there.
- Herdr's own mods are not in this repository and are never edited.

## A change, from start to end

1. **Choose first.** For a new screen or a redesign, show 2 to 4 options, with one recommended. Code waits for the choice.
2. **Branch** from an up-to-date `main`, one subject a branch. A worktree keeps the clone free for something else:
   `git worktree add ../herd-<subject> -b <subject> origin/main`.
3. **Try it**: `python3 setup/configure.py --dev` brings each save into Herdr. With `--home <folder>`, it uses that folder
   and leaves the real one alone. An external mod is changed there, then
   `python3 setup/configure.py --patch <mod> --home <folder>` writes its patch.
4. **Finish it in the same branch**: the other language, the docs, the screenshots, the merge note of an external mod. New
   logic comes with a check that fails without it: `<name>.check.mjs` in the mod or in `lib/`, `--demo` in a script.
5. **Check it**: `python3 setup/checks`, and `python3 setup/e2e.py` for the installer, the updates or the patches.
6. **Commit** the files by name, never `git add -A`.
7. **Look for personal data before each push**: `python3 setup/leaks.py origin/main..HEAD`. The title and the text of the
   pull request go through `python3 setup/leaks.py --text`. What is pushed is public at once, and stays so even when the
   branch is deleted.
8. **Open the pull request.** Its title and its commits follow Conventional Commits, in English: the maintainer merges it as
   one commit, whose message is made of them.

## What a review refuses

- More than what was asked: another fix, an option, a dependency, an abstraction for later. Report it instead.
- A departure from `home/DESIGN.md`, or a text that is not in both languages.
- New code without JSDoc types, or a mod that `tsc` found clean (`TSC_CLEAN` in `setup/checks`) and no longer does.
- A program or a path that exists on one system only, without a branch for the others.
- A Python or Node package: scripts use the standard library only, from Python 3.9 and Node 20.
- A value put inside the text of a command. It goes as an argument: `exec("sh", ["-c", 'git -C "$1" status', "sh", folder])`.
- A real name, machine, path or account, in a test too. Use `/Users/me`, `C:\Users\x`, `build-box`, Acme.
- A security problem described in a commit, an issue or a pull request: see [SECURITY.md](SECURITY.md).
- A credit to a tool. Commits and pull requests name people only: no co-author line for Claude or any other agent, no
  "generated with" line, no link to a session, even when the tool adds them by default.

## Traps of Herdr's mod API

Herdr's guide says little about these, and some fail without an error. Those that shape a screen are in DESIGN.md, section 10.

- **A mod can't import another mod's file, nor a `.json`.** Shared code goes through `lib/`, data through `readTextFile`.
- **An argument nested more than 16 levels is refused**, so the islands layout can't go through
  `run("layout.set", …)`. Use the command line: `exec("herdr-app", ["do", "layout.set", JSON.stringify({ layout })])`.
- **A write in a mod's folder reloads that mod.** State and logs go to `data/`.
- **A render can run at each `await`.** Await everything first, then set the fields that `render` reads.
- **A task started in `render`, and the timers it makes, can belong to another mod's view**, when it awaits anything else
  before its first call to Herdr (`exec`, `cx.sleep`…): `props()` is null, `cx.notify()` is lost. Set a flag in `render`, and
  start the task from a timer made in `init`. Never pass `owner: this` from `render`: Herdr aborts.
- **`close` is Herdr's**: it calls that method when the view goes. A method named like a field breaks too.
- **A `.hover()` needs an `.id()` on the same element.** Without one it shows only at the next redraw, seconds later or never.
- **`.child(null)` throws.** Use `.children([a, b].filter(Boolean))`.
- **A row of `v_virtual_list` with `.on_drop` or `.on_mouse_move` empties the whole list.** Put the handler on the list's
  container and find the row from the position.
- **`hc()` stops after 30 s** and takes no options. For anything longer, `exec("hc", […], { timeout })`.
- **`space.new` without `machine` and `tab.new` without `space` follow the space on screen**, which may be on another
  machine. For this one: `machine: ""`.
- **A space's id changes** when it is closed and opened again. Keep a setting by machine and folder.
- **An input's placeholder is set once.** Create the input after `await loadStrings()`.
- **`theme()` is often named `t`** in a mod: import the strings' function as `t as tr`.
- **`t.accent + "1f"` is a `string` for `tsc`**, not a colour. Write `` `${t.accent}1f` ``, with `theme()` cast to colours as
  the `Theme` type of `home/mods/gh-project/main.js` does.

## Proof

- Say what was run, and its last line. Never say that something passes without having run it.
- For what a mod shows: `herdr-app check home/mods/<mod>`, then in Herdr `herdr-app status` (no error) and
  `herdr-app shot <file.png>`, and look at the picture.
- `check` draws the first state only. For another one (a dialog, an error), force it under `checking()` in a copy of the
  mod outside the clone, and check that copy.
- Name what was not tested, and on which systems.

## Trying things on someone's computer

A person works on the computer where you try a change. A test that goes wrong there can close their session and lose
what they hadn't saved.

- **Ask before the first try on another machine**, and say what will run there. GitHub's checks already run on macOS,
  Linux and Windows when a pull request opens: use them, or a container, for whatever kills, cuts or fills something.
- **Work in a new temporary folder**, with throwaway keys and a `--home` of your own. The real Herdr folder, its settings,
  the scheduled tasks and the system's settings are only read.
- **Stop a program by its exact id, and only one that you started.** Check its command line first: ids are used again.
  Never by name, and never with its tree through parent ids (`taskkill /T`): on Windows the parent of the person's
  session is gone, so its id can become the one of your test. To stop a program with its children there, start it in a
  job object, as `started()` does in `setup/configure.py`.
- **No administrator rights for a test.** On Windows, an ssh session of an administrator has them all: run nothing there
  that kills.
- **Every try ends by itself**: a time limit inside the command, since cutting ssh doesn't stop what it started. No heavy
  runs side by side.
- **When the person says stop, or something breaks**, start nothing more, clean-up included. Say what ran, when, and what
  is left, then wait.
- **At the end**, check that nothing of yours still runs, and remove the folders you made, by their full path.

## Never

- Quit or restart Herdr, or stop its core (`hc server stop`, `hc server restart`): the person's terminals run there, and
  often the agent itself.
- Push, open a pull request, merge or publish without being asked.
