// Self-check of statusKinds, phaseOf and boardOf (status groups, the line over the list, what it counts and lists): node mods/gh-project/status.check.mjs
// @ts-nocheck: a Node script, while jsconfig.json describes the Herdr runtime (no fs, assert or URL types there)
import fs from "fs"; import assert from "assert";

const src = fs.readFileSync(new URL("./main.js", import.meta.url), "utf8");
let clock = null; // the time phaseOf reads, the real one without it
const pick = (re) => re.exec(src)[0];
const consts = ["DONE_RE", "BLOCKED_RE", "PROGRESS_RE", "READY_RE", "ACCEPT_RE", "BAR"].map((n) => pick(new RegExp(`const ${n} = .*;`))).join("\n");
const { statusKinds, phaseOf, boardOf } = new Function("tr", "Date", `${consts}
${pick(/function statusKinds[\s\S]*?\n}\n/)}
${pick(/const isDone = .*;/)}
${pick(/const shortDate = .*;/)}
${pick(/function phaseOf[\s\S]*?\n}\n/)}
${pick(/function boardOf[\s\S]*?\n}\n/)}
return { statusKinds, phaseOf, boardOf };`)((k, v) => (k === "date.months" ? "Jan,Feb,Mar,Apr,May,Jun,Jul,Aug,Sep,Oct,Nov,Dec" : `${k} ${JSON.stringify(v ?? {})}`), class extends Date { static now() { return clock ?? super.now(); } });

const S = (name, color = "GRAY") => ({ name, color });
assert.deepEqual(statusKinds([S("Backlog"), S("Ready", "BLUE"), S("In progress", "YELLOW"), S("In review"), S("Blocked", "RED"), S("Done", "GREEN")]),
  { Backlog: "backlog", Ready: "ready", "In progress": "progress", "In review": "progress", Blocked: "blocked", Done: "done" });
// No "Done": the last non-blocked option is done; French names.
assert.deepEqual(statusKinds([S("À faire"), S("En cours"), S("Livré"), S("Bloqué")]),
  { "À faire": "ready", "En cours": "progress", "Livré": "done", "Bloqué": "blocked" });
// No progress option: blue ones before done are ready, the rest backlog.
assert.deepEqual(statusKinds([S("Idea"), S("Next", "BLUE"), S("Shipped")]), { Idea: "backlog", Next: "ready", Shipped: "done" });
assert.deepEqual(statusKinds([]), {});
// A status to accept by its name, in either language, whatever its color; "Accepted" is not one. As the last one it is not
// taken for "done", nor is the one before it.
for (const name of ["To accept", "À valider", "à accepter", "A valider", "🧪 Recette", "UAT"]) assert.equal(statusKinds([S("Ready", "BLUE"), S(name, "YELLOW"), S("Done")])[name], "accept", name);
for (const name of ["Accepted", "Accepté", "Recette OK", "Validé"]) assert.notEqual(statusKinds([S("Ready", "BLUE"), S(name), S("Done")])[name], "accept", name);
assert.deepEqual(statusKinds([S("Ready", "BLUE"), S("Doing", "YELLOW"), S("UAT", "RED")]), { Ready: "ready", Doing: "progress", UAT: "accept" });
assert.equal(statusKinds([S("UAT", "YELLOW"), S("Ready", "BLUE"), S("Doing", "YELLOW"), S("Done")]).Ready, "ready", "wherever it is");

const kinds = { Todo: "ready", Done: "done" };
const it = (phase, status, extra = {}) => ({ phase, status, state: "OPEN", phaseId: null, ...extra });
const select = { phase: { kind: "select", field: "Phase", options: ["1", "2", "3"] } };
// The first value with open items; closed issues count as done.
assert.deepEqual(phaseOf(select, kinds, [it("1", "Done"), it("2", "Todo"), it("2", "Todo", { state: "CLOSED" }), it("3", "Todo")]),
  { title: "Phase 2", sub: 'phase.of {"n":2,"total":3}', done: 1, total: 2 });
assert.equal(phaseOf(select, kinds, [it("1", "Done")]), null, "everything done: no phase line");
assert.equal(phaseOf({ phase: null }, kinds, []), null);

