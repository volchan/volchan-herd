// The text "Copy the error" puts in the clipboard: in English, made for an issue, with what names a person, a machine or
// a repository masked first. Pure (no "herdr", no network): what the setup knows (home folder, machines) comes in as
// arguments. The same file in every mod that uses dialog.js: edit lib/error-report.js, then run setup/helpers.py.
// It can't recognise a project's or a client's name written alone, unless a space has it, and leaves branches readable: that is
// why the copied text unfolds in the card.

/**
 * What the setup knows of this machine and of those it reaches.
 * @typedef {object} Known
 * @property {string | null} [home] this machine's home folder
 * @property {(string | null | undefined)[]} [machines] the machines' names, this one's included
 * @property {(string | null | undefined)[]} [targets] their ssh targets: a host, or user@host
 * @property {{ name?: string | null, folder?: string | null }[]} [spaces] the open spaces: a project's or a client's name
 */
/** What failed: its line (none: the output's last one, a stack left aside), then the whole output or the stack. @typedef {{ error?: string | null, output?: string | null }} Failed */
/**
 * where: the window, what: what it was doing, both in English whatever the language shown.
 * @typedef {Failed & { where: string, what: string }} ErrorCard
 */
/** @typedef {{ setup?: string | null, herdr?: string | null, system?: string | null }} Versions */
/** @typedef {(() => Promise<unknown>) | null} Pause awaited between two rules: Herdr stops a mod whose code runs for 0.5 s */
/** @typedef {{ text: string, masked: number }} Masked masked: how many values were replaced in the text */

const MAX_LINES = 200, MAX_LINE = 500;
const SETUP_REPO = "volchan/volchan-herd";

// Keys and tokens as setup/leaks.py knows them (error-report.check.mjs compares both) and a few more, then those a name announces.
// First, one the text starts in the middle of: all up to its last line.
const PRIVATE_KEY = /^(?:(?!-----BEGIN )[^])*?\n[ \t]*-----END [A-Z ]{0,30}PRIVATE KEY[A-Z ]{0,10}-----|-----BEGIN [A-Z ]{0,30}PRIVATE KEY(?:[^]*?-----END [A-Z ]{0,40}-----|[^]*)/g;
const SECRET = new RegExp(["gh[pousr]_\\w{30,}", "github_pat_\\w{40,}", "(?<![A-Za-z0-9])sk-[\\w-]{20,}", "\\bxox[a-z]-[\\w-]{10,}", "\\bxapp-[\\w-]{20,}",
  "AKIA[0-9A-Z]{16}", "AIza[\\w-]{35}", "ya29\\.[\\w-]{20,}", "(?<![\\w-])eyJ[\\w-]{10,}\\.eyJ[\\w-]{10,}\\.[\\w-]{10,}",
  "(?<=/)private-[0-9a-f]{16,}", "\\b[a-z2-7]{52}\\b", "\\b(?:npm|hf|dckr_pat|[prs]k_(?:live|test))_[\\w-]{20,}", "\\b(?:gl(?:pat|dt|rt|ft|cbt|ptt|soat|agent)|pypi)-[\\w-]{20,}", "\\bATATT[\\w-]{20,}", "\\btskey-[\\w-]{20,}", "\\bSG\\.[\\w-]{16,}\\.[\\w-]{16,}", "\\bshp[a-z]{2,3}_[0-9a-fA-F]{20,}", "\\blin_[a-z]{2,6}_\\w{20,}", "\\b[A-Za-z0-9]{76}AZDO[A-Za-z0-9]{4}\\b"].join("|"), "g");
