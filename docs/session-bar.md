# Claude Code session bar

[Français](session-bar.fr.md)

The session bar is the thin bar at the bottom of the window. On the left it shows the focused terminal's folder, its
git branch and counts, and the agents that need attention. On the right, when the focused terminal runs Claude Code, it
shows the model, the effort, and how much of the context window and of the 5-hour and 7-day quotas are used.

![The session bar on a Claude Code pane: folder, branch, git counts, agent chips, quota forecast, model and meters](https://raw.githubusercontent.com/volchan/volchan-herd/main/docs/images/session-bar-wide.png)

## Main gestures

| Gesture | Result |
|---|---|
| Click the branch | copy it |
| Click **↑** or **↓** | git menu |
| Click the chip of an agent that waits | the [Agents window](agents-window.md), on this agent |
| Click another agent chip | go to its pane |
| Click **+n** | the Agents window, with every agent |
| Click the model or a meter | Claude Code card |

## Where to find it

- At the bottom of the window, under the panes and side columns (see [Islands](islands.md#layout-map)).
- Optional mod, offered when Claude Code is installed: if it was skipped, install it from the
  [Volchan's Herd window](volchan-herd.md) (**Claude Code session bar**).

## Requirements

- git, for the branch and counts.
- Claude Code, for the right side, with the bar's Claude Code plugin. The setup installs its own copy of the plugin,
  `session-bar@herdr-setup`, along with the mod (it replaces the original `session-bar@herdr-mods`, which writes
  to a wrong folder on Windows).
- Remote spaces work too (`sh` on the remote machine).
- macOS, Linux or Windows (Git for Windows' `sh`).

## Settings

None in the bar. The Claude Code plugin has one option: a line under the Claude Code prompt with the same
information, for use outside Herdr. It is off by default.

## Features

### Left side

- **Folder**: the focused pane's folder, with the home folder shown as `~` (full path in the tooltip).
- **Branch** (accent): click to copy it ("Copied"). Tooltip "Tracks origin/main · click to copy". Shows "detached" on a
  detached HEAD.
- **↑ N** (tooltip "N to push") and **↓ N** ("N to pull"): click either to open the git menu.
- **Changed** count (pencil, tooltip "N uncommitted (M untracked) · open Changed") and **conflicts** (red warning,
  "N with conflicts · open Changed"): click to bring the file tree of the Files island to the front.
- **Staged** count and **stash** count, when the bar is wide enough.
- **Agent chips**: up to 3 agents that are not idle (fewer on a narrow bar), the most urgent first (waiting for input,
  then done, then working), each tinted with its state colour and named after its space; extra agents fold into "+n".
  Click an agent that waits to open the [Agents window](agents-window.md) on it, and read what it asks for; click "+n"
  to open the window on its list; click another one to focus its pane. The tooltip gives the whole name, the machine and
  the pane or tab. When "+n" hides agents that wait, it turns red with their icon, its tooltip counts them, and a click
  opens the window on the first of them. The bar itself never answers an agent. Without the Agents window (its
  `agents-window` mod taken out, seen within 30 s), every chip focuses its pane, and hovering over the chips shows a
  card listing every agent.

### Git menu

![The git menu opened from the push and pull counts](https://raw.githubusercontent.com/volchan/volchan-herd/main/docs/images/session-bar-git.png)

From **↑** or **↓**: **Push N commits** (to the upstream), **Pull N commits** (fast-forward only), **Fetch** ("update ↑ ↓
from the remote"). A notification follows: "Pushing…", then "Pushed" with git's last line, or "Pushing failed" with
its error (same for pull and fetch).

### Right side (Claude Code)

Shown only when the focused pane runs Claude Code.

- **Model chip** (accent): for example "Opus 5.5 · high" (the effort when the bar is wide enough); the tooltip gives
  the full model ID and the context window size.
- **Meters**: **ctx** (context window), **5h** and **7d** (the 7-day quota), each with a small bar and a percentage.
  A meter turns amber at 80% and red at 95%. On a narrow bar only ctx is shown.
- **Quota forecast**, left of the account: "7d full around Sat 16:00" when, at the pace since the quota began, it fills
  before its reset, then "7d full until Sun 09:00" once it is used up. One quota at a time: a full one first, else the first
  to fill. Nothing is shown in the first 5% of a quota's time, nor when it would only just fill.
  - The time is rounded, to 10 minutes for 5h and to the hour for 7d: it is the pace so far, not a promise.
  - Once a quota is reset, its meter shows "–" until the next answer brings its new figure.
  - Figures older than 10 minutes are dimmed, as another session may have used the account since. Not a full
    quota: it stays so until its reset.
- **Router chip**: only when the third-party Claude Code plugin cc-model-router is installed: "Router on", "off" or
  "disabled", with a tooltip explaining the state.
- **Account chip**: with several Claude Code accounts on this machine (see
  [Several Claude Code accounts](claude-accounts.md)), the account the session runs under, named
  after its organisation, with the tooltip "Claude account: {name} ({folder})". The plugin writes the session's
  config folder; the chip stays hidden with a single account. With
  [rules by folder](claude-accounts.md#account-by-folder), a session that runs on another account than the one its folder
  now gives (it started before the rule) shows the chip in amber, even with a single account, with the tooltip
  "Started on {account} before the rule. New agents in this folder start on {rule}". A file
  `~/.local/state/herdr-session-bar/<terminal id>.account` that holds a name (written by a custom Claude Code status
  line, for example) wins over the organisation, and is the only source for a terminal on a remote machine.
- Clicking the model, a meter or the router chip opens a card: **CLAUDE CODE**, the model, effort and context size, one row
  per meter, with the time of each quota's reset, and "updated N min ago".

![The Claude Code card: model, effort, context size, and the meters with their reset](https://raw.githubusercontent.com/volchan/volchan-herd/main/docs/images/session-bar-claude.png)

The values come from the Claude Code plugin, which writes them at the start of a session and after each turn. The
setup installs the plugin in every Claude Code account; the effort it falls back on is the one in that account's
`settings.json`. After an update of the setup, a session already open keeps the old plugin, without the reset times nor the
forecast: start it again.

### Sizes

- 900 pixels and wider: every meter, the quota forecast, 3 agent chips.
- 620 to 900: effort, staged and stash counts, 2 agent chips.
- Narrower: the ctx meter only, 1 agent chip.

What doesn't fit whole is left out: an agent folds into "+n", those that wait for input last; a git count is hidden. With
the Agents window, staged and stash are hidden first: they give way to an agent that waits. The quota forecast may fold
the agents that work or are done, never one that waits: without room for both, it is only in the meter's tooltip and the
Claude Code card.

## When a limit stops an agent

The bar only says when the quota comes back. Claude Code itself
[waits for the reset and continues the task](https://code.claude.com/docs/en/interactive-mode#wait-for-a-usage-limit-to-reset),
from version 2.1.234 on, in a session signed in with a claude.ai subscription. Leave the session open and the computer on:
closing Claude Code loses the wait, and after a sleep of more than about 30 minutes across the reset it asks for Enter.
Claude Code still asks for its permissions. After three continuations without a new prompt, it stops: `/rate-limit-options`
starts the wait again.

- **For one agent**: Esc at an empty prompt cancels the wait. `/rate-limit-options` cancels it too, or starts one:
  "Wait here, then continue automatically".
- **For all of an account's agents**: `/config`, "Continue automatically at usage limit" (`autoContinueAtUsageLimit` in
  `settings.json`), on by default. When it is off, Claude Code opens the menu at the limit, and each agent waits only if
  asked.
- **A reset more than 24 hours away**, often that of the 7-day quota: Claude Code doesn't wait by itself. Choose the wait
  in the menu.

## Origin and what the setup changes

The bar comes from [github.com/cybertron288/herdr-mods](https://github.com/cybertron288/herdr-mods)
(`session-bar`). The installer downloads it at a recorded commit and applies the setup's changes:

- **agent chips**: the agents that are working, waiting for input or done, and the way to the Agents window;
- **remote machines**: the git state and Claude Code info of terminals on other machines are shown (previously,
  nothing was);
- lighter polling, and none while the window is hidden;
- the setup's look: monospace text, pill counters, the full `~/…` folder, model and effort in one chip;
- an account chip, and the forecast and reset of each quota (see [Right side](#right-side-claude-code)).

All the bar's labels (tooltips, git menu, notifications, router chip, Claude Code card) are in English and French.

## Troubleshooting

- **The right side stays empty** with Claude Code focused: the plugin is missing or has not written anything yet. Check that
  `session-bar@herdr-setup` is installed and enabled in Claude Code (`/plugin`), then send a message in Claude Code.
  Running the installer again installs the plugin again. If the original plugin
  was installed by hand, run `claude plugin uninstall session-bar@herdr-mods`.
- **Windows, the bar stays empty**: the original plugin writes to the wrong folder; the setup's copy fixes it. See
  the [README](../README.md#troubleshooting).
- **Only the folder is shown**: the folder is not a git repository.
- **"Pushing failed"**: read git's message in the notification (no upstream, rejected push, no access).
