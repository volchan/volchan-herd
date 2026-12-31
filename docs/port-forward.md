# Forwarded ports

[Français](port-forward.fr.md)

Forwarded ports makes the web servers and other ports opened on remote machines reachable on this machine, at
`localhost`, without running any command. It finds the ports the user's programs open on each machine connected to
Herdr, forwards them over ssh, and lists them: one click opens the port in the browser. The ports a system picks at
random wait in a folded list.

![The Ports card under the DevPod card: the forwarded ports as chips, the two ports picked at random on build-box unfolded and one kept with its pin, their count folded on staging, and staging's port 3000 opened here on 3001](https://raw.githubusercontent.com/volchan/volchan-herd/main/docs/images/port-forward-card.png)

## Main gestures

| Gesture | Result |
|---|---|
| Click a port | open it in the browser |
| Hover over a port | see its address, or why its number changed |
| Click the count at the end of a machine's line | see the ports picked at random on that machine |
| Click a line of that list | forward the port, open it and keep it; click it again to let it go |
| Drag the card by its header | move it |

## Where to find it

- **The Ports card**: an island in the left column of the islands layout, under the DevPod card. It grows and
  shrinks with its content. Drag it by its header to move it.
- There is no window or setting: everything happens in the card. A notification only says that pages a machine asked for
  were dropped.

## Requirements

- **ssh** on this machine, at `/usr/bin/ssh`, with control connections (OpenSSH on macOS and Linux; on Windows the
  ssh of Git for Windows, not Windows' own OpenSSH).
- Remote machines added to Herdr (a DevPod workspace, a server…) and reachable with a key, without a password
  prompt: the forwarding runs in the background and cannot ask for one. Test with:

  ```sh
  ssh -o BatchMode=yes <target> true
  ```

- To list the ports, on a Linux machine: `ss` (package `iproute2`, present on most systems), else `netstat -p`
  (package `net-tools`, or a BusyBox built with it). On a macOS machine: `lsof` (built in). On a Windows machine:
  PowerShell (built in) and the `sh` of [Git for Windows](https://git-scm.com/download/win), in the PATH.

## Settings

None.

## Features

### Automatic forwarding

- Every 5 seconds, the card asks all the connected machines at once (temporary machines are left out): a server that
  starts or stops shows within about 5 seconds, and a slow machine does not delay the others.
- A machine whose open ports have not changed only says so, which costs it next to nothing. Otherwise, and once a minute,
  it lists the ports it listens on, and the card keeps:
  - TCP ports from 1024 up,
  - opened by programs started from a Herdr terminal on that machine (its own services and apps, Docker Desktop,
    editors, AirPlay, system daemons, stay out),
  - listening on every address or on `127.0.0.1` (servers on `::1` only work too, on the three systems).
- Ports opened by Claude Code and the other coding agents Herdr knows are ignored, so their internal servers do not
  show up. So are ssh's (tunnels, this card's own forwards on a machine that runs Herdr) and DevPod's ssh proxy.
- A server started another way (a database run by `docker compose` or a system service) is not forwarded: start it
  from a Herdr terminal, or forward it by hand with `ssh -L`.
- A port with a chosen number is forwarded at once. A port the system picked at random is only listed (see
  [Ports picked at random](#ports-picked-at-random)).
- Each forwarded port keeps its number on this machine when it can: `localhost:5173` reaches port 5173 on the machine.
  A port that closes on the machine is released here.
- At most 50 ports per machine are forwarded at a time.
- One ssh connection per machine carries all its ports. It is checked every minute (and after a failed forward)
  and restarted if it has dropped. It is closed when the machine leaves Herdr.

### The card

- Header: **Ports** and a counter, "3 forwarded" (all machines; the ports picked at random that are not kept do not count).
- One line per machine: its name, a chip per forwarded port (`:3000`, `:5173`), then the count of the ports picked at
  random, if any. Long names are cut; hover over one for the full name.
- Hovering over a chip shows `http://localhost:5173`; clicking it opens the page in the browser.
- Machines without any port are not listed, unless their connection is down or their ports cannot be read.
- **Tunnel down**: the machine's name turns red with the failed mark (a filled circle with a cross), and its tooltip reads "{name} · tunnel down". The
  card keeps trying.
- **Ports can't be read**: the machine's name turns red with the failed mark, the reason is written on its line, and
  hovering over it gives the full sentence. The ports already forwarded stay.
  - **Ports unreadable**: `ss`, `netstat` or `lsof` is missing on the machine, or PowerShell fails on a Windows one.
  - **Git missing**: a Windows machine has no `sh`, which comes with Git for Windows.
  - **ssh missing here**: this machine has no `/usr/bin/ssh` (on Windows, it comes with Git for Windows).
- **Moved port**: `:5173 → :5174` when the port could not keep its number here (see [Port conflicts](#port-conflicts)).
- **Red port**: a red chip with the failed mark (`:3000`) when no local port could take it. The card tries again
  every 15 seconds.
- Empty states, once every machine has answered: **No remote machine** (no connected machine), **No open port**
  (machines are connected, none has a port to forward). Before that, still rows, then after 8 seconds **… is slow to
  answer**.

![Three states of the card: staging's ports can't be read (its name in red, "Ports unreadable", its forwarded port stays), staging's tunnel is down (its name in red with the failed mark), and no open port at all](https://raw.githubusercontent.com/volchan/volchan-herd/main/docs/images/port-forward-states.png)

### Ports picked at random

- Test browsers, build tools and internal servers often ask the system for any free port: they come and go by the dozen.
  Each system takes them in a range of its own, which the card reads on the machine: usually 32768 to 60999 on Linux,
  49152 to 65535 on macOS and Windows (also used when the range cannot be read). Ports under 10000 always count as chosen.
- They are not forwarded. A chip with a chevron at the end of the machine's line counts them; a click unfolds the list,
  one line per port with its number and the name of its program. One list is open at a time, and it scrolls past eight
  ports.
- Clicking a line forwards the port, opens it and keeps it: it gets its own chip, and a pin in the list. Clicking the
  pinned line lets it go and stops the forward. When every port of the list is kept, the chip shows a pin.
- A kept number is remembered: the port is forwarded at once the next time it opens on that machine, after a restart of
  Herdr too. The last 50 numbers of the last 20 machines are kept in `data/port-forward/seen.json` of the app's folder
  (`~/.config/herdr-app`): numbers and machine names, nothing else.
- Two kinds are forwarded without a click: Plannotator's review pages, and a port whose address the machine announced (see
  [Opening pages from a remote machine](#opening-pages-from-a-remote-machine)).
- A server that matters may use a number of that range (gRPC's 50051 and Supabase's 54321 do on Linux): click it once.

### Port conflicts

- When the number is already used on this machine, the port moves to a free one: the next 8 numbers first, then one
  between 20000 and 29999. Its chip shows both, `:5173 → :5174`, and a click opens the right one. Hovering over it says
  why: a program of this machine has the number, another machine is already forwarded there, or Windows reserves it (whole
  ranges go to Hyper-V and WSL).
- The program that has the number is never disturbed, even when it listens on `::1` only.
- The port keeps its local number while its server runs, and takes it again after a restart if it is still free.
- An address written inside the app still names the remote port: a sign-in's return address, the origins allowed by CORS,
  a live-reload WebSocket on a fixed port. If the moved app misbehaves, free the number on this machine, or start the
  remote server on another port.

### Opening pages from a remote machine

- A review page of the Plannotator tool opens in the browser by itself when the machine has just announced it: the setup
  has Plannotator write the page's address in the queue described below. The page then opens if a program named
  `plannotator` listens on that very port within 30 seconds, once per announcement. A review nobody announced stays a chip
  to click.
- Each review takes a free port. When that port is already in use on this machine, the page opens on the one it moved to.
- A program that left its terminal (Plannotator's server, a background agent) is still found on Linux and macOS, by the
  terminal it came from. On a Windows machine only the programs still under Herdr's core are found.
- A remote machine can ask this machine to open an https page: write the address on its own line in
  `~/.local/state/herdr/open-urls` on that machine. The card reads the file every 5 seconds, then empties it. The
  setup uses this so that links from Claude Code, `gh` or another program on a remote machine open in the browser of this
  machine.
  - **A Claude artifact** (`https://claude.ai/artifact/…`, with nothing after its identifier) opens by itself, once. One
    that waited in the file for this machine to connect asks first, like the pages below. At most three pages a minute
    open by themselves for each machine, reviews included: past that, an artifact asks too, and a review stays a chip.
  - **Any other https page** (GitHub's from `gh pr view --web`, a sign-in or an authorization page) waits in the card:
    "build-box asks to open this page", the folder it comes from, the site on a line of its own, the full address (a long
    one scrolls, and fades at the bottom to say it goes on), then **Open** or **Ignore**. Read the site first, its end
    above all: `github.com.example.net` belongs to `example.net`. One written with letters that look like others shows as
    `xn--…`. Open only a page that is expected: any program on the remote machine can ask. One card shows at a time, the
    oldest first, with "1/3" when others wait: the next one comes once this one is answered. At most three pages per
    machine wait at a time; further ones are dropped, and a notification says so. **Open** and **Ignore** take no click for
    a moment after a page shows or is answered, so a double click never answers the next one.
  - Other addresses are ignored (`http:`, or over 2048 characters), and so is one that hides its real path behind `..` or
    its site behind a `user@`. The setup takes those two out before it sends a page.
- A page opens on one machine only. When Herdr also runs on the machine whose terminal asks for it, the one used last gets
  the page: that machine, if its own keyboard or mouse was used since the other machine's Herdr was last in front on one of
  its spaces, else the other one. A window left in front on such a space counts as used, except for a minute after the
  keyboard or mouse of the machine that asks was used: the page then opens there. While the other machine has an older
  setup, only that minute counts. Linux doesn't say when it was last used: its pages always go to the other machine.
- With several Herdrs connected to the same machine, the one last in front on its spaces takes the page.
- A page the other machine doesn't take within 30 seconds (its Herdr was closed) opens on the machine that asked, if Herdr
  runs there; else it waits in the file. The terminal shows the address of each page sent, to open by hand if nothing comes.
  Only `http` and `https` links open this way: a file or an e-mail address (`file:`, `mailto:`) is neither opened nor
  sent, and the terminal shows it.

## Troubleshooting

- **No remote machine**: no machine is connected in Herdr. Open a space on a remote machine (or start its DevPod
  workspace).
- **A server is missing**: it may listen on a port picked at random: unfold the count at the end of its machine's line.
- **No open port**: nothing listens on the machine, or only on ports below 1024, on an address other than
  `127.0.0.1`, or from another user. A dev server bound to an address of the machine's network (for example
  `10.0.0.5`) is also skipped: start it on `0.0.0.0` or `127.0.0.1`.
- **A machine in red, tunnel down**: the ssh connection failed. Run `ssh -o BatchMode=yes <target> true` in a
  terminal on this machine; it must succeed without prompting for anything. A DevPod workspace that is stopped cannot be
  reached: start it.
- **A red port chip**: no local port could take it: neither its number, nor the next 8, nor a few picked between 20000 and
  29999. The card tries again every 15 seconds.
- **A machine in red, "Ports unreadable"**: install `ss` (`iproute2`) or `netstat` (`net-tools`) on that
  Linux machine; a BusyBox `netstat` without `-p` cannot tell which user opened a port.
- **"Git missing"** (on the remote Windows machine) or **"ssh missing here"** (on this one): install Git for Windows there. If
  the message stays, `sh` is not in the PATH Herdr was started with: add Git's `bin` folder to it, then restart that
  machine. On this one, `ls /usr/bin/ssh` in Git Bash must find ssh.
