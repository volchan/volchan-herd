// Self-check of LIST_PORTS (netstat and lsof rows turned into ss rows), of which ports are forwarded and where (sync, on
// a stand-in ssh), and of the URL queue's lines: node mods/port-forward/ports.check.mjs
// @ts-nocheck: a Node script (fs, assert, child_process, import.meta.url), not Herdr runtime code: the mod's jsconfig has no Node types.
import fs from "fs"; import os from "os"; import path from "path"; import assert from "assert"; import { execFileSync, spawnSync } from "child_process";

const src = fs.readFileSync(new URL("./main.js", import.meta.url), "utf8");
const literal = (name, vars = {}) => new Function(...Object.keys(vars), `return \`${new RegExp(`const ${name} = \`([\\s\\S]*?)\`;`).exec(src)[1]}\`;`)(...Object.values(vars));
// main.js itself, its imports replaced by the values given here.
const load = (env) => new Function(...Object.keys(env), `${src.replace(/^import .*$/gm, "").replace("export default class", "class")}
return { PortForward, randomPorts, parsePorts, parseRange, parseHere, parseSeen, remember, localPorts, place, LIST_PORTS, LIST_HERE, STOP_MASTER, SEP, asks };`)(...Object.values(env));
const Waiting = new Function(`${fs.readFileSync(new URL("./waiting.js", import.meta.url), "utf8").replace(/^import .*$/gm, "").replace(/^export /gm, "")} return Waiting;`)();
const { parsePorts, parseRange, parseHere, parseSeen, remember, localPorts, place, LIST_PORTS } = load({ View: class {} });
const row = (addr, proc, pid = 9) => `LISTEN 0 0 ${addr} 0.0.0.0:* users:(("${proc}",pid=${pid},fd=0))`;

const nine = [54222, 54223, 54224, 54225, 54226, 54227, 54228, 54229, 54230];
assert.deepStrictEqual(localPorts(54222, () => 0.5), [...nine, ...Array(8).fill(25000)], "the next ports first, then picks below Windows' reserved dynamic ranges");
assert.ok(localPorts(54222).slice(9).every((q) => q >= 20000 && q < 30000), "random picks stay in 20000-29999");

const flat = (out) => [...parsePorts(out)].map(([p, { to, proc }]) => [p, to, proc]);
// Windows rows (the PowerShell branch strips .exe): the process name too, on any port.
assert.deepEqual(flat(row("127.0.0.1:52114", "plannotator")), [[52114, "127.0.0.1", "plannotator"]]);
// `vite` on localhost listens on ::1 alone on Windows; a dual listener has two rows there, 127.0.0.1 reaches it.
assert.deepEqual(flat(row("[::1]:5173", "node")), [[5173, "[::1]", "node"]], "IPv6 only");
for (const two of [["0.0.0.0:3000", "[::]:3000"], ["[::]:3000", "0.0.0.0:3000"]]) assert.deepEqual(flat(two.map((x) => row(x, "node")).join("\r\n")), [[3000, "127.0.0.1", "node"]]);
for (const far of ["10.0.0.5:3000", "[fe80::1%4]:3000", "[fd00::2]:3000", "127.0.0.53:3000"]) assert.deepEqual(flat(row(far, "node")), [], `${far}: localhost does not reach it`);
assert.deepEqual(flat(row("*:3000", "Code\\x20Helper")), [[3000, "127.0.0.1", "Code Helper"]], "lsof's spaces");
for (const [addr, to] of [["*:3000", "127.0.0.1"], [":::3000", "[::1]"], ["::1:3000", "[::1]"]]) assert.deepEqual(flat(row(addr, "node")), [[3000, to, "node"]], `an older ss: ${addr}`);
// The machine writes these rows: names stay plain and short, numbers real, the list bounded.
assert.deepEqual(flat(row("*:3000", `a\u202eb\u200b${"c".repeat(100)}`)), [[3000, "127.0.0.1", `ab${"c".repeat(62)}`]]);
assert.deepEqual(flat(row("*:70000", "node")), []);
assert.equal(flat(Array.from({ length: 900 }, (_, i) => row(`*:${2000 + i}`, "node")).join("\n")).length, 500);
for (const p of ["ssh", "devpod-cli", "claude", "2.1.357"]) assert.deepEqual(flat(row("*:3000", p)), [], p);

// The random range: what the listing says, else the usual one.
assert.deepEqual(parseRange("\nrange 32768 60999\nLISTEN"), [32768, 60999], "Linux");
assert.deepEqual(parseRange("range 49152 65535\r\n"), [49152, 65535], "macOS, Windows");
assert.deepEqual(parseRange("range 1024 65535"), [10000, 65535], "a server's widened range: 3000 stays a chosen port");
for (const bad of ["", "range", "range \nLISTEN 0 1 2", "range 60999 32768", "range 32768 99999", "range x y"]) assert.deepEqual(parseRange(bad), [49152, 65535], JSON.stringify(bad));

// This machine's listeners, as each system writes them.
const sets = ({ busy, v6, reserved }) => [[...busy], [...v6], reserved];
assert.deepEqual(sets(parseHere(`Active Internet connections (including servers)
Proto Recv-Q Send-Q  Local Address          Foreign Address        (state)
tcp4       0      0  127.0.0.1.8000         *.*                    LISTEN
tcp6       0      0  ::1.5173               *.*                    LISTEN
tcp46      0      0  *.3000                 *.*                    LISTEN
tcp4       0      0  *.7000                 *.*                    LISTEN
tcp4       0      0  192.168.1.5.9000       *.*                    LISTEN
tcp4       0      0  127.0.0.1.51234        127.0.0.1.8000         ESTABLISHED
`)), [[8000, 5173, 3000, 7000], [5173, 3000], []], "macOS");
assert.deepEqual(sets(parseHere(`  sl  local_address rem_address   st tx_queue rx_queue tr tm->when retrnsmt   uid  timeout inode
   0: 0100007F:1F40 00000000:0000 0A 00000000:00000000 00:00000000 00000000  1000        0 1
   1: 00000000:1B58 00000000:0000 0A 00000000:00000000 00:00000000 00000000  1000        0 1
   2: 0501A8C0:2328 00000000:0000 0A 00000000:00000000 00:00000000 00000000  1000        0 1
   3: 0100007F:C822 0100007F:1F40 01 00000000:00000000 00:00000000 00000000  1000        0 1
   0: 00000000000000000000000001000000:1435 00000000000000000000000000000000:0000 0A 00000000:00000000 00:00000000 00000000  1000        0 1
   1: 00000000000000000000000000000000:0BB8 00000000000000000000000000000000:0000 0A 00000000:00000000 00:00000000 00000000  1000        0 1
   2: 0000000000000000FFFF00000100007F:0FA0 00000000000000000000000000000000:0000 0A 00000000:00000000 00:00000000 00000000  1000        0 1
`)), [[8000, 7000, 5173, 3000, 4000], [5173, 3000], []], "Linux");
assert.deepEqual(sets(parseHere(`
Connexions actives\r
\r
  Proto  Adresse locale         Adresse distante       État\r
  TCP    127.0.0.1:8000         0.0.0.0:0              ABHÖREN\r
  TCP    192.168.1.5:9000       0.0.0.0:0              LISTENING\r
  TCP    127.0.0.1:51234        127.0.0.1:8000         ESTABLISHED\r
  TCP    [::1]:5173             [::]:0                 LISTENING\r
  UDP    0.0.0.0:5353           *:*\r
\r
Port de début    Port de fin      \r
-------------    -----------      \r
     50000       50059     *\r
     51511       51610      \r
\r
* - Exclusions de ports administrés.\r
`)), [[8000, 5173], [5173], [[50000, 50059], [51511, 51610]]], "Windows, in any language");

