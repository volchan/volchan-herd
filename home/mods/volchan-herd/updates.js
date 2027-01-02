import { div } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { appHome, hc, run, terminals, notify, shared, setShared, readTextFile, writeTextFile, checking, theme } from "herdr";
import { t, lang } from "./i18n.js";
import { closeDialog, lockDialog } from "./dialog.js";
import { HERD, MOD_ICON, lastLine, failed, readJson } from "./setup.js";
import { failure, machineWord, runFile, RUN_MS } from "./herd.js";

// Volchan's Herd's Updates section: the version jump, what changes, the mods new with that version (checked when
// recommended, installed with the update through configure.py --update --add), the files changed here, one "Update to
// <version>". A file changed here that conflicts goes to the main coding agent, merging in a terminal of its own in
// the background; the update then takes its merge. The last check is shared ("setup.update", the rail and Overview read it).
// The channel followed is chosen here too (configure.py --channel), never on an install that follows a clone, and any of its
// versions from the list (--update --to): an older one only once confirmed. An older configure.py gives no list.

/** @typedef {import("./main.js").default} VolchanHerd */
/** @typedef {import("./herd.js").Theme} Theme */
/** @typedef {import("./herd.js").Element} Element */
/** @typedef {import("./herd.js").Context} Context */
/** @typedef {import("./herd.js").KnownAgent} KnownAgent */
/** @typedef {import("./main.js").SectionView} SectionView */
/** @typedef {{ version: string, notes: string[], blocked?: null | "installed" | "tooOld" }} VersionNotes one published version's release notes; blocked: why it can't be chosen, undefined when only its notes are known */
/** @typedef {{ id: string, label?: string, desc?: string, later?: boolean, never?: boolean, recommended?: boolean }} OfferedMod */
/** @typedef {"stable" | "rc" | "beta" | "alpha"} Channel the versions an install receives */
/** @typedef {{ role?: string, error?: string, output?: string, channel?: string, follows?: string, current?: string, latest?: string, update?: boolean, new?: number, notes?: VersionNotes[], offer?: OfferedMod[], conflicts?: string[], merged?: boolean, merge_to?: string | null, edited?: string[], added?: string[], versions?: VersionNotes[], empty?: string[], left?: boolean, back?: boolean, undone?: Undone | null }} SetupState configure.py --check (shared "setup.update"); after an update, its notes and the mods it added, back when it went to an older version, undone: what it undid first; follows: the clone a --dev install follows; versions: the channel's and the installed one, newest first; empty: the channels without a version of their own; left: the version waiting is the one the person left; merge_to: the version the conflicts are merged for */
/** @typedef {{ to: string, at: "top" | "list", gone: { id: string, label: string }[] | null, failed: import("./error-report.js").Failed | null }} BackAsk the older version whose confirmation shows; at: under the channel or in the version's row; gone: the mods it doesn't have (null: not known yet) */
/** @typedef {{ key: string, term: string, agent: string, what: string, task: string, sent: boolean, worked?: boolean, status?: string, asking?: boolean }} AgentRun the agent merging (shared AGENT_KEY) */
/** @typedef {{ s: SetupState | null, checking: boolean, busy: boolean, mine: boolean, going: Going | null, ask: BackAsk | null, chose: boolean, result: { ok: boolean, partly?: boolean | null, error?: string, output?: string, version?: string, back?: boolean, added?: string[], notes?: VersionNotes[] } | null, undone: Undone | null, pick: Set<string> | null, agent: AgentRun | null, starting: boolean, checkedAt: number | null, past: VersionNotes[], open: string | null, more: number, pastOpen: boolean, setting: Channel | null, channelError: import("./error-report.js").Failed | null }} UpState mine: this copy awaits configure.py, or deals with its end; partly: the installed version could not be put back (setup.json "undo"), null when that is not known; going: the version being installed; chose: a channel was just chosen (its older version is offered); setting: the channel being written; past: configure.py --notes; open: the earlier version unfolded; more: rows asked for past the first ones */
/** @typedef {{ to: string, installed: string, kept: string[] }} Undone a version whose installation stopped, then was undone by configure.py's next run (data/undone.json); kept: the folders of the files changed meanwhile */
/** The version being installed (shared GOING). @typedef {{ to: string, back: boolean, at: number, s: SetupState, added: string[], notes: VersionNotes[] }} Going at: its start (s); s: the check it starts from; added, notes: what its result shows */
/** The section's fields on the view. @typedef {{ up: UpState }} UpdatesState */

const AGENT_KEY = "volchan-herd.agent";
const GOING = "volchan-herd.going";
const STARTED = Symbol.for("herd.update.started"); // on globalThis: kept when the mod reloads, gone with the app
const SETUP_MERGE = ".merge/_setup";
const WHERE = "Volchan's Herd > Updates"; // for "Copy the error"
/** @type {Channel[]} steadiest first */
export const CHANNELS = ["stable", "rc", "beta", "alpha"];
const STEP = 10; // versions shown at first, then per click

// A release note "Area: what changed" (French "Area : …"): its area, then the change with a capital.
/** @param {string} n @returns {{ area: string | null, text: string }} */
export function noteParts(n) {
  const m = /^([^:]{2,40}?)\s?:\s+(.+)$/.exec(n);
  return m ? { area: m[1], text: m[2][0].toUpperCase() + m[2].slice(1) } : { area: null, text: n };
}

// The new mods checked at first: the recommended ones never refused.
/** @param {OfferedMod[]} offer @returns {Set<string>} */
export const firstPick = (offer) => new Set(offer.filter((m) => m.recommended && !m.never).map((m) => m.id));

// configure.py's arguments for the update, with the new mods picked; to: another version than the newest.
/** @param {Set<string>} pick @param {string | null} [to] @returns {string[]} */
export const updateArgs = (pick, to = null) => ["--update", ...(to ? ["--to", to] : []), ...(pick.size ? ["--add", [...pick].sort().join(",")] : [])];

// Longer ago than an update may take, or ahead: the clock was changed.
/** @param {number} at s @param {number} [now] s @returns {boolean} */
const expired = (at, now = Date.now() / 1000) => Math.abs(now - at) > RUN_MS / 1000;
// A file from before the update is another run's. 1 s: the two programs may not read the clock alike.
/** @param {import("./herd.js").SetupRun | null} run @param {number} at the update's start (s) @returns {boolean} */
const isOf = (run, at) => (run?.started ?? 0) >= at - 1;

