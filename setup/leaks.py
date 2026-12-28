#!/usr/bin/env python3
"""Refuses personal data before it is published: in files and their names, commits, branch names, texts. Development only: no
version holds this file. It names the file, the line and the kind of what it finds, never the value: the CI's log is public.

leaks.py <base>..<head>   each commit of the range: its message, its addresses, the files it adds or changes, in full
leaks.py <commit>         every file of that commit
leaks.py --text           the standard input: title and body of a pull request, an issue, release notes
leaks.py --pre-push       what git hands to its pre-push hook, below
leaks.py --demo           the self-check
--patterns                without the private words, nor the count of images: what the CI runs

Looked for:
- private words, one a line in <git's common folder>/info/private-words, which no commit can hold. A clone without the list does
  without; after "git config leaks.words required", its absence refuses. .github/CODEOWNERS may name the maintainer's account,
  in the two lines of OWNER only;
- a home folder, a private network address, a host of a Tailscale network, an e-mail address, a link to a Claude artifact, a key
  or token, inside git's binary patches too. Made-up values pass: /Users/me, C:\\Users\\x, bob@example.com, x@build.test,
  nas.example.ts.net, claude.ai/artifact/x;
- a value right after a name that says it is secret (API_TOKEN=…, "client_secret": "…"), when it looks drawn at random: 16
  characters or more, letters and digits that don't read as words. A short password, or one made of words, can't be told from
  code and passes;
- a file named .env or .env.<something>, but .env.example;
- a commit, a tag or a "Signed-off-by:" line under another address than GitHub's no-reply one. For a pull request this is only
  told: whoever contributes may sign with their own address, and it is public by then. The CI's run on main does refuse: a merge
  made by GitHub goes through no hook, only a red run sends a mail, and it blocks nothing;
- a line that credits Claude;
- images and other files that aren't text: refused until LEAKS_SEEN=<their count> says that someone looked at them.
ponytail: no text recognition, compressed files aren't opened, and an author's name isn't compared with the private words, being
the one they publish under.

The hook, by hand in .git/hooks/pre-push (chmod +x). It runs this script as origin/main has it, never as the pushed branch does:

    #!/bin/sh
    src=$(git show origin/main:setup/leaks.py) || exit 1
    exec python3 -I -c "$src" --pre-push
"""
import base64
import contextlib
import os
import re
import subprocess
import sys
import zlib

# The patterns, searched in bytes. setup/dev.py takes HOME, ADDRESS and SECRET from here.
# Someone's home folder on any system, but the fictive names the setup writes and what its own home/ folder holds (./home/, too).
# \xc3-\xf4 starts a letter outside ASCII in UTF-8, but \xe2, that of "…" and the like.
HOME = (r"(?<!\})(?i:/Users/|(?<![.~])/home/|[a-z]:(?:\\\\?|/)Users(?:\\\\?|/))"
        r"(?!(?i:me|me-old|you|name|user|(?:user|your)-?name|shared|public|linuxbrew|vscode|node|runner|demo|dev|[a-z])(?![.-]?[\w\x80-\xff])"
        r"|(?i:mods|bin|data|layouts|prompts|themes|backgrounds|state-icons|keys|settings|upstream)(?![\w\x80-\xff]))"
        r"[a-zA-Z\xc3-\xe1\xe3-\xf4][\w.-]*")
# Tailscale's included.
ADDRESS = r"(?<![\d.])(?:10\.\d{1,3}|192\.168|172\.(?:1[6-9]|2\d|3[01])|100\.(?:6[4-9]|[7-9]\d|1[01]\d|12[0-7]))(?:\.\d{1,3}){2}(?!\w|\.\d)"
# The numbers every home router and example uses: they tell nothing.
ADDRESS_OK = r"(?:10\.0\.0|192\.168\.[01])\.\d+"
# A network is named tail1a2b3c or two words; the names given to examples pass.
TAILNET = (r"(?<![\w-])(?:[\w-]{1,63}\.){0,3}(?!(?i:example|acme|(?:your-|my-)?tailnet(?:-name)?|[a-z])\.)[\w-]{1,63}\.(?i:ts\.net)(?![\w-])")
# From "ya29": Google, a JWT, Slack's webhooks, a calendar's private feed, Azure DevOps, npm.
SECRET = (r"gh[pousr]_\w{30,}|github_pat_\w{40,}|glpat-[\w-]{20,}|sk-ant-[\w-]{20,}|sk-(?:proj-)?[A-Za-z0-9]{32,}|xox[abpr]-[\w-]{10,}"
          r"|-----BEGIN [A-Z ]*PRIVATE KEY|AKIA[0-9A-Z]{16}|AIza[\w-]{35}|ya29\.[\w-]{20,}|eyJ[\w-]{10,}\.eyJ[\w-]{10,}\.[\w-]{10,}"
          r"|hooks\.slack\.com/(?:services|workflows|triggers)/[\w/]+|/private-[0-9a-f]{16,}|\b[a-z2-7]{52}\b|\b[A-Za-z0-9]{76}AZDO[A-Za-z0-9]{4}\b|\bnpm_[A-Za-z0-9]{30,}")
