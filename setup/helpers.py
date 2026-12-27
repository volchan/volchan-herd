#!/usr/bin/env python3
"""Copies the shared helpers of lib/ into the mods that use them: mods can't import each other. Development only: no version holds
lib/ nor this file, only the copies.

helpers.py           writes every copy lib/manifest.json lists, "@MOD@" replaced by the mod's name: home/mods/<mod>/<helper> or, for
                     an external mod, the file that setup/patches/<mod>.patch adds. A change made in a copy is lost
helpers.py --check   writes nothing: names each copy that differs, is missing or isn't listed
helpers.py --demo    the self-check

Both exit 1 when something is left to do by hand. No network.
"""
import contextlib
import hashlib
import io
import json
import re
import sys
import tempfile
from pathlib import Path

from configure import REPO, apply, norm, write_atomic


def added(name, data):
    """The part of a git patch that adds the file name, as git writes it: configure.py --patch makes the same bytes."""
    lines = data.split(b"\n")[:-1]
    blob = hashlib.sha1(b"blob %d\0" % len(data) + data).hexdigest()
    head = f"diff --git a/{name} b/{name}\nnew file mode 100644\nindex {'0' * 40}..{blob}\n--- /dev/null\n+++ b/{name}\n@@ -0,0 +1,{len(lines)} @@\n"
    return head.encode() + b"".join(b"+%s\n" % line for line in lines)


def compare(repo):
    """What differs from lib/: ({file: its new content}, [the copies in them], [what only a person can settle])."""
    manifest = json.loads((repo / "lib/manifest.json").read_text(encoding="utf-8"))
    external = json.loads((repo / "home/upstream.json").read_text(encoding="utf-8"))["mods"]
    writes, stale, wrong, texts = {}, [], [], {}
    for helper in sorted({f.name for f in (repo / "lib").glob("*.js")} | set(manifest)):
        # A Windows checkout may hold CRLF: that alone is no difference.
        texts[helper] = norm((repo / "lib" / helper).read_bytes())
        if not texts[helper].endswith(b"\n"):
            wrong.append(f"lib/{helper}: its last line has no end of line")
    copy = lambda helper, mod: texts[helper].replace(b"@MOD@", mod.encode())
    unlisted = "not listed in lib/manifest.json. Add the mod there, or delete this copy"

    for helper in texts:
        mods = manifest.get(helper, [])
        for mod in (m for m in mods if m not in external):
            file = repo / "home/mods" / mod / helper
            if not file.parent.is_dir():
                wrong.append(f"lib/manifest.json: {helper} goes to {mod}, which is neither in home/mods nor in home/upstream.json")
            elif not file.is_file() or norm(file.read_bytes()) != copy(helper, mod):
                writes[file] = copy(helper, mod)
                stale.append(f"home/mods/{mod}/{helper}{'' if file.is_file() else ' (missing)'}")
        wrong += [f"home/mods/{f.parent.name}/{helper}: {unlisted}" for f in sorted((repo / "home/mods").glob(f"*/{helper}")) if f.parent.name not in mods]

    for mod in sorted(m for m in external if not m.startswith("layout:")):
        file = repo / "setup/patches" / f"{mod}.patch"
        # A line of a file's content never starts with "diff": it has a sign before it.
        parts = re.split(rb"(?m)^(?=diff --git )", file.read_bytes() if file.is_file() else b"")
        named = {(re.match(rb"diff --git a/(.+) b/\1\n", p) or [p, p])[1].decode(errors="replace"): p for p in parts if p}
        before = dict(named)
        for helper in texts:
            now, listed = named.get(helper), mod in manifest.get(helper, [])
            is_copy = now is not None and now.split(b"\n")[1].startswith(b"new file")
            if now is not None and listed and not is_copy:
                wrong.append(f"setup/patches/{mod}.patch: {helper} is the mod's own file. Take the mod out of lib/manifest.json, or rename the helper")
            elif is_copy and not listed:
                wrong.append(f"setup/patches/{mod}.patch, {helper}: {unlisted} (from its \"diff --git\" line to the next one)")
            elif listed and now != added(helper, copy(helper, mod)):
                named[helper] = added(helper, copy(helper, mod))
                stale.append(f"setup/patches/{mod}.patch, {helper}{'' if now else ' (missing)'}")
        if named != before:
            writes[file] = b"".join(named[n] for n in sorted(named, key=str.encode))  # git's order
    return writes, stale, wrong