// How an update followed by its run file ended, as exec would say it; null while it runs.
/** @param {import("./herd.js").SetupRun | null} run @param {number} at the update's start (s) @param {number} [now] s @returns {import("herdr").ExecResult | null} */
export function updateEnd(run, at, now) {
  const state = isOf(run, at) ? run.state : "running";
  if (state === "done") return { code: 0, stdout: "", stderr: "" };
  if (state === "failed") return failure(run.error);
  return expired(at, now) ? failure(t("progress.interrupted")) : null;
}

// The channel followed: the last check's, else setup.json's; none kept, or an unknown one: stable, as configure.py reads it.
/** @param {{ channel?: string } | null | undefined} s @param {{ channel?: string } | null | undefined} answers @returns {Channel} */
export const channelOf = (s, answers) => CHANNELS.find((c) => c === (s?.channel ?? answers?.channel)) ?? "stable";

// The channel a version was made for, read in its number.
/** @param {string} version @returns {Channel} */
export const stageOf = (version) => CHANNELS.find((c) => version.split("-")[1]?.startsWith(`${c}.`)) ?? "stable";

// Whether a version is of a less steady channel than the one followed: installed, it stays until the person goes back.
/** @param {Channel} channel @param {string} version @returns {boolean} */
export const staysAhead = (channel, version) => CHANNELS.indexOf(stageOf(version)) > CHANNELS.indexOf(channel);

// Where a version stands in the list, newest first; one that isn't listed is older than all of it.
/** @param {SetupState | null} s @param {string | undefined} version @returns {number} */
const place = (s, version) => {
  const all = s?.versions ?? [], at = all.findIndex((v) => v.version === version);
  return at < 0 ? all.length : at;
};

/** Whether installing a version of the list goes back. @param {SetupState | null} s @param {string} version @returns {boolean} */
export const isOlder = (s, version) => place(s, version) > place(s, s?.current);

// The versions gone through between the installed one and another, with their notes: what an update brings, what going
// back takes away.
/** @param {SetupState | null} s @param {string} version @returns {VersionNotes[]} */
export function between(s, version) {
  const [from, to] = [place(s, s?.current), place(s, version)].sort((x, y) => x - y);
  return (s?.versions ?? []).slice(from, to).filter((v) => v.notes.length);
}

// The channel's newest version when it is older than the installed one: offered, or the reason why not (blocked).
/** @param {SetupState | null} s @param {Channel} channel @returns {VersionNotes | null} */
export const olderNewest = (s, channel) => (s?.latest && !s.update && staysAhead(channel, s.current ?? "") ? s.versions?.find((v) => v.version !== s.current) ?? null : null);

// The version that the conflicts are merged for: one that can be chosen, a merge begun for another channel's stays aside.
// An older configure.py doesn't name it: the version waiting.
/** @param {SetupState | null} s @returns {string | null} */
export function mergeTo(s) {
  if (!s?.conflicts?.length) return null;
  if (!s.versions) return s.update ? s.latest ?? null : null;
  return s.versions.find((v) => v.version === s.merge_to && v.blocked === null)?.version ?? null;
}

// The files an agent has to merge.
/** @param {SetupState | null} s @returns {string[]} */
export const toMerge = (s) => (mergeTo(s) ? s.conflicts : []);

// The list once version is installed: the one left goes with a channel that doesn't have it.
/** @param {SetupState} s @param {Channel} channel @param {string} version @returns {VersionNotes[] | undefined} */
export const listAfter = (s, channel, version) => s.versions?.filter((v) => v.version === version || !staysAhead(channel, v.version))
  .map((v) => ({ ...v, blocked: v.version === version ? "installed" : v.blocked === "tooOld" ? "tooOld" : null }));

// Whether every file staged for a merge is merged: no conflict mark left.
/** @param {string[]} files @returns {Promise<boolean>} */
async function allMerged(files) {
  const texts = await Promise.all(files.map((f) => readTextFile(`${appHome()}/${SETUP_MERGE}/${f}`).catch(() => /** @type {null} */ (null))));
  return texts.every((x) => x != null && !x.includes("<<<<<<< local"));
}

// The line's two versions when the doctor says Herdr is newer than the tested one (configure.py compares), else null.
/** @param {import("./herd.js").Doctor | null} doctor @returns {{ have: string, tested: string } | null} */
export const herdrUntested = (doctor) => (doctor?.herdr_untested && doctor.herdr && doctor.tested_herdr ? { have: doctor.herdr, tested: doctor.tested_herdr } : null);

// The notes that stay readable: those shown whole (just after an update, every version it went through; else the
// installed one's) and the earlier versions'.
/** @param {VersionNotes[]} past @param {string} current @param {VersionNotes[] | null} [applied] @returns {{ shown: VersionNotes[], earlier: VersionNotes[] }} */
export function pastNotes(past, current, applied = null) {
  const shown = (applied ?? past.filter((v) => v.version === current)).filter((v) => v.notes.length);
  const out = new Set([current, ...shown.map((v) => v.version)]);
  return { shown, earlier: past.filter((v) => !out.has(v.version)) };
}

// A quiet line under the section: an icon, a text, its details in the tooltip.
/** @param {Theme} th @param {Element} mark @param {string} text @param {string} [tip] @returns {Element} */
export const quietLine = (th, mark, text, tip) => h_flex().flex_none().gap(6).items_start().child(div().pt(2).child(mark))
  .child(div().flex_1().min_w(0).text_size(11.5).line_height("16px").text_color(th.muted).whitespace_normal().when(Boolean(tip), (el) => el.tooltip(tip)).child(text));

// Whether the installed version is still to be put back (setup.json "undo"); null when that file can't be read (another
// program holds it): not known.
/** @returns {Promise<boolean | null>} */
const toPutBack = async () => { try { return Boolean(JSON.parse(await readTextFile(`${appHome()}/setup.json`))?.undo); } catch { return null; } };

