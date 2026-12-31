// @ts-nocheck
// Self-check of error-report.js: made-up names, paths, addresses and keys of every kind go in, none comes out, and each of
// its rules, of its kinds of keys too, is needed for that. setup/leaks.py refuses the same keys and addresses: node lib/error-report.check.mjs
import fs from "fs"; import os from "os"; import path from "path"; import assert from "assert"; import { spawnSync } from "child_process"; import { fileURLToPath, pathToFileURL } from "url";

const source = fs.readFileSync(new URL("./error-report.js", import.meta.url), "utf8");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "error-report-check-"));
let n = 0;
const load = async (text) => { const f = path.join(tmp, `r${n++}.mjs`); fs.writeFileSync(f, text); return import(pathToFileURL(f).href); };

// In pieces, so that no scanner takes this file for a leak.
const mail = "bob" + "@corp.io", ip = "100.101" + ".7.20", lan = "10.1" + ".2.3", owner = "volchan/volchan-herd".split("/")[0], mac = "/Users" + "/bob", linux = "/home" + "/j.doe", WIN = "C:\\Users\\", win = `${WIN}bob`;
const KEYS = ["gh" + "p_" + "a1B2".repeat(9), "github_" + "pat_" + "a1B2_".repeat(9), "gl" + "pat-abcdefghij0123456789", "sk-" + "ant-api03-" + "abcd1234".repeat(3), "sk-" + "proj-" + "abCD1234".repeat(5),
  "xox" + "b-1234567890-abcdef", "AK" + "IA" + "A1".repeat(8), "AI" + "za" + "abcdE".repeat(7), "ya" + "29.a0AfH6SMBx1234567890abcdefgh", "eyJ" + "hbGciOiJIUzI1NiJ9.eyJ" + "zdWIiOiIxMjM0NTY3ODkwIn0.dozjgNryP4J3jVmN",
  "hooks.slack" + ".com/services/T000/B000/XXXX", "calendar/ical/x/private-" + "0123456789abcdef01", "abcdefghijklmnopqrstuvwxyz" + "234567abcdefghijklmnopqrst", "A".repeat(76) + "AZ" + "DO" + "abcd",
  "-----BEGIN OPENSSH " + "PRIVATE KEY-----\nb3BlbnNzaC1rZXk\nAAAAseCReT\n-----END OPENSSH " + "PRIVATE KEY-----"];
/** Those leaks.py doesn't look for. */
const MORE_KEYS = ["xapp" + "-1-A0-" + "abCD1234".repeat(3), "np" + "m_" + "a1B2".repeat(9), "sk" + "_live_" + "a1B2".repeat(6), "gl" + "rt-abcdefghij0123456789", "ATA" + "TT3x" + "a1B2".repeat(9), "tsk" + "ey-auth-" + "abCD1234".repeat(3),
  "S" + "G." + "aB1_".repeat(5) + "." + "aB1-".repeat(10), "shp" + "at_" + "a1b2".repeat(8), "li" + "n_api_" + "a1B2".repeat(10)];
const ADDRESSES = [["an e-mail address", mail], ["an e-mail address", "a%40" + "corp.io"], ["an e-mail address", "josé" + "@corp.io"], ["a private network address", ip], ["a private network address", lan], ["a private network address", "192.168" + ".7.20"],
  ["a home folder", mac], ["a home folder", linux], ["a home folder", win], ["a home folder", "C:\\\\Users" + "\\\\bob"], ["a home folder", "c:/Users" + "/Élodie"], ["a home folder", "../../Users" + "/bob"], ["a home folder", "box/home" + "/someone"]];
const KNOWN = { home: mac, machines: ["Atelier-Mac.local", "build-box", null], targets: ["deploy@nas-7:2222", ip, undefined],
  spaces: [{ name: "Kiwi Bar", folder: `${mac}/code/olive/kiwi` }, { name: "error", folder: "D:\\work\\plum\\pear" }, { name: "~", folder: mac }, { name: "code", folder: `${mac}/code` }, { name: "herdr-app", folder: `${mac}/.config/herdr-app` }, { name: null, folder: "" },
    { name: "front", folder: `${mac}/fig/front` }, { name: "Quince", folder: "/srv/Lime Inc/quince" },
    { name: "Café d'Été", folder: `${linux.replace("j.doe", "ines")}/dev/Tern/fig-é` }] };