// Near the top the next numbers stop at 65535; no number can be tried twice.
const nowhere = { busy: new Set(), v6: new Set(), reserved: [] };
assert.deepEqual(place(65534, undefined, nowhere, new Set(), new Map(), () => 0.5), { tries: [65534, 65535, 25000], reason: null });
assert.equal(place(3000, undefined, nowhere, new Set(), new Map([[3000, "homelab"], [3001, "staging"]])).tries[0], 3002, "nor one another machine holds");

// The remembered ports: bounded, checked when read.
assert.deepEqual(parseSeen('{"build-box":[[5173,5174],["x",1],[80,80],[1]],"b":3}'), { "build-box": [[5173, 5174]] });
for (const bad of [null, "", "{", "null", "[]"]) assert.deepEqual(parseSeen(bad), {}, String(bad));
let memory = { homelab: [[4000, 4000]] };
for (let i = 0; i < 60; i++) memory = remember(memory, "build-box", 50000 + i, 50000 + i);
assert.ok(memory["build-box"].length === 50 && memory["build-box"][0][0] === 50010 && memory.homelab, "50 ports a machine, the oldest go");
memory = remember(memory, "build-box", 50010, 50011);
assert.deepEqual([memory["build-box"].length, memory["build-box"].at(-1)], [50, [50010, 50011]], "seen again: the latest");
assert.equal(remember(memory, "build-box", 50010, null)["build-box"].length, 49, "let go");
for (let i = 0; i < 25; i++) memory = remember(memory, `m${i}`, 3000, 3001);
assert.ok(Object.keys(memory).length === 20 && !memory.homelab, "20 machines");

// Stand-in elements for render: their children and the last call of each method.
const element = () => {
  const node = { kids: [], set: {} };
  const el = new Proxy(node, { get: (_n, k) => (k === "node" ? node : (...a) => {
    if (k === "child") node.kids.push(a[0]); else if (k === "children") node.kids.push(...a[0]);
    else if (k === "when") { if (a[0]) a[1](el); } else node.set[k] = a;
    return el;
  }) });
  return el;
};
// sync itself, on a world with stand-in machines: `ports` (what each listens on), `mine` (this machine's rows, as macOS
// writes them), `refused` (numbers ssh cannot open), `up` (the master runs), `file` (seen.json).
const world = (over = {}) => {
  const w = { now: 1e9, ports: {}, queue: {}, mine: [], extra: "", refused: () => false, up: true, sshHere: true, range: "range 32768 60999", forwards: new Map(), file: null, noSh: false, away: false, opened: [], told: [], hung: new Set(), listings: [], asked: [], notes: 0, starts: 0, ...over };
  const ok = (stdout = "", code = 0) => ({ code, stdout, stderr: "" });
  const exec = async (_cmd, args, opts) => {
    const script = args[1] ?? "", rest = args.slice(3);
    if (opts?.on) {
      if (w.noSh) throw new Error("cannot start sh: program not found");
      if (w.away) throw new Error("the machine is unreachable");
      if (w.hung.has(opts.on)) { w.listings.push(`${opts.on} hung`); return new Promise(() => {}); }
      if (w.lies) return ok(`${mod.SEP}\nsame\n`);
      const state = JSON.stringify(w.ports[opts.on] ?? []), key = `${[...state].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 1e9, 7)} ${state.length}`;
      w.since = args[4];
      w.listings.push(`${opts.on} ${args[3] === key ? "same" : "whole"}`);
      const q = w.queue[opts.on] ?? ""; delete w.queue[opts.on];
      return ok(args[3] === key ? `${q}\n${mod.SEP}\nsame\n` : `${q}\n${mod.SEP}\nkey ${key}\n${w.range}\n${(w.ports[opts.on] ?? []).map(([p, proc = "node", addr = "127.0.0.1"]) => row(`${addr}:${p}`, proc)).join("\n")}\n`);
    }
    if (!w.sshHere) throw new Error("no sh");
    if (script === mod.LIST_HERE) return ok(w.blind ? "" : ["Proto Local Foreign (state)", ...w.mine, ...[...w.forwards.keys()].map((q) => `tcp4 0 0 127.0.0.1.${q} *.* LISTEN`)].join("\n") + `\n${w.extra}`);
    if (script === mod.STOP_MASTER) { await w.hold; for (const [q, s] of w.forwards) if (s === rest[0]) w.forwards.delete(q); return ok(); }
    if (script.includes("-fNM")) { w.starts++; w.up = !w.stuck; return ok(); }
    if (script.includes("command -v")) { w.looks = (w.looks ?? 0) + 1; return ok(); }
    if (rest.includes("check")) w.now += w.slow ?? 0;
    const at = rest.indexOf("-L"), port = at < 0 ? 0 : Number(rest[at + 1].split(":")[1]);
    if (rest.includes("check") || !w.up) return ok("", w.up ? 0 : 255);
    if (rest.includes("cancel")) return ok("", w.forwards.delete(port) ? 0 : 255);
    if (rest.includes("forward")) { w.asked.push(port); await null; if (w.refused(port) || w.forwards.has(port)) return ok("", 255); w.forwards.set(port, rest[1]); }
    return ok();
  };
  const mod = load({ Waiting, waitRows: (_t, wait, o) => `wait ${wait.phase} ${o.who}`, View: class {}, div: element, svg: element, v_flex: element, h_flex: element, islandFill: (c) => c, theme: () => new Proxy({}, { get: (_t, k) => `#${String(k)}` }),
    t: (k, v) => (v?.machine ? `${k} ${v.machine}` : k), shared: (key) => w.shared?.[key], Background: { linear_gradient: () => "fade" },
    PathBuilder: { fill: () => { const p = new Proxy({}, { get: () => () => p }); return p; } }, globalThis: { window: { paint_path: (_path, background) => { const el = element(); el.paint(background); return el; } } }, exec, home: () => "/home/me", appHome: () => "/home/me/app", sockOf: (n) => n, Date: { now: () => w.now },
    readTextFile: async () => w.file, writeTextFile: async (_p, text, old) => { assert.equal(old, w.file, "the file as last read"); w.file = text; }, openLink: async (url) => { w.opened.push(url); },
    checking: () => false, loadStrings: async () => { await w.strings; }, knownAgents: async () => [], machineList: async () => w.machines ?? [], setShared: (key, value) => { w.shared = { ...w.shared, [key]: value }; }, notify: (n) => w.told.push(n.title), spaces: () => w.spaces ?? [], window: () => ({ active: w.active }) });
  const view = new mod.PortForward(), cx = { spawn: (f) => f(cx), notify() { w.notes++; if (!w.hidden) { w.drawnAt = w.now; view.render(cx); } }, timer: { every() {}, after(ms, run) { const x = { ms, run }; w.timers.add(x); return { cancel: () => w.timers.delete(x) }; } } };
  w.timers = new Set();
  w.cx = cx; w.view = view;
  view.init({}, cx);
  /** One listing, `s` seconds after the last. */
  w.list = async (machine = "build-box", s = 15) => { while (view.busy) await null; w.now += s * 1000; await view.sync({ name: machine, target: machine, state: "connected" }, cx); return view.machines.get(machine); };
  /** The timer's poll, `s` seconds after the last thing that happened, once all that can end has. */
  w.poll = async (s = 5) => { w.now += s * 1000; view.poll(cx); for (let i = 0; i < 400; i++) await null; };
  /** A click on a line of the list, `ms` after the last thing that happened. */
  w.pick = async (p, ms = 1000, machine = "build-box") => { w.now += ms; await view.pick(machine, p, cx); };
  /** The list of a machine: ":port name", "*" when kept. */
  w.random = (machine = "build-box") => mod.randomPorts(machine, view.machines.get(machine)).map((l) => `${l.port} ${l.proc}${l.kept ? "*" : ""}`);
  w.asks = () => mod.asks.map((a) => a.url);
  /** A click on Open, on the first card. */
  w.yes = async () => { view.answer(mod.asks[0], true, cx); await null; };
  /** A click on Ignore, on the first card. */
  w.no = async () => { view.answer(mod.asks[0], false, cx); await null; };
  w.render = () => view.render(cx);
  w.close = () => view.close();
  w.unfold = (machine) => { view.unfolded = machine; };
  /** Herdr restarts: only the file is left. */
  w.restart = () => world({ ...w, forwards: new Map() });
  w.map = (machine = "build-box") => Object.fromEntries([...view.machines.get(machine).forwarded].map(([p, f]) => [p, f.local]));
  return w;
};
const moved = (st, p) => st.forwarded.get(p).moved;

