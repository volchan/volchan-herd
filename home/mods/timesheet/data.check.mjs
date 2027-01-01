// Self-check of data.js's pure logic (dates, times, quarter-day split, git log reading, day states) and of what the day editor keeps, with stub modules: node mods/timesheet/data.check.mjs
// @ts-nocheck: a Node script (fs, assert, import.meta.url), not Herdr runtime code: the mod's jsconfig has no Node types.
import fs from "fs"; import os from "os"; import path from "path"; import assert from "assert"; import { pathToFileURL } from "url";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "timesheet-check-"));
fs.writeFileSync(path.join(dir, "herdr.mjs"), `
export const store = {}; export let execs = [];
export const shared = (k) => store[k];
export const setShared = (k, v) => { store[k] = v; };
export let PROPS = null; export const setProps = (p) => { PROPS = p; }; export const props = () => PROPS;
export const said = []; export const notify = (n) => { said.push(n.body); };
export const checking = () => true; export const theme = () => ({}); export const window = () => null;
export const appHome = () => "/app"; export const home = () => "/home";
export const files = {}; export const readTextFile = async (f) => files[f] ?? null; export const writeTextFile = async (f, text) => { files[f] = text; return null; };
export const spaces = () => [{ id: "sp1", folder: "", machine: "box", tabs: [{ id: "t1" }] }];
export const panes = () => [{ tab: "t1", cwd: "/work/repo" }];
export const exec = async (cmd, args, opts) => { execs.push({ cmd, args, opts }); return { stdout: globalThis.GIT_OUT ?? "", stderr: "" }; };`);
fs.writeFileSync(path.join(dir, "i18n.mjs"), `
export let LANG = "fr"; export const setLang = (l) => { LANG = l; };
export const lang = () => LANG;
const S = { "date.monthsLong": "janvier,février,mars,avril,mai,juin,juillet,août,septembre,octobre,novembre,décembre", "lock.Closed": "Clôturé" };
export const t = (key, vars = {}) => S[key] ?? key + (vars.n !== undefined ? ":" + vars.n : "") + (vars.days ? ":" + vars.days : "");
export const loadStrings = async () => {};`);
fs.writeFileSync(path.join(dir, "accounts.mjs"), `export const claudeAccounts = async () => globalThis.ACCOUNTS?.() ?? []; export const findAccount = () => null; export const signIn = () => null; export const useAccountSh = () => "";`);
fs.writeFileSync(path.join(dir, "choices.mjs"), fs.readFileSync(new URL("./choices.js", import.meta.url), "utf8").replace('from "herdr"', 'from "./herdr.mjs"'));
fs.writeFileSync(path.join(dir, "open-url.mjs"), `export const openLink = async () => {};`);
const src = fs.readFileSync(new URL("./data.js", import.meta.url), "utf8")
  .replace('from "herdr"', 'from "./herdr.mjs"').replace('from "./i18n.js"', 'from "./i18n.mjs"').replace('from "./claude-accounts.js"', 'from "./accounts.mjs"').replace('from "./open-url.js"', 'from "./open-url.mjs"').replace('from "./choices.js"', 'from "./choices.mjs"');
fs.writeFileSync(path.join(dir, "data.mjs"), src);
const H = await import(pathToFileURL(path.join(dir, "herdr.mjs")).href);
const I = await import(pathToFileURL(path.join(dir, "i18n.mjs")).href);
const D = await import(pathToFileURL(path.join(dir, "data.mjs")).href);