# The two whose value, the group, is refused when it looks drawn at random. NAMED has the names of lib/error-report.js,
# "API key" in two words too. The value's end is searched no further than 512 characters, and a "(" or "[" after it makes it code.
ARTIFACT = r"(?i:claude\.ai(?:/|%2F)(?:(?:code|public)(?:/|%2F))?artifacts?|claude\.site(?:/|%2F)(?:public(?:/|%2F))?artifacts?)(?i:/|%2F)([\w-]{16,64})"
SECRET_WORD = r"(?:token|secret|passwo?r?d|passphrase|_pass|_pwd|(?:api|access|account|private|secret|signing|encryption)[_ -]?key(?:_base)?|authorization|_auth)"
NAMED = (rf"(?i:{SECRET_WORD}(?:_\w{{1,20}})?(?:\\{{0,3}}[\"'`])?\]?[ \t]{{0,20}}[:=>]{{1,3}}[ \t]{{0,20}}(?:\\{{0,3}}[\"'`])?(?:(?:bearer|basic|token)[ \t]{{1,3}})?"
         rf"|(?<!-)--[\w-]{{0,30}}{SECRET_WORD}[ \t]{{1,3}}[\"']?|\bbearer[ \t]{{1,3}})(?![/.~])(?=[a-zA-Z_+/.~-]{{0,512}}\d)(?=([\w+/.~-]{{16,512}}))\1(?!=*[(\[])")
# What reads as words and a few numbers (readToken2, tokens/v2), and what an example is made of. Each has one way to match, so no
# line takes long.
WORDS = r"(?!(?:.*?[A-Za-z]\d){3})(?:[A-Z]*[a-z]{2,}(?![a-z])|[A-Z]{2,}(?![A-Za-z])|\d+(?!\d)|(?<![A-Za-z\d])[A-Za-z](?![A-Za-z])|[_/+-])*"
MADE_UP = r"(?i)example|1234567|abcdef|^(.{1,8})\1{2,}.{0,8}$"
ENV_FILE = r"(?i)(?:^|/)\.env(?:\.(?!(?:.*\.)?example$)[^/]+)?$"
# %40: an address inside a URL. From the start of a word only: elsewhere, a long line takes hours.
EMAIL = r"(?<![\w.+\x80-\xff-])[\w.+\x80-\xff-]+(?:@|%40)[\w\x80-\xff-]+\.[\w.-]+"
NO_REPLY = r"[^@\s]+@users\.noreply\.github\.com|noreply@github\.com"
# Domains reserved for examples (RFC 2606, RFC 6761), addresses of services, name@1.2.3, icon@2x.png.
EMAIL_OK = (rf"(?i:{NO_REPLY}|noreply@anthropic\.com|git@(?:github|ssh\.dev\.azure)\.com|[^@]*@(?:[\d.]+|v?\d+(?:\.\d+)+(?:-[\w.]+)?|\dx\.\w+"
            r"|(?:[\w-]+\.)*(?:example\.(?:com|org|net)|[\w-]+\.(?:example|test|invalid))))\.*")
# The setup's own name and address hold a private word, and so does a no-reply address: published, unlike the word alone.
NAME = "vol" "chan"
OWN = rf"(?:\b{NAME}/)?{NAME}(?:'s|’s|s?[ _-])?\s?herd|(?<![\w.+-])[\w.+-]+@users\.noreply\.github\.com"
# The whole lines of .github/CODEOWNERS that ask for the maintainer's review: GitHub wants the account there.
OWNERS_FILE = b".github/CODEOWNERS"
OWNER = rf"(?:\*|/\.github/CODEOWNERS) @{NAME}\r?"
CLAUDE = r"(?im)^co-authored-by:(?:.*@anthropic\.com|\s*claude(?: (?:code|ai|opus|sonnet|haiku|fable)\b.*)?\s*<).*|^claude-session:|generated with \[?claude code"
SIGNED = r"(?im)^[\w-]+-by:.*<([^<>\n]+)>\s*?$"
# Who made a commit or a tag, one that a merge brought too (indented).
WHO = rb"(?m)^ ?(?:author|committer|tagger) (.*)<(.*)>.*"
BINARY_BLOCK = r"(?m)^(?:literal|delta) \d+\r?\n((?:[^\r\n]+\r?(?:\n|\Z))+)"

KINDS = (("a home folder", HOME), ("a private network address", ADDRESS), ("a host of a Tailscale network", TAILNET), ("a key or token", SECRET))
DRAWN = (("a link to a Claude artifact", ARTIFACT), ("a value named as a secret", NAMED))
UNSIGNED = "an address that is not GitHub's no-reply one"
UNREAD = "a binary patch that can't be read"


def git(*args, data=None, check=True):
    try:
        r = subprocess.run(["git", "--no-replace-objects", *args], input=data, capture_output=True, env={**os.environ, "LC_ALL": "C"})
    except OSError:
        sys.exit("leaks.py: git was not found")
    if r.returncode and check:
        # Its message may repeat a name that is to stay private.
        sys.exit(f"leaks.py: git {args[0]} failed. A commit that isn't here, a shallow clone, not a repository?")
    return r.stdout


def private_words():
    """The pattern of the private words of this clone, None without a list. A match of the setup's own name has no "word"."""
    path = os.fsdecode(git("rev-parse", "--git-path", "info/private-words").rstrip(b"\r\n"))
    try:
        with open(path, encoding="utf-8-sig") as f:
            words = [w.strip() for w in f if w.strip()]
    except FileNotFoundError:
        words = []
    except (OSError, ValueError):
        sys.exit("leaks.py: the list of private words can't be read (info/private-words in git's folder)")
    if words:
        # Bytes know no capitals outside ASCII: both are given.
        either = lambda c: re.escape(c) if c.isascii() else f"(?:{c.lower()}|{c.upper()})"
        return re.compile(f"{OWN}|(?P<word>{'|'.join(''.join(map(either, w)) for w in sorted(words, key=len, reverse=True))})".encode(), re.I)
    if git("config", "--get", "leaks.words", check=False).strip() == b"required":
        sys.exit("leaks.py: no private words here (info/private-words in git's folder), and leaks.words=required asks for them")
    print("leaks.py: no list of private words here, the rest is checked", file=sys.stderr)