// Chosen, random, Plannotator's.
let w = world({ ports: { "build-box": [[5173], [41000, "esbuild"], [40000, "headless_shell"], [40001, "plannotator"], [61000]] } });
let st = await w.list();
assert.deepEqual(w.map(), { 5173: 5173, 40001: 40001, 61000: 61000 }, "outside the range at once; inside it a review only");
assert.deepEqual(w.random(), ["40000 headless_shell", "41000 esbuild"], "the others are listed, by number and name");
await w.list(undefined, 3600);
assert.deepEqual([w.map()[40000], w.file], [undefined, null], "however long they live");

// A click keeps one: forwarded, opened, remembered; another click lets it go.
await w.pick(41000);
assert.deepEqual([w.map()[41000], w.opened, w.random(), w.file], [41000, ["http://localhost:41000"], ["40000 headless_shell", "41000 esbuild*"], '{"build-box":[[41000,41000]]}']);
await w.pick(41000, 300);
assert.equal(w.map()[41000], 41000, "a double click does not let it go");
// The list changes while it is open: a new port, one gone (a click on its line does nothing), the kept one stays.
w.ports["build-box"] = [[5173], [41000, "esbuild"], [40500, "node"]];
await w.list();
assert.deepEqual([w.random(), w.map(), [...w.forwards.keys()]], [["40500 node", "41000 esbuild*"], { 5173: 5173, 41000: 41000 }, [5173, 41000]], "the ports that died are released");
await w.pick(40000);
assert.deepEqual([w.opened.length, w.random()], [1, ["40500 node", "41000 esbuild*"]]);
w.ports["build-box"] = [[5173]]; await w.list();
assert.deepEqual([w.random(), w.map()], [[], { 5173: 5173 }], "a kept port that dies leaves the list");
w = w.restart(); w.ports["build-box"].push([41000, "esbuild"], [42000]);
await w.list();
assert.deepEqual([w.map(), w.random()], [{ 5173: 5173, 41000: 41000 }, ["41000 esbuild*", "42000 node"]], "it comes back at once with its number, after a restart of Herdr too");
await w.pick(41000);
assert.deepEqual([w.map(), [...w.forwards.keys()], w.random()], [{ 5173: 5173 }, [5173], ["41000 esbuild", "42000 node"]], "let go: the forward stops");
await w.list();
assert.deepEqual([w.map(), w.file], [{ 5173: 5173 }, '{"build-box":[]}'], "and does not come back");

// Clicks while a listing runs: neither one undoes the other.
await Promise.all([w.list(), w.pick(42000)]);
assert.deepEqual([w.map(), w.forwards.size], [{ 5173: 5173, 42000: 42000 }, 2], "forwarded once");
w.up = false; w.forwards.clear(); w.now += 60000;
w.refused = (p) => { if (p === 42000) { w.refused = () => false; w.pick(42000); } return false; };
await w.list();
assert.deepEqual([w.map(), [...w.forwards.keys()]], [{ 5173: 5173 }, [5173]], "let go while it was being forwarded again");

// Kept, but its number is taken here.
w = world({ ports: { "build-box": [[41000]] }, mine: ["tcp4 0 0 *.41000 *.* LISTEN"] });
await w.list(); await w.pick(41000);
assert.deepEqual([w.map(), w.opened, w.file], [{ 41000: 41001 }, ["http://localhost:41001"], '{"build-box":[[41000,41001]]}']);

// Each poll tells the machine how long ago this window was in front on one of its spaces.
w = world({ machines: [{ name: "build-box", target: "build-box", state: "connected" }], spaces: [{ active: true, machine: "build-box" }], active: true });
await w.poll();
assert.equal(w.since, "0", "in front");
w.active = false;
await w.poll(60);
assert.equal(w.since, "60", "behind another window since");
Object.assign(w, { active: true, spaces: [{ active: true, machine: null }, { active: false, machine: "build-box" }] });
await w.poll(60);
assert.equal(w.since, "120", "in front on this computer's space");

// An artifact opens by itself, once; one that waited for this Herdr to connect asks.
w = world({ queue: { "build-box": "https://claude.ai/artifact/old\tclaude\t/repo" } });
await w.list();
assert.deepEqual([w.opened, w.asks()], [[], ["https://claude.ai/artifact/old"]]);
for (let i = 0; i < 2; i++) { w.queue["build-box"] = "https://claude.ai/artifact/new\tclaude\t/repo"; await w.list(); }
assert.deepEqual([w.opened, w.asks()], [["https://claude.ai/artifact/new"], ["https://claude.ai/artifact/old"]]);

// Another https page only asks, and a machine has three cards at most.
w = world({ queue: { "build-box": Array.from({ length: 5 }, (_, i) => `https://github.com/a/b/pull/${i}\tall\t/repo`).join("\n") } });
await w.list(); await w.list();
assert.deepEqual([w.opened, w.asks()], [[], [0, 1, 2].map((i) => `https://github.com/a/b/pull/${i}`)]);

assert.deepEqual(w.told, ["ask.dropped build-box"], "those past them are said, once");
w.queue["build-box"] = "https://github.com/a/b/pull/9"; await w.list(); assert.equal(w.told.length, 1);
await w.no(); w.queue["build-box"] = "https://github.com/a/b/pull/8\nhttps://github.com/a/b/pull/9"; await w.list();
assert.deepEqual([w.asks().length, w.told.length], [3, 2], "again, once there was room");

