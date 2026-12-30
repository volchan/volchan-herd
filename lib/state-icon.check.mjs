// Self-check of state-icon.js, the state marks: each has its ring and its colour token: node lib/state-icon.check.mjs
import fs from "fs"; import os from "os"; import path from "path"; import assert from "assert"; import { pathToFileURL } from "url";

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "state-icon-check-")), write = (f, text) => fs.writeFileSync(path.join(tmp, f), text);
write("kit.mjs", `export const svg = (path) => { const el = { path }; for (const k of ["size", "flex_none", "text_color"]) el[k] = (v) => { el[k + "_"] = v ?? true; return el; }; return el; };`);
write("state-icon.mjs", fs.readFileSync(new URL("./state-icon.js", import.meta.url), "utf8").replace('"gpui-kit"', '"./kit.mjs"'));

try {
  const { STATE_TOKEN, stateIcon } = await import(pathToFileURL(path.join(tmp, "state-icon.mjs")).href);
  const theme = new Proxy({}, { get: (_t, k) => `#${String(k)}` });
  const drawn = (state, size) => { const i = stateIcon(theme, state, size); return [i.path, i.size_, i.flex_none_, i.text_color_]; };
  assert.deepEqual(drawn("waiting"), ["state-icons/waiting.svg", 12, true, "#blocked"]);
  assert.deepEqual(drawn("failed", 10), ["state-icons/failed.svg", 10, true, "#blocked"]);
  assert.deepEqual(STATE_TOKEN, {
    review: "accent", working: "working", waiting: "blocked", done: "done", idle: "idle", queued: "ansi3", refresh: "dim", refreshing: "working",
    success: "ansi2", failed: "blocked", warning: "ansi3", info: "accent", paused: "ansi3", stopped: "dim", offline: "dim", none: "dim",
  });
  const rings = fs.readdirSync(new URL("../home/state-icons/", import.meta.url)).map((f) => f.replace(/\.svg$/, ""));
  assert.deepEqual(rings.filter((r) => !STATE_TOKEN[r]), [], "a ring without a colour");
  assert.deepEqual(Object.keys(STATE_TOKEN).filter((s) => !rings.includes(s)), [], "a colour without its ring");
  console.log("state-icon check: ok");
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
