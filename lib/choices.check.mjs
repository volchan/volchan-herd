// Self-check of the saved choices: where they are written, the earlier file, two writes at once, a damaged file, whose they are,
// saves that overlap, fail, or whose view closed.
// node lib/choices.check.mjs
import fs from "fs"; import os from "os"; import path from "path"; import assert from "assert"; import { spawnSync } from "child_process";

const src = fs.readFileSync(new URL("./choices.js", import.meta.url), "utf8").replace(/^import .*\n/gm, "").replace(/^export /gm, "");
const NEW = "/app/data/m/config.json", OLD = "/app/mods/m/config.json";
const files = { [OLD]: '{"a":1}' };
let stale = 0, platform = "macos", refused = false;
let held = null; // the next write to wait on, as a call a closed view cancelled: it never answers, or late
let full = null, cut = false; // what fails; the next write's view closes once it is asked for
const ran = [];
const readTextFile = async (p) => { if (full === "read") throw new Error(full); return files[p] ?? null; };
const writeTextFile = async (p, text, expected) => {
  if (held) { const wait = held; held = null; await wait; }
  if (stale) { stale--; files[p] = '{"other":true}'; }
  await null; // the answer comes later than the call
  if (full === "write") throw new Error(full);
  if ((files[p] ?? null) !== expected) throw new Error("stale");
  files[p] = text;
  if (cut) { cut = false; await new Promise(() => {}); }
  if (expected === null) ran.push("written");
};
let clock = 1;
const { loadChoices, saveChoices } = new Function("Date", "appHome", "readTextFile", "writeTextFile", "window", "exec", `${src}; return { loadChoices, saveChoices };`)({ now: () => clock }, () => "/app", readTextFile, writeTextFile, () => ({ platform }), async (...a) => { ran.push(a.slice(0, 2)); if (refused) throw new Error("chmod"); });
const add = (key) => saveChoices("m", (kept) => ({ ...kept, [key]: 1 }));

assert.deepEqual(await loadChoices("m"), { a: 1 }, "the earlier file");
await add("b");
const [[sh, args], ...then] = ran.splice(0);
assert.deepEqual([sh, args.at(-1), then], ["sh", "/app/data/m", ["written", ["chmod", ["go=", NEW]]]], "made here: its folder closed before it is written, then its own rights");
await Promise.all([add("c"), add("d")]);
assert.deepEqual(ran, [], "written over: it keeps its mode");
assert.deepEqual(JSON.parse(files[NEW]), { a: 1, b: 1, c: 1, d: 1 }, "writes at once and the earlier file, all kept");
assert.equal(files[OLD], '{"a":1}', "nothing written in the mod's folder");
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
const n = (key, value) => saveChoices("m", (kept) => ({ ...kept, [key]: value }));
const within = (p) => Promise.race([p, new Promise((done) => setTimeout(done, 1000, "stuck"))]);
const tick = () => new Promise((done) => setTimeout(done)), kept = () => JSON.parse(files[NEW]);
let release;
files[NEW] = "{}";
held = new Promise(() => {}); n("lost", 1); await tick();
assert.equal(await within(n("later", 1)), undefined, "a save whose view closed holds no later one back");
assert.deepEqual(kept(), { lost: 1, later: 1 }, "its choice goes with the next save");
held = new Promise((done) => { release = done; });
const late = n("k", "old"); await tick();
await within(n("k", "new"));
assert.equal(kept().k, "new");
files[NEW] = '{ "k": "new" }'; release();
assert.equal(await within(late), undefined, "a save that ends late isn't an error");
assert.equal(files[NEW], '{ "k": "new" }', "and leaves the file alone");
cut = true; n("k", "cut"); await tick();
assert.equal(kept().k, "cut", "Herdr finishes the write of a view that closes");
files[NEW] = '{"k":"elsewhere"}'; clock += 5000;
assert.equal((await loadChoices("m")).k, "elsewhere");
await n("other", 1);
assert.deepEqual(kept(), { k: "elsewhere", other: 1 }, "a choice that was written isn't written again over a newer one");
for (const how of ["read", "write"]) {
  full = how; const [before, during] = [n("k", how), n("j", how)];
  assert.deepEqual([(await before)?.message, (await during)?.message], [how, how], "a save that fails says it");
  full = null; clock += 5000;
  assert.equal((await loadChoices("m")).k, how, "what isn't written yet still shows");
  await n("other", how);
  assert.deepEqual(kept(), { k: how, j: how, other: how }, "and goes with the next one");
}
for (let gap = 0; gap < 12; gap++) { // saves started one after another, at every step of the one before
  files[NEW] = "{}";
  const all = [];
  for (let i = 0; i < 6; i++) { all.push(n("k", i), n(`k${i}`, i)); for (let g = 0; g < gap; g++) await null; }
  assert.deepEqual([(await Promise.all(all)).filter(Boolean), kept().k, Object.keys(kept()).length], [[], 5, 7], `none is said to fail, the last choice stays: ${gap}`);
}
for ([platform, refused] of [["windows", false], ["linux", true]]) {
  delete files[NEW]; ran.length = 0;
  await add("g"); await add("h");
  assert.deepEqual([JSON.parse(files[NEW]), ran.length], [{ a: 1, g: 1, h: 1 }, platform === "windows" ? 1 : 3], `${platform}: ${refused ? "a chmod refused stops nothing" : "no chmod"}`);
}
console.log("choices check: ok");
