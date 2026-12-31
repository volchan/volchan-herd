// Offline self-check of ssh.js with a fake "herdr": machine targets, the shared connection's options, sh quoting and
// the download with and without scp's SFTP mode: node lib/ssh.check.mjs
// (filetree's own ssh.check.mjs runs the copies for real against a machine.)
import fs from "fs"; import os from "os"; import path from "path"; import assert from "assert"; import { pathToFileURL } from "url"; import { spawnSync } from "child_process";

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "ssh-lib-check-"));
fs.writeFileSync(path.join(tmp, "herdr.mjs"), `
export const S = { os: "macos", sftp: true, calls: [], hc: 0 };
export const home = () => "/home/me";
export const window = () => ({ platform: S.os });
export const hc = async () => { S.hc++; return { code: 0, stdout: JSON.stringify({ machines: [{ name: "homelab", target: "homelab.lan", state: "connected" }, { name: "build.box", target: "build-box", state: "disconnected" }] }), stderr: "" }; };
export const exec = async (cmd, args, opts) => {
  S.calls.push({ cmd, args, opts });
  if (args[3] === "scp" && args[4] === "-s" && args.length === 5)
    return { code: 1, stdout: "", stderr: S.sftp ? "usage: scp [-346ABCOpqRrsTv] [-c cipher]" : "unknown option -- s\\nusage: scp [-346BCpqrv] [-c cipher]" };
  return { code: 0, stdout: "", stderr: "" };
};`);
const src = fs.readFileSync(new URL("./ssh.js", import.meta.url), "utf8").replace('from "herdr"', 'from "./herdr.mjs"');
const H = await import(pathToFileURL(path.join(tmp, "herdr.mjs")).href);
let n = 0;
// A fresh copy (the SFTP probe and the targets are module state).
const fresh = async () => { const f = path.join(tmp, `ssh${n++}.mjs`); fs.writeFileSync(f, src); return import(pathToFileURL(f).href); };
const sh = (word) => spawnSync("sh", ["-c", `printf %s ${word}`], { encoding: "utf8" }).stdout;

const WIN = process.platform === "win32";

try {
  let s = await fresh();
  // Targets: read once, then from the cache; an unknown machine asks again.
  assert.equal(await s.sshTarget("homelab"), "homelab.lan");
  assert.equal(await s.sshTarget("build.box"), "build-box");
  assert.equal(H.S.hc, 1);
  assert.equal(await s.sshTarget("nowhere"), null);
  assert.equal(H.S.hc, 2);
  assert.equal((await s.machineList()).length, 2);

  assert.equal(s.sockOf("build_box"), "/home/me/.local/state/herdr-ports/build_box.sock");
  assert.match(s.sockOf("a b/c-d"), /^\/home\/me\/\.local\/state\/herdr-ports\/a_b_c-d\.[0-9a-z]+\.sock$/);
  // One path a machine, whatever the case, and short enough for a socket (ssh adds 17 characters, 103 at most on macOS).
  const names = ["build.box", "build_box", "build-box", "Build_box", "BUILD.BOX", "build.Box", "b.uild_box", "10.0.0.7", "10_0.0.7", "10.0_0.7", "\u00e9t\u00e9", "e\u0301t\u00e9", "\u00e0t\u00e0", ".", "..",
    "a".repeat(24), "a".repeat(25), "a".repeat(200), `${"a".repeat(199)}b`];
  names.push(s.sockOf("build.box").split("/").pop().replace(/\.sock$/, ""));
  assert.equal(new Set(names.map((name) => s.sockOf(name).toLowerCase())).size, names.length);
  for (const name of names) assert.ok(s.sockOf(name).length - "/home/me".length + 17 <= 103 - 31, name);
  assert.deepEqual(s.masterOpts("homelab"), ["-o", "ControlPath=/home/me/.local/state/herdr-ports/homelab.sock", "-o", "ControlMaster=no"]);
  H.S.os = "windows";
  assert.deepEqual(s.masterOpts("homelab"), [], "Windows' OpenSSH: no shared connection");
  H.S.os = "macos";

  // shQuote: sh reads the word back as it was.
  if (!WIN) for (const w of ["plain", "a b", "it's", "$(touch x)", "`id`", "*?[", "'", "", "a\nb"]) assert.equal(sh(s.shQuote(w)), w);

  // With SFTP mode: scp -s, remote globs escaped, everything through `hc exec` with a 10 min timeout.
  H.S.calls = [];
  await s.download("homelab", "homelab.lan", "/srv/my file*.txt", "/tmp/out");
  const dl = H.S.calls.at(-1);
  assert.equal(dl.cmd, "hc");
  assert.deepEqual(dl.opts, { timeout: 600000 });
  assert.deepEqual(dl.args, ["exec", "--timeout", "600", "scp", "-s", "-q", "-o", "BatchMode=yes", "-o", "ConnectTimeout=10", "-o",
    "ControlPath=/home/me/.local/state/herdr-ports/homelab.sock", "-o", "ControlMaster=no", "homelab.lan:/srv/my file\\*.txt", "/tmp/out"]);
  await s.download("homelab", "homelab.lan", "/srv/b", "/tmp/out");
  assert.equal(H.S.calls.filter((c) => c.args.length === 5).length, 1, "the SFTP probe runs once");

  // Without SFTP mode (OpenSSH < 9): ssh cat on a quoted path, never a path in the remote shell unquoted.
  H.S.sftp = false; s = await fresh(); H.S.calls = [];
  await s.download("homelab", "homelab.lan", "/srv/it's $(x).txt", "/tmp/out");
  const cat = H.S.calls.at(-1).args;
  assert.deepEqual(cat.slice(3, 8), ["sh", "-c", 'f=$1; shift; ssh "$@" > "$f"', "sh", "/tmp/out"]);
  assert.equal(cat.at(-2), "homelab.lan");
  assert.equal(cat.at(-1), `cat -- ${s.shQuote("/srv/it's $(x).txt")}`);
  console.log(WIN ? "ssh check: ok but for shQuote, it needs a POSIX sh" : "ssh check: ok");
  if (WIN) process.exitCode = 2;
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
