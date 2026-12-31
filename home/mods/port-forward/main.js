import { View, div, svg, Background, PathBuilder } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { shared, setShared, exec, home, appHome, theme, checking, knownAgents, spaces, readTextFile, writeTextFile, window, notify } from "herdr";
import { dragPress, dragOver } from "./drag.js";
import { t, loadStrings } from "./i18n.js";
import { machineList, sockOf } from "./ssh.js";
import { openLink } from "./open-url.js";
import { islandFill } from "./island.js";
import { slideBlock } from "./slide.js";
import { Waiting, waitRows } from "./waiting.js";

/** @typedef {import("gpui-kit").Element} Element */
/** @typedef {import("gpui-kit").Context} Context */
/** @typedef {import("gpui-kit").AsyncContext} AsyncContext */
/** @typedef {import("gpui-kit").Task} Task */
/** @typedef {import("gpui-kit").Color} Color */
/** @typedef {import("herdr").ExecResult} ExecResult */
/** @typedef {Record<string, Color>} Theme theme()'s tokens: the host types them as plain strings, they are #rrggbb colours */
/** @typedef {{ name: string, target: string, state: string, temporary?: boolean }} Machine a row of `hc machine ls --json` */
/** @typedef {{ kind?: string, folder?: string | null, machine?: string | null }} Where where a link comes from (bin/herdr-open-url) */
/** @typedef {{ url: string, kind: string, folder: string | null }} QueuedUrl a line of the remote open-urls queue */
/** @typedef {QueuedUrl & { machine: string }} Ask a queued page waiting for a click */
/** @typedef {{ to: string, proc: string }} Listener where a listening port is reached on its machine, and its process name */

// Forwards the TCP ports that user processes listen on, on each connected remote machine,
// to 127.0.0.1 over one persistent ssh master per machine: a port the system picked at random only after a click or an
// announcement (real), and a number taken here moves to a free one (place). Opens Plannotator's review servers (found by
// their process name, each on a free port) in the browser when the queue announced them. The queue is
// ~/.local/state/herdr/open-urls on the machine (see TAKE_URLS): a Claude Code artifact opens here by itself, any other
// https page waits for a click. Every page opens through bin/herdr-open-url, in the browser chosen for its kind and
// the folder it comes from on that machine.
const PLANNOTATOR = "plannotator";
/** @typedef {"taken" | "other" | "reserved" | "refused" | "kept"} Why why a port is not at its own number here (i18n port.moved.*) */
/** @typedef {{ why: Why, other?: string }} Reason `other`: the machine whose forward holds the number */
/** @typedef {{ spec: string, local: number, review?: boolean, moved?: Reason | null }} Forward an ssh -L spec, the port it opens here, whether a Plannotator listens there, and why the number moved */
/** @typedef {{ folder: string | null, at: number }} Plan a page the queue announced: where it comes from, and when */
/** @typedef {{ forwarded: Map<number, Forward>, failed: Set<number> }} Forwards a machine's forwards, by remote port, and those no local port could take */
/** @typedef {Record<string, Record<string, number>>} ForwardedMap shared("ports.forwarded"): machine -> remote port -> local port */
/** @typedef {[first: number, last: number]} Range */
/** @typedef {{ busy: Set<number>, v6: Set<number>, reserved: Range[] }} Here this machine's listening ports, those on ::1 among them, and the ranges Windows reserves */
/** @typedef {Record<string, [port: number, local: number][]>} Seen the ports remembered, by machine, the latest last */
/**
 * A connected machine's tunnel: its master's state, forwards, and the pages its queue announced, by remote port.
 * `trouble`: what the machine's name says in red (i18n machine.*); `ports`: its last listing, and `range` the numbers its
 * system picks at random; `locals`: the local number of each live port, kept when the master restarts; `moving`: the
 * ports being forwarded right now; `key`: the fingerprint of the sockets `ports` was listed from, at `listedAt`;
 * `retriedAt`: when the failed ones were last tried.
 * @typedef {Forwards & { up: boolean, checkedAt: number, baselined: boolean, target?: string, plans: Map<number, Plan>,
 *   trouble: "tunnelDown" | "noSsh" | "noSh" | "listFailed" | null,
 *   ports: Map<number, Listener>, range: Range, locals: Map<number, number>, moving: Set<number>, key: string, listedAt: number, retriedAt: number }} MachineState
 */
// A port taken here moves to P+1..P+MOVES, then to RANDOM picks in 20000-29999: Windows reserves whole ranges of the
// dynamic ports (49152-65535) for Hyper-V and WSL, where Plannotator's free port often lands.
const MOVES = 8, RANDOM = 8;
// A machine decides what it lists: output read, ports listed, and ports forwarded at most (each one runs commands here).
const OUT_MAX = 256 * 1024, LISTED_MAX = 500, FORWARDS_MAX = 50;

/**
 * The local ports to try for a remote port, in order: its own number, the next MOVES, then RANDOM picks below the dynamic range.
 * @param {number} p
 * @param {() => number} [rnd]
 * @returns {number[]}
 */
function localPorts(p, rnd = Math.random) {
  return [...Array.from({ length: MOVES + 1 }, (_, i) => p + i), ...Array.from({ length: RANDOM }, () => 20000 + Math.floor(rnd() * 10000))];
}
/**
 * Where a remote port can go here: the free local ports to try, the one it had last first, and why its own number is not free.
 * @param {number} p
 * @param {number | undefined} last
 * @param {Here} here
 * @param {Set<number>} mine the machine's other ports: their own numbers are left to them
 * @param {Map<number, string>} held local port -> the machine forwarded there, or about to be
 * @param {() => number} [rnd]
 * @returns {{ tries: number[], reason: Reason | null }}
 */
function place(p, last, here, mine, held, rnd) {
  /** @param {number} q */
  const reserved = (q) => here.reserved.some(([a, b]) => q >= a && q <= b);
  /** @param {number} q */
  const free = (q) => q <= 65535 && !here.busy.has(q) && !held.has(q) && !reserved(q) && (q === p || !mine.has(q));
  /** @type {Reason | null} */
  let reason = null;
  if (held.has(p)) reason = { why: "other", other: held.get(p) };
  else if (here.busy.has(p)) reason = { why: "taken" };
  else if (reserved(p)) reason = { why: "reserved" };
  return { tries: [...new Set([...(last ? [last] : []), ...localPorts(p, rnd)])].filter(free), reason };
}
// The ports a system hands out when a program asks for any (test browsers' debugging ports, tools' internal servers). Some
// servers widen the range down to 1024: below LOWEST a port counts as chosen anyway.
/** @type {Range} */
const DEFAULT_RANGE = [49152, 65535];
const LOWEST = 10000;
/**
 * The listing's "range first last" line; none or unreadable: DEFAULT_RANGE.
 * @param {string} out
 * @returns {Range}
 */