// The settings: the earlier file is taken over, nothing is written in the mod's folder, a save that fails is said.
const OLD = "/app/mods/timesheet/config.json", NEW = "/app/data/timesheet/config.json", earlier = '{"refresh":"18:00","links":{"p1":{"space":"sp1"}}}';
await D.loadConfig(); assert.equal(D.CONFIG.refresh, "17:15", "no file");
H.files[OLD] = earlier;
await D.loadConfig(); assert.deepEqual([D.CONFIG.refresh, D.CONFIG.remind], ["18:00", true]);
await Promise.all([D.saveConfig({ ...D.CONFIG, askToday: "16:00" }), D.saveConfig({ ...D.CONFIG, remind: false })]);
assert.deepEqual([JSON.parse(H.files[NEW]), H.files[OLD]], [{ refresh: "18:00", askToday: "17:15", remind: false, links: { p1: { space: "sp1" } }, modes: {} }, earlier]);
await D.loadConfig(); assert.equal(D.CONFIG.remind, false);
D.setConfigLocal({}); await D.saveConfig({ remind: true });
assert.deepEqual(JSON.parse(H.files[NEW]).links, { p1: { space: "sp1" } }, "only what was chosen is written over");
for (const [chosen, kept] of [[null, "/a"], ["/b", "/b"]]) { // looking for the account takes seconds: one chosen in the settings meanwhile stays
  await D.loadConfig();
  globalThis.ACCOUNTS = () => { if (chosen) D.setConfigLocal({ agent: { id: "claude", configDir: chosen } }); return [{ dir: "/a", logged: true, mcp: "Atimeus: Connected" }]; };
  await D.pickAccount();
  assert.deepEqual([D.CONFIG.agent.configDir, JSON.parse(H.files[NEW]).agent], [kept, chosen ? undefined : { id: "claude", configDir: "/a" }]);
  await D.saveConfig({ agent: undefined });
}
delete globalThis.ACCOUNTS;
Object.defineProperty(H.files, NEW, { get: () => "{}", set() { throw new Error("disk full"); }, configurable: true });
await assert.rejects(D.saveConfig({ ...D.CONFIG }), /disk full/);
H.execs.length = 0; delete H.files[NEW]; delete H.files[OLD];

// Dates: ISO weeks (around new year), months, local days.
assert.equal(D.isoWeek("2026-12-25"), 52);
assert.equal(D.isoWeek("2026-12-28"), 53);
assert.equal(D.isoWeek("2027-01-01"), 53, "1 Jan 2027 is a Friday: still week 53 of 2026");
assert.equal(D.isoWeek("2027-01-04"), 1);
assert.equal(D.isoWeek("2025-12-29"), 1, "29 Dec 2025 is the Monday of week 1 of 2026");
assert.equal(D.shiftMonth("2026-01", -1), "2025-12");
assert.equal(D.shiftMonth("2026-12", 1), "2027-01");
assert.equal(D.isoLocal(new Date(2026, 2, 29, 23, 30)), "2026-03-29", "a late hour stays on its local day");
assert.equal(D.LONG_MONTH("2026-08"), "août");
assert.equal(D.lockOf("Closed"), "Clôturé");
assert.equal(D.lockOf("Draft"), undefined);
assert.ok(D.isLeave("Congés payés") && D.isLeave("conge") && !D.isLeave("Projet") && !D.isLeave(undefined));

// The day editor's keys: ⌥ + arrow on a Mac, the bare arrow on Windows and Linux (Herdr takes Alt + arrow there).
const step = (key, mac, mods = {}, free = true) => D.dayStep({ key, modifiers: mods }, mac, free);
assert.deepEqual([step("left", false), step("right", false), step("up", false)], [-1, 1, 0]);
for (const mod of ["alt", "control", "shift", "platform"]) assert.equal(step("left", false, { [mod]: true }), 0, `${mod}: not the editor's`);
assert.deepEqual([step("left", true, { alt: true }), step("right", true, { alt: true }), step("left", true)], [-1, 1, 0]);
assert.deepEqual([step("left", false, {}, false), step("left", true, { alt: true }, false)], [0, 0], "a text field keeps its arrows");
assert.deepEqual([D.dayKey(-1, true), D.dayKey(1, false)], ["⌥←", "→"]);