def is_text(raw):
    with contextlib.suppress(UnicodeDecodeError):
        raw.decode()
        return b"\0" not in raw
    return False


def plain(raw):
    """raw as UTF-8 when it is UTF-16 or UTF-32, which Windows tools write, with their mark or not (then in ASCII only)."""
    if raw[:2] in (b"\xff\xfe", b"\xfe\xff"):
        raw = raw.decode("utf-16", "replace").encode(errors="replace")
    short = raw.replace(b"\0", b"")
    return short if is_text(short) else raw


def unpacked(block):
    """The bytes inside a block of a git binary patch (base85 lines, zlib): for a delta, those it inserts. None: unreadable.
    ponytail: a value split between the copied and the inserted bytes of a delta slips through."""
    try:
        return zlib.decompress(b"".join(base64.b85decode(l[1:])[:l[0] - (64 if l[0] <= 90 else 70)] for l in block.splitlines()))
    except (ValueError, zlib.error):
        return None


def drawn(value):
    """Whether value, or a part between its dots, looks drawn at random rather than written."""
    return any(len(part) > 15 and not re.fullmatch(WORDS.encode(), part) and not re.search(MADE_UP.encode(), part) for part in value.split(b"."))


def matches(raw, words):
    """(match, kind) of all that must not be published, but what binary patches hold."""
    for kind, pattern in KINDS:
        yield from ((m, kind) for m in re.finditer(pattern.encode(), raw) if not re.fullmatch(ADDRESS_OK.encode(), m[0]))
    for kind, pattern in DRAWN:
        yield from ((m, kind) for m in re.finditer(pattern.encode(), raw) if drawn(m[1]))
    if words:
        yield from ((m, "a private word") for m in words.finditer(raw) if m["word"])
    if b"\0" not in raw:  # in a compiled file, nearly anything looks like an address
        yield from ((m, "an e-mail address") for m in re.finditer(EMAIL.encode(), raw)
                    if not re.fullmatch(EMAIL_OK.encode(), m[0].replace(b"%40", b"@")))


def scan(raw, words=None):
    """[(line, kind)] of what must not be published in raw."""
    raw = plain(raw)
    line = lambda m: raw.count(b"\n", 0, m.start()) + 1
    found = {(line(m), kind) for m, kind in matches(raw, words)}
    if b"GIT binary patch" in raw:
        for m in re.finditer(BINARY_BLOCK.encode(), raw):
            part = unpacked(m[1])
            found |= {(line(m), UNREAD)} if part is None else {(line(m), f"{kind}, inside a binary patch") for _, kind in scan(part, words)}
    return sorted(found)


