"""Fictive git repos for the docs screenshots (islands, filetree, git-graph, file-viewer, session-bar).

Builds, from scratch each run, under $DEMO/code (DEMO default /tmp/hdemo):
  acme-web             feat/wishlist ahead 2 / behind 1, README staged, Wishlist.tsx modified, wishlist.ts untracked,
                       1 stash, worktree acme-web-checkout on feat/checkout
  acme-shop            copy of acme-web on feat/auth-refactor: ahead 2 / behind 1, the 5-file Changes state
                       (A verify-session.ts, M api/index.ts, M middleware/auth.ts, M routes/ssr.ts, D legacy/session.ts),
                       1 stash, main = merge of fix/cart-quantities, tag v1.2.0, worktree acme-shop-feat-billing;
                       for branch-cleanup: chore/old-deps (merged, on origin), feat/promo-codes and feat/legacy-export
                       (remote branch gone), worktrees acme-shop-spike-search (dirty) and acme-shop-spike-graphql (folder gone)
  billing-api, infra   main tracking origin/main
  docs-site            one commit
  demo/{apps,libs}/*   Manygit: clean, changes, ahead, behind, no remote, upstream gone
plus $DEMO/.gitconfig (Alex Martin) and $DEMO/.cache/demo/logo.png (picture for file-viewer-image).
Fixed authors and dates; refs/remotes/origin/* are written locally (no network)."""
import os, shutil, struct, subprocess, time, zlib
from datetime import datetime
from pathlib import Path

DEMO = Path(os.environ.get("DEMO", "/tmp/hdemo"))
CODE = DEMO / "code"
PEOPLE = {"alex": ("Alex Martin", "alex@acme.test"), "sam": ("Sam Rivera", "sam@acme.test"),
          "jo": ("Jo Chen", "jo@acme.test"), "nora": ("Nora Blake", "nora@acme.test")}
BASE_ENV = {**os.environ, "HOME": str(DEMO), "GIT_CONFIG_NOSYSTEM": "1", "LC_ALL": "C", "GIT_TERMINAL_PROMPT": "0"}


def git(repo, *args, who="alex", when="2026-12-21T09:00:00"):
    name, mail = PEOPLE[who]
    env = {**BASE_ENV, "GIT_AUTHOR_NAME": name, "GIT_AUTHOR_EMAIL": mail, "GIT_COMMITTER_NAME": name, "GIT_COMMITTER_EMAIL": mail,
           "GIT_AUTHOR_DATE": when + " +0100", "GIT_COMMITTER_DATE": when + " +0100"}
    return subprocess.run(["git", "-C", str(repo), *args], check=True, capture_output=True, text=True, env=env).stdout.strip()


def write(repo, rel, text):
    p = repo / rel
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(text)


def commit(repo, msg, files, who, when):
    for rel, text in files.items():
        write(repo, rel, text)
    git(repo, "add", "-A")
    git(repo, "commit", "-q", "-m", msg, who=who, when=when)


def init(repo, origin=None):
    repo.mkdir(parents=True)
    git(repo, "init", "-q", "-b", "main")
    if origin:
        git(repo, "remote", "add", "origin", f"https://github.com/acme/{origin}.git")


def track(repo, branch):
    git(repo, "update-ref", f"refs/remotes/origin/{branch}", branch)
    git(repo, "branch", "-q", f"--set-upstream-to=origin/{branch}", branch)


def remote_only(repo, parent, msg, who, when, add=None):
    """A commit only origin has (never fetched): parent's tree, plus `add` {rel: text}."""
    env_idx = str(DEMO / ".git-demo.idx")
    tree = git(repo, "rev-parse", f"{parent}^{{tree}}")
    if add:
        os.environ["GIT_INDEX_FILE"] = env_idx
        BASE_ENV["GIT_INDEX_FILE"] = env_idx
        try:
            git(repo, "read-tree", parent)
            for rel, text in add.items():
                blob = subprocess.run(["git", "-C", str(repo), "hash-object", "-w", "--stdin"], input=text, check=True,
                                      capture_output=True, text=True, env=BASE_ENV).stdout.strip()
                git(repo, "update-index", "--add", "--cacheinfo", f"100644,{blob},{rel}")
            tree = git(repo, "write-tree")
        finally:
            os.environ.pop("GIT_INDEX_FILE", None)
            BASE_ENV.pop("GIT_INDEX_FILE", None)
            Path(env_idx).unlink(missing_ok=True)
    return git(repo, "commit-tree", tree, "-p", parent, "-m", msg, who=who, when=when)


