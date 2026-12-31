"""configure.py --dev and --patch: working on the setup from a git clone. Development only: no install needs this file.

--dev copies the clone's home/ (external mods rebuilt from their origin and patch) into a Herdr home at each save. Files are
copied, not linked: Herdr's reload skips links. fed.json records what was copied, which tells apart three cases at each look:
a file as it was copied (the clone's new one replaces it), one changed in the home (its whole mod stays as it is and is named,
until both sides agree) and one that is gone (it comes back). Nothing is ever copied back into the clone but by --patch.
A mod folder of the home that is a link to elsewhere counts as changed there.
settings.json, keys.json, the islands' settings.json, AGENTS.local.md and CLAUDE.md come with a first install only; the
layout gets the setup's new blocks as an update does, and moves nothing.
"""
import contextlib
import io
import json
import os
import platform
import re
import shutil
import signal
import stat
import subprocess
import sys
import tempfile
import time
from pathlib import Path

from leaks import ADDRESS, HOME, SECRET

S = None  # configure.py, set by its dev_tools()
# ponytail: polling, the one way the standard library has on the three systems; a look costs a stat per file (about 450).
EVERY = 0.4  # seconds between two looks at the files
IDLE = 0.8  # the same once nothing changed for a minute
HOME_EVERY = 5  # the home itself is looked at once in that many: it changes rarely, and has as many files
SETTLE = 0.15  # a change is taken once the files stayed the same that long: an editor's or git's writes come in bursts
CODE = lambda: [S.REPO / "setup" / n for n in ("configure.py", "dev.py")]  # a running --dev keeps the one it started with
RETRY = 30  # after a failure (network, a patch that doesn't apply, a full disk)
LAST = ("mod.json", "main.js")  # written after the files they import
# What editors, macOS and Python leave in a folder; hidden files, which Herdr doesn't read either.
JUNK = re.compile(r"(^|/)(\.[^/]*|#[^/]*#|__pycache__|node_modules|[^/]*(~|\.swp|\.tmp|\.orig|\.rej|\.pyc))(/|$)")


def follows(rel):
    """Whether rel (a path under home/) is copied at each save."""
    return rel == "upstream.json" or S.mergeable(rel) and not S.PERSONAL.match(rel) and not JUNK.search(rel)


def unit(rel):
    """What changes together: a mod, else the file alone."""
    parts = rel.split("/")
    return "/".join(parts[:2]) if parts[0] == "mods" and len(parts) > 2 else rel


def read(path):
    try:
        return path.read_bytes()
    except (FileNotFoundError, NotADirectoryError, IsADirectoryError):
        return None


def load(path):
    """A JSON file of the clone. One being edited may be anything: the error names it."""
    try:
        doc = json.loads(path.read_text(encoding="utf-8"))
    except ValueError as e:
        raise ValueError(f"{path}: {e}")
    if not isinstance(doc, dict):
        raise ValueError(f"{path}: not a JSON object")
    return doc


def files_in(root, skip=JUNK):
    """{path under root: Path}, without the folders to skip nor the links, which lead anywhere. A folder that can't be read
    raises: its files would pass for deleted ones."""
    def stop(e):
        raise e
    out = {}
    for d, dirs, names in os.walk(root, onerror=stop):
        dirs[:] = [n for n in dirs if not (skip and skip.search(n))]
        out.update({f.relative_to(root).as_posix(): f for f in (Path(d, n) for n in names) if not f.is_symlink()})
    return out


def stamp(s):
    """What changes with a file, from its stat. The change time too: a tool can put the modification time back."""
    return s.st_mtime_ns, s.st_ctime_ns, s.st_size, s.st_ino


def shape(root, into):
    """into gets each file's stamp by path, for every file under root: cheap enough to ask twice a second."""
    try:
        with os.scandir(root) as entries:
            for e in entries:
                if e.is_dir(follow_symlinks=False):
                    if not JUNK.search(e.name):
                        shape(e.path, into)
                elif not JUNK.search(e.name):
                    into[e.path] = stamp(e.stat(follow_symlinks=False))
    except OSError:  # gone while it was read (the next look tells), or not readable (files_in() says so)
        into[root] = None


def clone_shape():
    out = {}
    shape(S.SOURCE, out)
    shape(S.PATCHES, out)
    out.update(shape_of([S.REPO / "setup" / "mods.json", *CODE()]))
    return out


def shape_of(paths):
    out = {}
    for p in paths:
        try:
            out[str(p)] = stamp(os.stat(p))
        except OSError:
            out[str(p)] = None
    return out


def ask_git(*args):
    return S.command(["git", "-C", str(S.REPO), *args], 20, text=True, encoding="utf-8", check=True).stdout.strip()


def git_busy():
    """Whether git is in the middle of something here: writing the files (index.lock), or stopped on conflicts."""
    try:
        return (S.REPO / ask_git("rev-parse", "--git-path", "index.lock")).exists() or bool(ask_git("ls-files", "-u", "--", "home", "setup"))
    except subprocess.CalledProcessError:
        return False  # not a git clone
    except (OSError, subprocess.SubprocessError):
        return True


def command(*args):
    """configure.py's command line, as typed in a terminal."""
    q = lambda a: f'"{a}"' if " " in str(a) else str(a)
    return " ".join(["python" if os.name == "nt" else "python3", *map(q, (S.REPO / "setup" / "configure.py", *args))])


def short(names, most=6):
    names = sorted(names)
    return ", ".join(names[:most]) + (f" (+{len(names) - most})" if len(names) > most else "")


def say(key, **kw):
    print(f"{time.strftime('%H:%M:%S')}  {S.msg(key, **kw)}", flush=True)


