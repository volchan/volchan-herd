// Self-check of LIST_PORTS (netstat and lsof rows turned into ss rows), parsePorts and the URL queue's lines: node mods/port-forward/ports.check.mjs
// @ts-nocheck: a Node script (fs, assert, child_process, import.meta.url), not Herdr runtime code: the mod's jsconfig has no Node types.
import fs from "fs"; import os from "os"; import path from "path"; import assert from "assert"; import { execFileSync, spawnSync } from "child_process";

const src = fs.readFileSync(new URL("./main.js", import.meta.url), "utf8");
const literal = (name, vars = {}) => new Function(...Object.keys(vars), `return \`${new RegExp(`const ${name} = \`([\\s\\S]*?)\`;`).exec(src)[1]}\`;`)(...Object.values(vars));
const IGNORED_PROCESSES = new Function(`${/const IGNORED_PROCESSES = .*;/.exec(src)[0]} return IGNORED_PROCESSES;`)();
const parsePorts = new Function("IGNORED_PROCESSES", `${/function parsePorts[\s\S]*?\n}\n/.exec(src)[0]}; return parsePorts;`)(IGNORED_PROCESSES);
const LIST_PORTS = literal("LIST_PORTS");
const localPorts = new Function("MOVES", "RANDOM", `${/function localPorts[\s\S]*?\n}\n/.exec(src)[0]}; return localPorts;`)(8, 8);
assert.deepStrictEqual(localPorts(3000, false), [3000], "a dev server keeps its number");
const plan = localPorts(54222, true, () => 0.5);
assert.deepStrictEqual(plan.slice(0, 9), [54222, 54223, 54224, 54225, 54226, 54227, 54228, 54229, 54230], "a review tries the next ports first");
assert.ok(plan.length === 17 && plan.slice(9).every((q) => q === 25000), "then picks below Windows' reserved dynamic ranges");
assert.ok(localPorts(54222, true).slice(9).every((q) => q >= 20000 && q < 30000), "random picks stay in 20000-29999");

const flat = (out) => [...parsePorts(out)].map(([p, { to, proc }]) => [p, to, proc]);
// Windows rows (the PowerShell branch strips .exe): the process name too, on any port.
assert.deepEqual(flat('LISTEN 0 0 127.0.0.1:52114 0.0.0.0:* users:(("plannotator",pid=88,fd=0))'), [[52114, "127.0.0.1", "plannotator"]]);

// The URL queue: any remote process can write it, so only Claude's https pages are accepted, and a folder is kept only when absolute and clean.
const KINDS = new Function(`${/const KINDS = .*;/.exec(src)[0]} return KINDS;`)();
const queued = new Function("KINDS", `${/function queued[\s\S]*?\n}\n/.exec(src)[0]}; return queued;`)(KINDS);
const QUEUED_URL = new Function(`${/const QUEUED_URL = .*;/.exec(src)[0]} return QUEUED_URL;`)();
assert.deepEqual(queued("https://claude.ai/a\tclaude\t/home/me/app"), { url: "https://claude.ai/a", kind: "claude", folder: "/home/me/app" });
assert.deepEqual(queued(" https://claude.ai/a "), { url: "https://claude.ai/a", kind: "all", folder: null }, "the URL alone");
assert.deepEqual(queued("u\tweird\tC:\\code"), { url: "u", kind: "all", folder: "C:\\code" }, "unknown kind: all; a Windows folder is absolute");
assert.equal(queued("u\tall\trelative/dir").folder, null);
assert.equal(queued("u\tall\t/a\nb").folder, null, "control characters");
assert.equal(queued(`u\tall\t/${"a".repeat(4096)}`).folder, null, "too long");
assert.equal(queued("\tplannotator\t/repo").kind, "plannotator");
for (const c of ["\u202e", "\u2066", "\u200b", "\u0085", "\u2028"]) assert.equal(queued(`https://claude.ai/x\tall\t/repo${c}x`).folder, null, "a character that hides or reorders text");
assert.ok(QUEUED_URL.test("https://claude.ai/artifact/1?x=2#y"));
assert.ok(QUEUED_URL.test("https://console.anthropic.com/settings"));
for (const bad of ["http://claude.ai/a", "https://claude.ai.evil.com/a", "https://claude.ai/a;rm -rf", "https://claude.ai/$(id)", "https://evil.com/claude.ai/"]) assert.ok(!QUEUED_URL.test(bad), bad);

