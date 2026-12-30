// Self-check of how Esc and × leave the dialog (main.js, leave): node mods/branch-cleanup/esc.check.mjs
// @ts-nocheck: a Node script, not Herdr runtime code.
import fs from "fs"; import assert from "assert";

const main = fs.readFileSync(new URL("./main.js", import.meta.url), "utf8");
let closed = 0;
const leave = new Function("closeDialog", `return function ${/^  (leave\(\) \{.*\})$/m.exec(main)[1]}`)(() => { closed++; });

for (const [busy, want] of [["delete", 0], [null, 1], ["scan", 2], ["check", 3]]) {
  leave.call({ busy });
  assert.equal(closed, want, String(busy));
}
assert.match(main, /dialogKit\(th, \{ close: \(\) => this\.leave\(\)/, "× goes through it");

console.log("branch-cleanup esc check: ok");