/** [what the error says, what is copied], with the names of KNOWN. */
const CASES = [
  // Home folders on the three systems, this one's and others', and the account's name alone.
  [`open ${mac}/.config/x, ${mac}.`, "open ~/.config/x, ~."],
  [`at file://${mac}/a.js:12:3 ${mac.toUpperCase()}/b ${mac.replaceAll("/", "%2F")}`, "at file://~/a.js:12:3 ~/b ~"],
  [`${linux}/x ${win}\\AppData "${WIN}Jean Dupont\\x" /mnt/c${mac.replace("bob", "lea")}/y`, `/home/<user>/x C:\\Users\\<user>\\AppData "C:\\Users\\<user>\\x" /mnt/c/Users/<user>/y`],
  [`'${win.replaceAll("\\", "\\\\")}\\\\x'`, "'C:\\\\Users\\\\<user>\\\\x'"],
  ["chown: bob: no such user; bobsled, /tmp/bob_1", "chown: <user>: no such user; bobsled, /tmp/<user>_1"],
  [`'${WIN}Jean Dupont' "${WIN}jean dupont/x" ${WIN}Jean Dupont`, `'${WIN}<user>' "${WIN}<user>/x" ${WIN}<user>`],
  [`file:///home/%C3%A9lodie/x C%3A%5CUsers%5CJean%20Dupont%5Cx file%3A%2F%2F%2FUsers%2Flea%2Fx`, "file:///home/<user>/x C%3A%5CUsers%5C<user>%5Cx file:///Users/<user>/x"],
  [`"${mac.replace("bob", "o'brien")}/x" ${linux.replaceAll("/", "\\/")}\\/x ls ~lea/x`, '"/Users/<user>/x" /home/<user>/x ls ~<user>/x'],
  ["\x1b[31mbob\x1b[0m failed", "<user> failed"],
  ["/var/services/homes" + "/lea/x is lea's", "/var/services/homes/<user>/x is <user>'s"],
  [`unix://${mac}/.docker/run/docker.sock`, "unix://~/.docker/run/docker.sock"],
  // Machines and hosts, known or not; the same one keeps its number.
  ["backup of Atelier-Mac kept on atelier-mac.local, build-box is off", "backup of <machine-1> kept on <machine-1>, <machine-2> is off"],
  ["nas-7: timed out", "<host-1>: timed out"],
  ["ssh: connect to host ci-runner port 22: refused; ci-runner is down", "ssh: connect to host <host-2> port 22: refused; <host-2> is down"],
  ["Could not resolve host: git.acme.example; api.acme.example too", "Could not resolve host: <host-2>; <host-3> too"],
  ["dial tcp: lookup db-1 on 127.0.0.11:53: no such host", "dial tcp: lookup <host-2> on 127.0.0.11:53: no such host"],
  ["\\\\fileserver\\share \\\\\\\\fileserver\\\\share file://files-2/x", "\\\\<host-3>\\share \\\\\\\\<host-3>\\\\share file://<host-2>/x"],
  ["Permanently added '[web-1]:22' (ED25519). The authenticity of host 'web-2 (::1)'", "Permanently added '[<host-2>]:22' (ED25519). The authenticity of host '<host-3> (::1)'"],
  ["cp x lea@web-1:/srv/x", "cp x <user>@<host-2>:/srv/x"],
  // The open spaces: their names, their folders and those above. A name that is an everyday word stays.
  [`${mac}/code/olive/kiwi/a.js of kiwi bar, olive-kiwi-db-1 D:\\\\work\\\\plum\\\\pear\\\\x`, "<space-1>/a.js of <space-1>, olive-<space-1>-db-1 <space-2>\\\\x"],
  [`error: exit code 1 in ${mac}/code/x, kiwis`, "error: exit code 1 in ~/code/x, kiwis"],
  ["cd ~/code/olive/kiwi; $HOME/fig/front/x", "cd <space-1>; <space-3>/x"],
  ["/srv/Lime Inc/quince/x /srv/Lime\\ Inc/quince file:///srv/Lime%20Inc/quince", "<space-4>/x <space-4> file://<space-4>"],
  // A known name or folder as a shell, a URL, git, a JSON text or another system writes it.
  ["Kiwi%20Bar kiwi-bar kiwi\\ bar Caf\\u00e9 d’\\u00c9t\\u00e9 cafe-dete caf%C3%A9%20d%27%C3%A9t%C3%A9", "<space-1> <space-1> <space-1> <space-5> <space-5> <space-5>"],
  ['"dev/Tern/fig-\\303\\251/a.js" ~/dev/Tern/fig-é \'café d\'\\\'\'été\' ines', `"<space-5>/a.js" <space-5> '<space-5>' <user>`],
  [`\${HOME}/code/olive/kiwi/x %USERPROFILE%\\code\\olive\\kiwi -Users-bob-code-olive-kiwi/s.jsonl`, "<space-1>/x <space-1> <space-1>/s.jsonl"],
  ["/mnt/d/work/plum/pear/x /d/work/plum/pear D%3A%5Cwork%5Cplum%5Cpear", "<space-2>/x <space-2> <space-2>"],
  // People: an account between quotes, the one gh uses, a name before its address.
  [`a User with the login of 'lea-corp'; role "root" lea-corp`, `a User with the login of '<user>'; role "root" <user>`],
  ["Logged in to github.com account lea-corp (keyring)", "Logged in to github.com account <user> (keyring)"],
  [`Author: Léa Le Goff <${mail}>, Léa Le Goff`, "Author: <user> <<email-1>>, <user>"],
  [`user "${mail}", user 'CORP\\lea', role 'Jean Dupont', username: "tim"`, `user "<email-1>", user '<user>', role '<user>', username: "<user>"`],
  ['{"login": "lea-corp"} DB_USER=max username: tim', '{"login": "<user>"} DB_USER=<user> username: <user>'],
  ["Hi lea-corp! You've successfully authenticated", "Hi <user>! You've successfully authenticated"],
  [`Author: lea dupont <${mail}> "Dupont, Léa" <${mail}>`, 'Author: <user> <<email-1>> "<user>" <<email-1>>'],
  // Addresses. This machine's own stay, and so does a version.
  [`${ip} then ${lan}, ${ip} again (8.8.8.8:53)`, "<ip-1> then <ip-2>, <ip-1> again (<ip-3>:53)"],
  ["fd7a:115c:a1e0::1 and [2001:db8::5]:443 at 14:32:10, std::fs", "<ip-1> and [<ip-2>]:443 at 14:32:10, std::fs"],
  [`to ${mail}, cc ${mail.toUpperCase()}`, "to <email-1>, cc <email-1>"],
  // Repositories, however they are written: one number each.
  ["clone https://github.com/acme/shop.git, git@github.com:acme/shop.git, ssh://git@github.com/Acme/Shop and acme/shop#12", "clone https://github.com/<repo-1>.git, git@github.com:<repo-1>.git, ssh://git@github.com/<repo-1> and <repo-1>#12"],
  ["https://api.github.com/repos/acme/web/pulls?page=2 https://github.com/acme/web/pull/3 acme/web/issues", "https://api.github.com/repos/<repo-1>/pulls?page=2 https://github.com/<repo-1>/pull/3 <repo-1>/issues"],
  ["https://gitlab.com/acme/team/app/-/tree/main https://git.acme.example/team/shop.git/info/refs", "https://gitlab.com/<repo-1>/-/tree/main https://<host-2>/<repo-2>.git/info/refs"],
  ["git@ssh.dev.azure.com:v3/acme/crm/api failed", "git@ssh.dev.azure.com:<repo-1> failed"],
  ["a repository named 'acme/web'. lea_acme/web", "a repository named '<repo-1>'. <repo-2>"],
  ["github.com/acme/web, gitlab.com/acme/team/app gh api repos/acme/web/pulls https%3A%2F%2Fgithub.com%2Facme%2Fweb", "github.com/<repo-1>, gitlab.com/<repo-2> gh api repos/<repo-1>/pulls https://github.com/<repo-1>"],
  ["https://github.com/volchan/volchan-herd.git volchan/volchan-herd volchan/volchan-herd-extra", "https://github.com/volchan/volchan-herd.git volchan/volchan-herd <repo-1>"],
  // Keys and tokens, in a URL, after a name, alone.
  ["https://lea:s3cret" + "@github.com/acme/web https://x.example/a?access_token=abc&b=1#code=abc https://x-access-token:abcdef123" + "@github.com/acme/web", "https://<user>:<token>@github.com/<repo-1> https://<host-2>/<repo-2>?access_token=<token>&b=1#code=<token> https://<user>:<token>@github.com/<repo-1>"],
  ["ACME_TOKEN=abcdef123 Authorization: Bearer abcdef123", "ACME_TOKEN=<token> Authorization: Bearer <token>"],
  [`{"password":"a b;c&d", "x":1} {\\"token\\":\\"abcdef123\\"} --token abcdef123 '--password', 'abcdef123' Cookie: a=b; c=d`, `{"password":"<token>", "x":1} {\\"token\\":\\"<token>"} --token <token> '--password', '<token>' Cookie: <token>`],
  ['password: ab, "password": "ab" Mot de passe : x2', 'password: <token>, "password": "<token>" Mot de passe : <token>'],
  [`account "${KEYS[0]}", ${KEYS[0]}`, 'account "<user>", <token>'],
  // A name that says its value is secret, however short the value.
  ["DEPLOY_KEY=ab client_secret=ab $env:SSH_KEY = 'a b' API_KEY_2=ab X-Api-Key: ab", "DEPLOY_KEY=<token> client_secret=<token> $env:SSH_KEY = '<token>' API_KEY_2=<token> X-Api-Key: <token>"],
  ["--token ab --api-key=ab -Password ab Authorization: Basic ab", "--token <token> --api-key=<token> -Password <token> Authorization: Basic <token>"],
  [`{"apiKey":"a","password":"a\\"b;c","auth":"ab", "n":1} {\\"client_secret\\":\\"ab\\"}`, `{"apiKey":"<token>","password":"<token>","auth":"<token>", "n":1} {\\"client_secret\\":\\"<token>"}`],
  ["https://github.com/acme/web?client_secret=a&n=1", "https://github.com/<repo-1>?client_secret=<token>&n=1"],
  ["password=ab,cd x=1 pwd=ab;User Id=3 passphrase: the red fox", "password=<token> x=1 pwd=<token>;User Id=3 passphrase: <token>"],
  ["docker login -u lea -p ab/c.d x.example && mysql -u root -pab1 -h db", "docker login -u lea -p <token> <host-2> && mysql -u root -p<token> -h db"],
  [`tool -p abcdef1 ["-p", "abcdef1"]`, `tool -p <token> ["-p", "<token>"]`],
  [`curl -u lea:ab1 https://github.com ["-u", "lea:ab1"] --user=lea:ab1; lea`, `curl -u <user>:<token> https://github.com ["-u", "<user>:<token>"] --user=<user>:<token> <user>`],
  ["remote: Permission to acme/web.git denied to lea-corp.\nfatal: lea-corp", "remote: Permission to <repo-1>.git denied to <user>.\nfatal: <user>"],
  ["acme/next.js acme/.github acme/shop.github.io app/components", "<repo-1> <repo-2> <repo-3> <repo-4>"],
  [`SECRET_KEY=abcdef123 DB_PASSWORD=abc12 MYSQL_PWD=abc12 {"password": "a b c`, `SECRET_KEY=<token> DB_PASSWORD=<token> MYSQL_PWD=<token> {"password": "<token>`],
];
/** What stays readable. */
const SAME = ["http://127.0.0.1:8080/api and http://localhost:3000/x refused, ::1 too", "git fetch failed: 2026.12.20.22, 1.2.3", "npm pkg@1.2.3 checkout@v4 icon@2x.png render" + "@main.js:3:1", "~/.config/herdr-app/mods/volchan-herd/main.js:12:3",
  "app/main.py app/main.py:12 app/page.tsx:3:1 app/index.js:4:2 'config/app.json'", "docker run -p 8080:80 -u 1000:1000 x", "ssh -p 2222, mkdir -p build, tsc -p jsconfig.json, x -p ./a", "(using password: YES), access denied to the folder x, access denied to this resource.",
  "the key is missing, token expired, invalid token: unexpected end, secret: not found, password: required", "use --token to sign in: --password is required", "key=value sort_key=name primary_key: id max_tokens=9 token_type=x --token-file x", "PWD=/srv/x Unexpected token: foo, token => 3, token === x, token::a",
  "Your branch 'feat/acme-login' is behind, on branch fix/lemon", "front-end of the server, ~/code/x", "user=1000 login=true, the role postgres",
  "origin/main refs/heads/main home/mods/x lib/setup.js 3/4", "address already in use :::3000, connect ECONNREFUSED ::1:5432", "unix:///var/run/docker.sock curl/8.4.0", "Unable to connect to GitHub (node:internal/timers:573:17)", "a::b, read/write on darwin/arm64", "unknown option --x, could not resolve to a thing", "HTTP/2 404, 12 KiB/s, yes/no, HEAD~1 main~2", "https://github.com/volchan/volchan-herd/releases github.com/volchan/volchan-herd", "fatal: unable to access 'https://github.com/': no answer", ""];

