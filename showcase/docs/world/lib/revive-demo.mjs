// DEMO engine for the Revive dialog in /tmp/hdemo: fictive sessions on the demo terminals. Changes nothing.
// Flag files in $HOME/demo-sel:
//   revive-setup-missing: the setup reads as incomplete (Claude Code hooks and shell block missing), in list --setup and doctor.
//   revive-worktree: the acme-web/wishlist session reads as a running Codex with a worktree preview.
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";

const [cmd, ...args] = process.argv.slice(2);
const HOME = process.env.HOME ?? "/tmp/hdemo";
const flag = (name) => existsSync(`${HOME}/demo-sel/${name}`);
const out = (data) => process.stdout.write(JSON.stringify(data) + "\n");
const live = {};
try {
  const ls = JSON.parse(execFileSync(`${HOME}/.local/bin/hc`, ["ls", "--json"], { encoding: "utf8" }));
  for (const t of ls.terminals ?? ls) live[t.address] = t;
} catch {}
const now = Date.now(), min = 60000, day = 24 * 60 * min;
const W = `${HOME}/code`;
const rec = (agent, session, cwd, extra = {}) => ({ agent, session, cwd, flags: [], needs: [], transcript: null, shell: 4100, since: null,
  at: now - 3 * 60 * min, resumed: null, failed: null, auto: true, ...extra });
const find = (where) => Object.values(live).find((t) => t.agent === "claude-code" && JSON.stringify(t).includes(where))?.address;
const shell = (space, fallback) => Object.values(live).find((t) => t.agent === "zsh" && (t.where ?? "").startsWith(`${space} /`))?.address ?? fallback;

const wish = find("wishlist"), hook = find("webhook"), auto = find("autoscaling");
const lostAt = shell("billing-api", "t2"), stopAt = shell("infra", "t3"), docsAt = shell("docs", "t4");
const codexFocus = flag("revive-worktree");
const S = {
  wish: codexFocus ? "019b2e4a-6c1d-7f30-a8e2-4b5c6d7e8f90" : "9c1f2a7e-5b2d-4c11-9a0e-1f2e3d4c5b6a",
  hook: "4e8b0c21-7d3f-4a90-b1e2-6c5d4f3a2b10",
  auto: "b7a6c5d4-e3f2-4a1b-9c8d-7e6f5a4b3c2d",
  lost: "0193f4c2-8a7b-7e10-b3d4-5f6a7b8c9d0e",
  stop: "2d4f6a8c-1b3e-4c5d-8e7f-9a0b1c2d3e4f",
  open: "ses_5f2a9c1e7b3d4a60",
};
const WT = "7c2e9a41-3b5d-4f60-8a1e-2d3c4b5a6f70";
const worktree = {
  id: WT, root: `${W}/acme-web`, commit: "3f9a1c2e7b4d5a6c8e0f1a2b3c4d5e6f7a8b9c0d", branch: "feat/wishlist",
  common: `${W}/acme-web/.git`, changes: { staged: 1, unstaged: 2, untracked: 1 }, statusKey: "0".repeat(64),
  suggestedBranch: "feat/wishlist-sharing", reservation: `${W}/revive-${WT}`, target: `${W}/revive-${WT}/worktree`,
  folder: `${W}/revive-${WT}/worktree`, rootFallback: false,
};

function list() {
  const focus = args.includes("--focus") ? args[args.indexOf("--focus") + 1] : null;
  const entries = [];
  if (wish) entries.push({ address: wish, where: "acme-web / wishlist", title: codexFocus ? "codex" : "claude", pid: live[wish]?.pid ?? 0,
    live: codexFocus ? "codex" : "claude", state: "running", forkable: true,
    rec: codexFocus ? rec("codex", S.wish, `${W}/acme-web`, { flags: ["--model", "gpt-5.5"] })
      : rec("claude", S.wish, `${W}/acme-web`, { flags: ["--model", "opus", "--permission-mode", "acceptEdits"] }),
    ...(codexFocus && focus === wish && args.includes("--worktree") && { worktree }) });
  if (hook) entries.push({ address: hook, where: "billing-api / webhook retries", title: "claude", pid: live[hook]?.pid ?? 0, live: "claude",
    rec: rec("claude", S.hook, `${W}/billing-api`, { resumed: now - 12 * min }), state: "running" });
  if (auto) entries.push({ address: auto, where: "infra / autoscaling review", title: "claude", pid: live[auto]?.pid ?? 0, live: "claude",
    rec: rec("claude", S.auto, `${W}/infra`, { auto: false, resumed: now - 12 * min }), state: "running" });
  entries.push({ address: lostAt, where: "billing-api / 1", title: "zsh", pid: 0, live: null,
    rec: rec("codex", S.lost, `${W}/billing-api`, { at: now - 26 * 60 * min }), state: "lost", ...(focus === lostAt && { forkable: true }) });
  entries.push({ address: stopAt, where: "infra / 1", title: "zsh", pid: 0, live: null,
    rec: rec("claude", S.stop, `${W}/infra`, { at: now - 5 * 60 * min }), state: "interrupted", ...(focus === stopAt && { forkable: true }) });
  const ready = !flag("revive-setup-missing");
  const data = { entries };
  if (args.includes("--setup")) data.setup = { engine: `${HOME}/.config/herdr-app/mods/revive/revive.mjs`,
    claude: ready, codex: true, pi: null, omp: null, droid: null, cursor: null, copilot: null, agy: null, grok: null, muse: null,
    opencode: true, shell: { zsh: ready, bash: false } };
  out(data);
}