def touch_today(repo, times):
    """Working files get today's date at fixed clock times (the file tree's date column)."""
    today = datetime.now().replace(second=0, microsecond=0)
    for rel, hm in times.items():
        h, m = map(int, hm.split(":"))
        t = today.replace(hour=h, minute=m).timestamp()
        p = repo / rel
        if p.exists():
            os.utime(p, (t, t))


def png(path, w=640, h=400):
    """The acme logo: teal gradient, sand disc, hollow teal triangle (same drawing as the first demo)."""
    rows = []
    for y in range(h):
        row = bytearray([0])
        for x in range(w):
            ax = abs(x - 320)
            tri = (110 <= y <= 290 and ax < (y - 110) * 0.55 and not (150 <= y <= 250 and ax < (y - 150) * 0.55 - 14)) \
                or (228 <= y <= 250 and ax < (y - 110) * 0.55)
            if tri:
                row += bytes((15, 118, 110))
            elif (x - 320) ** 2 + (y - 200) ** 2 < 150 ** 2:
                row += bytes((250, 204, 120))
            else:
                row += bytes((min(255, 20 + x // 10), min(255, 110 + y // 8), min(255, 120 + x // 12)))
        rows.append(bytes(row))
    chunk = lambda kind, data: struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data))
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 2, 0, 0, 0))
                     + chunk(b"IDAT", zlib.compress(b"".join(rows), 9)) + chunk(b"IEND", b""))


# ── reset ────────────────────────────────────────────────────────────────────────────────
assert str(DEMO).startswith("/tmp/hdemo") or "scratch" in str(DEMO), f"refusing to build outside the demo: {DEMO}"
shutil.rmtree(CODE, ignore_errors=True)
CODE.mkdir(parents=True)
(DEMO / ".gitconfig").write_text("[user]\n\tname = Alex Martin\n\temail = alex@acme.test\n[init]\n\tdefaultBranch = main\n"
                                # A fetch of a fictive repository never asks the keychain.
                                "[credential]\n\thelper =\n")

# ── acme-web ─────────────────────────────────────────────────────────────────────────────
web = CODE / "acme-web"
init(web, "acme-web")
commit(web, "chore: bootstrap Next.js app", {
    "package.json": '{\n  "name": "acme-web",\n  "private": true,\n  "scripts": {"dev": "next dev", "build": "next build", "test": "vitest"}\n}\n',
    "README.md": "# acme-web\n\nStorefront for Acme.\n", "tsconfig.json": '{ "compilerOptions": { "strict": true } }\n',
    ".gitignore": "node_modules\n.next\n"}, "jo", "2026-12-02T10:12:00")
commit(web, "feat(cart): add cart drawer", {
    "src/components/CartDrawer.tsx": "export function CartDrawer() {\n  return <aside className=\"cart\">Cart</aside>;\n}\n",
    "src/app/page.tsx": "import { CartDrawer } from '../components/CartDrawer';\nexport default function Home() {\n  return <main><h1>Acme</h1><CartDrawer /></main>;\n}\n"},
    "alex", "2026-12-04T11:40:00")
commit(web, "feat(catalog): product grid with filters", {
    "src/components/ProductGrid.tsx": "export function ProductGrid({ items }: { items: string[] }) {\n  return <ul>{items.map((i) => <li key={i}>{i}</li>)}</ul>;\n}\n",
    "src/lib/filters.ts": "export const byPrice = (a: number, b: number) => a - b;\n"}, "alex", "2026-12-07T15:05:00")