async function verify({ mask, errorReport }) {
  for (const [text, want] of CASES) assert.equal((await mask(text, KNOWN)).text, want);
  for (const text of SAME) assert.deepEqual(await mask(text, KNOWN), { text, masked: 0 });
  for (const key of [...KEYS, ...MORE_KEYS]) {
    const { text, masked } = await mask(`before ${key} after`);
    assert.ok(/^before .*<(?:token|repo-1)>.* after$/.test(text) && masked >= 1 && !text.includes(key.slice(-8)), text);
  }
  for (const [, value] of ADDRESSES) assert.ok(!(await mask(`x ${value} y`)).text.includes(value), value);
  assert.equal((await mask(`${owner} opened volchan-herd, Volchan's Herd`, { home: `/Users/${owner}` })).text, "<user> opened volchan-herd, Volchan's Herd");
  assert.equal((await mask(`${WIN}Max Li\\x ${WIN.toLowerCase().replaceAll("\\", "/")}max li/y Max Li`, { home: `${WIN}Max Li` })).text, "~\\x ~/y <user>");
  assert.equal((await mask(`${mail} ${mail} ${ip}`)).masked, 3);

  assert.equal((await mask("srv is down, srv.corp.example too, 10 KB", { machines: ["srv.corp.example", lan] })).text, "<machine-1> is down, <machine-1> too, 10 KB");
  assert.equal((await mask("reef is down, api too", { targets: ["reef.corp.example", "api.corp.example"] })).text, "<host-1> is down, api too");
  // However many names the text holds, the known ones go first.
  assert.ok((await mask(`${Array.from({ length: 600 }, (_, i) => `user 'person${i}'`).join("\n")}\nbuild-box`, KNOWN)).text.endsWith("\n<machine-2>"));
  assert.equal((await mask(`/Users/${"Zoé"}/x`.normalize("NFD"), { home: `/Users/${"Zoé"}` })).text, "~/x");

  // The report: English labels, the message, the whole output; the same numbers in both.
  const versions = { setup: "2026.12.20.22 (stable)", herdr: "0.1.21", system: "macOS" }, card = { where: "Volchan's Herd > Updates", what: "The setup update failed" };
  const HEAD = "Volchan's Herd error report\nWhere: Volchan's Herd > Updates\nMessage: The setup update failed", TAIL = "\nSetup: 2026.12.20.22 (stable)\nHerdr: 0.1.21\nSystem: macOS";
  assert.deepEqual(await errorReport({ ...card, error: `fatal: ${ip}`, output: `$ git fetch\r\n${lan}\nfatal: ${ip}\n` }, versions, KNOWN), { text: `${HEAD}: fatal: <ip-2>${TAIL}\n\nOutput:\n$ git fetch\n<ip-1>\nfatal: <ip-2>`, masked: 3 });
  for (const o of [{ error: "no" }, { output: "no" }, { error: "no", output: " no\n" }]) assert.equal((await errorReport({ ...card, ...o }, versions)).text, `${HEAD}: no${TAIL}`);
  assert.equal((await errorReport({ ...card, error: null })).text, `${HEAD}\nSetup: unknown\nHerdr: unknown\nSystem: unknown`);
  assert.equal((await errorReport({ ...card, output: "a\nno\n    at f (a.js:1)" })).text.split("\n")[2], "Message: The setup update failed: no");
  // 200 lines at most, the start and the end; a line too long, its start: a value cut from its name isn't recognised.
  const many = Array.from({ length: 600 }, (_, i) => `line ${i + 1}`), long = (await errorReport({ ...card, output: many.join("\n") }, versions)).text.split("\n");
  assert.equal(long.length, 200);
  assert.ok(long.includes("line 1") && long.at(-1) === "line 600");
  const gap = long.findIndex((l) => /^\[\.\.\. \d+ lines missing\]$/.test(l));
  assert.equal(Number(/\d+/.exec(long[gap])[0]), Number(long[gap + 1].slice(5)) - Number(long[gap - 1].slice(5)) - 1);
  const key = `-----BEGIN RSA ${"PRIVATE KEY"}-----\n${"AAAAseCReT\n".repeat(600)}-----END RSA ${"PRIVATE KEY"}-----`;
  assert.deepEqual(await errorReport({ ...card, output: `a\n${key}\nb` }, versions), { text: `${HEAD}: b${TAIL}\n\nOutput:\na\n<token>\nb`, masked: 1 });
  assert.equal((await errorReport({ ...card, output: `PRIVATE_KEY="${key}"\nb` }, versions)).masked, 1);
  // A key the output stops in: no line of it is the message, nor in the one given.
  const [begin, line, last] = [`-----BEGIN RSA ${"PRIVATE KEY"}-----`, "AAAAseCReT".repeat(6), "seCReT=="], cut = `a\n${begin}\n${line}\n${last}`;
  for (const [error, said] of [[undefined, "<token>"], [last, "<token>"], [`bad: ${line}`, "bad: <token>"], ["no", "no"]]) {
    assert.deepEqual(await errorReport({ ...card, error, output: cut }, versions), { text: `${HEAD}: ${said}${TAIL}\n\nOutput:\na\n<token>`, masked: 1 });
  }
  // A key the output starts in: all that comes before its last line goes; a text that names that line stays.
  const tail = `${line}\n${last}\n-----END RSA ${"PRIVATE KEY"}-----`;
  for (const error of [undefined, last]) assert.deepEqual(await errorReport({ ...card, error, output: `${tail}\nb` }, versions), { text: `${HEAD}: ${error ? "<token>" : "b"}${TAIL}\n\nOutput:\n<token>\nb`, masked: 1 });
  assert.equal((await mask(`${tail}\n${key}\nb`)).text, "<token>\n<token>\nb");
  assert.equal((await mask(`a\nno "-----END ${"PRIVATE KEY"}-----"`)).masked, 0);
  assert.equal((await mask(`${line}\n`.repeat(40000))).masked, 0);
  const wide = (await errorReport({ ...card, output: `a ${"x ".repeat(230)}${KEYS[0]} ${"y ".repeat(900)}\nb` }, versions)).text;
  assert.ok(/ x \[\.\.\. \d+ characters missing\]\nb$/.test(wide) && !wide.includes(KEYS[0].slice(0, 6)), wide);

  // It never throws, and says nothing of what it could not mask.
  const bad = { toString() { throw new Error("no"); } };
  for (const v of [null, undefined, 3, {}, [], bad, Symbol("x")]) assert.equal(typeof (await mask(v)).text, "string");
  assert.ok((await errorReport({ ...card, output: bad })).text.includes("could not be masked"));
  assert.equal(typeof (await errorReport(null, null, null)).text, "string");
}

