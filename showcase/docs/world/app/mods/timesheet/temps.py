#!/usr/bin/python3
# Demo stub of the timesheet backend (over mods/timesheet/temps.py in the demo): a fictive Atimeus month for Acme.
# Never calls claude. The cache goes to the state folder, as the real one: a write in the mod folder reloads the mod.
import json
import os
import sys
import time
from datetime import date, timedelta

STATE = os.path.expanduser("~/.local/state/herdr")
TASKS = [
    {"taskId": "t-store", "label": "Acme storefront · Development", "group": "Acme storefront", "kind": "project"},
    {"taskId": "t-billing", "label": "Billing API · Development", "group": "Billing API", "kind": "project"},
    {"taskId": "t-internal", "label": "Internal · Meetings and support", "group": "Internal", "kind": "project"},
    {"taskId": "t-leave", "label": "Congés payés", "group": "Absences", "kind": "activity"},
    {"taskId": "t-training", "label": "Training", "group": "Absences", "kind": "activity"},
]
LABEL = {t["taskId"]: t["label"] for t in TASKS}
COMMENTS = {
    "t-store": ["Cart drawer: add and remove items", "Catalog: product grid with filters", "Checkout: payment step",
                "Checkout: payment validation tests", "Catalog: lazy-load product images", "Search: instant search box",
                "Wishlist: save items for later; cart drawer fixes", "Cart: keep quantities after reload"],
    "t-billing": ["Invoices endpoint and PDF layout", "Stripe webhooks: signature checks", "Webhooks: idempotency keys on retries",
                  "Invoice PDF export: totals and VAT lines"],
    "t-internal": ["Sprint planning and backlog grooming", "Release 2.4 checklist"],
}
HOLIDAYS = {"12-25", "01-01"}


def weekdays(month):
    y, m = map(int, month.split("-"))
    d = date(y, m, 1)
    d -= timedelta(days=d.weekday())
    end = (date(y + m // 12, m % 12 + 1, 1) - timedelta(days=1))
    out = []
    while d <= end or d.weekday() != 0:
        if d.weekday() < 5:
            out.append(d)
        d += timedelta(days=1)
    return out


def state(month=None):
    # a weekend is the Friday before (the mod's today() is patched the same way), so the shots work any day
    today = date.today()
    today -= timedelta(days=max(0, today.weekday() - 4))
    month = month or today.strftime("%Y-%m")
    days = weekdays(month)
    cur = today.strftime("%Y-%m")
    prev = (date(int(month[:4]), int(month[5:]), 1) - timedelta(days=1)).strftime("%Y-%m")
    nxt = (days[-1]).strftime("%Y-%m")
    status = {prev: "Closed", nxt: "InProgress", month: "InProgress" if month >= cur else "Validated"}
    locked = [d.isoformat() for d in days if status.get(d.strftime("%Y-%m")) in ("Closed", "Validated")]
    # today is never a holiday, so the editor on today (suggestions) works whatever day the shots are taken
    open_days = [d.isoformat() for d in days if d == today or d.strftime("%m-%d") not in HOLIDAYS]
    entries, declared = {}, {}
    n = 0
    # loose ends counted in past working days (1 = the last one before today, the leave day skipped), so the
    # banners look the same whatever weekday the shots are taken on
    past = [d for d in days if d < today and d.isoformat() in open_days and not (d.day == 18 and d.month == 12)]
    rank = {d: len(past) - i for i, d in enumerate(past)}
    for d in days:
        iso = d.isoformat()
        if d >= today or iso not in open_days:
            continue
        n += 1
        if d.day == 18 and d.month == 12:
            rows = [("t-leave", 1, "")]
        elif n % 7 == 3:
            rows = [("t-store", 0.5, COMMENTS["t-store"][n % 8]), ("t-billing", 0.5, COMMENTS["t-billing"][n % 4])]
        elif n % 5 == 4:
            rows = [("t-billing", 1, COMMENTS["t-billing"][n % 4])]
        elif n % 9 == 0:
            rows = [("t-internal", 0.25, COMMENTS["t-internal"][0]), ("t-store", 0.75, COMMENTS["t-store"][n % 8])]
        else:
            rows = [("t-store", 1, COMMENTS["t-store"][n % 8])]
        # the demo's loose ends (mode in /tmp/hdemo/demo-sel/ts-mode): default = two half days and one day without
        # comment; uptodate; late = two days missing; comments = two days without comment
        mode = open("/tmp/hdemo/demo-sel/ts-mode").read().strip() if os.path.exists("/tmp/hdemo/demo-sel/ts-mode") else ""
        ago = rank.get(d, 0)
        if mode in ("", "default"):
            if ago in (1, 3):
                rows = [(rows[0][0], 0.5, rows[0][2])]
            if ago == 2:
                rows = [(t, q, "") for t, q, _ in rows]
        elif mode == "late" and ago in (3, 4):
            continue
        elif mode == "comments" and ago in (6, 7):
            rows = [(r[0], r[1], "") for r in rows]
        entries[iso] = [{"workId": f"w-{iso}-{i}", "taskId": t, "label": LABEL[t], "qty": q, "comment": c}
                        for i, (t, q, c) in enumerate(rows)]
        declared[iso] = sum(q for _, q, _ in rows)
    return {
        "month": month, "today": today.isoformat(), "at": int(time.time() * 1000),
        "days": [d.isoformat() for d in days], "status": status,
        "editable": {k: v == "InProgress" for k, v in status.items()}, "locked": locked,
        "openDays": open_days, "declared": declared, "entries": entries, "tasks": TASKS,
        "defaultTask": {"taskId": "t-store", "label": LABEL["t-store"]}, "drafts": {}, "pastTodo": [],
        "projects": {today.isoformat(): {
            "t-store": {"n": 5, "text": "Wishlist: save items for later; cart drawer fixes."},
            "t-billing": {"n": 2, "text": "Webhooks: retry failed deliveries with backoff."}}},
    }


def main():
    cmd = sys.argv[1] if len(sys.argv) > 1 else "state"
    if cmd == "state":
        arg = json.loads(sys.argv[2]) if len(sys.argv) > 2 else {}
        out = state((arg or {}).get("month"))
        os.makedirs(STATE, exist_ok=True)
        with open(os.path.join(STATE, f"atimeus-{out['month']}.json"), "w") as f:
            json.dump(out, f)
    elif cmd == "save":
        out = {"date": sys.argv[2], "ok": True, "deleted": 0, "declared": len(json.loads(sys.argv[3] or "[]"))}
    elif cmd == "suggest":
        out = {"text": "Wishlist: save items for later; cart drawer fixes."}
    else:
        out = None
    print(json.dumps(out))


if __name__ == "__main__":
    main()
