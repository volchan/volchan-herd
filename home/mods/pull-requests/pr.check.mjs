// Self-check of the list's pure logic (relative times, pr-status's error codes, review order, the views, the saved choices, merge mode and blockers, waking the Projet block): node mods/pull-requests/pr.check.mjs
// @ts-nocheck: a Node script (fs, assert, import.meta.url), not Herdr runtime code: the mod's jsconfig has no Node types.
import fs from "fs"; import assert from "assert";

const src = fs.readFileSync(new URL("./main.js", import.meta.url), "utf8");
const Waiting = new Function(`${fs.readFileSync(new URL("./waiting.js", import.meta.url), "utf8").replace(/^import .*$/gm, "").replace(/^export /gm, "")} return Waiting;`)();
const noWait = { start() {}, done() {} };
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
const whenFree = new Function(`${fs.readFileSync(new URL("./busy.js", import.meta.url), "utf8").replace(/^export /gm, "")} return whenFree;`)();
const FULL = "`herdr.exec`: 16 execs are running already", nap = { sleep: async () => {} };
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

// A choice is saved over what the file holds: another window's stay.
let saved;
const setScope = method("setScope");
const view = { scope: { w2: "all" }, context: () => ({ space: "w1" }), saveConfig: (_cx, change) => { saved = change; } };
setScope(view, { notify() {} }, false);
assert.deepEqual([view.scope, saved], [{ w2: "all", w1: "assigned" }, { scope: { w1: "assigned" } }]);
let written;
const saveConfig = method("saveConfig", { saveChoices: async (mod, merge) => { written = [mod, merge({ merge: "merge", scope: { w1: "all" } })]; } });
saveConfig({ defaultMerge: "squash", scope: { w3: "all" } }, { spawn: (f) => f() }, { scope: { w2: "assigned" } });
assert.deepEqual(written, ["pull-requests", { merge: "merge", scope: { w3: "all", w1: "all", w2: "assigned" } }]);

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
// Without a folder, load() answers before it returns (a task runs at once up to its first await): render() draws the answer,
// never "Loading…", and no redraw is asked for, which Herdr refuses inside render.
const folderless = { wait: noWait, context: () => null, keyOf: () => "", key: null, seq: 0, memory: new Map() };
let redraws = 0;
method("load", { failText: (e) => e.message })(folderless, { spawn: (f) => f({ sleep: async () => {}, notify: () => { redraws++; } }) }, false);
assert.deepEqual([folderless.error, folderless.loading, redraws], ["@noFolder", false, 0]);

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
    projectSeen: false, wakeStep, whenFree, hasBacklog: async () => backlog, asked: new Map(), empty: new Map(), CHECK_MS, find: (n) => n, layout: () => node, appHome: () => "/app", window: () => ({ visible: true }),
    loadChoices: async () => ({ known }), run: (...a) => shown.push(a), py: async (...a) => { calls.push(a); return { stdout }; } });
  for (node of nodes) await wakeProject(repo, {}, () => current, nap).catch(() => {});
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
assert.equal(await has(["/w/tree/backlog.md"]), false, "in a repository, .claude/backlog.md alone");

// A folder without git: its two files, no question to git; one that can't be read is there, to say so.
const bare = (read, outside = true) => pull(/async function hasBacklog[\s\S]*?\n}\n/, "hasBacklog", { exec: async () => assert.fail("git asked"), readTextFile: read, outsideGit: async () => outside })({ folder: "/w/tree", machine: "build-box" }, true);
for (const f of ["/w/tree/.claude/backlog.md", "/w/tree/backlog.md"]) assert.equal(await bare(async (p, o) => (p === f && o.on === "build-box" ? "" : null)), true, f);
assert.equal(await bare(async () => null), false);
assert.equal(await bare(async () => assert.fail("read"), false), false, "a repository git refuses");
assert.equal(await bare(async () => { throw new Error("Permission denied (os error 13)"); }), true);
await assert.rejects(bare(async () => { throw new Error("unknown machine"); }));

// The Projet block is woken for it, without GitHub; a folder with neither file is looked at again every 5 minutes only.
{
  let clock = 1e12, there = false, looks = 0, shows = 0;
  const wakeProject = pull(/async function wakeProject[\s\S]*?\n}\n/, "wakeProject", {
    projectSeen: false, wakeStep, whenFree, hasBacklog: async (_w, isBare) => { assert.equal(isBare, true); looks++; return there; }, asked: new Map(), empty: new Map(), CHECK_MS,
    find: (n) => n, layout: () => hidden, appHome: () => "/app", window: () => ({ visible: true }), loadChoices: async () => ({}), run: () => shows++, py: async () => assert.fail("GitHub asked"), Date: { now: () => clock } });
  const go = (current = true) => wakeProject(null, { folder: "/w/notes", machine: "build-box" }, () => current, nap);
  await go(); clock += 60000; await go(); assert.deepEqual([looks, shows], [1, 0]);
  there = Promise.reject(new Error("unknown machine")); clock += CHECK_MS; await go(); assert.deepEqual([looks, shows], [2, 0]);
  there = Promise.reject(new Error(FULL)); clock += 60000; await go(); assert.deepEqual([looks, shows], [8, 0], "a full machine: asked again for a moment");
  clock += 60000; await go(false); assert.deepEqual([looks, shows], [9, 0], "no try for a folder left");
  there = true; clock += 60000; await go(); assert.deepEqual([looks, shows], [10, 1], "no answer: looked at again at the next load");
}