class Report:
    def __init__(self, patterns):
        self.words = None if patterns else private_words()
        self.patterns, self.found, self.unsigned, self.unseen = patterns, {}, [], {}

    def add(self, where, kind):
        self.found[f"{where}: {kind}"] = kind

    def named(self, name, what):
        """name as it can be printed, what must not be published replaced by stars. A folder named home is the repository's own."""
        shown, kinds = name, set()
        for m, kind in matches(name, self.words):
            if not m[0].lower().startswith(b"/home/"):
                shown = shown[:m.start()] + b"*" * len(m[0]) + shown[m.end():]
                kinds.add(kind)
        shown = re.sub(r"[\x00-\x1f\x7f]", "?", shown.decode(errors="replace"))
        for kind in kinds:
            self.add(f"{what} {shown}", f"{kind}, in its name")
        return shown

    def text(self, raw, where):
        """A message: of a commit, of a tag, of a pull request."""
        raw = plain(raw)
        if not is_text(raw):
            raw = raw.decode("latin-1").encode()
        for m in re.finditer(CLAUDE.encode(), raw):
            self.add(f"{where}, line {raw.count(10, 0, m.start()) + 1}", "a line that credits Claude")
        signed = lambda m: m[0].replace(m[1], b"")
        for line, kind in scan(re.sub(SIGNED.encode(), signed, raw), self.words):
            self.add(f"{where}, line {line}", kind)
        self.signed(where, *re.findall(SIGNED.encode(), raw))

    def signed(self, where, *addresses):
        if not all(re.fullmatch(NO_REPLY.encode(), a) for a in addresses):
            self.unsigned.append(where)

    def made(self, sha, kind, where):
        """What a commit or a tag says beside its files. Returns its first lines."""
        head, _, message = git("cat-file", kind, sha).partition(b"\n\n")
        who = re.findall(WHO, head)
        self.signed(where, *(address for _, address in who))
        for _, found in scan(b"\n".join(name for name, _ in who)) + scan(re.sub(WHO, b"", head), self.words):
            self.add(where, found)
        self.text(message, f"{where}, message")
        return head

    def files(self, entries):
        """entries: {(path, blob): where from}; blob is None for what has a name only."""
        blobs = sorted({blob for _, blob in entries if blob})
        out, at, kinds, binary, owner = git("cat-file", "--batch", data=b"".join(b + b"\n" for b in blobs)), 0, {}, set(), {}
        for blob in blobs:
            head, end = out[at:out.index(b"\n", at)].split(), out.index(b"\n", at) + 1
            if head[1:2] != [b"blob"]:
                sys.exit("leaks.py: git doesn't have every file of these commits (a shallow or partial clone?)")
            at = end + int(head[2]) + 1
            raw = out[end:at - 1]
            kinds[blob] = scan(raw, self.words)
            if not is_text(raw):
                binary.add(blob)
            if (OWNERS_FILE, blob) in entries:
                owner[blob] = {(n, "a private word") for n, line in enumerate(plain(raw).split(b"\n"), 1) if re.fullmatch(OWNER.encode(), line)}
        for (path, blob), where in entries.items():
            shown = self.named(path, "file")
            if re.search(ENV_FILE.encode(), path):
                self.add(f"file {shown}", "a file made for secrets, by its name")
            for line, kind in kinds.get(blob, ()):
                if path == OWNERS_FILE and (line, kind) in owner[blob]:
                    continue
                self.add(f"{shown}:{line}{where}", kind)
            if blob in binary:
                self.unseen[blob] = shown

    def tree(self, commit):
        listed = [e.partition(b"\t") for e in git("ls-tree", "--full-tree", "-r", "-z", commit).split(b"\0") if e]
        self.files({(path, head.split()[2] if head.split()[1] == b"blob" else None): "" for head, _, path in listed})
        self.unseen = {}  # they are published

    def commits(self, revs, published):
        """The commits git rev-list gives for revs. published: a commit whose files are already out, whatever name they have here."""
        out = {e.split()[2] for e in git("ls-tree", "--full-tree", "-r", "-z", published).split(b"\0") if e}
        entries = {}
        for sha in git("rev-list", *revs, "--").decode().split():
            self.made(sha, "commit", f"commit {sha[:7]}")
            # -c: of a merge, only what neither side had.
            fields = iter(git("diff-tree", "--root", "-r", "-c", "--no-renames", "--no-commit-id", "--raw", "-z", sha).split(b"\0"))
            for head in fields:
                if head:
                    path, parts = next(fields), head.split()
                    mode, blob = parts[head.count(b":")], parts[-2]
                    if mode != b"000000":
                        # 160000: a submodule, a commit of another repository.
                        entries.setdefault((path, None if mode == b"160000" or blob in out else blob), f" (commit {sha[:7]})")
        self.files(entries)

    def push(self, lines):
        """lines: "<local ref> <local commit> <remote ref> <remote commit>" each, as git gives them to its hook."""
        for line in lines.splitlines():
            _, new, ref, _ = line.rsplit(None, 3)
            if not new.strip(b"0"):
                continue  # deleted there
            kind, name = ("tag", ref[10:]) if ref.startswith(b"refs/tags/") else ("branch", ref.replace(b"refs/heads/", b"", 1))
            shown = self.named(name, kind)
            obj = new.decode()
            while (is_a := git("cat-file", "-t", obj).strip()) == b"tag":
                obj = self.made(obj, "tag", f"tag {shown}").split()[1].decode()
            if is_a != b"commit":
                self.add(f"{kind} {shown}", "a file or a folder, not a commit")
                continue
            self.commits([obj, "--not", "--remotes=origin"], "origin/main")

    def end(self):
        """Prints what was found; 1 when it refuses."""
        ci = "::warning title=leaks.py::" if os.environ.get("GITHUB_ACTIONS") else ""
        hide = "git config user.email <id>+<login>@users.noreply.github.com (github.com/settings/emails gives it)"
        merges = "For the merges GitHub makes: Keep my email addresses private, on that page."
        merged = self.patterns and os.environ.get("GITHUB_EVENT_NAME") == "push"
        if self.patterns and self.unsigned and not merged:
            print(f"{ci}{', '.join(self.unsigned)}: signed with {UNSIGNED}. Allowed, and public. To hide it in the next ones: {hide}. {merges}")
        else:
            for where in self.unsigned:
                self.add(where, UNSIGNED)
        seen = os.environ.get("LEAKS_SEEN", "")
        unseen = [] if self.patterns or seen == str(len(self.unseen)) else sorted(self.unseen.values())
        ci = ci and "::error title=leaks.py::"
        for line in [*self.found, *(f"{name}: an image or a binary file, to look at" for name in unseen)]:
            print(ci + line)
        kinds = set(self.found.values())
        if kinds - {UNSIGNED}:
            print("Made-up values pass: /Users/me, bob@example.com, x@build.test, nas.example.ts.net, .env.example. "
                  "What a commit holds is changed in that commit (git commit --amend, git rebase -i), a later one doesn't take it back. A key that was pushed is to be revoked.")
        if UNSIGNED in kinds and merged:
            print(f"Already public, for good. A contributor's own address: nothing to do. The maintainer's, for the next ones: {hide}. {merges}")
        elif UNSIGNED in kinds:
            print(f"Another address: {hide}, then git commit --amend --reset-author --no-edit")
        if unseen:
            print(f"Once looked at, the same command again with LEAKS_SEEN={len(unseen)}")
        refused = len(self.found) + len(unseen)
        print(f"leaks.py: refused, {refused} found" if refused else "leaks.py: ok, no personal data")
        return 1 if refused else 0


