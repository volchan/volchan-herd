# Volchan's Herd window

[Français](volchan-herd.fr.md)

The Volchan's Herd window is the home of the setup. A sidebar splits it into eight sections: **Overview** (what is
left to do, then the setup's health), **Mods** (the optional mods and their install), **Agents**, **Rules by folder**
(which browser opens links and which Claude Code account an agent starts on, by folder), **Appearance** (wallpaper and
islands opacity), **Updates** (new versions of the setup), **Commands** (the setup's commands and their keys) and
**General** (language, machines, setup folder, backup and uninstall). Revive's settings open from its row in Mods.

## Main gestures

| Gesture | Result |
|---|---|
| Package button at the bottom of the rail | open the window |
| A line of **Overview** | go to its section |
| **Wallpaper** in the command palette | Appearance |
| **⌘F** (**Ctrl+F** on Windows and Linux) in Commands | search a command or a key |

## Welcome

At the first Herdr launch after a first install, the window opens once by itself, on a single 720-wide screen: the
setup's only spontaneous window. Its header says **Base installed, already active**. **Already done** lists the islands
layout, theme and font, the agents the installer found and applied (Claude Code as the main one when it is there;
**Change** opens [Agents](#agents) in the full window) and the backup of the config from before. **Mods offered for
this Mac** (this PC, this machine) shows the optional mods not installed yet in two columns, each with what it brings,
and a second line only when a requirement is missing ("devpod absent from this Mac") or something is left to do
("gh found, not signed in: to connect after the install", "macOS will ask for access"); the recommended ones are checked
(File tree, Git graph, Machine stats, Claude Code session bar, Pull requests, Automatic titles, Revive, and Today's
calendar on a Mac or on a PC with classic Outlook), those whose requirements are missing can't be. Above them, one
**Same selection as build-box** button per remote machine Herdr knows whose setup lists its mods (setup.json `mods`,
read over SSH) checks that machine's mods instead, those this system runs and has what they need for; a check mark
shows on the button while the selection is the same.
**Install N mods** starts the install and opens the full window on
[Mods](#mods), which follows it; **Later** and **Esc** just close. It is marked as seen as soon as it shows
(setup.json `welcomed`), so it never comes back by itself; running the installer again before that changes nothing.
[General](#general) opens it again (**Welcome** > **Open**). With every mod installed, it says **Every mod offered here
is installed**, with a single **Close** button.

![The welcome after a first install](https://raw.githubusercontent.com/volchan/volchan-herd/main/docs/images/volchan-herd-welcome.png)

![The welcome on a second machine, with build-box's selection](https://raw.githubusercontent.com/volchan/volchan-herd/main/docs/images/volchan-herd-welcome-like.png)

## Where to find it

- **Rail button**: the package icon at the bottom of the rail, labelled **Volchan's Herd**, below Containers and
  Revive (see [the rail foot](islands.md#rail-foot)). The icon turns the accent colour, with a small mark, while something
  is left: agents not chosen yet, a setting to do (GitHub not connected, calendars, Revive incomplete…), or new
  optional mods (added by a version and not shown in [Mods](#mods) yet; an unchecked mod never counts). When a new
  version of the setup is out, the mark becomes a number pill and the button opens the window on [Updates](#updates).
  Agents and mods are read from the setup's files, so the mark shows even if the window was never opened.
- **Notification**: when a new setup version is published, **Volchan's Herd update** / "Version {latest} available
  (installed: {current})" shows for 15 seconds; **Open** opens [Updates](#updates).

  ![The rail button with its count pill, and the update notification](https://raw.githubusercontent.com/volchan/volchan-herd/main/docs/images/volchan-herd-update-badge.png)
- **Command palette**: **Volchan's Herd** opens the window, and **Volchan's Herd: Mods**, **: Agents**, **: Rules by
  folder**, **: Updates**, **: Commands** and **: General** open it straight on that section. **Wallpaper** opens its
  [Appearance section](wallpaper.md), **Revive settings** its [Revive section](#revive).
- **From Revive**: **M** or the settings button of the [Revive](revive.md) window opens it on its Revive section.
- **From a space**: **Browser…** and **Claude account…** in the [space menu](islands.md#right-click-menus) open it on
  [Rules by folder](#rules-by-folder).
- **By itself**, only at launch: once on its [welcome](#welcome), and when
  an install started from this window is still running after a reload (it opens on Mods, to follow the install to the
  end). Otherwise it doesn't open by itself, after an install, at launch or when a space opens on a remote machine:
  the mark on the rail button says when something is left. An install that wrote no progress for 15 minutes counts as interrupted and doesn't reopen it.

It opens as a window of 960 x 720 (smaller when the app window is) over the dimmed app, on **Overview** unless
opened for a given section. Close it with **Esc**, the **x** button, or a click on the dimmed area around it. **Esc**
first closes what is open inside: a list, a text field, the folder explorer or a confirmation. During an
update, the window stays [open until the end](#updates). Opened from Revive, it takes the same size.

## Requirements

- The setup, installed with its installer (the window reads the clone of the setup repository and runs
  `setup/configure.py` with Python 3: `python3`, or `python` on Windows).
- macOS, Linux or Windows. Labels say "this Mac" on macOS, "this PC" on Windows and "this machine" on Linux.
- The GitHub row needs `gh`; the sensors row needs the Machine stats mod. Uninstall puts back the backup made at the
  first install when there is one.

## Features

### Sidebar

- At the top, the name **Volchan's Herd** and the installed setup version.
- **↑** / **↓** move from section to section, and **Enter** runs the main button at the bottom right. In a text field,
  both stay the field's. A removal or a going back is confirmed with a
  click, never with **Enter**.
- One entry per section, with its state on the right:
  - a number in an accent pill: **Overview** counts the things to do, **Mods** the new optional mods, **Updates** a
    new version;
  - an accent dot: something to do in that section (agents to choose, a rule whose browser is missing or whose account
    isn't signed in);
  - a state mark: green when set (agents chosen), amber when no agent was found or an update waits for a merge, red
    when an install failed or the setup folder is missing (on **General**), the working mark while mods install or an
    update runs.
- The eight entries are always there; Revive's settings open from its row in [Mods](#mods) and keep **Mods**
  highlighted.
- While mods install, a small card at the bottom follows it from any section: **Installing…** and the mod being
  downloaded (or **Copying the mods and setting them up…**), then **N mods installed** or **Install failed**. The
  count of downloads is in the Mods footer. A click on the card leads to **Mods**.
- When the window is narrower than 760 px, the sidebar keeps only the icons (the names show as tooltips, the states
  as small dots).
- The language is chosen in [General](#general).

### Header

Each section has the section's name, a one-line status under it coloured by state (for Overview: **Reading the
setup…**, **Base installed. N things to do**, **Base installed. No agent found** in amber, **Base installed. Choose
the optional mods**, **Setup done, already active** in green, or the install's state), and **x** to close.

### Overview

![Overview with one thing left to do](https://raw.githubusercontent.com/volchan/volchan-herd/main/docs/images/volchan-herd-overview.png)

- **TO DO**: one card per thing left, each with one button that leads to it:
  - **Choose the agents on this Mac** (or **on this PC**, **on this machine**), "N found. The setup configures the checked ones":
    **Choose** opens [Agents](#agents);
  - the connections left: **Connect GitHub**, **Choose calendars**, **Install sensors** (optional): see
    [Connections](#connections) below;
  - **Revive** while its setup is incomplete ("Incomplete: Codex hooks missing"): **Complete** opens Revive's settings;
  - **N new mods**, "Added by the last version. Nothing installs without a check": **See the mods** opens
    [Mods](#mods), which marks them as seen.
- When nothing is left: a green card **Everything is in place**, "Nothing left to do. Settings change at any time, in
  the sections on the left".
- **SETUP HEALTH**: four lines; a click on one with a chevron opens its section:
  - **Version**: the installed version, then "{version} available" in the accent colour or **Up to date** in green;
    opens [Updates](#updates);
  - **Agents**: the agents chosen ("Claude Code (main), Codex"), **To choose**, or **No agent found** in amber;
  - **Connections**: GitHub and calendars ("GitHub connected · 2 calendars active"), or **Nothing to connect**;
  - **Revive**: its state ("Ready · 3 agents · zsh · after-reboot message on"), amber while incomplete; opens Revive's
    settings, or [Mods](#mods) when Revive isn't installed.

<a id="connections"></a>
#### Connections

The connections the installed mods need show as TO DO cards while they are left, and as the **Connections** health line
once done. A card added by a newly installed mod carries a **new** chip; optional ones carry **Optional**.

| Card | Shown when | Button | Done state |
|------|------------|--------|------------|
| **Connect GitHub** | `gh` is installed and Pull requests or GitHub project is installed, but `gh` is not signed in | **Connect**: closes the window and opens a terminal at the bottom running `gh auth login` | **GitHub connected** |
| **Choose calendars** | Today's calendar is installed | **Choose**: opens the calendar settings window | **N calendars active** |
| **Install sensors** (optional) | Machine stats is installed and the temperature/fan tools are missing (`macmon` and iSMC on macOS, `sensors` on Linux, LibreHardwareMonitor on Windows) | **Install**: asks for the administrator password | If declined in Machine stats: no card |

### Mods

![The Mods section: installed mods as rows, then the available ones](https://raw.githubusercontent.com/volchan/volchan-herd/main/docs/images/volchan-herd-optional-mods.png)

![The Installed card: GitHub mods to connect first, a removal asked in its row](https://raw.githubusercontent.com/volchan/volchan-herd/main/docs/images/volchan-herd-mod-settings.png)

- **Reading installed mods…** until the check answers. Under the title, the state: "12 installed, 2 to set" while
  something needs doing.
- If that check fails: a red card **Reading the setup failed**, "Try again; if it goes on, run herdr-app status", with
  **Retry**. If a list was already read, it stays, under an amber **Reading the mods failed: the last list read is
  shown**, with **Retry**.
- **INSTALLED**: one row per installed mod, the ones with something to do first. Each row has its icon, its name
  (hovering it shows its ID and where it comes from) and a state line from the mod ("This machine: 11 of 12 metrics
  on · reading every 2 s", "GitHub connected", or its description). A to-do line is in the accent colour and comes
  with its action: **Connect** (GitHub not connected), **Allow access** (access to Calendar refused) or **Settings**.
  - **Settings**, for the mods that have their own window (**Machine stats**, **Today's calendar**, **Atiméüs
    timesheet**): it opens that window directly, even when the layout hides the mod's block; its header has a
    **Volchan's Herd** link that comes back here. **Revive**'s opens [Revive settings](#revive).
  - **Remove**, on every installed mod: confirmed in the row ("Remove Git graph?", "Its settings and data are kept:
    installing it again brings them back") with **Cancel** and **Remove**. The removal takes the mod's folder, files and
    layout block out after a dated backup; its data and settings stay, so a reinstall finds them. While it runs, the
    row says so and the footer reads "Removing Git graph…"; then "Git graph removed". If it fails, a card says "The mod
    is still installed". Remove is greyed out on the publishing machine (the setup's mods live in that folder).
- **AVAILABLE**: one row per optional mod not yet installed, limited to mods that run on this system. Each row has:
  - an **Install** checkbox (unchecked to begin with: nothing installs without a check), its name, a **new** chip for a
    mod added by a version and not shown before, and what it brings. Hovering the name shows its ID and where it comes
    from: "{id} · downloaded from {repo}, with the setup's changes" for external mods, "{id} · a mod of the setup"
    otherwise;
  - its requirement line, computed on this machine (never from the catalogue's text) and naming it: what was found
    ("gh found, signed in to GitHub", "devpod found", **Nothing to install**), what is set after the install
    ("gh found, not signed in: to connect after the install"; Today's calendar: "macOS Calendar · macOS will ask for
    access", "Classic Outlook, found on this PC", or "To set afterwards: an iCal address…"), or what is missing, dimmed
    ("devpod absent from this Mac", "Neither gh nor az on this machine"). A missing tool adds this system's install
    command with **Copy** (`brew install gh`, `winget install GitHub.cli`), or **How to install {tool}** on Linux, and
    **Refresh**. Never in red.
- Under the list: "Each mod can be removed later; its settings are kept". Unchecked mods stay in the list and count
  nowhere: a mod can be installed at any time. Showing the list marks the new ones as seen (`configure.py --later`), so
  the rail and the sidebar stop counting them; their **new** chip stays until the window closes.
- When a prerequisite is missing, the checkbox is greyed out (tooltip: the requirement line). While an install or a
  removal runs, every checkbox is locked (tooltip **An install is running**).
- **Every optional mod is installed** when nothing is left.
- At the end, a quiet line that is always there says who updates what: the setup only updates the mods it provides, and a
  mod added by hand is updated by hand. It can also be proposed for the setup: **Propose a mod** opens the
  [contribution guide](https://github.com/volchan/volchan-herd/blob/main/CONTRIBUTING.md#propose-an-external-mod) on GitHub.
- Footer, while at least one mod is checked: "N checked" and **Install N mods**.

![The end of the Mods section: the line about updates and Propose a mod](https://raw.githubusercontent.com/volchan/volchan-herd/main/docs/images/volchan-herd-mods-propose.png)

#### Install progress

Clicking **Install N mods** puts an **INSTALLING** list at the top of the section, one row per mod, in the order they
are handled: mods that come with the setup first, then each download, then the copy. Nothing restarts; each mod is
active as soon as it is installed, and the other sections stay open meanwhile (the sidebar card follows the install).
The checkboxes come back once the install ends.

![Installing three mods](https://raw.githubusercontent.com/volchan/volchan-herd/main/docs/images/volchan-herd-install.png)

- Row states: **Queued**, **Waiting for the download**, **Downloading from {repo}…**, **Downloaded, waiting for the
  install**, **Comes with the setup, ready**, **Installing {mod}…**, then **Downloaded from {repo}, setup changes
  applied. Already active** or **Setup mod, installed. Already active**.
- The footer says what is happening: **Preparing…**, **Preparing the base mods…**, **Download 2 of
  3: {name}…**, **Copying the mods and setting them up…**.
- When everything is done, the footer reads **Every chosen mod is installed and already active**. The
  list clears when another section is opened; the new mods' settings show in Overview (and in their own section).
- After an install that added [Today's calendar](calendar-day.md), one window may follow, once: with nothing to show
  (no source on Linux or a PC without classic Outlook, or macOS access refused), Volchan's Herd closes and the
  calendar's settings open (see its first run). On a Mac the footer says **macOS asks for access to Calendar** while
  macOS's question is up. Every other mod's settings stay rows in Overview.
- A failed mod shows **Failed, nothing was applied** with a **Retry** button, and a card that explains:
  - a download that failed: "{mod} wasn't downloaded. {repo} didn't answer. Nothing was applied for this mod, the N
    others are installed.";
  - another error: "{mod} wasn't installed", the error, and "Nothing was applied for this mod."
- An install with no progress for 15 minutes (machine asleep, process stopped) is shown as
  **Install interrupted (machine asleep or process stopped). Nothing is lost: start the install again.**

Agents checked but not yet applied are saved together with the mods.

<a id="revive"></a>
### Revive settings

The settings of [Revive](revive.md), opened from **Settings** on its row in [Mods](#mods), the **Revive settings**
palette entry, or **M** in the Revive window. They are not in the sidebar; **Mods** stays highlighted. **Esc** closes the window (in a text field, **Esc** first leaves the field). The header says
**Ready, already active** or **Incomplete**, with Revive's version. Without Revive installed (opened from the palette),
the section holds one quiet line, **Revive isn't installed**, with **See the mods**, which opens [Mods](#mods).

![The Revive section](https://raw.githubusercontent.com/volchan/volchan-herd/main/docs/images/volchan-herd-revive.png)

- **AGENTS AND SHELL**: each agent Revive found, with **Hooks in place**, **Extension in place** or **Plugin in place**
  (in amber when missing), the shells with **Startup block in place**, and "A session is remembered from its first
  message". While something is missing, the card is highlighted and **Install** sets it up ("Sets up what is missing,
  no Herdr restart"); the result shows under it.
- **AFTER A REBOOT**: **Send a message after a reboot** (a switch) and its text: the first message of the sessions
  resumed after the machine reboots (Claude Code, Codex, Cursor, Antigravity CLI).
- **BEFORE A REBOOT**: the text typed into every running agent by **Warn the agents**, sent from the Revive window.
- Texts are saved as they are typed; **Reset to default** appears once a text differs from Revive's. A text that can't
  be saved shows **Message not saved** and is tried again at the next keystroke.
- Closing the window (**Esc**, **x** or a click on the dimmed area) first saves a text still being typed;
  if that save fails, the window stays open on this section with **Message not saved**. Going to another section
  doesn't stop a save under way.

### Agents

![The Agents section on a first install](https://raw.githubusercontent.com/volchan/volchan-herd/main/docs/images/volchan-herd-agents.png)

The coding agents found on this machine (Claude Code, Codex, Pi, oh-my-pi, Cursor, Gemini, Copilot, OpenCode), and
which ones the setup works with.

- **Looking for agents…** with two placeholder rows while the search runs.
- **One agent found**: "{agent} found. The setup configures it".
- **Several found**: **Agents on this Mac** (or **on this PC**, **on this machine**), "N found. The setup configures the checked
  ones". Each row has a checkbox, the agent's icon and name, and what the setup brings for it, for example
  Claude Code: "Session bar, pages open here, Revive"; Codex: "Revive. Pages: link to click".
  - With two or more checked, a line under the list: **For single-agent tasks:** and a list of the checked agents.
    The main agent is the one used for actions that take only one, like resolving a conflict in
    [Updates](#updates).
  - **Apply** shows only when the choice differs from the one applied. When nothing is checked, it is disabled, with
    the tooltip **Check at least one agent**. After **Change** with nothing changed, **Cancel** goes back.
- **Claude Code's line**: under Claude Code's row, one line on its accounts here and one button; accounts, rules and
  the setup's settings per account live in [Rules by folder](#rules-by-folder).
  - "2 Claude Code accounts · Acme by default, 2 folder rules" (or "1 account: Acme"), **Manage** opens Rules by
    folder.
  - Several accounts and no rule: "Every agent starts on Acme", **Give a folder an account** opens Rules by folder
    on a new folder.
  - Another tool picks the account by folder: "direnv already picks the account in 2 folders", **Manage**.
  - A rule on an account not signed in: amber, "1 rule points to an account not signed in", **Sign in**.
- **Show other agents** / **Hide agents not installed** toggles the list of agents the setup knows but that are not
  installed here (dimmed, **Not installed**), plus how many other agents Herdr knows without setup settings.
- **No agent**: an amber card **No coding agent on this Mac**: Herdr works without one, but Revive and resolving
  mod conflicts need one. **Refresh** searches again once an agent is installed.
- **After applying**: a check mark, "{agent} set up" or "N agents set up", the list (the main one marked
  "(main)") and **Applied, already active**. **Change** reopens the choice. Under it, one line per agent the setup
  cannot fully support, for example "Codex: no session bar; pages don't open by themselves, the link stays
  clickable". Claude Code's line follows when Claude Code is among them.
- If applying fails: **Agents not applied:** followed by the error.

The agents already chosen and still installed are checked; if none, every installed one is.

<a id="browsers"></a>
<a id="claude-accounts"></a>
### Rules by folder

![Rules by folder: the defaults, the folders with a rule and a missing browser](https://raw.githubusercontent.com/volchan/volchan-herd/main/docs/images/volchan-herd-rules.png)

One table for everything chosen by folder: the browser that opens Herdr's links and the Claude Code account an agent
starts on (see [Account by folder](claude-accounts.md#account-by-folder)). It replaces the former **Browsers** and **Claude
accounts** sections; their rules are read from the same files, so nothing has to be set again. Each rule shows on the
machine that keeps it (outside the setup's folder), and a bar at the top switches between this Mac (or this PC) and
Herdr's remote machines that have Claude Code (macOS and Linux; a machine without `sh` says so):

- **Browser rules** live on the machine that shows Herdr (`~/.local/state/herdr/browsers.json`): a link from a remote
  space's terminal opens on this Mac, in the browser picked for that machine and folder. They all show on **This Mac**,
  remote folders included. A remote machine's own browser rules only apply in front of it and are not shown.
- **Browser rules need Node.js** (`node`) on the machine that shows Herdr: without it the section says so, and every
  link opens in the system's browser.
- **Claude Code account rules** live on the machine where Claude Code runs (its `claude-accounts.json`): this Mac's on
  **This Mac**, a remote machine's on its tab. Editing them there writes that machine's file.

- **Default on this Mac**: the **Browser** (**System browser**, the system's choice, or one of the browsers found on
  this machine with each of its profiles: Chromium family, Firefox; the circular arrows look for them again after
  installing one) and the **Claude Code account** that starts every agent no rule covers (shown where Claude Code is
  installed). On a remote machine, only its account shows: links are opened by the Mac or PC that runs Herdr.
- **Browser for links opened on this Mac** (This Mac): one row per folder, with its browser (and the links it covers
  when not all: **Claude links**, **Plannotator**, **Forwarded ports**) and its account, **default** where the folder
  has none. A remote folder's row names its machine first (`build-box › ~/code`) and has no account: that machine's
  accounts are on its tab. The pencil edits the row, the bin removes it. Subfolders are included; the deepest folder
  wins, then the machine's default.
- **Folders with a rule** (a remote machine's tab): one row per folder with its **Claude Code account**, no browser.
  Under the table, a quiet line says "Links from build-box open on this Mac. Their browser is chosen under This Mac",
  with a link to that tab.
  - **Missing browser**: a rule's browser no longer installed is struck through, and a red card says "{browser} is no
    longer installed on this Mac", with **Choose another**; meanwhile its links follow the rule above, else the
    default. The header says "1 rule points to a missing browser" and the sidebar entry gets a dot.
  - **Account not signed in**: amber card "{account} isn't signed in on {machine}", "Agents started in {folder} will
    ask to sign in first", with **Sign in**.
- **Test a folder** (the field with the flask, under the table, once the tab has a rule): a folder gives the browser and the account it gets,
  and why ("No rule and no default: the system browser · From the rule ~/code/docs-site"); the row that wins is
  highlighted. On This Mac, a choice of machine next to the field (the machines a browser rule names) tries a remote
  folder: it gives the browser its links open in. On a remote machine's tab, it gives the account. Past 4 machines,
  the tabs and the machine choices become a list.
- **The folder of a link**: the folder of the program that opens it (Claude Code, Plannotator), else the active space's
  folder (forwarded ports, mods). A link opened on a remote machine carries that machine's folder. Links clicked in a
  terminal are out of reach: Herdr opens them in the system browser. Account rules apply when an agent starts:
  running agents keep their account.

#### Add a folder

![A new folder filled in from a space's menu](https://raw.githubusercontent.com/volchan/volchan-herd/main/docs/images/volchan-herd-rules-add.png)

**Add a folder** (footer) or a row's pencil opens one form above the table, with the fields of the tab it opens on:

- **Folder**: typed (`~` is the home of the folder's machine) or picked with **Browse…**; **Subfolders included**
  under it.
- **Machine the folder is on** (This Mac): this Mac or one of Herdr's remote machines, for a browser rule on a remote
  folder.
- **Browser** (This Mac): **default** or a browser and profile, then the links it covers: **All links**, **Claude
  links**, **Plannotator** or **Forwarded ports**.
- **Claude Code account**: **default**, an account of the tab's machine, or a new one (where Claude Code is installed).
  On This Mac it shows only for a folder on this Mac, so a row never mixes this Mac's browser with a remote account; on
  a remote machine's tab, the form has only the folder and the account.
- **Add the folder** (or **Save** when editing) writes each part to its own file, plus the shell files the account rules need
  (see [Account by folder](claude-accounts.md#account-by-folder)) and the setup's settings for an account that lacks them (`--claude-on`; on a remote machine without
  the setup, a line says so). On Windows, a line names a PowerShell that blocks scripts, where the account rules don't
  apply, and the command that allows them. A cell set back to **default** removes its rule. With both cells on default, the button
  stays disabled ("Choose a browser or an account"). A folder that doesn't exist on that machine is refused.
  **Cancel** leaves everything as it was.
- **From a space**: **Browser…** and **Claude account…** in the [space menu](islands.md#right-click-menus) open this
  form filled in from the space's folder, machine and name (on the folder's row when it has one). **Browser…** opens it
  on This Mac, a remote space's machine chosen as the folder's machine; **Claude account…** on the space's machine tab.

![A remote machine's tab: its Claude Code account rules only](https://raw.githubusercontent.com/volchan/volchan-herd/main/docs/images/volchan-herd-rules-remote.png)

**Browse…** unfolds a folder explorer under the field, on the folder's machine (this Mac or a remote machine, Windows
included): the path in clickable steps (`build-box › ~ › code`), the folders of the spaces open on that machine as
shortcuts, then the subfolders (a click enters one, `..` goes up; **Show hidden** adds the hidden ones). It starts at the
folder already typed, else the home. **Use ~/code/infra** fills the field and folds it, **Close** folds it. Keyboard:
↑/↓ select a folder, Enter enters it, Backspace goes up, Esc folds the explorer. A machine that can't be reached says
so in the explorer, and the field stays free to type.

![The folder explorer on a remote machine](https://raw.githubusercontent.com/volchan/volchan-herd/main/docs/images/volchan-herd-rules-browse.png)

#### Claude Code accounts

Under the table, where Claude Code is installed:

- **Accounts on {machine}**: one row per Claude Code config folder, with its organisation, its folder, **Default** on
  the one that starts every agent no rule covers, **Make default** on the others, and **Signed in** or **Sign in** (a
  terminal opens Claude Code's sign-in; on a remote machine it opens in a space on that machine, so one must be open).
  **Sign in to another account** asks for a name, creates `~/.claude-<name>` and opens the sign-in. **Refresh**
  reads the accounts again.
  - **Setup settings** (this Mac, when Claude Code is among the agents): a switch per account, on by default, puts the
    setup's Claude Code settings in it or takes them out (configure.py `--claude-accounts`; setup.json
    `claude_accounts_off` keeps the ones left out, and an account found later gets them). An account a rule uses keeps
    them: its switch is locked, with the tooltip "Used by the rule ~/code/acme".
- **Already in place**: when something else already picks the account on that machine, one row per tool found, with
  the files it was found in: direnv or mise ("direnv already picks the account in 2 folders"), a hook in a shell
  profile, a tool such as claudenv, the Claude Accounts mod, aliases that pick an account by command, an account
  swapper (cswap, caam…: amber, it changes who is signed in to one config folder for every folder) or a
  `CLAUDE_CONFIG_DIR` exported for every shell (amber, it wins over the rules in terminals). They keep working. A tool
  that acts only in a terminal shell gets an amber line: agents Herdr starts itself (new agent, Revive) skip the shell
  and start on the default account in those folders. **Copy its N folders into the rules** adds its folders as rules
  (its files stay); the button goes once they are all in.

  ![Rules by folder: direnv already picks the account](https://raw.githubusercontent.com/volchan/volchan-herd/main/docs/images/volchan-herd-claude-accounts-in-place.png)

### Appearance

The wallpaper and the islands opacity: see [Wallpaper](wallpaper.md).

### Updates

![A new version: the channel followed, what changes, a mod new with this version, the files changed here and all the versions](https://raw.githubusercontent.com/volchan/volchan-herd/main/docs/images/volchan-herd-updates.png)

New versions of the setup, read like a release note. They bring the setup's own mods and the external mods it ships,
each merged with the setup's changes: nothing else updates them. Each copy checks the setup repository every
10 minutes (2 minutes after a failed check); opening the section checks again.

- **Version {latest} is available**, with the jump "{current} → {latest}".
- **Channel**: the versions this install receives, **Stable** (the default), **Release candidate**, **Beta** or
  **Alpha**, each with what it brings ([channels](install.md#channels)). Choosing one looks for updates again at once. A
  channel with nothing newer than the steadier ones can't be chosen (**No version for now**); one already followed stays
  followed. When the newest version of the channel chosen is older than the installed one, a card offers **Go back to
  {version}** or **Keep {current} until the next one**: nothing goes back by itself. When it is too old to go back to, a
  line says so. If it fails, a red card **Channel not changed** gives the error and the channel stays as it was. A Herdr
  that follows a clone (`--dev`) says so instead, with nothing to choose. The command does the same:
  `python3 setup/configure.py --channel beta`.
- **What changes**: the notes of every version in between, in the setup's language. A note that starts with an area
  ("Docker: …") shows the area as a small label.
- **New with this version**: the optional mods the new version brings, each with what it does and a checkbox. The
  recommended ones are checked: they are **installed with the update**. An unchecked one stays offered in
  [Mods](#mods).
- A line under them: "1 file of the setup was changed on this Mac: it is kept and merged with the new version" (setup
  files edited here, external mods included).
- Footer: "Backup first, nothing restarts" and **Update to {latest}**.
- **Updating…** ("Backup, then apply. Nothing restarts"): **Esc**, **x** and a click beside the window do
  nothing, and another window opens over it. After 10 minutes without an end, it closes as usual. Once Herdr is
  restarted, the window opened again still shows the update under way, and can be closed.
- Then **{version}, applied**: "Applied, already active, without restarting Herdr. Backup kept", the mods **Added by this
  version** and the files changed here that were kept and merged.
- **Up to date**: the version and "Checked 5 min ago", with **Check again**.
- The notes stay readable after the update: **What changed** right after it (every version it went through), then
  **Version {version} notes** whenever the section opens.
- **All versions** lists those of the followed [channel](install.md#channels), newest first, 10 more per click (the last
  100). The installed one is marked, and stays there whatever the channel. A click on one unfolds its notes and its
  button, **Update to {version}** or [**Go back to {version}**](#going-back-to-a-version). Without the network, or with
  an older setup folder, **Earlier versions** lists the notes kept on this machine, with no button (before an update,
  under the line **Installed version notes**). Notes are in the setup's language, in English when the French ones are
  missing.

  ![Up to date: the installed version's notes, then all the versions, one unfolded with its button, two too old to go back to](https://raw.githubusercontent.com/volchan/volchan-herd/main/docs/images/volchan-herd-updates-history.png)

- **The setup can't be checked**: a red card with the error and **Check again**. A failed update shows **Failed,
  nothing was applied**, the error and **Retry**: the installed version [stays as it was](install.md#when-an-update-fails).
  When it could not be put back, the header says so, and **Retry** does it first. When another program holds `setup.json`,
  this isn't known: the header says that the installed version may not be whole.
- **The installation of {version} didn't finish**: an amber card, shown once, after the machine stopped during an update or a
  going back and the next command undid it. It names the installed version and, when files were changed meanwhile, the folder
  of their copies.
- On the machine that publishes the setup: "This machine publishes the setup: it always runs the published version".
- When Herdr is newer than the version the setup was tested with, one dim line at the bottom of the section says so,
  with both versions. Nothing is blocked.

#### Going back to a version

**Go back to {version}**, in an unfolded row or under the channel, first asks for a confirmation:

![The confirmation, in the row of the version: a backup, what may be lost, the mod taken out, Cancel and Go back](https://raw.githubusercontent.com/volchan/volchan-herd/main/docs/images/volchan-herd-updates-back.png)

- It says that a backup is made first, that recent settings may be lost, and that the fixes made since then go away,
  security fixes included. It names the optional mods that the older version doesn't have: they are taken out, their
  settings kept. If the version can't be checked, the card says so and nothing is installed.
- **Too old to go back to**: the versions before `1.0.0-beta.3` can't read what a newer one wrote. Their notes stay
  readable, without a button.
- Afterwards the version left is still offered in **All versions**, with no count on the button nor notification. Both
  come back once the channel's newest version is another one.
- If it fails, **Going back to {version} failed** gives the error, with **Retry** and **Copy the error**, as a failed
  update does.
- The same [from a terminal](install.md#going-back-to-a-version): `python3 setup/configure.py --update --to 1.2.0`.

#### Local conflicts

When the files changed here and the new version, or the older one gone back to, touch the same lines:

![A file changed here conflicts: Update waits for the merge](https://raw.githubusercontent.com/volchan/volchan-herd/main/docs/images/volchan-herd-updates-conflict.png)

- An amber card comes first: "1 file changed here conflicts with version {version}". Nothing was changed. The files to
  merge are listed, with **Resolve with {agent}** (the main agent chosen in [Agents](#agents)). **Update** or **Go
  back** is disabled ("Merge the file changed here first"); the header says "1 conflict to merge first" and the sidebar
  entry gets an amber mark.
- The agent runs in the background, in a terminal of its own: **{agent} is merging N files**, "In the background.
  Updates checks again by itself once {agent} is done.", with **Open the terminal** and **Stop**. When it asks
  something, **{agent} is waiting for an answer**: its question waits in its terminal.
- When it is done: a green card **Merge ready**, the agent's summary, and **Update to {latest}** takes the merge. If a
  file is still in conflict, the amber card comes back.
- When going back, **Keep {current} until the next one** gives it up, with its merge.

### Commands

![The Commands section: the setup's commands, by group, with their keys](https://raw.githubusercontent.com/volchan/volchan-herd/main/docs/images/volchan-herd-commands.png)

Read only: the commands the installed mods add to the palette, under **Agents**, **Open** and **Settings**, then Herdr's
commands of every day under **Everyday**. A row has the command's name and what it does, its mod, and the keys Herdr
applies on this computer (also for the spaces of a remote machine), or **none**. The keys are written as the system
writes them: `⌥⌘J` on a Mac, `Ctrl+Alt+J` on Windows and Linux.

- The keys are compared with the setup's own `keys.json`:
  - **Changed here**: a key that is not the default one; the default shows in the tooltip.
  - **Not in keys.json**: a default key is gone and nothing replaces it. A card at the top gives the line to add, with
    **Copy the line**. When another command already has the key, it names that command and copies the command alone.
    A key set to `terminal` is a choice and counts as neither.
- When `keys.json` is invalid, Herdr keeps the last valid version until it restarts, then has no shortcuts. An amber card
  says why, with **Copy the error**. Opened in that state, the page shows no keys.
- The search finds a command by its name in either language, its palette title and words, or its keys. **⌘F**
  (**Ctrl+F**) enters it; **Esc** empties it, then leaves it.
- A command that needs the rail or a block of the side columns says so while it isn't shown: **Needs the rail shown**,
  **Needs the Calendar block shown**.
- **Herdr's keys** lists every shortcut of Herdr; **Open keys.json** opens the file. See
  [Changing a shortcut](shortcuts.md#changing-a-shortcut).

<a id="machines"></a>
<a id="backup"></a>
### General

![General: language, what the spaces rail puts forward, machines and welcome, with the setup folder reported missing](https://raw.githubusercontent.com/volchan/volchan-herd/main/docs/images/volchan-herd-general.png)

- **Language**: **Français** or **English**. Every setup mod redraws in that language immediately, and the choice is
  kept for updates. Some labels from the external mods' original projects exist in English only (each mod's page
  points them out).
- **Spaces rail: put forward**: which agent states the [islands rail](islands.md#what-is-put-forward) takes out of
  folded machines, counts at its edges and reaches with its shortcut. Blocked agents always are; finished agents and
  reviews are switches, off at first. Each state put forward is **Gathered** or **One tile each**. It applies at once,
  on this machine; a save that fails puts the switch back, with **Copy the error**.
- **Machines**, read-only: this Mac (this PC, this machine) with its coding agents, then each of Herdr's remote
  machines (added with **Add a machine**) with the agents installed there ("Claude Code, Codex found", or **No coding
  agent found**). The section asks each machine again when it opens; a machine that doesn't answer keeps its last list
  with an amber **Not answering: last known list**. Agents are found when a space opens on the machine; nothing opens
  by itself. A dim second line says what follows each machine, among the installed mods: **The whole setup** for this
  Mac when there are remotes; for a remote, the blocks that read the machine of the space shown (Stats, Files, Git
  graph, Session bar, Containers, Pull requests, GitHub project, Ports), then what works on this Mac only, whatever the
  space ("Revive, Calendar, DevPod, Timesheet: on this Mac only").
- **Welcome** (on installed copies): **Open** shows the [welcome](#welcome) again. The button is disabled while an
  install runs or while the setup folder is missing.
- **Setup folder**: only when the clone of the setup can't be found, a red card **The setup folder can't be found**
  (see [Troubleshooting](#troubleshooting)). The sidebar entry gets a red mark.
- **Backup and uninstall** (on installed copies):
  - **Config from before the setup**: the backup path (`~/.config/herdr-app.backup-before-volchan-herd`) and **Open
    folder** (Finder, Explorer or the file manager), when the backup exists.
  - **Uninstall Volchan's Herd**, always there: "Puts back the config from before, keeps the current one beside it".
    **Uninstall** opens a confirmation under the row, **Go back to the config from before the setup?**: the old folder
    is put back, then Herdr restarts; the current one is kept next to it in `herdr-app.removed-<date>` (nothing is
    deleted); the setup's Claude Code additions are removed (on Windows, also the core guard's tasks, see [Windows core guard](install.md#windows-core-guard)). Choose **Cancel** or **Uninstall and restart**: the window
    closes, and a terminal tab, **Uninstall**, shows the steps and the result, even after the restart (see
    [Uninstall](../README.md#uninstall)). A refusal is said there too. If that tab can't open, the error shows in red. The
    button is disabled while an install runs or while the setup folder is missing.
  - Without a backup from before: "No backup from before: Herdr starts again from its own settings, the current config
    is kept beside it".

![General with the uninstall confirmation](https://raw.githubusercontent.com/volchan/volchan-herd/main/docs/images/volchan-herd-uninstall.png)

### Footer

The **Esc to close** hint (**does nothing until the install ends** during an update), at the same height in every
section, and the section's main action: **Install N mods** in Mods (then the install's step), **Add a folder** in Rules
by folder, **Update to {latest}** in Updates. The other actions sit in the sections themselves (each Overview card's
button).

## Settings

Everything is set from the window itself. The language and the choices are stored in `~/.config/herdr-app/setup.json`
(`lang`, `agents`, `main_agent`, which a first install fills with the agents found, Claude Code as the main one;
`welcomed`, `false` from a first install until the welcome has shown; `known` and
`later` list the mods already shown). A removed mod's `config.json` waits in `data/removed-mods/` until it is
installed again. The same choices are available from the command line: see the
[README](../README.md#command-line).

## Troubleshooting

- **The sections stay empty / "Reading the setup…" does not go away**: the window needs the clone of the setup
  repository (the folder the setup was installed from) and Python 3. If the clone was moved or deleted, a red card
  **The setup folder can't be found** replaces that line in Mods and shows in General ("Expected in {path}. Without it,
  updates are no longer checked. To put it back:", the `git clone --branch v<installed version> https://github.com/volchan/volchan-herd.git "<path>"`
  command with **Copy**, from the clone's address setup.json keeps as `repo` since this version), Overview gets a **Put the setup folder back** row leading there, and the rail button its
  mark; **Uninstall** is hidden meanwhile (it runs from the clone). Run the command, then reopen the window.
- **"The setup can't be checked"** with "GitHub isn't answering": GitHub or the network did not respond. The check
  runs again by itself 2 minutes later; **Check again** tries at once.
- **"Base installed. No agent found"**: no supported coding agent is on the `PATH`. Install one, then click
  **Refresh** in Agents.
- **An install shows "Install interrupted"**: the machine went to sleep or the process was stopped. Nothing was
  applied for the unfinished mods; choose them again and click **Install N mods**.
- **"{mod} wasn't downloaded"**: the mod's original repository did not answer (network, GitHub). Click **Retry** in a
  moment. Git's own message is under **Technical detail** on the card.
- **An error card says "Revive couldn't…"**: Revive's script failed. The card says what wasn't done; its raw error is
  under **Technical detail**.
- **To send an error to someone**, or paste it in an issue: **Copy the error**, on the error cards of the windows and
  panels, or the small icon at the end of an error of one line. It copies, in English, the window, the message, the
  whole output (200 lines at most), and the versions of Volchan's Herd, Herdr and the system. Nothing is sent. The home
  folder, user names, machines, hosts, IP and e-mail addresses, repositories (all but `volchan/volchan-herd`), open
  spaces and their folders, keys, tokens and passwords are replaced first (`~`, `<user>`, `<machine-1>`, `<space-1>`,
  `<token>`…).
  The number masked then shows, with a warning when the machines' names could not be read, and **See the copied text**,
  on a card, shows it: read it before pasting it, a name the setup doesn't know (a project with no open space, a client,
  an account) stays, and so do the names of branches.
- **Where did Browsers, Claude accounts, Connections, Machines and Backup go?** Browsers and Claude accounts are now
  [Rules by folder](#rules-by-folder), Connections is part of [Overview](#overview), Machines and Backup are in
  [General](#general).