const SECRET_PARAM = /([?&;#][\w.-]{0,40}(?:token|key|secret|password|passwd|pwd|passphrase|pass|credential|sig|signature|auth|code)=)[^&\s"'<>#]+/gi;
// The end of a name that says its value is secret. "pwd" is also the current folder, "token" what a parser didn't expect.
const SECRET_WORD = "(?:token(?<!(?:unexpected|illegal) token)|secret|passwo?r?d|mot de passe|passphrase|credentials?|[_-](?:pass|pwd)|\\bpwd(?![\"']?[ \\t]{0,3}[:=][ \\t]{0,3}[\"']?(?:[/~]|[a-z]:[\\\\/]))"
  + "|(?<=[\"'])(?:auth|pass)(?=\\\\{0,3}[\"'])|authorization|_auth|(?:api|access|account|private|secret|signing|encryption|deploy|ssh|auth|license|client|master)[ _-]?key(?:_base)?"
  + "|[_-]key(?<!(?:public|primary|foreign|sort|cache|partition|group|unique|index|host)[_-]key))(?:_?\\d{1,2})?";
// What such a name may say instead: no value or, after ":" or an option, a word of a sentence ("token: not found").
const WORD_END = "(?=[.:!]?(?:[\\s\"',;)\\]}]|$))", NO_VALUE = `(?:yes|no|none|null|nil|true|false|undefined)${WORD_END}`;
const SENTENCE = `(?:not|is|it|to|or|and|the|this|your?|an?|in|on|for|must|should|cannot|can't|could|was|has|with|needs?|please|check|use|set|bad|option|flag|argument|value|string|required|denied|missing|invalid|expired|empty|unknown|unexpected|failed|found|got|error|fatal)${WORD_END}`;
// NAME=value, "name": "value" (escaped too), --name value, a cookie's line, however short the value. Between quotes, all of
// it, to the line's end when they were cut; a passphrase has several words. Not in a URL's login.
const GAP = "[ \\t\\u00a0\\u202f]", PHRASE = `(?<=passphrase${GAP}{0,8}[:=]${GAP}{0,8})`;
const SECRET_NAMED = new RegExp(`(${SECRET_WORD}(?:\\\\{0,3}["'])?${GAP}{0,8}(?<!://[^\\s/@]{0,60})(?::?=|:)${GAP}{0,8}(?:\\\\{0,3}["'])?(?:(?:bearer|basic|token|digest|negotiate)\\s{1,3})?`
  + `|(?<![\\w-])--?[\\w-]{0,30}?${SECRET_WORD}["']?,?\\s{1,3}["']?(?!-)|\\bbearer\\s{1,3}(?=[^\\s"',;&]{6})|\\bcookie["']?:\\s{0,3}(?=[^\\r\\n]{6}))`
  + `(?!<token>|[=:]|[^\\w\\s]{1,3}(?:\\s|$)|(?<!["'])${NO_VALUE})(?:(?<=["'=])|${PHRASE}|(?!${SENTENCE}))`
  + `((?<=cookie["']?:\\s{0,3})[^\\r\\n]+|${PHRASE}[^"'\\n]+|(?<=[^\\\\]")(?:\\\\.|[^"\\\\\\n]){1,600}(?=["\\n]|$)|(?<=")[^"\\n]{1,600}(?=["\\n]|$)|(?<=')[^'\\n]{1,600}(?=['\\n]|$)`
  + `|(?:[^\\s"',;&]|[,&](?![\\w.-]{0,40}[=:]|[\\s"',;&]|$)|;(?![\\w. -]{0,40}[=:]|[\\s"',;&]|$))+)`, "gi");
// "-p value" of a command that signs in; of another one, unless it is a port, a path, a file or an option.
const SECRET_P = new RegExp("(\\b(?:login|sshpass|mysql\\w{0,10}|mariadb[\\w-]{0,10})\\b[^\\n|;&]{0,200}?[\\s\"']-p[\"']?,?\\s{0,3}[\"']?)[^\\s\"',;&]+"
  + "|((?<![\\w-])-p[\"']?,?\\s{1,3}[\"']?)(?<!\\b(?:mkdir|cp|ps|tsc|npx|python3?)\\b[^\\n]{0,60})(?![-\\d])[^\\s\"',;&./\\\\:=]{3,}(?=[\\s\"',;&]|$)", "g");
// curl's "-u name:secret"; "-u 1000:1000" is a user's number.
const LOGIN = /((?<![\w-])(?:-u|--user)(?:=|["']?,?\s{0,3})["']?)(?!\d+:\d+(?![^\s"']))([^\s"':/\\]+):[^\s"']+/g;
// What ends its line, as git and GitHub say it: "denied to the folder x" names nobody.
const DENIED_TO = /(\bdenied to )(?!(?:the|this|that|you|it|all|users?|everyone|anonymous|resource|file|folder|path|repository)\b)([a-z0-9][\w-]{0,38})(?=[.,;:!'")]?\s*$)/gim;
// A person: an account between quotes, the one gh is signed in to, one after its name, then a name before its e-mail address.
const PERSON = new RegExp("(\\b(?:[Uu]ser(?:name)?|[Rr]ole|[Ll]ogin(?: of)?|[Aa]ccount):? [\"'`])([^\"'`\\n@/]{1,60})(?=[\"'`])"
  + "|(\\bgithub\\.com (?:account|as) |\\bHi (?=[\\w-]{1,39}! You've)|(?<!\\p{L})(?:[Uu]sername: |(?:[Uu]ser(?:name)?|USER(?:NAME)?|[Ll]ogin|LOGNAME)(?:=|\\\\{0,3}[\"']: ?)(?:\\\\{0,3}[\"'])?))(?!(?:[Tt]rue|[Ff]alse|null|[Nn]one|undefined|\\d+)(?![\\p{L}\\p{N}_-]))([\\p{L}\\p{N}][\\p{L}\\p{N}_.\\\\-]*)(?![\\p{L}\\p{N}_@/-])"
  + "|(?:(?<=(?:\\b(?:[Aa]uthor|[Cc]ommitter|[Tt]agger|From|To|C[Cc])|-[Bb]y): {1,8})[^\\s<>\"][^<>\"\\n]{0,80}|(?<=\")[^\"<>\\n]{1,80}(?=\")|(?<![\\p{L}\\p{N}.'-])\\p{Lu}[\\p{L}.'-]{0,40}(?: \\p{Lu}[\\p{L}.'-]{0,40}){0,3})(?=\"? <[^\\s<>@]{1,80}@)", "gu");

// Hosts that name nobody. Everything else after "//", "@" or "host" is masked.
const PUBLIC_HOST = /^(?:localhost|(?:api\.|raw\.|gist\.)?github\.com|(?:raw|codeload|objects)\.githubusercontent\.com|codeload\.github\.com|gitlab\.com|bitbucket\.org|(?:ssh\.)?dev\.azure\.com|claude\.ai|api\.anthropic\.com)$/i;
const GITHUB = /^(?:(?:api|codeload)\.)?github\.com$|\.githubusercontent\.com$/i;
const TLD = "com|net|org|io|dev|app|ai|co|cloud|tech|eu|fr|de|uk|us|ca|ch|be|nl|es|it|me|local|lan|internal|intranet|corp|home|localdomain|private|example|test|invalid|arpa|box|xyz|biz|online|site|shop|paris|lu|se|dk|pt|ie|au|jp|br";
// "pkg@1.2.3", "checkout@v4", "icon@2x.png": no address, nor a file after "@".
const NOT_HOST = /^(?:v?\d+(?:\.\d+)*(?:-[\w.]+)?|\dx\.\w+|latest|next|main|master|head|.*\.(?:[cm]?js|ts|py|json|svg|png))$/i;
const NOT_NAMED = /^(?:the|an?|this|your|it|host|hostname|address|server|remote|port|peer|proxy|unknown|key|foreign|database|docker|github)$/i;
// "a/b" that is a folder, a branch or a type, not a repository.
const NOT_OWNER = /^(?:origin|upstream|refs|heads|tags|remotes|text|application|image|mods|bin|lib|setup|home|data|docs|i18n|layouts|backgrounds|themes|prompts|state-icons|src|dist|node_modules|usr|etc|var|tmp|opt|and|read|n|i|yes|true|input|client|tcp|stdin|stdout|internal|https?|[kmg]i?b|darwin|linux|windows|feat|feature|fix|hotfix|chore|refactor|test|perf|ci|build|style|release)$/i;
// "app/main.py" is a file, not a repository. A repository's name may end with ".js": that one needs the line after it.
const FILE_NAME = /\.(?:pyi?|[cm]?tsx?|jsx|[cm]js|jsonc?|ya?ml|toml|lock|md|txt|log|ini|cfg|conf|env|html?|s?css|vue|svelte|xml|csv|sql|sh|ps1|rb|go|rs|java|kt|swift|c|cc|cpp|h|cs|php|svg|png|jpe?g|gif)$/i;
// Names of accounts that name nobody, and the setup's own folders under home/ (as setup/leaks.py).
const NOT_USER = /^(?:shared|public|default|linuxbrew|root|user|admin|administrator|git|mods|bin|data|layouts|prompts|themes|backgrounds|state-icons|keys|settings|upstream|node|runner|vscode|deploy|postgres)$/i;
// Names of a space that name no project: every "error" or "server" of the text would go. The setup's own folders stay.
const NOT_SPACE = /^(?:~|\d+|herdr|herdr-app|volchan-herd|error|code|git|docker|main|master|app|api|web|project|front(?:end)?|back(?:end)?|client|server|site|website|files?|folder|name|path|token|key|host|machine|space|line|output|message|the|a|not|no|to|in|of|on|at|is|it|and|or|for)$/i, SETUP_FOLDER = /^(?:herdr|herdr-app|volchan-herd)$/i;

const SEP = "(?:\\\\{1,4}|/|%2[Ff]|%5[Cc])", ENCODED = "%(?!2[Ff]|5[Cc]|3[Aa])[0-9A-Fa-f]{2}";
// A name of several words goes up to the next "\\", or the end of its quotes; elsewhere, as long as its words have capitals.
const HOME_OF = new RegExp(`(${SEP}(?:[Uu]sers|USERS|[Hh]omes?|HOME)${SEP})([^\\\\/:*?"<>|%\\s][^\\\\/:*?"<>|%\\r\\n\\t]{0,60}(?=\\\\)|(?<=["'][^"'\\s]{0,60})[^\\\\/:*?"'<>|%\\s][^\\\\/:*?"'<>|%\\r\\n\\t]{0,60}(?=[/"]|'(?!\\p{L})|$)`
  + `|(?:[^\\\\/:*?"'<>|%\\s()\\[\\],;]|'(?=\\p{L})|${ENCODED})+(?:(?: \\p{Lu}[\\p{L}.-]{0,40}){1,3}(?=[\\\\/"':,;)]|\\s*$))?)`, "gmu");
const TILDE = /(?<![\p{L}\p{N}_.~/\\-])~([\p{L}_][\p{L}\p{N}_.-]*)/gu;
const URL_LIKE = /(?<![a-z0-9])([a-z][a-z0-9+.-]{1,15}:\/\/)(?:([^\s/"'<>]*)@)?(\[[0-9a-f:.]+\]|[^\s/:@?#"'<>()[\],;]*)([^\s"'<>]*)/gi;
const ADDRESS_LIKE = /(?<![\p{L}\p{N}_.+-])([\p{L}\p{N}_.+-]+)(@|%40)([\p{L}\p{N}][\p{L}\p{N}.-]*)(:[^\s"'<>]*)?/giu;
const BARE_REPO = /(?<![\p{L}\p{N}_.~@/\\-])([a-z0-9][\w-]{0,38})\/([\w.-]{1,100})(?![\w\\-]|\.\w|\/(?!(?:pulls?|issues|blob|tree|commits?|actions|releases|compare|wiki)\b))/giu;
// Without "https://"; "repos/" is what gh api is given.
const HOST_PATH = /(?<![\p{L}\p{N}_.@/\\-])((?:[a-z0-9][\w-]*\.)+[a-z]{2,}|\/?repos)((?::\d+)?\/[^\s"'<>]*)/giu;
const UNC = /(?<![\\\w:])(\\\\(?:\\\\)?)([a-z0-9][\w.-]*)(?=\\)/gi;
const HOST_NAMED = /\b((?:(?:resolve|unknown|connect to) host(?:name)?|connect to|connection to|closed by|reset by|permanently added|authenticity of host|host key for|key is known for|timeout, server|dial tcp: lookup|enotfound|eai_again|econnrefused|etimedout):? ["']?\[?)([a-z0-9][a-z0-9.-]*)/gi;
const DOTTED = /(?<![\w.@/\\-])\w[\w-]*(?:\.[\w-]+)+/g, DOMAIN = new RegExp(`\\.(?:${TLD})$`, "i");
const IPV4 = /(?<![\w.])(?:\d{1,3}\.){3}\d{1,3}(?!\w|\.\d)/g;
const IPV6 = /(?<![\w:.])[0-9a-f:]{3,39}(?![\w:])/gi;

/** @param {string} s @returns {string} */
const escaped = (s) => s.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
// What a shell or a URL writes in its own way.
const SIGN = /[ -/:-@[-^`{-~]/g, coded = (/** @type {string} */ c) => `%${c.charCodeAt(0).toString(16)}`;
const signLike = (/** @type {string} */ c) => `(?:\\\\{0,2}${escaped(c)}|${coded(c)})`;
// A name as errors write it: its accents or none, an apostrophe or none, its blanks as a shell, a URL or a slug has them.
/** @param {string} name @returns {string} */
const nameLike = (name) => [...name].map((c) => {
  if (/['’]/.test(c)) return "(?:\\\\{0,2}['’]|%27)?";
  if (/[ _-]/.test(c)) return "(?:[ _-]|\\\\{1,2} |%20)";
  return c < "\x7f" ? c.replace(SIGN, signLike) : `(?:${c}|${bare(c)})`;
}).join("");
// What all these forms have in common.
/** @param {string} text @returns {string} */
const bare = (text) => text.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/%([2-7][0-9a-f])/g, (_all, n) => String.fromCharCode(parseInt(n, 16)))
  .replace(/['’]|\\{1,2}(?=[^\w\\])/g, "").replace(/[_-]/g, " ");
// A known path, whichever its separators, its drive ("D:", "/mnt/d", "/d") and what a shell or a URL does to its signs.
/** @param {string} path @returns {string} */
const pathLike = (path) => {
  const drive = /^[a-z](?=:)/i.exec(path)?.[0], parts = path.slice(drive ? 2 : 0).split(/[\\/]+/).filter(Boolean);
  const signs = (/** @type {string} */ part) => part.replace(SIGN, signLike);
  return (drive ? `(?<![\\p{L}\\p{N}])(?:${drive}(?::|%3a)|/(?:mnt/|cygdrive/)?${drive})` : "") + (drive || /^[\\/]/.test(path) ? SEP : "") + parts.map(signs).join(SEP);
};
const PATH_END = "(?![\\p{L}\\p{N}_-]|\\.[\\p{L}\\p{N}])";
// The home folder of a path, of another machine too, and how a path from it starts.
const HOME_IN = /^(?:[a-z]:)?(?:[\\/]root|(?:[\\/][^\\/]+)*?[\\/](?:users|homes?)[\\/]([^\\/]+))(?=[\\/]|$)/i;
const FROM_HOME = "(?<![\\p{L}\\p{N}~])~|\\$\\{?HOME\\}?|%USERPROFILE%|\\$env:(?:USERPROFILE|HOME)";
/** @param {string} s @param {string} chars @returns {number} where the characters of chars that end s begin */
const endAt = (s, chars) => { let n = s.length; while (n && chars.includes(s[n - 1])) n--; return n; };
/** @param {string} ip @returns {boolean} */
const isIPv4 = (ip) => ip.split(".").every((n) => Number(n) < 256) && !ip.startsWith("127.") && ip !== "0.0.0.0";
/** @param {string} ip @returns {boolean} */
function isIPv6(ip) {
  const halves = ip.split("::"), groups = ip.split(":").filter(Boolean);
  if (/^::(?:1(?::\d{1,5})?$|:)/.test(ip) || halves.length > 2 || !/\d|[a-f]{3}/i.test(ip) || groups.some((g) => g.length > 4)) return false;
  return halves.length === 2 ? groups.length < 8 : groups.length === 8 && !ip.startsWith(":") && !ip.endsWith(":");
}

// A mark stands for each masked value until the end, so that no rule reads what another wrote: one character of a
// plane nobody uses. clean() takes those the text could hold, and the colours that would stick to a name.
const MARK = 0x100000, MARKS = /[\u{100000}-\u{10fffd}]/gu, MARKED = /[\u{100000}-\u{10fffd}]/u, MAX_MARKS = 0xfff0;
/** @param {unknown} text @returns {string} its line ends alone: what is quick on a whole log */
const plain = (text) => String(text ?? "").replaceAll("\r\n", "\n").replaceAll("\r", "\n").trim();
/** @param {string} code "%C3%A9" @returns {string} */
const decoded = (code) => { try { return decodeURIComponent(code); } catch { return code; } };
// An accent as a URL, git ("\\303\\251") or a JSON text ("\\u00e9") writes it, or in two characters; "\\/" of a JSON text, "'\\''" of
// a shell, an address inside another: as the rules read them.
/** @param {string} text @returns {string} */
const clean = (text) => text.replace(/(?:%[89a-f][0-9a-f]){2,}/gi, decoded)
  .replace(/(?:\\{1,2}[23][0-7]{2}){2,}/g, (all) => { const code = all.replace(/\\+(\d{3})/g, (_all, n) => `%${parseInt(n, 8).toString(16)}`), text = decoded(code); return text === code ? all : text; })
  .replace(/\\{1,2}u(?!00[0-7])([0-9a-f]{4})/gi, (_all, n) => String.fromCharCode(parseInt(n, 16)))
  .normalize("NFC").replaceAll("\\/", "/").replaceAll("'\\''", "'").replace(/\b[a-z]{2,10}%3A%2F%2F[^\s"'<>&]*/gi, (url) => url.replace(/%(?:3A|2F|40)/gi, decodeURIComponent)).replace(/\x1b\[[0-9;?]{0,30}[A-Za-z]/g, "").replace(/[\0-\x08\x0b-\x1f\x7f\u200b-\u200f\u2028-\u202e\ufeff]/g, "").replace(MARKS, "");

/**
 * What masks the texts of one report: the same value gets the same number in all of them.
 * @param {Known} known
 * @param {Pause} [pause]
 * @returns {(text: string) => Promise<Masked>}
 */
function masker(known, pause) {
  /** @type {{ text: string, kept?: boolean }[]} */
  const marks = [{ text: "<token>" }, { text: "~" }, { text: "<user>" }];
  const mark = (/** @type {number} */ n) => String.fromCodePoint(MARK + n), TOKEN = mark(0), HOME = mark(1), USER = mark(2);
  /** @type {Map<string, string>} */
  const given = new Map();
  /** @type {Record<string, number>} */
  const count = {};
  // The names to look for everywhere once each rule has run, with their mark: those known, then those found.
  /** @type {Map<string, string>} */
  const names = new Map();

  const kept = (/** @type {string} */ text) => (marks.length < MAX_MARKS ? mark(marks.push({ text, kept: true }) - 1) : text);
  const numbered = (/** @type {string} */ kind, /** @type {string} */ value) => {
    const key = `${kind} ${value.toLowerCase()}`;
    if (!given.has(key)) {
      if (marks.length >= MAX_MARKS) return TOKEN;
      count[kind] = (count[kind] ?? 0) + 1;
      given.set(key, mark(marks.push({ text: `<${kind}-${count[kind]}>` }) - 1));
    }
    return /** @type {string} */ (given.get(key));
  };
  const user = (/** @type {string} */ name) => {
    if (/^git$/i.test(name)) return name;
    if (name.length > 1 && !NOT_USER.test(name) && !MARKED.test(name)) names.set(name.toLowerCase(), USER);
    return USER;
  };
  const machine = (/** @type {string} */ name) => {
    const first = name.split(".")[0], short = /\s|^\d*$/.test(first) ? name : first, m = numbered("machine", short);
    for (const n of [name, short]) names.set(n.toLowerCase(), m);
  };
  // An address stays for its own rule; a known machine keeps its mark.
  const host = (/** @type {string} */ name) => {
    if (!name || (name.codePointAt(0) ?? 0) >= MARK || PUBLIC_HOST.test(name) || /^[\d.]+$|^\[/.test(name)) return name;
    const m = names.get(name.toLowerCase()) ?? numbered("host", name);
    names.set(name.toLowerCase(), m);
    return m;
  };
  const repo = (/** @type {string} */ path) => {
    const git = /\.git$/i.test(path) ? path.slice(-4) : "", name = git ? path.slice(0, -4) : path;
    if (name.toLowerCase() === SETUP_REPO) return kept(name) + git;
    const m = numbered("repo", name);
    if (name.includes("/")) names.set(name.toLowerCase(), m);
    return m + git;
  };
  // The path after a host: owner/name on GitHub, all of it elsewhere (GitLab's groups, Azure DevOps, a server of one's own).
  const repoPath = (/** @type {string} */ on, /** @type {string} */ path) => {
    const start = /^api\./i.test(on) ? /^\/(?:repos|orgs|users)\//i.exec(path)?.[0] : /^\/?/.exec(path)?.[0];
    if (start === undefined || start.length === path.length || /^(?:localhost|127\..*)$/i.test(on)) return path;
    const rest = path.slice(start.length);
    const found = GITHUB.test(on) ? /^[\w.-]+(?:\/[\w.-]+)?/.exec(rest)?.[0] ?? "" : (/^.+?(?:\.git(?![\w.-])|(?=\/-\/))/.exec(rest)?.[0] ?? rest.slice(0, endAt(rest, "/")));
    return found ? start + repo(found) + rest.slice(found.length) : path;
  };
  // What follows a host: its port, its path, and what is no part of a repository.
  const after = (/** @type {string} */ on, /** @type {string} */ rest) => {
    const port = /^:\d+/.exec(rest)?.[0] ?? "", end = Math.max(port.length, endAt(rest, ").,;:!]")), more = rest.slice(port.length, end), cut = more.search(/[?#]/);
    return port + repoPath(on, cut < 0 ? more : more.slice(0, cut)) + (cut < 0 ? "" : more.slice(cut)) + rest.slice(end);
  };

  const own = (known.home ?? "").normalize("NFC");
  if (own.length > 3) user(own.split(/[\\/]/).filter(Boolean).pop() ?? "");
  for (const name of known.machines ?? []) if (name && name.length > 1 && !/^localhost$/i.test(name)) machine(name);
  for (const target of known.targets ?? []) {
    const at = (target ?? "").lastIndexOf("@"), name = (target ?? "").slice(at + 1).replace(/^\w+:\/\/|:\d+$/g, "");
    if (target && at > 0) user(target.slice(0, at).replace(/^\w+:\/\//, ""));
    if (name.length < 2) continue;
    const m = host(name), short = name.split(".")[0];
    if (m !== name && short.length > 1 && !NOT_SPACE.test(short) && !names.has(short.toLowerCase())) names.set(short.toLowerCase(), m);
  }
  const home = own.length > 3 ? new RegExp(`(?<!\\b[a-z]:|[\\w.~\\\\])${pathLike(own)}${PATH_END}`, "giu") : null;
  // A space's whole path goes: the folders above it may name a client.
  /** @type {[RegExp, string][]} */
  const folders = [];
  for (const { name, folder: at } of known.spaces ?? []) {
    const path = (at ?? "").normalize("NFC").replace(/[\\/]+$/, ""), last = path.split(/[\\/]/).pop() ?? "";
    // Its home folder: this machine's, or the one of the machine it is on.
    const [base = "", account = ""] = own.length > 3 && /^(?:[\\/]|$)/.test(path.slice(own.length)) && path.toLowerCase().startsWith(own.toLowerCase()) ? [path.slice(0, own.length)] : HOME_IN.exec(path) ?? [];
    if (account) user(account);
    const named = [name, path === base ? "" : last].map((n) => (n ?? "").normalize("NFC").trim().toLowerCase())
      .filter((n) => n.length > 1 && !NOT_SPACE.test(n) && !NOT_OWNER.test(n) && !NOT_USER.test(n) && !names.has(n));
    // "~/code" says nothing; the folder above "~/acme/api" does.
    const rest = path.slice(base.length);
    const whole = path !== base && path.split(/[\\/]/).length > 2 && !SETUP_FOLDER.test(last) && !(base && NOT_SPACE.test(last) && rest.split(/[\\/]/).length < 3);
    if (!named.length && !whole) continue;
    const m = numbered("space", path || named[0]);
    for (const n of named) names.set(n, m);
    if (!whole) continue;
    const forms = [pathLike(path)];
    if (base) forms.push(`(?:${FROM_HOME})${pathLike(rest)}`);
    if (base && rest.split(/[\\/]/).length > 2) forms.push(`(?<![\\p{L}\\p{N}_-])${pathLike(rest.slice(1))}`);
    // The last one is the folder Claude Code keeps for it: "-Users-me-code-app".
    folders.push([new RegExp(`(?:${forms.join("|")})${PATH_END}|(?<![\\p{L}\\p{N}])${path.replace(/[^a-z0-9]/gi, "-")}(?![\\p{L}\\p{N}])`, "giu"), m]);
  }
  folders.sort((a, b) => b[0].source.length - a[0].source.length);

  // One rule a line, in this order: a later one never sees what an earlier one masked.
  /** @type {((text: string) => string | Promise<string>)[]} */
  const rules = [
    (s) => s.replace(PRIVATE_KEY, TOKEN),
    (s) => s.replace(SECRET, TOKEN),
    (s) => s.replace(SECRET_PARAM, `$1${TOKEN}`),
    (s) => s.replace(SECRET_NAMED, `$1${TOKEN}`),
    (s) => s.replace(SECRET_P, (_all, signIn = "", other = "") => signIn + other + TOKEN),
    (s) => s.replace(LOGIN, (_all, start, name) => `${start}${user(name)}:${TOKEN}`),
    async (s) => { for (const [path, m] of folders) { s = s.replace(path, m); await pause?.(); } return s; },
    (s) => (home ? s.replace(home, HOME) : s),
    (s) => s.replace(PERSON, (all, quoted = "", inside = "", named = "", account = "") => { const name = inside || account || all; return NOT_USER.test(name) ? all : quoted + named + user(name); }),
    (s) => s.replace(URL_LIKE, (all, scheme, who, on, rest) => {
      if (/^file:/i.test(scheme) || (!who && (!on || on === HOME))) return scheme + host(on) + rest;
      let login = "";
      if (who) login = who.includes(":") ? `${user(who.slice(0, who.indexOf(":")))}:${TOKEN}@` : `${who.length > 19 || who === TOKEN ? TOKEN : user(who)}@`;
      return scheme + login + host(on) + after(on, rest);
    }),
    (s) => s.replace(ADDRESS_LIKE, (all, who, sign, name, path = "", index) => {
      const on = name.slice(0, endAt(name, ".-")), tail = name.slice(on.length);
      if (NOT_HOST.test(on)) return isIPv4(on) && on.split(".").length === 4 ? user(who) + sign + name + path : all;
      const place = path.length > 1 && !/^:(?:\d+(?!\w)|:)/.test(path);
      if (!place && on.includes(".") && !/^git$/i.test(who)) return numbered("email", `${who}@${on}`) + tail + path;
      if (sign !== "@" || (!place && !on.includes(".") && s[index - 1] === "/")) return all; // "owner/name@<commit>"
      const end = endAt(path, ").,;:!]");
      return user(who) + sign + host(on) + tail + (place && !/^:(?:[/~.\\]|[a-z]:)/i.test(path) ? `:${repoPath(on, path.slice(1, end))}${path.slice(end)}` : path);
    }),
    (s) => s.replace(HOME_OF, (all, start, name) => (NOT_USER.test(name) ? all : start + user(name))),
    (s) => s.replace(TILDE, (_all, name) => `~${user(name)}`),
    (s) => s.replace(HOST_PATH, (all, on, rest) => (/repos$/i.test(on) ? on + after("github.com", rest) : DOMAIN.test(on) ? host(on) + after(on, rest) : all)),
    (s) => s.replace(BARE_REPO, (all, owner, name, index) => {
      const end = endAt(name, "."), port = s[index - 1] === ":";
      if (FILE_NAME.test(name) || (/\.js$/i.test(name) && /^:\d/.test(s.slice(index + all.length)))) return all;
      return NOT_OWNER.test(owner) || !end || /^\d+\.[\d.]+$/.test(name) || (/^\d+$/.test(owner) && (port || /^[\d.]+$/.test(name))) ? all : repo(`${owner}/${name.slice(0, end)}`) + name.slice(end);
    }),
    (s) => s.replace(DENIED_TO, (_all, start, name) => start + user(name)),
    (s) => s.replace(IPV4, (ip) => (isIPv4(ip) ? numbered("ip", ip) : ip)),
    (s) => s.replace(IPV6, (ip) => (isIPv6(ip) ? numbered("ip", ip) : ip)),
    (s) => s.replace(UNC, (_all, start, name) => start + host(name)),
    (s) => s.replace(HOST_NAMED, (all, start, name) => { const on = name.slice(0, endAt(name, ".-")); return NOT_NAMED.test(on) ? all : start + host(on) + name.slice(on.length); }),
    (s) => s.replace(DOTTED, (name) => (DOMAIN.test(name) ? host(name) : name)),
    // The setup's own name first: its maintainer's account is a part of it.
    (s) => s.replace(/(?:volchan's herd|volchan-herd)(?![\w-])/gi, kept),
    (s) => {
      const all = bare(s), here = [...names].filter(([n]) => { const b = bare(n); return b.length > 1 && all.includes(b); }).slice(0, 500);
      const marked = new Map(here.map(([n, m]) => [bare(n), m])), list = here.map(([n]) => n).sort((a, b) => b.length - a.length).map(nameLike);
      return list.length ? s.replace(new RegExp(`(?<![\\p{L}\\p{N}])(?:${list.join("|")})(?![\\p{L}\\p{N}])`, "giu"), (name) => names.get(name.toLowerCase()) ?? marked.get(bare(name)) ?? USER) : s;
    },
  ];

  return async (text) => {
    await pause?.();
    let masked = 0, out = text;
    for (const rule of rules) { out = await rule(out); await pause?.(); }
    out = out.replace(MARKS, (m) => {
      const { text: shown, kept: own } = marks[/** @type {number} */ (m.codePointAt(0)) - MARK];
      if (!own) masked++;
      return shown;
    });
    return { text: out, masked };
  };
}

/**
 * The text with every value that names a person, a machine, an address, a repository or a key replaced.
 * @param {unknown} text
 * @param {Known} [known]
 * @param {Pause} [pause]
 * @returns {Promise<Masked>}
 */
export async function mask(text, known = {}, pause) {
  try { return await masker(known, pause)(clean(plain(text))); } catch { return { text: "[left out: it could not be masked]", masked: 0 }; }
}

// A line too long keeps its start, up to a space: half a key, or a value without its name, is no longer recognised.
/** @param {string} line @returns {string} */
function shortened(line) {
  if (line.length <= MAX_LINE) return line;
  const start = line.slice(0, Math.max(0, line.lastIndexOf(" ", MAX_LINE)));
  return `${start} [... ${line.length - start.length} characters missing]`;
}
/** @param {string} text @param {number} max @returns {string} its first and last lines, max in all */
function shortest(text, max) {
  const lines = text.split("\n"), first = Math.ceil((max - 1) / 2), last = max - 1 - first;
  const some = lines.length <= max ? lines : [...lines.slice(0, first), `[... ${lines.length - first - last} lines missing]`, ...lines.slice(-last)];
  return some.map(shortened).join("\n");
}

/**
 * The report of an error, masked. It never throws, and says so when the details could not be masked.
 * @param {ErrorCard} card
 * @param {Versions} [versions] one that can't be read is "unknown"
 * @param {Known} [known]
 * @param {Pause} [pause]
 * @returns {Promise<Masked>}
 */
export async function errorReport(card, versions = {}, known = {}, pause) {
  const head = (/** @type {string} */ message) => ["Volchan's Herd error report", `Where: ${card?.where ?? "unknown"}`, `Message: ${message}`,
    `Setup: ${versions?.setup || "unknown"}`, `Herdr: ${versions?.herdr || "unknown"}`, `System: ${versions?.system || "unknown"}`];
  try {
    const run = masker(known, pause), told = plain(card.output);
    // A private key is several lines: masked before some are cut, or one is taken for the message.
    let keys = 0, error = clean(plain(card.error));
    const noKey = (/** @type {string} */ s) => (s.includes("PRIVATE KEY") ? s.replace(PRIVATE_KEY, () => { keys++; return "<token>"; }) : s);
    for (const l of told.includes("PRIVATE KEY") ? (told.match(PRIVATE_KEY) ?? []).join("\n").split("\n").map(clean) : []) if (l && (l === error || l.length > 15)) error = error.replaceAll(l, "<token>");
    const whole = noKey(told), line = error || clean(whole.split("\n").filter((l) => !/^\s+at /.test(l)).pop() ?? "");
    const text = clean(shortest(whole || noKey(line), MAX_LINES - head("").length - 2));
    // One line says it all: no output to repeat.
    const alone = !text.includes("\n") && (!line || text === line);
    const output = await run(alone ? "" : text), message = await run([clean(plain(card.what)), alone ? text : line.includes("\n") ? "" : shortened(line)].filter(Boolean).join(": "));
    return { text: [...head(message.text), ...(output.text ? ["", "Output:", output.text] : [])].join("\n"), masked: keys + output.masked + message.masked };
  } catch { return { text: head("[left out: it could not be masked]").join("\n"), masked: 0 }; }
}

/**
 * What was thrown, as a card and its report take it. An error may carry `english`, said in the report instead of its
 * message in the person's language, and `output`, all that its command said.
 * @param {unknown} e
 * @returns {{ error: string, output: string }}
 */
export function thrown(e) {
  const { message, stack, english, output } = /** @type {Partial<Error> & { english?: string, output?: string }} */ (e ?? {});
  const error = String(english ?? message ?? e), at = String(output || (english ? "" : stack) || "");
  return { error, output: at.includes(error) ? at : [error, at].filter(Boolean).join("\n") };
}