git(web, "checkout", "-q", "-b", "feat/checkout")
commit(web, "feat(checkout): payment step", {"src/app/checkout/page.tsx": "export default function Checkout() {\n  return <form>Pay</form>;\n}\n"},
       "alex", "2026-12-09T14:20:00")
commit(web, "test(checkout): payment validation", {
    "src/app/checkout/page.test.ts": "import { test } from 'vitest';\ntest('rejects empty card', () => {});\n"}, "alex", "2026-12-10T09:35:00")
git(web, "checkout", "-q", "main")
commit(web, "fix(cart): keep quantities after reload", {"src/lib/cart.ts": "export const load = () => JSON.parse(localStorage.cart ?? '[]');\n"},
       "nora", "2026-12-11T16:50:00")
FIX_CART = git(web, "rev-parse", "HEAD")
git(web, "merge", "-q", "--no-ff", "feat/checkout", "-m", "Merge branch 'feat/checkout'", who="sam", when="2026-12-14T10:00:00")
commit(web, "perf(catalog): lazy-load product images", {
    "src/components/ProductGrid.tsx": "export function ProductGrid({ items }: { items: string[] }) {\n  return <ul>{items.map((i) => <li key={i}><img loading=\"lazy\" alt={i} /></li>)}</ul>;\n}\n"},
    "alex", "2026-12-16T17:25:00")
PERF = git(web, "rev-parse", "HEAD")
commit(web, "feat(search): instant search box", {
    "src/components/Search.tsx": "export function Search() {\n  return <input type=\"search\" placeholder=\"Search products\" />;\n}\n"},
    "alex", "2026-12-18T11:15:00")
git(web, "checkout", "-q", "-b", "feat/wishlist")
commit(web, "feat(wishlist): save items for later", {
    "src/components/Wishlist.tsx": "export function Wishlist() {\n  return <section>Saved for later</section>;\n}\n"}, "sam", "2026-12-19T15:30:00")
SAVE = git(web, "rev-parse", "HEAD")
commit(web, "feat(wishlist): heart button on product cards", {"src/components/HeartButton.tsx": """import { useWishlist } from "../lib/wishlist";

export function HeartButton({ productId }: { productId: string }) {
  const { has, toggle } = useWishlist();
  return (
    <button aria-pressed={has(productId)} onClick={() => toggle(productId)} className="heart">
      {has(productId) ? "\u2665" : "\u2661"}
    </button>
  );
}
"""}, "alex", "2026-12-21T10:05:00")
commit(web, "test(wishlist): store round-trip", {"src/lib/__tests__/wishlist.test.ts": """import { describe, expect, it } from "vitest";
import { load, save } from "../wishlist-store";

describe("wishlist store", () => {
  it("round-trips saved items", () => {
    save(["sku-1042", "sku-2210"]);
    expect(load()).toEqual(["sku-1042", "sku-2210"]);
  });
});
"""}, "alex", "2026-12-21T11:25:00")
track(web, "main")
git(web, "update-ref", "refs/remotes/origin/feat/checkout", "feat/checkout")
review = remote_only(web, SAVE, "review(wishlist): cap the list at 50 items", "sam", "2026-12-21T09:40:00",
                     {"src/lib/limits.ts": "export const WISHLIST_LIMIT = 50;\n"})
git(web, "update-ref", "refs/remotes/origin/feat/wishlist", review)
git(web, "branch", "-q", "--set-upstream-to=origin/feat/wishlist", "feat/wishlist")

# ── acme-shop: a copy of acme-web taken before its local changes ─────────────────────────
shop = CODE / "acme-shop"
shutil.copytree(web, shop, symlinks=True)
git(shop, "remote", "set-url", "origin", "https://github.com/acme/acme-shop.git")

