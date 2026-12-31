// The agent states the spaces' rail puts forward: out of a folded machine, counted at its edges, reached by its shortcut.
// islands-spaces applies the choice and Volchan's Herd sets it: edit lib/forward.js, then run setup/helpers.py.

/** @typedef {"waiting" | "review" | "done"} Forwarded waiting: a blocked agent */
/** @typedef {"each" | "gathered"} As one tile a space, or one for all those of a machine */
/** @typedef {Record<Forwarded, { on: boolean, as: As }>} Forward */

/** Most urgent first. @type {Forwarded[]} */
export const FORWARD = ["waiting", "review", "done"];
/** @type {As[]} */
export const AS = ["gathered", "each"];

/**
 * A blocked agent is always put forward. What is missing or unknown gives the choice made at first: blocked alone, one
 * tile each.
 * @param {any} raw the saved choice
 * @returns {Forward}
 */
export const forwardChoice = (raw) => /** @type {Forward} */ (Object.fromEntries(FORWARD.map((state) => {
  const blocked = state === "waiting", as = raw?.[state]?.as;
  return [state, { on: blocked || raw?.[state]?.on === true, as: AS.includes(as) ? as : blocked ? "each" : "gathered" }];
})));
