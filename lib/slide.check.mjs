// Self-check of slide.js, a block's slide, with a clock and timers driven by hand: node lib/slide.check.mjs
import fs from "fs"; import os from "os"; import path from "path"; import assert from "assert"; import { pathToFileURL } from "url";

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "slide-check-")), write = (f, text) => fs.writeFileSync(path.join(tmp, f), text);
write("herdr.mjs", "export const layout = () => globalThis.LAYOUT, run = (name, args) => globalThis.RUNS.push([name, args.id, args.px]);");
write("slide.mjs", fs.readFileSync(new URL("./slide.js", import.meta.url), "utf8").replace('"herdr"', '"./herdr.mjs"'));

try {
  const { find, slideBlock } = await import(pathToFileURL(path.join(tmp, "slide.mjs")).href);
  const block = { id: "stats", size: { px: 100 } };
  globalThis.LAYOUT = { id: "root", children: [{ id: "right", children: [block] }] };
  assert.equal(find(globalThis.LAYOUT, "stats"), block);
  assert.equal(find(globalThis.LAYOUT, "gone"), null);
  assert.equal(find(null, "stats"), null);

  let now = 0; Date.now = () => now;
  const timers = [], done = [], owner = {};
  const cx = { timer: { every: (ms, step) => { const t = { ms, step, on: true, cancel() { this.on = false; } }; timers.push(t); return t; } } };
  const slide = (to) => { globalThis.RUNS = []; slideBlock(owner, cx, "stats", to, () => done.push(to)); return globalThis.RUNS; };

  assert.deepEqual(slide(300), [["layout.resize", "stats", 300]], "the first one is instant");
  assert.deepEqual([timers.length, done], [0, [300]]);
  assert.deepEqual(slide(100), [["layout.resize", "stats", 100]], "nothing to move");
  assert.equal(timers.length, 0);

  assert.deepEqual(slide(300), []);
  assert.equal(timers[0].ms, 16);
  now = 110; timers[0].step();
  assert.deepEqual(globalThis.RUNS, [["layout.resize", "stats", 275]], "ease-out, halfway through the 220 ms");
  slide(200);
  assert.deepEqual([timers[0].on, timers[1].on], [false, true], "a newer slide stops the older one");
  now = 500; timers[1].step();
  assert.deepEqual(globalThis.RUNS, [["layout.resize", "stats", 200]]);
  assert.deepEqual([timers[1].on, owner.slideTask, done], [false, null, [300, 100, 200]]);
  globalThis.RUNS = []; slideBlock(owner, cx, "gone", 50, () => done.push("gone"));
  assert.deepEqual([globalThis.RUNS, timers.length, done], [[], 2, [300, 100, 200]], "a block out of the layout: left alone, no toast");
  slide(300); slideBlock(owner, cx, "gone", 50);
  assert.deepEqual([timers[2].on, owner.slideTask], [false, null], "and no slide is left behind");
  slide(300);
  globalThis.LAYOUT = { id: "root", children: [] };
  globalThis.RUNS = []; now += 16; timers[3].step();
  assert.deepEqual([globalThis.RUNS, timers[3].on, owner.slideTask], [[], false, null], "a block that leaves mid-slide");
  console.log("slide check: ok");
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
