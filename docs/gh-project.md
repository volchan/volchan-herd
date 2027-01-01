# GitHub project

[Français](gh-project.fr.md)

The GitHub project panel shows the GitHub Project (the boards of GitHub Projects) linked to the current repository:
the current sprint, the milestone or the overall progress, and the items that are blocked, in progress or
ready, with a hover card per item. A repository can also keep a [private backlog](#private-tab), a local file shown in a
tab of its own, and so can a folder without git. The panel appears only for repositories that have an open project, or
where there is such a file, and folds away otherwise.

![The GitHub project panel](https://raw.githubusercontent.com/volchan/volchan-herd/main/docs/images/gh-project-panel.png)

## Main gestures

| Gesture | Result |
|---|---|
| Hover over an item | its card |
| Click an item | open it on GitHub |
| Click **Private** | show the tasks of the private backlog, for 5 minutes |
| Drag the panel by its header | move it to the other column |
| Command **Keyboard in the Project panel** | ↑ ↓ choose an item, Enter opens it, Esc goes back to the terminal |

## Where to find it

- **The Project panel**: in the right column of the islands layout, under Pull requests. It can be dragged by its
  header to the other side column.
- It follows the current terminal: the folder of the focused pane of the active tab (or the space's folder), on
  the space's machine.
- It shows itself when the repository is on GitHub and has at least one open project, or when GitHub access needs
  fixing (so it can say so), or when there is a private backlog. Otherwise it slides away. For a repository
  seen before, it shows or hides immediately.
  Until it has shown once since Herdr started, Pull requests looks for a private backlog, and checks GitHub (at most
  every 5 minutes per repository) for a project linked since. A folder without git where it found no backlog is looked
  at again after 5 minutes.
- **The item card**: hover over an item. The card opens beside the panel.

## Requirements

- **git** on the space's machine, and **Python 3** on this machine (`python3`; `python` on Windows).
- The repository's `origin` remote on github.com.
- The GitHub CLI signed in **with the `read:project` scope**:

  ```sh
  gh auth login -h github.com -s read:project      # first sign-in
  gh auth refresh -h github.com -s read:project    # already signed in: add the scope
  ```

  **Connect GitHub** in the Volchan's Herd window runs the sign-in with that scope.
- A project linked to the repository on GitHub (in the repository's **Projects** tab, **Link a project**).

The private backlog only needs git on the space's machine, and a folder without git doesn't even need that.

## Settings

No settings window. The choices made in the panel are saved in `~/.config/herdr-app/data/gh-project/config.json`:

| Setting | Where | Default |
|---------|-------|---------|
| Project shown | project menu, per repository | the first open project |
| This repository / Whole project | scope menu, per repository | This repository |

## Features

### Header

- **Project** and the project's title; with the **Private** tab or a menu to show, the title moves to the line under the header.
- When it was last read: "just now", "3 min", "2 h"; tooltip "Updated at 14:32". Amber when the last refresh failed,
  with "Data from 14:32 · failed at 14:40: …" in the tooltip. In a panel too narrow for it beside the **Private** tab,
  it moves to the tooltip of **Refresh**.
- **Refresh** (a working icon while it reads), then a link button to open the project on GitHub (**Open the project on
  GitHub**), at the far right.
- The panel reads the project every 2 minutes while the window is visible, and on **Refresh**.
- Back on a repository already read, its last answer shows as soon as the repository is known, with its time (half
  dimmed past 10 minutes), while it is read again. Only for the same signed-in account; in memory only. Private tasks
  are never kept this way.

### Choosing the project and the scope

One line under the header holds both, each a menu that closes on a click outside it:

- When the repository has several open projects, the project's title opens the list of them. The choice is kept per
  repository.
- When the project holds items from several repositories, **This repository** / **Whole project** is at the right, each
  with its number of items in the menu. The choice is kept per repository.
- With one project and one repository, there is nothing to choose: no menu.

![The project and scope line with a milestone](https://raw.githubusercontent.com/volchan/volchan-herd/main/docs/images/gh-project-scope.png)

### The line over the list

One card with one bar, the first of these that the project has:

- **The sprint** (an iteration field with a current iteration): its title, the items done out of its total ("9 / 14
  done") and the days left, today included ("1 d left"; amber at 2 days or less while something is left to do). Hover
  over it for its dates. The bar is split into done, in progress, blocked, ready and backlog. "+3" after the
  count: three items entered the sprint after its first day (one moved out then in counts from its return; one carried
  over, from the day it was moved). The tooltip names them, and their cards say "added 22 Dec".
- **The milestone** (a single-select field named Phase, Milestone or Sprint, also Jalon or Étape): "Milestone Beta", its
  position ("2 of 4") and the items done in it.
- **Progress** otherwise, between two sprints too: the items done out of all, with the same bar as the sprint.

### Items

- When a status is named "To accept", "To validate", "À accepter", "À valider", "Recette" or "UAT", its items come first,
  under that name (accent colour), and count apart in the bar; they are listed wherever they are, a merged pull request
  too, and say their age from 3 days. Without such a status, nothing changes.
- Three groups with a count: **BLOCKED** (red), **IN PROGRESS** (amber), **READY** (blue). Done items and the
  backlog are not listed.
- During a sprint, a blocked or in-progress item outside it says **not in sprint**, and ready items outside it are only
  counted, under the list.
- An item blocked for 2 days or more, or in progress for 5 days or more, says for how long, in amber ("6 d"), counted
  from when its status was last set on GitHub.
- Under a blocked item, **waits for #58 Retry failed webhooks**: the open issue that blocks it on GitHub ("Blocked by"),
  with its repository when it is another one, and "+1" for one more. Its card lists them all. A closed one, or one `gh`
  can't read, is not told. With a token that can't read dependencies, the panel shows without this line, and asks for them
  again only once Herdr restarts.
- How statuses are sorted into groups: a red status or one named like "Blocked" is blocked; "Done", "Closed",
  "Completed", "Shipped", "Merged" (or the last status) is done; from the first yellow or orange status, or one named
  like "In progress", "Doing", "Review", up to done is in progress; a blue status or one named like "Ready" or "Todo"
  before that is ready; the rest is backlog. Closed issues and merged pull requests count as done, except under a status
  to accept.
- One row per item: a dot in its status colour, the number (blank for drafts), the title (drafts dimmed and in
  italics), and the first assignee (or the value of a field named "Agent"), cut when it is long. A click opens it on GitHub.
- When everything is done: **Everything is done**, or **Everything is done in this sprint**.
- Under the list, a link to the rest on GitHub: "2 ready not in sprint, 6 in Backlog, on GitHub" (items without a status
  are counted too). In a panel under 300 px, "8 more, on GitHub": hover over it for the detail.
- Past six ready items, five are listed, then **4 more**, which lists the rest in place. The count stays the whole
  group's.
- In a panel under 300 px, a row leaves its person to the item's card.

### Item card

- A type icon (pull request, issue or draft), the number or "draft", the repository when it is a different one,
  and "updated 3 h ago".
- The title, then every field of the project in the project's order (single-select values as coloured chips), or
  just its status ("no status"), and the person when no field names them. Under the status, **Since** with the age and
  the date, when the row shows an age.

![An item card next to the panel, with its project fields](https://raw.githubusercontent.com/volchan/volchan-herd/main/docs/images/gh-project-card.png)

### Keyboard

The palette's **Keyboard in the Project panel** gives the keyboard to the panel, on either tab; no key is bound to it by
default (`gh-project.keys` in `keys.json`). Its border turns to the accent colour and one row is lit. ↑ ↓ move between
the rows (Tab and Shift+Tab too), **N more** included, and Enter does what a click does. Esc closes an open menu, then
gives the keyboard back to the terminal. A click elsewhere takes it back too. A click in the panel never gives it the
keyboard.

### Private tab

For what must not be on GitHub: tasks kept in the file `.claude/backlog.md`, at the root of the repository. In a worktree
without that file, the main clone's is read. In a folder without a git repository, the terminal's folder itself is read:
`.claude/backlog.md`, else `backlog.md`. Parent folders are not searched. A folder with a `.git`, in it or above it, always
counts as a repository, even when git is missing or refuses to open it (another owner, damaged): `backlog.md` is not read
there. With the file, the header shows **GitHub** and **Private**, with the number of answers waited for, nothing at zero
(**Private** alone without a GitHub project); without it, nothing changes.

![The GitHub tab with the number on Private, and the Private tab](https://raw.githubusercontent.com/volchan/volchan-herd/main/docs/images/gh-project-private.png)

- **With a GitHub project, nothing private shows by itself**: the panel opens on GitHub, with that number only. A click on
  **Private** shows the tasks. It goes back to GitHub after 5 minutes, with another space or folder, when the panel is
  closed, and when Herdr restarts.
- **On this machine only**, or **On build-box only** for a space on another machine: the file is read there.
- **Needs an answer** first, with the question: the tasks of `you` with `todo` or no state, and those `blocked` with a text that starts with
  `your` or `user:`. Then **blocked** with the reason, **in progress** (doing, in review) and **ready**, then the number of
  finished ones. At most 100 tasks are listed.
- **The goal**, over the list, when the first `##` section of the file is `Next version: <goal>` or `Sprint: <goal>`: the
  goal and what is left in that section ("7 left"). A long goal is cut, never the count; hover over the line for all of
  it. Without a goal, the line says "Next version" or "Sprint". No line for another first section, or once all is done.
- Past six ready tasks, five and **N more**, as in the GitHub tab.
- A task that drags says for how long, in amber: in progress for 2 days or more, in review for 1, waiting for an answer
  for 3 ("3 d+"; its card says "at least 3 d"). The file has no dates, so the panel counts from when it first saw the task
  so: the age is a minimum, shorter if Herdr was closed. A task without an id, or with an id used twice, has none.
- A long agent is cut in its row. In a panel under 300 px, a row leaves its issue number and its agent to the task's card;
  `you` stays.
- Hover over a task: its card, with the full title, the text in parentheses and the line in the file. Click it: the file
  opens beside the terminal. Click its number (`#212`): the issue opens on GitHub.
- **Without a GitHub project**, the tasks show at once and stay, with **Private** alone in the header. Click it to hide them,
  before sharing the screen for example: they stay hidden until another click, or another space or folder. While GitHub is
  loading, or if it can't be read before it has answered once, the tasks stay hidden until a click. A project linked later
  brings back the two tabs, on GitHub.
- It works while GitHub is loading, limited or signed out.
- The file is read again every 5 seconds, every 30 seconds on another machine.

One task a line, with its box:

```markdown
## Next version: The spring shop opens
- [ ] S4 Refund the orders charged twice (#212) — build — doing (next: the refund list)
- [ ] S7 Prices of the spring range — copy — blocked (waiting for the supplier's list)
- [ ] S8 Names for the summer range — you — todo (choose: flowers or cities)
- [x] S1 Choose the packaging — copy — done
```

`- [ ] <id> <title> (#n) — <agent> — <state> (<text>)`

- Only the title is required. The parts are separated by ` — ` or ` -- ` (` - ` too, before a known state), so a title holds
  neither ` — ` nor ` -- `.
- **id**: short, unique and never used again: `S4`, or a ticket's key (`PROJECT-12`, `#41`).
- **(#n)**: the public issue, only one, at the end of the title.
- **agent**: one name, the one who acts next; `you` is the person, `-` nobody. Before a state, several names
  are read too: `build, copy`.
- **state**: `todo`, `doing`, `review`, `blocked` or `done`. Without a known state, the task is ready. A finished task has its
  box checked and says `done`; either one is enough.
- **(text)**: after any state, shown in the card. Required after `blocked`, which says why, and on a line for `you`: what to do
  (`choose: …`, `try: …`). When another task blocks, it starts with `after <id>:`.
- Titles (but for the first `##` one, above), notes, code blocks and comments are left out.
- **2 lines to fix** counts the lines with a box that can't be read and the unfinished tasks with a fault, told in amber under
  the task and in its card: an unknown state, a text missing where one is required, an id used twice, `after <id>:` when that
  task is done. A click on the count opens the file. A finished task is never counted.
- 1 MB at most: past it, the panel says so and reads nothing.

**What is read and sent**: the file is only read, never written. Nothing of it goes to GitHub, to a log or to another
program. The saved choices keep that the panel shows for the repository, as it does with a project. To say for how long a
task has been waiting, the panel also keeps, on this machine, a fingerprint of its id, its state and the date it first saw
it so (`data/gh-project/ages/config.json`): never its title or its text. A finished task leaves it, as they all do when the
file is gone. git is asked whether it tracks or ignores the file. A click on a task's number opens that public page,
nothing more.

**This file could go into a commit** (amber, with a triangle in the tab; never for a folder without git): git tracks the
file, doesn't ignore it, or can't say. To ignore it in this clone only, from its folder:

```sh
echo .claude/backlog.md >> "$(git rev-parse --git-common-dir)/info/exclude"
git rm --cached .claude/backlog.md      # only if git tracks it: the file stays here
```

What was already pushed stays on the remote.

## Troubleshooting

- **Access to GitHub projects required** (amber): `gh` is signed in without the `read:project` scope. The card shows
  the command `gh auth refresh -h github.com -s read:project` and **Copy the command**. Run it in a terminal, accept
  in the browser, then click **Refresh**.

  ![The "Access to GitHub projects required" card, and the "GitHub signed out" card](https://raw.githubusercontent.com/volchan/volchan-herd/main/docs/images/gh-project-scope-missing.png)
- **GitHub signed out** (amber): "gh is no longer signed in to GitHub on this machine: sign it in again, then
  refresh." **Sign in again** opens a terminal at the bottom of the window with the sign-in command.
- **GitHub is limiting requests** (amber): "Automatic retry every 2 minutes, or with the refresh button." When data
  was already shown, it stays and only the header time turns amber.
- **The project can't be read**: GitHub, or git on the space's machine, returned an error; the message follows
  (hover over it for the full text).
- **build-box isn't answering** (amber, in Private): the tasks last read stay, with their time. The next try is automatic.
- **The backlog can't be read** (red): the reason follows, often the file's permissions.
- **To send an error to someone**: **Copy the error**, on its card, copies it with its names masked. In Private,
  the copy never holds a task or the file's text ([how it works](volchan-herd.md#troubleshooting)).
- **The panel does not appear**: the repository is not on github.com, has no open project linked to it, or the
  focused terminal is in another folder. Link the project to the repository on GitHub, then switch terminals or
  refresh Pull requests. A project linked while the panel is hidden shows up by itself within a few minutes (with the
  Pull requests panel open).
- **The panel does not appear for a private backlog alone**: folded away, it only starts again through Pull requests,
  in a repository with an `origin` remote or in a folder without git. Going once through one that shows it is enough: it
  then follows every space. In a folder without git, the file is `.claude/backlog.md` or `backlog.md` in the focused
  terminal's folder itself; one added there later can take 5 minutes.
- **The panel comes back after being hidden by hand**: after a restart of Herdr, or once a repository with neither an
  open project nor a private backlog was on screen, it shows again for every repository with one. To do without it,
  remove it in Volchan's Herd, Mods.
- **Progress instead of the sprint**: the project has no iteration field with a current iteration.
- **An item is in the wrong group**: groups come from the status names and colours (see [Items](#items)). Rename or
  recolour the status in the project's settings on GitHub.
