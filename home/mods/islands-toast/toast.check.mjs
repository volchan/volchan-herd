// Self-check of the machine-login toast's parser and of what a click runs: node mods/islands-toast/toast.check.mjs
// @ts-nocheck: a Node script, while jsconfig.json describes the Herdr runtime (no fs, assert or URL types there)
import fs from "fs"; import assert from "assert";

const src = fs.readFileSync(new URL("./main.js", import.meta.url), "utf8");
const login = new Function(`return ${/const login = (\/.*\/)\.exec/.exec(src)[1]};`)();
const machine = (body) => login.exec(body)?.[1] ?? null;

assert.equal(machine("homelab needs login; run hc machine login homelab"), "homelab");
assert.equal(machine("dev-box.lan_2 needs login; run hc machine login dev-box.lan_2"), "dev-box.lan_2");
assert.equal(machine("homelab needs login; run hc machine login other"), null, "the command names the same machine");
assert.equal(machine("Homelab needs login; run hc machine login Homelab"), null, "lower-case names only");
assert.equal(machine("-x needs login; run hc machine login -x"), null, "no name starting with a dash");
assert.equal(machine("a; rm -rf ~ needs login; run hc machine login a; rm -rf ~"), null, "no shell text in the copied command");
assert.equal(machine(`${"a".repeat(33)} needs login; run hc machine login ${"a".repeat(33)}`), null, "32 characters at most");
assert.equal(machine("homelab needs login; run hc machine login homelab\nmore"), null, "the whole body");
// A command given in the props: copied by its button, never run, and only the "x" closes the notification.
const command = new Function("login", "p", `${/const command = .*;/.exec(src)[0]} return command;`);
assert.equal(command(null, { command: "echo ok" }), "echo ok");
assert.equal(command(null, { action: { name: "islands-workspace-chrome.updates" } }), null);
assert.match(src, /\.when\(Boolean\(command\), /, "the command and its button are drawn");
assert.match(src, /\.when\(!p\.command, \(el\) => el\.cursor_pointer\(\)\.on_click\(\(_e, cx\) => go\(cx\)\)\)/);
// A click: the agents window for an agent that waits, its terminal otherwise. Herdr gives both the same action.
const went = [];
/** n clicks, then the time of a double one passes, or the toast's own runs out before it. */
const click = (hasWindow, action, agents, n = 1, out = false) => {
  const later = [], cx = { notify() {}, timer: { after: (_ms, run) => later.push(run) } };
  went.length = 0;
  const { go, close } = new Function("p", "agents", "openOverlay", "run", "closeOverlay", "DOUBLE_MS", `${/const waitingAgent = .*;/.exec(src)[0]} ${/const go = \(cx\) => \{[\s\S]*?\n {4}\};/.exec(src)[0]}
    const close = () => ${/^ {2}close\(\) (\{.*\})$/m.exec(src)[1]}; return { go, close };`).call({ hasWindow, opening: null },
    { action, overlay: "o1" }, () => agents, (o) => went.push(o), (name, args) => went.push([name, args]), (id) => { went.push(`close ${id}`); close(); }, 300); // Herdr calls close() as the toast goes
  for (let i = 0; i < n; i++) go(cx);
  if (later.length) assert.deepEqual(went, [], "not before the second press of a double click: it would close the window");
  if (out) close(); // its timers go with it
  else for (const run of later) run();
  return [...went];
};
const focus = { name: "agent.focus", args: { terminal: "build-box/t1" } }, terminal = [["agent.focus", focus.args], "close o1"];
const as = (status) => [{ address: "t1", status: "blocked" }, { address: "build-box/t1", status }];
const opened = { mod: "agents-window", kind: "dialog", width: 900, props: { agent: "build-box/t1" } };
for (const n of [1, 2, 3]) assert.deepEqual(click(true, focus, as("blocked"), n), ["close o1", opened], `${n} click(s)`);
assert.deepEqual(click(true, focus, as("blocked"), 1, true), [opened], "its time runs out just after the click");
assert.deepEqual(click(true, focus, as("done"), 0, true), [], "no click: nothing opens as it goes");
for (const status of ["done", "working", "idle"]) assert.deepEqual(click(true, focus, as(status)), terminal, `${status}: it doesn't wait, or no longer`);
assert.deepEqual(click(true, focus, []), terminal, "gone: as before");
assert.deepEqual(click(false, focus, as("blocked")), terminal, "without the agents window");
const other = { name: "mod.open", args: { terminal: "build-box/t1" } };
assert.deepEqual(click(true, other, as("blocked")), [["mod.open", other.args], "close o1"], "another action");
assert.deepEqual(click(true, undefined, as("blocked")), ["close o1"]);
console.log("toast check: ok");
