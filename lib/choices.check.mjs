// Self-check of the saved choices: where they are written, the earlier file, two writes at once, a damaged file, whose they are.
// node lib/choices.check.mjs
import fs from "fs"; import os from "os"; import path from "path"; import assert from "assert"; import { spawnSync } from "child_process";

const src = fs.readFileSync(new URL("./choices.js", import.meta.url), "utf8").replace(/^import .*\n/gm, "").replace(/^export /gm, "");
const NEW = "/app/data/m/config.json", OLD = "/app/mods/m/config.json";
const files = { [OLD]: '{"a":1}' };
let stale = 0, platform = "macos", refused = false;
const ran = [];
const readTextFile = async (p) => files[p] ?? null;
const writeTextFile = async (p, text, expected) => {
  if (stale) { stale--; files[p] = '{"other":true}'; }
  if ((files[p] ?? null) !== expected) throw new Error("stale");
  files[p] = text;
  if (expected === null) ran.push("written");
};
const { loadChoices, saveChoices } = new Function("appHome", "readTextFile", "writeTextFile", "window", "exec", `${src}; return { loadChoices, saveChoices };`)(() => "/app", readTextFile, writeTextFile, () => ({ platform }), async (...a) => { ran.push(a.slice(0, 2)); if (refused) throw new Error("chmod"); });
const add = (key) => saveChoices("m", (kept) => ({ ...kept, [key]: 1 }));

assert.deepEqual(await loadChoices("m"), { a: 1 }, "the earlier file");
await Promise.all([add("b"), add("c"), add("d")]);
assert.deepEqual(JSON.parse(files[NEW]), { a: 1, b: 1, c: 1, d: 1 }, "writes at once and the earlier file, all kept");
assert.equal(files[OLD], '{"a":1}', "nothing written in the mod's folder");
const [[sh, args], ...then] = ran.splice(0);
assert.deepEqual([sh, args.at(-1), then], ["sh", "/app/data/m", ["written", ["chmod", ["go=", NEW]]]], "made here: its folder closed before it is written, then its own rights; written over: it keeps its mode");
if (process.platform !== "win32") { // the folder made, one from before closed, a link not followed
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "choices-check-")), at = (n) => path.join(dir, n), mode = (n) => fs.statSync(at(n)).mode & 0o777;
  for (const n of ["before", "away"]) { fs.mkdirSync(at(n)); fs.chmodSync(at(n), 0o775); }
  fs.symlinkSync(at("away"), at("link"));
  for (const n of ["data/new", "before", "link"]) assert.equal(spawnSync(sh, [...args.slice(0, -1), at(n)]).status, 0, n);
  assert.deepEqual(["data/new", "before", "away"].map(mode), [0o700, 0o700, 0o775]);
  fs.rmSync(dir, { recursive: true });
}
stale = 1; await add("e");
assert.deepEqual(JSON.parse(files[NEW]), { other: true, e: 1 }, "another window wrote meanwhile: read again");
for (const damaged of ["{", "null", ""]) {
  files[NEW] = damaged;
  assert.deepEqual(await loadChoices("m"), {}, damaged);
  await add("f");
  assert.deepEqual(JSON.parse(files[NEW]), { f: 1 }, `a damaged file is written again: ${damaged}`);
}
for ([platform, refused] of [["windows", false], ["linux", true]]) {
  delete files[NEW]; ran.length = 0;
  await add("g"); await add("h");
  assert.deepEqual([JSON.parse(files[NEW]), ran.length], [{ a: 1, g: 1, h: 1 }, platform === "windows" ? 1 : 3], `${platform}: ${refused ? "a chmod refused stops nothing" : "no chmod"}`);
}
console.log("choices check: ok");
