// Self-check of the list's pure logic (relative times, pr-status's error codes, review order, the views, the saved choices, merge mode and blockers, waking the Projet block): node mods/pull-requests/pr.check.mjs
// @ts-nocheck: a Node script (fs, assert, import.meta.url), not Herdr runtime code: the mod's jsconfig has no Node types.
import fs from "fs"; import assert from "assert";

const src = fs.readFileSync(new URL("./main.js", import.meta.url), "utf8");
const tr = (key, args) => (args ? `${key} ${JSON.stringify(args)}` : key);
const pull = (re, name, deps = {}) => new Function(...Object.keys(deps), `${re.exec(src)[0]}; return ${name};`)(...Object.values(deps));
// A method as a function of `self` (its `this`).
const method = (name, deps = {}) => {
  const m = new RegExp(`\\n  ${name}\\(([^)]*)\\) \\{([\\s\\S]*?)\\n  \\}\\n`).exec(src);
  const fn = new Function(...Object.keys(deps), `return function (${m[1]}) {${m[2]}\n};`)(...Object.values(deps));
  return (self, ...args) => fn.call(self, ...args);
};

// Links from outside (checks, project items, container ports; the same open-url.js in every mod): https or a local port, nothing else.
const safeUrl = new Function(`${/const safeUrl = .*;/.exec(fs.readFileSync(new URL("./open-url.js", import.meta.url), "utf8"))[0]} return safeUrl;`)();
for (const u of ["https://ci.example/1", "http://localhost:8080", "http://127.0.0.1:3000/x"]) assert.equal(safeUrl(u), true, u);
for (const u of ["http://ci.example/1", "http://localhost.evil.example:80/", "http://localhost:1.evil.example/", "http://localhost:80@evil.example/", "file:///etc/passwd", "vscode://x", "javascript:alert(1)", "C:\\Users\\x\\a.exe", "", null]) assert.equal(safeUrl(u), false, String(u));
const ago = pull(/function ago[\s\S]*?\n}\n/, "ago", { tr });
const now = Date.now();
assert.equal(ago(now - 20000), "time.now");
assert.equal(ago(now - 5 * 60000), 'time.min {"n":5}');
assert.equal(ago(now - 47 * 3600000), 'time.h {"n":47}', "hours up to two days");
assert.equal(ago(now - 49 * 3600000), 'time.d {"n":2}');

const errText = pull(/const errText = .*;/, "errText", { tr });
assert.equal(errText("@noRepo"), 'error.noRepo {"arg":""}');
assert.equal(errText("@ghMissing gh 2.40"), 'error.ghMissing {"arg":"gh 2.40"}', "an @code's argument");
assert.equal(errText("HTTP 502 from gh"), "HTTP 502 from gh", "other text as it is");

const wasCut = pull(/const wasCut = .*;/, "wasCut");
for (const e of ["@noAnswer", "@timeout gh", "@timeout az"]) assert.equal(wasCut(e), true, `${e}: the action may have gone through`);
for (const e of ["@offline gh", "@changed", "HTTP 502 from gh", "", null, undefined]) assert.equal(wasCut(e), false, String(e));

const REVIEW_ORDER = pull(/const REVIEW_ORDER =.*;/, "REVIEW_ORDER");
const reviewRank = pull(/const reviewRank = .*;/, "reviewRank", { REVIEW_ORDER });
const order = [{ id: 1, mine_state: "approved" }, { id: 2, mine_state: "pending" }, { id: 3, mine_state: "approved", rerequested: true }, { id: 4, mine_state: "rejected" }, { id: 5 }, { id: 6, mine_state: "waiting" }];
assert.deepEqual([...order].sort((a, b) => reviewRank(a) - reviewRank(b) || b.id - a.id).map((p) => p.id), [3, 2, 6, 4, 1, 5], "re-requested first, then still to vote");