# acme-web's work in progress (Changes panel, session-bar chips)
write(web, "src/components/Wishlist.tsx", "export function Wishlist({ items }: { items: string[] }) {\n  return <section><h2>Saved for later</h2>{items.length} items</section>;\n}\n")
write(web, "src/lib/wishlist.ts", "export const save = (id: string) => localStorage.setItem(`wish:${id}`, '1');\n")
write(web, "README.md", "# acme-web\n\nStorefront for Acme.\n\n## Wishlist\n\nItems saved for later live in localStorage.\n")
git(web, "add", "README.md")
stash = git(web, "stash", "create", "try a heart pop animation", when="2026-12-21T11:50:00")
git(web, "stash", "store", "-m", "On feat/wishlist: try a heart pop animation", stash, when="2026-12-21T11:50:00")
git(web, "worktree", "add", "-q", str(CODE / "acme-web-checkout"), "feat/checkout")

# acme-shop history: feat/auth-refactor on top of the wishlist work
git(shop, "checkout", "-q", "-b", "feat/auth-refactor")
srv = "packages/server/src"
commit(shop, "feat(server): api and ssr entry points", {
    f"{srv}/middleware/auth.ts": """import type { Context, Next } from "hono";
import { readToken, loadUser } from "../legacy/session";

export async function requireAuth(c: Context, next: Next) {
  const token = readToken(c.req.header("authorization"));
  if (!token) return c.json({ error: "unauthorized" }, 401);
  const user = await loadUser(token);
  if (!user) return c.json({ error: "unauthorized" }, 401);
  c.set("user", user);
  await next();
}
""",
    f"{srv}/legacy/session.ts": """export function readToken(header?: string) {
  return header?.startsWith("Bearer ") ? header.slice(7) : null;
}

export async function loadUser(token: string) {
  return token.length > 10 ? { id: "u_1", name: "Demo user" } : null;
}
""",
    f"{srv}/routes/ssr.ts": """import { readToken, loadUser } from "../legacy/session";

export async function sessionFor(cookie?: string) {
  const token = readToken(cookie);
  return token ? loadUser(token) : null;
}
""",
    f"{srv}/api/index.ts": """import { Hono } from "hono";
import { requireAuth } from "../middleware/auth";

export const api = new Hono();
api.use("/me/*", requireAuth);
api.get("/me", (c) => c.json(c.get("user")));
"""}, "alex", "2026-12-21T13:10:00")
commit(shop, "docs: readme and cart helpers", {
    "src/lib/cart.ts": """import type { Product } from "./catalog";

export type CartLine = { product: Product; quantity: number };

export interface Cart {
  lines: CartLine[];
  currency: "EUR" | "USD";
}

const MAX_QUANTITY = 10;

/** Adds a product, or one more of it, without going past the limit. */
export function addToCart(cart: Cart, product: Product, quantity = 1): Cart {
  const existing = cart.lines.find((line) => line.product.id === product.id);
  if (existing) {
    existing.quantity = Math.min(existing.quantity + quantity, MAX_QUANTITY);
    return { ...cart };
  }
  return { ...cart, lines: [...cart.lines, { product, quantity }] };
}

export function subtotal(cart: Cart): number {
  return cart.lines.reduce((sum, line) => sum + line.product.price * line.quantity, 0);
}

export const isEmpty = (cart: Cart) => cart.lines.length === 0;
""",
    "README.md": """# acme-shop

The Acme storefront: catalog, cart and checkout.

## Getting started

- Install the dependencies with `bun install`
- Copy `.env.example` to `.env`
- Start the dev server, then open http://localhost:3000

```sh
bun install
bun run dev
```

## Packages

| Folder | What it holds |
| --- | --- |
| `src/` | The web app |
| `packages/server/` | The API and the SSR routes |
"""}, "alex", "2026-12-21T13:45:00")
typo = remote_only(shop, "feat/wishlist", "fix(server): typo in auth error", "alex", "2026-12-21T12:30:00")
git(shop, "update-ref", "refs/remotes/origin/feat/auth-refactor", typo)
git(shop, "branch", "-q", "--set-upstream-to=origin/feat/auth-refactor", "feat/auth-refactor")