try {
  const module = await load(source);
  await verify(module);
  assert.deepEqual(module.thrown("no"), { error: "no", output: "no" });
  assert.equal(module.thrown(Object.assign(new Error("no"), { stack: "at f (a.js:1)" })).output, "no\nat f (a.js:1)");
  assert.equal(module.thrown(null).error, "null");
  const known = Object.assign(new Error("non"), { english: "no", output: "$ x\nno" });
  assert.deepEqual(module.thrown(known), { error: "no", output: "$ x\nno" }, "what an error carries wins over its message and its stack");

  // Without any one of its rules, something above comes out.
  const rules = source.split("const rules = [")[1].split("\n  ];")[0].match(/^ {4}(?:async )?\(s\) =>/gm).length;
  assert.ok(rules > 10);
  // Herdr stops what runs for 0.5 s: a pause after each rule, and after each of the five folders of KNOWN.
  let pauses = 0;
  await module.mask("x", KNOWN, async () => { pauses++; });
  assert.ok(pauses >= rules + 5, `${pauses} pauses`);
  for (let i = 0; i < rules; i++) {
    const less = await load(source.replace("rule of rules)", `rule of rules.filter((_, i) => i !== ${i}))`));
    await assert.rejects(() => verify(less), undefined, `rule ${i} can be removed without a word`);
  }
  const kinds = /const SECRET = new RegExp\(\[([^]*?)\]\.join/.exec(source)[1].match(/"(?:[^"\\]|\\.)+"/g);
  assert.ok(kinds.length > 10);
  for (const kind of kinds) {
    const less = await load(source.replace(kind, () => '"(?!)"'));
    await assert.rejects(() => verify(less), undefined, `${kind} can be removed without a word`);
  }

  // Long lines, made to send a pattern back over them: no more than a moment each.
  for (const part of ["a", "a.", "a-", "a/", "/", "\\", ":", "1.", "a:", "@", "a@", "%40", "https://", "http://a:", "eyJ", "eyJaaaaaaaaaa.", "ghp_", "token=", "-----BEGIN ", "/Users/", "C:\\Users\\a ", "\\\\a", " ", "=", "?a=", "connect to ", "a.com", "é", "~a", "repos/", "a.com/", "'/Users/a ", "/Users/a A", "--token ", "token\":\"", "cookie: ", "https%3A%2F%2F", "\\/", "%C3", "a_", "-p ", " -p a", "%C3%A9", "\\303\\251", "\\u00e9", "~/", "/mnt/d/", "'\\''", "login ", "mysql -p", "-u ", "-u a:", "password:", "password=a,", "password=\"\\\\", "passphrase: ", "a_key", "_key=", "-key ", "--a", "token:", "user '", "user=", "username: ", "Author: ", "Author: a ", "A ", "\"a", "A' ", "denied to ", "denied to a ", "SG.", "a/b.py "]) {
    const text = part.repeat(Math.ceil(200000 / part.length)), start = Date.now();
    await module.mask(text, KNOWN);
    await module.errorReport({ where: "x", what: "x", output: text }, {}, KNOWN);
    assert.ok(Date.now() - start < 1500, `${JSON.stringify(part)} repeated: ${Date.now() - start} ms`);
  }

  // setup/leaks.py refuses the same keys and addresses.
  const samples = [...KEYS.map((k) => ["a key or token", k]), ...ADDRESSES];
  const r = spawnSync(process.platform === "win32" ? "python" : "python3", ["-B", "-c", "import json,sys; sys.path.insert(0, sys.argv[1]); import leaks; print(json.dumps([[k for _, k in leaks.scan(t.encode())] for t in json.load(sys.stdin)]))", fileURLToPath(new URL("../setup", import.meta.url))],
    { input: JSON.stringify(samples.map(([, text]) => text)), encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr);
  JSON.parse(r.stdout).forEach((kinds, i) => assert.ok(kinds.includes(samples[i][0]), `leaks.py: ${samples[i][0]}, sample ${i}`));
  console.log(`error-report check: ok, ${rules} rules, ${samples.length} samples as leaks.py`);
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
