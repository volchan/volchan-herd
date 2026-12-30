// Self-check of no-git.js with real folders and git: node lib/no-git.check.mjs
import fs from "fs"; import os from "os"; import path from "path"; import assert from "assert"; import { pathToFileURL } from "url"; import { spawnSync } from "child_process";

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "no-git-check-")), write = (f, text) => fs.writeFileSync(path.join(tmp, f), text);
write("herdr.mjs", "export const readTextFile = (file, o) => globalThis.READ(file, o);");
write("no-git.mjs", fs.readFileSync(new URL("./no-git.js", import.meta.url), "utf8").replace('"herdr"', '"./herdr.mjs"'));

try {
  const { noGit, outsideGit } = await import(pathToFileURL(path.join(tmp, "no-git.mjs")).href);
  assert.ok(noGit(new Error("`herdr.exec`: cannot start git: No such file or directory (os error 2)")));
  for (const m of ["cannot start core: No such file or directory (os error 2)", 'unknown machine "build-box"']) assert.ok(!noGit(new Error(m)), m);

  globalThis.READ = async (file) => { try { return fs.readFileSync(file, "utf8"); } catch (e) { if (e.code === "ENOENT") return null; throw e; } };
  const at = (...names) => path.join(tmp, ...names), outside = (folder) => outsideGit({ folder, machine: null });
  for (const d of ["notes/deep", "shop/docs", "broken/docs", "tree"]) fs.mkdirSync(at(d), { recursive: true });
  for (const d of ["shop", "broken"]) spawnSync("git", ["init", "-q", at(d)]);
  write("broken/.git/HEAD", "?"); // git then says "not a git repository" too
  write("tree/.git", "gitdir: /gone");
  assert.equal(await outside(at("notes", "deep")), true);
  for (const d of ["shop", "shop/docs", "broken", "broken/docs", "tree"]) assert.equal(await outside(at(d)), false, d);
  if (process.platform !== "win32") { // there, a link takes a right that not everyone has
    fs.symlinkSync(at("shop/docs"), at("link"));
    assert.equal(await outside(at("link")), false, "a link into a repository");
  }

  // On another machine: every folder up to the root, there; its silence is no answer.
  const read = [];
  globalThis.READ = async (file, { on }) => { read.push(`${on}:${file}`); return null; };
  assert.equal(await outsideGit({ folder: "/srv/notes", machine: "build-box" }), true);
  assert.deepEqual(read, ["build-box:/srv/notes/.git", "build-box:/srv/notes/../.git", "build-box:/srv/notes/../../.git"]);
  const failing = (m) => { globalThis.READ = async () => { throw new Error(m); }; return outsideGit({ folder: "/srv/notes", machine: "build-box" }); };
  for (const m of ["/srv/.git is not a regular file", "Is a directory (os error 21)", "Permission denied (os error 13)"]) assert.equal(await failing(m), false, m);
  await assert.rejects(failing("build-box is unreachable"));
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
console.log("no-git check: ok");