// A list load wakes it when git says "not a repository" or can't start, not for a repository without origin or a machine away.
const noGit = (e) => /cannot start git:/.test(e.message);
for (const [said, want] of [[{ code: 128 }, [null]], ["`herdr.exec`: cannot start git: No such file or directory (os error 2)", [null]], [{ code: 2 }, []], ["unknown machine", []]]) {
  const woken = [];
  const load = method("load", { whenFree, accountOf: async () => null, exec: async () => { if (typeof said === "string") throw new Error(said); return said; }, wakeProject: async (url) => { woken.push(url); }, noGit, failText: String, py: async () => assert.fail(), appHome: () => "/app" });
  let done;
  load({ wait: noWait, context: () => ({ folder: "/w/notes", machine: null }), keyOf: () => "k", seq: 0, memory: new Map() }, { spawn: (f) => { done = f({ ...nap, notify() {} }); }, notify() {} }, false);
  await done;
  assert.deepEqual(woken, want, JSON.stringify(said));
}

// A full machine: the list stays until it answers, or until the last try; another folder meanwhile keeps its own list.
{
  let refusals = 2, asked = 0, where = { folder: "/w/app", machine: "build-box" }, moved = false;
  const during = [], jobs = [];
  const load = method("load", { whenFree, accountOf: async () => "me", recall: () => null, remember: () => {}, exec: async (_c, _a, { on }) => { if (!on) return { code: 0, stdout: "other" }; asked++; if (refusals-- > 0) throw new Error(FULL); return { code: 0, stdout: "app" }; },
    wakeProject: async () => {}, noGit, failText: (e) => e.message, py: async (_s, [url]) => ({ stdout: JSON.stringify({ mine: [url], review: [] }) }), appHome: () => "/app" });
  const list = { wait: noWait, context: () => where, keyOf: (c) => c.folder, seq: 0, key: "/w/app", remote: "app", memory: new Map(), data: { mine: ["before"] }, error: null };
  const cx = { spawn: (f) => { jobs.push(f(cx)); }, notify() {}, sleep: async () => { during.push([list.data.mine[0], list.error, list.loading]); } };
  const settle = async () => { while (jobs.length) await jobs.shift(); };
  load(list, cx, true); await settle(); assert.deepEqual([asked, list.data.mine, list.error], [3, ["app"], null]);
  assert.deepEqual(during, [["before", null, true], ["before", null, true]]);
  refusals = 99; asked = 0; load(list, cx, true); await settle(); assert.deepEqual([asked, list.data.mine, list.error], [6, ["app"], FULL]);
  asked = 0; cx.sleep = async () => { if (!moved) { moved = true; where = { folder: "/w/other", machine: null }; load(list, cx, false); } };
  load(list, cx, true); await settle(); assert.deepEqual([asked, list.data.mine, list.error, list.loading], [1, ["other"], null, false]);
}
console.log("pr check, full machine: ok");

