#!/usr/bin/env python3
"""Checks of a change of version that fails: python3 setup/back_check.py [--all] (a few seconds, needs no network, installs nothing).

Another version's install (configure.py's install_from()) fails, or the computer stops, at each of its writes in turn, the file
then written cut in half; undo() must put the folder back as it was, to the byte. Then undo() itself is stopped at each of
its writes: the next one must finish. One write fails, the next one is where the computer stops; --all: both at each. All of it in a temporary folder, with small versions made here.
"""
import contextlib
import io
import itertools
import json
import os
import shutil
import sys
import tempfile
import types
from pathlib import Path
from unittest import mock

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
import configure as S

LAYOUT, KEPT, MERGED = f"layouts/{S.CATALOGUE['layout']}.json", f"{S.REMOVED_KEPT}/timesheet/config.json", f"{S.MERGE.as_posix()}/c.md"
OPEN = json.dumps({"id": "root", "children": [], "background": {"image": "backgrounds/2.jpg", "fit": "contain"}})
# The setup's files. a, b: a file where the other version has a folder; w: a file of the person's in the older version's way.
NEWER = {"mods/x/x.js": "2", "mods/x/x.json": "2", "mods/x/new/n.js": "2", "mods/x/a": "2", "mods/x/b/b.js": "2", "mods/x/nest/n.js": "2", "mods/later/l.js": "2", "mods/git-graph/g.js": "2",
         "backgrounds/2.jpg": "2", "bin/run": "2", "DESIGN.md": "2", "keys.json": "2", S.PC_KEYS: "2"}
OLDER = {"mods/x/x.js": "1", "mods/x/x.json": "1", "mods/x/a/a.js": "1", "mods/x/b": "1", "mods/x/w/w.js": "1", "mods/x/nest/n.js": "1", "mods/early/e.js": "1", "mods/timesheet/t.js": "1", "bin/run": "1",
         "DESIGN.md": "1", "CLAUDE.md": "1", "keys.json": "{}", S.PC_KEYS: "{}", "backgrounds/1.png": "1",
         LAYOUT: json.dumps({"id": "root", "children": [{"id": "x"}], "background": {"image": "backgrounds/1.png", "fit": "cover"}})}
MINE = {"mods/later/config.json": "m", "mods/git-graph/config.json": "m", "mods/x/config.json": "m", "mods/x/w": "m", "mods/x/note": "m", "mods/me/m.js": "m",
        "bin/mine": "m", "settings.json": "{}", "CLAUDE.md": "m", MERGED: "m", KEPT: "m", "data/s.json": "m", LAYOUT: OPEN, "layouts/mine.json": OPEN}
# Written between the failure and the putting back, by the person or a running mod: it stays.
SINCE = {"data/s.json": "since", "mods/me/config.json": "since", "mods/later/config.json": "since", "settings.json": '{"since": 1}'}
# Changed since in what is put back or taken away: copied to data/ first.
REDONE = {"mods/x/x.js": "mine", LAYOUT: '{"mine": 1}', "mods/early/e.js": "mine", "mods/timesheet/config.json": "mine", KEPT: "mine", MERGED: "mine"}
WRITES = {"os.mkdir", "os.rename", "os.remove", "os.rmdir", "os.chmod", "os.symlink"}


class Stop(BaseException):
    """The power goes: nothing is written any more."""


class Fault:
    """The write number at fails with kind; with Stop, all those after it too."""
    kind, at = None, 0

    def audit(self, event, args):
        if event == "_winapi.CopyFile2":  # shutil.copy2() on Windows, from Python 3.12 on: no "open"
            event, args = "open", (args[1], None, os.O_WRONLY)
        if not self.kind or event not in WRITES and not (event == "open" and not isinstance(args[0], int) and isinstance(args[2], int) and args[2] & (os.O_WRONLY | os.O_RDWR)):
            return
        self.at -= 1
        if self.at == 0 or self.at < 0 and self.kind is Stop:
            kind = self.kind
            if event == "open" and self.at == 0:
                with self.off():
                    Path(args[0]).write_bytes(b"ha")
            raise kind(28, "full")

    def off(self):
        return mock.patch.object(self, "kind", None)

    def fired(self, n, kind, step):
        """Runs step with its write n failing: whether it has that many."""
        self.at, self.kind = n, kind
        with contextlib.suppress(OSError, Stop), contextlib.redirect_stderr(io.StringIO()):
            S.said(step)
        self.kind = None
        return self.at <= 0


def put(root, files):
    for rel, data in files.items():
        (root / rel).parent.mkdir(parents=True, exist_ok=True)
        (root / rel).write_bytes(data.encode())


