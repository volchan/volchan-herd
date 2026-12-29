import { div } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { theme, checking, machines, readTextFile } from "herdr";
import { t } from "./i18n.js";
import { openDialog, viewportW, viewportH } from "./dialog.js";
import { MOD_ICON, failed } from "./setup.js";
import { HERD_W, machineWord, failure, editSetup, welcomeChecked, welcomeCard, setupMods, likeChoice } from "./herd.js";
import { homeOf } from "./claude-accounts.js";

// Volchan's Herd's welcome (UX review, mockup 4.2 A): one 720-wide screen, opened once by the rail at the first launch
// after a first install, opened again from General. What the installer did, the mods offered for this machine with the
// recommended ones checked, one button. "welcomed" is written as soon as it shows: closed or not, it never comes back by
// itself. A remote machine Herdr knows whose setup.json lists mods offers its selection instead ("Same selection as build-box").

/** @typedef {import("./main.js").default} VolchanHerd */
/** @typedef {import("./herd.js").Theme} Theme */
/** @typedef {import("./herd.js").Element} Element */
/** @typedef {import("./herd.js").Context} Context */
/** @typedef {import("./mods.js").ModRow} ModRow */
/**
 * The welcome's fields on the view.
 * @typedef {object} WelcomeState
 * @property {boolean} welcome this dialog is the welcome
 * @property {boolean} [welcomeStarting] the install is being started
 * @property {import("./error-report.js").Failed | null} [welcomeError] it couldn't start
 * @property {{ machine: string, mods: string[] }[]} [welcomeLikes] the remote machines with the setup, and their mods
 */

export const WELCOME_W = 720;

// Volchan's Herd's full window on a section, the size the rail opens it at; this dialog makes way.
/** @param {Record<string, unknown>} p @returns {void} */
export const openHerd = (p) => {
  const width = Math.min(HERD_W, viewportW() - 40);
  openDialog(width, Math.min(720, viewportH() - 40), { ...p, width });
};

