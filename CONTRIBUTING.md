# Contributing to Volchan's Herd

[Français](CONTRIBUTING.fr.md)

Bug reports, ideas, documentation fixes and pull requests are welcome, **in English or in French**.

- **Questions and ideas to discuss**: [Discussions](../../discussions).
- **Bugs and feature or mod requests**: [Issues](../../issues/new/choose), with the forms provided.
- **Security problems**: never in a public issue; see [SECURITY.md](SECURITY.md).
- Everyone taking part follows the [Code of Conduct](CODE_OF_CONDUCT.md).
- **With a coding agent**: have it read [AGENTS.md](AGENTS.md), which completes this page.

## How a pull request gets in

1. Seven checks run on GitHub, on macOS, Linux and Windows. All must pass. From outside the project, they start once the
   maintainer allows them. A change to the installer also starts it on six Linux distributions: a failure there is looked
   at, but doesn't block by itself, as those systems change on their own.
2. The maintainer reviews the pull request here.
3. Once it is ready, it is merged into `main` as a single commit that keeps its author.
4. A later release publishes it: signed, made when there is something to ship, in one [channel](docs/install.md#channels)
   (alpha, beta, rc or stable).

Installs never follow `main`: a merged change reaches nobody before its release.

## From a clone to a pull request

It takes git, Python 3.9 or later, [Herdr](https://herdr.dev) and the network. Node 20 or later and TypeScript
(`npm install -g typescript`) complete the checks: GitHub tests neither the types nor whether a mod loads in Herdr. The
commands are typed at the root of the clone. On Windows, `python3` is `python`.

1. **Get a copy**, with [GitHub's `gh`](https://cli.github.com), then a branch. The end of the first line keeps Git for
   Windows from changing the files, which would make checks fail:

   ```sh
   gh repo fork volchan/volchan-herd --clone -- -c core.autocrlf=false
   cd volchan-herd
   git switch -c fix/my-change
   ```

2. **Install it in a Herdr folder of its own**, and leave this running: each save in the clone reaches that folder within
   a second, until Ctrl-C.

   ```sh
   python3 setup/configure.py --dev --home ~/herd-dev
   ```

   Settings, keys and the places of the blocks only come with its first install: to try those, take the trial away as
   below and start it again. The usual Herdr folder and Claude Code's settings are left alone. In another terminal,
   `--add` puts optional mods in it: `python3 setup/configure.py --add calendar-day --home ~/herd-dev` (`--list` names
   them).

3. **Open a second Herdr on that folder**, from a terminal used for nothing else (on Windows, the variable stays set there):

   ```sh
   HERDR_APP_HOME=~/herd-dev herdr-app                          # macOS, Linux
   $env:HERDR_APP_HOME = "$HOME\herd-dev"; herdr-app            # Windows, PowerShell
   ```

   **Only the folder is separate:**
   - its spaces and terminals are those of the usual Herdr: closing one here closes it there too, and ends what runs in it;
   - its mods act for real, on branches or pull requests for example;
   - the rules by folder are the usual Herdr's too: choose **Later** in its welcome, and don't change them in its
     Volchan's Herd window.

4. **Make the change**, with [the right files](#where-to-change-what) and [the rules](#rules-for-a-change).
5. **Check it**, commit the files, then look for personal data in the commits: what is pushed is public at once.

   ```sh
   python3 setup/checks
   git add <files>
   git commit -m "fix(<mod>): <what changes>"
   python3 setup/leaks.py origin/main..HEAD
   ```

6. **Open the pull request**: `git push -u origin fix/my-change`, then `gh pr create`. Its form lists what to look at once
   more.

To take the trial away, stop `--dev` with Ctrl-C, close the second Herdr, run
`python3 setup/configure.py --uninstall --home ~/herd-dev`, then delete `herd-dev` and the `herd-dev.…` folders beside it.

## Where to change what

| To change | Edit |
|-----------|------|
| A mod made for this setup (calendar-day, containers, devpod-controls, gh-project, port-forward, pull-requests, stats-panel, timesheet, volchan-herd, islands-changes, islands-menu, islands-toast, …) | `home/mods/<mod>/` |
| What several mods share (`i18n.js`, `dialog.js`, `drag.js`, `ssh.js`, …) | `lib/`, see [Shared helpers](#shared-helpers) |
| Keys, settings, theme, helper scripts | `home/keys*.json`, `home/settings.json`, `home/themes/`, `home/bin/` |
| The installer and updates | `setup/configure.py`, `setup/i18n/`, `setup/mods.json`, `install.sh`, `install.ps1` |
| Documentation | `README.md` / `README.fr.md`, `docs/<mod>.md` / `docs/<mod>.fr.md`, `INSTALL.md` / `INSTALL.fr.md` |
| The Claude Code session-bar plugin | `claude-plugins/session-bar/` |
| Screenshots | `showcase/docs/`, see [Screenshots](#screenshots) |

The default layout is `home/layouts/islands.json`, edited by hand; an update only brings its new blocks to existing
installs.

Not by hand:

- **External mods** (filetree, file-icons, session-bar, git-graph, auto-title, revive, the islands-agents, islands-pane,
  islands-spaces, islands-tabs and islands-workspace-chrome mods) are not stored here: they are downloaded from their
  origin (`home/upstream.json`) and patched with `setup/patches/`. Fix a problem in the original project. When it comes
  from the setup's changes, edit the mod in the trial folder (`~/herd-dev/mods/<mod>/`; `--add` puts an optional one
  there), then run `python3 setup/configure.py --patch <mod> --home ~/herd-dev`, which writes its patch. What each
  external mod's patch changes, and how a new upstream version is merged, is in [merge-notes/](merge-notes/README.md). To
  add a mod, see [Propose an external mod](#propose-an-external-mod).
- `VERSION` and `CHANGELOG*.md` are written by each release.
- `home/data/calendar/today` is built from the `today.swift` beside it by `python3 setup/calendar`, on a Mac. When a pull
  request changes that source, the maintainer adds the new build to it.
- `setup/patches/` is written by `configure.py --patch` and `setup/helpers.py`.
- `setup/allowed_signers` holds the release keys: never changed by a pull request.
- The shared helpers inside a mod or a patch are copies: the checks refuse one that isn't the same as in `lib/`.

## Shared helpers

Mods can't import each other, so each one holds a copy of the helpers it uses. The original is in `lib/`, and
`lib/manifest.json` lists the mods that get it.

1. Change `lib/<helper>.js`, never a copy: the next step overwrites the copies. A change already made in a copy goes to
   `lib/` first. There, `@MOD@` stands for the mod's name: keep it.
2. Run `python3 setup/helpers.py`. It writes every copy, in `home/mods/` and in the patches of the external mods, and
   needs no network. A running `configure.py --dev` then brings them into Herdr.
3. Run `python3 setup/checks`, then commit `lib/` and the copies together.

To give a helper to one more mod, add the mod's id to `lib/manifest.json` and do step 2. `python3 setup/helpers.py --check`
writes nothing and names each copy that differs, is missing or isn't listed.

## Propose an external mod

A mod added by hand to a Herdr folder isn't part of the setup, which never updates it. A pull request can propose it:
once in, every install can have it, and its new versions come with the setup's own. An issue with the mod's address is
enough to ask first whether it fits.

What is asked:

- **A public origin and a license that allows it**: a public git repository that can be cloned without an account, with
  a license that allows changing and redistributing the mod.
- **No personal data**, nor anything that sends some out.
- **Both languages**: every text the mod shows in English and French.
- **The checks** of [Rules for a change](#rules-for-a-change).

The mod's files stay in their own repository. What changes here:

| File | What to add |
|------|-------------|
| `home/upstream.json` | Under `mods`, the mod's id: `repo` (the https address), `cache` (the name of its copy in `~/.cache/herdr-upstream`), `path` (the mod's folder in the repository) and `base` (the full commit to install) |
| `setup/mods.json` | Under `optional`: `id`, `label` and `desc` in French, `label_en` and `desc_en`, `blocks` (`[]`: Herdr places the mod from its own `mod.json`), then when needed `os` (the systems it runs on) and `needs` (the commands it can't run without, `[["gh"]]`) |
| `setup/patches/<mod>.patch` | Only when the setup has to change the mod (the second language, the theme's colours). Written by `--patch`, as for the other external mods |
| `merge-notes/<mod>.md` | With a patch: what it changes, and what a new version of the mod must not undo |
| `docs/<mod>.md`, `docs/<mod>.fr.md` | Its page, with a line in the lists of optional mods of `README` and `docs/README`, in both languages |
| `THIRD_PARTY.md` | Its origin, license and copyright |

To try it, once the first two files are written: `--dev`, then `--add <mod>`, as in
[From a clone to a pull request](#from-a-clone-to-a-pull-request).

## Rules for a change

- **Design**: anything a mod shows follows [`home/DESIGN.md`](home/DESIGN.md) (theme tokens, Lucide icons, no emoji,
  states, wording).
- **Both languages**: every text a mod shows lives in its `i18n/en.json` and `i18n/fr.json` (same keys); installer
  messages in `setup/i18n/`. French uses neutral forms (never "tu"), English avoids "you"/"your" in the interface.
  "Volchan's Herd" is never translated.
- **Docs in the same change**: what changes a feature, a label, a setting or an install step updates the docs in
  English and French. Screenshots use fictive data only, see [Screenshots](#screenshots).
- **Check it**:
  - `python3 setup/checks` passes (Windows: `python`). This one command runs every check, in about a minute: the
    mods', the shared helpers', the scripts' and the installer's. It goes on after a failure, and says what this
    machine can't check: without node, the mods' own checks; without Herdr, whether each mod loads; without
    TypeScript, the types; without the network, the external mods. GitHub runs the same command on the three systems;
  - after an installer change, `python3 setup/e2e.py` passes too: a real install, update and uninstall in a throwaway
    folder, nothing else is written (needs the network, git 2.34 or later and node);
  - try it in Herdr, on each system the change touches when possible, and name in the pull request those left out.
- **No personal data**: no real names, e-mail addresses, home paths, hosts, tokens or calendar addresses, in code,
  docs, screenshots or commit messages.
- **Commits**: [Conventional Commits](https://www.conventionalcommits.org) in English, without gitmoji
  (`fix(calendar-day): keep the last events when offline`).
- **Pull request title**: written like a commit, since it becomes the message of the merged commit.
- **Branch**: preferably `<type>/<subject>`, with the type of the commits (`fix/unreadable-cache`). A pull request is never
  refused for its branch's name.

## Screenshots

The images of `docs/images` are never taken from a real Herdr: `showcase/docs/herdr-doc-shots` starts a throwaway one
from the clone, filled with fictive data, and shoots them. [Its README](showcase/docs/README.md) says how to shoot one
again or add one.

- On a Mac: re-shoot only the images the change makes wrong, and look at each one before the commit.
- Without a Mac: say in the pull request which images no longer match, the maintainer re-shoots them.
- `showcase/docs/herdr-doc-shots check` (macOS, Linux) says which image has no entry, and which of the demo's changes no
  longer applies to a changed mod.

## For the maintainer

- `python3 setup/release <channel>`, on an up-to-date `main`, shows the next version's number and content, and publishes
  nothing. With `-m "<French notes>" -e "<English notes>" --publish`, it runs the checks, signs the tag, pushes it and
  makes the GitHub release. Installs of the channel are offered it within minutes, and it can't be taken back.
- `setup/allowed_signers` has one key a line, the spare one too. A version names a key before the first version it signs; the
  text at the top of `setup/release` says the rest, and the script refuses what installs would.
- `tested_herdr` (`setup/mods.json`) is the Herdr version the setup is tested with: the maintainer raises it before a
  release, once the setup has been checked on a newer Herdr. Above it, installs, `--doctor` and Volchan's Herd only warn.
