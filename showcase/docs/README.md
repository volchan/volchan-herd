# The pictures of the docs

`herdr-doc-shots` shoots the pictures of `docs/images` again, from a throwaway Herdr ("Herdr Demo") filled with
fictive data. The demo is built from this clone, in `/tmp/hdemo`. It reads the installed Herdr only to copy its app and
its core: never its settings, its mods, its data, nor those of Claude or SSH.

## Needs

- macOS, with a screen of at least 1728 x 1093 points;
- Herdr, Python 3, ffmpeg (`brew install ffmpeg`), and Apple's command line tools (git and the C compiler);
- the font JetBrainsMono Nerd Font, and node for the pictures of Revive;
- the network for `up`, which downloads the external mods.

`up` names what is missing. Without a Mac, say in the pull request which pictures no longer match.

## Shoot one picture again

From the root of the clone:

```sh
D=showcase/docs/herdr-doc-shots
$D which stats-panel              # the pictures that show a mod, and their pages
$D up                             # about a minute; again after a change in the clone: a few seconds
$D shot stats-panel-card --dry    # writes in /tmp/hdemo-out only
open /tmp/hdemo-out/contact.html  # the new picture beside the committed one
$D shot stats-panel-card          # writes docs/images/stats-panel-card.png
$D down                           # stops the demo and removes all it made, /tmp/hdemo-out too
```

Look at every picture before a commit: only fictive data, no error, nothing half loaded. `$D shot --mod <mod>` shoots
all those of a mod; `--recrop` crops the last frames again, without the demo, to adjust a crop.

`shot` compares each picture with the committed one. 40 dB or more: the same picture, no need to commit it. Around 30 dB
with the same content: often only a screen of another scale (Retina or not).

## What not to do

- No picture of a real Herdr, nor real names, repositories, machines, addresses or paths in `world/`.
- Don't commit a picture that only differs by the scale of the screen, the clock or the date.
- Don't work in the "Herdr Demo" window: a click changes the next pictures. It opens behind the others.
- Nothing clicked there opens on this Mac: the demo's app shuts itself in a macOS sandbox (`sandbox.c`), and each
  `open` or `brew` of a mod or a terminal is written in `/tmp/hdemo/opened.log` instead of running. What Herdr itself
  asks macOS to open is refused without a line there.
- The rest isn't blocked: a terminal of the demo is a real one, with your files and your other programs, and the network
  is open. Fetch, Pull and Push ask the real github.com for a fictive repository, without an account.
- Don't give "Herdr Demo" a desktop in the Dock: the screen would switch to it at each launch.

## Known traps

- **Another window size is another launch**: some entries have their own `window`, and `shot` starts the demo again.
- **Dates and clock**: git ages, the timesheet and the calendar follow the day of the shot. The timesheet looks
  different on a weekend.
- **Slow states**: the reviews are read every 60 s, the ports every few seconds. A picture shot too early lacks them:
  shoot it again.
- **`--all`**: a scene can leave something to the next ones. Shoot a wrong picture again alone, after `down` and `up`.
- **"no answer" from an `ev` step**: the picture can still be right. Look at it.
- **"no longer applies"**: a mod changed and a file of `patches/` holds its old text. Update the `old` text.
- **"the frame is empty"**: the demo's window isn't drawn. `down`, then `up`.
- **`setup.png`** is made by hand: `shot` refuses it.

## Add or change a picture

Every picture of `docs/images` has its entry in `shots.json`. `check` says which one lacks it, and whether the demo's
changes still apply to the mods and leave files that node can parse. It needs no demo, and runs on Linux too:
`$D check`, or `$D check <folder>` for an install already built (`mods/` and `bin/`).

| Field | What it holds |
|-------|---------------|
| `name`, `mods` | The picture's name without `.png`, and the mods it shows |
| `steps`, `reset` | The scene, and what puts the demo back as it was |
| `crop`, `radius` | What to keep of the frame, and its rounded corners |
| `window` | Another window size than 1728 x 1060 |
| `parts` | Several frames in one picture, each with its own `steps`, `crop` and `tries` (5: the shots taken, 2 s apart, until two match; fewer for a short state). With `join` (`h` or `v`) and `gap`. The entry's `steps` run once before them |
| `manual`, `note` | A picture `shot` can't make, and what to know about it |

Steps:

- `{"do": "<command>", "args": {}}`: a command of `herdr-app do`;
- `{"ev": "<mod>", "ops": [...]}`: sets or calls fields of a mod's view, through `patches/demohead.js`;
- `{"focus": {"space": "...", "tab": "..."}}`, `{"layout": "select", "args": {}}`, `{"close": 1}`, `{"reload": "<mod>"}`;
- `{"sh": "..."}`, `{"sleep": 2}`.

Crops, in window coordinates:

- `{"window": true}`: all of it;
- `{"dialog": [w, h]}`: a centered dialog, with `"sub": [x, y, w, h]` for a part of it;
- `{"rect": [x, y, w, h]}`: a part of the window; `"mask": [[x, y, w, h]]` keeps only these rounded rectangles.

## The fictive world

- `world/bin`: stand-ins for `gh`, `docker`, `ssh` and others. The mods get invented answers, and no account is used.
- `world/app`, `world/home`, `world/lib`: files laid over the demo's Herdr folder, its home and `~/.local/lib`.
- `world/steps` runs before the demo starts (repositories), `world/live` after (spaces, tabs, agents).
- `patches/`: changes made to the demo's copies of the mods only.

No version of the setup holds this folder.