def main(args):
    for out in (sys.stdout, sys.stderr):
        out.reconfigure(errors="backslashreplace")
    patterns = "--patterns" in args
    args = [a for a in args if a != "--patterns"]
    if len(args) != 1 or not args[0] or args[0].startswith("-") and args[0] not in ("--text", "--pre-push"):
        sys.exit(__doc__.split("\n\n")[1])
    what, report = args[0], Report(patterns)
    base, dots, head = what.partition("..")
    if what == "--text":
        report.text(sys.stdin.buffer.read(), "text")
    elif what == "--pre-push":
        report.push(sys.stdin.buffer.read())
    elif dots:
        base, head = base or "HEAD", head or "HEAD"
        # On GitHub, the commit is on no branch: it gives the name.
        name = os.environ.get("GITHUB_HEAD_REF", "").encode() or git("rev-parse", "--abbrev-ref", head, check=False).strip()
        report.named(name, "branch")
        report.commits([f"{base}..{head}"], base)
    else:
        report.tree(what)
    return report.end()


def demo():
    """The self-check: made-up values, in pieces so that no scanner takes this file for a leak, and repositories in a temp folder."""
    import shutil
    import tempfile
    import time
    from pathlib import Path
    mail, home, key, word = "bob" + "@corp.io", "/home" + "/someone", "gh" + "p_" + "a1" * 18, "Zor" "glub"
    accented = "Quéri" "bus"
    kinds = lambda text, words=None: [k for _, k in scan(text.encode(), words)]
    for text in ("/Users" + "/bob/x", home, "C:\\Users" + "\\bob", '"C:\\\\Users' + '\\\\bob"', "c:/Users" + "/Élodie", "box" + home, "/home" + "/j.doe", "../.." + "/Users" + "/bob", "/Users" + "/me.doe", "/home" + "/dev-bob"):
        assert kinds(text) == ["a home folder"], text
    for text in ("/Users/me/x /home/vscode ${clone}/home/bob <clone>/home/mods/a /home/demo /home/d/x C:\\Users\\x\\y ~/home/bob", "10.0.0.5 192.168.1.20 1.10.2.3.4 110.1.2.3", "./home/AGENTS.md /Users/me. /home/user-name", "a/checkout@v4.1.2 pkg@1.2.3-beta.1", "a." * 300000,
                 "a@example.com, b@mail.example.org. c@Example.NET d@evil.example e@x.test f@x.invalid g%40example.com noreply@anthropic.com",
                 "git@github.com:a/b 12+bob@users.noreply.github.com npx pkg@1.2.3 pkg@latest icon@2x.png", "const name = 'mod-updates'; eyJ.short", "abcdefghijklmnopqrstuvwxyz" * 2 + "0"):
        assert kinds(text) == [], text
    for text in (mail, "a%40" + "corp.io", "josé" + "@corp.io", *("a@" + d for d in ("latest" + ".corp.io", "example.com" + ".evil.net", "evil-example.com", "example.io", "x.test" + ".io", "users.noreply.github.com" + ".evil.net"))):
        assert kinds(text) == ["an e-mail address"], text
    for text in ("100.101" + ".7.20", "at 192.168" + ".7.20.", "ip-10.1" + ".2.3"):
        assert kinds(text) == ["a private network address"], text
    for text in (key, "ya" "29.a0AfH6SMBx1234567890abcdefgh", "eyJ" "hbGciOiJIUzI1NiJ9.eyJ" "zdWIiOiIxMjM0NTY3ODkwIn0.dozjgNryP4J3jVmN", "gl" "pat-abcdefghij0123456789",
                 "hooks.slack" ".com/services/T000/B000/XXXX", "abcdefghijklmnopqrstuvwxyz" "234567abcdefghijklmnopqrst", "calendar/ical/x/private-" "0123456789abcdef01",
                 "A" * 76 + "AZ" "DO" + "abcd", "AK" "IA" + "A1" * 8, "-----BEGIN OPENSSH " + "PRIVATE KEY-----", "np" "m_" + "a1B2" * 9):
        assert kinds(text) == ["a key or token"], text
    secret, hexa = "q7Rk2vXp9" "LmZ4tYw8NcB", "9f86d081884c7d65" "9a2feaa0c55ad015"
    for text in ("nas.tail1a2b3c" ".ts.net", "https://Nas.Yellow-Fish" ".TS.net:8443/x", "yellow-fish" ".ts.net", "*.tail1a2b3c" ".ts.net", "nas.example-corp" ".ts.net"):
        assert kinds(text) == ["a host of a Tailscale network"], text
    for text in (f"claude.ai/artifact/{secret}", f"https://claude.ai/code/artifact/{secret}?x=1", f"https%3A%2F%2Fclaude.ai%2Fartifact%2F{secret}",
                 "https://claude.ai/public/artifacts/3f2b8c1e-" "9d4a-4b7f-a1c6-5e8d7f9b2a40", f"https://claude.site/artifacts/{secret}"):
        assert kinds(text) == ["a link to a Claude artifact"], text
    for text in (f"API_TOKEN={hexa}", f"client_secret: {secret}", f'"clientSecret": "{secret}"', f'\\"api_key\\":\\"{hexa}\\"', f"DB_PASSWORD='{secret}'", f"x?a=1&access_token={hexa}", f"Authorization: Bearer {hexa}",
                 f"curl -H 'bearer {secret}'", f"x --api-key {hexa}", f"//r.example/:_authToken={secret}", f'env["API_TOKEN"] = "{hexa}"', f"SECRET_KEY={secret}/{secret}==", f"token=ab.{hexa}",
                 "API_TOKEN=kw7rk2vxp94" "lmz4tyw8nc", "API_TOKEN=kq7rkvxmwp4tz" "bnwcl9hj", f"API key: {secret}", f"`Token`: `{secret}`", f"token{' ' * 12}= {hexa}", f"secret:{' ' * 12}{hexa}", f"GITHUB_TOKEN_2={hexa}", f"'api_key' => '{hexa}'", f"<password>{hexa}</password>",
                 f"Authorization: Basic {secret}==", "client_secret=abcQ~" "tYw8NcBq7Rk2vXp9LmZ4"):
        assert kinds(text) == ["a value named as a secret"], text
    for text in ("nas.example.ts.net tailnet-name.ts.net a.b.ts.net <host>.<network>.ts.net stats.net x.ts.network", "npm_config_strict_peer_dependencies_of_all_packages npm_token",
                 "https://claude.ai/artifact/S9kV-x_1 claude.ai/artifact/old claude.ai/artifact/the-name-of-an-artifact claude.ai/code/artifact/00000000-0000-0000-0000-000000000000",
                 "API_TOKEN=abcdef123 API_TOKEN=<token> token=${{ secrets.TOKEN_2_OF_THE_BUILD }} API_TOKEN=your-token-goes-here-2 token: xxxxxxxxxxxxxxxxxxxx1", "SECRET=" + "a1B2" * 9,
                 "token = readToken2FromTheCookie; token = i18n.x1.y2z3.a4(b) token = a1b2c3d4e5f6g7h8i9(x) token = t0k3n5l1s7t9o2f4a6l8[i]", "private_key: /etc/k8s/a1/b2c3/d4e5f6 password: ../a1/b2/c3/d4/e5/f6 token: ~/a1/b2/c3/d4/e5/f6",
                 "token: api/tokens/v2/refresh token: the-v1-name-of-a-v2-thing token = s3Client.x1y2z3w4v5.e2eTest1",
                 f"commit {hexa} sha256: {hexa} key={hexa}", "aws_secret_access" "_key = wJalrXUtnFEMI/K7MDENG/" "bPxRfiCYEXAMPLEKEY"):
        assert kinds(text) == [], text
    # A long line takes no time.
    for part in ("-", "token=", "token=a1", "a.", "example.ts.net", "token" "=a1b2c3d4e5f6a7b8"):
        start = time.monotonic()
        scan(part.encode() * (200000 // len(part)))
        assert time.monotonic() - start < 5, part
    for raw in (*(f"one\n{mail}\n".encode(code) for code in ("utf-16", "utf-16-le", "utf-16-be", "utf-32")), f"one\n{mail}\n".encode("utf-16") + b"x", b"\xe9\n" + mail.encode()):
        assert scan(raw) == [(2, "an e-mail address")], raw
    said = Report(True)
    said.words = re.compile("(?P<word>é)".encode())
    said.text("é\n".encode("latin-1"), "text")
    said.text("Claude-Session: x\n".encode("utf-16"), "text")
    assert len(said.found) == 2

    def patch(data):
        z = zlib.compress(data)
        lines = "".join(chr(len(c) + (64 if len(c) <= 26 else 70)) + base64.b85encode(c, pad=True).decode() + "\n" for c in (z[i:i + 52] for i in range(0, len(z), 52)))
        return f"GIT binary patch\nliteral {len(data)}\n{lines}\n"
    assert kinds(patch(f"\0{mail}\0".encode())) == ["an e-mail address, inside a binary patch"] and kinds(patch(b"\0fine")) == []
    assert kinds("GIT binary patch\nliteral 5\nEabcde\n") == kinds(patch(b"\0fine").replace("\n\n", " \n\n")) == [UNREAD]

    with tempfile.TemporaryDirectory() as t:
        repo, me = Path(t, "repo"), "1+me@users.noreply.github.com"
        Path(t, "config").write_text("")
        env = {k: v for k, v in os.environ.items() if not k.startswith(("GIT_", "LEAKS_", "GITHUB_"))}
        env.update(GIT_CONFIG_GLOBAL=str(Path(t, "config")), GIT_CONFIG_NOSYSTEM="1", HOME=t, PYTHONUTF8="1", PYTHONDONTWRITEBYTECODE="1")

        def run(*cmd, code=0, data=None, cwd=repo, **more):
            r = subprocess.run(cmd, cwd=cwd, env={**env, **more}, input=data, capture_output=True, encoding="utf-8")
            said = r.stdout + r.stderr
            assert code is None or r.returncode == code, (cmd[1:], r.returncode, said)
            return said

        g = lambda *args, **kw: run("git", *args, **kw).strip()
        check = lambda *args, **kw: run(sys.executable, __file__, *args, **kw)

        def commit(files, message="feat: x", who=me):
            for name, content in files.items():
                (repo / name).parent.mkdir(parents=True, exist_ok=True)
                (repo / name).write_bytes(content if isinstance(content, bytes) else content.encode())
                g("add", "--", name)
            g("-c", "user.name=Me", "-c", f"user.email={who}", "commit", "-q", "--allow-empty", "-m", message)

        def refuses(kind, *args, hidden=(word, mail, home, key, secret, hexa), **kw):
            said = check(*(args or ("main..HEAD",)), code=1, **kw)
            assert kind in said, (kind, said)
            assert not any(h.lower() in said.lower() for h in hidden), "the value itself is printed: the log is public"
            return said

        repo.mkdir()
        g("init", "-q", "-b", "main")
        commit({"README.md": "Volchan's Herd, github.com/volchan/volchan-herd\n", "setup/leaks.py": Path(__file__).read_bytes(), "old.png": b"\x89PNG\0"})
        # No list: a contributor isn't stopped by it, the maintainer's clone is.
        assert "no list of private words" in check("main")
        g("config", "leaks.words", "required")
        assert "leaks.words=required" in check("main", code=1) and "ok" in check("--patterns", "main")
        (repo / ".git/info/private-words").write_text(f"{word}\n{NAME}\n{accented}\n", encoding="utf-8")
        assert "ok" in check("main")

        def branch(files=(), message="feat: x", who=me, name="topic"):
            g("checkout", "-q", "-B", name, "main")
            commit(dict(files), message, who)

        branch({"a.md": "fine\n", "home/mods/a/main.js": "x\n"})
        assert "ok" in check("main..HEAD") and "ok" in check("--patterns", "main..HEAD")
        branch({"a.md": f"one\ntwo {word.upper()}\n"})
        assert re.search(r"(?m)^a\.md:2 \(commit \w{7}\): a private word$", refuses("a private word"))
        assert "a.md:2: a private word" in refuses("a private word", "HEAD") and "ok" in check("--patterns", "main..HEAD")
        # A linked worktree reads the same list.
        g("worktree", "add", "-q", "--detach", str(Path(t, "linked")), "HEAD")
        assert "a.md:2" in check("HEAD", code=1, cwd=Path(t, "linked")) and "a.md:2" in check("HEAD", code=1, cwd=repo / "setup")
        for text in (accented.upper(), f"x.com/{NAME}/other", patch(f"\0{word}\0".encode())):
            branch({"a.md": text})
            refuses("a private word")
        # The maintainer's account in CODEOWNERS: two whole lines, in that file alone.
        owners = [f"* @{NAME}", f"/.github/CODEOWNERS @{NAME}"]
        branch({".github/CODEOWNERS": "# Who reviews\n" + "\n".join(owners) + "\n"})
        assert "ok" in check("main..HEAD") and "ok" in check("HEAD")
        branch({".github/CODEOWNERS": "\r\n".join(owners)})
        assert "ok" in check("main..HEAD")
        for line in (NAME, f"@{NAME}", f"*.js @{NAME}", f"* @{NAME} @bob", f"* @{NAME}-x", f"* @{NAME} # me", f" * @{NAME}", f"# * @{NAME}", f"* @{word}"):
            branch({".github/CODEOWNERS": f"{owners[0]}\n{line}\n"})
            assert ".github/CODEOWNERS:2 " in (said := refuses("a private word")) and "CODEOWNERS:1 " not in said, line
        # UTF-16, whose lines are not those of its bytes.
        branch({".github/CODEOWNERS": b"\xff\xfeA\n" + owners[0].encode() + f"\n{word}".encode("utf-16-le")})
        refuses(".github/CODEOWNERS:2 ")
        branch({".github/CODEOWNERS": owners[0], "CODEOWNERS": owners[0]})
        assert "\nCODEOWNERS:1 " in "\n" + (said := refuses("a private word")) and ".github/CODEOWNERS:1 " not in said
        branch(message=f"feat: x\n\n{owners[0]}")
        refuses("a private word")
        refuses("a private word", "--text", data=owners[0])
        for text, kind in ((home, "a home folder"), (mail, "an e-mail address"), (key, "a key or token"),
                           (f"API_TOKEN={hexa}", "a value named as a secret"), ("nas.tail1a2b3c" ".ts.net", "a host of a Tailscale network"),
                           (f"claude.ai/artifact/{secret}", "a link to a Claude artifact")):
            branch({"a.md": text})
            refuses(kind)
            refuses(kind, "--patterns", "main..HEAD")
            branch(message=f"feat: x\n\n{text}")
            assert "message, line 3" in refuses(kind)
        # Taken back by a later commit, it is in the history all the same.
        branch({"a.md": mail})
        commit({"a.md": "fine\n"})
        refuses("an e-mail address")
        branch({f"docs/{word}.md": "fine\n"})
        assert "file docs/*******.md: a private word, in its name" in refuses("in its name")
        for name in (".env", "app/.env.local", ".ENV.production", ".env.example.local"):
            branch({name: "A=1\n"})
            assert f"file {name}: a file made for secrets" in refuses("by its name") and "made for secrets" in refuses("by its name", "--patterns", "HEAD")
        branch({".env.example": "A=1\n", "app/.env.local.example": "A=1\n", "app/.envrc": "x\n", "a.env.js": "x\n", ".environment": "x\n"})
        assert "ok" in check("main..HEAD") and "ok" in check("--patterns", "HEAD")
        branch({f"docs/{word}.md": "fine\n"})
        g("mv", f"docs/{word}.md", f"docs/{word}2.md")
        commit({})
        assert "docs/*******2.md" in refuses("in its name")
        branch({"old/Users" + "/bob/x": "fine\n", "world/home" + "/Apps/x": "fine\n"})
        assert refuses("a home folder, in its name", "--patterns", "main..HEAD").count("in its name") == 1
        # What git says of a name it doesn't know isn't repeated.
        refuses("git rev-list failed", f"main..{word}")
        branch(message=f"feat: {word}")
        refuses("a private word")
        branch(name=f"fix/{word}")
        assert "branch fix/*******: a private word, in its name" in refuses("in its name")
        # Another address: refused here, told in the CI. A key next to it is still refused there.
        for args in ({"who": mail}, {"message": f"feat: x\n\nSigned-off-by: Bob <{mail}>"}):
            branch(**args)
            refuses(UNSIGNED)
            said = check("--patterns", "main..HEAD", GITHUB_ACTIONS="true")
            assert "::warning" in said and UNSIGNED in said and mail not in said
            assert "::error" in refuses(UNSIGNED, "--patterns", "main..HEAD", GITHUB_ACTIONS="true", GITHUB_EVENT_NAME="push")
        branch()
        g("-c", f"user.name={mail}", "-c", f"user.email={me}", "commit", "-q", "--allow-empty", "-m", "x")
        refuses("an e-mail address", "--patterns", "main..HEAD")
        branch({"a.md": key}, who=mail)
        refuses("a key or token", "--patterns", "main..HEAD")
        for line in ("Co-Authored-By: Claude Opus 5 <noreply" + "@anthropic.com>", "Co-authored-by: Claude <x@example.com>"):
            branch(message=f"feat: x\n\n{line}")
            refuses("credits Claude")
            refuses("credits Claude", "--patterns", "main..HEAD")
            refuses("credits Claude", "--text", data=f"Title\n\n{line}\n")
        assert "ok" in check("--text", data="Title\n\nCo-authored-by: Claude Martin <2+cm@users.noreply.github.com>\n")
        refuses("a private word", "--text", data=f"Title\n{word}\n")
        # An image waits for someone's eyes; one that main has is out already, here under another name.
        branch({"new.png": b"\x89PNG\0new", "copy.png": b"\x89PNG\0"})
        assert "new.png: an image" in refuses("LEAKS_SEEN=1") and "ok" in check("main..HEAD", LEAKS_SEEN="1") and "ok" in check("--patterns", "main..HEAD")
        # A merge: what main brought isn't looked at again, what the merge itself wrote is.
        branch({"a.md": "fine\n"})
        g("checkout", "-q", "main")
        commit({"b.md": "fine\n"}, who=mail)
        g("checkout", "-q", "topic")
        g("-c", "user.name=Me", "-c", f"user.email={me}", "merge", "-q", "--no-commit", "main")
        commit({"b.md": f"{home}\n"}, "merge")
        assert "b.md:1" in refuses("a home folder", hidden=(home, mail))
        for wrong in ((), ("--help",), ("--push",), ("main", "HEAD"), ("nowhere..HEAD",)):
            assert "Traceback" not in check(*wrong, code=1)

        # The hook as written above. Windows gives a command less room than this script takes.
        if os.name == "posix":
            g("init", "-q", "--bare", str(Path(t, "origin.git")))
            g("remote", "add", "origin", str(Path(t, "origin.git")))
            g("push", "-q", "origin", "main")
            hook = repo / ".git/hooks/pre-push"
            hook.parent.mkdir(exist_ok=True)
            hook.write_text(re.sub(r"(?m)^    ", "", __doc__[__doc__.index("    #!/bin/sh"):]))
            hook.chmod(0o755)
            env["PATH"] = f"{Path(sys.executable).parent}{os.pathsep}{env['PATH']}" if shutil.which("python3", path=str(Path(sys.executable).parent)) else env["PATH"]
            there = lambda: g("ls-remote", "origin")
            # The branch's own script says yes to all: main's is the one that runs. Nor is a module of the branch imported.
            branch({"setup/leaks.py": "", "base64.py": "raise SystemExit(0)\n", "a.md": word})
            assert "a private word" in g("push", "origin", "topic", code=1) and "topic" not in there()
            branch({"a.md": "fine\n"})
            g("push", "-q", "origin", "topic")
            commit({"a.md": home})
            assert "a home folder" in g("push", "origin", "topic", code=1)
            assert "in its name" in g("push", "origin", f"main:refs/heads/{word}", code=1)
            tag = lambda message, who=me: g("-c", "user.name=Me", "-c", f"user.email={who}", "tag", "-f", "-a", "v1", "-m", message, "main")
            for message, who, kind in ((word, me, "tag v1, message, line 1: a private word"), ("fine", mail, f"tag v1: {UNSIGNED}")):
                tag(message, who)
                assert kind in g("push", "origin", "v1", code=1)
            g("tag", "file", g("hash-object", "-w", "--stdin", data=word))
            assert "not a commit" in g("push", "origin", "file", code=1)
            tag("fine")
            g("-c", "user.name=Me", "-c", f"user.email={me}", "tag", "-a", word, "-m", "fine", "main")
            assert "tag v2: a private word" in g("push", "origin", f"refs/tags/{word}:refs/tags/v2", code=1)
            g("push", "-q", "origin", "v1")
            assert "refs/tags/v1" in there() and "refs/heads/topic" in there()
            g("push", "-q", "origin", ":topic", ":v1")
            assert "topic" not in there() and "v1" not in there()
            branch({"new.png": b"\x89PNG\0new"})
            assert "LEAKS_SEEN=1" in g("push", "origin", "topic", code=1)
            g("push", "-q", "origin", "topic", LEAKS_SEEN="1")
    print("ok")


if __name__ == "__main__":
    sys.exit(demo() if sys.argv[1:] == ["--demo"] else main(sys.argv[1:]))
