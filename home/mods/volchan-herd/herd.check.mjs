// Self-check of Volchan's Herd's pure logic (browsers.js paths and rules file, herd.js run and layout helpers, agents.js picks, revive-fr.js): node mods/volchan-herd/herd.check.mjs
// @ts-nocheck: a Node script (fs, assert, import.meta.url), not Herdr runtime code: the mod's jsconfig has no Node types.
import fs from "fs"; import os from "os"; import path from "path"; import assert from "assert"; import { fileURLToPath, pathToFileURL } from "url";

// The mod's files in a scratch folder, Herdr's modules swapped for stubs whose answers the checks set (state).
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "volchan-herd-check-"));
const here = path.dirname(fileURLToPath(import.meta.url));
fs.writeFileSync(path.join(dir, "herdr.mjs"), `export const state = { shared: {}, layout: null, platform: "linux", home: "/home/me", files: {}, spaces: [] };
const none = () => null, later = async () => null;
export const shared = (k) => state.shared[k] ?? null, setShared = (k, v) => { state.shared[k] = v; return null; };
export const layout = () => state.layout, window = () => ({ platform: state.platform }), home = () => state.home, appHome = () => state.home + "/.config/herdr-app";
export const exec = async () => ({ code: 1, stdout: "", stderr: "" }), hc = exec, readTextFile = async (p) => { if (state.held === p) throw new Error("EBUSY"); return state.files[p] ?? null; }, writeTextFile = async (p, text) => { const why = state.refuse; if (why) throw new Error(why); state.files[p] = text; return null; }, knownAgents = async () => [];
export const theme = () => ({}), props = () => ({}), checking = () => false, run = none, machines = () => [], updates = () => ({ app: { version: "0.1.21" } }), spaces = () => state.spaces, focused = none, pickFolder = later, pickFiles = later;
export const settings = () => ({}), openOverlay = () => "", closeOverlay = none, keys = () => [], terminals = () => [], notify = none;`);
fs.writeFileSync(path.join(dir, "gpui.mjs"), `export const pressed = {}; // the last keyboard handler given
const el = () => new Proxy({}, { get: (_t, k) => (k === "when" ? (on, f) => { if (on) f(el()); return el(); } : k === "on_key_down" ? (f) => { pressed.key = f; return el(); } : el) });
export class View {}
export const InputState = { new: () => { const on = {}, cx = { notify() {} }; let text = ""; return { on: (k, f) => { on[k] = f; }, value: () => text, set_value: (v) => { text = v; }, focus: () => on.focus(null, cx), blur: () => on.blur(null, cx) }; } };
export const div = el, svg = el, image = el, v_flex = el, h_flex = el, Popup = {}, Input = {}, Switch = {}, TextareaState = {}, Textarea = {}, ScrollHandle = {};
export const Slider = {}, SliderTrack = {}, SliderIndicator = {}, SliderThumb = {}, SliderState = {};`);
for (const f of fs.readdirSync(here).filter((f) => f.endsWith(".js"))) {
  fs.writeFileSync(path.join(dir, f), fs.readFileSync(path.join(here, f), "utf8")
    .replace(/from "herdr"/g, 'from "./herdr.mjs"').replace(/from "gpui-(kit|base)"/g, 'from "./gpui.mjs"'));
}
const imp = (f) => import(pathToFileURL(path.join(dir, f)).href);
const { state } = await imp("herdr.mjs");
const br = await imp("browsers.js"), herd = await imp("herd.js"), { reviveText } = await imp("revive-fr.js"), agents = (await imp("agents.js")).default;

// The welcome's cards: the description always, the requirement only when missing or left to do.
assert.deepEqual(herd.welcomeCard("cpu", { tone: "ok", key: "need.signedIn" }), { desc: "Cpu", need: null });
assert.equal(herd.welcomeCard("cpu", { tone: "later", key: "need.notSignedIn" }).need?.key, "need.notSignedIn");
assert.equal(herd.welcomeCard("cpu", { tone: "missing", key: "need.absent.mac" }).need?.key, "need.absent.mac");

// The uninstall's tab: on this machine even when another one's space is shown, in the home folder, each value an argument of its own.
const [far, near, shown] = [{ id: "nas/s1", machine: "nas", active: true }, { id: "s2", machine: null, active: false }, { id: "s3", machine: null, active: true }];
state.home = "/home/me too";
const tabOf = (...open) => { state.spaces = open; return herd.uninstallTab("/opt/my clone", "fr", "Désinstallation"); };
assert.deepEqual(tabOf(near, shown), ["tab.new", { space: "s3", name: "Désinstallation", folder: "/home/me too", argv: ["python3", "-X", "utf8", "/opt/my clone/setup/configure.py",
  "--uninstall", "--restart", "--wait", "--lang", "fr", "--home", "/home/me too/.config/herdr-app"] }]);
