// Self-check of the shortcut hint (GPUI keystrokes as shown), the row icons and the highlight: node mods/islands-menu/menu.check.mjs
// @ts-nocheck: a Node script (fs, assert, import.meta.url), not Herdr runtime code: the mod's jsconfig has no Node types.
import fs from "fs"; import assert from "assert";

const src = fs.readFileSync(new URL("./main.js", import.meta.url), "utf8");
const pull = (re, name, ...deps) => new Function(...deps.map(([n]) => n), `${re.exec(src)[0]}; return ${name};`)(...deps.map(([, v]) => v));
const formatShortcut = pull(/function formatShortcut[\s\S]*?\n}\n/, "formatShortcut", ["tr", (k) => ({ "key.escape": "Échap" })[k]]);
const OWN_ICONS = pull(/const OWN_ICONS = .*;/, "OWN_ICONS");
const menuIcon = pull(/function menuIcon[\s\S]*?\n}\n/, "menuIcon", ["OWN_ICONS", OWN_ICONS]);

assert.equal(formatShortcut("cmd-shift-p", true), "⇧⌘P", "modifiers in GPUI's order, then the key");
assert.equal(formatShortcut("cmd-shift-p", false), "⇧ Super P");
assert.equal(formatShortcut("ctrl-alt-t", false), "Ctrl Alt T");
assert.equal(formatShortcut("secondary-w", true), "⌘W", "secondary: cmd on macOS");
assert.equal(formatShortcut("secondary-w", false), "Ctrl W", "secondary: ctrl elsewhere");
assert.equal(formatShortcut("cmd-P", true), "⇧⌘P", "an uppercase letter holds shift");
assert.equal(formatShortcut("cmd--", true), "⌘-", "the minus key");
assert.equal(formatShortcut("escape", false), "Échap", "the key's name comes from i18n");
assert.equal(formatShortcut("pageup", true), "Page Up");
assert.equal(formatShortcut("cmd-k cmd-s", true), "⌘K, ⌘S", "a sequence");
assert.equal(formatShortcut("shift", true), "⇧", "a modifier alone");
assert.equal(formatShortcut("weird-thing-k", true), "weird-thing-k", "not understood: shown as is");
assert.equal(formatShortcut(undefined, true), "");
assert.equal(formatShortcut("", false), "");

