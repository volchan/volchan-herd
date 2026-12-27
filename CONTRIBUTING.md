# Contributing to Volchan's Herd

[Français](CONTRIBUTING.fr.md)

Bug reports, ideas, documentation fixes and pull requests are welcome, **in English or in French**.

- **Questions and ideas to discuss**: [Discussions](../../discussions).
- **Bugs and feature or mod requests**: [Issues](../../issues/new/choose), with the forms provided.
- **Security problems**: never in a public issue; see [SECURITY.md](SECURITY.md).
- Everyone taking part follows the [Code of Conduct](CODE_OF_CONDUCT.md).

## How a pull request gets in

1. The checks run on macOS, Linux and Windows. All of them must pass.
2. The maintainer reviews the pull request here.
3. Once it is ready, it is merged into `main` as a single commit that keeps its author.
4. The next release publishes it.

Installs never follow `main`: they only accept **signed releases**, so a merged change reaches nobody before its release.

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

Not by hand:

- **External mods** (filetree, file-icons, session-bar, git-graph, auto-title, revive, the islands-agents, islands-pane,
  islands-spaces, islands-tabs and islands-workspace-chrome mods, and the islands layout) are not stored here: they are
  downloaded from their origin (`home/upstream.json`) and patched with `setup/patches/`. Fix a problem in the original
  project, or open an issue here when it comes from the setup's changes. To add one, see
  [Propose an external mod](#propose-an-external-mod).
- `VERSION` and `CHANGELOG*.md` are written at each release.
- `home/data/calendar/today` is built from the `today.swift` beside it by `python3 setup/calendar`, on a Mac. When a pull
  request changes that source, the maintainer adds the new build to it.
- `setup/patches/` is written by `configure.py --patch` and `setup/helpers.py`, both described below.
- `setup/allowed_signers` holds the release key: never changed by a pull request.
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

The mod's files stay in their own repository. What changes here (the maintainer brings these files into the setup's
source by hand):

| File | What to add |
|------|-------------|
| `home/upstream.json` | Under `mods`, the mod's id: `repo` (the https address), `cache` (the name of its copy in `~/.cache/herdr-upstream`), `path` (the mod's folder in the repository) and `base` (the full commit to install) |
| `setup/mods.json` | Under `optional`: `id`, `label` and `desc` in French, `label_en` and `desc_en`, `blocks` (`[]`: Herdr places the mod from its own `mod.json`), then when needed `os` (the systems it runs on) and `needs` (the commands it can't run without, `[["gh"]]`) |
| `setup/patches/<mod>.patch` | Only when the setup has to change the mod (the second language, the theme's colours). Never by hand: once the mod is installed as below, change it in the Herdr folder, then run `python3 setup/configure.py --patch <mod>` |
| `docs/<mod>.md`, `docs/<mod>.fr.md` | Its page, with a line in the lists of optional mods of `README` and `docs/README`, in both languages |
| `THIRD_PARTY.md` | Its origin, license and copyright |

To try it, once the first two files are written: move a copy added by hand out of `mods/`, run
`python3 setup/configure.py --dev` from the clone, then `python3 setup/configure.py --add <mod>` in another terminal.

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
  - try it in Herdr, where `python3 setup/configure.py --dev` copies the clone at each save, on each system the change
    touches (macOS, Linux, Windows) when possible.
- **No personal data**: no real names, e-mail addresses, home paths, hosts, tokens or calendar addresses, in code,
  docs, screenshots or commit messages.
- **Commits**: [Conventional Commits](https://www.conventionalcommits.org) in English, without gitmoji
  (`fix(calendar-day): keep the last events when offline`).

## Screenshots

The images of `docs/images` are never taken from a real Herdr: `showcase/docs/herdr-doc-shots` starts a throwaway one
from the clone, filled with fictive data, and shoots them. [Its README](showcase/docs/README.md) says how to shoot one
again or add one.

- On a Mac: re-shoot only the images the change makes wrong, and look at each one before the commit.
- Without a Mac: say in the pull request which images no longer match, the maintainer re-shoots them.
- `showcase/docs/herdr-doc-shots check` (macOS, Linux) says which image has no entry, and which of the demo's changes no
  longer applies to a changed mod.

## For the maintainer

- `tested_herdr` (`setup/mods.json`) is the Herdr version the setup is tested with: the maintainer raises it before a
  release, once the setup has been checked on a newer Herdr. Above it, installs, `--doctor` and Volchan's Herd only warn.
