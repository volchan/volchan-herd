// Self-check of the ages (thresholds, a date missing or odd): node mods/gh-project/ages.check.mjs
// @ts-nocheck: a Node script, while jsconfig.json describes the Herdr runtime (no assert types there)
import assert from "node:assert/strict";
import { ageOf } from "./ages.js";

const now = Date.parse("2026-12-30T12:00:00Z"), ago = (days) => new Date(now - days * 86400000).toISOString();
assert.deepEqual([4.9, 5, 6].map((d) => ageOf("progress", ago(d), now)), [null, 5, 6]);
assert.deepEqual([1.9, 2].map((d) => ageOf("blocked", ago(d), now)), [null, 2]);
for (const kind of ["ready", "backlog", "done", undefined]) assert.equal(ageOf(kind, ago(30), now), null, `${kind}: no age`);
for (const since of [undefined, null, "", "soon", ago(-3)]) assert.equal(ageOf("blocked", since, now), null, `${since}: no age`);
console.log("ages check: ok");
