// Self-check of reviews-queue.js: the gate rule, titles and where a review belongs, then the sessions script against a
// fake home and fake ps / curl / lsof, and its parser: node lib/reviews-queue.check.mjs   (macOS or Linux)
import fs from "fs"; import os from "os"; import path from "path"; import assert from "assert"; import { pathToFileURL } from "url"; import { spawn, spawnSync } from "child_process";

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "reviews-check-"));
const write = (f, text, mode) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text, { mode }); };
write(path.join(tmp, "herdr.mjs"), "export const exec = () => {}, home = () => '', machines = () => [], panes = () => [], agents = () => [], spaces = () => [], shared = () => null, setShared = () => {}, window = () => null, watchFolder = () => {};\n");
write(path.join(tmp, "rq.mjs"), fs.readFileSync(new URL("./reviews-queue.js", import.meta.url), "utf8").replace('from "herdr"', 'from "./herdr.mjs"'));
const rq = await import(pathToFileURL(path.join(tmp, "rq.mjs")).href);

// The gate rule: plan and goal-setup always; others with --gate, a hook, or gate: true from /api/plan.
assert.equal(rq.isGate("plan", "plannotator", false), true);
assert.equal(rq.isGate("goal-setup", "", false), true);
assert.equal(rq.isGate("annotate", "plannotator annotate x.md --gate", false), true);
assert.equal(rq.isGate("annotate", "plannotator annotate x.md", true), true);
assert.equal(rq.isGate("review", "plannotator review", false), false);
assert.equal(rq.isGate("review", "plannotator review --gateway", false), false);

// Titles: the plan's heading, else the label's subject.
const t = (key, vars = {}) => `${key}(${Object.values(vars).join(",")})`;
const item = (machine, s, e = {}) => rq.toItem(machine, s, { args: "", term: null, cwd: null, heading: null, planGate: false, origin: null, version: 0, projectRoot: null, ...e });
const base = { pid: 10, port: 52114, url: "http://localhost:52114", project: "boutique", startedAt: "2026-12-25T10:00:00.000Z" };
assert.equal(rq.reviewTitle(item(null, { ...base, mode: "plan", label: "plan-boutique" }, { heading: "Add CSV export" }), t), "title.plan(Add CSV export)");
assert.equal(rq.reviewTitle(item(null, { ...base, mode: "plan", label: "plan-boutique" }), t), "title.plan(boutique)");
assert.equal(rq.reviewTitle(item(null, { ...base, mode: "review", label: "pr-review-acme/web#12" }), t), "title.review(acme/web#12)");
assert.equal(rq.reviewTitle(item(null, { ...base, mode: "annotate-last", label: "annotate-rollout-plan.md" }), t), "title.annotate(rollout-plan.md)");
assert.equal(rq.age(Date.parse("2026-12-25T10:00:00Z"), t, Date.parse("2026-12-25T10:00:30Z")), "age.now()");
assert.equal(rq.age(Date.parse("2026-12-25T10:00:00Z"), t, Date.parse("2026-12-25T10:04:10Z")), "age.min(4)");
assert.equal(rq.age(Date.parse("2026-12-25T10:00:00Z"), t, Date.parse("2026-12-25T12:59:00Z")), "age.h(2)");

// Where it belongs: the terminal's space; without one, the deepest space folder on its machine (Windows paths too).
const live = {
  panes: [{ pane: "p1", terminal: "t3", tab: "s1:1" }, { pane: "p2", terminal: "nas/t3", tab: "nas/s2:1" }],
  agents: [{ address: "nas/t3", program: { name: "Codex" } }],
  spaces: [
    { id: "s1", name: "boutique", folder: "/Users/me/code/boutique", machine: null, tabs: [{ id: "s1:1" }] },
    { id: "nas/s2", name: "atlas", folder: "/home/me/atlas", machine: "nas", tabs: [{ id: "nas/s2:1" }] },
    { id: "pc/s3", name: "code", folder: "C:\\Users\\Me\\code", machine: "pc", tabs: [] },
    { id: "pc/s4", name: "inventory", folder: "C:\\Users\\Me\\code\\inventory\\", machine: "pc", tabs: [] },
  ],
};
let it = rq.locate(item("nas", { ...base, mode: "plan", label: "plan-atlas" }, { term: "t3" }), live);
assert.deepEqual([it.terminal, it.space, it.spaceName, it.agent], ["nas/t3", "nas/s2", "atlas", "Codex"], "a remote terminal is machine/id");
it = rq.locate(item(null, { ...base, mode: "plan", label: "plan-boutique" }, { term: "t9", origin: "claude-code", projectRoot: "/Users/me/code/boutique/web" }), live);
assert.deepEqual([it.terminal, it.space, it.agent], [null, "s1", "Claude Code"], "a closed terminal: by folder, agent from the plan");
it = rq.locate(item("pc", { ...base, mode: "review", label: "review-inventory" }, { cwd: "c:/users/me/code/Inventory/src" }), live);
assert.deepEqual([it.terminal, it.space], [null, "pc/s4"], "Windows: folder only, case and slashes ignored, deepest first");
it = rq.locate(item(null, { ...base, mode: "review", label: "review-x" }, { cwd: "/Users/me/code/boutiquex" }), live);
assert.deepEqual([it.space, it.spaceName, it.agent], [null, "boutique", null], "a sibling folder is not inside");

