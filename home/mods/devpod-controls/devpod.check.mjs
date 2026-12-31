// Self-check of the pure parts (CLI JSON, workspace keys, commands, the create source, ANSI stripping): node mods/devpod-controls/devpod.check.mjs
// @ts-nocheck: a Node script, while jsconfig.json describes the Herdr runtime (no fs, assert or URL types there)
import fs from "fs"; import assert from "assert"; import { spawnSync } from "child_process";

const src = fs.readFileSync(new URL("./main.js", import.meta.url), "utf8");
const pick = (re) => re.exec(src)[0];
const tr = (k) => k;
const { json, keyOf, ACTIONS, ANSI, source, DEVPOD } = new Function("tr", `
${pick(/const DEVPOD = .*;/)}
${pick(/const UP = .*;/)}
${pick(/const ACTIONS = \{[\s\S]*?\n\};/)}
${pick(/const json = .*;/)}
${pick(/const keyOf = .*;/)}
${pick(/const ANSI = .*;/)}
function ${pick(/ {2}source\(\) \{[\s\S]*?\n {2}\}/).trim()}
return { json, keyOf, ACTIONS, ANSI, source, DEVPOD };`)(tr);

// devpod prints log lines before its JSON.
assert.deepEqual(json('info loading provider\n[{"id":"api"}]'), [{ id: "api" }]);
assert.deepEqual(json('{"state":"Running"}'), { state: "Running" });
assert.throws(() => json("no json here"));

assert.equal(keyOf({ action: "stop", id: "api" }), "api");
assert.equal(keyOf({ action: "create", source: "github.com/acme/web-app.git", name: null }), "web-app");
assert.equal(keyOf({ action: "create", source: "/Users/me/code/site/", name: null }), "", "a trailing slash is stripped by source(), not here");
assert.equal(keyOf({ action: "create", source: "github.com/acme/web", name: "mine" }), "mine");

assert.deepEqual(ACTIONS.stop.argv({ id: "api" }), [DEVPOD, "stop", "api"]);
assert.deepEqual(ACTIONS.create.argv({ source: "github.com/acme/web", name: null }), [DEVPOD, "up", "github.com/acme/web", "--ide", "none"]);
assert.deepEqual(ACTIONS.create.argv({ source: "/x", name: "w1" }), [DEVPOD, "up", "/x", "--id", "w1", "--ide", "none"]);
// Restart, with a devpod that prints its arguments: stop, then up, the id as it is.
const restart = ACTIONS.restart.argv({ id: "a;b $(id)" }), echo = restart.map((a) => (a === DEVPOD ? "echo" : a));
assert.equal(restart[0], "sh");
assert.equal(restart.filter((a) => a === DEVPOD).length, 1);
assert.equal(spawnSync(echo[0], echo.slice(1), { encoding: "utf8" }).stdout, "stop a;b $(id)\nup a;b $(id) --ide none\n");

const form = (mode, repo = "", folder = "") => ({ mode, repo: { value: () => repo }, folder: { value: () => folder } });
assert.equal(source.call(form("github", " acme/web ")), "github.com/acme/web");
assert.equal(source.call(form("github", "https://gitlab.com/a/b.git")), "https://gitlab.com/a/b.git");
assert.equal(source.call(form("github", "git@github.com:a/b.git")), "git@github.com:a/b.git");
assert.throws(() => source.call(form("github", "not a repo")), /create.errRepo/);
assert.equal(source.call(form("local", "", "/Users/me/site//")), "/Users/me/site");
assert.throws(() => source.call(form("local", "", "code/site")), /create.errFolder/);

assert.equal("\x1b[1;32mok\x1b[0m \x1b]0;title\x07done".replace(ANSI, ""), "ok done");
// The first poll waits; Retry drops it, whose late answer changes nothing.
{
  const Waiting = new Function(`${fs.readFileSync(new URL("./waiting.js", import.meta.url), "utf8").replace(/^import .*$/gm, "").replace(/^export /gm, "")} return Waiting;`)();
  const answers = [];
  const method = (name) => new RegExp(`  ${name}\\(cx\\) \\{[^\\n]*\\}\\n|  ${name}\\(cx\\) \\{\\n[\\s\\S]*?\\n  \\}\\n`).exec(src)[0];
  const Card = new Function("exec", "window", "json", "DEVPOD", "thrown", `return class { ${method("poll")} ${method("retry")} }`)(
    () => new Promise((ok) => answers.push(ok)), () => ({}), JSON.parse, "devpod", (x) => x);
  let timers = 0;
  const cx = { notify() {}, spawn: (f) => f(cx), timer: { after: () => { timers++; return { cancel: () => timers-- }; } } };
  const card = Object.assign(new Card(), { ws: null, failed: false, seq: 0, wait: new Waiting() });
  const tick = () => new Promise((ok) => setTimeout(ok, 0));
  card.poll(cx); card.retry(cx); card.retry(cx);
  assert.deepEqual([card.wait.phase, answers.length, timers], ["rows", 3, 1]);
  answers[0]({ code: 1, stderr: "late" }); await tick();
  assert.deepEqual([card.failed, card.wait.phase], [false, "rows"]);
  answers[2]({ code: 0, stdout: "[]" }); await tick();
  assert.deepEqual([card.ws, card.wait.phase, timers], [[], null, 0]);
  // A list answering after Retry asks no workspace for its state.
  card.poll(cx); card.retry(cx);
  answers[3]({ code: 0, stdout: '[{"id":"a"}]' }); await tick();
  assert.equal(answers.length, 5, "no status command for a dropped list");
  // The menu, the dialogs: they close without a poll to stop.
  const Window = new Function("props", "checking", "markDialog", "unmarkDialog", "loadStrings", "Waiting", `return class { ${/  init\(_p, cx\) \{[\s\S]*?\n  \}\n/.exec(src)[0]} ${/  close\(\) \{.*\}\n/.exec(src)[0]} }`);
  let unmarked = 0;
  const menu = new (Window(() => ({ menu: { id: "a" } }), () => false, () => {}, () => unmarked++, async () => {}, Waiting))();
  menu.init({}, { spawn() {} }); menu.close();
  assert.equal(unmarked, 1);
}
// The logs have keys of their own: Tab stays there too.
{
  const el = new Proxy(() => el, { get: () => el }), drawn = [];
  const Logs = new Function("theme", "closeDialog", "kit", "tr", "v_flex", "div", "settings", "onTab", `return class { ${/  renderLogs\(\) \{\n[\s\S]*?\n  \}\n/.exec(src)[0]} }`)(
    () => ({}), () => {}, () => el, tr, el, el, () => ({}), (root) => { drawn.push(root); return "kept"; });
  assert.deepEqual([Object.assign(new Logs(), { logsFor: { key: "api" }, lines: ["one"] }).renderLogs(), drawn.length], ["kept", 1]);
}
// The card is short: one row is waited for, so that "Retry" shows whole.
assert.match(src, /who: "DevPod",[^\n]*rows: 1, h: 28 \}/);
console.log("devpod check: ok");
