# Agents waiting

[Français](agents-window.fr.md)

One window lists the agents of every machine, the ones that wait for an answer first. What Claude Code asks for is read
there in full, then allowed, denied, or denied with a message. Nothing is typed into a terminal, which keeps its question
and can still answer it.

![The window: the agents on the left, a command to allow or deny on the right](https://raw.githubusercontent.com/volchan/volchan-herd/main/docs/images/agents-window.png)

## Main gestures

On Windows and Linux, **Ctrl** instead of **Cmd** inside the window.

| Gesture | Result |
|---|---|
| **Cmd+Alt+A** (Windows and Linux: **Ctrl+Alt+A**) | open the window; again, close it |
| **↑**, **↓**, or a click on a row | show another agent |
| **Cmd+Enter** | allow the request shown, once |
| **Cmd+Backspace** | deny it |
| **Tab**, a message, then **Enter** | deny it with this message, which the agent reads |
| **Page Down**, **Page Up** | scroll a long request |
| **Ctrl+O**, on a Mac too | go to the agent's terminal |
| **Enter** | run the button shown, when it opens the terminal or a review. It never allows |
| **Esc** | empty the message, leave its field, then close |

**Enter**, **Ctrl+O** and **Esc** open a terminal or close the window when the key is let go: held down, it would go on in
that terminal, where it can answer a question.

## Where to find it

- The shortcut above. A `keys.json` that was changed doesn't get it at an update: the window of
  [Volchan's Herd](volchan-herd.md), under **Commands**, gives the line to paste.
- The notification of an agent that waits, and its chip in the [session bar](session-bar.md), open it on this agent.
- The command palette, under **Volchan's Herd › Agents**.

## Requirements

It is part of the base. To answer from the window, the agent must be Claude Code, in a terminal of Herdr on macOS or Linux,
with Node.js and the setup on its machine. See [what its hook does](claude-accounts.md#permission-requests). The other
agents are listed, and answered in their terminal.

## Settings

None.

## The list

Four groups: **Waiting**, **Done** (finished since it was last looked at), **Working** and **Idle**, folded at first. A
click on a group folds it. Each row has the space, the machine when it is another one, how long the agent has been in this
state, and what it asks for or the name of its tab. Nothing moves under the selection: an agent that begins to wait comes
last in its group. When some wait further down, a red pill at the bottom edge counts them.

An agent whose [Plannotator review](reviews.md) waits is in the first group too: **Enter** opens the list of reviews.

## The request

- **All of it shows**: the command, then every other field the tool gets, such as "Outside Claude Code's sandbox", and the
  agent's folder above. What the agent says about its command is named as its own words.
- **Hidden characters show as codes**: `⟨U+202E⟩` turns the text around, `⟨U+200B⟩` has no width. So do
  the letters written from right to left (Arabic, Hebrew), which would move the text around them. Letters that only look
  alike are not pointed out.
- **Allow stays off until the end was on screen.** A line in amber says how many are left.
- **The window follows Herdr's width**, and the text wraps. When Herdr is too small to show all of a request, Allow stays off
  and the window says so.

![A long command: Allow is off, and a line says how many lines are left](https://raw.githubusercontent.com/volchan/volchan-herd/main/docs/images/agents-window-long.png)

- **Allow is for once.** "Don't ask again" stays in the terminal: it writes a rule that lasts.
- The buttons do nothing in the first half second of a request: a click or a key meant for the one before is lost, not
  applied. After an answer, the next waiting agent shows.

## When it can't be answered here

| The window says | Why |
|---|---|
| Answer in the terminal | Another agent than Claude Code, a question with choices, a plan, a sub-agent, Windows, another machine without the setup, an account without the [setup's settings](claude-accounts.md#permission-requests), or a request over 64 KB. The window says which when it knows: another agent, Windows, no setup on that machine. Below, it shows the question as the agent told it to Herdr, when it did: this text may be cut, so there is no Allow or Deny |
| This machine: Node.js not found | Node.js reads the requests. Herdr looks in its PATH, then where Homebrew, nvm, fnm, Volta, mise, asdf, nodenv, n and Nix put it. Install it, or link it into `~/.local/bin`: `ln -s "$(command -v node)" ~/.local/bin/` |
| This machine: the requests can't be read | The program that reads them failed: **Copy the error** has the cause. The window tries again every 3 seconds |
| Several requests at once | The terminal shows one of them, and nothing tells which |
| The request is too long to be read here | Over 2,000 lines |
| Too late: the question was already closed | It was answered in the terminal first, or Claude Code stopped. The answer was not applied, and can't fall on the next question |
| build-box has not answered for 2 min | The machine is away. Its request stays on screen, without its buttons, until it answers |
| The answer may not have arrived | The machine did not confirm it. As long as the request shows, it still waits: answer again, or go to the terminal |

**Open the terminal** leads to the question, unless it is already closed: it is no longer there.

## How it works

While the window is open, it reads the requests every 3 seconds, and only on the machines where an agent waits. Closed, it
reads nothing. An answer goes to the very request that was shown, by its number: it can't reach another one. Neither the
requests nor the answers are written to a file, a log, or the text of **Copy the error**.

What this stops, and what it doesn't when an agent may run any program, is in
[Permission requests](claude-accounts.md#permission-requests).
