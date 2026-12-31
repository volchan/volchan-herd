// Self-check of the reading's parser (stats.js) and the card's pure helpers (main.js): node mods/stats-panel/stats.check.mjs
// @ts-nocheck: a Node script, while jsconfig.json describes the Herdr runtime (no fs, os, path or assert types there)
import fs from "fs"; import os from "os"; import path from "path"; import assert from "assert"; import { pathToFileURL } from "url"; import { spawnSync } from "child_process";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "stats-check-"));
fs.writeFileSync(path.join(dir, "herdr.mjs"), "export const exec = async () => ({}), spaces = () => [], window = () => null, appHome = () => '', readTextFile = async () => null;");
fs.writeFileSync(path.join(dir, "stats.mjs"), fs.readFileSync(new URL("./stats.js", import.meta.url), "utf8").replace('from "herdr"', 'from "./herdr.mjs"'));
const { parseStats, loneMetrics, missedMetrics, publicIpDue, installArgv } = await import(pathToFileURL(path.join(dir, "stats.mjs")).href);

// macOS: macmon's temperature and GPU, iSMC's fans, pmset's battery, every disk, the top processes.
const mac = parseStats(`os=macos
arch=arm64
virt=none
cpu=12
osv=macOS 15.2
up=93784
cores=10
load=2.41
mem=63
memused=10485760
memtotal=16777216
swaptotal=2048.00M
swapused=1684.06M
disk=41
disktotal=488245288
diskfree=250000000
vol=41 488245288 250000000 Macintosh HD
vol=12 1000000 880000 Backup Disk
vol=x 1 1 broken
netdev=en0
ip=192.168.1.20
rx=123456
tx=654321
nettype=Wi-Fi
pmset=75%; discharging; 8:02 remaining present: true
cycles=211
proc=35.0 409600 WindowServer
proc=12.5 2097152 node (v22)
proc=nope 1 x
macmon={"temp":{"cpu_temp_avg":48.5},"fans":[],"gpu_active_ratio":0.234}
ismc={"Fan 1 Current Speed":{"quantity":1830},"Fan 1 Max Speed":{"quantity":5900},"Fan Count":{"quantity":1}}
tools= macmon ismc brew
ping=14.2`);
assert.equal(mac.os, "macos");
assert.equal(mac.osv, "macOS 15.2");
assert.deepEqual([mac.cpu, mac.mem, mac.disk, mac.cores, mac.load, mac.up], [12, 63, 41, 10, 2.41, 93784]);
assert.equal(mac.temp, 48.5);
assert.equal(mac.fan, 1830, "the current speed, not the maximum");
assert.deepEqual(mac.gpu, { pct: 23, name: "", mem: null, temp: null });
assert.equal(mac.swapUsed, 1684.06);
assert.deepEqual(mac.disks.map((d) => d.name), ["Macintosh HD", "Backup Disk"]);
assert.deepEqual(mac.net, { dev: "en0", type: "Wi-Fi", ip: "192.168.1.20", rx: 123456, tx: 654321 });
assert.deepEqual(mac.batt, { pct: 75, state: "discharging", min: 482, cycles: 211 });
assert.deepEqual(mac.procs, [{ cpu: 35, rss: 409600, name: "WindowServer" }, { cpu: 12.5, rss: 2097152, name: "node" }]);
assert.deepEqual(mac.tools, ["macmon", "ismc", "brew"]);
assert.equal(mac.ping, 14.2);

