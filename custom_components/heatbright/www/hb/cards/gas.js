// Gas per day, and per degree day with and without the smart starts.

import { esc, num } from "../core/format.js";
import { SmallCard, formOf } from "./base.js";

export class GasCard extends SmallCard {
  static getConfigForm = formOf(["title", "house", "days", "price", "show_title", "show_values", "show_chart", "show_other", "show_compare", "show_table"]);

  _html(house) {
    const title = this._titleHtml("gas_title");
    if (!house.entities.gas_heating) return `${title}<p class="note">${esc(this._c("no_gas"))}</p>`;
    const days = this._days(house);
    const today = days.at(-1);
    if (!today) return `${title}<p class="note">${esc(this._c("no_days"))}</p>`;
    const mean = this._mean(days, "gas_m3");
    const dd = this._of(house, "gas_per_degree_day");
    const price = num(this._config.price);
    const money = (m3) =>
      new Intl.NumberFormat(this._lang(), { style: "currency", currency: this._hass.config?.currency || "EUR" }).format(m3 * price);
    const series = [{ key: "gas_m3", cls: "c-hot", label: this._c("heating_gas"), digits: 2 }];
    // Without hot water on the same meter: one series, no legend.
    if (this._on("show_other") && days.some((d) => d.other_m3 > 0)) series.push({ key: "other_m3", cls: "c-other", label: this._c("other_gas"), digits: 2 });
    const degree = (d) => this._number(d.degree_days, 1);
    return `${title}
      ${!this._on("show_values") ? "" : `<div class="tiles">${this._tile(this._c("gas_today"), this._number(today.gas_m3 || 0, 2), "m³", house.entities.gas_heating)}
        ${mean ? this._tile(this._c("gas_avg", { n: mean.n }), this._number(mean.value, 1), "m³") : ""}
        ${num(dd.state) === null ? "" : this._tile(this._c("gas_dd"), this._number(num(dd.state), 2), "m³", house.entities.gas_per_degree_day)}
        ${price ? this._tile(this._c("cost_today"), money(today.gas_m3 || 0)) + (mean ? this._tile(this._c("cost_avg"), money(mean.value)) : "") : ""}</div>`}
      ${this._on("show_chart") ? this._bars(days, series, this._c("gas_day"), (d) => [[this._c("degree_days"), degree(d)]]) : ""}
      ${this._on("show_compare") ? this._compare(dd.attributes) : ""}
      ${this._on("show_table") ? this._table(days, [...series.map((s) => [s.label, (d) => this._number(d[s.key] || 0, 2)]), [this._c("degree_days"), degree]]) : ""}`;
  }

  /** The days with the smart starts against those without. */
  _compare({ smart_on: on, smart_off: off }) {
    if (num(on) === null || num(off) === null || !(off > 0)) return `<p class="note">${esc(this._c("compare_wait"))}</p>`;
    const top = Math.max(on, off);
    const pct = Math.round(((on - off) / off) * 100);
    const verdict = pct === 0 ? this._c("same") : this._c(pct < 0 ? "less" : "more", { n: Math.abs(pct) });
    const line = (key, v, cls = "") => `<div class="line ${cls}"><span>${esc(this._c(key))}</span><div class="track"><i style="width:${((v / top) * 100).toFixed(1)}%"></i></div><b>${this._number(v, 2)}</b></div>`;
    return `<div class="cmp"><h3>${esc(this._c("gas_dd"))}: ${esc(verdict)}</h3>${line("with_smart", on)}${line("without_smart", off, "off")}<p class="note">${esc(this._c("compare_hint"))}</p></div>`;
  }
}
