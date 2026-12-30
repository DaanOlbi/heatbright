// Which room gets the heat first, now and through the day; changed in place.

import { esc, hhmm, toMinutes } from "../core/format.js";
import { RANK, SmallCard, formOf } from "./base.js";

const LEVELS = ["high", "normal", "low"];

export class PriorityCard extends SmallCard {
  static getConfigForm = formOf(["title", "house", "rooms", "day_start", "night_start", "rest_level", "show_title", "show_temperature", "show_day", "editable"]);

  getGridOptions() {
    return { columns: 12, min_columns: 6 };
  }

  _html(house) {
    // The times of the schedule are on the clock of the house, wherever the reader is.
    this._tzForce = this._hass.config?.time_zone;
    const rooms = house.rooms.filter((r) => r.attributes.priority);
    const waiting = this._of(house, "smart_boiler").attributes.low_priority || [];
    // A room that another one leaves the heat to: the highest that is cold.
    const top = rooms.some((r) => r.attributes.priority_yields)
      ? Math.max(...rooms.filter((r) => !r.attributes.priority_yields && this._short(r) > 0).map((r) => RANK[r.attributes.priority]), 0)
      : 9;
    const groups = LEVELS.map((level) => [level, rooms.filter((r) => r.attributes.priority === level)]).filter(([, l]) => l.length);
    return `${this._titleHtml("priority_title")}
      ${groups
        .map(
          ([level, list]) => `<section class="group"><h3><i class="dot p-${level}"></i>${esc(this._c(level))}</h3>${list
            .map((r) => this._room(r, RANK[level] === top && this._short(r) > 0, waiting))
            .join("")}</section>`
        )
        .join("")}
      ${rooms.length ? "" : `<p class="note">${esc(this._t("no_rooms"))}</p>`}`;
  }

  _room(r, first, waiting) {
    const a = r.attributes;
    const id = a.room_id;
    const edit = this._on("editable");
    const open = edit && this._edit?.id === id;
    const notes = [];
    if (a.priority_yields) notes.push(this._c("yields"));
    else if (waiting.includes(a.room_name)) notes.push(this._c("waits"));
    else if (first) notes.push(this._c("first"));
    if (a.priority_next && a.priority_choice === "auto") {
      // The level after the change: the one that starts at that time in the schedule of today, else unknown.
      const at = this._fmtTime(a.priority_next);
      const next = this._levelAfter(a);
      notes.push(next ? this._c("from_then", { priority: this._c(next).toLocaleLowerCase(this._lang()), time: at }) : this._c("until_short", { time: at }));
    }
    const now = !this._on("show_temperature") ? "" : a.current_temperature == null ? "–" : this._temp(a.current_temperature);
    const tag = edit ? "button" : "div";
    const press = edit
      ? `data-action="open" data-room="${esc(id)}" data-f="open-${esc(id)}" aria-expanded="${open}" aria-label="${esc(this._c("edit_room", { room: a.room_name }))}"`
      : this._more(a.entities?.decision, a.room_name);
    return `<div class="room"><${tag} class="open" ${press}>
        <span class="n"><b>${esc(a.room_name)}</b><small>${esc(notes.join(" · "))}</small></span>
        <span>${esc(now)}</span>${edit ? this._icon(open ? "chevron-up" : "chevron-down") : ""}</${tag}>
      ${this._on("show_day") ? this._strip(a) : ""}${open ? this._editor(a) : ""}</div>`;
  }

  /** The priority that starts at the next change. */
  _levelAfter(a) {
    const t = new Date(a.priority_next);
    const p = this._houseClock(t);
    const all = Object.values(a.priority_schedule || {}).flat().filter((s) => toMinutes(s.time) === p && s.priority !== a.priority);
    const levels = new Set(all.map((s) => s.priority));
    return levels.size === 1 ? [...levels][0] : null;
  }