class Feed:
    """One home following the clone. sync() makes the home what the clone says, or changes nothing."""

    def __init__(self, home, work):
        self.home, self.work = home, work
        self.state = home / S.DEV / "fed.json"
        self.fed, self.layout = S.fed(home), None
        if self.fed:
            self.layout = load(self.state).get("layout")
        self.saved = None
        self.gone = {}  # what the clone had since the start and has no more: its layout may follow in a later save
        self.built = {}  # external mod: (what it was built from, its files)
        self.digests = {}  # path: (its stat, its digest), so a pass reads only what changed
        self.said = {}  # unit left alone: what was said about it

    def args(self):
        return () if S.home_of([]) == self.home else ("--home", self.home)

    def wanted(self):
        """({path: file} the home should have, the setup's layout, the optional mods left out), from the clone as it is."""
        S.CATALOGUE = load(S.REPO / "setup" / "mods.json")
        keep = set(S.read_setup(self.home).get("mods", []))
        drop = [m for m in S.CATALOGUE["optional"] if m["id"] not in keep]
        out = files_in(S.SOURCE)
        doc = load(S.SOURCE / "upstream.json")
        doc["mods"] = {n: m for n, m in doc["mods"].items() if n not in {m["id"] for m in drop}}
        for name, m in doc["mods"].items():
            made_of = m, read(S.PATCHES / f"{name}.patch")
            if self.built.get(name, (None,))[0] != made_of:
                dest = Path(tempfile.mkdtemp(dir=self.work))
                with contextlib.redirect_stdout(io.StringIO()):  # a line per mod, at each start
                    S.rebuilt(name, m, dest)
                self.built[name] = made_of, files_in(dest)
            out.update({f"mods/{name}/{rel}": f for rel, f in self.built[name][1].items()})
        ups = self.work / "upstream.json"
        ups.write_text(json.dumps(doc, indent=2) + "\n", encoding="utf-8")
        out["upstream.json"] = ups
        layout = load(out[f"layouts/{S.CATALOGUE['layout']}.json"])
        left = tuple(f"{r}/" for m in drop for r in (f"mods/{m['id']}", *m.get("files", [])))  # files: some are folders
        return {rel: f for rel, f in out.items() if follows(rel) and not f"{rel}/".startswith(left)}, layout, drop

    def digest(self, path):
        """The digest of a file, None when there is none (a folder: S.clear_way())."""
        try:
            s = os.stat(path)
            if stat.S_ISDIR(s.st_mode):
                return None
            was = self.digests.get(path)
            if not was or was[0] != stamp(s):
                was = self.digests[path] = stamp(s), S.digest(Path(path).read_bytes())
            return was[1]
        except (FileNotFoundError, NotADirectoryError):
            return None

    def sync(self, still=lambda: True):
        """One pass; False when something moved meanwhile, to be run again: the clone (still() says so, nothing is written yet)
        or a file of the home, changed there since it was read."""
        want, layout, drop = self.wanted()
        # Read again at each pass: Herdr's --add and --remove, and --patch, copy files and write it too.
        self.fed = S.recased(self.home, S.fed(self.home) or {}, want)
        self.gone = {r: was for r, was in {**self.gone, **self.fed}.items() if r not in want}
        put, gone, held, seen = {}, [], {}, {}
        root = os.path.join(os.path.realpath(self.home), "")
        ours = lambda rel: os.path.realpath(f"{self.home}/{rel}").startswith(root)  # a link out of the home: the person's
        for rel, f in want.items():
            new, mine, was = self.digest(str(f)), self.digest(f"{self.home}/{rel}"), self.fed.get(rel)
            seen[rel] = mine
            if mine == new:
                self.fed[rel] = new
            elif (mine is None or mine == was) and ours(rel):
                put[rel] = f.read_bytes(), 0o755 if rel.startswith("bin/") else f.stat().st_mode & 0o777
            else:
                held.setdefault(unit(rel), []).append(rel)
        for rel in [r for r in self.fed if r not in want]:
            mine = seen[rel] = self.digest(f"{self.home}/{rel}")
            if mine is None:
                del self.fed[rel]
            elif mine == self.fed[rel] and ours(rel):
                gone.append(rel)
            else:
                held.setdefault(unit(rel), []).append(rel)
        put = {r: p for r, p in put.items() if unit(r) not in held}
        # data/ is the person's (a helper there keeps what macOS allowed it): never taken away, as by an update.
        gone = [r for r in gone if unit(r) not in held and not r.startswith("data/")]
        if not still():
            return False
        digests = {r: S.digest(data) for r, (data, _) in put.items()}
        if put:
            self.save(next=digests)
        if not self.write(put, gone, seen):
            return False
        for u in {unit(r) for r in gone if unit(r) != r} - {unit(r) for r in want}:
            # A mod taken out leaves what Herdr itself wrote there (jsconfig.json, its types): Herdr would load that as a mod.
            if (self.home / u).is_dir() and all(S.NOT_MERGED.search(r) for r in files_in(self.home / u, skip=None)):
                S.remove(self.home / u)
        self.fed.update(digests)
        for r in gone:
            del self.fed[r]
        S.repaint(self.home, self.gone, layout)
        now = S.digest(json.dumps(layout).encode())
        if self.layout != now:
            self.put_layout(layout, drop, want)
            self.layout = now
        self.save()
        for key, files in (("dev.copied", put), ("dev.gone", gone)):
            if files:
                say(key, files=short(files))
        self.tell(held)
        return True

    def write(self, put, gone, seen):
        """Mod by mod: its files, then those that import them; the ones that go last. False as soon as a file isn't the one
        sync() saw: it was changed in the home since."""
        S.clear_way(self.home, put, {g: self.fed[g] for g in gone})
        for rel in [*sorted(put, key=lambda r: (unit(r), r.endswith(LAST), r)), *gone]:
            dst = self.home / rel
            now = self.digest(f"{self.home}/{rel}")
            if rel not in put and now is None:  # it was in the way
                continue
            if now != seen[rel]:
                return False
            if rel not in put:
                S.unlink(self.home, dst)
                continue
            data, mode = put[rel]
            dst.parent.mkdir(parents=True, exist_ok=True)
            S.write_atomic(dst, data)
            if os.name != "nt" and dst.stat().st_mode & 0o777 != mode:
                dst.chmod(mode)
        return True

    def put_layout(self, layout, drop, want):
        """The clone's new blocks into the home's layout. Another root would replace the whole layout: the person's stays."""
        mine = self.home / "layouts" / f"{S.CATALOGUE['layout']}.json"
        try:
            root = json.loads(mine.read_text(encoding="utf-8"))["id"]
        except (OSError, ValueError, KeyError, TypeError):
            root = layout.get("id")  # none, or unreadable: S.put_layout() puts the clone's and keeps the broken one aside
        if root != layout.get("id") or not layout.get("children"):
            return say("dev.layoutKept")
        blocks = S.put_layout(self.home, layout, drop, lambda mod: any(r.startswith(f"mods/{mod}/") for r in want), S.given(self.home))
        # As an install does: else a block missing from one branch stays out on the next, and one taken out here comes back.
        S.write_setup(self.home, {**S.read_setup(self.home), "blocks": sorted(blocks)})
        if self.layout:
            say("dev.layout")

    def tell(self, held):
        """Says once what stays as it was changed in the home, and how to go on."""
        external = load(S.SOURCE / "upstream.json")["mods"]
        for u, rels in held.items():
            if self.said.get(u) == sorted(rels):
                continue
            self.said[u] = sorted(rels)
            name, alone = u.removeprefix("mods/"), rels == [u]
            say("dev.heldPatch" if name in external else "dev.held", unit=u, files=short(r.removeprefix(u + "/") for r in rels),
                command=command("--patch", name, *self.args()), home=self.home / ("" if alone else u), clone=S.SOURCE / ("" if alone else u))
        for u in [u for u in self.said if u not in held]:
            del self.said[u]
            say("dev.again", unit=u)

    def save(self, **more):
        doc = json.dumps({"repo": str(S.REPO), "layout": self.layout, "files": self.fed, **more}, indent=1, sort_keys=True)
        if doc != self.saved:
            self.state.parent.mkdir(exist_ok=True)
            S.write_atomic(self.state, doc)
            self.saved = doc

    def home_shape(self):
        held = [r for rels in self.said.values() for r in rels]  # one that was never copied too: deleting it brings the clone's
        return shape_of([f"{self.home}/{r}" for r in ("setup.json", *self.fed, *held)])