// Coming back to a folder, what was read there shows before GitHub answers: never another repository's, machine's or
// account's, and nothing can be done on it until GitHub has answered for it.
{
  const KEPT = 24, recall = pull(/function recall[\s\S]*?\n}\n/, "recall"), remember = pull(/function remember[\s\S]*?\n}\n/, "remember", { KEPT });
  let where = { folder: "/w/app", machine: null }, account = "me", remote = "app", answer, lookup = null;
  const jobs = [], cx = { spawn: (f) => { jobs.push(f(cx)); }, notify() {}, sleep: async () => {} };
  const load = method("load", { whenFree, recall, remember, accountOf: () => lookup ?? Promise.resolve(account), wakeProject: async () => {}, noGit: () => false, failText: (e) => e.message, appHome: () => "/app",
    exec: async () => ({ code: 0, stdout: remote }), py: () => new Promise((r) => { answer = (error) => r({ stdout: JSON.stringify(error ? { error, mine: [], review: [] } : { mine: [`${where.machine}:${remote}`], review: [] }) }); }) });
  const view = { wait: noWait, context: () => where, keyOf: (c) => `${c.machine}|${c.folder}`, seq: 0, key: null, data: null, memory: new Map() };
  const go = async (to = {}) => { where = { folder: "/w/app", machine: null, ...to }; answer = null; load(view, cx, false); await new Promise((r) => setImmediate(r)); };
  const read = async (error) => { answer(error); await Promise.all(jobs.splice(0)); };
  const other = async () => { remote = "other"; await go({ folder: "/w/other" }); assert.ok(!view.data || view.data.mine[0] === "null:other"); await read(); remote = "app"; };
  await go(); await read(); const at = view.loadedAt;
  await other(); await go();
  assert.deepEqual([view.data?.mine, view.loadedAt, view.kept, view.loading], [["null:app"], at, true, true], "list and time at once");
  await read("@offline gh"); assert.deepEqual([view.data.mine, view.kept, view.error], [["null:app"], true, "@offline gh"], "a failed reading keeps it, still held");
  load(view, cx, true); await new Promise((r) => setImmediate(r)); await read(); assert.equal(view.kept, false, "answered");
  for (const [change, why] of [[() => { account = "someone"; }, "another account"], [() => { account = null; }, "signed out"], [() => { remote = "new"; }, "another remote"]]) {
    await other(); await go(); await read(); await other(); change(); await go(); assert.equal(view.data, null, why); await read(); account = "me"; remote = "app";
  }
  account = null; await other(); await go(); await read(); await other(); await go(); assert.equal(view.data, null, "read by nobody known"); await read(); account = "me";
  await other(); await go(); await read(); await other(); await go({ machine: "build-box" }); assert.equal(view.data, null, "same path, another machine"); await read();
  await other(); await go(); await read(); await other(); await go(); await read("@ghAuth"); assert.deepEqual([view.data, view.memory.has("|/w/app")], [null, false], "signed out on the way");
  // On the spot, at a timed refresh: another remote or account clears the list before the answer, and a failure doesn't bring it back.
  for (const [change, why] of [[() => { account = "someone"; }, "another account"], [() => { remote = "new"; }, "another remote"]]) {
    await other(); await go(); await read(); assert.ok(view.data); change(); load(view, cx, true); await new Promise((r) => setImmediate(r));
    assert.equal(view.data, null, `${why}, same folder`); await read("@offline gh"); assert.equal(view.data, null, why); account = "me"; remote = "app";
  }
  // Left while the account is looked up: the list of the place left doesn't come back on the next one's screen.
  await other(); await go(); await read(); await other(); let told; lookup = new Promise((r) => { told = r; }); await go(); lookup = null;
  await go({ folder: "/w/second" }); told("me"); await new Promise((r) => setImmediate(r)); assert.equal(view.data, null, "two changes in a row"); jobs.length = 0;
  await go({ folder: "/w/third" }); const late = answer; await go({ folder: "/w/fourth" }); late(); await new Promise((r) => setImmediate(r));
  assert.equal(view.data, null, "an answer for a space left");
  jobs.length = 0; // the answers never given
  for (let i = 0; i < 30; i++) remember(view.memory, `s${i}`, { url: "u", account: "me" });
  assert.deepEqual([view.memory.size, view.memory.has("s5"), view.memory.has("s6")], [24, false, true], "24 places at most");

  const held = method("held", { tr });
  assert.deepEqual([held({ kept: true }), held({ kept: false })], ["block.notRead", null]);
  method("act")({ kept: true, data: {} }, { spawn: () => assert.fail("acted"), notify: () => assert.fail() }, { id: 1 }, "complete");
  for (const action of ["approve", "reject", "reset", "autoAction"]) assert.match(src, new RegExp(`this\\.act\\(cx, p, (?:"${action}"|${action})\\), this\\.held\\(\\)`), action);
  assert.match(src, /this\.held\(\) \?\? this\.mergeBlocker\(p\)/);
  // Past 10 minutes the list from memory is half dimmed, not the error above it.
  const dimmed = (self) => { const seen = []; new Function("body", "OLD_MS", /if \(this\.kept && Date\.now.*;/.exec(src)[0]).call(self, ["a", "b"].map((id) => ({ opacity: (o) => seen.push([id, o]) })), 600000); return seen; };
  assert.deepEqual([dimmed({ kept: true, loadedAt: now - 700000 }), dimmed({ kept: true, loadedAt: now - 700000, error: "x" }), dimmed({ kept: true, loadedAt: now - 500000 }), dimmed({ kept: false, loadedAt: now - 700000 })],
    [[["a", 0.55], ["b", 0.55]], [["b", 0.55]], [], []]);

  // Whose list it is: asked of gh, and for Azure DevOps of pr-status (az is slow to start, and Windows can't start it from here).
  const asked = [], said = (r) => pull(/async function accountOf[\s\S]*?\n}\n/, "accountOf", { GITHUB: /github\.com/, appHome: () => "/app",
    tool: async (cmd, args) => { asked.push([cmd, args[0]]); return r; }, py: async (script, args) => { asked.push([script, ...args]); return r; } });
  const ok = said({ code: 0, stdout: "me\n" });
  assert.deepEqual([await ok("git@github.com:acme/app.git"), await ok("https://dev.azure.com/acme/a/_git/a"), asked], ["me", "me", [["gh", "config"], ["/app/bin/pr-status", "--az-account"]]]);
  assert.deepEqual([await said({ code: 1, stdout: "" })("x"), await said({ code: 0, stdout: "\n" })("x"), await said(null)("x")], [null, null, null], "signed out or unknown");

  // Another place: nothing of the last one's card stays, the action under way there included (its number may exist here too).
  Object.assign(view, { acting: "1:complete", confirm: { id: 1 }, actionError: { id: 1 }, hoverId: 1 }); await go({ folder: "/w/fifth" });
  assert.deepEqual([view.acting, view.confirm, view.actionError, view.hoverId], [null, null, null, null]); jobs.length = 0;

  // An action answered after its space was left changes nothing on screen, and its repository's list is forgotten.
  let done;
  const act = method("act", { py: () => new Promise((r) => { done = () => r({ stdout: "{}" }); }), appHome: () => "/app", wasCut: () => false, failText: String, ACTION_PATCH: {} });
  const acting = { data: { mine: [{ id: 1 }], review: [] }, remote: "app", memory: new Map([["|/w/app", { url: "app" }], ["|/w/x", { url: "x" }]]), mergeOf: () => "squash", load: () => assert.fail("loaded") };
  act(acting, cx, { id: 1 }, "complete"); Object.assign(acting, { remote: "other", acting: "1:approve", data: { mine: [{ id: 1 }], review: [] } });
  done(); await Promise.all(jobs.splice(0));
  assert.deepEqual([acting.data.mine.length, acting.acting, [...acting.memory.keys()]], [1, "1:approve", ["|/w/x"]]);
}