assert.equal(menuIcon("terminal.copy"), "mods/islands-menu/copy.svg");
assert.equal(menuIcon("branch-cleanup"), "mods/islands-menu/eraser.svg");
assert.equal(menuIcon("claude"), "mods/islands-menu/key-round.svg");
assert.equal(menuIcon("space.close"), "mods/workspace-chrome/x.svg");
assert.equal(menuIcon("tab.rename"), "mods/workspace-chrome/square-pen.svg");
assert.equal(menuIcon("pane.split", { direction: "down" }), "mods/workspace-chrome/panel-bottom.svg");
assert.equal(menuIcon("pane.split", { direction: "right" }), "mods/workspace-chrome/panel-right.svg");
assert.equal(menuIcon("worktree"), "mods/workspace-chrome/git-branch.svg");
assert.equal(menuIcon("something.else"), "mods/workspace-chrome/terminal.svg");
// "Claude account…": Claude Code in the cached agents list of the space's machine ("" = this one).
const claudeKnown = pull(/function claudeKnown[\s\S]*?\n}\n/, "claudeKnown");
const known = { "": [{ key: "claude", installed: true }], "build-box": [{ key: "codex", installed: true }, { key: "claude", installed: false }] };
assert.ok(claudeKnown(null, known) && claudeKnown(undefined, known));
assert.ok(!claudeKnown("build-box", known) && !claudeKnown("homelab", known) && !claudeKnown(null, null));
// Both space items open Volchan's Herd's Rules by folder page on the space's folder.
const opener = /function openBrowsers[\s\S]*?\n}\n/.exec(src)[0];
assert.ok(opener.includes('page: "rules"') && opener.includes("prefill"), "the space items open the rules page");
// The view itself, on a space: one highlight at most, the pointer's or the keyboard's.
const element = () => {
  const node = { kids: [], set: {} };
  const el = new Proxy(node, { get: (_n, k) => (k === "node" ? node : (...a) => {
    if (k === "child") node.kids.push(a[0]); else if (k === "children") node.kids.push(...a[0]);
    else if (k === "when") { if (a[0]) a[1](el); } else node.set[k] = a;
    return el;
  }) });
  return el;
};
const ran = [], waiting = [];
let notes = 0;
const herdr = {
  View: class {}, div: element, svg: element, v_flex: element, h_flex: element, theme: () => ({ accent: "#accent", blocked: "#blocked" }), tr: (k) => k,
  props: () => ({ tab: "space", target: { id: "s1" } }), spaces: () => [{ id: "s1", folder: "/code/shop", machine: null }], panes: () => [], keys: () => [], window: () => null, shared: () => null,
  checking: () => false, loadStrings: async () => {}, run: (name) => ran.push(name), closeOverlay() {}, openOverlay: (o) => ran.push(o.mod),
  exec: () => new Promise((done) => waiting.push(() => done({ code: 0, stdout: "/code/shop\n/code/shop/.git\n" }))), readRules: async () => ({ raw: null }),
};
const Menu = new Function(...Object.keys(herdr), `${src.replace(/^import .*$/gm, "").replace("export default class", "class")}; return Menu;`)(...Object.values(herdr));
const cx = { focus_handle: () => ({ focus() {} }), spawn: (f) => f(cx), notify: () => notes++ };
const menu = new Menu();
menu.init({}, cx);
const rows = () => menu.render(cx).node.kids.map((k) => k.node.kids.at(-1).node.set);
const lit = () => rows().flatMap((r, i) => (r.bg ? [i] : []));
const key = (k) => menu.render(cx).node.set.on_key_down[0]({ key: k }, cx);
const point = (i, on) => { const n = notes; rows()[i].on_hover[0](on, cx); return notes - n; };
assert.deepEqual([lit(), rows().every((r) => r.hover)], [[], true], "nothing highlighted on opening, but under the pointer");
key("enter");
assert.deepEqual(ran, [], "Enter with nothing picked");
key("up"); assert.deepEqual([lit(), rows().some((r) => r.hover)], [[2], false], "up starts from the last row, and the row under the pointer isn't a second one");
key("down"); assert.deepEqual(lit(), [0]);
assert.deepEqual([point(1, true), point(0, false), lit()], [1, 0, [1]], "the pointer takes over; a late leave changes and redraws nothing");
assert.deepEqual([point(1, false), lit()], [1, []], "the pointer left");
key("down"); key("down"); assert.deepEqual(lit(), [1]);
waiting.shift()(); await new Promise((r) => setImmediate(r));
assert.deepEqual([rows().length, lit()], [6, []], "the worktree rows came in: the highlight doesn't slide to another command");
// A popup's width is given in advance: mod.json's must hold the longest terminal label in each language. 55: borders,
// paddings, icon and gap; 6.2 px a character is above what the UI font takes at 12.5 (macOS, Segoe UI).
const read = (f) => JSON.parse(fs.readFileSync(new URL(f, import.meta.url), "utf8"));
const { width } = read("./mod.json").overlay;
for (const lang of ["en", "fr"])
  for (const [key, text] of Object.entries(read(`./i18n/${lang}.json`)))
    if (key.startsWith("pane.") && !/\{/.test(text)) assert.ok(55 + text.length * 6.2 <= width, `${lang} ${key} is cut at ${width}`);
// The line that takes this menu away says how to get it back, on a second line: no other row has one.
herdr.props = () => ({ tab: "pane", target: { terminal: "t1" } });
herdr.terminals = () => [{ address: "t1" }];
herdr.window = () => ({ platform: "windows" });
const Pane = new Function(...Object.keys(herdr), `${src.replace(/^import .*$/gm, "").replace("export default class", "class")}; return Menu;`)(...Object.values(herdr));
const pane = new Pane();
pane.init({}, cx);
const subs = pane.render(cx).node.kids.map((k) => k.node.kids.at(-1).node).filter((r) => r.set.h[0] === 40);
assert.deepEqual(subs.map((r) => r.kids[1].node.kids.map((d) => d.node.kids[0])), [["pane.programClicks", "pane.menuHint"]]);
for (const name of Object.values(OWN_ICONS)) assert.ok(fs.existsSync(new URL(`./${name}.svg`, import.meta.url)), name);
console.log("menu check: ok");
