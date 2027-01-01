# Install

[Français](install.fr.md)

Every step of the install, for the [main README](../README.md#install)'s two commands.

## 1. Requirements

Only git. The repository is public: cloning it and updating need no GitHub account. The installer adds the
rest (Python, Herdr, the font). A Herdr already there must be 0.1.21 or later.

Versions are signed: checking them needs git 2.34 or later and `ssh-keygen`.

[Browser rules](volchan-herd.md#rules-by-folder) and opening Claude Code's and Plannotator's pages on the machine in
front of you need Node.js (`node`), which the installer does not add, and so does the
[hook for Claude Code's permission requests](claude-accounts.md#permission-requests). Without it, links open in the system's
browser, and these requests stay in their terminal. When it comes after the setup, run the installer again: Claude Code's
and Plannotator's pages, and that hook, need that.

## 2. Clone and run the installer

**macOS / Linux**

```sh
git clone https://github.com/volchan/volchan-herd.git ~/volchan-herd
~/volchan-herd/install.sh
```

**Windows** (PowerShell)

```powershell
git clone https://github.com/volchan/volchan-herd.git $HOME\volchan-herd; powershell -ExecutionPolicy Bypass -File $HOME\volchan-herd\install.ps1
```

No git on Windows? Run `winget install Git.Git`, then open a new PowerShell window. On a PC that runs an SSH server,
Windows asks once for permission during the install: it adds the core guard (step 6 below).

A clone just made installs the newest version of its [channel](#channels), after checking its signature. A clone with
changes of its own is installed as it is. Where the setup is already installed, a clone just made updates it, and keeps
its mods, settings and channel.

Keep the clone where it is: updates go through it. A ZIP download of the repository installs too, but can't be updated.

## 3. Pick the language

The first step asks **Langue / Language**: choose with the arrow keys, then press Enter (the system language is preselected:
French on a system in French, English otherwise).
It sets the language of the installer and of every mod in the setup, and is kept for updates.
`--lang en` or `--lang fr` skips the question.

## 4. What the installer does

1. Installs what is missing: Herdr and herdr-core (official scripts from herdr.dev), git and Python 3
   (on Windows, Git for Windows also brings `sh` and `bash`; on Linux, `apt-get`, `dnf`, `pacman` or `zypper` installs
   them and `ssh-keygen`, without upgrading the rest of the system). It needs Python 3.9 or later and Herdr 0.1.21 or later
   (`min_herdr` in `setup/mods.json`); with an older Herdr it stops and says to update it. With a Herdr newer than the tested
   version (`tested_herdr`), installs and updates say so in one line and go on. Herdr's script runs as downloaded: this
   setup can't check it. Installing Herdr by hand first avoids it.
2. Backs up the current Herdr folder (see [Backups](../README.md#backups-and-personal-files)). The first install replaces
   `settings.json` and `keys.json` with the setup's and says so; the previous ones stay in that backup.
3. Downloads the external mods from their original repositories, one line per mod
   (`Downloading islands-agents from github.com/…`), and applies the setup's changes to them.
4. Copies the base of the setup, installs the JetBrainsMono Nerd Font and switches Herdr to the islands layout.
5. Applies the coding agents it finds (Claude Code, Codex, Copilot, Cursor, Gemini, OpenCode, Pi), Claude Code as
   the main one when it is there; Volchan's Herd › Agents changes them.
6. Windows with an SSH server (OpenSSH, service `sshd`): adds the [core guard](#windows-core-guard), with one Windows
   permission prompt (UAC). It keeps Herdr reachable after a reboot when another machine reconnects first. Refused: the
   install goes on without it; see [Troubleshooting](../README.md#troubleshooting).

It needs a network connection. Offline, or when the backup can't be written (full disk), it stops before changing
anything. Once the files are in place, a font or a Claude Code plugin that can't be installed, or a
Claude Code `settings.json` that can't be read (it is left as it is), is reported, and the install goes on.

To try the installer without touching the real setup, `--home <dir>` installs into another folder: Claude Code's
settings, the shell profiles and Windows' logon tasks are then left alone, and one line says so.

It ends with a recap (`ok` for what is in place, `!` for the files it replaced), then three lines: the installed
version, the next step (open Herdr: the Volchan's Herd window opens there once, to choose the mods) and the way back
(Volchan's Herd › General › Uninstall). When a step needs a person (a password, a system window), it says which one in
a sentence, then the command to run again.

## Channels

A channel says which versions an install receives.

| Channel | Receives |
|---|---|
| `stable` (default) | stable versions |
| `rc` | release candidates and stable versions |
| `beta` | betas, release candidates and stable versions |
| `alpha` | every version |

At install, add `--channel` to the installer:

```sh
~/volchan-herd/install.sh --channel beta
```

```powershell
powershell -ExecutionPolicy Bypass -File $HOME\volchan-herd\install.ps1 --channel beta
```

On a setup already installed, choose it in [Volchan's Herd › Updates](volchan-herd.md#updates) (**Channel**), which looks
for updates again at once. Or run this from the clone (`python` on Windows); the next update uses it:

```sh
python3 setup/configure.py --channel beta
```

To go back to stable, choose **Stable** there, or run the same command with `stable`. The install keeps its version until a
higher stable version is out, unless asked to [go back to an older one](#going-back-to-a-version).

An update takes the highest version of the channel. It is installed only if a key the install knows signed it, under that
name; otherwise the install stays as it was ([details](../SECURITY.md#how-releases-are-protected)).

## Going back to a version

An update never goes back by itself. To install a version of the channel followed, older or newer, name it:

```sh
python3 setup/configure.py --update --to 1.2.0
```

It is checked like any update: signed by a key the install knows, under that name, never changed since. The Herdr folder is backed
up first. Settings, mods and their data stay, and a setup file changed here is merged with the older version's.

- **The limit**: `1.0.0-beta.3`. The versions before it can't read what a newer one wrote, and are refused: those numbered
  by date (`2026.…`) are among them. A later version may raise this limit, after a serious security fix for example.
- **What may be lost**: the settings that only the newer version knows, and every fix made since, security fixes included.
- **A mod the older version doesn't have** is taken out. Its settings and its data are kept for the day it comes back,
  not the place of its block. `python3 setup/configure.py --check --to 1.2.0` names the optional ones.
- **Another channel**: a version that the channel followed doesn't receive is refused. Add `--channel beta`, for example, to
  follow the one that has it.

The next `--update` without `--to` takes the newest version again.

## When an update fails

An update that fails, or a going back, is undone: the installed version is put back from the backup made first, as it was, in
the Herdr folder and in the clone. When that can't be done either (a full disk), or if the computer stops before the end (the
files copied and, but for a going back, each Claude Code account's settings written), the next command (`--update`, `--add`,
`--remove`…) puts it back first; the message names the backup too. The same goes when another program holds `setup.json`: the
message names that file, and that program is to be closed first. What was written since in `data/` or by a mod stays. A setup
file or the layout changed since is put back like the rest, and the change is copied first to
`data/changed-here.old-<date>`, which the command and [Updates](volchan-herd.md#updates) name.

- **Files changed here that conflict** with the new version are no failure: nothing was changed, and their merge
  [waits](volchan-herd.md#local-conflicts), even when mods are added meanwhile.
- **An update from `1.0.0-beta.2` or before** is not undone: run it again, it finishes what was begun.

## Same mods as another machine

On a second machine, the installer can take the optional mods of a machine that already has the setup, and its
language. Copy that machine's `setup.json` (in its Herdr folder), then give it to the installer:

```sh
scp build-box:.config/herdr-app/setup.json ~/build-box.json
~/volchan-herd/install.sh --like ~/build-box.json
```

Named after the machine, the copy gives the first line: `Same selection as build-box: …`. It then installs those mods, leaving out the ones this system can't run
(DevPod and Timesheet on macOS only). The agents are this machine's own, found here. The other mods are still offered in
Volchan's Herd. A machine whose setup is older than this option is read too, from the mods it decided on.
Without a copy, the welcome of Volchan's Herd offers the same choice for a machine Herdr already knows.

## Install with an agent

Give this repository to a coding agent (such as Claude Code) and ask it to "install this setup". It follows
[INSTALL.md](../INSTALL.md), which runs without interactive questions and only asks for what the agent cannot do itself.

## Windows core guard

After a reboot, Herdr on another machine can reconnect over SSH before anyone logs in and start Herdr's core there,
elevated and outside the desktop session; the desktop Herdr then cannot reach it ("cannot access its pipe").

At each logon the Task Scheduler task **Herdr core guard** (elevated) stops a core that runs outside the desktop
session, then, when no core runs in the desktop session, runs **Herdr core start** (unelevated,
`bin/herdr-core-guard.ps1 -Start`), which starts it there: sessions can be resumed right after logon, without opening
Herdr first. The elevated task runs only Windows' own programs with a command written at install: nothing in the Herdr
folder, which the account can change, runs elevated. One line in `%LOCALAPPDATA%\herdr-core\guard.log` each time it
starts the core. Updates ask nothing once the tasks are there (tasks from an older version are replaced once, with one
prompt).

## Troubleshooting

`<clone>` is the folder of the clone. On Windows, use `python`.

### "v2026.12.27.1 doesn't match the published branch: update refused."

The install skipped a version that updates have to go through. Run:

```sh
git -C <clone> checkout -q v2026.12.27.1 && python3 <clone>/setup/configure.py --update
```

In Windows PowerShell, run the two commands one at a time, without `&&`.

### After a cut update, `configure.py` prints nothing, or stops on `SyntaxError` or `JSONDecodeError`

The version never changes, and `--update`, `--check` or `--doctor` may end without a word, or Python can't open
`configure.py`. The update was cut while the installer's own files were being replaced: by a power cut, or by a program
killed while an older version (1.0.0-beta.4, for instance) was updating. Check that no other git command is running in the
clone, then:

1. delete `<clone>/.git/index.lock` if it is there;
2. run `git -C <clone> checkout -f HEAD`. This drops every uncommitted change made in the clone;
3. run `python3 <clone>/setup/configure.py --update`.

### "An update, or git, is still at work in …/index.lock: run it again once it is done."

A git command that is running in the clone holds this file: a commit whose message is still open in an editor, for instance.
Finish it, then run the update again. The file that a stopped git left is taken away by itself, unless another program has it
open, it belongs to another user (a git run with `sudo`), or the system can't tell which programs are running: make sure that
no git command is running in the clone, then delete the file that the message names.

### "v… isn't signed by this install's key: update refused."

This version can't follow a change of key. Run the [install commands](#2-clone-and-run-the-installer) again, once, without
`--channel`: mods, settings and channel stay. The setup now runs from the new clone; the old folder can be deleted.

### "ssh-keygen is missing: it checks the signature of v…"

On Windows, run the Git for Windows installer again and choose "Use bundled OpenSSH": only the `ssh-keygen` that comes with
Git is used, not the one of Windows. Elsewhere, install the OpenSSH client (`openssh-client` on Debian and Ubuntu,
`openssh` on the others). Then run the same command again. Nothing was changed.

### "Not installed: … A folder of that name that isn't the setup's is there (…): rename it, then run again"

A folder in `mods/` has the name of an optional mod, and the setup did not put it there. Rename the folder the message
points to, then install the mod again.

## Working on the setup

Contributors work from a git clone, on its `main` branch (`git switch main`, then `git pull`).
`python3 setup/configure.py --dev` installs the clone as it is on disk, then copies each save to Herdr until **Ctrl-C**.
The settings, layout and data of the Herdr folder stay. To keep a change made in Herdr to an external mod, run
`python3 setup/configure.py --patch <mod>`. Published versions leave these development files out.
See [CONTRIBUTING.md](https://github.com/volchan/volchan-herd/blob/main/CONTRIBUTING.md).