// The wait of a list: counted from the load, over at its answer; a space changed or "Retry" drops the read under way.
{
  const answers = [], timers = new Set(), cx = { notify() {}, sleep: async () => {}, spawn: (f) => f(cx), timer: { after(ms, run) { const x = { ms, run }; timers.add(x); return { cancel: () => timers.delete(x) }; } } };
  const load = method("load", { whenFree, accountOf: async () => "me", recall: () => null, remember: () => {}, exec: async () => ({ code: 0, stdout: "git@github.com:acme/app.git" }),
    wakeProject: async () => {}, noGit: () => false, failText: String, appHome: () => "/app", py: () => new Promise((r) => answers.push(() => r({ stdout: '{"mine":[],"review":[]}' }))) });
  let folder = "/w/app";
  const view = { context: () => ({ folder, machine: null }), keyOf: (c) => c.folder, key: null, seq: 0, data: null, memory: new Map(), wait: new Waiting() };
  view.load = (c, force) => load(view, c, force);
  const tick = () => new Promise((r) => setImmediate(r)), armed = () => [...timers].map((x) => x.ms);
  view.load(cx, false); await tick();
  assert.deepEqual([view.wait.phase, armed()], ["quiet", [300]], "nothing before 300 ms");
  folder = "/w/other"; view.load(cx, false); await tick();
  assert.deepEqual(armed(), [300], "another space: one wait, from the start");
  method("retry")(view, cx); method("retry")(view, cx); await tick();
  assert.deepEqual([view.wait.phase, armed(), answers.length], ["rows", [8000], 3], "Retry twice: one new read, one timer");
  answers.slice(0, 2).forEach((a) => a()); await tick();
  assert.deepEqual([view.data, view.wait.phase], [null, "rows"], "the answers of the reads left are dropped");
  answers[2](); await tick();
  assert.deepEqual([Boolean(view.data), view.wait.phase, armed()], [true, null, []], "answered: no timer left");
  view.load(cx, true); await tick();
  assert.deepEqual([view.wait.phase, armed()], ["quiet", [8000]], "a list on screen: one redraw, at 8 s");
  answers[3](); await tick();
}
const who = method("who", { GITHUB: pull(/const GITHUB = .*;/, "GITHUB") });
assert.deepEqual([who({ remote: "git@github.com:acme/app.git" }), who({ remote: "https://dev.azure.com/acme/a/_git/a" }), who({ remote: null, context: () => ({ machine: "build-box" }) })], ["GitHub", "Azure DevOps", "build-box"]);
assert.equal(who({ remote: "git@github.com:acme/visualstudio.com.git" }), "GitHub", "the host says which forge");
console.log("pr check, waiting: ok");
