"""The demo's spaces, tabs and agents, in rail order:
acme-shop, feat-billing (worktree, shown under acme-shop), acme-web, billing-api, infra, docs-site, ~.

- acme-shop: tab "auth refactor" = fictive Claude Code (DEMO_SCENE=auth) + a zsh split on the right in
  packages/server; tab "server" (zsh in packages/server).
- acme-web / billing-api / infra: tab "1" (zsh) + one fictive Claude Code tab each (wishlist: working,
  webhook retries: blocked on a permission, autoscaling review: done).
- The window ends on acme-shop / "auth refactor", Claude Code pane focused.
Idempotent: a space or tab that exists by name is kept as it is.
"""
import json
import os
import subprocess
import time

DEMO = "/tmp/hdemo"
APP = f"{DEMO}/.config/herdr-app"
assert os.environ.get("HOME") == DEMO and os.environ.get("HERDR_APP_HOME") == APP, "run me through herdr-doc-shots"
CODE = f"{DEMO}/code"


def herdr(*args):
    r = subprocess.run(["herdr-app", *args], env=os.environ, capture_output=True, text=True, check=True)
    return json.loads(r.stdout) if r.stdout.strip().startswith("{") else r.stdout


def do(cmd, **args):
    out = herdr("do", cmd, json.dumps(args))
    if isinstance(out, dict) and out.get("error"):
        raise SystemExit(f"{cmd} {args}: {out['error']}")
    return out


def spaces():
    return herdr("ls")["spaces"]


def space(name):
    return next((s for s in spaces() if s["name"] == name), None)


def tab(sp, name):
    return next((t for t in sp["tabs"] if t["name"] == name), None)


def at_home(s):
    return (s.get("folder") or "").removeprefix("/private") == DEMO


def claude(scene):
    return ["env", f"DEMO_SCENE={scene}", "claude"]


# acme-shop: the Claude Code tab, its zsh split, then "server".
if not space("acme-shop"):
    made = do("space.new", name="acme-shop", folder=f"{CODE}/acme-shop", tab="auth refactor", argv=claude("auth"))
    time.sleep(1.5)
    split = do("pane.split", direction="right")
    time.sleep(1.5)
    subprocess.run(["hc", "send", split["terminal"], "cd packages/server && clear"], env=os.environ, capture_output=True)
    do("tab.new", name="server", space=made["space"], folder=f"{CODE}/acme-shop/packages/server", focus=False)

for name, agent, scene in (("acme-web", "wishlist", "wishlist"), ("billing-api", "webhook retries", "webhooks"),
                           ("infra", "autoscaling review", "autoscaling")):
    sp = space(name)
    if not sp:
        sp_id = do("space.new", name=name, folder=f"{CODE}/{name}", focus=False)["space"]
    else:
        sp_id = sp["id"]
    if not (sp and tab(sp, agent)):
        do("tab.new", name=agent, space=sp_id, folder=f"{CODE}/{name}", argv=claude(scene), focus=False)

if not space("docs-site"):
    do("space.new", name="docs-site", folder=f"{CODE}/docs-site", focus=False)

if not space("feat-billing"):
    s = next((s for s in spaces() if (s.get("folder") or "").endswith("/acme-shop-feat-billing")), None)
    sp_id = s["id"] if s else do("space.new", folder=f"{CODE}/acme-shop-feat-billing", focus=False)["space"]
    do("space.rename", id=sp_id, name="feat-billing")

# The home space: the app's first space when it opened at HOME, else a new one; named "~".
home = next((s for s in spaces() if s["name"] == "~" or at_home(s)), None)
if not home:
    home = {"id": do("space.new", folder=DEMO, focus=False)["space"], "name": ""}
if home["name"] != "~":
    do("space.rename", id=home["id"], name="~")

ORDER = ["acme-shop", "feat-billing", "acme-web", "billing-api", "infra", "docs-site", "~"]
for i, name in enumerate(ORDER, 1):
    names = [s["name"] for s in spaces()]
    if names.index(name) != i - 1:
        do("space.move", id=space(name)["id"], index=i)

shop = space("acme-shop")
auth = tab(shop, "auth refactor")
do("space.select", id=shop["id"])
do("tab.select", id=auth["id"])
if auth["terminals"]:
    do("pane.focus", terminal=auth["terminals"][0]["terminal"])
print("spaces:", " | ".join(f"{s['name']}: {', '.join(t['name'] for t in s['tabs'])}" for s in spaces()))
