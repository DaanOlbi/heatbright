// The boiler: what it does and why, its starts and burning hours per day.

import { esc } from "../core/format.js";
import { SmallCard, formOf } from "./base.js";

export class BoilerCard extends SmallCard {
  static getConfigForm = formOf(["title", "house", "chart", "days", "show_title", "show_switch", "show_why", "show_rooms", "show_values", "show_chart", "show_table"]);

  _html(house) {
    const boiler = this._boiler(house);
    const smart = this._of(house, "smart_boiler");
    const known = smart.state === "on" || smart.state === "off";
    const toggle = known && this._on("show_switch")
      ? `<button class="switch" role="switch" data-f="smart" aria-checked="${smart.state === "on"}" data-action="smart" data-entity="${esc(smart.entity_id)}">${esc(this._c("smart"))}<i></i></button>`
      : "";
    const title = this._titleHtml("boiler_title", toggle);
    if (!boiler) return `${title}<p class="note">${esc(this._c("no_boiler"))}</p>`;
    const { kind } = boiler;
    const icon = { burning: "fire", waiting: "timer-sand", off: "fire-off", unknown: "help" }[kind];
    const when =
      kind === "waiting" && boiler.until
        ? this._c("until", { time: this._fmtTime(boiler.until) })
        : boiler.since ? this._c("since", { time: this._fmtTime(boiler.since) }) : "";
    const why = this._on("show_why") && ["bundle", "sun", "min_on", "min_off"].includes(boiler.waiting) ? this._c(`why_${boiler.waiting}`) : "";
    const names = (list) => (Array.isArray(list) ? list : []).join(", ");
    const asking = house.rooms.filter((r) => r.attributes.heat_demand).map((r) => r.attributes.room_name);
    const lists = [["asking", asking], ...["yielding", "low_priority", "stores", "left_to_sun"].map((k) => [k, smart.attributes[k]])].filter(([, l]) => names(l));
    const days = this._days(house);
    const today = days.at(-1);
    const mean = this._mean(days, "starts");
    const hours = (d) => this._duration(Math.round((d.burn_hours || 0) * 60));
    return `${title}
      <div class="state ${kind}" ${this._more(boiler.entity)}>${this._icon(icon)}<div><b>${esc(this._c(kind))}</b> <span class="note">${esc(when)}</span>${why ? `<p>${esc(why)}</p>` : ""}</div></div>
      ${this._error.smart ? `<p class="error" role="alert">${esc(this._error.smart)}</p>` : ""}
      ${lists.length && this._on("show_rooms") ? `<dl>${lists.map(([k, l]) => `<div><dt>${esc(this._c(k))}</dt><dd>${esc(names(l))}</dd></div>`).join("")}</dl>` : ""}
      ${
        today
          ? `${this._on("show_values") ? `<div class="tiles">${this._tile(this._c("starts_today"), this._number(today.starts, 0), "", house.entities.boiler_starts)}${this._tile(this._c("hours_today"), hours(today))}${
              mean ? this._tile(this._c("starts_avg", { n: mean.n }), this._number(mean.value, 1)) : ""
            }</div>` : ""}
            ${
              !this._on("show_chart")
                ? ""
                : this._config.chart === "hours"
                  ? this._bars(days, [{ key: "burn_hours", cls: "c-hot", label: this._c("hours"), digits: 1 }], this._c("hours_day"), (d) => [[this._c("starts"), this._number(d.starts, 0)]])
                  : this._bars(days, [{ key: "starts", cls: "c-hot", label: this._c("starts"), digits: 0 }], this._c("starts_day"), (d) => [[this._c("hours"), hours(d)]])
            }
            ${this._on("show_table") ? this._table(days, [[this._c("starts"), (d) => this._number(d.starts, 0)], [this._c("hours"), hours]]) : ""}`
          : `<p class="note">${esc(this._c("no_days"))}</p>`
      }`;
  }

  async _action(action, el) {
    if (action !== "smart") return;
    el.disabled = true;
    await this._call("switch", "toggle", { entity_id: el.dataset.entity }, "smart");
    el.disabled = false;
  }
}