function parseRange(out) {
  const m = /^range[ \t]+(\d+)[ \t]+(\d+)\s*$/m.exec(out), a = Number(m?.[1]), b = Number(m?.[2]);
  return a > 0 && a < b && b <= 65535 ? [Math.max(a, LOWEST), b] : DEFAULT_RANGE;
}
/** @param {MachineState} st @param {number} p @returns {boolean} the machine's system may have picked this number at random */
const inRange = ({ range: [first, last] }, p) => p >= first && p <= last;
/**
 * Whether a listed port is forwarded: a chosen number; a random one only if a Plannotator holds it, the queue announced
 * it, or it is kept (a click, or an earlier announcement).
 * @param {string} machine
 * @param {MachineState} st
 * @param {number} p
 * @returns {boolean}
 */
const real = (machine, st, p) => st.ports.has(p) && (!inRange(st, p) || st.ports.get(p).proc === PLANNOTATOR || st.plans.has(p) || lastLocal(machine, p) !== undefined);
/**
 * The machine's list: the ports its system picked at random, kept (forwarded) or not, by number. Reviews are chips only.
 * @param {string} machine
 * @param {MachineState} st
 * @returns {{ port: number, proc: string, kept: boolean }[]}
 */
const randomPorts = (machine, st) => [...st.ports].filter(([p, { proc }]) => inRange(st, p) && proc !== PLANNOTATOR)
  .map(([port, { proc }]) => ({ port, proc, kept: real(machine, st, port) })).sort((a, b) => a.port - b.port);
// The random ports kept, the chosen ones that moved, and their number here, in data/port-forward/seen.json: numbers and machine names only.
const SEEN_PORTS = 50, SEEN_MACHINES = 20;
const seenPath = () => `${appHome()}/data/port-forward/seen.json`;
/** @type {Seen} */
let seen = {};
/** @param {string | null} text @returns {Seen} */
function parseSeen(text) {
  /** @param {unknown} n */
  const port = (n) => Number.isInteger(n) && Number(n) >= 1024 && Number(n) <= 65535;
  try {
    return Object.fromEntries(Object.entries(JSON.parse(text ?? "{}")).filter(([, l]) => Array.isArray(l)).map(([m, l]) => [m, l.filter((/** @type {unknown} */ e) => Array.isArray(e) && e.length === 2 && e.every(port))]));
  } catch { return {}; }
}
/**
 * `all` with this port as the machine's latest, or without it (null); past SEEN_PORTS and SEEN_MACHINES the oldest go.
 * @param {Seen} all
 * @param {string} machine
 * @param {number} port
 * @param {number | null} local
 * @returns {Seen}
 */
function remember(all, machine, port, local) {
  const { [machine]: old = [], ...rest } = all;
  /** @type {[number, number][]} */
  const list = [...old.filter(([p]) => p !== port), ...(local === null ? [] : [/** @type {[number, number]} */ ([port, local])])].slice(-SEEN_PORTS);
  return Object.fromEntries([...Object.entries(rest), [machine, list]].slice(-SEEN_MACHINES));
}
/** @param {string} machine @param {number} port @returns {number | undefined} */
const lastLocal = (machine, port) => seen[machine]?.find(([p]) => p === port)?.[1];
/** @type {Promise<unknown>} one write at a time */
let saving = Promise.resolve();
/** @param {string} machine @param {number} port @param {number | null} local @returns {Promise<unknown>} */
function saveSeen(machine, port, local) {
  seen = remember(seen, machine, port, local);
  return saving = saving.then(async () => {
    // Read again: another window writes it too.
    const old = await readTextFile(seenPath()).catch(() => /** @type {null} */ (null));
    await writeTextFile(seenPath(), JSON.stringify(remember(parseSeen(old), machine, port, local)), old);
  }).catch(() => {});
}
const BLOCK = "ports", PAD_Y = 10;
// Coding agents' own servers (IDE bridges, local MCP) aren't the person's: every agent Herdr knows, by command and process name.
// ssh listeners are forwards (this mod's own on a machine running Herdr) and devpod-cli's are its ssh proxy: forwarding them chains tunnels.
/** @type {Set<string>} */
const IGNORED_PROCESSES = new Set(["claude", "ssh", "devpod-cli"]);
const OPTS = "-o BatchMode=yes -o ConnectTimeout=10 -o ServerAliveInterval=15 -o ServerAliveCountMax=3";
const dir = () => `${home()}/.local/state/herdr-ports`;

// Listening TCP ports of processes started in Herdr terminals (under herdr-core; on Linux and macOS also those that left
// that tree, like Plannotator's detached server or a background agent's, found by their HC_TERMINAL_ID), as `ss -ltnpH` rows: the machine's
// own services and apps stay out. Linux: ss, else netstat (net-tools, BusyBox); macOS: lsof; Windows (Git Bash's sh):
// PowerShell and netstat (a listening row is one whose peer port is 0: the state's name is translated). Exit 3: nothing
// here can list them. First, "key ...": a fingerprint of the listening sockets and their owners, cheap to take; when it is still $1, "same"
// and nothing else (a whole listing costs 0.45 s of CPU on Windows, 0.2 on macOS, 0.04 on Linux). Then "range first last":
// the ports the system picks at random.
const LIST_PORTS = `u=$(uname -s 2>/dev/null)
k=$(case "$u" in
  (Linux) awk '$4 == "0A" { print $2, $10 }' /proc/net/tcp /proc/net/tcp6 ;;
  (Darwin) netstat -anvp tcp | awk '/LISTEN/' ;;
  (MINGW*|MSYS*|CYGWIN*) netstat -ano | awk '$3 ~ /:0$/ { print $2, $NF }' ;;
esac 2>/dev/null)
[ -n "$k" ] && k=$(printf %s "$k" | cksum 2>/dev/null)
[ -n "$k" ] && [ "$k" = "$1" ] && { echo same; exit 0; }
echo "key $k"
[ "$u" = Linux ] && echo range $(cat /proc/sys/net/ipv4/ip_local_port_range 2>/dev/null)
[ "$u" = Darwin ] && echo range $(sysctl -n net.inet.ip.portrange.first net.inet.ip.portrange.last 2>/dev/null)
rows() { awk '{ a = $1; k = split(a, x, ":"); if (k > 2 && a !~ /^[[]/) a = "[" substr(a, 1, length(a) - length(x[k]) - 1) "]:" x[k]; printf "LISTEN 0 0 %s 0.0.0.0:* users:((\\"%s\\",pid=%s,fd=0))\\n", a, $2, $3 }'; }
procs() { ps -axo pid=,ppid=,comm= 2>/dev/null || ps -o pid,ppid,comm 2>/dev/null; [ "$u" = Linux ] && grep -ls HC_TERMINAL_ID= /proc/[0-9]*/environ | sed 's|^/proc/\\([0-9]*\\)/.*|term \\1|'
  [ "$u" = Darwin ] && ps -wwEax -o pid=,command= 2>/dev/null | awk '/ HC_TERMINAL_ID=/ { print "term", $1 }'; echo ---; }
herdr() { awk '
  $0 == "---" { ps = 1; for (n = 1; n;) { n = 0; for (k in up) if (!(k in mine) && (up[k] in mine)) { mine[k] = 1; n = 1 } } next }
  !ps && $1 == "term" { mine[$2] = 1; next }
  !ps { up[$1] = $2; c = $0; sub(/^ *[0-9]+ +[0-9]+ +/, "", c); if (c ~ /herdr-core$/) mine[$1] = 1; next }
  { s = $0; while (match(s, /pid=[0-9]+/)) { p = substr(s, RSTART + 4, RLENGTH - 4); if (p in mine) { print; next } s = substr(s, RSTART + RLENGTH) } }'; }
if [ "$u" = Linux ]; then
  if command -v ss >/dev/null 2>&1; then l=$(ss -ltnpH 2>/dev/null) || exit 3
  else n=$(netstat -ltnp 2>/dev/null) || exit 3; l=$(printf '%s\\n' "$n" | awk '$6 == "LISTEN" && split($7, p, "/") == 2 { print $4, p[2], p[1] }' | rows); fi
  { procs; printf '%s\\n' "$l"; } | herdr; exit 0
fi
if [ "$u" = Darwin ]; then
  command -v lsof >/dev/null 2>&1 || exit 3
  l=$(lsof +c0 -nP -iTCP -sTCP:LISTEN 2>/dev/null | awk '$10 == "(LISTEN)" { a = $9; if ($5 == "IPv6" && a ~ /^[*]:/) a = "[::]" substr(a, 2); print a, $1, $2 }' | rows)
  { procs; printf '%s\\n' "$l"; } | herdr; exit 0
fi
case "$u" in (MINGW*|MSYS*|CYGWIN*) ;; (*) exit 3 ;; esac
exec powershell.exe -NoProfile -Command - <<'PS'
$r = [regex]::Matches((netsh int ipv4 show dynamicport tcp | Out-String), ':\\s*(\\d+)'); if ($r.Count -eq 2) { $a = [int]$r[0].Groups[1].Value; 'range {0} {1}' -f $a, ($a + [int]$r[1].Groups[1].Value - 1) }
$ps = Get-CimInstance Win32_Process -Property ProcessId,ParentProcessId,Name; if (-not $ps) { exit 3 }
$kids = @{}; foreach ($p in $ps) { $kids[[int]$p.ParentProcessId] += @($p) }
$mine = @{}; $todo = [Collections.Queue]::new(); $ps | ? Name -eq 'herdr-core.exe' | % { $todo.Enqueue($_) }
while ($todo.Count) { $p = $todo.Dequeue(); foreach ($k in $kids[[int]$p.ProcessId]) { if (-not $mine.ContainsKey([int]$k.ProcessId)) { $mine[[int]$k.ProcessId] = $k.Name -replace '\\.exe$',''; $todo.Enqueue($k) } } }
netstat -ano | % { $f = -split $_; if ($f[0] -eq 'TCP' -and $f[2] -match ':0$' -and $mine.ContainsKey([int]$f[-1])) { 'LISTEN 0 0 {0} 0.0.0.0:* users:(("{1}",pid={2},fd=0))' -f $f[1], $mine[[int]$f[-1]], $f[-1] } }
PS`;