// Numbers and times in the language.
assert.equal(D.round(0.1 + 0.2), 0.3);
assert.equal(D.fmt(0.75), "0,75");
I.setLang("en"); assert.equal(D.fmt(0.75), "0.75"); assert.equal(D.hhmm("17:15"), "17:15");
I.setLang("fr"); assert.equal(D.hhmm("17:15"), "17h15");
for (const [text, want] of [["17:30", "17:30"], ["17h30", "17:30"], ["1730", "17:30"], ["930", "09:30"], [" 9 h 05 ", "09:05"], ["24:00", null], ["17:60", null], ["17", null], ["abc", null]])
  assert.equal(D.parseTime(text), want, text);
assert.equal(D.shiftTime("17:15", 15), "17:30");
assert.equal(D.shiftTime("00:10", -15), "00:00");
assert.equal(D.shiftTime("23:45", 15), "23:45", "no past 23:45");

// A day shared by commit counts, in quarter days that make a whole day.
assert.deepEqual(D.split([5]), [1]);
assert.deepEqual(D.split([1, 1]), [0.5, 0.5]);
assert.deepEqual(D.split([9, 1]), [0.75, 0.25], "each project keeps at least a quarter");
assert.deepEqual(D.split([1, 1, 1]), [0.5, 0.25, 0.25]);
assert.deepEqual(D.split([3, 1, 1, 1]), [0.25, 0.25, 0.25, 0.25]);
for (const c of [[1, 2, 3], [7, 2], [1, 1, 1, 1], [10, 1, 1]]) assert.equal(D.split(c).reduce((a, b) => a + b, 0), 1, String(c));
assert.equal(D.rowsKey([{ taskId: "b", qty: 0.5, comment: " x " }, { taskId: "a", qty: 0.5 }]), D.rowsKey([{ taskId: "a", qty: 0.5, comment: "" }, { taskId: "b", qty: 0.50001, comment: "x" }]));
assert.notEqual(D.rowsKey([{ taskId: "a", qty: 0.5, comment: "" }]), D.rowsKey([{ taskId: "a", qty: 0.75, comment: "" }]));

// Commits of a linked project: run on the space's machine, in a terminal's folder; ticket from the subject, else the branch.
D.setConfigLocal({ links: { p1: { space: "sp1", name: "repo", folder: "/old", machine: "box" }, p2: { space: "gone", name: "x", folder: "/x", machine: null } }, modes: { p2: "manual" } });
globalThis.GIT_OUT = [
  "2026-12-21\trefs/heads/feature/ABC-12-login\tFix the login",
  "2026-12-21\trefs/heads/main\tWEB-7 add page",
  "2026-12-21\trefs/heads/main\tWEB-7 add page",
  "2026-12-21\trefs/heads/main\tMerge pull request #4 from x",
  "2026-12-22\trefs/heads/main\tTidy up",
  "",
].join("\n");
assert.deepEqual(await D.commitsOn("p1", "2026-12-21"), ["ABC-12 Fix the login", "WEB-7 WEB-7 add page"]);
assert.equal(H.execs[0].opts.on, "box");
assert.equal(H.execs[0].args[3], "/work/repo", "the space's terminal folder comes before the saved one");
assert.deepEqual(await D.commitsOn("p1", "2026-12-22"), ["- Tidy up"]);
assert.deepEqual(await D.commitsOn("p2", "2026-12-21"), [], "manual entry: no commit reading");
assert.deepEqual(D.placesOf(), { p1: { folder: "/work/repo", machine: "box" } });
assert.deepEqual(D.linkPlace({ space: "gone", folder: "/x", machine: "m" }), { folder: "/x", machine: "m" });

