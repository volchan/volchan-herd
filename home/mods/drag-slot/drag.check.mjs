// Self-check of drag.js with a fake "herdr" and layout: node mods/drag-slot/drag.check.mjs
// @ts-nocheck: a Node script, while jsconfig.json describes the Herdr runtime (no fs, assert, URL or setTimeout types there)
import fs from "fs"; import os from "os"; import path from "path"; import assert from "assert"; import { pathToFileURL } from "url";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "drag-check-"));
fs.writeFileSync(path.join(dir, "herdr.mjs"), `
let store = {}; export let tree;
export const init = (t) => { tree = t; };
export const shared = (k) => store[k];
export const setShared = (k, v) => { store[k] = v; };
export const layout = () => tree;
const hide = (n, id) => { if (n.id === id) n.hidden = true; (n.children ?? []).forEach((c) => hide(c, id)); };
export const run = (cmd, a) => { if (cmd === "layout.hide") hide(tree, a.id); };
export const S = { fails: false };
export const exec = async (_cmd, args) => { if (S.fails) throw new Error("busy"); tree = JSON.parse(args[2]).layout; return { code: 0 }; };
export const theme = () => ({}), checking = () => false;
export class View {} export const div = null, v_flex = null, h_flex = null, Popup = null;`);
fs.writeFileSync(path.join(dir, "drag.mjs"), fs.readFileSync(new URL("./drag.js", import.meta.url), "utf8").replace('from "herdr"', 'from "./herdr.mjs"'));
const H = await import(pathToFileURL(path.join(dir, "herdr.mjs")).href);
const { dragPress, dragOver, dragDrop } = await import(pathToFileURL(path.join(dir, "drag.mjs")).href);

const b = (id) => ({ id, type: "block", content: { mod: id }, size: { px: 100 } });
H.init({ id: "root", type: "row", children: [
  { id: "right", type: "column", children: [b("stats"), b("ports")] },
  { id: "work", type: "column", children: [b("main")] },
  { id: "infos", type: "column", children: [b("calendar"), b("timesheet"), { ...b("project"), hidden: true }] },
] });
const ids = (col) => H.layout().children.find((c) => c.id === col).children.map((c) => c.id + (c.hidden ? "(h)" : ""));
const tick = () => new Promise((r) => setTimeout(r, 5));
const ev = (y, top, height, btn = "left") => ({ position: { x: 10, y }, bounds: { x: 0, y: top, width: 300, height }, pressed_button: btn });

dragPress("ports", "Ports", { position: { x: 10, y: 150 } });
dragOver("ports", ev(152, 100, 100)); await tick();
assert.equal(H.shared("drag"), undefined, "no drag under the threshold");
dragOver("ports", ev(160, 100, 100)); await tick();
assert.deepEqual(ids("right"), ["stats", "drag-slot", "ports(h)"]);
assert.deepEqual(ids("infos"), ["calendar", "timesheet", "project(h)"], "runtime hide kept");
dragOver("timesheet", ev(120, 100, 100)); await tick();
assert.deepEqual(ids("infos"), ["calendar", "drag-slot", "timesheet", "project(h)"], "upper half: before");
dragOver("main", ev(150, 0, 900)); await tick();
assert.deepEqual(ids("infos"), ["calendar", "drag-slot", "timesheet", "project(h)"], "not a side column");
H.setShared("drag", { ...H.shared("drag"), vh: 1000 });
dragOver("timesheet", ev(960, 900, 400)); await tick();
assert.deepEqual(ids("infos"), ["calendar", "timesheet", "drag-slot", "project(h)"], "visible lower half: after");
dragDrop(); await tick();
assert.deepEqual(ids("right"), ["stats"]);
assert.deepEqual(ids("infos"), ["calendar", "timesheet", "ports", "project(h)"]);
assert.equal(H.shared("drag"), null);

// A drop that isn't saved, or "drag" lost with the app closed mid-drag: the slot knows its block, never left hidden.
const HOME = ["calendar", "timesheet", "ports", "project(h)"];
const grab = async () => { dragPress("ports", "Ports", { position: { x: 10, y: 150 } }); dragOver("ports", ev(160, 100, 100)); await tick(); };
await grab();
H.S.fails = true;
assert.equal(await dragDrop(), false);
assert.deepEqual(ids("infos"), ["calendar", "timesheet", "drag-slot", "ports(h)", "project(h)"]);
dragPress("stats", "Stats", { position: { x: 10, y: 50 } }); dragOver("stats", ev(60, 0, 100)); await tick();
assert.deepEqual([ids("right"), H.shared("drag")], [["stats"], null], "one slot at a time: no drag while the last one isn't in");
H.S.fails = false;
assert.equal(await dragDrop(), true);
assert.deepEqual(ids("infos"), HOME);
// A slot saved before it named its block: "drag" names it, else every hidden block shows, one that hides itself does so again.
for (const kept of [true, false]) {
  await grab();
  delete H.layout().children.find((c) => c.id === "infos").children.find((c) => c.id === "drag-slot").content.props;
  if (!kept) H.setShared("drag", null);
  await dragDrop();
  assert.deepEqual(ids("infos"), kept ? HOME : HOME.map((id) => id.replace("(h)", "")), `older slot, drag kept: ${kept}`);
}
H.layout().children.find((c) => c.id === "infos").children.at(-1).hidden = true;

// The slot itself: a drop that failed is tried again, and a change the app closed on doesn't hold it for ever.
fs.writeFileSync(path.join(dir, "main.mjs"), fs.readFileSync(new URL("./main.js", import.meta.url), "utf8")
  .replace(/from "(gpui-kit|gpui-base|herdr)"/g, 'from "./herdr.mjs"').replace("./drag.js", "./drag.mjs"));
const Slot = (await import(pathToFileURL(path.join(dir, "main.mjs")).href)).default, now = Date.now;
let late = 0, timers = [];
Date.now = () => now() + late;
const cx = { notify() {}, timer: { after: (_ms, f) => timers.push(f) } };
const slotOf = async () => { await grab(); const slot = new Slot(); slot.init(undefined, cx); return slot; };
let slot = await slotOf();
H.S.fails = true; slot.drop(cx); await tick();
H.S.fails = false; slot.drop(cx); await tick();
assert.deepEqual(ids("infos"), HOME, "tried again");
slot = await slotOf();
H.setShared("drag", { ...H.shared("drag"), busy: true });
slot.drop(cx); slot.drop(cx);
assert.deepEqual([ids("infos").includes("drag-slot"), timers.length], [true, 1], "a change under way: it waits, once");
late = 41000; timers[0](cx); await tick();
assert.deepEqual([ids("infos"), H.shared("drag")], [HOME, null]);
// Closed before the slot was saved: blocks can be dragged again.
H.setShared("drag", { id: "ports", title: "Ports", h: 100, w: 300, target: null, at: Date.now(), busy: true });
dragOver("ports", ev(160, 100, 100)); assert.ok(H.shared("drag"), "the slot is on its way");
late = 82000; dragOver("ports", ev(160, 100, 100)); assert.equal(H.shared("drag"), null);
Date.now = now;
fs.rmSync(dir, { recursive: true });
console.log("drag.js ok");
