// Self-check of busy.js: node lib/busy.check.mjs
import fs from "fs"; import assert from "assert";
const { whenFree } = await import(`data:text/javascript,${encodeURIComponent(fs.readFileSync(new URL("./busy.js", import.meta.url), "utf8"))}`);

/** @param {number} refusals @param {{ says?: string, leaves?: number }} [o] leaves: the pause in which the person goes elsewhere */
async function ask(refusals, { says = "`herdr.exec`: 16 execs are running already\ntry again later", leaves = Infinity } = {}) {
  let asked = 0, slept = [];
  const answer = await whenFree({ sleep: async (ms) => { slept.push(ms); } }, () => slept.length < leaves, async () => { if (asked++ < refusals) throw new Error(says); return "answer"; }).catch((e) => e.message.split(": ")[1].slice(0, 8));
  return [answer, asked, slept.reduce((a, b) => a + b, 0)];
}
assert.deepEqual(await ask(0), ["answer", 1, 0]);
assert.deepEqual(await ask(2), ["answer", 3, 4000]);
assert.deepEqual(await ask(5), ["answer", 6, 10000]);
assert.deepEqual(await ask(9), ["16 execs", 6, 10000], "then the refusal");
assert.deepEqual(await ask(9, { leaves: 2 }), ["16 execs", 2, 4000], "no try for a place left");
assert.deepEqual(await ask(9, { leaves: 0 }), ["16 execs", 1, 0]);
assert.deepEqual(await ask(9, { says: "`herdr.exec`: unknown machine \"build-box\"" }), ["unknown ", 1, 0], "any other failure at once");
console.log("busy check: ok");
