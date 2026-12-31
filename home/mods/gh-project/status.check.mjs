// Self-check of statusKinds, phaseOf and boardOf (status groups, the line over the list, what it counts and lists): node mods/gh-project/status.check.mjs
// @ts-nocheck: a Node script, while jsconfig.json describes the Herdr runtime (no fs, assert or URL types there)
import fs from "fs"; import assert from "assert";

const src = fs.readFileSync(new URL("./main.js", import.meta.url), "utf8");
const pick = (re) => re.exec(src)[0];
const consts = ["DONE_RE", "BLOCKED_RE", "PROGRESS_RE", "READY_RE", "BAR"].map((n) => pick(new RegExp(`const ${n} = .*;`))).join("\n");
const { statusKinds, phaseOf, boardOf } = new Function("tr", "lang", `${consts}
${pick(/function statusKinds[\s\S]*?\n}\n/)}
${pick(/const isDone = .*;/)}
${pick(/const shortDate = .*;/)}
${pick(/function phaseOf[\s\S]*?\n}\n/)}
${pick(/function boardOf[\s\S]*?\n}\n/)}
return { statusKinds, phaseOf, boardOf };`)((k, v) => `${k} ${JSON.stringify(v ?? {})}`, () => "en");

const S = (name, color = "GRAY") => ({ name, color });
assert.deepEqual(statusKinds([S("Backlog"), S("Ready", "BLUE"), S("In progress", "YELLOW"), S("In review"), S("Blocked", "RED"), S("Done", "GREEN")]),
  { Backlog: "backlog", Ready: "ready", "In progress": "progress", "In review": "progress", Blocked: "blocked", Done: "done" });
// No "Done": the last non-blocked option is done; French names.
assert.deepEqual(statusKinds([S("À faire"), S("En cours"), S("Livré"), S("Bloqué")]),
  { "À faire": "ready", "En cours": "progress", "Livré": "done", "Bloqué": "blocked" });
// No progress option: blue ones before done are ready, the rest backlog.
assert.deepEqual(statusKinds([S("Idea"), S("Next", "BLUE"), S("Shipped")]), { Idea: "backlog", Next: "ready", Shipped: "done" });
assert.deepEqual(statusKinds([]), {});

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

// The bar counts the sprint; blocked and in progress are listed wherever they are, ready ones of the sprint only.
const all = { Idea: "backlog", Todo: "ready", Doing: "progress", Stuck: "blocked", Done: "done" };
const board = ["Done", "Doing", "Stuck", "Todo", "Idea"].map((s) => it(null, s, { phaseId: "cur" }))
  .concat(["Done", "Doing", "Stuck", "Todo", "Todo", null].map((s) => it(null, s)));
const n = (b) => Object.fromEntries(Object.entries(b.groups).map(([g, of]) => [g, of.length]));
const sprint = boardOf(all, board, "cur");
assert.deepEqual(sprint.bar, [["done", 1], ["progress", 1], ["blocked", 1], ["ready", 1], ["backlog", 1]]);
assert.deepEqual([n(sprint), sprint.readyOut], [{ blocked: 2, progress: 2, ready: 1 }, 2]);
// Without a sprint (no iteration, a milestone), the whole board.
const whole = boardOf(all, board);
assert.deepEqual(whole.bar, [["done", 2], ["progress", 2], ["blocked", 2], ["ready", 3], ["backlog", 2]]);
assert.deepEqual([n(whole), whole.readyOut], [{ blocked: 2, progress: 2, ready: 3 }, 0]);
console.log("status check: ok");