// Order: answering machines first, then the review waiting longest.
const q = rq.sortQueue([{ ...it, key: "a", startedAt: 3 }, { ...it, key: "b", startedAt: 1, stale: true }, { ...it, key: "c", startedAt: 2 }]);
assert.deepEqual(q.map((x) => x.key), ["c", "a", "b"]);

// One collector publishes: a fresh lease held by another one blocks, an old one is free.
assert.equal(rq.holdsLease(null, "a", 1e6), true);
assert.equal(rq.holdsLease({ id: "a", at: 1e6 }, "a", 1e6 + 5000), true);
assert.equal(rq.holdsLease({ id: "b", at: 1e6 }, "a", 1e6 + 5000), false);
assert.equal(rq.holdsLease({ id: "b", at: 1e6 }, "a", 1e6 + 31000), true);

if (process.platform === "win32") {
  console.log("reviews-queue check: skipped from the sessions script on, it needs a POSIX sh");
  fs.rmSync(tmp, { recursive: true });
  process.exit(2);
}

// Two live reviews (sleep processes), a dead one and an archive browser.
const H = path.join(tmp, "home"), BIN = path.join(tmp, "bin"), S = path.join(H, ".plannotator/sessions");
const plan = spawn("sleep", ["60"]), review = spawn("sleep", ["60"]), archive = spawn("sleep", ["60"]);
const session = (pid, mode, label, port) => write(path.join(S, `${pid}.json`), JSON.stringify({ pid, port, url: `http://localhost:${port}`, mode, project: "boutique", startedAt: "2026-12-25T10:00:00.000Z", label }, null, 2));
session(plan.pid, "plan", "plan-boutique", 52114);
session(review.pid, "review", "review-api-gateway", 52115);
session(archive.pid, "archive", "archive", 52116);
session(999999, "plan", "plan-dead", 52117);
write(path.join(S, "notes.json"), "{}");
const tool = (name, body) => write(path.join(BIN, name), `#!/bin/sh\n${body}\n`, 0o755);
tool("ps", `case "$*" in
  "-o args= -p ${plan.pid}") echo "plannotator" ;;
  "-o args= -p ${review.pid}") echo "plannotator review --gate" ;;
  "-wwE -o command= -p ${plan.pid}") echo "plannotator TERM=xterm HC_TERMINAL_ID=t3 PATH=/usr/bin" ;;
  "-wwE -o command= -p ${review.pid}") echo "plannotator review --gate PATH=/usr/bin" ;;
esac`);
tool("lsof", `[ "$3" = ${review.pid} ] && printf 'p${review.pid}\\nfcwd\\nn/Users/me/code/api-gateway\\n'; exit 0`);
tool("curl", `case "$*" in
  *52114/api/plan) printf '%s' '{"plan":"Intro\\n## Add CSV export to the orders page ##\\n# Later","origin":"claude-code","versionInfo":{"version":2},"projectRoot":"/Users/me/code/boutique"}' ;;
  *) exit 22 ;;
esac`);
// The fakes come first in PATH, the system's basename, sed, tr… after them.
// /proc stays out: on Linux the script reads the real /proc of the sleep processes, which carry no HC_TERMINAL_ID.
const run = (known) => spawnSync("/bin/sh", ["-c", rq.sessionsScript(known)], { env: { PATH: BIN + ":/bin:/usr/bin", HOME: H }, encoding: "utf8" });

let r = run([]);
assert.equal(r.status, 0, r.stderr);
let blocks = rq.parseSessions(r.stdout);
assert.deepEqual(blocks.map((b) => b.session.pid).sort(), [plan.pid, review.pid].sort(), "dead pid and archive left out");
const byPid = (pid) => blocks.find((b) => b.session.pid === pid);
const p = byPid(plan.pid).enrich;
assert.equal(p.heading, "Add CSV export to the orders page");
assert.equal(p.origin, "claude-code");
assert.equal(p.version, 2);
if (process.platform === "darwin") assert.equal(p.term, "t3", "HC_TERMINAL_ID from ps -E");
const v = byPid(review.pid).enrich;
assert.equal(v.heading, null, "review mode has no /api/plan");
assert.equal(v.args, "plannotator review --gate");
if (process.platform === "darwin") assert.equal(v.cwd, "/Users/me/code/api-gateway");

r = run([plan.pid, review.pid]);
blocks = rq.parseSessions(r.stdout);
assert.equal(blocks.length, 2);
assert.ok(blocks.every((b) => b.enrich === null), "known pids: the session file only");
assert.ok(!r.stdout.includes("@@args") && !r.stdout.includes("archive"), "known pids: no second read; an archive never listed");
assert.ok(!rq.sessionsScript([1, Number.NaN, -3, 2.5]).includes("NaN") && rq.sessionsScript([7], "ps").startsWith("$known = ' 7 '"));
assert.equal(spawnSync("/bin/sh", ["-n", "-c", rq.sessionsScript([1, 2])]).status, 0, "the script parses");

for (const c of [plan, review, archive]) c.kill();
fs.rmSync(tmp, { recursive: true });
console.log("reviews-queue check: ok");