// Day states.
D.setConfigLocal({ askToday: "00:00" });
const d = {
  days: ["2026-12-21", "2026-12-22", "2026-12-23", "2026-12-24", "2026-12-25"], openDays: ["2026-12-21", "2026-12-22", "2026-12-23", "2026-12-24"],
  status: { "2026-12": "Open" }, locked: [], declared: { "2026-12-21": 1, "2026-12-22": 0.5, "2026-12-23": 1 },
  entries: { "2026-12-21": [{ taskId: "a", label: "P · T", qty: 1, comment: "done" }], "2026-12-22": [{ taskId: "a", label: "P · T", qty: 0.5, comment: "" }],
    "2026-12-23": [{ taskId: "l", label: "Congés payés", qty: 1, comment: "" }] },
};
const now = "2026-12-24";
assert.deepEqual(d.days.map((x) => D.dayKind(d, x, now)), ["commented", "partial", "leave", "today", "holiday"]);
assert.equal(D.dayKind(d, "2026-12-24", "2026-12-28"), "late");
assert.equal(D.dayKind({ ...d, locked: ["2026-12-24"] }, "2026-12-24", "2026-12-28"), "future", "a locked empty day isn't late");
assert.equal(D.dayKind({ ...d, status: {} }, "2026-12-21", now), "future", "a month Atiméüs has no timesheet for");
assert.deepEqual(D.todoDays(d, now), ["2026-12-22", "2026-12-24"]);
D.setConfigLocal({ askToday: "23:59" });
if (Date.now() < new Date().setHours(23, 59, 0, 0)) assert.deepEqual(D.todoDays(d, now), ["2026-12-22"], "today only once askToday is past");

// Save states.
D.setStatus("2026-12-21", "saved"); D.setStatus("2026-12-22", { error: "boom" }); D.setStatus("2026-12-23", "saving");
assert.equal(D.errorOf(D.statusOf("2026-12-22")), "boom");
assert.equal(D.errorOf(D.statusOf("2026-12-21")), undefined);
D.dropStatus("saved", "unchanged");
assert.deepEqual(Object.keys(H.shared("timesheet.status")), ["2026-12-22", "2026-12-23"]);

// temps.py that breaks without its {"error": …}: its last line is shown, all it said goes to "Copy the error".
globalThis.GIT_OUT = "Traceback\nKeyError: 'days'\n";
assert.deepEqual(await D.runPy(["month"]), { error: "KeyError: 'days'", output: globalThis.GIT_OUT });
globalThis.GIT_OUT = undefined;

// The day editor closed (Esc, ×, a click beside it) with unsaved days: kept in memory per account, said, and brought back.
fs.writeFileSync(path.join(dir, "ui.mjs"), `// An element that takes every call; its key, action and footer button handlers stay in globalThis.
export const ESC = {}, BUTTON = {}, OFF = {}, ARROW = {}, WORDS = {};
export const onEsc = (root, run) => { ESC.run = run; return root; };
const el = new Proxy(() => {}, { apply: () => el, get: (_, k) => (k === "on_key_down" ? (f) => { globalThis.KEY = f; return el; }
  : k === "when" ? (yes, f) => (yes ? f(el) : el) : el) });
export const dialogKit = (_th, words) => new Proxy({ ...(Object.assign(WORDS, words), {}), button: (id, _text, f, o) => { BUTTON[id] = f; OFF[id] = o; return el; }, keys: (root, _handle, o) => onEsc(root, o.esc) }, { get: (o, k) => o[k] ?? el });
export const div = el, v_flex = el, h_flex = el, Scrollbar = el, Textarea = el, errorLine = el, InputState = null, APPLIED_MS = 0, openHerd = null, thrown = String;
export const TAB = { fields: [], kept: 0 }, onTab = (root) => { TAB.kept++; return root; }, tabStop = (s, on = true) => { if (on) TAB.fields.push(s); return s; }, watchFocus = (s) => s, onEnter = (run) => run, focused = (s) => s === globalThis.FOCUSED;
export const iconButton = (_t, id, _name, _on, o) => ({ tooltip: (tip) => { ARROW[id] = [o.off, tip]; return el; } });
export const icon = el, stateIcon = el, button = el, segmented = el, dropdown = el, menuList = el;
export const TextareaState = { new: ({ value }) => ({ v: value, value() { return this.v; }, set_auto_grow() {}, on() {}, release() {} }) };`);
fs.writeFileSync(path.join(dir, "editor.mjs"), fs.readFileSync(new URL("./editor.js", import.meta.url), "utf8")
  .replace(/from "(gpui-kit|gpui-base|\.\/dialog\.js|\.\/ui\.js|\.\/state-icon\.js|\.\/copy-error\.js|\.\/error-report\.js)"/g, 'from "./ui.mjs"').replace('from "herdr"', 'from "./herdr.mjs"').replace(/from "\.\/(data|i18n)\.js"/g, 'from "./$1.mjs"'));
