// A Cmd-click (Ctrl-click on Windows and Linux) on "path:line" in a terminal: the file at that line, in a viewer beside that
// terminal. Whatever isn't sure to open there answers "pass": Herdr then does what it does without this mod.
import { exec, panes, run } from "herdr";
import { linkPath, absolutePath } from "./place.js";

const LIMIT = { timeout: 10000 }; // Herdr gives up on a handler after 30 s

/** @param {string} machine @returns {Promise<string | null>} its home */
async function homeOf(machine) {
  const r = await exec("sh", ["-c", 'printf %s "$HOME"'], { on: machine, ...LIMIT });
  return r.code === 0 && r.stdout.startsWith("/") ? r.stdout : null;
}

/**
 * Herdr checks the paths of this machine (link.path), not those of another one.
 * @param {string} raw
 * @param {number} line
 * @param {string} machine
 * @param {string | null} folder
 * @returns {Promise<string | null>}
 */
async function remotePath(raw, line, machine, folder) {
  const path = linkPath(raw, line);
  return path && absolutePath(path, folder, path.startsWith("~/") ? await homeOf(machine) : null);
}

/** @param {string} file @param {string | null} on @returns {Promise<boolean>} it is there, a file, and text */
async function readable(file, on) {
  // hc: the same answer on every system and machine, and in the folders macOS closes to the window app
  const r = await exec("hc", ["file", "read", "--limit", "1", ...(on ? ["--on", on] : []), "--", file], LIMIT);
  return r.code === 0;
}

/**
 * @param {import("herdr").LinkClick} click
 * @returns {Promise<"handled" | "pass">}
 */
export async function handleLink(click) {
  try {
    const { link, source } = click;
    if (link.kind !== "file" || !Number.isInteger(link.line) || link.line < 1) return "pass";
    const on = source.machine || null;
    const file = on ? await remotePath(link.raw, link.line, on, source.cwd) : link.path;
    if (!file || !(await readable(file, on))) return "pass";
    const all = panes(), from = all.find((p) => p.pane === source.pane);
    if (!from) return "pass"; // a terminal outside the tabs, or closed meanwhile
    // As from the file tree: a viewer already open in the tab is replaced
    for (const v of all.filter((p) => p.mod === "file-viewer" && p.tab === from.tab)) run("pane.close", { pane: v.pane });
    run("pane.split", { direction: "right", pane: from.pane, mod: "file-viewer", props: { file, on, line: link.line } });
    return "handled";
  } catch {
    return "pass";
  }
}
