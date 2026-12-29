# Several Claude Code accounts

[Français](claude-accounts.fr.md)

Claude Code keeps an account in a config folder: `~/.claude` by default, another one when it runs with
`CLAUDE_CONFIG_DIR` set (for example a work account in `~/.claude-work`). The setup finds the accounts of this machine
the same way everywhere:

- `~/.claude`, the default account;
- each `~/.claude-*` folder that holds a `.claude.json`;
- each folder a shell profile sets `CLAUDE_CONFIG_DIR` to: `.zshrc`, `.zprofile`, `.zshenv`, `.bashrc`, `.bash_profile`,
  `.profile`, fish's `config.fish` and the PowerShell profile, a hook that picks the account by folder included;
- each folder named in Herdr's `programs.json` (an agent started as `env CLAUDE_CONFIG_DIR=… claude`);
- each folder used by the rules by folder below.

What the setup does with them:

- The installer adds its Claude Code settings (pages open on the viewing machine, a free port for each Plannotator
  review, the session-bar plugin) to every account, and uninstalling removes them from every account. When Plannotator
  is installed, it also adds one line to the account's `CLAUDE.md`, so agents read a review's address instead of
  assuming a port: "Never pick or assume a Plannotator port: read the review's URL (`url`) in
  `~/.plannotator/sessions/<pid>.json`." A line that already mentions `~/.plannotator/sessions` or `PLANNOTATOR_PORT`,
  edited or not, is left as it is and nothing is added. In the Volchan's Herd window,
  [Rules by folder](volchan-herd.md#claude-code-accounts) gives each account a **Setup settings** switch, on by
  default: off takes the setup's settings out of that account. An account found later gets the settings at the
  next install or update.
- A `settings.json` the installer can't read or write (read-only), or that doesn't hold Claude Code settings, is left as it
  is: one line names it, and the install goes on.
- The [session bar](session-bar.md) names the account a Claude Code session runs under (its organisation) when
  there are several.
- The [timesheet](timesheet.md) lists them in its Agent settings, each with whether it reaches Atiméüs, and calls
  Atiméüs with the one picked.
- Claude Code runs under the default account with `CLAUDE_CONFIG_DIR` unset (on macOS, setting it to `~/.claude` is
  another login), under the others with it set. A session gets whatever its environment holds when `claude` starts: a
  shell profile's export, a tool such as direnv or mise, or the rules by folder below.

## Account by folder

Volchan's Herd's [Rules by folder](volchan-herd.md#rules-by-folder) section gives folders an account: an agent started
below `~/work/acme` runs on `~/.claude-acme`, the other folders on the default account. The deepest folder wins. Rules
are kept per machine, remote machines included (they are written from the Mac or PC that runs Herdr, over its SSH
link), in `~/.local/state/herdr/claude-accounts.json`.

- They apply wherever `claude` starts: Herdr's new agent and Revive, a terminal and an editor's terminal. The section
  writes `claude-accounts.sh` (and `claude-accounts.ps1` on Windows) next to the rules, and one line at the top of
  `.zshenv`, `.bashrc` (when bash is used), the first of `.bash_profile` / `.bash_login` / `.profile`, and the
  PowerShell profiles loads it. The line ends with `# herdr claude accounts`; uninstalling removes it.
- On Windows, the line goes into the profile of Windows PowerShell and of PowerShell 7, each when it is installed and its
  execution policy runs local scripts. Windows PowerShell blocks them by default: its profile is then left alone, and the
  section says so. `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`, run in that PowerShell, allows them; save a rule
  again afterwards. The setup never changes the policy.
- A `CLAUDE_CONFIG_DIR` set from outside (a personal export, direnv, a command run as
  `CLAUDE_CONFIG_DIR=… claude`) wins over the rules.
- A running Claude Code session keeps its account: the shells it starts (status line, hooks, its Bash tool) don't
  follow the folder they run in.
- Another way that already picks the account by folder (direnv, mise, a hook in a shell profile, a tool such as
  claudenv, the Claude Accounts mod) is listed under **Already in place** in
  [Rules by folder](volchan-herd.md#claude-code-accounts) and kept: its folders can be copied into the rules, its files
  are not touched. Account swappers (which change who is signed in to one config folder) are pointed out in amber:
  used with rules, a folder can open on the wrong account.
- An account given to a folder gets the setup's settings (`--claude-on`). fish is not covered.
