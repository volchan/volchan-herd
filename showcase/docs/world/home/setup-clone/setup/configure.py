#!/usr/bin/env python3
"""DEMO stub of configure.py: canned answers for the fictive Herdr instance in /tmp/hdemo. Never touches a real setup."""
import json, os, sys
from pathlib import Path

CLONE = Path(__file__).resolve().parent.parent
argv = sys.argv[1:]
DEMO = Path(os.environ.get("HOME", "/tmp/hdemo"))
home = Path(argv[argv.index("--home") + 1]) if "--home" in argv else DEMO / ".config/herdr-app"
setup = json.loads((home / "setup.json").read_text(encoding="utf-8"))
catalogue = json.loads((CLONE / "setup/mods.json").read_text(encoding="utf-8"))["optional"]
latest = (CLONE / "VERSION").read_text().strip()
B = str(DEMO / ".local/bin")

NOTES = {  # newest first; the installed one, then enough earlier ones for the "show more versions" row
    "2026.12.20.22": ["Pull requests: the hover card shows the checks still running", "Project: a phase card opens on its first open issue"],
    "2026.12.20.21": ["Calendar: a meeting's room shows under its title"],
    "2026.12.20.20": ["Ports: a forwarded port keeps its number after a restart"],
    "2026.12.20.19": ["Status bar: the branch name is cut in the middle, not at its end", "Stats: the network graph keeps its scale"],
    "2026.12.20.18": ["Containers: the logs open at their last line", "Files: a renamed folder stays unfolded", "Revive: the list is sorted by last use"],
    "2026.12.20.17": ["Git: a commit's files open beside the graph"],
    "2026.12.20.16": ["Tabs: a tab keeps its title after a restart", "Spaces: the rail remembers its folded state"],
    "2026.12.20.15": ["Calendar: all-day events show first"],
    "2026.12.20.14": ["Project: the sprint bar follows the dates of the sprint", "Pull requests: draft ones are dimmed"],
    "2026.12.20.13": ["Ports: a click on a port opens it in the browser"],
    "2026.12.20.12": ["Revive: a session closed by mistake comes back in its own tab"],
    "2026.12.20.11": ["Files: the filter keeps the folders unfolded"],
    "2026.12.20.10": ["Stats: the memory meter counts compressed memory", "Status bar: the stash count shows"],
    "2026.12.20.9": ["Containers: a stopped one can be started from its row"]}
FRESH = [  # the versions waiting
    {"version": "2026.12.21.1", "notes": [
        "Pull requests: the hover card lists the reviewers who still have to vote first",
        "Project: the phase card shows the days left in the sprint",
        "Updates: a mod's diff opens at its first changed file"]},
    {"version": "2026.12.20.23", "notes": [
        "Session bar: the 7d meter turns amber from 80 %",
        "Revive: the dialog keeps its scroll position while it refreshes"]}]
history = [{"version": v, "notes": n} for v, n in NOTES.items()]

if "--notes" in argv:  # before --doctor, asked with it
    print(json.dumps({"history": history}, ensure_ascii=False))
elif "--doctor" in argv:
    tools = {"git": "/usr/bin/git", "herdr-app": f"{B}/herdr-app", "hc": f"{B}/hc", "gh": f"{B}/gh", "az": None,
             "devpod": f"{B}/devpod", "ssh": "/usr/bin/ssh", "claude": f"{B}/claude"}
    mods = [{"id": m["id"], "supported": True, "installed": (home / "mods" / m["id"]).is_dir(), "missing": [],
             "recommended": bool(m.get("recommend"))} for m in catalogue]
    print(json.dumps({"ok": True, "os": "macos", "python": "3.12.8", "tools": tools, "font": True, "home": str(home),
                      "installed_version": setup.get("version"), "repo_version": latest, "mods": mods,
                      "agents": ["claude"], "agents_chosen": setup.get("agents"), "main_agent": setup.get("main_agent")}, indent=2))
elif "--check" in argv and "--to" in argv:
    print(json.dumps({"version": argv[argv.index("--to") + 1], "gone": [{"id": "port-forward", "label": "Port forward"}]}))
elif "--check" in argv:
    print(json.dumps({
        "edited": ["mods/islands-workspace-chrome/settings.json"], "conflicts": [], "merge_dir": str(home / ".merge/_setup"),
        "current": setup.get("version"), "latest": latest, "update": True,
        "notes": FRESH, "empty": ["rc", "beta", "alpha"], "left": False, "merge_to": None,
        "versions": [{**v, "blocked": None} for v in FRESH] + [{**v, "blocked": "tooOld" if i else "installed"} for i, v in enumerate(history)],
        "offer": [], "new": 0, "available": []}, ensure_ascii=False))
elif "--agents" in argv:
    setup["agents"] = [a for a in argv[argv.index("--agents") + 1].split(",") if a and a != "-"]
    if "--main" in argv:
        setup["main_agent"] = argv[argv.index("--main") + 1]
    (home / "setup.json").write_text(json.dumps(setup, indent=2) + "\n", encoding="utf-8")
# --update, --add, --later, --never, --uninstall: accepted, nothing done (demo).
