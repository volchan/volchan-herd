"""Fake setup clone at /tmp/hdemo/setup-clone (its VERSION and configure.py stub come from world/home):
copies setup/mods.json, setup/agents.json and the two keys files from the real clone (read-only), writes home/upstream.json with the
origins renamed to github.com/acme/<repo> (the real upstream owners never show), and points APP/setup.json at it
as an install of 2026.12.20.22 in English with Claude Code as the agent."""
import json, os, re, shutil
from pathlib import Path

DEMO = Path("/tmp/hdemo")
APP = DEMO / ".config/herdr-app"
CLONE = DEMO / "setup-clone"
answers = json.loads((APP / "setup.json").read_text(encoding="utf-8"))

# The real clone: the one the setup was installed from (kept in .real-source for a rerun).
mark = CLONE / ".real-source"
real = Path(answers["source"] if answers["source"] != str(CLONE) else mark.read_text())
assert (real / "setup/mods.json").is_file(), f"no setup clone at {real}"
mark.write_text(str(real))

(CLONE / "setup").mkdir(parents=True, exist_ok=True); (CLONE / "home").mkdir(parents=True, exist_ok=True)
for f in ("setup/mods.json", "setup/agents.json", "home/keys.json", "home/keys.windows-linux.json"):  # the keys: Commands compares with them
    shutil.copyfile(real / f, CLONE / f)
up = json.loads((real / "home/upstream.json").read_text(encoding="utf-8"))
for m in up["mods"].values():
    m["repo"] = re.sub(r"^https://github\.com/[^/]+/", "https://github.com/acme/", m["repo"])
(CLONE / "home/upstream.json").write_text(json.dumps(up, indent=2) + "\n")

# "repo" shows in a picture: never the address of a contributor's fork.
answers.update(source=str(CLONE), repo="https://github.com/volchan/volchan-herd.git", version="2026.12.20.22", lang="en", agents=["claude"], main_agent="claude", agents_found=["claude"])
answers.pop("welcome", None)
(APP / "setup.json").write_text(json.dumps(answers, indent=2) + "\n")
print("setup clone:", CLONE, "from", real)