fs.writeFileSync(path.join(dir, "settings.mjs"), fs.readFileSync(new URL("./settings.js", import.meta.url), "utf8")
  .replace(/from "(gpui-kit|gpui-base|\.\/dialog\.js|\.\/ui\.js|\.\/error-report\.js)"/g, 'from "./ui.mjs"').replace('from "herdr"', 'from "./herdr.mjs"').replace(/from "\.\/(data|i18n)\.js"/g, 'from "./$1.mjs"'));
const { ESC, BUTTON, OFF, ARROW, WORDS, TAB } = await import(pathToFileURL(path.join(dir, "ui.mjs")).href);
const { EDITOR } = await import(pathToFileURL(path.join(dir, "editor.mjs")).href);
const open = (day) => { H.setProps({ day }); const v = { ...EDITOR }; v.initEditor({ focus_handle: () => ({ focus() {} }), timer: { every() {} } }); return v; };
const close = (v) => { H.said.length = 0; v.keepEdits(); return H.said.join(); };
const [D1, D2, , D4, FREE] = d.days;
D.setConfigLocal({ agent: { id: "claude", configDir: "/a" } });
const month = { ...d, month: "2026-12", at: 1, tasks: [], defaultTask: { taskId: "a", label: "P · T" } };
H.setShared("timesheet.data", month); D.dropStatus("saved", "saving", ...Object.values(H.shared("timesheet.status")));
assert.equal(close(open(D4)), "", "an empty day only looked at, with its proposed line, is not an entry");
assert.deepEqual(D.unsavedDays(), {});
let v = open(D4); v.save({ notify() {} });
assert.equal(close(v), "");
assert.deepEqual(Object.keys(D.unsavedDays()), [D4], "proposed lines being saved are kept, in case it fails");
D.setStatus(D4, { error: "boom" });
assert.match(close(open(D4)), new RegExp(D.dayName(D4)), "a failed save is said");
v = open(D4); v.fill([]); close(v); D.dropStatus(D.statusOf(D4));
const before = JSON.stringify(H.store);
v = open(D2); v.edits[D2][0].field.v = "typed"; v.show(FREE); v.fill([{ taskId: "a", qty: 1, comment: "worked" }]);
assert.equal(close(v), `editor.keptBody:${D.dayName(D2)}, ${D.dayName(FREE)}`);
assert.equal(JSON.stringify(H.store), before, "nothing typed goes to shared state, which is written to disk");
v = open(D1);
assert.deepEqual([v.day, v.rows(D2)[0].comment, v.rows(FREE)[0].comment, v.dirty(D1)], [D1, "typed", "worked", false], "each on its day, a holiday too, not on the opened one");
D.setConfigLocal({ agent: { id: "claude", configDir: "/b" } });
assert.equal(open(D2).rows(D2)[0].comment, "", "another account never gets them");
D.setConfigLocal({ agent: { id: "claude", configDir: "/a" } });
H.setShared("timesheet.data", { ...month, days: [D1], openDays: [D1] });
assert.equal(close(open(D1)), "");
assert.deepEqual(Object.keys(D.unsavedDays()), [D2, FREE], "the editor used on another month keeps them");
H.setShared("timesheet.data", { ...month, locked: [D2] });
assert.equal(open(D1).edits[D2], undefined, "a day locked meanwhile is not brought back");
H.setShared("timesheet.data", month);
v = open(D2); v.save({ notify() {} });
assert.deepEqual([H.shared("timesheet.request").day, H.shared("timesheet.request").rows[0].comment], [D2, "typed"]);
assert.equal(close(v), `editor.keptBody:${D.dayName(FREE)}`, "a day being saved is not reported lost");
v = open(D2); v.edits[D2][0].field.v = "typed again";
assert.match(close(v), new RegExp(D.dayName(D2)), "changed again after the save was asked: said");
D.forgetSaved({ ...month, entries: { ...d.entries, [D2]: [{ taskId: "a", label: "P · T", qty: 0.5, comment: "typed again" }] } });
assert.deepEqual(Object.keys(D.unsavedDays()), [FREE], "read back as typed: forgotten");
v = open(FREE); v.fill([]);
assert.equal(close(v), "");
assert.deepEqual(D.unsavedDays(), {}, "cancelled in the editor: forgotten");