def main(t, kinds):
    home, src, out = t / "home", t / "older", t / "out"
    put(home, {**NEWER, **MINE})
    (home / "mods/me/empty").mkdir()
    for f in KEPT, "DESIGN.md", "keys.json", "mods/x/x.json", "bin/run", "bin/mine":  # a mod's settings are their owner's only, wherever they are copied, and so is a file that the person closed
        (home / f).chmod(0o600)
    shut = (home / KEPT).parent, home / "mods/x", home / "mods/x/nest", home / "bin", home / "layouts"
    for d in shut:
        d.chmod(0o700)
    put(src, OLDER)
    (src / "mods/early").chmod(0o750)
    src.chmod(0o700)  # as build() makes it
    out.mkdir()
    if os.name != "nt":  # what links lead to is put back too
        for rel in ("DESIGN.md", "mods/x/nest", "mods/x", "data"):
            (home / rel).rename(out / Path(rel).name)
            (home / rel).symlink_to(out / Path(rel).name)
    S.write_setup(home, {"version": "2.0.0", "mods": ["git-graph"], "known": [], "files": {rel: S.digest(data.encode()) for rel, data in NEWER.items()}})

    def state():
        """{path: (its mode, its bytes)}"""
        return {p.relative_to(t).as_posix(): (p.lstat().st_mode, p.read_bytes() if p.is_file() else None)
                for d in (home, out) for p in (d, *d.rglob("*")) if "changed-here.old-" not in p.as_posix() and p.name != Path(S.UNDONE).name}

    def keep(where):
        shutil.rmtree(where, ignore_errors=True)
        for d in [p for p in t.iterdir() if p.name in ("home", "older", "out") or ".backup-" in p.name]:
            shutil.copytree(d, where / d.name, symlinks=True)

    def reset(where):
        for d in [p for p in t.iterdir() if p.name in ("home", "older", "out") or ".backup-" in p.name]:
            shutil.rmtree(d)
        for d in where.iterdir():
            shutil.copytree(d, t / d.name, symlinks=True)

    def same(now, was, what):
        diff = sorted(p for p in was.keys() | now.keys() if was.get(p) != now.get(p))
        assert not diff, f"{what}: not as it was: {', '.join(diff)}"

    pending = lambda: "undo" in S.read_setup(home)
    install = lambda: S.install_from(src, home, {"timesheet"}, None, (), ())
    undone = lambda: S.said(S.undo, home)[0] == 0 and not pending()
    recovered = lambda: S.said(S.recover, home, [])[0] == 0 and not pending()
    closed = lambda p: os.name == "nt" or not p.stat().st_mode & 0o077
    copied_in = lambda dirs: {(p.relative_to(d).as_posix(), p.read_text()) for d in dirs for p in Path(d).rglob("*") if p.is_file()}
    copies = lambda: copied_in((home / "data").glob("changed-here.old-*"))
    told = lambda: json.loads((home / S.UNDONE).read_text())
    before, start, cut, fault, count = state(), t / "start", t / "cut", Fault(), 0
    S.write_setup(home, {**S.read_setup(home), "undo": {"clone": "x", "to": "1.0.0"}})
    keep(start)
    sys.addaudithook(fault.audit)
    sys.addaudithook(S.inherited)
    assert fault.fired(1, OSError, lambda: sys.audit("_winapi.CopyFile2", "a", str(t / "copied"), 0)) and (t / "copied").read_bytes() == b"ha", "Windows' own copy isn't seen"
    copied = S.backup

    def closed_before(b):
        assert S.OS == "windows" or any(map(closed, [p for p in (b, *b.parents) if t in p.parents and p.exists()])), f"{b}: open to others until it gets its rights"

    def watched(step):
        """step(a, b) gives b the rights of a last: when a is private, b or a folder it is in must be closed before."""
        def run(a, b, *args, **kw):
            if closed(Path(a)):
                closed_before(Path(b))
            return step(a, b, *args, **kw)
        return run

    chmods = S.set_mode

    def set_mode(path, mode):
        if path.is_file() and not mode & 0o077:
            closed_before(path)
        chmods(path, mode)

    def backup(folder):
        with fault.off():  # one that fails changes nothing: configure.py --demo
            return copied(folder)
    with mock.patch.multiple(S, VERSION="1.0.0", onto=lambda commit: None, git=lambda *_, **kw: "", alone=contextlib.nullcontext, edits=lambda *_: ({"DESIGN.md": b"1, mine"}, {"bin/run": b"2"}), shipped_before=lambda rel, _: rel == "keys.json", origin_url=lambda: "",
                             agents_found=lambda: [], backup=backup, set_mode=set_mode), \
         mock.patch.object(S, "shutil", types.SimpleNamespace(**{**vars(shutil), **{n: watched(getattr(shutil, n)) for n in ("copy2", "copymode")}})), mock.patch.object(S.time, "sleep"), mock.patch.object(S.time, "strftime", lambda _, n=itertools.count(1): str(next(n))), mock.patch.object(os, "getpid", itertools.count(1).__next__):  # each run has its own temp files
        for turn in kinds:
            n = 1
            while fault.fired(n, kind := turn[n % len(turn)], install):
                if pending():
                    last = n  # cut once all was copied: serves below
                    assert undone(), (kind, n)
                    same(state(), before, f"install, {kind.__name__} at write {n}")
                    assert not copies(), (kind, n)
                else:  # stopped after its end, or by what an install does without
                    assert S.read_setup(home)["version"] == "1.0.0" and (home / "keys.json").read_text() == "{}", (kind, n)
                    for rel in (LAYOUT, "layouts/mine.json"):  # the newer version's picture stays when it couldn't be taken away
                        shown = json.loads((home / rel).read_text())["background"]
                        assert (home / shown["image"]).is_file() and shown["fit"] == "contain", (kind, n, rel)
                reset(start)
                n += 1
            assert n > 40 and not pending(), (kind, n)
            assert closed(home / "mods/timesheet/config.json"), "put back from removed-mods, open to others"
            for f in home / "mods/x/x.json", home / "DESIGN.md", home / "keys.json", home / "bin/mine", *(home / "bin").glob("run.old-*"):
                assert closed(f), f"{f.name}: closed by the person, open to others after an install"
            for d in shut[1:]:
                assert closed(d), f"{d.name}: a folder closed by the person, open to others after an install"
            assert (home / "mods/early").stat().st_mode == (src / "mods/early").stat().st_mode, "a new folder hasn't the setup's rights"
            assert (home / "DESIGN.md").read_text() == "1, mine" and len(list((home / "bin").glob("run.old-*"))) == 1
            count += n - 1
            reset(start)
        fault.fired(last, Stop, install)
        put(home, {**SINCE, **REDONE, "../outside": "mine"})
        for d in shut[1:]:
            d.chmod(0o755)  # as an install from before copy_into() does
        setup = S.read_setup(home)
        S.write_setup(home, {**setup, "agents": ["codex"], "undo": {**setup["undo"], "files": {**setup["undo"]["files"], "../outside": ""}}})
        keep(cut)
        assert recovered() and copies() >= REDONE.items() and not copies() & SINCE.items(), copies()
        assert all(map(closed, (home / "data").glob("changed-here.old-*"))), "the copies are open to others"
        assert closed(home / S.UNDONE), "the note of what was undone is open to others"
        assert not [rel for rel, _ in copies() if rel.startswith((f"{S.REMOVED_KEPT}/later/", f"{S.REMOVED_KEPT}/git-graph/"))], "the settings of a mod just taken out pass for changed"
        assert (told()["to"], told()["installed"]) == ("1.0.0", "2.0.0") and copied_in(told()["kept"]) == copies(), told()
        assert S.read_setup(home).pop("agents") == ["codex"] and (t / "outside").read_text() == "mine"
        before["home/setup.json"] = state()["home/setup.json"]
        assert all((home / rel).read_bytes() == data.encode() for rel, data in SINCE.items())
        since = {p: now for p, now in state().items() if now[1] and b"since" in now[1]}
        same(state(), {**before, **since}, "undo, with files written since")
        before.update(since)
        for turn in kinds:
            reset(cut)
            n = 1
            while fault.fired(n, kind := turn[n % len(turn)], lambda: S.recover(home, [])):
                assert not pending() or recovered(), (kind, n)
                assert copies() >= REDONE.items(), (kind, n)
                assert kind is OSError or copied_in(told()["kept"]) >= REDONE.items(), (kind, n)
                same(state(), before, f"undo, {kind.__name__} at write {n}")
                reset(cut)
                n += 1
            assert n > 30 and not pending(), (kind, n)
            count += n - 1
        for mode in None, "0700", [], -1, 1 << 99:  # setup.json's, by hand or by another version
            reset(cut)
            S.write_setup(home, {**S.read_setup(home), "undo": {**S.read_setup(home)["undo"], "mode": mode}})
            assert recovered(), mode
        # Another account's folder and file, whose rights can't be changed: they stop neither an undo nor an install.
        chmod, theirs = os.chmod, {str(home), str(home / "bin/mine")}

        def refused(p, *mode, **kw):
            if str(p) in theirs:
                raise PermissionError(1, "not the owner")
            chmod(p, *mode, **kw)
        for step, where in (recovered, cut), (lambda: S.said(install)[0] == 0 and S.read_setup(home)["version"] == "1.0.0", start):
            reset(where)
            for p in theirs:
                chmod(p, 0o644 if p.endswith("mine") else 0o755)
            with mock.patch.object(os, "chmod", refused), mock.patch.object(S, "set_mode", chmods):
                assert step()
        reset(cut)
        put(home, {"mods/x/new": "since"})  # a file where a folder comes back: set aside
        assert recovered() and (home / "mods/x/new/n.js").read_text() == "2" and [p.read_text() for p in (home / "mods/x").glob("new.old-*")] == ["since"]
        with mock.patch.object(S, "OS", "windows"):  # S.inherited() refuses a mode
            reset(start)
            assert S.said(install)[0] == 0
            reset(cut)
            assert recovered() and copies()
    print(f"ok: {count} failures")


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as folder, mock.patch.dict(os.environ, {"HOME": folder, "USERPROFILE": folder, "CLAUDE_CONFIG_DIR": folder, "HERDR_APP_HOME": folder}):
        main(Path(os.path.realpath(folder)), ((OSError,), (Stop,)) if "--all" in sys.argv else ((OSError, Stop),))