// Artifacts and reviews that open by themselves: a few a minute for each machine, then an artifact asks and a review stays a chip.
const artifacts = (from, n) => Array.from({ length: n }, (_, i) => `https://claude.ai/artifact/n${from + i}`);
w = world(); await w.list(); await w.list("homelab");
w.queue["build-box"] = artifacts(0, 7).join("\n"); await w.list(undefined, 5);
assert.deepEqual([w.opened, w.asks(), w.told.length], [artifacts(0, 3), artifacts(3, 3), 1], "none goes without a word");
w.ports["build-box"] = [[40001, "plannotator"]]; await w.list(undefined, 5);
w.queue["build-box"] = "http://localhost:40001/\tplannotator\t/repo"; await w.list(undefined, 5);
assert.deepEqual([w.opened.length, w.map()], [3, { 40001: 40001 }]);
w.queue.homelab = artifacts(20, 1)[0]; await w.list("homelab", 5);
assert.deepEqual(w.opened.slice(3), artifacts(20, 1), "another machine has its own count");
w.queue["build-box"] = artifacts(3, 4).join("\n"); await w.list(undefined, 60);
assert.deepEqual([w.opened.slice(4), w.asks()], [artifacts(6, 1), artifacts(3, 3)], "a minute later: the dropped one opens, those that ask still do");
w.queue["build-box"] = "http://localhost:40001/\tplannotator\t/repo"; await w.list(undefined, 5);
assert.deepEqual(w.opened.slice(5), ["http://localhost:40001"]);
w.queue["build-box"] = artifacts(30, 3).join("\n"); await w.list(undefined, -3600);
assert.deepEqual(w.opened.slice(6), artifacts(30, 3), "a clock set back holds nothing for an hour");

// The first poll waits for the strings: a notification has its words.
let read;
w = world({ machines: [{ name: "build-box", target: "build-box", state: "connected" }], strings: new Promise((done) => { read = done; }) });
await w.poll(); assert.deepEqual(w.listings, []);
read(); await w.poll(); assert.equal(w.listings.length, 1);

// One card at a time, the oldest first, with how many wait: render on stand-in elements, their texts and settings.
const nodes = (el) => (typeof el === "string" ? [el] : [el.node, ...el.node.kids.flatMap(nodes)]);
w = world({ queue: { "build-box": "https://github.com/a\nhttps://github.com/b", homelab: "https://github.com/c" } });
await w.list(); await w.list("homelab");
const drawn = () => nodes(w.render());
const texts = () => drawn().filter((n) => typeof n === "string");
const cards = () => texts().filter((s) => s.startsWith("ask.title") || s.startsWith("https:") || /^\d\/\d$/.test(s));
assert.deepEqual(cards(), ["ask.title build-box", "1/3", "https://github.com/a"]);
// The next card takes the place of the answered one: neither button takes a click already on its way.
w.now = w.drawnAt + 700; await w.yes(); await w.yes(); await w.no();
assert.deepEqual([w.opened, w.asks()], [["https://github.com/a"], ["https://github.com/b", "https://github.com/c"]]);
w.now += 700; await w.no(); await w.no();
assert.deepEqual(w.asks(), ["https://github.com/c"]);
assert.deepEqual(cards(), ["ask.title homelab", "https://github.com/c"], "no count for a card alone");
// An address longer than its box fades, with room under its last line; a short one does not.
const sized = (height) => drawn().find((n) => n.set?.on_size_change && n.set.id?.[0].startsWith("pf-text-")).set.on_size_change[0]({ height }, { notify() {} });
const faded = () => [drawn().some((n) => n.set?.paint?.[0] === "fade"), drawn().some((n) => n.set?.pb)];
sized(96); assert.deepEqual(faded(), [false, false]);
sized(112); assert.deepEqual(faded(), [true, true]);
sized(96); assert.deepEqual(faded(), [false, false], "a wider block: it fits again");

// "Open" takes no click just after the card is drawn, even when ssh is slow to answer.
w = world({ slow: 5000, queue: { "build-box": "https://github.com/a" } });
await w.list(); assert.equal(w.asks().length, 1);
w.now = w.drawnAt + 100; await w.yes(); assert.deepEqual(w.opened, []);
w.now = w.drawnAt + 700; await w.yes(); assert.deepEqual([w.opened, w.asks()], [["https://github.com/a"], []]);
// The block is drawn long after the page arrived: nothing is answered before, and the wait starts there.
w = world({ hidden: true, queue: { "build-box": "https://github.com/a" } });
await w.list(); w.now += 5000; await w.yes(); await w.no();
w.render(); await w.yes(); await w.no();
assert.deepEqual([w.opened, w.asks()], [[], ["https://github.com/a"]]);
w.now += 700; w.render(); await w.yes(); assert.deepEqual(w.opened, ["https://github.com/a"], "a redraw does not start it again");
// The clock is set back an hour while a card waits: its buttons still answer.
w = world({ queue: { "build-box": "https://github.com/a" } });
await w.list(); w.now -= 3600000; await w.yes(); assert.deepEqual(w.opened, ["https://github.com/a"]);

// Announced: forwarded at the next listing, opened by nothing, kept from then on.
w = world({ ports: { "build-box": [[40000]] } });
await w.list();
w.queue["build-box"] = "http://localhost:40000/\tall\t/srv/app";
await w.list();
assert.deepEqual([w.map(), w.opened], [{ 40000: 40000 }, []]);
await w.list(undefined, 60);
assert.deepEqual([w.map(), w.random()], [{ 40000: 40000 }, ["40000 node*"]], "it stays once the announcement is old");
w.queue["build-box"] = "http://localhost:40000/\tall\t/srv/app";
await w.list(undefined, 5); await w.pick(40000); await w.list(undefined, 5);
assert.deepEqual(w.map(), {}, "let go right after an announcement");
w = world({ range: "range", ports: { "build-box": [[40000], [50000]] } });
await w.list();
assert.deepEqual([w.map(), w.random()], [{ 40000: 40000 }, ["50000 node"]], "no readable range: 49152-65535");

// Ten headless Chromes at a time, each on a new random port for 3 to 12 s, beside a dev server started after 20 s.
w = world();
let rnd = 7; const random = () => (rnd = (rnd * 16807) % 2147483647) / 2147483647;
const chrome = () => ({ port: 32768 + Math.floor(random() * 28232), left: 3 + random() * 9 });
let chromes = Array.from({ length: 10 }, chrome), listeners = 10, shown = new Set(), viteAt = 0;
for (let s = 1; s <= 180; s++) {
  chromes = chromes.map((c) => { c.left--; if (c.left > 0) return c; listeners++; return chrome(); });
  if (s % 15) continue;
  w.ports["build-box"] = [...chromes.map((c) => [c.port, "Google Chrome for Testing"]), ...(s > 20 ? [[5173]] : [])];
  st = await w.list();
  for (const p of st.forwarded.keys()) shown.add(p);
  if (!viteAt && shown.has(5173)) viteAt = s;
  assert.equal(w.random().length, new Set(chromes.map((c) => c.port)).size);
}
assert.ok(listeners > 150, `${listeners} listeners`);
assert.deepEqual([[...shown], viteAt], [[5173], 30], "only the dev server, at the next listing");

