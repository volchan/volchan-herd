// Self-check of open-url.js with a fake "herdr": the command run per system and openLink's arguments and fallback:
// node lib/open-url.check.mjs
import fs from "fs"; import os from "os"; import path from "path"; import assert from "assert"; import { pathToFileURL } from "url";

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "open-url-check-"));
fs.writeFileSync(path.join(tmp, "herdr.mjs"), `
export const S = { os: "macos", code: 0, fail: false, calls: [] };
export const appHome = () => "/app home";
export const window = () => ({ platform: S.os });
export const exec = async (cmd, args, opts) => { S.calls.push({ cmd, args, opts }); if (S.fail) throw new Error("no node"); return { code: S.code, stdout: "", stderr: "" }; };`);
fs.writeFileSync(path.join(tmp, "open-url.mjs"), fs.readFileSync(new URL("./open-url.js", import.meta.url), "utf8").replace('from "herdr"', 'from "./herdr.mjs"'));
const H = await import(pathToFileURL(path.join(tmp, "herdr.mjs")).href);
const { openUrlTool, openLink } = await import(pathToFileURL(path.join(tmp, "open-url.mjs")).href);
const last = () => H.S.calls.at(-1);

try {
  // macOS / Linux: node through sh with brew's folders added to PATH, every argument its own argv word.
  await openUrlTool(["--detect"]);
  assert.equal(last().cmd, "sh");
  assert.deepEqual(last().args.slice(2), ["sh", "node", "/app home/bin/herdr-open-url", "--detect"]);
  assert.match(last().args[1], /^PATH="\$PATH:\/opt\/homebrew\/bin:.*" exec "\$@"$/);
  assert.deepEqual(last().opts, { timeout: 30000 });
  // Windows: node straight from the app's PATH.
  H.S.os = "windows";
  await openUrlTool(["--detect"], 5000);
  assert.deepEqual(last(), { cmd: "node", args: ["/app home/bin/herdr-open-url", "--detect"], opts: { timeout: 5000 } });

  // openLink: defaults, folder and machine only when given; the fallback only when the script fails.
  H.S.os = "linux";
  let fell = 0;
  const fb = async () => { fell++; };
  await openLink("https://example.test/a b", {}, fb);
  assert.deepEqual(last().args.slice(5), ["--open", "https://example.test/a b", "--kind", "all"]);
  assert.equal(fell, 0);
  await openLink("http://localhost:3000", { kind: "ports", folder: "/srv/app", machine: "build-box" }, fb);
  assert.deepEqual(last().args.slice(5), ["--open", "http://localhost:3000", "--kind", "ports", "--folder", "/srv/app", "--machine", "build-box"]);
  H.S.code = 1;
  await openLink("https://example.test", undefined, fb);
  assert.equal(fell, 1, "a failing script falls back");
  H.S.code = 0; H.S.fail = true;
  await openLink("https://example.test", {}, fb);
  assert.equal(fell, 2, "a script that can't start falls back");
  await openLink("https://example.test");
  console.log("open-url check: ok");
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
