// Self-check of claude-accounts.js with a fake home (profiles: zsh folder hook, fish, PowerShell; programs.json) and a
// fake `claude`: node lib/claude-accounts.check.mjs   (macOS or Linux)
import fs from "fs"; import os from "os"; import path from "path"; import assert from "assert"; import { pathToFileURL } from "url"; import { spawnSync } from "child_process";

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "claude-accounts-check-"));
const H = path.join(tmp, "home"), APP = path.join(H, ".config/herdr-app"), BIN = path.join(tmp, "bin");
const write = (f, text) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text); };
for (const d of [".claude", ".claude-old", ".config/claude-fish", "work claude", ".claude-ps", ".claude-prog"]) fs.mkdirSync(path.join(H, d), { recursive: true });
write(path.join(H, ".claude-work/.claude.json"), "{}");
write(path.join(H, ".claude-ps/.claude.json"), JSON.stringify({ oauthAccount: { organizationName: "Ps Org" } }));
write(path.join(H, ".zshrc"), `# export CLAUDE_CONFIG_DIR=/commented/out
claude_account() {
  case "$PWD" in
    "$HOME"/perso*) unset CLAUDE_CONFIG_DIR ;;
    "$HOME"/client*) export CLAUDE_CONFIG_DIR="$HOME/work claude" ;;
    *) export CLAUDE_CONFIG_DIR=~/.claude-work ;;
  esac
  [ -n "$CLAUDE_CONFIG_DIR" ] && echo "\${CLAUDE_CONFIG_DIR:-none}"
}
alias claude-home='CLAUDE_CONFIG_DIR=~/.claude/ claude'
alias claude-gone='CLAUDE_CONFIG_DIR=$HOME/.claude-gone claude'
alias claude-var='CLAUDE_CONFIG_DIR=$OTHER/x claude'
`);
write(path.join(H, ".config/fish/config.fish"), "set -gx CLAUDE_CONFIG_DIR ~/.config/claude-fish\nset -e CLAUDE_CONFIG_DIR\n");
write(path.join(H, "Documents/PowerShell/Microsoft.PowerShell_profile.ps1"),
  "$env:CLAUDE_CONFIG_DIR = \"$env:USERPROFILE/.claude-ps\"\nRemove-Item Env:CLAUDE_CONFIG_DIR -ErrorAction SilentlyContinue\n");
write(path.join(APP, "programs.json"), JSON.stringify({ programs: { "claude-prog": { run: ["env", `CLAUDE_CONFIG_DIR=${H}/.claude-prog`, "claude"] },
  "claude-sh": { run: ["sh", "-c", "CLAUDE_CONFIG_DIR=~/.claude-prog claude"] }, "claude-ssh": { run: ["ssh", "build-box", "CLAUDE_CONFIG_DIR=~/.claude-prog claude"] },
  "claude-space": { run: ["env", "-u", "CLAUDECODE", "A=1", `CLAUDE_CONFIG_DIR=${H}/my claude`, "claude"] },
  "claude-options": { run: ["env", "-C", "/tmp", "--unset", "CLAUDECODE", `CLAUDE_CONFIG_DIR=${H}/my claude`, "claude"] },
  "claude-split": { run: ["env", "-S", "CLAUDE_CONFIG_DIR=~/.claude-prog claude"] } } }));
// The fake claude: one organisation per folder, the prog account signed out; the work one has the connector twice.
write(path.join(BIN, "claude"), `#!/bin/sh
d=\${CLAUDE_CONFIG_DIR-unset}
case "$1 $2" in
  "auth status") case "$d" in
    unset) echo '{"loggedIn": true, "orgName": "Home Org", "loginExpiresAt": "2027-01-14T23:16:43.520Z"}' ;;
    *prog) echo '{"loggedIn": false}' ;;
    *) printf '{\\n  "loggedIn": true,\\n  "orgName": "%s"\\n}\\n' "$(basename "$d")" ;;
  esac ;;
  "mcp list") case "$d" in *work) printf 'claude.ai Atimeus MCP: https://x - ! Needs authentication\\nclaude.ai atimeus: https://y - ✔ Connected\\n' ;; esac ;;
esac
`);
fs.chmodSync(path.join(BIN, "claude"), 0o755);