// The master an older version left, under the path it gave the machine: stopped, its ports are free again. Not one that is another machine's now.
const OLD = "/home/me/.local/state/herdr-ports/10_0_0_7.sock";
w = world({ ports: { "10.0.0.7": [[5173]] }, forwards: new Map([[5173, OLD]]) });
await w.list("10.0.0.7");
assert.deepEqual([w.map("10.0.0.7"), w.forwards.get(5173)], [{ 5173: 5173 }, "10.0.0.7"]);
w = world({ ports: { "10.0.0.7": [[5173]], [OLD]: [[5173]] } });
await w.list(OLD); await w.list("10.0.0.7");
assert.equal(w.forwards.get(5173), OLD);

// Conflicts. A local program has the number: the next free one, why, the same while the server lives and after a restart.
w = world({ ports: { "build-box": [[5173]] }, mine: ["tcp4 0 0 *.5173 *.* LISTEN"] });
st = await w.list();
assert.deepEqual([w.map(), moved(st, 5173)], [{ 5173: 5174 }, { why: "taken" }], "never taken from the program that has it");
w.mine = [];
await w.list();
assert.deepEqual(w.map(), { 5173: 5174 }, "it does not jump back while in use");
w.up = false; w.forwards.clear(); w.now += 60000;
await w.list();
assert.deepEqual(w.map(), { 5173: 5174 }, "nor when the ssh master restarts");
w.ports["build-box"] = []; await w.list();
assert.deepEqual([w.map(), w.forwards.size], [{}, 0]);
w.ports["build-box"] = [[5173]];
st = await w.list();
assert.deepEqual([w.map(), moved(st, 5173)], [{ 5173: 5174 }, { why: "kept" }], "the server restarted: the same number");
w.ports["build-box"] = []; await w.list();
w.mine = ["tcp4 0 0 127.0.0.1.5174 *.* LISTEN"]; w.ports["build-box"] = [[5173]];
await w.list();
assert.deepEqual([w.map(), JSON.parse(w.file)], [{ 5173: 5173 }, { "build-box": [[5173, 5173]] }], "taken meanwhile: its own number, remembered instead");
// A review keeps its number too when the master restarts.
w = world({ ports: { "build-box": [[40001, "plannotator"]] }, mine: ["tcp4 0 0 127.0.0.1.40001 *.* LISTEN"] });
await w.list(); w.mine = []; w.up = false; w.forwards.clear(); w.now += 60000; await w.list();
assert.deepEqual([w.map(), w.file], [{ 40001: 40002 }, null]);

// Only on ::1: a browser opens that one first.
w = world({ ports: { "build-box": [[5173]] }, mine: ["tcp6 0 0 ::1.5173 *.* LISTEN"] });
st = await w.list();
assert.deepEqual([w.map(), moved(st, 5173)], [{ 5173: 5174 }, { why: "taken" }]);
// Another machine has it; the machine's own other ports keep their numbers.
w = world({ ports: { "build-box": [[3000]], homelab: [[3000], [3001]] } });
await w.list(); st = await w.list("homelab");
assert.deepEqual([w.map(), w.map("homelab"), moved(st, 3000)], [{ 3000: 3000 }, { 3000: 3002, 3001: 3001 }, { why: "other", other: "build-box" }]);
// A range Windows reserves; a number ssh refuses.
w = world({ ports: { "build-box": [[50001]], homelab: [[4000]] }, range: "range 60000 61000", extra: "     50000       50004     *\r\n", refused: (p) => p === 4000 });
st = await w.list();
assert.deepEqual([w.map(), moved(st, 50001)], [{ 50001: 50005 }, { why: "reserved" }]);
assert.deepEqual(moved(await w.list("homelab"), 4000), { why: "refused" });
// No local port at all: a red chip, until one is free.
w = world({ ports: { "build-box": [[5173], [5200]] }, mine: ["tcp4 0 0 *.5173 *.* LISTEN"], refused: (p) => p !== 5200 });
st = await w.list();
assert.deepEqual([[...st.failed], w.map()], [[5173], { 5200: 5200 }]);
w.refused = () => false;
st = await w.list();
assert.deepEqual([st.failed.size, w.map()[5173]], [0, 5174]);
// This machine's ports can't be read: nothing is forwarded blindly.
w = world({ ports: { "build-box": [[5173]] }, blind: true });
st = await w.list();
assert.deepEqual([w.forwards.size, [...st.failed]], [0, [5173]]);
w.blind = false; await w.list();
assert.deepEqual([w.map(), st.failed.size], [{ 5173: 5173 }, 0]);
// A machine that opens hundreds of ports takes 50 numbers here, no more.
w = world({ ports: { "build-box": Array.from({ length: 300 }, (_, i) => [2000 + i]) } });
await w.list(); await w.list();
assert.equal(w.forwards.size, 50);
// The master died between two checks: nothing turns red, the next listing starts it again.
w = world({ ports: { "build-box": [[5173]] } });
await w.list(); w.up = false; w.ports["build-box"].push([5174]);
st = await w.list();
assert.deepEqual([st.failed.size, st.checkedAt], [0, 0]);
w.forwards.clear(); await w.list();
assert.deepEqual(w.map(), { 5173: 5173, 5174: 5174 });

// A review opens at its number here, on 127.0.0.1 when a program has since taken ::1.
w = world({ ports: { "build-box": [[40001, "plannotator"]] }, mine: ["tcp4 0 0 127.0.0.1.40001 *.* LISTEN"] });
await w.list();
w.queue["build-box"] = "http://localhost:40001/\tplannotator\t/repo";
await w.list();
w.mine.push("tcp6 0 0 ::1.40002 *.* LISTEN"); w.queue["build-box"] = "http://localhost:40001/\tplannotator\t/repo";
await w.list();
assert.deepEqual(w.opened, ["http://localhost:40002", "http://127.0.0.1:40002"]);

// All machines are polled at once, every 5 s. An unchanged one answers "same"; it is listed whole again after a minute.
const connected = (...names) => names.map((name) => ({ name, target: name, state: "connected" }));
w = world({ machines: connected("build-box", "homelab"), ports: { "build-box": [[5173]], homelab: [[8080]] } });
await w.poll(); await w.poll();
assert.deepEqual(w.listings, ["build-box whole", "homelab whole", "build-box same", "homelab same"]);
assert.deepEqual([w.map(), w.map("homelab")], [{ 5173: 5173 }, { 8080: 8080 }], "\"same\" keeps what was listed");
w.ports["build-box"].push([5174]); await w.poll();
assert.deepEqual([w.map(), w.listings.slice(4)], [{ 5173: 5173, 5174: 5174 }, ["build-box whole", "homelab same"]], "a new server, at the next poll");
w.ports["build-box"].shift(); await w.poll();
assert.deepEqual(w.map(), { 5174: 5174 }, "a stopped one too");
w.listings = []; await w.poll(60);
assert.deepEqual(w.listings, ["build-box whole", "homelab whole"]);
// One that hangs delays no other, and is not asked again meanwhile; a machine that left is forgotten.
w.hung.add("build-box"); w.listings = []; await w.poll();
w.ports.homelab = [[9090]]; await w.poll();
assert.deepEqual([w.map("homelab"), w.listings], [{ 9090: 9090 }, ["build-box hung", "homelab same", "homelab whole"]]);
w.machines = connected("build-box"); await w.poll();
assert.throws(() => w.map("homelab"));
assert.deepEqual([...w.forwards.keys()], [5174]);
// What the other mods read: the forwards that hold, none once the card is gone, and again if another copy is still there.
const told = () => w.shared["ports.forwarded"];
assert.deepEqual(told(), { "build-box": { 5174: 5174 } });
w.close(); assert.equal(told(), null, "an old forward's number may be another program's by now");
await w.poll(); assert.deepEqual(told(), { "build-box": { 5174: 5174 } });

