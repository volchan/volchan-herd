# Machine stats

[Français](stats-panel.fr.md)

Machine stats shows live CPU, memory and disk usage of the machine the active space runs on (this machine or a
remote one) as three small meters at the top of the window. Hovering over it shows a detailed card: temperature, fans, GPU,
network, battery and the busiest processes, with a 5-minute CPU curve. When the tools that read temperatures and
fans are missing, it offers to install them.

![The Machine stats bar with its hover card](https://raw.githubusercontent.com/volchan/volchan-herd/main/docs/images/stats-panel-card.png)

## Main gestures

| Gesture | Result |
|---|---|
| Hover over the bar | the detailed card |
| Gear in the card | choose the metrics |
| Click the local IP | copy it |

## Where to find it

- **The stats bar**: an island at the top of the left column of the islands layout, above the Files island.
- **The hover card**: hover over the bar; the card drops down under it.
- **Shown metrics**: the gear in the hover card's header, or **Settings** on Machine stats in **Volchan's Herd › Mods**
  (this machine's settings, even when the stats block is hidden; the header's **Volchan's Herd** link goes back).
- **Install the sensors**: never opens by itself. It opens from the **Install** buttons in Shown metrics and from
  **Install sensors** in the Volchan's Herd window (Overview, while a sensor tool is missing).

The bar follows the active space: switch to a space on another machine and it reads that machine immediately.

## Requirements

Nothing is required: CPU, memory, disk, network, battery and processes are read with the system's own tools on
macOS, Linux and Windows, locally or on a remote machine.

Temperatures, fans and some GPU details need extra tools:

| System | Tool | What it adds | Install |
|--------|------|--------------|---------|
| macOS (Apple Silicon) | macmon | CPU and GPU temperature, GPU usage, power. No sudo | `brew install macmon` |
| macOS | iSMC | fans, temperatures (the CPU temperature on Intel Macs), battery details. No sudo | `brew tap dkorunic/tap && brew trust --formula dkorunic/tap/ismc && brew install --formula dkorunic/tap/ismc` |
| Linux | lm-sensors | CPU temperature and fans | `sudo apt install -y lm-sensors && sudo sensors-detect --auto` (`dnf install lm_sensors` / `pacman -S lm_sensors` elsewhere) |
| Windows (x64) | LibreHardwareMonitor | temperatures and fans; must run as administrator | `winget install LibreHardwareMonitor.LibreHardwareMonitor` (then start it as administrator) |
| Linux, Windows | NVIDIA driver (`nvidia-smi`) | GPU usage, video memory and temperature | comes with the driver |

On macOS the tools come from Homebrew: install it from [brew.sh](https://brew.sh) first. The **Install the
sensors** window runs these commands (see below).

Only what can work on the machine is offered. The bar reads the machine's architecture and whether it is a virtual
machine or a container once, then:

- Intel Mac: no macmon (Apple Silicon only); iSMC reads the CPU temperature and the fans.
- Virtual machine, VPS or container (`systemd-detect-virt`, the CPU's hypervisor flag, `/.dockerenv`,
  `/run/.containerenv`, a virtual machine model on Windows): no hardware sensor to read, so nothing is offered;
  temperature and fans say "virtual machine: no hardware sensors" (or "container: …").
- ARM Linux board (Raspberry Pi…): the temperature comes from the system's thermal zones; lm-sensors is not offered.
- Linux without a package manager (a NAS's firmware): no command, the card says lm-sensors can't be installed there.
- Windows on ARM: no LibreHardwareMonitor build, so it is not offered.

## Settings

| Setting | Where | Default |
|---------|-------|---------|
| Metrics shown | Shown metrics, per machine | all on except **Public IP** |
| Reading frequency | Shown metrics, per machine | 2 s |
| Sensors row in Volchan's Herd | **Hide from Overview** in Install the sensors | shown while a tool is missing |

Settings are kept in Herdr's shared state (`~/.config/herdr-app/shared.json`, keys `stats.metrics` and
`stats.sensors`).

## Features

### The stats bar

- Up to three meters, each an icon, a thin bar and a percentage: **CPU** (green), **Memory** (accent),
  **Disk** (the system disk). A metric turned off in the settings disappears from the bar.
- Colours warn: amber from 80%, red from 95% (the value turns red too).
- A server icon on the left means the active space is on a remote machine.
- While the first reading of a machine comes in, its meters are empty.
- Back on a machine already read, its last reading shows at once; older than 10 seconds, it is half dimmed until the
  next one, and its card says how old it is.
- The border lights up on hover.
- It reads every 2 seconds by default (1 to 5 s, see [Settings](#settings)) and pauses while the Herdr window is
  hidden.

### The hover card

- **Header**: a server icon (remote machines), the machine's name (**This machine** for the one Herdr runs on), its system ("mac ·
  macOS 15.2", "Ubuntu 24.04"), uptime ("up 2 d 9 h") and a gear (**Shown metrics**).
- **CPU**: number of cores and load ("12 cores · load 2.29"), CPU temperature ("52 °C", amber from 80 °C, red from
  95 °C), fan speed in RPM, the percentage, and a curve of the last 5 minutes.
- **GPU**: name ("unified memory" on Apple chips; video memory "3.1 / 12 GB" and temperature on NVIDIA), usage and a
  bar.
- **Memory**: "21.8 / 32 GB", swap ("swap 1.6 GB") and a bar.
- **Disk**: "706 / 994 GB", "288 GB free" and a bar. A machine with several disks gets one line per disk, named
  after it ("C:", "D:" on Windows, the volume name on macOS, the mount point on Linux), the system disk first.
  Read: Windows' fixed drives, the Mac's data volume and the drives under /Volumes (no disk images or backups), the
  Linux block devices (no boot partition, snaps or virtual file systems).
- **Network**: connection type (Wi-Fi, Ethernet or interface name), the local IP in an accent chip (click it to copy
  it), download and upload rates with a curve, and a line with the public IP and the ping time when those metrics
  are on ("Public IP 203.0.113.7 · ping 17 ms").
- **Battery**: "on battery · 7 h 32 · 246 cycles", "charging" or "on power", and the level.
- **Processes**: the top 3 by CPU, with their CPU percentage and memory.
- A metric that is on but couldn't be read twice in a row keeps a row, **not read**, with the reason in its tooltip
  ("LibreHardwareMonitor isn't running", "nvidia-smi didn't answer", "no reply from 1.1.1.1", "api.ipify.org didn't
  answer"). No row for what the machine doesn't have: a battery, a GPU, swap, the sensors of a virtual machine. With
  **CPU**, **Memory** or **Network** off, the details they show (temperature, fans, swap, ping, public IP) get their own
  row.
- On a narrow column the card switches to a compact form ("of 32 GB", "7 h 32 left", and only the free space for each disk when there are several), and swap moves to a row of its own.
- Numbers follow the language (decimal comma in French).

![Hover card: full and compact on a Mac, a Linux server above the thresholds, a Windows PC, and a machine that does not answer](https://raw.githubusercontent.com/volchan/volchan-herd/main/docs/images/stats-panel-cards.png)

### Shown metrics

The window applies to the active space's machine (also when opened from Volchan's Herd); each machine keeps its own
choices. The line under the title counts the metrics on ("8 of 12 metrics on"), then says "Applied, already active" for
a few seconds after a change. Every change is saved immediately.

- **Metrics**: twelve rows in two columns, each with its switch on the right:

  | Metric | Detail |
  |--------|--------|
  | **CPU** | %, cores, load, curve |
  | **CPU temperature** | read by macmon, iSMC, lm-sensors or the system |
  | **Fans** | read by the same tools |
  | **Memory** | used / total |
  | **Swap** | next to the memory |
  | **Disk** | per disk: used / total, free |
  | **Network** | throughput, interface, local IP |
  | **Public IP** | calls api.ipify.org (every 10 minutes, or 1 minute after a failure) |
  | **Latency** | ping to 1.1.1.1 |
  | **GPU** | usage, name |
  | **Battery** | level, time left, cycles |
  | **Processes** | top 3 by CPU |

- A metric the machine cannot provide is greyed out, with the reason: "no GPU found", "no battery", "no swap on this
  machine", "no sensor", "no readable fan", "speed not measured by the board", "virtual machine: no hardware sensors",
  "container: no hardware sensors", "no LibreHardwareMonitor for Windows on ARM", "no package manager to install
  lm-sensors".
- On the right of the title: the machine, its system, its architecture and "VM" or "container" when it is one
  ("vps-ubuntu · Ubuntu 24.04 · x86_64 · VM").
- A metric whose tool is missing says so in amber ("needs macmon", "needs iSMC", "needs lm-sensors", "needs
  LibreHardwareMonitor") with an **Install** button (then **Installing…**, **Installed** or **Retry**). One whose tool
  doesn't answer gives the reason in amber too ("LibreHardwareMonitor isn't running").
- Linux with lm-sensors installed but no sensor found: **Detect** runs the sensor detection again
  (**Detecting…**).
- **Reading** › **Reading frequency**: 1 s, 2 s, 3 s, 4 s or 5 s, with "one reading takes 0.4 s on this machine". Shorter
  intervals mean finer curves and a busier machine.
- **Output**: the install console (see below) while a tool installs from this window.
- Footer: **Esc to close** and **Turn all back on** (every metric except Public IP). There is no Close button.

![Shown metrics for a Linux virtual server: temperature and fans greyed out, no hardware sensors](https://raw.githubusercontent.com/volchan/volchan-herd/main/docs/images/stats-panel-settings.png)

### Install the sensors

Opens only on a click (see above), never by itself. The line under
the title gives the status ("2 tools missing", "installing", "everything is installed", "nothing to install",
"Homebrew required", "1 failed"); the machine, its system and its architecture ("VM" or "container" when it is one)
are on the right of the title.

- **Tools**: one card per tool with what it brings, the command it runs, a flag when it needs **sudo** or **admin**,
  and a state chip: **Installed**, **Missing**, **Running**, **Failed**, **Required** (Homebrew), **Provided by the
  driver** (NVIDIA), **Not supported** (the tool can't work on this machine, with the reason), **Waiting**.
- Virtual machine or container: a single **Virtual machine** (or **Container**) card, "No hardware sensors to read
  here: no tool to install", and no install button.
- macOS without Homebrew: a **Homebrew** card says it is needed and links to brew.sh; the main button becomes
  **Open brew.sh**. Herdr does not install Homebrew itself.
- A note per system under the cards. Linux: the terminal opens on the machine and sudo asks for the password; on a
  virtual server, sensors are often missing even after the install. Windows: after the install, start
  LibreHardwareMonitor as administrator and leave it running.
- Buttons: **Hide from Overview** (the **Install sensors** row of Volchan's Herd turns into a quiet line for this
  machine) and **Install** (main). During the install: **Installing…**. **Enter** runs **Install**, **Esc** or the × closes the window.
- **Output**, the install console, shows under the tools: one tab per tool with its state, the number of lines, **Copy**
  (then **Copied**), and the coloured output, which follows the end unless scrolled up. A result line closes each
  run ("macmon installed", "iSMC failed (code 1)").
  - Linux: when sudo asks for a password, a banner "sudo asks for the password of devbox" shows **Open the terminal**. It
    closes the window and shows the install's terminal: type the password there and press Enter (nothing shows while
    typing). The password never goes through Machine stats. Wrong password: sudo asks again in the terminal, and the
    banner says "Password refused, enter it again". The terminal can be closed afterwards, the install continues. The
    sensor detection's questions are answered automatically, and the drivers it finds are loaded now and at every boot
    (`/etc/modules-load.d/herdr-sensors.conf`).
  - Windows: "Windows is waiting for approval: accept the administrator request on the screen of devbox."
- Installs run in background Herdr terminals, all tools at once. The window can be closed: the install continues and
  the bar picks up the new sensors when it ends.
- A failed card says "The install failed (code N). The details are in the output below." or "The terminal closed
  before the install finished.", with **Retry**.

![Install the sensors on a Mac: one tool running, one failed with Retry](https://raw.githubusercontent.com/volchan/volchan-herd/main/docs/images/stats-panel-sensors.png)

## Troubleshooting

- **The machine isn't responding** (card) and **no answer** (amber, in the header): two consecutive readings failed.
  The card says "Last reading 2 min ago. Trying again." (or "No reading yet"). Check that the remote
  machine is connected in Herdr and, for a DevPod workspace, that it is running.
- **No temperature or fan**: the sensor tool is missing (install it from Shown metrics), or the machine has no
  readable sensor (virtual machines and containers never have one: they say so instead of offering an install). On Windows, LibreHardwareMonitor must be running
  as administrator.
- **"needs lm-sensors" after the install** (Linux): click **Detect**, or run `sudo sensors-detect --auto` on the
  machine.
- **Install failed**: open the tool's console tab and read the output; **Copy** puts it on the clipboard.
  Fix the cause (network, package manager lock, password) and click **Retry**.
- **Public IP missing**: the metric is off by default; turn **Public IP** on. It needs `curl` and access to
  api.ipify.org; after a failure it asks again a minute later.