# the worktree space "feat-billing" starts from main before the merge below
git(shop, "worktree", "add", "-q", "-b", "feat-billing", str(CODE / "acme-shop-feat-billing"), "main")
git(shop, "branch", "-q", "fix/cart-quantities", FIX_CART)
merge = git(shop, "commit-tree", "main^{tree}", "-p", "main", "-p", FIX_CART, "-m", "Merge branch 'fix/cart-quantities'",
            who="sam", when="2026-12-21T14:05:00")
git(shop, "update-ref", "refs/heads/main", merge)
git(shop, "update-ref", "refs/remotes/origin/main", merge)
git(shop, "tag", "-a", "v1.2.0", "-m", "v1.2.0", PERF, who="sam", when="2026-12-16T18:00:00")

# branch clean-up (branch-cleanup shots): merged branches (one still on origin), two whose remote branch is gone (a
# squash-merged PR, commits only here), a dirty worktree and one whose folder is gone. feat-billing is merged and open.
git(shop, "branch", "-q", "chore/old-deps", PERF)
track(shop, "chore/old-deps")
for b, msg, who, when, add in (
        ("feat/promo-codes", "feat(cart): promo codes", "sam", "2026-12-17T10:20:00",
         {"src/lib/promo.ts": "export const applyPromo = (total: number, pct: number) => total * (1 - pct / 100);\n"}),
        ("feat/legacy-export", "feat(admin): CSV export of old orders", "jo", "2026-12-12T15:40:00",
         {"src/lib/export.ts": "export const toCsv = (rows: string[][]) => rows.map((r) => r.join(',')).join('\\n');\n"})):
    git(shop, "branch", "-q", b, remote_only(shop, PERF, msg, who, when, add))
    git(shop, "config", f"branch.{b}.remote", "origin")
    git(shop, "config", f"branch.{b}.merge", f"refs/heads/{b}")
git(shop, "worktree", "add", "-q", "-b", "spike/search", str(CODE / "acme-shop-spike-search"), "main")
write(CODE / "acme-shop-spike-search", "src/components/Search.tsx", "export function Search() {\n  return <input type=\"search\" placeholder=\"Search\" autoFocus />;\n}\n")
write(CODE / "acme-shop-spike-search", "src/lib/fuzzy.ts", "export const fuzzy = (q: string) => new RegExp(q.split('').join('.*'), 'i');\n")
git(shop, "worktree", "add", "-q", "-b", "spike/graphql", str(CODE / "acme-shop-spike-graphql"), PERF)
shutil.rmtree(CODE / "acme-shop-spike-graphql")

# the 5-file Changes state: A verify-session.ts, M api/index.ts, M middleware/auth.ts, M routes/ssr.ts, D legacy/session.ts
write(shop, f"{srv}/auth/verify-session.ts", """export type Session = { id: string; name: string };

export async function verifySession(token?: string | null): Promise<Session | null> {
  if (!token) return null;
  const value = token.startsWith("Bearer ") ? token.slice(7) : token;
  return value.length > 10 ? { id: "u_1", name: "Demo user" } : null;
}
""")
write(shop, f"{srv}/middleware/auth.ts", """import type { Context, Next } from "hono";
import { verifySession } from "../auth/verify-session";

export async function requireAuth(c: Context, next: Next) {
  const user = await verifySession(c.req.header("authorization"));
  if (!user) return c.json({ error: "unauthorized" }, 401);
  c.set("user", user);
  await next();
}
""")
write(shop, f"{srv}/routes/ssr.ts", """import { verifySession } from "../auth/verify-session";

export const sessionFor = (cookie?: string) => verifySession(cookie);
""")
write(shop, f"{srv}/api/index.ts", """import { Hono } from "hono";
import { requireAuth } from "../middleware/auth";

export const api = new Hono();
api.use("/me/*", requireAuth);
api.get("/me", (c) => c.json(c.get("user")));
api.get("/me/session", (c) => c.json({ ok: true }));
""")
git(shop, "rm", "-q", f"{srv}/legacy/session.ts")
git(shop, "add", f"{srv}/auth/verify-session.ts")
git(shop, "stash", "clear")
with open(shop / "package.json", "a") as f:
    f.write("  \n")