// The arrows in the editor: only while it has the keyboard itself, and with no list open.
v = open(D1); v.renderEditor();
const right = (focused, openDrop) => {
  v.show(D1); v.openDrop = openDrop; v.focus.is_focused = () => focused;
  globalThis.KEY({ key: "right", modifiers: {} }, { notify() {}, stop_propagation() {} });
  return v.day;
};
assert.deepEqual([right(true, null), right(false, null), right(true, "task-0")], [D2, D1, D1]);

// Esc: an open list first, else the dialog, once. (That onEsc takes Herdr's action is lib/dialog's check.)
let closed = 0;
v.show(D1); v.closeModal = () => { closed++; };
const esc = () => { ESC.run(); return [v.openDrop, closed]; };
v.renderEditor(); v.openDrop = "task-0";
assert.deepEqual([esc(), esc()], [[null, 0], [null, 1]]);
// Then the deletion to confirm, and only while its button shows.
v.fill([]); v.renderEditor(); BUTTON.clear({ notify() {} });
assert.deepEqual([v.confirmClear, esc(), v.confirmClear, esc()], [true, [null, 1], false, [null, 2]]);
v.confirmClear = true; v.fill([{ taskId: "a", qty: 1, comment: "typed" }]); v.renderEditor();
assert.equal(v.confirmClear, false, "lines again: nothing left to confirm");
// Tab goes from one line's comment to the next, and stays in the editor.
v.fill([{ taskId: "a", qty: 0.5, comment: "" }, { taskId: "b", qty: 0.5, comment: "" }]); TAB.fields = []; TAB.kept = 0; v.renderEditor();
assert.deepEqual([TAB.fields, TAB.kept], [v.edits[v.day].map((r) => r.field), 1]);
// Under an open list, it goes nowhere: what it would reach is hidden.
TAB.fields = []; v.openDrop = "task-0"; v.renderEditor(); v.openDrop = null;
assert.deepEqual(TAB.fields, []);

// A disabled control says why; the footer's hint says what Esc does.
const drawn = (day) => { v.show(day); v.renderEditor(); };
const why = (id) => (OFF[id].off ? OFF[id].why : null);
const shown = H.shared("timesheet.data").days;
drawn(shown[0]);
assert.deepEqual([ARROW.prev, ARROW.next[0]], [[true, "editor.firstDay"], false]);
drawn(shown.at(-1));
assert.deepEqual([ARROW.next, ARROW.prev[0]], [[true, "editor.lastDay"], false]);
const lines = (...rows) => { v.fill(rows); v.renderEditor(); return why("save"); };
const line = (taskId, qty) => ({ taskId, qty, comment: "why" });
D.dropStatus("saving"); v.show(D1);
assert.equal(lines(line(null, 1)), "editor.pickEach");
assert.equal(lines(line("a", 1), line("b", 0.5)), "editor.overDay");
assert.equal(lines(...v.saved(D1)), "status.unchanged");
assert.equal(lines(line("a", 0.25)), null);
D.setStatus(D1, "saving"); v.renderEditor();
assert.deepEqual([why("save"), why("clear-all")], ["status.saving", "status.saving"]);
v.fill([]); v.renderEditor();
assert.equal(why("clear"), "status.saving");
D.dropStatus("saving"); v.renderEditor();
assert.equal(WORDS.toClose, "settings.toClose");
BUTTON.clear({ notify() {} }); v.renderEditor();
assert.equal(WORDS.toClose, "editor.toCancel", "Esc cancels the deletion to confirm");
esc(); v.renderEditor();
assert.equal(WORDS.toClose, "settings.toClose");

