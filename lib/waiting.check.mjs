// Self-check of the shared waiting state (nothing, still rows, slow; two redraws; no timer left): node lib/waiting.check.mjs
import fs from "fs"; import assert from "assert";

const src = fs.readFileSync(new URL("./waiting.js", import.meta.url), "utf8").replace(/^import .*$/gm, "").replace(/^export /gm, "");
const Waiting = new Function(`${src}; return Waiting;`)();

// A clock: timers run in order as it moves.
function clock() {
  const c = { now: 0, timers: new Set(), redraws: 0 };
  c.cx = { notify: () => c.redraws++, timer: { after(ms, run) { const x = { at: c.now + ms, run }; c.timers.add(x); return { cancel: () => c.timers.delete(x) }; } } };
  c.to = (at) => {
    for (;;) {
      const next = [...c.timers].filter((x) => x.at <= at).sort((a, b) => a.at - b.at)[0];
      if (!next) break;
      c.timers.delete(next); c.now = next.at; next.run(c.cx);
    }
    c.now = at;
  };
  return c;
}
/** @param {boolean} [shown] */
const started = (shown) => { const c = clock(), w = new Waiting(); w.start(c.cx, shown); return { c, w }; };

// An answer at 299 ms draws nothing; at 301 ms the rows had their redraw; at 8 s the slow line; never: two redraws, no more.
for (const [at, phase, redraws] of [[299, "quiet", 0], [301, "rows", 1], [7999, "rows", 1], [8000, "slow", 2]]) {
  const { c, w } = started();
  c.to(at);
  assert.deepEqual([w.phase, c.redraws], [phase, redraws], `at ${at} ms`);
  w.done(); c.to(at + 60000);
  assert.deepEqual([w.phase, c.redraws, c.timers.size], [null, redraws, 0], `answered at ${at} ms: nothing left`);
}
{ const { c } = started(); c.to(3600000); assert.deepEqual([c.redraws, c.timers.size], [2, 0], "never answered"); }
// With something on screen: one redraw, at 8 s.
{ const { c, w } = started(true); c.to(7999); assert.equal(c.redraws, 0); c.to(8000); assert.deepEqual([w.phase, c.redraws], ["slow", 1]); }
// A timed read while the last is still out doesn't start the 8 s again; another place does (done, then start).
{ const { c, w } = started(); c.to(5000); w.start(c.cx); c.to(8000); assert.equal(w.phase, "slow"); w.done(); w.start(c.cx); c.to(8299); assert.equal(w.phase, "quiet"); c.to(8301); assert.equal(w.phase, "rows"); }
// Retry, twice: it reads again each time, the rows stay, one timer, 8 s from the last press.
{
  const { c, w } = started();
  let reads = 0;
  const read = () => { reads++; w.done(); w.start(c.cx); };
  c.to(9000); w.retry(c.cx, read); c.to(9500); w.retry(c.cx, read);
  assert.deepEqual([reads, w.phase, c.timers.size], [2, "rows", 1]);
  c.to(17499); assert.equal(w.phase, "rows");
  c.to(17500); assert.equal(w.phase, "slow");
}
// A read that answers at once when retried leaves no wait.
{ const { c, w } = started(); c.to(9000); w.retry(c.cx, () => w.done()); assert.deepEqual([w.phase, c.timers.size], [null, 0]); }

// Every mod that has the helper has its texts: Retry's too when it can read again.
const root = new URL("..", import.meta.url), json = (p) => JSON.parse(fs.readFileSync(new URL(p, root), "utf8"));
const mods = json("lib/manifest.json")["waiting.js"];
assert.ok(mods.length, "no mod listed");
for (const mod of mods) for (const lang of ["en", "fr"]) {
  const file = [`home/mods/${mod}/i18n/${lang}.json`, `home/${mod}/i18n/${lang}.json`].find((p) => fs.existsSync(new URL(p, root)));
  if (!file) continue; // an external mod, stored as a patch
  const strings = json(file);
  const again = /retry: [^,\n]*\(cx\) =>/.test(fs.readFileSync(new URL(`home/mods/${mod}/main.js`, root), "utf8"));
  assert.deepEqual([Boolean(strings["waiting.slow"]), Boolean(strings["waiting.retry"])], [true, again], file);
}
console.log("waiting state ok");
