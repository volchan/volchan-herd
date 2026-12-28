// Self-check of the list's pure logic (relative times, pr-status's error codes, review order, merge mode and blockers): node mods/pull-requests/pr.check.mjs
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

// The settings: a file made here is its owner's only, one written over keeps its mode, Windows runs no chmod.
const saves = async (platform, configText) => {
  const ran = [], work = [];
  const save = method("saveConfig", { CONFIG_PATH: () => "/app/config.json", writeTextFile: async () => null, readTextFile: async () => null, window: () => ({ platform }), exec: async (...a) => { ran.push(a.slice(0, 2)); } });
  save({ configText }, { spawn: (fn) => work.push(fn()) });
  await Promise.all(work);
  return ran;
};
assert.deepEqual(await saves("macos", null), [["chmod", ["600", "/app/config.json"]]]);
assert.deepEqual([await saves("linux", "{}"), await saves("windows", null)], [[], []]);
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
const wake = async (stdout, { current = true, known = {} } = {}) => {
  const shown = [], calls = [];
  const wakeProject = pull(/async function wakeProject[\s\S]*?\n}\n/, "wakeProject", {
    wakeStep, asked: new Map(), find: (n) => n, layout: () => hidden, appHome: () => "/app", window: () => ({ visible: true }),
    readTextFile: async () => JSON.stringify({ known }), run: (...a) => shown.push(a), py: async (...a) => { calls.push(a); return { stdout }; } });
  for (let i = 0; i < 2; i++) await wakeProject(repo, () => current).catch(() => {});
  return [shown.length, calls.length];
};
assert.deepEqual(await wake('{"has":true}'), [1, 1], "asked once for two refreshes");
assert.deepEqual(await wake('{"has":true}', { current: false }), [0, 1], "late answer: another repository or machine");
for (const out of ['{"has":false}', '{"error":"rate limit"}', ""]) assert.deepEqual(await wake(out), [0, 1], out);
assert.deepEqual(await wake("", { known: { [repo]: true }, current: false }), [0, 0], "known, but no longer there");