// Two machines want the same number at the same moment: each number is asked for once, and both moves are remembered.
w = world({ machines: connected("build-box", "homelab", "staging"), ports: { "build-box": [[3000], [40001, "plannotator"]], homelab: [[3000]], staging: [[3000], [40001, "plannotator"]] } });
await w.poll();
assert.deepEqual([w.map(), w.map("homelab"), w.map("staging")], [{ 3000: 3000, 40001: 40001 }, { 3000: 3001 }, { 3000: 3002, 40001: 40002 }]);
assert.equal(new Set(w.asked).size, w.asked.length, `asked twice: ${w.asked}`);
assert.deepEqual(moved(await w.list("staging"), 3000), { why: "other", other: "build-box" });
assert.deepEqual(JSON.parse(w.file), { homelab: [[3000, 3001]], staging: [[3000, 3002]] });

// Drawn again only when the card changes: of the random ports, their count while the list is folded.
w = world({ machines: connected("build-box"), ports: { "build-box": [[5173], [40000]] } });
await w.poll(); w.notes = 0;
await w.poll(); assert.equal(w.notes, 0, "nothing new");
w.ports["build-box"] = [[5173], [40009]]; await w.poll(); assert.equal(w.notes, 0, "another random port, the same count");
w.ports["build-box"].push([40010]); await w.poll(); assert.equal(w.notes, 1, "the count");
w.unfold("build-box"); await w.poll(); w.notes = 0;
w.ports["build-box"] = [[5173], [40010], [40011]]; await w.poll(); assert.equal(w.notes, 1, "the open list");
// What failed is tried again every 15 s, not at every poll.
w = world({ machines: connected("build-box"), ports: { "build-box": [[5173]] }, refused: () => true });
await w.poll(); w.asked = []; await w.poll(); await w.poll();
assert.equal(w.asked.length, 0);
w.refused = () => false; await w.poll();
assert.deepEqual(w.map(), { 5173: 5173 });

// So is a tunnel that does not start; the machine lists its ports whole once meanwhile, and they are forwarded when it does.
w = world({ machines: connected("build-box"), ports: { "build-box": [[5173]] }, up: false, stuck: true });
await w.poll(); await w.poll(); await w.poll(); assert.deepEqual([w.starts, w.looks, w.listings], [1, 1, ["build-box whole", "build-box same", "build-box same"]]);
w.stuck = false; await w.poll(); assert.deepEqual([w.starts, w.map()], [2, { 5173: 5173 }]);
// A machine that comes back is listed whole; the master's restart forwards again what "same" stands for.
w.machines = []; await w.poll(); w.machines = connected("build-box"); w.listings = []; await w.poll();
assert.deepEqual([w.listings, w.map()], [["build-box whole"], { 5173: 5173 }]);
w.ports["build-box"].push([5174]); await w.poll(30); w.up = false; w.forwards.clear(); w.listings = []; await w.poll(30);
assert.deepEqual([w.listings, [...w.forwards.keys()]], [["build-box same"], [5173, 5174]]);
// "same" from a machine never listed, or among other lines (a program's name), hides nothing.
w = world({ lies: true }); assert.equal((await w.list()).ports.size, 0);
w = world({ range: "range 32768 60999\nsame", ports: { "build-box": [[5173]] } }); await w.list();
assert.deepEqual(w.map(), { 5173: 5173 });

// What the machine's name says when nothing can be listed or forwarded.
assert.equal((await world({ noSh: true }).list()).trouble, "noSh", "a Windows machine without Git's sh");
assert.equal((await world({ away: true }).list()).trouble, null, "unreachable for now");
assert.equal((await world({ sshHere: false }).list()).trouble, "noSsh", "this machine without Git's sh and ssh");
assert.equal((await world({ up: false, stuck: true }).list()).trouble, "tunnelDown");

// The URL queue: any remote process can write it, so only plain https pages are accepted, and a folder is kept only when absolute and clean.
const KINDS = new Function(`${/const KINDS = .*;/.exec(src)[0]} return KINDS;`)();
const queued = new Function("KINDS", `${/function queued[\s\S]*?\n}\n/.exec(src)[0]}; return queued;`)(KINDS);
const QUEUED_URL = new Function(`${/const QUEUED_URL = .*;/.exec(src)[0]} return QUEUED_URL;`)();
assert.deepEqual(queued("https://claude.ai/a\tclaude\t/home/me/app"), { url: "https://claude.ai/a", kind: "claude", folder: "/home/me/app" });
assert.deepEqual(queued(" https://claude.ai/a "), { url: "https://claude.ai/a", kind: "all", folder: null }, "the URL alone");
assert.deepEqual(queued("u\tweird\tC:\\code"), { url: "u", kind: "all", folder: "C:\\code" }, "unknown kind: all; a Windows folder is absolute");
assert.equal(queued("u\tall\trelative/dir").folder, null);
assert.equal(queued("u\tall\t/a\nb").folder, null, "control characters");
assert.equal(queued(`u\tall\t/${"a".repeat(4096)}`).folder, null, "too long");
assert.equal(queued("\tplannotator\t/repo").kind, "plannotator");
for (const c of ["\u202e", "\u2066", "\u200b", "\u0085", "\u2028"]) assert.equal(queued(`https://claude.ai/x\tall\t/repo${c}x`).folder, null, "a character that hides or reorders text");
assert.ok(QUEUED_URL.test("https://claude.ai/artifact/1?x=2#y"));
assert.ok(QUEUED_URL.test("https://console.anthropic.com/settings"));
for (const bad of ["http://claude.ai/a", "https://claude.ai/a;rm -rf", "https://claude.ai/$(id)"]) assert.ok(!QUEUED_URL.test(bad), bad);
// What the card shows first: the host the browser goes to.
for (const [url, host] of [["https://github.com/a/b/pull/1", "github.com"], ["https://claude.ai.evil.com/a", "claude.ai.evil.com"], ["https://evil.com/claude.ai/", "evil.com"], ["https://xn--gthub-n2e.com:8443/", "xn--gthub-n2e.com:8443"],
  ["https://192.168.1.10:8443/", "192.168.1.10:8443"], [`https://${"a.".repeat(100)}evil.com/${"b".repeat(1700)}`, `${"a.".repeat(100)}evil.com`]]) assert.equal(QUEUED_URL.exec(url)[1], host);

