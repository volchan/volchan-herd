// The state marks: the ring set state-icons/<state>.svg and the theme colour of each (home/DESIGN.md, 5). The same file
// sits in every mod that draws one (mods can't import each other): edit lib/state-icon.js, then run setup/helpers.py.
import { svg } from "gpui-kit";

/** @typedef {import("gpui-kit").Color} Color */

/** state -> theme token; "review": a Plannotator review waiting for the person */
export const STATE_TOKEN = { review: "accent", working: "working", waiting: "blocked", done: "done", idle: "idle", queued: "ansi3", refresh: "dim", refreshing: "working", success: "ansi2", failed: "blocked", warning: "ansi3", info: "accent", paused: "ansi3", stopped: "dim", offline: "dim", none: "dim" };
/** @typedef {keyof typeof STATE_TOKEN} State */

/** @param {object} t theme() @param {State} state @param {number} [size] */
export const stateIcon = (t, state, size = 12) => svg(`state-icons/${state}.svg`).size(size).flex_none().text_color(/** @type {Record<string, Color>} */ (t)[STATE_TOKEN[state]]);
