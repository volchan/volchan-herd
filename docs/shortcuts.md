# Keyboard shortcuts and commands

[Français](shortcuts.fr.md)

Every shortcut the setup binds, on each system, and the few commands useful in a terminal. The shortcuts are in
`~/.config/herdr-app/keys.json`. Herdr shows the list as it is on this machine in its help window (**Cmd+/**, or
**Ctrl+?** on Windows and Linux) and in its command palette, every command by name with its key (**Cmd+Shift+P**,
**Ctrl+Shift+P**).

On a Mac, **Alt** is the Option key. **none** means the system has no shortcut for it.

On Windows and Linux, a shortcut bound here no longer reaches the program in the terminal, **Alt+H**, **J**, **K**,
**L** and **Alt+1…9** included.

## Spaces

| What it does | macOS | Windows / Linux |
|---|---|---|
| New space | **Cmd+N** | **Ctrl+Shift+N** |
| Show space 1 to 9 | **Ctrl+1…9** | **Alt+1…9** |
| Next space | **Cmd+Alt+]** | **Ctrl+Shift+Page Down** |
| Previous space | **Cmd+Alt+[** | **Ctrl+Shift+Page Up** |
| Rename the space | **Shift+F2** (with Fn on a laptop) | **Shift+F2** |
| Find a space, tab or agent | **Cmd+P** | **Ctrl+Shift+K** |

## Agents

| What it does | macOS | Windows / Linux |
|---|---|---|
| Every agent, the ones that wait first, and their answers: see [Agents waiting](agents-window.md) | **Cmd+Alt+A** | **Ctrl+Alt+A** (on Windows, the same as AltGr+A) |
| Next agent, in the order of the list | **Cmd+]** | **Alt+↓** |
| Previous agent | **Cmd+[** | **Alt+↑** |
| Next agent to see (blocked first, then what the rail [puts forward](islands.md#what-is-put-forward)); again for the one after | **Cmd+Alt+J** | **Ctrl+Alt+J** (on Windows, the same as AltGr+J) |

## Tabs

| What it does | macOS | Windows / Linux |
|---|---|---|
| New tab | **Cmd+T** | **Ctrl+Shift+T** |
| Close the tab and end its terminals | **Cmd+W** | **Ctrl+Shift+W** (on macOS, Cmd+Shift+W closes a pane) |
| Next tab | **Ctrl+Tab**, **Cmd+Shift+]** | **Ctrl+Tab**, **Ctrl+Page Down**, **Alt+]** |
| Previous tab | **Ctrl+Shift+Tab**, **Cmd+Shift+[** | **Ctrl+Shift+Tab**, **Ctrl+Page Up**, **Alt+[** |
| Show tab 1 to 9 | **Cmd+1…9** | **Ctrl+1…9** (on macOS, Ctrl+1…9 shows a space) |
| Rename the tab | **F2** (with Fn on a laptop) | **F2** |

## Panes

| What it does | macOS | Windows / Linux |
|---|---|---|
| Split to the right | **Cmd+D** | **Ctrl+Shift+O** |
| Split downwards | **Cmd+Shift+D** | **Ctrl+Shift+E** |
| Close the pane and end its terminal | **Cmd+Shift+W** | **Ctrl+Shift+X** |
| Zoom the pane, or show all again | **Cmd+Shift+Enter** | **Ctrl+Shift+Z** |
| Focus the pane or panel to the left | **Cmd+Alt+←** | **Alt+H**, **Alt+←** |
| Focus the pane or panel to the right | **Cmd+Alt+→** | **Alt+L**, **Alt+→** |
| Focus the pane or panel above | **Cmd+Alt+↑** | **Alt+K** |
| Focus the pane or panel below | **Cmd+Alt+↓** | **Alt+J** |
| Swap with the pane on the left, right, above, below | **Cmd+Alt+Shift+←**, **Cmd+Alt+Shift+→**, **Cmd+Alt+Shift+↑**, **Cmd+Alt+Shift+↓** | **Alt+Shift+H**, **Alt+Shift+L**, **Alt+Shift+K**, **Alt+Shift+J** |

## Terminal

These work while a terminal has the focus.

| What it does | macOS | Windows / Linux |
|---|---|---|
| Copy the selection; with nothing selected, the program gets the key | **Cmd+C** | **Ctrl+Shift+C**, **Ctrl+Insert** |
| Paste | **Cmd+V** | **Ctrl+Shift+V**, **Shift+Insert** |
| Paste an image into a terminal of another machine; otherwise the program gets the key | **Ctrl+V** | **Ctrl+V** (on Windows, it pastes text too) |
| Select the whole screen and history | **Cmd+A** | none |
| Search the screen and history | **Cmd+F** | **Ctrl+Shift+F** |

### Sent to the program

These only type a control sequence: what happens depends on the program. The effect given is the one of a usual shell.

| What it does | macOS | Windows / Linux |
|---|---|---|
| Back one word | **Alt+←** | **Ctrl+←** |
| Forward one word | **Alt+→** | **Ctrl+→** |
| Delete the previous word | **Alt+Backspace** | **Ctrl+Backspace** |
| Start of the line | **Cmd+←** | none |
| End of the line | **Cmd+→** | none |
| Delete the line (in bash, up to its start) | **Cmd+Backspace** | none |

## The setup's windows and mods

| What it does | macOS | Windows / Linux |
|---|---|---|
| Automatic titles, if installed: see [Automatic titles](auto-title.md) | **Cmd+Alt+T** | **Ctrl+Shift+A** |
| Revive, if installed: see [Revive](revive.md) | **Cmd+Shift+R** | **Ctrl+Shift+R** |

The other windows open from a button or a menu of the [islands layout](islands.md), or from the command palette, under
**Volchan's Herd**. The next agent to see, under [Agents](#agents), comes from the islands rail.

## Herdr itself

| What it does | macOS | Windows / Linux |
|---|---|---|
| Help: every shortcut | **Cmd+/**, **Cmd+Shift+/** | **Ctrl+?**, **Ctrl+Shift+/**, **Ctrl+Shift+?** |
| Command palette | **Cmd+Shift+P** | **Ctrl+Shift+P** |
| Herdr's settings | **Cmd+,** | **Ctrl+,** |
| Next layout | **Cmd+Shift+L** | **Ctrl+Shift+L** |
| Hide or show the rail | **Cmd+B** | **Ctrl+Shift+B** |
| Bigger | **Cmd+=**, **Cmd++** | **Ctrl+=**, **Ctrl++** |
| Smaller | **Cmd+-** | **Ctrl+-** |
| Normal size | **Cmd+0** | **Ctrl+0** |
| Minimize the window | **Cmd+M** | none |
| Hide Herdr | **Cmd+H** | none |
| Hide the other apps | **Cmd+Alt+H** | none |
| Quit Herdr | **Cmd+Q** | none |

**Ctrl+Alt+Shift+Escape**, on every system, is Herdr's way out of a broken screen: it sets the layout and `keys.json`
aside (`*.reset-…` files) and returns to Herdr's default screen. It can't be changed.

## Inside a window

These are not in `keys.json`.

<!-- not keys.json -->
| What it does | macOS | Windows / Linux |
|---|---|---|
| Close the window or menu, or go back one step | **Escape** | **Escape** |
| Move in a list, a menu or a side bar | **↑**, **↓** | **↑**, **↓** |
| Run the main button, or open the selected row | **Enter** | **Enter** |
| Folder explorer: go up a folder | **Backspace** | **Backspace** |
| Agents waiting: allow, deny the request shown | **Cmd+Enter**, **Cmd+Backspace** | **Ctrl+Enter**, **Ctrl+Backspace** |
| Agents waiting: go to the terminal | **Ctrl+O** | **Ctrl+O** |
| Timesheet: save the day, or confirm its deletion | **Cmd+Enter** | **Ctrl+Enter** |
| Timesheet: previous, next day, outside a text field and with no dropdown open | **Alt+←**, **Alt+→** | **←**, **→** |
| Search bar of a terminal: next, previous match | **Enter**, **Shift+Enter** | **Enter**, **Shift+Enter** |

The [File tree](filetree.md#keyboard) and [Revive](revive.md#keyboard) have keys of their own. In a terminal whose
program takes the mouse, Shift + right-click opens Herdr's menu. **Cmd-click** (Windows and Linux: **Ctrl-click**) on
`src/cart.ts:42` in a terminal opens the file [at that line](file-viewer.md#at-a-line).

## Changing a shortcut

Edit `~/.config/herdr-app/keys.json`; it applies as soon as it is saved. `global` works everywhere, `terminal` while a
terminal has the focus and wins over `global`. Keys are written `cmd`, `ctrl`, `alt`, `shift`, joined by `-`. For
example, for a second shortcut to the next agent, add this line at the top of `global` (on Windows and Linux,
`ctrl-shift-y` instead):

```json
"cmd-shift-j": "agent.next",
```

- To give a key back to the program in the terminal, set its value to `terminal`.
- If the file is invalid, Herdr keeps the last good version and writes why in `keys.error`, in the same folder. Started
  with an invalid file, it has no shortcuts until the file is fixed.
- At an update, a `keys.json` that was never changed gets the new shortcuts. A changed one, even by one space, stays as
  it is: add the new shortcuts by hand from this page.

## Commands in a terminal

The same in PowerShell and in a POSIX shell.

| Command | What it does |
|---|---|
| `herdr-app status` | what the window shows, and any errors |
| `herdr-app ls` | the spaces, their tabs and terminals |
| `herdr-app commands` | every command, its arguments, what it does |
| `herdr-app do layout.switch` | run a command, here the next layout |
| `herdr-app check <mod folder>` | load a mod once and report what is wrong |

For installing, updating and removing the setup, see [Command line](../README.md#command-line).

## When a shortcut does nothing

- The system or another app may keep the key for itself: change one of the two.
- The next agent to see does nothing when nothing else waits to be seen, or while the rail is hidden.
- Automatic titles and Revive need their mod.
- Run `herdr-app status` and look for `keys.error`.
