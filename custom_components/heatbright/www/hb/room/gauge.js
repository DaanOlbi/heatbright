// The scale of a room: its temperature, its target with + and −, and a ruler from cold to warm.

import { PRESET_COLORS } from "../core/constants.js";
import { esc, num } from "../core/format.js";

// The rules under which the room may not heat (or another device heats it): the scale
// goes grey and says why.
const BLOCKED = new Set(["window_open", "other_heat", "pause", "mode_off", "summer", "out_of_season", "outdoor_cutoff"]);
// Under these (and the frost protection) a + / − would not apply: none.
const HELD = new Set([...BLOCKED, "frost_protection"]);
// + / −: the step (in the unit of the house), the wait after the last press before the
// value is sent, the hold before a press repeats and the pace of the repeat, and how
// long a sent value waits to come back (a higher rule may keep the room elsewhere).
const NUDGE_STEP = 0.1;
const NUDGE_SEND_MS = 2000;
const NUDGE_HOLD_MS = 500;
const NUDGE_REPEAT_MS = 100;
const NUDGE_SETTLE_MS = 15000;

export const GaugeMixin = (Base) =>
  class extends Base {
    /**
     * What the ruler goes over: the levels of the room, its temperature and its target,
     * with a degree of room on both sides, never outside the limits of the target.
     */
    _scaleOf(a, cur, tgt) {
      const levels = Object.values(a.levels || {}).map(num).filter((v) => v !== null);
      const f = String(a.temperature_unit || "").includes("F");
      const pad = f ? 2 : 1;
      const min = num(a.min_temperature) ?? (f ? 41 : 5);
      const max = num(a.max_temperature) ?? (f ? 86 : 30);
      const all = [...levels, cur, tgt].filter((v) => v !== null);
      if (!all.length || !(max > min)) return [min, max > min ? max : min + 25];
      // Without levels of its own (a Generic Thermostat): some degrees around what is known.
      const wide = levels.length > 1 ? pad : pad * 4;
      const lo = Math.max(Math.min(min, ...all), Math.floor(Math.min(...all) - wide));
      const hi = Math.min(Math.max(max, ...all), Math.ceil(Math.max(...all) + wide));
      return hi > lo ? [lo, hi] : [min, max];
    }

    /**
     * The scale: filled up to the temperature, hatched up to the target (what is still to be
     * warmed up), the target a line across it, "now" a diamond in the colour of heat while the
     * room heats. ``withTarget``: big, with the target in words, + and −, and the levels.
     * ``stateObj``: the decision (its rule greys the scale while the room may not heat).
     */
    _gauge(a, e, size, withTarget = true, stateObj = null) {
      const cur = num(a.current_temperature);
      // A value set with + / − and not applied yet: shown (pulsing) instead of the target.
      const nudged = withTarget ? this._nudgeValue(a) : null;
      const tgt = nudged ?? num(a.target_temperature);
      const [lo, hi] = this._scaleOf(a, cur, tgt);
      const rule = stateObj?.state;
      const blocked = BLOCKED.has(rule);
      const at = (t) => Math.min(100, Math.max(0, ((t - lo) / (hi - lo)) * 100));
      const pos = cur === null ? null : at(cur);
      const hot = !!a.heating && !blocked;
      let gap = "";
      if (cur !== null && tgt !== null && tgt > cur && !blocked) {
        gap = `<i class="ggap ${hot ? "hot" : ""}" style="left:${pos.toFixed(2)}%;width:${(at(tgt) - pos).toFixed(2)}%"></i>`;
      }
      // The target in the colour of its level (a manual value, or no level, in the colour of the
      // text). Before a change (the optimal start) it is hollow: that level is not the one of now yet.
      let mark = "";
      if (tgt !== null) {
        const color = (!a.override && a.preset && PRESET_COLORS[a.preset]) || "var(--primary-text-color)";
        mark = `<i class="gtarget${rule === "optimal_start" ? " next" : ""}" style="left:${at(tgt).toFixed(2)}%;--tc:${color}" title="${esc(
          `${this._t("target_tag")} ${this._temp(tgt)}`
        )}"></i>`;
      }
      const now =
        pos === null
          ? ""
          : `<span class="gnow" style="left:${pos.toFixed(2)}%;top:0;bottom:0">${hot && withTarget ? `<i class="ghalo" style="position:absolute"></i>` : ""}<i
              class="gring${hot ? " hot" : ""}" style="position:absolute"></i></span>`;
      // The levels of the room under the ruler, and the figures at its ends.
      const levels = !withTarget
        ? ""
        : Object.entries(a.levels || {})
            .filter(([, v]) => num(v) !== null)
            .map(
              ([p, v]) => `<i class="glevel" style="left:${at(num(v)).toFixed(2)}%;--lc:${PRESET_COLORS[p] || "var(--ac-muted)"}" title="${esc(
                `${this._presetName(a, p)} ${this._temp(num(v))}`
              )}"></i>`
            )
            .join("");
      const step = [1, 2, 5, 10, 20].find((x) => (hi - lo) / x <= 7) || 20;
      const ticks = [];
      if (withTarget) for (let t = Math.ceil(lo / step) * step; t <= hi; t += step) ticks.push(`<span class="gtick" style="left:${at(t).toFixed(2)}%">${t}°</span>`);
      // Warming or cooling over the last 30 minutes (the decision sensor; 0 = steady or not known).
      const trend = cur === null ? 0 : Number(a.temperature_trend) || 0;
      const trendWord = trend > 0 ? this._t("trend_up") : trend < 0 ? this._t("trend_down") : "";
      const arrow = trend
        ? `<span class="gtrend ${trend > 0 ? "up" : "down"}" title="${esc(trendWord)}">${this._icon(
            trend > 0 ? "arrow-up-thin" : "arrow-down-thin"
          )}</span>`
        : "";
      const why = blocked && stateObj ? this._label(stateObj) : "";
      const label = `${this._t("room_temp")} ${this._temp(cur)}${trendWord ? `, ${trendWord}` : ""}, ${this._t(
        "target_tag"
      )} ${this._temp(tgt)}${why ? `, ${why}` : ""}`;
      const link = e && e.room_temperature ? this._more(e.room_temperature) : "";
      const figure = `<span class="gfig"><span class="gnum">${this._temp(cur)}</span>${arrow}</span>`;
      const scale = `<span class="gscale" aria-hidden="true">${pos === null ? "" : `<i class="gvalue" style="width:${pos.toFixed(2)}%"></i>`}${gap}${levels}${mark}${now}${ticks.join("")}</span>`;
      const cls = `${blocked ? "blocked" : ""}${nudged !== null ? " nudging" : ""}`;
      const data = `data-g="${esc(`${a.room_id}-${size}`)}" data-pos="${pos === null ? "" : pos.toFixed(2)}" data-cur="${cur ?? ""}"`;
      if (!withTarget) {
        return `<span class="gauge ${cls}" style="width:${size}px;--gs:${size}px" role="img" aria-label="${esc(label)}" ${data}>${figure}${scale}</span>`;
      }
      const sub = why
        ? `<span class="gsub why">${esc(why)}</span>`
        : `<span class="gsub ${e && e.target_temperature ? "link" : ""}" ${
            e && e.target_temperature ? this._more(e.target_temperature) : ""
          }>${esc(this._t("target_tag"))} <b>${this._temp(tgt)}</b></span>`;
      const [down, up] = this._nudgeHtml(a, stateObj);
      return `<div class="gauge big ${cls}" style="--gs:${size}px" role="group" aria-label="${esc(label)}" ${data}>
          <div class="gtop"><span class="gnowbox ${link ? "link" : ""}" ${link}><small>${esc(this._t("room_temp"))}</small>${figure}</span>
            <span class="gset">${down}${sub}${up}</span></div>
          ${scale}
        </div>`;
    }

    /** − and + around the target: none when turned off, while a rule holds the room or without a target. */
    _nudgeHtml(a, stateObj) {
      if (this._config?.show_target_buttons === false || HELD.has(stateObj?.state) || num(a.target_temperature) === null) return ["", ""];
      const value = this._nudgeValue(a) ?? num(a.target_temperature);
      const lo = num(a.min_temperature);
      const hi = num(a.max_temperature);
      const btn = (dir, icon, label, off) =>
        `<button class="nudge ${dir}" data-action="nudge" data-dir="${dir}" data-room="${esc(a.room_id)}" aria-label="${esc(
          this._t(label)
        )}" title="${esc(this._t(label))}" ${off ? "disabled" : ""}>${this._icon(icon)}</button>`;
      return [
        btn("down", "minus", "nudge_down", lo !== null && value <= lo + 1e-6),
        btn("up", "plus", "nudge_up", hi !== null && value >= hi - 1e-6),
      ];
    }

    /**
     * The value set with + / − in a room, while it is not applied yet; once the target
     * of the room shows it (or it waited too long) it is dropped.
     */
    _nudgeValue(a) {
      const n = this._nudge?.[a.room_id];
      if (!n) return null;
      const target = num(a.target_temperature);
      if (n.sent && ((target !== null && Math.abs(target - n.value) < 0.05) || Date.now() - n.sent > NUDGE_SETTLE_MS)) {
        delete this._nudge[a.room_id];
        return null;
      }
      return n.value;
    }

    /** One step of + / − in a room: the value moves at once, it is sent after the last press. */
    _nudgeStep(room, dir) {
      const a = this._rooms().find((s) => s.attributes.room_id === room)?.attributes;
      if (!a) return false;
      const from = this._nudgeValue(a) ?? num(a.target_temperature);
      if (from === null) return false;
      const lo = num(a.min_temperature);
      const hi = num(a.max_temperature);
      let value = Math.round((from + (dir === "up" ? NUDGE_STEP : -NUDGE_STEP)) * 10) / 10;
      if (lo !== null) value = Math.max(lo, value);
      if (hi !== null) value = Math.min(hi, value);
      if (value === from) return false;
      this._nudge = this._nudge || {};
      const n = (this._nudge[room] = { value, sent: 0, timer: this._nudge[room]?.timer });
      clearTimeout(n.timer);
      n.timer = setTimeout(() => this._nudgeSend(room), NUDGE_SEND_MS);
      delete this._error[`nudge-${room}`];
      this._lastKey = "";
      this._render();
      return true;
    }

    /** The value of + / − sent as a manual change (lasting as the house sets it). */
    async _nudgeSend(room) {
      const n = this._nudge?.[room];
      if (!n) return;
      // Back where the room already is (+ then −): nothing to send.
      const target = num(this._rooms().find((s) => s.attributes.room_id === room)?.attributes?.target_temperature);
      if (target !== null && Math.abs(target - n.value) < 0.05) {
        delete this._nudge[room];
        this._lastKey = "";
        this._render();
        return;
      }
      n.sent = Date.now();
      const ok = await this._call("heatbright", "set_override", { room, temperature: n.value }, `nudge-${room}`);
      if (this._nudge?.[room] !== n) return; // pressed again meanwhile
      if (!ok) {
        // The target goes back to what the room has; the error shows under the dial.
        delete this._nudge[room];
        this._lastKey = "";
        this._render();
        return;
      }
      // The wait for the value to come back ends on its own.
      setTimeout(() => {
        if (this._nudge?.[room] === n) {
          this._lastKey = "";
          this._render();
        }
      }, NUDGE_SETTLE_MS + 100);
    }

    /** A finger or a mouse button held on + / −: after a moment the step repeats. */
    _nudgeDown(ev) {
      const btn = ev.target.closest?.('[data-action="nudge"]');
      if (!btn || btn.disabled) return false;
      this._nudgeStop();
      const { room, dir } = btn.dataset;
      this._nudgeHold = setTimeout(() => {
        this._nudgeHeld = true;
        const repeat = () => {
          if (!this._nudgeStep(room, dir)) return this._nudgeStop();
          this._nudgeHold = setTimeout(repeat, NUDGE_REPEAT_MS);
        };
        repeat();
      }, NUDGE_HOLD_MS);
      return true;
    }

    /** The hold ends (let go, or the page scrolled instead). */
    _nudgeStop() {
      clearTimeout(this._nudgeHold);
      this._nudgeHold = null;
    }
  };