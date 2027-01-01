# Branch clean-up

[Français](branch-cleanup.fr.md)

A dialog that deletes, in one go, what a repository no longer needs: its other worktrees, and its local branches already
merged or deleted on the remote. What is safe starts checked; what could lose work starts unchecked and says why.
Nothing is deleted before a recap, and remote branches are never touched.

![The Clean up branches dialog on a repository, with its three sections](https://raw.githubusercontent.com/volchan/volchan-herd/main/docs/images/branch-cleanup-list.png)

## Main gestures

| Gesture | Result |
|---|---|
| Right-click a space, **Clean up branches…** | open the dialog |
| Click a row | check or uncheck it |
| **Delete N…** or **Enter** | see the recap, then confirm |

## Where to find it

In the [space menu](islands.md#right-click-menus) (rail or spaces list), after the worktree items, when the space's
folder is in a git repository, or **Clean up branches** in the command palette, for the space on screen. The dialog works
on that space's repository, on its machine (this machine or a remote one).

## Requirements

- git on the space's machine.
- For squash-merged pull requests: the optional [Pull requests](pull-requests.md) mod (`gh` for GitHub, `az` for
  Azure DevOps). Without it, those branches stay unchecked (see [below](#safe-or-not)).

It is part of the base setup.

## The list

When it opens, the dialog fetches from `origin` (`git fetch --prune`, 20 seconds at most), then reads the repository.
The line under the title says how many items are selected and how many were left out because something could be
lost. The time of the last fetch is on the right, with **Fetch** to fetch and read again.

Three sections, each with its count and **Select all safe** (or **Clear** when they are all checked):

- **Worktrees**: the repository's other checkouts, with their folder. A worktree whose folder is already gone is
  shown as "folder already gone, git still lists it" with **Forget it**.
- **Merged into main** (the default branch's name): local branches whose last commit is in the default branch.
  **Remote kept** means the branch is still on the remote: only the local one goes.
- **Remote branch deleted**: local branches that tracked a remote branch which no longer exists.

Each row shows the last commit's age on the right. Click a row to check or uncheck it. **Enter** moves on, like
**Delete N…**: the list itself never deletes anything.

The default branch is `origin/HEAD`, else the first of `origin/main`, `origin/master`, `main` and `master`. Without
one, merged branches can't be told and the section says so.

### Safe or not

Checked from the start (nothing is lost):

- a merged branch: its commits are in the default branch;
- a branch whose remote branch was deleted, when none of its commits is missing from the remote and the default
  branch, or when its pull request was merged with the same last commit (**Pull request merged**: the usual case of a
  squash merge);
- a clean worktree, with no space open on it (removing a worktree keeps its branch);
- a worktree whose folder is already gone.

Unchecked, tinted amber, with a label that says why:

- **N uncommitted changes**: the worktree has changes that would be lost;
- **Open in a space**: a space shows that worktree (its name in the tooltip); deleting it closes the space;
- **N commits only here**: commits that exist on no remote branch and not in the default branch (a branch deleted on
  the remote without its pull request being seen as merged, or a detached worktree with commits of its own).

A **locked** worktree is shown greyed out and can't be checked (the lock's reason is in the tooltip).

Never listed: the branch checked out in the space, the default branch, and every branch checked out in a worktree (git
refuses to delete them; remove the worktree first, then **Refresh**). Remote branches are never deleted.

## The recap

![The recap before deleting, with a worktree checked despite its changes](https://raw.githubusercontent.com/volchan/volchan-herd/main/docs/images/branch-cleanup-confirm.png)

**Delete N…** reads everything again first. An item that changed since the list was read (a new commit, new
changes, a space opened on it) is left out of the batch and named in an amber card: go back to the list to check it
again.

The recap groups what will happen: worktrees removed with their folders, worktrees forgotten, local branches deleted.
Each item checked despite a warning gets a red card saying what is lost (uncommitted changes, commits that exist only
there, the space that closes). **Delete N** runs it, on a click only; **Enter** never deletes. **Back** (or **Esc**)
returns to the list with the choices kept. While the deletion runs, nothing closes the dialog: **Esc**, the × and
the keys that close a tab or a pane do nothing (the footer says so for **Esc**). A click beside the dialog never closes it.

In order: the spaces open on checked worktrees close (their terminals stop first), the worktrees are removed (forced
only when their changes were accepted), git forgets the missing folders (`git worktree prune`, which forgets every
missing worktree, checked or not: only git's records go), then the branches are deleted.

## The result

![The result, with one item that could not be deleted](https://raw.githubusercontent.com/volchan/volchan-herd/main/docs/images/branch-cleanup-result.png)

The dialog then says how many items were deleted. Each failure has its own red card with the reason (git's message in
the tooltip), and what was deleted is listed under it. **Refresh** reads the repository again: a branch that was
checked out in a removed worktree shows up then.

## Known issues

- Only the `origin` remote is fetched and read.
- Pull requests: only the last 200 merged ones are asked. An older squash-merged branch stays unchecked with
  "commits only here".
- A worktree with submodules is not removed (git refuses without forcing, and forcing could lose submodule commits
  that were never pushed): remove it from its own space menu (**Remove the worktree**), which checks them.

## Troubleshooting

- **"Remote not reached"**: the fetch failed or took more than 20 seconds (offline, a credential prompt, a VPN). The
  list comes from the last fetch; **Fetch** tries again.
- **"Pull requests not checked"**: the Pull requests mod isn't installed, or `gh` / `az` failed (not signed in,
  GitHub limiting requests). Squash-merged branches stay unchecked; check them by hand if their pull request was
  merged.
- **"The space's terminals haven't stopped yet"**: a program in the space didn't stop within 10 seconds. **Refresh**
  in a moment.
- **Copy the error**, on each of these cards, copies git's whole message with its names masked
  ([how it works](volchan-herd.md#troubleshooting)).
- **"The worktree is locked"**: unlock it (`git worktree unlock <path>`) in its space, then clean up again.