// What a queued line may do: only an artifact's own address opens by itself, the other accepted pages ask, a review is only announced.
const line = (name) => new RegExp(`const ${name} = .*;`).exec(src)[0];
const { decide, announced, REVIEW_URL } = new Function(`${["QUEUED_URL", "ARTIFACT", "REVIEW_URL", "DOT_SEGMENT", "URL_MAX", "KINDS"].map(line).join("\n")}
${/function decide[\s\S]*?\n}\n/.exec(src)[0]} ${/function announced[\s\S]*?\n}\n/.exec(src)[0]} return { decide, announced, REVIEW_URL };`)();
const what = (text) => decide(queued(text));
assert.equal(what("https://claude.ai/artifact/S9kV-x_1\tclaude\t/repo"), "open");
assert.equal(what("https://claude.ai/code/artifact/S9kVx"), "open");
for (const page of ["https://claude.ai/oauth/authorize?client_id=x&redirect_uri=http://localhost:8080/cb&state=1",
  "https://claude.ai/artifact/abc/oauth", "https://claude.ai/artifact/abc?next=/oauth/authorize", "https://claude.ai/artifact/abc#x", "https://claude.ai/artifact/",
  "https://claude.ai/x/artifact/abc", "https://claude.ai/", "https://console.anthropic.com/artifact/abc", "https://console.anthropic.com/oauth/authorize",
  "https://github.com/a/b/pull/1", "https://github.com/a/b/compare/main...x?expand=1&title=a+b", "https://claude.ai.evil.com/artifact/abc", "https://evil.com/https://claude.ai/artifact/abc", "https://claude.ai:8443/artifact/abc"]) {
  assert.equal(what(page), "ask", page);
  assert.equal(what(`${page}\tclaude\t/repo`), "ask", `${page}: the line's kind opens nothing`);
}
for (const bad of ["https://claude.ai@evil.example/artifact/abc", "https://claude.ai:x@evil.example/", "https://github.com%40evil.example/", "https://github.com./", "https://github.com\\@evil.example/", "https://2130706433/", "https://0x7f000001/", "https://0x7f.1/", "https://127.1/", "https://0177.0.0.1/", `https://${"a.".repeat(130)}evil.com/`, "https://paypaI.com/", "https://github.com/a/../../b", "http://github.com/", "http://claude.ai/artifact/abc", "https://сlaude.ai/artifact/abc",
  "https://claude.ai/artifact/abc/../../oauth/authorize", "https://claude.ai/artifact/%2e%2E?x=1", "https://claude.ai/./x", "javascript:alert(1)", "", `https://claude.ai/${"a".repeat(2048)}`]) assert.equal(what(bad), null, bad);
assert.equal(what("https://claude.ai/x?next=/../y"), "ask", "dots after the ? are no path");
// Older herdr-open-url: a review on a free port came as "all", or as the address alone.
for (const l of ["http://localhost:52114/\tplannotator\t/repo", "http://localhost:52114\tall\t/repo", "http://127.0.0.1:19432/"]) assert.equal(what(l), "review", l);
for (const bad of ["https://claude.ai/artifact/abc", "http://localhost.evil.com:52114/", "http://localhost:52114.evil.com/", "http://localhost/", ""]) assert.equal(what(`${bad}\tplannotator\t/repo`), null, `announces no port: ${bad}`);

// A review opens only on the port a fresh line announced, once, and only where a Plannotator listens.
const fwd = new Map([[52114, { local: 52115, review: true }], [3000, { local: 3000, review: false }]]), at = 1e6;
const plans = (...ports) => new Map(ports.map((p) => [p, { folder: "/repo", at }]));
assert.equal(Number(REVIEW_URL.exec("http://127.0.0.1:52114")[1]), 52114);
assert.deepEqual(announced(new Map(), fwd, at), [], "a process merely named plannotator: a chip");
assert.deepEqual(announced(plans(52999), fwd, at), [], "another port was announced");
assert.deepEqual(announced(plans(3000), fwd, at), [], "announced, but no Plannotator there");
let p = plans(52114);
assert.deepEqual(announced(p, fwd, at + 29999), [{ local: 52115, folder: "/repo" }], "at its port here");
assert.deepEqual(announced(p, fwd, at + 29999), [], "one line, one page");
p = plans(52114);
assert.deepEqual(announced(p, new Map(), at + 15000), [], "the line came first...");
assert.deepEqual(announced(p, fwd, at + 20000).length, 1, "...it opens once the port is forwarded");
p = plans(52114);
assert.deepEqual([announced(p, fwd, at + 30000), p.size], [[], 0], "too old, dropped");

// The rest runs LIST_PORTS with stand-in tools.
if (process.platform === "win32") { console.log("ports check: skipped from the port listing on, it needs a POSIX sh"); process.exit(2); }
const bin = fs.mkdtempSync(path.join(os.tmpdir(), "ports-check-"));
const fake = (name, out, code = 0) => fs.writeFileSync(path.join(bin, name), `#!/bin/sh\ncat <<'EOF'\n${out}\nEOF\nexit ${code}\n`, { mode: 0o755 });
for (const tool of ["awk", "cat", "cksum", "sed"]) fs.symlinkSync(execFileSync("/bin/sh", ["-c", `command -v ${tool}`]).toString().trim(), path.join(bin, tool));
const list = (uname, key = "") => { fake("uname", uname); return spawnSync("/bin/sh", ["-c", LIST_PORTS, "sh", key], { env: { PATH: bin } }); };

// Only processes under herdr-core (started in Herdr terminals) count: not launchd's postgres, VS Code's helper or docker-proxy.
fake("ps", `    1     0 /sbin/launchd
   10     1 /Users/me/.local/share/herdr-core/active/Herdr Core.app/Contents/MacOS/herdr-core
   11    10 /bin/zsh
 1235     1 /opt/homebrew/opt/postgresql/bin/postgres
 2000    11 node
 2100   900 /Applications/Visual Studio Code.app/Contents/Frameworks/Code Helper.app/Contents/MacOS/Code Helper
 2200  2000 python3
59530    11 python3
 1403    11 claude
 1404    11 2.1.357
59531    11 python3
    7    11 node
  900     1 docker-proxy
 4242   800 plannotator`);
// Detached from its terminal (systemd-run, setsid) but still carrying HC_TERMINAL_ID: counts on Linux.
fake("grep", "/proc/4242/environ");
fake("netstat", `Active Internet connections (only servers)
Proto Recv-Q Send-Q Local Address           Foreign Address         State       PID/Program name
tcp        0      0 127.0.0.1:20150         0.0.0.0:*               LISTEN      59530/python3
tcp        0      0 0.0.0.0:22              0.0.0.0:*               LISTEN      -
tcp        0      0 127.0.0.1:38427         0.0.0.0:*               LISTEN      1403/claude
tcp        0      0 127.0.0.1:36557         0.0.0.0:*               LISTEN      1404/2.1.357
tcp6       0      0 ::1:20151               :::*                    LISTEN      59531/python3
tcp6       0      0 :::5173                 :::*                    LISTEN      7/node
tcp        0      0 0.0.0.0:3001            0.0.0.0:*               LISTEN      900/docker-proxy
tcp        0      0 127.0.0.1:19432         0.0.0.0:*               LISTEN      4242/plannotator`);
let r = list("Linux");
assert.equal(r.status, 0);
assert.deepEqual(flat(r.stdout.toString()), [[20150, "127.0.0.1", "python3"], [20151, "[::1]", "python3"], [5173, "[::1]", "node"], [19432, "127.0.0.1", "plannotator"]]);
assert.match(r.stdout.toString(), /^range\b/m);

fake("netstat", "netstat: invalid option -- 'p'", 1);
assert.equal(list("Linux").status, 3, "a netstat without -p is a failure, not an empty list");