// Linux: lm-sensors (CPU chips only for the temperature), nvidia-smi, the battery from /sys, swap in K.
const linux = parseStats(`os=linux
cpu=7
mem=20
disk=55
swapused=2097148K
swaptotal=4194300K
sensors={"coretemp-isa-0000":{"Package id 0":{"temp1_input":52.0}},"nvme-pci-0100":{"Composite":{"temp1_input":70.0}},"nct6798-isa-0290":{"fan2":{"fan2_input":1140.0}}}
zone=x86_pkg_temp 61000
nvidia=NVIDIA GeForce RTX 4070, 9, 3174, 12282, 54
battpct=54
battstate=Charging
pm=apt`);
assert.equal(linux.temp, 52, "lm-sensors' CPU chip, not the NVMe disk");
assert.equal(linux.fan, 1140);
assert.equal(linux.fanUnread, false);
assert.deepEqual(linux.gpu, { pct: 9, name: "RTX 4070", mem: [3174, 12282], temp: 54 });
assert.equal(linux.swapUsed, 2097148 / 1024);
assert.deepEqual(linux.batt, { pct: 54, state: "charging", min: null, cycles: null });
assert.equal(linux.pm, "apt");
assert.equal(linux.net, null);
// Fans that all read 0: not measured. Thermal zones when nothing else reads the CPU.
const quiet = parseStats("cpu=1\nmem=2\ndisk=3\nfanin=0\nzone=acpitz 45000\nzone=iwlwifi 39000");
assert.equal(quiet.fanUnread, true);
assert.equal(quiet.fan, null);
assert.equal(quiet.temp, 45);
// Windows: the release name only.
assert.equal(parseStats("os=windows\nosv=Microsoft Windows 11 Pro 10.0.26100\ncpu=1\nmem=2\ndisk=3").osv, "Windows 11");
// No CPU, memory or disk: no reading.
assert.equal(parseStats("tools=brew"), null);
assert.equal(parseStats(""), null);

// main.js's pure helpers, taken as written.
const main = fs.readFileSync(new URL("./main.js", import.meta.url), "utf8");
const grab = (re) => re.exec(main)[0];
let LANG = "fr";
const T = { "unit.day": "j", "ago.s": "{n} s", "ago.min": "{n} min", "ago.h": "{n} h" };
const t = (k, v = {}) => (T[k] ?? k).replace(/\{(\w+)\}/g, (_m, x) => String(v[x]));
const H = new Function("t", "lang", `${grab(/const DRAWN = [^;]*;|const SPAN = .*;/)}
${grab(/const thin = [\s\S]*?\n};/)}
${grab(/const fr = .*;/)}
${grab(/const whole = .*;/)}
${grab(/const two = .*;/)}
${grab(/const thousands = .*;/)}
${grab(/const hm = .*;/)}
${grab(/const uptime = [\s\S]*?\n};/)}
${grab(/const ESC = .*;/)}
${grab(/const plain = .*;/)}
${grab(/function ansi[\s\S]*?\n}/)}
return { thin, fr, whole, thousands, hm, uptime, plain, ansi, DRAWN };`)(t, () => LANG);

// A curve as DRAWN points at most: each slice's peak, the latest reading last.
const pts = Array.from({ length: 300 }, (_, i) => [i, i === 100 ? 99 : 1]);
const thinned = H.thin(pts);
assert.equal(thinned.length, H.DRAWN);
assert.deepEqual(thinned.at(-1), [299, 1]);
assert.equal(Math.max(...thinned.map((p) => p[1])), 99, "a short peak survives");
assert.equal(H.thin(pts.slice(0, 10)).length, 10);

// Numbers in the language shown.
assert.equal(H.fr(1.25), "1,3");
assert.equal(H.whole(2), "2");
assert.equal(H.thousands(1830), "1 830");
LANG = "en";
assert.equal(H.fr(1.25, 2), "1.25");
assert.equal(H.thousands(1234567), "1,234,567");
assert.equal(H.hm(482), "8 h 02");
assert.equal(H.uptime(93784), "1 j 2 h");
assert.equal(H.uptime(86400), "1 j");
assert.equal(H.uptime(3900), "1 h 05");
assert.equal(H.uptime(59), "0 min");

// Install output: colours as runs, escape sequences gone, a \r redraw keeps its last state.
assert.deepEqual(H.ansi("\x1b[1;32m==> \x1b[0mPouring\r"), [{ text: "==> ", fg: 2, bold: true, dim: false }, { text: "Pouring", fg: null, bold: false, dim: false }]);
assert.deepEqual(H.ansi("10%\r55%\r\x1b[91m100%"), [{ text: "100%", fg: 9, bold: false, dim: false }]);
assert.deepEqual(H.ansi("\x1b]0;title\x07plain"), [{ text: "plain", fg: null, bold: false, dim: false }]);
assert.equal(H.plain("\x1b[33m== lm-sensors : code 0 ==\x1b[0m"), "== lm-sensors : code 0 ==");

// sudo's prompt counts only as the very end of the output; its password is typed in the terminal, never sent by the mod.
const SUDO_ASKS = new Function(`${grab(/const SUDO_ASKS = .*;/)} return SUDO_ASKS;`)();
for (const out of ["== lm-sensors ==\n[sudo] password: ", "[sudo] mot de passe : ", "Sorry, try again.\n[sudo] password:"]) assert.ok(SUDO_ASKS.test(H.plain(out)), out);
for (const out of ["[sudo] password: \n", "[sudo] password: \nReading package lists...", ""]) assert.ok(!SUDO_ASKS.test(H.plain(out)), out);
assert.ok(!/"send"|"keys"|InputState/.test(main), "no text goes to a terminal from here");

