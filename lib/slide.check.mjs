// Self-check of slide.js, a block's slide, with a clock and timers driven by hand: node lib/slide.check.mjs
import fs from "fs"; import os from "os"; import path from "path"; import assert from "assert"; import { pathToFileURL } from "url";

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "slide-check-")), write = (f, text) => fs.writeFileSync(path.join(tmp, f), text);
write("herdr.mjs", `export const layout = () => globalThis.LAYOUT, run = (name, args) => globalThis.TOASTS.push([name, args.id, args.px]);
export const exec = async (_cmd, [, name, json]) => { const { id, px } = JSON.parse(json); globalThis.RUNS.push([name, id, px]); return globalThis.ANSWER(); };`);
write("slide.mjs", fs.readFileSync(new URL("./slide.js", import.meta.url), "utf8").replace('"herdr"', '"./herdr.mjs"'));

try {
  const { find, slideBlock } = await import(pathToFileURL(path.join(tmp, "slide.mjs")).href);
  const block = { id: "stats", size: { px: 100 } };
  globalThis.LAYOUT = { id: "root", children: [{ id: "right", children: [block] }] };
  assert.equal(find(globalThis.LAYOUT, "stats"), block);
  assert.equal(find(globalThis.LAYOUT, "gone"), null);
  assert.equal(find(null, "stats"), null);

  let now = 0; Date.now = () => now;
  const ok = async () => ({ code: 0, stdout: "{}", stderr: "" }), refusal = (error) => async () => ({ code: 1, stdout: JSON.stringify({ error }), stderr: "" });
  const timers = [], done = [], owner = {}, tick = () => new Promise((r) => setImmediate(r));
  const cx = { timer: { every: (ms, step) => { const t = { ms, step, on: true, cancel() { this.on = false; } }; timers.push(t); return t; } } };
  const slide = async (to, id = "stats") => { globalThis.RUNS = []; slideBlock(owner, cx, id, to, () => done.push(to)); await tick(); return globalThis.RUNS; };
  globalThis.TOASTS = []; globalThis.ANSWER = ok;

  assert.deepEqual(await slide(300), [["layout.resize", "stats", 300]], "the first one is instant");
  assert.deepEqual([timers.length, done], [0, [300]]);
  assert.deepEqual(await slide(100), [["layout.resize", "stats", 100]], "nothing to move");
  assert.equal(timers.length, 0);

  assert.deepEqual(await slide(300), []);
  assert.equal(timers[0].ms, 16);
  now = 110; await timers[0].step();
  assert.deepEqual(globalThis.RUNS, [["layout.resize", "stats", 275]], "ease-out, halfway through the 220 ms");
  await slide(200);
  assert.deepEqual([timers[0].on, timers[1].on], [false, true], "a newer slide stops the older one");
  now = 500; await timers[1].step();
  assert.deepEqual(globalThis.RUNS, [["layout.resize", "stats", 200]]);
  assert.deepEqual([timers[1].on, owner.slideTask, done], [false, null, [300, 100, 200]]);
  assert.deepEqual([await slide(50, "gone"), timers.length, done], [[], 2, [300, 100, 200]], "a block out of the layout: left alone, no toast");
  await slide(300); await slide(50, "gone");
  assert.deepEqual([timers[2].on, owner.slideTask], [false, null], "and no slide is left behind");

  // One command at a time: a step waits for the answer to the one before, an older slide's included.
  let answer; globalThis.ANSWER = () => new Promise((r) => { answer = () => r({ code: 0, stdout: "", stderr: "" }); });
  await slide(300); now += 50;
  const first = timers[3].step(); timers[3].step(); await tick();
  assert.equal(globalThis.RUNS.length, 1);
  await slide(100); // back at 100: instant, but after the step under way
  assert.deepEqual(globalThis.RUNS, []);
  globalThis.ANSWER = ok; answer(); await first; await tick();
  assert.deepEqual([globalThis.RUNS, owner.slideTask, done.at(-1)], [[["layout.resize", "stats", 100]], null, 100]);

  // layout() still shows a block that is gone (another layout, an uninstall): Herdr's refusal ends the slide, unsaid.
  const before = done.length;
  await slide(300); globalThis.ANSWER = refusal("layout.resize failed: no node stats"); now += 50; await timers[4].step();
  assert.deepEqual([timers[4].on, owner.slideTask, done.length, globalThis.TOASTS], [false, null, before, []]);
  await slide(100);
  assert.deepEqual([done.length, globalThis.TOASTS], [before, []], "an instant one too");
  // Any other failure, or no command line: run() sends it, and Herdr says what is wrong.
  for (const fail of [refusal("stats is set by an option"), async () => { throw new Error("not found"); }]) {
    globalThis.TOASTS = []; globalThis.ANSWER = fail; await slide(100);
    assert.deepEqual(globalThis.TOASTS, [["layout.resize", "stats", 100]]);
  }
  console.log("slide check: ok");
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
