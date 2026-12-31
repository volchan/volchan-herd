// How long a blocked or in-progress item has been so, told past a threshold only.

/** @type {Record<string, number>} days, per kind of status */
const FROM = { progress: 5, blocked: 2 };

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
