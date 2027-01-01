// Links open through bin/herdr-open-url: the browser Volchan's Herd › Rules by folder chose for where they come from (a folder
// on a machine, a kind of link). The same file in every mod that opens links (mods can't import each other): edit
// lib/open-url.js, then run setup/helpers.py.
import { exec, appHome, window } from "herdr";

/** @typedef {import("herdr").ExecResult} ExecResult */

/**
 * For sh -c: runs "$@" with node in the PATH; exit 127 when there is none. Herdr opened from the Dock has the PATH of a login
 * shell, and the core of another machine often less: neither has what .zshrc or .bashrc adds (nvm, fnm…). Herdr's PATH comes
 * first, then the folders where installers put node, the newest version of those that keep several. A fixed list: a file or a
 * process that told where node is would let whoever writes it choose what a mod runs.
 */
export const NODE_SH = [
  'PATH="$PATH:/opt/homebrew/bin:/usr/local/bin:/home/linuxbrew/.linuxbrew/bin:/opt/local/bin:/usr/bin:/bin:/snap/bin:/run/current-system/sw/bin:$HOME/.nix-profile/bin:$HOME/.volta/bin:$HOME/.local/bin:$HOME/n/bin"',
  'for d in .nvm/versions/node .config/nvm/versions/node .local/share/fnm/node-versions "Library/Application Support/fnm/node-versions" .fnm/node-versions .local/share/mise/installs/node .asdf/installs/nodejs .nodenv/versions; do command -v node >/dev/null && break',
  'n=$(for f in "$HOME/$d"/*/bin/node "$HOME/$d"/*/installation/bin/node; do [ -x "$f" ] && printf "%s\\n" "$f"; done | sort -V | tail -n 1); [ -n "$n" ] && PATH="$PATH:${n%/node}"; done',
  'command -v node >/dev/null || { echo "node: not found" >&2; exit 127; }', 'exec "$@"'].join("; ");

/**
 * herdr-open-url with these arguments, run by node (argv only, no shell sees them).
 * @param {string[]} args
 * @param {number} [timeout] ms
 * @returns {Promise<ExecResult>}
 */
export function openUrlTool(args, timeout = 30000) {
  const argv = [`${appHome()}/bin/herdr-open-url`, ...args];
  return window()?.platform === "windows" ? exec("node", argv, { timeout }) : exec("sh", ["-c", NODE_SH, "sh", "node", ...argv], { timeout });
}

/**
 * A link from outside (a CI check, a project item) opens only over https, or http to a local port: check it first.
 * @param {unknown} url
 * @returns {boolean}
 */
export const safeUrl = (url) => typeof url === "string" && /^(https:\/\/|http:\/\/(localhost|127\.0\.0\.1):\d+(\/|$))/.test(url);

/**
 * kind: all, claude, plannotator or ports; folder: where the link comes from, on machine (null: this one).
 * fallback: the mod's own way (awaited), when the script can't run.
 * @param {string} url
 * @param {{ kind?: string, folder?: string | null, machine?: string | null }} [where]
 * @param {() => unknown} [fallback]
 * @returns {Promise<void>}
 */
export async function openLink(url, { kind = "all", folder = null, machine = null } = {}, fallback = () => {}) {
  const args = ["--open", url, "--kind", kind, ...(folder ? ["--folder", folder] : []), ...(machine ? ["--machine", machine] : [])];
  const r = await openUrlTool(args).catch(() => /** @type {null} */ (null));
  if (r?.code !== 0) await fallback();
}
