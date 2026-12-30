// Self-check of the confirmations Esc cancels (main.js, cancelAsk): node mods/volchan-herd/esc.check.mjs
// @ts-nocheck: a Node script, not Herdr runtime code.
import fs from "fs"; import assert from "assert";

const main = fs.readFileSync(new URL("./main.js", import.meta.url), "utf8");
const cancelAsk = new Function(`return function ${/^  (cancelAsk\(\) \{[^]*?^  \})/m.exec(main)[1]}`)();
const view = (section, more) => ({ section, up: { ask: null }, rl: { removing: null }, removeAsk: null, busy: false, ...more });

for (const [name, v, left] of [
  ["a mod's removal", view("mods", { removeAsk: "x" }), (v) => v.removeAsk],
  ["a going back", view("updates", { up: { ask: {} } }), (v) => v.up.ask],
  ["a rule's removal", view("rules", { rl: { removing: "r" } }), (v) => v.rl.removing],
  ["the uninstall", view("general", { uninstallAsk: true }), (v) => v.uninstallAsk || null],
]) assert.deepEqual([cancelAsk.call(v), left(v), cancelAsk.call(v)], [true, null, false], name);
assert.equal(cancelAsk.call(view("overview", { removeAsk: "x", up: { ask: {} }, rl: { removing: "r" }, uninstallAsk: true })), false, "not on screen: the window closes");
assert.equal(cancelAsk.call(view("mods", { removeAsk: "x", busy: true })), false, "a run hides it");

assert.match(main, /if \(this\.cancelAsk\(\)\)[^\n]*\n\s*this\.dismiss\(cx\);/, "Esc asks it before closing");

// A form that goes gives the keyboard back only when its field or explorer holds it.
const keepKeys = new Function(`return function ${/^  (keepKeys\(\) \{.*\})$/m.exec(main)[1]}`)();
for (const [br, ca, fx, want] of [["folder", null, false, 1], [null, "name", false, 1], [null, null, true, 1], ["try", null, false, 0], [null, null, false, 0]]) {
  let taken = 0;
  keepKeys.call({ br: { typing: br }, ca: { typing: ca }, fxKeys: { is_focused: () => fx }, keys: { focus: () => { taken++; } } });
  assert.equal(taken, want, `${br} ${ca} ${fx}`);
}

console.log("volchan-herd esc check: ok");
