#!/usr/bin/env python3
"""docs/shortcuts*.md against home/keys.json and home/keys.windows-linux.json. Development only: no version holds it.

A table headed "macOS" and "Windows / Linux" is checked, but for one after <!-- not keys.json -->: its bold words are keys
of that system's file, every key of both files is in it, a row's two cells run the same commands, and a system with no key
says "none" ("aucun").
"""
import json
import re
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
FILES = ("keys.json", "keys.windows-linux.json")
NAMES = {"left": "←", "right": "→", "up": "↑", "down": "↓", "cmd": "Cmd", "ctrl": "Ctrl", "alt": "Alt", "shift": "Shift",
         "enter": "Enter", "backspace": "Backspace", "pageup": "Page Up", "pagedown": "Page Down"}
FR = {"shift": "Maj", "enter": "Entrée", "backspace": "Retour arrière"}
PAGES = {"docs/shortcuts.md": ({}, "none"), "docs/shortcuts.fr.md": (FR, "aucun")}


def written(spec, lang):
    """"cmd-shift--" as a page writes it: Cmd+Shift+-"""
    mods = re.match(r"(?:(?:cmd|ctrl|alt|shift)-)*", spec)[0]
    words = [*mods.split("-")[:-1], spec[len(mods):]]
    return "+".join(lang.get(w) or NAMES.get(w) or w[0].upper() + w[1:] for w in words)


def keys_of(cell):
    """The bold words of a cell; "Cmd+1…9" is nine of them."""
    for key in re.findall(r"\*\*(.+?)\*\*", cell):
        span = re.search(r"(\d)…(\d)$", key)
        yield from [f"{key[:span.start()]}{n}" for n in range(int(span[1]), int(span[2]) + 1)] if span else [key]


def rows(text):
    """The two key cells of every row of the checked tables."""
    checked, skip = False, False
    for line in text.splitlines():
        cells = [c.strip() for c in line.strip().strip("|").split("|")]
        if not line.startswith("|"):
            checked, skip = False, line.startswith("<!-- not keys.json")
        elif cells[1:] == ["macOS", "Windows / Linux"]:
            checked = not skip
        elif checked and not set(cells[0]) <= set("-: "):
            yield cells[1:]


def problems(page, text, files, lang, none):
    bound = [{written(spec, lang): action for spec, action in file.items()} for file in files]
    seen = [set(), set()]
    for row in rows(text):
        if len(row) != 2:
            yield f"{page}: a row without its two key cells: {row}"
            continue
        run = []
        for side, cell in enumerate(row):
            keys = set(keys_of(cell))
            seen[side] |= keys
            if not keys and cell != none:
                yield f'{page}: a cell holds no key and is not "{none}": {cell!r}'
            for key in sorted(keys - bound[side].keys()):
                yield f"{page}: {key} is not in {FILES[side]}"
            run.append({bound[side][k] for k in keys & bound[side].keys()})
        if all(run) and run[0] != run[1]:
            yield f"{page}: a row's keys run different commands: {sorted(run[0] ^ run[1])}"
        for side in (0, 1):
            if row[1 - side] == none:
                for action in sorted(run[side] & set(files[1 - side].values())):
                    yield f'{page}: {action} says "{none}" for {FILES[1 - side]}, which binds it'
    for side in (0, 1):
        for key in sorted(bound[side].keys() - seen[side]):
            yield f"{page}: {key} of {FILES[side]} is missing: add it to the row of what it does"


def main():
    sys.stdout.reconfigure(errors="backslashreplace")
    files = [{spec: str(action) for section in json.loads((REPO / "home" / f).read_text(encoding="utf-8")).values()
              for spec, action in section.items()} for f in FILES]
    found = [p for page, (lang, none) in PAGES.items()
             for p in problems(page, (REPO / page).read_text(encoding="utf-8"), files, lang, none)]
    print("\n".join(found) or "ok")
    sys.exit(bool(found))


if __name__ == "__main__":
    main()
