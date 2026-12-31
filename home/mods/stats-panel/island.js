// The islands' fill at the opacity set in islands-workspace-chrome/settings.json (shared "islands.opacity", 1 when unset).
// The same file sits in every mod that draws an island (mods can't import each other): edit lib/island.js, then run
// setup/helpers.py.
import { shared } from "herdr";

/** @typedef {import("gpui-kit").Color} Color */

/** @param {string} c @returns {Color} a #rrggbb colour with the alpha appended; any other colour, or full opacity, untouched */
export const islandFill = (c) => {
  const o = shared("islands.opacity");
  if (typeof o !== "number" || o >= 1 || !/^#[0-9a-f]{6}$/i.test(c)) return /** @type {Color} */ (c);
  return /** @type {Color} */ (c + Math.round(Math.max(0, o) * 255).toString(16).padStart(2, "0"));
};
