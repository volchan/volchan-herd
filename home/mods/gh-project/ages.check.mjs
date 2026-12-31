// Self-check of the ages (thresholds, a date missing or odd): node mods/gh-project/ages.check.mjs
// @ts-nocheck: a Node script, while jsconfig.json describes the Herdr runtime (no assert types there)
import assert from "node:assert/strict";
import { ageOf, stamp } from "./ages.js";

const now = Date.parse("2026-12-30T12:00:00Z"), ago = (days) => new Date(now - days * 86400000).toISOString();
assert.deepEqual([4.9, 5, 6].map((d) => ageOf("progress", ago(d), now)), [null, 5, 6]);
assert.deepEqual([1.9, 2].map((d) => ageOf("blocked", ago(d), now)), [null, 2]);
assert.deepEqual([2.9, 3].map((d) => ageOf("accept", ago(d), now)), [null, 3]);
for (const kind of ["ready", "backlog", "done", undefined]) assert.equal(ageOf(kind, ago(30), now), null, `${kind}: no age`);
for (const since of [undefined, null, "", "soon", ago(-3)]) assert.equal(ageOf("blocked", since, now), null, `${since}: no age`);
// A private task: an id used twice or none can't be followed; a damaged or future date starts again.
const task = (id) => ({ id, state: "doing" }), groups = (...progress) => ({ answer: [], blocked: [], progress, ready: [] });
assert.deepEqual(stamp({}, groups(task("A1"), task("A1"), task("")), now), {});
assert.deepEqual(stamp({}, groups({ ...task("A1"), fix: "twice" }), now), {}, "its other line is finished");
const [key] = Object.keys(stamp({}, groups(task("A2")), now));
for (const was of [undefined, "x", ["doing", "soon"], ["doing", ago(-3)], ["review", ago(9)]]) assert.deepEqual(stamp({ [key]: was }, groups(task("A2")), now)[key], ["doing", ago(0)]);
assert.deepEqual(stamp({ [key]: ["doing", ago(9)] }, groups(task("A2")), now)[key], ["doing", ago(9)]);
console.log("ages check: ok");
