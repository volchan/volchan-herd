// Self-check of what closes the dialog: Esc and × (main.js, leave), a click beside it, the keys that close a tab: node mods/branch-cleanup/esc.check.mjs
// @ts-nocheck: a Node script, not Herdr runtime code.
import fs from "fs"; import assert from "assert";

const main = fs.readFileSync(new URL("./main.js", import.meta.url), "utf8");
let closed = 0;
const leave = new Function("closeDialog", `return function ${/^  (leave\(\) \{.*\})$/m.exec(main)[1]}`)(() => { closed++; });

for (const [busy, want] of [["delete", 0], [null, 1], ["scan", 2], ["check", 3]]) {
  leave.call({ busy });
  assert.equal(closed, want, String(busy));
}
assert.match(main, /dialogKit\(th, \{ close: \(\) => this\.leave\(\)/, "Esc goes through it");
assert.match(main, /iconButton\("bc-x", .*, \(\) => this\.leave\(\), 28\)/, "× goes through it");

// A click beside it: each opener says modal, which Herdr reads on opening only.
assert.equal(JSON.parse(fs.readFileSync(new URL("./mod.json", import.meta.url), "utf8")).overlay.modal, true, "from the palette");
assert.match(fs.readFileSync(new URL("../islands-menu/main.js", import.meta.url), "utf8"), /openOverlay\(\{ mod: "branch-cleanup", kind: "dialog", modal: true,/, "from a space's menu");

// The footer's hint says what Esc does.
const said = [];
const hinted = new Function("theme", "dialogKit", "t", `return function ${/^  (render\(_cx\) \{[^]*?^  \})/m.exec(main)[1]}`)(() => ({}), (_th, words) => { said.push(words.toClose); return { keys: (el) => el }; }, String);
const view = { on_action: () => view };
for (const [busy, step] of [[null, "list"], [null, "confirm"], ["delete", "confirm"], [null, "result"]]) hinted.call({ busy, step, renderList: () => view, renderConfirm: () => view, renderResult: () => view });
assert.deepEqual(said, ["toClose", "toBack", "toNothing", "toClose"]);
for (const lang of ["en", "fr"]) assert.ok(JSON.parse(fs.readFileSync(new URL(`./i18n/${lang}.json`, import.meta.url), "utf8")).toNothing, lang);

// The keys that close a tab or a pane: taken during a delete only.
const render = new Function("theme", "dialogKit", "t", `return function ${/^  (render\(_cx\) \{[^]*?^  \})/m.exec(main)[1]}`)(() => ({}), () => ({ keys: (el) => el }), String);
for (const [busy, want] of [["delete", ["tab.close", "pane.close"]], [null, []]]) {
  const taken = [], root = { on_action: (name) => { taken.push(name); return root; } };
  render.call({ busy, step: "confirm", renderConfirm: () => root });
  assert.deepEqual(taken, want, String(busy));
}

console.log("branch-cleanup esc check: ok");