const runs = [];
write(path.join(tmp, "herdr.mjs"), `import { spawnSync } from "child_process"; import fs from "fs";
export const home = () => ${JSON.stringify(H)};
export const appHome = () => ${JSON.stringify(APP)};
export const window = () => ({ platform: process.env.FAKE_OS ?? "macos" });
export const readTextFile = async (p) => { try { return fs.readFileSync(p, "utf8"); } catch { return null; } };
export const writeTextFile = async (p, text) => { fs.writeFileSync(p, text); return null; };
export const run = (name, args) => { globalThis.RUNS.push([name, args]); return null; };
export const exec = async (cmd, args) => {
  const r = spawnSync(cmd, args, { encoding: "utf8", env: { ...process.env, HOME: ${JSON.stringify(H)}, PATH: ${JSON.stringify(BIN)} + ":/usr/bin:/bin", CLAUDE_CONFIG_DIR: "/from/the/profile" } });
  return { code: r.status, stdout: r.stdout, stderr: r.stderr };
};`);
globalThis.RUNS = runs;
fs.writeFileSync(path.join(tmp, "ca.mjs"), fs.readFileSync(new URL("./claude-accounts.js", import.meta.url), "utf8").replace('from "herdr"', 'from "./herdr.mjs"'));
const ca = await import(pathToFileURL(path.join(tmp, "ca.mjs")).href);