// The install log's folder, made here when missing: its owner's only.
if (process.platform !== "win32") {
  const HOME = path.join(dir, "home"), exec = async (cmd, args) => { const r = spawnSync(cmd, args, { encoding: "utf8", env: { ...process.env, HOME } }); return { ...r, code: r.status }; };
  const log = await new Function("exec", `${/const newLog = [\s\S]*?\n};/.exec(main)[0]} return newLog;`)(exec)("macmon", null);
  assert.deepEqual([path.dirname(log), log].map((f) => (fs.statSync(f).mode & 0o777).toString(8)), ["700", "600"]);
}

// A Windows reading with LibreHardwareMonitor not answering on port 8085 and the ping lost: stats.ps1 prints no
// temp, fan nor ping line. Each one switched on keeps a row of its own.
const WIN = `os=windows\r
osv=Microsoft Windows 11 Pro\r
cores=16\r
mem=60\r
memtotal=33199748\r
memused=19887168\r
swapused=452M\r
swaptotal=20480M\r
disk=82\r
disktotal=975527932\r
diskfree=177753988\r
vol=82 975527932 177753988 C:\r
netdev=Ethernet\r
ip=192.168.1.20\r
rx=1000\r
tx=500\r
nettype=Ethernet\r
nvidia=NVIDIA GeForce RTX 4070, 4, 2101, 12282, 49\r
tools=nvidia-smi winget lhm\r
cpu=34\r
proc=24 30068 svchost#20\r
`;
const win = parseStats(WIN), all = Object.fromEntries("cpu temp fans mem swap disk net pubip ping gpu batt procs".split(" ").map((k) => [k, true]));
const lone = (s, cfg = all, pub = "203.0.113.7", narrow = false) => loneMetrics(s, cfg, pub, narrow).map((m) => [m.id, m.v]);
assert.deepEqual(lone(win), [["temp", null], ["fans", null], ["ping", null]]);
assert.deepEqual(lone(win, all, null), [["temp", null], ["fans", null], ["ping", null], ["pubip", null]], "an address that didn't come");
assert.deepEqual(loneMetrics(win, { ...all, net: false }, undefined, false).map((m) => [m.id, m.v]), lone(win), "not asked yet: no row");
assert.deepEqual(lone(win, { ...all, temp: false, fans: false, ping: false }), [], "switched off: no row, nor for a desktop's battery");
// A short card has no room for swap beside the memory; a section switched off doesn't take its details away.
assert.deepEqual(lone(win, all, "203.0.113.7", true).find(([id]) => id === "swap"), ["swap", 452]);
const read = { ...win, temp: 50, fan: 3200, ping: 19 };
assert.deepEqual(lone(read, { ...all, cpu: false, mem: false, net: false }), [["temp", 50], ["fans", 3200], ["swap", 452], ["ping", 19], ["pubip", "203.0.113.7"]]);
assert.deepEqual(lone({ ...read, fan: 0 }), [], "stopped fans: 0 beside the CPU, once");
// One counter that fails leaves the others.
const noCpu = parseStats(WIN.replace("cpu=34", "cpu="));
assert.deepEqual([noCpu?.cpu, noCpu?.mem, noCpu?.disk], [null, 60, 82]);
assert.deepEqual(lone(noCpu)[0], ["cpu", null]);
assert.equal(parseStats("os=windows\n"), null, "none of the three: no reading");