def main(args, repo=REPO):
    if args not in ([], ["--check"]):
        sys.exit(__doc__)
    try:
        writes, stale, wrong = compare(repo)
        if not args and not any(w.startswith("lib/") for w in wrong):
            for file, data in writes.items():
                write_atomic(file, data)
            for name in stale:
                print(f"updated {name}")
            stale = []
    except (OSError, ValueError, KeyError) as e:
        sys.exit(f"helpers.py: {type(e).__name__}: {e}")
    for line in stale + wrong:
        print(line, file=sys.stderr)
    if stale:
        print("These copies differ from lib/. Change lib/, never a copy, then run: python3 setup/helpers.py", file=sys.stderr)
    if stale or wrong:
        sys.exit(1)
    print("helpers.py: ok, every copy is the one of lib/")


def demo():
    with tempfile.TemporaryDirectory() as t:
        repo = Path(t) / "repo"

        def lay(files):
            for rel, data in files.items():
                (repo / rel).parent.mkdir(parents=True, exist_ok=True)
                (repo / rel).write_bytes(data if isinstance(data, bytes) else json.dumps(data).encode())

        def said(*args):
            """(whether it passed, what it says)"""
            out, passed = io.StringIO(), True
            with contextlib.redirect_stdout(out), contextlib.redirect_stderr(out):
                try:
                    main(list(args), repo)
                except SystemExit as e:
                    passed = False
                    print(e, file=out)
            return passed, out.getvalue()

        # git's own number for this content.
        assert b"..ce013625030ba8dba906f756967f9e9ca394464a\n" in added("x", b"hello\n")
        own, patch = repo / "home/mods/own/one.js", repo / "setup/patches/ext.patch"
        first, last = added("a.js", b"a\n"), added("z.js", b"diff --git a/one.js b/one.js\nz\n")
        lay({"lib/one.js": b"// @MOD@\r\nx\r\n", "lib/manifest.json": {"one.js": ["own", "ext", "bare"]}, "home/mods/own/main.js": b"",
             "home/upstream.json": {"mods": {"ext": {}, "bare": {}, "layout:l": {}}}, "setup/patches/ext.patch": first + last})
        passed, text = said("--check")
        assert not passed and not own.exists() and all(f"{n} (missing)" in text for n in ("home/mods/own/one.js", "ext.patch, one.js", "bare.patch, one.js")), text
        assert said()[0] and own.read_bytes() == b"// own\nx\n"
        assert patch.read_bytes() == first + added("one.js", b"// ext\nx\n") + last
        apply(patch.read_bytes(), Path(t) / "built")
        assert (Path(t) / "built/one.js").read_bytes() == b"// ext\nx\n" and (Path(t) / "built/z.js").read_bytes() == b"diff --git a/one.js b/one.js\nz\n"

        # Nothing to do a second time, nor for a copy or an original in CRLF.
        own.write_bytes(b"// own\r\nx\r\n")
        lay({"lib/one.js": b"// @MOD@\nx\n"})
        times = [f.stat().st_mtime_ns for f in (own, patch)]
        assert said("--check")[0] and "updated" not in said()[1] and times == [f.stat().st_mtime_ns for f in (own, patch)]

        # A change in lib/ reaches both kinds of mod; one made in a copy is named.
        lay({"lib/one.js": b"// @MOD@\ny\n"})
        passed, text = said("--check")
        assert not passed and "home/mods/own/one.js\n" in text and "ext.patch, one.js\n" in text
        assert said()[0] and own.read_bytes() == b"// own\ny\n" and patch.read_bytes() == first + added("one.js", b"// ext\ny\n") + last
        own.write_bytes(b"// own\nmine\n")
        assert not said("--check")[0] and own.read_bytes() == b"// own\nmine\n" and said()[0]

        # Told, never deleted nor overwritten: copies that aren't listed, a mod's own file of that name, a mod that isn't here.
        lay({"lib/manifest.json": {}})
        passed, text = said()
        assert not passed and text.count("not listed") == 3 and own.exists(), text
        was = b"diff --git a/one.js b/one.js\nindex 1..2 100644\n--- a/one.js\n+++ b/one.js\n@@ -1 +1 @@\n-a\n+b\n"
        lay({"lib/manifest.json": {"one.js": ["own", "ext", "bare", "gone"]}, "setup/patches/ext.patch": was})
        passed, text = said()
        assert not passed and "mod's own file" in text and "goes to gone" in text and patch.read_bytes() == was, text
        lay({"lib/manifest.json": b"{"})
        assert "JSONDecodeError" in said("--check")[1] and "Copies the shared" in said("--chekc")[1]
    print("ok")


if __name__ == "__main__":
    demo() if sys.argv[1:] == ["--demo"] else main(sys.argv[1:])