// Mixed into VolchanHerd (main.js): `this` is the view.
export default {
  /** @this {VolchanHerd} @param {Context} cx @returns {void} */
  initWelcome(cx) {
    this.welcomeLikes = [];
    if (!this.welcome || checking()) return;
    editSetup((s) => { if (s.welcomed) return false; s.welcomed = true; });
    for (const machine of new Set(machines().map((x) => x.name).filter(Boolean))) {
      cx.spawn(async (cx) => {
        const h = await homeOf(machine);
        const mods = h ? setupMods(await readTextFile(`${h}/.config/herdr-app/setup.json`, { on: machine }).catch(() => /** @type {null} */ (null))) : null;
        if (mods) { this.welcomeLikes.push({ machine, mods }); cx.notify(); }
      });
    }
  },

  // Install the checked mods, then the full window on Mods follows the run (one window at a time).
  /** @this {VolchanHerd} @param {string[]} ids @param {Context} cx @returns {void} */
  welcomeInstall(ids, cx) {
    if (this.welcomeStarting || !ids.length) return;
    this.welcomeStarting = true; this.welcomeError = null;
    cx.notify();
    cx.spawn(async (cx) => {
      const at = Date.now() / 1000;
      const r = await this.setupRun(["--add", ids.join(","), "--progress", "--detach"]).catch(failure);
      if (r.code === 0) { openHerd({ page: "mods", follow: { mods: ids, at } }); return; }
      this.welcomeStarting = false; this.welcomeError = failed(r);
      cx.notify();
    });
  },

  /** @this {VolchanHerd} @param {Theme} th @returns {Element} */
  welcomeView(th) {
    const { head, footer, frame, sec, sub, list, mark, icon, tile, button, mono, message } = this.ui;
    const ready = this.ready && Boolean(this.doctor);
    const rows = ready ? this.mods().filter((m) => !m.installed) : [];
    const checked = new Set(welcomeChecked(this.doctor, this.choice));
    const rank = (/** @type {ModRow} */ m) => (checked.has(m.id) ? 0 : m.missing.length ? 2 : 1);
    // The check gave no answer (configure.py --doctor, or the setup's folder): nothing to choose from until one does.
    const unread = !ready && Boolean(this.readError || this.unread !== undefined);
    // From scratch, so the screen says it is checking, and a new failure of either kind shows.
    const retry = (/** @type {Context} */ cx) => { this.ready = false; this.unread = undefined; this.readStatus(cx); cx.notify(); };
    const picks = [...rows].sort((a, b) => rank(a) - rank(b));
    const n = picks.filter((m) => checked.has(m.id)).length;

    const chosen = this.chosen();
    const done = (/** @type {string} */ id, /** @type {string} */ title, /** @type {Element | null} */ extra, ok = true) => h_flex().id(`vh-welcome-${id}`).min_h(34).px(12).gap(10).items_center()
      .child(ok ? mark("success", 14) : mark("none", 14)).child(div().flex_none().text_size(12.5).font_semibold().child(title)).children([extra].filter(Boolean));
    const backup = this.local?.backup;
    const doneList = list(
      done("layout", t("welcome.layout"), null),
      done("agents", t("nav.agents"), h_flex().flex_1().min_w(0).gap(10).items_center()
        .child(div().flex_1().min_w(0).truncate().text_size(11.5).text_color(th.muted).child(chosen?.agents?.length ? this.agentNames(chosen) : t("st.noAgent")))
        .child(button("vh-welcome-agents", t("agents.change"), () => openHerd({ page: "agents" }), { kind: "ghost", sm: true })), Boolean(chosen?.agents?.length)),
      backup ? done("backup", t("welcome.backup"), div().flex_1().min_w(0).truncate().font_family(mono).text_size(10.5).text_color(th.dim)
        .child(backup.replace(/^\/(Users|home)\/[^/]+/, "~"))) : null);

    const pick = (/** @type {ModRow} */ m) => {
      const on = checked.has(m.id), off = m.missing.length > 0 || Boolean(this.welcomeStarting);
      const { desc, need } = welcomeCard(m.desc, m.need), needText = need ? t(need.key, need.vars) : "";
      return h_flex().id(`vh-welcome-pick-${m.id}`).flex_1().min_w(0).min_h(42).px(10).py(5).gap(10).items_center().rounded(8)
        .bg(`${th.foreground}0d`).border_1().border_color(on ? `${th.accent}55` : `${th.foreground}24`)
        .when(!off, (el) => el.cursor_pointer().hover((st) => st.bg(th.hover ?? `${th.foreground}0d`)).on_click((_e, cx) => { this.choice[m.id] = !on; cx.notify(); }))
        .when(off, (el) => el.cursor_default().tooltip(m.missing.length ? needText : t("mods.busyWhy")))
        .child(div().size(16).flex_none().flex().items_center().justify_center().rounded(4)
          .when(on, (el) => el.bg(th.accent).child(icon("check", 11, th.accent_foreground ?? th.background)))
          .when(!on, (el) => el.border_1().border_color(`${th.foreground}55`)).when(m.missing.length > 0, (el) => el.opacity(0.45)))
        .child(tile(MOD_ICON[m.id] ?? "package", 24, m.missing.length ? th.dim : th.accent))
        .child(v_flex().flex_1().min_w(0)
          .child(div().truncate().text_size(12.5).font_semibold().text_color(m.missing.length ? th.dim : th.foreground).child(m.label))
          .child(div().id(`vh-welcome-line-${m.id}`).truncate().text_size(11.5).text_color(m.missing.length ? th.dim : th.muted).tooltip(desc).child(desc))
          .children(need ? [div().whitespace_normal().text_size(11).line_height("15px").text_color(th.dim).child(needText)] : []));
    };
    /** @type {Element[]} */
    const pairs = [];
    const same = (/** @type {string[]} */ a, /** @type {string[]} */ b) => a.length === b.length && a.every((x) => b.includes(x));
    const likes = ready ? (this.welcomeLikes ?? []).map((l) => ({ ...l, ids: welcomeChecked(this.doctor, likeChoice(this.doctor, l.mods)) })).filter((l) => l.ids.length) : [];
    if (likes.length) pairs.push(h_flex().flex_none().flex_wrap().gap(6).children(likes.map((l) => button(`vh-welcome-like-${l.machine}`, t("welcome.like", { machine: l.machine }),
      (cx) => { this.choice = likeChoice(this.doctor, l.mods); cx.notify(); }, { kind: "soft", sm: true, icon: same(l.ids, [...checked]) ? "check" : null }))));
    for (let i = 0; i < picks.length; i += 2) pairs.push(h_flex().flex_none().gap(6).items_stretch().child(pick(picks[i])).child(picks[i + 1] ? pick(picks[i + 1]) : div().flex_1().min_w(0)));

    const body = [
      sec(t("welcome.done"), doneList),
      // As in Mods: the last list read stays, said to be so.
      ready && this.unread === this.doctor ? this.readFailedCard(th, "Welcome") : null,
      unread ? this.readFailedCard(th, "Welcome", this.readError?.error ?? this.doctorFailed ?? null, retry) : !ready ? sub(t("state.checking")) : sec(t(`welcome.mods.${machineWord()}`), ...(picks.length
        ? [v_flex().flex_none().gap(6).children(pairs), sub(t("welcome.hint")).whitespace_normal()] : [sub(t("welcome.allInstalled"))])),
      this.welcomeError ? message(th.blocked, "failed", t("follow.failed"), null, { detail: this.welcomeError.error, report: { where: "Volchan's Herd > Welcome", what: "The install did not start", ...this.welcomeError } }) : null,
    ];
    const header = head("package-check", t("welcome.state"), th.ansi2, [], "success");
    // Opened again from General with every mod in: nothing left to choose.
    const foot = ready && !picks.length ? footer(button("vh-welcome-close", t("button.close"), (cx) => this.dismiss(cx), { kind: "primary" })) : footer(
      button("vh-welcome-later", t("welcome.later"), (cx) => this.dismiss(cx), { kind: "ghost" }),
      button("vh-welcome-install", t("mods.installCount", { n }), (cx) => this.welcomeInstall(picks.filter((m) => checked.has(m.id)).map((m) => m.id), cx),
        { kind: "primary", busy: Boolean(this.welcomeStarting), off: !n, why: t(unread ? "state.readFailed" : ready ? "welcome.noneChecked" : "state.checking") }));
    return frame(header, body, foot, null, WELCOME_W);
  },
};