git(shop, "stash", "push", "-q", "-m", "wip: try another shipping rule", "--", "package.json", when="2026-12-21T14:20:00")

# ── billing-api, infra, docs-site ────────────────────────────────────────────────────────
api = CODE / "billing-api"
init(api, "billing-api")
commit(api, "chore: init Go module", {"go.mod": "module acme/billing-api\n\ngo 1.23\n", "main.go": "package main\n\nfunc main() {}\n", "README.md": "# billing-api\n"},
       "sam", "2026-12-01T10:00:00")
commit(api, "feat: invoices endpoint", {"internal/invoices/handler.go": "package invoices\n"}, "alex", "2026-12-05T14:30:00")
commit(api, "feat: Stripe webhooks", {"internal/webhooks/stripe.go": "package webhooks\n"}, "sam", "2026-12-12T11:10:00")
commit(api, "fix: idempotency keys on retries", {"internal/webhooks/stripe.go": "package webhooks\n\n// idempotent\n"}, "nora", "2026-12-17T16:45:00")
track(api, "main")

infra = CODE / "infra"
init(infra, "infra")
commit(infra, "chore: terraform skeleton", {"main.tf": 'terraform {\n  required_version = ">= 1.9"\n}\n', "README.md": "# infra\n"}, "jo", "2026-12-03T09:20:00")
commit(infra, "feat: staging cluster", {"staging/cluster.tf": "# staging\n"}, "sam", "2026-12-15T15:00:00")
track(infra, "main")

docs = CODE / "docs-site"
init(docs)
commit(docs, "docs: start", {"README.md": "# Docs site\n"}, "sam", "2026-12-08T10:30:00")

# ── demo/: Manygit (git-graph-manygit) ───────────────────────────────────────────────────
def many(rel, remote=True):
    repo = CODE / "demo" / rel
    init(repo, repo.name if remote else None)
    commit(repo, f"chore: start {repo.name}", {"README.md": f"# {repo.name}\n", "index.ts": "export const v = 1;\n"}, "alex", "2026-12-10T10:00:00")
    commit(repo, "feat: second step", {"index.ts": "export const v = 2;\n"}, "alex", "2026-12-12T10:00:00")
    if remote:
        track(repo, "main")
    return repo

r = many("apps/storefront")
git(r, "tag", "v1.0.0")
r = many("apps/admin")
for rel, text in (("README.md", "a\n"), ("index.ts", "b\n")):
    with open(r / rel, "a") as f:
        f.write(text)
write(r, "notes.md", "c\n")
r = many("apps/mobile")
commit(r, "feat: offline cart", {"index.ts": "3\n"}, "alex", "2026-12-19T10:00:00")
commit(r, "fix: cart badge", {"index.ts": "4\n"}, "alex", "2026-12-20T10:00:00")
r = many("libs/ui-kit")
git(r, "update-ref", "refs/remotes/origin/main", git(r, "commit-tree", "HEAD^{tree}", "-p", "HEAD", "-m", "feat: dark buttons", when="2026-12-20T15:00:00"))
git(r, "tag", "v0.4.0")
many("libs/utils", remote=False)
r = many("libs/icons")
git(r, "update-ref", "-d", "refs/remotes/origin/main")

# ── file dates for the tree's date column, the file-viewer picture ───────────────────────
for repo in (web, shop):
    for p in repo.rglob("*"):
        if ".git" not in p.parts and p.is_file():
            touch_today(repo, {str(p.relative_to(repo)): "09:16"})
    touch_today(repo, {"README.md": "09:10", "tsconfig.json": "09:00", "src/app/page.tsx": "09:00",
                       "src/app/checkout/page.tsx": "09:00", "src/app/checkout/page.test.ts": "09:00"})
png(DEMO / ".cache" / "demo" / "logo.png")
print("repos ok:", ", ".join(sorted(p.name for p in CODE.iterdir())))
