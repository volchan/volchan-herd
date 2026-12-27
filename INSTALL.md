# Install Volchan's Herd (procedure for an agent)

[Français](INSTALL.fr.md)

Goal: install Volchan's Herd, this repository's Herdr setup, on the person's machine, without interactive questions.
[docs/install.md](docs/install.md) describes what the installer does; this page is what an agent runs and checks.

`<install>` is `./install.sh` (macOS, Linux) or `powershell -ExecutionPolicy Bypass -File .\install.ps1` (Windows).
`<configure>` is `python3 setup/configure.py` (`python` on Windows).

## Exit codes

| Code | Meaning | What to do |
|------|---------|------------|
| 0 | Done | Go on |
| 2 | A person must do something first (password, system window), said on a last line starting with `ACTION:` | Pass on exactly that action, wait until it is done, run the same command again |
| 1 | Failure | Fix it if within reach (network, folder rights), else report the message as it is |

Always pass `--lang en` or `--lang fr`, the language the person writes in: without it, an install run from an
interactive terminal asks "Langue / Language" and waits.

## 1. The repository

If it is not cloned yet: `git clone https://github.com/volchan/volchan-herd.git ~/herdr-setup` (public, no GitHub account
needed). Work from the root of the clone and keep it: updates go through it. Don't edit it by hand.

## 2. Starting state

`<install> --doctor --lang en` prints JSON: the tools found (`git`, `herdr-app`, `hc`, `gh`, `az`, `devpod`, `ssh`,
`claude`), the font, the installed version (`installed_version`) and, for each optional mod, `supported` and `missing`.
`ok` false: `problems` says why (Python or Herdr too old, see [requirements](docs/install.md#4-what-the-installer-does));
`hc` must be there once Herdr is installed. Without Python, the command ends on an `ACTION:` line.

## 3. Install the base

`<install> --lang en` installs the base of the setup, no optional mod
([every step](docs/install.md#4-what-the-installer-does); it needs the network, and offline it stops without changing
anything). Then tell the person where the config from before is:
`~/.config/herdr-app.backup-before-volchan-herd` (`.backup-avant-setup` on older installs), never deleted
([backups](README.md#backups-and-personal-files)).

To take the mods of another machine of the person's: [`--like`](docs/install.md#same-mods-as-another-machine).

## 4. Optional mods

Herdr offers them after the install: don't install them unasked. When the person asks:

1. `<install> --list` gives the IDs, `--doctor` what each mod is missing.
2. `<configure> --add <ids, comma-separated>` installs them; `<configure> --remove <ids>` takes them out, settings kept.

At the first install, `<install> --mods <ids>` or `--all` work too (`--all` leaves out timesheet and the mods whose
requirements are missing).

## 5. Verify

1. `<install> --doctor`: `ok` true, `installed_version` equal to `repo_version`, the added mods `installed`.
2. For each installed mod: `herdr-app check ~/.config/herdr-app/mods/<id>` says `check passed` (on Linux without a
   desktop, `herdr-app` does not start: skip this step and say so).
3. With Herdr open: `herdr-app status` shows `"layout": "islands"` and `"errors": []`. Another layout:
   `herdr-app do layout.switch '{"name":"islands"}'`. Herdr closed: ask the person to open it.

## 6. What is left to the person

- During the install, on a Windows PC with an SSH server: accept the permission prompt of the
  [core guard](docs/install.md#windows-core-guard) (refused: the install goes on without it).
- Open Herdr: the [Volchan's Herd window](docs/volchan-herd.md#welcome) opens once, to choose the mods.
- pull-requests: `gh auth login` (GitHub) or `az login` (Azure DevOps).
- gh-project: `gh auth login -h github.com -s read:project`.
- timesheet: follow [its procedure](home/mods/timesheet/INSTALL.md) (the Atimeus connector in Claude).
- calendar-day: allow access to Calendar when macOS asks; without macOS Calendar or classic Outlook, give an
  [iCal address](docs/calendar-day.md#getting-an-ical-address).
- session-bar: restart the open Claude Code sessions. If the installer reported that the plugin failed:
  `claude plugin marketplace add <clone>/claude-plugins` (on Windows with `/`:
  `C:/Users/<name>/herdr-setup/claude-plugins`), then `claude plugin install session-bar@herdr-setup`. Windows:
  uninstall `session-bar@herdr-mods` if present ([why](README.md#troubleshooting)).
- `~/.local/bin` in the PATH if the installer said so (macOS, Linux); a new terminal on Windows.

## Updates

Herdr offers them by itself ([Updates](README.md#updates)). By hand: `<configure> --check`, then `<configure> --update`,
which keeps the installed mods and the answers given.