// What a queued line may do: only an artifact's own address opens by itself, the other accepted pages ask, a review is only announced.
const line = (name) => new RegExp(`const ${name} = .*;`).exec(src)[0];
const { decide, announced, REVIEW_URL } = new Function(`${["QUEUED_URL", "ARTIFACT", "REVIEW_URL", "DOT_SEGMENT", "URL_MAX", "KINDS"].map(line).join("\n")}
${/function decide[\s\S]*?\n}\n/.exec(src)[0]} ${/function announced[\s\S]*?\n}\n/.exec(src)[0]} return { decide, announced, REVIEW_URL };`)();
const what = (text) => decide(queued(text));
assert.equal(what("https://claude.ai/artifact/S9kV-x_1\tclaude\t/repo"), "open");
assert.equal(what("https://claude.ai/code/artifact/S9kVx"), "open");
for (const page of ["https://claude.ai/oauth/authorize?client_id=x&redirect_uri=http://localhost:8080/cb&state=1",
  "https://claude.ai/artifact/abc/oauth", "https://claude.ai/artifact/abc?next=/oauth/authorize", "https://claude.ai/artifact/abc#x", "https://claude.ai/artifact/",
  "https://claude.ai/x/artifact/abc", "https://claude.ai/", "https://console.anthropic.com/artifact/abc", "https://console.anthropic.com/oauth/authorize"]) {
  assert.equal(what(page), "ask", page);
  assert.equal(what(`${page}\tclaude\t/repo`), "ask", `${page}: the line's kind opens nothing`);
}
for (const bad of ["https://claude.ai.evil.com/artifact/abc", "https://claude.ai@evil.example/artifact/abc", "https://evil.com/https://claude.ai/artifact/abc", "https://claude.ai:8443/artifact/abc", "http://claude.ai/artifact/abc", "https://сlaude.ai/artifact/abc",
  "https://claude.ai/artifact/abc/../../oauth/authorize", "https://claude.ai/artifact/%2e%2E?x=1", "https://claude.ai/./x", "javascript:alert(1)", "", `https://claude.ai/${"a".repeat(2048)}`]) assert.equal(what(bad), null, bad);
assert.equal(what("https://claude.ai/x?next=/../y"), "ask", "dots after the ? are no path");
// Older herdr-open-url: a review on a free port came as "all", or as the address alone.
for (const l of ["http://localhost:52114/\tplannotator\t/repo", "http://localhost:52114\tall\t/repo", "http://127.0.0.1:19432/"]) assert.equal(what(l), "review", l);
for (const bad of ["https://claude.ai/artifact/abc", "http://localhost.evil.com:52114/", "http://localhost:52114.evil.com/", "http://localhost/", ""]) assert.equal(what(`${bad}\tplannotator\t/repo`), null, `announces no port: ${bad}`);

// A review opens only on the port a fresh line announced, once, and only where a Plannotator listens.
const fwd = new Map([[52114, { local: 52115, review: true }], [3000, { local: 3000, review: false }]]), at = 1e6;
const plans = (...ports) => new Map(ports.map((p) => [p, { folder: "/repo", at }]));
assert.equal(Number(REVIEW_URL.exec("http://127.0.0.1:52114")[1]), 52114);
assert.deepEqual(announced(new Map(), fwd, at), [], "a process merely named plannotator: a chip");
assert.deepEqual(announced(plans(52999), fwd, at), [], "another port was announced");
assert.deepEqual(announced(plans(3000), fwd, at), [], "announced, but no Plannotator there");
let p = plans(52114);
assert.deepEqual(announced(p, fwd, at + 29999), [{ local: 52115, folder: "/repo" }], "at its port here");
assert.deepEqual(announced(p, fwd, at + 29999), [], "one line, one page");
p = plans(52114);
assert.deepEqual(announced(p, new Map(), at + 15000), [], "the line came first...");
assert.deepEqual(announced(p, fwd, at + 20000).length, 1, "...it opens once the port is forwarded");
p = plans(52114);
assert.deepEqual([announced(p, fwd, at + 30000), p.size], [[], 0], "too old, dropped");

// The rest runs LIST_PORTS with stand-in tools.
if (process.platform === "win32") { console.log("ports check: skipped from the port listing on, it needs a POSIX sh"); process.exit(2); }
const bin = fs.mkdtempSync(path.join(os.tmpdir(), "ports-check-"));
const fake = (name, out, code = 0) => fs.writeFileSync(path.join(bin, name), `#!/bin/sh\ncat <<'EOF'\n${out}\nEOF\nexit ${code}\n`, { mode: 0o755 });
for (const tool of ["awk", "cat", "sed"]) fs.symlinkSync(execFileSync("/bin/sh", ["-c", `command -v ${tool}`]).toString().trim(), path.join(bin, tool));
const list = (uname) => { fake("uname", uname); return spawnSync("/bin/sh", ["-c", LIST_PORTS], { env: { PATH: bin } }); };