def seed(home):
    """A normal install starts to follow: setup.json tells what it copied, so what differs was changed in the home."""
    if S.fed(home) is None:
        (home / S.DEV).mkdir(exist_ok=True)
        S.write_atomic(home / S.DEV / "fed.json", json.dumps({"files": S.read_setup(home)["files"]}))


def follow(home):
    """--dev: until Ctrl-C (or SIGTERM), which always lets a pass that is writing finish."""
    seed(home)
    lock = S.hold(home, "watch")
    if not lock:
        sys.exit(S.msg("dev.running", home=home))
    with S.hold(home, "write", wait=True):
        setup = S.read_setup(home)
        if setup.get("source") != str(S.REPO):  # another clone or worktree than last time: Herdr's own installs come from it too
            S.write_setup(home, {**setup, "source": str(S.REPO)})
    stop = []
    for sig in (signal.SIGINT, signal.SIGTERM):
        signal.signal(sig, lambda *_: stop.append(1))
    S.sweep(home)
    left = home / S.DEV / "work"  # names the temp folder of the last --dev, which a kill leaves there
    old = Path((read(left) or b"").decode(errors="replace"))
    if old.name.startswith("herdr-dev-") and old.parent == Path(tempfile.gettempdir()):
        shutil.rmtree(old, ignore_errors=True)
    with tempfile.TemporaryDirectory(prefix="herdr-dev-") as work, lock:
        S.write_atomic(left, work)
        feed = Feed(home, Path(work))
        print(S.msg("dev.started", repo=S.REPO, home=home), flush=True)
        watch(feed, stop)
    print(S.msg("dev.stopped", dev=command("--dev", *feed.args()), normal=command(*feed.args())), flush=True)


def watch(feed, stop):
    seen = here = None  # the clone and the home as the last pass found them: one that wrote is followed by one that checks
    code = shape_of(CODE())
    busy_since = failed = looks = 0
    changed = time.monotonic()
    while not stop:
        if not (feed.home / "setup.json").exists():
            return print(S.msg("dev.homeGone", home=feed.home), flush=True)
        now, looks = clone_shape(), looks + 1
        if now == seen and (looks % HOME_EVERY or feed.home_shape() == here) and not (failed and time.monotonic() > failed + RETRY):
            time.sleep(EVERY if time.monotonic() - changed < 60 else IDLE)
            continue
        changed = time.monotonic()
        if git_busy():
            busy_since = busy_since or time.monotonic()
            if busy_since > 0 and time.monotonic() - busy_since > 3:
                say("dev.gitBusy")
                busy_since = float("-inf")
            time.sleep(EVERY if busy_since > 0 else 1)
            continue
        busy_since = 0
        time.sleep(SETTLE)
        if clone_shape() != now:
            continue
        writing = S.hold(feed.home, "write")
        if not writing:  # an install Herdr started is writing: after it
            time.sleep(EVERY)
            continue
        with writing:
            try:
                failed, home = 0, feed.home_shape()
                done = feed.sync(lambda: clone_shape() == now and not git_busy())
            except (SystemExit, Exception) as e:  # a clone being worked on can hold anything: said, then tried again
                if stop:
                    return
                say("dev.failed", error=e.code if isinstance(e, SystemExit) else S.reason(e))
                failed, done = time.monotonic(), True
        if done:
            seen, here, looks = now, home, HOME_EVERY - 1
        if code and code != shape_of(CODE()):
            code = say("dev.codeChanged")  # once