// The month picker: a month to come and the year after this one can't be picked, one look, and why.
const panel = fs.readFileSync(new URL("./main.js", import.meta.url), "utf8"), cells = {};
const element = () => {
  const own = {}, self = new Proxy({}, { get: (_o, k) => (k === "own" ? own : (...a) => {
    if (k === "when") { if (a[0]) a[1](self); } else { own[k] = a[0]; if (k === "id") cells[a[0]] = self; }
    return self;
  }) });
  return self;
};
const picker = new Function("div", "h_flex", "icon", "iconButton", "dropdown", "menuList", "MONTHS", "LONG_MONTH", "STYLES", "tr",
  `return function ${/^  (monthPicker\(t, month, now\) \{[^]*?^  \})/m.exec(panel)[1]}`)(
  element, element, element, (_t, id) => element().id(id), () => null, element, () => Array(12).fill("m"), () => "", D.STYLES, (k) => k);
picker.call({ openDrop: "month", pickYear: null }, {}, "2026-03", "2026-03-10");
const look = (id) => [cells[id].own.opacity, cells[id].own.tooltip, cells[id].own.text_color, Boolean(cells[id].own.on_click)];
assert.deepEqual(look("m-2026-04"), [0.45, "panel.futureMonth", undefined, false]);
assert.deepEqual(look("m-2026-02"), [undefined, undefined, undefined, true]);
assert.equal(cells["year-next"].own.tooltip, "panel.noLaterYear");

// The keyboard is the editor's after a footer button, and when the focused comment goes with the data read again.
let taken = 0;
v.focus.focus = () => { taken++; };
const took = (run) => { taken = 0; run(); return taken > 0; };
const press = (id) => { v.renderEditor(); return took(() => BUTTON[id]({ notify() {} })); };
const retype = () => { v.fill([{ taskId: "a", qty: 1, comment: "typed" }]); };
for (const id of ["save", "reset", "clear-all"]) { D.dropStatus("saving"); retype(); assert.ok(press(id), id); }
D.dropStatus("saving");
assert.ok(press("clear"), "clear"); // "delete all" emptied the day: the button that saves it so
D.dropStatus("saving");
v.fill(v.saved(D1));
globalThis.FOCUSED = v.edits[D1][0].field;
H.setShared("timesheet.data", { ...month, at: 2 });
assert.ok(took(() => v.syncData()), "a focused comment reloaded");
delete globalThis.FOCUSED;
H.setShared("timesheet.data", month);

// The settings, closed by a click beside them too: the panel reads again what they changed.
const main = fs.readFileSync(new URL("./main.js", import.meta.url), "utf8"), signals = [];
const onClose = new Function("props", "setShared", "unmarkDialog", `return function ${/^  (close\(\) \{[^]*?^  \})/m.exec(main)[1]}`)(() => ({ popup: "settings" }), (key) => signals.push(key), () => {});
for (const linksChanged of [false, true]) onClose.call({ linksChanged, wait: { done() {} } });
assert.deepEqual(signals, ["timesheet.refresh"]);

