// Self-check of no-git.js with real folders and git: node lib/no-git.check.mjs
import fs from "fs"; import os from "os"; import path from "path"; import assert from "assert"; import { pathToFileURL } from "url"; import { spawnSync } from "child_process";

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "no-git-check-")), write = (f, text) => fs.writeFileSync(path.join(tmp, f), text);
write("herdr.mjs", "export const exec = (...run) => globalThis.EXEC(...run);");
write("no-git.mjs", fs.readFileSync(new URL("./no-git.js", import.meta.url), "utf8").replace('"herdr"', '"./herdr.mjs"'));

try {
  const { noGit, outsideGit } = await import(pathToFileURL(path.join(tmp, "no-git.mjs")).href);
  assert.ok(noGit(new Error("`herdr.exec`: cannot start git: No such file or directory (os error 2)")));
  for (const m of ["cannot start core: No such file or directory (os error 2)", 'unknown machine "build-box"']) assert.ok(!noGit(new Error(m)), m);

  // The programs run for real.
  globalThis.EXEC = async (cmd, args, { cwd }) => { const r = spawnSync(cmd, args, { cwd, encoding: "utf8" }); if (r.error) throw r.error; return { code: r.status, stdout: r.stdout, stderr: r.stderr }; };
  const at = (...names) => path.join(tmp, ...names);
  const outside = (folder) => outsideGit({ folder, machine: null });
  for (const d of ["notes/deep", "it's $(x) notes", "a [b] c", "x[1]/.git", "x[1]/docs", "a[/.git", "shop/docs", "broken/docs", "headless/.git", "locked/.git", "tree", "shop/a/b/c/d/e/f/g/h/i/j/k/l"]) fs.mkdirSync(at(d), { recursive: true });
  for (const d of ["shop", "broken"]) spawnSync("git", ["init", "-q", at(d)]);
  write("broken/.git/HEAD", "?"); // git then says "not a git repository" too
  write("tree/.git", "gitdir: /gone");
  fs.chmodSync(at("locked/.git"), 0);
  fs.symlinkSync(at("shop"), at("link"), "junction"); // some Windows machines refuse to follow it
  for (const d of ["notes/deep", "it's $(x) notes", "a [b] c"]) assert.equal(await outside(at(d)), true, d);
  try {
    for (const d of ["shop", "shop/docs", "broken", "broken/docs", "headless", "locked", "tree", "x[1]", "x[1]/docs", "a[", "link"]) assert.equal(await outside(at(d)), false, d);
  } finally { fs.chmodSync(at("locked/.git"), 0o700); }
  if (process.platform !== "win32") { // there, "../" goes up from the link
    const link = `/tmp/no-git-${process.pid}`; // two folders deep, for a target far deeper
    fs.symlinkSync(at("shop/a/b/c/d/e/f/g/h/i/j/k/l"), link);
    try { assert.equal(await outside(link), false, "a link into a repository"); } finally { fs.unlinkSync(link); }
    fs.symlinkSync("/gone/git", at("notes/.git")); assert.equal(await outside(at("notes/deep")), false, "a .git on a disk that is away");
  }

  // On another machine: one program, whatever the depth; its silence is no answer.
  const asked = [], answer = (said, folder = "/d".repeat(30)) => { globalThis.EXEC = async (...run) => { asked.push(run); if (said instanceof Error) throw said; return said; }; return outsideGit({ folder, machine: "build-box" }); };
  assert.equal(await answer({ code: 0, stdout: "", stderr: "" }), true);
  assert.equal(asked.length, 1, "its core refuses more than 16 at once"); assert.equal(asked[0][1].at(-1), "/d".repeat(30)); assert.equal(asked[0][2].on, "build-box");
  for (const [folder, cmd] of [["C:\\Users\\x\\it's", "powershell.exe"], ["\\\\build-box\\notes", "powershell.exe"], ["/srv/notes", "sh"]]) {
    asked.length = 0; await answer({ code: 0, stdout: "", stderr: "" }, folder);
    assert.equal(asked[0][0], cmd, folder); assert.equal(asked[0][2].cwd ?? folder, folder);
    assert.deepEqual(asked[0][1].filter((a) => a.includes(folder)), cmd === "sh" ? [folder] : [], "an argument or the current folder, never in the script");
  }
  await assert.rejects(answer(new Error("build-box is unreachable")), /unreachable/);
  await assert.rejects(answer({ code: 124, stdout: "", stderr: "" }), /124/);
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
console.log("no-git check: ok");
