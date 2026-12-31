// How long a blocked or in-progress item has been so, told past a threshold only. GitHub dates its statuses; a private task
// is dated when the panel first sees it so, so its age is a minimum.

/** @type {Record<string, number>} days, per kind of status; the last three are a private task's */
const FROM = { accept: 3, progress: 5, blocked: 2, doing: 2, review: 1, answer: 3 };

/**
 * @param {string} kind
 * @param {string | null | undefined} since when its status was set, ISO time
 * @param {number} now
 * @returns {number | null} whole days; null under the threshold, without one or without a date
 */
export function ageOf(kind, since, now) {
  const days = Math.floor((now - Date.parse(since ?? "")) / 86400000);
  return days >= FROM[kind] ? days : null;
}

/** @param {string} text @returns {string} 16 hex digits (FNV-1a, twice): kept in its stead, though no secret */
export const fingerprint = (text) => [0x811c9dc5, 0x050c5d1f].map((seed) => {
  let h = seed;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return (h >>> 0).toString(16).padStart(8, "0");
}).join("");

/**
 * Gives each task that ages its `seen`: the state it is in, and since when. A task without an id, or whose id another line
 * has too, finished or not, can't be followed.
 * @param {any} kept what the last reading of the file kept
 * @param {Record<import("./backlog.js").Group, import("./backlog.js").Task[]>} groups
 * @param {number} now
 * @returns {Record<string, [string, string]>} what to keep: a finished or removed task is not in it
 */
export function stamp(kept, groups, now) {
  const uses = new Map();
  for (const it of Object.values(groups).flat()) uses.set(it.id, (uses.get(it.id) ?? 0) + 1);
  /** @type {Record<string, [string, string]>} */
  const out = {};
  for (const it of [...groups.answer, ...groups.progress]) {
    if (!it.id || it.fix === "twice" || uses.get(it.id) > 1) continue;
    const state = it.state === "doing" || it.state === "review" ? it.state : "answer", key = fingerprint(it.id), was = kept?.[key];
    it.seen = out[key] = [state, was?.[0] === state && Date.parse(was[1]) <= now ? was[1] : new Date(now).toISOString()];
  }
  return out;
}