try {
  assert.equal(ca.expandDir("~/.claude-x/", "/h"), "/h/.claude-x");
  assert.equal(ca.expandDir("$env:USERPROFILE\\.claude-x", "C:\\Users\\a"), "C:\\Users\\a\\.claude-x");
  assert.equal(ca.expandDir("$OTHER/x", "/h"), null);
  assert.equal(ca.expandDir("-ErrorAction", "/h"), null);
  assert.deepEqual(ca.dirsIn(["CLAUDE_CONFIG_DIR=/a claude; unset CLAUDE_CONFIG_DIR; echo $CLAUDE_CONFIG_DIR", "# CLAUDE_CONFIG_DIR=/b"], "/h"), ["/a"]);

  // Rules by folder: the deepest wins, a sibling with the same start doesn't, Windows without case, else the default.
  const cfg = ca.parseRules(JSON.stringify({ default: "/acc/home", rules: [{ folder: "/u/code", dir: "/acc/work", label: "Work" }, { folder: "/u/code/oss", dir: "" },
    { folder: "C:\\Users\\me\\Acme", dir: "C:\\Users\\me\\.claude-acme" }, { folder: "relative", dir: "/x" }, { folder: "/bad", dir: "rel" }, { folder: "/ctl\u0007", dir: "" }] }));
  assert.deepEqual(cfg.rules.map((r) => r.folder), ["/u/code", "/u/code/oss", "C:\\Users\\me\\Acme"]);
  assert.equal(cfg.rules[0].label, "Work");
  assert.deepEqual(ca.parseRules("nope"), { default: "", rules: [] });
  assert.equal(ca.ruleFor(cfg, "/u/code/oss/sdk").dir, "");
  assert.equal(ca.ruleFor(cfg, "/u/code/app").rule.folder, "/u/code");
  assert.equal(ca.ruleFor(cfg, "/u/code").level, "rule");
  assert.deepEqual(ca.ruleFor(cfg, "/u/codex"), { level: "default", rule: null, dir: "/acc/home" });
  assert.equal(ca.ruleFor(cfg, "c:/users/ME/acme/api").dir, "C:\\Users\\me\\.claude-acme");
  assert.equal(ca.ruleFor(cfg, null).level, "default");

  // The same as each shell writes it; signing in with PowerShell, no profile.
  assert(ca.shellOf(cfg).includes("'/u/code/oss/'*) __herdr_d='' ;;") && !ca.shellOf(cfg).includes("Acme"));
  const ps = ca.psOf({ default: "", rules: [{ folder: "C:\\Users\\o'k\\[x]", dir: "C:\\Users\\o'k\\.claude-x" }, { folder: "C:\\Users\\o'k\\[x]\\deep", dir: "" }, { folder: "/u", dir: "" }] });
  assert(ps.includes("  if ($p -like 'C:\\Users\\o''k\\`[x`]\\deep\\*') { $d = '' }\n  elseif ($p -like 'C:\\Users\\o''k\\`[x`]\\*') { $d = 'C:\\Users\\o''k\\.claude-x' }"), ps);
  assert(!ps.includes("'/u"));
  assert(ps.includes("if ($env:CLAUDECODE) { return }"));
  // A hook arm `/x|/x/*)` is one folder.
  assert.deepEqual(ca.caseArms('case "$PWD" in\n  /Users/me/code/oss|/Users/me/code/oss/*) unset CLAUDE_CONFIG_DIR ;;\n  *) export CLAUDE_CONFIG_DIR="$HOME/.claude-work" ;;\nesac', "/Users/me"), { folders: [{ folder: "/Users/me/code/oss", dir: "" }], fallback: "/Users/me/.claude-work" });

  assert.deepEqual(ca.signInArgv("C:\\Users\\o'k\\.claude-w", true).slice(0, 3), ["powershell", "-NoProfile", "-Command"]);
  assert(ca.signInArgv("C:\\Users\\o'k\\.claude-w", true)[3].startsWith("$env:CLAUDE_CONFIG_DIR = 'C:\\Users\\o''k\\.claude-w'; claude auth login"));
  assert(ca.signInArgv("", true)[3].startsWith("Remove-Item Env:CLAUDE_CONFIG_DIR"));
  // PowerShell: the profile's path and whether its policy runs it.
  assert.deepEqual(ca.psProbe("C:\\D\\p.ps1\r\nRemoteSigned\r\n"), { profile: "C:\\D\\p.ps1", runs: true });
  for (const p of ["Restricted", "AllSigned", ""]) assert.equal(ca.psProbe(`C:\\D\\p.ps1\r\n${p}`)?.runs, false, p);
  assert.equal(ca.psProbe(""), null);
  if (process.platform === "win32") {
    console.log("claude-accounts check: skipped from the accounts' list on, it needs a POSIX sh");
    fs.rmSync(tmp, { recursive: true });
    process.exit(2);
  }

  const dirs = await ca.accountDirs([`${H}/extra-missing`, "~/.claude-work"]);
  assert.deepEqual(dirs, ["", `${H}/.claude-ps`, `${H}/.claude-work`, `${H}/work claude`, `${H}/.claude-gone`, `${H}/.config/claude-fish`, `${H}/.claude-prog`, `${H}/my claude`, `${H}/extra-missing`], dirs.join("\n"));

  const accounts = await ca.claudeAccounts({ mcp: "atim" });
  const by = Object.fromEntries(accounts.map((a) => [a.dir.replace(H, "~"), a]));
  // Missing folders are left out; the default one runs with CLAUDE_CONFIG_DIR unset, whatever the environment had.
  assert.deepEqual(Object.keys(by), ["", "~/.claude-ps", "~/.claude-work", "~/work claude", "~/.config/claude-fish", "~/.claude-prog"]);
  assert.deepEqual(by[""], { dir: "", path: `${H}/.claude`, label: "Home Org", org: "Home Org", logged: true, expiresAt: Date.parse("2027-01-14T23:16:43.520Z"), mcp: "" });
  assert.equal(by["~/.claude-work"].mcp, "claude.ai atimeus: https://y - ✔ Connected");
  assert.equal(by["~/.claude-ps"].label, ".claude-ps");
  assert.equal(by["~/.claude-prog"].logged, false);
  assert.equal(by["~/.claude-prog"].label, ".claude-prog");
  assert.equal("mcp" in (await ca.claudeAccounts())[0], false);
  // Only the accounts asked about: the connector of the chosen one, the default one however written.
  const one = await ca.claudeAccounts({ dirs: [`${H}/.claude-work`], mcp: "atim" });
  assert.deepEqual(one.map((a) => [a.dir, a.mcp]), [[`${H}/.claude-work`, "claude.ai atimeus: https://y - ✔ Connected"]]);
  assert.deepEqual((await ca.claudeAccounts({ dirs: ["", `${H}/.claude/`, `${H}/missing`] })).map((a) => a.label), ["Home Org", "Home Org"]);

  assert.equal(ca.findAccount(accounts, `${H}/.claude/`)?.dir, "");
  assert.equal(ca.findAccount(accounts, `${H}/.claude-work/`)?.org, ".claude-work");
  assert.equal(ca.findAccount(accounts, "/nowhere"), null);

  // Sign in with sh: the account set in the command, the default one unset.
  const sh = ca.signInArgv(`${H}/work claude`, false);
  const env = (dir) => spawnSync("sh", ["-c", ca.signInArgv(dir, false)[2].replace(/exec "\$c" auth login$/, 'printf %s "${CLAUDE_CONFIG_DIR-unset}"'), "sh", dir],
    { encoding: "utf8", env: { ...process.env, CLAUDE_CONFIG_DIR: "/from/the/profile" } }).stdout;
  assert.equal(sh[0], "sh");
  assert.equal(env(`${H}/work claude`), `${H}/work claude`);
  assert.equal(env(""), "unset");
  ca.signIn("");
  assert.deepEqual(runs[0], ["terminal.open", { argv: ca.signInArgv(""), folder: H, name: "Claude" }]);

  // The generated sh, run by sh (and dash) in real folders, one named with ' and *: the same account as ruleFor; a value
  // set from elsewhere stays, its own is replaced after a cd.
  const real = (p) => { fs.mkdirSync(p, { recursive: true }); return fs.realpathSync(p); };
  const top = real(path.join(tmp, "w", "acme")), sub = real(path.join(top, "o'k *x")), sib = real(path.join(tmp, "w", "acmex")), deep = real(path.join(sub, "deep"));
  const rules = { default: "", rules: [{ folder: top, dir: `${H}/.claude-acme` }, { folder: sub, dir: "" }, { folder: sib, dir: "/acc/sib" }] };
  fs.writeFileSync(path.join(tmp, "acc.sh"), ca.shellOf(rules));
  // zsh -f: not the real ~/.zshenv.
  const shells = ["sh", ...["dash", "bash", "zsh"].filter((x) => spawnSync("sh", ["-c", `command -v ${x}`]).status === 0)];
  const run = (shell, args, env) => spawnSync(shell, [...(shell === "zsh" ? ["-f"] : []), ...args], { encoding: "utf8", env: { HOME: H, ...env } });
  const inShell = (shell, dir, pre = "") => run(shell, ["-c", `${pre} . "$1"; cd "$2"; __herdr_claude_account; printf %s "\${CLAUDE_CONFIG_DIR-<unset>}"`, "x", path.join(tmp, "acc.sh"), dir], { PATH: "/usr/bin:/bin" });
  for (const shell of shells) {
    for (const dir of [top, sub, deep, sib, tmp]) {
      const want = ca.ruleFor(rules, dir).dir || "<unset>", got = inShell(shell, dir);
      assert.equal(got.stdout, want, `${shell} in ${dir}: ${got.stderr}`);
    }
    assert.equal(inShell(shell, top, "CLAUDE_CONFIG_DIR=/x; export CLAUDE_CONFIG_DIR;").stdout, "/x", `${shell}: an outside value wins`);
    const moved = run(shell, ["-c", '. "$1"; cd "$2"; __herdr_claude_account; cd "$3"; __herdr_claude_account; printf %s "${CLAUDE_CONFIG_DIR-<unset>}"', "x", path.join(tmp, "acc.sh"), top, sib], { PATH: "/usr/bin:/bin" });
    assert.equal(moved.stdout, "/acc/sib", `${shell}: its own value follows the folder`);
    const pinned = run(shell, ["-c", '. "$1"; cd "$2"; __herdr_claude_account; CLAUDECODE=1; export CLAUDECODE; cd "$3"; __herdr_claude_account; printf %s "${CLAUDE_CONFIG_DIR-<unset>}"', "x", path.join(tmp, "acc.sh"), top, sib], { PATH: "/usr/bin:/bin" });
    assert.equal(pinned.stdout, `${H}/.claude-acme`, `${shell}: inside a Claude Code session the account stays`);
    const typed = run(shell, ["-c", 'claude() { :; }; . "$1"; cd "$2"; type claude >/dev/null && claude && printf ok', "x", path.join(tmp, "acc.sh"), top], { PATH: `${BIN}:/usr/bin:/bin` });
    assert.equal(typed.status, 0, `${shell}: claude() runs: ${typed.stderr}`);
  }
  // writeRules: the files, and the marked line once at the top of .zshenv, .bashrc and the first login file.
  write(path.join(H, ".bashrc"), "echo mine\n");
  write(path.join(H, ".profile"), "echo login\n");
  await ca.writeRules(rules);
  await ca.writeRules(rules);
  const first = (f) => fs.readFileSync(path.join(H, f), "utf8").split("\n")[0];
  for (const f of [".zshenv", ".bashrc", ".profile"]) assert.equal(first(f), ca.HOOK_SH, f);
  assert.equal(fs.readFileSync(path.join(H, ".bashrc"), "utf8"), `${ca.HOOK_SH}\necho mine\n`);
  assert.equal(fs.readFileSync(path.join(H, ".zshenv"), "utf8").split(ca.MARK).length, 2);
  assert.equal(fs.readFileSync(path.join(H, ".local/state/herdr/claude-accounts.sh"), "utf8"), ca.shellOf(rules));
  assert.deepEqual((await ca.readRules()).cfg, ca.parseRules(JSON.stringify(rules)));
  // Their owner's only, those from before too; a folder that is a link stays as it is where it leads.
  const kept = path.join(H, ".local/state/herdr"), mode = (f) => (fs.statSync(f).mode & 0o777).toString(8), away = path.join(tmp, "away");
  const modes = () => ["", "claude-accounts.json", "claude-accounts.sh"].map((f) => mode(path.join(kept, f)));
  assert.deepEqual(modes(), ["700", "600", "600"]);
  for (const f of ["claude-accounts.json", "claude-accounts.sh"]) fs.chmodSync(path.join(kept, f), 0o644);
  fs.chmodSync(kept, 0o755);
  await ca.writeRules(rules);
  assert.deepEqual(modes(), ["700", "600", "600"]);
  fs.renameSync(kept, away);
  fs.chmodSync(away, 0o755);
  fs.symlinkSync(away, kept);
  await ca.writeRules(rules);
  assert.equal(mode(away), "755");
  fs.unlinkSync(kept);
  fs.renameSync(away, kept);
  const zsh = spawnSync("sh", ["-c", `. "$HOME/.zshenv"; cd "$1"; __herdr_claude_account; printf %s "$CLAUDE_CONFIG_DIR"`, "x", top], { encoding: "utf8", env: { HOME: H, PATH: "/usr/bin:/bin" } });
  assert.equal(zsh.stdout, `${H}/.claude-acme`, zsh.stderr);
  // A login file is swapped whole: its mode and a link to managed dotfiles stay, and no temp file is left. One that can't be
  // written stays as it was, and the save fails.
  const bashrc = path.join(H, ".bashrc"), dots = path.join(H, "dots/bashrc"), rcs = () => fs.readdirSync(H).filter((f) => f.startsWith(".herdr-rc"));
  write(dots, "echo managed\n");
  fs.chmodSync(dots, 0o600);
  fs.rmSync(bashrc);
  fs.symlinkSync("dots/bashrc", bashrc);
  await ca.writeRules(rules);
  assert.equal(fs.readlinkSync(bashrc), "dots/bashrc");
  assert.equal(fs.readFileSync(dots, "utf8"), `${ca.HOOK_SH}\necho managed\n`);
  assert.equal(fs.statSync(dots).mode & 0o777, 0o600);
  assert.deepEqual([rcs(), fs.readdirSync(path.join(H, "dots"))], [[], ["bashrc"]]);
  fs.writeFileSync(dots, "echo managed\n");
  fs.chmodSync(path.join(H, "dots"), 0o500);
  await assert.rejects(ca.writeRules(rules));
  fs.chmodSync(path.join(H, "dots"), 0o700);
  assert.equal(fs.readFileSync(dots, "utf8"), "echo managed\n");
  fs.rmSync(bashrc);
  write(bashrc, "echo mine\n");
  // A rule's account is listed before it is signed in (no .claude.json yet); realFolder follows links.
  assert((await ca.accountDirs()).includes(`${H}/.claude-acme`));
  fs.symlinkSync(top, path.join(tmp, "link"));
  assert.equal(await ca.realFolder(path.join(tmp, "link")), top);
  assert.equal(await ca.realFolder(path.join(tmp, "nowhere")), null);

  // Other ways: direnv's allowed .envrc files, a mise trusted config, the zsh hook, a swapper, aliases, a global export.
  const proj = real(path.join(tmp, "proj")), envrc = path.join(proj, ".envrc"), mise = real(path.join(tmp, "mproj"));
  write(envrc, `export CLAUDE_CONFIG_DIR="$HOME/.claude-acme"\n`);
  write(path.join(H, ".local/share/direnv/allow/abc"), `${envrc}\n`);
  write(path.join(mise, ".mise.toml"), `[env]\nCLAUDE_CONFIG_DIR = "~/.claude-globex"\n`);
  fs.mkdirSync(path.join(H, ".local/state/mise/trusted-configs"), { recursive: true });
  fs.symlinkSync(path.join(mise, ".mise.toml"), path.join(H, ".local/state/mise/trusted-configs/m"));
  write(path.join(BIN, "cswap"), "#!/bin/sh\n");
  fs.chmodSync(path.join(BIN, "cswap"), 0o755);
  const ways = await ca.otherWays();
  const way = (k) => ways.find((w) => w.kind === k);
  assert.deepEqual(way("direnv").folders, [{ folder: proj, dir: `${H}/.claude-acme` }]);
  assert.deepEqual(way("mise").folders, [{ folder: mise, dir: `${H}/.claude-globex` }]);
  assert.deepEqual(way("hook"), { kind: "hook", tool: "hook", where: ["~/.zshrc"], folders: [{ folder: `${H}/perso`, dir: "" }, { folder: `${H}/client`, dir: `${H}/work claude` }],
    fallback: `${H}/.claude-work`, shellOnly: true });
  assert.equal(way("swapper").tool, "cswap");
  assert.equal(way("alias").tool, "claude-home, claude-gone, claude-var");
  assert.deepEqual(ways.filter((w) => w.kind === "export").map((w) => w.where[0]), ["~/.config/fish/config.fish", "~/Documents/PowerShell/Microsoft.PowerShell_profile.ps1"]);
  assert.deepEqual(ca.caseArms('case "$PWD" in\n  ~/a|~/b/*) unset CLAUDE_CONFIG_DIR ;;\n  /c/x*y) export CLAUDE_CONFIG_DIR=/z ;;\nesac\n', "/h").folders, [{ folder: "/h/a", dir: "" }, { folder: "/h/b", dir: "" }]);
  console.log("claude-accounts check: ok");
} finally {
  fs.rmSync(tmp, { recursive: true });
}
