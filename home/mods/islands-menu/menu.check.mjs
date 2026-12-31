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
// A popup's size is given in advance: each menu at its fullest holds in it, in both languages, with the keys of Windows and
// Linux. 6.2 px a character: above what Geist, the UI font on every system, takes for the long labels; 6.3 for a key's.
const read = (f) => JSON.parse(fs.readFileSync(new URL(f, import.meta.url), "utf8"));
const bound = Object.entries(read("../../keys.windows-linux.json").global).map(([keys, action]) => ({ section: "global", keys, action }));
const sizes = [["pane", read("./mod.json").overlay]];
for (const mod of ["islands-tabs", "islands-spaces"]) { // beside this one in an install, not in the clone
  const file = new URL(`../${mod}/main.js`, import.meta.url);
  if (!fs.existsSync(file)) continue;
  const found = [...fs.readFileSync(file, "utf8").matchAll(/mod: "islands-menu", kind: "popup", width: (\d+), height: (\d+), props: \{ tab: "(\w+)"/g)];
  assert.ok(found.length, `${mod}: no menu found`);
  sizes.push(...found.map(([, width, height, tab]) => [tab, { width: +width, height: +height }]));
}
const drawn = (tab, tr) => {
  const fake = { ...herdr, tr, keys: () => bound, window: () => ({ platform: "windows" }), props: () => ({ tab, target: { id: "s1", pane: "p1", terminal: "t1" } }),
    panes: () => [{ pane: "p1", tab: "t" }], terminals: () => [{ address: "t1", parent: "t0" }, { address: "t0", name: "zsh" }] };
  const view = new (new Function(...Object.keys(fake), `${src.replace(/^import .*$/gm, "").replace("export default class", "class")}; return Menu;`)(...Object.values(fake)))();
  view.init({}, cx);
  Object.assign(view, { git: "linked", claude: { label: "Acme", out: true } });
  return view.render(cx).node.kids.map((k) => {
    const row = k.node.kids.at(-1).node, [label, sub] = row.kids[1].node.kids.map((d) => d.node.kids[0]);
    return { label, sub, key: row.kids[2]?.node.kids[0] ?? "", height: row.set.h[0] + (k.node.kids.length > 1 ? 9 : 0) };
  });
};
for (const lang of ["en", "fr"]) {
  const words = read(`./i18n/${lang}.json`), tr = (k, v = {}) => words[k].replace(/\{(\w+)\}/g, (_, n) => v[n]);
  for (const [tab, { width, height }] of sizes) {
    const rows = drawn(tab, tr);
    for (const { label, key } of rows) assert.ok(55 + label.length * 6.2 + (key && 21 + key.length * 6.3) <= width, `${lang}, ${tab} menu: "${label}" is cut at ${width}`);
    assert.ok(12 + rows.reduce((sum, r) => sum + r.height, 0) <= height, `${lang}, ${tab} menu: higher than ${height}`);
  }
}
// The line that takes this menu away says how to get it back: no other row of a terminal has a second line.
assert.deepEqual(drawn("pane", (k) => k).filter((r) => r.sub).map((r) => [r.label, r.sub]), [["pane.programClicks", "pane.menuHint"]]);
for (const name of Object.values(OWN_ICONS)) assert.ok(fs.existsSync(new URL(`./${name}.svg`, import.meta.url)), name);
console.log("menu check: ok");