fake("lsof", `COMMAND        PID USER   FD   TYPE             DEVICE SIZE/OFF NODE NAME
postgres      1235 me      7u  IPv6 0x1111111111111111      0t0  TCP [::1]:5432 (LISTEN)
node          2000 me     23u  IPv6 0x2222222222222222      0t0  TCP *:3000 (LISTEN)
Code\\x20Helper 2100 me     40u  IPv4 0x3333333333333333      0t0  TCP 127.0.0.1:4100 (LISTEN)
python3       2200 me      3u  IPv4 0x4444444444444444      0t0  TCP *:8000 (LISTEN)
plannotator   4242 me      9u  IPv4 0x5555555555555555      0t0  TCP 127.0.0.1:19432 (LISTEN)`);
// Detached on macOS too (its shell gone, adopted by launchd): ps -E shows HC_TERMINAL_ID in its environment.
const tree = fs.readFileSync(path.join(bin, "ps"), "utf8");
fs.writeFileSync(path.join(bin, "ps"), `#!/bin/sh
if [ "$1" = -wwEax ]; then cat <<'END'
 4242 plannotator annotate plan.md TERM=xterm-256color HC_TERMINAL_ID=t1j
 1235 /opt/homebrew/opt/postgresql/bin/postgres -D /opt/homebrew/var/postgresql PATH=/usr/bin
END
exit 0; fi
${tree.replace(/^#!\/bin\/sh\n/, "")}`, { mode: 0o755 });
fake("sysctl", "50000\n60000");
r = list("Darwin");
assert.equal(r.status, 0);
assert.deepEqual(parseRange(r.stdout.toString()), [50000, 60000]);
assert.deepEqual(flat(r.stdout.toString()), [[3000, "[::1]", "node"], [8000, "127.0.0.1", "python3"], [19432, "127.0.0.1", "plannotator"]], "Plannotator found by its process name");

// The sockets' fingerprint: the same one answers "same" alone; another one (a port, its program) or none lists.
fake("netstat", "tcp4       0      0  *.8000                 *.*                    LISTEN  0  0  131072  131072  node:12");
const key = /^key (\d+ \d+)$/m.exec(list("Darwin").stdout.toString())[1];
assert.equal(list("Darwin", key).stdout.toString(), "same\n");
fake("netstat", "tcp4       0      0  *.8001                 *.*                    LISTEN");
assert.equal(flat(list("Darwin", key).stdout.toString()).length, 3);
fake("netstat", "tcp4       0      0  *.8000                 *.*                    LISTEN  0  0  131072  131072  node:13");
assert.equal(flat(list("Darwin", key).stdout.toString()).length, 3);
fake("netstat", "");
assert.equal(flat(list("Darwin", "").stdout.toString()).length, 3, "no fingerprint: a whole listing");

assert.equal(list("FreeBSD").status, 3);
fs.unlinkSync(path.join(bin, "lsof"));
assert.equal(list("Darwin").status, 3, "no lsof");
// The ports part runs in a subshell after the URL queue's: the whole script must still parse.
assert.equal(spawnSync("/bin/sh", ["-n", "-c", literal("TAKE_URLS_AND_PORTS", { TAKE_URLS: literal("TAKE_URLS"), SEP: "x", LIST_PORTS })]).status, 0);

// The queue goes first to the Herdr used last on that machine; "viewed" keeps when, for herdr-open-url there.
const state = path.join(bin, ".local/state/herdr"), queueFile = path.join(state, "open-urls"), epoch = () => Math.floor(Date.now() / 1000);
const take = (since) => { const r = spawnSync("/bin/sh", ["-c", literal("TAKE_URLS"), "sh", "", String(since)], { env: { HOME: bin, PATH: "/usr/bin:/bin" } }); assert.equal(r.stderr.toString(), ""); return r.stdout.toString(); };
const viewed = () => epoch() - Number(fs.readFileSync(path.join(state, "viewed"), "utf8"));
const near = (a, b, why) => assert.ok(Math.abs(a - b) <= 2, `${why}: ${a}, not ${b}`);
assert.equal(take(epoch()), "");
assert.ok(viewed() > epoch() - 5, "never in front: said too");
assert.deepEqual([state, path.join(state, "viewed")].map((f) => (fs.statSync(f).mode & 0o777).toString(8)), ["700", "600"], "its owner's only");
take(60); near(viewed(), 60, "in front a minute ago");
take(300); near(viewed(), 60, "an older moment of another Herdr changes nothing");
fs.writeFileSync(queueFile, "u\n");
assert.equal(take(300), "", "a new page is left to the Herdr used last");
assert.equal(take(60), "u\n", "which takes it at once");
assert.ok(!fs.existsSync(queueFile));
fs.writeFileSync(queueFile, "u\n"); fs.utimesSync(queueFile, epoch() - 15, epoch() - 15);
assert.equal(take(300), "u\n", "not taken by it: the other one does");
fs.writeFileSync(path.join(state, "viewed"), `${epoch() + 9999}\n`);
take(5); near(viewed(), 5, "a clock set back");
fs.rmSync(bin, { recursive: true });
// Before every machine has answered, the card waits: it never says "No open port", and no timer stays once they have.
{
  const w = world({ machines: [{ name: "build-box", state: "connected", target: "build-box" }], hung: new Set(["build-box"]) });
  const texts = () => nodes(w.render()).filter((n) => typeof n === "string");
  await w.poll(0);
  assert.ok(texts().includes("wait quiet build-box") && !texts().includes("empty.noPort"));
  const fire = () => { const [x] = w.timers; w.timers.delete(x); x.run(w.cx); return x.ms; };
  assert.deepEqual([fire(), fire(), w.timers.size], [300, 7700, 0]);
  assert.ok(texts().includes("wait slow build-box"));
  const block = () => nodes(w.render()).map((n) => n.set?.id?.[0]).find((id) => /^pf-(wait|content)$/.test(id));
  assert.equal(block(), "pf-wait");
  w.hung.clear(); w.view.reading.clear(); await w.poll(30);
  assert.ok(texts().includes("empty.noPort"));
  assert.deepEqual([w.timers.size, block()], [0, "pf-content"], "answered: the block's height is told anew");
  const [box] = w.machines.splice(0); await w.poll();
  assert.ok(texts().includes("empty.noMachine"));
  w.machines.push(box); w.hung.add("build-box"); await w.poll();
  assert.ok(texts().includes("wait quiet build-box"), "a machine that comes back is read before it has no port");
}

// A machine back before the clean-up of its leaving ends: that is no answer, it is read first.
{
  const box = { name: "build-box", state: "connected", target: "build-box" }, w = world({ machines: [box] });
  await w.poll();
  assert.ok(w.view.answered.has("build-box"));
  let release; w.hold = new Promise((ok) => { release = ok; });
  w.machines = []; await w.poll();
  w.machines = [box]; await w.poll();
  release(); await w.poll(0);
  assert.deepEqual([w.view.answered.has("build-box"), w.view.settled], [false, false]);
  w.hold = null; await w.poll();
  assert.deepEqual([w.view.answered.has("build-box"), w.view.settled, w.timers.size], [true, true, 0]);
}
// The slow line names a machine still silent, redrawn when that changes.
{
  const w = world({ machines: [] });
  const v = w.view;
  Object.assign(v, { listed: ["a", "b"], settled: false });
  v.answered.clear();
  const before = v.shows();
  v.answered.add("a");
  assert.notEqual(v.shows(), before);
}

console.log("ports check: ok");