  /** Minutes since midnight on the clock of the house (the schedule is in its time zone). */
  _houseClock(date) {
    const parts = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: this._hass.config?.time_zone }).format(date);
    return toMinutes(parts);
  }

  /** Today as a strip of 24 hours. */
  _strip(a) {
    const auto = a.priority_choice === "auto" || !a.priority_choice;
    const today = auto && a.priority_today?.length ? a.priority_today : [{ time: "00:00", priority: a.priority }];
    const parts = today.map((s, i) => ({ from: toMinutes(s.time), to: today[i + 1] ? toMinutes(today[i + 1].time) : 1440, level: s.priority }));
    const text = parts.map((p) => `${hhmm(p.from)}–${hhmm(p.to)} ${this._c(p.level)}`).join(", ");
    return `<div class="day"><div class="strip" role="img" aria-label="${esc(text)}">${parts
      .map((p) => `<i class="p-${p.level}" style="flex:${p.to - p.from} 0 0" data-tip="${esc(JSON.stringify([this._c(p.level), [`${hhmm(p.from)}–${hhmm(p.to)}`, ""]]))}"></i>`)
      .join("")}</div><span class="nowline" style="left:${((this._houseClock(new Date()) / 1440) * 100).toFixed(2)}%"></span>
      <div class="hours" aria-hidden="true"><span>0</span><span>6</span><span>12</span><span>18</span><span>24</span></div></div>`;
  }

  // ------------------------------------------------------------------ editor
  /** The times of a night or a day room, by the settings of the card. */
  _template(name) {
    const time = (key, usual) => (/^\d{1,2}:\d{2}/.test(this._config[key] || "") ? hhmm(toMinutes(this._config[key])) : usual);
    // "Normal" for the rest of the day unless set: "low" lets a slow floor cool too far.
    const rest = this._config.rest_level === "low" ? "low" : "normal";
    const night = name === "tpl_night";
    if (name === "tpl_none") return [];
    return [
      { time: time("day_start", "07:00"), priority: night ? rest : "high" },
      { time: time("night_start", "22:00"), priority: night ? "high" : rest },
    ].sort((a, b) => toMinutes(a.time) - toMinutes(b.time));
  }

  _start(a) {
    const s = a.priority_schedule || {};
    const names = Object.keys(s);
    const copy = (list) => (list || []).map((x) => ({ ...x }));
    this._edit = { id: a.room_id, base: a.priority_base || "normal" };
    // Times per weekday, or a mix of every day with other days: as text, nothing is lost.
    if (names.some((n) => !["all", "workday", "weekend"].includes(n)) || (s.all && names.length > 1)) {
      this._edit.text = names.map((n) => `${n === "all" ? "" : `${n}: `}${s[n].map((x) => `${x.time} ${x.priority}`).join(", ")}`).join("\n");
    } else {
      this._edit.split = !!(s.workday || s.weekend);
      this._edit.days = this._edit.split ? { workday: copy(s.workday), weekend: copy(s.weekend) } : { all: copy(s.all) };
    }
  }

  _editor(a) {
    const d = this._edit;
    const press = (action, value, label, on, extra = "") =>
      `<button class="b" data-action="${action}" data-value="${value}" data-f="${action}-${value}" ${on === null ? "" : `aria-pressed="${on}"`} ${extra}>${esc(label)}</button>`;
    const select = a.entities?.priority;
    const chosen = a.priority_choice || "auto";
    const now = select
      ? `<h3>${esc(this._c("now_choice"))}</h3><div class="seg">${["auto", ...LEVELS]
          .map((p) => press("choose", p, this._c(p), p === chosen, `data-entity="${esc(select)}"`))
          .join("")}</div><p class="note">${esc(this._c("now_hint"))}</p>`
      : "";
    const line = (day, s, i) => `<div class="slot"><input type="time" required aria-label="${esc(this._c("time"))}" data-day="${day}" data-i="${i}" data-field="time" value="${esc(s.time)}">
      <select aria-label="${esc(this._c("priority"))}" data-day="${day}" data-i="${i}" data-field="priority">${LEVELS.map(
        (p) => `<option value="${p}"${p === s.priority ? " selected" : ""}>${esc(this._c(p))}</option>`
      ).join("")}</select>
      <button class="b" data-action="remove" data-day="${day}" data-i="${i}" aria-label="${esc(this._c("remove"))}" title="${esc(this._c("remove"))}">${this._icon("close")}</button></div>`;
    const empty = d.days && Object.values(d.days).every((l) => !l.length);
    const schedule =
      d.text !== undefined
        ? `<p class="note">${esc(this._c("text_hint"))}</p><textarea aria-label="${esc(this._c("schedule"))}" data-field="text" spellcheck="false">${esc(d.text)}</textarea>`
        : `<div class="seg">${["tpl_night", "tpl_day", "tpl_none"].map((t) => press("template", t, this._c(t), null)).join("")}</div>
          ${Object.entries(d.days)
            .map(
              ([day, list]) => `<div><h3>${esc(this._c(day === "all" ? "all_days" : day))}</h3>${list.map((s, i) => line(day, s, i)).join("")}
              <div class="slot"><button class="b" data-action="add" data-day="${day}" data-f="add-${day}">${this._icon("plus")}${esc(this._c("add"))}</button></div></div>`
            )
            .join("")}
          <label class="check"><input type="checkbox" data-field="split"${d.split ? " checked" : ""}>${esc(this._c("split"))}</label>`;
    return `<div class="edit">${now}<h3>${esc(this._c("schedule"))}</h3>${schedule}
      ${empty ? `<h3>${esc(this._c("base"))}</h3><div class="seg">${LEVELS.map((p) => press("base", p, this._c(p), p === d.base)).join("")}</div>` : ""}
      ${this._error.priority ? `<p class="error" role="alert">${esc(this._error.priority)}</p>` : ""}
      <div class="end"><button class="b" data-action="cancel">${esc(this._c("cancel"))}</button><button class="b main" data-action="save" data-f="save">${esc(this._c("save"))}</button></div></div>`;
  }

  /** What is typed goes to the draft; only the weekend box draws again. */
  _change(ev) {
    const { field, day, i } = ev.target.dataset;
    if (!this._edit || !field) return;
    if (field === "text") this._edit.text = ev.target.value;
    else if (field === "split") {
      const { days } = this._edit;
      this._edit.split = ev.target.checked;
      const copy = (list) => list.map((s) => ({ ...s }));
      this._edit.days = ev.target.checked ? { workday: copy(days.all), weekend: copy(days.all) } : { all: days.workday.length ? days.workday : days.weekend };
      this._render();
    } else this._edit.days[day][i][field] = ev.target.value;
  }

  async _action(action, el) {
    const { value, day, i, room: id, entity } = el.dataset;
    const d = this._edit;
    delete this._error.priority;
    if (action === "open") {
      if (d?.id === id) this._edit = null;
      else this._start(this._house().rooms.find((r) => r.attributes.room_id === id).attributes);
    } else if (action === "cancel") this._edit = null;
    else if (action === "base") d.base = value;
    else if (action === "template") {
      for (const key of Object.keys(d.days)) d.days[key] = this._template(value);
    } else if (action === "remove") d.days[day].splice(i, 1);
    else if (action === "add") {
      const list = d.days[day];
      // Three hours after the last time, on the first free quarter.
      let at = list.length ? (toMinutes(list.at(-1).time) + 180) % 1440 : 420;
      while (list.some((s) => toMinutes(s.time) === at)) at = (at + 15) % 1440;
      list.push({ time: hhmm(at), priority: list.at(-1)?.priority === "high" ? "normal" : "high" });
    } else if (action === "choose") {
      await this._call("select", "select_option", { entity_id: entity, option: value }, "priority");
      return;
    } else if (action === "save") {
      return this._save(el);
    }
    this._render();
  }

  async _save(el) {
    const d = this._edit;
    let text = d.text;
    if (text === undefined) {
      const lines = [];
      for (const [day, list] of Object.entries(d.days)) {
        const times = list.map((s) => s.time.slice(0, 5));
        if (new Set(times).size !== times.length || times.includes("")) {
          this._error.priority = this._c("same_time");
          return this._render();
        }
        const sorted = [...list].sort((a, b) => toMinutes(a.time) - toMinutes(b.time));
        if (sorted.length) lines.push(`${day === "all" ? "" : `${day}: `}${sorted.map((s) => `${s.time.slice(0, 5)} ${s.priority}`).join(", ")}`);
      }
      text = lines.join("\n");
    }
    el.disabled = true;
    const saved = await this._call("heatbright", "set_priority", { room: d.id, priority: d.base, schedule: text }, "priority");
    el.disabled = false;
    if (saved && this._edit === d) {
      this._edit = null;
      this._render();
    }
  }
}