assert.equal(tabOf(far, near)[1].space, "s2", "the space shown is on another machine");
for (const open of [[far], []]) assert.deepEqual([tabOf(...open)[0], tabOf(...open)[1].machine], ["space.new", ""], "no space on this machine");
state.platform = "windows";
assert.equal(tabOf(near)[1].argv[0], "python");
Object.assign(state, { platform: "linux", home: "/home/me", spaces: [] });
// The window makes way for that tab: nothing left there to wait for.
const mainJs = fs.readFileSync(path.join(here, "main.js"), "utf8");
assert.ok(/run\(\.\.\.uninstallTab\([^\n]*\n[^\n]*\n\s*closeDialog\(\);/.test(mainJs) && !mainJs.includes("uninstalling"), "the window stays on an uninstall");

// Folders: forward slashes, no trailing one, lower case only for Windows paths.
assert.equal(br.norm("/a/b/"), "/a/b");
assert.equal(br.norm("/"), "/");
assert.equal(br.norm("C:\\Code\\Repo\\"), "c:/code/repo");
assert.equal(br.norm("/Code/Repo"), "/Code/Repo");
assert.ok(br.absolute("/x") && br.absolute("C:\\x") && br.absolute("d:/x"));
assert.ok(!br.absolute("~/x") && !br.absolute("code") && !br.absolute("/a\nb"));
assert.equal(br.keyOf({ folder: "/a/b/", kind: "all" }), br.keyOf({ folder: "/a/b", machine: null, kind: "all" }));
assert.notEqual(br.keyOf({ folder: "/a", kind: "all" }), br.keyOf({ folder: "/a", machine: "build-box", kind: "all" }));

// browsers.json: a default only with a browser, rules only with a folder, a known kind and a browser; junk gives none.
assert.deepEqual(br.parseCfg(null), { default: null, rules: [] });
assert.deepEqual(br.parseCfg("{oops"), { default: null, rules: [] });
assert.deepEqual(br.parseCfg('{"default":{"profile":"p"},"rules":{}}'), { default: null, rules: [] });
const cfg = br.parseCfg(JSON.stringify({ default: { browser: "helium", profile: null }, rules: [
  { folder: "/w", kind: "all", browser: "chrome" }, { folder: "/w", kind: "mail", browser: "chrome" }, { kind: "all", browser: "chrome" },
  { folder: "/x", kind: "ports" }, null, { folder: "/y", kind: "claude", browser: "system", machine: "build-box" }] }));
assert.deepEqual(cfg.default, { browser: "helium", profile: null });
assert.deepEqual(cfg.rules.map((r) => r.folder), ["/w", "/y"]);

// Rules by folder: this machine's tab joins every browser rule (remote folders included, after its own) with its Claude
// rules; a remote tab shows only that machine's Claude rules. Try marks the winning rows (machine + folder).
const rules = await imp("rules.js");
const bRules = [{ folder: "/Users/me/work/acme/", kind: "plannotator", browser: "helium" }, { folder: "/Users/me/work/acme", kind: "all", browser: "chrome" },
  { folder: "/Users/me/perso", kind: "all", browser: "firefox" }, { folder: "/home/me/acme", machine: "build-box", kind: "all", browser: "chrome" },
  { folder: "/Users/me/oss", machine: "build-box", kind: "all", browser: "chrome" }];
const cRules = [{ folder: "/Users/me/work/acme", dir: "/Users/me/.claude-acme", label: "Acme" }, { folder: "/Users/me/oss", dir: "/Users/me/.claude", label: "Me" }];
const mac = rules.joinRules(bRules, cRules, null);
assert.deepEqual(mac.map((r) => [r.machine, r.key]), [[null, "/Users/me/oss"], [null, "/Users/me/perso"], [null, "/Users/me/work/acme"], ["build-box", "/home/me/acme"], ["build-box", "/Users/me/oss"]]);
assert.deepEqual(mac[2].browsers.map((r) => r.kind), ["all", "plannotator"]);
assert.equal(mac[2].claude.label, "Acme");
assert.ok(mac[0].browsers.length === 0 && mac[0].claude.label === "Me");
assert.ok(mac[1].claude === null && mac[1].browsers[0].browser === "firefox");
assert.ok(mac[4].claude === null && mac[4].browsers.length === 1, "a remote folder's row never takes this machine's account");
const boxClaude = [{ folder: "/home/me/acme", dir: "/home/me/.claude-acme", label: "Acme" }];
// "Try a folder" is built only where it is placed, under a table with rows and without the form: Tab goes to each field built.
{
  const { div } = await imp("gpui.mjs"), pass = () => div(), built = [];
  const ui = new Proxy({}, { get: (_t, k) => (k === "field" ? (id) => { built.push(id); return div(); } : pass) });
  const table = (list, form) => { built.length = 0; ({ ...rules.default, ui, br: { cfg: { rules: list } }, ca: { by: {} }, rl: {}, brTry: { value: () => "" }, claudeMachines: () => [], rlRowFolder: () => "", rlBrowserCell: pass, brGone: () => false }).rlTable(null, form); return built.join(); };
  assert.deepEqual([table(bRules, false), table(bRules, true), table([], false)], ["br-try", "", ""]);
}
const boxRows = rules.joinRules(bRules, boxClaude, "build-box");
assert.deepEqual(boxRows.map((r) => [r.machine, r.key, r.browsers.length, r.claude.label]), [["build-box", "/home/me/acme", 0, "Acme"]]);
assert.deepEqual(rules.joinRules(bRules, [], "build-box"), []);
assert.deepEqual([...rules.tryWinners({ level: "rule", rule: bRules[1] }, { level: "rule", rule: cRules[0], dir: "/Users/me/.claude-acme" })], [rules.rowId(null, "/Users/me/work/acme")]);
assert.deepEqual([...rules.tryWinners({ level: "default" }, { level: "rule", rule: cRules[1], dir: "/Users/me/.claude" })], [rules.rowId(null, "/Users/me/oss")]);
assert.deepEqual([...rules.tryWinners({ level: "rule", rule: bRules[4] }, null, "build-box")], [mac[4].id]);
assert.equal(rules.tryWinners({ bad: true }, { bad: true }).size, 0);

// Updates: a release note's area, the new mods checked at first (recommended, never refused), configure.py's arguments.
const up = await imp("updates.js");
assert.deepEqual(up.noteParts("Volchan's Herd: rules by folder in one table"), { area: "Volchan's Herd", text: "Rules by folder in one table" });
assert.deepEqual(up.noteParts("Islands : rail plus léger"), { area: "Islands", text: "Rail plus léger" });
assert.deepEqual(up.noteParts("No area here"), { area: null, text: "No area here" });
assert.deepEqual([...up.firstPick([{ id: "a", recommended: true }, { id: "b" }, { id: "c", recommended: true, never: true }])], ["a"]);
assert.deepEqual(up.updateArgs(new Set()), ["--update"]);
assert.deepEqual(up.updateArgs(new Set(["port-forward", "git-graph"])), ["--update", "--add", "git-graph,port-forward"]);
assert.deepEqual(up.updateArgs(new Set(), "1.0.0"), ["--update", "--to", "1.0.0"]);

// The notes kept after an update: the installed version's whole, the earlier ones apart; just after it, every version it
// went through; nothing for a version without notes or an older configure.py.
const past = ["3", "2", "1"].map((version) => ({ version, notes: [`n${version}`] })), ids = (o) => [o.shown, o.earlier].map((l) => l.map((v) => v.version).join());
assert.deepEqual(ids(up.pastNotes(past, "3")), ["3", "2,1"]);
assert.deepEqual(ids(up.pastNotes(past, "3", past.slice(0, 2))), ["3,2", "1"]);
assert.deepEqual(ids(up.pastNotes(past.slice(1), "3", [{ version: "3", notes: [] }])), ["", "2,1"]);
assert.deepEqual(ids(up.pastNotes([], "3")), ["", ""]);

// An update reloads the mod, which stops what awaited configure.py: the new copy, or the window opened again, shows it under
// way and follows its run file to its end, once. Until then, no check, no second update, no mod installed or removed.
{
  const file = herd.runFile(), now = Date.now() / 1000, ran = [], mods = (await imp("mods.js")).default;
  const cx = { notify() {}, tasks: [], spawn(f) { this.tasks.push(f(this)); } };
  const waits = { update: true, current: "1", latest: "2", notes: [{ version: "2", notes: ["n"] }] };
  const opens = (going, o = {}) => {
    state.shared["setup.update"] = going ? null : waits; // what is shared may be lost, or read again meanwhile
    state.shared["volchan-herd.going"] = going;
    const view = { ...mods, ...up.default, ui: {}, local: { role: "install", version: "1" }, ended: 0, finish() { this.ended++; }, readNotes() {}, readLocal: async () => ({}), setupRun: async (args) => { ran.push(args); return { code: 1, stdout: "", stderr: "" }; }, ...o };
    view.initUpdates(); return view;
  };
  const going = { to: "2", back: false, at: now, s: waits, added: ["m"], notes: [{ version: "2", notes: ["n"] }] };
  const says = (run) => { state.files[file] = JSON.stringify(run); };
  const open = Symbol.for("herd.dialog.open"), dialog = { modal: undefined, locked: true }; // the stub's props() has no overlay
  globalThis[open] = [dialog];
  assert.match(mainJs, /if \(this\.up\.busy\) this\.section = "updates";[\s\S]*every\(1000, \(cx\) => \{ this\.followUpdate\(cx\);.*\n {4}this\.lockUpdate\(\);/, "reloaded, or opened again: shown, followed, then locked");
  assert.match(mainJs, /if \(run && !this\.up\.busy && \(run\.mods\?\.length \|\| run\.remove\?\.length\)/, "its run is not one of Mods'");
  assert.match(mainJs, /toClose: locked \?\? .*closeTip: locked \?\? /, "the window says why it stays");
  assert.match(mainJs, /async close\(\) \{\n {4}unmarkDialog\(\);/, "closed by force while it saves: no lock left behind, which would close the next window");
  let view = opens(going);
  dialog.locked = false; view.lockUpdate(); assert.equal(dialog.locked, false, "the app started again: followed, not locked");
  globalThis[Symbol.for("herd.update.started")] = now; view.lockUpdate(); assert.equal(dialog.locked, true);
  says({ state: "done", started: now - 3600, mods: ["m"] }); // an older run's
  await view.followUpdate(cx);
  assert.equal(up.updateEnd({ state: "failed", started: now - 3 }, now, now), null, "one that failed just before, tried again");
  says({ state: "running", started: now + 1, mods: ["m"] });
  await view.followUpdate(cx);
  view.checkUpdates(cx); view.runUpdate(cx); view.install(["x"], cx); view.removeMod("x", cx); await Promise.all(cx.tasks);
  assert.deepEqual([view.up.busy, view.up.going.to, view.installing(), view.upMark(), ran], [true, "2", true, { state: "working" }, []]);
  says({ state: "done", started: now + 1, mods: ["m"] });
  await Promise.all([view.followUpdate(cx), view.followUpdate(cx)]); await view.followUpdate(cx);
  assert.deepEqual([view.up.busy, view.up.result.version, view.up.result.added, view.local.version, view.ended], [false, "2", ["m"], "1", 1]);
  assert.equal(dialog.locked, false, "the window closes again after a success");
  assert.deepEqual([state.shared["volchan-herd.going"], state.shared["setup.update"].current, JSON.parse(state.files[file]).seen], [null, "2", true], "its end is shared, and Mods doesn't show that run");
  // Read slowly, and answered once the next second's call ended the update: what Mods started since keeps its run file.
  view = opens(going); let answers; const ended = JSON.stringify({ state: "done", started: now + 1 }), mine = { state: "running", started: now + 9, mods: ["x"] };
  state.files[file] = new Promise((r) => { answers = r; }); const late = view.followUpdate(cx);
  state.files[file] = ended; await view.followUpdate(cx); says(mine); answers(ended); await late;
  assert.deepEqual([view.ended, JSON.parse(state.files[file])], [1, mine]);
  view = opens(going); says({ state: "failed", started: now + 1, error: "disk full" }); dialog.locked = true;
  await view.followUpdate(cx);
  assert.equal(dialog.locked, false, "after a failure too");
  assert.deepEqual([view.up.busy, view.up.result.ok, view.up.result.error, [...view.up.pick]], [false, false, "disk full", ["m"]], "a failure too, its mods still picked");
  // A program that never answers: 10 minutes after its start, whoever opens the window. Older than that, nothing is shown.
  says({ state: "running", started: now });
  assert.deepEqual([up.updateEnd({ state: "running", started: now }, now, now + 599), up.updateEnd(null, now, now + 601)?.code, up.updateEnd(null, now, now - 3600)?.code], [null, 1, 1], "the clock put back too");
  assert.deepEqual([opens({ ...going, at: now - 601 }).up.busy, opens({ ...going, at: now + 3600 }).up.busy, opens(going, { welcome: true }).up.busy, opens(null).up.busy], [false, false, false, false]);
  // Whatever fails at its end, or in reading the setup, the window closes again.
  says({ state: "failed", started: now + 1, error: "disk full" });
  view = opens(going, { readUndone: async () => { throw new Error("x"); } }); dialog.locked = true;
  await assert.rejects(view.followUpdate(cx));
  assert.deepEqual([view.up.busy, dialog.locked, state.shared["volchan-herd.going"]], [false, false, null]);
  view = opens(going, { local: null }); dialog.locked = true;
  await view.followUpdate(cx); assert.equal(dialog.locked, true, "still being read");
  view.readError = { error: "held" };
  await view.followUpdate(cx); assert.deepEqual([view.up.result.ok, dialog.locked], [false, false]);
  // Going back left it to the older version's window, which showed that end: another update's window doesn't say it again.
  says({ state: "done", started: now + 1, seen: true });
  view = opens(going); dialog.locked = true; cx.tasks = [];
  await view.followUpdate(cx); await Promise.all(cx.tasks);
  assert.deepEqual([view.up.busy, view.up.result, view.ended, dialog.locked, ran.at(-1)], [false, null, 0, false, ["--check"]]);
  assert.match(mainJs, /if \(this\.up\.busy && dialogLocked\(\)\) \{ closeDialog\(\); return; \}\n {4}this\.start\(cx\);/, "opened again over it: one window");
  // The copy that awaits configure.py leaves its run file alone.
  view = opens(null, { setupRun: (args) => { ran.push(args); return new Promise(() => {}); } });
  view.runUpdate(cx); says({ state: "done", started: Date.now() / 1000 });
  await view.followUpdate(cx);
  assert.deepEqual([view.up.busy, state.shared["volchan-herd.going"].to, ran.at(-1)], [true, "2", ["--update", "--progress"]]);
  assert.equal(dialog.locked, true, "the window stays open while it runs");
  delete globalThis[open];
  state.shared = {}; state.files = {};
}

// The channel: the check's, else setup.json's, else stable; a beta stays on a steadier channel, never on its own or below.
assert.deepEqual([up.channelOf({ channel: "beta" }, { channel: "rc" }), up.channelOf({}, { channel: "rc" }), up.channelOf(null, null), up.channelOf({ channel: "nightly" }, null)], ["beta", "rc", "stable", "stable"]);
assert.deepEqual(up.CHANNELS.map((c) => up.staysAhead(c, "1.0.0-beta.1")), [true, true, false, false]);
assert.ok(!up.staysAhead("stable", "1.0.0") && !up.staysAhead("stable", "2026.12.26.7"));
// Choosing one: a check under way ends first, then the old answer goes and a new check follows; a failure keeps all of it.
{
  const ran = [], old = { channel: "beta", update: true, current: "1.0.0-beta.1", latest: "1.0.0-beta.2" };
  const view = { ...up.default, local: { role: "install", version: "1.0.0-beta.1", answers: { channel: "beta" } }, readNotes() {} };
  const cx = { notify() {}, sleep: () => new Promise((r) => setTimeout(r, 1)), tasks: [], spawn(f) { this.tasks.push(f(this)); } };
  const settle = async () => { for (let n = -1; n !== cx.tasks.length;) { n = cx.tasks.length; await Promise.all(cx.tasks); } };
  state.shared["setup.update"] = old;
  view.initUpdates(); view.up.pick = new Set(["gone"]);
  view.setupRun = async (args) => { ran.push(args.join(" ")); return { code: 1, stdout: "", stderr: "x\nno way" }; };
  view.setChannel("beta", cx); view.setChannel("nightly", cx); view.setChannel("--update", cx); await settle();
  assert.deepEqual(ran, []);
  view.setChannel("stable", cx); await settle();
  assert.deepStrictEqual([ran, view.up.channelError, view.up.setting, view.up.s, up.channelOf(view.up.s, view.local.answers)], [["--channel stable"], { error: "no way", output: "x\nno way" }, null, old, "beta"]);
  let answer = old; ran.length = 0;
  view.setupRun = async (args) => {
    ran.push(args.join(" ")); const s = answer;
    if (args[0] === "--check") await cx.sleep(); else answer = { channel: "stable", update: false, current: "1.0.0-beta.1", latest: "1.0.0-beta.1" };
    return { code: 0, stdout: JSON.stringify(s), stderr: "" };
  };
  view.checkUpdates(cx); view.setChannel("stable", cx);
  assert.equal(view.up.setting, "stable"); await settle();
  assert.deepStrictEqual([ran, view.up.s.channel, view.up.pick.size, view.up.channelError, state.shared["setup.update"].update], [["--check", "--channel stable", "--check"], "stable", 0, null, false]);
  // A merge begun for the old channel's version: nothing to merge once no version waits; no switch while an agent merges.
  view.up.s = { ...view.up.s, conflicts: ["a"] };
  assert.deepEqual(up.toMerge(view.up.s), []); assert.equal(view.upMark(), null);
  view.up.s = { ...view.up.s, update: true };
  assert.deepEqual([up.toMerge(view.up.s), view.upMark()], [["a"], { state: "warning" }]);
  view.up.agent = { term: "x" }; view.setChannel("beta", cx);
  assert.equal(view.up.setting, null);
  delete state.shared["setup.update"];
}

// The channel's versions: chosen from their row, an older one only once confirmed with the mods it doesn't have; the one
// left is offered without a mark; what waits to be merged says for which version.
{
  const row = (version, blocked = null) => ({ version, notes: [`Area: ${version}`], blocked });
  const beta = [row("1.2.0-beta.1"), row("1.1.0-beta.2", "installed"), row("1.1.0-beta.1"), row("1.0.0"), row("2026.12.27.2", "tooOld")];
  const s = { role: "install", channel: "beta", current: "1.1.0-beta.2", latest: "1.2.0-beta.1", update: true, notes: [], versions: beta, empty: ["rc", "alpha"] };
  const stable = { ...s, channel: "stable", update: false, latest: "1.1.0-beta.2", versions: beta.filter((v) => v.blocked === "installed" || !v.version.includes("beta")) };
  assert.deepStrictEqual(["1.1.0-beta.1", "1.0.0-rc.2", "1.0.0", "2026.12.27.2", "1.0.0-alpha.1"].map(up.stageOf), ["beta", "rc", "stable", "stable", "alpha"]);
  assert.deepStrictEqual(beta.map((v) => up.isOlder(s, v.version)), [false, false, true, true, true]);
  assert.ok(!up.isOlder({ ...s, versions: beta.slice(0, 1) }, "1.2.0-beta.1") && !up.isOlder(null, "1.0.0"), "the installed version past the end of the list");
  assert.deepStrictEqual([up.between(s, "1.0.0"), up.between(s, "1.2.0-beta.1")].map((l) => l.map((v) => v.version)), [["1.1.0-beta.2", "1.1.0-beta.1"], ["1.2.0-beta.1"]]);
  const old = { ...stable, versions: undefined };
  assert.deepStrictEqual([[stable, "stable"], [s, "beta"], [old, "stable"], [{ ...stable, latest: undefined }, "stable"]].map((x) => up.olderNewest(...x)?.version), ["1.0.0", undefined, undefined, undefined]);
  assert.equal(up.olderNewest({ ...stable, versions: [beta[1], beta[4]] }, "stable").blocked, "tooOld");
  const merge = (o) => up.mergeTo({ ...s, conflicts: ["a"], ...o });
  assert.deepStrictEqual([merge({ merge_to: "1.0.0", update: false }), merge({ merge_to: "1.3.0-alpha.1" }), merge({ merge_to: "2026.12.27.2" }), merge({ conflicts: [], merge_to: "1.0.0" }), merge({ versions: undefined }), merge({ versions: undefined, update: false })],
    ["1.0.0", null, null, null, "1.2.0-beta.1", null]);
  assert.deepStrictEqual([up.listAfter(s, "beta", "1.0.0"), up.listAfter(stable, "stable", "1.0.0")].map((l) => l.map((v) => [v.version, v.blocked].join(" "))),
    [["1.2.0-beta.1 ", "1.1.0-beta.2 ", "1.1.0-beta.1 ", "1.0.0 installed", "2026.12.27.2 tooOld"], ["1.0.0 installed", "2026.12.27.2 tooOld"]]);

  // The section drawn with a kit that keeps its buttons and its messages, in English.
  const strings = "/home/me/.config/herdr-app/mods/volchan-herd/i18n/", merging = "/home/me/.config/herdr-app/.merge/_setup/";
  for (const l of ["en", "fr"]) state.files[`${strings}${l}.json`] = fs.readFileSync(path.join(here, `i18n/${l}.json`), "utf8");
  state.files["/home/me/.config/herdr-app/setup.json"] = '{"lang": "en"}';
  await (await imp("i18n.js")).loadStrings();
  const { div } = await imp("gpui.mjs"), ran = [];
  let shown = {}, answer = () => ({ code: 0, stdout: "{}", stderr: "" });
  const pass = () => div(), ui = new Proxy({}, { get: (_t, k) => ({
    button: (id, text, go, o = {}) => { shown.buttons[id] = { text, go, off: Boolean(o.off || o.busy), kind: o.kind }; return div(); },
    message: (_c, st, title, text, o = {}) => { shown.messages.push([st, title]); shown.texts.push(text); if (o.report) shown.report = o.report.what; return div(); },
    sub: (text) => { shown.subs.push(text); return div(); },
    row: (id) => { shown.rows.push(id); return div(); } })[k] ?? pass });
  const view = { ...br.default, ...up.default, ui, doctor: null, known: [], chosen: () => null, brDrop: pass, finish() {}, readNotes() {}, readLocal: async () => ({}),
    local: { role: "install", version: "1.1.0-beta.2", answers: { channel: "beta" } }, setupRun: async (args) => { ran.push(args.join(" ")); return answer(args); } };
  const cx = { notify() {}, sleep: () => new Promise((r) => setTimeout(r, 1)), tasks: [], spawn(f) { this.tasks.push(f(this)); } };
  const settle = async () => { for (let n = -1; n !== cx.tasks.length;) { n = cx.tasks.length; await Promise.all(cx.tasks); } };
  const draw = () => { shown = { buttons: {}, messages: [], texts: [], subs: [], rows: [] }; shown.state = view.updatesView({}).state; return shown; };
  const press = async (id) => { assert.ok(!draw().buttons[id].off, id); shown.buttons[id].go(cx); await settle(); return draw(); };
  const open = (st, o = {}) => { delete state.shared["setup.update"]; view.initUpdates(); view.br = { drop: null }; Object.assign(view.up, { s: st }, o); ran.length = 0; return draw(); };
  const gone = { code: 0, stdout: '{"version": "1.0.0", "gone": [{"id": "x", "label": "Ports"}]}', stderr: "" };

  // Rows: the installed one and a too old one have no button; an older configure.py keeps the screen it had.
  assert.deepStrictEqual(beta.map((v) => Object.keys(open(s, { open: v.version }).buttons).filter((b) => b.startsWith("vh-up-to-"))), [["vh-up-to-1.2.0-beta.1"], [], ["vh-up-to-1.1.0-beta.1"], ["vh-up-to-1.0.0"], []]);
  assert.deepStrictEqual([open(s, { open: "1.0.0" }).buttons["vh-up-to-1.0.0"].text, open(s, { open: "1.2.0-beta.1" }).buttons["vh-up-to-1.2.0-beta.1"].text, shown.buttons["vh-up-go"].kind], ["Go back to 1.0.0", "Update to 1.2.0-beta.1", "primary"]);
  assert.ok(open(s, { open: "1.0.0", checking: true }).buttons["vh-up-to-1.0.0"].off);
  assert.deepStrictEqual(open({ ...old, channel: "beta" }, { open: "1.0.0", past: [{ version: "1.0.0", notes: ["n"] }] }).rows.sort(), ["vh-up-channel", "vh-up-past-1.0.0"]);
  assert.deepStrictEqual(Object.keys(shown.buttons), ["vh-up-check"]);

  // Going back: asked, then confirmed; the answer awaited, a failed one said, and nothing installs before.
  open(s, { open: "1.0.0" });
  view.runUpdate(cx, "1.0.0"); view.runUpdate(cx, "9.9.9"); view.up.ask = { to: "2026.12.27.2", at: "list", gone: [], failed: null }; view.runUpdate(cx, "2026.12.27.2"); await settle();
  assert.deepStrictEqual(ran, []);
  answer = () => ({ code: 1, stdout: "", stderr: "offline" });
  await press("vh-up-to-1.0.0");
  assert.deepStrictEqual([ran, shown.messages, shown.buttons["vh-up-back-go"], Boolean(shown.report)], [["--check --to 1.0.0"], [["failed", "Can't go back to 1.0.0, nothing was changed"]], undefined, true]);
  view.runUpdate(cx, "1.0.0"); await settle();
  assert.equal(ran.length, 1);
  answer = () => gone;
  view.askBack("1.0.0", "list", cx);
  assert.ok(draw().buttons["vh-up-back-go"].off, "no confirmation before the answer"); await settle();
  assert.deepStrictEqual([draw().messages, shown.buttons["vh-up-back-go"].kind], [[["warning", "Go back from 1.1.0-beta.2 to 1.0.0?"]], "danger"]);
  ran.length = 0;
  await press("vh-up-back-go");
  assert.deepStrictEqual([ran, shown.state, view.up.s.current, view.up.result.back, view.upMark(), state.shared["setup.update"].back], [["--update --to 1.0.0 --progress"], "1.0.0, applied", "1.0.0", true, null, true]);

  // setup.json held by another program once the update is done: it still ends, on the last read.
  const { readLocal, finish } = view;
  let ended = 0;
  Object.assign(view, { readLocal: async () => { throw new Error("EBUSY"); }, finish: () => ended++ });
  answer = () => ({ code: 0, stdout: "{}", stderr: "" });
  open(s, { open: "1.2.0-beta.1" });
  await press("vh-up-to-1.2.0-beta.1");
  assert.deepEqual([ended, view.local.version, view.local.role], [1, "1.2.0-beta.1", "install"]);
  Object.assign(view, { readLocal, finish });
  answer = () => gone;

  // The one left: offered in the list only, updated to by its number; a newer one gets its mark and its button again.
  const left = { ...s, current: "1.0.0", left: true, versions: up.listAfter(s, "beta", "1.0.0") };
  open(left, { open: "1.2.0-beta.1" });
  assert.deepStrictEqual([view.upMark(), shown.state, shown.buttons["vh-up-go"]], [null, "1.0.0, installed", undefined]);
  await press("vh-up-to-1.2.0-beta.1");
  assert.deepStrictEqual([ran, view.up.result.back], [["--update --to 1.2.0-beta.1 --progress"], false]);
  assert.deepStrictEqual([open({ ...left, left: false }) && view.upMark(), Boolean(shown.buttons["vh-up-go"])], [{ count: 1 }, true]);

  // After a channel is chosen: its older newest version beside keeping this one; too old, neither.
  assert.deepStrictEqual([open(stable).buttons["vh-up-back"], Object.keys(open(stable, { chose: true }).buttons)], [undefined, ["vh-up-check", "vh-up-back", "vh-up-keep"]]);
  assert.equal(open({ ...stable, versions: [beta[1], beta[4]] }, { chose: true }).buttons["vh-up-back"], undefined);
  open(stable, { chose: true });
  assert.equal((await press("vh-up-keep")).buttons["vh-up-back"], undefined);
  // An empty channel can't be chosen, the list follows the one chosen before any answer.
  open(s); view.setChannel("rc", cx); assert.equal(view.up.setting, null);
  let list;
  answer = (args) => { if (args[0] === "--check") list = view.up.s.versions.map((v) => v.version); return { code: 0, stdout: JSON.stringify(stable), stderr: "" }; };
  view.setChannel("stable", cx); await settle();
  assert.deepStrictEqual([ran, list, view.up.chose], [["--channel stable", "--check"], ["1.1.0-beta.2", "1.0.0", "2026.12.27.2"], true]);

  // Going back stopped by a file changed here: merged first, then confirmed again, or given up.
  answer = (args) => (args[0] === "--update" ? { code: 1, stdout: "", stderr: "conflicts" } : gone);
  state.files[`${merging}merge.json`] = '{"from": "1.1.0-beta.2", "to": "1.0.0", "files": ["a"]}'; state.files[`${merging}a`] = "<<<<<<< local";
  open(stable, { open: "1.0.0" }); await press("vh-up-to-1.0.0"); await press("vh-up-back-go");
  assert.deepStrictEqual([view.up.result, view.upMark(), shown.state, shown.buttons["vh-up-go"], shown.buttons["vh-up-to-1.0.0"].off].map((x) => x?.off ?? x), [null, { state: "warning" }, "1 conflict to merge first", true, true]);
  view.up.s = { ...view.up.s, merged: true }; ran.length = 0;
  assert.equal((await press("vh-up-go")).buttons["vh-up-back-go"].off, false);
  assert.deepStrictEqual(ran, ["--check --to 1.0.0"]);
  // Merged, another failure is said, with the error to copy; Retry asks again.
  state.files[`${merging}a`] = "merged"; answer = (args) => (args[0] === "--update" ? { code: 1, stdout: "", stderr: "disk full" } : gone);
  await press("vh-up-back-go");
  assert.deepStrictEqual([shown.state, shown.report, view.up.result.partly], ["Going back to 1.0.0 failed", "Going back to an older version failed", false]);
  assert.equal((await press("vh-up-retry")).buttons["vh-up-back-go"].off, false);
  state.files["/home/me/.config/herdr-app/setup.json"] = '{"undo": {"clone": "a"}}';
  assert.equal((await press("vh-up-back-go")) && view.up.result.partly, true); // the installed version isn't whole: not "nothing was applied"
  // setup.json held by another program: not known, so neither is said; missing, nothing was applied.
  const failedWith = async () => { await press("vh-up-retry"); await press("vh-up-back-go"); return [view.up.result.partly, shown.subs.find((x) => x.startsWith("Failed"))]; };
  state.held = "/home/me/.config/herdr-app/setup.json";
  assert.deepStrictEqual(await failedWith(), [null, "Failed, 1.1.0-beta.2 may not be whole"]);
  state.held = null; delete state.files["/home/me/.config/herdr-app/setup.json"];
  assert.deepStrictEqual(await failedWith(), [false, "Failed, nothing was applied"]);
  view.up.result = null; view.up.ask = null; answer = () => ({ code: 0, stdout: JSON.stringify(stable), stderr: "" });
  await press("vh-up-keep");
  assert.deepStrictEqual([state.files[`${merging}merge.json`], view.up.s.conflicts], ["{}\n", undefined]);

  // An installation that configure.py undid since: said once, not while it is still to do; the copies even after an update.
  const note = "/home/me/.config/herdr-app/data/undone.json", setupFile = "/home/me/.config/herdr-app/setup.json", card = ["warning", "The installation of 1.2.0-beta.1 didn't finish"];
  const undone = (kept) => { state.files[note] = JSON.stringify({ to: "1.2.0-beta.1", installed: "1.1.0-beta.2", kept }); };
  const check = async () => { answer = () => ({ code: 0, stdout: JSON.stringify(s), stderr: "" }); view.checkUpdates(cx); await settle(); return draw(); };
  undone([]); state.files[setupFile] = '{"undo": {}}'; open(s);
  assert.deepStrictEqual([(await check()).messages, view.up.undone], [[], null]);
  state.files[setupFile] = "{}"; state.held = setupFile; // held by another program: not known, the note waits
  assert.deepStrictEqual([(await check()).messages, view.up.undone, JSON.parse(state.files[note]).to], [[], null, "1.2.0-beta.1"]);
  state.held = null;
  assert.deepStrictEqual([(await check()).messages, shown.texts, state.files[note], (await check()).messages], [[card], ["1.1.0-beta.2 is installed, as before."], "{}\n", [card]]);
  open(s); assert.deepStrictEqual((await check()).messages, []);
  for (const [kept, texts] of [[["/a/old-1", "/a/old-2"], ["The files changed meanwhile were copied to /a/old-1, /a/old-2."]], [[], []]]) {
    view.local = { role: "install", version: "1.1.0-beta.2", answers: { channel: "beta" } }; open({ ...s, notes: [beta[0]] }); undone(kept);
    answer = () => ({ code: 0, stdout: "", stderr: "" });
    await press("vh-up-go");
    assert.deepStrictEqual([shown.state, shown.texts, shown.messages], ["1.2.0-beta.1, applied", texts, texts.map(() => ["warning", "An earlier installation of 1.2.0-beta.1 didn't finish"])]);
  }
  delete state.shared["setup.update"]; state.files = {};
}

// Herdr newer than the tested version (configure.py's flag): said above it; not below, equal, unreadable or from an older doctor.
const herdr = (v, newer) => up.herdrUntested({ herdr: v, tested_herdr: "0.1.21", herdr_untested: newer });
assert.deepEqual(herdr("0.1.22", true), { have: "0.1.22", tested: "0.1.21" });
for (const d of [herdr("0.1.20", false), herdr("0.1.21", false), herdr(null, false), up.herdrUntested({ herdr: "0.1.22" }), up.herdrUntested(null)]) assert.equal(d, null);

// A run file that stopped being written 15 min ago died with its process; a finished one never is.
const now = Date.now() / 1000;
assert.ok(herd.dead({ state: "running", at: now - 1000 }));
assert.ok(herd.dead({ state: "running" }));
assert.ok(!herd.dead({ state: "running", at: now - 10 }) && !herd.dead({ state: "done", at: 0 }));
assert.equal(herd.repoName("https://github.com/someone/herdr-mods.git"), "github.com/someone/herdr-mods");
assert.equal(herd.repoName(null), "");
assert.equal(herd.failure(new Error("no git")).stderr, "no git");

// Eight sections; older page names open the section that took them over, anything else the Overview.
assert.deepEqual(herd.SIDEBAR, ["overview", "mods", "agents", "rules", "appearance", "updates", "commands", "general"]);
for (const [page, want] of [["browsers", "rules"], ["claude", "rules"], ["machines", "general"], ["backup", "general"], ["connections", "overview"], ["revive", "revive"], ["mods", "mods"], ["welcome", "overview"], [undefined, "overview"], ["toString", "overview"]]) assert.equal(herd.pageOf(page), want, String(page));
assert.ok(herd.SIDEBAR.every((s) => s in herd.SECTIONS) && !herd.SIDEBAR.includes("revive"));

// The machine word: Mac, PC on Windows, "this machine" on Linux.
for (const [platform, word] of [["macos", "mac"], ["windows", "pc"], ["linux", "linux"]]) { state.platform = platform; assert.equal(herd.machineWord(), word); }
state.platform = "linux";

// Requirement lines from the doctor: the machine named, alternatives named, gh's sign-in, the calendar per system.
const en = JSON.parse(fs.readFileSync(path.join(here, "i18n/en.json"), "utf8"));
const need = (mod, tools, os, extra = {}, machine = null) => herd.needLine(mod, { tools, ...extra }, os, machine);
const pr = { id: "pull-requests", needs: [["gh", "az"]] }, devpod = { id: "devpod-controls", needs: [["devpod"]] }, cal = { id: "calendar-day" };
const lines = [
  [need(pr, { gh: "/opt/homebrew/bin/gh", az: "/opt/homebrew/bin/az" }, "macos", { gh_auth: true }), { tone: "ok", key: "need.signedIn", vars: { tool: "gh" } }],
  [need(pr, { gh: "/usr/bin/gh" }, "linux", { gh_auth: false }), { tone: "later", key: "need.notSignedIn", vars: { tool: "gh" } }],
  [need(pr, { gh: "/usr/bin/gh" }, "linux"), { tone: "ok", key: "need.found", vars: { tool: "gh" } }],
  [need(pr, { az: "C:\\Users\\x\\az.cmd" }, "windows"), { tone: "ok", key: "need.found", vars: { tool: "az" } }],
  [need(pr, {}, "windows"), { tone: "missing", key: "need.noneOf.pc", vars: { a: "gh", b: "az" }, tool: "gh", cmd: "winget install GitHub.cli" }],
  [need(pr, {}, "linux", {}, "build-box"), { tone: "missing", key: "need.noneOfOn", vars: { a: "gh", b: "az", machine: "build-box" }, tool: "gh", url: "https://cli.github.com" }],
  [need(devpod, {}, "macos"), { tone: "missing", key: "need.absent.mac", vars: { tool: "devpod" }, tool: "devpod", cmd: "brew install devpod" }],
  [need(devpod, {}, "linux", {}, "homelab"), { tone: "missing", key: "need.absentOn", vars: { tool: "devpod", machine: "homelab" }, tool: "devpod", url: "https://devpod.sh/docs/getting-started/install" }],
  [need(devpod, { devpod: "/opt/homebrew/bin/devpod" }, "macos"), { tone: "ok", key: "need.found", vars: { tool: "devpod" } }],
  [need({ id: "port-forward", needs: [["ssh"]] }, {}, "linux"), { tone: "missing", key: "need.absent.linux", vars: { tool: "ssh" }, tool: "ssh" }],
  [need({ id: "filetree" }, {}, "linux"), { tone: "ok", key: "need.none" }],
  [need(cal, {}, "macos"), { tone: "later", key: "need.cal.macos" }],
  [need(cal, { outlook: true }, "windows"), { tone: "ok", key: "need.cal.outlook" }],
  [need(cal, { outlook: false }, "windows"), { tone: "later", key: "need.cal.icalPc" }],
  [need(cal, {}, "linux"), { tone: "later", key: "need.cal.ical" }],
];
for (const [got, want] of lines) { assert.deepEqual(got, want); assert.ok(got.key in en, got.key); }
assert.equal(herd.failure("boom").code, 1);

// A block is shown unless hidden, or in a stack on another tab; a prop narrows it to the copy that listens.
const block = (mod, extra = {}) => ({ id: `${mod}-b`, content: { mod, props: {} }, ...extra });
const tree = { children: [{ type: "stack", active: "s2", children: [{ id: "s1", children: [block("calendar-day")] }, { id: "s2", children: [block("timesheet")] }] },
  block("stats-panel", { content: { mod: "stats-panel", props: { bar: true } } }), block("filetree", { hidden: true })] };
assert.ok(herd.shownBlock("timesheet", null, tree));
assert.ok(!herd.shownBlock("calendar-day", null, tree));
assert.ok(herd.shownBlock("stats-panel", "bar", tree) && !herd.shownBlock("stats-panel", "popup", tree));
assert.ok(!herd.shownBlock("filetree", null, tree));
assert.ok(herd.shownBlock("calendar-day", null, { type: "stack", children: [{ id: "a", children: [block("calendar-day")] }, { id: "b" }] }));
state.layout = tree;
assert.ok(herd.reachable("stats-panel.sensors") && herd.reachable("islands-menu.open"));
// Settings windows open directly: nothing about them depends on a shown block.
assert.ok(Object.values(herd.SETTINGS_OPEN).every((o) => o.width > 0 && o.props) && !("SETTINGS_CMD" in herd));
state.layout = { children: [block("calendar-day", { hidden: true })] };
assert.ok(herd.reachable("mod.open:revive") && !herd.reachable("calendar-day.setup") && !herd.reachable("stats-panel.sensors"));
// The rail hidden: neither its command nor those its foot answers.
state.layout = { children: [{ id: "sidebar", hidden: true, children: [block("islands-spaces"), block("islands-workspace-chrome", { content: { mod: "islands-workspace-chrome", props: { footer: true } } })] },
  block("islands-workspace-chrome", { content: { mod: "islands-workspace-chrome", props: { top: true } } })] };
assert.ok(!herd.reachable("islands-spaces.next-waiting") && !herd.reachable("islands-workspace-chrome.general") && herd.railHidden());
// Another layout's sidebar, hidden, has no rail to show again.
state.layout = { children: [{ id: "sidebar", hidden: true, children: [block("spaces")] }] };
assert.ok(!herd.reachable("islands-spaces.next-waiting") && !herd.railHidden());

// Agents: the checked ones (the choice still installed, else all), the main one, a toggle keeps the installed order.
const installed = [{ key: "claude" }, { key: "codex" }, { key: "pi" }];
const view = (over = {}) => Object.assign(Object.create(agents), { pick: null, main: null, local: null, accounts: null, accountPick: null, ...over });
assert.deepEqual(view().picked(installed), ["claude", "codex", "pi"]);
assert.deepEqual(view({ local: { answers: { agents: ["pi", "gone"], main_agent: "pi" } } }).picked(installed), ["pi"]);
assert.deepEqual(view({ local: { answers: { agents: ["gone"] } } }).picked(installed), ["claude", "codex", "pi"]);
assert.deepEqual(view({ pick: ["codex", "gone"] }).picked(installed), ["codex"]);
assert.equal(view({ local: { answers: { agents: ["pi"], main_agent: "pi" } } }).mainOf(["claude", "pi"]), "pi");
assert.equal(view({ main: "codex" }).mainOf(["claude", "pi"]), "claude");
assert.equal(view().mainOf([]), null);
const v = view({ pick: ["pi"] }), cx = { notify() {} };
v.toggle("claude", installed, cx);
assert.deepEqual(v.pick, ["claude", "pi"]);
v.toggle("pi", installed, cx);
assert.deepEqual(v.pick, ["claude"]);

// Machines, read-only: the agents installed on a remote machine, fresh else the + menu's last list; a failed check is stale.
const box = [{ key: "codex", name: "Codex", installed: true }, { key: "pi", name: "Pi", installed: false }];
assert.deepEqual(herd.machineAgents(box, undefined), { names: ["Codex"], stale: false });
assert.deepEqual(herd.machineAgents(undefined, box), { names: ["Codex"], stale: false });
assert.deepEqual(herd.machineAgents(null, box), { names: ["Codex"], stale: true });
assert.deepEqual(herd.machineAgents([], box), { names: [], stale: false });
assert.deepEqual(herd.machineAgents(undefined, undefined), { names: null, stale: false });
assert.deepEqual(herd.machineAgents(null, undefined), { names: null, stale: true });
state.shared["herd.machines"] = { homelab: { later: true } };
assert.equal(view().chosen(), null);

// Mods, two states: new = offered and never shown (not known), never a refused or installed one; nothing starts checked,
// a missing requirement can't be checked.
const modsView = (await imp("mods.js")).default;
const catalogue = ["filetree", "git-graph", "timesheet", "port-forward", "devpod-controls"].map((id) => ({ id, label: id }));
const doctor = { os: "linux", tools: {}, mods: [{ id: "filetree", installed: true, supported: true, missing: [] }, { id: "git-graph", installed: false, supported: true, missing: [] },
  { id: "timesheet", installed: false, supported: true, missing: [] }, { id: "port-forward", installed: false, supported: true, missing: [] }, { id: "devpod-controls", installed: false, supported: true, missing: ["devpod"] }] };
const modsOf = (answers, choice = {}, role = "install") => Object.assign(Object.create(modsView), { catalogue, doctor, origins: {}, results: {}, choice, local: { role, answers } }).mods();
const byId = (rows) => Object.fromEntries(rows.map((r) => [r.id, r]));
const ans = { known: ["filetree", "git-graph", "timesheet"], later: ["git-graph"], never: ["timesheet"] };
let rows = byId(modsOf(ans));
assert.deepEqual(Object.values(rows).filter((r) => r.pending).map((r) => r.id), ["port-forward", "devpod-controls"]);
assert.ok(!rows["git-graph"].pending && !rows.timesheet.pending && !rows.filetree.pending);
assert.ok(Object.values(rows).every((r) => !r.checked));
rows = byId(modsOf(ans, { timesheet: true, "devpod-controls": true }));
assert.ok(rows.timesheet.checked && !rows["devpod-controls"].checked);
assert.ok(modsOf(ans, {}, "source").every((r) => !r.pending));
assert.deepEqual(modsOf({ skip: ["port-forward"] }).filter((r) => r.pending).map((r) => r.id), ["git-graph", "timesheet", "devpod-controls"]);

// A run's end with setup.json held by another program: the last read stays.
{
  let done, ended = 0;
  const view = Object.assign(Object.create(modsView), { calendars: 2, local: {}, readDoctor: async () => null, readLocal: async () => { throw new Error("EBUSY"); }, githubOk: async () => null, remember: () => ended++ });
  view.finish({ spawn: (f) => { done = f({ notify() {} }); } }); await done;
  assert.deepEqual([view.calendars, ended], [2, 1]);
  // Readable: a setting changed during the end's own checks (GitHub's takes seconds) is kept, and the new catalogue shows.
  let main = "claude";
  Object.assign(view, { readLocal: async () => ({ local: { answers: { main_agent: main } }, catalogue: ["new"], calendars: 3 }), githubOk: async () => { main = "pi"; return true; } });
  view.finish({ spawn: (f) => { done = f({ notify() {} }); } }); await done;
  assert.deepEqual([view.local.answers.main_agent, view.catalogue, view.calendars, view.gh], ["pi", ["new"], 3, true]);
}

// The welcome checks the doctor's recommended mods that run here, aren't installed and lack nothing; a click wins.
const RECOMMENDED = ["filetree", "git-graph", "stats-panel", "session-bar", "pull-requests", "auto-title", "revive", "calendar-day"];
const docOf = (os) => ({ os, mods: [...RECOMMENDED, "gh-project", "port-forward", "timesheet", "devpod-controls"].map((id) => ({ id, supported: true, installed: false,
  missing: id === "devpod-controls" ? ["devpod"] : [], recommended: RECOMMENDED.includes(id) && (id !== "calendar-day" || os !== "linux") })) });
assert.equal(herd.welcomeChecked(docOf("macos"), {}).length, 8);
assert.deepEqual(herd.welcomeChecked(docOf("linux"), {}), RECOMMENDED.filter((id) => id !== "calendar-day"));
assert.deepEqual(herd.welcomeChecked(docOf("linux"), { "calendar-day": true, filetree: false, "devpod-controls": true }).sort(), RECOMMENDED.filter((id) => id !== "filetree").sort());
assert.deepEqual(herd.welcomeChecked({ mods: [{ id: "revive", supported: true, installed: true, missing: [], recommended: true }] }, {}), []);
assert.deepEqual(herd.welcomeChecked(null, {}), []);
// General › Machines: what follows a remote machine and what stays here, among the installed mods (containers is base),
// each with its short name in both languages.
const inst5 = new Set(["containers", "stats-panel", "pull-requests", "revive", "timesheet"]);
assert.deepEqual(herd.follows((id) => inst5.has(id)), { follows: ["stats-panel", "containers", "pull-requests"], local: ["revive", "timesheet"] });
assert.deepEqual(herd.follows(() => false), { follows: [], local: [] });
const fr = JSON.parse(fs.readFileSync(path.join(here, "i18n/fr.json"), "utf8"));
for (const id of [...herd.FOLLOWS.follows, ...herd.FOLLOWS.local]) assert.ok(en[`follows.${id}`] && fr[`follows.${id}`], id);
// "Same selection as build-box": its mods checked here, those that don't run here or lack something left out; a
// setup.json from before "mods" gives known less skip; none, or junk, gives no button.
const boxSetup = JSON.stringify({ lang: "en", mods: ["devpod-controls", "git-graph", "timesheet"], agents: ["codex"] });
assert.deepEqual(herd.setupMods(boxSetup), ["devpod-controls", "git-graph", "timesheet"]);
assert.deepEqual(herd.setupMods(JSON.stringify({ known: ["filetree", "git-graph"], skip: ["filetree"] })), ["git-graph"]);
assert.equal(herd.setupMods(null), null);
assert.equal(herd.setupMods("{oops"), null);
assert.equal(herd.setupMods("{}"), null);
const onLinux = { os: "linux", mods: docOf("linux").mods.map((m) => (m.id === "timesheet" ? { ...m, supported: false } : m)) };
assert.deepEqual(herd.welcomeChecked(onLinux, herd.likeChoice(onLinux, herd.setupMods(boxSetup))), ["git-graph"]);
assert.deepEqual(herd.welcomeChecked(docOf("macos"), herd.likeChoice(docOf("macos"), herd.setupMods(boxSetup))).sort(), ["git-graph", "timesheet"]);

// Mods › Installed: a mod that needs the person comes first (its summary's todo, a refused calendar, GitHub not signed in).
const sums = { "stats-panel": { text: "11 of 12 sensors" }, "calendar-day": { text: "No source", todo: true, state: "none" }, revive: { text: "Ready" } };
const inst = (gh, extra = {}) => herd.installedLines([{ id: "filetree", text: "Files" }, { id: "stats-panel", text: "Stats" }, { id: "pull-requests", text: "PRs" }, { id: "calendar-day", text: "Day" }, { id: "revive", text: "Sessions" }],
  { summary: (id) => ({ ...sums, ...extra })[id] ?? null, gh });
assert.deepEqual(inst(true).map((l) => l.id), ["calendar-day", "filetree", "stats-panel", "pull-requests", "revive"]);
assert.deepEqual(inst(true)[0], { id: "calendar-day", text: "No source", todo: true, act: "settings" });
assert.deepEqual(inst(true).find((l) => l.id === "pull-requests"), { id: "pull-requests", key: "row.githubConnected", todo: false });
assert.deepEqual(inst(false).map((l) => l.id), ["pull-requests", "calendar-day", "filetree", "stats-panel", "revive"]);
assert.deepEqual(inst(null).find((l) => l.id === "pull-requests"), { id: "pull-requests", text: "PRs", todo: false });
assert.deepEqual(inst(true, { "calendar-day": { text: "1 source", todo: false, state: "denied" } })[0], { id: "calendar-day", key: "mods.calDenied", todo: true, act: "access" });
assert.deepEqual(inst(true, { "calendar-day": { text: "1 source", state: "ok" } }).filter((l) => l.todo), []);

// Agents' Claude line: a rule on a signed-out account first, another tool by folder, one account, several without and with rules.
const me = { dir: "/Users/me/.claude", label: "Me", logged: true }, acme = { dir: "/Users/me/.claude-acme", label: "Acme", logged: true };
const rule = { folder: "/Users/me/code/acme", dir: acme.dir }, direnvWay = { kind: "direnv", tool: "direnv", folders: [rule, rule] };
assert.equal(herd.claudeLine({ accounts: [], cfg: { default: "", rules: [] }, ways: [] }), null);
assert.equal(herd.claudeLine({ accounts: [me], cfg: null, ways: [] }), null);
assert.deepEqual(herd.claudeLine({ accounts: [me, { ...acme, logged: false }], cfg: { default: me.dir, rules: [rule] }, ways: [] }), { kind: "out", n: 1, dir: acme.dir });
assert.deepEqual(herd.claudeLine({ accounts: [me, acme], cfg: { default: me.dir, rules: [] }, ways: [direnvWay] }), { kind: "way", tool: "direnv", hook: false, n: 2 });
assert.deepEqual(herd.claudeLine({ accounts: [me], cfg: { default: "", rules: [] }, ways: [] }), { kind: "one", dir: me.dir });
assert.deepEqual(herd.claudeLine({ accounts: [me, acme], cfg: { default: acme.dir, rules: [] }, ways: [{ kind: "alias", tool: "c2", folders: null }] }), { kind: "none", dir: acme.dir });
assert.deepEqual(herd.claudeLine({ accounts: [me, acme], cfg: { default: me.dir, rules: [rule] }, ways: [direnvWay] }), { kind: "rules", n: 2, dir: me.dir, rules: 1 });
// The Claude part: Claude Code installed there, a rules file, or asked from a space's menu; not while rules are unread.
assert.ok(herd.claudeHere({ agents: [{ key: "codex", installed: true }, { key: "claude", installed: true }] }));
assert.ok(!herd.claudeHere({ agents: [{ key: "claude", installed: false }], raw: null }));
assert.ok(herd.claudeHere({ agents: null, raw: '{"default": "", "rules": []}' }));
assert.ok(herd.claudeHere({ asked: true }));
assert.ok(!herd.claudeHere({ agents: [], raw: undefined }));
// build-box only: this machine has no Claude Code, the remote one has.
const kn = { "": [{ key: "codex", installed: true }], "build-box": [{ key: "claude", installed: true }] };
assert.deepEqual([null, "build-box"].filter((m) => herd.claudeHere({ agents: kn[m ?? ""] })), ["build-box"]);
// "Setup settings" stays on while a rule uses the account (however its folder is written).
assert.equal(herd.setupLock([rule], "/Users/me/.claude-acme/"), rule);
assert.equal(herd.setupLock([rule], me.dir), null);

// Revive's English output in French line by line, placeholders translated too; English and unknown lines stay.
state.shared["i18n.lang"] = "fr";
assert.match(reviveText("Updated:\nsomething else"), /^Mis à jour\s:\nsomething else$/);
assert.match(reviveText("Codex loads the extension the next time it starts."), /^Codex chargera l'extension à son prochain démarrage\.$/);
assert.match(reviveText("1 running session isn't remembered yet: revive.mjs adopt --dry-run lists it, and revive.mjs adopt remembers it."), /^1 session en cours/);
assert.equal(reviveText(""), "");
state.shared["i18n.lang"] = "en";
assert.equal(reviveText("Updated:"), "Updated:");

// The backup from before the setup: its folder, even empty, under its name or its older one; none without either.
const dirs = (...names) => async (p) => names.some((n) => p === `/Users/me/.config/herdr-app.${n}`);
assert.equal(await herd.findBackup("/Users/me/.config/herdr-app", dirs("backup-before-volchan-herd")), "/Users/me/.config/herdr-app.backup-before-volchan-herd");
assert.equal(await herd.findBackup("/Users/me/.config/herdr-app", dirs("backup-avant-setup")), "/Users/me/.config/herdr-app.backup-avant-setup");
assert.equal(await herd.findBackup("/Users/me/.config/herdr-app", dirs()), null);

// Overview's to-do rows: the setup folder gone first, GitHub to connect, the calendars to choose; done rows stay for the
// health lines, sensors only with stats-panel and a missing tool; Revive absent adds nothing.
const Herd = (await imp("main.js")).default;
state.layout = { children: [] };
const herdOf = (over = {}) => Object.assign(Object.create(Herd.prototype), { local: { answers: { source: "/Users/me/herdr-setup" } },
  doctor: { tools: { gh: "/usr/bin/gh" }, mods: [{ id: "pull-requests", installed: true }, { id: "calendar-day", installed: true }] }, gh: false, calendars: 0, results: {}, fresh: new Set(), rv: { version: null }, ...over });
assert.deepEqual(herdOf().todo().map((r) => [r.id, Boolean(r.done)]), [["gh", false], ["calendars", false]]);
assert.deepEqual(herdOf({ gh: true, calendars: 2 }).todo().map((r) => [r.id, Boolean(r.done)]), [["gh", true], ["calendars", true]]);
assert.deepEqual(herdOf({ local: { cloneMissing: true, answers: { source: "/Users/me/herdr-setup" } }, gh: null, doctor: { tools: {}, mods: [] } }).todo().map((r) => r.id), ["clone"]);
assert.deepEqual(herdOf({ doctor: { tools: {}, mods: [{ id: "pull-requests", installed: true }] } }).todo(), []);

// The setup folder gone: the command put in the clipboard takes the installed version back, not the branch.
const cloneCommand = (version) => {
  let copy, copied;
  const ui = { mono: "", message: () => null, button: (_id, _label, act) => { copy = act; } };
  herdOf({ ui, local: { answers: { source: "/Users/me/volchan-herd", repo: "https://example.com/herd.git", version } } }).cloneMissingCard({});
  copy({ write_to_clipboard: (text) => { copied = text; }, notify() {}, spawn() {} });
  return copied;
};
assert.equal(cloneCommand("1.2.0"), 'git clone --branch v1.2.0 https://example.com/herd.git "/Users/me/volchan-herd"');
assert.equal(cloneCommand(undefined), 'git clone https://example.com/herd.git "/Users/me/volchan-herd"');

// Enter runs the footer's main button, but not behind the confirmation of a going back.
const { pressed, div } = await imp("gpui.mjs");
const enter = (section, ask) => {
  let ran = 0;
  const k = herdOf({ section, up: { ask }, br: {}, keys: { is_focused: () => true } }).kit({ accent: "#aa0000", foreground: "#ffffff" });
  k.frame(div(), [], k.footer(k.button("go", "Go", () => { ran += 1; }, { kind: "primary" })), div());
  pressed.key({ key: "enter" }, { notify() {}, stop_propagation() {} });
  return ran;
};
assert.deepEqual([enter("updates", null), enter("updates", { to: "1.0.0" }), enter("mods", { to: "1.0.0" })], [1, 0, 1]);

// Claude accounts: a new account's folder name from its name.
const ca = await imp("claude.js");
assert.equal(ca.slug("  Acme Corp "), "acme-corp");
assert.equal(ca.slug("Équipe/Ops!"), "equipe-ops");
assert.equal(ca.slug("..."), "");

// setup.json held by another program once configure.py wrote it: the accounts left out, the agents and the mods seen stay
// known, so the next change doesn't undo them.
{
  const at = "/home/me/.config/herdr-app/setup.json", [one, two, three] = ["one", "two", "three"].map((n) => `/home/me/.claude-${n}`), ran = [];
  const answers = { agents: ["claude", "pi"], main_agent: "claude", claude_accounts_off: [one], known: ["filetree"] };
  const view = Object.assign(Object.create(Herd.prototype), { local: { role: "install", answers }, accounts: [one, two, three].map((p) => ({ dir: p, path: p })), ca: { by: {} }, catalogue, doctor,
    origins: {}, results: {}, choice: {}, section: "mods", ready: true, setupRun: async (args) => { ran.push(args); return { code: 0, stdout: "", stderr: "" }; } });
  const after = (opt) => { const args = ran.at(-1); return args[args.indexOf(opt) + 1]; }, keptIn = () => after("--claude-accounts");
  let done; const cx = { notify() {}, spawn: (f) => { done = f(cx); } };
  state.held = at; state.shared["i18n.lang"] = "en"; // configure.py can't read the language there: it is told
  await view.caEnsureSetup(null, three);
  assert.deepEqual(view.local.answers, answers);
  view.caSetSetup(two, false, cx); view.caSetSetup(three, false, cx); await done;
  assert.deepEqual(view.local.answers.claude_accounts_off, [one, two], "a second click before the redraw does nothing");
  view.caSetSetup(three, false, cx); await done;
  assert.deepEqual([keptIn(), view.local.answers.claude_accounts_off], ["", [one, two, three]]);
  view.caSetSetup(one, true, cx); await done;
  assert.deepEqual([keptIn(), view.local.answers.claude_accounts_off], [one, [two, three]]);
  const { setupRun } = view; // a rule now uses an account left out: back in, unless configure.py failed
  view.setupRun = async () => ({ code: 1, stdout: "", stderr: "no" });
  await view.caEnsureSetup(null, two);
  assert.deepEqual(view.local.answers.claude_accounts_off, [two, three]);
  view.setupRun = setupRun;
  await view.caEnsureSetup(null, two);
  assert.deepEqual(view.local.answers.claude_accounts_off, [three]);
  assert.ok(ran.filter((a) => a.includes("--claude-accounts")).every((a) => a[a.indexOf("--lang") + 1] === "en"));
  view.applyAgents(["pi"], "pi", cx); await done;
  assert.equal(after("--lang"), "en");
  assert.deepEqual([view.chosen(), view.local.answers.claude_accounts_off], [{ agents: ["pi"], main: "pi" }, [three]]);
  view.seeMods(cx); await done;
  assert.ok(view.local.answers.known.includes("filetree") && view.local.answers.known.length > 1);
  state.held = null; delete state.shared["herd.agents"]; delete state.shared["i18n.lang"];
}

// Propose a mod: a link the browser rules take, to a heading the guide has (read when the check runs in the repository).
const { safeUrl } = await imp("open-url.js");
for (const lang of ["en", "fr"]) {
  const url = herd.proposeUrl(lang), [file, anchor] = url.split("/").pop().split("#"), guide = path.join(here, "../../..", file);
  assert.ok(safeUrl(url) && file === (lang === "fr" ? "CONTRIBUTING.fr.md" : "CONTRIBUTING.md"), url);
  if (fs.existsSync(guide)) assert.ok(fs.readFileSync(guide, "utf8").split("\n").some((l) => l.startsWith("## ") && l.slice(3).toLowerCase().replaceAll(" ", "-") === anchor), url);
}
// The welcome when the check fails: said with the reason, Retry and the error to copy, nothing to install; Retry checks again.
// A failure after a good answer keeps the list, said to be the last one read, here and in Mods.
{
  let shown, doctor = null, asked = 0;
  const ui = new Proxy({}, { get: (_t, k) => ({
    button: (id, _text, go, o = {}) => { const el = div(); shown.buttons[id] = { go, el, off: Boolean(o.off || o.busy), why: o.why }; return el; },
    message: (_c, _s, title, _text, o) => { const el = div(); shown.card = { el, title, detail: o.detail, report: o.report, wide: o.extra.includes(shown.buttons["vh-read-retry"].el) }; return el; },
    frame: (_h, body) => { shown.body = body; return div(); },
    sub: (text) => { shown.subs.push(text); return div(); } })[k] ?? (() => div()) });
  const view = Object.assign(Object.create(Herd.prototype), { welcome: true, ui, local: null, catalogue: [{ id: "git-graph", label: "Git" }], origins: {}, results: {}, choice: {}, doctor: null, known: [],
    chosen: () => null, follow() {}, remember() {}, fetchAgents: async () => [], githubOk: async () => null,
    readLocal: async () => ({ local: { role: "install", answers: {} } }),
    readDoctor: async () => { asked += 1; if (!doctor) view.doctorFailed = "python3: not found"; return doctor; } });
  const cx = { notify() {}, sleep: () => new Promise((r) => setTimeout(r, 1)), spawn(f) { this.task = f(this); } };
  const draw = () => { shown = { buttons: {}, subs: [], card: null }; view.welcomeView({}); return shown; };
  view.readStatus(cx); await cx.task;
  assert.deepStrictEqual([draw().card.title, shown.card.detail, shown.card.report.where, shown.card.report.output, shown.card.wide, shown.subs, shown.buttons["vh-welcome-install"].off, shown.buttons["vh-welcome-install"].why],
    ["Reading the setup failed", "python3: not found", "Volchan's Herd > Welcome", "python3: not found", false, [], true, "Reading the setup failed"]);
  shown.buttons["vh-read-retry"].go(cx);
  assert.deepStrictEqual([draw().card, shown.subs], [null, ["Reading the setup…"]]);
  await cx.task;
  assert.equal(draw().card.title, "Reading the setup failed");
  view.readLocal = async () => { throw new Error("setup.json: no access"); };
  shown.buttons["vh-read-retry"].go(cx); await cx.task;
  assert.match(draw().card.detail, /no access/);
  view.readLocal = async () => ({ local: { role: "install", answers: {} } });
  doctor = { os: "macos", tools: {}, mods: [{ id: "git-graph", supported: true, installed: false, missing: [], recommended: true }] };
  shown.buttons["vh-read-retry"].go(cx); await cx.task;
  assert.deepStrictEqual([asked, draw().card, shown.buttons["vh-welcome-install"].off], [3, null, false]);
  view.choice = { "git-graph": false };
  assert.deepStrictEqual([draw().buttons["vh-welcome-install"].off, shown.buttons["vh-welcome-install"].why], [true, "No mod checked"]);
  view.choice = {}; doctor = null;
  view.readStatus(cx); await cx.task;
  const stale = "Reading the mods failed: the last list read is shown";
  assert.deepStrictEqual([draw().card.title, shown.card.report.where, shown.card.wide, shown.buttons["vh-welcome-install"].off], [stale, "Volchan's Herd > Welcome", false, false]);
  Object.assign(view, { model: () => ({ ready: true, shown: ["mods"] }), modsView: () => ({ body: [] }), sidebar: () => div() });
  shown = { buttons: {}, subs: [], card: null }; view.renderSection({}, "mods");
  assert.deepStrictEqual([shown.body[0] === shown.card.el, shown.card.title, shown.card.report.where, shown.card.wide], [true, stale, "Volchan's Herd > Mods", false]);
}

// Commands: a keys.json Herdr refuses keeps the last valid keys, and is read again once it changes.
{
  const commands = (await imp("commands.js")).default, home = "/home/me/.config/herdr-app";
  const view = Object.assign(Object.create(commands), { section: "commands", keys: { focus() {} } });
  let done; const cx = { notify() {}, spawn: (f) => { done = f(cx); } };
  const save = async (text, error = null) => {
    Object.assign(state.files, { [`${home}/keys.json`]: text, [`${home}/keys.error`]: error });
    done = null; view.commandsFresh(cx); await done; await done;
    return [view.cm.applied?.map((b) => b.keys) ?? null, view.cm.refused];
  };
  state.held = `${home}/setup.json`; // held by another program: read again on the next tick
  view.initCommands(); view.loadCommands(cx); await done;
  assert.equal(view.cm.commands, null);
  { // Not read as long as it is held, even once the setup's state was: the section says so.
    let said;
    const drawn = Object.assign(Object.create(Herd.prototype), { ui: new Proxy({}, { get: (_t, k) => (_tile, state) => { if (k === "head") said = state; return div(); } }), cm: view.cm, readError: null, model: () => ({ ready: true, shown: ["commands"] }),
      sidebar: () => div() });
    drawn.renderSection({}, "commands");
    assert.equal(said, (await imp("i18n.js")).t("state.readFailed"));
  }
  state.held = null; view.commandsFresh(cx); await done; await done;
  assert.ok(view.cm.commands);
  view.initCommands(); view.loadCommands(cx); await done;
  assert.deepEqual([view.cm.applied, view.cm.refused], [null, null]);
  assert.deepEqual(await save('{"global":{"cmd-t":"tab.new"}}'), [["cmd-t"], null]);
  assert.deepEqual(await save("{ nope", "keys.json was not applied: bad\n"), [["cmd-t"], "bad"]);
  assert.deepEqual(await save('{"global":{"option-t":"tab.new"}}', "keys.json was not applied: bad key\n"), [["cmd-t"], "bad key"]);
  assert.deepEqual(await save('{"global":{"cmd-n":"tab.new"}}'), [["cmd-n"], null]);
  // Refused only after it was read (a valid JSON, an unknown action): the keys before it are back.
  const wrong = '{"global":{"cmd-x":"nope"}}';
  assert.deepEqual(await save(wrong), [["cmd-x"], null]);
  assert.deepEqual(await save(wrong, "keys.json was not applied: unknown action\n"), [["cmd-n"], "unknown action"]);
  // Opened on a refused file: no keys, until it is fixed.
  view.initCommands(); view.loadCommands(cx); await done;
  assert.deepEqual([view.cm.applied, view.cm.refused], [null, "unknown action"]);
  assert.deepEqual(await save('{"global":{"cmd-n":"tab.new"}}'), [["cmd-n"], null]);
  // Nothing changed: read, and not drawn again.
  let drawn = 0; view.commandsFresh({ spawn: (f) => { done = f({ notify() { drawn++; }, spawn() { drawn++; } }); } }); await done; assert.equal(drawn, 0);
  // Another language: another field, with what was typed.
  const field = view.cm.input; field.set_value("tab");
  (await imp("main.js")).default.prototype.setLang.call(view, state.shared["i18n.lang"] === "fr" ? "en" : "fr", cx);
  assert.ok(view.cm.input !== field && view.cm.input.value() === "tab");
  view.section = "general"; done = null; view.commandsFresh(cx); assert.equal(done, null);
  // ⌘F on a Mac and Ctrl+F elsewhere enter the search; Esc empties it, leaves it, then closes the window (false).
  view.section = "commands";
  const { pressed: hit, div: el } = await imp("gpui.mjs"), { focused: typing } = await imp("dialog.js"), key = { notify() {}, stop_propagation() {} };
  view.commandsFind(el());
  for (const [platform, modifiers, enters] of [["macos", { platform: true }, true], ["macos", { control: true }, false], ["linux", { control: true }, true], ["windows", {}, false]]) {
    state.platform = platform; view.cm.input.blur(); hit.key({ key: "f", modifiers }, key);
    assert.equal(typing(view.cm.input), enters, platform);
  }
  state.platform = "linux"; view.cm.input.focus(); view.cm.input.set_value("tab");
  assert.deepEqual([view.commandsEsc(cx), view.cm.input.value(), typing(view.cm.input)], [true, "", true]);
  assert.deepEqual([view.commandsEsc(cx), typing(view.cm.input), view.commandsEsc(cx)], [true, false, false]);
}

// General, the rail's card: the choice applies and is saved at once; a save that fails puts back the last one, and says why.
{
  const card = (await imp("rail-card.js")).default, kept = `${state.home}/.config/herdr-app/data/islands-spaces/config.json`;
  const view = {}, ran = [], cx = { notify() {}, spawn: (f) => ran.push(f(cx)) };
  state.files[kept] = '{ "other": 1, "forward": { "done": { "on": true, "as": "each" } } }';
  card.initRail.call(view, cx); await Promise.all(ran);
  assert.deepEqual([view.forward.done, view.forward.review.on], [{ on: true, as: "each" }, false]);
  card.saveForward.call(view, "review", { on: true }, cx);
  assert.equal(state.shared["rail.forward"].review.on, true, "applied before the save ends");
  await Promise.all(ran);
  const file = JSON.parse(state.files[kept]);
  assert.deepEqual([file.other, file.forward.review.on, file.forward.done.as, view.forwardError], [1, true, "each", null]);
  state.refuse = "read-only file system";
  card.saveForward.call(view, "done", { on: false }, cx); await Promise.all(ran);
  assert.deepEqual([view.forward.done.on, state.shared["rail.forward"].done.on, view.forwardError.error], [true, true, "read-only file system"]);
  // Two changes at once, the first refused: the second one stays, and the file has both.
  let tries = 0;
  Object.defineProperty(state, "refuse", { configurable: true, get: () => {
    if (++tries === 2) card.saveForward.call(view, "review", { as: "each" }, cx);
    return tries <= 3 && "busy";
  } });
  card.saveForward.call(view, "done", { on: false }, cx);
  for (let n = 0; n < ran.length; n++) await ran[n];
  delete state.refuse;
  const both = JSON.parse(state.files[kept]).forward;
  assert.deepEqual([both.done.on, both.review.as, state.shared["rail.forward"], view.forwardError], [false, "each", both, null]);
  // Another window's change is kept, and a click before the saved choice is read changes nothing.
  state.shared["rail.forward"] = { ...both, done: { on: true, as: "gathered" } };
  card.saveForward.call(view, "review", { on: false }, cx); await Promise.all(ran);
  assert.deepEqual(JSON.parse(state.files[kept]).forward.done, { on: true, as: "gathered" });
  delete state.shared["rail.forward"]; const early = {};
  card.initRail.call(early, cx); card.saveForward.call(early, "review", { on: true }, cx); await Promise.all(ran);
  assert.deepEqual([early.forward.done.on, early.forward.review.on, JSON.parse(state.files[kept]).forward.done.on], [true, false, true]);
}

fs.rmSync(dir, { recursive: true, force: true });
console.log("herd check: ok");