// Only processes under herdr-core (started in Herdr terminals) count: not launchd's postgres, VS Code's helper or docker-proxy.
fake("ps", `    1     0 /sbin/launchd
   10     1 /Users/me/.local/share/herdr-core/active/Herdr Core.app/Contents/MacOS/herdr-core
   11    10 /bin/zsh
 1235     1 /opt/homebrew/opt/postgresql/bin/postgres
 2000    11 node
 2100   900 /Applications/Visual Studio Code.app/Contents/Frameworks/Code Helper.app/Contents/MacOS/Code Helper
 2200  2000 python3
59530    11 python3
 1403    11 claude
 1404    11 2.1.357
59531    11 python3
    7    11 node
  900     1 docker-proxy
 4242   800 plannotator`);
// Detached from its terminal (systemd-run, setsid) but still carrying HC_TERMINAL_ID: counts on Linux.
fake("grep", "/proc/4242/environ");
fake("netstat", `Active Internet connections (only servers)
Proto Recv-Q Send-Q Local Address           Foreign Address         State       PID/Program name
tcp        0      0 127.0.0.1:20150         0.0.0.0:*               LISTEN      59530/python3
tcp        0      0 0.0.0.0:22              0.0.0.0:*               LISTEN      -
tcp        0      0 127.0.0.1:38427         0.0.0.0:*               LISTEN      1403/claude
tcp        0      0 127.0.0.1:36557         0.0.0.0:*               LISTEN      1404/2.1.357
tcp6       0      0 ::1:20151               :::*                    LISTEN      59531/python3
tcp6       0      0 :::5173                 :::*                    LISTEN      7/node
tcp        0      0 0.0.0.0:3001            0.0.0.0:*               LISTEN      900/docker-proxy
tcp        0      0 127.0.0.1:19432         0.0.0.0:*               LISTEN      4242/plannotator`);
let r = list("Linux");
assert.equal(r.status, 0);
assert.deepEqual(flat(r.stdout.toString()), [[20150, "127.0.0.1", "python3"], [20151, "[::1]", "python3"], [5173, "[::1]", "node"], [19432, "127.0.0.1", "plannotator"]]);

fake("netstat", "netstat: invalid option -- 'p'", 1);
assert.equal(list("Linux").status, 3, "a netstat without -p is a failure, not an empty list");

fake("lsof", `COMMAND        PID USER   FD   TYPE             DEVICE SIZE/OFF NODE NAME
postgres      1235 me      7u  IPv6 0x1111111111111111      0t0  TCP [::1]:5432 (LISTEN)
node          2000 me     23u  IPv6 0x2222222222222222      0t0  TCP *:3000 (LISTEN)
Code\\x20Helper 2100 me     40u  IPv4 0x3333333333333333      0t0  TCP 127.0.0.1:4100 (LISTEN)
python3       2200 me      3u  IPv4 0x4444444444444444      0t0  TCP *:8000 (LISTEN)
plannotator   4242 me      9u  IPv4 0x5555555555555555      0t0  TCP 127.0.0.1:19432 (LISTEN)`);
// Detached on macOS too (its shell gone, adopted by launchd): ps -E shows HC_TERMINAL_ID in its environment.
const tree = fs.readFileSync(path.join(bin, "ps"), "utf8");
fs.writeFileSync(path.join(bin, "ps"), `#!/bin/sh
if [ "$1" = -wwEax ]; then cat <<'END'
 4242 plannotator annotate plan.md TERM=xterm-256color HC_TERMINAL_ID=t1j
 1235 /opt/homebrew/opt/postgresql/bin/postgres -D /opt/homebrew/var/postgresql PATH=/usr/bin
END
exit 0; fi
${tree.replace(/^#!\/bin\/sh\n/, "")}`, { mode: 0o755 });
r = list("Darwin");
assert.equal(r.status, 0);
assert.deepEqual(flat(r.stdout.toString()), [[3000, "[::1]", "node"], [8000, "127.0.0.1", "python3"], [19432, "127.0.0.1", "plannotator"]], "Plannotator found by its process name");

assert.equal(list("FreeBSD").status, 3);
fs.unlinkSync(path.join(bin, "lsof"));
assert.equal(list("Darwin").status, 3, "no lsof");
// The ports part runs in a subshell after the URL queue's: the whole script must still parse.
assert.equal(spawnSync("/bin/sh", ["-n", "-c", literal("TAKE_URLS_AND_PORTS", { TAKE_URLS: literal("TAKE_URLS"), SEP: "x", LIST_PORTS })]).status, 0);
fs.rmSync(bin, { recursive: true });
console.log("ports check: ok");