// The card: "not read" for what the machine has, nothing for what it lacks, which the settings give as not available.
const C = new Function("t", "loneMetrics", "fr", "whole", "thousands", "hm", "uptime", `const GIB = 1048576, pct = String, rate = String, gb = String, ago = String;
${main.slice(main.indexOf("// A live measure older than"), main.indexOf("const SENSOR_NOTES"))}
return { model, available, stale };`)((k, v = {}) => [k, ...Object.values(v)].join(" "), loneMetrics, H.fr, H.whole, H.thousands, H.hm, H.uptime);
const pc = { os: "windows", arch: "x86_64", virt: "none", tools: win.tools, hw: { temp: false, fans: false, gpu: true, batt: false, swap: true } };
const rows = (stats, info, more = {}) => (C.model({ machine: null, label: "pc", stats, cpu: [], down: [], up: [], pub: "203.0.113.7", okAt: 1, silent: false, info, ...more }, all, false).lone ?? []).map((m) => [m.id, m.v || m.why]);
assert.deepEqual(rows(win, pc), [["temp", "avail.lhmNotRunning"], ["fans", "avail.lhmNotRunning"], ["ping", "why.ping"]]);
assert.deepEqual(rows(read, pc), [], "all read: no row");
assert.deepEqual(rows({ ...win, ping: 19 }, { ...pc, tools: ["winget"] }), [["temp", "settings.needs LibreHardwareMonitor"], ["fans", "settings.needs LibreHardwareMonitor"]], "a tool to install");
assert.deepEqual(rows({ ...win, ping: 19 }, { ...pc, virt: "vm" }), [], "a virtual machine: no sensor");
const noGpu = { ...pc, hw: { ...pc.hw, gpu: false } };
assert.deepEqual(rows({ ...read, gpu: null }, noGpu), [["gpu", "why.tool nvidia-smi"]], "nvidia-smi there, no reading");
assert.deepEqual(rows({ ...read, gpu: null, tools: [] }, { ...noGpu, tools: [] }), [], "no graphics card");
assert.deepEqual(rows({ ...read, os: "linux", swapUsed: 0, swapTotal: 0 }, { ...pc, os: "linux", hw: { ...pc.hw, swap: false } }), [], "no swap");
for (const [id, info] of [["batt", pc], ["gpu", { ...noGpu, tools: [] }], ["temp", { ...pc, virt: "vm" }], ["swap", { ...pc, hw: { ...pc.hw, swap: false } }]]) assert.ok(C.available(info, id).na, id);
assert.deepEqual(rows(win, undefined).map(([id]) => id), ["ping"], "nothing known of its hardware yet");
assert.deepEqual(rows(win, pc, { unread: ["temp"] }).map(([id]) => id), ["temp"], "just switched on, or missed once: no row");
assert.deepEqual(rows({ ...read, fan: null }, { ...pc, tools: [...pc.tools, "lhm-on"], hw: { ...pc.hw, temp: true } }), [], "LibreHardwareMonitor answers, without a fan: no row");
// A value missed once (a ping lost) isn't said, twice in a row is; what wasn't asked for doesn't count.
const once = missedMetrics(undefined, { ...read, ping: null }, ["cpu", "ping"], undefined);
assert.deepEqual(once, { missing: ["ping"], unread: [] });
assert.deepEqual(missedMetrics(once.missing, { ...read, ping: null }, ["cpu", "ping"], undefined).unread, ["ping"]);
assert.deepEqual(missedMetrics(once.missing, read, ["cpu", "ping"], undefined), { missing: [], unread: [] });

assert.deepEqual(lone({ ...read, disk: null }), [["disk", null]], "no usage: no disk section, so a row");
// Each row sits where its metric usually is, and only these rows get the wider label: a disk's name leaves room for its free space.
/** @type {any} a stand-in for every element: its texts and label widths, then its children's */
const el = (/** @type {any[]} */ texts = []) => new Proxy({}, { get: (_, k) => (k === "texts" ? texts : (/** @type {any[]} */ ...a) => {
  if (k === "max_w" || k === "id") texts.push(a[0]);
  if (k === "opacity") texts.push(`opacity ${a[0]}`);
  if (k === "when" && a[0]) a[1](el(texts));
  if (k === "child" || k === "children") for (const c of a.flat()) texts.push(...(typeof c === "string" ? [c] : c?.texts ?? []));
  return el(texts);
}) });
const card = new Function("t", "div", "h_flex", "v_flex", "METRIC_ICONS", "MONO", `return ({ icon: () => null, ${grab(/  card\(th, c, w, onSettings, pending\) \{[\s\S]*?\n  \}/)} });`)((/** @type {string} */ k) => k, () => el(), () => el(), () => el(), {}, "");
const shown = card.card({}, { name: "pc", os: "", up: "", mem: { p: 1, d: "", v: "" }, disks: [{ name: "C:", p: 1, d: "", v: "" }], batt: { d: "", v: "" }, procs: [],
  lone: ["cpu", "temp", "gpu", "swap", "net", "ping"].map((id) => ({ id, v: "", why: "" })) }, 240).texts;