// The settings dialog: a change that couldn't be written goes with the next one, a failed read erases nothing.
const { SETTINGS } = await import(pathToFileURL(path.join(dir, "settings.mjs")).href);
const inFile = { refresh: "18:00", links: { p1: { space: "sp1" }, p2: { space: "sp2" } }, modes: { p2: "manual" } };
let text = JSON.stringify(inFile), broken = null;
Object.defineProperty(H.files, NEW, { get() { if (broken === "read") throw new Error("busy"); return text; }, set(v) { if (broken === "write") throw new Error("disk full"); text = v; }, configurable: true });
// Its open list takes Esc as the editor's does.
v = { ...SETTINGS, escape: EDITOR.escape, closeModal: () => { closed++; }, bad: {}, times: {}, openDrop: "agent" };
delete ESC.run; closed = 0;
v.renderSettings();
assert.deepEqual([esc(), esc()], [[null, 0], [null, 1]]);
const dialog = { ...SETTINGS }, jobs = [], cx = { timer: { after() {} }, notify() {}, spawn: (f) => jobs.push(f(cx)) };
const change = async (how, step) => { broken = how; step(); await Promise.all(jobs); broken = null; return dialog.settingsError; };
await D.saveConfig({}); text = JSON.stringify(inFile); // the check above left a change unwritten
D.setConfigLocal({}); // Herdr has just started
broken = "read"; await D.loadConfig();
assert.ok(await change("read", () => dialog.setConfig({ remind: false }, cx)), "nothing written without knowing what the file holds");
assert.ok(await change("write", () => dialog.link("p3", { id: "sp3", name: "s", folder: "/s", tabs: [] }, cx)));
await D.loadConfig();
assert.deepEqual([D.CONFIG.remind, Object.keys(D.CONFIG.links), D.CONFIG.refresh], [false, ["p1", "p2", "p3"], "18:00"], "read again meanwhile: what is not written yet still shows");
assert.ok(await change("write", () => dialog.unlink("p1", cx)));
assert.equal(await change(null, () => dialog.setMode("p3", "manual", cx)), null);
const written = JSON.parse(text);
assert.deepEqual([written.refresh, written.remind, Object.keys(written.links), written.modes], ["18:00", false, ["p2", "p3"], { p2: "manual", p3: "manual" }]);
await D.loadConfig(); assert.deepEqual(D.CONFIG, { ...written, askToday: "17:15" });
text = JSON.stringify({ ...written, remind: true }); // changed elsewhere since: what was written once is not written again
await change(null, () => dialog.setConfig({ askToday: "16:00" }, cx)); assert.equal(JSON.parse(text).remind, true);
broken = "read"; await D.loadConfig(); assert.equal(D.CONFIG.askToday, "16:00", "a read that fails keeps what is shown"); broken = null;
D.setConfigLocal({}); await change(null, () => dialog.setConfig({ remind: false }, cx));
assert.equal(JSON.parse(text).refresh, "18:00", "only what was chosen is written, not the defaults shown until the file is read");

// The panel's wait (main.js): from the refresh, gone with the answer, another month starts over and is waited for until its own answer.
{
  const main = fs.readFileSync(new URL("./main.js", import.meta.url), "utf8");
  const Waiting = new Function(`${fs.readFileSync(new URL("./waiting.js", import.meta.url), "utf8").replace(/^import .*$/gm, "").replace(/^export /gm, "")} return Waiting;`)();
  const method = (name) => new RegExp(`  ${name}\\(.*\\) \\{.*\\}\\n|  ${name}\\(.*\\) \\{\\n[\\s\\S]*?\\n  \\}\\n`).exec(main)[0];
  const Panel = new Function("today", `return class { ${["refresh", "setMonth"].map(method).join("")} }`)(() => "2026-10-23");
  let timers = 0, asked = 0;
  const cx = { notify() {}, spawn: () => asked++, timer: { after: () => { timers++; return { cancel: () => timers-- }; } } };
  const v = Object.assign(new Panel(), { wait: new Waiting(), loading: false, data: null, read() {}, setLoading(on) { this.loading = on; } });
  v.refresh(cx);
  assert.deepEqual([v.wait.phase, asked, timers], ["quiet", 1, 1]);
  v.setMonth("2026-09", cx);
  assert.deepEqual([v.wait.phase, timers], [null, 0]);
  assert.match(main, /if \(month === this\.viewed\(\)\) this\.wait\.done\(\);/, "the shown month's answer ends the wait");
  assert.doesNotMatch(main, /waitRows\([^\n]*retry/, "no Retry: Claude is never asked twice at once");
}

fs.rmSync(dir, { recursive: true, force: true });
console.log("timesheet data check: ok");