// The choices are written outside the mod's folder (a write there reloads the mod), the old file still read.
let saved;
const setScope = method("setScope");
const view = { scope: { w2: "all" }, context: () => ({ space: "w1" }), saveConfig: (_cx, change) => { saved = change; } };
setScope(view, { notify() {} }, false);
assert.deepEqual([view.scope, saved], [{ w2: "all", w1: "assigned" }, { scope: { w1: "assigned" } }]);
const CONFIG_PATH = pull(/const CONFIG_PATH = .*;/, "CONFIG_PATH", { appHome: () => "/app" });
assert.equal(CONFIG_PATH(), "/app/data/pull-requests/config.json");
const files = { "/app/mods/pull-requests/config.json": '{"merge":"merge","scope":{"w1":"all"}}' };
const readTextFile = async (p) => files[p] ?? null;
const readConfig = pull(/const readConfig = .*;/, "readConfig", { readTextFile, appHome: () => "/app" });
assert.equal((await readConfig(null)).merge, "merge", "the earlier file");
const writeTextFile = async (p, text, expected) => { if ((files[p] ?? null) !== expected) throw new Error("stale"); files[p] = text; };
const ran = [], win = { platform: "macos" };
const saveConfig = method("saveConfig", { readTextFile, writeTextFile, readConfig, CONFIG_PATH, appHome: () => "/app", window: () => win, exec: async (...a) => { ran.push(a.slice(0, 2)); } });
const jobs = [], cx = { spawn: (f) => jobs.push(f()) };
saveConfig({ defaultMerge: "squash", scope: {} }, cx, { scope: { w2: "assigned" } });
saveConfig({ defaultMerge: "squash", scope: {} }, cx, { scope: { w3: "all" } });
await Promise.all(jobs);
assert.deepEqual(JSON.parse(files[CONFIG_PATH()]), { merge: "merge", scope: { w1: "all", w2: "assigned", w3: "all" } }, "two writes at once and the earlier file, all kept");
assert.deepEqual(ran.splice(0), [["chmod", ["go=", "/app/data/pull-requests", CONFIG_PATH()]]], "made here: its owner's only, the folder too; written over: it keeps its mode");
assert.equal((await readConfig(files[CONFIG_PATH()])).scope.w3, "all", "the new file first");
for (const damaged of ["{", "null", ""]) {
  files[CONFIG_PATH()] = damaged;
  saveConfig({ defaultMerge: "squash", scope: { w1: "all" } }, cx, { scope: { w2: "all" } });
  await Promise.all(jobs);
  assert.deepEqual(JSON.parse(files[CONFIG_PATH()]), { merge: "squash", scope: { w1: "all", w2: "all" } }, `a damaged file is written again: ${damaged}`);
}
delete files[CONFIG_PATH()];
win.platform = "windows";
saveConfig({ defaultMerge: "squash", scope: {} }, cx, { merge: "merge" });
await Promise.all(jobs);
assert.deepEqual([ran, Boolean(files[CONFIG_PATH()])], [[], true], "Windows runs no chmod");

// Every PR by default to who owns or administers the repository; a choice made for a space wins, both ways.
const everyone = method("everyone");
assert.equal(everyone({ scope: {}, data: { owned: true } }, { space: "w1" }), true);
assert.equal(everyone({ scope: {}, data: { owned: false } }, { space: "w1" }), false);
assert.equal(everyone({ scope: {}, data: null }, { space: "w1" }), false, "not read yet");
assert.equal(everyone({ scope: { w1: "assigned" }, data: { owned: true } }, { space: "w1" }), false);
assert.equal(everyone({ scope: { w1: "all" }, data: {} }, { space: "w1" }), true);

// Assigned to the person or waiting for their review: first, then the others, each group in the same order.
const forMe = pull(/const forMe = .*;/, "forMe");
const byUrgency = pull(/const byUrgency = .*;/, "byUrgency", { forMe, reviewRank });
const mixed = [{ id: 9, mine_state: "pending" }, { id: 2, mine_state: "approved", assigned: true }, { id: 3, mine_state: "pending", requested: true },
  { id: 4, mine_state: "pending" }, { id: 5, mine_state: "waiting", rerequested: true }, { id: 6, mine_state: "rejected" }];
assert.deepEqual([...mixed].sort(byUrgency).map((p) => p.id), [5, 3, 2, 9, 4, 6]);
assert.ok(src.includes("[...review].sort(byUrgency)"), "the list is sorted so");
// The Assigned view: the first group alone, a PR the person is only an assignee of included.
const shownIn = (all) => pull(/const review = all .*;/, "review", { all, d: { review: mixed }, forMe }).map((p) => p.id);
assert.deepEqual([shownIn(false), shownIn(true).length], [[2, 3, 5], 6]);