// Mixed into VolchanHerd (main.js): `this` is the view.
export default {
  /** @this {VolchanHerd} @returns {void} */
  initUpdates() {
    const last = /** @type {Going | null} */ (shared(GOING));
    // Older than an update may take: nobody followed it to its end, and the check tells the version.
    const going = last && !this.welcome && !expired(last.at) ? last : null, s = going?.s ?? /** @type {SetupState | null} */ (shared("setup.update"));
    this.up = { s, checking: false, busy: Boolean(going), mine: false, going, ask: null, chose: false, result: null, undone: null, pick: going && new Set(going.added), agent: null, starting: false, checkedAt: null, past: [], open: null, more: 0, pastOpen: false, setting: null, channelError: null };
  },

  // The installed version's notes and the earlier ones', read on this machine. An older configure.py (a clone put back
  // on an older version) gives none: --doctor keeps the oldest, which take any option, from installing.
  /** @this {VolchanHerd} @param {Context} cx @returns {void} */
  readNotes(cx) {
    cx.spawn(async (cx) => {
      const r = await this.setupRun(["--doctor", "--notes"]).catch(failure);
      try { this.up.past = JSON.parse(r.stdout).history ?? []; } catch { return; }
      cx.notify();
    });
  },

  // An update's files reload this mod, which stops what awaited configure.py: the new copy follows the run's file to its
  // end (every second), as does the window opened again after a forced close.
  /** @this {VolchanHerd} @param {Context} cx @returns {Promise<void>} */
  async followUpdate(cx) {
    const u = this.up;
    if (!u.busy || u.mine || (!this.local && !this.readError)) return;
    const run = await readJson(runFile()), r = updateEnd(run, u.going.at);
    if (!r || !u.busy || u.mine) return; // ended meanwhile, by the call of a second before
    // Going back left it to the older version's window, which follows the run as one of Mods' and knows nothing of GOING.
    if (run?.seen && isOf(run, u.going.at)) { this.updateOver(); this.initUpdates(); this.checkUpdates(cx); cx.notify(); return; }
    u.mine = true;
    await this.endUpdate(r, cx);
  },

  // An installation that configure.py undid since: its note is emptied once read, and waits while that is still to do or not known.
  /** @this {VolchanHerd} @returns {Promise<void>} */
  async readUndone() {
    const path = `${appHome()}/data/undone.json`, raw = await readTextFile(path).catch(() => /** @type {null} */ (null));
    /** @type {Undone | null} */
    let note = null;
    try { note = JSON.parse(raw); } catch {}
    if (!note?.to || (await toPutBack()) !== false) return;
    this.up.undone = note;
    await writeTextFile(path, "{}\n", raw).catch(() => {});
  },

  // The published version, asked again (the section's showing, Check again, an agent done); the merged files read too.
  /** @this {VolchanHerd} @param {Context} cx @returns {void} */
  checkUpdates(cx) {
    if (checking() || this.up.checking || this.up.busy || this.local?.role !== "install") return;
    this.up.checking = true; this.up.channelError = null; cx.notify();
    this.readNotes(cx);
    const ar = /** @type {AgentRun | null} */ (shared(AGENT_KEY));
    if (!this.up.agent && ar?.key === "setup" && terminals().some((x) => x.address === ar.term)) { this.up.agent = ar; this.upWatch(cx); }
    cx.spawn(async (cx) => { await this.readUndone(); cx.notify(); });
    cx.spawn(async (cx) => {
      const r = await this.setupRun(["--check"]).catch(failure);
      /** @type {SetupState} */
      let s;
      try { s = r.code === 0 ? { role: "install", ...JSON.parse(r.stdout) } : { role: "install", ...failed(r) }; } catch { s = { role: "install", ...failed(r) }; }
      if (s.conflicts?.length) s.merged = await allMerged(s.conflicts);
      if (this.up.result?.ok && s.current !== this.up.result.version) { this.up.checking = false; cx.notify(); return; }
      // A failed update stays shown with what it can be tried again from.
      if (s.error && this.up.result?.ok === false) { this.up.checking = false; cx.notify(); return; }
      if (!s.error) setShared("setup.update", s);
      this.up.s = s; this.up.checking = false; this.up.checkedAt = Date.now();
      if (!this.up.pick) this.up.pick = firstPick(s.update ? s.offer ?? [] : []);
      cx.notify();
    });
  },

  // Follows another channel, then asks at once for its newest version: what the last check said was the old one's. The
  // list already leaves out what the new channel doesn't have.
  /** @this {VolchanHerd} @param {Channel} channel @param {Context} cx @returns {void} */
  setChannel(channel, cx) {
    const u = this.up;
    if (u.setting || u.busy || u.starting || u.agent || !CHANNELS.includes(channel) || channel === channelOf(u.s, this.local?.answers) || u.s?.empty?.includes(channel)) return;
    u.setting = channel; u.channelError = null; cx.notify();
    cx.spawn(async (cx) => {
      const r = await this.setupRun(["--channel", channel]).catch(failure);
      while (u.checking) await cx.sleep(100);
      u.setting = null;
      if (r.code !== 0) { u.channelError = failed(r); cx.notify(); return; }
      this.local = { ...this.local, answers: { ...this.local.answers, channel } };
      const versions = u.s?.versions?.filter((v) => v.version === u.s.current || !staysAhead(channel, v.version));
      u.s = versions ? { role: "install", channel, current: u.s.current, versions, empty: u.s.empty } : null;
      u.result = null; u.undone = null; u.pick = null; u.ask = null; u.chose = true;
      setShared("setup.update", null);
      this.checkUpdates(cx);
    });
  },

  // A version's button: the newest installs with the mods picked, another one alone, an older one once confirmed.
  /** @this {VolchanHerd} @param {string} version @param {BackAsk["at"]} at @param {Context} cx @returns {void} */
  upGo(version, at, cx) {
    const s = this.up.s;
    if (isOlder(s, version)) this.askBack(version, at, cx);
    else this.runUpdate(cx, s?.update && !s.left && version === s.latest ? null : version);
  },

  // Going back is confirmed first, with the mods that the older version doesn't have: nothing installs before they are known.
  /** @this {VolchanHerd} @param {string} to @param {BackAsk["at"]} at @param {Context} cx @returns {void} */
  askBack(to, at, cx) {
    const u = this.up;
    if (u.busy || u.setting || u.starting || u.agent) return;
    /** @type {BackAsk} */
    const ask = { to, at, gone: null, failed: null };
    u.ask = ask; cx.notify();
    cx.spawn(async (cx) => {
      const r = await this.setupRun(["--check", "--to", to]).catch(failure);
      try { if (r.code === 0) ask.gone = JSON.parse(r.stdout).gone ?? null; } catch {}
      if (!ask.gone) ask.failed = failed(r);
      cx.notify();
    });
  },

  // to: another version than the newest one waiting, one of the list; an older one only from its confirmation.
  /** @this {VolchanHerd} @param {Context} cx @param {string | null} [to] @returns {void} */
  runUpdate(cx, to = null) {
    const u = this.up, s = u.s, version = to ?? (s?.update ? s.latest : null);
    if (u.busy || u.setting || u.starting || u.agent || !version) return;
    if (to && s.versions?.find((v) => v.version === to)?.blocked !== null) return;
    const back = isOlder(s, version);
    if (back && !(u.ask?.to === version && u.ask.gone)) return;
    const pick = to ? new Set() : u.pick ?? new Set();
    u.busy = true; u.mine = true; u.result = null; u.undone = null; u.ask = null;
    u.going = { to: version, back, at: Date.now() / 1000, s, added: [...pick], notes: back ? [] : to ? between(s, version) : s.notes ?? [] };
    /** @type {any} */ (globalThis)[STARTED] = u.going.at;
    setShared(GOING, u.going); this.lockUpdate(); cx.notify();
    cx.spawn(async (cx) => this.endUpdate(await this.setupRun([...updateArgs(pick, to), "--progress"]).catch(failure), cx));
  },

  // Not once the app has started again: nothing tells an update still running from one that died with the computer.
  /** @this {VolchanHerd} @returns {void} */
  lockUpdate() { if (this.up.busy && /** @type {any} */ (globalThis)[STARTED] === this.up.going.at) lockDialog(true); },

  /** No update runs any more: the window closes again. @this {VolchanHerd} @returns {void} */
  updateOver() { this.up.busy = false; this.up.mine = false; setShared(GOING, null); lockDialog(false); },

  /** @this {VolchanHerd} @param {import("herdr").ExecResult} r @param {Context} cx @returns {Promise<void>} */
  async endUpdate(r, cx) {
    const u = this.up, s = u.s, { to: version, back, added, notes } = u.going;
    /** @type {string[] | null} */
    let stopped = null;
    /** @type {boolean | null} */
    let partly = null;
    try {
      await this.readUndone();
      if (r.code !== 0) {
        // Stopped by files changed here: what it staged to merge says so, without another check.
        const plan = await readJson(`${appHome()}/${SETUP_MERGE}/merge.json`);
        if (plan?.from === s.current && plan?.to === version && plan.files?.length && !(await allMerged(plan.files))) stopped = plan.files;
        partly = await toPutBack();
      }
      // Last: reloaded before this, the next copy shows that end. Seen, its run file is not one of Mods' to show.
      await readTextFile(runFile()).then((raw) => writeTextFile(runFile(), JSON.stringify({ ...JSON.parse(raw), state: r.code ? "failed" : "done", seen: true }), raw)).catch(() => {});
    } finally { this.updateOver(); }
    if (r.code !== 0) {
      if (stopped) u.s = { ...s, conflicts: stopped, merge_to: version, merged: false };
      else u.result = { ok: false, partly, version, back, ...failed(r) };
      cx.notify(); return;
    }
    u.result = { ok: true, version, back, added, notes };
    u.s = { ...s, update: false, left: false, back, new: 0, current: version, latest: version, conflicts: [], merged: false, added, notes, undone: u.undone, versions: listAfter(s, channelOf(s, this.local?.answers), version) };
    setShared("setup.update", u.s);
    // setup.json held by another program: the last read stays, at the version just installed.
    Object.assign(this, await this.readLocal().catch(() => this.local && { local: { ...this.local, version } }));
    this.finish(cx);
    if (this.local) this.readNotes(cx);
    cx.notify();
  },

  // Gives up going back while its merge waits: without its plan, configure.py starts it anew the next time.
  /** @this {VolchanHerd} @param {Context} cx @returns {void} */
  dropMerge(cx) {
    cx.spawn(async (cx) => {
      const plan = `${appHome()}/${SETUP_MERGE}/merge.json`;
      await writeTextFile(plan, "{}\n", await readTextFile(plan)).catch(() => {});
      this.up.ask = null;
      this.checkUpdates(cx);
    });
  },

  // The agents that can merge here, the main one first: the setup's chosen ones installed, else every installed one.
  /** @this {VolchanHerd} @returns {KnownAgent[]} */
  upResolvers() {
    const installed = (this.known ?? []).filter((a) => a.installed && a.run?.length), c = this.chosen();
    const chosen = installed.filter((a) => c?.agents?.includes(a.key)), list = chosen.length ? chosen : installed;
    const main = list.find((a) => a.key === c?.main) ?? list[0];
    return main ? [main, ...list.filter((a) => a !== main)] : [];
  },

  // The agent starts on this computer's core in the app folder, in a terminal of its own in the background, with the
  // setup's merge prompt and the files to merge; followed here until its terminal ends, then the check runs again.
  /** @this {VolchanHerd} @param {KnownAgent} agent @param {Context} cx @returns {void} */
  upResolve(agent, cx) {
    if (this.up.starting || this.up.setting) return;
    this.up.starting = true; cx.notify();
    cx.spawn(async (cx) => {
      const dir = `${appHome()}/prompts`, none = () => /** @type {null} */ (null);
      const en = lang() === "en" ? await readTextFile(`${dir}/resolve-setup-conflicts.en.md`).catch(none) : null;
      const prompt = en ?? (await readTextFile(`${dir}/resolve-setup-conflicts.md`).catch(none)) ?? "";
      const task = `${prompt.trim()}\n\n${t("up.conflictingFiles", { files: (this.up.s?.conflicts ?? []).join(", ") })}\n`;
      const direct = ["claude", "codex"].includes(agent.key);
      const r = await hc(["run", "--bg", "--json", "--no-parent", "--cwd", appHome(), ...agent.run, ...(direct ? [task] : [])]).catch(failure);
      /** @type {string | null} */
      let term = null;
      try { term = r.code === 0 ? JSON.parse(r.stdout).address : null; } catch {}
      this.up.starting = false;
      if (!term) { notify({ title: t("up.startFailed", { agent: agent.name }), body: lastLine(r), level: "error" }); cx.notify(); return; }
      this.up.agent = { key: "setup", term, agent: agent.name, what: HERD, task, sent: direct };
      setShared(AGENT_KEY, this.up.agent);
      this.upWatch(cx);
      cx.notify();
    });
  },

  // Follows the agent: its state, the prompt pasted once it is ready (no first-message argument), one check once it ends.
  /** @this {VolchanHerd} @param {Context} cx @returns {void} */
  upWatch(cx) {
    const ar = this.up.agent;
    cx.spawn(async (cx) => {
      const since = Date.now();
      for (let was = null, seen = false; this.up.agent === ar;) {
        const term = terminals().find((x) => x.address === ar.term);
        seen ||= Boolean(term);
        const live = term && (term.state ?? "live") === "live";
        const st = live ? term.status ?? "starting" : seen || Date.now() - since > 60000 ? "gone" : "starting";
        if (st !== ar.status) { ar.status = st; cx.notify(); }
        if (was === "working" && st !== "working") ar.worked = true;
        if (!ar.sent && (st === "idle" || st === "done")) {
          ar.sent = (await hc(["send", ar.term, ar.task]).catch(failure)).code === 0;
          if (ar.sent) {
            await cx.sleep(3000);
            if (terminals().find((x) => x.address === ar.term)?.status !== "working") await hc(["keys", ar.term, "enter"]).catch(failure);
          }
        }
        const asking = ar.sent && Boolean(ar.worked) && (st === "done" || st === "idle" || st === "blocked");
        if (asking !== Boolean(ar.asking)) { ar.asking = asking; cx.notify(); }
        if (st === "gone") {
          this.up.agent = null;
          if (/** @type {AgentRun | null} */ (shared(AGENT_KEY))?.term === ar.term) setShared(AGENT_KEY, null);
          this.checkUpdates(cx);
          return;
        }
        was = st;
        await cx.sleep(1000);
      }
    });
  },

  // The sidebar's mark: a merge to do, else the version waiting (the last check, this window's or the rail's), but not the
  // one the person left.
  /** @this {VolchanHerd} @returns {import("./main.js").NavMark | null} */
  upMark() {
    const s = this.up?.s ?? /** @type {SetupState | null} */ (shared("setup.update"));
    if (this.up?.busy) return { state: "working" };
    if (!s || s.error || s.role === "source") return null;
    if (toMerge(s).length) return s.merged ? { count: 1 } : { state: "warning" };
    return s.update && !s.left ? { count: 1 } : null;
  },

  // ---------- the section ----------

  // Why nothing can be chosen now, null when it can.
  /** @this {VolchanHerd} @returns {string | null} */
  upWhy() {
    const u = this.up;
    if (u.setting || !u.s) return t("up.checking");
    if (u.agent) return t("up.working", { agent: u.agent.agent });
    return this.busy ? t("mods.busyWhy") : null;
  },

  // The confirmation of a going back, where it was asked; null elsewhere.
  /** @this {VolchanHerd} @param {BackAsk["at"]} at @param {string} [version] the row's @returns {Element | null} */
  upAsk(at, version) {
    const th = /** @type {Theme} */ (theme()), { message, button } = this.ui, ask = this.up.ask;
    if (!ask || ask.at !== at || (version && ask.to !== version)) return null;
    const from = this.up.s?.current ?? "", to = ask.to;
    const cancel = button("vh-up-back-cancel", t("base.cancel"), (cx) => { this.up.ask = null; cx.notify(); }, { kind: "ghost", sm: true });
    const actions = (/** @type {Element} */ go) => h_flex().gap(8).justify_end().child(cancel).child(go);
    if (ask.failed) return message(th.blocked, "failed", t("up.backCannot", { version: to }), ask.failed.error, { report: { where: WHERE, what: "Could not prepare going back to an older version", ...ask.failed },
      extra: [actions(button("vh-up-back-again", t("up.retry"), (cx) => this.askBack(to, at, cx), { sm: true, icon: "rotate-ccw" }))] });
    const lines = [t("up.backBackup"), t("up.backSettings"), t("up.backFixes"), ...(ask.gone?.length ? [t("up.backMods", { n: ask.gone.length, mods: ask.gone.map((m) => m.label).join(", ") })] : [])];
    return message(th.ansi3, "warning", t("up.backAsk", { from, to }), null, { extra: [
      v_flex().gap(3).children(lines.map((text) => h_flex().gap(7).items_start().text_size(11.5).line_height("16px").text_color(th.muted).child(div().flex_none().child("•")).child(div().flex_1().min_w(0).whitespace_normal().child(text)))),
      actions(button("vh-up-back-go", ask.gone ? t("up.backTo", { version: to }) : t("up.backReading"), (cx) => this.runUpdate(cx, to), { kind: "danger", sm: true, icon: "undo-2", busy: !ask.gone }))] });
  },

  // The channel followed and the four to choose from, what a failed choice said, and the channel's newest version when it
  // is older than the installed one: offered once the channel was chosen, else why the installed one stays.
  /** @this {VolchanHerd} @returns {Element} */
  upChannel() {
    const th = /** @type {Theme} */ (theme()), { list, row, icon, mark, message, button } = this.ui, u = this.up, s = u.s;
    const lead = icon("package", 14, th.dim), title = t("up.channel");
    if (s?.follows) return list(row("vh-up-channel", { lead, title, desc: t("up.channelClone") }));
    const cur = u.setting ?? channelOf(s, this.local?.answers), open = this.br.drop === "channel";
    const why = this.upWhy(), name = (/** @type {Channel} */ c) => t(`up.channel.${c}`), none = (/** @type {Channel} */ c) => Boolean(s?.empty?.includes(c));
    const trigger = this.brTrigger("vh-up-channel-trigger", open && !why, [div().child(name(cur))]);
    const menu = this.brMenu(320).children(CHANNELS.map((c) => {
      const off = none(c) && c !== cur;
      return h_flex().id(`vh-up-channel-${c}`).min_h(40).px(8).py(4).gap(8).items_center().rounded(6).when(c === cur, (el) => el.bg(`${th.accent}1f`))
        .when(off, (el) => el.opacity(0.45).cursor_default())
        .when(!off, (el) => el.cursor_pointer().hover((st) => st.bg(th.hover)).on_click((_e, cx) => { this.br.drop = null; this.setChannel(c, cx); cx.notify(); }))
        .child(v_flex().flex_1().min_w(0).child(div().text_size(12).child(name(c))).child(div().text_size(11).text_color(th.dim).child(off ? t("up.channelNone") : t(`up.channelText.${c}`))))
        .when(c === "stable", (el) => el.child(div().flex_none().text_size(11).text_color(th.dim).child(t("up.channelDefault"))))
        .when(c === cur, (el) => el.child(icon("check", 12, th.accent)));
    }));
    const control = why ? trigger.opacity(0.45).cursor_default().tooltip(why) : this.brDrop("channel", trigger, menu, "top_right");
    const installed = s?.current ?? this.local?.version ?? "", older = olderNewest(s, cur);
    const stays = (/** @type {string} */ text) => quietLine(th, icon("info", 12, th.dim), text);
    const offer = () => {
      if (u.result || toMerge(s).length) return null;
      if (older?.blocked === "tooOld") return stays(t("up.channelTooOld", { version: installed, older: older.version }));
      if (!older || !u.chose) return s?.latest && !s.update && staysAhead(cur, installed) ? stays(t("up.channelStays", { version: installed })) : null;
      return this.upAsk("top") ?? message(th.accent, "info", t("up.channelOlder", { channel: name(cur), version: older.version }), t("up.channelOlderText", { version: installed }), { extra: [h_flex().gap(8)
        .child(button("vh-up-back", t("up.backTo", { version: older.version }), (cx) => this.askBack(older.version, "top", cx), { kind: "soft", sm: true, icon: "undo-2", off: Boolean(why) || u.checking, why: why ?? t("up.checking") }))
        .child(button("vh-up-keep", t("up.keep", { version: installed }), (cx) => { u.chose = false; cx.notify(); }, { kind: "ghost", sm: true }))] });
    };
    return v_flex().flex_none().gap(8).children([
      list(row("vh-up-channel", { lead, title, desc: none(cur) && cur !== "stable" ? t("up.channelEmpty") : t(`up.channelText.${cur}`), controls: [u.setting ? mark("working", 12) : null, control] })),
      u.channelError ? message(th.blocked, "failed", t("up.channelFailed"), u.channelError.error, { report: { where: WHERE, what: "The channel did not change", ...u.channelError } }) : null,
      offer()].filter(Boolean));
  },

  // An installation undone since: the version in place, unless another one was installed after it, and the copies made.
  /** @this {VolchanHerd} @param {Theme} th @returns {Element | null} */
  upUndone(th) {
    const n = this.up.busy ? null : this.up.undone, current = this.up.s?.current ?? this.local?.version;
    const text = [n?.installed === current && t("up.undoneInstalled", { version: current }), n?.kept?.length && t("up.undoneKept", { paths: n.kept.join(", ") })].filter(Boolean).join(" ");
    return n && text ? this.ui.message(th.ansi3, "warning", t(n.to === current ? "up.undoneEarlier" : "up.undone", { version: n.to }), text) : null;
  },

  // The section, whatever its state, with an installation undone under its header, then one quiet line when Herdr is newer than the tested version.
  /** @this {VolchanHerd} @param {Theme} th @returns {SectionView} */
  updatesView(th) {
    const view = this.updatesState(th), vars = herdrUntested(this.doctor), undone = this.upUndone(th);
    if (undone) view.body.splice(1, 0, undone);
    return vars ? { ...view, body: [...view.body, quietLine(th, this.ui.icon("info", 12, th.dim), t("up.herdrUntested", vars))] } : view;
  },

  /** @this {VolchanHerd} @param {Theme} th @returns {SectionView} */
  updatesState(th) {
    const { sec, list, row, button, message, icon, tile, sub, mono, mark, chip } = this.ui, u = this.up, s = u.s, res = u.result;
    const cur = s?.current ?? this.local?.version ?? "?", latest = s?.latest ?? cur, files = toMerge(s), edited = s?.edited ?? [];
    // The version on its way: the one installing, the one that failed, the one a merge waits for, else the newest.
    const goal = (u.going && u.busy ? u.going.to : res && !res.ok ? res.version : mergeTo(s)) ?? latest, back = isOlder(s, goal);
    const agent = u.agent?.agent ?? this.upResolvers()[0]?.name ?? "";
    const ver = (/** @type {string} */ text) => div().font_family(mono).text_size(14).child(text);
    const jump = () => h_flex().gap(8).items_center().font_family(mono).text_size(14).text_color(th.muted)
      .child(cur).child(icon("arrow-right", 13, th.dim)).child(div().text_color(th.accent).font_bold().child(goal));
    const hero = (/** @type {string} */ title, /** @type {Element} */ main, /** @type {string | null} */ line = null, /** @type {string} */ lineTone = th.dim) => h_flex().flex_none().gap(14).items_center()
      .child(tile("package-check", 40, th.accent))
      .child(v_flex().flex_1().min_w(0).gap(2).child(div().text_size(14).font_bold().child(title)).child(main)
        .when(Boolean(line), (el) => el.child(sub(line, lineTone).whitespace_normal())));
    const noteLines = (/** @type {VersionNotes} */ v) => v.notes.map((n) => {
      const p = noteParts(n);
      return h_flex().gap(8).items_start().when(Boolean(p.area), (el) => el.child(div().flex_none().mt(1).child(chip(p.area, th.muted, `${th.foreground}0f`))))
        .child(div().flex_1().min_w(0).text_size(12.5).line_height("18px").whitespace_normal().child(p.text));
    });
    const notesList = (/** @type {string} */ title, /** @type {VersionNotes[]} */ all, named = true) => (all.length ? sec(title, list(...all.map((v, i) => v_flex().id(`vh-up-notes-${i}`).px(12).py(10).gap(6)
      .when(named, (el) => el.child(div().font_family(mono).text_size(11).text_color(th.dim).child(v.version)))
      .children(noteLines(v))))) : null);
    const newest = Boolean(s?.update && !s.left) && goal === latest;
    const notesSec = back ? notesList(t("up.takenBack"), between(s, goal)) : notesList(t("up.changes"), (newest ? s.notes ?? [] : between(s, goal)).filter((v) => v.notes.length));
    // Versions folded to a row each, one open at a time, STEP more per click. Those of the list (blocked is known) have their
    // channel, their state and, unfolded, their button.
    const why = this.upWhy() ?? (u.checking ? t("up.checking") : null);
    const clickable = (/** @type {Element} */ el, /** @type {() => void} */ go) => el.cursor_pointer().hover((st) => st.bg(th.hover ?? `${th.foreground}0d`)).on_click((_e, cx) => { go(); cx.notify(); });
    const choose = (/** @type {string} */ v) => {
      const older = isOlder(s, v), merge = files.length > 0 && !s.merged && v === goal;
      return h_flex().justify_end().child(button(`vh-up-to-${v}`, t(older ? "up.backTo" : "up.updateTo", { version: v }), (cx) => this.upGo(v, "list", cx),
        { kind: "soft", sm: true, icon: older ? "undo-2" : "download", off: Boolean(why) || merge, why: why ?? t("up.mergeFirstWhy", { n: files.length }) }));
    };
    const folded = (/** @type {VersionNotes[]} */ all, /** @type {number} */ first) => {
      const n = first + u.more, left = all.length - n;
      return [...all.slice(0, n).map((v) => {
        const open = u.open === v.version, listed = v.blocked !== undefined, count = v.notes.length ? sub(t("up.noteCount", { n: v.notes.length })) : null;
        const title = h_flex().gap(8).items_center().child(div().font_family(mono).child(v.version)).when(listed, (el) => el.child(chip(t(`up.channel.${stageOf(v.version)}`), th.muted, `${th.foreground}0d`)));
        const state = v.blocked === "installed" ? h_flex().gap(5).items_center().child(mark("success", 12)).child(sub(t("up.isInstalled"), th.ansi2)) : v.blocked === "tooOld" ? sub(t("up.tooOld")) : count;
        const ask = open && v.blocked === null ? this.upAsk("list", v.version) : null; // in place of the notes: its buttons stay in sight
        return v_flex().flex_none().child(clickable(row(`vh-up-past-${v.version}`, { lead: icon(open ? "chevron-down" : "chevron-right", 12, th.dim), title, titleColor: v.blocked === "tooOld" ? th.dim : th.foreground,
          controls: [state] }), () => { u.open = open ? null : v.version; if (u.ask?.at === "list") u.ask = null; }))
          .when(open, (el) => el.child(v_flex().px(12).py(10).gap(6).children(ask ? [ask] : [...(v.notes.length ? noteLines(v) : [sub(t("up.noNotes"))]), v.blocked === null ? choose(v.version) : null].filter(Boolean))));
      }), left > 0 && clickable(h_flex().id("vh-up-more").flex_none().h(30).gap(6).items_center().justify_center().text_size(12).font_semibold().text_color(th.muted)
        .child(icon("chevron-down", 12, th.dim)).child(t("up.showMore", { n: Math.min(STEP, left) })), () => { u.more += STEP; })];
    };
    const waiting = Boolean(s?.update && !res?.ok);
    const { shown, earlier } = pastNotes(waiting && !s.left ? [] : u.past, cur, res?.ok ? res.notes : null);
    const shownSec = res?.ok ? notesList(t("up.changed"), shown) : notesList(t("up.notesOf", { version: cur }), shown, false);
    const versions = s?.versions?.length ? sec(t("up.versions"), list(folded(s.versions, STEP))) : null;
    const earlierSec = versions ?? (earlier.length ? sec(t("up.earlier"), list(folded(earlier, res?.ok ? STEP / 2 : STEP))) : null);
    // Without the channel's list, one line at the bottom unfolds them before an update.
    const pastLine = versions ?? (waiting && u.past.length ? list(clickable(row("vh-up-past", { lead: icon("rotate-ccw-clock", 14, th.dim), title: t("up.pastNotes"), controls: [icon(u.pastOpen ? "chevron-down" : "chevron-right", 12, th.dim)] }),
      () => { u.pastOpen = !u.pastOpen; }), u.pastOpen ? folded(u.past, STEP) : []) : null);
    const others = s?.versions?.[0], leftLine = others && others.version !== cur ? quietLine(th, icon("info", 12, th.dim), t("up.leftAvailable", { version: others.version })) : null;
    const offer = newest ? s.offer ?? [] : [], pick = u.pick ?? new Set();
    const offerSec = offer.length ? sec(t("up.newMods"), list(...offer.map((m) => {
      const on = pick.has(m.id);
      const box = div().size(16).flex_none().flex().items_center().justify_center().rounded(4)
        .when(on, (el) => el.bg(th.accent).child(icon("check", 11, th.accent_foreground ?? th.background)))
        .when(!on, (el) => el.border_1().border_color(`${th.foreground}55`));
      return row(`vh-up-new-${m.id}`, { lead: h_flex().gap(10).items_center().child(box).child(icon(MOD_ICON[/** @type {keyof typeof MOD_ICON} */ (m.id)] ?? "package", 14, th.dim)),
        title: m.label ?? m.id, desc: m.desc ?? null, descColor: th.muted, controls: [on ? sub(t("up.withUpdate")) : null] })
        .cursor_pointer().on_click((_e, cx) => { const p = new Set(pick); if (on) p.delete(m.id); else p.add(m.id); u.pick = p; cx.notify(); });
    }))) : null;
    const editedLine = (/** @type {string} */ key) => (edited.length ? quietLine(th, icon("pencil-line", 12, th.dim), t(key, { n: edited.length }), edited.join("\n")) : null);
    const updateTo = (/** @type {{ off?: boolean, why?: string | null, busy?: boolean }} */ o = {}) => button("vh-up-go", t(back ? "up.backTo" : "up.updateTo", { version: goal }), (cx) => this.upGo(goal, "top", cx),
      { ...(back ? { kind: "soft", icon: "undo-2" } : { kind: "primary", icon: "download" }), off: Boolean(u.setting), why: t("up.checking"), ...o });
    const keep = back ? button("vh-up-keep", t("up.keep", { version: cur }), (cx) => this.dropMerge(cx), { kind: "ghost" }) : null;
    const goalHero = (/** @type {string | null} */ line = null, /** @type {string} */ tone = th.dim) => hero(back ? HERD : t("up.available", { version: goal }), jump(), line, tone);
    const checkAgain = button("vh-up-check", t("up.checkAgain"), (cx) => this.checkUpdates(cx), { kind: "ghost", sm: true, icon: "refresh-cw", busy: u.checking });
    const fix = () => {
      const [main] = this.upResolvers();
      return main ? button("vh-up-fix", t("up.resolveWith", { agent: main.name }), (cx) => this.upResolve(main, cx), { kind: "soft", sm: true, icon: "sparkles", busy: u.starting, off: Boolean(u.setting), why: u.setting ? t("up.checking") : null })
        : button("vh-up-fix", t("up.resolveWithAgent"), () => {}, { kind: "soft", sm: true, icon: "sparkles", off: true, why: t("up.noAgentWhy") });
    };
    const agentPanel = () => {
      const r = u.agent;
      if (!r) return [];
      /** @type {[string, import("./main.js").StateMark, string]} */
      const [color, state, title] = r.asking ? [th.ansi3, "warning", t(r.status === "blocked" ? "up.agentBlocked" : "up.agentAsking", { agent: r.agent })]
        : r.status === "working" ? [th.working, "working", t("up.agentWorking", { agent: r.agent })] : [th.muted, "queued", t("up.agentStarting", { agent: r.agent })];
      return [message(color, state, title, r.asking ? t("up.agentAskingText") : t("up.mergingText", { agent: r.agent }), { extra: [h_flex().gap(8)
        .child(button("vh-up-term", t("up.openTerminal"), (cx) => this.flushThen(cx, () => { closeDialog(); run("terminal.peek", { terminal: r.term }); }), { sm: true, icon: "terminal" }))
        .child(button("vh-up-stop", t("up.stop"), () => { hc(["kill", r.term]).catch(failure); }, { sm: true, kind: "ghost", icon: "x" }))] })];
    };
    const mw = machineWord();
    const channel = this.local?.role === "install" ? this.upChannel() : null;
    const backupFirst = div().text_size(12).text_color(th.muted).child(t("up.backupFirst"));

    if (this.local?.role === "source") {
      return { state: t("up.publisherState"), tone: th.muted, body: [hero(HERD, ver(cur), t("up.publisher"))] };
    }
    if (this.local?.role !== "install") return { state: t("up.none"), tone: th.muted, body: [sub(t("up.none"))] };
    if (u.busy) {
      const doing = back ? t("up.goingBack", { version: goal }) : t("up.updating");
      return { state: doing, tone: th.working, mark: "working", body: [hero(doing, jump(), t("up.backupThenApply")), notesSec], actions: [updateTo({ busy: true })] };
    }
    if (res?.ok) {
      return { state: t("up.applied", { version: res.version }), tone: th.ansi2, mark: "success", body: [hero(t("up.applied", { version: res.version }), ver(res.version), t("up.appliedPane")), channel, res.back ? leftLine : shownSec,
        res.added.length ? sec(t("up.added"), list(...res.added.map((id) => row(`vh-up-added-${id}`, { lead: icon(MOD_ICON[/** @type {keyof typeof MOD_ICON} */ (id)] ?? "package", 14, th.dim), title: offer.find((m) => m.id === id)?.label ?? id,
          desc: t("up.installedActive"), controls: [mark("success", 14)] })))) : null, editedLine("up.editsKept"), earlierSec] };
    }
    if (res && !res.ok) {
      const title = back ? t("up.backFailed", { version: goal }) : t("up.failed");
      const left = res.partly === null ? "up.failedUnknown" : res.partly ? "up.failedPartly" : "up.failedNothing";
      return { state: title, tone: th.blocked, mark: "failed", body: [goalHero(t(left, { version: cur }), th.blocked),
        this.upAsk("top") ?? message(th.blocked, "failed", title, res.error, { report: { where: WHERE, what: back ? "Going back to an older version failed" : "The update failed", error: res.error, output: res.output } }), channel, pastLine],
        actions: [button("vh-up-retry", t("up.retry"), (cx) => this.upGo(goal, "top", cx), { kind: "primary", icon: "rotate-ccw", off: Boolean(why), why })] };
    }
    if (files.length && u.agent) {
      return { state: t("up.merging", { agent, n: files.length }), tone: th.ansi3, mark: "working", body: [goalHero(), ...agentPanel(), channel, notesSec, pastLine],
        actions: [updateTo({ off: true, why: t("up.working", { agent }) })] };
    }
    if (files.length && s?.merged) {
      return { state: t("up.mergeReady"), tone: th.ansi2, mark: "success", body: [goalHero(),
        this.upAsk("top") ?? message(th.ansi2, "success", t("up.mergeReady"), t("up.mergedText", { files: files.join(", ") })), channel, notesSec, offerSec, pastLine], actions: [keep ?? backupFirst, updateTo()] };
    }
    if (files.length) {
      return { state: t("up.conflictHead", { n: files.length }), tone: th.ansi3, mark: "warning", body: [goalHero(),
        message(th.ansi3, "warning", t("up.localConflicts", { n: files.length, version: goal }), t("up.localConflictsText"), { extra: [
          v_flex().gap(3).children(files.map((f) => h_flex().gap(7).items_center().child(icon("git-merge", 12, th.dim)).child(div().min_w(0).truncate().font_family(mono).text_size(11.5).child(f)))),
          h_flex().child(fix())] }), channel, notesSec, pastLine], actions: [keep, updateTo({ off: true, why: t("up.mergeFirstWhy", { n: files.length }) })] };
    }
    if (!s || (u.checking && !s.update)) return { state: t("up.checking"), tone: th.dim, mark: "refreshing", body: [hero(HERD, ver(t("up.installed", { version: cur })), t("up.checking")), channel, shownSec, editedLine("up.editsLater"), earlierSec] };
    if (s.error) {
      return { state: t("up.cannotCheck"), tone: th.blocked, mark: "failed", body: [hero(HERD, ver(t("up.installed", { version: cur })), t("up.cantRead"), th.blocked),
        message(th.blocked, "failed", t("up.cannotCheck"), s.error, { extra: [h_flex().child(checkAgain)], report: { where: WHERE, what: "Could not check for updates", error: s.error, output: s.output } }), channel, shownSec, earlierSec] };
    }
    if (s.update && !s.left) {
      return { state: t("up.available", { version: latest }), tone: th.accent, body: [hero(t("up.available", { version: latest }), jump()), channel, notesSec, offerSec, editedLine(`up.edited.${mw}`), pastLine],
        actions: [backupFirst, updateTo({ off: u.checking || Boolean(u.setting), why: t("up.checking") })] };
    }
    // Up to date, or gone back: the version left is only offered in the list.
    const ago = u.checkedAt ? Math.round((Date.now() - u.checkedAt) / 60000) : null;
    return { ...(s.left ? { state: t("up.installed", { version: cur }), tone: th.muted } : { state: t("up.upToDate"), tone: th.ansi2, mark: "success" }), right: checkAgain,
      body: [hero(HERD, ver(cur), ago === null ? t("up.upToDate") : t("up.checked", { when: ago < 1 ? t("up.justNow") : t("up.minAgo", { n: ago }) })), channel, s.left ? leftLine : null, shownSec, editedLine("up.editsLater"), earlierSec] };
  },
};
