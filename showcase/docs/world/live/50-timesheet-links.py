"""Links the fictive timesheet projects to the demo spaces (their ids exist only once the app runs).

t-store -> space acme-web, t-billing -> space billing-api (created by 10-spaces.py); a missing space is skipped,
so its project shows the "Project without a space" warning instead.
"""
import json
import os
import subprocess

DEMO = "/tmp/hdemo"
APP = f"{DEMO}/.config/herdr-app"
assert os.environ.get("HOME") == DEMO and os.environ.get("HERDR_APP_HOME") == APP, "run me through herdr-doc-shots"

LINKS = {"t-store": "acme-web", "t-billing": "billing-api"}
CONFIG = f"{APP}/mods/timesheet/config.json"

spaces = json.loads(subprocess.run(["herdr-app", "ls"], env=os.environ, capture_output=True, text=True, check=True).stdout)["spaces"]
by_name = {s["name"]: s for s in spaces}
cfg = json.load(open(CONFIG))
links = {task: {"space": by_name[name]["id"], "name": name, "folder": by_name[name].get("folder") or f"{DEMO}/code/{name}", "machine": None}
         for task, name in LINKS.items() if name in by_name}
if cfg.get("links") != links:
    cfg["links"] = links
    with open(CONFIG, "w") as f:
        json.dump(cfg, f, indent=2)
        f.write("\n")
print("timesheet links:", {t: v["name"] for t, v in links.items()} or "none (spaces missing)")
