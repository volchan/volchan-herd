# Volchan's Herd

[Français](README.fr.md)

[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
![macOS · Linux · Windows](https://img.shields.io/badge/platform-macOS%20%C2%B7%20Linux%20%C2%B7%20Windows-lightgrey.svg)

A complete setup for [Herdr](https://herdr.dev), the desktop app for terminals and coding agents:
the **islands** layout (glass background, sidebar panels, rounded islands), a theme, settings, and a set of mods
for git, pull requests, calendars, machines, containers and more. It runs on macOS (Apple silicon), Linux
(x86_64, arm64) and Windows (x86_64), in English or French.

![Volchan's Herd: the whole setup](https://raw.githubusercontent.com/volchan/volchan-herd/main/docs/images/setup.png)

- [What's included](#whats-included)
- [Install](#install)
- [First launch](#first-launch-the-volchans-herd-window)
- [Updates](#updates)
- [Uninstall](#uninstall)
- [Backups and personal files](#backups-and-personal-files)
- [Several Claude Code accounts](#several-claude-code-accounts)
- [External mods](#external-mods)
- [Command line](#command-line)
- [Troubleshooting](#troubleshooting)
- [Versions](#versions)
- [Contributing](#contributing)
- [Security](#security)
- [License](#license)
- [Mod documentation](docs/README.md)
- [Keyboard shortcuts and commands](docs/shortcuts.md)

## What's included

**Always installed (the base)**

| Mod | What it does | System | Needs |
|-----|---|---|---|
| [Volchan's Herd](docs/volchan-herd.md) | The setup's home: optional mods, agents, rules by folder (browser and Claude Code account), appearance, updates, language, machines, backup and uninstall | All | |
| [Agents waiting](docs/agents-window.md) | Every agent of every machine in one window, the waiting ones first: read what Claude Code asks for, allow it or deny it | All (answers: macOS and Linux) | Node.js, to answer |
| [Reviews](docs/reviews.md) | Plannotator reviews waiting on every machine, in a rail button, with a violet mark on their space | All | Plannotator |
| [Wallpaper](docs/wallpaper.md) | The window's background image, how it fits, and the islands' opacity | All | |
| [Islands](docs/islands.md) | The islands look: sidebar, rail, tabs, spaces, agents list, panes, menus, toasts | All | git, for the Changes tab |
| [Branch clean-up](docs/branch-cleanup.md) | From the space menu: delete a repository's merged branches, branches gone from the remote and old worktrees, safe ones checked | All | git |
| [File viewer](docs/file-viewer.md) | Code, Markdown and images in a pane next to the terminal | All | |
| [Containers](docs/containers.md) | Containers, images, volumes, networks and the engine, in one window (rail button) | All | Docker on the space's machine (OrbStack, Docker Desktop or Docker Engine) |

**Optional, offered in the Volchan's Herd window**

| Mod | What it does | System | Needs |
|-----|---|---|---|
| [File tree](docs/filetree.md) | Files panel: tree, git status, search, copies to and from other machines | All | |
| [Git graph](docs/git-graph.md) | Git panel: history as a graph, branches | All | git |
| [Machine stats](docs/stats-panel.md) | CPU, memory and disk in the sidebar | All | |
| [Claude Code session bar](docs/session-bar.md) | Model, context and 5h / 7d quotas under the terminal | All | Claude Code, git |
| [Pull requests](docs/pull-requests.md) | Own pull requests and those awaiting review | All | `gh` or `az`, signed in |
| [GitHub project](docs/gh-project.md) | The GitHub Project board of the active repository | All | `gh`, signed in |
| [DevPod controls](docs/devpod-controls.md) | Start, stop and rebuild DevPod workspaces | macOS | The DevPod app and its `devpod` command |
| [Forwarded ports](docs/port-forward.md) | Ports of remote machines, forwarded to this one | All | `ssh` with key login |
| [Today's calendar](docs/calendar-day.md) | Today's events, with a morning summary | All | macOS Calendar, classic Outlook on Windows, or an iCal address |
| [Atiméüs timesheet](docs/timesheet.md) | Monthly timesheet for Atiméüs, filled with Claude | macOS | Claude Code and its Atimeus connector |
| [Automatic titles](docs/auto-title.md) | Tab titles written from what the agent works on | All | Its program, installed from its popup |
| [Revive](docs/revive.md) | Reopens agent sessions after a restart; snapshots, forks, reboot messages | All | Node.js 22 or later |

**All**: macOS, Linux and Windows.

## Install

It takes git and a network connection, no GitHub account. The installer adds the rest: Python, Herdr, the font.

On Linux, the installer is checked every week on Debian stable, Fedora, Arch and openSUSE Tumbleweed, without a screen. The
setup's own checks also run on Ubuntu 24.04. The distributions made from these should work, with Python 3.9 and git 2.34 or
later. Alpine doesn't: Herdr has no build for musl, its C library.

**macOS / Linux**

```sh
git clone https://github.com/volchan/volchan-herd.git ~/volchan-herd
~/volchan-herd/install.sh
```

**Windows** (PowerShell)

```powershell
git clone https://github.com/volchan/volchan-herd.git $HOME\volchan-herd; powershell -ExecutionPolicy Bypass -File $HOME\volchan-herd\install.ps1
```

Installs Herdr if missing, then the base of the setup. Optional mods are picked in Herdr afterwards. Keep the clone:
updates go through it. The previous Herdr config is backed up; Volchan's Herd › General › **Uninstall** puts it back.

Requirements, language, every step, the Windows core guard and the install by a coding agent:
[docs/install.md](docs/install.md).

## First launch: the Volchan's Herd window

![The welcome of Volchan's Herd](https://raw.githubusercontent.com/volchan/volchan-herd/main/docs/images/volchan-herd-welcome.png)

The first time Herdr starts after the install, this window opens once. It shows what is already in place and the optional
mods this machine can run, the recommended ones checked. **Install N mods** installs them without restarting; **Later**
closes, and they stay available. The package icon at the bottom of the rail opens the window again: mods, agents,
browser and Claude Code account by folder, appearance, updates, uninstall.
See [Volchan's Herd window](docs/volchan-herd.md).
Every shortcut, on each system: [Keyboard shortcuts and commands](docs/shortcuts.md).

## Updates

Every installed copy checks this repository every 10 minutes. When a new version is out, Herdr shows a
notification and a number on the Volchan's Herd button of the rail. Its
[Updates](docs/volchan-herd.md#updates) section shows what changed (in the setup's language) and offers **Update to
{version}**, which applies without restarting Herdr. Skipped mods stay skipped; the recommended mods new with the
version are checked and installed with the update.

A setup follows the **stable** channel unless told otherwise. To get versions earlier, pick another
[channel](docs/install.md#channels) in the same section, or run `python3 setup/configure.py --channel beta`.

Every version is signed: an update that fails the [check](SECURITY.md#how-releases-are-protected) is refused, and the
install stays as it was.

The check runs in the background, without prompts.

By hand: `python3 setup/configure.py --check`, then `--update` (Windows: `python`).

## Uninstall

In the Volchan's Herd window, in **General**, click **Uninstall**. After confirmation, it:

1. puts back the Herdr folder from before the setup (`~/.config/herdr-app.backup-before-volchan-herd`); without
   that backup, Herdr starts again from its own settings,
2. keeps the current one next to it, in `~/.config/herdr-app.removed-<date>`: nothing is deleted,
3. takes out what the setup added, and only that: in each Claude Code account it went into, its hooks, its environment
   values (the ones they had replaced come back), the session-bar plugin, the Plannotator line in `CLAUDE.md` when it is
   still as written, and its copy `settings.json.bak-herdr-open`; the line of the [rules by folder](docs/claude-accounts.md#account-by-folder)
   in the shell profiles; on Windows, the core guard's tasks (one permission prompt). What was changed around them stays,
4. restarts Herdr, on the layout from before.

A terminal tab, **Uninstall**, shows each step, then the result. It stays after the restart, until Enter closes it. When
something is left (a file that a program holds, a full disk), it says what to do, and Enter tries again. Ctrl+C is always
safe: uninstalling again finishes the work.

By hand: `python3 setup/configure.py --uninstall --restart`.
What a program holds (on Windows, an open file or a terminal's folder) stays, and `uninstall-left.json` in the
`removed-<date>` folder lists it. Close that program, then run `python setup/configure.py --uninstall`: it finishes.
To return to the setup, run the install command again.

## Backups and personal files

- Before the first install, the Herdr folder is copied to `~/.config/herdr-app.backup-before-volchan-herd`.
  That copy is kept for good: it is what Uninstall puts back.
- Every later install or update creates `~/.config/herdr-app.backup-<date>`; the last 5 are kept.
  Several mods installed at once make a single copy.
- Personal files survive updates: mod settings (`mods/*/config.json`), `data/`, mod state, and the wallpaper
  (the choice in the layout and its image in `backgrounds/`). Local edits to setup files are merged into the new
  version.
- An update never moves a block already in place: where each one sits, its order and its size stay. It only adds the blocks
  of newly installed mods, after their neighbour in the setup's layout, drops those of removed mods, and follows a
  renamed mod in place. A block taken out of the layout stays out.
- A file the new version no longer ships is removed when it is still as shipped (`setup.json` lists the installed
  files); one changed here stays, and the update lists it.
- `keys.json` (the shortcuts) is replaced by the new version's as long as it is still as shipped. One changed here stays
  whole, and an update run in a terminal names the shortcuts to add.
- `AGENTS.local.md` (the notes every agent reads) and `CLAUDE.md` are installed when missing, and updated as long as they
  are still as shipped. Once changed here, they are never replaced.

## Several Claude Code accounts

The setup finds this machine's Claude Code accounts (`~/.claude`, `~/.claude-*`, those `CLAUDE_CONFIG_DIR` points to)
and puts its settings in each. Volchan's Herd can give folders an account: an agent started there runs on it.
How accounts are found, the shell files written and the limits:
[Several Claude Code accounts](docs/claude-accounts.md).

## External mods

Some mods come from other projects: filetree, file-icons, session-bar, git-graph, auto-title, revive and the islands mods
(list and commits in `home/upstream.json`). They are not copied in this repository: the installer downloads each one from
its original repository at the recorded commit, keeps it in `~/.cache/herdr-upstream`, then applies the setup's changes
(`setup/patches/`). What the setup changes in each is described in its documentation. The default layout is a file of this
repository, `home/layouts/islands.json`, first drawn from the islands one ([credits](THIRD_PARTY.md)).

Their new versions come with the setup's own [updates](#updates), already merged with those changes. A mod added by hand
isn't part of the setup: no update touches it, and whoever added it updates it.

## Command line

Run from the clone (`python` on Windows).

| Command | What it does |
|---------|--------------|
| `install.sh` / `install.ps1` | First install, or reinstall the same mods |
| `python3 setup/configure.py --list` | List the optional mods and their IDs |
| `python3 setup/configure.py --add a,b` | Install these optional mods |
| `install.sh --like build-box.json` | Install the same optional mods as another machine, from its `setup.json` (see [Install](docs/install.md#same-mods-as-another-machine)) |
| `python3 setup/configure.py --remove a,b` | Remove these optional mods (their settings are kept, for a reinstall) |
| `python3 setup/configure.py --agents claude,codex --main claude` | Set the agents the setup works with |
| `… --claude-accounts ~/.claude,~/.claude-work` | With `--agents`: the Claude Code accounts the setup goes into (see [Several Claude Code accounts](docs/claude-accounts.md)) |
| `python3 setup/configure.py --claude-on ~/.claude-acme` | Add the setup's settings to these Claude Code accounts (Rules by folder runs it for an account given to a folder) |
| `python3 setup/configure.py --check` | Check for a newer version (JSON) |
| `python3 setup/configure.py --notes` | Show the notes of the installed version and of those before it, without a network access (JSON) |
| `python3 setup/configure.py --update` | Update, keeping the installed mods and earlier choices |
| `python3 setup/configure.py --channel beta` | Follow another [channel](docs/install.md#channels): `alpha`, `beta`, `rc` or `stable` |
| `python3 setup/configure.py --doctor` | Show what is installed and what each mod still needs (JSON) |
| `python3 setup/configure.py --uninstall [--restart]` | Go back to the Herdr folder from before the setup |

Other options: `--lang en|fr`, `--no-font`, `--home <dir>` (default `$HERDR_APP_HOME` or `~/.config/herdr-app`).
An install into any other folder, for a trial, leaves Claude Code's settings, the shell profiles and Windows' logon tasks
alone, and says so. The same goes for a `$HERDR_APP_HOME` folder where Herdr has never run, when it has run from the
default one.
`--all` (install) adds every optional mod this machine runs and has what it needs for, except timesheet (only on
request). An unknown option stops with a message before anything changes.

## Troubleshooting

Updates and optional mods that are refused or stopped: [docs/install.md](docs/install.md#troubleshooting).

- **The installer stops on a step for a person** (a password, a system window): it says which one, then the command
  to run again. Run by an agent or a script (output not a terminal), the same step comes as a last line starting with
  `ACTION:`.
- **Windows, Claude Code session bar stays empty**: the original plugin `session-bar@herdr-mods` writes to
  `C:\c\Users\<name>\…`. The setup installs a fixed copy, `session-bar@herdr-setup`. If the original was installed by
  hand, run `claude plugin uninstall session-bar@herdr-mods`. Pass Windows paths to `claude` with `/`, not `\`.
- **Windows, after a reboot Herdr says the core exists but it "cannot access its pipe"**: Herdr on another machine
  started the core over SSH before the logon. Without the core guard (permission refused at install): run
  `hc server stop` in an administrator terminal, then **Retry** in Herdr. To add the guard, run the installer again and
  accept the prompt. With the guard, see what it did in `%LOCALAPPDATA%\herdr-core\guard.log`.
- **macOS, `gh`, signed commits or SSH keys fail in Herdr's terminals, and work in Apple's Terminal**: Herdr's core was
  started outside the Mac's session, most often by Herdr on another machine, over SSH, before Herdr was opened here after
  a reboot. Its terminals then reach neither the keychain nor the SSH agent, and opening Herdr doesn't repair it.
  - To see it: `hc exec -- launchctl managername` answers `Background` instead of `Aqua`. A notification says it too.
  - To repair it: run `hc server restart --fresh` in Apple's Terminal, not in Herdr. Herdr documents that it keeps the
    programs running. Terminals already open stay as they are until closed: check in a new one, where
    `launchctl managername` must answer `Aqua`. If it doesn't, `hc server stop && hc server start` in Apple's Terminal
    is the repair reported to work, but it ends every program running in Herdr's terminals.
  - To make it rarer: add Herdr to the Mac's login items (System Settings › General › Login Items), so that it starts
    right after the login. A machine that connects before that still starts the core first.
  - A program that finds the keychain locked may keep its sign-in in a plain text file instead.
  - Sources: [herdr-core's issue 104](https://github.com/herdrdev/herdr-core/issues/104) and Herdr's
    documentation. Of all this, only `hc server stop && hc server start` was tried here, on one Mac: it
    worked.
- **`~/.local/bin` not in PATH** (macOS, Linux): the installer says so; add it to the shell profile. On Windows,
  open a new terminal after the install.
- **Herdr opens without the islands layout**: pick it with **Cmd+Shift+L** (**Ctrl+Shift+L** on Windows and Linux); see
  [Islands](docs/islands.md#where-to-find-it).
- **An installed mod's block doesn't show**: see [Islands › Troubleshooting](docs/islands.md#troubleshooting).
- **The welcome was closed**: it doesn't come back by itself, the package icon at the bottom of the rail opens the window;
  see [Where to find it](docs/volchan-herd.md#where-to-find-it).
- **The setup folder was moved or deleted**: Volchan's Herd shows the command that puts it back; see
  [its troubleshooting](docs/volchan-herd.md#troubleshooting).

## Versions

Versions are numbered `1.0.0`, `1.1.0` and up; a pre-release reads `1.1.0-beta.1`. Versions numbered by date
(`2026.…`) come before `1.0.0`: moving to `1.0.0` takes nothing special, and there is no going back
to a dated one.

Each version has a signed `v…` tag and a [GitHub release](https://github.com/volchan/volchan-herd/releases) with its notes. An installed clone also lists
them in [CHANGELOG.md](CHANGELOG.md) ([French](CHANGELOG.fr.md)). An update leaves the clone on the version's tag, on no
branch. To go back to a version, choose it in
[Volchan's Herd › Updates](docs/volchan-herd.md#going-back-to-a-version), or run
`python3 setup/configure.py --update --to <version>` in the clone: its signature is checked first. To come back to the
latest version, run `python3 setup/configure.py --update`.

## Contributing

Bug reports, ideas and pull requests are welcome, in English or French: see [CONTRIBUTING.md](https://github.com/volchan/volchan-herd/blob/main/CONTRIBUTING.md)
and the [Code of Conduct](https://github.com/volchan/volchan-herd/blob/main/CODE_OF_CONDUCT.md). Questions go to [Discussions](https://github.com/volchan/volchan-herd/discussions). Once
reviewed, a pull request is merged into `main`, and reaches installs with a later signed release.

## Security

Report vulnerabilities privately, never in a public issue: see [SECURITY.md](SECURITY.md).

## License

[MIT](LICENSE) for this repository's own content. External mods, icons and fonts keep their own licences:
see [THIRD_PARTY.md](THIRD_PARTY.md).
