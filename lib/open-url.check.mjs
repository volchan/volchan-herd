// Self-check of open-url.js with a fake "herdr": the command run per system and openLink's arguments and fallback:
// node lib/open-url.check.mjs
import fs from "fs"; import os from "os"; import path from "path"; import assert from "assert"; import { pathToFileURL } from "url"; import { spawnSync } from "child_process";

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "open-url-check-"));
fs.writeFileSync(path.join(tmp, "herdr.mjs"), `
export const S = { os: "macos", code: 0, fail: false, calls: [] };
export const appHome = () => "/app home";
export const window = () => ({ platform: S.os });
export const exec = async (cmd, args, opts) => { S.calls.push({ cmd, args, opts }); if (S.fail) throw new Error("no node"); return { code: S.code, stdout: "", stderr: "" }; };`);
fs.writeFileSync(path.join(tmp, "open-url.mjs"), fs.readFileSync(new URL("./open-url.js", import.meta.url), "utf8").replace('from "herdr"', 'from "./herdr.mjs"'));
const H = await import(pathToFileURL(path.join(tmp, "herdr.mjs")).href);
const { NODE_SH, openUrlTool, openLink } = await import(pathToFileURL(path.join(tmp, "open-url.mjs")).href);
const last = () => H.S.calls.at(-1);

try {
  // macOS / Linux: node through sh, which looks for it, every argument its own argv word.
  await openUrlTool(["--detect"]);
  assert.equal(last().cmd, "sh");
  assert.deepEqual(last().args.slice(2), ["sh", "node", "/app home/bin/herdr-open-url", "--detect"]);
  assert.equal(last().args[1], NODE_SH);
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

  // Where node is, from a PATH that has none. The system's folders go from the copy: this computer's own node may be there.
  if (process.platform !== "win32") {
    for (const dir of ["/opt/homebrew/bin", "/usr/local/bin", "/home/linuxbrew/.linuxbrew/bin"]) assert.ok(NODE_SH.includes(`:${dir}:`), dir);
    const bin = path.join(tmp, "bin"), sh = NODE_SH.replace(/:\/[^:"]+/g, "");
    fs.mkdirSync(bin);
    for (const tool of ["sort", "tail"]) fs.symlinkSync(["/usr/bin", "/bin"].map((d) => `${d}/${tool}`).find((f) => fs.existsSync(f)) ?? "", path.join(bin, tool));
    const put = (dir, said) => { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(path.join(dir, "node"), `#!/bin/sh\necho "${said} $*"\n`, { mode: 0o755 }); };
    const run = (home, PATH = bin) => spawnSync("/bin/sh", ["-c", sh, "sh", "node", "a b"], { env: { HOME: home, PATH }, encoding: "utf8" });
    let n = 0;
    const home = () => path.join(tmp, `home ${n++}`);
    const none = run(home());
    assert.deepEqual([none.status, none.stdout, none.stderr], [127, "", "node: not found\n"]);
    for (const dir of [".nix-profile/bin", ".volta/bin", ".local/bin", "n/bin"]) { const h = home(); put(path.join(h, dir), dir); assert.equal(run(h).stdout, `${dir} a b\n`); }
    for (const [dir, end] of [[".nvm/versions/node", "bin"], [".config/nvm/versions/node", "bin"], [".local/share/fnm/node-versions", "installation/bin"], ["Library/Application Support/fnm/node-versions", "installation/bin"],
      [".fnm/node-versions", "installation/bin"], [".local/share/mise/installs/node", "bin"], [".asdf/installs/nodejs", "bin"], [".nodenv/versions", "bin"]]) {
      const h = home();
      for (const v of ["v9.1.0", "v22.3.0", "v18.20.1"]) put(path.join(h, dir, v, end), v);
      assert.equal(run(h).stdout, "v22.3.0 a b\n", `the newest of ${dir}`);
      put(path.join(h, dir, "v23.0.0", end), "v23"); fs.chmodSync(path.join(h, dir, "v23.0.0", end, "node"), 0o644);
      assert.equal(run(h).stdout, "v22.3.0 a b\n", `the newest of ${dir} that can run`);
      put(path.join(tmp, "own"), "own");
      assert.equal(run(h, `${path.join(tmp, "own")}:${bin}`).stdout, "own a b\n", "Herdr's PATH first");
    }
  }
  console.log("open-url check: ok");
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