// This machine's sockets, whoever owns them, and the ranges Windows reserves. Asked before a forward: macOS and Windows let
// ssh bind 127.0.0.1 over a program listening on every address, and a program on ::1 alone wins localhost in a browser.
const LIST_HERE = `u=$(uname -s 2>/dev/null)
[ "$u" = Linux ] && exec cat /proc/net/tcp /proc/net/tcp6
[ "$u" = Darwin ] && exec /usr/sbin/netstat -anp tcp
netstat -an; netsh int ipv4 show excludedportrange protocol=tcp`;
/**
 * LIST_HERE's output: /proc/net/tcp rows (hexadecimal, 0A: listening), netstat rows (macOS "*.80 *.*", Windows
 * "[::]:80 [::]:0") and netsh's "first last" rows. Only addresses localhost reaches count.
 * @param {string} out
 * @returns {Here}
 */
function parseHere(out) {
  /** @type {Here} */
  const here = { busy: new Set(), v6: new Set(), reserved: [] };
  for (const line of out.split("\n")) {
    const range = /^\s*(\d+)\s+(\d+)\s*\*?\s*$/.exec(line);
    if (range) { here.reserved.push([Number(range[1]), Number(range[2])]); continue; }
    const hex = /^\s*\d+: ([0-9A-F]+):([0-9A-F]{4}) \S+ 0A /.exec(line);
    const row = /^\s*(tcp\w*)\s+(?:\d+\s+\d+\s+)?(\S+)[.:](\d+)\s+(?:\*\.\*|\S+:0)\s/i.exec(line);
    if (hex ? !/^(0+|0100007F|0{24}01000000|0{16}FFFF00000100007F)$/.test(hex[1]) : !row || !/^(\*|0\.0\.0\.0|127\.0\.0\.1|\[?::1?\]?)$/.test(row[2])) continue;
    const port = hex ? parseInt(hex[2], 16) : Number(row[3]);
    here.busy.add(port);
    if (hex ? hex[1].length === 32 && !hex[1].includes("FFFF") : row[1].endsWith("6") || row[2].includes(":")) here.v6.add(port);
  }
  return here;
}
/** @returns {Promise<Here | null>} null: unreadable (each system prints a header at least) */
const listHere = () => exec("sh", ["-c", LIST_HERE]).then((r) => (r.stdout.trim() ? parseHere(r.stdout) : null), () => /** @type {null} */ (null));
/**
 * The address of a forwarded port: localhost, or 127.0.0.1 when a program here has since taken the number on ::1.
 * @param {number} local
 * @returns {Promise<string>}
 */
const urlOf = async (local) => `http://${(await listHere())?.v6.has(local) ? "127.0.0.1" : "localhost"}:${local}`;
/**
 * A request to a machine's ssh master (-O check, forward, cancel). /usr/bin/ssh: on Windows a bare "ssh" is Windows'
 * OpenSSH, which has no control master (-M, -S, -O); Git's has.
 * @param {string} machine
 * @param {string} target
 * @param {...string} args
 * @returns {Promise<ExecResult>}
 */
const master = (machine, target, ...args) => exec("sh", ["-c", '/usr/bin/ssh "$@"', "ssh", "-S", sockOf(machine), ...args, "--", target])
  .catch((e) => ({ code: -1, stdout: "", stderr: String(e) }));
// Stops a machine's ssh master and waits until it is gone (2 s at most): its ports would still look taken.
const STOP_MASTER = `m=$(/usr/bin/ssh -S "$1" -O check -- "$2" 2>&1); /usr/bin/ssh -S "$1" -O exit -- "$2" 2>/dev/null
p=\${m##*pid=}; p=\${p%%)*}; i=0; while [ "$p" != "$m" ] && [ $i -lt 20 ] && kill -0 "$p" 2>/dev/null; do /bin/sleep 0.1; i=$((i + 1)); done`;
/** @param {string} machine @param {string} target @param {string} [sock] @returns {Promise<unknown>} */
const stopMaster = (machine, target, sock = sockOf(machine)) => exec("sh", ["-c", STOP_MASTER, "sh", sock, target]).catch(() => {});