function recovery() {
  const row = (address, where, r, state, group, reason, extra = {}) => ({ address, where, title: "zsh", pid: 0, live: null,
    rec: r, state, group, reason, key: `${address}-${r.session.slice(0, 8)}`, ...extra });
  const rows = [
    row(lostAt, "billing-api / 1", rec("codex", S.lost, `${W}/billing-api`), "lost", "recoverable", "Terminal restarted", { action: "resume", warning: "" }),
    row(stopAt, "infra / 1", rec("claude", S.stop, `${W}/infra`, { flags: ["--model", "sonnet"] }), "interrupted", "recoverable", "Agent interrupted", { action: "resume", warning: "" }),
    row(docsAt, "docs / 1", rec("opencode", S.open, `${W}/handbook`), "lost", "missing", "Working folder is missing.", { action: "forget" }),
  ];
  if (wish) rows.push(row(wish, "acme-web / wishlist", rec("claude", S.wish, `${W}/acme-web`), "running", "running", "Active in this terminal", { live: "claude" }));
  if (hook) rows.push(row(hook, "billing-api / webhook retries", rec("claude", S.hook, `${W}/billing-api`), "running", "running", "Active in this terminal", { live: "claude" }));
  out({ entries: rows });
}

const git = (dir, ref) => ({ worktree: `${W}/${dir}`, ref });
const snapshots = {
  "5b1e8c2a-4d6f-4a3b-9e1c-7f2a8d3b6c40": { name: "Billing release", created: new Date(now - 2 * day + 95 * min).toISOString(), entries: [
    { agent: "claude", session: S.hook, cwd: `${W}/billing-api`, flags: ["--model", "opus"], terminal: hook ?? "t5", workspace: "billing-api", git: git("billing-api", "release/2.4"), reason: null },
    { agent: "codex", session: S.lost, cwd: `${W}/billing-api`, flags: [], terminal: lostAt, workspace: "billing-api", git: git("billing-api", "release/2.4"), reason: null },
    { agent: "opencode", session: S.open, cwd: `${W}/acme-web`, flags: [], terminal: wish ?? "t1", workspace: "acme-web", git: git("acme-web", "main"), reason: null },
  ] },
  "a3c7e9f1-2b4d-4c6e-8a0b-1d3f5a7c9e20": { name: "Infra review", created: new Date(now - 6 * day + 40 * min).toISOString(), entries: [
    { agent: "claude", session: S.auto, cwd: `${W}/infra`, flags: ["--model", "sonnet"], terminal: auto ?? "t6", workspace: "infra", git: git("infra", "autoscaling"), reason: null },
    { agent: "claude", session: S.stop, cwd: `${W}/infra`, flags: [], terminal: stopAt, workspace: "infra", git: git("infra", "autoscaling"), reason: null },
  ] },
};

const messages = {
  pre: "This machine is about to be rebooted. Move files which should survive out of /tmp, and be ready to restore background processes.",
  post: "This thread was restored after the machine rebooted. If you had ongoing work, you can resume it. If you moved files out of /tmp before the reboot to keep them, move them back and remove the extra copies. Background processes you were running didn't survive; restart any you still need.",
};

switch (cmd) {
  case "list": list(); break;
  case "recovery": if (!args.length) recovery(); break;
  case "snapshot-list": out(Object.entries(snapshots).map(([id, s]) => ({ id, name: s.name, created: s.created, count: s.entries.length }))); break;
  case "snapshot-show":
    if (!snapshots[args[0]]) { process.stderr.write("This snapshot is missing, damaged, or has been edited.\n"); process.exit(1); }
    out({ version: 1, id: args[0], ...snapshots[args[0]] });
    break;
  case "messages": out({ ...messages, postOn: true, defaults: messages }); break;
  case "doctor": {
    const ready = !flag("revive-setup-missing");
    out({ engine: `${HOME}/.config/herdr-app/mods/revive/revive.mjs`, claude: ready, grok: null, codex: true, droid: null, cursor: null, copilot: null,
      agy: null, pi: null, omp: null, muse: null, opencode: true, shell: { zsh: ready, bash: false }, unremembered: 0 });
    break;
  }
}
