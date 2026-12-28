// Self-check of the saved choices: where they are written, the earlier file, two writes at once, a damaged file.
// node lib/choices.check.mjs
import fs from "fs"; import assert from "assert";

const src = fs.readFileSync(new URL("./choices.js", import.meta.url), "utf8").replace(/^import .*\n/gm, "").replace(/^export /gm, "");
const NEW = "/app/data/m/config.json", OLD = "/app/mods/m/config.json";
const files = { [OLD]: '{"a":1}' };
let stale = 0;
const readTextFile = async (p) => files[p] ?? null;
const writeTextFile = async (p, text, expected) => {
  if (stale) { stale--; files[p] = '{"other":true}'; }
  if ((files[p] ?? null) !== expected) throw new Error("stale");
  files[p] = text;
};
const { loadChoices, saveChoices } = new Function("appHome", "readTextFile", "writeTextFile", `${src}; return { loadChoices, saveChoices };`)(() => "/app", readTextFile, writeTextFile);
const add = (key) => saveChoices("m", (kept) => ({ ...kept, [key]: 1 }));

assert.deepEqual(await loadChoices("m"), { a: 1 }, "the earlier file");
await Promise.all([add("b"), add("c"), add("d")]);
assert.deepEqual(JSON.parse(files[NEW]), { a: 1, b: 1, c: 1, d: 1 }, "writes at once and the earlier file, all kept");
assert.equal(files[OLD], '{"a":1}', "nothing written in the mod's folder");
stale = 1; await add("e");
assert.deepEqual(JSON.parse(files[NEW]), { other: true, e: 1 }, "another window wrote meanwhile: read again");
for (const damaged of ["{", "null", ""]) {
  files[NEW] = damaged;
  assert.deepEqual(await loadChoices("m"), {}, damaged);
  await add("f");
  assert.deepEqual(JSON.parse(files[NEW]), { f: 1 }, `a damaged file is written again: ${damaged}`);
}
console.log("choices check: ok");
