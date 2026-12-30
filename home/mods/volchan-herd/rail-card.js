// General › what the spaces' rail puts forward (forward.js): saved in data/islands-spaces/config.json and shared as
// "rail.forward", which the rail follows at once.
import { svg } from "gpui-kit";
import { checking, shared, setShared } from "herdr";
import { t } from "./i18n.js";
import { loadChoices, saveChoices } from "./choices.js";
import { FORWARD, AS, forwardChoice } from "./forward.js";
import { thrown } from "./error-report.js";
import { errorLine } from "./copy-error.js";

/** @typedef {import("./herd.js").Theme} Theme */
/** @typedef {import("./herd.js").Color} Color */
/** @typedef {import("./herd.js").Element} Element */
/** @typedef {import("./herd.js").Context} Context */
/** @typedef {import("./forward.js").Forwarded} Forwarded */
/** @typedef {{ forward: import("./forward.js").Forward, forwardSaved: import("./forward.js").Forward | null, forwardError: { error: string } | null }} RailState */
/** @typedef {RailState & { ui: import("./main.js").UI }} RailHost */
/** @typedef {typeof import("./rail-card.js").default} RailCard */

const MOD = "islands-spaces";
/** What the rail follows: another window may have changed it. @param {RailState} view */
const current = (view) => forwardChoice(shared("rail.forward") ?? view.forward);
/** @type {Record<Forwarded, string>} */
const TOKEN = { waiting: "blocked", review: "accent", done: "done" };

export default {
  /** @this {RailHost & RailCard} @param {import("gpui-kit").AsyncContext} cx @returns {void} */
  initRail(cx) {
    const now = shared("rail.forward");
    this.forward = forwardChoice(now); this.forwardSaved = now ? this.forward : null; this.forwardError = null;
    if (checking() || now) return;
    cx.spawn(async (cx) => {
      const kept = await loadChoices(MOD).catch(() => ({}));
      this.forward = this.forwardSaved = forwardChoice(kept.forward);
      cx.notify();
    });
  },

  // Shown and applied at once; a save that fails puts back what was last saved, and says why, unless a newer one is on
  // its way. The whole choice is written: nothing before it is read.
  /** @this {RailHost} @param {Forwarded} state @param {Partial<import("./forward.js").Forward[Forwarded]>} change @param {Context} cx @returns {void} */
  saveForward(state, change, cx) {
    if (!this.forwardSaved) return;
    const now = current(this), next = { ...now, [state]: { ...now[state], ...change } };
    this.forward = next; this.forwardError = null;
    setShared("rail.forward", next);
    cx.notify();
    cx.spawn(async (cx) => {
      const e = await saveChoices(MOD, (kept) => ({ ...kept, forward: next }));
      if (!e) this.forwardSaved = next;
      else if (this.forward === next && this.forwardSaved) {
        this.forward = this.forwardSaved; this.forwardError = thrown(e);
        setShared("rail.forward", this.forwardSaved);
      }
      cx.notify();
    });
  },

  /** @this {RailHost & RailCard} @param {Theme} th @returns {Element} */
  railSection(th) {
    const { sec, sub, list, row, segmented, toggle, chip } = this.ui;
    const now = current(this), rows = FORWARD.map((state) => {
      const { on, as } = now[state];
      return row(`vh-rail-${state}`, {
        lead: svg(`state-icons/${state}.svg`).size(14).flex_none().text_color(/** @type {Color} */ (/** @type {Record<string, string>} */ (/** @type {unknown} */ (th))[TOKEN[state]])),
        title: t(`rail.${state}`), desc: t(`rail.${state}.desc`),
        controls: [
          on ? segmented(`vh-rail-${state}-as`, AS.map((v) => /** @type {[import("./forward.js").As, string]} */ ([v, t(`rail.${v}.${state}`)])), as, (v, cx) => this.saveForward(state, { as: v }, cx)) : null,
          state === "waiting" ? chip(t("rail.always"), th.muted, `${th.foreground}0d`) : toggle(`vh-rail-${state}-on`, on, (v, cx) => this.saveForward(state, { on: v }, cx)),
        ],
      });
    });
    const error = this.forwardError;
    return sec(t("gen.rail"), list(...rows), sub(t("gen.railText")).whitespace_normal(),
      error ? errorLine(th, "vh-rail-failed", sub(t("gen.railNotSaved"), th.blocked).tooltip(error.error),
        { where: "Volchan's Herd > General", what: "The rail's choice was not saved", ...error }) : null);
  },
};
