// How a mod runs a program of this computer. The same file sits in every mod that runs one this way (mods can't import
// each other): edit lib/tool.js, then run setup/helpers.py.
import { exec, window } from "herdr";

/** @returns {boolean} */
export const windows = () => window()?.platform === "windows";

// The app's PATH, extended (not replaced): brew's and the system's folders on macOS/Linux, as an app started from the Dock
// may lack them; snap, nix or ~/.local/bin tools stay found.
const PATH_SH = 'PATH="$PATH:/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin" exec "$@"';
/** @type {(cmd: string, args: string[], opts?: Parameters<typeof exec>[2]) => ReturnType<typeof exec>} */
export const tool = (cmd, args, opts) => (windows() ? exec(cmd, args, opts) : exec("sh", ["-c", PATH_SH, "sh", cmd, ...args], opts));
// A Python script, -X utf8: output in UTF-8, not the Windows code page (accents in errors were garbled).
/** @type {(script: string, args: string[], opts?: Parameters<typeof exec>[2]) => ReturnType<typeof exec>} */
export const py = (script, args, opts) => tool(windows() ? "python" : "python3", ["-X", "utf8", script, ...args], opts);
