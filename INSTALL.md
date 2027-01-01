# Install Volchan's Herd (procedure for an agent)

[Français](INSTALL.fr.md)

Goal: install Volchan's Herd, this repository's Herdr setup, on the person's machine, without interactive questions.
[docs/install.md](docs/install.md) describes what the installer does; this page is what an agent runs and checks.

`<install>` is `./install.sh` (macOS, Linux) or `powershell -ExecutionPolicy Bypass -File .\install.ps1` (Windows).
`<configure>` is `python3 setup/configure.py` (`python` on Windows).

Run them outside an interactive terminal (output captured, as agents do): no question is asked then, and a step for a
person is an `ACTION:` line.

## Exit codes

| Code | Meaning | What to do |
|------|---------|------------|
| 0 | Done | Go on |
| 2 | Something must be done first, said on a last line starting with `ACTION:` | Do it if it needs no password or system window, else pass on exactly that action and wait until it is done; then run the same command again |
| 1 | Failure | Fix it if within reach (network, folder rights), else report the message as it is |

Always give the install `--lang en` or `--lang fr`, the language the person writes in: without it, it takes the system's,
or asks "Langue / Language" and waits when run from an interactive terminal.

## 1. The repository

If it is not cloned yet: `git clone https://github.com/volchan/volchan-herd.git ~/volchan-herd` (in PowerShell,
`$HOME\volchan-herd`; public, no GitHub account needed). Without git: `winget install Git.Git` on Windows, the package
manager on Linux; on macOS, the person accepts Apple's Command Line Tools (`xcode-select --install`). Work from the root
of the clone and keep it: updates go through it. Don't edit it by hand.

## 2. Starting state

`<install> --doctor --lang en` prints JSON: the tools found (`git`, `herdr-app`, `hc`, `gh`, `az`, `devpod`, `ssh`,
`claude`, `node`, which browser rules need), the font, the installed version (`installed_version`, null before the first
install) and, for each optional mod, `supported` and `missing`.

- `ok` false with `problems` empty: git, Herdr or `hc` is missing. Go on: step 3 installs them.
- `problems` not empty: it says what blocks (Python or Herdr too old, see
  [requirements](docs/install.md#4-what-the-installer-does)). Fix that first; Herdr is updated by the person.
- `herdr_untested` true: Herdr is newer than the version the setup is tested with (`tested_herdr`). Nothing is blocked, go on.
- Code 2 because Python (or git, on Windows) is missing: nothing to pass on, step 3 installs them. Only a Python older
  than 3.9 on macOS or Linux has to be replaced first.

## 3. Install the base

On a Windows PC with an SSH server, first tell the person that Windows will ask once for permission, for the
[core guard](docs/install.md#windows-core-guard); refused, the install goes on without it.
`<install> --lang en` installs the base of the setup, no optional mod
([every step](docs/install.md#4-what-the-installer-does); it needs the network, and offline it stops without changing
anything). Then tell the person where the config from before is:
`~/.config/herdr-app.backup-before-volchan-herd` (`.backup-avant-setup` on older installs), never deleted
([backups](README.md#backups-and-personal-files)).

To take the mods of another machine of the person's: [`--like`](docs/install.md#same-mods-as-another-machine).

A clone just made installs the newest stable version. Add `--channel alpha`, `beta` or `rc` only when the person asks
([channels](docs/install.md#channels)).

## 4. Optional mods

Herdr offers them after the install: don't install them unasked. When the person asks:

1. `<install> --list` gives the IDs, `--doctor` what each mod is missing.
2. `<configure> --add <ids, comma-separated>` installs them; `<configure> --remove <ids>` takes them out, settings kept.

At the first install, `<install> --mods <ids>` or `--all` work too (`--all` leaves out timesheet and the mods whose
requirements are missing).

## 5. Verify

The PATH of a session opened before the install lacks the new commands. In the same command, first:

- macOS, Linux: `export PATH="$HOME/.local/bin:$PATH"`
- PowerShell: `$env:Path = [Environment]::GetEnvironmentVariable("Path", "Machine") + ";" + [Environment]::GetEnvironmentVariable("Path", "User")`

Then:

1. `<install> --doctor`: `ok` true, `installed_version` equal to `repo_version`, the added mods `installed`.
2. For each installed mod: `herdr-app check ~/.config/herdr-app/mods/<id>` says `check passed` (on Linux without a
   desktop, `herdr-app` does not start: skip this step and say so).
3. With Herdr open: `herdr-app status` shows `"layout": "islands"` and `"errors": []`. Another layout:
   `herdr-app do layout.switch '{"name":"islands"}'` (`'{\"name\":\"islands\"}'` in Windows PowerShell 5.1). Herdr
   closed: ask the person to open it.

## 6. What is left to the person

- Open Herdr: the [Volchan's Herd window](docs/volchan-herd.md#welcome) opens once, to choose the mods. Its
  **Overview** then lists what is left under **To do**.
- pull-requests: `gh auth login` (GitHub), or `az login` (Azure DevOps, after
  `az extension add --name azure-devops`, which the agent can run).
- gh-project: `gh auth login -h github.com -s read:project`.
- timesheet: follow [its procedure](home/mods/timesheet/INSTALL.md) (the Atimeus connector in Claude).
- calendar-day: allow access to Calendar when macOS asks; without macOS Calendar or classic Outlook, give an
  [iCal address](docs/calendar-day.md#getting-an-ical-address).
- auto-title: open its popup (**Cmd+Alt+T**, **Ctrl+Shift+A** on Windows and Linux) and click **Install**: the program
  that names the tabs is separate.
- revive: Node.js 22 or later (`--doctor` finds `node`, not its version), then **Install** in
  [its settings](docs/volchan-herd.md#revive).
- session-bar: restart the open Claude Code sessions. If the installer reported that the plugin failed:
  `claude plugin marketplace add <clone>/claude-plugins` (on Windows with `/`:
  `C:/Users/<name>/volchan-herd/claude-plugins`), then `claude plugin install session-bar@herdr-setup`. Windows:
  uninstall `session-bar@herdr-mods` if present ([why](README.md#troubleshooting)).
- `~/.local/bin` in the PATH if the installer said so (macOS, Linux); a new terminal on Windows.

## Updates

Herdr offers them by itself ([Updates](README.md#updates)). By hand: `<configure> --check`, then `<configure> --update`,
which keeps the installed mods and the answers given. A refused or stopped update:
[troubleshooting](docs/install.md#troubleshooting).