assert.deepEqual(shown.filter((/** @type {any} */ x) => /^(metric\.|C:)/.test(x)), ["cpu", "temp", "gpu", "mem", "C:", "net", "ping", "batt", "swap", "procs"].map((id) => (id === "C:" ? id : `metric.${id}`)));
assert.deepEqual([shown[shown.indexOf("C:") - 1], shown[shown.indexOf("metric.temp") - 1]], [96, 120]);

// The last reading of a machine stays when coming back to it, half dimmed past 10 s; no sample of the docs' shots, no silent one.
const at = 1e12, reading = { stats: win, okAt: at - 10001, silent: false };
assert.deepEqual([reading, { ...reading, okAt: at - 9000 }, { ...reading, stats: null }, { ...reading, silent: true }, { ...reading, okAt: 0 }].map((o) => C.stale(o, at)), [true, false, false, false, false]);
assert.equal(C.model({ machine: null, label: "pc", cpu: [], down: [], up: [], info: pc, ...reading }, all, false, at).old, true);
const up = (/** @type {number} */ okAt) => C.model({ machine: null, label: "pc", cpu: [], down: [], up: [], info: pc, stats: { ...win, up: 60 }, okAt, silent: false }, all, false, at).up;
assert.deepEqual([up(at - 60000), up(at)], ["card.ago 60000", `card.up ${H.uptime(60)}`], "its card says how old it is");
const bar = new Function("div", "h_flex", "pct", "islandFill", "MONO", "stale", "stateIcon", "t", "whoIs", `return ({ wait: {}, icon: () => el(), ${grab(/  island\(th, o, cfg\) \{[\s\S]*?\n  \}/)} });`.replace("el()", "div()"))(() => el(), () => el(), String, String, "", (/** @type {any} */ o) => C.stale(o, at), () => el(["amber"]), String, () => "");
const dims = (/** @type {any} */ drawn) => drawn.texts.filter((/** @type {any} */ x) => x === "opacity 0.55").length;
assert.deepEqual([{ ...reading }, { ...reading, okAt: at }].map((o) => dims(bar.island({}, { machine: null, ...o }, { cpu: true, mem: true, disk: true }))), [3, 0], "each meter of the island");
assert.deepEqual([true, false].map((old) => dims(card.card({}, { name: "pc", os: "", up: "", old }, 336))), [1, 0], "the card's body");
assert.match(main, /h_flex\(\)\.gap\(8\)\.when\(stale\(o\), \(el\) => el\.opacity\(0\.55\)\)/, "the side view");
{ // One redraw when the reading on screen turns old, none when it already is, or when there is none.
  /** @type {number[]} */
  const waits = [];
  const refreshStats = new Function("activeMachine", "metricsOf", "rateOf", "window", "props", "METRICS", "STALE_MS", "Date", `return ({ ${grab(/refreshStats\(cx, force = false\) \{[\s\S]*?\n  \}/)} }).refreshStats;`)(
    () => null, () => ({}), () => 2000, () => ({}), () => ({}), [], 10000, { now: () => at });
  for (const st of [{ stats: win, okAt: at - 2000 }, { stats: win, okAt: at - 20000 }, { stats: null, okAt: at }]) refreshStats.call({ state: () => st, wait: { start() {} } }, { timer: { after: (/** @type {number} */ ms) => waits.push(ms) }, spawn() {} }, true);
  assert.deepEqual(waits, [8100]);
}
{
  const st = { stats: win, okAt: at }, view = { machine: "a", state: () => st, refreshStats() {}, wait: { done() {} } };
  new Function("machine", "cx", /if \(machine !== this\.machine\).*\n/.exec(main)[0].split("\n")[0].replace(/else.*/, "")).call(view, "build-box", {});
  assert.deepEqual([view.machine, st.stats], ["build-box", win], "not emptied on the way back");
}
assert.doesNotMatch(main, /SWEEP|timer\.every\(40/, "no sweep while waiting");
assert.match(main, /: o\.silent \? .*card\.notResponding/, "the side view's wait ends on a machine that doesn't answer");
// The island: empty before 300 ms, still meters after; amber mark once slow or without answer, not at a first load.
{
  const drawn = (phase, silent) => { bar.wait = { phase }; return bar.island({}, { machine: null, label: "pc", stats: null, silent, okAt: 0 }, { cpu: true, mem: true, disk: true }).texts; };
  assert.deepEqual([["quiet"], ["rows"], ["slow"], [null, true]].map(([p, s]) => drawn(p, s).includes("amber")), [false, false, true, true]);
  assert.deepEqual(drawn(null, false), drawn("quiet", false), "nothing flashes before the reading that render asked for");
  assert.ok(["quiet", "rows", "slow"].every((p) => drawn(p).includes("stats-bar-mute")), "the mark's place is kept: the meters don't move when it shows");
  const whoIs = new Function("t", `${grab(/const whoIs = .*;/)} return whoIs;`)((/** @type {string} */ k) => k);
  assert.deepEqual([whoIs({ machine: null, label: "mac" }), whoIs({ machine: "build-box" })], ["card.thisMachine", "build-box"]);
  assert.doesNotMatch(main, /who: o\.label/);
  // Nothing waited for, as after "Retry" in a hidden window: an open card stays, none is there to open.
  const HoverCard = { new: () => el(["hover card"]) };
  const { bar: whole } = new Function("div", "HoverCard", "metricsOf", "shared", "model", "waitRows", "whoIs", `return ({ ${grab(/  bar\(th, machine\) \{[\s\S]*?\n  \}/)} });`)(() => el(), HoverCard, () => ({}), () => null, () => ({}), () => el(), () => "");
  const cardKept = (/** @type {any} */ hot, /** @type {any} */ phase) => whole.call({ hot, wait: { phase }, view: () => ({ machine: null, stats: null, silent: false }), island: () => el(), card: () => el() }, {}, null).texts.includes("hover card");
  assert.deepEqual([cardKept(true, null), cardKept(false, null), cardKept(false, "quiet")], [true, false, true]);
}
// A reading: counted from its start, over at an answer only; the answer of a read "Retry" left is dropped.
{
  const answers = [], log = [];
  const refreshStats = new Function("activeMachine", "metricsOf", "rateOf", "window", "props", "METRICS", "STALE_MS", "infos", "readStats", "TOOK", `return ({ ${grab(/refreshStats\(cx, force = false\) \{[\s\S]*?\n  \}/)} }).refreshStats;`)(
    () => null, () => ({}), () => 2000, () => ({}), () => ({}), [], 10000, () => null, () => new Promise((r) => answers.push(r)), {});
  const st = { stats: null, okAt: 0, fails: 0 }, view = { state: () => st, record: () => log.push("record"), refreshStats() {}, wait: { start: () => log.push("start"), done: () => log.push("done") } };
  const cx = { spawn: (f) => f(cx), notify() {}, timer: { after() {} } };
  refreshStats.call(view, cx, true);
  view.reading = false; refreshStats.call(view, cx, true); // what retry does
  answers[0](win); answers[1](null); await new Promise((r) => setImmediate(r));
  assert.deepEqual(log, ["start", "start"], "a failed reading is no answer, a dropped one isn't recorded");
  view.reading = false; refreshStats.call(view, cx, true); answers[2](win); await new Promise((r) => setImmediate(r));
  assert.deepEqual(log.slice(2), ["start", "done", "record"]);
}

// Every reading belongs to the panel's own view, whatever asked for it: a task started in render can belong to the view of
// another mod, without these props, and its notify redraws that one (the figures then stop under an open card).
{
  const panel = { props: { bar: true } }, other = { props: null }, asked = [], answers = [], redrawn = [], timers = [], M = ["cpu", "mem", "disk", "net", "gpu"];
  let owner = panel, inRender = false, machine = null, rate = 2000, hidden = false;
  const own = (f) => { const o = inRender ? other : owner; return (...a) => { const was = owner; owner = o; try { return f(...a); } finally { owner = was; } }; };
  const cx = { spawn: (f) => own(f)(cx), notify: () => redrawn.push(owner), timer: {
    after: (ms, f) => { const t = { f: own(f), cancel() { timers.splice(timers.indexOf(t), timers.includes(t) ? 1 : 0); } }; timers.push(t); return t; },
    every: (_ms, f) => { timers.push({ f: own(f), every: true }); } } };
  const view = new Function("activeMachine", "metricsOf", "rateOf", "window", "props", "METRICS", "STALE_MS", "DUE_MS", "infos", "readStats", "TOOK", "checking", "loadStrings", "installs", "nextCommand", "ScrollHandle", "Waiting", "theme", "Date", `return {
    ${grab(/init\(_props, cx\) \{[\s\S]*?\n  \}/)}, ${grab(/state\(key\) \{[\s\S]*?\n  \}/)}, ${grab(/refreshStats\(cx, force = false\) \{[\s\S]*?\n  \}/)}, ${grab(/retry\(cx\) \{[\s\S]*?\n  \}/)},
    ${grab(/render\(cx\) \{[\s\S]*?this\.bar\(th, machine\);/)} } };`)(
    () => machine, () => Object.fromEntries(M.map((k) => [k, true])), () => rate, () => ({ visible: !hidden }), () => owner.props, M, 10000, 200, () => null,
    (on, metrics) => { asked.push([on, metrics.length]); const o = owner; return new Promise((done) => answers.push([o, done])); }, {}, () => false, async () => {}, () => null, () => new Promise(() => {}), { new: () => null },
    class { start() {} done() {} retry(_cx, read) { read(); } }, () => ({}), { now: () => at });
  Object.assign(view, { record() {}, bar: () => null, publishSummary() {} });
  // The clock stands still. Each timer fires once, then each reading is answered, its task going on as its owner's.
  const turn = async () => {
    for (const t of [...timers]) if (timers.includes(t)) { if (!t.every) t.cancel(); t.f(cx); }
    for (const [o, done] of answers.splice(0)) { owner = o; done(win); await new Promise((r) => setImmediate(r)); owner = panel; }
  };
  const draw = () => { inRender = true; view.render(cx); inRender = false; };
  const whole = async (why) => {
    asked.length = redrawn.length = 0; view.state(machine ?? "local").readAt = 0;
    await turn(); await turn();
    assert.deepEqual(asked, [[machine, M.length]], `every metric is read, once, ${why}`);
    assert.ok(redrawn.length && redrawn.every((o) => o === panel), `the panel is redrawn ${why}`);
  };
  view.init(null, cx); draw(); await whole("at first");
  machine = "build-box"; draw(); await whole("on another machine");
  rate = 5000; draw(); await whole("at another rate");
  hidden = true; machine = null; draw(); asked.length = 0; await turn(); await turn();
  assert.deepEqual(asked, [], "nothing is read while the window is hidden");
  hidden = false; draw(); await whole("once the window shows again");
  inRender = true; view.retry(cx); inRender = false; await whole("after Retry, its click held to the same rule");
  // The side block, without the bar's props, reads its three only.
  panel.props = {}; asked.length = 0; view.state("local").readAt = 0; await turn(); await turn();
  assert.deepEqual(asked, [[null, 3]], "the side block reads its three metrics");
}

// The public address: 10 minutes after an answer, one after a failure, not at each reading.
assert.ok(publicIpDue(null, 0) && !publicIpDue({ at: 0 }, 600000) && publicIpDue({ at: 0 }, 600001));
assert.ok(!publicIpDue({ at: 0, failed: true }, 60000) && publicIpDue({ at: 0, failed: true }, 60001));

// The settings opened from Volchan's Herd are those of the machine on screen.
const mkey = (p, active) => new Function("props", "activeMachine", `return ({ ${grab(/mkey\(\) \{[\s\S]*?\n  \}/)} }).mkey();`)(() => p, () => active);
assert.deepEqual([mkey({ settings: "local", from: "volchan-herd" }, "build-box"), mkey({ settings: "local", from: "volchan-herd" }, null), mkey({ settings: "nas" }, null), mkey({ sensors: "nas" }, null)], ["build-box", "local", "nas", "nas"]);

// The log's path is an argument of the install's shell: a quote in the home folder is only a character of its name.
if (process.platform !== "win32") {
  const log = path.join(dir, "it's a log");
  const [cmd, ...args] = installArgv("echo done", log);
  assert.equal(spawnSync(cmd, args).status, 0);
  assert.equal(fs.readFileSync(log, "utf8"), "done\n");
}

// A hung nvidia-smi is stopped after 5 s, well before the reading's own limit (15 s).
const source = (f) => fs.readFileSync(new URL(f, import.meta.url), "utf8");
assert.match(source("./stats.ps1"), /WaitForExit\(5000\)/);
assert.match(source("./stats.js"), /timeout 5\) nvidia-smi/);
// PowerShell exits with 1 when its last command failed (the processes' counters, say): the lines printed count all the same.
assert.match(source("./stats.ps1"), /\nexit 0\n$/);

console.log("stats check: ok");