const day = 86400000, start = new Date(Date.now() - 2 * day).toISOString().slice(0, 10);
const iter = { phase: { kind: "iteration", field: "Sprint", iterations: [{ id: "old", title: "S1", startDate: "2020-01-01", duration: 14 }, { id: "cur", title: "S2", startDate: start, duration: 14 }] } };
const line = phaseOf(iter, kinds, [it(null, "Done", { phaseId: "cur" }), it(null, "Todo", { phaseId: "cur" }), it(null, "Todo", { phaseId: "old" })]);
assert.equal(line.title, "S2");
assert.deepEqual([line.done, line.total], [1, 2]);
assert.ok(line.left >= 11 && line.left <= 13, `days left: ${line.left}`);
assert.equal(phaseOf({ phase: { ...iter.phase, iterations: [iter.phase.iterations[0]] } }, kinds, []), null, "no current iteration");
assert.equal(line.sprint, "cur");
// A sprint starts and ends at midnight here, wherever that is and with a day of 23 or 25 hours in it; its last day counts.
for (const TZ of ["Pacific/Auckland", "Europe/Paris", "UTC", "America/Los_Angeles"]) {
  process.env.TZ = TZ;
  const at = (...local) => { clock = new Date(...local).getTime(); const l = phaseOf({ phase: { ...iter.phase, iterations: [
    { id: "a", title: "A", startDate: "2026-03-23", duration: 14 }, { id: "b", title: "B", startDate: "2026-10-19", duration: 14 }] } }, kinds, []); return l && [l.title, l.left, l.sub]; };
  const a = "23 Mar → 5 Apr", b = "19 Oct → 1 Nov";
  assert.deepEqual([at(2026, 2, 22, 23, 59), at(2026, 2, 23), at(2026, 3, 5, 23, 59), at(2026, 3, 6)], [null, ["A", 14, a], ["A", 1, a], null], TZ);
  assert.deepEqual([at(2026, 9, 18, 23, 59), at(2026, 9, 19), at(2026, 10, 1, 23, 59), at(2026, 10, 2)], [null, ["B", 14, b], ["B", 1, b], null], TZ);
}
clock = null;

// Added after the sprint's first day: not on it, not before, not without a date; on the day it starts, none yet.
const on = (days, hour) => { const d = new Date(); d.setDate(d.getDate() + days); d.setHours(hour, 0, 0, 0); return d.toISOString(); };
const entered = (first, ...added) => phaseOf({ phase: { ...iter.phase, iterations: [{ id: "c", title: "C", startDate: on(first, 12).slice(0, 10), duration: 14 }] } }, kinds,
  [...added.map((at) => it(null, "Todo", { phaseId: "c", added: at })), it(null, "Todo", { phaseId: "next", added: on(0, 9) })]).added.map((x) => x.added);
assert.deepEqual(entered(-2, on(-5, 12), on(-2, 23), on(-1, 0), on(0, 9), null, "soon"), [on(-1, 0), on(0, 9)]);
assert.deepEqual(entered(0, on(0, 9), on(-1, 12)), []);

// The bar counts the sprint; blocked and in progress are listed wherever they are, ready ones of the sprint only.
const all = { Idea: "backlog", Todo: "ready", Doing: "progress", Stuck: "blocked", Done: "done" };
const board = ["Done", "Doing", "Stuck", "Todo", "Idea"].map((s) => it(null, s, { phaseId: "cur" }))
  .concat(["Done", "Doing", "Stuck", "Todo", "Todo", null].map((s) => it(null, s)));
board.push(it(null, "Doing", { phaseId: "cur", state: "CLOSED" }), it(null, "Todo", { phaseId: "next" }));
const n = (b) => Object.fromEntries(Object.entries(b.groups).map(([g, of]) => [g, of.length]));
const sprint = boardOf(all, board, "cur");
assert.deepEqual(sprint.bar, [["done", 2], ["accept", 0], ["progress", 1], ["blocked", 1], ["ready", 1], ["backlog", 1]]);
assert.deepEqual([n(sprint), sprint.readyOut], [{ accept: 0, blocked: 2, progress: 2, ready: 1 }, 3]);
// Without a sprint (no iteration, a milestone), the whole board.
const whole = boardOf(all, board);
assert.deepEqual(whole.bar, [["done", 3], ["accept", 0], ["progress", 2], ["blocked", 2], ["ready", 4], ["backlog", 2]]);
assert.deepEqual([n(whole), whole.readyOut], [{ accept: 0, blocked: 2, progress: 2, ready: 4 }, 0]);
// To accept: counted apart, listed wherever it is, a merged one too; the sprint's own count says the same.
const uat = boardOf({ ...all, UAT: "accept" }, [it(null, "UAT", { phaseId: "cur" }), it(null, "UAT", { state: "MERGED" })], "cur");
assert.deepEqual([uat.bar[0], uat.bar[1], uat.groups.accept.length], [["done", 0], ["accept", 1], 2]);
const waiting = phaseOf(iter, { ...kinds, UAT: "accept" }, [it(null, "UAT", { phaseId: "cur", state: "MERGED" }), it(null, "Done", { phaseId: "cur" })]);
assert.deepEqual([waiting.done, waiting.total], [1, 2]);
console.log("status check: ok");
