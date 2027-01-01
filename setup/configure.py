#!/usr/bin/env python3
"""Copies this Herdr setup into the Herdr home.

configure.py                 installs the base (no optional mod; Herdr offers them, --add installs them);
                             run again, it reinstalls the same mods
configure.py --all           also every optional mod this system can run and has what it needs for (but the ones
                             kept for a few people, "all": false in mods.json: timesheet)
configure.py --mods a,b      only these optional mods (ids from --list)
configure.py --like <setup.json>
                             the optional mods of another machine's setup.json (those this system runs) and its language;
                             the agents stay this machine's own
configure.py --list          lists the optional mods
configure.py --check         fetches the repository, prints as JSON {"current", "latest", "notes", "offer", "available"}, the channel's
                             "versions" (their notes, and why one can't be chosen), the "empty" channels, and whether the version
                             waiting is the one "left" by going back
configure.py --check --to <version>
                             prints as JSON the optional mods installed here that this version doesn't have
configure.py --notes         prints as JSON the notes of the installed version and of those before it, read in the clone
configure.py --update [--add a,b] [--never c]
                             takes the newest version of the channel and reinstalls the same mods, plus --add; new mods
                             not in --add or --never stay offered until Volchan's Herd shows them (--later)
configure.py --update --to <version>
                             takes this version of the channel instead, even an older one, but none before FLOOR. Settings, data and
                             mods stay; a mod it doesn't have goes, its settings kept. What only a newer version knows may be lost
configure.py --channel alpha|beta|rc|stable
                             the versions this install follows (alpha: all of them; beta: beta, rc and stable; rc: rc and
                             stable; stable: the default), kept in setup.json; also with an install or --update
configure.py --add a,b       installs these mods of the current version afterwards; stops when a folder of the person's own
                             has the name of one
configure.py --remove a,b    takes these installed mods out (folders, files, blocks); their settings stay (data/, and
                             mods/<id>/config.json kept in data/removed-mods until the mod comes back); a folder the
                             setup didn't install stays
configure.py --never a,b     stops offering these mods (--add still installs them)
configure.py --later a,b     records these mods as seen (no longer offered), no reinstall
configure.py --doctor        prints as JSON what is installed and what each mod still needs (for agents)
configure.py --uninstall [--restart] [--wait]
                             back to the config from before the setup (<home>.backup-before-volchan-herd); the current
                             one is kept in <home>.removed-<date>, the setup's Claude Code additions are taken out
                             (and on Windows the core guard's tasks). What a program holds stays and is named: run again
                             once it is let go, it finishes. --restart: Herdr restarts on the layout from before.
                             --wait, for the terminal tab Volchan's Herd opens: says each step and the result, waits for
                             Enter (which tries again while something is left), then closes its terminal
configure.py --agents a,b [--main a] [--claude-accounts dir1,dir2]
                             the coding agents the setup works with (ids of setup/agents.json), the main one first by
                             default; records them in setup.json and applies what the setup adds for each, no reinstall
                             (with --add: recorded once these mods are installed). Claude Code's additions go into each of
                             its accounts (config folders: ~/.claude, ~/.claude-*, those a shell profile or programs.json
                             sets CLAUDE_CONFIG_DIR to); --claude-accounts keeps them to these (the others are recorded
                             in setup.json "claude_accounts_off" and cleaned; an account found later gets them)
configure.py --claude-on dir1,dir2
                             puts the setup's Claude Code additions into these accounts (a folder rule of
                             Volchan's Herd › Claude accounts uses them) and takes them out of "claude_accounts_off"
configure.py --dev           for working on the setup, from a git clone: installs the clone as it is on disk, then follows
                             it, each save reaching the home within a second, until Ctrl-C. The home's own settings, layout
                             and data stay; a file changed in the home itself is kept and named. Run without --dev for a
                             normal install again
configure.py --patch <mod>   an external mod changed in a home that follows this clone becomes setup/patches/<mod>.patch
Also: --home <dir> (default: $HERDR_APP_HOME or ~/.config/herdr-app; any other folder leaves Claude Code's settings, the
shell profiles and Windows' logon tasks alone), --no-font, --lang fr|en (messages and mods;
kept in setup.json; default: the language kept there, else the system's), --no-backup (an install that already has
setup.json makes no new dated copy: the 2nd and later mods of a batch installed from Herdr).

The current home is copied aside first: before the first install to <home>.backup-before-volchan-herd (kept for good),
then to <home>.backup-<date> (the last 5 kept). Files of yours the setup does not ship (mods/*/config.json, data/,
state) stay. AGENTS.local.md (the notes every agent reads) and CLAUDE.md are installed where there is none, or in place
of a copy the setup shipped: one that was changed stays. A first install replaces
settings.json and keys.json (the first backup keeps them). Afterwards settings.json stays, and keys.json too once it was
changed; one still as shipped gets the version's shortcuts. A file the new version no longer ships is taken away when it
is still as shipped (setup.json "files" records what was), kept and listed when it was changed. A layout whose wallpaper
went that way gets the new version's.
Needs Python 3.9 or later and Herdr "min_herdr" (setup/mods.json) or later. A version is a signed tag; an update to one
that is older (unless --to asks for it), moved, renamed or not signed by a key the install knows is refused (chain() follows a
change of key). A clone just made takes the newest version of its channel, not the branch: a first install, or over a setup
already there the same as --update. An unknown option stops before anything changes.

External mods (home/upstream.json) are not shipped as files: each is downloaded from its origin at the recorded
commit (into the repository cache bin/herdr-mod-update uses), then setup/patches/<name>.patch is applied.
"""
import atexit
import base64
import codecs
import contextlib
import copy
import errno
import filecmp
import fnmatch
import hashlib
import io
import json
import os
import platform
import re
import shutil
import signal
import socket
import stat
import subprocess
import sys
import tempfile
import time
import urllib.request
import zipfile
from pathlib import Path, PurePosixPath

REPO = Path(__file__).resolve().parent.parent
SOURCE = REPO / "home"
CATALOGUE = json.loads((REPO / "setup" / "mods.json").read_text(encoding="utf-8"))
AGENTS = json.loads((REPO / "setup" / "agents.json").read_text(encoding="utf-8"))["agents"]
OS = {"Darwin": "macos", "Windows": "windows"}.get(platform.system(), "linux")
VERSION = (REPO / "VERSION").read_text().strip() if (REPO / "VERSION").exists() else "0"
# One version and its digest (a release's SHA-256.txt gives it): change both together.
FONT_URL = "https://github.com/ryanoasis/nerd-fonts/releases/download/v3.5.1/JetBrainsMono.zip"
FONT_SHA256 = "fab782a66f7d3019da64f6572db9fc5d3a4bcb19f9fa13e2d8a62e3693d6396e"
# Shared with bin/herdr-mod-update: same folder, same kind of clone (blob-less, no checkout).
CACHE = Path.home() / ".cache" / "herdr-upstream"
PATCHES = REPO / "setup" / "patches"
EMPTY_TREE = "4b825dc642cb6eb9a060e54bf8d69288fbee4904"
# Mods whose id changed: an install that has the old one gets the new one, with its files and answers (optional mods)
# or its place (base mods: docker became containers when it learned OrbStack). To add one, list what migrate() moves in
# the "undo" files too, or an update that fails leaves it under the new name.
RENAMED = {"temps": "timesheet", "docker": "containers"}
OLD_NAME = {new: old for old, new in RENAMED.items()}


def renamed(rel, names):
    """rel (a path under home) with its mod folder renamed by names, when it is one of them."""
    parts = rel.split("/")
    if parts[0] == "mods" and len(parts) > 2 and parts[1] in names:
        return "/".join(["mods", names[parts[1]], *parts[2:]])
    return rel


# What setup.json's "files" can't tell an update to take away (the backup before it keeps them): a base mod dropped before
# that list, the data of the mod-updates mod, whose files stale() takes.
RETIRED = ["mods/background-settings", "data/mod-update", "data/mod-updates"]


def runs_here(m):
    """"os" missing or empty: every system. An empty list hides a renamed mod from the 2026.12.20.8 updater, which
    offered it as new and then refused its unknown id; this code takes it as available everywhere."""
    return not m.get("os") or OS in m["os"]
LANG, STR = "fr", {}


def system_lang():
    """fr when the system is in French, else en (C, POSIX, empty or unreadable included)."""
    try:
        if OS == "macos":
            out = subprocess.run(["defaults", "read", "-g", "AppleLanguages"], capture_output=True, text=True, timeout=5).stdout
        elif OS == "windows":
            import winreg
            with winreg.OpenKey(winreg.HKEY_CURRENT_USER, r"Control Panel\International") as key:
                out = winreg.QueryValueEx(key, "LocaleName")[0]
        else:
            out = os.environ.get("LC_ALL") or os.environ.get("LC_MESSAGES") or os.environ.get("LANG") or ""
    except (OSError, subprocess.SubprocessError):
        out = ""
    code = re.search(r'(?:^|[\s"(])([a-z]{2})(?:[-_][A-Za-z]+)?(?=[\s".,]|$)', out, re.M)
    return "fr" if code and code.group(1) == "fr" else "en"


def set_lang(argv, home):
    """--lang, else setup.json's, else --like's (another machine's setup.json), else the system's."""
    global LANG, STR
    lang = argv[argv.index("--lang") + 1] if "--lang" in argv else None
    for f in [home / "setup.json", *([Path(argv[argv.index("--like") + 1]).expanduser()] if "--like" in argv else [])]:
        if lang in ("fr", "en"):
            break
        try:
            lang = json.loads(f.read_text(encoding="utf-8")).get("lang")
        except (OSError, ValueError, AttributeError):
            lang = None
    LANG = lang if lang in ("fr", "en") else system_lang()
    STR = json.loads((REPO / "setup" / "i18n" / f"{LANG}.json").read_text(encoding="utf-8"))


def msg(key, **kw):
    return STR.get(key, key).format(**kw)


def stderr_of(e):
    err = getattr(e, "stderr", None) or ""
    return err.decode(errors="replace") if isinstance(err, bytes) else err


def plain(e):
    """str(e) without each \\ of Windows twice, as an OSError writes its paths. A line break or an escape sequence in a name stays
    written out: it would cut what is said, or act on the terminal."""
    text = str(e)
    for path in (getattr(e, "filename", None), getattr(e, "filename2", None)):
        if isinstance(path, (str, os.PathLike)):
            shown = repr(os.fspath(path))
            text = text.replace(shown, shown.replace("\\\\", "\\"))
    return text


def reason(e):
    """One line for what stopped a step: the command's own error line (the last one of git's is often an advice), else
    the exception's."""
    if isinstance(e, subprocess.TimeoutExpired):
        return msg("py.noAnswer")
    if isinstance(e, shutil.Error) and isinstance(e.args[0], list):  # copytree: (from, to, why) for each file
        return str(e.args[0][0][-1])
    lines = stderr_of(e).strip().splitlines()
    if not lines and isinstance(e, subprocess.CalledProcessError):  # killed, or silent
        return msg("py.exitCode", program=Path(str(e.cmd[0])).stem, code=e.returncode)
    lines = lines or plain(e).splitlines() or [type(e).__name__]
    return next((l for l in lines if re.match(r"(fatal|error|erreur|ssh)\s*:", l)), lines[-1]).rstrip(".")


def started(cmd, **kw):
    """The program, just started, and what stops it with every other one it started."""
    if os.name != "nt":
        p = subprocess.Popen(cmd, **kw)

        def stop():
            kids, pids, lines = {}, [p.pid], []
            if Path("/proc/self/stat").exists():  # Alpine's ps has no such options
                for f in Path("/proc").glob("[0-9]*/stat"):
                    with contextlib.suppress(OSError):
                        lines.append(f"{f.parent.name} {f.read_text(errors='replace').rpartition(')')[2].split()[1]}")
            else:
                with contextlib.suppress(OSError):
                    lines = subprocess.run(["ps", "-A", "-o", "pid=,ppid="], capture_output=True, text=True).stdout.splitlines()
            for pid, parent in (map(int, line.split()) for line in lines):
                kids.setdefault(parent, []).append(pid)
            for pid in pids:  # it grows as it goes
                pids += kids.get(pid, [])
            for sig in (signal.SIGTERM, signal.SIGKILL):  # git takes its lock and temp files away at the first
                for pid in pids:
                    with contextlib.suppress(OSError):
                        os.kill(pid, sig)
                time.sleep(0.5 if sig == signal.SIGTERM else 0)
        return p, stop
    # A job holds all that starts from the program, whichever parent has gone since. It starts suspended: nothing gets out.
    import ctypes
    from ctypes import wintypes
    k, nt = ctypes.WinDLL("kernel32"), ctypes.WinDLL("ntdll")
    k.CreateJobObjectW.restype = wintypes.HANDLE
    k.CreateJobObjectW.argtypes = [wintypes.LPVOID, wintypes.LPCWSTR]
    k.AssignProcessToJobObject.argtypes = [wintypes.HANDLE, wintypes.HANDLE]
    k.TerminateJobObject.argtypes = [wintypes.HANDLE, wintypes.UINT]
    nt.NtResumeProcess.argtypes = [wintypes.HANDLE]
    p = subprocess.Popen(cmd, creationflags=0x4, **kw)  # CREATE_SUSPENDED
    # ponytail: the job's handle lives as long as this short process; close it if configure.py ever stays up on Windows.
    job = k.CreateJobObjectW(None, None)
    k.AssignProcessToJobObject(job, int(p._handle))
    nt.NtResumeProcess(int(p._handle))

    def stop():
        k.TerminateJobObject(job, 1)
        with contextlib.suppress(OSError):
            p.kill()
    return p, stop


def command(cmd, timeout, input=None, check=False, **kw):
    """subprocess.run with its output captured, whose timeout stops all that cmd started: Windows' git is a wrapper, the
    real one would go on and hold the output open for ever. Text that isn't in the encoding expected never stops a step."""
    if kw.get("text"):
        kw.setdefault("errors", "replace")
    p, stop = started(cmd, stdin=None if input is None else subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE, **kw)
    try:
        out, err = p.communicate(input, timeout)
    except BaseException:
        stop()
        with contextlib.suppress(subprocess.TimeoutExpired, OSError, ValueError):
            p.communicate(timeout=5)
        raise
    if check and p.returncode:
        raise subprocess.CalledProcessError(p.returncode, cmd, out, err)
    return subprocess.CompletedProcess(cmd, p.returncode, out, err)


def best_effort(key, step, *args, **kw):
    """Runs a step the install doesn't depend on, its files being in place: a failure is said (msg key), never raised."""
    try:
        step(*args, **kw)
    except Exception as e:
        print(msg(key, error=reason(e)))


class Stale(OSError):
    """Another program (Claude Code) wrote the file since it was read."""


def file_bytes(f):
    return f.read_bytes() if f.exists() else None


def unchanged(f, seen):
    """Raises when a person's file isn't what was read there any more, or is read-only: a swap would get past that."""
    if file_bytes(f) != seen:
        raise Stale(msg("py.writtenMeanwhile"))
    if seen is not None and not os.access(f, os.W_OK):
        raise PermissionError(msg("py.readOnly"))


def retried(step, *args):
    """Runs a step that reads a file then writes it, from the start again when the file was written in between."""
    for _ in range(9):
        try:
            return step(*args)
        except Stale:
            time.sleep(0.1)
    return step(*args)


def own_dir(path, mode=0o700, **kw):
    """mkdir() of a folder that is its owner's only. On Windows without a mode, for it to get the rights of the folder it is
    in: Python 3.12.4 and later close one made with 0o700 to all but the account that runs, the administrators' when elevated."""
    path.mkdir(**({} if OS == "windows" else {"mode": mode}), **kw)


def set_mode(path, mode):
    """chmod() for what may not take it (another account's file, some network folders): that one stays as it is."""
    if stat.S_IMODE(path.stat().st_mode) != mode:
        try:
            os.chmod(path, mode)
        except OSError as e:
            if e.errno not in (errno.EPERM, errno.EACCES, errno.ENOTSUP):
                raise


def write_atomic(path, data, seen=..., like=None, mode=0o666):
    """Writes data whole or not at all: a temp file beside path, swapped in. A link stays one, the file keeps its mode, or
    takes that of like, the file it is a copy of; mode: a new file's.
    seen, for a person's file: what was read there (None: no file); see unchanged."""
    path = Path(os.path.realpath(path))
    tmp = path.with_name(f".{path.name}.{os.getpid()}.tmp")
    try:
        like = like or (path if path.exists() else None)
        tmp.touch(0o600 if like else mode)  # a private file stays so while it is written
        tmp.write_bytes(data.encode("utf-8") if isinstance(data, str) else data)
        if like:
            shutil.copymode(like, tmp)
        for attempt in range(10):
            if seen is not ...:
                unchanged(path, seen)
            try:
                return os.replace(tmp, path)
            except PermissionError:  # Windows: a running Herdr is reading the file; try again
                if attempt == 9:
                    raise
                time.sleep(0.1)
    finally:
        if tmp.exists():
            tmp.chmod(0o600)  # Windows doesn't delete a read-only file
            tmp.unlink()


def sweep(home):
    """Takes away what a killed write_atomic() left beside its file; a minute old, no program is still writing it."""
    for f in [*home.glob(".*.tmp"), *(home / "mods").rglob(".*.tmp")]:
        with contextlib.suppress(OSError):
            of = re.fullmatch(r"\.(.+)\.\d+\.tmp", f.name)
            if of and f.with_name(of[1]).is_file() and f.stat().st_mtime < time.time() - 60:
                f.unlink()


def label(m, field="label"):
    return m.get(f"{field}_en", m[field]) if LANG == "en" else m[field]


def which(cmd):
    local = Path.home() / ".local/bin" / cmd
    return shutil.which(cmd) or (str(local) if local.exists() else None)


def agents_found():
    """The agents of setup/agents.json whose command is on this machine (Herdr's own check, knownAgents, asks the login shell)."""
    return [a for a, m in AGENTS.items() if any(which(b) for b in m["bin"])]


def available():
    return [m for m in CATALOGUE["optional"] if runs_here(m)]


def missing(m):
    """What m needs and this machine lacks: one entry per need ("gh or az")."""
    return [" or ".join(alts) for alts in m.get("needs", []) if not any(which(a) for a in alts)]


def herdr_version():
    """herdr-app's version ("herdr-app 0.1.21" -> "0.1.21"), None when it can't be told."""
    app = which("herdr-app")
    try:
        out = subprocess.run([app, "--version"], capture_output=True, text=True, timeout=20).stdout if app else ""
    except (OSError, ValueError, subprocess.SubprocessError):  # ValueError: bytes that aren't text
        out = ""
    v = re.search(r"\d+(?:\.\d+)+", out)
    return v and v.group(0)


def untested_herdr(have):
    """The version the setup was tested with (mods.json) when Herdr is newer than it, else None: a warning, never a stop.
    A version that can't be read, on either side, says nothing."""
    tested = str(CATALOGUE.get("tested_herdr"))
    return tested if have and re.fullmatch(r"\d+(\.\d+)+", tested) and newer(have, tested) else None


def too_old():
    """Why this Python or Herdr can't run the setup, one message each (empty when both can)."""
    out = [] if sys.version_info >= (3, 9) else [msg("py.pythonOld", have=platform.python_version())]
    have, need = herdr_version(), CATALOGUE.get("min_herdr")
    return out + ([msg("py.herdrOld", have=have, need=need)] if have and need and newer(need, have) else [])


# What git says when the repository answered that it, or the commit, isn't there; anything else may be the network. A
# private repository and a missing one look the same: GitHub asks to sign in.
GONE = re.compile(r"repository .*not found|does not exist|does not appear to be a git repository|could not read Username|not our ref|unadvertised object|couldn't find remote ref", re.I)


# Kept until the run ends, --dev trying again every 30 s: the clone read beside its place in the cache, which a program holds,
# git's error for a commit that a new clone hasn't, not to be downloaded again for it, and the error that kept a damaged one from
# being replaced: several mods read the same one, and only the first waits for the network.
BESIDE, LACKING, UNMENDED = {}, {}, {}


def origin(name, m, dest):
    """Writes m["path"] of m["repo"] at commit m["base"] into dest, byte for byte (no line-ending conversion)."""
    kept = CACHE / m["cache"]
    wanted = kept, m["repo"], m["base"]
    # Git in English: GONE reads it. No maintenance left running behind a fetch: it would hold, or write again, a folder being
    # moved or deleted.
    run = lambda *a, t=120, **env: command(["git", "-c", "maintenance.auto=false", "-c", "core.autocrlf=false", *a], t, check=True,
                                           env={**git_env(), "LC_ALL": "C", **env})

    # Without fetching an object it lacks: in a damaged repository, git can go round for minutes.
    direct = lambda repo, *a, t=120: run("-C", str(repo), *a, t=t, GIT_NO_LAZY_FETCH="1").stdout.strip()

    def asked(repo, *a):
        """git's answer, None for a refusal."""
        with contextlib.suppress(subprocess.SubprocessError):
            return direct(repo, *a, t=60)
    has = lambda repo: asked(repo, "cat-file", "-e", m["base"] + "^{commit}") is not None
    # Asked to git, which refuses a repository made by another account (a first install run as administrator): downloaded again.
    ours = lambda repo: asked(repo, "rev-parse", "--git-dir") == b".git"

    def cut_short(repo):
        """Whether a pack doesn't end as its index says: git takes what it held for missing, and may fetch it object by object."""
        def end(f):
            with open(f, "rb") as f:
                f.seek(max(0, f.seek(0, 2) - 40))
                return f.read()
        for pack in (repo / ".git/objects/pack").glob("*.pack"):
            with contextlib.suppress(OSError):  # no index, or gone meanwhile: git doesn't see that pack
                index, checksum = end(pack.with_suffix(".idx"))[:20], end(pack)[-20:]
                if checksum != index or not any(checksum):  # a power cut leaves both empty, or full of zeros
                    return True
        return False

    say = lambda key: print(msg(key, name=name, repo=re.sub(r"^https?://|\.git$", "", m["repo"])), flush=True)

    def read(repo):
        if not has(repo):
            direct(repo, "fetch", "-q", "origin", m["base"])
        return run("-C", str(repo), "diff", "--binary", "--full-index", "--no-renames", "--no-color", "--no-ext-diff", "--no-textconv",
                   "--src-prefix=a/", "--dst-prefix=b/", f"--relative={m['path']}", EMPTY_TREE, m["base"], "--", m["path"], t=300).stdout

    def download():
        """read() of a new clone, which takes the place of the one seen."""
        if wanted in LACKING:
            raise LACKING[wanted].with_traceback(None)
        CACHE.mkdir(parents=True, exist_ok=True)
        # Cloned aside, then moved: an interrupted clone never takes the place of the cache.
        tmp = CACHE / f".{m['cache']}.{os.urandom(8).hex()}"  # not mkdtemp(): what is moved keeps its folder's rights
        old, new = tmp.with_name(f"{tmp.name}.old"), tmp / "c"

        def swap():
            # Another run may have downloaded it meanwhile, and be reading it.
            if not ours(kept) or seen and os.path.samestat(seen, os.lstat(kept)):
                if os.path.lexists(kept):  # beside: another account's folder can't always change parents
                    os.replace(kept, old)
                os.replace(new, kept)
            del BESIDE[kept]
        own_dir(tmp)
        try:
            run("clone", "-q", "--filter=blob:none", "--no-checkout", m["repo"], str(new), t=300)
            diff = read(new) if seen else None  # the one there may be good: only one that was read takes its place
            BESIDE[kept] = new
            for _ in range(2):
                try:
                    swap()
                    break
                except OSError:  # that other run was doing the same, or a program holds a file there: this run reads the new one
                    time.sleep(0.1)
            return diff or read(BESIDE.get(kept, kept))
        finally:
            if not os.path.lexists(kept):  # moved away, and the new one can't be put there
                with contextlib.suppress(OSError):
                    os.replace(old, kept)
            if os.path.lexists(kept):  # else the next try puts it back
                drop(old)
            if BESIDE.get(kept) == new:
                atexit.register(drop, tmp)
            else:
                drop(tmp)

    with contextlib.suppress(OSError):  # what a killed run left, or couldn't delete; a day old, no other run is at work on it
        for left in CACHE.glob(f".{m['cache']}.*"):
            if not re.fullmatch(r"\.[0-9a-f]{16}(\.old)?", left.name[len(m["cache"]) + 1:]) or left / "c" in BESIDE.values():
                continue
            if left.suffix == ".old" and not os.path.lexists(kept):
                os.replace(left, kept)
            elif left.lstat().st_mtime < time.time() - 86400:
                drop(left)
    seen = os.lstat(kept) if os.path.lexists(kept) else None
    try:
        repo, diff = BESIDE.get(kept, kept), None
        # One line per mod in the terminal: downloaded, or taken from its repository already downloaded (the cache).
        there = ours(repo)
        damaged = there and kept not in UNMENDED and cut_short(repo)
        key = "py.fromCache" if there and not damaged and has(repo) else "py.downloading"
        say(key)
        if damaged:
            try:
                diff = download()
            except (subprocess.SubprocessError, OSError) as e:  # no network: this mod's files may be in another pack
                UNMENDED[kept] = e
        if there and diff is None:
            try:
                diff = read(repo)
            except (subprocess.CalledProcessError, subprocess.TimeoutExpired):  # damaged, or the network: a new clone tells
                if key == "py.fromCache":
                    say("py.downloading")
        if diff is None:
            if damaged:
                raise UNMENDED[kept]
            diff = download()
    except (subprocess.CalledProcessError, subprocess.TimeoutExpired, OSError) as e:
        if isinstance(e, PermissionError) and str(e.filename).startswith(str(CACHE)):  # not git itself, that can't be run
            sys.exit(msg("py.cacheClosed", name=name, path=CACHE, why=reason(e)))
        gone = GONE.search(stderr_of(e))
        if gone and "clone" not in e.cmd:
            LACKING[wanted] = e
        key = "py.repoGone" if gone else "py.cacheFailed" if seen else "py.downloadFailed"
        sys.exit(msg(key, name=name, repo=m["repo"], path=kept, why=reason(e)))
    if not diff:
        sys.exit(msg("py.pathMissing", path=m["path"], repo=m["repo"], commit=m["base"][:7]))
    apply(diff, dest)
    for f in [f for f in dest.rglob("*") if f.is_symlink()]:  # what a link leads to is this machine's, never the mod's
        f.unlink()


def apply(patch, dest):
    dest.mkdir(parents=True, exist_ok=True)
    # Outside any repository (a temp folder inside one would make git apply paths relative to its root).
    env = {**os.environ, "GIT_CEILING_DIRECTORIES": str(dest.resolve().parent)}
    subprocess.run(["git", "-c", "core.autocrlf=false", "apply", "--binary", "--whitespace=nowarn"], input=patch, cwd=dest,
                   env=env, capture_output=True, check=True)


def rebuilt(name, m, dest):
    """An external mod as the setup ships it, in dest: its origin at the recorded commit, then the setup's patch."""
    origin(name, m, dest)
    patch = PATCHES / f"{name}.patch"
    if patch.is_file() and patch.stat().st_size:
        try:
            apply(patch.read_bytes(), dest)
        except subprocess.CalledProcessError as e:
            sys.exit(msg("py.patchFailed", name=name, error=e.stderr.decode(errors="replace").strip()))


def copy_closed(src, dst):
    """copy2(), which gives dst the rights of src last: until then it is no more open than src. A new one that can't be copied
    whole is taken away: an empty file would pass for the person's."""
    real, new = Path(os.path.realpath(dst)), True
    try:
        real.touch(0o600, exist_ok=False)  # made here or not: a running Herdr may make it at any moment
    except FileExistsError:
        if real.is_dir():  # copy2() would put the file in it
            raise
        new = False
        no_wider(real, os.stat(src).st_mode)
    try:
        return shutil.copy2(src, dst)
    except BaseException:
        if new:
            with contextlib.suppress(OSError):
                real.unlink()
        raise


def copy_into(src, dst, copy_function=copy_closed, ignore=lambda folder, names: (), symlinks=False):
    """copytree(), but a folder already there keeps its rights, whatever its depth; a new one has those of src from the start.
    As copytree() does, it goes on after what can't be copied, then raises: an uninstall puts all the rest back."""
    new = not dst.exists()
    if new:
        own_dir(dst, stat.S_IMODE(src.stat().st_mode) | 0o700)
    names = sorted(os.listdir(src))
    out, failed = ignore(str(src), names), []
    for n in [n for n in names if n not in out]:
        link, to = symlinks and (src / n).is_symlink(), dst / n
        try:
            if os.path.lexists(to) and to.is_dir() != ((src / n).is_dir() and not link):  # a link would go in the folder there
                raise FileExistsError(errno.EEXIST, os.strerror(errno.EEXIST), str(to))
            if link:
                shutil.copy2(src / n, dst / n, follow_symlinks=False)
            elif (src / n).is_dir():
                copy_into(src / n, dst / n, copy_function, ignore, symlinks)
            else:
                copy_function(str(src / n), str(dst / n))
        except shutil.Error as e:
            failed += e.args[0] if isinstance(e.args[0], list) else [(str(src / n), str(dst / n), plain(e))]
        except OSError as e:
            failed.append((str(src / n), str(dst / n), plain(e)))
    if new:
        with contextlib.suppress(OSError):  # its dates, and a folder that is read-only
            shutil.copystat(src, dst)
    if failed:
        raise shutil.Error(failed)


def build(keep):
    """home/ as it is installed: the files the setup ships, plus each external mod this install has (the base ones
    and those kept), from its origin at its base commit with the setup's patch. Raises before anything is written
    when an origin can't be reached. upstream.json lists only the external mods installed."""
    src = Path(tempfile.mkdtemp(prefix="herdr-setup-"))
    try:
        copy_into(SOURCE, src)
        for f in [f for f in src.rglob("*") if PERSONAL.match(f.relative_to(src).as_posix())]:
            remove(f)
        doc = json.loads((SOURCE / "upstream.json").read_text(encoding="utf-8"))
        optional = {m["id"] for m in CATALOGUE["optional"]}
        doc["mods"] = {n: m for n, m in doc["mods"].items() if n not in optional or n in keep}
        fetched = []
        for name, m in doc["mods"].items():
            stage = Path(tempfile.mkdtemp(dir=src.parent, prefix="herdr-mod-"))
            try:
                progress(step="download", current=name)
                rebuilt(name, m, stage)
                remove(src / "mods" / name)
                shutil.copytree(stage, src / "mods" / name)
                fetched.append(name)
                progress(fetched=fetched)
            finally:
                shutil.rmtree(stage, ignore_errors=True)
        (src / "upstream.json").write_text(json.dumps(doc, indent=2) + "\n", encoding="utf-8")
    except BaseException:
        shutil.rmtree(src, ignore_errors=True)
        raise
    return src


def prune(node, drop):
    """The layout without the blocks in drop; columns and stacks left empty go too."""
    if not isinstance(node, dict):
        return node
    kids = node.get("children")
    if kids is None:
        return None if node.get("id") in drop else node
    kids = [k for k in (prune(k, drop) for k in kids) if k is not None]
    if not kids and node.get("type") in ("column", "row", "stack"):
        return None
    node = {**node, "children": kids}
    if node.get("type") == "stack" and node.get("active") not in {k.get("id") for k in kids}:
        node["active"] = kids[0].get("id")
    return node


def remove(path):
    if path.is_symlink():
        path.unlink()
    elif path.is_dir():
        # A running Herdr can still write into a mod being removed (Windows: "directory not empty"): try again.
        for attempt in range(10):
            try:
                shutil.rmtree(path)
                return
            except OSError:
                if attempt == 9:
                    raise
                time.sleep(0.5)
    elif path.exists():
        path.unlink()


# What a person sets on a layout node by using it: kept from their copy, the rest comes from the setup's.
# The open tab ("active") is not: an update brings the setup's default tab back (Fichiers).
MINE = {"children", "size", "hidden"}
# The root's too, once their layout has it: the wallpaper they chose (an image in backgrounds/, or "canvas"), and the mods that
# take the clicks on a terminal's links, in their order.
ROOT_MINE = {"background", "link_handlers"}


# The blocks of versions 2026.12.18.7 to 2026.12.27.2, which setup.json doesn't tell ("blocks").
BLOCKS_BEFORE = {"lights", "spaces", "sidebar-footer", "top-stats", "panel-actions", "files", "changes", "git", "devpod", "ports", "tabs", "brand",
                 "top-calendar", "timesheet", "pull-requests", "gh-project", "status"}


def block_ids(node):
    """The ids of a layout's blocks that show a mod."""
    return {b for k in node.get("children", []) for b in block_ids(k)} | ({node["id"]} if (node.get("content") or {}).get("mod") else set())


def given(home):
    """The blocks the setup already gave this install: one that isn't in the layout any more was taken out by the person."""
    setup = read_setup(home)
    if setup is None:
        return set()
    if "blocks" in setup:
        return {RENAMED.get(b, b) for b in setup["blocks"]}
    if newer("2026.12.18.7", setup["version"]):  # other blocks then: those of today are new
        return set()
    installed = decisions(home)["installed"]
    return BLOCKS_BEFORE - {b for m in CATALOGUE["optional"] if m["id"] not in installed for b in m["blocks"]}


def merge(mine, shipped, keep_mod, already=frozenset()):
    """The person's layout updated to the setup's without moving a block they have: where they put it, in what
    order and at what size stays. Node settings come from the setup, the setup's new blocks go after their setup
    neighbour (a new container holds only new blocks), and blocks the setup no longer has are dropped unless
    keep_mod(their mod) (the person's own). One of already (given()) that they took out stays out. A layout whose root
    changed is the setup's, their own root settings (ROOT_MINE) aside."""
    if mine.get("id") != shipped.get("id"):
        return {**shipped, **{k: mine[k] for k in ROOT_MINE & mine.keys()}}
    mine = json.loads(json.dumps(mine))

    def walk(node, parent=None):
        yield node, parent
        for child in node.get("children", []):
            yield from walk(child, node)

    theirs = {n["id"]: (n, p) for n, p in walk(shipped) if n.get("id")}
    for node, parent in list(walk(mine)):
        mod = (node.get("content") or {}).get("mod")
        if parent and node.get("id") not in theirs and mod and not keep_mod(mod):
            parent["children"].remove(node)
        elif node.get("id") in theirs:
            ship, kept = theirs[node["id"]][0], MINE | (ROOT_MINE & node.keys() if parent is None else set())
            for k in [k for k in node if k not in kept and k not in ship]:
                del node[k]
            node.update({k: v for k, v in ship.items() if k not in kept})
    have = {n["id"]: (n, p) for n, p in walk(mine) if n.get("id")}
    out = already - have.keys()
    for node, parent in walk(shipped):
        if node.get("id") in have.keys() | out or not parent or parent.get("id") not in theirs:
            continue
        kids = parent["children"]
        before = next((k["id"] for k in reversed(kids[:kids.index(node)]) if k.get("id") in have), None)
        if before:
            _, into = have[before]
            at = into["children"].index(have[before][0]) + 1
        elif parent["id"] in have:
            into, at = have[parent["id"]][0], 0
        else:
            continue
        copy = json.loads(json.dumps(node))

        def strip(n):
            # A block the person has stays where it is: a new container takes only new blocks.
            if "children" in n:
                n["children"] = [k for k in n["children"] if k.get("id") not in have.keys() | out and strip(k)]
            return any(x.get("content") for x, _ in walk(n))

        if not strip(copy):
            continue
        into["children"].insert(at, copy)
        have.update({n["id"]: (n, p or into) for n, p in walk(copy) if n.get("id")})

    return mine


# Files people change on their own machine: shipped on the first install, never overwritten afterwards, but for a keys.json
# still as shipped (keys_for()).
USER_FILES = ["settings.json", "keys.json", "mods/islands-workspace-chrome/settings.json"]
# keys.json is the macOS one; Windows and Linux get this one in its place.
PC_KEYS = "keys.windows-linux.json"
# Shipped where absent, first install included, or over a copy still as shipped: one that was changed stays.
ONCE = ["AGENTS.local.md", "CLAUDE.md"]
BACKUPS_KEPT = 5
OLD_WORKTREES = {"directory": "~/code/worktrees"}
# The setup's files someone changed: merged into each new version; same-line changes wait here for an agent.
MERGE = Path(".merge") / "_setup"
NOT_MERGED = re.compile(r"(^|/)(jsconfig\.json|[^/]*\.d\.ts)$")
NOT_SETUP = {*USER_FILES, *ONCE, "upstream.json", "setup.json", "setup-signers"}
# What a Herdr running from the clone's home/ would write there: this machine's, never installed.
PERSONAL = re.compile(r"(mods/[^/]+/config|shared|seen|installed|view|windows?)\.json$")
# A home that follows a clone (--dev): what was last copied there (fed.json) and the watcher's lock.
DEV = ".setup-dev"
norm = lambda b: b.replace(b"\r\n", b"\n")
digest = lambda b: hashlib.sha256(norm(b)).hexdigest()[:16]


def mergeable(rel):
    """A setup file that stays the setup's once installed: merged with the person's edits, compared, removed when gone.
    Not the person's files, layouts (merge()) or the files Herdr writes."""
    return rel not in NOT_SETUP and not re.match(r"layouts/.*\.json$", rel) and not NOT_MERGED.search(rel)


def fed(home):
    """{path: digest} of what --dev last copied into home, None for a normal install. "next": what a pass was copying; after
    a kill, the files it did copy are the clone's, not changes made here."""
    try:
        doc = json.loads((home / DEV / "fed.json").read_text(encoding="utf-8"))
        return {**doc["files"], **as_put(home, doc.get("next", {}))}
    except FileNotFoundError:
        return None
    except (OSError, ValueError, KeyError, TypeError, AttributeError):
        return {}  # unreadable: every file that differs passes for one changed here, and is kept


def as_put(home, files):
    """Those of files ({path: digest}) that home still has as they were put there."""
    return {rel: d for rel, d in files.items() if (home / rel).is_file() and digest((home / rel).read_bytes()) == d}


def recased(home, was, names):
    """was ({path: digest}) with its paths as names writes them, where only their case differs and home's disk ignores it
    (macOS, Windows): the same file, not one gone and one new."""
    low = {n.lower(): n for n in names}

    def now(rel):
        n = low.get(rel.lower(), rel)
        return n if n == rel or rel not in names and all((home / r).exists() for r in (n, rel)) and (home / n).samefile(home / rel) else rel
    return {now(rel): d for rel, d in was.items()}


def put_there(home, names):
    """{path: digest} of what the last normal install put in home, one cut short since too ("next"), as names writes the paths.
    {}: --dev feeds it, or an install from before setup.json kept them."""
    setup = read_setup(home) or {}
    was = setup.get("files") if fed(home) is None else None
    return recased(home, {**was, **as_put(home, setup.get("next", {}))}, names) if isinstance(was, dict) else {}


def clear_way(home, rels, was):
    """Before rels are written: a file of home where one of them needs a folder, or the reverse. Taken away when it is as it
    was put there (was), else renamed beside, and named."""
    for rel in rels:
        f = home / rel
        way = f if f.is_dir() else next((home / p for p in Path(rel).parents if (home / p).is_file()), None)
        if way is None:
            continue
        inside = [way, *way.rglob("*")]
        if not any(p.is_symlink() or not p.is_dir() and not (p.is_file() and digest(p.read_bytes()) == was.get(p.relative_to(home).as_posix())) for p in inside):
            remove(way)
        else:
            aside = stamped(way, "old")
            os.replace(way, aside)
            print(msg("py.setAside", path=way, aside=aside.name))


def hold(home, name, wait=False):
    """Takes a lock of a followed home, freed when this process ends, however it does: the open file, or None when another
    process has it. "watch": one watcher per home. "write": the watcher or an install writes, never both."""
    return lock_file(home / DEV / name, wait)


def lock_file(path, wait=False):
    f = open(path, "a+b")
    while True:
        try:
            if os.name == "nt":
                import msvcrt
                f.seek(1 << 30)  # past the end: a locked byte in the file would stop the backup's copy
                msvcrt.locking(f.fileno(), msvcrt.LK_NBLCK, 1)
            else:
                import fcntl
                fcntl.flock(f, fcntl.LOCK_EX | fcntl.LOCK_NB)
            return f
        except OSError as e:
            if os.name != "nt" and not isinstance(e, BlockingIOError):  # a disk that has no locks (some network ones): done without
                return f
            if not wait:
                f.close()
                return None
            time.sleep(0.1)


def watched(home):
    """Whether a --dev runs on home now."""
    if fed(home) is None:
        return False
    lock = hold(home, "watch")
    if lock:
        lock.close()
    return lock is None


def dev_tools():
    """setup/dev.py, which only a clone has (a release leaves it out), working with this module."""
    if not (REPO / "setup" / "dev.py").is_file():
        sys.exit(msg("dev.cloneOnly", path=REPO))
    sys.dont_write_bytecode = True  # no __pycache__ in the clone
    import dev
    dev.S = sys.modules[__name__]
    return dev


def ids(argv, flag):
    return {RENAMED.get(x.strip(), x.strip()) for x in argv[argv.index(flag) + 1].split(",") if x.strip() and x.strip() != "-"} if flag in argv else set()


def renamed_here(home):
    """The new ids of the renamed optional mods this install still has under their old folder (a base mod is always
    installed: it is no answer to record)."""
    optional = {m["id"] for m in CATALOGUE["optional"]}
    return {new for old, new in RENAMED.items() if new in optional and (home / "mods" / old).is_dir()}


def migrate(home):
    """Renamed mods take their new id in place: folder (with the person's files: config.json, data), layout blocks
    (where they were, at their size). Answers in setup.json are mapped by decisions()."""
    # Older versions shipped the publisher's worktree folder in settings.json: taken out when it is still that value, but not
    # from a home that follows a clone, whose settings are the person's own.
    settings = home / "settings.json"
    try:
        s = json.loads(settings.read_text(encoding="utf-8"))
        if fed(home) is None and not (home / ".publish-repo").exists() and isinstance(s, dict) and s.get("worktrees") == OLD_WORKTREES:
            del s["worktrees"]
            write_atomic(settings, json.dumps(s, ensure_ascii=False, indent=2) + "\n")
    except (OSError, ValueError):
        pass
    for old, new in RENAMED.items():
        src, dst = home / "mods" / old, home / "mods" / new
        if not src.is_dir():
            continue
        if dst.exists():
            copy_into(src, dst, copy_changed)
            remove(src)
        else:
            try:
                os.replace(src, dst)
            except OSError:  # Windows: a running Herdr holds the folder; copy, then remove with retries
                copy_into(src, dst, copy_changed)
                remove(src)
        print(msg("py.renamed", old=old, new=new))
    for f in list((home / "layouts").glob("*.json")) + list((home / "layouts" / ".state").glob("*.json")):
        try:
            doc = json.loads(f.read_text(encoding="utf-8"))
        except ValueError:
            continue
        fixed = rename_ids(doc)
        if fixed != doc:
            write_atomic(f, json.dumps(fixed, ensure_ascii=False, indent=2) + "\n")


def rename_ids(node):
    """A layout (or Herdr's saved state of one) with the renamed mods' block ids, mod names and node keys."""
    if isinstance(node, list):
        return [rename_ids(n) for n in node]
    if not isinstance(node, dict):
        return node
    out = {}
    for k, v in node.items():
        if k == "nodes" and isinstance(v, dict):  # Herdr's saved sizes, by node id
            out[k] = {RENAMED.get(i, i): rename_ids(n) for i, n in v.items()}
        else:
            out[k] = RENAMED.get(v, v) if k in ("id", "mod", "active") and isinstance(v, str) else rename_ids(v)
    return out


def decisions(home):
    """What setup.json remembers: known (every mod the person decided on), skip, never, later, and the mods
    installed now. A setup.json from before "known" existed: the mods installed or left out then."""
    setup = read_setup(home)
    if setup is None:
        return None
    new = lambda xs: {RENAMED.get(x, x) for x in xs}
    there = {m["id"] for m in CATALOGUE["optional"] if (home / "mods" / m["id"]).is_dir()}
    installed = (there & new(setup["mods"]) if "mods" in setup else there) | renamed_here(home)  # else a mod of the person's own
    known = new(setup["known"]) if "known" in setup else new(setup.get("skip", [])) | installed
    return {"known": known, "skip": new(setup.get("skip", [])), "never": new(setup.get("never", [])),
            "later": new(setup.get("later", [])), "installed": installed}


def offers(catalogue, d):
    """The mods to offer: new ones never shown (not in known). Seen ones ("later") and refused ones ("never") are not."""
    supported = [m for m in catalogue if runs_here(m)]
    return [m for m in supported if m["id"] not in d["installed"] | d["never"] | d["known"]]


def stamped(home, kind):
    """<home>.<kind>-<date> that doesn't exist yet (two runs in the same second: the next second)."""
    while True:
        p = home.with_name(f"{home.name}.{kind}-{time.strftime('%Y%m%d-%H%M%S')}")
        if not p.exists():
            return p
        time.sleep(1)


def sockets(folder, names):
    """copytree's ignore: the sockets a running Herdr holds in its folder, which can't be copied (Python on Windows
    doesn't tell them: by name)."""
    return [n for n in names if n.endswith(".sock") or Path(folder, n).is_socket()]


def drop(copy):
    """Deletes a backup, its read-only files too (git's objects: Windows refuses them as they are). What a link leads to is
    left as it is, its rights too."""
    if is_link(copy) or os.path.isfile(copy):
        with contextlib.suppress(OSError):
            os.unlink(copy)
        return

    def again(call, path, _):
        try:
            if not is_link(path):
                os.chmod(path, stat.S_IRWXU)
            call(path)
        except (OSError, TypeError):  # os.open(), for a folder that can't be read, takes more than its path
            pass
    shutil.rmtree(copy, onerror=again)


def first_backups(home):
    """Where the config from before the setup may be: its name, then its older one."""
    return [home.with_name(f"{home.name}.{n}") for n in ("backup-before-volchan-herd", "backup-avant-setup")]


def dated(home, kind):
    """The folders stamped() named, the oldest first."""
    ours = re.compile(re.escape(f"{home.name}.{kind}-") + r"\d{8}-\d{6}")
    return sorted(p for p in home.parent.iterdir() if ours.fullmatch(p.name))


def backup(home):
    """Copies home aside. The config from before the setup's first install goes to <home>.backup-before-volchan-herd
    (or was kept under its older name, .backup-avant-setup) and is never deleted; later copies are dated and only the
    last BACKUPS_KEPT stay (a dated copy without setup.json is from before the setup too: it stays). A first install
    into a missing or empty home leaves an empty first copy: uninstalling puts that emptiness back. A copy that fails is
    taken away: a partial one would pass for a backup. Its folder is its owner's only: it holds the mods' settings.
    Returns the copy, None for a missing or empty home."""
    first, older = first_backups(home)
    had_first = first.exists() or older.exists()
    target = first if not (home / "setup.json").exists() and not had_first else stamped(home, "backup")
    if not home.exists() or not any(home.iterdir()):
        if target == first:
            own_dir(first, parents=True)
            print(msg("py.firstBackup", path=first))
        return
    own_dir(target)  # fails if it exists: only this run's own copy can be deleted below
    try:
        copy_into(home, target, ignore=sockets, symlinks=True)
    except BaseException:
        drop(target)
        raise
    print(msg("py.firstBackup", path=first) if target == first else msg("py.backup", path=target))
    for old in [p for p in dated(home, "backup") if (p / "setup.json").exists()][:-BACKUPS_KEPT]:
        drop(old)
    return target


def shipped_before(rel, data):
    """Whether data is home/<rel> as some version of the setup shipped it (line endings aside): its tags, and origin's
    branches for a home that followed them. Commits made in this clone, or sent to a fork, are the person's own."""
    try:
        commits = git("log", "--tags", "--remotes=origin", "--format=%H", "--", f"home/{rel}").split()
        # Empty is also what a git that fails gives: never taken for shipped.
        return data != b"" and any(norm(command(["git", "-C", str(REPO), "show", f"{c}:home/{rel}"], 30).stdout) == norm(data)
                                   for c in commits)
    except (subprocess.CalledProcessError, subprocess.TimeoutExpired, OSError):
        return False


def keys_for(src, mine, installed):
    """The keys.json to install from src: this system's one, unless mine (None: there is none) was changed here. That one stays
    whole, and the shortcuts src has and the installed version had not are named, but for those whose keys
    mine uses in the same section."""
    ours = "keys.json" if OS == "macos" else PC_KEYS
    new = (src / ours).read_bytes()
    # Windows and Linux: the macOS one too, where cmd is the Windows / Super key.
    if mine is None or any(shipped_before(f, mine) for f in {"keys.json", ours}):
        return new
    with contextlib.suppress(subprocess.SubprocessError, OSError, ValueError, AttributeError, TypeError):  # no such version here, or not a keys.json
        was, now, own = ([(section, k) for section, keys in json.loads(data).items() for k in keys] for data in (git("show", f"v{installed}:home/{ours}"), new, mine))
        added = [k for section, k in now if (section, k) not in was + own]
        if added:
            print(msg("py.keysKept", path=REPO / "home" / ours, keys=", ".join(added)))
    return mine


def tree_at(rev):
    """{path under home: bytes} of the files version rev shipped in home/, read in one git call."""
    names = [n[len("home/"):] for n in git("ls-tree", "-r", "--name-only", rev, "home/").splitlines()]
    out = command(["git", "-C", str(REPO), "cat-file", "--batch"], 120, "".join(f"{rev}:home/{n}\n" for n in names).encode(), check=True).stdout
    files, at = {}, 0
    for n in names:
        end = out.index(b"\n", at)
        size = int(out[at:end].split()[2])
        files[n], at = out[end + 1:end + 1 + size], end + 2 + size
    return files


def shipped_at(rev, work, tree=None):
    """Reads a file as version rev installed it: home/ from its tag, an external mod rebuilt in work from its origin
    with that version's patch (None when that version didn't ship it). A renamed mod's file is read under its new
    folder, else under the old one (versions from before the rename)."""
    tree, built = tree_at(rev) if tree is None else tree, {}

    def mod(name):
        if name not in built:
            built[name] = None
            doc = json.loads(tree.get("upstream.json") or b"{}").get("mods", {})
            if name in doc:
                dest = work / name
                origin(name, doc[name], dest)
                patch = subprocess.run(["git", "-C", str(REPO), "show", f"{rev}:setup/patches/{name}.patch"], capture_output=True).stdout
                try:
                    if patch:
                        apply(patch, dest)
                    built[name] = dest
                except subprocess.CalledProcessError:
                    pass
        return built[name]

    def read(rel):
        for r in dict.fromkeys([rel, renamed(rel, OLD_NAME)]):
            if r in tree:
                return tree[r]
            parts = r.split("/")
            root = mod(parts[1]) if parts[0] == "mods" and len(parts) > 2 else None
            f = root / "/".join(parts[2:]) if root else None
            if f and f.is_file():
                return f.read_bytes()
        return None
    return read


def edited_here(home, files, base):
    """The one walk over the setup's files a person may have changed: (rel, their bytes, as base shipped it or None)
    for each mergeable rel of files ({rel: the new version's file, or None}) that home has (a renamed mod still under
    its old folder) and that differs from base's copy and from the new one. One still as the install put it (setup.json) is no
    edit, even when no version shipped it: a clone's work in progress, installed from there."""
    put = put_there(home, files)
    for rel, new in sorted(files.items()):
        if not mergeable(rel):
            continue
        mine = next((home / r for r in (rel, renamed(rel, OLD_NAME)) if (home / r).is_file()), None)
        if mine is None:
            continue
        ours = mine.read_bytes()
        if new is not None and norm(ours) == norm(new.read_bytes()) or digest(ours) == put.get(rel):
            continue
        old = base(rel)
        if old is None or norm(ours) != norm(old):
            yield rel, ours, old


def merge_plan(home):
    """The merges that wait in .merge/_setup ({"from", "to", "files"}), {} when none do."""
    plan = home / MERGE / "merge.json"
    return json.loads(plan.read_text(encoding="utf-8")) if plan.is_file() else {}


def local_edits(home, version):
    """For Mises à jour: the setup's files changed here since version (external mods compared with that version's
    origin + patch), and the ones waiting for an agent in .merge/_setup, with the version they are merged for (merge_to)."""
    staged = merge_plan(home)
    staged = staged if staged.get("from") == version else {}
    edited = []
    try:
        if not (home / ".publish-repo").exists():
            tree = tree_at(f"v{version}")
            external = json.loads(tree.get("upstream.json") or b"{}").get("mods", {})
            files = dict.fromkeys(tree)
            files.update((f.relative_to(home).as_posix(), None) for n in external for f in (home / "mods" / n).rglob("*") if f.is_file())
            put = put_there(home, files)  # a file of the person's own under a left-out mod's name is no edit
            # --check prints JSON: the download lines go to stderr.
            with tempfile.TemporaryDirectory() as work, contextlib.redirect_stdout(sys.stderr):
                for rel, _, old in edited_here(home, files, shipped_at(f"v{version}", Path(work), tree)):
                    if old is not None and b"\0" not in old and (not put or rel in put):
                        edited.append(rel)
    except (SystemExit, subprocess.SubprocessError, OSError):
        pass
    return {"edited": edited, "conflicts": staged.get("files", []), "merge_to": staged.get("to"), "merge_dir": str(home / MERGE)}


def merge3(ours, base, new):
    """git merge-file on the three versions, line endings made LF first: (merged bytes, number of conflicts)."""
    with tempfile.TemporaryDirectory() as d:
        paths = [Path(d) / n for n in ("local", "base", "setup")]
        for p, b in zip(paths, (ours, base, new)):
            p.write_bytes(norm(b))
        r = subprocess.run(["git", "merge-file", "-p", "-L", "local", "-L", "base", "-L", "setup", *map(str, paths)], capture_output=True)
        return r.stdout, max(r.returncode, 0)


def edits(files, home):
    """The setup's files ({rel: the new version's file}) changed in home since the installed version, as they go in: the
    person's file when the new version left it alone, else both merged. Those with nothing to merge them with, to keep
    beside, come apart.
    Same-line changes are staged in .merge/_setup with conflict markers, and the update stops there, before anything
    changes; once an agent resolved them, the next run takes them."""
    prev = read_setup(home)
    if not prev or (home / ".publish-repo").exists():
        return {}, {}
    copied = fed(home)
    if copied is not None:
        # The clone's work in progress was copied here, no version's files: what differs from that copy was changed here.
        out = {rel: ours for rel, ours, _ in edited_here(home, files, lambda rel: None) if digest(ours) != copied.get(rel)}
        if out:
            print(msg("dev.kept", files=", ".join(out)))
        return out, {}
    rev, put = f"v{prev['version']}", put_there(home, files)
    # Without the installed version's tag (a ZIP, a clone that lacks it), setup.json's digests still tell what was changed here.
    tag = not subprocess.run(["git", "-C", str(REPO), "rev-parse", "-q", "--verify", f"{rev}^{{commit}}"], capture_output=True).returncode
    if not tag and not put:
        return {}, {}
    staged = home / MERGE
    plan = merge_plan(home)
    resolved = set(plan.get("files", [])) if plan.get("from") == prev["version"] and plan.get("to") == VERSION else set()
    out, conflicts, beside = {}, {}, {}
    with tempfile.TemporaryDirectory() as work:
        for rel, ours, old in edited_here(home, files, shipped_at(rev, Path(work)) if tag else lambda rel: None):
            new = files[rel].read_bytes()
            if rel in resolved and (staged / rel).is_file() and b"<<<<<<< local" not in (staged / rel).read_bytes():
                out[rel] = (staged / rel).read_bytes()
            elif digest(new) == put.get(rel) or old is not None and norm(new) == norm(old):
                out[rel] = ours
            elif old is None and rel not in put or b"\0" in ours + new:
                beside[rel] = ours  # not the setup's until now, or a binary both sides changed
            else:
                merged, n = merge3(ours, old or b"", new)  # no version to compare with: a conflict, never a guess
                (conflicts if n else out)[rel] = merged
    if conflicts:
        remove(staged)
        own_dir(staged, parents=True)  # a file that its owner closed may go there
        waiting = {**{rel: out[rel] for rel in resolved & out.keys()}, **conflicts}  # those already resolved stay so
        for rel, data in waiting.items():
            (staged / rel).parent.mkdir(parents=True, exist_ok=True)
            (staged / rel).write_bytes(data)
        (staged / "merge.json").write_text(json.dumps({"from": prev["version"], "to": VERSION, "files": sorted(waiting)}, indent=2) + "\n", encoding="utf-8")
        sys.exit(msg("py.conflicts", n=len(conflicts), files=", ".join(sorted(conflicts)), path=staged))
    return out, beside


# Where Herdr follows an install it started (--progress): a mod reload or a window reload can't lose it.
PROGRESS = None


def progress(**kw):
    """Updates the progress file (home/.setup-run.json) when --progress asked for one."""
    if PROGRESS is None:
        return
    try:
        doc = json.loads(PROGRESS.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        doc = {}
    doc.update(kw, at=time.time())
    # It only tells where the install is: one that can't be written (disk full) never stops or hides what goes on.
    with contextlib.suppress(OSError):
        write_atomic(PROGRESS, json.dumps(doc, ensure_ascii=False))


def copy_changed(src, dst):
    """copytree's copy: a file already there with the same bytes is left alone, so Herdr reloads only the mods that change."""
    if os.path.isfile(dst) and filecmp.cmp(src, dst, shallow=False):
        return dst
    if dst.endswith(".json"):  # settings a running Herdr reads: swapped in whole
        write_atomic(dst, Path(src).read_bytes(), like=None if os.path.exists(dst) else src)
        return dst
    return copy_closed(src, dst)


def write_changed(path, data):
    if not (path.is_file() and path.read_bytes() == data):
        write_atomic(path, data)


def own_folders(src, home, ids):
    """Those of ids whose folder in home is the person's own: setup.json doesn't have the mod, and the folder holds more than
    an install cut short leaves there (files of src, one maybe cut)."""
    d = decisions(home)
    if d is None:
        return set()
    ours = lambda f: f.name.startswith(".") or f.name == "config.json" or (src / f.relative_to(home)).is_file() \
        and (src / f.relative_to(home)).read_bytes().startswith(f.read_bytes())
    return {i for i in ids - d["installed"] if not all(map(ours, (f for f in (home / "mods" / i).rglob("*") if f.is_file())))}


def install(home, keep, known=None, never=(), later=(), no_backup=False, asked=(), accounts=None):
    """Puts the setup into home with the optional mods of keep. A folder of the person's own under a mod's name leaves that
    mod out (setup.json's "mods" tells); when the mod is one just asked for (--add), nothing is installed. accounts: run
    before setup.json says that it is done."""
    # Downloads first: an origin out of reach stops here, before anything in home changes.
    try:
        src = build(keep)
    except (OSError, subprocess.SubprocessError) as e:
        sys.exit(msg("py.prepareFailed", error=reason(e)))
    try:
        own = own_folders(src, home, keep)
        if own:
            line = msg("py.ownFolder", mods=", ".join(label(m) for m in CATALOGUE["optional"] if m["id"] in own),
                       paths=", ".join(str(home / "mods" / i) for i in sorted(own)))
            if own & set(asked):
                sys.exit(line)
            print(line)
        for i in own:
            remove(src / "mods" / i)
        return install_from(src, home, keep - own, known, never, later, no_backup, accounts)
    finally:
        shutil.rmtree(src, ignore_errors=True)


# A removed mod's own settings (mods/<id>/config.json): kept here, put back when the mod is installed again.
REMOVED_KEPT = "data/removed-mods"


def keep_config(home, mod):
    """Copies the settings of a mod about to be removed to REMOVED_KEPT."""
    config, kept = home / "mods" / mod / "config.json", home / REMOVED_KEPT / mod
    if config.is_file():
        own_dir(kept, parents=True, exist_ok=True)
        write_atomic(kept / "config.json", config.read_bytes(), like=config)


# In the copy made before another version's files: what the links of home lead to, the copy itself having the links alone.
LINKED = ".linked"


def keep_linked(home, saved, files):
    """Adds to home's copy what its links lead to, when files (the paths an install writes or takes away) go through them."""
    for link in [p for p in saved.rglob("*") if p.is_symlink()]:
        rel = link.relative_to(saved).as_posix()
        f, kept = home / rel, saved / LINKED / rel
        if f.exists() and any(f"{x}/".startswith(f"{rel}/") for x in files):
            kept.parent.mkdir(parents=True, exist_ok=True)
            shutil.copytree(f, kept, ignore=sockets, ignore_dangling_symlinks=True) if f.is_dir() else shutil.copy2(f, kept)


def install_from(src, home, keep, known, never, later, no_backup=False, accounts=None):
    layout, had = home / "layouts" / f"{CATALOGUE['layout']}.json", decisions(home)
    already = given(home)
    drop = [m for m in CATALOGUE["optional"] if m["id"] not in keep]
    # Left-out mods are never copied: a running Herdr would load them, then Windows can't delete the folder.
    # Nor the setup's layout: theirs stays until the merged one replaces it.
    left_out = {src / "mods" / m["id"] for m in drop} | {src / f for m in drop for f in m.get("files", [])} | {src / "layouts" / layout.name}
    going = {f.relative_to(src).as_posix(): f for f in src.rglob("*") if f.is_file() and not (left_out & {f, *f.parents})}
    try:
        changed, beside = edits(going, home)
        # The first install always makes its copy: --no-backup only skips a dated one within a batch.
        saved = None if no_backup and (home / "setup.json").exists() else backup(home)
        prev, before = read_setup(home) or {}, shipped_here(home)
        gone = {rel: was for rel, was in before.items() if rel not in going}
        layouts = {f"layouts/{layout.name}", *wearing(home, gone)}
        if saved and "undo" in prev:
            keep_linked(home, saved, {*going, *(prev.get("files") or {}), *layouts, f"{REMOVED_KEPT}/-", f"{MERGE.as_posix()}/-", "setup-signers"})
        signers = next_signers(home, prev)
    except (OSError, subprocess.SubprocessError) as e:
        sys.exit(msg("py.prepareFailed", error=reason(e)))
    migrate(home)
    sweep(home)
    # A leftover is harmless: one that can't be removed must not stop the update.
    for rel in RETIRED:
        try:
            remove(home / rel)
        except OSError as e:
            print(f"warning: {home / rel} not removed: {e}", file=sys.stderr)
    # Only an update keeps them: a first install over Herdr's own defaults brings the setup's.
    mine = {f: (home / f).read_bytes() for f in USER_FILES if (home / f).is_file()} if (home / "setup.json").exists() else {}
    once = {f: (home / f).read_bytes() for f in ONCE if (home / f).is_file()}
    mine.update({f: data for f, data in once.items() if not shipped_before(f, data)})
    tree = json.loads((src / "layouts" / layout.name).read_text(encoding="utf-8"))
    shipped = {rel: digest(f.read_bytes()) for rel, f in going.items() if mergeable(rel)}
    # What stays the person's goes into the copy itself: an update cut short never leaves the setup's version of a file
    # they changed.
    mine["keys.json"] = keys_for(src, mine.get("keys.json"), prev.get("version"))
    for f, data in {**changed, **mine}.items():
        (src / f).parent.mkdir(parents=True, exist_ok=True)
        (src / f).write_bytes(data)
        if f in changed and (home / f).is_file():
            no_wider(src / f, (home / f).stat().st_mode)
    out = {m["id"] for m in drop}
    back = [i for i in (f.parent.name for f in (home / REMOVED_KEPT).glob("*/config.json")) if i not in out and (src / "mods" / i).is_dir()]
    for i in back:  # a mod still in place, its removal cut short, has the good ones: the copy may be cut
        if not (src / "mods" / i / "config.json").exists() and not (home / "mods" / i / "config.json").exists():
            shutil.copy2(home / REMOVED_KEPT / i / "config.json", src / "mods" / i / "config.json")
    first = read_setup(home) is None
    replaced = [f for f in ("settings.json", "keys.json") if first and (home / f).is_file() and norm((home / f).read_bytes()) != norm((src / f).read_bytes())]
    progress(step="install", current=None)
    if not first:  # cut short from here on, what was copied is no change made here
        if saved and "undo" in prev:
            wrote = [rel for rel, f in going.items() if not (saved / rel).is_file() or (saved / rel).read_bytes() != f.read_bytes()]
            put = {rel: src / rel for rel in (*layouts, *(f"mods/{i}/config.json" for i in back), *wrote)}
            prev["undo"].update(copy=saved.name, files={rel: digest(f.read_bytes()) if f.is_file() else "" for rel, f in put.items()})
            if signers:
                prev["undo"]["files"]["setup-signers"] = digest(signers.encode())
        write_setup(home, {**prev, "next": {**prev.get("next", {}), **shipped}})
    try:
        for rel, ours in beside.items():
            aside = stamped(home / rel, "old")
            aside.parent.mkdir(parents=True, exist_ok=True)  # a renamed mod: its new folder
            write_atomic(aside, ours, like=home / rel if (home / rel).is_file() else None)
            print(msg("py.setAside", path=home / rel, aside=aside.name))
    except OSError as e:
        sys.exit(msg("py.prepareFailed", error=reason(e)))
    clear_way(home, going, {**(prev.get("files") or {}), **(fed(home) or {})})
    home.mkdir(parents=True, exist_ok=True)
    copy_into(src, home, copy_changed, lambda d, names: [n for n in names if Path(d) / n in left_out])
    if changed:
        print(msg("py.editsKept", n=len(changed)))
    plan = merge_plan(home)
    if plan.get("from") != VERSION or plan.get("to") == VERSION:  # a mod added meanwhile leaves those for another version
        remove(home / MERGE)
    for i in back:
        remove(home / REMOVED_KEPT / i)
    for m in drop:
        if had and m["id"] not in had["installed"]:  # a mod or a file of the person's own under that name
            continue
        keep_config(home, m["id"])
        remove(home / "mods" / m["id"])
        # data/ is the person's (and a helper there, like the calendar's, keeps what macOS allowed it): it stays.
        for f in m.get("files", []):
            if not f.startswith("data/"):
                remove(home / f)
    repaint(home, gone, tree)  # before the old one goes: cut short, no layout is left without its picture
    stale(home, shipped, before)
    blocks = put_layout(home, tree, drop, lambda mod: (src / "mods" / mod).is_dir(), already, first)
    for f in (home / "bin").glob("*"):
        mode = stat.S_IMODE(f.stat().st_mode)
        set_mode(f, 0o755 & (mode | 0o700 | (mode & 0o044) >> 2))  # one closed to others stays so
    if OS == "macos" and (home / "data/calendar/today").exists():
        (home / "data/calendar/today").chmod(0o755)
    skip = sorted(m["id"] for m in CATALOGUE["optional"] if m["id"] not in keep)
    known = sorted(known if known is not None else {m["id"] for m in CATALOGUE["optional"]})
    if accounts:
        accounts()
    prev = read_setup(home)
    # The agents and Claude Code accounts chosen in Herdr stay; a first install applies the agents found, Claude Code as the
    # main one when it is there. "welcomed" false: the chrome opens Volchan's Herd's welcome once, at the next Herdr launch,
    # however many times the installer runs before. Absent: an install from before the welcome, which never sees it.
    kept = {k: prev[k] for k in ("agents", "main_agent", "claude_accounts_off", "claude_added", "welcomed", "channel") if k in prev} if prev is not None else {**first_agents(), "welcomed": False}
    if prev is not None:
        kept.setdefault("welcomed", True)
        # The newest version left by going back, of the channel followed: --check tells it from any other one waiting.
        left = [v for v in (prev.get("left", VERSION), prev["version"]) if newer(v, VERSION)]
        if left:
            kept["left"] = max(left, key=lambda v: (follows(channel_of(prev), v), rank(v)))
    repo = origin_url()
    if signers:
        write_atomic(home / "setup-signers", signers)
    write_setup(home, {"source": str(REPO), **({"repo": repo} if repo else {}), "version": VERSION, "lang": LANG, "skip": skip, "known": known,
                       "never": sorted(set(never) - keep), "later": sorted(set(later) - keep), "agents_found": agents_found(), **kept,
                       "mods": sorted(keep), "blocks": sorted(blocks), "files": shipped})
    # The publisher's keys, kept from the first install on: later versions must be signed with one of them, or lead to theirs.
    if not (home / "setup-signers").exists():
        write_atomic(home / "setup-signers", (REPO / "setup" / "allowed_signers").read_bytes())
    return replaced


def put_layout(home, tree, drop, ships, already, first=False):
    """The setup's layout (tree) into home, without the blocks of the mods left out (drop): merged with the person's one, but
    on a first install. ships(mod): the setup has that mod. already: given(), read before the mods changed. Returns the blocks
    the setup gives now."""
    layout, left_out = home / "layouts" / f"{CATALOGUE['layout']}.json", {b for m in drop for b in m["blocks"]}
    blocks = block_ids(tree) - left_out
    if not first and layout.is_file():
        try:
            # ponytail: a block of a setup mod that the setup dropped goes, even one the person added; keep the last shipped layout if that bites
            tree = merge(json.loads(layout.read_bytes()), tree, lambda mod: (home / "mods" / mod).is_dir() and not ships(mod), already)
        except (ValueError, AttributeError, KeyError, TypeError):  # not JSON, or not a layout
            broken = layout.with_name(layout.name + ".broken")
            copy_closed(layout, broken)
            print(msg("py.layoutUnreadable", path=broken))
    write_changed(layout, (json.dumps(prune(tree, left_out), ensure_ascii=False, indent=2) + "\n").encode("utf-8"))
    return blocks


def origin_url():
    """The clone's public address (setup.json "repo"): Volchan's Herd gives it back in its git clone command when the clone
    is gone. An SSH remote is written as https; none (not a git clone): ""."""
    try:
        url = command(["git", "-C", str(REPO), "remote", "get-url", "origin"], 10, text=True).stdout.strip()
    except (OSError, subprocess.TimeoutExpired):
        return ""
    return re.sub(r"^git@([^:]+):", r"https://\1/", url)


def unlink(home, f):
    """Takes f away if it is there, and the folders it leaves empty under home."""
    with contextlib.suppress(FileNotFoundError, NotADirectoryError):
        f.unlink()
    for d in f.parents:
        if d == home or d.is_symlink() or d.is_dir() and any(d.iterdir()):
            break
        if d.is_dir():
            d.rmdir()


def shipped_here(home):
    """{path: digest} of the files the setup put in home: setup.json's "files" and what --dev copied; an install from before
    "files" falls back on its version's tag (home/ only)."""
    prev = read_setup(home)
    if prev is None or (home / ".publish-repo").exists():
        return {}
    before = prev.get("files") if isinstance(prev.get("files"), dict) else None
    if before is None:
        try:
            before = {rel: digest(data) for rel, data in tree_at(f"v{prev['version']}").items() if mergeable(rel)}
        except (subprocess.CalledProcessError, subprocess.TimeoutExpired, OSError, KeyError):
            return {}
    return {**before, **(fed(home) or {})}


def wearing(home, gone):
    """{path: layout} of the layouts whose wallpaper is one of gone, the files the setup no longer ships. All of layouts/: one the
    person duplicated from the setup's names its picture too."""
    out = {}
    for f in (home / "layouts").glob("*.json"):
        with contextlib.suppress(OSError, ValueError, KeyError, TypeError):  # not a layout, or a colour
            doc = json.loads(f.read_bytes())
            if doc["background"]["image"] in gone:
                out[f"layouts/{f.name}"] = doc
    return out


def repaint(home, gone, tree):
    """Those layouts get the wallpaper of the setup's layout (tree), their fit kept, unless theirs was changed here: stale()
    leaves it too. gone: {path: digest as shipped}. A picture of the person's own is never one of them, even when its file is
    missing."""
    for rel, doc in wearing(home, gone).items():
        was, image = doc["background"]["image"], tree["background"]["image"]
        if (home / image).is_file() and (not (home / was).is_file() or digest((home / was).read_bytes()) == gone[was]):
            doc["background"]["image"] = image
            write_atomic(home / rel, json.dumps(doc, ensure_ascii=False, indent=2) + "\n")


def stale(home, shipped, before):
    """Takes away the files the installed version shipped (before: shipped_here()) and this one doesn't, inside the setup's
    folders but data/, when they are still as shipped; one the person changed stays, and is listed. A mod left with only its
    settings (they go to REMOVED_KEPT) and what Herdr writes there (jsconfig.json, its types) goes whole: Herdr would load it.
    What can't be removed stays in shipped, for the next update."""
    before = recased(home, before, shipped)
    kept = []
    for rel, was in sorted(before.items()):
        rel = renamed(rel, RENAMED)
        f = home / rel
        if rel in shipped or "/" not in rel or rel.startswith("data/") or not mergeable(rel) or not f.is_file():
            continue
        if digest(f.read_bytes()) != was:
            kept.append(rel)
            continue
        try:
            unlink(home, f)
        except OSError as e:  # Windows: a running Herdr holds it
            shipped[rel] = was
            print(f"warning: {f} not removed: {e}", file=sys.stderr)
    for mod in {home / "mods" / rel.split("/")[1] for rel in before if rel.startswith("mods/")}:
        if mod.is_dir() and all(NOT_MERGED.search(f.as_posix()) or f.name == ".DS_Store" or f == mod / "config.json" for f in mod.rglob("*") if not f.is_dir()):
            try:
                keep_config(home, mod.name)
                remove(mod)
            except OSError as e:
                shipped[f"mods/{mod.name}/jsconfig.json"] = ""  # names the folder alone: files put there since are the person's
                print(f"warning: {mod} not removed: {e}", file=sys.stderr)
    if kept:
        print(msg("py.staleKept", n=len(kept), files=", ".join(kept)))


# What the setup's scripts and mods write in the account's state folder (Herdr's own files are in herdr-core, beside it).
STATE = ".local/state/herdr"
STATE_FILES = ("atimeus*.json*", "browsers.json", "browsers-detected.json", "capteurs-*", "claude-accounts.*", "open-urls*", "opened-artifacts",
               "tasks.json*", "temps-*", "timesheet-agent.json", "viewed")


def owner_only(folder, names=(), whole=False):
    """Takes the other accounts' rights off the files of folder that match names, and off the folder itself (whole). No link
    is followed, and what can't be changed stays as it is. Windows: the profile's rights already leave the others out."""
    if os.name == "nt":
        return

    def strip(fd, kind):
        mode = os.fstat(fd).st_mode
        if kind(mode) and mode & 0o077:
            os.fchmod(fd, mode & 0o700)

    def opened(path, step, **at):
        with contextlib.suppress(OSError):
            fd = os.open(path, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK, **at)
            try:
                step(fd)
            finally:
                os.close(fd)

    def inside(fd):
        for n in os.listdir(fd):
            if any(fnmatch.fnmatchcase(n, p) for p in names):
                opened(n, lambda f: strip(f, stat.S_ISREG), dir_fd=fd)
        if whole:
            strip(fd, stat.S_ISDIR)
    opened(folder, inside)


def private_files(home):
    """setup.json, the mods' settings, the copies of home and, for the account's own Herdr, the state folder: their owner's
    only. The state folder is made here, so that no mod makes it open to others."""
    owner_only(home, ["setup.json"])
    for mod in {f.split("/")[1] for f in read_setup(home).get("files", {}) if f.startswith("mods/")}:
        owner_only(home / "mods" / mod, ["config.json"])
    for mod in (home / REMOVED_KEPT).glob("*"):
        owner_only(mod, ["config.json"])
    owner_only(home / "data", ["calendar-day.json", Path(UNDONE).name])
    for mod in ("gh-project", "islands-spaces", "pull-requests", "timesheet"):  # lib/choices.js writes there
        owner_only(home / "data" / mod, ["config.json"], whole=True)
    with contextlib.suppress(OSError):
        for copied in first_backups(home) + dated(home, "backup") + dated(home, "removed"):
            owner_only(copied, whole=True)
    for copied in (home / "data").glob("changed-here.old-*"):  # keep_since()
        owner_only(copied, whole=True)
    if own_home(home):
        with contextlib.suppress(OSError):
            own_dir(Path.home() / STATE, parents=True, exist_ok=True)
        owner_only(Path.home() / STATE, STATE_FILES, whole=True)
        owner_only(Path.home() / f"{STATE}-pr", whole=True)  # bin/pr-status's cache


def read_setup(home):
    """setup.json, None where the setup isn't installed. One that can't be read stops: taken as none, the next install
    would pass for a first one and replace the person's settings."""
    for attempt in range(10):
        try:
            data = json.loads((home / "setup.json").read_text(encoding="utf-8"))
            data["version"]
            return data
        except FileNotFoundError:
            return None
        except PermissionError:  # Windows: another program holds it; try again
            if attempt == 9:
                sys.exit(msg("py.setupHeld", path=home / "setup.json"))
            time.sleep(0.1)
        except (OSError, ValueError, KeyError, TypeError):
            sys.exit(msg("py.setupUnreadable", path=home / "setup.json", home=home))


def write_setup(home, data):
    write_atomic(home / "setup.json", json.dumps(data, indent=2, ensure_ascii=False) + "\n", mode=0o600)


def set_agents(home, chosen, main, accounts=None):
    """Records the agents the person uses and applies what the setup adds for each (Claude Code only, for now).
    accounts: the Claude Code accounts (folders) checked in Volchan's Herd; the others are recorded as left out."""
    setup = read_setup(home)
    if setup is None:
        sys.exit(msg("py.notInstalled", home=home))
    unknown = [a for a in chosen if a not in AGENTS]
    if unknown or (main and main not in chosen):
        sys.exit(msg("py.unknownAgents", agents=", ".join(unknown or [main]), known=", ".join(AGENTS)))
    main = main or (chosen[0] if chosen else None)
    setup.update(agents=chosen, main_agent=main, agents_found=agents_found())
    if accounts is not None:
        checked = {Path(os.path.expanduser(a)) for a in accounts} | set(rule_dirs())
        setup["claude_accounts_off"] = [str(d) for d in claude_dirs(home) if d not in checked]
    write_setup(home, setup)
    if uses_claude(setup):
        claude_setup(home, (home / "mods" / "session-bar").is_dir())
    print(msg("py.agentsSet", agents=", ".join(chosen) or "-", main=main or "-"))


def first_agents():
    """The agents a first install applies: those found, Claude Code first. None found: nothing recorded (Claude Code
    keeps its bits, as before a choice)."""
    found = agents_found()
    return {"agents": found, "main_agent": "claude" if "claude" in found else found[0]} if found else {}


def uses_claude(setup):
    """Before a choice is made in Herdr, Claude Code gets its bits when it is there, as it always did."""
    return "claude" in setup.get("agents", ["claude"])


def font_dir():
    if OS == "macos":
        return Path.home() / "Library/Fonts"
    if OS == "windows":
        return Path(os.environ["LOCALAPPDATA"]) / "Microsoft/Windows/Fonts"
    return Path.home() / ".local/share/fonts"


def font_there():
    return any(font_dir().glob("JetBrainsMonoNerdFont-*.ttf"))


def install_font():
    target = font_dir()
    if font_there():
        return
    print(msg("py.font"))
    data = urllib.request.urlopen(FONT_URL, timeout=120).read()
    if hashlib.sha256(data).hexdigest() != FONT_SHA256:
        raise ValueError(msg("py.fontOther"))
    target.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(io.BytesIO(data)) as z:
        files = {target / Path(n).name: z.read(n) for n in z.namelist() if n.startswith("JetBrainsMonoNerdFont-") and n.endswith(".ttf")}
    try:
        for f, content in files.items():
            f.write_bytes(content)
        if OS == "windows":
            import winreg
            with winreg.OpenKey(winreg.HKEY_CURRENT_USER, r"Software\Microsoft\Windows NT\CurrentVersion\Fonts", 0, winreg.KEY_SET_VALUE) as key:
                for f in files:
                    winreg.SetValueEx(key, f"{f.stem} (TrueType)", 0, winreg.REG_SZ, str(f))
    except OSError:
        for f in files:  # one left there would pass for the whole font at the next run
            f.unlink(missing_ok=True)
        raise
    if OS == "linux" and shutil.which("fc-cache"):
        subprocess.run(["fc-cache", "-f", str(target)], capture_output=True)


def claude_bin():
    return shutil.which("claude") or shutil.which(str(Path.home() / ".local/bin/claude"))


# Claude Code's accounts: config folders, found the way the mods' claude-accounts.js finds them (keep both in step).
CLAUDE_PROFILES = (".zshrc", ".zprofile", ".zshenv", ".bashrc", ".bash_profile", ".profile", ".config/fish/config.fish",
                   ".config/powershell/Microsoft.PowerShell_profile.ps1", "Documents/PowerShell/Microsoft.PowerShell_profile.ps1",
                   "Documents/WindowsPowerShell/Microsoft.PowerShell_profile.ps1")
# CLAUDE_CONFIG_DIR=x (sh, env, programs.json), set -gx CLAUDE_CONFIG_DIR x (fish), $env:CLAUDE_CONFIG_DIR = 'x'
# (PowerShell); not $CLAUDE_CONFIG_DIR or ${CLAUDE_CONFIG_DIR...}, which read it.
CLAUDE_SETS = re.compile(r"""(?<![\w${])CLAUDE_CONFIG_DIR(?:[ \t]*=[ \t]*|[ \t]+)(?:"([^"\n]*)"|'([^'\n]*)'|([^\s"';|&)]+))""")


def expand_dir(raw, h):
    """A folder as a profile writes it, with the home put in; None when it can't be told (another variable, relative)."""
    d = re.sub(r"^~(?=$|[\\/])", lambda _: str(h), raw.strip())
    d = re.sub(r"\$\{HOME\}|\$HOME\b|\$env:(?:HOME|USERPROFILE)\b|%USERPROFILE%", lambda _: str(h), d, flags=re.I)
    return None if re.search(r"[$%`]", d) or not re.match(r"(/|[a-z]:[\\/]|\\\\)", d, re.I) else Path(d)


# Volchan's Herd › Claude accounts: the rules by folder of this machine ("" = ~/.claude), and the marked line that
# loads them in the shell profiles (taken out by --uninstall; the rules stay).
CLAUDE_RULES = f"{STATE}/claude-accounts.json"
CLAUDE_HOOK_MARK = "# herdr claude accounts"
CLAUDE_HOOK_FILES = (".zshenv", ".bashrc", ".bash_profile", ".bash_login", ".profile", "Documents/PowerShell/Microsoft.PowerShell_profile.ps1",
                     "Documents/WindowsPowerShell/Microsoft.PowerShell_profile.ps1")


def dirs_set(f, h):
    """The folders a shell profile or programs.json sets CLAUDE_CONFIG_DIR to. In JSON an argument CLAUDE_CONFIG_DIR=x is x
    whole, spaces included."""
    try:
        text = f.read_text(encoding="utf-8")
    except (OSError, ValueError):
        return []
    lines, whole = text.splitlines(), []
    if f.suffix == ".json":
        strings = lambda n: [n] if isinstance(n, str) else [s for x in (n.values() if isinstance(n, dict) else n if isinstance(n, list) else ()) for s in strings(x)]
        with contextlib.suppress(ValueError):
            args = strings(json.loads(text))
            whole = [s for s in args if s.startswith("CLAUDE_CONFIG_DIR=") and os.path.isdir(expand_dir(s.partition("=")[2], h) or "")]
            lines = [l for s in args if s not in whole for l in s.splitlines()]
    raw = [s.partition("=")[2] for s in whole]
    raw += [next(g for g in m.groups() if g is not None) for l in lines if not l.lstrip().startswith("#") for m in CLAUDE_SETS.finditer(l)]
    return [d for d in (expand_dir(r, h) for r in raw) if d and os.path.isdir(d)]


def rule_dirs():
    """The accounts the rules by folder use (the default one and each rule's), existing folders only."""
    h = Path.home()
    try:
        cfg = json.loads((h / CLAUDE_RULES).read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return []
    raw = [cfg.get("default", ""), *(r.get("dir", "") for r in cfg.get("rules", []) if isinstance(r, dict))]
    dirs = [Path(d) if d else h / ".claude" for d in raw if isinstance(d, str)]
    return [d for i, d in enumerate(dirs) if os.path.isdir(d) and d not in dirs[:i]]  # as in claude_dirs()


def unhook_rules():
    """Takes the marked line out of the shell profiles, the PowerShell ones the rules file names included ("profiles"); the
    other lines stay byte for byte, a file left empty that way goes. One that can't be written is said, and the rest goes on."""
    try:
        named = [Path(p) for p in json.loads((Path.home() / CLAUDE_RULES).read_text(encoding="utf-8"))["profiles"] if isinstance(p, str)]
    except (OSError, ValueError, KeyError, TypeError):
        named = []
    mark = CLAUDE_HOOK_MARK.encode()
    for f in [*(Path.home() / rel for rel in CLAUDE_HOOK_FILES), *named]:
        try:
            data = f.read_bytes()
        except (OSError, ValueError):
            continue
        if mark not in data:
            continue
        bom = codecs.BOM_UTF8 if data.startswith(codecs.BOM_UTF8) else b""
        rest = b"".join(l for l in data[len(bom):].splitlines(True) if mark not in l)
        try:
            if rest.strip() or f.is_symlink():
                write_atomic(f, bom + rest, seen=data)
            else:
                f.unlink()
        except OSError as e:
            print(msg("py.profileKept", path=f, mark=CLAUDE_HOOK_MARK, error=reason(e)))


def claude_on(home, dirs):
    """--claude-on: the setup's additions in these accounts (a rule now uses them), no longer left out."""
    setup = read_setup(home)
    if setup is None:
        sys.exit(msg("py.notInstalled", home=home))
    if not own_home(home):
        return print(msg("py.claudeElsewhere", home=home, own=herdr_home()))
    dirs = [Path(os.path.expanduser(d)) for d in dirs]
    setup["claude_accounts_off"] = [d for d in setup.get("claude_accounts_off", []) if Path(d) not in dirs]
    write_setup(home, setup)
    on = [d for d in dirs if d.is_dir() and claude_open_here(home, d)]
    if on and (home / "mods" / "session-bar").is_dir():
        install_claude_plugin(on)
    print(msg("py.claudeOn", dirs=", ".join(str(d) for d in on) or "-"))


def claude_dirs(home):
    """Claude Code's accounts here, ~/.claude first: each ~/.claude-* with its .claude.json, then each existing folder a
    shell profile or programs.json sets CLAUDE_CONFIG_DIR to (a hook by folder, an alias, an env ... claude agent), then
    those the rules by folder use."""
    h = Path.home()
    found = [h / ".claude", *sorted(p for p in h.glob(".claude-*") if os.path.isfile(p / ".claude.json"))]  # os.path: False for another user's folder
    for f in [*(h / p for p in CLAUDE_PROFILES), home / "programs.json"]:
        found += dirs_set(f, h)
    found += rule_dirs()
    return [d for i, d in enumerate(found) if d not in found[:i]]


def claude_env(d):
    """The environment that runs Claude Code under account d: the default one with CLAUDE_CONFIG_DIR unset (set to
    ~/.claude, it is another login on macOS)."""
    env = {k: v for k, v in os.environ.items() if k != "CLAUDE_CONFIG_DIR"}
    return env if d == Path.home() / ".claude" else {**env, "CLAUDE_CONFIG_DIR": str(d)}


def claude_off(home):
    return {Path(d) for d in (read_setup(home) or {}).get("claude_accounts_off", [])}


def claude_hooks(home):
    """The setup's additions in the files of each account not left out in Volchan's Herd. Returns those that claude's own plugin
    command may write."""
    off = claude_off(home)
    return [d for d in claude_dirs(home) if d not in off and claude_open_here(home, d)] if own_home(home) else []


def claude_setup(home, plugin, on=None):
    """What the setup adds to Claude Code, in each account not left out in Volchan's Herd; taken out of those left out. on: what
    claude_hooks() returned, when it has run."""
    if not own_home(home):
        return print(msg("py.claudeElsewhere", home=home, own=herdr_home()))
    if on is None:
        on = claude_hooks(home)
    if plugin:
        install_claude_plugin(on)
    off = claude_off(home)
    out = [d for d in claude_dirs(home) if d in off]
    if out:
        unclaude(home, out)


def install_claude_plugin(dirs):
    """session-bar's Claude Code half (it writes the meters the bar shows), from this repository's marketplace, in each
    account."""
    claude = claude_bin()
    if not claude:
        print(msg("py.noClaude"))
        return

    def add(d):
        run = lambda *a: command([claude, "plugin", *a], 300, text=True, env=claude_env(d))
        run("marketplace", "add", (REPO / "claude-plugins").as_posix())  # fails harmlessly when already added
        run("marketplace", "update", "herdr-setup")
        r = run("install", CLAUDE_PLUGIN)
        if r.returncode:  # already installed: bring it to this repository's version
            r = run("update", CLAUDE_PLUGIN)
        if r.returncode:
            print(msg("py.pluginFailed", error=((r.stderr or r.stdout).strip().splitlines() or [""])[-1]))

    for d in dirs:
        best_effort("py.pluginFailed", add, d)


# A Windows PC that runs an SSH server: a core started over SSH before logon locks the desktop Herdr out of its pipe.
# At logon the elevated task stops such a core and, when no core runs in the desktop session, runs the unelevated one,
# which starts it there (bin/herdr-core-guard.ps1 -Start): sessions can be resumed without opening Herdr first.
CORE_TASKS = ("Herdr core guard", "Herdr core start")
# What the elevated task runs, inline: nothing the user can write (no script or program of the home, no module or
# profile loaded, paths from the system folder). It stops each core ("serve") in session 0, where SSH runs, then runs the
# start task unless a core runs in another session; Herdr on another machine may start one again meanwhile: up to 3 tries.
CORE_GUARD_PS = (
    "$s=[Environment]::SystemDirectory;"
    "$f={@(([wmisearcher]\"SELECT ProcessId,SessionId,CommandLine FROM Win32_Process WHERE Name='herdr-core.exe' OR Name='hc.exe'\").Get()"
    "|?{\"$($_.CommandLine)\" -match '\\sserve(\\s|$)'})};"
    "for($i=0;$i -lt 3;$i++){foreach($p in @(&$f|?{$_.SessionId -eq 0})){try{[Diagnostics.Process]::GetProcessById([int]$p.ProcessId).Kill()}catch{}};"
    "if(@(&$f|?{$_.SessionId -ne 0}).Count){break};"
    f"&\"$s\\schtasks.exe\" /run /tn '{CORE_TASKS[1]}'|Out-Null;"
    "for($j=0;$j -lt 40 -and -not @(&$f|?{$_.SessionId -ne 0}).Count;$j++){[Threading.Thread]::Sleep(500)}}")


def enc(script):
    return base64.b64encode(script.encode("utf-16-le")).decode()


def powershell(script, elevated=False):
    """True when the script succeeded. elevated: through one UAC prompt, unless this process already is."""
    if elevated and not __import__("ctypes").windll.shell32.IsUserAnAdmin():
        script = ("try { exit (Start-Process powershell -Verb RunAs -Wait -PassThru -WindowStyle Hidden -ArgumentList "
                  f"'-NoProfile','-EncodedCommand','{enc(script)}').ExitCode }} catch {{ exit 1 }}")
    return subprocess.run(["powershell", "-NoProfile", "-NonInteractive", "-EncodedCommand", enc(script)], capture_output=True).returncode == 0


def shq(s):
    return '"' + re.sub(r'(["$`\\])', r"\\\1", str(s)) + '"'


def psq(s):
    """A PowerShell single-quoted string: the curly quotes PowerShell also ends one on are doubled too."""
    return "'" + re.sub("['\u2018-\u201b]", r"\g<0>\g<0>", str(s)) + "'"


def core_tasks_ps(guard, user):
    task = lambda name, level, arg, trigger="": (
        f"Register-ScheduledTask {psq(name)} -Force -Settings $s{trigger} -Principal (New-ScheduledTaskPrincipal -UserId $u "
        f"-LogonType Interactive -RunLevel {level}) -Action (New-ScheduledTaskAction -Execute $h -Argument ($ps + {psq(arg)})) | Out-Null")
    return "\n".join([
        "$ErrorActionPreference = 'Stop'", f"$u = {psq(user)}",
        "$h = Join-Path ([Environment]::SystemDirectory) 'conhost.exe'",
        "$ps = '--headless \"' + (Join-Path ([Environment]::SystemDirectory) 'WindowsPowerShell\\v1.0\\powershell.exe') + '\" -NoProfile -NonInteractive -WindowStyle Hidden '",
        "$s = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit 0",
        task(CORE_TASKS[0], "Highest", f"-EncodedCommand {enc(CORE_GUARD_PS)}", " -Trigger (New-ScheduledTaskTrigger -AtLogOn -User $u)"),
        task(CORE_TASKS[1], "Limited", f'-ExecutionPolicy Bypass -File "{guard}" -Start')])


def core_guard(home):
    guard = home / "bin" / "herdr-core-guard.ps1"
    if OS != "windows" or not guard.exists() or not own_home(home) or subprocess.run(["sc", "query", "sshd"], capture_output=True).returncode:
        return
    # Tasks from before the elevated part ran inline are replaced (one UAC prompt).
    there = "; ".join(f'if (-not "$((Get-ScheduledTask {psq(t)} -ErrorAction SilentlyContinue).Actions.Arguments)".Contains({psq(arg)})) {{ exit 1 }}'
                      for t, arg in zip(CORE_TASKS, (enc(CORE_GUARD_PS), f'"{guard}" -Start')))
    if powershell(there):
        return
    print(msg("py.coreGuard"))
    if not powershell(core_tasks_ps(guard, os.environ["USERNAME"]), elevated=True):
        print(msg("py.coreGuardRefused", guard=guard))


def uncore_guard():
    names = ",".join(map(psq, CORE_TASKS))
    if OS == "windows" and powershell(f"if (-not (Get-ScheduledTask {names} -ErrorAction SilentlyContinue)) {{ exit 1 }}") \
            and not powershell(f"Unregister-ScheduledTask {names} -Confirm:$false -ErrorAction Stop", elevated=True):
        print(msg("py.coreGuardKept"))

# Pages opened by Claude Code on this machine (artifacts, Plannotator's review) open where the person looks: on the
# machine whose Herdr app shows the terminal (bin/herdr-open-url decides, the port-forward mod there opens them), in the
# browser Volchan's Herd › Browsers chose for their folder. BROWSER too (gh, Python's webbrowser), on macOS and Linux:
# Windows programs can't run a script as a browser command.
OPEN_HOOK_MATCHER = "Artifact|mcp__.*artifacts.*__(publish_version|publish_files|edit_version|create_from_type)"
# A permission request of Claude Code waits in bin/herdr-ask, for Herdr's window to answer it; the terminal keeps its question. A
# version from before, put back, doesn't know this hook: the command does nothing once the script is gone, nor without node.
# It leaves the agent's folder first: a relative folder of PATH, or a version manager's file there, would choose the node that runs.
# Windows: its shell, its sockets and their rights differ, and nothing was tried there. This list is all that holds it back here.
ASK_SYSTEMS = ("macos", "linux")
ASK_S = 6 * 3600  # Claude Code stops the hook then, and the terminal keeps the question
# What tells the setup's commands, older names included.
CLAUDE_COMMANDS = ("herdr-open-artifact", "herdr-open-url", '/bin/herdr-ask"')
CLAUDE_EVENTS = ("PostToolUse", "PermissionRequest")  # of Claude Code's hooks, those the setup adds to
# Each Plannotator review takes a free port (PLANNOTATOR_PORT=0: unset, its remote mode falls back to 19432), so agents
# read it from the review's session file. Any line naming that folder or PLANNOTATOR_PORT counts as already there.
PLANNOTATOR_RULE = "- Never pick or assume a Plannotator port: read the review's URL (`url`) in `~/.plannotator/sessions/<pid>.json`."


def plannotator_here():
    return bool(shutil.which("plannotator") or shutil.which(str(Path.home() / ".local/bin/plannotator")))


def claude_rule(home, account, add):
    """The Plannotator line in the account's CLAUDE.md: added once (and recorded), taken out only as written (after
    a blank line or first: in a list of the person's it is theirs), the other lines byte for byte; a file left empty that way goes."""
    f, rule = account / "CLAUDE.md", PLANNOTATOR_RULE.encode()
    seen = file_bytes(f)
    data = seen or b""
    if add:
        data.decode("utf-8")  # another encoding: stops here, a line in UTF-8 would spoil the file
        if b"~/.plannotator/sessions" not in data and b"PLANNOTATOR_PORT" not in data:
            nl = b"\r\n" if b"\r\n" in data or (not data and os.name == "nt") else b"\n"
            unchanged(f, seen)
            added = claude_added(home)
            write_setup(home, {**read_setup(home), "claude_added": {**added, str(account): {**added[str(account)], "rule": True}}})
            write_atomic(f, (data + (b"" if data.endswith(b"\n") else nl) + nl if data.strip() else b"") + rule + nl, seen=seen)
        return
    rest = re.sub(rb"(?m)(?:\A|^\r?\n)" + re.escape(rule) + rb"\r?(?:\n|\Z)", b"", data)
    if rest != data and (rest.strip() or f.is_symlink()):
        write_atomic(f, rest, seen=seen)
    elif rest != data:
        unchanged(f, seen)
        f.unlink()


CLAUDE_BACKUP = "settings.json.bak-herdr-open"
CLAUDE_PLUGIN = "session-bar@herdr-setup"


def claude_settings(raw):
    """What an account's settings.json holds ({} without one: None); raises when it isn't Claude Code's settings."""
    data = json.loads(raw.decode("utf-8")) if raw is not None else {}
    hooks = data.get("hooks", {}) if isinstance(data, dict) else None
    if not isinstance(hooks, dict) or not all(isinstance(hooks.get(e, []), list) for e in CLAUDE_EVENTS) or not isinstance(data.get("env", {}), dict):
        raise ValueError(msg("py.notSettings"))
    return data


def open_env(home):
    """What the setup sets in an account's "env"."""
    script = home / "bin" / "herdr-open-url"
    return {"CLAUDE_CODE_ARTIFACT_AUTO_OPEN": "0", "PLANNOTATOR_PORT": "0",
            **({"PLANNOTATOR_BROWSER": f"{script}.vbs"} if os.name == "nt" else {"PLANNOTATOR_BROWSER": str(script), "BROWSER": str(script)})}


def opens_here(home):
    """Tells the setup's commands (its older names, wherever they point) from the person's; for a folder that isn't
    Herdr's, only those pointing into it."""
    own = own_home(home)
    return lambda v: any(w in str(v) for w in CLAUDE_COMMANDS) and (own or f"{home / 'bin'}{os.sep}" in str(v))


def drop_hooks(data, ours):
    """Takes the setup's commands out of Claude Code's hooks, not those the person put beside them. True when there were some."""
    found = False
    for event in CLAUDE_EVENTS:
        groups, kept = data.get("hooks", {}).get(event, []), []
        for e in groups:
            hooks = e.get("hooks") if isinstance(e, dict) else None
            rest = [h for h in hooks if not (isinstance(h, dict) and ours(h.get("command")))] if isinstance(hooks, list) else hooks
            if rest != hooks:
                found = True
                if not rest:
                    continue
                e["hooks"] = rest
            kept.append(e)
        groups[:] = kept
    return found


def theirs(home, data):
    """Takes the setup's commands out of data. Returns whether the setup was there, and the person's own values of what it
    sets in "env"."""
    ours, new, env = opens_here(home), open_env(home), data.get("env", {})
    there = drop_hooks(data, ours) or ours(env.get("PLANNOTATOR_BROWSER")) or own_home(home) and CLAUDE_PLUGIN in str(data.get("enabledPlugins"))
    return there, {k: env[k] for k in (*new, "PLANNOTATOR_REMOTE") if k in env and not (there and (env[k] == new.get(k) or ours(env[k])))}


# setup.json's "claude_added": for each account the setup went into, "env" (the values it replaced), "had" (settings.json and
# which of CLAUDE_PARTS were there before it), "bak" (it made CLAUDE_BACKUP) and "rule" (it put the line in CLAUDE.md).
CLAUDE_PARTS = ("env", "hooks", "enabledPlugins", "extraKnownMarketplaces")  # the last two: claude's own plugin command


def claude_added(home):
    """{} when setup.json can't be read: an uninstall goes on without. An account's record that isn't one is left out."""
    try:
        added = json.loads((home / "setup.json").read_text(encoding="utf-8"))["claude_added"].items()
    except (OSError, ValueError, KeyError, TypeError, AttributeError):
        return {}
    out = {}
    for d, r in added:
        with contextlib.suppress(ValueError, KeyError, TypeError, AttributeError):
            out[d] = {"env": dict(r["env"]), "had": list(r["had"]), "bak": bool(r["bak"]), "rule": bool(r.get("rule", True))}
    return out


def claude_record(data, file, env, bak, rule):
    had = [k for k in CLAUDE_PARTS if k in data] + [e for e in CLAUDE_EVENTS if e in data.get("hooks", {})] + ["settings.json"] * file
    return {"env": env, "had": had, "bak": bak, "rule": rule}


def claude_copy(account):
    """What the copy made before the setup holds; None without one that can be read."""
    try:
        raw = file_bytes(account / CLAUDE_BACKUP)
        return None if raw is None else claude_settings(raw)
    except (OSError, ValueError):
        return None


def older_record(home, account):
    """An account from before "claude_added": the copy made then tells what it had (no copy, or one made by a later update, with
    the setup in it: no settings.json; one that can't be read stays)."""
    old = claude_copy(account)
    if old is None:
        return claude_record({}, (account / CLAUDE_BACKUP).exists(), {}, False, True)
    late, env = theirs(home, old)
    return claude_record({} if late else old, not late, env, True, True)


def open_settings(home, account):
    """The setup's additions in settings.json (without Node.js, only the record of what the session-bar plugin finds)."""
    node, settings, script, ask = shutil.which("node"), account / "settings.json", home / "bin" / "herdr-open-url", shq(home / "bin" / "herdr-ask")
    raw, added, real = file_bytes(settings), claude_added(home), os.path.realpath
    data = claude_settings(raw)
    was = copy.deepcopy(data)
    # Two accounts may share a file by a link: what it had is known from the first one.
    known = lambda name: [r for d, r in added.items() if real(Path(d, name)) == real(account / name)]
    record, rule = next(iter(known("settings.json")), None), any(r["rule"] for r in known("CLAUDE.md"))
    there, env = theirs(home, data)
    if not there:
        record = claude_record(was, raw is not None, {}, bool(record and record["bak"]), rule)
    record = {**record, "rule": rule} if record else older_record(home, account)
    if node:
        data.setdefault("env", {}).pop("PLANNOTATOR_REMOTE", None)
        data["env"].update(open_env(home))
        data.setdefault("hooks", {}).setdefault("PostToolUse", []).append({"matcher": OPEN_HOOK_MATCHER, "hooks": [
            {"type": "command", "command": f'"{node}" "{script}" --hook' if os.name == "nt" else f"{shq(script)} --hook", "timeout": 5}]})
        if OS in ASK_SYSTEMS:
            data["hooks"].setdefault("PermissionRequest", []).append({"matcher": "", "hooks": [
                {"type": "command", "command": f"if [ -x {ask} ] && cd / && command -v node >/dev/null; then exec {ask} --hook; fi", "timeout": ASK_S}]})
    else:
        data = was
    copied = data != was and raw is not None and not (account / CLAUDE_BACKUP).exists()
    record = {**record, "env": {**record["env"], **env}, "bak": record["bak"] or copied}
    if data != was:
        unchanged(settings, raw)
    # Kept before the account is written: an uninstall finds it again, even when no profile names it any more.
    if added.get(str(account)) != record:
        write_setup(home, {**read_setup(home), "claude_added": {**added, str(account): record}})
    if copied:
        write_atomic(account / CLAUDE_BACKUP, raw, like=settings)  # "env" may hold a key
    if data != was:
        write_atomic(settings, json.dumps(data, indent=2, ensure_ascii=False) + "\n", seen=raw)


def claude_open_here(home, account):
    """The setup's additions in this account. A file that can't be read or written is said, and left as it is; False when
    it is settings.json (claude's own plugin command would write it)."""
    if not os.path.isdir(account):  # as in claude_dirs()
        return True
    f = account / "settings.json"
    try:
        retried(open_settings, home, account)
        f = account / "CLAUDE.md"
        if shutil.which("node") and plannotator_here():
            retried(claude_rule, home, account, True)
    except Exception as e:  # whatever it is, the other accounts go on
        print(msg("py.settingsLeft", path=f, error=reason(e)))
        return f.name == "CLAUDE.md"
    return True


# In <home>.removed-<date>: the paths that uninstall couldn't take away or put back, for the next --uninstall.
LEFT = "uninstall-left.json"
# Among them while Herdr wasn't asked to restart on the layout from before: no file has that name.
RESTART = ".restart"


def is_link(p):
    """A symbolic link, or a Windows junction (os.path.isjunction() is Python 3.12's)."""
    return os.path.islink(p) or os.path.lexists(p) and getattr(os.lstat(p), "st_reparse_tag", 0) == 0xA0000003


def same_entry(a, b):
    """Two files with the same content, or two links to the same place."""
    if is_link(a) or is_link(b):
        return is_link(a) and is_link(b) and os.readlink(a) == os.readlink(b)
    return os.path.isfile(a) and os.path.isfile(b) and filecmp.cmp(a, b, shallow=False)


def move_aside(src, dst):
    """Moves src to dst, piece by piece when it can't go whole (Windows: a program holds a file in it, or works there).
    Nothing in dst is written over. Returns what stays: [(its path, why, whether its place can be written over: dst has it all
    the same, and it is no link, which would be followed)]."""
    copied = link = False
    try:
        if not os.path.lexists(src):
            return []
        link = is_link(src)
        folder, same = not link and src.is_dir(), same_entry(src, dst)
        if os.path.lexists(dst) and not same and not (folder and not is_link(dst) and dst.is_dir()):
            dst = stamped(dst, "old")
        if not os.path.lexists(dst):
            with contextlib.suppress(OSError):  # its pieces tell why
                os.rename(src, dst)
                return []
        if folder:
            entries = list(src.iterdir())
            own_dir(dst, stat.S_IMODE(src.stat().st_mode) | 0o700, exist_ok=True)
            copied = True
            stays = [left for p in entries for left in move_aside(p, dst / p.name)]
            if not stays:
                os.rmdir(src)
            return stays
        if not same and src.is_symlink():
            shutil.copy2(src, dst, follow_symlinks=False)
        elif not same:
            copy_closed(str(src), str(dst))
        copied = True
        if OS == "windows" and not link:
            src.chmod(stat.S_IWRITE)  # Windows doesn't delete a read-only file
        os.unlink(src)
        return []
    except OSError as e:
        return [(src, e.strerror or plain(e), copied and not link)]


def unfinished(home):
    """What the last uninstall left to do: (its <home>.removed-<date>, the paths in home, and RESTART). None when
    it ended well, when the setup is installed (that uninstall starts from the beginning), or when a path leads out of home."""
    with contextlib.suppress(OSError, ValueError, IndexError, TypeError):
        if not (home / "setup.json").exists():
            removed = dated(home, "removed")[-1]
            only = [Path(rel) for rel in json.loads((removed / LEFT).read_text(encoding="utf-8"))]
            if not any(rel.anchor or ".." in rel.parts for rel in only):
                return removed, [rel for rel in only if not {*rel.parents} & {*only}]  # a folder goes with what it holds


def note_left(removed, rels):
    """Lists in removed what the next uninstall has to do: nothing, no list."""
    if rels:
        write_atomic(removed / LEFT, json.dumps(sorted(rels), indent=2) + "\n", mode=0o600)
    else:
        (removed / LEFT).unlink(missing_ok=True)


def herdr_app(home, *args, timeout=10):
    """What the Herdr that runs on home answers to herdr-app, and no other one."""
    return subprocess.run([shutil.which("herdr-app") or "herdr-app", *args], env={**os.environ, "HERDR_APP_HOME": str(home.absolute())},
                          capture_output=True, check=True, timeout=timeout).stdout


def show_layout(home, name):
    with contextlib.suppress(subprocess.CalledProcessError):  # a layout that is gone: Herdr stays on main
        herdr_app(home, "do", "layout.switch", json.dumps({"name": name}))


def layout_back(home, first, removed):
    """Shows the layout from before the setup. A Herdr that couldn't leave the setup's before (uninstall()) wrote its files again
    once they were moved, and at its restart comes back on it, without its mods: it leaves it, then they go to removed."""
    before, shown = "main", json.loads(herdr_app(home, "status")).get("layout")
    ours = {Path(f).stem for f in (read_setup(removed) or {}).get("files", {}) if f.startswith("layouts/")}  # Herdr quit since: on main
    with contextlib.suppress(OSError, ValueError, AttributeError, TypeError):  # none before: Herdr's own
        before = json.loads((first / "shared.json").read_text(encoding="utf-8")).get("layout") or before
    files = lambda name: (Path("layouts") / f"{name}.json", Path("layouts/.state") / f"{name}.json")

    def put_back(name):
        for rel in files(name):
            theirs = first / rel if first and (first / rel).is_file() else None
            if (home / rel).is_file() and not (theirs and same_entry(home / rel, theirs)):
                own_dir(removed / rel.parent, parents=True, exist_ok=True)
                if not move_aside(home / rel, removed / rel) and theirs:
                    copy_closed(str(theirs), str(home / rel))
    show_layout(home, "main")
    for name in {shown, *ours} - {None, "main"}:
        put_back(name)
    if first and any(os.path.lexists(removed / rel) and not same_entry(removed / rel, first / rel) for rel in files("main")):
        # Herdr has main as it was under the setup in memory, and would save it over the person's: it leaves it too.
        show_layout(home, "terminals" if before == "main" else before)
        put_back("main")
    show_layout(home, before)


def herdr_back(home):
    """Waits until Herdr is back from its restart, then shows this terminal: the view put back doesn't know its tab."""
    began, gone, back = time.monotonic(), False, None
    while True:
        time.sleep(0.1)
        now = time.monotonic()
        try:
            herdr_app(home, "status")
            if gone or now - began > 10:  # not seen away: it was quick
                back = back or now
                if os.environ.get("HC_TERMINAL_ID"):
                    herdr_app(home, "do", "pane.focus", json.dumps({"terminal": os.environ["HC_TERMINAL_ID"]}))
                break
        except (OSError, subprocess.SubprocessError):
            gone = True
        if back and now - back > 5:  # it restarted, only its tab can't be shown
            break
        if now - began > 60:
            raise subprocess.TimeoutExpired("herdr-app", 60)
    print("\n" + msg("py.restarted"))


def set_aside(home, first, last=None, leave=lambda: None):
    """Moves the current config aside whole (<home>.removed-<date>, nothing deleted) and copies the first backup back;
    without one (deleted), home stays empty and Herdr starts from its own settings. Herdr runs meanwhile: its socket stays.
    last, from unfinished(): only these paths. Returns that folder, and what couldn't be done: [(its copy to put back, None for
    what is only to take away, its place, why)]. LEFT keeps RESTART until uninstall() takes it away. leave: run before the config
    moves, once it can be run again."""
    removed, only = last or (stamped(home, "removed"), [Path()])
    own_dir(removed, exist_ok=True)  # the mods' settings go there
    whole = Path() in only
    pending = {RESTART} if whole or Path(RESTART) in only else set()
    if whole:
        try:
            note_left(removed, ["."])  # cut short, it is run again from there: setup.json goes first
        except OSError:  # a full disk: it could not be run again, so nothing moves
            with contextlib.suppress(OSError):
                removed.rmdir()
            raise
        leave()
        for old in dated(home, "removed"):
            if old != removed:  # an older uninstall's: the setup was installed since
                with contextlib.suppress(OSError):
                    (old / LEFT).unlink()
        only = sorted((Path(p.name) for p in (home.iterdir() if home.is_dir() else ()) if p.suffix != ".sock"), key=lambda p: p.name != "setup.json")
    had, at = lambda rel: bool(first) and os.path.lexists(first / rel), lambda p: Path(p).relative_to(home)

    def aside(rel):
        """The place of rel in removed. A link there, or a file, is gone round: what a link leads to is the person's."""
        folder = removed
        for name in rel.parts[:-1]:
            folder /= name
            while is_link(folder) or os.path.lexists(folder) and not folder.is_dir():
                folder = folder.with_name(f"{folder.name}.old")
        own_dir(folder, parents=True, exist_ok=True)
        return folder / rel.name
    stays = []
    for rel in only:
        if any(is_link(home / folder) for folder in list(rel.parents)[:-1]):  # made since: what it leads to is the person's
            stays.append((home / rel, os.strerror(errno.ENOTDIR), False))
            continue
        stays += move_aside(home / rel, aside(rel))
        for folder in list(rel.parents)[:-1]:  # those kept until now for what they held
            with contextlib.suppress(OSError):
                if had(folder) or any((home / folder).iterdir()):
                    break
                stays += move_aside(home / folder, aside(folder))
    stays = list(dict.fromkeys(stays))  # a folder is met again for each path it held
    alone = {at(p) for p, _, free in stays if not free}
    left = [(str(first / at(p)) if had(at(p)) else None, str(p), why) for p, why, free in stays if not (free and had(at(p)))]

    def skipped(folder, names):
        rels = {n: Path(folder, n).relative_to(first) for n in names}
        wanted = lambda rel: whole or any(rel == o or rel in o.parents or o in rel.parents for o in only)
        return [n for n, rel in rels.items() if n.endswith(".sock") or rel in alone or not wanted(rel)]
    try:
        if first:
            copy_into(first, home, ignore=skipped, symlinks=True)
    except shutil.Error as e:
        left += e.args[0]
    except OSError as e:  # the backup itself can't be read
        left.append((str(first), str(home), plain(e)))
    with contextlib.suppress(OSError):  # a full disk: what is left is still named
        note_left(removed, {at(p).as_posix() for _, p, _ in left} | pending)
    return removed, left


def uninstall_again(home, restart):
    """The command that finishes an uninstall, in the language of this one: setup.json, which held it, may be gone."""
    return f'{"python" if os.name == "nt" else "python3"} "{REPO / "setup" / "configure.py"}" --uninstall {"--restart " if restart else ""}--home "{home.absolute()}" --lang {LANG}'


def unadd(home):
    """What the setup added outside home taken out."""
    unclaude(home)
    if own_home(home):
        unhook_rules()
        uncore_guard()
    else:
        print(msg("py.claudeElsewhere", home=home, own=herdr_home()))


def ticked(key, step, *args):
    """Runs a step of an uninstall in a tab, its line ticked once done. What the step says instead (what it left) takes the line's place."""
    line, told = msg(key), io.StringIO()
    print(f"… {line}", end="", flush=True)
    try:
        with contextlib.redirect_stdout(told):
            done = step(*args)
    finally:
        print(f"\r{' ' * (len(line) + 2)}\r{told.getvalue()}", end="")
    if not told.getvalue():
        print(f"✓ {line}")
    return done


def uninstall(home, restart=False, tab=False):
    """What the setup added to Claude Code taken out, then back to the config from before the setup (set_aside): last, as
    without setup.json an uninstall run again does that part alone. What couldn't be taken away or put back is named, with exit
    code 1, once the rest is done, for the next --uninstall. tab: see in_tab()."""
    first, last = next((b for b in first_backups(home) if b.is_dir()), None), unfinished(home)
    go = ticked if tab else lambda key, step, *args: step(*args)
    if not last:
        go("py.tabClaude", unadd, home)
    closed = False

    def leave():
        """Herdr on its own layout: the setup's, without its mods and settings, can't be read."""
        nonlocal closed
        if restart:
            try:
                herdr_app(home, "do", "layout.switch", json.dumps({"name": "main"}))
            except subprocess.TimeoutExpired:  # it runs, and doesn't answer
                pass
            except (OSError, subprocess.SubprocessError):  # nothing in its memory: it opens on the layout from before
                closed = True

    def put_back():
        removed, left = set_aside(home, first, last, leave)
        if left:
            lines = [msg("py.notBack" if copied else "py.notAway", file=f, copy=copied, error=why) for copied, f, why in left]
            print(("\n" if tab and not last else "") + msg("py.uninstalledPartlyTab" if tab else "py.uninstalledPartly", n=len(left), files="\n".join(lines), command=uninstall_again(home, restart), path=removed))
        return removed, left
    try:
        removed, left = go("py.tabMoved" if first else "py.tabAside", put_back)
    except OSError as e:
        if tab:
            raise
        sys.exit(stopped(home, e))
    if not left:
        print(("\n" if tab else "") + (msg("py.uninstalled", path=removed) if first else msg("py.resetDefaults", path=removed)))

    def settled():
        with contextlib.suppress(OSError):  # RESTART stays: the next uninstall restarts Herdr once more
            note_left(removed, {Path(p).relative_to(home).as_posix() for _, p, _ in left})

    def restarted():
        if closed:
            settled()
        if not last or {Path(), Path(RESTART)} & {*last[1]}:  # not done since the config was put back whole, its layout too
            layout_back(home, first, removed)
        herdr_app(home, "do", "app.restart", timeout=30)
        settled()
        if tab:
            herdr_back(home)
    if restart:
        best_effort("py.restartFailed", restarted)
        if not left and unfinished(home):  # Herdr wasn't asked
            print(("\n" if tab else "") + msg("py.stoppedAgain" if tab else "py.restartLater", command=uninstall_again(home, restart)))
            left = tab
    else:
        settled()
    if left:
        sys.exit(1)


def stopped(home, e):
    """What an uninstall cut short says: why, and where the config is."""
    part, why = unfinished(home), "Ctrl+C" if isinstance(e, KeyboardInterrupt) else re.sub(r"^\[\w+ \d+\] ", "", reason(e))
    return f"{msg('py.uninstallStopped', error=why)}\n{msg('py.stoppedPart', path=part[0]) if part else msg('py.stoppedWhole')}"


def uninstalled(home):
    return not unfinished(home) and not (home / "setup.json").exists()


def attempt(argv, home):
    """One uninstall in a tab, however it ends said there. Returns whether something is left to do."""
    print(f"{msg('py.tabTitle')}\n")
    try:
        main(argv)
        return False
    except SystemExit as e:  # refused, nothing was changed; or 1, what is left was named
        if isinstance(e.code, str):
            print(e.code)
        return e.code not in (None, 0)
    except (Exception, KeyboardInterrupt) as e:
        if uninstalled(home):
            return False  # stopped once all was done
        print(stopped(home, e) + "\n\n" + msg("py.stoppedFull" if getattr(e, "errno", None) == errno.ENOSPC else "py.stoppedAgain", command=uninstall_again(home, "--restart" in argv)))
        return True


def forget_typed():
    """What was typed before the question: an Enter would close the tab before its result is read."""
    try:
        import termios
        with contextlib.suppress(termios.error, OSError, ValueError):  # not a terminal
            termios.tcflush(sys.stdin, termios.TCIFLUSH)
    except ImportError:
        import msvcrt
        while msvcrt.kbhit():
            msvcrt.getwch()


def in_tab(argv):
    """An uninstall in a terminal tab of Herdr, which outlives the mod that opened it and Herdr's restart. Enter tries again
    while something is left, else closes the tab; Ctrl+C stops what runs, then closes it: the next uninstall finishes."""
    home, left = home_of(argv), True
    os.environ["HERDR_APP_HOME"] = str(home.absolute())  # a terminal isn't told: this Herdr's own folder
    set_lang(argv, home)

    def close():
        signal.signal(signal.SIGINT, signal.SIG_IGN)
        if os.environ.get("HC_TERMINAL_ID"):
            with contextlib.suppress(OSError, subprocess.SubprocessError):  # the tab stays, with a shell
                # No pipe: on Windows, one that a child of hc holds is waited for without end, past the timeout.
                subprocess.run([shutil.which("hc") or "hc", "kill", os.environ["HC_TERMINAL_ID"]], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=10)
    try:
        with contextlib.suppress(EOFError):
            while left:
                left = attempt(argv, home)
                print("\n" + msg("py.tabAgain" if left else "py.tabClose"), flush=True)
                forget_typed()
                input()
        close()
    except KeyboardInterrupt:  # on Windows it can come a moment after the EOFError that the same key gave
        close()


def unclaude_settings(home, account, record):
    """Takes the setup's additions out of settings.json: the values they replaced come back, what the person changed since
    stays, an object the setup made goes once empty, and so does the copy it made. Back to what the copy holds, it is
    the copy's own text. Returns whether the line in CLAUDE.md is the setup's too."""
    settings, bak, ours = account / "settings.json", account / CLAUDE_BACKUP, opens_here(home)
    raw = file_bytes(settings)
    data = claude_settings(raw)
    was, env = copy.deepcopy(data), data.get("env", {})
    if not theirs(home, data)[0] and record is None:
        return False
    record = record or older_record(home, account)
    for k, v in open_env(home).items():
        if k in env and (env[k] == v or ours(env[k])):
            if k in record["env"]:
                env[k] = record["env"][k]
            else:
                del env[k]
    if "PLANNOTATOR_REMOTE" in record["env"]:
        env.setdefault("PLANNOTATOR_REMOTE", record["env"]["PLANNOTATOR_REMOTE"])
    for parent, k in (*((data.get("hooks", {}), e) for e in CLAUDE_EVENTS), *((data, k) for k in CLAUDE_PARTS)):
        if k not in record["had"] and not parent.get(k, True):
            del parent[k]
    if not data and "settings.json" not in record["had"] and not settings.is_symlink():
        unchanged(settings, raw)
        settings.unlink(missing_ok=True)
    elif data != was:
        text = bak.read_bytes() if record["bak"] and claude_copy(account) == data else json.dumps(data, indent=2, ensure_ascii=False) + "\n"
        write_atomic(settings, text, seen=raw)
    if record["bak"] and own_home(home):
        bak.unlink(missing_ok=True)
    return record["rule"]


def unclaude(home, dirs=None):
    """Takes what claude_open_here added out of each account (by default those found and those it went into), and the
    session-bar plugin (first: claude's command leaves empty objects). For a folder that isn't Herdr's, only the settings
    that point into it."""
    claude, own, added = claude_bin(), own_home(home), claude_added(home)
    if dirs is None:
        found = claude_dirs(home)
        dirs = found + [Path(d) for d in added if Path(d) not in found]
    for d in dirs:
        if not d.is_dir():
            continue
        f = d / "settings.json"
        try:
            claude_settings(file_bytes(f))
            for args in (["uninstall", CLAUDE_PLUGIN], ["marketplace", "remove", "herdr-setup"]) if claude and own else ():
                best_effort("py.pluginKept", command, [claude, "plugin", *args], 120, env=claude_env(d))
            rule = retried(unclaude_settings, home, d, added.get(str(d)))
            f = d / "CLAUDE.md"
            if own and rule:
                retried(claude_rule, home, d, False)
        except (OSError, ValueError) as e:
            print(msg("py.settingsKept", path=f, error=reason(e)))
            continue
        if added.pop(str(d), None):
            write_setup(home, {**read_setup(home), "claude_added": added})


# Never a credential prompt or a browser window from the hourly background check: it fails instead.
def git_env():
    ssh = os.environ.get("GIT_SSH_COMMAND") or subprocess.run(["git", "-C", str(REPO), "config", "core.sshCommand"], capture_output=True, text=True).stdout.strip() or "ssh"
    env = {**os.environ, "GIT_TERMINAL_PROMPT": "0", "GCM_INTERACTIVE": "never"}
    return env if os.environ.get("GIT_SSH") else {**env, "GIT_SSH_COMMAND": f"{ssh} -o BatchMode=yes"}


GIT_TIMEOUT = 120


def git(*args, **kw):
    return command(["git", "-C", str(REPO), *args], GIT_TIMEOUT, text=True, encoding="utf-8", check=True, env=git_env(), **kw).stdout.strip()


CHANNELS = ("alpha", "beta", "rc", "stable")
# A version's tag: v1.2.3, v1.2.3-beta.4, or v2026.12.26.7 (the numbers before 1.0.0, tags on the branch's own commits).
VERSION_TAG = re.compile(r"v(?:[0-9]+\.[0-9]+\.[0-9]+(?:-(?:alpha|beta|rc)\.[0-9]+)?|20[0-9]{2}(?:\.[0-9]+){3})")


# The oldest version --to takes, 1.0.0-beta.3: the first that knows how to go back. Raise it, in the version that brings the
# change, when an older one can't read the setup.json or the data written since, or after a serious security fix.
FLOOR = "1.0.0-beta.3"


def rank(v):
    """A version's place: 2026.12.26.7 < 1.0.0-alpha.1 < 1.0.0-beta.1 < 1.0.0-rc.1 < 1.0.0 < 1.1.0."""
    num = lambda x: int(x) if x.isdigit() else 0
    core, _, pre = v.partition("-")
    nums = [num(x) for x in core.split(".")]
    return nums[0] < 2000, nums, CHANNELS.index(stage(v)), num(pre.partition(".")[2])


def stage(v):
    """The channel a version was made for, read in its number."""
    pre = v.partition("-")[2].partition(".")[0]
    return pre if pre in CHANNELS else "stable"


def newer(a, b):
    return rank(a) > rank(b)


def follows(channel, v):
    """Whether an install on channel takes version v: those of its channel and of the steadier ones."""
    return CHANNELS.index(stage(v)) >= CHANNELS.index(channel)


def empty_channels(versions):
    """The channels that bring nothing of their own: no version made for them is newer than those of the steadier ones."""
    newest = lambda channels: max((v for v in versions if stage(v) in channels), key=rank, default="2000")  # 2000: before any version
    return [c for i, c in enumerate(CHANNELS) if not newer(newest(CHANNELS[i:i + 1]), newest(CHANNELS[i + 1:]))]


def channel_of(setup):
    """The channel an install follows; none kept, or an unknown one: stable."""
    channel = (setup or {}).get("channel")
    return channel if channel in CHANNELS else "stable"


def changes(changelog, since, channel="alpha"):
    """Changelog lines of the channel's versions newer than since, newest first: {"version", "notes": [...]}."""
    out, cur = [], None
    for line in changelog.splitlines():
        if line.startswith("## "):
            cur = {"version": line[3:].strip(), "notes": []}
            if newer(cur["version"], since) and follows(channel, cur["version"]):
                out.append(cur)
            else:
                cur = None
        elif cur is not None and line.startswith("- "):
            cur["notes"].append(line[2:].strip())
    return out


def ssh_keygen():
    """What checks a version's signature, by its full path; None without one. On Windows, only the ssh-keygen that Git
    brings: Windows' own never answers this check. Elsewhere the system's, before any other on PATH. Never the person's
    gpg.ssh.program, nor one found from the current folder."""
    if os.name == "nt":
        own = Path(git("--exec-path"), "../../../usr/bin/ssh-keygen.exe")  # from <Git>/mingw64/libexec/git-core
        found = os.path.normpath(own) if own.exists() else None
    else:
        found = shutil.which("ssh-keygen", path="/usr/bin:/bin") or shutil.which("ssh-keygen")
    # Path, not os.path: "/usr/bin/x", as an MSYS2 git says it, is on no drive, and anyone can make C:\usr.
    return Path(found).as_posix() if found and Path(found).is_absolute() else None


def signed_name(tag, sha, signers):
    """The name inside the tag object sha once a key of signers (the text of an allowed_signers) signed it, else None. Who can
    push can point any name at any object, but can't change the name inside a signed one: the caller compares it with tag."""
    # Only an SSH signature counts: git would take an OpenPGP or X.509 one from any key of the person's own keyring.
    only_ssh = [x for f in ("openpgp", "x509") for x in ("-c", f"gpg.{f}.program=none")]
    tool = ssh_keygen()
    if not tool:
        sys.exit(msg("py.noSshKeygen", tag=tag))
    tmp = Path(tempfile.mkdtemp(prefix="herdr-signers-"))
    try:
        (tmp / "keys").write_bytes(signers.encode())
        git("-c", "gpg.format=ssh", "-c", f"gpg.ssh.program={tool}", "-c", f"gpg.ssh.allowedSignersFile={tmp.resolve() / 'keys'}", *only_ssh, "verify-tag", sha)
    except subprocess.TimeoutExpired:
        sys.exit(msg("py.keygenSilent", tag=tag, tool=tool))
    except subprocess.CalledProcessError as e:
        has = git("version").split()[2]
        if tuple(map(int, has.split(".")[:2])) < (2, 34):
            sys.exit(msg("py.oldGit", tag=tag, version=has))
        if e.returncode < 0:  # killed: it says nothing of the tag
            raise
        return None
    finally:
        shutil.rmtree(tmp, ignore_errors=True)
    # Its place, the third line, not a search: git leaves gpgsig lines out of what it checks, anyone can add one.
    return git("cat-file", "tag", sha).split("\n")[2].removeprefix("tag ")


def kept_signers(home):
    """The publisher's keys kept at install; none yet (a first install, or one from before signing): the clone's own."""
    kept = home / "setup-signers"
    return (kept if kept.exists() else REPO / "setup" / "allowed_signers").read_text(encoding="utf-8", errors="replace")


def chain(refs, since, version, signers):
    """The keys known at version for an install at since that knows signers. Each version names in its own list the keys of
    those to come: that list replaces the one known so far when a key of both signed the version, under its name. Any other
    version is passed over. Only objects are fetched: a tag taken off the remote since isn't kept here."""
    here = dict(x.split() for x in git("for-each-ref", "--format=%(refname:strip=2) %(objectname)", "refs/tags/v*").splitlines())
    steps = sorted((v for v in refs if not newer(since, v) and newer(version, v) and here.get(f"v{v}") in (None, refs[v])), key=rank)
    absent = re.findall(r"^(\w+) missing$", git("cat-file", "--batch-check", input="".join(f"{refs[v]}\n" for v in steps)), re.M)
    if absent:
        git("fetch", "-q", "--no-tags", "origin", *(f"refs/tags/v{v}" for v in steps if refs[v] in absent))
    for v in steps:
        try:
            own = git("show", f"{refs[v]}^{{commit}}:setup/allowed_signers")
        except subprocess.CalledProcessError:  # from before signing
            continue
        if own.split() != signers.split() and all(signed_name(f"v{v}", refs[v], keys) == f"v{v}" for keys in (signers, own)):
            signers = own
    return signers


def next_signers(home, prev):
    """The keys to keep from this version on, None for those kept already. Its list counts as in chain(), and only from its tag
    checked out: an unsigned branch never changes the keys, nor does going back or an older version installed again. prev:
    the setup.json until now, whose "undo" has the keys that update() came to."""
    if not (home / "setup-signers").exists() or not prev or not newer(VERSION, prev["version"]) or not (REPO / ".git").exists():
        return None
    tag, kept = f"v{VERSION}", kept_signers(home)
    sha = git("for-each-ref", "--format=%(objectname)", f"refs/tags/{tag}")
    if not sha or git("rev-parse", f"{sha}^{{commit}}") != git("rev-parse", "HEAD"):
        return None
    own = git("show", "HEAD:setup/allowed_signers")
    known = [kept, prev.get("undo", {}).get("signers") or kept]
    if own.split() != kept.split() and signed_name(tag, sha, own) == tag and any(signed_name(tag, sha, keys) == tag for keys in known):
        return own + "\n"


def published():
    """{version: its tag's object} on the remote. Nothing there is checked yet."""
    refs = re.findall(r"^([0-9a-f]+)\trefs/tags/(\S+)$", git("ls-remote", "--tags", "--refs", "origin", "v*"), re.M)
    return {name[1:]: sha for sha, name in refs if VERSION_TAG.fullmatch(name)}


def release(home, channel, to=None, refs=None):
    """The channel's newest version, or its version to, and its commit, read from the tags' names (refs: published(), when
    asked already), then fetched and checked. One already here under another object was moved: a version never changes once
    out. Last, the keys that chain() came to, None when those kept were enough."""
    if to is not None and not VERSION_TAG.fullmatch(f"v{to}"):
        sys.exit(msg("py.toUnknown", version=to))
    refs = refs or published()
    version = to or max((v for v in refs if follows(channel, v)), key=rank, default=None)
    if version is None:
        sys.exit(msg("py.noVersion", channel=channel))
    if version not in refs:
        sys.exit(msg("py.toUnknown", version=version))
    if not follows(channel, version):
        sys.exit(msg("py.toChannel", version=version, channel=channel))
    if to and newer(FLOOR, to):
        sys.exit(msg("py.toOld", version=to, floor=FLOOR))
    tag = f"v{version}"
    here = git("for-each-ref", "--format=%(objectname)", f"refs/tags/{tag}")
    if here not in ("", refs[version]):
        sys.exit(msg("py.tagMoved", tag=tag))
    if not here:
        git("fetch", "-q", "--no-tags", "origin", f"refs/tags/{tag}")
    signers, since, reached = kept_signers(home), (read_setup(home) or {}).get("version", VERSION), None
    named = signed_name(tag, refs[version], signers)
    if named is None and newer(version, since):
        reached = chain(refs, since, version, signers)
        named = signed_name(tag, refs[version], reached)
    if named is None:
        sys.exit(msg("py.tagUnsigned", tag=tag))
    if named != tag:
        sys.exit(msg("py.tagRenamed", tag=tag, named=named))
    git("update-ref", f"refs/tags/{tag}", refs[version])
    return version, git("rev-parse", f"{refs[version]}^{{commit}}"), reached


def check(home):
    setup = read_setup(home)
    installed, channel, refs = setup["version"], channel_of(setup), published()
    latest, commit, _ = release(home, channel, refs=refs)
    update = newer(latest, installed)
    # New mods come with the next version: offered from its catalogue; installing afterwards uses this one.
    fresh = json.loads(git("show", f"{commit}:setup/mods.json"))["optional"] if update else CATALOGUE["optional"]
    d = decisions(home)
    card = lambda m: {"id": m["id"], "label": label(m), "desc": label(m, "desc"), "later": m["id"] in d["later"], "never": m["id"] in d["never"],
                      "recommended": bool(m.get("recommend"))}
    offer = [card(m) for m in offers(fresh, d)]
    rest = [card(m) for m in available() if m["id"] not in d["installed"]]
    log = changelog(commit)
    notes = {**{n["version"]: n["notes"] for n in history(home)}, **noted(log)}
    versions = sorted({installed, *(v for v in refs if follows(channel, v))}, key=rank, reverse=True)[:HISTORY]
    blocked = lambda v: "installed" if v == installed else "tooOld" if newer(FLOOR, v) else None
    return {**local_edits(home, installed), "current": installed, "latest": latest if update else installed, "update": update, "channel": channel,
            "notes": changes(log, installed, channel) if update else [],
            "offer": offer, "new": sum(1 for m in offer if not m["later"]), "available": rest,
            "versions": [{"version": v, "notes": notes.get(v, []), "blocked": blocked(v)} for v in versions],
            "empty": empty_channels(refs), "left": update and latest == setup.get("left")}


def without(home, channel, to):
    """--check --to: {"version", "gone": [{"id", "label"}]}, the optional mods installed here that version to doesn't have. The
    version is fetched and checked as the update to it does."""
    version, commit, _ = release(home, channel, to)
    there = {m["id"] for m in json.loads(git("show", f"{commit}:setup/mods.json"))["optional"]}
    gone = decisions(home)["installed"] - there
    return {"version": version, "gone": [{"id": m["id"], "label": label(m)} for m in CATALOGUE["optional"] if m["id"] in gone]}


def changelogs():
    """The changelogs to try: the person's language first (CHANGELOG.fr.md in French), then the English one."""
    return ["CHANGELOG.fr.md", "CHANGELOG.md"] if LANG == "fr" else ["CHANGELOG.md"]


HISTORY = 100  # versions, and notes in each: Volchan's Herd draws them


def noted(changelog):
    """{version: its notes} for the versions of a changelog that have some."""
    return {n["version"]: [x[:1000] for x in n["notes"][:HISTORY]] for n in changes(changelog, "2000") if n["notes"]}  # 2000: before any version


def history(home):
    """Notes of the installed version and of its channel's versions before it, newest first, the last HISTORY ones: read in
    the clone's files, without network or git. A version missing in the person's language is in English, one without notes
    is left out; empty when no changelog can be read."""
    setup = read_setup(home)
    installed, channel = setup["version"], channel_of(setup)
    # The installed version stays in, whatever channel is followed since.
    ours = lambda v: v == installed or VERSION_TAG.fullmatch(f"v{v}") and newer(installed, v) and follows(channel, v)
    past = {}
    for name in reversed(changelogs()):
        with contextlib.suppress(OSError, ValueError):
            past.update({v: {"version": v, "notes": notes} for v, notes in noted((REPO / name).read_text(encoding="utf-8")).items() if ours(v)})
    return sorted(past.values(), key=lambda n: rank(n["version"]), reverse=True)[:HISTORY]


def changelog(rev):
    """A commit's changelog in the person's language, else the English one."""
    for name in changelogs():
        try:
            return git("show", f"{rev}:{name}")
        except subprocess.CalledProcessError:
            pass
    return ""


def keep_commits():
    """Leaves a branch on the clone's commit when no tag or branch holds it (commits made here): the update is about to
    move off it."""
    if not git("for-each-ref", "--contains", "HEAD", "refs/heads", "refs/remotes", "refs/tags"):
        name = "before-update-" + git("rev-parse", "--short", "HEAD")
        git("branch", "-f", name)
        print(msg("py.commitsKept", path=REPO, branch=name), flush=True)


# In the clone's git folder while it moves to another version: from which one, to which one, and what was changed here before.
SWITCH = "volchan-herd-switch"


@contextlib.contextmanager
def alone():
    """One run at a time moves the clone to another version or repairs it, and none while an update's install goes on: it
    does when the update alone was killed."""
    lock = lock_file(git_folder() / f"{SWITCH}.lock")
    if not lock:
        sys.exit(msg("py.cloneBusy", path=REPO))
    with lock:
        going = install_lock()
        if not going:
            sys.exit(msg("py.cloneBusy", path=REPO))
        going.close()
        yield


def install_lock(wait=False):
    """Held by the install that update() runs, until its process ends."""
    return lock_file(git_folder() / f"{SWITCH}.install.lock", wait)


def onto(commit):
    """Puts the clone's files at a version's commit, on no branch: the branch stays where it was. Cut short (full disk,
    Ctrl-C, power cut), put_back() undoes what git had already replaced, now or at the next run. Inside alone()."""
    was = git("rev-parse", "HEAD")
    if was == commit:
        return
    unlock()
    keep_commits()
    names = lambda *a: set(git(*a, "-z").split("\0")) - {""}
    mine = (names("diff", "--name-only", "--no-renames", "HEAD") | names("ls-files", "-o")) & names("diff", "--name-only", "--no-renames", was, commit)
    note = git_folder() / SWITCH
    with open(note, "w", encoding="utf-8") as f:
        json.dump({"from": was, "to": commit, "mine": sorted(mine)}, f)
        f.flush()
        os.fsync(f.fileno())
    try:
        # Changed here (a folder that is a link now, too), or refused by git, which also sees a change it was told to hide
        # (--skip-worktree): left to the checkout below, which says why it stops.
        if not mine and not command(["git", "-C", str(REPO), "read-tree", "-n", "-m", "-u", "HEAD", commit], GIT_TIMEOUT).returncode:
            swap_own(commit, names("diff", "--name-only", "--no-renames", "--diff-filter=d", was, commit))
        git("checkout", "-q", "--detach", commit)
    except BaseException:
        with contextlib.suppress(Exception, SystemExit):  # what stopped git is what to say; the next run mends
            put_back(note)
        raise
    note.unlink()


def swap_own(rev, files):
    """Puts those of files that configure.py needs to start as rev has them, each whole or not at all: git writes a file in
    place, and a configure.py left empty there ends without a word, with nothing to run put_back(). Returns them, without
    those that a link leads elsewhere: git replaces the link. A power cut may still lose what the disk hadn't:
    docs/install.md tells the way out."""
    own = {f for f in files if (f == "setup/configure.py" or re.fullmatch(r"setup/.+\.json", f)) and (REPO / f).parent.resolve() == (REPO.resolve() / f).parent}
    if own:
        with tempfile.TemporaryDirectory(prefix="herdr-") as tmp:
            git("--work-tree", tmp, "checkout", "-q", rev, "--", *own)  # the index has them from here on: git leaves the clone's alone
            for f in sorted(own, key="setup/configure.py".__eq__):  # it comes last: a newer one may not start beside older .json files
                path, new = REPO / f, Path(tmp, f)
                path.parent.mkdir(parents=True, exist_ok=True)
                for left in path.parent.glob(f".{path.name}.*.tmp"):  # a killed write's
                    left.unlink()
                write_atomic(path, new.read_bytes(), like=new)
    return own


def git_folder():
    return REPO / ".git" if (REPO / ".git").is_dir() else Path(git("rev-parse", "--absolute-git-dir"))


def in_use(lock):
    """Whether a program has the clone's lock open or a git is at work in the clone (git commit closes its lock while the
    message is written). True as well when the system's answer can't be had."""
    if os.name == "nt":
        import ctypes
        from ctypes import wintypes
        k = ctypes.WinDLL("kernel32", use_last_error=True)
        k.CreateFileW.argtypes = [wintypes.LPCWSTR, wintypes.DWORD, wintypes.DWORD, wintypes.LPVOID, wintypes.DWORD, wintypes.DWORD, wintypes.HANDLE]
        k.CreateFileW.restype = wintypes.HANDLE
        k.CloseHandle.argtypes = [wintypes.HANDLE]

        def held(path, access, share, flags):
            h = k.CreateFileW(str(path), access, share, None, 3, flags, None)  # OPEN_EXISTING
            if h in (None, wintypes.HANDLE(-1).value):
                return ctypes.get_last_error() not in (2, 3)  # not there; else open elsewhere, or closed to this user
            k.CloseHandle(h)
            return False
        # Shared with no one: refused while anyone has it open. The clone: a program's current folder can't be opened to delete.
        if held(lock, 0x80000000, 0, 0):
            return True
        if not held(REPO, 0x00010000, 7, 0x02000000):
            return False
        tasks = command(["tasklist", "/FI", "IMAGENAME eq git.exe", "/NH", "/FO", "CSV"], 60)
        return bool(tasks.returncode) or not tasks.stdout + tasks.stderr or b"git.exe" in tasks.stdout.lower()  # it says so when there is none
    # By number, not by name: a name has its case and its accents written in more than one way.
    at = lambda f: (os.stat(f).st_dev, os.stat(f).st_ino)
    try:
        lock_id, repo_id, owner = at(lock), at(REPO), os.stat(lock).st_uid
    except FileNotFoundError:  # gone just now
        return False
    if os.getuid() != owner:  # another user's: their programs can't be seen, nor always by root (a container)
        return True
    if not Path("/proc/self/fd").is_dir():
        # This program is asked for too: a list without it is no answer. It may have been started from the clone.
        me = str(os.getpid())
        out = command([shutil.which("lsof") or "/usr/sbin/lsof", "-nPw", "-FDi", "-p", me, "-c", "git", "--", str(lock)], 60).stdout.decode(errors="replace")
        found = [(p.partition("\n")[0], (int(d, 16), int(i))) for p in re.split(r"^p", out, flags=re.M) for d, i in re.findall(r"^D(0x[0-9a-f]+)\ni(\d+)$", p, re.M)]
        return me not in dict(found) or any(f == lock_id or f == repo_id and pid != me for pid, f in found)
    for p in Path("/proc").glob("[0-9]*"):
        with contextlib.suppress(OSError):  # gone, or another user's
            if (p / "comm").read_bytes().startswith(b"git") and at(p / "cwd") == repo_id:
                return True
            for f in (p / "fd").iterdir():
                with contextlib.suppress(OSError):  # closed since: the next ones still count
                    if at(f) == lock_id:
                        return True
    return False


def unlock():
    """The lock that a killed git left in the clone goes; one that may be in use stays, and stops the run. It is the same file
    before and after the look: else a git that came meanwhile has it."""
    def seen(lock):
        with contextlib.suppress(FileNotFoundError):
            return os.stat(lock).st_ino, os.stat(lock).st_mtime_ns

    for lock in (git_folder() / "index.lock", git_folder() / "HEAD.lock"):
        for _ in range(10):  # a git just killed, or an antivirus reading it
            was = seen(lock)
            if not was:
                break
            try:
                busy = in_use(lock)
            except (OSError, subprocess.SubprocessError):  # nothing here can tell
                sys.exit(msg("py.cloneBusy", path=lock))
            if not busy and seen(lock) == was:
                lock.unlink(missing_ok=True)
                break
            time.sleep(0.5)
        else:
            sys.exit(msg("py.cloneBusy", path=lock))


def mend():
    """Repairs a clone whose version switch was cut short with this program (killed, power cut). True when there was one."""
    note = git_folder() / SWITCH
    if not note.exists():
        return False
    with alone():
        return put_back(note)


def put_back(note):
    """The files of the switch that note tells, as HEAD has them; the lock its git left goes, once no git is at work there.
    A file is the switch's when it is what either version has, or the start of it, or gone; else it was changed here, and
    stays. Commits made since on top of either version change nothing to that. A note that isn't about the clone as it is
    (moved elsewhere by hand, a version it doesn't have) only goes."""
    try:
        plan = json.loads(note.read_text(encoding="utf-8"))
        ends, mine = [plan["from"], plan["to"]], set(plan["mine"])
        known = all(re.fullmatch(r"[0-9a-f]{40,64}", e) for e in ends) and "missing" not in git("cat-file", "--batch-check", input="\n".join(ends))
    except (ValueError, KeyError, TypeError):  # the power went while it was written: git had not started
        known = False
    if not known or all(git("rev-list", "-1", e, "^HEAD") for e in ends):
        note.unlink(missing_ok=True)
        return False
    unlock()
    committed = git("rev-parse", "HEAD") not in ends
    tree = lambda rev: {f: meta.split() for meta, f in (e.split("\t", 1) for e in git("ls-tree", "-r", "-z", rev).split("\0") if e)}
    old, new, head = tree(ends[0]), tree(ends[1]), tree("HEAD")
    moved = {f for f in old.keys() | new.keys() if old.get(f) != new.get(f)} - mine
    there = sorted(f for f in moved if (REPO / f).is_file() and not (REPO / f).is_symlink())
    now = dict(zip(there, git("hash-object", "--stdin-paths", input="\n".join(there)).split()))

    def ours(f):
        if f in new and now[f] == new[f][2]:
            return True
        if f in old and now[f] == old[f][2]:  # git had not come to it: what a commit made since changed was put back by hand
            return not committed
        part = (REPO / f).read_bytes().rstrip(b"\0")  # cut while written; zeros after a power cut
        return any(command(["git", "-C", str(REPO), "cat-file", "--filters", f"{rev}:{f}"], GIT_TIMEOUT, check=True).stdout.startswith(part)
                   for rev, t in zip(ends, (old, new)) if f in t)

    ours = {f for f in there if ours(f)}
    # What HEAD hasn't goes first: a name may differ from HEAD's by its case alone, or be a folder where HEAD has a file.
    gone = sorted(moved - head.keys())
    git("update-index", "--force-remove", "-z", "--stdin", input="\0".join(gone))
    for f in gone:
        if f in ours or not os.path.lexists(REPO / f):  # not there: its folder may be, in the way
            unlink(REPO, REPO / f)
    back = {f for f in moved & head.keys() if f in ours or not os.path.lexists(REPO / f)}
    back = sorted(back - swap_own("HEAD", back))
    if back:
        git("--literal-pathspecs", "checkout", "-q", "HEAD", "--pathspec-from-file=-", "--pathspec-file-nul", input="\0".join(back))
    note.unlink(missing_ok=True)
    return True


def rerun(argv):
    """Ends with the clone's configure.py, now another version's. Same UTF-8 mode as this run: Volchan's Herd reads
    the output as UTF-8."""
    print(end="", flush=True)  # a captured output keeps what was said so far: it would come after that run's lines
    sys.exit(subprocess.run([sys.executable, "-X", f"utf8={sys.flags.utf8_mode}", str(REPO / "setup" / "configure.py"), *argv]).returncode)


def update(home, add, never, channel=None, to=None):
    """Ends with that version's own install. Until it ends, setup.json "undo" tells how to put the installed version back: at
    once when it fails, by the next command when the computer stopped (recover()). Both versions' code reads it: fields are only ever
    added. An install run by an updater from before it (1.0.0-beta.2) finds none, and none is made: one that fails is only
    finished by the next one."""
    d, setup = decisions(home), read_setup(home)
    version, commit, signers = release(home, channel or channel_of(setup), to)
    if to is None and newer(setup["version"], version):
        sys.exit(msg("py.tagOlder", tag=f"v{version}", installed=setup["version"]))
    write_setup(home, {**setup, "undo": {"clone": git("rev-parse", "HEAD"), "repo": str(REPO), "to": version, "mode": stat.S_IMODE(home.stat().st_mode),
                                   **({"signers": signers} if signers else {})}})
    try:
        onto(commit)
        keep, never, later = update_mods(d, json.loads((REPO / "setup" / "mods.json").read_text(encoding="utf-8"))["optional"], add, never)
        arg = lambda xs: ",".join(sorted(xs)) or "-"
        rerun(["--home", str(home), "--mods", arg(keep), "--never", arg(never), "--later", arg(later), "--no-font", "--lang", LANG, *(["--channel", channel] if channel else [])])
    finally:
        if "undo" in read_setup(home):
            undo(home)


def recover(home, argv, clone=True):
    """Undoes a change of version that the computer's stop left halfway, before anything else is done. True when there was one.
    The clone put back is the one that was updating, whichever this one is, when it is still as_left(). Without clone, this one
    stays as it is."""
    global INSTALLING, REPO
    setup = read_setup(home) or {}
    plan = setup.get("undo")
    if not plan:
        return False
    if "copy" not in plan and "--mods" in argv:  # that version's own install, about to begin
        INSTALLING = install_lock(wait=True)
        if read_setup(home).get("undo") == plan:
            return False
        INSTALLING.close()  # the install waited for changed what was read: to read again
        return True
    this, updating = REPO, Path(plan.get("repo") or setup.get("source") or REPO)
    kept = None
    # Its commit tells it from another repository that is there now: nothing is written in that one.
    if not (updating / ".git").exists() or command(["git", "-C", str(updating), "cat-file", "-e", f"{plan['clone']}^{{commit}}"], GIT_TIMEOUT).returncode:
        kept = "py.cloneGone"
    clone = not kept and (clone or not updating.samefile(this))
    try:
        if clone:
            REPO = updating
            mend()
        with alone():
            if "undo" in read_setup(home):  # else another command just ended it
                if clone and not as_left(plan):
                    kept, clone = "py.cloneLeft", False
                note_undone(home, plan.get("to", VERSION), keep_since(home))
                undo(home, clone)
                if kept:
                    print(msg(kept, path=updating, repo=this, installed=setup["version"]), flush=True)
    finally:
        REPO = this
    return True


def as_left(plan):
    """Whether the clone is where a stopped update left it: on the version before, else on the new one's tag with nothing of its
    owner's since (a branch, a commit, a changed file, a merge, a rebase or a bisect under way)."""
    if git("rev-parse", "HEAD") == plan["clone"]:
        return True
    under_way = ("MERGE_HEAD", "CHERRY_PICK_HEAD", "REVERT_HEAD", "BISECT_LOG", "rebase-merge", "rebase-apply")
    return git("rev-parse", "--abbrev-ref", "HEAD") == "HEAD" and bool(git("tag", "--points-at", "HEAD", f"v{plan.get('to', '*')}")) \
        and not git("status", "--porcelain", "-uno") and not any((git_folder() / f).exists() for f in under_way)


INSTALLING = None  # install_lock(), in that install's process
# What recover() did, for Volchan's Herd › Updates, which empties it once shown.
UNDONE = "data/undone.json"


def note_undone(home, to, kept):
    """Notes that installing version to is undone, and where keep_since() put its copies, with those not shown yet (this may
    be stopped too). It only tells: one that can't be written doesn't stop what goes on."""
    note = home / UNDONE
    try:
        before = json.loads(note.read_text(encoding="utf-8")).get("kept", [])
    except (OSError, ValueError, AttributeError):
        before = []
    with contextlib.suppress(OSError):
        note.parent.mkdir(exist_ok=True)
        for f in note.parent.glob(f".{note.name}.*.tmp"):  # a killed write's
            f.unlink()
        write_atomic(note, json.dumps({"to": to, "installed": read_setup(home)["version"], "kept": [*before, *([str(kept)] if kept else [])]}), mode=0o600)


def inside(files):
    """Those of setup.json's "undo" files ({path: digest}) that stay in the folder they are read from."""
    return {rel: put for rel, put in files.items() if not Path(rel).anchor and ".." not in Path(rel).parts}


def keep_since(home):
    """Before undo(), when the computer had stopped: the person may have worked since. The files it is about to put back or take
    away that are neither as copied nor as the other version put them are copied to data/, and named. One cut while it was
    written, or the other version's layout, passes for changed: better one copy too many. Returns the copies' folder, None without one."""
    plan = (read_setup(home) or {}).get("undo") or {}
    saved = home.with_name(plan["copy"]) if "copy" in plan else None
    if not saved or not read_setup(saved):
        return
    was = {p.relative_to(root).as_posix(): p for root in (saved, saved / LINKED) for p in root.rglob("*") if p.is_file() and not p.is_symlink()}
    files = {**{p.relative_to(home).as_posix(): "" for d in APART for p in (home / d).rglob("*")}, **inside(plan["files"])}
    # The settings of a mod just taken out are those it had in its folder.
    known = lambda rel, put: {put, *(digest(was[r].read_bytes()) for r in (rel, rel.replace(REMOVED_KEPT, "mods", 1)) if r in was)}
    mine = [rel for rel, put in files.items() if (home / rel).is_file() and digest((home / rel).read_bytes()) not in known(rel, put)]
    if mine:
        kept = stamped(home / "data/changed-here", "old")
        own_dir(kept, parents=True)  # a mod's settings may go there
        for rel in mine:
            (kept / rel).parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(home / rel, kept / rel)
        print(msg("py.backSince", path=kept, files=", ".join(mine)), flush=True)
        return kept


def undo(home, clone=True):
    """Puts the installed version back: the clone, the files, then setup.json, which tells until then that it isn't done."""
    setup = read_setup(home)
    plan = setup.pop("undo")
    to = plan.get("to", VERSION)
    saved = home.with_name(plan["copy"]) if "copy" in plan else None
    try:
        if clone and "missing" not in git("cat-file", "--batch-check", input=plan["clone"]):  # a clone made again since may lack it
            onto(plan["clone"])
        before = read_setup(saved) if saved else None  # None: no file was changed yet, or the copy was deleted since
        if before:
            mode = plan.get("mode")  # not the copy's: a copy is closed
            no_wider(home, mode if isinstance(mode, int) else 0o777)
            files_back(home, saved, set(inside(plan["files"])))
            setup.pop("next", None)  # the other version's; the rest stays: agents may have been chosen since
            if "next" in before:
                setup["next"] = before["next"]
        for f in home.glob(".setup.json.*.tmp"):  # a killed write's
            unlink(home, f)
        write_setup(home, setup)
    except (OSError, subprocess.SubprocessError) as e:
        if not saved:
            raise
        sys.exit(msg("py.backPartly", to=to, installed=setup["version"], error=reason(e), backup=saved, home=home))
    if before:
        print(msg("py.backUndone", to=to, installed=setup["version"]))


# Put back whole by files_back(), whatever the install wrote there.
APART = (f"{MERGE.as_posix()}/", f"{REMOVED_KEPT}/")


def no_wider(path, was):
    """Takes off path the rights it hadn't (was: its mode then): an install may open the folders it copies to."""
    set_mode(path, stat.S_IMODE(path.stat().st_mode) & (was | 0o700))


def files_back(home, saved, wrote):
    """Home as its copy has it: what the other version's install brought goes, what it changed or took away comes back
    (wrote: the paths it writes). All the rest may have been written since by the person or a running mod, and stays: data/ (but
    for the removed mods' settings), and any file that install doesn't write."""
    ours = lambda rel: rel in wrote or f"{rel}/".startswith(APART)
    there = [(p.relative_to(root).as_posix(), p) for root in (saved, saved / LINKED) for p in sorted(root.rglob("*"))]
    for rel, p in there:
        if p.is_dir() and not p.is_symlink() and (home / rel).is_dir():
            no_wider(home / rel, p.stat().st_mode)
    there = [(rel, p) for rel, p in there if ours(rel) or not f"{rel}/".startswith((f"{LINKED}/", "data/", "setup.json/"))]
    files = {rel for rel, p in there if p.is_symlink() or not p.is_dir()}
    real = {Path(os.path.realpath(home / rel)) for rel in files | wrote}
    for f in [f for d in {p.parent for p in real} for f in d.glob(".*.tmp")]:  # a killed write's, of a file or its aside
        if (of := re.fullmatch(r"\.(.+?)(\.old-[\d-]+)?\.\d+\.tmp", f.name)) and f.with_name(of[1]) in real:
            f.unlink()
    for rel in {*wrote, *(p.relative_to(home).as_posix() for d in APART for p in (home / d).rglob("*"))} - files:
        f = home / rel
        unlink(home, f / "-" if f.is_dir() and not f.is_symlink() else f)  # a folder goes once it is empty
    copied = dict(there)
    for way in {p for rel in wrote for p in (PurePosixPath(rel), *PurePosixPath(rel).parents) if p.as_posix() in copied}:
        for aside in (home / way).parent.glob(f"{way.name}.old-*"):  # clear_way() put it there, or it holds something else
            held = [(copied.get((way / p.relative_to(aside).as_posix()).as_posix()), p) for p in (aside, *aside.rglob("*")) if p.is_file()]
            if aside.relative_to(home).as_posix() not in copied and all(was and file_bytes(was) == file_bytes(p) for was, p in held):
                remove(aside)
    back = {rel for rel in files if ours(rel) or not (home / rel).is_file()}
    clear_way(home, [rel for rel, p in there if rel in back and p.is_file() and not p.is_symlink()], {})
    for rel, p in there:
        f = home / rel
        if p.is_symlink():
            if not os.path.lexists(f):
                os.symlink(os.readlink(p), f, p.is_dir())
        elif p.is_dir():
            if not os.path.lexists(f):  # a file made there since stays
                own_dir(f, stat.S_IMODE(p.stat().st_mode) | 0o700)
        elif rel in back or rel.startswith("bin/"):  # an install makes all of bin/ executable
            if rel in back and file_bytes(f) != p.read_bytes():
                write_atomic(f, p.read_bytes(), like=p)
            set_mode(f, stat.S_IMODE(p.stat().st_mode))


def as_cloned():
    """Whether the clone is as git clone left it: its default branch, where the remote's was, nothing changed. The same commit
    on no branch is what undo() leaves of it; a version's tag there was checked out on purpose."""
    try:
        default, branch = git("symbolic-ref", "--short", "refs/remotes/origin/HEAD"), git("rev-parse", "--abbrev-ref", "HEAD")
        return (branch == default.split("/", 1)[1] or branch == "HEAD" and not git("tag", "--points-at", "HEAD", "v*")) and git("rev-parse", "HEAD") == git("rev-parse", default) \
            and not git("status", "--porcelain", "-uno")
    except subprocess.CalledProcessError:
        return False


def first_version(home, argv, channel):
    """A first install from a clone just made: the channel's newest version takes over, the branch being work in progress.
    A version's tag checked out, a ZIP download or a clone with work in it is installed as it is."""
    if not (REPO / ".git").exists():
        return
    if not as_cloned():
        if not git("tag", "--points-at", "HEAD", "v*"):
            print(msg("py.asIs", path=REPO), flush=True)
        return
    version, commit, _ = release(home, channel)
    print(msg("py.firstVersion", version=version, channel=channel), flush=True)
    if git("rev-parse", "HEAD") != commit:
        with alone():
            onto(commit)
            rerun(argv)


def update_stopped(e):
    """Why an update stopped before its install, in one line: the files changed in the clone that the new version would
    overwrite (git lists them after a tab), else git's own reason."""
    files = re.findall(r"^\t(.+)$", stderr_of(e), re.M)
    return msg("py.cloneEdited", path=REPO, files=", ".join(files)) if files else msg("py.updateStopped", error=reason(e))


def update_mods(d, fresh, add, never):
    """The new version's mods: those installed that it still ships, plus --add (new mods of that version included,
    chosen in Volchan's Herd › Updates); other new mods stay offered until Volchan's Herd shows them (--later)."""
    ids_now = {m["id"] for m in fresh}
    return {i for i in d["installed"] if i in ids_now} | (add & ids_now), d["never"] | never, d["later"] - add - never


def outlook_installed():
    """Classic Outlook (the one with COM), as calendar-day tells it: a registry key, no Outlook start."""
    try:
        return subprocess.run(["reg", "query", r"HKCR\Outlook.Application\CLSID"], capture_output=True, timeout=20).returncode == 0
    except (OSError, subprocess.SubprocessError):
        return False


def gh_signed_in():
    try:
        return command([which("gh"), "auth", "status"], 20).returncode == 0
    except (OSError, subprocess.SubprocessError):
        return False


def doctor(home):
    """Prerequisites and their state; "ok" is false when something blocks the setup itself. tools.outlook (Windows
    only): classic Outlook found; gh_auth (only when gh is found): gh is signed in to GitHub. mods[].recommended: pre-checked
    at the welcome ("recommend" in mods.json, nothing missing; the calendar only where it reads a calendar by itself)."""
    tools = {c: which(c) for c in ("git", "herdr-app", "hc", "gh", "az", "devpod", "ssh", "claude", "node")}
    if OS == "windows":
        tools["outlook"] = outlook_installed()
    problems = too_old()
    try:
        setup = read_setup(home)
    except SystemExit as e:
        setup, problems = None, [*problems, str(e)]
    reads_calendar = OS == "macos" or bool(tools.get("outlook"))
    herdr = herdr_version()
    mods = [{"id": m["id"], "supported": runs_here(m), "installed": (home / "mods" / m["id"]).is_dir(), "missing": missing(m),
             "recommended": bool(m.get("recommend")) and runs_here(m) and not missing(m) and (m["id"] != "calendar-day" or reads_calendar)}
            for m in CATALOGUE["optional"]]
    return {"ok": bool(tools["git"] and tools["herdr-app"] and tools["hc"] and not problems), "problems": problems, "os": OS,
            "python": platform.python_version(), "herdr": herdr, "min_herdr": CATALOGUE.get("min_herdr"),
            "tested_herdr": CATALOGUE.get("tested_herdr"), "herdr_untested": bool(untested_herdr(herdr)), "tools": tools,
            "font": font_there(), "home": str(home),
            "installed_version": setup and setup.get("version"), "channel": channel_of(setup), "repo_version": VERSION, "mods": mods,
            "agents": agents_found(), "agents_chosen": setup and setup.get("agents"), "main_agent": setup and setup.get("main_agent"),
            **({"gh_auth": gh_signed_in()} if tools["gh"] else {})}


# Every option configure.py takes (Herdr's older versions included): those in VALUED take the next argument.
FLAGS = {"-h", "--help", "--list", "--all", "--update", "--check", "--doctor", "--uninstall", "--restart", "--no-font",
         "--no-backup", "--detach", "--progress", "--dev", "--notes", "--wait"}
VALUED = {"--home", "--lang", "--mods", "--like", "--add", "--remove", "--never", "--later", "--agents", "--main", "--claude-accounts", "--claude-on", "--channel", "--patch", "--to"}


def bad_arg(argv):
    """The first argument configure.py doesn't take (a typo like --udpate must not run an install) or option without its
    value (--mods --list), else None."""
    i = 0
    while i < len(argv):
        if argv[i] in VALUED and i + 1 < len(argv) and argv[i + 1] not in FLAGS | VALUED:
            i += 2
        elif argv[i] in FLAGS:
            i += 1
        else:
            return argv[i]
    return None


def home_of(argv):
    return Path(argv[argv.index("--home") + 1]).expanduser() if "--home" in argv else \
        Path(os.environ.get("HERDR_APP_HOME") or Path.home() / ".config" / "herdr-app")


def herdr_home():
    """The folder Herdr runs from: $HERDR_APP_HOME, unless Herdr (it writes window.json) only ever ran from the default
    one: the variable names a trial then."""
    default, here = Path.home() / ".config" / "herdr-app", home_of([])
    return default if (default / "window.json").exists() and not (here / "window.json").exists() else here


def own_home(home):
    """True for Herdr's folder and the default one. An install anywhere else (a trial) leaves alone what the account
    shares: Claude Code's settings, the shell profiles, the logon tasks. One that follows a clone (--dev) is a trial too,
    even with a Herdr open on it."""
    real = lambda p: os.path.normcase(os.path.realpath(p))
    return real(home) == real(Path.home() / ".config" / "herdr-app") or real(home) == real(herdr_home()) and fed(home) is None


def main(argv):
    if "-h" in argv or "--help" in argv:
        print(__doc__)
        return
    mods = available()
    home = home_of(argv)
    set_lang(argv, home)
    if sys.version_info < (3, 9) and "--doctor" not in argv:
        sys.exit(msg("py.pythonOld", have=platform.python_version()))
    if {"--update", "--check", "--notes", "--uninstall"} & set(argv) and not (home / "setup.json").exists() and not ("--uninstall" in argv and unfinished(home)):
        sys.exit(msg("py.notInstalled", home=home))
    # Looked for here, not asked to git: a ZIP unpacked inside another repository would answer for that one.
    if {"--update", "--check"} & set(argv) and not (REPO / ".git").exists():
        sys.exit(msg("py.notClone", path=REPO))
    if "--list" in argv:
        for m in mods:
            print(f"{m['id']:16} {label(m)}: {label(m, 'desc')}")
        return
    if "--patch" in argv:
        return dev_tools().patch(home, argv[argv.index("--patch") + 1])
    channel = argv[argv.index("--channel") + 1] if "--channel" in argv else None
    if channel and channel not in CHANNELS:
        sys.exit(msg("py.badChannel", channel=channel, known=", ".join(CHANNELS)))
    to = argv[argv.index("--to") + 1] if "--to" in argv else None
    if to is not None and not {"--update", "--check"} & set(argv):
        sys.exit(msg("py.toAlone"))
    picks = {"--add", "--remove", "--mods", "--like", "--all"} & set(argv)
    follows = fed(home) is not None
    # Herdr's own installs (--add, --remove) go on beside the watcher; the rest would undo what it does.
    if {"--dev", "--uninstall"} & set(argv) or not picks and not {"--update", "--check", "--notes", "--doctor", "--claude-on", "--agents", "--never", "--later"} & set(argv):
        if watched(home):
            sys.exit(msg("dev.running", home=home))
    if follows and ("--update" in argv or to is not None):
        sys.exit(msg("dev.noUpdate", repo=read_setup(home)["source"]))
    if "--dev" in argv:
        if (home / ".publish-repo").exists() or any(p.exists() and p.samefile(REPO) for p in (home.absolute(), *home.absolute().parents)):
            sys.exit(msg("dev.isSource", home=home))
        dev = dev_tools()
        # An update left it halfway: put back first, but for the clone, which may be another one, with work in it.
        try:
            recover(home, [], clone=False)
        except (OSError, subprocess.SubprocessError) as e:
            sys.exit(msg("py.firstStopped", error=reason(e)))
        # A home that has the setup needs no install: what differs from it was changed there, and is kept.
        if not follows and (read_setup(home) or {}).get("files"):
            dev.seed(home)
            follows = True
        if follows and not picks:
            if channel:  # for the day it is a normal install again
                write_setup(home, {**read_setup(home), "channel": channel})
            return dev.follow(home)
    if "--uninstall" in argv:
        try:
            return uninstall(home, "--restart" in argv, "--wait" in argv)
        except KeyboardInterrupt as e:
            if "--wait" in argv:  # attempt() says it
                raise
            signal.signal(signal.SIGINT, signal.SIG_IGN)  # a second one would cut what is said
            if not uninstalled(home):
                back = (unfinished(home) or (None, []))[1] == [Path(RESTART)]  # the config is, as said above
                why = msg("py.uninstallStopped", error="Ctrl+C") if back else stopped(home, e)
                sys.exit(why + "\n" + msg("py.restartLater", command=uninstall_again(home, "--restart" in argv)))
            return
    if "--notes" in argv:  # before --doctor: Volchan's Herd asks both, a version from before --notes would install
        print(json.dumps({"history": history(home)}, ensure_ascii=False))
        return
    if "--doctor" in argv:
        print(json.dumps(doctor(home), indent=2))
        return
    if "--check" in argv and follows:
        setup = read_setup(home)
        print(json.dumps({"follows": setup["source"], "message": msg("dev.noUpdate", repo=setup["source"]), "current": setup["version"], "latest": setup["version"],
                          "update": False, "notes": [], "offer": [], "new": 0, "edited": [], "conflicts": []}, ensure_ascii=False))
        return
    if "--check" in argv:
        try:
            print(json.dumps(check(home) if to is None else without(home, channel or channel_of(read_setup(home)), to), ensure_ascii=False))
        except (subprocess.CalledProcessError, subprocess.TimeoutExpired):
            # The repository is public: a failed fetch is GitHub or the network, retried by the caller.
            sys.exit(msg("py.checkFailed"))
        except OSError as e:  # no git
            sys.exit(reason(e))
        return
    if "--claude-on" in argv:
        return claude_on(home, [a.strip() for a in argv[argv.index("--claude-on") + 1].split(",") if a.strip()])
    agents = None
    accounts = [a.strip() for a in argv[argv.index("--claude-accounts") + 1].split(",") if a.strip()] if "--claude-accounts" in argv else None
    if "--agents" in argv:
        agents = [a.strip() for a in argv[argv.index("--agents") + 1].split(",") if a.strip() and a.strip() != "-"]
        if "--add" not in argv:
            return set_agents(home, agents, argv[argv.index("--main") + 1] if "--main" in argv else None, accounts)
    if (REPO / ".git").exists():
        try:
            mended = mend() or recover(home, argv)
        except (OSError, subprocess.SubprocessError) as e:
            sys.exit(update_stopped(e) if "--update" in argv else msg("py.firstStopped", error=reason(e)))
        if mended:  # this very file may have been the other version's
            rerun(argv)
    d = decisions(home)
    if d and channel and not set(argv) & ((FLAGS | VALUED) - {"--channel", "--home", "--lang"}):
        write_setup(home, {**read_setup(home), "channel": channel})
        print(msg("py.channelSet", channel=channel))
        return
    add, never, later, gone = ids(argv, "--add"), ids(argv, "--never"), ids(argv, "--later"), ids(argv, "--remove")
    standalone_later = later if "--mods" not in argv and "--update" not in argv else set()
    # With --update, --add may name mods of the new version: the new configure.py checks them. With --mods, --never holds all the
    # answers given so far, those about a mod this version doesn't have too: kept for one that does.
    unknown = ((set() if "--update" in argv else add) | (set() if "--mods" in argv else never) | gone | standalone_later | ids(argv, "--mods")) - {m["id"] for m in CATALOGUE["optional"]}
    if unknown:
        sys.exit(msg("py.unknownMods", mods=", ".join(sorted(unknown))))
    if d is None and (home / "setup-signers").exists():  # not a new computer: a first install would replace the settings
        sys.exit(msg("py.setupUnreadable", path=home / "setup.json", home=home))
    # The install run again from a clone just made: the branch is work in progress, there as on a first install.
    anew = d and not follows and not set(argv) & ((FLAGS | VALUED) - {"--home", "--lang", "--channel", "--no-font", "--no-backup"}) and (REPO / ".git").exists()
    if "--update" in argv or anew and as_cloned():
        try:
            with alone():  # until the new version's install ends: a second update started meanwhile says so and stops
                return update(home, add, never, channel, to)
        except (OSError, subprocess.SubprocessError) as e:
            sys.exit(update_stopped(e))
    if d is None and "--dev" not in argv:  # --dev installs the clone itself
        try:
            first_version(home, argv, channel or "stable")
        except (OSError, subprocess.SubprocessError) as e:
            sys.exit(msg("py.firstStopped", error=reason(e)))
    herdr = too_old()
    if herdr:
        sys.exit(herdr[0])
    left = {i for i in gone if d and i not in d["installed"] and (home / "mods" / i).is_dir()}
    if left:
        print(msg("py.ownKept", paths=", ".join(str(home / "mods" / i) for i in sorted(left))))
        gone -= left
        if not gone | add:
            return
    known = None
    if d and "--mods" not in argv and (never or later) and not add and not gone:
        # Only answers to record: no reinstall.
        setup = read_setup(home)
        setup.update(known=sorted(d["known"] | never | later), never=sorted((d["never"] | never) - later), later=sorted((d["later"] | later) - never),
                     skip=sorted(d["skip"]))
        write_setup(home, setup)
        return
    if "--like" in argv:
        # Another machine's selection: its mods this system runs; the others stay undecided, for Herdr to offer.
        keep = like_mods(like_of(argv))
        known = (d["known"] | d["installed"] if d else set()) | keep
        if d:
            never, later = d["never"] - keep, d["later"] - keep
        names = [label(m) for m in CATALOGUE["optional"] if m["id"] in keep]
        print(msg("py.like", machine=Path(argv[argv.index("--like") + 1]).stem, mods=", ".join(names) or msg("py.baseOnly")))
    elif d and "--mods" not in argv and (add or gone):
        # Afterwards: the mods installed now, plus --add, less --remove; --never alone only records the answer.
        keep = after(d, add, gone)
        known, never, later = d["known"] | add | never | later, (d["never"] | never) - add - later, (d["later"] | later) - add - never
    elif "--mods" in argv:
        keep = ids(argv, "--mods")
        if d:
            # An update: the mods decided on so far stay decided. From an older updater (no --later), a mod
            # nobody decided on is left out and offered, not installed.
            if "--later" not in argv:
                keep &= d["known"] | d["installed"]
                never, later = d["never"], d["later"]
            # An older updater offers a renamed mod as new: the answer given under its old id stands.
            later = set(later) - (set(RENAMED.values()) & (d["known"] - d["later"]))
            # A mod installed until now that this version doesn't have (going back): the next one that does offers it again.
            lost = set(read_setup(home).get("mods", [])) - {m["id"] for m in CATALOGUE["optional"]}
            known = d["known"] - lost | d["installed"] | keep | never | later
    elif "--all" in argv:
        # Every mod this machine can run, but those kept for a few ("all": false) and those it lacks a need of.
        keep = {m["id"] for m in mods if m.get("all", True) and not missing(m)}
    elif d:
        # Run again: the same mods, the same answers.
        keep, known, never, later = d["installed"], d["known"], d["never"], d["later"]
    else:
        # The terminal installs the base: optional mods are left undecided, for Herdr to offer (then --add).
        keep, known = set(add), add | never | later
    # A renamed mod installed under its old id stays installed (an older updater doesn't know the new id).
    moved = renamed_here(home)
    keep, never, later = keep | moved, set(never) - moved, set(later) - moved
    keep &= {m["id"] for m in mods}
    have = herdr_version()
    tested = untested_herdr(have)
    if tested:
        print(msg("py.herdrUntested", have=have, tested=tested))
    was = read_setup(home)
    first = was is None

    def claude(step, *args):
        try:
            if agents is None and uses_claude(read_setup(home)):
                return step(home, *args)
        except Exception as e:  # raised, it would undo this update, and each one after it
            print(msg("py.settingsLeft", path=Path.home() / ".claude*", error=reason(e)))

    # Killed at the settings of Claude Code's accounts, an update isn't done; claude's own commands, which may hang, come after.
    # Later for the others: setup.json is to be there first, own_home() to see a followed home as a normal one again, and a
    # version gone back to has the newest one waiting.
    hooked = []
    early = not first and not follows and not newer(was["version"], VERSION)
    writing = hold(home, "write", wait=True) if follows else None
    try:
        replaced = install(home, keep, known, never, later, "--no-backup" in argv, add, (lambda: hooked.append(claude(claude_hooks))) if early else None)
    except OSError as e:
        sys.exit(reason(e))
    keep = set(read_setup(home).get("mods", keep))
    if channel:
        write_setup(home, {**read_setup(home), "channel": channel})
    if writing:
        if picks:  # copied from the clone too: the watcher that starts later must not take these for changes made here
            doc = {"files": {**fed(home), **as_put(home, read_setup(home)["files"])}}
            write_atomic(home / DEV / "fed.json", json.dumps(doc))
        writing.close()
        if not picks:
            remove(home / DEV)
    private_files(home)
    core_guard(home)
    if "--no-font" not in argv:
        best_effort("py.fontFailed", install_font)
    if agents is not None:
        # The setup page's install button: the agents checked there are recorded with the mods.
        set_agents(home, agents, argv[argv.index("--main") + 1] if "--main" in argv else None, accounts)
    if hooked != [None]:  # None: it failed, which was said, or has nothing to do
        claude(claude_setup, "session-bar" in keep, *hooked)
    setup = read_setup(home)
    if gone:
        names = [label(m) for m in CATALOGUE["optional"] if m["id"] in gone]
        print(msg("py.removed.one" if len(names) == 1 else "py.removed.other", mods=", ".join(names)))
    else:
        print(msg("py.installed", home=home, mods=", ".join(sorted(keep)) or msg("py.baseOnly")))
        print("\n".join(recap(home, setup, replaced, first)))
    if "--dev" in argv:
        dev.follow(home)


def like_of(argv):
    """--like's setup.json (another machine's); unreadable: stops before anything changes."""
    path = Path(argv[argv.index("--like") + 1]).expanduser()
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        sys.exit(msg("py.likeUnreadable", path=path))


def like_mods(setup):
    """The optional mods another machine's setup.json has ("mods"; written before that field: known less skip), those
    this system runs."""
    mods = setup["mods"] if "mods" in setup else set(setup.get("known", [])) - set(setup.get("skip", []))
    return {RENAMED.get(m, m) for m in mods} & {m["id"] for m in available()}


def after(d, add, gone):
    """The mods an install keeps afterwards: those installed now, plus add, less gone (--remove wins)."""
    return (d["installed"] | add) - gone


def recap(home, setup, replaced, first=True):
    """The end of an install: what is in place (ok), then what was replaced (!). The agents line on a first install only."""
    backup_dir = home.with_name(f"{home.name}.backup-before-volchan-herd")
    lines = [msg("py.recap.backup", path=backup_dir)] if backup_dir.is_dir() else []
    lines.append(msg("py.recap.base" if font_there() else "py.recap.noFont"))
    if first:
        found = [AGENTS[a]["name"] for a in setup.get("agents", [])]
        lines.append(msg("py.recap.agents", agents=", ".join(found)) if found else msg("py.agentsNone"))
    if replaced:
        lines.append(msg("py.recap.replaced", files=", ".join(replaced)))
    return lines


def said(step, *args):
    """What step exits with (0 when it just returns) and what it printed."""
    out = io.StringIO()
    with contextlib.redirect_stdout(out):
        try:
            step(*args)
            code = 0
        except SystemExit as e:
            code = e.code
    return code, out.getvalue()


def inherited(event, args):
    """An audit hook of the checks: on Windows no folder is made with a mode (own_dir()), but for tempfile's own, which don't last."""
    if event == "os.mkdir" and OS == "windows" and args[1] != 0o777 and (sys._getframe(1).f_code.co_filename != tempfile.__file__ or CACHE in Path(args[0]).parents):
        raise AssertionError(f"{args[0]}: made with the mode {args[1]:o} on Windows")


def demo():
    """The self-check, in an empty home of its own for the whole run: whatever a broken function does, this machine's
    accounts, shell profiles, Herdr and logon tasks are out of its reach."""
    from unittest import mock
    sys.addaudithook(inherited)
    with tempfile.TemporaryDirectory() as t:
        h = Path(t, "me")
        env = {**dict.fromkeys(("HOME", "USERPROFILE"), str(h)), "CLAUDE_CONFIG_DIR": str(h / ".claude"),
               "HERDR_APP_HOME": str(h / ".config/herdr-app"), "LOCALAPPDATA": str(h / "local"), "APPDATA": str(h / "roaming")}
        for d in env.values():
            Path(d).mkdir(parents=True, exist_ok=True)
        with mock.patch.dict(os.environ, env), mock.patch.dict(globals(), CACHE=h / "cache", powershell=lambda *a, **kw: True):
            os.environ.pop("HC_TERMINAL_ID", None)  # run in Herdr, a check would close its terminal
            os.environ["GIT_CONFIG_GLOBAL"] = os.devnull  # the hooks, signing or aliases of this account's git stay out
            (h / ".gitconfig").write_text("[")  # where that is forgotten, git stops on it
            assert Path.home() == h and home_of([]) == h / ".config/herdr-app" and claude_dirs(home_of([])) == [h / ".claude"]
            checks()
            if (REPO / "setup" / "dev.py").is_file():
                dev_tools().checks()
            assert not any((h / ".claude").iterdir()) and not any(home_of([]).iterdir()) and CACHE == h / "cache", "a check left its own folders"
    print("ok")


def claude_checks(H, app):
    """What the setup adds to an account comes out as it went in, whatever was edited around it; a file it can't read is left
    as it is; an install into another folder touches none of it. H: a fake home whose Herdr folder is app."""
    from unittest import mock
    tree = lambda: {p: p.read_bytes() for p in H.rglob("*") if p.is_file() and p.name != "setup.json"}
    acc = H / "work/exact"
    acc.mkdir(parents=True)
    settings, copied, notes = acc / "settings.json", acc / CLAUDE_BACKUP, acc / "CLAUDE.md"
    read = lambda: json.loads(settings.read_text())
    asks = lambda: [h["command"] for g in read().get("hooks", {}).get("PermissionRequest", []) for h in g["hooks"]]
    ask = [f"if [ -x {shq(app / 'bin/herdr-ask')} ] && cd / && command -v node >/dev/null; then exec {shq(app / 'bin/herdr-ask')} --hook; fi"] * (OS in ASK_SYSTEMS)
    mine = {"matcher": "Bash", "hooks": [{"type": "command", "command": "~/bin/herdr-ask-sound"}]}
    # As before: no file, objects the person already had (empty ones included), values the setup replaces.
    for was in (None, {}, {"model": "opus"}, {"env": {}, "hooks": {}}, {"hooks": {"PostToolUse": []}},
                {"hooks": {"PermissionRequest": []}}, {"hooks": {"PermissionRequest": [mine]}}, {"env": {"BROWSER": "firefox", "PLANNOTATOR_PORT": "0", "PLANNOTATOR_REMOTE": "1", "A": "b"}, "hooks": {"Stop": [{"hooks": []}]}}):
        raw = None if was is None else json.dumps(was, indent=4).encode()
        if raw:
            settings.write_bytes(raw)
        for _ in range(2):  # an update in between changes nothing to what is put back
            assert claude_open_here(app, acc)
            # What claude's own plugin command leaves there once the plugin is out.
            settings.write_text(json.dumps({**read(), "enabledPlugins": {}, "extraKnownMarketplaces": {}}))
        assert asks() == ["~/bin/herdr-ask-sound"] * (mine in (was or {}).get("hooks", {}).get("PermissionRequest", [])) + ask, asks()
        assert read()["env"]["PLANNOTATOR_BROWSER"].startswith(str(app)) and copied.exists() == (was is not None)
        unclaude(app, [acc])
        assert file_bytes(settings) == raw and not copied.exists() and not notes.exists(), (was, tree())
        assert str(acc) not in claude_added(app)
        settings.unlink(missing_ok=True)
    # Edited around: a command put beside ours, another browser, one of ours taken out, lines round the CLAUDE.md one; and
    # the account is one no profile names.
    notes.write_bytes(b"# Mine\r\n")
    copied.write_text("the person's")
    settings.write_text('{"env": {"BROWSER": "firefox"}}')
    assert claude_open_here(app, acc) and acc not in claude_dirs(app)
    data = read()
    data["env"].update(BROWSER="lynx", MINE="1")
    del data["env"]["PLANNOTATOR_PORT"]
    beside = {"type": "command", "command": "mine"}
    for event in ("PostToolUse", *["PermissionRequest"] * len(ask)):
        data["hooks"][event][0]["hooks"].append(beside)
    settings.write_text(json.dumps(data))
    notes.write_bytes(notes.read_bytes() + b"\r\nMore\r\n")
    unclaude(app)
    assert read() == {"env": {"BROWSER": "lynx", "MINE": "1"}, "hooks": {"PostToolUse": [{"matcher": OPEN_HOOK_MATCHER, "hooks": [beside]}],
                      **({"PermissionRequest": [{"matcher": "", "hooks": [beside]}]} if ask else {})}}, read()
    assert notes.read_bytes() == b"# Mine\r\n\r\nMore\r\n" and copied.read_text() == "the person's"
    # An install from before "claude_added": its copy tells what was there, updated since or not.
    for f in (settings, copied, notes):
        f.unlink()
    listed = f"- One\n{PLANNOTATOR_RULE}\n- Two\n"  # the same line, in a list of the person's
    forget = lambda: write_setup(app, {k: v for k, v in read_setup(app).items() if k != "claude_added"})
    for was in ('{"env": {}}', '{"env":  {"BROWSER": "firefox", "PLANNOTATOR_PORT": "0", "PLANNOTATOR_REMOTE": "1"}}'):
        for updated in (False, True):
            settings.write_text(was)
            claude_open_here(app, acc)
            forget()
            notes.write_text(listed)
            if updated:
                claude_open_here(app, acc)
            unclaude(app, [acc])
            assert settings.read_text() == was and not copied.exists(), (updated, settings.read_text())
            assert notes.read_text() == listed
            notes.unlink()
    # A copy that such an install made at a later update has the setup in it: there was no settings.json.
    settings.unlink()
    claude_open_here(app, acc)
    forget()
    copied.write_bytes(settings.read_bytes())
    settings.write_text(json.dumps({**read(), "theme": "dark"}))
    claude_open_here(app, acc)
    unclaude(app, [acc])
    assert read() == {"theme": "dark"} and not copied.exists() and not notes.exists(), read()
    # setup.json edited by hand: a record that isn't one costs the others nothing. A value put back keeps its place.
    settings.write_text('{"env": {"BROWSER": "firefox", "A": "b"}}')
    claude_open_here(app, acc)
    write_setup(app, {**read_setup(app), "claude_added": {**read_setup(app)["claude_added"], "/bad": {"env": None}, "/worse": 3}})
    settings.write_text(json.dumps({**read(), "theme": "dark"}))
    unclaude(app)
    assert settings.read_text() == json.dumps({"env": {"BROWSER": "firefox", "A": "b"}, "theme": "dark"}, indent=2) + "\n", settings.read_text()
    # A link stays one, two accounts sharing the file by it included; Claude Code writing it meanwhile loses nothing.
    if OS != "windows":  # links need a right there
        twin, shared = H / "work/twin", H / "work/shared.json"
        twin.mkdir()
        settings.unlink()
        for was in ('{"env": {"PLANNOTATOR_PORT": "0"}}', "{}"):
            shared.write_text(was)
            for d in (acc, twin):
                (d / "settings.json").unlink(missing_ok=True)
                (d / "settings.json").symlink_to(shared)
                assert claude_open_here(app, d)
            unclaude(app, [acc, twin])
            assert settings.is_symlink() and (twin / "settings.json").is_symlink() and shared.read_text() == was, shared.read_text()
        # CLAUDE.md is each one's own then: a line the person wrote stays. The same file by a link: its line goes even when the
        # account it was put in is gone.
        (twin / "CLAUDE.md").write_text(f"{PLANNOTATOR_RULE}\n")
        for d in (acc, twin):
            assert claude_open_here(app, d)
        unclaude(app, [acc, twin])
        assert (twin / "CLAUDE.md").read_text() == f"{PLANNOTATOR_RULE}\n" and not notes.exists()
        (twin / "CLAUDE.md").unlink()
        notes.write_text("# Mine\n")
        (twin / "CLAUDE.md").symlink_to(notes)
        for d in (twin, acc):
            assert claude_open_here(app, d)
        unclaude(app, [acc])
        assert notes.read_text() == "# Mine\n"
        for f in (notes, twin / "CLAUDE.md"):
            f.unlink()
        unclaude(app, [twin])
        shared.unlink()  # a link to a file that isn't there yet
        assert claude_open_here(app, acc) and shared.exists()
        unclaude(app, [acc])
        assert settings.is_symlink() and shared.read_text() == "{}\n"
        settings.unlink()
        shutil.rmtree(twin)
        shared.unlink()
    told, theme = open_env, {}
    def meanwhile(home):
        if theme:
            settings.write_text(json.dumps({**read(), **theme}))
            theme.clear()
        return told(home)
    settings.write_text('{"model": "opus"}')
    with mock.patch.dict(globals(), open_env=meanwhile):
        for step, new in ((lambda: claude_open_here(app, acc), {"theme": "dark"}), (lambda: unclaude(app, [acc]), {"verbose": True})):
            theme.update(new)
            step()
            assert not theme and new.items() <= read().items(), read()
    assert read() == {"model": "opus", "theme": "dark", "verbose": True} and not copied.exists(), read()
    # The Plannotator line the person wrote stays.
    notes.write_text(f"{PLANNOTATOR_RULE}\n")
    assert claude_open_here(app, acc) and not claude_added(app)[str(acc)]["rule"]
    unclaude(app, [acc])
    assert notes.read_text() == f"{PLANNOTATOR_RULE}\n"
    notes.unlink()
    # Read-only files are left as they are, and one of them doesn't stop an uninstall.
    if os.name == "nt" or os.geteuid():
        rc = H / ".zshenv"
        rc.write_text(f"x {CLAUDE_HOOK_MARK}\nmine\n")
        for f in (settings, rc):
            f.chmod(0o444)
        before = tree()
        assert not claude_open_here(app, acc) and msg("py.readOnly") in said(unhook_rules)[1] and tree() == before
        for f in (settings, rc):
            f.chmod(0o644)
        unhook_rules()
        assert rc.read_text() == "mine\n"
        rc.unlink()
    # The hook is a shell command: a folder's own signs stay as they are in it.
    if OS != "windows":
        odd = '/é "$HOME" `x`\\ \'/herdr'
        assert subprocess.run(["sh", "-c", f"printf %s {shq(odd)}"], capture_output=True, text=True, encoding="utf-8").stdout == odd
        # The request's hook: the script when it is there, from /. Nothing once an older version took it away, without node, or
        # with one that only the agent's folder has.
        away, told, was = H / odd[1:], [], settings.read_bytes()
        script = away / "bin/herdr-ask"
        away.mkdir(parents=True)
        write_setup(away, {"version": "1"})
        open_settings(away, acc)
        for there, path in ((False, script.parent), (True, script.parent), (True, H / "none"), (True, f"../{away.name}/bin")):
            if there and not script.exists():
                script.parent.mkdir(parents=True)
                for f in (script, script.with_name("node")):
                    f.write_text('#!/bin/sh\necho "$PWD" "$@"')
                    f.chmod(0o755)
            ran = subprocess.run(["/bin/sh", "-c", asks()[0]], capture_output=True, text=True, cwd=away, env={"PATH": str(path)})
            told.append((ran.returncode, ran.stdout, ran.stderr))
        assert told == [(0, "", ""), (0, "/ --hook\n", ""), (0, "", ""), (0, "", "")], told
        shutil.rmtree(away.parent)
        settings.write_bytes(was)
        copied.unlink()
    # Not touched by the setup: not even laid out again.
    settings.write_text('{"env":  {"PLANNOTATOR_PORT": "0"}}')
    unclaude(app, [acc])
    assert settings.read_text() == '{"env":  {"PLANNOTATOR_PORT": "0"}}'
    settings.write_text('{"enabledPlugins": 5}')
    assert claude_open_here(app, acc)
    unclaude(app, [acc])
    assert settings.read_text() == '{"enabledPlugins": 5}'
    # Unreadable, or JSON that isn't settings: one line, the file and its account as they are, and the rest goes on.
    calls = lambda: log.read_text().count(f"{acc} plugin") if log.exists() else 0
    no_node = mock.patch.object(shutil, "which", lambda c, real=shutil.which, **kw: None if c == "node" else real(c, **kw))
    log = H.parent / "claude.log"
    n = calls()
    for bad in (b"{nope", b"\xff\xfe{", b"[]", b"3", b"null", b'{"env": []}', b'{"hooks": null}', b'{"hooks": {"PostToolUse": {}}}', b'{"hooks": {"PermissionRequest": {}}}'):
        settings.write_bytes(bad)
        for step, key in ((lambda: claude_on(app, [str(acc), str(H / "work/later")]), "py.settingsLeft"), (lambda: unclaude(app, [acc]), "py.settingsKept")):
            out = said(step)[1]
            assert out.count(str(settings)) == 1 and msg(key, path=settings, error="|").split("|")[0] in out, (bad, out)
            assert settings.read_bytes() == bad and sorted(p.name for p in acc.iterdir()) == ["settings.json"], (bad, tree())
        assert str(acc) not in claude_added(app) and str(H / "work/later") in claude_added(app)
        with no_node:  # only the plugin would go in then
            assert str(settings) in said(lambda: claude_on(app, [str(acc)]))[1]
    assert calls() == n, "claude's own plugin command would write that file"
    # An error nobody foresaw in one account: named, and the next one has its turn.
    later, turn = H / "work/later", []
    with mock.patch.dict(globals(), claude_dirs=lambda _: [acc, later], open_settings=lambda _, d: turn.append(d) or (1 / 0 if d == acc else None)):
        code, out = said(lambda: claude_setup(app, False))
    assert code == 0 and turn == [acc, later] and out.count(str(settings)) == 1, (code, turn, out)
    # No Node.js: none of the hooks. Windows: not the request's.
    settings.write_text("{}")
    with no_node:
        assert claude_open_here(app, acc) and read() == {}, read()
    with mock.patch.dict(globals(), OS="windows"):
        assert claude_open_here(app, acc) and not asks() and len(read()["hooks"]["PostToolUse"]) == 1, read()
    unclaude(app, [acc])
    assert read() == {}, read()
    settings.unlink()
    # An install into another folder: nothing of the account changes, at the uninstall neither, and one line says so.
    other = H.parent / "rehearsal"
    (other / "bin").mkdir(parents=True)
    (H / ".zshenv").write_text(f"x {CLAUDE_HOOK_MARK}\n")
    write_setup(other, {"version": "1", "lang": "fr"})
    settings.write_text(json.dumps({"env": open_env(app), "enabledPlugins": {CLAUDE_PLUGIN: True}}))  # the real install's
    before = tree()
    unclaude(other, [acc])
    assert tree() == before, read()
    settings.unlink()
    before, line = tree(), msg("py.claudeElsewhere", home=other, own=app)
    (other / "bin/herdr-core-guard.ps1").write_text("")
    with mock.patch.dict(globals(), OS="windows"), mock.patch.object(subprocess, "run", side_effect=AssertionError("a logon task")):
        core_guard(other)
    for step in (lambda: set_agents(other, ["claude"], None), lambda: claude_on(other, [str(acc)]), lambda: uninstall(other)):
        code, out = said(step)
        assert code == 0 and out.count(line) == 1 and tree() == before, (code, out)
    assert own_home(app) and own_home(H / ".config/herdr-app") and not own_home(other)
    # $HERDR_APP_HOME on a trial folder: Herdr has only run from the default one. A Herdr that runs from there keeps it.
    main_home = H / ".config/herdr-app"
    main_home.mkdir(parents=True)
    (main_home / "window.json").write_text("{}")
    assert herdr_home() == main_home and not own_home(app)
    (app / "window.json").write_text("{}")
    assert herdr_home() == app and own_home(app)
    (app / DEV).mkdir()
    (app / DEV / "fed.json").write_text('{"files": {}}')
    assert not own_home(app)
    remove(app / DEV)
    (app / "window.json").unlink()
    shutil.rmtree(main_home)
    # One from before that rule had pointed an account at it: its uninstall takes that out.
    other.joinpath("bin").mkdir(parents=True, exist_ok=True)
    settings.write_text(json.dumps({"env": open_env(other), "hooks": {"PostToolUse": [{"hooks": [{"command": f'"{other / "bin" / "herdr-open-url"}" --hook'}]}]}}))
    unclaude(other, [acc, H / "work/later"])
    assert not settings.exists() and tree() == before, tree()
    (H / ".zshenv").unlink()
    acc.rmdir()


def private_checks(H):
    """The state files and the mods' settings are their owner's only after an install, and nothing else is touched."""
    from unittest import mock
    # The folder an install is made in gets the person's settings: closed to others from its first moment.
    rights, chmod = [], os.chmod
    with mock.patch.dict(globals(), rebuilt=lambda *_: None), mock.patch.object(os, "chmod", lambda p, mode, **kw: (rights.append((str(p), mode)), chmod(p, mode, **kw))):
        built = build(set())
    assert stat.S_IMODE(built.stat().st_mode) == 0o700 and not [m for p, m in rights if p == str(built) and m & 0o077], "an install's folder is open to others"
    assert (built / "settings.json").is_file() and (built / "bin").is_dir()
    remove(built)
    app, state = H / ".config/herdr-app", H / STATE
    ours = [app / "mods/ours/config.json", app / REMOVED_KEPT / "gone/config.json", app / "data/calendar-day.json",
            app / UNDONE, app / "setup.json", app / "data/pull-requests/config.json", app / "data/gh-project/config.json", app / "data/timesheet/config.json", app / "data/islands-spaces/config.json", state / "atimeus-2026-12.json",
            state / "temps-journal.jsonl", state / "open-urls", state / "viewed"]
    others = [app / "mods/mine/config.json", app / "mods/ours/main.js", app / "data/notes.json", state / "another.log", H / "away/tasks.json", H / "away/config.json"]
    closed = [app / "data/pull-requests", app / "data/gh-project", app / "data/timesheet", app / "data/islands-spaces", app / "data/changed-here.old-20260101-000000"]
    closed[-1].mkdir(parents=True)
    for f in ours + others:
        f.parent.mkdir(parents=True, exist_ok=True)
        f.write_text("x")
        f.chmod(0o644)
    write_setup(app, {"version": "1", "files": {"mods/ours/main.js": "", "mods/linked/main.js": "", "bin/x": ""}})
    (state / "tasks.json").symlink_to(H / "away/tasks.json")
    (app / "mods/linked").symlink_to(H / "away")
    os.mkfifo(state / "temps-pipe")  # opened without waiting for a writer
    (state / "temps-backup-1.json").write_text("x")
    (state / "temps-backup-1.json").chmod(0o400)
    modes = lambda files: [oct(f.stat().st_mode & 0o777) for f in files]
    for d in (state, app / "data", *closed):
        d.chmod(0o755)
    with mock.patch.dict(os.environ, HOME=str(H), HERDR_APP_HOME=str(app)):
        with mock.patch.object(os, "fchmod", side_effect=PermissionError("refused")):
            private_files(app)
        assert set(modes(ours)) == {"0o644"} and modes([state]) == ["0o755"]
        for _ in range(2):
            private_files(app)
            assert set(modes(ours)) == {"0o600"} and modes([state, state / "temps-backup-1.json"]) == ["0o700", "0o400"], modes(ours)
            assert modes([app / "data", *closed]) == ["0o755"] + ["0o700"] * len(closed)
            assert set(modes(others)) == {"0o644"}, modes(others)
        keep_config(app, "ours")
        assert modes([app / REMOVED_KEPT / "ours"]) == ["0o700"]
        # A copy of a private file is never open to others, in a folder that is.
        wide, account = [], H / "account"
        (account / "settings.json").parent.mkdir()
        (account / "settings.json").write_text('{"env": {"KEY": "x"}}')
        (account / "settings.json").chmod(0o600)
        (app / REMOVED_KEPT / "ours").chmod(0o755)
        (app / REMOVED_KEPT / "ours/config.json").unlink()
        with mock.patch.object(os, "chmod", lambda p, mode, **kw: (wide.append(str(p)) if os.stat(p).st_mode & 0o077 else None, chmod(p, mode, **kw))), \
                mock.patch.object(shutil, "which", lambda _: "/node"):
            keep_config(app, "ours")
            open_settings(app, account)
        assert not wide and modes([app / REMOVED_KEPT / "ours/config.json", account / CLAUDE_BACKUP]) == ["0o600"] * 2, wide
        # The folder itself a link to elsewhere: neither it nor its files; none yet: made private.
        state.rename(H / "moved")
        (H / "moved").chmod(0o755)
        (H / "moved/open-urls").chmod(0o644)
        state.symlink_to(H / "moved")
        private_files(app)
        assert modes([H / "moved", H / "moved/open-urls"]) == ["0o755", "0o644"]
        state.unlink()
        private_files(app)
        assert modes([state]) == ["0o700"]
        # A trial's folder leaves the account's alone.
        state.chmod(0o755)
        (H / "trial").mkdir()
        write_setup(H / "trial", {"version": "1"})
        assert modes([H / "trial/setup.json"]) == ["0o600"]
        private_files(H / "trial")
        assert modes([state]) == ["0o755"]
        # The backups: those from before, by the setup's own names only; the one being made; home's mode comes back.
        beside = lambda *ends: [app.with_name(f"herdr-app.{e}") for e in ends]
        copies = beside("backup-before-volchan-herd", "backup-avant-setup", "backup-20260101-000000", "removed-20260101-000000")
        theirs = beside("backup-mine", "backup-20260101-000000-mine", "removed-mine", "old")
        for d in copies + theirs:
            d.mkdir()
            d.chmod(0o755)
        for link in beside("backup-20260102-000000", "removed-20260102-000000"):
            link.symlink_to(theirs[0])
        with mock.patch.object(os, "fchmod", side_effect=PermissionError("refused")):
            private_files(app)
        assert set(modes(copies)) == {"0o755"}
        private_files(app)
        assert set(modes(copies)) == {"0o700"} and set(modes(theirs)) == {"0o755"}, modes(copies + theirs)
        app.chmod(0o750)
        before, rights[:] = set(app.parent.glob("herdr-app.backup-*")), []
        (app / "link").symlink_to("data")
        with mock.patch.object(os, "chmod", lambda p, mode, **kw: (rights.append(str(p)), chmod(p, mode, **kw))):
            said(backup, app)
        made, = set(app.parent.glob("herdr-app.backup-*")) - before
        assert modes([made]) == ["0o700"] and str(made / "data") in rights and str(made) not in rights, "a backup takes home's mode"
        assert os.readlink(made / "link") == "data"
        said(backup, H / "none")
        assert modes([H / "none.backup-before-volchan-herd"]) == ["0o700"]
        # What a copy brings is never more open than where it comes from, nor is the folder it is in: a renamed mod's file, a layout
        # that can't be read (over an older copy), the config from before.
        for f, mode in ((app / "mods/temps/key", 0o600), (app / "layouts/islands.json", 0o600), (app / "layouts/islands.json.broken", 0o644),
                        (copies[0] / "mods/key", 0o600), (copies[0] / "closed/open", 0o644)):
            f.parent.mkdir(parents=True, exist_ok=True)
            f.write_text("x")
            f.chmod(mode)
        (app / "mods/timesheet").mkdir()
        (copies[0] / "closed").chmod(0o700)
        wide, copy2, shut = [], shutil.copy2, lambda p: p.exists() and not p.stat().st_mode & 0o077

        def spied(a, b, **kw):
            wide.extend(str(q) for p, q in ((Path(a), Path(b)), (Path(a).parent, Path(b).parent)) if shut(p) and not shut(q))
            return copy2(a, b, **kw)
        with mock.patch.object(shutil, "copy2", spied):
            said(migrate, app)
            said(put_layout, app, {"id": "root"}, [], lambda _: True, None)
            assert modes([app / "mods/timesheet/key", app / "layouts/islands.json.broken"]) == ["0o600"] * 2
            assert modes([set_aside(app, copies[0])[0], app]) == ["0o700", "0o750"]
        assert not wide and modes([app / "mods/key", app / "closed", app / "closed/open"]) == ["0o600", "0o700", "0o644"], wide
        # Files that can't be put back (Windows: held by Herdr): the uninstall names each with its copy, once all the others are
        # back, and leaves no empty file in their place.
        for f in copies[0] / "closed/new", copies[0] / "alone":
            f.write_text("theirs")
        copied = {p.relative_to(copies[0]) for p in copies[0].rglob("*")}
        (copies[0] / "closed").chmod(0o500)
        held = {str(copies[0] / f): str(app / f) for f in ("alone", "closed/new", "closed/open")}
        (app / "alone").unlink(missing_ok=True)

        def busy(a, b, **kw):
            if str(a) in held:
                raise PermissionError(13, "held", str(b))
            return copy2(a, b, **kw)
        (app / "setup.json").write_text('{"version": "1"}')
        with mock.patch.object(shutil, "copy2", busy), mock.patch.dict(globals(), unclaude=lambda _: None, unhook_rules=lambda: None, uncore_guard=lambda: None):
            code, out = said(uninstall, app)
        removed = max(app.parent.glob("herdr-app.removed-*"), key=lambda p: p.stat().st_mtime)
        lines = "\n".join(msg("py.notBack", file=f, copy=c, error=f"[Errno 13] held: {f!r}") for c, f in held.items())
        assert code == 1 and out.startswith(msg("py.uninstalledPartly", n=3, files=lines, command="|", path="").split("|")[0]) and (removed / "setup.json").is_file(), (code, out)
        assert copied - {p.relative_to(app) for p in app.rglob("*")} == {Path("alone"), Path("closed/new"), Path("closed/open")} and modes([app / "closed"]) == ["0o500"], "a file that fails keeps others from coming back"
        # What was there before the copy stays, a pipe or a folder too, with its rights.
        for make, mode in (os.mkfifo, 0o600), (os.mkdir, 0o755):
            there = app / make.__name__
            make(there, mode)
            was = there.stat().st_mode
            try:
                copy_closed(str(copies[0] / "alone"), str(there))
                raise AssertionError(f"{there.name}: a file was copied there")
            except OSError:
                assert there.exists() and there.stat().st_mode == was, f"{there.name}: a copy that fails changed what it didn't make"
        # Nor the backup itself, when it can't be read.
        def shut_backup(p=".", real=os.listdir):  # that folder alone: Path.iterdir() calls it too, up to Python 3.12
            if str(p) == str(copies[0]):
                raise PermissionError(13, "held", "x")
            return real(p)
        with mock.patch.object(os, "listdir", shut_backup):
            assert set_aside(app, copies[0])[1] == [(str(copies[0]), str(app), "[Errno 13] held: 'x'")]
        # Windows: inherited() refuses a mode.
        shutil.rmtree(state)
        with mock.patch.dict(globals(), OS="windows"):
            write_setup(app, {"version": "1"})
            private_files(app)
            said(backup, H / "none-there")
            said(backup, app)
            set_aside(app, None)
        assert state.is_dir() and (H / "none-there.backup-before-volchan-herd").is_dir()


def held_checks(t):
    """An uninstall while a program holds a file, unread or not, or works in a folder, as Windows refuses it: only that stays, it
    is named, and the next run finishes. Nothing is lost on the way."""
    from unittest import mock
    files = lambda d: {p.relative_to(d).as_posix(): p.read_text() for p in d.rglob("*") if p.is_file()}
    held, shut, real = set(), set(), {n: getattr(os, n) for n in ("rename", "unlink", "rmdir")}

    def guarded(name, inside=False):
        def call(p, *a, **kw):
            here = Path(p) if not kw.get("dir_fd") else next((h for h in held if h.name == str(p)), Path(p))  # rmtree's
            if any(h == here or inside and here in h.parents for h in held):
                raise PermissionError(13, "held", str(p))
            return real[name](p, *a, **kw)
        return call

    def copy2(a, b, *args, copy2=shutil.copy2, **kw):
        if {Path(a), Path(b)} & shut:
            raise PermissionError(13, "held", str(a))
        return copy2(a, b, *args, **kw)
    before = {"keys.json": "mine", "mods/mine/main.js": "mine", "data/note": "mine"}
    now = {**before, "keys.json": "setup", "setup.json": '{"version": "1"}', "mods/a/a.js": "a", "mods/held/x.js": "x", "mods/held/lib/y.js": "y", "bin/run": "run",
           "mods/mine/main.js": "mine, changed", "data/later": "mine too"}
    calls = {n: guarded(n, n == "rename") for n in real}
    with mock.patch.multiple(os, **calls), mock.patch.object(shutil, "copy2", copy2), \
            mock.patch.dict(globals(), unclaude=lambda _: None, unhook_rules=lambda: None, uncore_guard=lambda: None):
        for n, (what, unread, stays) in enumerate(((["mods/held/x.js"], False, 1), (["mods/held/x.js", "bin/run"], True, 2), (["mods/mine/main.js"], False, 0),
                                                   (["mods/mine/main.js", "keys.json"], True, 2), (["mods/held/lib"], False, 1))):
            home = t / f"held{n}" / "app"
            for root, content in (home, now), (first_backups(home)[0], before):
                for rel, text in content.items():
                    (root / rel).parent.mkdir(parents=True, exist_ok=True)
                    (root / rel).write_text(text)
            held.update(home / rel for rel in what)
            shut.update(held if unread else ())
            go = lambda: said(run, ["--uninstall", "--home", str(home), "--lang", "en"])
            code, out = go()
            clean, removed = not code, dated(home, "removed")
            aside, left = files(removed[0]), {rel: now[rel] for rel in what if rel in now and stays}
            assert code == bool(stays) and files(home) == {**before, **left}, (what, code, out, files(home))
            assert {**now, **{rel: aside.get(rel) for rel in now if not (unread and rel in what)}} == now, (what, "not in the copy")
            assert (home / "mods/held/lib").is_dir() == ("mods/held/lib" in what) and not (home / "mods/a").exists(), what
            assert sum(str(home / rel) in out for rel in what) == stays, out
            (home / "data/since").write_text("since")
            if stays:
                assert f"--uninstall --home \"{home}\"" in out, out
                again = files(home), files(removed[0])
                assert go()[0] == 1 and (files(home), files(removed[0])) == again, (what, "a second run, still held")
                for rel in left:  # the program writes it before it lets go
                    (home / rel).write_text("later")
                held.clear(), shut.clear()
                code, out = go()
                clean, kept = not code, set(files(removed[0]).values())
                assert (not left or "later" in kept) and {aside[rel] for rel in left if rel in aside} <= kept, (what, "what it held is lost")
            assert clean and files(home) == {**before, "data/since": "since"} and not (home / "mods/held").exists(), (what, code, out, files(home))
            assert dated(home, "removed") == removed and go()[0] == msg("py.notInstalled", home=home) and "data/since" in files(home), what
            held.clear(), shut.clear()
        # A link, or a junction, that can't be moved: what it leads to is the person's, and stays there.
        away, home = t / "away", t / "linked"
        away.mkdir(), home.mkdir()
        (away / "file").write_text("mine")
        if os.name == "nt":
            import _winapi
            _winapi.CreateJunction(str(away), str(home / "link"))
        else:
            (home / "link").symlink_to(away)
        held.add(home / "link")
        assert [p for p, *_ in move_aside(home / "link", t / "moved")] == [home / "link"] and files(away) == {"file": "mine"}
        held.clear()
        (t / "over").mkdir()
        (home / "sub").mkdir()
        (home / "sub/file").write_text("setup")
        os.rename(home / "link", t / "over/sub")
        assert move_aside(home / "sub", t / "over/sub") == [] and files(away) == {"file": "mine"}, "the copy's own link was entered"

        def begun(name, now, before, left=None):
            """A home, its first backup, and the list a last uninstall left."""
            home = t / name / "app"
            for root, content in (home, now), (first_backups(home)[0], before):
                for rel, text in content.items():
                    (root / rel).parent.mkdir(parents=True, exist_ok=True)
                    (root / rel).write_text(text)
            if left is not None:
                (home.parent / "app.removed-20260101-000000").mkdir()
                (home.parent / "app.removed-20260101-000000" / LEFT).write_text(json.dumps(left))
            return home, lambda: said(run, ["--uninstall", "--home", str(home), "--lang", "en"])
        # A list that leads out of the folder, or holds anything else, is no list.
        for n, bad in enumerate(("../mine", str(t / "out1/mine"), 3)):
            home, go = begun(f"out{n}", {"keys.json": "k"}, {"keys.json": "mine"}, [bad])
            (home.parent / "mine").write_text("mine")
            assert go()[0] == msg("py.notInstalled", home=home) and (home.parent / "mine").read_text() == "mine" and files(home) == {"keys.json": "k"}, bad
        if os.name != "nt":  # links need a right there
            # A folder that became a link since: named, never entered.
            home, go = begun("since", {"keys.json": "k"}, {"mods/x/file": "before"}, ["mods/x/file"])
            (home / "mods").mkdir()
            (home / "mods/x").symlink_to(away)
            code, out = go()
            assert code == 1 and str(home / "mods/x/file") in out and files(away) == {"file": "mine"}, (code, out)
            # Links that stay where the backup has a file and a folder: not written through, and put back once let go.
            home, go = begun("links", {"setup.json": "{}"}, {"f": "before", "d/file": "before"})
            (home / "f").symlink_to(away / "file"), (home / "d").symlink_to(away)
            held.update((home / "f", home / "d"))
            for _ in range(2):
                assert go()[0] == 1 and files(away) == {"file": "mine"}, "a link was followed"
            held.clear()
            code, out = go()
            assert code == 0 and files(home) == {"f": "before", "d/file": "before"} and files(away) == {"file": "mine"}, (code, out)
            assert sorted(p.name for p in dated(home, "removed")[0].iterdir()) == ["d", "f", "setup.json"]
            # Links in the copy, where a file comes later: not entered either.
            home, go = begun("aside", {"mods/x/file": "later"}, {"mods/x/file": "before"}, ["mods/x/file"])
            aside = dated(home, "removed")[0]
            (aside / "mods").mkdir()
            (aside / "mods/x").symlink_to(away)
            assert go()[0] == 0 and files(away) == {"file": "mine"} and files(aside) == {"mods/x.old/file": "later"} and files(home) == {"mods/x/file": "before"}
            # Nor looked through: one that leads where this account can't go, as a junction that Windows doesn't trust, stops nothing.
            (t / "closed/in").mkdir(parents=True)
            for n, link in enumerate(("mods", "mods/x")):
                home, go = begun(f"closed{n}", {"mods/x/file": "later"}, {"keys.json": "mine"}, ["mods/x/file"])
                aside = dated(home, "removed")[0]
                (aside / link).parent.mkdir(exist_ok=True)
                (aside / link).symlink_to(t / "closed/in")
                (t / "closed").chmod(0)
                code, out = go()
                (t / "closed").chmod(0o700)
                assert code == 0 and not (home / "mods").exists(), (link, code, out)
                assert [*files(aside).values()] == ["later"] and is_link(aside / link) and not any((t / "closed/in").iterdir()), link
        # A folder held once all that was left in it is gone: named once too.
        home, go = begun("empty", {"data/since": "since"}, {"keys.json": "mine"}, ["a/x", "a/y"])
        (home / "a").mkdir()
        held.add(home / "a")
        code, out = go()
        assert code == 1 and out.count(f"  {home / 'a'}: ") == 1, (code, out)
        held.clear()
        assert go()[0] == 0 and not (home / "a").exists()
        # Held where the backup has another kind of thing, a file for a folder or a folder for a link: named once at each run, then
        # put back.
        for n, (now, before, what) in enumerate((({"a": "setup"}, {"a/x": "mine"}, "a"), ({"a/x": "setup"}, {"b/x": "mine"}, "a"),
                                                 ({"a/x": "setup"}, {"b/x": "mine"}, "a/x"))[:1 if os.name == "nt" else 3]):
            home, go = begun(f"kind{n}", {"setup.json": "{}", **now}, before)
            first = first_backups(home)[0]
            if n:
                (first / "a").symlink_to(away)
            held.add(home / what)
            for _ in range(2):
                code, out = go()
                assert code == 1 and out.count(f"  {home / what}: ") == 1 and files(away) == {"file": "mine"}, (n, code, out)
            held.clear()
            code, out = go()
            assert code == 0 and files(home) == before and is_link(home / "a") == bool(n) and "setup" in files(dated(home, "removed")[0]).values(), (n, code, out)
        # Killed at any moment, it is run again to its end, and the list of an older uninstall is no longer read.
        for n in range(6):
            home, go = begun(f"killed{n}", {"setup.json": "{}", "keys.json": "setup", "mods/a": "a", "data/n": "n"}, {"keys.json": "mine"}, ["data"])
            left = [n]

            def dies(real):
                def call(*a, **kw):
                    left[0] -= 1
                    if left[0] < 0:
                        raise KeyboardInterrupt
                    return real(*a, **kw)
                return call
            with mock.patch.object(os, "rename", dies(os.rename)), mock.patch.object(shutil, "copy2", dies(shutil.copy2)), contextlib.suppress(KeyboardInterrupt):
                go()
            if left[0] < 0:
                code, out = go()
                assert code == 0, (n, out)
            kept = [text for d in dated(home, "removed") for text in files(d).values()]
            assert files(home) == {"keys.json": "mine"} and {"{}", "setup", "a", "n"} <= set(kept), (n, files(home), kept)
            assert len(dated(home, "removed")) == (2 if n else 3), (n, "one uninstall, two folders")
            assert not any((d / LEFT).exists() for d in dated(home, "removed")) and go()[0] == msg("py.notInstalled", home=home), n


def tab_checks(t):
    """An uninstall in a tab of Herdr: how each end reads, what Enter and Ctrl+C do, and the layout Herdr is left on. Herdr is a
    stand-in that writes the layout it shows again once it is moved, as the real one does."""
    from unittest import mock
    files = lambda d: {p.relative_to(d).as_posix(): p.read_text() for p in d.rglob("*") if p.is_file()}
    own, write = own_dir, write_atomic
    set_lang(["--lang", "en"], t)
    before = {"shared.json": '{"layout": "mine"}', "layouts/main.json": "main", "layouts/mine.json": "mine", "data/note": "mine"}
    now = {**before, "setup.json": '{"version": "1", "lang": "en", "files": {"layouts/islands.json": "x"}}', "shared.json": '{"layout": "islands"}', "layouts/islands.json": "setup", "mods/a/a.js": "a"}
    full, close, again = OSError(errno.ENOSPC, "No space left on device"), "Enter: close this tab", "Enter: try again · Ctrl+C: close"

    def begun(name, before=before):
        home = t / name / "her dr"
        for root, content in (home, now), (first_backups(home)[0], before):
            for rel, text in content.items():
                (root / rel).parent.mkdir(parents=True, exist_ok=True)
                (root / rel).write_text(text)
        return home

    def go(home, *keys, args=("--restart", "--wait", "--lang", "en"), fails={}, shown="islands", **changed):
        """What is said, and what Herdr is asked. keys: what is done at each question, then Enter, or Ctrl+C (an exception).
        fails: what Herdr's commands raise. shown: Herdr's layout."""
        shown, asked, away, keys, in_memory = [shown], [], [0], list(keys), [shown] * (shown == "islands")
        clicks = [None]  # those of the shown layout, read when it is switched to

        def save():
            if clicks[0]:
                (home / "layouts/.state").mkdir(parents=True, exist_ok=True)
                (home / f"layouts/.state/{shown[0]}.json").write_text(clicks[0])

        def herdr(at, *a, timeout=10):
            assert at == home, at
            if away[0]:
                away[0] -= 1
                raise subprocess.CalledProcessError(1, "herdr-app")
            if a == ("status",):
                if "status" in fails:
                    raise fails["status"]
                save()
                if in_memory:
                    (home / "layouts/.state").mkdir(exist_ok=True)
                    for f in (home / "layouts/islands.json", home / "layouts/.state/islands.json"):
                        f.write_text("again, by Herdr")
                return json.dumps({"layout": shown[0]})
            asked.append(" ".join(a[1:]))
            for command in {a[1], asked[-1]} & {*fails}:
                raise fails[command]
            if a[1] == "layout.switch":
                name = json.loads(a[2])["name"]
                assert name == "main" or (home / "layouts" / f"{name}.json").exists(), name  # main: Herdr has its own
                save()
                shown[0], state = name, home / f"layouts/.state/{name}.json"
                clicks[0] = state.read_text() if state.exists() else None
                in_memory.clear()
            elif a[1] == "app.restart":
                save()
                (home / "shared.json").write_text(json.dumps({"layout": shown[0]}))
                away[0] = 2
                in_memory.clear()

        def key(*_):
            k = keys.pop(0)
            if isinstance(k, BaseException):
                raise k
            k()

        def hc(cmd, stdout, stderr, timeout):
            assert stdout == stderr == subprocess.DEVNULL and timeout, "Ctrl+C is ignored: hc must not be waited for without end"
            asked.append(" ".join([Path(cmd[0]).stem, *cmd[1:]]))
        was = signal.signal(signal.SIGINT, signal.default_int_handler)
        try:
            with mock.patch.dict(globals(), {"unclaude": lambda _: None, "unhook_rules": lambda: None, "uncore_guard": lambda: None, "herdr_app": herdr, **changed}), \
                    mock.patch.dict(os.environ, HC_TERMINAL_ID="t9"), mock.patch("builtins.input", key), \
                    mock.patch.object(subprocess, "run", hc):
                code, out = said(run, ["--uninstall", *args, "--home", str(home)])
        finally:
            signal.signal(signal.SIGINT, was)  # a tab that closes ignores Ctrl+C
        assert not keys, (out, keys)
        return code, out, asked
    enter, ctrl_c = lambda: None, KeyboardInterrupt()
    ended = ['layout.switch {"name": "main"}', 'layout.switch {"name": "main"}', 'layout.switch {"name": "mine"}', "app.restart", 'pane.focus {"terminal": "t9"}', "hc kill t9"]

    home = begun("done")
    code, out, asked = go(home, enter)
    removed, = dated(home, "removed")
    assert not code and asked == ended and files(home) == before, (out, asked, files(home))
    lines = [line.rsplit("\r", 1)[-1] for line in out.split("\n")]  # as they stay on screen
    assert lines == ["Uninstalling Volchan's Herd", "", f"✓ {msg('py.tabClaude')}", f"✓ {msg('py.tabMoved')}", "", msg("py.uninstalled", path=removed),
                     "", "Herdr restarted.", "", close, ""], lines
    # Herdr had left the setup's layout before it moved: its text can be read all along, and nothing is written again.
    assert files(removed) == {**now, **{f: b for f, b in files(removed).items() if f.startswith("layouts/.state/main")}}, files(removed)
    # By hand: the same layout, the same words as ever, and no terminal is closed.
    home = begun("hand")
    code, out, asked = go(home, args=("--restart", "--lang", "en"), own_home=lambda _: True)
    assert (code, out, asked) == (0, msg("py.uninstalled", path=dated(home, "removed")[0]) + "\n", ended[:4]) and files(home) == before, (out, asked)
    home = begun("still")
    assert go(home, args=("--lang", "en"))[2] == [] and files(home) == before, "without --restart, Herdr is asked nothing"
    # The person's own layout of the same name comes back as it was.
    theirs = {**before, "shared.json": '{"layout": "islands"}', "layouts/islands.json": "mine too"}
    home = begun("theirs", theirs)
    asked = go(home, enter)[2]
    assert files(home) == theirs and asked[:3] == [*ended[:2], 'layout.switch {"name": "islands"}'], (files(home), asked)
    # The person's own main too: Herdr, on it while the config moved, had it as it was under the setup.
    for layout in "main", "mine":
        theirs = {**before, "shared.json": f'{{"layout": "{layout}"}}', "layouts/terminals.json": "Herdr's", "layouts/.state/main.json": "mine"}
        home = begun(f"main-{layout}", theirs)
        (home / "layouts/.state").mkdir()
        (home / "layouts/.state/main.json").write_text("clicked since")
        code, out, asked = go(home, enter)
        assert files(home) == theirs and files(dated(home, "removed")[0])["layouts/.state/main.json"] == "clicked since", (layout, files(home), asked)
    # No backup: nothing was put back.
    out = go(begun("none", {}), enter)[1]
    assert "✓ Config moved\n" in out and msg("py.tabMoved") not in out and "No backup from before the setup" in out, out

    # A file held: named, with what to do; Enter tries again, and Herdr's layout is no longer touched.
    home, held, unlink, rename = begun("held"), [True], os.unlink, os.rename

    def stays(real):
        def call(p, *a, **kw):
            if held and ("a.js" in str(p) or Path(p) in (home / "mods", home / "mods/a")):
                raise PermissionError(13, "held", str(p))
            return real(p, *a, **kw)
        return call
    with mock.patch.object(os, "unlink", stays(unlink)), mock.patch.object(os, "rename", stays(rename)):
        code, out, asked = go(home, enter, held.clear, enter)
    command = f'configure.py" --uninstall --restart --home "{home}" --lang en'
    assert out.count(f"  {home / 'mods/a/a.js'}: to take away (held)") == 2 and out.count("then press Enter.") == 2 and out.count(command) == 2, out
    assert out.count(again) == 2 and out.count(close) == 1 and out.count("Herdr restarted.") == 3 and out.endswith(close + "\n"), out
    assert asked == [*ended[:3], *ended[3:5] * 3, ended[5]] and files(home) == before and len(dated(home, "removed")) == 1, (asked, files(home))

    # Refused (a clone followed by --dev): said, nothing is changed; Enter once it is stopped.
    home, following = begun("refused"), [True]
    out = go(home, lambda: following.clear(), enter, watched=lambda _: bool(following))[1]
    assert msg("dev.running", home=home) + f"\n\n{again}" in out and out.endswith(close + "\n") and files(home) == before, out
    home = begun("refused-left")
    assert go(home, ctrl_c, watched=lambda _: True)[2] == ["hc kill t9"] and files(home) == now, "a refusal then Ctrl+C"

    # Windows, once a step was stopped by Ctrl+C: the next one ends the question with EOFError, then comes as KeyboardInterrupt,
    # here before each line that follows in turn, until Ctrl+C is ignored.
    code, sigint, default = in_tab.__code__, signal.SIGINT, signal.default_int_handler
    for nth in range(1, 50):
        lines = []

        def then(frame, event, _, now=signal.getsignal):  # patched globals are empty for a moment: it uses none
            if event == "line" and frame.f_code.co_filename == code.co_filename and now(sigint) is default:
                lines.append(frame.f_lineno)
                if len(lines) == nth:
                    raise KeyboardInterrupt
            return then

        def eof():
            frame = sys._getframe()
            while frame.f_code is not code:
                frame = frame.f_back
            frame.f_trace = then
            sys.settrace(then)
            raise EOFError
        try:
            asked = go(begun(f"late-{nth}"), eof, watched=lambda _: True)[2]
        finally:
            sys.settrace(None)
        assert asked == ["hc kill t9"], (lines, asked)
        if len(lines) < nth:
            break
    assert 1 < nth < 49, "Ctrl+C never came, or was never ignored"

    # Stopped midway, by a full disk or by Ctrl+C: where the config is, and Enter finishes.
    for name, error, why, do in ("full", full, "No space left on device", "Free some space, then press Enter."), ("cut", KeyboardInterrupt(), "Ctrl+C", "To finish, press Enter."):
        home, calls = begun(name), [3]

        def stopped(*a, **kw):  # the third folder made: setup.json is moved
            calls[0] -= 1
            if not calls[0]:
                raise error
            return own(*a, **kw)
        out = go(home, enter, enter, own_dir=stopped)[1]
        said_there = "\n".join([msg("py.uninstallStopped", error=why), msg("py.stoppedPart", path=dated(home, "removed")[0]), "", do])
        assert said_there in out and out.count(again) == 1 and out.endswith(close + "\n") and files(home) == before, (name, out)
        assert len(dated(home, "removed")) == 1, name

    # Stopped before the config moved, or before Herdr is asked to restart, in a tab or by hand: the command said there does it.
    by_hand, slow = ("--restart", "--lang", "en"), subprocess.TimeoutExpired("herdr-app", 30)

    def pressed_again(home, real=uninstalled):
        signal.raise_signal(signal.SIGINT)
        return real(home)
    for i, (args, at) in enumerate((args, at) for args in (("--restart", "--wait", "--lang", "en"), by_hand) for at in (ended[0], ended[2])):
        home, tab = begun(f"cut-layout-{i}"), "--wait" in args
        code, out, _ = go(home, *[ctrl_c] * tab, args=args, fails={at: KeyboardInterrupt()}, **{} if tab else {"uninstalled": pressed_again})
        cut, command = msg("py.uninstallStopped", error="Ctrl+C"), uninstall_again(home, True)
        if tab:
            assert cut in out and again in out and out.count(command) == 1, out
        else:
            where = [msg("py.stoppedWhole")] if at == ended[0] else []  # else it was said: the config is back
            assert code == "\n".join([cut, *where, msg("py.restartLater", command=command)]), code
        code, _, asked = go(home, args=by_hand)
        assert not code and asked == ended[at == ended[2]:4] and files(home) == before and sum(any(d.iterdir()) for d in dated(home, "removed")) == 1, (asked, files(home))
        assert not (dated(home, "removed")[0] / LEFT).exists(), "still something left to do"
    home, write_note = begun("cut-done"), note_left

    def last_note(removed, paths):
        write_note(removed, paths)
        if not paths:
            raise KeyboardInterrupt
    assert go(home, args=("--lang", "en"), note_left=last_note)[0] == 0 and files(home) == before, "by hand: stopped once all was done"
    # Herdr doesn't answer: said, with what to do, and the restart stays to be done: by Enter, or once Herdr was opened again, on
    # main as the setup's layout has no mods.
    no_answer = msg("py.restartFailed", error=msg("py.noAnswer"))
    home, fails = begun("hung"), {"layout.switch": slow, "app.restart": slow}
    out = go(home, fails.clear, enter, fails=fails)[1]
    assert f"{no_answer}\n\n{msg('py.stoppedAgain', command=uninstall_again(home, True))}\n\n{again}\n" in out and out.endswith(close + "\n"), out
    assert files(home) == before and "again, by Herdr" in files(dated(home, "removed")[0]).values() and not unfinished(home), files(home)
    home = begun("hung-hand")
    code, out, _ = go(home, args=by_hand, own_home=lambda _: True, fails={"layout.switch": slow, "app.restart": slow})
    assert code == 0 and out.endswith(f"{no_answer}\n{msg('py.restartLater', command=uninstall_again(home, True))}\n") and unfinished(home), (code, out)
    was = files(home)
    assert go(home, args=("--lang", "en"))[:3:2] == (0, []) and files(home) == was and not unfinished(home), "without --restart, Herdr's part is given up"
    note_left(dated(home, "removed")[0], [RESTART])
    assert was != before and go(home, args=by_hand, shown="main")[2] == ended[1:4] and files(home) == before and not unfinished(home), files(home)
    home = begun("hung-restart")
    assert go(home, args=by_hand, fails={"app.restart": slow})[0] == 0 and unfinished(home), "a restart that wasn't answered"
    # Herdr is closed: nothing is left to do, it opens on the layout from before.
    home, gone = begun("closed"), subprocess.CalledProcessError(2, "herdr-app", stderr=b"herdr-app: no Herdr window")
    code, out, _ = go(home, args=by_hand, own_home=lambda _: True, fails={"layout.switch": gone, "status": gone})
    assert code == 0 and out.splitlines()[1:] == [msg("py.restartFailed", error="herdr-app: no Herdr window")] and files(home) == before and not unfinished(home), (code, out)
    # A file held and no restart: the next uninstall takes the file away and puts the layout back; the one after, no layout.
    home, held = begun("held-hung"), [True]
    with mock.patch.object(os, "unlink", stays(unlink)), mock.patch.object(os, "rename", stays(rename)):
        assert go(home, args=by_hand, fails={"layout.switch": slow, "app.restart": slow})[0] == 1 and RESTART in unfinished(home)[1][0].as_posix()
        assert go(home, args=by_hand)[2] == ended[1:4] and [p.as_posix() for p in unfinished(home)[1]] == ["mods/a/a.js"], unfinished(home)
        held.clear()
        assert go(home, args=by_hand, shown="mine")[2] == ended[3:4] and files(home) == before and not unfinished(home), files(home)
    # Once Herdr is asked to restart, Ctrl+C has nothing left to stop.
    home = begun("cut-restarting")
    out = go(home, enter, fails={"pane.focus": KeyboardInterrupt()})[1]
    assert msg("py.uninstallStopped", error="Ctrl+C") not in out and out.endswith(close + "\n") and not unfinished(home), out
    # Its tab can't be shown: Herdr restarted all the same.
    clock = [0]
    with mock.patch.object(time, "sleep", lambda s: clock.__setitem__(0, clock[0] + 1)), mock.patch.object(time, "monotonic", lambda: clock[0]):
        out = go(begun("no-tab"), enter, fails={"pane.focus": subprocess.CalledProcessError(1, "herdr-app")})[1]
    assert "Herdr restarted." in out and clock[0] < 20, (clock, out)

    # The list of what is left can't be written at first: nothing moves, in a tab or by hand.
    def no_list(path, *a, **kw):
        if Path(path).name == LEFT:
            raise full
        return write(path, *a, **kw)
    home = begun("nothing")
    out = go(home, ctrl_c, write_atomic=no_list)[1]
    assert f"{msg('py.uninstallStopped', error='No space left on device')}\n{msg('py.stoppedWhole')}\n\nFree some space, then press Enter." in out and again in out, out
    assert files(home) == now and not dated(home, "removed"), "moved without a list of what is left"
    code, out, asked = go(home, args=("--restart", "--lang", "en"), own_home=lambda _: True, write_atomic=no_list)
    assert (code, out, asked) == (f"{msg('py.uninstallStopped', error='No space left on device')}\n{msg('py.stoppedWhole')}", "", []), (code, out, asked)
    assert files(home) == now and not dated(home, "removed"), "by hand: moved without a list of what is left"


def checks():
    from unittest import mock
    set_lang(["--lang", "fr"], Path(os.devnull))
    assert msg("py.backup", path="x") == "Sauvegarde\u00a0: x"
    global OS
    os_was, env_was = OS, {k: os.environ.pop(k, None) for k in ("LC_ALL", "LC_MESSAGES", "LANG")}
    OS = "linux"
    for value, want in (("C", "en"), ("", "en"), ("fr_FR.UTF-8", "fr"), ("de_DE", "en"), ("POSIX", "en")):
        os.environ["LANG"] = value
        assert system_lang() == want, (value, system_lang())
    OS = os_was
    for k, v in env_was.items():
        os.environ.pop(k, None) if v is None else os.environ.__setitem__(k, v)
    # The end of a first install: what is in place, then what was replaced.
    with tempfile.TemporaryDirectory() as t, mock.patch.dict(globals(), font_there=lambda: True):
        me = Path(t) / "home" / "me" / ".config" / "herdr-app"
        me.with_name("herdr-app.backup-before-volchan-herd").mkdir(parents=True)
        got = recap(me, {"agents": ["claude", "codex"]}, ["AGENTS.md", "keys.json"])
        want = [f"ok  Config d'avant le setup sauvegardée\u00a0: {me}.backup-before-volchan-herd", "ok  Herdr, police, disposition islands",
                f"ok  Agents trouvés et réglés\u00a0: {AGENTS['claude']['name']}, {AGENTS['codex']['name']}", "!   AGENTS.md, keys.json remplacés (les anciens sont dans la sauvegarde)"]
        assert got == want, got
        assert recap(Path("/home/me/.config/herdr-app"), {"agents": ["claude"]}, [], first=False) == ["ok  Herdr, police, disposition islands"]
    # A failed check blames GitHub not answering, never a private repository.
    assert msg("py.checkFailed") == "GitHub ne répond pas\u00a0: nouvel essai dans 2 min"
    assert not any("py.repoDenied" in json.loads((REPO / "setup" / "i18n" / f"{lang}.json").read_text(encoding="utf-8")) for lang in ("fr", "en"))
    # The doctor tells classic Outlook only on Windows, and gh's sign-in only when gh is there.
    global outlook_installed, gh_signed_in, which, font_dir, agents_found
    saved = OS, outlook_installed, gh_signed_in, which, font_dir
    outlook_installed, gh_signed_in = (lambda: True), (lambda: False)
    with tempfile.TemporaryDirectory() as t:
        for os_name in ("windows", "macos", "linux"):
            OS = os_name
            for gh in (None, "/usr/bin/gh"):
                which = lambda c, gh=gh: gh if c == "gh" else None
                font_dir = lambda: Path(t)
                doc = doctor(Path(t) / "home" / "me")
                assert "node" in doc["tools"], doc["tools"]  # browser rules need it
                assert ("outlook" in doc["tools"]) == (os_name == "windows") and doc["tools"].get("outlook", True), doc["tools"]
                assert doc.get("gh_auth", "absent") == (False if gh else "absent"), doc.get("gh_auth")
                # Pre-checked at the welcome: recommended and nothing missing; the calendar where it reads one by itself.
                rec = {m["id"] for m in doc["mods"] if m["recommended"]}
                assert {"filetree", "revive"} <= rec and not rec & {"timesheet", "session-bar", "port-forward"}, rec
                assert ("pull-requests" in rec) == bool(gh) and ("calendar-day" in rec) == (os_name != "linux"), (os_name, rec)
        OS, outlook_installed = "windows", (lambda: False)
        assert not any(m["recommended"] for m in doctor(Path(t) / "home" / "me")["mods"] if m["id"] == "calendar-day")
    OS, outlook_installed, gh_signed_in, which, font_dir = saved
    # A Herdr newer than the tested version is said, never a stop: below, equal, above, unreadable.
    for have, tested, want in (("0.1.20", "0.1.21", None), ("0.1.9", "0.1.21", None), ("0.1.21", "0.1.21", None), ("0.1.22", "0.1.21", "0.1.21"),
                               ("0.2.0", "0.1.21", "0.1.21"), (None, "0.1.21", None), ("0.1.22", "soon", None), ("0.1.22", None, None)):
        with mock.patch.dict(CATALOGUE, tested_herdr=tested):
            assert untested_herdr(have) == want, (have, tested)
    odd = UnicodeDecodeError("utf-8", b"\xff", 0, 1, "invalid start byte")
    for answer, want in ((mock.Mock(stdout="herdr-app 0.1.21\n"), "0.1.21"), (mock.Mock(stdout="herdr-app dev"), None), (odd, None)):
        with mock.patch.dict(globals(), which=lambda c: c), mock.patch.object(subprocess, "run", side_effect=[answer]):
            assert herdr_version() == want, answer
    with tempfile.TemporaryDirectory() as t, mock.patch.dict(globals(), which=lambda c: f"/usr/bin/{c}", too_old=lambda: [],
            herdr_version=lambda: "999.0", gh_signed_in=lambda: True, outlook_installed=lambda: False):
        doc = doctor(Path(t))
        assert doc["herdr_untested"] and doc["ok"], doc
    tree = {"id": "root", "type": "row", "children": [
        {"id": "a", "type": "block"},
        {"id": "s", "type": "stack", "active": "x", "children": [{"id": "x", "type": "block"}, {"id": "y", "type": "block"}]},
        {"id": "c", "type": "column", "children": [{"id": "z", "type": "block"}]}]}
    base = b"a\nb\nc\nd\ne\n"
    assert merge3(b"A\nb\nc\nd\ne\n", base, b"a\nb\nc\nd\nE\n") == (b"A\nb\nc\nd\nE\n", 0)
    assert merge3(b"a\r\nX\r\nc\r\nd\r\ne\r\n", base, b"a\nY\nc\nd\ne\n")[1] == 1
    ps = core_tasks_ps(PurePosixPath("/x/o'k/g.ps1"), "PC\\o'k").splitlines()
    assert ps[1] == "$u = 'PC\\o''k'" and ps[6].endswith("""-File "/x/o''k/g.ps1" -Start')) | Out-Null"""), ps
    assert psq("a\u2018b\u2019c\u201ad\u201be") == "'a\u2018\u2018b\u2019\u2019c\u201a\u201ad\u201b\u201be'"
    # The elevated task runs Windows' own programs and an inline command only: no file of the home.
    assert "-RunLevel Highest" in ps[5] and f"-EncodedCommand {enc(CORE_GUARD_PS)}')" in ps[5] and "g.ps1" not in ps[5], ps
    assert base64.b64decode(enc(CORE_GUARD_PS)).decode("utf-16-le") == CORE_GUARD_PS and "hc server" not in CORE_GUARD_PS
    assert newer("2026.12.11.2", "2026.12.11.1") and not newer("2026.12.9.1", "2026.12.11.1")
    order = ["2026.12.9.1", "2026.12.26.7", "1.0.0-alpha.1", "1.0.0-alpha.10", "1.0.0-beta.1", "1.0.0-rc.1", "1.0.0", "1.0.1", "1.1.0-beta.1", "1.1.0", "2.0.0"]
    assert sorted(reversed(order), key=rank) == order and newer("0.1.21", "0.1.9") and not newer("1.0.0", "1.0.0")
    assert {c: [v for v in order if follows(c, v)][-4:] for c in CHANNELS} == {"alpha": order[-4:], "beta": order[-4:],
            "rc": ["1.0.0", "1.0.1", "1.1.0", "2.0.0"], "stable": ["1.0.0", "1.0.1", "1.1.0", "2.0.0"]}
    assert follows("stable", "2026.12.26.7") and not follows("rc", "1.0.0-beta.1") and follows("beta", "1.0.0-rc.1") and not follows("beta", "1.0.0-alpha.1")
    assert [bool(VERSION_TAG.fullmatch(t)) for t in ("v1.0.0", "v1.0.0-rc.2", "v2026.12.26.7", "v1.0", "v1.0.0-beta", "v1.0.0-dev.1", "v1.0.0.1", "nightly")] == [True] * 3 + [False] * 5
    assert channel_of(None) == channel_of({}) == channel_of({"channel": "nightly"}) == "stable" and channel_of({"channel": "beta"}) == "beta"
    # A channel is empty until it has a version of its own above the steadier ones: none yet, some, all once a stable one is out.
    assert empty_channels(["2026.12.26.7"]) == empty_channels(order) == ["alpha", "beta", "rc"] and empty_channels(["1.0.0-rc.1"]) == ["alpha", "beta", "stable"]
    assert empty_channels(["1.0.0", "1.1.0-alpha.1", "1.1.0-beta.1"]) == ["alpha", "rc"] and empty_channels(["1.0.0", "1.1.0-rc.1", "1.1.0-beta.2", "1.2.0-alpha.1"]) == ["beta"]
    assert empty_channels(["1.0.0", "1.1.0-rc.1", "1.2.0-beta.1", "1.3.0-alpha.1"]) == []
    log = "## 1.0.0\n- a\n\n## 1.0.0-beta.1\n- b\n\n## 2026.12.26.7\n- c\n"
    assert [n["version"] for n in changes(log, "2026.12.26.7", "stable")] == ["1.0.0"] and len(changes(log, "2026.12.26.7", "beta")) == 2
    blk = lambda i, **kw: {"id": i, "type": "block", "content": {"mod": i}, **kw}
    mine = {"id": "root", "type": "row", "gap": 4, "children": [
        {"id": "l", "type": "column", "children": [blk("p", size={"px": 50}), blk("a"), blk("gone")]},
        {"id": "r", "type": "column", "children": [blk("b"), blk("own")]}]}
    shipped = {"id": "root", "type": "row", "gap": 8, "children": [
        {"id": "l", "type": "column", "children": [blk("p", size={"px": 90}, color="x")]},
        {"id": "r", "type": "column", "children": [blk("a"), blk("new"), blk("b")]}]}
    got = merge(mine, shipped, lambda m: m == "own")
    cols = {c["id"]: [k["id"] for k in c["children"]] for c in got["children"]}
    # Kept where the person put it (a on the left), new one after its setup neighbour, gone mod dropped.
    assert cols == {"l": ["p", "a", "new"], "r": ["b", "own"]}, cols
    p = got["children"][0]["children"][0]
    assert got["gap"] == 8 and p["size"] == {"px": 50} and p["color"] == "x"
    assert merge({"id": "other"}, shipped, bool) == shipped
    # The wallpaper is the person's once their layout has one; the setup's when it has none; other root keys stay the setup's.
    pic = {"image": "backgrounds/bg-own.jpg", "fit": "contain"}
    ship_bg = {**shipped, "background": {"image": "backgrounds/bg-setup.png", "fit": "cover"}}
    got = merge({**mine, "background": pic}, ship_bg, bool)
    assert got["background"] == pic and got["gap"] == 8, got
    assert merge({**mine, "background": "canvas"}, ship_bg, bool)["background"] == "canvas"
    assert merge(mine, ship_bg, bool)["background"] == ship_bg["background"]
    assert merge({"id": "other", "background": pic}, ship_bg, bool) == {**ship_bg, "background": pic}
    assert "background" not in merge({**mine, "children": [{**mine["children"][0], "background": "x"}]}, shipped, bool)["children"][0]
    # So are the mods that take a terminal's links: none (a layout from before) gets the setup's; an order, a list without the
    # setup's mod and an empty one stay.
    ship_links = {**shipped, "link_handlers": ["file-viewer"]}
    assert merge(mine, ship_links, bool)["link_handlers"] == ["file-viewer"]
    for own in (["own", "file-viewer"], ["own"], []):
        assert merge({**mine, "link_handlers": own}, ship_links, bool)["link_handlers"] == own, own
    # An update never moves a block the person has. The setup wraps r in a new column: r stays where it is, at its
    # size, and the new column comes with its new block only.
    wrapped = {"id": "root", "type": "row", "children": [shipped["children"][0],
        {"id": "w", "type": "column", "size": {"px": 300}, "children": [blk("top"), {"id": "r", "type": "column", "size": {"weight": 1}, "children": [blk("b")]}]}]}
    mine2 = {"id": "root", "type": "row", "children": [{"id": "l", "type": "column", "children": [blk("p")]},
        {"id": "r", "type": "column", "size": {"px": 300}, "children": [blk("own"), blk("b"), blk("old")]}]}
    got = merge(mine2, wrapped, lambda m: m == "own")
    assert [k["id"] for k in got["children"]] == ["l", "w", "r"] and [k["id"] for k in got["children"][1]["children"]] == ["top"], got
    assert got["children"][2]["size"] == {"px": 300} and [k["id"] for k in got["children"][2]["children"]] == ["own", "b"]
    # A block taken out by the person stays out, a new container that has nothing else too; the new ones come.
    got = merge({"id": "root", "type": "row", "children": [blk("x")]}, {"id": "root", "type": "row", "children": [blk("x"), blk("out"), blk("new"),
                {"id": "c", "type": "column", "children": [blk("out2")]}, {"id": "d", "type": "column", "children": [blk("out3"), blk("new2")]}]}, bool,
                {"x", "out", "out2", "out3"})
    assert got["children"] == [blk("x"), blk("new"), {"id": "d", "type": "column", "children": [blk("new2")]}], got
    # A container the setup dropped keeps the person's blocks in it, at their size.
    assert merge({"id": "root", "type": "row", "children": [{"id": "m", "type": "row", "children": [blk("b", size={"px": 9})]}]},
                 {"id": "root", "type": "row", "children": [blk("b", size={"weight": 1})]}, bool)["children"] == [
                     {"id": "m", "type": "row", "children": [blk("b", size={"px": 9})]}]
    # A new column holding only blocks the person has stays out; one with a new block brings that block only.
    got = merge({"id": "root", "type": "row", "children": [blk("x")]},
                {"id": "root", "type": "row", "children": [{"id": "c", "type": "column", "children": [blk("x")]}]}, bool)
    assert got["children"] == [blk("x")], got
    got = merge({"id": "root", "type": "row", "children": [blk("x"), blk("z")]},
                {"id": "root", "type": "row", "children": [{"id": "c", "type": "column", "children": [blk("z"), blk("y"), blk("x")]}]}, bool)
    assert [k["id"] for k in got["children"]] == ["c", "x", "z"] and [k["id"] for k in got["children"][0]["children"]] == ["y"], got
    log = "# Changelog\n\n## 2026.12.12.1\n- b\n\n## 2026.12.11.1\n- a\n"
    assert changes(log, "2026.12.11.1") == [{"version": "2026.12.12.1", "notes": ["b"]}]
    # The notes kept after an update: up to the installed version, on its channel, in rank() order whatever the file's.
    with tempfile.TemporaryDirectory() as t, mock.patch.dict(globals(), REPO=Path(t), LANG="fr", git=None):
        at = Path(t)

        def past(version, **kw):
            (at / "setup.json").write_text(json.dumps({"version": version, **kw}))
            return [n["version"] for n in history(at)]

        assert past("1.0.0") == []
        log = "# Changelog\n\n## 1.1.0\n- new\n\n## 2026.12.9.1\n- old\n\n## 1.0.0\n- a: b\n- c\n\n## 1.0.0-beta.1\n- beta\n\n## Unreleased\n- x\n\n## 2026.12.26.8\n\n## 2026.12.26.7\n- d\n"
        (at / "CHANGELOG.md").write_text(log)
        assert past("1.0.0") == ["1.0.0", "2026.12.26.7", "2026.12.9.1"] and history(at)[0]["notes"] == ["a: b", "c"]
        assert past("1.0.0", channel="beta") == ["1.0.0", "1.0.0-beta.1", "2026.12.26.7", "2026.12.9.1"]
        assert past("1.0.0-beta.1") == ["1.0.0-beta.1", "2026.12.26.7", "2026.12.9.1"] and past("2026.12.26.8") == ["2026.12.26.7", "2026.12.9.1"]
        (at / "CHANGELOG.fr.md").write_text("## 1.0.0\n- é\n", encoding="utf-8")
        assert len(past("1.0.0")) == 3 and [n["notes"] for n in history(at)] == [["é"], ["d"], ["old"]]  # the others in English
        (at / "CHANGELOG.fr.md").write_bytes(b"## 1.0.0\n- \xff\n")
        assert len(past("1.0.0")) == 3
        (at / "CHANGELOG.md").write_text("".join(f"## 1.0.{i}\n- n\n" for i in range(300)))
        assert past("1.0.250")[::99] == ["1.0.250", "1.0.151"]
        (at / "CHANGELOG.md").write_bytes(b"## 1.0.0\r\n" + b"- " + b"n" * 5000 + b"\r\n- n" * 500)
        assert past("1.0.0") == ["1.0.0"] and [len(history(at)[0]["notes"]), len(history(at)[0]["notes"][0])] == [100, 1000]
        (at / "CHANGELOG.md").write_text("## \u00b2\n- n\n", encoding="utf-8")  # a digit int() refuses
        assert past("1.0.0") == []
    d = {"known": {"a", "b", "c"}, "installed": {"a"}, "never": {"c"}, "later": {"b"}}
    cat = [{"id": i} for i in "abcde"]
    assert [m["id"] for m in offers(cat, d)] == ["d", "e"]  # d, e never shown; a installed, b seen, c refused
    out = prune(tree, {"x", "z"})
    assert [k["id"] for k in out["children"]] == ["a", "s"] and out["children"][1]["active"] == "y"
    with tempfile.TemporaryDirectory() as t:
        t = Path(t)
        # Backups: the config from before the setup stays whatever the number of runs; dated ones rotate.
        home = t / "herdr-app"
        home.mkdir()
        (home / "settings.json").write_text("{}")
        for i in range(BACKUPS_KEPT + 2):
            backup(home)
            (home / "setup.json").write_text("{}")
        names = sorted(p.name for p in t.iterdir() if ".backup-" in p.name)
        assert "herdr-app.backup-before-volchan-herd" in names and len(names) == BACKUPS_KEPT + 1, names
        assert not (t / "herdr-app.backup-before-volchan-herd" / "setup.json").exists()
        # A first backup kept under its older name stays the first one: no second "before" copy.
        os.rename(t / "herdr-app.backup-before-volchan-herd", t / "herdr-app.backup-avant-setup")
        (home / "setup.json").unlink()
        backup(home)
        assert not (t / "herdr-app.backup-before-volchan-herd").exists()
        # A running Herdr's socket is left out of the copy; a copy that fails leaves nothing behind, earlier ones stay.
        with tempfile.TemporaryDirectory(dir=None if os.name == "nt" else "/tmp") as short:  # a socket's path is short (104 bytes on macOS)
            live = Path(short) / "h"
            live.mkdir()
            (live / "setup.json").write_text("{}")
            copies = lambda: {p.name: sorted(f.name for f in p.iterdir()) for p in live.parent.iterdir() if p != live}
            sock = None if os.name == "nt" else socket.socket(socket.AF_UNIX)
            if sock:
                sock.bind(str(live / "herdr-app.sock"))
                sock.close()  # the file stays
            else:
                (live / "herdr-app.sock").write_text("")
            backup(live)
            good = copies()
            assert list(good.values()) == [["setup.json"]], good
            (live / "object").write_text("x")
            (live / "object").chmod(0o400)  # as git's objects

            def stops(*a, copy=copy_into, **kw):
                copy(*a, **kw)
                raise OSError("disk full")

            with mock.patch.dict(globals(), copy_into=stops):
                for _ in range(2):  # a dated copy, then the first backup
                    try:
                        backup(live)
                        raise AssertionError("the copy failed")
                    except OSError:
                        assert copies() == good, copies()
                    (live / "setup.json").unlink(missing_ok=True)
        # temps -> timesheet: folder with its config, layout block and saved size, answers.
        (home / "mods/temps").mkdir(parents=True)
        (home / "mods/temps/config.json").write_text("{}")
        (home / "layouts/.state").mkdir(parents=True)
        lay = {"id": "root", "type": "row", "children": [{"id": "s", "type": "stack", "active": "temps", "children": [
            {"id": "temps", "type": "block", "content": {"mod": "temps"}, "size": {"px": 88}}]}]}
        (home / "layouts/islands.json").write_text(json.dumps(lay))
        (home / "layouts/.state/islands.json").write_text(json.dumps({"nodes": {"temps": {"size": {"px": 213}}}, "file": lay}))
        (home / "setup.json").write_text(json.dumps({"version": "1", "known": ["temps", "git-graph"], "skip": [], "never": [], "later": []}))
        assert decisions(home)["installed"] >= {"timesheet"} and "timesheet" in decisions(home)["known"]
        migrate(home)
        assert (home / "mods/timesheet/config.json").exists() and not (home / "mods/temps").exists()
        got = json.loads((home / "layouts/islands.json").read_text())["children"][0]
        assert got["active"] == "timesheet" and got["children"][0]["id"] == "timesheet" and got["children"][0]["content"]["mod"] == "timesheet", got
        assert json.loads((home / "layouts/.state/islands.json").read_text())["nodes"] == {"timesheet": {"size": {"px": 213}}}
        assert ids(["--mods", "temps,x"], "--mods") == {"timesheet", "x"}
        # docker -> containers (a base mod): its folder with the person's own files, the old folder gone.
        (home / "mods/docker").mkdir()
        (home / "mods/docker/main.js").write_text("old")
        (home / "mods/docker/notes.txt").write_text("mine")
        assert "containers" not in renamed_here(home)
        migrate(home)
        assert (home / "mods/containers/notes.txt").read_text() == "mine" and not (home / "mods/docker").exists()
        assert ids(["--mods", "docker"], "--mods") == {"containers"}
        # An origin comes back byte for byte (CRLF, binary).
        up = t / "up"
        files = {"m/x/a.txt": b"one\r\ntwo\n", "m/x/d/b.png": bytes(range(256))}
        for f, data in files.items():
            (up / f).parent.mkdir(parents=True, exist_ok=True)
            (up / f).write_bytes(data)
        g = lambda *a: subprocess.run(["git", "-C", str(up), "-c", "user.name=t", "-c", "user.email=t", "-c", "commit.gpgsign=false", *a],
                                      capture_output=True, check=True, text=True).stdout.strip()
        g("init", "-q")
        g("-c", "core.autocrlf=false", "add", "-A")
        g("commit", "-q", "-m", "x")
        base = g("rev-parse", "HEAD")
        with mock.patch.dict(globals(), OS="windows"):  # inherited() refuses a mode
            origin("x", {"repo": str(up), "cache": "up", "path": "m/x", "base": base}, t / "o")
        got = {p.relative_to(t / "o").as_posix(): p.read_bytes() for p in (t / "o").rglob("*") if p.is_file()}
        assert got == {"a.txt": files["m/x/a.txt"], "d/b.png": files["m/x/d/b.png"]}, got
        # A download made by another account (git refuses it, or it can't even be read) is made again, and never used.
        cache, popen = CACHE / "up", subprocess.Popen

        def another(cmd, *a, **kw):
            if str(cache) in cmd and os.path.exists(cache / ".git/theirs"):
                # Without this machine's config: GitHub's machines trust every folder.
                kw["env"] = {**(kw.get("env") or os.environ), "GIT_TEST_ASSUME_DIFFERENT_OWNER": "1", "GIT_CONFIG_NOSYSTEM": "1", "GIT_CONFIG_GLOBAL": os.devnull}
            return popen(cmd, *a, **kw)
        for closed in (False, True) if os.name != "nt" else (False,):
            (cache / ".git/theirs").touch()
            cache.chmod(0 if closed else 0o755)
            shutil.rmtree(t / "o")
            with mock.patch.object(subprocess, "Popen", another):
                code, out = said(origin, "x", {"repo": str(up), "cache": "up", "path": "m/x", "base": base}, t / "o")
            assert code == 0 and (t / "o/a.txt").read_bytes() == files["m/x/a.txt"] and out == msg("py.downloading", name="x", repo=up) + "\n", (closed, code, out)
            assert not (cache / ".git/theirs").exists()
            for left in CACHE.glob(".up.*"):  # what this account can't read, it can't delete
                assert closed, left
                left.chmod(0o700)
                shutil.rmtree(left)
        # Another run that downloaded it meanwhile keeps its own: it may be reading it.
        def meanwhile(cmd, *a, **kw):
            if "--filter=blob:none" in cmd:
                subprocess.run(["git", "clone", "-q", "--no-checkout", str(up), str(cache)], check=True, capture_output=True)
                (cache / ".git/first").touch()
            return popen(cmd, *a, **kw)
        drop(cache)
        shutil.rmtree(t / "o")
        with mock.patch.object(subprocess, "Popen", meanwhile):
            code, out = said(origin, "x", {"repo": str(up), "cache": "up", "path": "m/x", "base": base}, t / "o")
        assert code == 0 and (cache / ".git/first").exists() and not [*CACHE.glob(".up.*")], (code, out)
        # Nor does one that puts its own there at the same moment stop this one.
        def first(src, dst, real=os.replace):
            if Path(dst) == cache and not cache.exists():
                shutil.copytree(src, dst)
            return real(src, dst)
        drop(cache)
        shutil.rmtree(t / "o")
        with mock.patch.object(os, "replace", first):
            assert said(origin, "x", {"repo": str(up), "cache": "up", "path": "m/x", "base": base}, t / "o")[0] == 0 and not [*CACHE.glob(".up.*")]
        # One git takes, but whose content is damaged: a new one takes its place, once it was read, each time it is needed.
        m, clones, lost = {"repo": str(up), "cache": "up", "path": "m/x", "base": base}, [], t / "lost"
        lost.mkdir()

        def counted(cmd, *a, **kw):
            if "--filter=blob:none" in cmd:
                clones.append(cmd)
            if any(str(CACHE) in str(c) for c in cmd):
                assert "maintenance.auto=false" in cmd and (not {"cat-file", "fetch"} & {*cmd} or kw["env"]["GIT_NO_LAZY_FETCH"]), cmd
            return popen(cmd, *a, **kw)

        def fetched(**other):
            """origin() of m, but for other: (exit, output, clones made)."""
            clones.clear()
            drop(t / "o")
            with mock.patch.object(subprocess, "Popen", counted):
                code, out = said(origin, "x", {**m, **other}, t / "o")
            assert code or (t / "o/a.txt").read_bytes() == files["m/x/a.txt"]
            assert cache in BESIDE or not [*CACHE.glob(".up.*")]
            return code, out, len(clones)

        def damage(rel, data=b""):
            """A file of the cache, cut or not what it was. Moved away first: its objects may be links to those of up."""
            f = cache / ".git" / rel
            if f.exists():
                f.rename(lost / os.urandom(8).hex())
            f.write_bytes(data)
            (cache / ".git/damaged").touch()
        blob, commit = (f"objects/{h[:2]}/{h[2:]}" for h in (g("rev-parse", "HEAD:m/x/a.txt"), base))
        line, cached = (msg(key, name="x", repo=up) + "\n" for key in ("py.downloading", "py.fromCache"))
        for rel, data, lines in ((blob, b"", cached + line), (blob, b"zz", cached + line), (commit, b"", line), ("shallow", base[:9].encode(), line), ("packed-refs", base[:9].encode(), line)):
            damage(rel, data)
            assert fetched() == (0, lines, 1) and not (cache / ".git/damaged").exists(), rel
            up.rename(t / "off")  # whole again: read without its origin
            assert fetched() == (0, cached, 0), rel
            (t / "off").rename(up)
        # A kept download without files' contents, as clone --filter makes it. A pack cut short: downloaded again at once, never
        # object by object from the damaged one, but still read when the network is away and the pack isn't needed. No pack: only
        # what lacks is fetched.
        g("config", "uploadpack.allowFilter", "true")
        far = {"repo": up.as_uri(), "cache": "far"}
        packs, lines = CACHE / "far/.git/objects/pack", [msg(key, name="x", repo=up.as_uri()) + "\n" for key in ("py.downloading", "py.fromCache")]
        holds = lambda oid: next(i for i in packs.glob("*.idx") if oid in subprocess.run(["git", "show-index"], input=i.read_bytes(), capture_output=True, check=True).stdout.decode())
        assert fetched(**far) == (0, lines[0], 1) and fetched(**far) == (0, lines[1], 0)
        # Emptied, cut short, or with its index as a power cut leaves them: empty, or full of zeros.
        empty, short, zeros = lambda b: b"", lambda b: b[:-30], lambda b: bytes(len(b))
        for hurts, exts in ((empty, [".pack"]), (short, [".pack"]), (empty, [".pack", ".idx"]), (zeros, [".pack", ".idx"])):
            pack = holds(g("rev-parse", "HEAD:m/x/a.txt")).with_suffix(".pack")
            for f in map(pack.with_suffix, exts):
                f.chmod(0o644)
                f.write_bytes(hurts(f.read_bytes()))
            up.rename(t / "off")  # it can't be had: tried once, and what was there stays
            code, *rest = fetched(**far)
            assert code and rest == [lines[0], 1] and pack.exists(), (code, rest)
            (t / "off").rename(up)
            UNMENDED.clear()  # another run
            assert fetched(**far) == (0, lines[0], 1) and fetched(**far) == (0, lines[1], 0), (hurts(b"1" * 40), exts)
        for f in packs.glob(holds(g("rev-parse", "HEAD:m/x/a.txt")).stem + ".*"):
            f.chmod(0o644)
            f.unlink()
        assert fetched(**far) == (0, lines[1], 0)
        (packs / "pack-1.pack").touch()
        shutil.copyfile(holds(base), packs / "pack-1.idx")
        up.rename(t / "off")
        assert [fetched(**far)[::2] for _ in range(2)] == [(0, 1), (0, 0)]  # the next mod of that repository doesn't wait again
        (t / "off").rename(up)
        # The new one can't be had, or hasn't the commit: what was there stays, damaged or only without that commit.
        away, none = "http://127.0.0.1:1/x.git", "1" * 40
        for hurt in (True, False):
            LACKING.clear()  # another run
            if hurt:
                damage(blob)
            was = os.lstat(cache)
            for other, key in (({"repo": away}, "py.cacheFailed"), ({"repo": str(t / "gone")}, "py.repoGone"), ({"base": none}, "py.repoGone")):
                code, _, n = fetched(**{"base": base if hurt else none, **other})
                assert n == 1 and os.path.samestat(was, os.lstat(cache)) and (cache / ".git/damaged").exists() == hurt, (hurt, other)
                assert code.startswith(msg(key, name="x", path=cache, repo=other.get("repo", up), why="|").split("|")[0]), code
                assert key != "py.cacheFailed" or "127.0.0.1" in code.split("(")[-1], code
            for lacking in (none, none[:7]):  # --dev tries again and again: one clone each
                assert [fetched(base=lacking)[2] for _ in range(3)] == [int(lacking != none), 0, 0], lacking
            assert fetched(base=none, repo=str(t / "gone"))[2] == 1  # nor is another repository, or one that may come back, given up
            assert fetched()[::2] == (0, int(hurt))  # then the commit wanted is one it has
        # A network cut once the clone is made: the one there stays, and the next try mends. Nor is one on a disk too slow to answer lost.
        def cut(cmd, *a, **kw):
            if slow and "rev-parse" in cmd and str(cache) in cmd:
                raise subprocess.TimeoutExpired(cmd, 60)
            if offline and "diff" in cmd and str(cache) not in cmd:
                cmd = ["git", "ls-remote", away]
            return popen(cmd, *a, **kw)
        for slow, offline in ((False, True), (True, True), (True, False)):
            if not slow:
                damage(blob)
            was = os.lstat(cache)
            drop(t / "o")
            with mock.patch.object(subprocess, "Popen", cut):
                code = said(origin, "x", m, t / "o")[0]
            assert (str(code).startswith(msg("py.cacheFailed", name="x", path=cache, repo=up, why="|").split("|")[0]) if offline else code == 0), code
            assert not offline or os.path.samestat(was, os.lstat(cache)) and fetched()[::2] == (0, int(not slow)), slow
        # Nor again and again where nothing was.
        cache.rename(lost / "whole")
        LACKING.clear()
        assert [fetched(base=none)[2] for _ in range(3)] == [1, 0, 0] and cache.exists()
        # A file where it should be. What earlier runs left beside goes a day later, and nothing else.
        cache.rename(lost / "again")
        cache.touch()
        left = [CACHE / f".up.{'0' * 15}{n}" for n in ("1", "2.old", "3", "4.mine")]
        for f in left:
            (f / "c").mkdir(parents=True)
            if f != left[2]:
                os.utime(f, (0, 0))
        drop(t / "o")
        assert said(origin, "x", m, t / "o")[0] == 0 and [*map(os.path.exists, left)] == [False, False, True, True] and len([*CACHE.glob(".up.*")]) == 2
        for f in left:
            drop(f)
        # A program holds a file of it, or of the new one (Windows): this run reads the new one, where it is, until it ends.
        for stuck in (lambda src, dst: src == cache, lambda src, dst: dst == cache and src.name == "c", lambda src, dst: dst == cache):
            def held(src, dst, real=os.replace):
                if stuck(Path(src), Path(dst)):
                    raise PermissionError(13, "held", str(src))
                return real(src, dst)
            damage(blob)
            with mock.patch.object(os, "replace", held), mock.patch.object(atexit, "register") as end:
                assert fetched()[::2] == (0, 1)
                os.utime(BESIDE[cache].parent, (0, 0))  # a day later, in --dev
                assert fetched()[::2] == (0, 0)
            (at_end, tmp), = [c.args for c in end.call_args_list]
            assert BESIDE.pop(cache) == tmp / "c"
            at_end(tmp)
            assert fetched(repo=away)[2] == 1 and (cache / ".git/damaged").exists()  # what was there still is
            assert not [*CACHE.glob(".up.*")] and fetched()[::2] == (0, 1)
        # Another run put a whole one there meanwhile: it stays.
        damage(blob)

        def mended(cmd, *a, **kw):
            if "--filter=blob:none" in cmd:
                cache.rename(lost / "theirs")
                subprocess.run(["git", "clone", "-q", "--no-checkout", str(up), str(cache)], check=True, capture_output=True)
                (cache / ".git/first").touch()
            return popen(cmd, *a, **kw)
        drop(t / "o")
        with mock.patch.object(subprocess, "Popen", mended):
            assert said(origin, "x", m, t / "o")[0] == 0 and (cache / ".git/first").exists() and not [*CACHE.glob(".up.*")]
        # Nor is what a link there leads to touched, when the link goes.
        if os.name != "nt":
            (t / "mine").mkdir()
            (t / "mine").chmod(0o755)
            (t / "to-mine").symlink_to(t / "mine")
            drop(t / "to-mine")
            assert not (t / "to-mine").is_symlink() and stat.S_IMODE((t / "mine").stat().st_mode) == 0o755
        # Their folder itself can't be written: said as it is, the connection has nothing to do with it.
        with mock.patch.dict(globals(), own_dir=mock.Mock(side_effect=PermissionError(13, "closed", str(CACHE)))):
            code = said(origin, "x", {"repo": str(up), "cache": "new", "path": "m/x", "base": base}, t / "no")[0]
            assert code == msg("py.cacheClosed", name="x", path=CACHE, why=f"[Errno 13] closed: '{CACHE}'"), code
        # A repository that is gone is told from one that can't be reached, and both name the mod.
        for repo, key in ((t / "gone", "py.repoGone"), ("http://127.0.0.1:1/x.git", "py.downloadFailed")):
            code = said(origin, "x", {"repo": str(repo), "cache": f"no-{key}", "path": "m/x", "base": base}, t / "no")[0]
            assert code.startswith(msg(key, name="x", repo=repo, why="|").split("|")[0]), code
        # Agents: found on the PATH, chosen ones recorded with the main one; Claude Code's bits only when it is chosen.
        def fake(folder, name, sh="", cmd=""):
            """A command that does nothing, or runs the lines given for this system."""
            f = folder / (f"{name}.cmd" if os.name == "nt" else name)
            f.write_text(f"@echo off\n{cmd}\n" if os.name == "nt" else f"#!/bin/sh\n{sh}\n")
            f.chmod(0o755)

        bins = t / "bins"
        bins.mkdir()
        for b in ("codex", "cursor-agent"):
            fake(bins, b)
        saved = {k: os.environ.get(k) for k in ("PATH", "HOME", "USERPROFILE")}  # Windows' home is USERPROFILE
        os.environ.update(PATH=str(bins), HOME=str(t), USERPROFILE=str(t))
        try:
            assert agents_found() == ["codex", "cursor"], agents_found()
            write_setup(home, {"version": "1", "lang": "fr"})
            set_agents(home, ["codex", "cursor"], "cursor")
            got = read_setup(home)
            assert got["agents"] == ["codex", "cursor"] and got["main_agent"] == "cursor" and got["agents_found"] == ["codex", "cursor"], got
            set_agents(home, ["codex"], None)
            assert read_setup(home)["main_agent"] == "codex" and not uses_claude(read_setup(home)) and uses_claude({})
            try:
                set_agents(home, ["codex"], "claude")
                raise AssertionError("a main agent outside the chosen ones must be refused")
            except SystemExit:
                pass
        finally:
            for k, v in saved.items():
                os.environ.pop(k, None) if v is None else os.environ.update({k: v})
        # Claude Code's accounts: ~/.claude, ~/.claude-work (its .claude.json), and the folders a zsh hook by folder, fish,
        # a PowerShell profile and programs.json set. The hook and the plugin go into each, under its own account (the
        # default one with CLAUDE_CONFIG_DIR unset), out of one left out in Volchan's Herd, then out of all.
        H, cbin = t / "claude-home", t / "claude-bin"
        for d in (".claude", ".claude-work", ".claude-old", "hooked", "fish", "ps", "prog", ".config/fish", "Documents/PowerShell", "app/bin", "app/mods/session-bar"):
            (H / d).mkdir(parents=True)
        app, log = H / "app", t / "claude.log"
        (H / ".claude-work/.claude.json").write_text("{}")
        (H / ".claude/settings.json").write_text('{"model": "opus"}')
        (H / ".claude/CLAUDE.md").write_text("# Mine\n")
        (H / "hooked/CLAUDE.md").write_text("- Do not set PLANNOTATOR_PORT\n")
        (H / ".zshrc").write_text('# export CLAUDE_CONFIG_DIR=/commented\nclaude_account() {\n  case "$PWD" in\n    "$HOME"/perso*) unset CLAUDE_CONFIG_DIR ;;\n'
                                  '    *) export CLAUDE_CONFIG_DIR="$HOME/hooked" ;;\n  esac\n  echo "${CLAUDE_CONFIG_DIR:-none}" $CLAUDE_CONFIG_DIR\n}\n'
                                  "alias c2='CLAUDE_CONFIG_DIR=~/.claude/ claude'\nalias c3='CLAUDE_CONFIG_DIR=$HOME/gone claude'\nalias c4='CLAUDE_CONFIG_DIR=$X/y claude'\n")
        (H / ".config/fish/config.fish").write_text("set -gx CLAUDE_CONFIG_DIR ~/fish\nset -e CLAUDE_CONFIG_DIR\n")
        (H / "Documents/PowerShell/Microsoft.PowerShell_profile.ps1").write_text('$env:CLAUDE_CONFIG_DIR = "$env:USERPROFILE/ps"\nRemove-Item Env:CLAUDE_CONFIG_DIR -ErrorAction SilentlyContinue\n')
        (app / "programs.json").write_text(json.dumps({"programs": {"claude-prog": {"run": ["env", f"CLAUDE_CONFIG_DIR={H}/prog", "claude"]}}}))
        (app / "bin/herdr-open-url").write_text("")
        cbin.mkdir()
        fake(cbin, "claude", f'printf "%s %s\\n" "${{CLAUDE_CONFIG_DIR-default}}" "$*" >> "{log}"',
             f'if not defined CLAUDE_CONFIG_DIR set CLAUDE_CONFIG_DIR=default\n>>"{log}" echo %CLAUDE_CONFIG_DIR% %*')
        fake(cbin, "node")
        fake(cbin, "plannotator")
        saved = {k: os.environ.get(k) for k in ("PATH", "HOME", "USERPROFILE", "CLAUDE_CONFIG_DIR", "HERDR_APP_HOME")}
        os.environ.update(PATH=f"{cbin}{os.pathsep}/usr/bin{os.pathsep}/bin", HOME=str(H), USERPROFILE=str(H), CLAUDE_CONFIG_DIR="/from/the/profile",
                          HERDR_APP_HOME=str(app))
        try:
            dirs = [H / d for d in (".claude", ".claude-work", "hooked", "fish", "ps", "prog")]
            assert claude_dirs(app) == dirs, claude_dirs(app)
            (H / "a b").mkdir()
            (t / "programs.json").write_text(json.dumps([{"run": ["env", f"CLAUDE_CONFIG_DIR={H}/a b", "claude"]}, f"sh -c 'CLAUDE_CONFIG_DIR=\"{H}/ps\" claude'"]))
            assert dirs_set(t / "programs.json", H) == [H / "a b", H / "ps"], dirs_set(t / "programs.json", H)
            def hooked(d):
                text = (d / "settings.json").read_text() if (d / "settings.json").exists() else ""
                assert ("herdr-ask" in text) == (OPEN_HOOK_MATCHER in text and OS in ASK_SYSTEMS), text
                return OPEN_HOOK_MATCHER in text
            calls = lambda: log.read_text().splitlines() if log.exists() else []
            write_setup(app, {"version": "1", "lang": "fr"})
            set_agents(app, ["claude"], None)
            assert all(hooked(d) for d in dirs) and json.loads((H / ".claude/settings.json").read_text())["model"] == "opus"
            browser_env = lambda d: json.loads((d / "settings.json").read_text()).get("env", {}).get("BROWSER")
            assert all(browser_env(d) == (None if os.name == "nt" else str(app / "bin/herdr-open-url")) for d in dirs), [browser_env(d) for d in dirs]
            assert {c.split(" plugin ")[0] for c in calls() if c.endswith("install session-bar@herdr-setup")} == {"default", *map(str, dirs[1:])}, calls()
            port_env = lambda d: json.loads((d / "settings.json").read_text()).get("env", {}).get("PLANNOTATOR_PORT")
            rules = lambda d: (d / "CLAUDE.md").read_text().splitlines().count(PLANNOTATOR_RULE) if (d / "CLAUDE.md").exists() else 0
            assert all(port_env(d) == "0" for d in dirs), [port_env(d) for d in dirs]
            assert [rules(d) for d in dirs] == [1, 1, 0, 1, 1, 1], [rules(d) for d in dirs]
            assert (H / ".claude/CLAUDE.md").read_text() == "# Mine\n\n" + PLANNOTATOR_RULE + "\n"
            assert (H / "hooked/CLAUDE.md").read_text() == "- Do not set PLANNOTATOR_PORT\n", "an edited line stays as it is"
            set_agents(app, ["claude"], None)
            assert [rules(d) for d in dirs] == [1, 1, 0, 1, 1, 1], "added once"
            log.unlink()
            set_agents(app, ["claude"], None, [str(d) for d in dirs if d.name != ".claude-work"])
            assert not (H / ".claude-work/CLAUDE.md").exists(), "a file the setup made goes with its line"
            assert read_setup(app)["claude_accounts_off"] == [str(H / ".claude-work")]
            assert not hooked(H / ".claude-work") and all(hooked(d) for d in dirs if d.name != ".claude-work")
            assert f"{H / '.claude-work'} plugin uninstall session-bar@herdr-setup" in calls() and f"{H / '.claude-work'} plugin install session-bar@herdr-setup" not in calls()
            log.unlink()
            unclaude(app)
            assert not any(hooked(d) for d in dirs) and json.loads((H / ".claude/settings.json").read_text())["model"] == "opus"
            assert not any(browser_env(d) for d in dirs if (d / "settings.json").exists())
            assert (H / ".claude/CLAUDE.md").read_text() == "# Mine\n" and (H / "hooked/CLAUDE.md").read_text() == "- Do not set PLANNOTATOR_PORT\n"
            assert not any((d / "CLAUDE.md").exists() for d in dirs if d.name not in (".claude", "hooked"))
            assert {c.split(" plugin ")[0] for c in calls() if c.endswith("uninstall session-bar@herdr-setup")} == {"default", *map(str, dirs[1:])}, calls()
            # Rules by folder: an account a rule uses (no .claude.json yet) is one of them, never left out by
            # --claude-accounts; --claude-on puts the setup in it; the marked line goes at --uninstall, other lines stay.
            acme = H / "work/acme"
            acme.mkdir(parents=True)
            (H / CLAUDE_RULES).parent.mkdir(parents=True)
            (H / CLAUDE_RULES).write_text(json.dumps({"default": "", "rules": [{"folder": str(H / "code/acme"), "dir": str(acme)}, {"folder": "/x", "dir": str(H / "gone")}]}))
            assert rule_dirs() == [H / ".claude", acme] and claude_dirs(app)[-1] == acme, claude_dirs(app)
            # A folder closed to this account (Python before 3.14 raises there) hides none of the others.
            acme.parent.chmod(0)
            try:
                assert H / ".claude" in rule_dirs()
            finally:
                acme.parent.chmod(0o755)
            set_agents(app, ["claude"], None, [str(H / ".claude")])
            off = read_setup(app)["claude_accounts_off"]
            assert str(acme) not in off and str(H / ".claude-work") in off, off
            (H / "work/later").mkdir()
            setup = read_setup(app)
            write_setup(app, {**setup, "claude_accounts_off": [*off, str(H / "work/later")]})
            log.unlink()
            claude_on(app, [str(H / "work/later")])
            assert hooked(H / "work/later") and str(H / "work/later") not in read_setup(app)["claude_accounts_off"]
            assert f"{H / 'work/later'} plugin install session-bar@herdr-setup" in calls(), calls()
            hook = f'[ -f "$HOME/.local/state/herdr/claude-accounts.sh" ] && . "$HOME/.local/state/herdr/claude-accounts.sh" {CLAUDE_HOOK_MARK}'
            (H / ".zshenv").write_text(hook + "\n")
            (H / ".bashrc").write_text(hook + "\nexport A=1\n")
            # The PowerShell profiles named in the rules file too (Documents moved elsewhere); the other lines byte for byte.
            moved, bom = H / "moved/profile.ps1", codecs.BOM_UTF8
            moved.parent.mkdir()
            moved.write_bytes(bom + f"if (Test-Path x) {{ . x }} {CLAUDE_HOOK_MARK}\r\n$a = 1\r\n".encode())
            (H / ".profile").write_bytes(b"A=1\r\n" + hook.encode() + b"\n# caf\xe9\n")
            (H / CLAUDE_RULES).write_text(json.dumps({**json.loads((H / CLAUDE_RULES).read_text()), "profiles": [3, str(moved)]}))
            unhook_rules()
            assert not (H / ".zshenv").exists() and (H / ".bashrc").read_text() == "export A=1\n"
            assert moved.read_bytes() == bom + b"$a = 1\r\n" and (H / ".profile").read_bytes() == b"A=1\r\n# caf\xe9\n"
            (H / ".profile").unlink()
            claude_checks(H, app)
            assert bad_arg(["--claude-on", "/a,/b"]) is None
            # Once the files are in place, a font, a plugin command (each account is tried) or a Herdr restart that fails
            # is said, and the rest goes on: the run ends as done. (The core guard's tasks and the real Herdr stay out; this clone
            # may be one just made, which would update.)
            fake(cbin, "herdr-app", "echo closed >&2\nexit 3", cmd="echo closed>&2\nexit 3")
            with mock.patch.dict(globals(), install=lambda *a: [], as_cloned=lambda: False, core_guard=lambda home: None, uncore_guard=lambda: None,
                                 too_old=lambda: [], font_dir=lambda: t / "fonts", claude_bin=lambda: str(t / "no-claude")), \
                    mock.patch.object(urllib.request, "urlopen", lambda *a, **kw: io.BytesIO(b"a login page")):
                go = lambda *a: said(run, [*a, "--home", str(app), "--lang", "fr"])
                (H / ".claude/settings.json").unlink()
                state = H / STATE
                state.chmod(0o755)
                code, out = go("--progress")
                assert os.name == "nt" or state.stat().st_mode & 0o777 == 0o700, "an install leaves the state folder open"
                assert code == 0 and json.loads((app / ".setup-run.json").read_text())["state"] == "done", (code, out)
                with mock.patch.dict(globals(), herdr_version=lambda: "999.0"):
                    said_new = go("--no-font")
                line = msg("py.herdrUntested", have="999.0", tested=CATALOGUE["tested_herdr"])
                assert said_new[0] == 0 and said_new[1].count(line) == 1 and line not in out, said_new
                assert msg("py.fontFailed", error=msg("py.fontOther")) in out and msg("py.recap.noFont") in out and hooked(H / ".claude"), out
                assert out.count(msg("py.pluginFailed", error="")) == len(set(claude_dirs(app)) - {Path(d) for d in read_setup(app)["claude_accounts_off"]}) > 1, out
                # A font cut short leaves none of its files: one would pass for the whole font at the next run.
                ttf = io.BytesIO()
                with zipfile.ZipFile(ttf, "w") as z:
                    for n in "ab":
                        z.writestr(f"JetBrainsMonoNerdFont-{n}.ttf", n)
                write, full = Path.write_bytes, OSError(28, "No space left on device")
                with mock.patch.object(urllib.request, "urlopen", lambda *a, **kw: io.BytesIO(ttf.getvalue())), \
                        mock.patch.dict(globals(), FONT_SHA256=hashlib.sha256(ttf.getvalue()).hexdigest()):
                    # A font that isn't the one expected: nothing of it is installed.
                    with mock.patch.dict(globals(), FONT_SHA256="0" * 64):
                        assert msg("py.fontFailed", error=msg("py.fontOther")) in said(best_effort, "py.fontFailed", install_font)[1] and not font_there()
                    with mock.patch.object(Path, "write_bytes", lambda f, b: write(f, b) if b == b"a" else (_ for _ in ()).throw(full)):
                        assert msg("py.fontFailed", error=str(full)) in said(best_effort, "py.fontFailed", install_font)[1] and not font_there()
                    if OS != "windows":  # there it goes on to the registry
                        install_font()
                        assert font_there()
                # An uninstall that stops half-way keeps setup.json: it can be run again.
                with mock.patch.dict(globals(), unhook_rules=mock.Mock(side_effect=PermissionError("x"))):
                    try:
                        go("--uninstall")
                        raise AssertionError("the uninstall was cut")
                    except PermissionError:
                        assert read_setup(app)
                code, out = go("--uninstall", "--restart")
                assert code == 0 and msg("py.pluginKept", error="") in out and out.splitlines()[-1] == msg("py.restartFailed", error="closed"), (code, out)
                # Without setup.json, --uninstall touches nothing.
                (app / "settings.json").write_text("{}")
                before = sorted(app.parent.rglob("*"))
                assert go("--uninstall") == (msg("py.notInstalled", home=app), "") and sorted(app.parent.rglob("*")) == before
        finally:
            for k, v in saved.items():
                os.environ.pop(k, None) if v is None else os.environ.update({k: v})
        # A first install into an empty home leaves an empty first backup (--uninstall has something to put back);
        # two runs in the same second get two names.
        backup(t / "empty")
        assert (t / "empty.backup-before-volchan-herd").is_dir()
        held_checks(t / "held")
        tab_checks(t / "tab")
        set_lang(["--lang", "fr"], Path(os.devnull))
        # Uninstall without a first backup (deleted): the config moves aside whole, nothing deleted, home left empty.
        me = t / "home" / "me-old" / ".config" / "herdr-app"
        (me / "mods" / "x").mkdir(parents=True)
        (me / "setup.json").write_text("{}")
        (me / "mods" / "x" / "main.js").write_text("x")
        out, _ = set_aside(me, None)
        assert out.name.startswith("herdr-app.removed-") and not any(me.iterdir())
        assert (out / "setup.json").read_text() == "{}" and (out / "mods" / "x" / "main.js").read_text() == "x"
        assert msg("py.resetDefaults", path="/home/me/x").count("/home/me/x") == 1
        gone = stamped(home, "removed")
        gone.mkdir()
        assert stamped(home, "removed") != gone
        assert bad_arg(["--udpate"]) == "--udpate" and bad_arg(["--mods", "a", "--home"]) == "--home" and bad_arg(["x"]) == "x"
        # An option is never taken for another one's value.
        assert bad_arg(["--mods", "--list", "--lang", "fr"]) == "--mods" and said(run, ["--lang", "--help"]) == (msg("py.argValue", arg="--lang"), "")
        assert bad_arg(["--update", "--add", "a", "--home", "/h", "--lang", "en", "--no-font"]) is None
        # --update --add: a mod new with that version, chosen in Volchan's Herd › Updates, is installed with it; a mod
        # the version no longer ships goes; the other new mods stay offered.
        d = {"installed": {"git-graph", "old-mod"}, "never": {"docker"}, "later": {"calendar-day"}}
        keep, nv, lt = update_mods(d, [{"id": "git-graph"}, {"id": "port-forward"}, {"id": "calendar-day"}, {"id": "docker"}], {"port-forward"}, set())
        assert keep == {"git-graph", "port-forward"} and nv == {"docker"} and lt == {"calendar-day"}, (keep, nv, lt)
        assert update_mods(d, [{"id": "git-graph"}], {"calendar-day"}, set())[2] == set()
        assert bad_arg(["--remove", "git-graph", "--progress", "--detach"]) is None
        assert missing({"needs": [["no-such-cmd-x"], ["no-such-cmd-y", "git"]]}) == ["no-such-cmd-x"]
        # --like: build-box's mods this Linux runs (devpod-controls is macOS only), under their new ids, and its language;
        # a setup.json from before "mods": known less skip.
        os_was, OS = OS, "linux"
        box = t / "build-box.json"
        box.write_text(json.dumps({"lang": "en", "mods": ["devpod-controls", "git-graph", "stats-panel"], "agents": ["codex"]}))
        assert like_mods(like_of(["--like", str(box)])) == {"git-graph", "stats-panel"}
        assert like_mods({"known": ["temps", "filetree", "git-graph"], "skip": ["filetree"]}) == {"git-graph"}
        OS = "macos"
        assert like_mods({"known": ["temps"], "skip": []}) == {"timesheet"}
        OS = os_was
        set_lang(["--like", str(box)], t / "nowhere")
        assert LANG == "en" and msg("py.like", machine="build-box", mods="Git graph") == "Same selection as build-box: Git graph"
        set_lang(["--lang", "fr", "--like", str(box)], t / "nowhere")
        assert LANG == "fr" and msg("py.like", machine="build-box", mods="x") == "Même sélection que sur build-box\u00a0: x"
        assert bad_arg(["--like", str(box), "--lang", "en"]) is None and bad_arg(["--like"]) == "--like"
        # Updates against a repository of tags: v1 shipped timesheet (new name) and docker (old name) files.
        global REPO
        repo, saved_repo = t / "repo", REPO
        v1 = {"mods/timesheet/x": b"a\nb\nc\nd\ne\n", "mods/timesheet/gone": b"g\n", "mods/timesheet/kept": b"k\n", "bin/old": b"o\n",
              "mods/docker/z": b"z\n"}
        for rel, data in v1.items():
            (repo / "home" / rel).parent.mkdir(parents=True, exist_ok=True)
            (repo / "home" / rel).write_bytes(data)
        for a in (["init", "-q"], ["add", "-A"], ["commit", "-q", "-m", "v1"], ["tag", "v1"]):
            subprocess.run(["git", "-C", str(repo), "-c", "user.name=t", "-c", "user.email=t", "-c", "commit.gpgsign=false", "-c", "tag.gpgsign=false", *a],
                           capture_output=True, check=True)
        REPO = repo
        try:
            read = shipped_at("v1", t / "w")
            assert read("mods/timesheet/x") == v1["mods/timesheet/x"] and read("mods/containers/z") == b"z\n" and read("mods/timesheet/no") is None
            h, src = t / "h", t / "src"
            for rel, data in {**v1, "mods/timesheet/x": b"A\nb\nc\nd\ne\n", "mods/timesheet/kept": b"mine\n", "setup-signers": b"",
                              "setup.json": b'{"version": "1", "lang": "fr"}',
                              "settings.json": b'{"worktrees": {"directory": "~/code/worktrees"}, "zoom": 1.0}'}.items():
                (h / rel).parent.mkdir(parents=True, exist_ok=True)
                (h / rel).write_bytes(data)
            for rel, data in {"mods/timesheet/x": b"a\nb\nc\nd\nE\n", "mods/timesheet/new": b"n\n", "keys.json": b"{}", "keys.windows-linux.json": b"{}",
                              "layouts/islands.json": b'{"id": "root", "type": "row", "children": []}'}.items():
                (src / rel).parent.mkdir(parents=True, exist_ok=True)
                (src / rel).write_bytes(data)
            install_from(src, h, {"timesheet"}, None, (), (), no_backup=True)
            # setup.json lists the optional mods installed, for --like and the welcome of another machine.
            assert read_setup(h)["mods"] == ["timesheet"], read_setup(h)
            # The person's edit merged with the new version; files the new version dropped go when untouched, stay when edited.
            assert (h / "mods/timesheet/x").read_bytes() == b"A\nb\nc\nd\nE\n" and (h / "mods/timesheet/kept").read_bytes() == b"mine\n"
            assert not (h / "mods/timesheet/gone").exists() and not (h / "bin").exists()
            assert json.loads((h / "settings.json").read_text()) == {"zoom": 1.0}
            files = read_setup(h)["files"]
            assert set(files) == {"mods/timesheet/x", "mods/timesheet/new", "keys.windows-linux.json"} and files["mods/timesheet/x"] == digest(b"a\nb\nc\nd\nE\n")
            # --update never moves the person's blocks: their order and size stay, a new block comes after its setup neighbour.
            col = lambda *ids: {"id": "root", "type": "row", "children": [{"id": "c", "type": "column", "children": [
                {"id": i, "type": "block", "content": {"mod": i}, "size": {"px": len(i) * 10}} for i in ids]}]}
            mine = col("bb", "a")
            mine["children"][0]["size"], mine["children"][0]["children"][1]["size"] = {"px": 7}, {"px": 99}
            (h / "layouts/islands.json").write_text(json.dumps(mine))
            (src / "layouts/islands.json").write_text(json.dumps(col("a", "nnn", "bb")))
            install_from(src, h, {"timesheet"}, None, (), (), no_backup=True)
            c = json.loads((h / "layouts/islands.json").read_text())["children"][0]
            assert [(k["id"], k["size"]["px"]) for k in c["children"]] == [("bb", 20), ("a", 99), ("nnn", 30)] and c["size"] == {"px": 7}, c
            # A layout that can't be read (cut short, not text, not a layout) doesn't block an update: the setup's, the file kept.
            for bad in (b'{"id": "root", "chi', b"\xff\xfe{", b"[]", b'{"id": "root", "children": null}'):
                (h / "layouts/islands.json").write_bytes(bad)
                code, out = said(lambda: install_from(src, h, {"timesheet"}, None, (), (), no_backup=True))
                kept = h / "layouts/islands.json.broken"
                assert code == 0 and kept.read_bytes() == bad and msg("py.layoutUnreadable", path=kept) in out, (code, out)
                assert json.loads((h / "layouts/islands.json").read_text()) == col("a", "nnn", "bb")
            # Saved by a Windows editor (a byte-order mark, CRLF), it is read all the same.
            kept.unlink()
            (h / "layouts/islands.json").write_bytes(b"\xef\xbb\xbf" + json.dumps(mine, indent=1).replace("\n", "\r\n").encode())
            install_from(src, h, {"timesheet"}, None, (), (), no_backup=True)
            assert json.loads((h / "layouts/islands.json").read_text())["children"][0]["size"] == {"px": 7} and not kept.exists()
            # Cut short while the files go in, the person's layout is still theirs.
            (h / "layouts/islands.json").write_text(json.dumps(mine))
            with mock.patch.dict(globals(), stale=mock.Mock(side_effect=OSError("cut"))):
                try:
                    install_from(src, h, {"timesheet"}, None, (), (), no_backup=True)
                    raise AssertionError("the install was cut")
                except OSError:
                    assert json.loads((h / "layouts/islands.json").read_text()) == mine
            # A disk full before anything changed (the files made ready, the backup) stops there and says it.
            files_of = lambda d: {p.relative_to(d): p.read_bytes() for p in d.rglob("*") if p.is_file()}
            before, beside = files_of(h), sorted(t.iterdir())
            with mock.patch.dict(globals(), copy_into=mock.Mock(side_effect=shutil.Error([("a", "b", "[Errno 28] No space left on device")]))):
                for step in (lambda: install_from(src, h, set(), None, (), ()), lambda: install(h, set())):
                    assert said(step)[0] == msg("py.prepareFailed", error="[Errno 28] No space left on device")
            assert reason(PermissionError(13, "Permission denied", "C:\\x\\y")) == "[Errno 13] Permission denied: 'C:\\x\\y'", "a path of Windows, each \\ twice"
            assert reason(PermissionError(13, "Permission denied", "/x\n\x1b[2J")) == "[Errno 13] Permission denied: '/x\\n\\x1b[2J'", "a name hides why, or acts on the terminal"
            # So does a file that this account can't read: named, with that cause.
            with mock.patch.object(shutil, "copy2", side_effect=lambda f, _: (_ for _ in ()).throw(PermissionError(13, "Permission denied", f))):
                out = said(install_from, src, h, set(), None, (), ())[0]
                assert "Permission denied: '" + str(h) in out and "ce compte ne peut pas lire" in out, out
            assert files_of(h) == before and sorted(t.iterdir()) == beside
            # setup.json, settings.json and the layouts are swapped in whole: cut short, the old ones stay, no temp file.
            cut = t / "cut"
            (cut / "layouts").mkdir(parents=True)
            write_setup(cut, {"version": "1"})
            (cut / "settings.json").write_text(json.dumps({"worktrees": OLD_WORKTREES}))
            (cut / "layouts/islands.json").write_text('{"id": "temps"}')
            before = files_of(cut)
            with mock.patch.object(os, "replace", side_effect=OSError("cut")):
                for step in (lambda: write_setup(cut, {"version": "2"}), lambda: migrate(cut)):
                    try:
                        step()
                        raise AssertionError("the write was cut")
                    except OSError:
                        assert files_of(cut) == before, files_of(cut)
            # A link stays one and a private file stays private; Windows: a file Herdr is reading is tried again.
            if os.name != "nt":
                (cut / "settings.json").rename(cut / "real.json")
                (cut / "settings.json").symlink_to("real.json")
                (cut / "real.json").chmod(0o600)
                chmod, modes = shutil.copymode, []
                with mock.patch.object(shutil, "copymode", lambda a, b: (modes.append(os.stat(b).st_mode & 0o777), chmod(a, b))):
                    write_atomic(cut / "settings.json", (cut / "real.json").read_bytes())
                assert (cut / "settings.json").is_symlink() and modes == [0o600] and (cut / "real.json").stat().st_mode & 0o777 == 0o600
                private_checks(t / "private")
            busy = mock.Mock(side_effect=[PermissionError("open"), None])
            with mock.patch.object(os, "replace", busy), mock.patch.object(time, "sleep"):
                write_atomic(cut / "busy", "x")
            assert busy.call_count == 2 and not list(cut.glob(".*.tmp"))
            (cut / DEV).mkdir()
            (cut / DEV / "fed.json").write_text('{"files": {}}')
            migrate(cut)
            assert json.loads((cut / "settings.json").read_text()) == {"worktrees": OLD_WORKTREES}
            remove(cut / DEV)
            migrate(cut)
            assert json.loads((cut / "settings.json").read_text()) == {} and json.loads((cut / "layouts/islands.json").read_text()) == {"id": "timesheet"}
            # The next version drops new: setup.json's list says it was shipped.
            remove(src / "mods/timesheet/new")
            install_from(src, h, {"timesheet"}, None, (), (), no_backup=True)
            assert not (h / "mods/timesheet/new").exists() and (h / "mods/timesheet/kept").exists()
            # A mod that left the setup (mod-updates): its folder, its data and the script a version no longer holds go, without a
            # word nor a block moved. A file changed there stays, named; no conflict stops the update.
            for mine in ({}, {"mods/mod-updates/main.js": b"mine"}):
                old = {"mods/mod-updates/mod.json": b"{}", "mods/mod-updates/main.js": b"1", "mods/mod-updates/i18n/fr.json": b"{}", "bin/herdr-mod-update": b"1"}
                for root in (src, h):
                    for rel, data in old.items():
                        (root / rel).parent.mkdir(parents=True, exist_ok=True)
                        (root / rel).write_bytes(data)
                install_from(src, h, {"timesheet"}, None, (), (), no_backup=True)
                assert set(old) <= set(read_setup(h)["files"])
                for rel in old:
                    unlink(src, src / rel)
                herdr = {"mods/mod-updates/jsconfig.json": b"{}", "mods/mod-updates/types/herdr.d.ts": b""}  # written by Herdr
                for rel, data in {**mine, **herdr, "data/mod-update/pending.json": b"{}", "data/mod-updates/x": b"", "data/other/x": b""}.items():
                    (h / rel).parent.mkdir(parents=True, exist_ok=True)
                    (h / rel).write_bytes(data)
                blocks = (h / "layouts/islands.json").read_bytes()
                if not mine:  # Windows: a file held open doesn't stop the update, the next one takes it
                    held = lambda home, f, real=unlink: real(home, f) if f.name != "main.js" else (_ for _ in ()).throw(PermissionError("held"))
                    with mock.patch.dict(globals(), unlink=held), contextlib.redirect_stderr(io.StringIO()) as err:
                        install_from(src, h, {"timesheet"}, None, (), (), no_backup=True)
                    assert "main.js not removed" in err.getvalue() and (h / "mods/mod-updates/main.js").exists() and "mods/mod-updates/main.js" in read_setup(h)["files"]
                    stuck = lambda path, real=remove: real(path) if path.name != "mod-updates" else (_ for _ in ()).throw(PermissionError("held"))
                    with mock.patch.dict(globals(), remove=stuck), contextlib.redirect_stderr(io.StringIO()) as err:  # its folder alone: the next one too
                        install_from(src, h, {"timesheet"}, None, (), (), no_backup=True)
                    assert "mod-updates not removed" in err.getvalue() and not (h / "mods/mod-updates/main.js").exists() and (h / "mods/mod-updates").exists()
                    assert [f for f in read_setup(h)["files"] if "mod-updates" in f] == ["mods/mod-updates/jsconfig.json"]  # the mod put back by hand stays
                code, out = said(lambda: install_from(src, h, {"timesheet"}, None, (), (), no_backup=True))
                left = {p.relative_to(h).as_posix(): p.read_bytes() for p in h.rglob("*") if p.is_file() and "mod-update" in p.as_posix()[len(h.as_posix()):]}
                assert code == 0 and left == {**mine, **(herdr if mine else {})} and not (h / "bin").exists() and (h / "data/other/x").exists(), (code, left)
                assert (h / "mods/mod-updates").exists() == bool(mine) and not list(h.glob("data/mod-update*"))
                assert out == (msg("py.staleKept", n=1, files="mods/mod-updates/main.js") + "\n" if mine else ""), out
                assert (h / "layouts/islands.json").read_bytes() == blocks and not any("mod-updates" in f for f in read_setup(h)["files"])
            remove(h / "mods/mod-updates")
            # The installed version's tag missing: setup.json tells an edit. Kept when the new version left the file alone, a
            # conflict when both changed; what is resolved stays so while the rest waits.
            put = lambda root, files: [((root / rel).parent.mkdir(parents=True, exist_ok=True), (root / rel).write_bytes(data)) for rel, data in files.items()]
            again = lambda: said(lambda: install_from(src, h, {"timesheet"}, None, (), (), no_backup=True))
            put(src, {"mods/timesheet/p": b"p\n", "mods/timesheet/q": b"q\n", "mods/timesheet/r": b"r\n"})
            assert again()[0] == 0
            write_setup(h, {**read_setup(h), "version": "0.9"})
            put(h, {f"mods/timesheet/{f}": b"mine\n" for f in "pqr"})
            assert again()[0] == 0 and (h / "mods/timesheet/p").read_bytes() == b"mine\n"
            write_setup(h, {**read_setup(h), "version": "0.9"})
            put(src, {"mods/timesheet/q": b"q2\n", "mods/timesheet/r": b"r2\n"})
            assert "mods/timesheet/q, mods/timesheet/r" in again()[0] and (h / "mods/timesheet/q").read_bytes() == b"mine\n"
            assert os.name == "nt" or (h / MERGE).stat().st_mode & 0o777 == 0o700, "the merges that wait are open to others"
            with mock.patch.dict(globals(), OS="windows"):  # inherited() refuses a mode
                assert "mods/timesheet/q" in again()[0]
            put(h / MERGE, {"mods/timesheet/q": b"both\n"})
            assert "mods/timesheet/q" not in again()[0] and (h / MERGE / "mods/timesheet/q").read_bytes() == b"both\n"
            put(h / MERGE, {"mods/timesheet/r": b"both\n"})
            waiting = merge_plan(h)
            put(src, {"mods/timesheet/q": b"q\n", "mods/timesheet/r": b"r\n"})
            with mock.patch.dict(globals(), VERSION="0.9"):  # the installed version again, for a mod added meanwhile: the merges still wait
                assert again()[0] == 0 and merge_plan(h) == waiting and (h / MERGE / "mods/timesheet/r").read_bytes() == b"both\n"
            put(src, {"mods/timesheet/q": b"q2\n", "mods/timesheet/r": b"r2\n"})
            assert again()[0] == 0 and [(h / "mods/timesheet" / f).read_bytes() for f in "pqr"] == [b"mine\n", b"both\n", b"both\n"]
            assert not (h / MERGE).exists()
            # A file that becomes a folder, and back: taken away as it was put there, else set aside. A name whose case changes stays.
            for old, new in (("s", "s/t"), ("s/t", "s")):
                put(src, {f"mods/timesheet/{old}": b"1"})
                assert again()[0] == 0 and (h / "mods/timesheet" / old).read_bytes() == b"1"
                remove(src / "mods/timesheet/s")
                put(src, {f"mods/timesheet/{new}": b"2"})
                put(h, {"mods/timesheet/s": b"mine"} if new == "s/t" else {})
                assert again()[0] == 0 and (h / "mods/timesheet" / new).read_bytes() == b"2"
                assert [p.read_bytes() for p in (h / "mods/timesheet").glob("s.old-*")] == [b"mine"]
            remove(src / "mods/timesheet/s")
            put(src, {"mods/timesheet/S": b"2"})
            assert again()[0] == 0 and (h / "mods/timesheet/S").read_bytes() == b"2"
            for f in "pqrS":
                remove(src / "mods/timesheet" / f)
            # Files made here under names a version ships: one is kept beside the new one, a mod or a tool left out isn't touched,
            # nor taken for installed. A folder with a link in it is never taken away.
            put(src, {"mods/timesheet/u": b"1", "mods/git-graph/main.js": b"1", "bin/gh-project": b"1", "mods/timesheet/v": b"1"})
            put(h, {"mods/timesheet/u": b"mine", "mods/git-graph/main.js": b"mine", "bin/gh-project": b"mine", "mods/timesheet/v/w": b""})
            remove(h / "mods/timesheet/v/w")
            if os.name != "nt":
                (h / "mods/timesheet/v/link").symlink_to(h / "data")
            assert again()[0] == 0 and [p.read_bytes() for p in (h / "mods/timesheet").glob("u*")] in ([b"1", b"mine"], [b"mine", b"1"])
            assert (h / "mods/git-graph/main.js").read_bytes() == (h / "bin/gh-project").read_bytes() == b"mine"
            assert "git-graph" not in decisions(h)["installed"] and (h / "mods/timesheet/v").read_bytes() == b"1"
            assert os.name == "nt" or [(p / "link").is_symlink() for p in (h / "mods/timesheet").glob("v.old-*")] == [True]
            # An older updater passes that folder as an installed mod: it stays the person's. --add says so and changes nothing,
            # --remove leaves it. What an install cut short left there is no one's.
            with mock.patch.dict(globals(), build=lambda keep: Path(shutil.copytree(src, t / "built")), too_old=lambda: [], set_lang=lambda *_: None):
                both = lambda *asked: said(install, h, {"timesheet", "git-graph"}, None, (), (), True, asked)
                line = msg("py.ownFolder", mods="Graphe git", paths=h / "mods/git-graph")
                code, out = both()
                assert code == 0 and line in out and read_setup(h)["mods"] == ["timesheet"], (code, out)
                before = files_of(h)
                assert both("git-graph")[0] == line and files_of(h) == before
                assert said(main, ["--remove", "git-graph", "--home", str(h)]) == (0, msg("py.ownKept", paths=h / "mods/git-graph") + "\n") and files_of(h) == before
                (h / "mods/git-graph/main.js").write_bytes(b"")
                assert both("git-graph")[0] == 0 and (h / "mods/git-graph/main.js").read_bytes() == b"1" and "git-graph" in read_setup(h)["mods"]
                assert again()[0] == 0 and not (h / "mods/git-graph").exists()
            for f in ("mods/timesheet/u", "mods/timesheet/v", "mods/git-graph", "bin/gh-project"):
                remove(src / f)
            remove(h / "bin/gh-project")
            # The setup's wallpaper changes, then comes back: the layouts that show the old one, whatever its fit, show the new one, the
            # person's saved ones too. A picture of theirs (a missing one too) or a colour: not a byte moves.
            main_layout, dump = h / "layouts/islands.json", lambda doc: (json.dumps(doc, ensure_ascii=False, indent=2) + "\n").encode()

            def ship(name):
                remove(src / "backgrounds")
                put(src, {f"backgrounds/{name}": name.encode(), "layouts/islands.json": dump({**col("a", "nnn", "bb"), "background": {"image": f"backgrounds/{name}", "fit": "cover"}})})

            pic = lambda image, fit="cover": {"image": image, "fit": fit}
            theirs = [pic("backgrounds/bg-mine.png"), pic("backgrounds/bg-away.png", "contain"), pic("/Volumes/away/x.png"), "canvas", "#101010"]
            for old, new in (("old.png", "new.jpg"), ("new.jpg", "old.png")):
                ship(old)
                assert again()[0] == 0
                put(h, {"backgrounds/bg-mine.png": b"mine", "layouts/none.json": b'{"id": "none"}', "layouts/bad.json": b"{"})
                shown = json.loads(main_layout.read_bytes())
                for n, bg in enumerate([pic(f"backgrounds/{old}"), pic(f"backgrounds/{old}", "contain"), *theirs]):
                    ship(old)
                    assert again()[0] == 0
                    copy = h / "layouts/copy.json"
                    for f in (main_layout, copy):
                        f.write_bytes(dump({**shown, "background": bg}))
                    ship(new)
                    if not n:  # cut short before the old one goes: the new one is shown already, the next run ends it
                        with mock.patch.dict(globals(), stale=mock.Mock(side_effect=OSError("cut"))), contextlib.suppress(OSError):
                            install_from(src, h, {"timesheet"}, None, (), (), no_backup=True)
                        assert (h / "backgrounds" / old).exists() and json.loads(copy.read_bytes())["background"] == pic(f"backgrounds/{new}")
                    assert again()[0] == 0 and not (h / "backgrounds" / old).exists() and (h / "backgrounds" / new).exists()
                    want = dump({**shown, "background": bg if bg in theirs else {**bg, "image": f"backgrounds/{new}"}})
                    assert main_layout.read_bytes() == copy.read_bytes() == want, (bg, main_layout.read_text())
                assert (h / "layouts/none.json").read_bytes() == b'{"id": "none"}' and (h / "layouts/bad.json").read_bytes() == b"{"
            # The setup's picture changed here: it stays, and is shown.
            main_layout.write_bytes(dump({**shown, "background": pic("backgrounds/old.png")}))
            put(h, {"backgrounds/old.png": b"edited"})
            ship("new.jpg")
            was = main_layout.read_bytes()
            assert again()[0] == 0 and main_layout.read_bytes() == was and (h / "backgrounds/old.png").read_bytes() == b"edited"
            for f in ("copy", "none", "bad"):
                (h / f"layouts/{f}.json").unlink()
            # A mod's folder that is a link: its files go, not the link, and nothing stops.
            if os.name != "nt":
                (h / "elsewhere").mkdir()
                (h / "elsewhere/f").touch()
                (h / "mods/linked").symlink_to(h / "elsewhere")
                unlink(h, h / "mods/linked/f")
                assert (h / "mods/linked").is_symlink()
                (h / "mods/linked").unlink()
            # What a killed write left goes; a file of that form with nothing beside it is someone's.
            put(h, {"mods/x/.a.js.1.tmp": b"", "mods/x/a.js": b"", "mods/x/.notes.2024.tmp": b""})
            for f in (h / "mods/x").glob(".*"):
                os.utime(f, (1, 1))
            sweep(h)
            assert sorted(f.name for f in (h / "mods/x").iterdir()) == [".notes.2024.tmp", "a.js"]
            remove(h / "mods/x")
            # A published version has no setup/dev.py: one sentence, nothing changed.
            assert said(dev_tools)[0] == msg("dev.cloneOnly", path=REPO)
            # --remove: the mod's folder and blocks go, data/ stays (the calendar's helper too), its config.json waits in
            # data/removed-mods and comes back with it.
            assert after({"installed": {"filetree", "git-graph"}}, set(), {"git-graph"}) == {"filetree"}
            assert after({"installed": {"filetree"}}, {"git-graph"}, {"filetree"}) == {"git-graph"}
            (h / "mods/timesheet/config.json").write_text('{"me": 1}')
            (h / "data/calendar").mkdir(parents=True)
            (h / "data/calendar/today").write_bytes(b"t")
            install_from(src, h, set(), None, (), (), no_backup=True)
            assert not (h / "mods/timesheet").exists() and (h / "data/calendar/today").exists()
            assert (h / REMOVED_KEPT / "timesheet/config.json").read_text() == '{"me": 1}'
            install_from(src, h, {"timesheet"}, None, (), (), no_backup=True)
            assert (h / "mods/timesheet/config.json").read_text() == '{"me": 1}' and not (h / REMOVED_KEPT / "timesheet").exists()
            (src / "mods/timesheet/config.json").unlink()
            put(h, {f"{REMOVED_KEPT}/timesheet/config.json": b'{"m'})  # its removal stopped while they were copied
            install_from(src, h, {"timesheet"}, None, (), (), no_backup=True)
            assert (h / "mods/timesheet/config.json").read_text() == '{"me": 1}' and not (h / REMOVED_KEPT / "timesheet").exists()
            # Back to a version without a mod: it goes, its settings wait for it, and setup.json tells the newest version left
            # until it is there again. What was answered about that mod stays; it is offered again.
            write_setup(h, {**read_setup(h), "version": "1.2.0"})
            # available: timesheet runs on macOS only.
            at_version = lambda v: mock.patch.dict(globals(), VERSION=v, available=lambda: CATALOGUE["optional"], too_old=lambda: [],
                                                   build=lambda keep: Path(shutil.copytree(src, t / f"built-{v}")), set_lang=lambda *_: None, core_guard=lambda home: None,
                                                   claude_hooks=lambda home: at_accounts.append(f"hooks {read_setup(home)['version']}") or [1 / (v != "1.2.0")],
                                                   claude_setup=lambda home, *_: at_accounts.append(read_setup(home)["version"]) or 1 / 0)
            at_accounts = []

            def back_at(*a):
                code, out = said(main, ["--mods", "timesheet", *a, "--later", "-", "--no-font", "--no-backup", "--home", str(h)])
                assert out.count(".claude*") == 1, out  # what fails for all the accounts is said once
                return code

            put(src, {"mods/fresh/main.js": b"1"})
            with at_version("1.2.0"):
                assert back_at() == 0 and "left" not in read_setup(h)
            put(h, {"mods/fresh/config.json": b"mine"})
            write_setup(h, {**read_setup(h), "mods": ["fresh", "timesheet"], "known": ["fresh", "timesheet"]})
            remove(src / "mods/fresh")
            for v in ("1.1.0", "1.0.0"):
                with at_version(v):
                    assert back_at("--never", "unheard-of") == 0
                got = read_setup(h)
                assert (got["version"], got["left"], got["never"], got["known"]) == (v, "1.2.0", ["unheard-of"], ["timesheet", "unheard-of"]), got
                assert not (h / "mods/fresh").exists() and (h / REMOVED_KEPT / "fresh/config.json").read_bytes() == b"mine"
                assert (h / "mods/timesheet/config.json").read_text() == '{"me": 1}'
                remove(t / f"built-{v}")
            write_setup(h, {**read_setup(h), "version": "1.0.1", "left": "1.1.0-beta.2"})  # left before, on another channel
            with at_version("1.0.0"):
                assert back_at() == 0 and read_setup(h)["left"] == "1.0.1"
            write_setup(h, {**read_setup(h), "left": "1.1.0-beta.2"})  # forward, but not up to the one left
            with at_version("1.0.1"):
                assert back_at() == 0 and read_setup(h)["left"] == "1.1.0-beta.2"
            put(src, {"mods/fresh/main.js": b"2"})
            with at_version("1.2.0"):
                assert back_at() == 0 and "left" not in read_setup(h)
            assert (h / "mods/fresh/config.json").read_bytes() == b"mine" and not (h / REMOVED_KEPT / "fresh").exists()
            # The version is recorded between the accounts' hooks (but for one gone back to) and claude's own commands; neither stops it.
            assert at_accounts == ["hooks 1.2.0", "1.1.0", "1.0.0", "1.0.0", "hooks 1.0.0", "1.0.1", "hooks 1.0.1"], at_accounts
            for root in (src, h):
                remove(root / "mods/fresh")
            # An update marks the welcome done (an existing install never sees it) and applies no agent by itself.
            assert read_setup(h)["welcomed"] is True and "agents" not in read_setup(h), read_setup(h)
            # A first install applies the agents found, Claude Code as the main one, and leaves the welcome to show once.
            found_was, agents_found = agents_found, (lambda: ["codex", "claude"])
            try:
                me, fresh = t / "home" / "me" / ".config" / "herdr-app", t / "home" / "me2" / ".config" / "herdr-app"
                for d in (me, fresh):
                    d.mkdir(parents=True)
                    (d / "setup-signers").write_bytes(b"")
                install_from(src, me, set(), None, (), (), no_backup=True)
                got = read_setup(me)
                assert got["agents"] == ["codex", "claude"] and got["main_agent"] == "claude" and got["welcomed"] is False, got
                # The clone's address, for Volchan's Herd's git clone command when the clone is gone (none outside git).
                assert got.get("repo", "") == origin_url() and not origin_url().startswith("git@"), got
                write_setup(me, {**read_setup(me), "channel": "beta"})
                install_from(src, me, set(), None, (), (), no_backup=True)
                assert read_setup(me)["welcomed"] is False and read_setup(me)["agents"] == ["codex", "claude"] and read_setup(me)["channel"] == "beta", read_setup(me)
                agents_found = lambda: []
                install_from(src, fresh, set(), None, (), (), no_backup=True)
                assert "agents" not in read_setup(fresh) and uses_claude(read_setup(fresh))
            finally:
                agents_found = found_was
            # Versions as signed tags, taken from any place the clone is at: seen by --check, refused when the tag doesn't
            # vouch for them, then checked out.
            pub, REPO, key, vh = t / "pub", t / "clone", t / "key", t / "vh"
            other = t / "other"
            for k in (key, other):
                subprocess.run(["ssh-keygen", "-q", "-t", "ed25519", "-N", "", "-f", str(k)], capture_output=True, check=True)
            pg = lambda *a: subprocess.run(["git", "-C", str(pub), "-c", "user.name=t", "-c", "user.email=t", "-c", "commit.gpgsign=false", "-c", "tag.gpgsign=false", "-c", "gpg.format=ssh",
                                            "-c", f"user.signingkey={key}.pub", *a], capture_output=True, check=True, text=True).stdout.strip()

            def publish(version):
                for rel, text in {"VERSION": version, "CHANGELOG.md": f"## {version}\n- note {version}\n", "setup/mods.json": '{"optional": []}', "home/x": version,
                                  "setup/allowed_signers": "t " + key.with_name("key.pub").read_text(),
                                  "setup/configure.py": f"import json, sys, pathlib\nhome = pathlib.Path(sys.argv[2])\n(home / 'ran').write_text('{version} ' + ' '.join(sys.argv[3:]))\n"
                                                        "if (home / 'setup.json').exists():\n    setup = json.loads((home / 'setup.json').read_text())\n    setup.pop('undo', None)\n    (home / 'setup.json').write_text(json.dumps(setup))\n"}.items():
                    (pub / rel).parent.mkdir(parents=True, exist_ok=True)
                    (pub / rel).write_text(text)
                pg("add", "-A")
                pg("commit", "-q", "-m", version)
                pg("tag", "-s", "-m", version, f"v{version}")

            def installed(version, **kw):
                (vh / "setup.json").write_text(json.dumps({"version": version, **kw}))

            pub.mkdir()
            pg("init", "-q", "-b", "trunk")
            publish("2026.1.1.1")
            publish("2026.1.1.2")
            subprocess.run(["git", "clone", "-q", str(pub), str(REPO)], capture_output=True, check=True)
            git("checkout", "-q", "v2026.1.1.1")
            vh.mkdir()
            (vh / "setup-signers").write_text("t " + key.with_name("key.pub").read_text())
            at = lambda: git("rev-parse", "HEAD")
            ran = lambda: (vh / "ran").read_text().split()[0]
            updated = lambda *channel: said(update, vh, set(), set(), *channel)[0]
            installed("2026.1.1.1")
            got = check(vh)
            assert (got["latest"], got["update"], got["channel"], [n["version"] for n in got["notes"]]) == ("2026.1.1.2", True, "stable", ["2026.1.1.2"]), got
            # A beta reaches those who follow beta or alpha, not the others; the branch moving on changes nothing.
            publish("1.0.0-beta.1")
            pg("commit", "-q", "--allow-empty", "-m", "not released")
            for channel, latest in (("alpha", "1.0.0-beta.1"), ("beta", "1.0.0-beta.1"), ("rc", "2026.1.1.2"), ("stable", "2026.1.1.2")):
                installed("2026.1.1.1", channel=channel)
                assert check(vh)["latest"] == latest, channel
            installed("2026.1.1.2")
            assert not check(vh)["update"] and check(vh)["notes"] == []
            installed("1.0.0-beta.1")  # back to stable: nothing older is taken, the next stable one will be
            assert (check(vh)["latest"], check(vh)["update"]) == ("1.0.0-beta.1", False)
            assert updated() == msg("py.tagOlder", tag="v2026.1.1.2", installed="1.0.0-beta.1")
            # Refused, and nothing moves: not signed (a plain ref, no signature, another key, an OpenPGP signature whatever
            # gpg says of it), a signed tag under another name, a tag that changed once known.
            publish("1.0.0")
            signed, start = pg("rev-parse", "v1.0.0"), at()
            installed("2026.1.1.1")
            before = (vh / "setup.json").read_bytes()
            pgp = f"object {pg('rev-parse', 'v1.0.0^{commit}')}\ntype commit\ntag v1.0.0\ntagger t <t> 0 +0000\n\nx\n-----BEGIN PGP SIGNATURE-----\n\nx\n-----END PGP SIGNATURE-----\n"
            (t / "pgp").write_bytes(pgp.encode())
            (t / "gpg").write_bytes(b"#!/bin/sh\nprintf '\\n[GNUPG:] GOODSIG 0123456789ABCDEF t\\n'\n")
            (t / "gpg").chmod(0o755)
            git("config", "gpg.program", str(t / "gpg"))
            for forge in (("update-ref", "refs/tags/v1.0.0", "HEAD"), ("tag", "-f", "-a", "-m", "x", "v1.0.0"),
                          ("-c", f"user.signingkey={other}.pub", "tag", "-f", "-s", "-m", "x", "v1.0.0"),
                          ("update-ref", "refs/tags/v1.0.0", pg("hash-object", "-t", "tag", "-w", str(t / "pgp")))):
                pg(*forge)
                assert updated() == said(check, vh)[0] == msg("py.tagUnsigned", tag="v1.0.0"), forge
            pg("update-ref", "refs/tags/v1.0.0", signed)
            # Refused too without what checks a signature, but that is what is said.
            with mock.patch.dict(globals(), ssh_keygen=lambda: None):
                assert updated() == said(check, vh)[0] == msg("py.noSshKeygen", tag="v1.0.0")
            # Found by its full path or not at all: never in the current folder, whatever PATH says.
            assert Path(ssh_keygen()).is_absolute() and Path(ssh_keygen()).is_file()
            with mock.patch.object(shutil, "which", lambda cmd, path=None: None if path else "./ssh-keygen"), \
                 mock.patch.dict(globals(), git=lambda *a, **kw: "/usr/lib/git-core"):
                assert ssh_keygen() is None
            asked = git
            with mock.patch.dict(globals(), ssh_keygen=lambda: (t / "gpg").as_posix(),  # there, and it doesn't vouch for the tag
                                 git=lambda *a, **kw: "git version 2.30.2" if a == ("version",) else asked(*a, **kw)):
                assert updated() == msg("py.oldGit", tag="v1.0.0", version="2.30.2")
            assert at() == start
            pg("update-ref", "refs/tags/v9.0.0", signed)
            assert updated() == said(check, vh)[0] == msg("py.tagRenamed", tag="v9.0.0", named="v1.0.0")
            pg("tag", "-d", "v9.0.0")
            assert check(vh)["latest"] == "1.0.0"
            pg("tag", "-f", "-s", "-m", "again", "v1.0.0", "HEAD~1")
            assert updated() == said(check, vh)[0] == msg("py.tagMoved", tag="v1.0.0")
            assert at() == start and not (vh / "ran").exists() and (vh / "setup.json").read_bytes() == before
            pg("update-ref", "refs/tags/v1.0.0", signed)
            git("config", "gpg.ssh.program", "no-such-tool")  # the person's signing program is never what checks
            assert updated() == 0 and ran() == "1.0.0" and at() == pg("rev-parse", "v1.0.0^{commit}")
            git("config", "--unset", "gpg.ssh.program")
            # A fix published from a branch that isn't on the remote's: its tag is enough. --update --channel hands the channel on.
            pg("checkout", "-q", "-b", "fix", "v1.0.0")
            publish("1.0.1")
            pg("checkout", "-q", "trunk")
            pg("branch", "-D", "fix")
            assert updated("rc") == 0 and (vh / "ran").read_text().endswith("--channel rc") and ran() == "1.0.1"
            # --to: a version of the channel by its number, an older one too. Refused, and nothing moves: unknown (what isn't a
            # version never reaches git), of another channel, before FLOOR, moved, unsigned, under another name.
            with mock.patch.dict(globals(), FLOOR="1.0.0"):
                installed("1.0.1", mods=[])
                start, before = at(), (vh / "ran").read_bytes()
                to = lambda v, channel=None: said(update, vh, set(), set(), channel, v)[0]
                with mock.patch.dict(globals(), git=None):
                    for v in ("", "--upload-pack=x", "v1.0.0", "1.0", "1.0.0\n"):
                        assert to(v) == msg("py.toUnknown", version=v)
                assert to("1.0.7") == msg("py.toUnknown", version="1.0.7")
                for channel in ("stable", "rc"):
                    assert to("1.0.0-beta.1", channel) == msg("py.toChannel", version="1.0.0-beta.1", channel=channel)
                for v in ("1.0.0-beta.1", "2026.1.1.2"):
                    assert to(v, "beta") == msg("py.toOld", version=v, floor="1.0.0")
                pg("tag", "-f", "-s", "-m", "again", "v1.0.0", "v1.0.0^{commit}")
                assert to("1.0.0") == said(without, vh, "stable", "1.0.0")[0] == msg("py.tagMoved", tag="v1.0.0")
                git("update-ref", "-d", "refs/tags/v1.0.0")
                pg("tag", "-f", "-a", "-m", "x", "v1.0.0", "v1.0.0^{commit}")
                assert to("1.0.0") == said(without, vh, "stable", "1.0.0")[0] == msg("py.tagUnsigned", tag="v1.0.0")
                pg("update-ref", "refs/tags/v1.0.0", pg("rev-parse", "v1.0.1"))
                assert to("1.0.0") == msg("py.tagRenamed", tag="v1.0.0", named="v1.0.1")
                pg("update-ref", "refs/tags/v1.0.0", signed)
                assert at() == start and (vh / "ran").read_bytes() == before
                # Taken when it is right; one that failed leaves the clone on the installed version too, older or newer.
                with mock.patch.dict(globals(), rerun=lambda argv: sys.exit(3)):
                    assert to("1.0.0") == 3 and at() == start
                    git("checkout", "-q", "--detach", "v1.0.0")
                    installed("1.0.0", mods=[])
                    was = (vh / "setup.json").read_bytes()
                    assert updated() == 3 and at() == pg("rev-parse", "v1.0.0^{commit}") and read_setup(vh) == json.loads(was)
                    git("checkout", "-q", "--detach", start)
                    installed("1.0.1", mods=[])
                # Failed once files were copied: they are put back (setup/back_check.py). That fails too: it says so, and the next command,
                # whichever it is, does it first; not that version's own install (--mods), which has yet to begin.
                copied = {"copy": "vh.backup-1", "files": {"a.js": digest(b"older")}}

                def stopped(argv):
                    put(vh.with_name("vh.backup-1"), {f: (vh / f).read_bytes() for f in ("a.js", "setup.json")})
                    put(vh, {"a.js": b"older"})
                    vh.chmod(0o755)  # as an install from before copy_into() does
                    write_setup(vh, {**read_setup(vh), "undo": {**read_setup(vh)["undo"], **copied}})
                    sys.exit(3)
                put(vh, {"a.js": b"newer"})
                vh.chmod(0o700)
                plain = read_setup(vh)
                with mock.patch.dict(globals(), rerun=stopped):
                    code, out = said(update, vh, set(), set(), None, "1.0.0")
                    assert (code, out, at()) == (3, msg("py.backUndone", to="1.0.0", installed="1.0.1") + "\n", start) and (vh / "a.js").read_bytes() == b"newer"
                    assert os.name == "nt" or vh.stat().st_mode & 0o777 == 0o700, "an undone install leaves home open to others"
                    with mock.patch.dict(globals(), files_back=mock.Mock(side_effect=OSError("full"))):
                        assert to("1.0.0") == msg("py.backPartly", to="1.0.0", installed="1.0.1", error="full", backup=vh.with_name("vh.backup-1"), home=vh)
                assert recover(vh, ["--add", "x"]) and (vh / "a.js").read_bytes() == b"newer" and read_setup(vh) == plain and not recover(vh, ["--add", "x"])
                # Another program holds setup.json from then on: undone at once when it lets go soon, else by the next command, and it says so.
                holds, read_text = [], Path.read_text

                def held(f, *args, **kw):
                    if f == vh / "setup.json" and holds:
                        holds.pop()
                        raise PermissionError(13, "held")
                    return read_text(f, *args, **kw)

                def stopped_held(times):
                    with contextlib.suppress(SystemExit):
                        stopped([])
                    holds[:] = range(times)
                    sys.exit(3)
                with mock.patch.object(Path, "read_text", held), mock.patch.object(time, "sleep"):
                    with mock.patch.dict(globals(), rerun=lambda argv: stopped_held(5)):
                        assert said(update, vh, set(), set(), None, "1.0.0") == (3, msg("py.backUndone", to="1.0.0", installed="1.0.1") + "\n")
                        assert at() == start and (vh / "a.js").read_bytes() == b"newer" and read_setup(vh) == plain
                    with mock.patch.dict(globals(), rerun=lambda argv: stopped_held(99)):
                        assert to("1.0.0") == msg("py.setupHeld", path=vh / "setup.json")
                    holds.clear()
                assert at() != start and recover(vh, ["--update"]) and at() == start and (vh / "a.js").read_bytes() == b"newer" and read_setup(vh) == plain
                with mock.patch.object(Path, "read_text", side_effect=NotADirectoryError(20, "x")), mock.patch.object(time, "sleep", side_effect=AssertionError("waits for what no program holds")):
                    assert said(read_setup, vh)[0] == msg("py.setupUnreadable", path=vh / "setup.json", home=vh)
                for plan in ({}, {"copy": "vh.backup-gone", "files": {"a.js": ""}}):  # cut before the copy; a copy deleted since
                    git("checkout", "-q", "--detach", "v1.0.0")
                    write_setup(vh, {**plain, "undo": {"clone": start, "to": "1.0.0", **plan}})
                    if not plan:  # its update alone is killed: that install goes on, and no other command undoes it meanwhile
                        assert not recover(vh, ["--mods", "-"])
                        assert said(recover, vh, ["--update"])[0] == msg("py.cloneBusy", path=REPO) and "undo" in read_setup(vh) and at() != start
                        INSTALLING.close()
                        with mock.patch.dict(globals(), install_lock=lambda wait: write_setup(vh, {**plain, "undo": {"clone": start, "to": "1.0.0", "copy": "x"}}) or open(vh / "a.js")):
                            assert recover(vh, ["--mods", "-"]) and INSTALLING.closed  # it stopped while waited for
                        write_setup(vh, {**plain, "undo": {"clone": start, "to": "1.0.0"}})
                    assert recover(vh, ["--update"]) and at() == start and read_setup(vh) == plain and (vh / "a.js").exists()
                (vh / UNDONE).unlink()
                write_setup(vh, {**plain, "undo": {"clone": start, "to": "1.0.0"}})
                with mock.patch.dict(globals(), alone=contextlib.contextmanager(lambda: (yield write_setup(vh, plain)))):  # ended just before
                    assert recover(vh, ["--update"]) and not (vh / UNDONE).exists()
                write_setup(vh, {**plain, "undo": {"clone": "1" * 40, "to": "1.0.0"}})  # a clone made again since, without that commit
                assert recover(vh, ["--update"]) and at() == start and read_setup(vh) == plain
                # From another clone: the one that was updating is put back, this one stays on its branch. The same without "repo" nor
                # "to" (going back, before them): setup.json's "source". One that isn't there any more: the home alone, and it says so.
                updating, REPO = REPO, t / "work"
                subprocess.run(["git", "clone", "-q", str(pub), str(REPO)], capture_output=True, check=True)
                there = lambda: subprocess.run(["git", "-C", str(updating), "rev-parse", "HEAD"], capture_output=True, text=True).stdout.strip()
                for source, plan in (("x", {"repo": str(updating), "to": "1.0.0"}), (str(updating), {})):
                    subprocess.run(["git", "-C", str(updating), "checkout", "-q", "--detach", "v1.0.0"], check=True)
                    write_setup(vh, {**plain, "source": source, "undo": {"clone": start, **plan}})
                    assert recover(vh, ["--update"]) and there() == start and "undo" not in read_setup(vh)
                    assert REPO == t / "work" and git("symbolic-ref", "--short", "HEAD") == "trunk"
                write_setup(vh, {**plain, "undo": {"clone": start, "repo": str(t / "away"), "to": "1.0.0"}})
                assert said(recover, vh, ["--update"]) == (0, msg("py.cloneGone", path=t / "away", repo=REPO, installed="1.0.1") + "\n")
                assert git("symbolic-ref", "--short", "HEAD") == "trunk" and read_setup(vh) == plain
                # Its owner worked in it since, or another repository is there now: not touched, the home alone is put back.
                ug = lambda *a: subprocess.run(["git", "-C", str(updating), "-c", "user.name=x", "-c", "user.email=x@x", "-c", "commit.gpgsign=false", *a], capture_output=True, text=True, check=True).stdout
                state = lambda repo: (sorted(p.name for p in (repo / ".git").iterdir() if p.name != "index"), (repo / ".git/HEAD").read_text())
                for work, end in ((("checkout", "-q", "-b", "mine"), ("branch", "-D", "mine")), (("commit", "-q", "--allow-empty", "-m", "mine"), None), (("rm", "-q", "VERSION"), None),
                                  (("merge", "-q", "-s", "ours", "--no-commit", "v1.0.1"), None), (("bisect", "start"), ("bisect", "reset"))):
                    ug("checkout", "-q", "-f", "--detach", "v1.0.0")
                    ug(*work)
                    write_setup(vh, {**plain, "undo": {"clone": start, "repo": str(updating), "to": "1.0.0"}})
                    was = state(updating), ug("status", "--porcelain")
                    assert said(recover, vh, ["--update"]) == (0, msg("py.cloneLeft", path=updating, repo=REPO, installed="1.0.1") + "\n"), work
                    assert (state(updating), ug("status", "--porcelain")) == was and read_setup(vh) == plain, work
                    ug("checkout", "-q", "-f", "--detach", "v1.0.1")
                    if end:
                        ug(*end)
                subprocess.run(["git", "init", "-q", str(t / "elsewhere")], check=True)
                was = state(t / "elsewhere")
                write_setup(vh, {**plain, "undo": {"clone": start, "repo": str(t / "elsewhere"), "to": "1.0.0"}})
                assert said(recover, vh, ["--update"]) == (0, msg("py.cloneGone", path=t / "elsewhere", repo=REPO, installed="1.0.1") + "\n") and state(t / "elsewhere") == was
                REPO = updating
                installed("1.0.1", mods=[])
                with mock.patch.dict(globals(), rerun=lambda argv: installed("1.0.0", left="1.0.1")):
                    assert to("1.0.0") == 0 and at() == pg("rev-parse", "v1.0.0^{commit}")
                # --check: every version of the channel, why one can't be chosen, and the one left, until a newer one is out.
                got = check(vh)
                assert [(v["version"], v["blocked"]) for v in got["versions"]] == [("1.0.1", None), ("1.0.0", "installed"), ("2026.1.1.2", "tooOld"), ("2026.1.1.1", "tooOld")], got
                assert [v["notes"] for v in got["versions"][:2]] == [["note 1.0.1"], ["note 1.0.0"]] and got["empty"] == ["alpha", "beta", "rc"], got
                assert (got["latest"], got["update"], got["left"]) == ("1.0.1", True, True)
                installed("1.0.0", left="1.0.0-rc.1")
                assert check(vh)["update"] and not check(vh)["left"]
                installed("1.0.0", left="1.1.0-beta.1")  # of a channel no longer followed: 1.0.1 is news
                assert check(vh)["update"] and not check(vh)["left"]
                installed("1.0.0-beta.1")  # of another channel: listed all the same
                assert [v["version"] for v in check(vh)["versions"]] == ["1.0.1", "1.0.0", "1.0.0-beta.1", "2026.1.1.2", "2026.1.1.1"] and not check(vh)["left"]
                assert to("1.0.1") == 0 and ran() == "1.0.1"
                installed("2026.1.1.1")
            # Commits made in the clone: a branch holds them already, or one is made for them.
            lg = lambda *a: git("-c", "user.name=t", "-c", "user.email=t", "-c", "commit.gpgsign=false", "commit", "-q", "--allow-empty", "-m", *a)
            kept = lambda: set(git("for-each-ref", "--format=%(objectname)", "refs/heads/before-update-*").split())
            git("checkout", "-q", "trunk")
            lg("mine")
            mine = at()
            assert updated() == 0 and git("rev-parse", "trunk") == mine and not kept()
            lg("on no branch")
            loose = at()
            code, out = said(update, vh, set(), set())
            assert code == 0 and kept() == {loose} and at() == pg("rev-parse", "v1.0.1^{commit}")
            assert msg("py.commitsKept", path=REPO, branch="before-update-" + git("rev-parse", "--short", loose)) in out, out
            # An update that git stops says why in one line: offline, then files changed in the clone, on the branch and off it.
            def go(*a):
                with mock.patch.dict(globals(), set_lang=lambda *_: None, install=lambda *_: sys.exit("installed")):  # this clone ships no messages
                    return said(run, ["--home", str(vh), *a])[0]

            os.rename(pub, t / "away")
            code = go("--update")
            assert code.startswith(msg("py.updateStopped", error="|").split("|")[0]) and "pub" in code and "\n" not in code, code
            assert go("--check") == msg("py.checkFailed")
            put(t / "vn", {"setup.json": b'{"version": "1.0.1"}'})  # the notes need no remote
            with mock.patch.dict(globals(), set_lang=lambda *_: None):
                code, out = said(run, ["--home", str(t / "vn"), "--doctor", "--notes"])
            assert code == 0 and json.loads(out)["history"][0] == {"version": "1.0.1", "notes": ["note 1.0.1"]}, out
            os.rename(t / "away", pub)
            publish("1.1.0")
            for rev in ("trunk", "v1.0.0"):
                git("checkout", "-q", rev)
                (REPO / "home/x").write_text("mine")
                assert go("--update") == msg("py.cloneEdited", path=REPO, files="home/x") and (REPO / "home/x").read_text() == "mine"
                git("checkout", "-q", "--", "home/x")
            # Cut short with files already replaced: they are put back, or the next update would take them for changes made here.
            (REPO / ".git/info/attributes").write_text("home/x filter=bad\n")
            for k, v in (("clean", "cat"), ("smudge", 'read -r v; printf %s "$v"; test "$v" != 1.1.0'), ("required", "true")):
                git("config", f"filter.bad.{k}", v)
            code = go("--update")
            assert code.startswith(msg("py.updateStopped", error="|").split("|")[0]) and not git("status", "--porcelain") and at() == pg("rev-parse", "v1.0.0^{commit}"), code
            (REPO / ".git/info/attributes").unlink()
            # A git that never answers stops at the timeout, with all it started: the verifier writes no more.
            beat = t / "beat"
            (t / "slow").write_bytes(f"#!/bin/sh\nfor i in 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16 17 18 19 20; do echo x >> '{beat.as_posix()}'; sleep 1; done\nexit 1\n".encode())
            (t / "slow").chmod(0o755)
            began = time.time()
            with mock.patch.dict(globals(), GIT_TIMEOUT=5, ssh_keygen=lambda: (t / "slow").as_posix()), mock.patch.dict(os.environ, dict.fromkeys(("TMPDIR", "TEMP", "TMP"), str(t))):
                assert go("--update") == go("--check") == msg("py.keygenSilent", tag="v1.1.0", tool=(t / "slow").as_posix())
            size = beat.stat().st_size
            time.sleep(2.5)
            assert size and beat.stat().st_size == size and time.time() - began < 25, "its verifier outlived git"
            # Everything killed in the middle of a switch: the next update puts back git's files (whole, cut or missing), keeps
            # the one changed here since, and leaves a lock some program still has. git never writes configure.py itself, there or back.
            real, lock, note = git, REPO / ".git/index.lock", REPO / ".git" / SWITCH

            shipped = lambda rev: (REPO / "setup/configure.py").read_text().strip() == real("show", f"{rev}:setup/configure.py")

            def mending(*a, **kw):
                assert a[0] != "--literal-pathspecs" or shipped("HEAD"), a
                return real(*a, **kw)

            def killed(*a, **kw):
                if a[0] != "checkout":
                    return real(*a, **kw)
                assert shipped(a[-1]), a
                lock.touch()
                for f, text in (("home/x", "1.1.1"), ("home/new", "1.1.0"), ("VERSION", "1.\0\0"), ("CHANGELOG.md", mid)):
                    (REPO / f).write_text(text)
                (REPO / "setup/configure.py").unlink()
                raise KeyboardInterrupt

            (pub / "home/new").write_text("1.1.0")
            pg("add", "-A")
            publish("1.1.1")
            for mid in ("## 1.", "changed here"):
                with mock.patch.dict(globals(), git=killed, put_back=lambda note: None), contextlib.suppress(KeyboardInterrupt):
                    onto(real("rev-parse", "v1.1.1^{commit}") if mid != "## 1." else release(vh, "stable")[1])
                assert note.exists() and lock.exists()
                with open(lock), mock.patch.object(time, "sleep"):
                    assert go("--update") == msg("py.cloneBusy", path=lock) and lock.exists() and (REPO / "home/x").read_text() == "1.1.1"
                with mock.patch.dict(globals(), git=mending):
                    assert go("--update") == 0 and not lock.exists() and not note.exists() and not (REPO / "home/new").exists()
                assert (vh / "ran").read_text() == "1.0.0 --update", "started again from the files put back"
                assert git("status", "--porcelain") == ("" if mid == "## 1." else "M CHANGELOG.md"), git("status", "--porcelain")
            assert go("--update") == msg("py.cloneEdited", path=REPO, files="CHANGELOG.md") and (REPO / "CHANGELOG.md").read_text() == "changed here"
            assert not note.exists() and git("status", "--porcelain") == "M CHANGELOG.md"
            git("checkout", "-q", "--", "CHANGELOG.md")
            # A change that git was told to hide is one too, in the files swapped in first as in the others. configure.py comes last.
            for flag, f in ((flag, f) for flag in ("assume-unchanged", "skip-worktree") for f in ("setup/configure.py", "home/x")):
                was = (REPO / f).read_bytes()
                git("update-index", f"--{flag}", f)
                (REPO / f).write_text("mine")
                assert go("--update") == msg("py.cloneEdited", path=REPO, files=f) and (REPO / f).read_text() == "mine", (flag, f)
                git("update-index", f"--no-{flag}", f)
                (REPO / f).write_bytes(was)
            if os.name != "nt":  # nothing is written where a link leads
                elsewhere, was = t / "linked", (REPO / "setup/configure.py").read_bytes()
                git("update-index", "-q", "--refresh")  # else git refuses, for another reason
                os.rename(REPO / "setup", elsewhere)
                os.symlink(elsewhere, REPO / "setup")
                assert not swap_own("v1.1.1", {"setup/configure.py"})
                onto(git("rev-parse", "v1.1.1^{commit}"))
                assert (elsewhere / "configure.py").read_bytes() == was and at() != real("rev-parse", "v1.0.0^{commit}")
                remove(REPO / "setup")
                os.rename(elsewhere, REPO / "setup")
                git("checkout", "-q", "-f", "--detach", "v1.0.0")
            order, write = [], write_atomic
            with mock.patch.dict(globals(), write_atomic=lambda path, *a, **kw: order.append(path.name) or write(path, *a, **kw)):
                swap_own("HEAD", {"setup/configure.py", "setup/mods.json"})
            assert order == ["mods.json", "configure.py"] and not git("status", "--porcelain"), order
            # A git at work in the clone keeps its lock, whatever way the clone's path is written. A lock with no switch behind it
            # stops an update while it may be in use (another user's, one just taken), then goes.
            lock.touch()
            assert not in_use(lock) and not mend() and lock.exists()
            nap = subprocess.Popen(["git", "-C", str(REPO), "-c", "alias.nap=!sleep 6", "nap"])
            other = Path(str(REPO).swapcase())
            for name in (REPO, other if other.exists() else REPO):
                with mock.patch.dict(globals(), REPO=name), mock.patch.dict(os.environ, LC_ALL="C"):
                    assert any(in_use(name / ".git/index.lock") or time.sleep(0.2) for _ in range(20)), name
            if not Path("/proc/self/fd").is_dir():  # lsof or tasklist that fails, or says nothing
                for code in (0, 1):
                    with mock.patch.dict(globals(), command=lambda *a, **kw: subprocess.CompletedProcess(a, code, b"", b"")):
                        assert in_use(lock)
            if os.name == "nt":  # "none" is an answer, wherever it is said
                with mock.patch.dict(globals(), command=lambda *a, **kw: subprocess.CompletedProcess(a, 0, b"", b"INFO: none")):
                    assert not in_use(lock)
            nap.wait()
            stays = lambda: go("--update") == msg("py.cloneBusy", path=lock) and lock.exists() and not note.exists() and at() == pg("rev-parse", "v1.0.0^{commit}")
            with mock.patch.object(time, "sleep"):
                for look in (lambda f: True, lambda f: os.stat(f / "none"), lambda f: os.utime(f, ns=(0, time.perf_counter_ns()))):
                    with mock.patch.dict(globals(), in_use=look):
                        assert stays()
                if os.name != "nt":
                    owner = os.stat(lock).st_uid
                    for uid in {0, owner + 1} - {owner}:
                        with mock.patch.object(os, "getuid", return_value=uid):
                            assert stays()
            assert go("--update") == 0 and not lock.exists() and at() == pg("rev-parse", "v1.1.1^{commit}")
            # A name that changed case, a file that became a folder: put back too. Beside them a file made here stays.
            note_of = lambda a, b: note.write_text(json.dumps({"from": a, "to": b, "mine": []}))
            git("checkout", "-q", "--detach", "v1.1.1")
            (REPO / "home/case").write_text("same")
            (REPO / "home/swap").write_text("file")
            git("add", "home/case", "home/swap")
            lg("one")
            one = at()
            git("mv", "home/case", "home/Case")
            git("rm", "-q", "home/swap")
            (REPO / "home/swap").mkdir()
            (REPO / "home/swap/in").write_text("folder")
            git("add", "home/swap/in")
            lg("two")
            two = at()
            for a, b, folder in ((one, two, False), (two, one, True)):
                git("checkout", "-q", "--detach", b)
                git("checkout", "-q", "--detach", a)
                index = (REPO / ".git/index").read_bytes()
                git("checkout", "-q", "--detach", b)
                git("update-ref", "--no-deref", "HEAD", a)
                (REPO / ".git/index").write_bytes(index)
                (REPO / "home/perso").write_text("mine")
                for cut in (False, True):  # its folder made, not its file yet
                    if cut and not folder:
                        remove(REPO / "home/swap")
                        (REPO / "home/swap").mkdir()
                    note_of(a, b)
                    assert mend() and git("status", "--porcelain") == "?? home/perso" and (REPO / "home/swap").is_dir() == folder, git("status", "--porcelain")
                (REPO / "home/perso").unlink()
            # Commits made since on top of either version: the switch's files are put back all the same, what was changed stays,
            # committed or not, a file put back by hand to the version it came from too.
            v0, v1 = (real("rev-parse", f"v{v}^{{commit}}") for v in ("1.0.0", "1.1.1"))
            for a, b in ((v0, v1), (v1, v0)):
                git("checkout", "-q", "-f", "--detach", v0)
                (REPO / "CHANGELOG.md").write_text("mine")
                (REPO / "home/x").write_text("mine")
                git("add", "CHANGELOG.md", "home/x")
                lg("mine")
                (REPO / "CHANGELOG.md").write_text("mine too")
                (REPO / "home/x").write_text("1.0.0" if a == v0 else "1.1.1")
                (REPO / "VERSION").write_text("1.1.1" if a == v0 else "1.0.0")
                (REPO / "setup/configure.py").unlink()
                note_of(a, b)
                assert mend() and not note.exists() and git("status", "--porcelain").split() == ["M", "CHANGELOG.md", "M", "home/x"], git("status", "--porcelain")
            # A note about a version the clone doesn't have, with an option for one, or from before the clone was moved
            # elsewhere by hand: nothing is touched, and nothing is stopped.
            git("checkout", "-q", "-f", "--detach", v0)
            (REPO / "VERSION").write_bytes(b"1.1.1")
            for a, b in ((v1, "0" * 40), ("--output=x", v1), (1, 2), (one, v1)):
                note_of(a, b)
                assert not mend() and not note.exists() and git("status", "--porcelain") == "M VERSION", (a, b)
            git("checkout", "-q", "-f", "--detach", "v1.0.0")
            # --to alone would install: it says what it goes with.
            assert go("--to", "1.0.0") == go("--channel", "beta", "--to", "1.0.0") == msg("py.toAlone")
            put(vh, {f"{DEV}/fed.json": b'{"files": {}}'})  # it follows a clone
            write_setup(vh, {**read_setup(vh), "source": "x"})
            assert go("--update", "--to", "1.0.0") == go("--check", "--to", "1.0.0") == msg("dev.noUpdate", repo="x")
            remove(vh / DEV)
            # --dev on a home that an update left halfway: put back first, then followed by this run, the clone where it was.
            write_setup(vh, {**read_setup(vh), "files": {"a.js": ""}, "undo": {"clone": one, "repo": str(REPO), "to": "1.1.1"}})
            dev = mock.Mock(**{"seed.side_effect": lambda h: put(vh, {"seeded": b"" if "undo" in read_setup(h) else b"whole"})})
            with mock.patch.dict(globals(), dev_tools=lambda: dev):
                assert go("--dev") == 0 and (vh / "seeded").read_bytes() == b"whole" and dev.follow.called and at() == v0
            # Two updates started together: the second says so. A disk without locks stops none.
            with alone():
                assert go("--update") == msg("py.cloneBusy", path=REPO)
            if os.name != "nt":
                import fcntl
                with mock.patch.object(fcntl, "flock", side_effect=OSError(45, "not supported")), alone():
                    pass
            assert command([sys.executable, "-c", r"import sys; sys.stdout.buffer.write(b'\xe9')"], 20, text=True, encoding="utf-8").stdout == "\ufffd"
            assert reason(subprocess.CalledProcessError(-9, ["git", "x"])) == msg("py.exitCode", program="git", code=-9)
            assert reason(subprocess.CalledProcessError(1, ["git"], stderr="fatal: gone.\n")) == "fatal: gone"
            # --update hands its language on, and --progress ends as done.
            installed("1.0.0")
            assert go("--update", "--progress") == 0 and f" --lang {LANG}" in (vh / "ran").read_text() and ran() == "1.1.1"
            assert json.loads((vh / ".setup-run.json").read_text())["state"] == "done"
            # A ZIP download has no .git; a setup.json that can't be read stops everything but --doctor, and stays as it is.
            with mock.patch.dict(globals(), REPO=src):
                assert go("--update") == go("--check") == msg("py.notClone", path=src)
            for bad in ("", '{"version": "1', "[]", "{}"):
                (vh / "setup.json").write_text(bad)
                for argv in ([], ["--update"], ["--check"], ["--agents", "codex"], ["--claude-on", str(t / "x")], ["--later", "git-graph"], ["--add", "git-graph"], ["--channel", "beta"]):
                    assert go(*argv) == msg("py.setupUnreadable", path=vh / "setup.json", home=vh), argv
                assert (vh / "setup.json").read_text() == bad
            with mock.patch.dict(globals(), gh_signed_in=lambda: False):
                doc = doctor(vh)
            assert not doc["ok"] and msg("py.setupUnreadable", path=vh / "setup.json", home=vh) in doc["problems"], doc
            # --channel alone is only written down; an unknown one changes nothing.
            installed("1.0.0", mods=["x"])
            assert go("--channel", "beta") == 0 and read_setup(vh) == {"version": "1.0.0", "mods": ["x"], "channel": "beta"}
            assert go("--channel", "nightly") == msg("py.badChannel", channel="nightly", known=", ".join(CHANNELS)) and read_setup(vh)["channel"] == "beta"
            # An install without a key yet checks against the clone's own.
            (vh / "setup-signers").unlink()
            assert updated() == 0 and ran() == "1.1.1"
            # A first install from a clone just made takes the channel's newest version, not the branch; one with work in it,
            # or a version checked out on purpose, is installed as it is.
            publish("1.2.0-beta.1")
            pg("commit", "-q", "--allow-empty", "-m", "work in progress")
            for f in ("setup.json", "ran"):
                (vh / f).unlink()
            for argv, want in (([], "1.1.1"), (["--channel", "beta"], "1.2.0-beta.1")):
                REPO = t / f"new-{want}"
                subprocess.run(["git", "clone", "-q", str(pub), str(REPO)], capture_output=True, check=True)
                assert go(*argv) == 0 and ran() == want and at() == pg("rev-parse", f"v{want}^{{commit}}"), want
            assert go() == "installed"
            # A version's commit stands alone: what earlier ones shipped is still known.
            git("checkout", "-q", "--detach", git("-c", "user.name=t", "-c", "user.email=t", "commit-tree", "HEAD^{tree}", "-m", "x"))
            assert shipped_before("x", b"1.0.0") and not shipped_before("x", b"mine")
            # keys.json, on each system: as a version shipped it, the new one replaces it. Changed here, it stays, even when it
            # was committed in the clone and sent to a fork; the shortcuts this version adds are named, but for those whose keys
            # are taken.
            keyed = lambda *names, terminal=(): json.dumps({"global": dict.fromkeys(names, "a"), "terminal": dict.fromkeys(terminal, "a")}, indent=1).encode()
            old, new, own, src = (keyed("mac"), keyed("pc")), tuple(keyed(k, "f1", "f2", terminal=["f3"]) for k in ("mac", "pc")), keyed("own"), t / "keys"
            src.mkdir()
            for version, files in (("1.9.0", old), ("1.9.1", new)):
                for f, data in zip(("keys.json", PC_KEYS), files):
                    (pub / "home" / f).write_bytes(data)
                    (src / f).write_bytes(data)
                publish(version)
                git("fetch", "-q", "--no-tags", "origin", f"refs/tags/v{version}:refs/tags/v{version}")
            for f in ("keys.json", PC_KEYS):
                (REPO / "home" / f).write_bytes(own)
            git("add", "home")
            git("-c", "user.name=t", "-c", "user.email=t", "-c", "commit.gpgsign=false", "commit", "-q", "-m", "mine")
            git("update-ref", "refs/remotes/fork/mine", "HEAD")

            def keyed_by(mine, version="1.9.0"):
                """What keys_for() gives, and says."""
                got = []
                code, out = said(lambda: got.append(keys_for(src, mine, version)))
                assert code == 0, code
                return got[0], out
            for system, pc in (("macos", 0), ("windows", 1), ("linux", 1)):
                with mock.patch.dict(globals(), OS=system):
                    for mine in (None, old[pc], old[pc].replace(b"\n", b"\r\n"), new[pc], old[0]):
                        assert keyed_by(mine) == (new[pc], ""), (system, mine)
                    path = REPO / "home" / ("keys.json", PC_KEYS)[pc]
                    for mine, names in ((own, "f1, f2, f3"), (keyed("own", "f1", "f3"), "f2, f3"), (keyed("f1", "f2", terminal=["f3"]), None), (b"", None), (b"{", None), (b"[]", None), (b'{"global": null}', None)):
                        assert keyed_by(mine) == (mine, msg("py.keysKept", path=path, keys=names) + "\n" if names else ""), (system, mine)
                    for version in ("1.9.1", "9.9.9", None):  # nothing new, or a version this clone doesn't know
                        assert keyed_by(own, version) == (own, ""), (system, version)
                    with mock.patch.dict(globals(), REPO=t / "no-clone"):  # a ZIP download: no history
                        assert keyed_by(old[pc]) == (old[pc], ""), system
                    with mock.patch.dict(globals(), command=lambda cmd, *_, **kw: subprocess.CompletedProcess(cmd, 128, "x" if kw.get("text") else b"", b"")):  # git log answers, git show fails
                        assert keyed_by(b"") == (b"", ""), system
            git("checkout", "-q", "trunk")
            (REPO / "home/x").write_text("mine")
            head = at()
            assert go() == "installed" and at() == head
            git("checkout", "-q", "--", "home/x")
            assert go("--channel", "beta") == 0
            pg("tag", "-d", *pg("tag").split())
            git("checkout", "-q", "trunk")
            assert go() == msg("py.noVersion", channel="stable")
        finally:
            REPO = saved_repo


def run(argv):
    """main with --detach (start again in the background and return at once: Herdr reloading can't stop it) and
    --progress (state, step, mod and error in home/.setup-run.json, for Herdr to follow)."""
    global PROGRESS
    bad = bad_arg(argv)
    if bad is not None:
        known = argv[:argv.index(bad)] if bad in VALUED else argv
        set_lang(known, home_of(known))
        sys.exit(msg("py.argValue" if bad in VALUED else "py.badArg", arg=bad))
    if {"--uninstall", "--wait"} <= set(argv):
        return in_tab(argv)
    if "--detach" in argv:
        rest = [a for a in argv if a != "--detach"]
        # A hidden console (not none): with DETACHED_PROCESS every git it runs would open its own window.
        flags = 0x08000000 | 0x00000200 if os.name == "nt" else 0  # CREATE_NO_WINDOW | CREATE_NEW_PROCESS_GROUP
        subprocess.Popen([sys.executable, "-X", "utf8", str(Path(__file__).resolve()), *rest], stdin=subprocess.DEVNULL,
                         stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, creationflags=flags, start_new_session=os.name != "nt")
        return
    if "--progress" in argv:
        PROGRESS = home_of(argv) / ".setup-run.json"
        with contextlib.suppress(OSError):
            write_atomic(PROGRESS, json.dumps({"mods": sorted(ids(argv, "--add")), "remove": sorted(ids(argv, "--remove")), "state": "running", "step": "start",
                                               "started": time.time(), "at": time.time()}))
    try:
        main([a for a in argv if a != "--progress"])
    except SystemExit as e:
        if e.code in (None, 0):  # an update ends with the new version's own run
            progress(state="done", step="done", current=None)
        else:
            progress(state="failed", error=str(e.code) if not isinstance(e.code, int) else f"exit {e.code}")
        raise
    except BaseException as e:
        progress(state="failed", error=reason(e))
        raise
    progress(state="done", step="done", current=None)


if __name__ == "__main__":
    for out in filter(None, (sys.stdout, sys.stderr)):  # a terminal that can't show a character gets "?", not a traceback
        out.reconfigure(errors="replace")
    demo() if sys.argv[1:] == ["--demo"] else run(sys.argv[1:])
