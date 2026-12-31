// One waiting state for every panel: nothing for 300 ms, then still rows (nothing moves), then at 8 s "… is slow to
// answer" with Retry. The same file sits in every mod that waits for an answer (mods can't import each other): edit
// lib/waiting.js, then run setup/helpers.py. Its texts are waiting.* in the mod's i18n/.
import { div } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { t as tr } from "./i18n.js";

/** @typedef {import("gpui-kit").Context | import("gpui-kit").AsyncContext} Cx */
/** @typedef {import("gpui-kit").Color} Color */

const QUIET_MS = 300, SLOW_MS = 8000;

/** One wait: at most two redraws, and no timer once done(). */
export class Waiting {
  constructor() {
    /** @type {"quiet" | "rows" | "slow" | null} null: nothing is waited for */
    this.phase = null;
    /** @type {import("gpui-kit").Task | null} */
    this.task = null;
  }

  /**
   * A read is under way. A wait already counting goes on: a timed read doesn't start the 8 s again.
   * @param {Cx} cx
   * @param {boolean} [shown] something is on screen already: only "slow" changes it
   */
  start(cx, shown = false) {
    if (this.phase) return;
    this.phase = "quiet";
    if (shown) return this.slowIn(cx, SLOW_MS);
    this.task = cx.timer.after(QUIET_MS, (cx) => {
      this.phase = "rows";
      this.slowIn(cx, SLOW_MS - QUIET_MS);
      cx.notify();
    });
  }

  /** @param {Cx} cx @param {number} ms */
  slowIn(cx, ms) {
    this.task = cx.timer.after(ms, (cx) => { this.phase = "slow"; cx.notify(); });
  }

  /** The answer is there, a failure too, or what was waited for is left. */
  done() {
    this.task?.cancel();
    this.task = this.phase = null;
  }

  /** "Retry": reads again, the rows stay and the 8 s start again. @param {Cx} cx @param {() => void} read */
  retry(cx, read) {
    this.done();
    read();
    if (this.phase === "quiet") { this.task?.cancel(); this.phase = "rows"; this.slowIn(cx, SLOW_MS); }
    cx.notify();
  }
}

/**
 * In the place of what is waited for, one height from the first frame to the "slow" line.
 * @param {Record<string, Color>} t theme()
 * @param {Waiting} wait
 * @param {{ who: string, retry?: (cx: Cx) => void, rows?: number, h?: number }} o who: the machine or service asked; retry: left
 *   out when the reading under way can't be left
 */
export function waitRows(t, wait, { who, retry, rows = 3, h = 26 }) {
  if (wait.phase === "slow") {
    return h_flex().flex_none().min_h(rows * h).px(6).gap(8).flex_wrap().items_center().content_center()
      .child(div().text_size(11.5).text_color(t.dim).child(tr("waiting.slow", { who })))
      .when(Boolean(retry), (el) => el.child(div().id("waiting-retry").h(20).px(8).flex().flex_none().items_center().rounded(6).cursor_pointer().bg(/** @type {Color} */ (`${t.accent}33`))
        .text_size(11.5).font_semibold().text_color(t.foreground).hover((s) => s.opacity(0.85))
        .on_mouse_down("left", (_e, cx) => cx.stop_propagation()).on_click((_e, cx) => retry(cx)).child(tr("waiting.retry"))));
  }
  return v_flex().flex_none().w_full().children(Array.from({ length: rows }, () => h_flex().h(h).flex_none().px(6).items_center()
    .when(wait.phase === "rows", (el) => el.child(div().h(8).w_full().rounded(3).bg(/** @type {Color} */ (`${t.foreground}0f`))))));
}