def patch(home, name):
    """--patch: setup/patches/<name>.patch made from the external mod as it is in home, checked by building it again."""
    ups = S.SOURCE / "upstream.json"
    doc = load(ups)
    names = sorted(doc["mods"])
    if name not in names:
        sys.exit(S.msg("dev.notExternal", name=name, names=", ".join(names)))
    root, copied = home / "mods" / name, S.fed(home)
    if copied is None or not root.is_dir():
        sys.exit(S.msg("dev.notFollowed", name=name, home=home, command=command("--dev", *(() if S.home_of([]) == home else ("--home", home)))))
    file, full = S.PATCHES / f"{name}.patch", lambda rel: f"mods/{name}/{rel}"
    mine = lambda rel: follows(full(rel))
    with tempfile.TemporaryDirectory() as t:
        t = Path(t)
        S.rebuilt(name, doc["mods"][name], t / "now")
        now = contents(t / "now")
        theirs = {rel: f.read_bytes() for rel, f in files_in(root).items() if mine(rel)}
        same = lambda a, b: {r: S.digest(d) for r, d in a.items() if mine(r)} == {r: S.digest(d) for r, d in b.items() if mine(r)}
        was = {rel: d for rel, d in copied.items() if rel.startswith(full(""))}
        if was != {full(r): S.digest(d) for r, d in now.items() if mine(r)} and not same(now, theirs):
            # Made now, the patch would undo what the clone got since (a merge, another branch).
            sys.exit(S.msg("dev.patchBehind", name=name, home=root))
        # Herdr's update of an external mod moves its commit in the home's upstream.json: the clone's follows.
        try:
            entry = {**doc["mods"][name], "base": json.loads((home / "upstream.json").read_text(encoding="utf-8"))["mods"][name]["base"]}
        except (OSError, ValueError, KeyError, TypeError):
            entry = doc["mods"][name]
        S.origin(name, entry, t / "origin")
        base = contents(t / "origin")
        # Line endings an editor changed aren't a change; what isn't the setup's (config.json, jsconfig.json…) stays as it was.
        ours = {rel: d if b"\0" in d or b"\r\n" in now.get(rel, base.get(rel, b"")) else S.norm(d) for rel, d in theirs.items()}
        ours.update({rel: d for rel, d in now.items() if not mine(rel)})
        words = personal()
        found = lambda *data: {m[0] for d in data for m in words.finditer(d)}
        named = sorted(rel for rel, d in ours.items() if d not in (base.get(rel), now.get(rel)) and found(rel.encode(), d) - found(base.get(rel, b""), now.get(rel, b"")))
        if named:
            sys.exit(S.msg("dev.patchPersonal", name=name, files=", ".join(named)))
        for rel, data in ours.items():
            (t / "ours" / rel).parent.mkdir(parents=True, exist_ok=True)
            (t / "ours" / rel).write_bytes(data)
            (t / "ours" / rel).chmod((root / rel if rel in theirs else t / "now" / rel).stat().st_mode & 0o777)
        (t / "ours").mkdir(exist_ok=True)
        runs = lambda side, rel: (t / side / rel).is_file() and bool((t / side / rel).stat().st_mode & 0o100)
        changed = short(r for r in {*ours, *now} if ours.get(r) != now.get(r) or runs("ours", r) != runs("now", r))
        diff = diff_trees(t)
        if diff:
            S.apply(diff, t / "origin")
        again = contents(t / "origin")
        if again != ours:
            sys.exit(S.msg("dev.patchWrong", name=name, files=short(r for r in {*again, *ours} if again.get(r) != ours.get(r))))
    if entry != doc["mods"][name]:
        doc["mods"][name] = entry
        S.write_atomic(ups, json.dumps(doc, indent=2) + "\n")
    if diff:
        S.write_changed(file, diff)
    else:
        file.unlink(missing_ok=True)
    print(S.msg("dev.patched", file=file, files=changed) if changed else S.msg("dev.unchanged", name=name))
    # Recorded as copied: the watcher may not run now, and the next --patch compares with it.
    with S.hold(home, "write", wait=True):
        feed = Feed(home, None)
        feed.fed = {r: d for r, d in feed.fed.items() if not r.startswith(full(""))} | {full(r): S.digest(d) for r, d in ours.items() if mine(r)}
        feed.save()


def contents(root):
    """{path: bytes} of every file under root, hidden ones too, links aside."""
    return {rel: f.read_bytes() for rel, f in files_in(root, skip=None).items()}


def personal():
    """What must not be published: a key, someone's home folder, a private address, or this machine's own values (its name,
    its home folder as each system and JSON writes it, git's name and e-mail). ponytail: the full scan comes before a push;
    a login name or an SSH host alone is left to it, being an ordinary word too often."""
    h = str(Path.home())
    who = {h, h.replace("\\", "/"), h.replace("\\", "\\\\"), platform.node().split(".")[0]} - {"localhost"}
    for key in ("user.name", "user.email"):
        with contextlib.suppress(OSError, subprocess.SubprocessError):
            v = ask_git("config", key)
            # A name in one word can be the GitHub account, which the setup's own addresses hold.
            if (" " in v or "@" in v) and not v.endswith("noreply.github.com"):
                who.add(v)
    return re.compile(rf"(?<!\w)(?:{'|'.join([*(f'(?i:{re.escape(w)})' for w in who if len(w) > 3), HOME, ADDRESS])})|{SECRET}".encode())