// Another space than the list's is always read again, even one that render had asked for before.
const asks = (self, now) => { let n = 0; new Function("now", "stuck", "cx", /if \(now !== this\.key.*\n/.exec(src)[0]).call({ ...self, load: () => n++ }, now, false, {}); return n; };
assert.deepEqual([asks({ key: "B", scheduled: "A" }, "A"), asks({ key: "A" }, "A")], [1, 0]);

const mergeBlocker = method("mergeBlocker", { tr });
assert.equal(mergeBlocker({}, { ci: "failed", review: "approved" }), "block.ciFailed");
assert.equal(mergeBlocker({}, { ci: "queued", review: "approved" }), "block.ciQueued");
assert.equal(mergeBlocker({}, { ci: "passed", review: "waiting" }), "block.notApproved");
assert.equal(mergeBlocker({}, { ci: "none", review: "none" }), null, "no CI, no required review: mergeable");
assert.equal(mergeBlocker({}, { ci: "passed", review: "approved" }), null);

const mergeOf = method("mergeOf");
const self = { mergeChoice: {}, defaultMerge: "squash" };
assert.equal(mergeOf(self, { id: 7, merges: ["merge", "squash"] }), "squash", "the default when the repo allows it");
assert.equal(mergeOf(self, { id: 7, merges: ["merge", "rebase"] }), "merge", "else the repo's first");
self.mergeChoice[7] = "rebase";
assert.equal(mergeOf(self, { id: 7, merges: ["merge", "rebase"] }), "rebase", "the card's pick first");
assert.equal(mergeOf(self, { id: 8 }), undefined);
console.log("pr check: ok");

// Waking the hidden Projet block: known repo at once; else GitHub is asked, throttled, github.com only, window shown.
const CHECK_MS = 5 * 60000;
const wakeStep = pull(/function wakeStep[\s\S]*?\n}\n/, "wakeStep", { CHECK_MS, GITHUB: pull(/const GITHUB = .*;/, "GITHUB") });
const hidden = { id: "gh-project", hidden: true }, repo = "git@github.com:acme/app.git";
assert.equal(wakeStep(hidden, false, repo, undefined, now, true), "check");
for (const u of ["https://github.com/acme/app", "ssh://git@github.com/acme/app.git"]) assert.equal(wakeStep(hidden, false, u, undefined, now, true), "check", u);
assert.equal(wakeStep(hidden, false, "https://dev.azure.com/acme/app/_git/app", undefined, now, true), null, "github.com only");
assert.equal(wakeStep(hidden, false, repo, now - CHECK_MS + 1000, now, true), null, "asked a moment ago");
assert.equal(wakeStep(hidden, false, repo, now - CHECK_MS, now, true), "check");
assert.equal(wakeStep(hidden, false, repo, undefined, now, false), null, "window hidden: no question");
assert.equal(wakeStep(hidden, true, repo, now, now, true), "show", "known: no question");
assert.equal(wakeStep({ id: "gh-project" }, false, repo, undefined, now, true), null, "shown already");
assert.equal(wakeStep(undefined, true, repo, undefined, now, true), null, "not in the layout");

// Asked for real: shown only when GitHub says yes and the terminal is still in that folder; a failure shows nothing.
const wake = async (stdout, { current = true, known = {}, backlog = false, nodes = [hidden, hidden] } = {}) => {
  const shown = [], calls = [];
  let node;
  const wakeProject = pull(/async function wakeProject[\s\S]*?\n}\n/, "wakeProject", {
    projectSeen: false, wakeStep, hasBacklog: async () => backlog, asked: new Map(), find: (n) => n, layout: () => node, appHome: () => "/app", window: () => ({ visible: true }),
    readTextFile: async () => JSON.stringify({ known }), run: (...a) => shown.push(a), py: async (...a) => { calls.push(a); return { stdout }; } });
  for (node of nodes) await wakeProject(repo, {}, () => current).catch(() => {});
  return [shown.length, calls.length];
};
assert.deepEqual(await wake('{"has":true}'), [1, 1], "asked once for two refreshes");
assert.deepEqual(await wake('{"has":true}', { current: false }), [0, 1], "late answer: another repository or machine");
for (const out of ['{"has":false}', '{"error":"rate limit"}', ""]) assert.deepEqual(await wake(out), [0, 1], out);
assert.deepEqual(await wake("", { known: { [repo]: true }, current: false }), [0, 0], "known, but no longer there");
assert.deepEqual(await wake('{"has":false}', { backlog: true }), [1, 0], "a private backlog never shown: no question to GitHub, and not shown again once hidden by hand");
assert.deepEqual(await wake('{"has":true}', { known: { [repo]: true }, nodes: [{ id: "gh-project" }, hidden] }), [0, 0], "hidden by hand after it was on screen: stays so");
assert.deepEqual(await wake('{"has":true}', { nodes: [undefined, hidden] }), [1, 1], "added to the layout later");

// A backlog counts in the working tree or in the main clone.
const has = (paths) => pull(/async function hasBacklog[\s\S]*?\n}\n/, "hasBacklog", {
  exec: async () => ({ stdout: "/w/tree\n/w/main/.git\n" }), readTextFile: async (p) => (paths.includes(p) ? "" : null) })({ folder: "/w/tree", machine: null });
assert.equal(await has(["/w/tree/.claude/backlog.md"]), true, "an empty file too");
assert.equal(await has(["/w/main/.claude/backlog.md"]), true);
assert.equal(await has([]), false);
