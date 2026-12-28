// @ts-nocheck
// Self-check of copy-error.js with a fake "herdr" and elements that keep their texts and their clicks: a click copies the
// masked report, then the line says how many values were masked: node lib/copy-error.check.mjs
import fs from "fs"; import os from "os"; import path from "path"; import assert from "assert"; import { pathToFileURL } from "url";

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "copy-error-check-")), write = (f, text) => fs.writeFileSync(path.join(tmp, f), text);
write("kit.mjs", `const element = (first) => {
  const own = { texts: first ? [first] : [], clicks: {}, id: "" };
  const add = (x) => { if (typeof x === "string") own.texts.push(x); else if (x?.own) { own.texts.push(...x.own.texts); Object.assign(own.clicks, x.own.clicks); } };
  const self = new Proxy({ own }, { get: (o, k) => (k === "own" ? own : (...a) => {
    if (k === "child") add(a[0]); else if (k === "when") { if (a[0]) a[1](self); } else if (k === "id") own.id = a[0]; else if (k === "on_click") own.clicks[own.id] = a[0];
    return self;
  }) });
  return self;
};
export const div = () => element(), v_flex = div, h_flex = div, svg = (name) => element(name);`);
write("herdr.mjs", `export const S = { machines: '{"machines":[{"name":"build-box","target":"deploy@nas-7"}]}' };
export const props = () => undefined, appHome = () => "/app", home = () => "/Users/me", window = () => ({ platform: "linux" });
export const readTextFile = async () => '{"version":"2026.12.20.22"}', exec = async () => ({ stdout: "atelier\\n" }), updates = () => ({ app: { version: "0.1.21" } }), machines = () => [], spaces = () => [{ name: "kiwi", folder: "/srv/kiwi" }];
export const hc = async () => ({ stdout: S.machines });`);
write("i18n.mjs", `export const t = (key, vars) => (vars ? key + " " + vars.n : key);`);
write("error-report.mjs", fs.readFileSync(new URL("./error-report.js", import.meta.url), "utf8"));
write("copy-error.mjs", fs.readFileSync(new URL("./copy-error.js", import.meta.url), "utf8").replace("@MOD@", "demo")
  .replace('"gpui-kit"', '"./kit.mjs"').replace('"gpui-base"', '"./kit.mjs"').replace('"herdr"', '"./herdr.mjs"').replace('"./i18n.js"', '"./i18n.mjs"').replace('"./error-report.js"', '"./error-report.mjs"'));
const load = (f) => import(pathToFileURL(path.join(tmp, f)).href);

const real = Date.now;
try {
  const { errorLine, copying } = await load("copy-error.mjs"), { S } = await load("herdr.mjs"), { div } = await load("kit.mjs");
  let copied = null, stopped = 0, work;
  const cx = { notify() {}, stop_propagation: () => stopped++, sleep: (ms) => new Promise((ok) => setTimeout(ok, ms ? 20 : 0)), write_to_clipboard: (text) => { copied = text; }, spawn: (run) => { work = run(cx); } };
  const line = () => div().child("It failed"), report = { where: "Demo", what: "Reading failed", error: "ssh: build-box refused bob@nas-7 in /srv/kiwi" };
  const shown = (r = report) => errorLine({}, "demo", line(), r).own;

  assert.deepEqual(shown(null).texts, ["It failed"], "without a report, the line alone");
  assert.deepEqual(shown().texts, ["It failed", "mods/demo/copy.svg"]);
  shown().clicks["demo-copy"](null, cx);
  assert.equal(stopped, 1, "what is under the icon isn't clicked");
  assert.ok(shown().texts.includes("state-icons/working.svg") && copying(report));
  await work;
  assert.ok(copied.includes("Where: Demo\nMessage: Reading failed: ssh: <machine-") && copied.includes("Setup: 2026.12.20.22 (stable)\nHerdr: 0.1.21\nSystem: Linux"), copied);
  assert.ok(!/build-box|nas-7|bob|kiwi/.test(copied), copied);
  assert.deepEqual(shown().texts, ["It failed", "mods/demo/check.svg", "dialog.copied · dialog.masked 4"]);
  assert.ok(copying(report) && !copying(null));
  assert.deepEqual(shown({ ...report, error: "another" }).texts, ["It failed", "mods/demo/copy.svg"], "each error has its own state");
  Date.now = () => real() + 5000;
  assert.deepEqual(shown().texts, ["It failed", "mods/demo/copy.svg", "dialog.masked 4"], "the count stays");
  assert.ok(!copying(report));

  S.machines = "no answer";
  shown().clicks["demo-copy"](null, cx);
  await work;
  assert.ok(shown().texts.includes("dialog.unread"), "the names of the machines could not be read");

  // The panel goes while the report is made: its task ends there, and the icon comes back.
  shown().clicks["demo-copy"](null, { ...cx, spawn() {} });
  assert.ok(copying(report));
  Date.now = () => real() + 60000;
  assert.ok(!copying(report) && shown().texts.includes("mods/demo/copy.svg"));

  // The clipboard refuses: nothing says "Copied", and another click tries again.
  const said = console.error; console.error = () => {};
  shown().clicks["demo-copy"](null, { ...cx, spawn: (run) => { work = run({ ...cx, write_to_clipboard() { throw new Error("no"); } }); } });
  await work;
  console.error = said;
  assert.deepEqual(shown().texts, ["It failed", "mods/demo/copy.svg"]);
  console.log("copy-error check: ok");
} finally {
  Date.now = real;
  fs.rmSync(tmp, { recursive: true, force: true });
}