def diff_trees(t):
    """git's binary diff from t/origin to t/ours, byte for byte."""
    subprocess.run(["git", "init", "-q", str(t / "r")], capture_output=True, check=True)
    # ponytail: Windows keeps no executable bit, so a patch made there drops it from a new or changed script; no external mod
    # needs one today. bin/herdr-setup-export's modes() is the way if one does.
    git = lambda wt, *a: subprocess.run(["git", "-c", "core.autocrlf=false", "-c", "core.safecrlf=false", f"--git-dir={t / 'r' / '.git'}", f"--work-tree={wt}", *a],
                                        cwd=wt, capture_output=True, check=True).stdout
    trees = []
    for side in ("origin", "ours"):
        git(t / side, "read-tree", "--empty")
        git(t / side, "add", "-A", "-f", ".")
        trees.append(git(t / side, "write-tree").decode().strip())
    return git(t / "ours", "diff", "--binary", "--full-index", "--no-renames", "--no-color", "--no-ext-diff", "--no-textconv",
               "--src-prefix=a/", "--dst-prefix=b/", *trees)


def checks():
    """The self-check (configure.py --demo): a clone, a home and an external mod's origin of its own, in a temp folder."""
    from unittest import mock
    say_ = S.msg
    with tempfile.TemporaryDirectory() as t:
        t = Path(t)
        run = lambda d, *a: subprocess.run(["git", "-C", str(d), "-c", "user.name=t", "-c", "user.email=t@t.invalid", "-c", "commit.gpgsign=false", *a],
                                           capture_output=True, text=True, check=True).stdout.strip()

        def lay(root, files):
            for rel, text in files.items():
                (root / rel).parent.mkdir(parents=True, exist_ok=True)
                (root / rel).write_bytes(text.encode())

        up, repo, home, work = t / "up", t / "clone", t / "herdr", t / "work"
        work.mkdir()
        lay(up, {"m/ext/main.js": "one\ntwo\nthree\n", "m/ext/old.js": "x\n", "m/ext/config.json": "{}\n"})
        run(t, "init", "-q", str(up))
        run(up, "add", "m")
        run(up, "commit", "-q", "-m", "1")
        block = lambda i: {"id": i, "type": "block", "content": {"mod": i}}
        layout = lambda *ids: json.dumps({"id": "root", "type": "row", "children": [block(i) for i in ids]})
        ext = {"repo": str(up), "cache": "ext", "path": "m/ext", "base": run(up, "rev-parse", "HEAD")}
        lay(repo, {"home/upstream.json": json.dumps({"mods": {"ext": ext}}, indent=2) + "\n", "home/layouts/l.json": layout("a", "b"),
                   "home/mods/a/main.js": "a1\n", "home/mods/a/lib.js": "l1\n", "home/mods/a/i18n/fr.json": "{}\n", "home/mods/opt/main.js": "o\n", "home/data/opt/tool": "t\n",
                   "home/settings.json": '{"s": "clone"}', "home/bin/tool": "#!/bin/sh\n", "home/mods/a/config.json": '{"c": "clone"}', "home/shared.json": '{"c": 1}',
                   "home/keys.json": "{}", "home/keys.windows-linux.json": "{}", "home/layouts/l.svg": "s1\n",
                   "setup/mods.json": json.dumps({"layout": "l", "optional": [{"id": "opt", "label": "opt", "blocks": ["opt"], "files": ["data/opt"]}]}), "setup/allowed_signers": ""})
        (repo / "setup/patches").mkdir()
        run(t, "init", "-q", "-b", "trunk", str(repo))
        run(repo, "add", "home", "setup")
        run(repo, "commit", "-q", "-m", "1")
        run(repo, "tag", "v1")
        own = {"settings.json": '{"s": "mine"}', "mods/a/config.json": '{"c": "mine"}', "data/notes.json": "[1]", "shared.json": '{"mine": 1}'}
        out = io.StringIO()
        with mock.patch.dict(S.__dict__, REPO=repo, SOURCE=repo / "home", PATCHES=repo / "setup/patches", VERSION="1", set_lang=lambda *a: None,
                             CATALOGUE=json.loads((repo / "setup/mods.json").read_text())), \
                contextlib.redirect_stdout(out):
            S.install(home, set())
            assert not (home / "mods/a/config.json").exists() and not (home / "shared.json").exists() and not (home / "mods/opt").exists(), "this machine's files installed"
            lay(home, own)
            seed(home)
            feed = Feed(home, work)
            text = lambda rel: read(home / rel) and (home / rel).read_text()
            said = lambda: (out.getvalue(), out.seek(0), out.truncate())[0]
            line = lambda key: say_(key, **dict.fromkeys(("file", "unit", "files", "home", "clone", "command", "error"), "|")).split("|")
            kept = lambda: {rel: text(rel) for rel in own} == own or sys.exit("the person's files changed")
            assert feed.sync() and not (home / "data/opt").exists() and kept() and (home / "bin/tool").stat().st_mode & 0o100 or os.name == "nt"
            # A save, a new file, a new mod, a file gone, an optional mod left out; the home's own files and its layout's places stay.
            lay(home, {"layouts/l.json": layout("b", "a")})
            lay(repo, {"home/mods/a/main.js": "a2\n", "home/mods/a/more.js": "m\n", "home/mods/n/main.js": "n\n", "home/mods/a/.x.swp": "", "home/mods/a/main.js~": "",
                       "home/settings.json": '{"s": "clone2"}', "home/mods/a/config.json": '{"c": "clone2"}', "home/layouts/l.json": layout("a", "b", "n")})
            (repo / "home/mods/a/lib.js").unlink()
            assert not feed.sync(lambda: False) and text("mods/a/main.js") == "a1\n" and not (home / "mods/n").exists(), "written while the clone moved"
            assert feed.sync() and kept() and [text(f"mods/{r}") for r in ("a/main.js", "a/more.js", "n/main.js", "a/lib.js", "opt/main.js")] == ["a2\n", "m\n", "n\n", None, None]
            assert not list((home / "mods/a").glob("*~")) and [c["id"] for c in json.loads(text("layouts/l.json"))["children"]] == ["b", "n", "a"], text("layouts/l.json")
            # A block gone from the clone (another branch) and back; then one the clone gave, taken out here: it stays out.
            shown = lambda: sorted(c["id"] for c in json.loads(text("layouts/l.json"))["children"])
            for ids in ("an", "abn"):
                lay(repo, {"home/layouts/l.json": layout(*ids)})
                assert feed.sync() and shown() == list(ids), shown()
            lay(home, {"layouts/l.json": layout("b", "a")})
            lay(repo, {"home/layouts/l.json": layout("a", "b", "n", "o")})
            assert feed.sync() and shown() == ["a", "b", "o"], shown()
            # Another wallpaper, its layout in the same save or in a later one: the home's layout shows it, its fit kept.
            wears = lambda name, *ids: json.dumps({**json.loads(layout(*ids)), "background": {"image": f"backgrounds/{name}", "fit": "cover"}})
            lay(repo, {"home/backgrounds/1.png": "1", "home/layouts/l.json": wears("1.png", "a", "b", "n", "o")})
            assert feed.sync() and json.loads(text("layouts/l.json"))["background"]["image"] == "backgrounds/1.png"
            lay(home, {"layouts/l.json": text("layouts/l.json").replace("cover", "contain")})
            for was, now, later in (("1.png", "2.jpg", False), ("2.jpg", "1.png", True)):
                (repo / "home/backgrounds" / was).unlink()
                lay(repo, {f"home/backgrounds/{now}": now})
                assert not later or feed.sync()
                lay(repo, {"home/layouts/l.json": wears(now, "a", "b", "n", "o")})
                assert feed.sync() and json.loads(text("layouts/l.json"))["background"] == {"image": f"backgrounds/{now}", "fit": "contain"}, text("layouts/l.json")
                assert not (home / "backgrounds" / was).exists() and shown() == ["a", "b", "o"]
            # Changed in the home: the whole mod waits, whatever the clone does, a deletion included; it follows again once both agree.
            said()
            lay(home, {"mods/a/main.js": "mine\n"})
            lay(repo, {"home/mods/a/more.js": "m2\n", "home/mods/n/main.js": "n2\n"})
            (repo / "home/mods/a/main.js").unlink()
            assert feed.sync() and (text("mods/a/main.js"), text("mods/a/more.js"), text("mods/n/main.js")) == ("mine\n", "m\n", "n2\n")
            told = said()
            assert line("dev.held")[1] in told, told
            assert feed.sync() and said() == "", "said twice"
            lay(repo, {"home/mods/a/main.js": "mine\n"})
            assert feed.sync() and text("mods/a/more.js") == "m2\n" and line("dev.again")[1] in said()
            # The other way: deleted in the home, the clone's comes back. A mod taken out goes with what Herdr wrote in it.
            (home / "mods/a/main.js").unlink()
            lay(home, {"mods/n/jsconfig.json": "{}"})
            shutil.rmtree(repo / "home/mods/n")
            assert feed.sync() and text("mods/a/main.js") == "mine\n" and not (home / "mods/n").exists() and kept()
            # Made in the home, then in the clone: it waits too, and the watcher sees it go.
            lay(home, {"mods/a/both.js": "mine\n"})
            lay(repo, {"home/mods/a/both.js": "clone\n"})
            assert feed.sync() and text("mods/a/both.js") == "mine\n"
            was = feed.home_shape()
            (home / "mods/a/both.js").unlink()
            assert feed.home_shape() != was and feed.sync() and text("mods/a/both.js") == "clone\n"
            (repo / "home/mods/a/both.js").unlink()
            assert feed.sync() and text("mods/a/both.js") is None
            # Changed in the home between the look and the copy, or the removal: kept, the pass starts over.
            for do in (lambda: lay(repo, {"home/mods/a/main.js": "a3\n"}), (repo / "home/mods/a/more.js").unlink):
                do()
                rel = next(r for r in ("mods/a/more.js", "mods/a/main.js") if read(repo / "home" / r) != read(home / r))
                was = read(home / rel)
                assert not feed.sync(lambda: lay(home, {rel: "here\n"}) or True) and feed.sync() and text(rel) == "here\n", rel
                (home / rel).write_bytes(was)
                assert feed.sync() and read(home / rel) == read(repo / "home" / rel)
            # A file that becomes a folder, and back.
            for old, new in (("a/x", "a/x/y"), ("a/x/y", "a/x")):
                lay(repo, {f"home/mods/{old}": "1"})
                assert feed.sync() and text(f"mods/{old}") == "1"
                (repo / "home/mods" / old).unlink()
                if old == "a/x/y":
                    (repo / "home/mods/a/x").rmdir()
                lay(repo, {f"home/mods/{new}": "2"})
                assert feed.sync() and text(f"mods/{new}") == "2"
                shutil.rmtree(repo / "home/mods/a/x") if new == "a/x/y" else (repo / "home/mods/a/x").unlink()
                assert feed.sync() and not (home / "mods/a/x").exists()
            # The person's own folder or file where the clone needs the other: put aside, never lost, and the rest goes on.
            lay(home, {"prompts/f/own": "p", "prompts/g": "p"})
            lay(repo, {"home/prompts/f": "1", "home/prompts/g/h": "2"})
            assert feed.sync() and (text("prompts/f"), text("prompts/g/h")) == ("1", "2")
            assert [read(next((home / "prompts").glob(p))) for p in ("f.old-*/own", "g.old-*")] == [b"p", b"p"]
            # A name whose case changes: one file. On a disk that ignores case, its removal would take the new one away.
            for old, new, body in (("h", "H", "2"), ("H", "h", "3")):
                (repo / "home/prompts/g" / old).unlink()
                lay(repo, {f"home/prompts/g/{new}": body})
                assert feed.sync() and text(f"prompts/g/{new}") == body and not feed.said, new
            shutil.rmtree(repo / "home/prompts")
            assert feed.sync() and not (home / "prompts/g").exists()
            # Changed with its size and its time as they were.
            at = (home / "mods/a/main.js").stat()
            (home / "mods/a/main.js").write_bytes(b"me\n")
            os.utime(home / "mods/a/main.js", ns=(at.st_atime_ns, at.st_mtime_ns))
            lay(repo, {"home/mods/a/main.js": "a5\n"})
            assert os.name == "nt" or feed.sync() and text("mods/a/main.js") == "me\n"  # Windows keeps no change time
            (home / "mods/a/main.js").unlink()
            assert feed.sync() and text("mods/a/main.js") == "a5\n"
            said()
            # Killed while it copied: what was copied isn't taken for a change made in the home.
            lay(repo, {"home/mods/a/i18n/fr.json": "[1]", "home/mods/a/main.js": "a4\n"})
            with mock.patch.object(S, "write_atomic", lambda f, data, real=S.write_atomic: real(f, data) if f.name != "main.js" else 1 / 0), contextlib.suppress(ZeroDivisionError):
                feed.sync()
            assert text("mods/a/i18n/fr.json") == "[1]" and text("mods/a/main.js") != "a4\n"
            lay(repo, {"home/mods/a/i18n/fr.json": "[2]"})
            feed = Feed(home, work)
            assert feed.sync() and not feed.said and text("mods/a/i18n/fr.json") == "[2]"
            # A mod folder that is a link to elsewhere: nothing is written nor deleted there. A mod taken out leaves what is the person's.
            if os.name != "nt":  # links need a right there
                lay(repo, {"home/mods/k/main.js": "k\n", "home/mods/h/main.js": "h\n"})
                assert feed.sync()
                lay(home, {"mods/h/.git/config": "mine"})
                os.replace(home / "mods/k", t / "k")
                (home / "mods/k").symlink_to(t / "k")
                shutil.rmtree(repo / "home/mods/k")
                shutil.rmtree(repo / "home/mods/h")
                assert feed.sync() and read(t / "k/main.js") == b"k\n" and text("mods/h/.git/config") == "mine"
                (home / "mods/k").unlink()
            # A clone file that is another thing while it is edited: nothing is copied, and the error names it. Another layout: the home's stays.
            for rel in ("home/upstream.json", "setup/mods.json", "home/layouts/l.json"):
                good = read(repo / rel)
                for bad in ("[]", "{"):
                    lay(repo, {rel: bad})
                    try:
                        raise AssertionError(feed.sync())
                    except ValueError as e:
                        assert str(repo / rel) in str(e), e
                (repo / rel).write_bytes(good)
            was, good = text("layouts/l.json"), read(repo / "home/layouts/l.json")
            for bad in ("{}", layout("a").replace("root", "other")):
                lay(repo, {"home/layouts/l.json": bad})
                assert feed.sync() and text("layouts/l.json") == was
            (repo / "home/layouts/l.json").write_bytes(good)
            lay(repo, {"home/mods/a/main.js": "mine\n", "home/mods/a/i18n/fr.json": "{}\n", "home/mods/a/more.js": "m2\n"})
            assert feed.sync() and kept()
            # An update is refused, and the check names the clone without asking GitHub.
            code, told = S.said(S.main, ["--home", str(home), "--check"])
            assert code == 0 and json.loads(told)["follows"] == str(repo) and not json.loads(told)["update"], told
            assert str(repo) in S.said(S.main, ["--home", str(home), "--update"])[0]
            assert S.said(S.main, ["--home", str(repo / "home"), "--dev"])[0] == S.msg("dev.isSource", home=repo / "home")
            # A mod added while no watcher runs brings the clone's other changes: not taken for changes made in the home either.
            lay(repo, {"home/mods/a/main.js": "a5\n"})
            feed.save()
            assert S.said(S.main, ["--home", str(home), "--no-font", "--no-backup", "--add", "opt"])[0] == 0 and text("mods/opt/main.js") == "o\n"
            lay(repo, {"home/mods/a/main.js": "mine\n"})
            feed = Feed(home, work)
            assert feed.sync() and not feed.said and text("mods/a/main.js") == "mine\n"
            # Beside a watcher that runs, with a save before the install and one after: no change made in the home either.
            for flag, body in (("--remove", "b1\n"), ("--add", "b2\n")):
                lay(repo, {"home/mods/a/main.js": body})
                assert S.said(S.main, ["--home", str(home), "--no-font", "--no-backup", flag, "opt"])[0] == 0
                lay(repo, {"home/mods/a/main.js": body + body})
                assert feed.sync() and not feed.said and text("mods/a/main.js") == body + body, flag
            lay(repo, {"home/mods/a/main.js": "mine\n"})
            assert feed.sync()
            # git at work, or stopped on conflicts: not the moment.
            assert not git_busy()
            (repo / ".git/index.lock").touch()
            assert git_busy()
            (repo / ".git/index.lock").unlink()
            run(repo, "add", "home", "setup")
            run(repo, "commit", "-q", "-m", "2")
            run(repo, "checkout", "-q", "-b", "side", "HEAD~1")
            lay(repo, {"home/mods/a/main.js": "side\n"})
            run(repo, "commit", "-q", "-m", "3", "--", "home/mods/a/main.js")
            subprocess.run(["git", "-C", str(repo), "-c", "user.name=t", "-c", "user.email=t@t.invalid", "merge", "-q", "trunk"], capture_output=True)
            assert git_busy()
            run(repo, "merge", "--abort")
            run(repo, "checkout", "-q", "trunk")
            assert not git_busy() and feed.sync()
            # --patch: the external mod as the home has it, a file more, one less, never its config.json; built again, the same.
            lay(home, {"mods/ext/main.js": "one\r\nTWO\r\nthree\r\n", "mods/ext/new.js": "new\n", "mods/ext/config.json": '{"token": 1}', "mods/ext/jsconfig.json": "{}"})
            (home / "mods/ext/old.js").unlink()
            assert feed.sync() and line("dev.heldPatch")[1] in said() and not (home / "mods/ext/old.js").exists()
            feed.save()
            patch(home, "ext")
            made = (repo / "setup/patches/ext.patch").read_text()
            assert "+TWO\n" in made and "+new" in made and "-x" in made and "token" not in made and "jsconfig" not in made and "\r" not in made, made
            with tempfile.TemporaryDirectory() as again:
                S.rebuilt("ext", ext, Path(again, "ext"))
                assert contents(Path(again, "ext")) == {"main.js": b"one\nTWO\nthree\n", "new.js": b"new\n", "config.json": b"{}\n"}
            feed = Feed(home, work)
            assert feed.sync() and not feed.said and kept()
            patch(home, "ext")
            assert (repo / "setup/patches/ext.patch").read_text() == made
            if os.name != "nt":  # a mode alone is a change too, and said
                for mode, patched in ((0o755, True), (0o755, False), (0o644, True)):
                    (home / "mods/ext/main.js").chmod(mode)
                    said()
                    patch(home, "ext")
                    assert (line("dev.patched")[1] in said()) == patched, mode
                assert (repo / "setup/patches/ext.patch").read_text() == made

            def refused(key):
                was = files_in(repo), (repo / "setup/patches/ext.patch").read_bytes()
                code = S.said(patch, home, "ext")[0]
                assert str(code).startswith(S.msg(key, name="ext", files="|", home="|", command="|").split("|")[0]) and was == (files_in(repo), (repo / "setup/patches/ext.patch").read_bytes()), code

            for mine in (f"open({str(Path.home())!r})\n", f"token = 'ghp_{'a1' * 18}'\n", "https://calendar.example.com/ical/x/private-" "0123456789abcdef01\n", "cd /home" + "/someone/x\n", '"C:\\\\Users\\\\someone"\n', "ip = 192.168" + ".7.20\n",
                         '"C:\\Users' + '\\Élodie"\n', "cd /Users" + "/Élodie\n", "cd /home" + "/Мария\n", "cd /home" + "/Méline\n", "on BUILD-pc7\n"):
                lay(home, {"mods/ext/new.js": mine})
                with mock.patch.object(platform, "node", lambda: "Build-PC7.local"):
                    refused("dev.patchPersonal")
            assert not any(personal().search(x.encode()) for x in ("/Users/me/x", "/home/…", "/Users/<name>", "C:\\Users\\x\\é"))
            # The clone's patch moved on since the copy: a patch from here would undo that.
            lay(home, {"mods/ext/new.js": "mine\n"})
            (repo / "setup/patches/ext.patch").write_bytes(made.replace("+TWO", "+2").encode())
            refused("dev.patchBehind")
            assert feed.sync() and text("mods/ext/new.js") == "mine\n" and "TWO" in text("mods/ext/main.js")
            # A patch that doesn't apply stops the pass before anything is written.
            lay(repo, {"home/mods/a/main.js": "a9\n", "setup/patches/ext.patch": "nonsense"})
            try:
                feed.sync()
                raise AssertionError("a broken patch went through")
            except SystemExit:
                assert text("mods/a/main.js") == "mine\n"
            (repo / "setup/patches/ext.patch").write_bytes(made.encode())
            assert feed.sync()
            # The other files of layouts/ follow as well. What a killed run left goes: its temp folder, and its half-written files.
            lay(repo, {"home/layouts/l.svg": "s2\n"})
            assert feed.sync() and text("layouts/l.svg") == "s2\n"
            gone, other = Path(tempfile.mkdtemp(prefix="herdr-dev-")), Path(tempfile.mkdtemp(prefix="herdr-dev-"))
            for was, left in ((gone, False), (t, True)):
                lay(home, {S.DEV + "/work": str(was), "mods/a/.main.js.12.tmp": "", "mods/a/.lib.js.12.tmp": ""})
                os.utime(home / "mods/a/.main.js.12.tmp", (1, 1))
                with mock.patch.dict(globals(), watch=lambda *a: None), mock.patch.object(signal, "signal"):
                    follow(home)
                assert was.exists() == left and other.exists() and [f.name for f in (home / "mods/a").glob(".*")] == [".lib.js.12.tmp"]
            (home / "mods/a/.lib.js.12.tmp").unlink()
            other.rmdir()
            # One watcher per home; back to a normal install, the clone's leftovers go and what was changed here stays.
            lay(repo, {"home/mods/a/extra.js": "e\n"})
            assert feed.sync() and text("mods/a/extra.js")
            first, second = S.hold(home, "watch"), S.hold(home, "watch")
            assert first and not second and S.watched(home)
            first.close()
            assert not S.watched(home)
            (repo / "home/mods/a/extra.js").unlink()
            S.install(home, set(), no_backup=True)
            assert text("mods/ext/new.js") == "mine\n" and text("mods/a/main.js") == "a9\n" and not text("mods/a/extra.js") and kept(), said()
            # The version after it replaces the work in progress installed from the clone: that was no change made here.
            S.remove(home / S.DEV)
            lay(repo, {"home/mods/a/main.js": "a10\n"})
            S.install(home, set(), no_backup=True)
            assert text("mods/a/main.js") == "a10\n", said()