// URLs queued on the machine by programs that should open them here (Claude Code's artifact hook):
// taken atomically so a URL written meanwhile waits for the next poll. $2: the seconds since this Herdr was in front on a
// space of that machine. "viewed" keeps the latest such moment of all its Herdrs: herdr-open-url reads it there, and a Herdr
// used less recently leaves a new page 10 seconds to the others. What is made there is its owner's only.
const TAKE_URLS = `d="$HOME/.local/state/herdr"; f="$d/open-urls"; now=$(date +%s); mine=$((now - \${2:-now})); [ $mine -gt 0 ] || mine=0
last=$(cat "$d/viewed" 2>/dev/null); case $last in ""|*[!0-9]*) last=-1;; esac; [ $last -le $now ] || last=-1
[ $mine -le $last ] || (umask 077; mkdir -p "$d" && echo $mine > "$d/viewed")
[ -s "$f" ] || exit 0
[ $mine -ge $((last - 10)) ] || { at=$(date -r "$f" +%s) && [ $((now - at)) -lt 10 ] && exit 0; }
mv -f "$f" "$f.$$" && cat "$f.$$" && rm -f "$f.$$"`;
// Both in one remote exec; subshells because each script exits or execs.
const SEP = "---herdr-ports---";
const TAKE_URLS_AND_PORTS = `(${TAKE_URLS})\necho; echo ${SEP}\n(${LIST_PORTS}\n)`;
// Any process on a remote machine can write the queue: https pages only, no shell metacharacters. The host (1) is what the
// person judges: small ASCII letters (herdr-open-url sends punycode), no user@ part before it, no longer than a name can be,
// and an IP address in its usual form only (a browser reads 2130706433 or 0x7f.1 as 127.0.0.1).
const QUEUED_URL = /^https:\/\/(?=[^/]{1,259}\/)((?:(?:[a-z0-9_-]+\.)*[a-z][a-z0-9_-]*|(?:(?:0|[1-9]\d{0,2})\.){3}(?:0|[1-9]\d{0,2}))(?::\d{1,5})?)\/[\w\-./?=&%#~:+]*$/;
// The one page that opens without a click: an artifact's own address (ARTIFACT in bin/herdr-open-url), nothing after it.
// The others (a sign-in or an authorization page...) act on the person's account.
const ARTIFACT = /^https:\/\/claude\.ai\/(?:code\/)?artifact\/[\w-]+$/;
const REVIEW_URL = /^http:\/\/(?:localhost|127\.0\.0\.1):(\d{1,5})(?:\/|$)/;
// "/artifact/x/../../oauth": the browser goes elsewhere than the address reads.
const DOT_SEGMENT = /^[^?#]*\/(?:\.|%2e){1,2}(?:[/?#]|$)/i;
const URL_MAX = 2048, ASKS_MAX = 3, ASK_HOLD_MS = 700;
// Pages of one machine that open by themselves within a minute, artifacts and reviews together: past it, an artifact asks
// and a review stays a chip.
const ALONE_MAX = 3;
// A card shows six lines of an address: a longer one scrolls, and fades at the bottom.
const URL_H = 6 * 16, FADE_H = 16;
// A poll of every machine, a check of its master (and a whole listing even if its sockets look the same), and a new try of
// what failed: a dead tunnel, a port no number here could take.
const POLL_MS = 5000, CHECK_MS = 60000, RETRY_MS = 15000;
// A queue line: "url<TAB>kind<TAB>folder" (bin/herdr-open-url), or the URL alone. The folder: absolute, no control
// nor invisible or bidi characters, else none. A localhost line opens nothing by itself: it announces the review server on
// its port (for PLAN_MS), whatever its kind (older herdr-open-url only named port 19432 plannotator).
const KINDS = new Set(["all", "claude", "plannotator", "ports"]), PLAN_MS = 30000;
/** @param {string} line @returns {QueuedUrl} */
function queued(line) {
  const [url = "", kind = "all", folder = ""] = line.split("\t");
  const ok = folder.length < 4096 && !/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u.test(folder) && (folder.startsWith("/") || /^[a-z]:[\\/]/i.test(folder));
  return { url: url.trim(), kind: KINDS.has(kind) ? kind : "all", folder: ok ? folder : null };
}
/**
 * What a queued line may do: "open" by itself, "ask" for a click, announce a "review", or nothing (null).
 * @param {QueuedUrl} line
 * @returns {"open" | "ask" | "review" | null}
 */
function decide({ url, kind }) {
  if (REVIEW_URL.test(url)) return "review";
  if (kind === "plannotator" || url.length > URL_MAX || !QUEUED_URL.test(url) || DOT_SEGMENT.test(url)) return null;
  return ARTIFACT.test(url) ? "open" : "ask";
}
/**
 * The reviews to open now: announced less than PLAN_MS ago, on a forwarded port where a Plannotator listens. Each
 * announcement opens one page; used and old ones are dropped. The line and the port come in either order.
 * @param {Map<number, Plan>} plans by remote port
 * @param {Map<number, Forward>} forwarded
 * @param {number} now
 * @returns {{ local: number, folder: string | null }[]}
 */
function announced(plans, forwarded, now) {
  const out = [];
  for (const [port, { folder, at }] of [...plans]) {
    const f = forwarded.get(port), old = now - at >= PLAN_MS;
    if (old || f?.review) plans.delete(port);
    if (!old && f?.review) out.push({ local: f.local, folder });
  }
  return out;
}
// The active space's folder when it lives on that machine (where a clicked port most likely comes from).
/** @param {string | null} machine @returns {string | null} */
const spaceFolder = (machine) => { const s = spaces().find((x) => x.active); return s && (s.machine ?? null) === machine && s.folder ? s.folder : null; };
/** @type {Map<string, number>} machine -> when this window was last in front on a space of it */
const inFront = new Map();
/** @param {string} machine @returns {string} the seconds since then; never: since 1970 */
const sinceFront = (machine) => String(Math.round((Date.now() - (inFront.get(machine) ?? 0)) / 1000));
/** @param {Context} cx @param {string} url @param {Where} where @returns {Promise<void>} */
const open = (cx, url, where) => openLink(url, where, () => cx.open_url(url));

// `ss -ltnpH` rows: State Recv-Q Send-Q Local Peer Process, as port -> { to, proc }. Only ports of a visible
// (same-user) process count: that leaves out the machine's own services.
/**
 * @param {string} out
 * @returns {Map<number, Listener>}
 */
function parsePorts(out) {
  const ports = new Map();
  for (const line of out.split("\n")) {
    const f = line.trim().split(/\s+/);
    const m = f.length >= 5 ? /^(.*):(\d+)$/.exec(f[3]) : null;
    // The name is shown: no control, invisible or bidi characters. lsof writes a space as \\x20.
    const proc = /\(\("([^"]+)"/.exec(line)?.[1].replaceAll("\\x20", " ").replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, "").slice(0, 64);
    // Claude Code's native build runs as its version number (~/.local/share/claude/versions/2.1.357).
    if (!m || !proc || IGNORED_PROCESSES.has(proc) || /^\d+(\.\d+)+$/.test(proc)) continue;
    const port = Number(m[2]);
    // An address of the network only is not reached through ssh's localhost. Older ss: no brackets.
    const v6 = /^(\[::1?\]|::1?)$/.test(m[1]);
    if (port < 1024 || port > 65535 || (!v6 && !/^(\*|0\.0\.0\.0|127\.0\.0\.1|\[::ffff:127\.0\.0\.1\])$/.test(m[1]))) continue;
    // An IPv6-only listener is reached at ::1; anything else at 127.0.0.1 (Windows resolves localhost to ::1 first).
    if (!v6 || !ports.has(port)) ports.set(port, { to: v6 ? "[::1]" : "127.0.0.1", proc });
    if (ports.size >= LISTED_MAX) break;
  }
  return ports;
}

// One set for every view of this mod: each view drains the queue, a URL opens once.
/** @type {Set<string>} */
const opened = new Set();
/** @type {Map<string, number[]>} machine -> when its last pages opened by themselves */
const alone = new Map();
/** Whether one more page of this machine may open by itself now; counts it. @param {string} machine @returns {boolean} */
function opensAlone(machine) {
  const now = Date.now(), last = (alone.get(machine) ?? []).filter((at) => Math.abs(now - at) < 60000);
  const free = last.length < ALONE_MAX;
  alone.set(machine, free ? [...last, now] : last);
  return free;
}
// The pages waiting for a click, at most ASKS_MAX per machine (one can't crowd out another's): more are dropped, and a
// notification says so once until one of them is answered.
/** @type {Ask[]} */
const asks = [];
/** @type {Set<string>} the machines it was said for */
const dropped = new Set();
/** @type {number} when asks last changed: once that is drawn, the buttons wait ASK_HOLD_MS (a double click, a chip that slid away) */
let asksAt = 0;

export default class PortForward extends View {
  /** @param {import("gpui-shell").Props} _props @param {AsyncContext} cx */
  init(_props, cx) {
    /** @type {Map<string, MachineState>} by machine name */
    this.machines = new Map();
    /** @type {boolean} the machines are being asked for */
    this.busy = false;
    /** @type {Set<string>} the machines still being read (or left): the next poll passes them, a slow one delays no other */
    this.reading = new Set();
    /** @type {string[] | null} the connected machines, once asked */
    this.listed = null;
    /** @type {Set<string>} the machines read once */
    this.answered = new Set();
    /** @type {boolean} every connected machine has answered: only then is "no port" true */
    this.settled = false;
    this.wait = new Waiting();
    /** @type {Map<number, string>} local port -> the machine asking ssh for it: two at once never want the same */
    this.claimed = new Map();
    /** @type {boolean | undefined} the last render showed the wait */
    this.pending;
    /** @type {string} what the last render showed (see shows) */
    this.drawn = "";
    /** @type {Promise<unknown> | undefined} the state folder's mkdir, run once */
    this.dirMade = undefined;
    /** @type {number | undefined} the block's last fitted height */
    this.fittedPx = undefined;
    /** @type {Task | null} */
    this.slideTask = null;
    /** @type {boolean} the block was sized once (the first resize is instant) */
    this.slid = false;
    /** @type {string} the last ports.forwarded published, as JSON */
    this.published = "";
    /** @type {string | null} the machine whose random ports are listed */
    this.unfolded = null;
    /** @type {number} the last click on a line of that list */
    this.pickedAt = 0;
    /** @type {Ask | null} the card whose address is longer than its box */
    this.longAsk = null;
    /** @type {number} the asksAt on screen */
    this.asksDrawn = 0;
    /** @type {number} when it was drawn: later than asksAt when the block was hidden */
    this.asksDrawnAt = 0;
    if (checking()) return;
    /** @type {Promise<void>} a notification of the first poll needs them */
    this.stringsRead = loadStrings().catch(() => {});
    cx.spawn(async (cx) => { await this.stringsRead; cx.notify(); });
    // `match` (other process names of an agent) is read when present: the host's Program type doesn't declare it.
    cx.spawn(async () => { for (const a of /** @type {{ run?: string[], match?: string[] }[]} */ (await knownAgents().catch(() => /** @type {never[]} */ ([])))) for (const n of [a.run?.[0], ...(a.match ?? [])]) if (n) IGNORED_PROCESSES.add(n); });
    /** @type {Promise<void> | undefined} seen.json, read once */
    this.seenRead = readTextFile(seenPath()).then((text) => { seen = parseSeen(text); }, () => {});
    this.wait.start(cx);
    this.poll(cx);
    cx.timer.every(POLL_MS, (cx) => this.poll(cx));
  }

  /** @param {AsyncContext} cx @returns {void} */
  settle(cx) {
    this.settled = Boolean(this.listed?.every((name) => this.answered.has(name)));
    if (this.settled) this.wait.done();
    else this.wait.start(cx);
  }

  /** @param {AsyncContext} cx @returns {void} */
  poll(cx) {
    const on = window()?.active && spaces().find((s) => s.active)?.machine;
    if (on) inFront.set(on, Date.now());
    if (this.busy) return;
    this.busy = true;
    cx.spawn(async (cx) => {
      try {
        await (this.dirMade ??= exec("mkdir", ["-p", dir()]).catch(() => {}));
        await this.seenRead;
        await this.stringsRead;
        const list = /** @type {Machine[]} */ (await machineList()).filter((m) => !m.temporary && m.state === "connected");
        for (const [name, st] of [...this.machines]) {
          if (!list.some((m) => m.name === name)) this.turn(name, cx, async () => { if (st.target) await stopMaster(name, st.target); this.machines.delete(name); this.answered.delete(name); }, true);
        }
        for (const m of list) this.turn(m.name, cx, (cx) => this.sync(m, cx));
        this.listed = list.map((m) => m.name);
        this.settle(cx);
      } catch {}
      this.busy = false;
      this.refresh(cx);
    });
  }

  /** One job at a time per machine, all machines at once. @param {string} name @param {AsyncContext} cx @param {(cx: AsyncContext) => Promise<void>} job @param {boolean} [leaving] a clean-up, which is no answer @returns {void} */
  turn(name, cx, job, leaving = false) {
    if (this.reading.has(name)) return;
    this.reading.add(name);
    cx.spawn(async (cx) => {
      await job(cx).catch(() => {});
      this.reading.delete(name);
      if (!leaving && this.listed?.includes(name)) this.answered.add(name); // one that left is read again when it comes back
      this.settle(cx);
      this.refresh(cx);
    });
  }

  /** Publishes the forwards, and draws again only if the card would change. @param {AsyncContext} cx @returns {void} */
  refresh(cx) {
    this.publish();
    const now = this.shows();
    if (now === this.drawn) return;
    this.drawn = now;
    cx.notify();
  }

  /** @returns {string | undefined} the first machine still to answer */
  late() { return this.listed?.find((name) => !this.answered.has(name)); }

  /** What the card shows, as text: of the random ports, their count unless the list is open. @returns {string} */
  shows() {
    return JSON.stringify([asksAt, this.settled, this.late(), [...this.machines].map(([name, st]) => {
      const random = randomPorts(name, st);
      return [name, st.trouble, [...st.forwarded].map(([p, f]) => [p, f.local, f.moved]), [...st.failed],
        this.unfolded === name ? random : [random.length > 0, random.filter((l) => !l.kept).length]];
    })]);
  }

  /** @param {Machine} m @param {AsyncContext} cx @returns {Promise<void>} */
  async sync(m, cx) {
    const fresh = !this.machines.has(m.name);
    /** @type {MachineState} */
    const st = this.machines.get(m.name) ?? { up: false, checkedAt: 0, forwarded: new Map(), failed: new Set(), baselined: false, plans: new Map(),
      trouble: null, ports: new Map(), range: DEFAULT_RANGE, locals: new Map(), moving: new Set(), key: "", listedAt: 0, retriedAt: 0 };
    st.target = m.target;
    this.machines.set(m.name, st);
    let noSh = false;
    const remote = await exec("sh", ["-c", TAKE_URLS_AND_PORTS, "sh", Date.now() - st.listedAt < CHECK_MS ? st.key : "", sinceFront(m.name)], { on: m.name })
      .catch((e) => { noSh = String(e).includes("cannot start sh"); return /** @type {ExecResult | null} */ (null); });
    const [queue, listed] = (remote?.stdout ?? "").slice(0, OUT_MAX).split(SEP);
    for (const line of (queue ?? "").split(/\r?\n/).map(queued)) {
      const { url, kind, folder } = line;
      let what = decide(line);
      if (what === "open" && !opened.has(url)) {
        // Found at the first reading, it may be hours old: it asks.
        if (fresh || !opensAlone(m.name)) what = "ask"; else { opened.add(url); open(cx, url, { kind, folder, machine: m.name }); }
      }
      if (what === "ask") {
        const mine = asks.filter((a) => a.machine === m.name);
        if (mine.some((a) => a.url === url)) continue;
        if (mine.length < ASKS_MAX) { opened.add(url); asks.push({ ...line, machine: m.name }); asksAt = Date.now(); }
        else if (!dropped.has(m.name)) { dropped.add(m.name); notify({ title: t("ask.dropped", { machine: m.name }), body: t("ask.droppedBody"), level: "warning", timeout: 9000 }); }
      }
      // Lines read before the first listing may be hours old: their reviews stay chips.
      if (what === "review" && st.baselined) st.plans.set(Number(REVIEW_URL.exec(url)[1]), { folder, at: Date.now() });
    }
    // Drawn at once: what follows may take seconds.
    this.refresh(cx);
    await this.openReviews(m.name, st, cx);
    const read = remote?.code === 0 && listed !== undefined;
    // Kept even when the tunnel is down: the next poll asks for the changes only.
    if (read && listed.trim() !== "same") {
      st.ports = parsePorts(listed);
      st.range = parseRange(listed);
      st.key = /^key (\d{1,20} \d{1,20})\s*$/m.exec(listed)?.[1] ?? "";
      st.listedAt = Date.now();
    }
    const sock = sockOf(m.name);
    /** @param {...string} args */
    const ssh = (...args) => master(m.name, m.target, ...args);
    // A master left by an earlier load of this mod still holds forwards this one doesn't know: start it again empty.
    if (fresh) {
      await stopMaster(m.name, m.target);
      // Nor the one of an older version, which named the path so, unless that path is a machine's own.
      const old = `${dir()}/${m.name.replace(/[^\w-]/g, "_")}.sock`;
      if (![...this.machines.keys()].some((name) => sockOf(name).toLowerCase() === old.toLowerCase())) await stopMaster(m.name, m.target, old);
    }
    if (Date.now() - st.checkedAt >= (st.up ? CHECK_MS : RETRY_MS)) {
      let check = await ssh("-O", "check");
      if (check.code !== 0) {
        st.forwarded.clear(); st.failed.clear();
        // A socket left by a dead master makes ssh fall back to a plain connection that never exits.
        await exec("sh", ["-c", 's=$1 t=$2; shift 2; rm -f "$s"; /usr/bin/ssh -fNM -S "$s" "$@" -- "$t" >/dev/null 2>&1', "sh", sock, m.target, ...OPTS.split(" ").filter(Boolean)]).catch(() => {});
        check = await ssh("-O", "check");
      }
      st.up = check.code === 0;
      st.checkedAt = Date.now();
      if (!st.up) {
        const found = await exec("sh", ["-c", "command -v /usr/bin/ssh"]).catch(() => /** @type {null} */ (null));
        st.trouble = found?.code === 0 ? "tunnelDown" : "noSsh";
      }
    }
    if (!st.up) return;
    if (!remote) { st.trouble = noSh ? "noSh" : null; return; }
    st.trouble = read ? null : "listFailed";
    if (!read) return;
    for (const p of [...st.forwarded.keys()]) if (!real(m.name, st, p)) await this.release(m.name, st, p);
    for (const p of [...st.failed]) if (!real(m.name, st, p)) st.failed.delete(p);
    for (const p of [...st.locals.keys()]) if (!st.ports.has(p)) st.locals.delete(p);
    // A failed port is tried again from time to time: a number may be free by now.
    const retry = Date.now() - st.retriedAt >= RETRY_MS;
    if (retry) st.retriedAt = Date.now();
    for (const p of [...st.ports.keys()]) if (real(m.name, st, p) && (retry || !st.failed.has(p)) && !(await this.forward(m.name, st, p))) break;
    st.baselined = true;
    await this.openReviews(m.name, st, cx);
  }

  /**
   * Forwards a port, on its own number here or the first free one after; one that cannot be is in `failed`.
   * @param {string} machine
   * @param {MachineState} st
   * @param {number} p
   * @returns {Promise<boolean>} false: the ssh master died, the next listing starts it again
   */
  async forward(machine, st, p) {
    const { to, proc } = st.ports.get(p), review = proc === PLANNOTATOR, current = st.forwarded.get(p);
    if (current) { current.review = review; return true; }
    if (st.moving.has(p) || (!st.failed.has(p) && st.forwarded.size + st.failed.size >= FORWARDS_MAX)) return true;
    st.moving.add(p);
    try {
      const here = await listHere(), last = st.locals.get(p) ?? lastLocal(machine, p);
      // Never blind: ssh could take the number of a program of this machine.
      if (!here) { st.failed.add(p); return true; }
      const held = new Map([...this.claimed, ...[...this.machines].flatMap(([name, o]) => [...o.forwarded.values()].map((f) => /** @type {[number, string]} */ ([f.local, name])))]);
      const { tries, reason } = place(p, last, here, new Set([...st.ports.keys()].filter((q) => real(machine, st, q))), held);
      let local = 0, spec = "";
      for (const q of tries) {
        if (this.claimed.has(q)) continue;
        this.claimed.set(q, machine);
        spec = `127.0.0.1:${q}:${to}:${p}`;
        const { code } = await master(machine, st.target, "-O", "forward", "-L", spec);
        if (code === 0) { local = q; break; }
        this.claimed.delete(q);
        // Refused: the number was just taken, or the master died since the last check.
        if ((await master(machine, st.target, "-O", "check")).code !== 0) { st.checkedAt = 0; return false; }
      }
      if (!local) { st.failed.add(p); return true; }
      st.failed.delete(p);
      st.forwarded.set(p, { spec, local, review, moved: local === p ? null : reason ?? { why: local === last ? "kept" : "refused" } });
      this.claimed.delete(local);
      st.locals.set(p, local);
      // Let go meanwhile.
      if (!real(machine, st, p)) { await this.release(machine, st, p); return true; }
      // A review's random number means nothing next time.
      if (inRange(st, p) ? !review : local !== p || last !== undefined) await saveSeen(machine, p, local);
      return true;
    } finally { st.moving.delete(p); }
  }

  /** @param {string} machine @param {MachineState} st @param {number} p @returns {Promise<void>} */
  async release(machine, st, p) {
    const f = st.forwarded.get(p);
    st.forwarded.delete(p);
    if (f) await master(machine, st.target, "-O", "cancel", "-L", f.spec);
  }

  /**
   * A click on a line of the list: forwards, opens and keeps the port, or lets a kept one go.
   * @param {string} machine
   * @param {number} p
   * @param {AsyncContext} cx
   * @returns {Promise<void>}
   */
  async pick(machine, p, cx) {
    const st = this.machines.get(machine), now = Date.now();
    // A double click would keep it, then let it go.
    if (!st?.ports.has(p) || now - this.pickedAt < ASK_HOLD_MS) return;
    this.pickedAt = now;
    if (real(machine, st, p)) {
      st.plans.delete(p); st.failed.delete(p); st.locals.delete(p);
      saveSeen(machine, p, null);
      cx.notify();
      await this.release(machine, st, p);
    } else {
      saveSeen(machine, p, p);
      cx.notify();
      await this.forward(machine, st, p);
      const f = st.forwarded.get(p);
      if (f) open(cx, await urlOf(f.local), { kind: "ports", folder: spaceFolder(machine), machine });
    }
    this.publish();
    cx.notify();
  }

  /** @param {string} machine @param {MachineState} st @param {AsyncContext} cx @returns {Promise<void>} */
  async openReviews(machine, st, cx) {
    for (const { local, folder } of announced(st.plans, st.forwarded, Date.now())) if (opensAlone(machine)) open(cx, await urlOf(local), { kind: "plannotator", folder, machine });
  }

  // The person's answer to a page a machine asked for.
  /** @param {Ask} a @param {boolean} yes @param {Context} cx @returns {void} */
  answer(a, yes, cx) {
    const i = asks.indexOf(a);
    // Ignore too: a double click would drop the next page unread. A clock set back leaves no button dead.
    if (i < 0 || this.asksDrawn !== asksAt || Math.abs(Date.now() - this.asksDrawnAt) < ASK_HOLD_MS) return;
    asks.splice(i, 1);
    dropped.delete(a.machine);
    asksAt = Date.now();
    if (yes) cx.spawn(async (cx) => open(cx, a.url, a));
    cx.notify();
  }

  // { [machine]: { [remote port]: local port } } for the other mods (the reviews popup), published only when it changed.
  /** @returns {void} */
  publish() {
    /** @type {ForwardedMap} */
    const map = Object.fromEntries([...this.machines].map(([name, st]) => [name, Object.fromEntries([...st.forwarded].map(([p, f]) => [p, f.local]))]));
    /** @type {string} */
    const json = JSON.stringify(map);
    if (json === this.published && shared("ports.forwarded")) return;
    this.published = json;
    setShared("ports.forwarded", map);
  }

  // Shared values outlive the app and this mod: without the card, nothing says which forwards still hold. Another copy
  // publishes its own again.
  close() { this.wait.done(); setShared("ports.forwarded", null); }

  /** @param {Context} cx @returns {Element} */
  render(cx) {
    if (this.asksDrawn !== asksAt) { this.asksDrawn = asksAt; this.asksDrawnAt = Date.now(); }
    const th = /** @type {Theme} */ (theme());
    const rows = [...this.machines.entries()];
    const mono = "JetBrainsMono Nerd Font";
    /** @type {(name: string, st: Forwards) => (port: number) => Element} */
    const chip = (name, st) => (port) => {
      const { local, moved } = st.forwarded.get(port);
      return div().id(`pf-${name}-${port}`).px(7).rounded_full().bg(`${th.ansi10}1a`).font_family(mono).text_size(11).text_color(th.ansi10)
        .cursor_pointer().hover((s) => s.bg(`${th.ansi10}33`)).tooltip(moved ? t(`port.moved.${moved.why}`, { port, machine: name, local, other: moved.other }) : `http://localhost:${local}`)
        .on_click((_e, cx) => cx.spawn(async (cx) => open(cx, await urlOf(local), { kind: "ports", folder: spaceFolder(name), machine: name })))
        .child(local === port ? `:${port}` : `:${port} → :${local}`);
    };
    const total = rows.reduce((n, [, st]) => n + st.forwarded.size, 0);
    const shown = rows.filter(([name, st]) => st.forwarded.size > 0 || st.failed.size > 0 || st.trouble || randomPorts(name, st).length > 0);
    // Nothing to list before every machine has answered: rows, never "No open port".
    this.pending = !this.settled && shown.length === 0;
    const late = this.late() ?? "Herdr";
    // No local port could take it.
    /** @type {(name: string) => (port: number) => Element} */
    const failedChip = (name) => (port) =>
      h_flex().id(`pf-${name}-${port}-failed`).gap(4).items_center().px(7).rounded_full().bg(`${th.blocked}1a`).font_family(mono).text_size(11).text_color(th.blocked)
        .tooltip(t("port.failed", { port, machine: name }))
        .child(svg("state-icons/failed.svg").size(10).flex_none().text_color(th.blocked)).child(`:${port}`);
    // The ports picked at random: their count at the end of the machine's line (a pin when all are kept), then the list.
    /** @type {(name: string, st: MachineState) => Element[]} */
    const more = (name, st) => {
      const list = randomPorts(name, st), n = list.filter((r) => !r.kept).length;
      if (list.length === 0) return [];
      return [h_flex().id(`pf-more-${name}`).gap(4).items_center().px(7).rounded_full().bg(`${th.foreground}0d`).font_family(mono).text_size(11).text_color(th.muted)
        .cursor_pointer().hover((s) => s.bg(`${th.foreground}1f`)).tooltip(n > 0 ? t("random.count", { n, machine: name }) : t("random.kept", { machine: name }))
        .on_click((_e, cx) => { this.unfolded = this.unfolded === name ? null : name; cx.notify(); })
        .child(svg(`mods/port-forward/chevron-${this.unfolded === name ? "down" : "right"}.svg`).size(10).flex_none().text_color(th.muted))
        .child(n > 0 ? String(n) : svg("mods/port-forward/pin.svg").size(10).flex_none().text_color(th.muted))];
    };
    /** @type {(name: string, st: MachineState) => Element[]} */
    const unfolded = (name, st) => {
      const list = this.unfolded === name ? randomPorts(name, st) : [];
      if (list.length === 0) return [];
      return [div().id(`pf-random-${name}`).max_h(8 * 24 + 4).overflow_y_scrollbar().rounded(8).bg(`${th.foreground}0d`)
        .child(v_flex().flex_none().p(2).children(list.map(({ port, proc, kept }) =>
          h_flex().id(`pf-random-${name}-${port}`).flex_none().h(24).px(6).gap(8).items_center().rounded(7).font_family(mono).text_size(11).text_color(kept ? th.ansi10 : th.muted)
            .cursor_pointer().hover((s) => s.bg(th.hover)).tooltip(kept ? t("random.drop", { port }) : t("random.pick", { port, proc }))
            .on_click((_e, cx) => cx.spawn(async (cx) => this.pick(name, port, cx)))
            .child(`:${port}`).child(div().flex_1().min_w(0).truncate().text_color(th.dim).child(proc))
            .children(kept ? [svg("mods/port-forward/pin.svg").size(11).flex_none().text_color(th.ansi10)] : []))))];
    };
    // Said in words on the line; a tunnel that is down comes back by itself.
    /** @type {(name: string, st: MachineState) => Element[]} */
    const cause = (name, st) => (!st.trouble || st.trouble === "tunnelDown" ? [] : [div().id(`pf-cause-${name}`).text_size(11.5).line_height("16px").text_color(th.dim)
      .tooltip(t(`machine.${st.trouble}`, { name })).child(t(`cause.${st.trouble}`))]);
    // A page a machine asks to open: which one, from which folder, its host, the whole address (it scrolls: a long one hides
    // neither the host nor the buttons), then the person's click. One card at a time, the oldest first: "1/3" when others wait.
    /** @param {Ask} a @returns {Element} */
    const ask = (a) => {
      const id = `${a.machine}-${a.url}`;
      /** @type {(key: string, label: string, yes: boolean) => Element} */
      const button = (key, label, yes) => div().id(`pf-${key}-${id}`).flex_none().h(26).px(10).flex().items_center().rounded(8).text_size(12).font_semibold().cursor_pointer()
        .text_color(yes ? th.foreground : th.dim).when(yes, (el) => el.bg(`${th.accent}33`)).hover((s) => s.bg(yes ? `${th.accent}55` : th.hover).text_color(th.foreground))
        .on_click((_e, cx) => this.answer(a, yes, cx)).child(label);
      const long = a === this.longAsk;
      // Painted, as sheet-tabs does its fade: `bg` takes a colour only.
      const fade = () => div().absolute().bottom_0().left_0().right_0().h(FADE_H).child(globalThis.window.paint_path(
        PathBuilder.fill().move_to("0%", "0%").line_to("100%", "0%").line_to("100%", "100%").line_to("0%", "100%").close().build(),
        Background.linear_gradient(180, `${th.chrome}00`, th.chrome)).absolute().top(0).left(0).size_full());
      return v_flex().flex_none().p(10).gap(6).rounded(10).bg(`${th.foreground}0d`).border_1().border_color(`${th.accent}55`)
        .child(h_flex().gap(6).child(svg("state-icons/info.svg").size(12).mt(2).flex_none().text_color(th.accent))
          .child(div().flex_1().min_w(0).whitespace_normal().text_size(11.5).line_height("16px").font_semibold().text_color(th.foreground).child(t("ask.title", { machine: a.machine })))
          .children(asks.length > 1 ? [div().flex_none().px(7).rounded_full().bg(`${th.foreground}0d`).text_size(11).text_color(th.muted).child(`1/${asks.length}`)] : []))
        .when(Boolean(a.folder), (el) => el.child(div().id(`pf-from-${id}`).min_w(0).truncate().font_family(mono).text_size(10.5).text_color(th.dim).tooltip(a.folder).child(t("ask.from", { folder: a.folder }))))
        .child(div().whitespace_normal().font_family(mono).text_size(11).line_height("16px").font_semibold().text_color(th.foreground).child(QUEUED_URL.exec(a.url)[1]))
        .child(div().relative()
          .child(div().id(`pf-url-${id}`).max_h(URL_H).overflow_y_scrollbar().child(v_flex().flex_none()
            // Room under the last line: scrolled to the end, the fade covers none of the address.
            .when(long, (el) => el.pb(FADE_H))
            .child(div().id(`pf-text-${id}`).on_size_change((size, cx) => { if (size.height > URL_H === long) return; this.longAsk = long ? null : a; cx.notify(); })
              .whitespace_normal().font_family(mono).text_size(11).line_height("16px").text_color(th.muted).child(a.url))))
          .children(long ? [fade()] : []))
        .child(h_flex().gap(6).justify_end().child(button("no", t("ask.ignore"), false)).child(button("yes", t("ask.open"), true)));
    };
    // Its own id once answered: its height is told even when it is the rows'.
    const content = v_flex().id(this.pending ? "pf-wait" : "pf-content").flex_none().gap(7).on_size_change((size, cx) => this.fit(size.height, cx))
      .child(h_flex().items_center().gap(8).cursor_grab().on_mouse_down("left", (e) => dragPress(BLOCK, t("header.title"), e))
        .child(div().flex_1().text_size(13).font_bold().text_color(th.foreground).child(t("header.title")))
        .when(!this.pending, (el) => el.child(div().px(7).rounded_full().bg(`${th.foreground}0d`).text_size(11).text_color(th.muted).child(t("header.forwarded", { n: total })))))
      .children(asks.slice(0, 1).map(ask))
      .children(this.pending ? [waitRows(th, this.wait, { rows: 1, h: 20, who: late })]
        : rows.length === 0
        ? [div().text_size(11.5).text_color(th.dim).child(t("empty.noMachine"))]
        : shown.length === 0 ? [div().text_size(11.5).text_color(th.dim).child(t("empty.noPort"))]
        : shown.flatMap(([name, st]) => [
            h_flex().gap(6).items_center().flex_wrap()
              .child(h_flex().id(`pf-m-${name}`).w(84).flex_none().gap(4).items_center().font_family(mono).text_size(11.5).text_color(st.trouble ? th.blocked : th.dim)
                .tooltip(st.trouble ? t(`machine.${st.trouble}`, { name }) : name)
                .child(div().min_w(0).truncate().child(name))
                .when(Boolean(st.trouble), (el) => el.child(svg("state-icons/failed.svg").size(11).flex_none().text_color(th.blocked))))
              .children(cause(name, st))
              .children([...st.forwarded.keys()].sort((a, b) => a - b).map(chip(name, st)))
              .children([...st.failed].sort((a, b) => a - b).map(failedChip(name)))
              .children(more(name, st)),
            ...unfolded(name, st)]));
    return v_flex().size_full().rounded(13).overflow_hidden().bg(islandFill(th.chrome)).px(12).py(PAD_Y).justify_center().text_color(th.foreground).on_mouse_move((e) => dragOver(BLOCK, e))
      .child(content);
  }

  /** @param {number} contentHeight @param {Context} cx @returns {void} */
  fit(contentHeight, cx) {
    const px = Math.ceil(contentHeight) + 2 * PAD_Y + 2;
    // Before the machines answer, the block keeps its height, unless a page asks.
    if (checking() || (this.pending && !asks.length) || px === this.fittedPx) return;
    this.fittedPx = px;
    slideBlock(this, cx, BLOCK, px);
  }
}
