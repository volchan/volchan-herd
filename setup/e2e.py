#!/usr/bin/env python3
"""Installs the setup for real, from end to end, in a throwaway folder: python3 setup/e2e.py (Windows: python).

The path a person takes, with setup/configure.py run as its own program from a clone: first install (every external mod
downloaded at its recorded commit, the setup's patch applied), a second run, --add and --remove, --update from one signed
version to the next (the last format of numbers, then a beta and a stable version made by setup/release), one that fails, is
stopped or waits for a merge, one killed all along the switch, back to an older one with --update --to and forward again, --doctor, --dev,
--uninstall back to the config from before. What must be refused is run too: a version that is unsigned, signed by another
key, under another version's name, changed since or older, a patch that no longer applies, an external repository that is
gone. The updaters of v2026.12.26.7 and v2026.12.27.2 take this code as well, and leave a layout changed by hand as it is, but for the
setup's wallpaper when it changed and the root settings it lacks. The key that signs changes twice: the versions already
out (OUT, and the newest ones) follow, by --update or by the install run again, with some versions missed too, or stay as they were. Without
those tags here, the last line says "incomplete", not "ok".
Needs git 2.34 or later, node, ssh-keygen and the network; takes a few minutes at most.

Nothing outside the throwaway folder is written: the environment is built from nothing (each home and cache variable is
in the folder), GUARD stops any Python of the test that writes elsewhere or starts a program that could, and herdr-app,
hc and claude are stubs. Left out: the font, and Windows' core guard (its scheduled tasks).
"""
import contextlib
import hashlib
import json
import os
import re
import shutil
import signal
import subprocess
import sys
import tarfile
import tempfile
import threading
import time
from concurrent.futures import ThreadPoolExecutor
from fnmatch import fnmatchcase
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
WINDOWS = os.name == "nt"
# Seconds before each new try of a failed download.
WAITS = (15, 60)
# The last version of the old format, and its successor made here. Installs still have its updater.
OLD, NEXT = "2026.12.26.7", "2026.12.27.1"
# The last version whose layout was a patch, and its successor made here.
PATCHED, PLAIN = "2026.12.27.2", "2026.12.27.3"
BETA, STABLE = "1.0.0-beta.1", "1.0.0"
# The version after it, which brings one more mod.
LATER, ADDED = "1.1.0", "e2e-later"
# The first version whose own updater follows a change of key.
CHAINED = "1.0.0-beta.4"
# The versions whose updater must take this code, then follow a change of key: all those that can't by themselves, a list that is
# closed, and the first that can. known_out() adds the newest ones. A version between was tried while it was the newest, and is no
# longer: add it here if its updater has something of its own.
OUT = (OLD, PATCHED, "1.0.0-beta.1", "1.0.0-beta.2", "1.0.0-beta.3", CHAINED)
# What only serves development, whoever wrote it.
DEV_ONLY = re.compile(r"\.check\.|(^|/)jsconfig\.json$|\.d\.ts$")
# Loaded by every Python the test starts (sitecustomize) and by the test itself: a write outside the folder ends the
# program at once (an exception could be caught). Hooks don't follow git or a shell: configure.py may only start git, this
# Python and the stubs, with the test's environment and no path outside; the system's tools (FAKED) always fail.
GUARD = r'''
import errno, fnmatch, os, signal, subprocess, sys
ROOT = os.path.normcase(os.path.realpath(os.environ["E2E_ROOT"]))
PATHS = {"os.mkdir": (0,), "os.rename": (0, 1), "os.remove": (0,), "os.rmdir": (0,), "os.chmod": (0,), "os.truncate": (0,),
         "os.utime": (0,), "os.link": (1,), "os.symlink": (1,), "shutil.rmtree": (0,)}
WRITE = os.O_WRONLY | os.O_RDWR | os.O_CREAT | os.O_APPEND | os.O_TRUNC

def inside(path, follow):
    path = os.fsdecode(path)
    if path.lower() == os.devnull:
        return True
    real = os.path.realpath(path) if follow else os.path.join(os.path.realpath(os.path.dirname(path)), os.path.basename(path))
    return (os.path.normcase(real) + os.sep).startswith(ROOT + os.sep)

passed = [0]

def cut(event, path):
    """E2E_CUT, "<kill|fail> <event> <n> <path, * allowed>": an update's own install ends at the nth such write, before it: the
    computer stops (this install, and the update that waits for it), or the disk is full."""
    how, at, n, name = os.environ["E2E_CUT"].split(" ", 3)
    if at != event or "--mods" not in getattr(sys, "argv", []) or path is None or isinstance(path, int) or not fnmatch.fnmatch(os.fsdecode(path), name):
        return
    passed[0] += 1
    if passed[0] < int(n):
        return
    if how == "fail":
        raise OSError(errno.ENOSPC, os.strerror(errno.ENOSPC), path)
    os.kill(os.getppid(), signal.SIGTERM)
    os._exit(1)

def audit(event, args):
    if event in ("open", "_winapi.CopyFile2"):  # the second: shutil.copy2() on Windows, from Python 3.12 on
        paths = [args[1]] if event != "open" else [args[0]] if isinstance(args[2], int) and args[2] & WRITE else []
    elif event in PATHS:
        # Relative to an open folder: rmtree's own calls, whose top folder was checked.
        paths = [args[i] for i in PATHS[event] if not (isinstance(args[-1], int) and args[-1] != -1 and not os.path.isabs(args[i]))]
    elif event in ("winreg.SetValue", "winreg.CreateKey", "winreg.DeleteKey", "winreg.DeleteValue", "os.system", "os.exec", "os.spawn", "os.startfile"):
        paths = [None]
    else:
        return
    if paths and "E2E_CUT" in os.environ:
        cut(event, paths[0])
    for p in paths:
        if p is None or not isinstance(p, int) and not inside(p, event not in PATHS):
            stop(f"{event} {p!r} is outside the test's folder")

def stop(why):
    sys.stderr.write(f"e2e guard: {why}\n")
    sys.stderr.flush()
    os._exit(97)

sys.addaudithook(audit)

FAKED = ("sc", "schtasks", "powershell", "reg", "defaults", "gh")
OURS = {k: v for k, v in os.environ.items() if v.startswith(os.environ["E2E_ROOT"]) and k != "CLAUDE_CONFIG_DIR"}
real_init = subprocess.Popen.__init__

def init(self, args, *a, **k):
    # Python's own platform module, on Windows; configure.py stopping a download that takes too long, or looking for a git at
    # work in the clone (tasklist on Windows, lsof on macOS): they only read.
    if args == "ver" or args[0] in ("ps", "tasklist") or os.path.basename(args[0]) == "lsof":
        return real_init(self, args, *a, **k)
    env = os.environ if k.get("env") is None else k["env"]
    args = [args] if isinstance(args, str) else [str(x) for x in args]
    if os.path.basename(args[0]).lower().split(".")[0] in FAKED:
        return real_init(self, [sys.executable, "-I", "-S", "-c", "raise SystemExit(1)"], *a, **k)
    if args[0] not in ("git", sys.executable) and not (os.path.isabs(args[0]) and inside(args[0], True)):
        stop(f"{args[0]} is not a program of the test")
    if any(env.get(n) != v for n, v in OURS.items()):
        stop(f"{args} without the test's environment")
    # The system's ssh-keygen, which git runs to check a signature.
    for p in [k.get("cwd") or ROOT, *(x.split("=", 1)[-1] for x in args[1:] if not x.startswith("gpg.ssh.program="))]:
        if os.path.isabs(p) and not inside(p, True):
            stop(f"{args}: {p} is outside the test's folder")
    real_init(self, args, *a, **k)

if __name__ == "sitecustomize":
    subprocess.Popen.__init__ = init
'''

# Runs a Python script in a console of its own, and presses Ctrl-C there once its input says so (or ends).
CTRL_C = r'''
import os, signal, subprocess, sys
if os.name == "nt":
    import ctypes
    console = ctypes.windll.kernel32
    console.SetConsoleCtrlHandler(None, False)
p = subprocess.Popen([sys.executable, *sys.argv[1:]], stdin=subprocess.DEVNULL)
try:
    sys.stdin.readline()
    if os.name == "nt":
        console.SetConsoleCtrlHandler(None, True)
        console.GenerateConsoleCtrlEvent(0, 0)
    else:
        p.send_signal(signal.SIGINT)
    sys.exit(p.wait(60))
finally:
    p.kill()
'''


class Failed(Exception):
    pass


checks = []


def check(ok, what):
    checks.append(what)
    if not ok:
        raise Failed(what)


def step(what):
    print(f"-- {threading.current_thread().name}: {what}", flush=True)


def read(path):
    return json.loads(path.read_text(encoding="utf-8"))


