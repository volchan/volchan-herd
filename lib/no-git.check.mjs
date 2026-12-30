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
  for (const d of ["notes/deep", "shop/docs", "broken/docs", "tree", "shop/a/b/c/d/e/f/g/h/i/j/k/l"]) fs.mkdirSync(at(d), { recursive: true });
  for (const d of ["shop", "broken"]) spawnSync("git", ["init", "-q", at(d)]);
  write("broken/.git/HEAD", "?"); // git then says "not a git repository" too
  write("tree/.git", "gitdir: /gone");
  assert.equal(await outside(at("notes", "deep")), true);
  for (const d of ["shop", "shop/docs", "broken", "broken/docs", "tree"]) assert.equal(await outside(at(d)), false, d);
  if (process.platform !== "win32") { // there, "../" goes up from the link
    const link = `/tmp/no-git-${process.pid}`; // two folders deep, for a target far deeper
    fs.symlinkSync(at("shop/a/b/c/d/e/f/g/h/i/j/k/l"), link);
    try { assert.equal(await outside(link), false, "a link into a repository"); } finally { fs.unlinkSync(link); }
  }

  // On another machine: every folder up to the root, there; its silence is no answer.
  const read = [];
  globalThis.READ = async (file, { on }) => { read.push(`${on}:${file}`); return null; };
  assert.equal(await outsideGit({ folder: "/srv/notes", machine: "build-box" }), true);
  const asked = () => read.filter((r) => r.endsWith("/.git"));
  assert.deepEqual(asked().slice(0, 3), ["build-box:/srv/notes/.git", "build-box:/srv/notes/../.git", "build-box:/srv/notes/../../.git"]);
  read.length = 0; await outsideGit({ folder: "/d".repeat(30), machine: "build-box" }); assert.equal(asked().length, 31, "a deep folder");
  // There, the core refuses more than 16 programs at once, a reading being one, and a folder reads like nothing.
  let running = 0, repository = "";
  globalThis.READ = async (file) => {
    if (running >= 16) throw new Error("16 execs are running already");
    running++; await new Promise((r) => setImmediate(r)); running--;
    return repository && file === `${repository}/.git/HEAD` ? "ref: refs/heads/main" : null;
  };
  const both = () => Promise.all([1, 2].map(() => outsideGit({ folder: "/srv/notes", machine: "build-box" }))); // the two panels, on the same machine
  assert.deepEqual(await both(), [true, true], "no more readings at once than the core takes");
  for (repository of ["/srv/notes", "/srv/notes/.."]) assert.deepEqual(await both(), [false, false], `a .git folder in ${repository}`);
  const failing = (m) => { globalThis.READ = async () => { throw new Error(m); }; return outsideGit({ folder: "/srv/notes", machine: "build-box" }); };
  for (const m of ["/srv/.git is not a regular file", "Is a directory (os error 21)", "Permission denied (os error 13)"]) assert.equal(await failing(m), false, m);
  await assert.rejects(failing("build-box is unreachable"));
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
console.log("no-git check: ok");
