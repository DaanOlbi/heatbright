// The house at a glance: boiler, outside, presence and the coldest rooms.

import { esc, num } from "../core/format.js";
import { RANK, SmallCard, formOf } from "./base.js";

export class StatusCard extends SmallCard {
  static getConfigForm = formOf(["title", "house", "rooms", "max_rooms", "sort", "cold_from", "show_title", "show_boiler", "show_outdoor", "show_presence", "show_rooms"]);

  _html(house) {
    const boiler = this._boiler(house);
    const demand = this._of(house, "heat_demand");
    const kind = boiler?.kind ?? (demand.state === "on" ? "burning" : "off");
    const when = kind === "waiting" && boiler.until ? this._c("until_short", { time: this._fmtTime(boiler.until) }) : boiler?.since ? this._c("since", { time: this._fmtTime(boiler.since) }) : "";
    const colder = (a, b) => (b.short ?? -99) - (a.short ?? -99);
    const byName = (a, b) => String(a.r.attributes.room_name).localeCompare(String(b.r.attributes.room_name), this._lang());
    const byPriority = (a, b) => (RANK[b.r.attributes.priority] ?? 1) - (RANK[a.r.attributes.priority] ?? 1) || colder(a, b);
    const rooms = house.rooms.map((r) => ({ r, short: this._short(r) }));
    // "own": the order of the list of rooms in the settings of the card.
    const order = { cold: colder, name: byName, priority: byPriority }[this._config.sort || "cold"];
    if (order) rooms.sort(order);
    const from = this._coldFrom();
    const cold = rooms.filter((x) => x.short >= from).length;
    const sum = cold === 0 ? this._c("all_warm") : cold === 1 ? this._c("room_cold") : this._c("rooms_cold", { n: cold });
    const max = this._on("show_rooms") ? (num(this._config.max_rooms) ?? 5) : 0;
    const outdoor = this._of(house, "outdoor_average");
    const presence = this._of(house, "presence");
    const icon = { burning: "fire", waiting: "timer-sand", off: "fire-off", unknown: "help" }[kind];
    return `${this._titleHtml("status_title")}
      ${this._on("show_boiler") ? `<div class="state ${kind}" ${this._more(house.entities.smart_boiler || house.entities.heat_demand)}>${this._icon(icon)}
        <div><b>${esc(this._c("boiler"))}: ${esc(this._c(kind).toLocaleLowerCase(this._lang()))}</b><p>${esc([when, sum].filter(Boolean).join(" · "))}</p></div></div>` : ""}
      <div class="tiles">
        ${!this._on("show_outdoor") || num(outdoor.attributes.latest) === null ? "" : this._tile(this._c("outdoor"), this._temp(outdoor.attributes.latest), "", house.entities.outdoor_average)}
        ${this._on("show_presence") && presence.state ? this._tile(this._c("presence"), this._label(presence, presence.state), "", house.entities.presence) : ""}
      </div>
      ${max ? `<div class="rows">${rooms.slice(0, max).map((x) => this._row(x)).join("")}</div>` : ""}
      ${max && rooms.length > max ? `<p class="note">${esc(this._c("more_rooms", { n: rooms.length - max }))}</p>` : ""}`;
  }

  _row({ r, short }) {
    const a = r.attributes;
    const icon = a.window_open ? "window-open-variant" : a.heating ? "fire" : a.heat_demand ? "timer-sand" : short >= this._coldFrom() ? "thermometer-low" : "check";
    const target = num(a.target_temperature) === null ? "" : this._c("target", { temp: this._temp(a.target_temperature) });
    return `<div class="r" ${this._more(r.entity_id, a.room_name)}><ha-icon class="${a.heating && !a.window_open ? "hot" : ""}" icon="mdi:${icon}" aria-hidden="true"></ha-icon>
      <span class="n">${esc(a.room_name)}</span>
      <span class="t">${esc(num(a.current_temperature) === null ? "–" : this._temp(a.current_temperature))}<small>${esc(target)}</small></span></div>`;
  }
}