def write(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(data if isinstance(data, bytes) else (json.dumps(data, indent=2) + "\n").encode())


def tree(folder):
    """{path: bytes}, None for a folder: two equal trees are the same config."""
    return {p.relative_to(folder).as_posix(): p.read_bytes() if p.is_file() else None for p in folder.rglob("*")}


def same(before, after, what):
    diff = sorted(p for p in before.keys() | after.keys() if before.get(p, 0) != after.get(p, 0))
    check(not diff, f"{what}: {len(diff)} path(s) differ: {', '.join(diff[:10])}")


def full(node):
    """JSON without its empty objects and lists."""
    if isinstance(node, dict):
        return {k: v for k, v in ((k, full(v)) for k, v in node.items()) if v not in ({}, [])}
    return node


class Sandbox:
    def __init__(self, root):
        self.root, self.home = root, root / "home"
        self.app = self.home / ".config" / "herdr-app"
        self.origin, self.clone = root / "origin", root / "clone"
        self.messages = read(REPO / "setup" / "i18n" / "en.json")
        self.calls = root / "calls.log"
        root.mkdir()
        for d in ("home", "tmp", "bin", "guard"):
            (root / d).mkdir()
        (root / "guard" / "sitecustomize.py").write_text(GUARD, encoding="utf-8")
        version = read(REPO / "setup" / "mods.json")["min_herdr"]
        for name in ("herdr-app", "hc", "claude"):
            stub = root / "bin" / (name + ".cmd" if WINDOWS else name)
            # E2E_HANG: claude makes that file, then doesn't answer for two minutes.
            hangs = "" if name != "claude" else "if defined E2E_HANG (type nul>\"%E2E_HANG%\" & ping -n 120 127.0.0.1 >nul)\r\n" if WINDOWS else '[ -z "$E2E_HANG" ] || { : >"$E2E_HANG"; sleep 120; }\n'
            stub.write_text(f"@echo off\r\necho {name} %*>>\"{self.calls}\"\r\n{hangs}echo {name} {version}\r\n" if WINDOWS else
                            f"#!/bin/sh\necho \"{name} $*\" >>'{self.calls}'\n{hangs}echo '{name} {version}'\n", encoding="utf-8")
            stub.chmod(0o755)
        tools = [shutil.which(t) for t in ("git", "node", "ssh-keygen")]
        if not all(tools):
            raise Failed("git, node and ssh-keygen are needed")
        self.keygen = tools[2]
        h = self.home
        # Windows programs don't start without these (PROGRAMDATA: its own ssh-keygen); nothing else of the real environment goes in.
        self.env = {k: os.environ[k] for k in ("SYSTEMROOT", "SYSTEMDRIVE", "WINDIR", "COMSPEC", "PATHEXT", "PROGRAMFILES", "PROGRAMDATA") if k in os.environ}
        system = [str(Path(os.environ["SYSTEMROOT"]) / "System32"), os.environ["SYSTEMROOT"]] if WINDOWS else ["/usr/bin", "/bin"]
        self.env.update({
            "PATH": os.pathsep.join([str(root / "bin"), *dict.fromkeys(str(Path(t).parent) for t in tools), *system]),
            "HOME": str(h), "USERPROFILE": str(h), "USERNAME": "me", "CLAUDE_CONFIG_DIR": str(h / ".claude"), "HERDR_APP_HOME": str(self.app),
            "LOCALAPPDATA": str(h / "AppData" / "Local"), "APPDATA": str(h / "AppData" / "Roaming"),
            "XDG_CONFIG_HOME": str(h / ".config"), "XDG_CACHE_HOME": str(h / ".cache"), "XDG_DATA_HOME": str(h / ".local" / "share"),
            "XDG_STATE_HOME": str(h / ".local" / "state"),
            **{k: str(root / "tmp") for k in ("TMPDIR", "TEMP", "TMP")},
            "E2E_ROOT": str(root), "PYTHONPATH": str(root / "guard"), "PYTHONDONTWRITEBYTECODE": "1", "PYTHONUTF8": "1",
            # git's messages in English, on macOS too: GONE reads them.
            "LC_ALL": "C", "GIT_CONFIG_NOSYSTEM": "1", "GIT_CONFIG_GLOBAL": str(h / ".gitconfig")})
        # The only git config read: no real credential, no signature but the test's, nothing left running.
        (h / ".gitconfig").write_text("[user]\n\tname = e2e\n\temail = e2e@example.invalid\n[credential]\n\thelper =\n[commit]\n\tgpgSign = false\n"
                                      "[tag]\n\tgpgSign = false\n[gpg \"ssh\"]\n\tprogram = ssh-keygen\n[maintenance]\n\tauto = false\n", encoding="utf-8")

    def run(self, *args, env=None, timeout=900):
        r = subprocess.run([str(a) for a in args], env={**self.env, **(env or {})}, cwd=self.root, stdin=subprocess.DEVNULL,
                           stdout=subprocess.PIPE, stderr=subprocess.STDOUT, encoding="utf-8", errors="replace", timeout=timeout)
        return r.returncode, r.stdout

    def git(self, repo, *args):
        code, out = self.run("git", "-C", repo, *args)
        if code:
            raise Failed(f"git {' '.join(map(str, args))}: {out.strip()}")
        return out.strip()

    # configure.py

    def configure(self, *args, clone=None, env=None):
        code, out = self.run(sys.executable, (clone or self.clone) / "setup" / "configure.py", *args, env=env)
        if "Traceback (most recent call last)" in out or code == 97:
            raise Failed(f"configure.py {' '.join(args)} crashed:\n{out}")
        return code, out

    def said(self, key, out, **kw):
        """Whether out has this message; a placeholder not given may be anything."""
        parts = re.split(r"\{(\w+)\}", self.messages[key])
        return bool(re.search("".join((re.escape(str(kw[p])) if p in kw else ".+") if i % 2 else re.escape(p) for i, p in enumerate(parts)), out))

    def cut(self, out):
        """Whether a download failed, with or without an older copy in the cache."""
        return self.said("py.downloadFailed", out) or self.said("py.cacheFailed", out)

    def why(self, out, tries):
        """What stopped an install, with the external mod it was on."""
        lines = "|".join(re.escape(self.messages[k]).replace(r"\{name\}", r"(\S+?)").replace(r"\{repo\}", r"\S+") for k in ("py.downloading", "py.fromCache"))
        on = [a or b for a, b in re.findall(lines, out)]
        mod, last = on[-1] if on else "?", (out.strip().splitlines() or [""])[-1]
        if self.said("py.patchFailed", out):
            return f"external mod {mod}: the setup's patch no longer applies. {last}"
        if self.cut(out):
            return f"external mod {mod}: no answer from its repository, maybe the network (tries: {tries}). {last}"
        return f"external mod {mod}: {last}" if on else out

    def install(self, *args, waits=WAITS, clone=None, env=None, retry=lambda: None):
        """An install that must pass. A failed download is tried again (configure.py changed nothing yet); a broken patch isn't."""
        for tries, wait in enumerate([*waits, None], 1):
            code, out = self.configure(*args, "--lang", "en", "--no-font", clone=clone, env=env)
            if not code:
                return out
            if wait is None or not self.cut(out):
                raise Failed(self.why(out, tries))
            print(f"   download failed, next try in {wait} s: {out.strip().splitlines()[-1]}", flush=True)
            time.sleep(wait)
            retry()

    def fails(self, *args, **kw):
        try:
            self.install(*args, waits=(), **kw)
        except Failed as e:
            return str(e)
        return ""

    # The publisher's side

    def key(self, name):
        code, out = self.run(self.keygen, "-q", "-t", "ed25519", "-N", "", "-C", name, "-f", self.root / name)
        check(code == 0, f"ssh-keygen: {out}")
        return self.root / name

    def tag(self, version, key=None, at="HEAD"):
        sign = ["-c", "gpg.format=ssh", "-c", f"user.signingkey={key}"] if key else []
        self.git(self.origin, *sign, "tag", "-f", "-s" if key else "-a", "-m", version, f"v{version}", at)

    def tagged(self, version, sha=None):
        """The tag's object, or puts that one there ("": no tag)."""
        ref = f"refs/tags/v{version}"
        if sha is None:
            return self.git(self.origin, "rev-parse", ref)
        self.git(self.origin, "update-ref", *([ref, sha] if sha else ["-d", ref]))

    def release(self, clone, channel, key, version):
        """A version as it is published: setup/release, run from a clone of main. gh is out of reach: it says what is left to do."""
        code, out = self.run(sys.executable, clone / "setup" / "release", channel, "-m", f"Essai {version}.", "-e", f"Test {version}.", "--publish", "--key", key)
        check(code == 1 and f"v{version} is out" in out and "its GitHub release was not made" in out, f"setup/release {channel}:\n{out}")
        self.tagged(version)

    def signers(self, *keys):
        """The text of setup/allowed_signers with these keys."""
        return "".join(f'e2e namespaces="git" {k.with_suffix(".pub").read_text(encoding="utf-8")}' for k in keys)

    def empty(self):
        """Takes the files of the version before out of the origin."""
        for f in self.git(self.origin, "ls-files", "-z").split("\0"):
            if f:
                (self.origin / f).unlink()

    def unpack(self, version):
        """The files of a version already out, in the origin."""
        self.git(REPO, "-c", "core.autocrlf=false", "archive", "-o", self.root / "old.tar", f"v{version}")
        with tarfile.open(self.root / "old.tar") as t:
            t.extractall(self.origin)

    def this_code(self, files):
        """This clone's files, in the origin."""
        self.empty()
        for f in files:
            (self.origin / f).parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(REPO / f, self.origin / f)

    def commit(self, version, files, *signers):
        """A version, with the keys it names for those to come."""
        (self.origin / "setup" / "allowed_signers").write_bytes(self.signers(*signers).encode())
        (self.origin / "VERSION").write_text(version + "\n", encoding="utf-8")
        paths = self.root / "paths"
        paths.write_bytes("\0".join(["VERSION", "setup/allowed_signers", *files]).encode())
        self.git(self.origin, "add", "-f", f"--pathspec-from-file={paths}", "--pathspec-file-nul")
        self.git(self.origin, "commit", "-q", "--allow-empty", "-m", version)


def listed(path):
    """Whether setup/release-files.txt names path (read here on its own: setup/release is under test)."""
    lines = (REPO / "setup" / "release-files.txt").read_text(encoding="utf-8").splitlines()
    parts = path.split("/")
    return any(len(q) == len(parts) and all(map(fnmatchcase, parts, q)) for q in (x.split("/") for x in lines if x and x[0] != "#"))


def as_released(box, clone, app, files, version, was=()):
    """The clone is at the version's commit and holds its files, all of them listed; none that only serves development is
    installed. was: the home before; the old format put jsconfig.json there, which updates leave alone since Herdr writes it too."""
    check(read(app / "setup.json")["version"] == version, f"{version} is installed")
    check(box.git(clone, "rev-parse", "HEAD") == box.git(box.origin, "rev-parse", f"v{version}^{{commit}}"), f"the clone is at {version}")
    check(not box.git(clone, "status", "--porcelain", "--ignored"), f"the clone holds {version}'s files only")
    there = box.git(clone, "ls-files", "-z").split("\0")
    extra = [f for f in there if f and not listed(f)]
    check(len(there) > 100 and not extra, f"{version} holds files that setup/release-files.txt doesn't name: {', '.join(extra[:10])}")
    dev = {f[5:] for f in files if f.startswith("home/") and not listed(f)}
    check(any(DEV_ONLY.search(f) for f in dev), "the development files are known")
    extra = [f for f in tree(app) if (f in dev or DEV_ONLY.search(f)) and not (f in was and f.endswith(("/jsconfig.json", ".d.ts")))]
    check(not extra, f"{version} installs development files: {', '.join(extra[:10])}")


def installed_as_shipped(box, repo, app):
    """Each file of home/ but the mods left out is there as shipped; each external mod is its origin's commit, patched."""
    setup = read(app / "setup.json")
    digest = lambda f: hashlib.sha256(f.read_bytes().replace(b"\r\n", b"\n")).hexdigest()[:16]
    left_out = [p for m in read(repo / "setup" / "mods.json")["optional"] if m["id"] not in setup["mods"] for p in (f"mods/{m['id']}", *m.get("files", []))]
    for f in (repo / "home").rglob("*"):
        rel = f.relative_to(repo / "home").as_posix()
        if f.is_file() and not any(f"{rel}/".startswith(f"{p}/") for p in left_out):
            check((app / rel).is_file() and setup["files"].get(rel) in (None, digest(f)), f"{rel} is not installed as shipped")
    bad = [rel for rel, was in setup["files"].items() if not (app / rel).is_file() or digest(app / rel) != was]
    check(not bad, f"not as shipped: {', '.join(bad[:10])}")
    for name, m in read(app / "upstream.json")["mods"].items():
        cache = box.home / ".cache" / "herdr-upstream" / m["cache"]
        patch = repo / "setup" / "patches" / f"{name}.patch"
        touched = set(re.findall(r"^diff --git a/(.+) b/\1$", patch.read_text(encoding="utf-8", errors="replace"), re.M)) if patch.is_file() else set()
        listed = [line.split(None, 3)[2:] for line in box.git(cache, "ls-tree", "-r", m["base"], "--", m["path"]).splitlines()]
        check(listed, f"external mod {name}: nothing at {m['path']} in {m['base'][:7]}")
        if touched:
            code, out = box.run("git", "-C", app / "mods" / name, "apply", "--check", "-R", patch)
            check(code == 0, f"external mod {name}: the setup's patch is not applied whole: {out}")
        for blob, path in listed:
            rel = path[len(m["path"]) + 1:]
            f = app / "mods" / name / rel
            data = f.read_bytes() if f.is_file() else None
            as_is = data is not None and hashlib.sha1(b"blob %d\0" % len(data) + data).hexdigest() == blob
            check(as_is != (rel in touched), f"external mod {name}: {rel} is {'not patched' if as_is else 'not the one of ' + m['base'][:7]}")


class Gone(BaseHTTPRequestHandler):
    """What GitHub answers for a repository that doesn't exist: a sign-in."""
    def do_GET(self):
        self.send_response(401)
        self.send_header("WWW-Authenticate", 'Basic realm="e2e"')
        self.send_header("Content-Length", "0")
        self.end_headers()

    def log_message(self, *args):
        pass


def blocks(node):
    return {node.get("id")} | {b for k in node.get("children", []) for b in blocks(k)}


def find(node, name):
    """(the node of that id, its parent's children)"""
    for k in node.get("children", []):
        at = (k, node["children"]) if k.get("id") == name else find(k, name)
        if at:
            return at


def one_more_key(box, key):
    """The version to come has one more shortcut, on every system: the files changed."""
    names = ["home/keys.json", "home/keys.windows-linux.json"]
    for f in names:
        keys = read(box.origin / f)
        keys["global"][key] = "tab.new"
        write(box.origin / f, keys)
    return names


def keys_shipped(repo):
    """What repo ships as this system's keys.json."""
    return read(repo / "home" / ("keys.json" if sys.platform == "darwin" else "keys.windows-linux.json"))


def rearranged(tree):
    """A layout as a person may leave it: a block moved to the other column, one hidden, one resized, two taken out, the
    setup's wallpaper shown whole."""
    tree["background"]["fit"] = "contain"
    for name in ("changes", "top-stats"):
        block, among = find(tree, name)
        among.remove(block)
    block, among = find(tree, "pull-requests")
    among.remove(block)
    find(tree, "left")[0]["children"].insert(0, {**block, "size": {"px": 321}})
    find(tree, "spaces")[0]["hidden"] = True
    find(tree, "right-side")[0]["size"] = {"px": 432}
    return tree


def kept(home):
    return (home / "setup-signers").read_text(encoding="utf-8")


def tracked(box):
    """This clone's files."""
    return [f for f in box.git(REPO, "ls-files", "-z").split("\0") if f and (REPO / f).is_file()]


def known_out(box):
    """The versions of OUT whose tag is in this clone, then the newest one there and the newest stable one: what installs have."""
    tags = [t[1:] for t in box.git(REPO, "-c", "versionsort.suffix=-", "tag", "-l", "--sort=-version:refname").split()]
    new = [v for v in tags if v.startswith("1.")]
    return list(dict.fromkeys([*(v for v in OUT if v in tags), *new[:1], *[v for v in new if "-" not in v][:1]]))


def publish_a_change(box, publisher, mine, spare, other):
    """setup/release at a change of key: it stops where installs would refuse the version, then an install takes it."""
    step("setup/release changes the key: refused where installs would refuse it, then taken")
    home, clone, new = box.root / "changed", box.root / "clone-changed", "1.1.0"
    there = {"HERDR_APP_HOME": str(home)}
    box.git(box.root, "clone", "-q", box.origin, clone)
    box.install(clone=clone, env=there)
    check(read(home / "setup.json")["version"] == STABLE and kept(home) == box.signers(mine, spare), f"{STABLE} is installed, with its keys")

    def asked(*args, key=spare):
        return box.run(sys.executable, publisher / "setup" / "release", "stable", "--unmerged", "-m", "Essai.", "-e", "Test.", "--key", key, *args)

    def stops(why, *args, **kw):
        code, out = asked(*args, **kw)
        check(code == 1 and why in out and "Nothing was published." in out and "Traceback" not in out, f"setup/release must stop ({why}):\n{out}")
        check(not box.git(publisher, "tag", "-l", f"v{new}") and not box.git(box.origin, "tag", "-l", f"v{new}"), f"setup/release stopped ({why}), but the tag is there")

    def change(files, *signers):
        for f, text in {**files, "setup/allowed_signers": box.signers(*signers)}.items():
            (publisher / f).write_bytes(text.encode())
        box.git(publisher, "commit", "-q", "-m", "keys", "--", *files, "setup/allowed_signers")

    box.git(publisher, "checkout", "-q", "-f", "main")
    box.git(publisher, "reset", "-q", "--hard", "origin/main")
    box.git(publisher, "tag", "-d", f"v{new}")  # the version of that number made above
    stops("of this version names", "--publish", key=other)
    listed_ = publisher / "setup" / "allowed_signers"
    listed_.write_bytes((box.signers(mine) + spare.with_suffix(".pub").read_text(encoding="utf-8")).encode())
    box.git(publisher, "commit", "-q", "-m", "keys", "--", "setup/allowed_signers")
    stops("could not use the line")
    change({}, mine)
    stops("loses a key")
    code = (publisher / "setup" / "configure.py").read_text(encoding="utf-8")
    floor = {"setup/configure.py": re.sub(r'(?m)^FLOOR = ".*"$', f'FLOOR = "{new}"', code)}
    change(floor, mine)
    stops("names one key")
    change({}, spare, other)
    stops("of this version names", "--publish", key=mine)
    stops(f"of v{STABLE} names", "--publish", key=other)
    code, out = asked("--publish")
    check(code == 1 and f"v{new} is out" in out, f"setup/release, the key changed:\n{out}")
    code, out = box.configure("--update", clone=clone, env=there)
    check(code == 0 and read(home / "setup.json")["version"] == new and kept(home) == box.signers(spare, other), f"the change of key made by setup/release:\n{out}")
    box.tagged(new, "")


def changes_of_key(box):
    """The key that signs changes twice, a to b, then b to c. Each version already out, and this code, get to the newest version
    or stay as they were. The versions made here are 9.x: above all those out, whose numbers they never take."""
    step("the versions")
    a, b, c, d, e, stranger = (box.key(f"{n}-key") for n in ("first", "second", "third", "fourth", "fifth", "other"))
    root, known, tags = box.root, known_out(box), {}
    box.git(root, "init", "-q", "-b", "main", box.origin)
    box.git(box.origin, "config", "core.autocrlf", "false")

    def publish(version, key, *signers, name=None):
        """name: under which it is kept in tags."""
        box.commit(version, ["."], *signers)
        box.tag(version, key)
        tags[name or version] = box.tagged(version)

    def out(*names, **as_other):
        """The versions out now: those of tags, some with the object of another."""
        for ref in box.git(box.origin, "tag", "-l").split():
            box.tagged(ref[1:], "")
        for v, name in {**{n: n for n in names}, **{v.replace("_", "."): name for v, name in as_other.items()}}.items():
            box.tagged(v, tags[name])

    def lighter():
        """The version to come goes without an external mod that holds three files in four of an install: some eighty runs of
        configure.py follow, and Windows is slow at small files. The other half installs it."""
        doc = read(box.origin / "home" / "upstream.json")
        del doc["mods"]["file-icons"]
        write(box.origin / "home" / "upstream.json", doc)

    for old in known:
        box.empty()
        box.unpack(old)
        lighter()
        publish(old, a, a)
    box.this_code(tracked(box))
    lighter()
    installer = box.origin / "setup" / "configure.py"

    def floor(version):
        """The next version refuses to go back before itself, and ships one file changed."""
        with (box.origin / "home" / "DESIGN.md").open("ab") as f:
            f.write(f"{version}\n".encode())
        installer.write_bytes(re.sub(rb'(?m)^FLOOR = ".*"$', f'FLOOR = "{version}"'.encode(), installer.read_bytes()))

    publish("9.0.0", a, a, b)
    publish("9.0.1", a, a, b)
    floor("9.1.0")
    publish("9.1.0", b, b, c)
    publish("9.1.0", None, b, c, name="unsigned")
    publish("9.1.0", b, c, d, name="without its key")
    publish("9.1.1", a, a, b, name="removed key")
    publish("9.1.1", b, b, c)
    floor("9.2.0")
    publish("9.2.0", c, c, d)
    publish("9.2.0", stranger, c, d, stranger, name="unknown key")
    publish("9.2.1", c, c, d)
    publish("9.2.1", None, c, d, name="newest unsigned")
    publish("9.3.0", c, c, d, e)
    # main goes on: nobody gets this file.
    write(box.origin / "home" / "unsigned.txt", b"main\n")
    box.commit("2026.12.27.2", ["."], c, d)
    box.git(box.origin, "repack", "-adq")  # some thirty clones follow: one file to copy each time, not thousands
    newest = ("9.0.0", "9.0.1", "9.1.0", "9.1.1", "9.2.0", "9.2.1")
    homes = iter(range(100))

    def cloned(name, *at):
        box.git(root, "clone", "-q", *at, box.origin, root / name)
        return root / name

    def given(version, channel="beta"):
        """An install of that version, the only one out, with a person's own mods, answers, channel and settings: (home, clone)."""
        out(version)
        n = next(homes)
        home, clone = root / f"keys-{n}", cloned(f"keys-clone-{n}", "--branch", f"v{version}")
        box.install("--add", "gh-project,pull-requests", "--never", "filetree", *(["--channel", channel] if channel else []), clone=clone, env={"HERDR_APP_HOME": str(home)})
        check(read(home / "setup.json")["version"] == version, f"v{version} is installed")
        write(home / "settings.json", {"theme": "mine"})
        write(home / "data" / "mine.json", {"mine": True})
        return home, clone

    def go(home, clone, *args, env=None):
        # An install run again leaves the font out; beside --channel alone, that option would make it an install.
        return box.configure(*(args or ("--no-font",)), "--lang", "en", clone=clone, env={"HERDR_APP_HOME": str(home), **(env or {})})

    def at(home, version, signers, what, channel="beta"):
        setup = read(home / "setup.json")
        check(setup["version"] == version and "undo" not in setup, f"{what}: {setup['version']} instead of {version}")
        check(kept(home) == box.signers(*signers), f"{what}: the keys kept are not those of {version}")
        check(setup["mods"] == ["gh-project", "pull-requests"] and "filetree" in setup["never"] and setup.get("channel") == channel, f"{what}: {setup}")
        check(read(home / "settings.json") == {"theme": "mine"} and read(home / "data" / "mine.json") == {"mine": True}, f"{what}: the settings")
        check(not (home / "unsigned.txt").exists(), f"{what}: main is installed")

    def updates(home, clone, version, signers, what, *args, **kw):
        code, said = go(home, clone, *args)
        check(code == 0, f"{what} failed: {box.why(said, 1)}")
        at(home, version, signers, what, **kw)

    def looks(home, clone):
        return tree(home), [box.git(clone, *x) for x in (("rev-parse", "HEAD"), ("status", "--porcelain", "--ignored"), ("for-each-ref", "refs/tags", "refs/heads"))]

    def refused(home, clone, key, what, *args, **kw):
        was = looks(home, clone)
        for command in ([*args], ["--check"]) if args == ("--update",) else ([*args],):
            code, said = go(home, clone, *command)
            check(code != 0 and box.said(key, said, **kw) and len(said.strip().splitlines()) == 1, f"{what} must be refused, in one line:\n{said}")
        now = looks(home, clone)
        same(was[0], now[0], f"{what}: refused, but the config changed")
        check(was[1] == now[1], f"{what}: refused, but the clone changed: {was[1]}, {now[1]}")

    def switches_killed(starts):
        """Updates killed with all they started, at one point after another of the switch; the next one goes on from what is
        left. starts: {version: a copy of its install}."""
        import configure  # started()
        text = lambda f: f.read_text(encoding="utf-8").strip()
        printed, trace = root / "killed.log", root / "killed.trace"  # of what begin() starts: its output, and each git command run
        last = lambda f: "\n".join(f.read_text(encoding="utf-8", errors="replace").splitlines()[-8:]) if f.exists() else ""

        def look(f):
            """What changes when f does. Its content isn't read: on Windows, that would stop who replaces it."""
            try:
                now = os.stat(f)
                return now.st_ino, now.st_size, now.st_mtime_ns
            except OSError:
                return None

        def begin(cmd, **env):
            """cmd, just started, and what kills it with all it started, and nothing else: its job on Windows, elsewhere its session."""
            with open(printed, "wb") as to:
                p, stop = configure.started([str(x) for x in cmd], env={**box.env, "GIT_TRACE": str(trace), **env}, cwd=root, stdin=subprocess.DEVNULL, stdout=to, stderr=to,
                                            **({} if WINDOWS else {"start_new_session": True}))

            def kill():
                if WINDOWS:
                    stop()
                elif p.poll() is None:
                    for _ in range(10):  # one that was just being started escapes the first. p is waited for last: its number stays its own
                        with contextlib.suppress(OSError):  # macOS: all are dead
                            os.killpg(p.pid, signal.SIGKILL)
                        time.sleep(0.01)
                p.wait(60)
            return p, kill

        def reached(p, ok):
            end = time.time() + 120
            while not ok():
                if p.poll() is not None or time.time() > end:
                    return False
                time.sleep(0.001)  # on Windows a look, too, may stop who replaces the file: it tries again
            return True

        def given_again(version, name, *how):
            """That install again, from a clone of its own; the newest version is out."""
            out(version)
            clone = cloned(f"{name}-clone", *how, "--branch", f"v{version}")
            out(version, *newest)
            return shutil.copytree(starts[version], root / name), clone

        def ends(home, clone, what):
            """One --update gets to the newest version. What was killed may take a moment to go: it says so meanwhile."""
            end = time.time() + 90
            while True:
                code, said = go(home, clone, "--update")
                if not code or not box.said("py.cloneBusy", said) or time.time() > end:
                    break
                time.sleep(1)
            check(code == 0, f"{what}, then --update: {box.why(said, 1)}")
            at(home, "9.2.1", (c, d), what)
            check(text(clone / own) == box.git(clone, "show", f"v9.2.1:{own}"), f"{what}: configure.py is not the one of 9.2.1")
            check(not (clone / lock).exists() and not (clone / note).exists(), f"{what}: the switch left something in .git")

        def killed(version, points, *how):
            """Kills an update of that version as each of points, files of the clone, changes; then lets one end."""
            home, clone = given_again(version, f"killed-{version}", *how)
            whole = [box.git(clone, "show", f"HEAD:{own}"), box.git(box.origin, "show", f"v9.2.1:{own}")]
            # git waits there for its kill, so that no try can end before it: at VERSION, the lock held, or once HEAD has moved.
            # The repair writes VERSION too, before the note goes. It first reads it through the filter when a git was cut there: no
            # lock is held then, and nothing waits.
            waits = [root / "wait-files", root / "wait-head"]
            during = lambda *files: "while " + " && ".join(f"test -e '{f.as_posix()}'" for f in files) + "; do sleep 0.1; done"
            box.git(clone, "config", "filter.wait.smudge", f"{during(waits[0], clone / lock)}; cat")
            write(clone / ".git" / "info" / "attributes", b"VERSION filter=wait\n")
            hook = clone / ".git" / "hooks" / "post-checkout"
            write(hook, f'#!/bin/sh\ntest "$3" = 0 || {during(waits[1])}\n'.encode())
            hook.chmod(0o755)
            left, end, tries = list(points), time.time() + 180, 0
            while left:
                point, was = left[0], look(clone / left[0])
                wait = waits[point in (note, head)]
                wait.touch()
                p, kill = begin([sys.executable, clone / own, "--update", "--lang", "en"], HERDR_APP_HOME=str(home))
                tries += 1
                if reached(p, lambda: look(clone / point) != was):
                    left.pop(0)
                    end, tries = time.time() + 180, 0
                code = p.poll()
                kill()
                wait.unlink()
                now = text(clone / own) if (clone / own).exists() else None
                check(now in whole, f"v{version} killed as {point} changes: configure.py is {'missing' if now is None else 'cut' if now else 'empty'}")
                check(read(home / "setup.json")["version"] == version and time.time() < end,
                      f"v{version}: no update was killed as {point} changes. Tries: {tries}. The last one {'was still at work' if code is None else f'had ended with {code}'}:\n{last(printed)}\ngit:\n{last(trace)}")
            ends(home, clone, f"v{version} killed {len(points)} times")

        lock, note, own, head = ".git/index.lock", ".git/volchan-herd-switch", "setup/configure.py", ".git/HEAD"
        # HEAD moves last: the run after it puts the version before back, then starts again.
        killed("9.0.0", (lock, own, own, note, head, own, lock, head, note, own, head, lock, own), "-c", "core.autocrlf=true")
        if CHAINED in starts:  # its own updater writes configure.py in place: killed after that, then in the repair, by this code
            killed(CHAINED, (head, own))

        home, clone = given_again("9.0.0", "killed-commit")
        with (clone / "LICENSE").open("ab") as f:
            f.write(b"mine\n")
        p, kill = begin(["git", "-C", clone, "commit", "-a"], GIT_EDITOR=f'"{Path(sys.executable).as_posix()}" -c "import time; time.sleep(600)"')
        try:
            check(reached(p, (clone / ".git" / "COMMIT_EDITMSG").exists) and (clone / lock).exists(), "a git commit waits in its editor, and holds the lock")
            was = look(clone / lock)
            code, said = go(home, clone, "--update")
            check(code != 0 and box.said("py.cloneBusy", said, path=clone / lock) and look(clone / lock) == was and p.poll() is None, f"the lock of a git at work must stay:\n{said}")
            check(read(home / "setup.json")["version"] == "9.0.0" and box.git(clone, "rev-parse", "HEAD") == box.git(clone, "rev-parse", "v9.0.0^{commit}"), "a git at work: nothing changes")
        finally:
            kill()
        check(look(clone / lock) == was, "the git commit, killed, leaves its lock")
        ends(home, clone, "the lock of a git that was killed")

    ready = given("9.0.0")  # first: a failed download is tried again there, and no other try waits for this code's external mods
    starts = {"9.0.0": shutil.copytree(ready[0], root / "start-9.0.0")}
    follow = [v for v in known if v not in OUT[:OUT.index(CHAINED)]]
    for old in follow:
        step(f"v{old}, as published: a new key is refused until a version signed by a known one names it, then two changes at once")
        home, clone = given(old)
        if old == CHAINED:
            starts[old] = shutil.copytree(home, root / f"start-{old}")
        out(old, "9.2.0", "9.2.1")
        was = looks(home, clone)
        code, said = go(home, clone, "--update")
        check(code != 0 and "v9.2.1" in said and looks(home, clone) == was, f"v{old} must refuse a key that nothing names, and change nothing:\n{said}")
        out(old, *newest)
        updates(home, clone, "9.2.1", (c, d), f"v{old}, two changes missed", "--update")

    for old in known:
        if old in follow:
            continue
        channel = None if old == OLD else "beta"
        step(f"v{old}, as published: a change of key missed, then two, and the install run again; the next version, then a change of key")
        home, clone = given(old, channel)
        start = root / f"start-{old}"
        shutil.copytree(home, start)
        for n, (last, signers) in enumerate((("9.1.0", (b, c)), ("9.2.1", (c, d))), 1):
            out(old, *newest[:newest.index(last) + 1])
            was = looks(home, clone)
            code, said = go(home, clone, "--update")
            # OLD looks at main, which is past its last version: it takes no update any more, whatever the key.
            check(code != 0 and (old == OLD or f"v{last}" in said) and (looks(home, clone)[0], box.git(clone, "rev-parse", "HEAD")) == (was[0], was[1][0]), f"v{old} can't follow by itself, and nothing changed:\n{said}")
            again = cloned(f"again-{old}-{n}")
            updates(home, again, last, signers, f"v{old}, {n} change(s) missed, the install run again", channel=channel)
            check(read(home / "setup.json")["source"] == str(again), "the setup now runs from the new clone")
            shutil.rmtree(home)
            shutil.copytree(start, home)
        if old == OLD:
            continue
        out(old, "9.0.0")
        updates(home, clone, "9.0.0", (a, b), f"v{old} to the next version", "--update", channel=channel)
        out(old, "9.0.0", "9.0.1", "9.1.0")
        updates(home, clone, "9.1.0", (b, c), f"v{old}, the next one, then a change of key", "--update", channel=channel)

    step("what must be refused, the key changed or not")
    home, clone = ready
    start = kept(home)
    unsigned = lambda v: {"key": "py.tagUnsigned", "tag": f"v{v}"}
    cases = [
        ("a newest version that is unsigned", ("9.0.0",), {"9_1_0": "unsigned"}, unsigned("9.1.0")),
        ("a newest unsigned version after a good change of key", newest[:-1], {"9_2_1": "newest unsigned"}, unsigned("9.2.1")),
        ("an unknown key", newest[:4], {"9_2_0": "unknown key"}, unsigned("9.2.0")),
        ("a signed version under another number", ("9.0.0",), {"9_1_0": "9.0.1"}, {"key": "py.tagRenamed", "tag": "v9.1.0", "named": "v9.0.1"}),
        ("a change of key that the remote hides", ("9.0.0", "9.0.1", "9.2.0", "9.2.1"), {}, unsigned("9.2.1")),
        ("a change of key that is unsigned", ("9.0.0", "9.2.0", "9.2.1"), {"9_1_0": "unsigned"}, unsigned("9.2.1")),
        ("a change of key under another number", ("9.0.0", "9.2.0", "9.2.1"), {"9_1_1": "9.1.0"}, unsigned("9.2.1")),
        ("a change of key whose list hasn't its own key", ("9.0.0", "9.2.0", "9.2.1"), {"9_1_0": "without its key"}, unsigned("9.2.1"))]
    for n, (what, names, as_other, why) in enumerate(cases):
        out(*names, **as_other)
        refused(home, clone, why["key"], what, "--update", **{k: v for k, v in why.items() if k != "key"})
        if n in (1, 3):
            refused(home, cloned(f"refused-{n}"), why["key"], f"{what}, the install run again", **{k: v for k, v in why.items() if k != "key"})
    check(kept(home) == start, "a refused version never changes the keys")

    step("cut or failed at each write of the update: as before, and the next try works")
    out(*newest)
    code, said = go(home, clone, "--check")
    check(code == 0 and json.loads(said)["latest"] == "9.2.1" and kept(home) == start, f"--check follows the keys, and keeps none:\n{said}")
    whole = {p: x for p, x in tree(home).items()}
    was = looks(home, clone)[1]
    of = lambda event, n, name: f"{event} {n} {home / name}"
    for write_ in (of("open", 1, "DESIGN.md"), of("open", 1, ".setup.json.*.tmp"), of("os.rename", 1, ".setup.json.*.tmp"),
                   of("open", 1, ".setup-signers.*.tmp"), of("os.rename", 1, ".setup-signers.*.tmp"), of("open", 2, ".setup.json.*.tmp"), of("os.rename", 2, ".setup.json.*.tmp")):
        for how in ("fail", "kill"):
            code, said = go(home, clone, "--update", env={"E2E_CUT": f"{how} {write_}"})
            check(code != 0, f"the update must {how} at {write_}:\n{said}")
            if how == "kill":
                check("undo" in read(home / "setup.json"), f"killed at {write_}: nothing to undo")
                code, said = go(home, clone, "--channel", "beta")
                check(code == 0 and box.said("py.channelSet", said), f"killed at {write_}, then the next command:\n{said}")
            now = tree(home)
            now.pop("data/undone.json", None)
            same(whole, now, f"{how} at {write_}")
            check(looks(home, clone)[1] == was, f"{how} at {write_}: the clone changed")
            for left in (root / "tmp").glob("herdr-*"):  # the killed install's
                shutil.rmtree(left)
    again = cloned("again")
    for how in ("fail", "kill"):
        code, said = go(home, again, env={"E2E_CUT": f"{how} {of('os.rename', 1, '.setup-signers.*.tmp')}"})
        check(code != 0, f"the install run again must {how}:\n{said}")
    for left in (root / "tmp").glob("herdr-*"):
        shutil.rmtree(left)
    updates(home, again, "9.2.1", (c, d), "the install run again after one that was cut")

    step("an update killed all along the switch: one --update ends it; a git at work in the clone keeps its lock")
    switches_killed(starts)
    for left in (root / "tmp").glob("herdr-*"):  # the killed ones'
        shutil.rmtree(left)

    step("this code, two changes missed: one --update; then back, and the versions listed")
    home, clone = given("9.0.0")
    out(*newest)
    updates(home, clone, "9.2.1", (c, d), "two changes missed", "--update")
    code, said = go(home, clone, "--check")
    listed_ = {v["version"]: v["blocked"] for v in json.loads(said)["versions"]}
    check({v: listed_[v] for v in newest} == {"9.2.1": "installed", "9.2.0": None, **dict.fromkeys(newest[:4], "tooOld")}, f"the versions to go back to: {listed_}")
    refused(home, clone, "py.toOld", "a version from before a change of key", "--update", "--to", "9.0.0", version="9.0.0")
    updates(home, clone, "9.2.0", (c, d), "back to the change of key", "--update", "--to", "9.2.0")
    out(*newest, "9.3.0")
    updates(home, clone, "9.3.0", (c, d, e), "forward, to one more key", "--update")
    updates(home, clone, "9.2.1", (c, d, e), "back to a version that names fewer keys", "--update", "--to", "9.2.1")
    updates(home, clone, "9.2.1", (c, d, e), "that version installed again")
    updates(home, clone, "9.3.0", (c, d, e), "forward again", "--update")

    step("the key taken away signs again, an older version served")
    home, clone = given("9.0.0")
    out("9.0.0", "9.1.0")
    updates(home, clone, "9.1.0", (b, c), "one change", "--update")
    out("9.0.0", "9.1.0", **{"9_1_1": "removed key"})
    refused(home, clone, "py.tagUnsigned", "the key taken away", "--update", tag="v9.1.1")
    refused(home, cloned("removed"), "py.tagUnsigned", "the key taken away, the install run again", tag="v9.1.1")
    out("9.0.0")
    was = looks(home, clone)
    for where in (clone, cloned("older")):
        code, said = go(home, where, *(["--update"] if where == clone else []))
        check(code != 0 and "v9.0.0" in said and len(said.strip().splitlines()) == 1, f"an older version served must be refused:\n{said}")
        check(looks(home, clone) == was, "an older version served: refused, but something changed")

    step("a new clone where setup.json is damaged or missing: not a new computer; on a new one, the newest version")
    out(*newest)
    fresh, setup = cloned("fresh"), (home / "setup.json").read_bytes()
    for damage in (lambda: (home / "setup.json").write_bytes(setup[:20]), lambda: (home / "setup.json").unlink()):
        damage()
        refused(home, fresh, "py.setupUnreadable", "a damaged or missing setup.json", path=home / "setup.json")
    (home / "setup.json").write_bytes(setup)
    updates(home, fresh, "9.2.1", (c, d), "setup.json put back")
    new = root / "keys-new"
    code, said = go(new, cloned("first"))
    check(code == 0 and read(new / "setup.json")["version"] == "9.2.1" and kept(new) == box.signers(c, d), f"a first install after the changes:\n{said}")

    step("a clone that no key vouches for never changes the keys kept")
    work = cloned("work")
    for f, data in {"VERSION": b"9.9.9\n", "setup/allowed_signers": box.signers(stranger).encode()}.items():
        (work / f).write_bytes(data)
    box.git(work, "commit", "-q", "-m", "mine", "--", "VERSION", "setup/allowed_signers")
    for signed in ((), ("-c", "gpg.format=ssh", "-c", f"user.signingkey={stranger}")):
        if signed:
            box.git(work, *signed, "tag", "-s", "-m", "9.9.9", "v9.9.9")
        code, said = go(new, work)
        check(code == 0 and read(new / "setup.json")["version"] == "9.9.9" and kept(new) == box.signers(c, d), f"a clone with its own changes:\n{said}")
        write(new / "setup.json", {**read(new / "setup.json"), "version": "9.2.1"})


def one_install(box):
    """The path a person takes."""
    root = box.root
    app, claude = box.app, box.home / ".claude"
    external = set(read(REPO / "home" / "upstream.json")["mods"])
    optional = {m["id"]: m for m in read(REPO / "setup" / "mods.json")["optional"]}
    orphans = {p.stem for p in (REPO / "setup" / "patches").glob("*.patch")} - external
    check(not orphans, f"a patch without its external mod: {', '.join(orphans)}")

    outside = root.with_name(root.name + "-outside")
    for code in ("open(sys.argv[1], 'w')", "subprocess.run(['git', 'init', sys.argv[1]])", "subprocess.run(['git', 'version'], env={})",
                 "subprocess.run(['sh', '-c', 'exit 0'])", "os.system('exit 0')", "sys.audit('_winapi.CopyFile2', 'x', sys.argv[1], 0)"):
        rc, out = box.run(sys.executable, "-c", f"import os, subprocess, sys; {code}", outside)
        check(rc == 97 and not outside.exists(), f"the guard must stop {code}: {out}")

    step("publish a first version, signed by a key made for the test")
    mine, spare, other = box.key("release-key"), box.key("spare-key"), box.key("other-key")
    files = tracked(box)
    box.git(root, "init", "-q", "-b", "main", box.origin)
    box.git(box.origin, "config", "core.autocrlf", "false")
    box.this_code(files)
    first, second = OLD, NEXT
    box.commit(first, files, mine)
    box.tag(first, mine)
    box.git(root, "clone", "-q", box.origin, box.clone)

    step("the config from before the setup")
    write(app / "settings.json", {"theme": "mine"})
    write(app / "keys.json", {"mine": True})
    write(app / "mods" / "my-mod" / "main.js", b"// mine\n")
    work = box.home / ".claude-work"
    write(work / ".claude.json", {})
    for account in (claude, work):
        write(account / "settings.json", {"model": "mine", "env": {"MINE": "1"}})
    before, accounts = tree(app), {a: read(a / "settings.json") for a in (claude, work)}

    step("first install (the network fails once: tried again, nothing changed meanwhile)")
    offline = {"https_proxy": "http://127.0.0.1:9"}

    def back_online():
        same(before, tree(app), "a failed download changed the config")
        offline.clear()

    box.install(waits=(1, *WAITS), env=offline, retry=back_online)
    check(not offline, "the simulated network failure was seen")
    setup = read(app / "setup.json")
    check(setup["version"] == first and setup["mods"] == [], "the first install is the base")
    check("claude" in setup["agents"], "Claude Code is found")
    same(before, tree(app.with_name("herdr-app.backup-before-volchan-herd")), "the first backup")
    installed_as_shipped(box, box.clone, app)
    # Windows has no hook for permission requests (ASK_SYSTEMS in configure.py).
    asks = lambda a: len(read(a / "settings.json")["hooks"].get("PermissionRequest", [])) == (not WINDOWS)
    for a in accounts:
        s = read(a / "settings.json")
        check(asks(a), f"the hook for permission requests in {a.name}")
        check(str(app) in s["env"]["PLANNOTATOR_BROWSER"] and len(s["hooks"]["PostToolUse"]) == 1, f"Claude Code's settings in {a.name}")
        check(s["env"]["MINE"] == "1" and s["model"] == "mine", f"the person's Claude Code settings stay in {a.name}")

    step("second run: the same config")
    write(app / "settings.json", {"theme": "changed since"})
    now, setup = tree(app), read(app / "setup.json")
    box.install()
    # Herdr not opened yet: the welcome is still to show, and the default opacity is no choice to keep in data/.
    same({p: b for p, b in now.items() if p != "setup.json"}, {p: b for p, b in tree(app).items() if p != "setup.json"}, "the second run")
    check(read(app / "setup.json") == setup and setup["welcomed"] is False, "the second run records the same setup")

    step("--add: every external optional mod")
    adding = sorted(external & optional.keys())
    box.install("--add", ",".join(adding))
    check(read(app / "setup.json")["mods"] == adding, "the mods added are recorded")
    check(set(read(app / "upstream.json")["mods"]) == external, "every external mod is installed")
    installed_as_shipped(box, box.clone, app)
    layout = app / "layouts" / "islands.json"
    check(all(set(optional[i]["blocks"]) <= blocks(read(layout)) for i in adding), "the blocks of the mods added")
    check("claude plugin install session-bar@herdr-setup" in box.calls.read_text(), "the session bar's Claude Code plugin")

    step("--remove, then --add again")
    gone = "git-graph"
    write(app / "mods" / gone / "config.json", {"mine": True})
    box.install("--remove", gone)
    check(not (app / "mods" / gone).exists() and read(app / "setup.json")["mods"] == [i for i in adding if i != gone], f"{gone} removed")
    check(not set(optional[gone]["blocks"]) & blocks(read(layout)), f"the blocks of {gone} removed")
    box.install("--add", gone)
    check(read(app / "mods" / gone / "config.json") == {"mine": True}, f"the settings of {gone} are back")
    check(set(optional[gone]["blocks"]) <= blocks(read(layout)), f"the blocks of {gone} are back")
    installed_as_shipped(box, box.clone, app)

    step("--update: what must be refused")
    # The next version: one file changed, one no longer shipped, and a second key named. The changed file was edited here too.
    dropped = next(f for f in read(app / "setup.json")["files"] if f.startswith("mods/") and f.split("/")[1] not in external | optional.keys())
    design = app / "DESIGN.md"
    with design.open("ab") as f:
        f.write(b"\nMine.\n")
    (box.origin / "home" / "DESIGN.md").write_bytes(b"New version.\n\n" + (box.origin / "home" / "DESIGN.md").read_bytes())
    (box.origin / "home" / dropped).unlink()
    log = box.origin / "CHANGELOG.md"
    log.write_bytes(f"## {second}\n\n- Tested.\n\n".encode() + log.read_bytes())
    box.commit(second, ["CHANGELOG.md", "home/DESIGN.md", f"home/{dropped}", *one_more_key(box, "f13")], mine, spare)

    def state():
        return [box.git(box.clone, *a) for a in (("rev-parse", "HEAD"), ("status", "--porcelain", "--ignored"), ("for-each-ref",))]

    def refused(key, what, tag=second, args=(), env=None, **kw):
        now, was = tree(app), state()
        code, out = box.configure("--update", *args, env=env)
        check(code != 0 and box.said(key, out, tag=f"v{tag}", **kw), f"{what} must be refused:\n{out}")
        same(now, tree(app), f"{what}: refused, but the config changed")
        check(state() == was, f"{what}: refused, but the clone changed")

    box.tag(second)
    refused("py.tagUnsigned", "an unsigned version")
    box.tag(second, other)
    refused("py.tagUnsigned", "a version signed by another key")
    box.tagged(second, box.tagged(first))
    refused("py.tagRenamed", "a signed version under another number", named=f"v{first}")

    step("--update to the next signed version")
    box.tag(second, mine)
    code, out = box.configure("--check")
    news = json.loads(out.strip().splitlines()[-1]) if not code else {}
    check(news.get("latest") == second and news.get("update") and news["edited"] == ["DESIGN.md"] and news["notes"][0]["notes"] == ["Tested."], f"--check:\n{out}")
    now = tree(app)
    code, out = box.configure("--update")
    check(code == 0, f"the update failed: {box.why(out, 1)}")
    setup = read(app / "setup.json")
    check(setup["version"] == second and setup["mods"] == adding, "the update keeps the mods")
    check((app / "setup-signers").read_text(encoding="utf-8") == box.signers(mine, spare), "the update brings the keys named")
    text = design.read_bytes()
    check(text.startswith(b"New version.") and text.endswith(b"Mine.\n"), "the update merges the local change")
    check(not (app / dropped).exists(), f"{dropped} is no longer shipped")
    keys = app / "keys.json"
    check("f13" in read(keys)["global"] and read(keys) == keys_shipped(box.clone), "the update brings the new shortcut to a keys.json never changed here")
    changed = {"setup.json", "setup-signers", "DESIGN.md", dropped, "keys.json", "keys.windows-linux.json"}
    same({p: b for p, b in now.items() if p not in changed}, {p: b for p, b in tree(app).items() if p not in changed}, "the update, but for what the version changes")
    good = box.tagged(second)
    box.tag(second, mine, at=f"v{first}^{{commit}}")
    refused("py.tagMoved", "a version changed since it was published")
    box.tagged(second, "")
    refused("py.tagOlder", "an older signed version", first, installed=second)
    box.tagged(second, good)

    step("a beta made by setup/release: this install stays, on the stable channel")
    # main goes on after the version, with checks that pass.
    write(box.origin / "setup" / "checks", b"")
    box.commit(second, ["setup/checks"], mine, spare)
    publisher = root / "publisher"
    box.git(root, "clone", "-q", "-c", "core.autocrlf=false", box.origin.as_uri(), publisher)
    box.release(publisher, "beta", mine, BETA)

    def news():
        code, out = box.configure("--check")
        check(code == 0, f"--check:\n{out}")
        return json.loads(out.strip().splitlines()[-1])

    check((news()["latest"], news()["update"]) == (second, False), "the beta is not offered to a stable install")
    now = tree(app)
    code, out = box.configure("--update")
    check(code == 0, f"an update to the same version: {out}")
    same(now, tree(app), "an update to the same version")

    step("1.0.0: it takes it")
    box.release(publisher, "stable", mine, STABLE)
    check(news()["update"] and news()["notes"][0] == {"version": STABLE, "notes": [f"Test {STABLE}."]}, f"--check: {news()['notes'][:1]}")
    now = tree(app)
    code, out = box.configure("--update")
    check(code == 0 and read(app / "setup.json")["mods"] == adding, f"the update to {STABLE} failed: {box.why(out, 1)}")
    as_released(box, box.clone, app, files, STABLE, now)
    check(design.read_bytes().endswith(b"Mine.\n"), "the local change is still there")

    step(f"{LATER}, then back to {STABLE} with --to, and forward again")
    main_branch = box.git(box.origin, "rev-parse", "HEAD")
    write(box.origin / "home" / "mods" / ADDED / "main.js", b"// later\n")
    catalogue, shipped = (read(box.origin / f) for f in ("setup/mods.json", "home/layouts/islands.json"))
    catalogue["optional"].append({"id": ADDED, "label": ADDED, "label_en": ADDED, "desc": "", "desc_en": "", "blocks": [ADDED]})
    find(shipped, "infos")[0]["children"].append({"id": ADDED, "type": "block", "content": {"mod": ADDED}})
    picture, picture2 = shipped["background"]["image"], "backgrounds/e2e-later.jpg"
    shipped["background"]["image"] = picture2
    (box.origin / "home" / picture).rename(box.origin / "home" / picture2)
    write(box.origin / "setup" / "mods.json", catalogue)
    write(box.origin / "home" / "layouts" / "islands.json", shipped)
    guide = box.origin / "home" / "DESIGN.md"
    guide.write_bytes(guide.read_bytes().replace(b"New version.", b"Later version.", 1))
    prompt = "prompts/resolve-setup-conflicts.md"
    write(box.origin / "home" / prompt, (box.origin / "home" / prompt).read_bytes() + b"Later.\n")
    gone = "prompts/resolve-setup-conflicts.en.md"  # what only the older version ships
    (box.origin / "home" / gone).unlink()
    box.commit(second, [f"home/mods/{ADDED}/main.js", "setup/mods.json", "home/layouts/islands.json", "home/DESIGN.md", f"home/{prompt}", f"home/{gone}", f"home/{picture}", f"home/{picture2}", *one_more_key(box, "f14")], mine, spare)
    box.git(publisher, "fetch", "-q", "--no-tags", "origin", "main")
    box.git(publisher, "merge", "-q", "--ff-only", "FETCH_HEAD")
    box.release(publisher, "stable", mine, LATER)
    # The person shows the setup's wallpaper whole, in a second layout too; others have a picture that is away, and a colour.
    saved = {n: app / "layouts" / f"{n}.json" for n in ("copy", "away", "colour")}
    write(layout, {**read(layout), "background": {"image": picture, "fit": "contain"}})
    write(saved["copy"], read(layout))
    write(saved["away"], {"id": "away", "background": {"image": "backgrounds/bg-away.png", "fit": "cover"}})
    write(saved["colour"], {"id": "colour", "background": "canvas"})
    own = {n: saved[n].read_bytes() for n in ("away", "colour")}

    def shows(image, when):
        for f in (layout, saved["copy"]):
            check(read(f)["background"] == {"image": image, "fit": "contain"}, f"{when}: the wallpaper of {f.name} is {read(f)['background']}")
        check([p.name for p in (app / "backgrounds").iterdir()] == [Path(image).name], f"{when}: the pictures are {tree(app / 'backgrounds').keys()}")
        check({n: saved[n].read_bytes() for n in own} == own, f"{when}: a layout with the person's own wallpaper changed")

    def failed_copy(when, *args):
        """An update that stops while the files are being copied: the installed version's go back in, the merged ones too."""
        (app / prompt).chmod(0o444)
        now, was = tree(app), state()
        code, out = box.configure("--update", *args, "--lang", "en")
        check(code != 0 and box.said("py.backUndone", out) and Path(prompt).name in out, f"a file that can't be written must stop {when}:\n{out}")
        (app / prompt).chmod(0o644)
        same(now, tree(app), f"{when} failed during the copy, but the config changed")
        check(state() == was, f"{when} failed during the copy, but the clone changed")

    news()  # the version's tag is here from now on
    failed_copy(f"the update to {LATER}", "--add", ADDED)
    was, before_stop = state(), tree(app)
    code, out = box.configure("--update", "--add", ADDED, env={"E2E_CUT": f"kill open 1 {app / prompt}"})
    check(code != 0 and read(app / "setup.json")["undo"]["to"] == LATER and state() != was, f"the update is stopped halfway:\n{out}")
    write(app / "data" / "since.json", {"mine": True})
    write(design, b"Since.\n")
    work = [box.git(publisher, *a) for a in (("symbolic-ref", "HEAD"), ("rev-parse", "HEAD"))]
    code, out = box.configure("--channel", "stable", "--lang", "en", clone=publisher)  # from another clone, with work in it
    check([box.git(publisher, *a) for a in (("symbolic-ref", "HEAD"), ("rev-parse", "HEAD"))] == work, "the clone that wasn't updating stays on its branch")
    check(code == 0 and box.said("py.backUndone", out, to=LATER, installed=STABLE), f"the next command puts the installed version back:\n{out}")
    check(out.rstrip().endswith(box.messages["py.channelSet"].format(channel="stable")), f"what was undone is said before the lines of the command run again:\n{out}")
    there = tree(app)
    told = json.loads(there.pop("data/undone.json"))
    copied = {p: there.pop(p) for p in list(there) if p.startswith("data/changed-here.old-")}
    check((told["to"], told["installed"], len(told["kept"])) == (LATER, STABLE, 1) and (Path(told["kept"][0]) / "DESIGN.md").read_bytes() == b"Since.\n"
          and len(copied) == 2, f"what changed since in a file put back is copied, and noted: {told}, {copied.keys()}")
    check(there.pop("data/since.json", None) is not None and "undo" not in read(app / "setup.json"), "what was written since stays")
    same({p: b for p, b in before_stop.items() if p != "setup.json"}, {p: b for p, b in there.items() if p != "setup.json"}, "the update was stopped, then undone")
    check(state() == was, "the update was stopped, then undone, but the clone changed")
    for left in (root / "tmp").glob("herdr-*"):  # the killed install's
        shutil.rmtree(left)
    # A line changed on both sides: the merge waits, the installed version stays whole until it is done.
    design.write_bytes(design.read_bytes().replace(b"New version.", b"My version.", 1))
    now = tree(app)
    code, out = box.configure("--update", "--add", ADDED, "--lang", "en")
    check(code != 0 and box.said("py.conflicts", out) and state() == was, f"a conflict leaves the clone on the installed version:\n{out}")
    there, merged = tree(app), app / ".merge" / "_setup" / "DESIGN.md"
    same(now, {p: b for p, b in there.items() if not p.startswith(".merge")}, "a conflict, but for the merge that waits")
    check(b"<<<<<<< local" in merged.read_bytes() and news()["merge_to"] == LATER, "the merge waits")
    merged.write_bytes(guide.read_bytes() + b"\nMine.\n")
    code, out = box.configure("--update", "--add", ADDED)
    check(code == 0 and read(app / "setup.json")["mods"] == sorted([*adding, ADDED]), f"the update to {LATER} failed: {box.why(out, 1)}")
    check("undo" not in read(app / "setup.json") and not merged.exists(), "an update that ended well is not to undo")
    shows(picture2, LATER)
    check("f14" in read(keys)["global"], f"the shortcut of {LATER}")
    check(design.read_bytes().startswith(b"Later version.") and design.read_bytes().endswith(b"Mine.\n"), f"the local change, in {LATER}")
    write(app / "mods" / ADDED / "config.json", {"mine": True})
    write(app / "data" / ADDED / "state.json", {"mine": True})
    got = news()
    check([(v["version"], v["blocked"]) for v in got["versions"]] == [(LATER, "installed"), (STABLE, None), (second, "tooOld"), (first, "tooOld")], f"--check: {got['versions']}")
    check([v["notes"] for v in got["versions"][:2]] == [[f"Test {LATER}."], [f"Test {STABLE}."]], f"--check: {got['versions'][:2]}")
    check((got["empty"], got["left"]) == (["alpha", "beta", "rc"], False), f"--check: {got['empty']}, {got['left']}")
    code, out = box.configure("--check", "--to", STABLE)
    check(code == 0 and json.loads(out) == {"version": STABLE, "gone": [{"id": ADDED, "label": ADDED}]}, f"--check --to:\n{out}")
    back = ("--to", STABLE)
    refused("py.toUnknown", "a version that doesn't exist", args=("--to", "9.9.9"), version="9.9.9")
    refused("py.toChannel", "a version of another channel", args=("--to", BETA), version=BETA, channel="stable")
    refused("py.toOld", "a version from before going back", args=("--to", BETA, "--channel", "beta"), version=BETA)
    good = box.tagged(STABLE)
    box.tag(STABLE, mine, at=f"v{STABLE}^{{commit}}")
    refused("py.tagMoved", "an older version changed since", STABLE, args=back)
    box.git(box.clone, "update-ref", "-d", f"refs/tags/v{STABLE}")
    box.tag(STABLE, other, at=f"v{STABLE}^{{commit}}")
    refused("py.tagUnsigned", "an older version signed by another key", STABLE, args=back)
    box.tagged(STABLE, box.tagged(LATER))
    refused("py.tagRenamed", "a signed version under an older number", STABLE, args=back, named=f"v{LATER}")
    box.tagged(STABLE, good)
    box.git(box.clone, "fetch", "-q", "--no-tags", "origin", f"refs/tags/v{STABLE}:refs/tags/v{STABLE}")
    cache = box.home / ".cache" / "herdr-upstream"
    cache.rename(root / "cache")
    refused("py.downloadFailed", "going back without the network", args=(*back, "--lang", "en"), env={"https_proxy": "http://127.0.0.1:9"})
    shutil.rmtree(cache, ignore_errors=True)
    (root / "cache").rename(cache)
    failed_copy("going back", *back)
    now = tree(app)
    code, out = box.configure("--update", *back)
    check(code == 0, f"going back failed: {box.why(out, 1)}")
    setup = read(app / "setup.json")
    check((setup["version"], setup["mods"], setup.get("left")) == (STABLE, adding, LATER), f"back to {STABLE}: {setup['version']}, {setup['mods']}, {setup.get('left')}")
    as_released(box, box.clone, app, files, STABLE, now)
    check(not (app / "mods" / ADDED).exists() and ADDED not in blocks(read(layout)), f"{ADDED} is not in {STABLE}")
    check(design.read_bytes().startswith(b"New version.") and design.read_bytes().endswith(b"Mine.\n"), "going back merges the local change")
    kept = f"data/removed-mods/{ADDED}/config.json"
    there = tree(app)
    check(there.get(kept) == now[f"mods/{ADDED}/config.json"], f"the settings of {ADDED} are kept")
    shows(picture, f"back to {STABLE}")
    check(read(keys) == keys_shipped(box.clone) and "f14" not in read(keys)["global"], f"back to {STABLE}: its shortcuts")
    changed = {"setup.json", "DESIGN.md", "keys.json", "keys.windows-linux.json", prompt, gone, "layouts/islands.json", "layouts/copy.json", picture, picture2}
    moved = lambda files: {p: b for p, b in files.items() if p not in changed and f"/{ADDED}" not in p and p != "data/removed-mods"}
    same(moved(now), moved(there), "going back, but for what the version changes")
    check(there[f"data/{ADDED}/state.json"] == now[f"data/{ADDED}/state.json"], "the data stays")
    got = news()
    check((got["latest"], got["update"], got["left"]) == (LATER, True, True) and ADDED in [m["id"] for m in got["offer"]], f"--check after going back: {got}")
    box.install()
    check(read(app / "setup.json")["left"] == LATER, "another install of the older version keeps the one left")
    code, out = box.configure("--update", "--add", ADDED)
    check(code == 0 and "left" not in read(app / "setup.json"), f"forward again failed: {box.why(out, 1)}")
    check(all(map(asks, accounts)), "after these updates, still one hook for permission requests")
    whole = lambda files: {p: b for p, b in files.items() if p != "data/removed-mods"}
    same(whole(now), whole(tree(app)), "back and forward again")
    code, out = box.configure("--update", *back)
    check(code == 0, f"going back a second time failed: {box.why(out, 1)}")

    step("an update killed before a Claude account's settings are written isn't done; settings that can't be read don't stop it")
    off = box.home / ".claude-off"
    write(off / ".claude.json", {})
    write(off / "settings.json", {"model": "off"})
    code, out = box.configure("--agents", "claude", "--claude-accounts", ",".join(map(str, accounts)))
    check(code == 0, f"an account turned off:\n{out}")
    turned_off = tree(off)

    def without(key):
        for a in accounts:
            write(a / "settings.json", {k: v for k, v in read(a / "settings.json").items() if k != key})

    without("hooks")  # as a version that has none leaves them
    hooked = lambda a: "hooks" in read(a / "settings.json") and asks(a) and len(read(a / "settings.json")["hooks"]["PostToolUse"]) == 1
    one, two = accounts
    for n, (event, a) in enumerate((("open", one), ("os.rename", two))):
        code, out = box.configure("--update", "--add", ADDED, env={"E2E_CUT": f"kill {event} 1 {a / '.settings.json.*.tmp'}"})
        check(code != 0 and [hooked(one), hooked(two)] == [n == 1, False], f"the update is stopped at {a.name}:\n{out}")
        got = news()
        check((got["current"], got["latest"], got["update"]) == (STABLE, LATER, True), f"stopped at {a.name}, --check says that {got['current']} is up to date")
        write(a / "settings.json", {**read(a / "settings.json"), "since": n})
    for left in (root / "tmp").glob("herdr-*"):  # the killed installs'
        shutil.rmtree(left)
    settings = one / "settings.json"
    good = settings.read_bytes()
    settings.write_bytes(b"{nope")
    code, out = box.configure("--update", "--add", ADDED, "--lang", "en")
    check(code == 0 and read(app / "setup.json")["version"] == LATER and not news()["update"], f"the next update doesn't finish: {box.why(out, 1)}")
    check(box.said("py.settingsLeft", out, path=settings) and settings.read_bytes() == b"{nope" and hooked(two), f"settings that can't be read are named, the other account has its hooks:\n{out}")
    settings.write_bytes(good)
    box.install()
    for n, a in enumerate(accounts):
        check(hooked(a) and read(a / "settings.json")["since"] == n, f"{a.name} has its hooks once, and what was changed since")
    without("since")
    check(tree(off) == turned_off, "the account turned off stays so")
    code, out = box.configure("--update", *back)
    check(code == 0, f"going back a third time failed: {box.why(out, 1)}")

    step("an update killed while Claude Code's own command hangs: it is done, each account has its hooks")
    import configure  # started()
    without("hooks")
    hung = root / "hung"
    p, stop = configure.started([sys.executable, str(box.clone / "setup" / "configure.py"), "--update", "--add", ADDED], env={**box.env, "E2E_HANG": str(hung)},
                                cwd=root, stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    end = time.time() + 300
    while not hung.exists() and p.poll() is None and time.time() < end:
        time.sleep(0.1)
    stop()
    p.wait(60)
    setup = read(app / "setup.json")
    check(hung.exists() and p.returncode, f"the update is stopped while claude hangs: {p.returncode}")
    check((setup["version"], "undo" in setup) == (LATER, False), f"killed while claude hangs, the update is to undo: {setup['version']}")
    check(all(map(hooked, accounts)), "killed while claude hangs: each account has its hooks once")
    time.sleep(1)  # Windows: what was killed lets go of its lock
    code, out = box.configure("--update", *back)
    check(code == 0, f"going back a fourth time failed: {box.why(out, 1)}")
    # The rest of the test knows nothing of that version.
    box.tagged(LATER, "")
    for repo in (box.origin, publisher):
        box.git(repo, "checkout", "-q", "-B", "main", main_branch)

    step("--doctor")
    code, out = box.configure("--doctor")
    report = json.loads(out) if not code else {}
    check(report.get("ok") and report["installed_version"] == STABLE and not report["font"], f"--doctor:\n{out}")
    check(sorted(m["id"] for m in report["mods"] if m["installed"]) == adding, "--doctor lists the mods installed")

    step("--uninstall: the config from before, once a program lets go of a file (only Windows holds it)")
    held = app / "mods" / "volchan-herd" / "main.js"
    with held.open("rb"):
        code, out = box.configure("--uninstall", "--lang", "en")
        if WINDOWS:
            check(code == 1 and str(held) in out and " 1 file(s)" in out, f"--uninstall, a file held:\n{out}")
            left = tree(app)
            check(left.pop(held.relative_to(app).as_posix(), None) is not None and left.pop("mods/volchan-herd", 0) is None, f"--uninstall, a file held: {held} is gone")
            same(before, left, "the config after --uninstall, but for the file held")
    if WINDOWS:
        code, out = box.configure("--uninstall")
    check(code == 0, f"--uninstall:\n{out}")
    same(before, tree(app), "the config after --uninstall")
    for a, was in accounts.items():
        check(full(read(a / "settings.json")) == was, f"Claude Code's settings in {a.name} after --uninstall")
    calls = box.calls.read_text().splitlines()
    check(any(c.startswith("claude plugin uninstall session-bar") for c in calls), "the plugin is uninstalled")
    # The stubs stand for the real ones: nothing asked Herdr for more than its version.
    check({c.strip() for c in calls if not c.startswith("claude ")} == {"herdr-app --version"}, "Herdr is only asked its version")

    step("a patch that no longer applies, a repository that is gone: named, and nothing installed")
    bad, empty = root / "bad", root / "empty"
    box.git(root, "clone", "-q", box.origin, bad)
    empty.mkdir()
    there = {"HERDR_APP_HOME": str(empty)}
    patch = bad / "setup" / "patches" / "islands-tabs.patch"
    good = patch.read_bytes()
    patch.write_bytes(re.sub(rb"(?m)^ (?=.*\S)", b" no longer there ", good))
    why = box.fails(clone=bad, env=there)
    check("external mod islands-tabs: the setup's patch no longer applies" in why, f"a broken patch: {why or 'installed'}")
    patch.write_bytes(good)
    doc = read(bad / "home" / "upstream.json")
    server = HTTPServer(("127.0.0.1", 0), Gone)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    doc["mods"]["islands-pane"].update(repo=f"http://127.0.0.1:{server.server_port}/gone.git", cache="gone")
    write(bad / "home" / "upstream.json", doc)
    why = box.fails(clone=bad, env=there)
    check(box.said("py.repoGone", why, name="islands-pane"), f"a repository that is gone: {why or 'installed'}")
    check(not any(empty.iterdir()), "a failed install leaves the folder empty")

    step("a new clone on the beta channel: the beta, not the branch, then 1.0.0")
    good, late = box.tagged(STABLE), root / "late"
    box.tagged(STABLE, "")
    box.git(root, "clone", "-q", box.origin, late)
    box.install("--channel", "beta", clone=late, env=there)
    as_released(box, late, empty, files, BETA)
    box.tagged(STABLE, good)
    code, out = box.configure("--update", clone=late, env=there)
    check(code == 0 and read(empty / "setup.json")["channel"] == "beta", f"the update from {BETA} to {STABLE} failed: {box.why(out, 1)}")
    as_released(box, late, empty, files, STABLE)
    installed_as_shipped(box, late, empty)

    step("--dev: a save arrives, Ctrl-C, then a normal install again")
    now, saved, log = tree(empty), "mods/volchan-herd/main.js", root / "dev.log"

    def until(ok, what, p):
        end = time.time() + 90
        while not ok():
            if p.poll() is not None or time.time() > end:
                raise Failed(f"--dev: {what}:\n{log.read_text(encoding='utf-8', errors='replace')}")
            time.sleep(0.2)

    def arrived():
        try:
            return (empty / saved).read_bytes().endswith(b"// saved\n")
        except OSError:  # Windows: being replaced
            return False

    with log.open("wb") as out, subprocess.Popen(
            [sys.executable, "-c", CTRL_C, str(publisher / "setup" / "configure.py"), "--dev", "--lang", "en"],
            env={**box.env, **there}, cwd=root, stdin=subprocess.PIPE, stdout=out, stderr=subprocess.STDOUT, creationflags=0x08000000 if WINDOWS else 0) as p:
        until(lambda: box.said("dev.started", log.read_text(encoding="utf-8")), "it doesn't start", p)
        with (publisher / "home" / saved).open("ab") as f:
            f.write(b"// saved\n")
        until(arrived, "the save doesn't arrive", p)
        p.communicate(b"stop\n", timeout=90)
    said = log.read_text(encoding="utf-8")
    check(p.returncode == 0 and "Stopped. " in said and "Traceback" not in said, f"--dev after Ctrl-C: {p.returncode}\n{said}")
    box.install(clone=late, env=there)
    same({f: b for f, b in now.items() if f != "setup.json"}, {f: b for f, b in tree(empty).items() if f != "setup.json"}, "a normal install after --dev")
    step("--uninstall in a terminal tab of Herdr: the result stays there, then the tab goes")
    code, out = box.configure("--uninstall", "--restart", "--wait", "--lang", "en", clone=late, env={**there, "HC_TERMINAL_ID": "t9"})
    check(code == 0 and not any(empty.iterdir()), f"--uninstall empties the folder again:\n{out}")
    # The stub's herdr-app can't restart anything: said too, to be tried again. No key to press here: it ends as with Ctrl+C.
    check(all(box.said(k, out) for k in ("py.tabTitle", "py.tabClaude", "py.tabMoved", "py.uninstalled", "py.restartFailed", "py.tabAgain")), f"--uninstall in a tab:\n{out}")
    check(box.calls.read_text().splitlines()[-1].strip() == "hc kill t9", "the tab closes itself")

    released, added, known = box.origin, "e2e-new", known_out(box)
    for old, new in ((OLD, NEXT), (PATCHED, PLAIN)):
        if old not in known:
            continue
        step(f"the updater of v{old}, as published, takes this code, then {STABLE}; the layout stays as the person made it")
        box.origin, clone = root / f"origin-{old}", root / f"clone-{old}"
        box.unpack(old)
        box.git(root, "init", "-q", "-b", "main", box.origin)
        box.git(box.origin, "config", "core.autocrlf", "false")
        box.commit(old, ["."], mine)
        box.tag(old, mine)
        box.git(root, "clone", "-q", box.origin, clone)
        box.install("--add", "filetree,gh-project,pull-requests,stats-panel", clone=clone, env=there)
        check(read(empty / "setup.json")["version"] == old, f"v{old} is installed")
        layout = empty / "layouts" / "islands.json"
        write(layout, rearranged(read(layout)))
        placed = read(layout)
        ours = read(REPO / "home" / "layouts" / "islands.json")
        placed["background"]["image"], placed["link_handlers"] = ours["background"]["image"], ours["link_handlers"]
        check((empty / read(layout)["background"]["image"]).is_file(), f"v{old}: its wallpaper is installed")
        box.this_code(files)
        # With a new mod, and its block in the default layout.
        write(box.origin / "home" / "mods" / added / "main.js", b"// new\n")
        shipped = read(box.origin / "home" / "layouts" / "islands.json")
        find(shipped, "infos")[0]["children"].append({"id": added, "type": "block", "content": {"mod": added}})
        write(box.origin / "home" / "layouts" / "islands.json", shipped)
        box.commit(new, ["."], mine)
        box.tag(new, mine)

        def nothing_edited(when):
            code, out = box.configure("--check", clone=clone, env=there)
            said = json.loads(out.strip().splitlines()[-1]) if not code else {}
            check(said.get("edited") == said.get("conflicts") == [], f"{when}, the layout counts as a file changed here:\n{out}")

        nothing_edited(f"before the update from v{old}")
        code, out = box.configure("--update", clone=clone, env=there)
        check(code == 0 and read(empty / "setup.json")["version"] == new, f"v{old} doesn't take this code: {box.why(out, 1)}")
        installed_as_shipped(box, clone, empty)
        nothing_edited(f"after the update from v{old}")
        got = read(layout)
        check(find(got, added), f"v{old} to this code: the block of a new mod is missing")
        block, among = find(got, added)
        among.remove(block)
        check(got == placed, f"v{old} to this code: the layout changed: {json.dumps(got)}")
        placed["link_handlers"] = ["own", *ours["link_handlers"]]
        write(layout, {**read(layout), "link_handlers": placed["link_handlers"]})
        notes, was = empty / "AGENTS.local.md", (REPO / "home" / "AGENTS.local.md").read_bytes()
        check(notes.read_bytes().replace(b"\r\n", b"\n") == was.replace(b"\r\n", b"\n"), f"v{old} to this code: the agents' notes, never changed here, are still the old ones")
        write(notes, was + b"- Mine\n")
        keys = empty / "keys.json"
        check(read(keys) == keys_shipped(REPO), f"v{old} to this code: the shortcuts, never changed here, are still the old ones")
        own = json.dumps({"global": {"f15": "tab.new"}}).encode()
        write(keys, own)
        now = tree(empty)
        box.git(box.origin, "fetch", "-q", "--no-tags", released, f"refs/tags/v{STABLE}:refs/tags/v{STABLE}")
        code, out = box.configure("--update", "--lang", "en", clone=clone, env=there)
        check(code == 0, f"the update to {STABLE} failed: {box.why(out, 1)}")
        check(keys.read_bytes() == own and box.said("py.keysKept", out, keys="f13"), f"{STABLE}: a keys.json changed here stays, and the new shortcut is named:\n{out}")
        as_released(box, clone, empty, files, STABLE, now)
        check(read(layout) == placed, f"{STABLE}, without that mod: the layout changed")
        check(notes.read_bytes() == was + b"- Mine\n", f"{STABLE}: the agents' notes changed here were replaced")
        write(notes, was)
        code, out = box.configure("--uninstall", clone=clone, env=there)
        check(code == 0 and not any(empty.iterdir()), f"--uninstall empties the folder again:\n{out}")
    box.origin = released
    publish_a_change(box, publisher, mine, spare, other)


def half(part, root):
    """One half of the test, in a folder of its own: whether it passed."""
    threading.current_thread().name = root.name
    try:
        box = Sandbox(root)
        part(box)
        left = [p.name for p in (root / "tmp").iterdir() if p.name.startswith("herdr-")]
        check(not left, f"no build folder left behind: {', '.join(left)}")
        return True
    except Failed as e:
        text = f"{root.name}: {e}"
        print(("::error::" + text.replace("%", "%25").replace("\n", "%0A")) if os.environ.get("GITHUB_ACTIONS") else f"FAILED: {text}", flush=True)
        return False


def main(folder):
    """The two halves at the same time: each is mostly one program waiting for a disk. Whether every version of OUT was there."""
    with ThreadPoolExecutor() as pool:
        if not all([p.result() for p in [pool.submit(half, one_install, folder / "install"), pool.submit(half, changes_of_key, folder / "keys")]]):
            sys.exit("Failed: the error is above.")
    absent = [v for v in OUT if subprocess.run(["git", "-C", REPO, "rev-parse", "-q", "--verify", f"refs/tags/v{v}"], stdout=subprocess.DEVNULL).returncode]
    for old in absent:
        print(f"{'::warning::' if os.environ.get('GITHUB_ACTIONS') else ''}SKIPPED: the updater of v{old}, whose tag is not in this clone (git fetch --no-tags https://github.com/volchan/volchan-herd.git refs/tags/v{old}:refs/tags/v{old})", flush=True)
    return not absent


if __name__ == "__main__":
    sys.dont_write_bytecode = True  # a module imported late: its cache is outside the folder
    # Real paths: Windows' temp folder has a short name (RUNNER~1), macOS' is a link.
    with tempfile.TemporaryDirectory(prefix="herd-e2e-", dir=os.path.realpath(tempfile.gettempdir())) as folder:
        os.environ["E2E_ROOT"] = folder
        exec(GUARD, {"__name__": "guard"})
        whole = main(Path(folder))
    print(f"{'ok' if whole else 'incomplete'}: {len(checks)} checks")
