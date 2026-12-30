// What the small cards share: the house, drawing on a change, tooltips, bars per day.

import { FormatMixin, esc, num } from "../core/format.js";
import { HaMixin } from "../core/ha.js";
import { applyLook } from "../core/theme.js";
import { cardText } from "./texts.js";
import { SMALL_STYLE } from "./style.js";

export const RANK = { high: 2, normal: 1, low: 0 };

export class SmallCard extends HaMixin(FormatMixin(HTMLElement)) {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._error = {};
    this._lastKey = "";
    this.shadowRoot.addEventListener("click", (ev) => this._click(ev));
    this.shadowRoot.addEventListener("change", (ev) => this._change?.(ev));
    this.shadowRoot.addEventListener("keydown", (ev) => {
      if (ev.key === "Escape") this._tip(null);
      const el = ev.target.closest?.('[role="link"]');
      if (el && (ev.key === "Enter" || ev.key === " ")) {
        ev.preventDefault();
        el.click();
      }
    });
    const over = (ev) => this._tip(ev.target.closest?.("[data-tip]"));
    this.shadowRoot.addEventListener("pointerover", over);
    this.shadowRoot.addEventListener("focusin", over);
    this.addEventListener("pointerleave", () => this._tip(null));
    this.shadowRoot.addEventListener("focusout", () => this._tip(null));
  }

  static getStubConfig() {
    return {};
  }

  setConfig(config) {
    if (config === null || typeof config !== "object" || Array.isArray(config)) throw new Error("Invalid configuration");
    if (config.rooms !== undefined && !Array.isArray(config.rooms)) throw new Error("'rooms' must be a list of Decision sensors");
    this._config = { ...config };
    this._housesMemo = null;
    this._lastKey = "";
    this._render();
  }

  getCardSize() {
    return 4;
  }

  getGridOptions() {
    return { columns: 6, min_columns: 4 };
  }

  set hass(hass) {
    this._hass = hass;
    this._housesMemo = null;
    const display = this._config ? this._state(this._house()?.entities?.presence)?.attributes?.display : null;
    this.style.colorScheme = applyLook(this, display, hass).dark ? "dark" : "light";
    // A field being filled in is not drawn again under the fingers.
    if (["INPUT", "SELECT", "TEXTAREA"].includes(this.shadowRoot.activeElement?.tagName)) return;
    const key = [Math.floor(Date.now() / 60000), hass?.language, hass?.themes?.darkMode, this.hasAttribute("own"), this.hasAttribute("dark")]
      .concat(this._watched().map((id) => `${id}:${hass.states[id]?.state}:${hass.states[id]?.last_updated}`))
      .join("|");
    if (key === this._lastKey) return;
    this._lastKey = key;
    this._render();
  }

  _c(key, values) {
    return cardText(this._hass, key, values);
  }

  _icon(name) {
    return `<ha-icon icon="mdi:${name}" aria-hidden="true"></ha-icon>`;
  }

  /** The house of the card: the one chosen, else the first. */
  _house() {
    const houses = this._houses();
    const chosen = this._hass?.states[this._config?.house]?.attributes?.entry_id;
    return chosen ? houses.find((h) => h.id === chosen) : houses[0];
  }

  /** An entity of the house ({} when there is none). */
  _of(house, key) {
    return this._state(house.entities[key]) || { attributes: {} };
  }

  _number(value, digits = 1) {
    return value === null || value === undefined
      ? "–"
      : new Intl.NumberFormat(this._lang(), { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(value);
  }

  /** What the boiler does: { kind, since, until, waiting, entity }, or null without a boiler. */
  _boiler(house) {
    const src = this._of(house, "heat_demand").attributes.heat_source;
    if (!src) return null;
    const kind = src.on === null || src.on === undefined ? "unknown" : src.on ? "burning" : src.waiting ? "waiting" : "off";
    return { kind, since: src.since, until: src.until, waiting: src.waiting, entity: src.entity_id };
  }

  /** °C (or °F) a room is below its target; null when not known. */
  _short(room) {
    const { target_temperature: target, current_temperature: now } = room.attributes;
    return num(target) === null || num(now) === null ? null : num(target) - num(now);
  }

  /** A part of the card is shown (each has its switch; on when not set). */
  _on(name) {
    return this._config[name] !== false;
  }

  /** A room is cold from this far below its target (°, half a degree when not set). */
  _coldFrom() {
    return num(this._config.cold_from) ?? 0.5;
  }

  _titleHtml(key, extra = "") {
    const title = this._on("show_title") ? this._config.title || this._c(key) : "";
    return title || extra ? `<div class="head">${title ? `<h2>${esc(title)}</h2>` : ""}${extra}</div>` : "";
  }

  _tile(label, value, unit = "", entity = null) {
    return `<div class="tile" ${entity ? this._more(entity, label) : ""}><span class="k">${esc(label)}</span><span class="v">${esc(value)}${
      unit ? `<small> ${esc(unit)}</small>` : ""
    }</span></div>`;
  }

  /** The records per day, the days without one filled in as empty. */
  _days(house) {
    const count = Math.min(31, Math.max(3, num(this._config.days) ?? 14));
    const records = this._of(house, "boiler_starts").attributes.days || [];
    if (!records.length) return [];
    const byDate = new Map(records.map((r) => [r.date, r]));
    const end = Date.parse(`${records.at(-1).date}T12:00:00Z`);
    const first = Date.parse(`${records[0].date}T12:00:00Z`);
    const days = [];
    for (let i = count - 1; i >= 0; i--) {
      const t = end - i * 864e5;
      const date = new Date(t).toISOString().slice(0, 10);
      if (t >= first) days.push(byDate.get(date) || { date, missing: true });
    }
    return days;
  }

  /** The mean of the whole days before today (at most 7), and how many. */
  _mean(days, key) {
    const past = days.slice(0, -1).filter((d) => !d.missing).slice(-7);
    return past.length ? { n: past.length, value: past.reduce((s, d) => s + (d[key] || 0), 0) / past.length } : null;
  }

  _dayName(date, opts = { weekday: "short", day: "numeric", month: "short" }) {
    return new Intl.DateTimeFormat(this._lang(), { ...opts, timeZone: "UTC" }).format(new Date(`${date}T12:00:00Z`));
  }

  /**
   * Bars per day: ``series`` [{ key, cls, label, digits }], stacked from the first.
   * ``rows``: extra lines of the tooltip, [label, text] of a day.
   */
  _bars(days, series, label, rows = () => []) {
    const total = (d) => series.reduce((s, x) => s + (d[x.key] || 0), 0);
    const top = Math.max(...days.map(total), 0);
    const steps = [1, 2, 5, 10].map((m) => m * 10 ** Math.floor(Math.log10(Math.max(top, 0.1) / 2)));
    let step = steps.find((s) => top / s <= 3) || steps[3];
    if (series.every((s) => !s.digits)) step = Math.max(1, step);
    const max = Math.max(step, Math.ceil(top / step - 1e-9) * step);
    const digits = step < 1 ? Math.ceil(-Math.log10(step)) : 0;
    const grid = [];
    for (let v = 0; v <= max + step / 100; v += step) {
      grid.push(`<div class="g${v ? "" : " base"}" style="bottom:${((v / max) * 100).toFixed(2)}%"><span>${this._number(v, digits)}</span></div>`);
    }
    // Dates under the first, the last and some between, never against each other.
    const every = Math.ceil(days.length / 5);
    const cols = days.map((d, i) => {
      const tip = d.missing
        ? [["", "–"]]
        : [...series.map((s) => [s.label, this._number(d[s.key] || 0, s.digits)]), ...rows(d)];
      const text = `${this._dayName(d.date)}: ${tip.map(([k, v]) => `${k} ${v}`.trim()).join(", ")}`;
      const parts = series
        .filter((s) => d[s.key] > 0)
        .map((s) => `<i class="${s.cls}" style="height:${((d[s.key] / max) * 100).toFixed(2)}%"></i>`)
        .reverse()
        .join("");
      const shown = (days.length - 1 - i) % every === 0;
      return `<div class="col" tabindex="0" role="img" aria-label="${esc(text)}" data-tip="${esc(JSON.stringify([this._dayName(d.date), ...tip]))}">
        <div class="stackbar">${parts}</div>${shown ? `<span class="x">${esc(this._dayName(d.date, { day: "numeric", month: "numeric" }))}</span>` : ""}</div>`;
    });
    const legend =
      series.length > 1
        ? `<div class="legend">${series.map((s) => `<span><i class="${s.cls}"></i>${esc(s.label)}</span>`).join("")}</div>`
        : "";
    return `<figure><figcaption>${esc(label)}</figcaption>${legend}
      <div class="plot" role="group" aria-label="${esc(label)}">${grid.join("")}<div class="cols">${cols.join("")}</div></div></figure>`;
  }

  /** The same numbers as a table: [[heading, day => text]]. */
  _table(days, columns) {
    const open = this._tableOpen ? " open" : "";
    return `<details class="table"${open}><summary>${esc(this._c("table"))}</summary><div class="scroll"><table>
      <thead><tr><th>${esc(this._c("day"))}</th>${columns.map(([h]) => `<th>${esc(h)}</th>`).join("")}</tr></thead>
      <tbody>${[...days].reverse().map((d) => `<tr><th>${esc(this._dayName(d.date))}</th>${columns.map(([, f]) => `<td>${d.missing ? "–" : esc(f(d))}</td>`).join("")}</tr>`).join("")}</tbody></table></div></details>`;
  }

  /** The tooltip over a mark: text only, never markup from a name. */
  _tip(el) {
    const old = this.shadowRoot.querySelector(".tip");
    if (!el) return old?.remove();
    const tip = old || document.createElement("div");
    tip.className = "tip";
    tip.replaceChildren();
    const [head, ...rows] = JSON.parse(el.dataset.tip);
    const line = (parent, tag, text) => parent.appendChild(Object.assign(document.createElement(tag), { textContent: text }));
    line(tip, "b", head);
    for (const [k, v] of rows) {
      const row = tip.appendChild(document.createElement("div"));
      line(row, "span", k);
      line(row, "strong", v);
    }
    this._card.appendChild(tip);
    const box = this._card.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    const x = r.left + r.width / 2 - box.left - tip.offsetWidth / 2;
    tip.style.left = `${Math.max(4, Math.min(box.width - tip.offsetWidth - 4, x))}px`;
    tip.style.top = `${Math.max(4, r.top - box.top - tip.offsetHeight - 6)}px`;
  }

  _click(ev) {
    const el = ev.target.closest?.("[data-action]");
    if (!el) return;
    if (el.dataset.action === "more") {
      this.dispatchEvent(new CustomEvent("hass-more-info", { detail: { entityId: el.dataset.entity }, bubbles: true, composed: true }));
    } else {
      this._action?.(el.dataset.action, el);
    }
  }

  _render() {
    if (!this._config) return;
    if (!this._card) {
      const style = document.createElement("style");
      style.textContent = SMALL_STYLE;
      this._card = document.createElement("ha-card");
      this.shadowRoot.append(style, this._card);
    }
    if (!this._hass) return;
    const table = this.shadowRoot.querySelector("details.table");
    if (table) this._tableOpen = table.open;
    const focus = this.shadowRoot.activeElement?.dataset?.f;
    const house = this._house();
    this._card.innerHTML = house ? this._html(house) : `<p class="note">${esc(this._c("no_house"))}</p>`;
    if (focus) this.shadowRoot.querySelector(`[data-f="${CSS.escape(focus)}"]`)?.focus();
  }
}

/** The form of a card in the visual editor. */
export const formOf = (fields) => () => {
  const hass = document.querySelector("home-assistant")?.hass || { language: navigator.language.split("-")[0] };
  const all = {
    title: { selector: { text: {} } },
    house: { selector: { entity: { filter: { integration: "heatbright", domain: "sensor" } } } },
    rooms: { selector: { entity: { multiple: true, reorder: true, filter: { integration: "heatbright", domain: "sensor" } } } },
    max_rooms: { default: 5, selector: { number: { min: 0, max: 30, mode: "box" } } },
    days: { default: 14, selector: { number: { min: 3, max: 31, mode: "slider" } } },
    price: { selector: { number: { min: 0, max: 10, step: "any", mode: "box" } } },
  };
  const choice = (name, values) => ({
    default: values[0],
    selector: { select: { mode: "dropdown", options: values.map((value) => ({ value, label: cardText(hass, `ed_${name}_${value}`) })) } },
  });
  Object.assign(all, {
    cold_from: { default: 0.5, selector: { number: { min: 0.1, max: 3, step: 0.1, mode: "box" } } },
    sort: choice("sort", ["cold", "name", "priority", "own"]),
    chart: choice("chart", ["starts", "hours"]),
    rest_level: choice("rest_level", ["normal", "low"]),
    day_start: { default: "07:00", selector: { time: { no_second: true } } },
    night_start: { default: "22:00", selector: { time: { no_second: true } } },
  });
  const labels = { max_rooms: "ed_max" };
  const field = (name) => (name.startsWith("show_") || name === "editable" ? { name, default: true, selector: { boolean: {} } } : { name, ...all[name] });
  const switches = fields.filter((name) => !all[name]);
  return {
    // The switches of what is shown together, in a grid.
    schema: [...fields.filter((name) => all[name]).map(field), { type: "grid", name: "", schema: switches.map(field) }],
    computeLabel: (f) => cardText(hass, labels[f.name] || `ed_${f.name}`),
  };
};
