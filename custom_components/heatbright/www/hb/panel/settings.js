// The settings of the house, its rooms and its scenarios, on a page of the panel.
//
// They go through the forms of the integration itself (the options flow of the house, the
// subentry flows of a room and a scenario): the same checks and the same stored settings as
// in Home Assistant, so nothing is kept twice. Only the pages are drawn here.

import { LOADED_VERSION } from "../core/constants.js";
import { esc, num } from "../core/format.js";
import { answer, control, firstValue, found, kindOf, typed, wrong } from "./forms.js";

const URLS = { options: "config/config_entries/options/flow", subentries: "config/config_entries/subentries/flow" };
// The parts of the house and of a room, grouped, with their icons.
const HOUSE_GROUPS = [
  ["g_heat", ["heating", "boiler", "weather", "energy"]],
  ["g_people", ["presence", "calendar", "behavior"]],
  ["g_tune", ["tuning", "priorities"]],
  ["g_look", ["alerts", "display"]],
];
const ROOM_GROUPS = [
  ["g_room", ["edit_basics", "edit_devices"]],
  ["g_warm", ["edit_emitter", "edit_second_heating", "edit_control", "edit_priority"]],
  ["g_when", ["edit_levels", "edit_schedule"]],
  ["g_guard", ["edit_sensors", "edit_windows", "edit_extras"]],
];
const ICONS = {
  heating: "home-thermometer-outline", boiler: "fire", weather: "weather-partly-cloudy", energy: "lightning-bolt-outline",
  presence: "account-group-outline", calendar: "calendar-month-outline", behavior: "gesture-tap", tuning: "tune-vertical", priorities: "sort-variant",
  alerts: "bell-outline", display: "palette-outline",
  edit_basics: "home-edit-outline", edit_devices: "thermostat", edit_emitter: "heating-coil", edit_second_heating: "air-conditioner", edit_control: "timer-cog-outline",
  edit_priority: "sort-variant", edit_levels: "thermometer-lines", edit_schedule: "calendar-edit", edit_sensors: "access-point", edit_windows: "window-open-variant",
  edit_extras: "puzzle-outline", edit_all: "format-list-numbered",
};
const icon = (name) => `<ha-icon icon="mdi:${name}" aria-hidden="true"></ha-icon>`;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export const SettingsMixin = (Base) =>
  class extends Base {
    /** Only an administrator changes the settings (Home Assistant checks it too). */
    _setAllowed() {
      return this._hass?.user?.is_admin !== false;
    }

    // What is open: { kind: "house" | "room" | "scenario" | "about", house, id, name, flow, step, part, values, errors, … }
    _setOpen() {
      return !!this._set?.kind;
    }

    /** A form with changes: asks first; true while it does. ``go``: what was asked for. */
    _setGuard(go) {
      if (this._tab !== "settings" || !this._set?.dirty) return false;
      this._set.ask = { text: this._p("unsaved"), yes: this._p("leave"), no: this._p("stay"), go: () => { this._set.dirty = false; go(); } };
      this._setDraw();
      this._pset.querySelector(".sask")?.scrollIntoView({ block: "nearest" });
      return true;
    }

    /** The page is left: the form that is open at Home Assistant is closed too. */
    _setClose() {
      this._setCancel();
      this._set = null;
    }

    _setCancel() {
      const s = this._set;
      this._setRun = (this._setRun || 0) + 1; // answers still on their way are for a page that is gone
      if (!s?.flow) return;
      this._hass.callApi("DELETE", `${s.url}/${s.flow}`).catch(() => {});
      s.flow = null;
    }

    /** Back: from a part to its room or house, from there to the list (on a phone). */
    _setBack() {
      if (this._setGuard(() => this._setBack())) return;
      const s = this._set;
      if (s?.step?.type === "form" && s.parts) this._setStart({ kind: s.kind, house: s.house, id: s.id, name: s.name });
      else {
        this._setCancel();
        this._set = { kind: null };
        this._setDraw();
      }
    }

    // ------------------------------------------------------------------ texts
    async _setLoadTexts() {
      const language = this._hass.locale?.language || this._hass.language || "en";
      if (this._setTexts?.language === language) return;
      const ask = async (category) => (await this._hass.callWS({ type: "frontend/get_translations", language, category, integration: ["heatbright"] })).resources;
      const all = await Promise.all(["options", "config_subentries", "selector"].map(ask));
      this._setTexts = { language, ...Object.assign({}, ...all) };
    }

    /** A text of a form ("step.display.title"), with its values filled in; "" when there is none. */
    _setText(path) {
      const s = this._set;
      const base = s.url === URLS.options ? "options" : `config_subentries.${s.kind}`;
      const text = this._setTexts?.[`component.heatbright.${base}.${path}`] ?? "";
      const values = s.step?.description_placeholders || {};
      return text.replace(/\{(\w+)\}/g, (m, k) => values[k] ?? m);
    }

    /** The text of a form: paragraphs, bold and code; nothing else of it is markup. */
    _setProse(text) {
      return text
        .split(/\n{2,}/)
        .filter((p) => p.trim())
        .map((p) => `<p>${esc(p).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/`(.+?)`/g, "<code>$1</code>").replace(/\[(.+?)\]\((https:[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noreferrer">$1</a>').replace(/\n/g, "<br>")}</p>`)
        .join("");
    }

    // ------------------------------------------------------------------ the forms of the integration
    /** Open the settings of a house, a room or a scenario (``id`` null: a new one); ``part``: at once that part. */
    async _setStart(what, part = null, note = null) {
      this._setCancel();
      const run = this._setRun;
      const url = what.kind === "house" ? URLS.options : URLS.subentries;
      const s = (this._set = { ...what, url, busy: true, note });
      this._setDraw();
      if (what.kind === "about") {
        s.busy = false;
        this._setDraw();
        return;
      }
      const handler = what.kind === "house" ? what.house : [what.house, what.kind];
      const body = { handler, ...(what.id ? { subentry_id: what.id } : {}) };
      try {
        await this._setLoadTexts();
        let step = null;
        // Just saved: the house starts again and may not answer for a moment.
        for (let i = 0; ; i++) {
          if (run !== this._setRun) return;
          try {
            step = await this._hass.callApi("POST", url, body);
            if (step.type !== "abort" || i >= 5 || !note) break;
          } catch (err) {
            if (i >= 5 || !note) throw err;
          }
          await wait(1000);
        }
        if (run !== this._setRun) {
          if (step?.flow_id && step.type !== "abort") this._hass.callApi("DELETE", `${url}/${step.flow_id}`).catch(() => {});
          return;
        }
        this._setStep(step);
        if (part && step.type === "menu" && this._setParts().includes(part)) await this._setGo(part);
      } catch (err) {
        if (run !== this._setRun) return;
        Object.assign(s, { busy: false, failed: this._p("failed", { error: this._setError(err) }) });
        this._setDraw();
      }
    }

    _setError(err) {
      const body = err?.body;
      return String(body?.message || err?.message || err?.error || (typeof err === "string" ? err : "") || "");
    }

    _setParts() {
      const menu = this._set?.parts || [];
      return Array.isArray(menu) ? menu : Object.keys(menu);
    }

    /** An answer of the integration: a list of parts, a form, or the end. */
    _setStep(step) {
      const s = this._set;
      Object.assign(s, { busy: false, dirty: false, step, flow: step.flow_id, errors: step.errors || {}, bad: null, failed: null });
      if (step.type === "menu") s.parts = step.menu_options;
      if (step.type === "form") {
        s.values = Object.fromEntries((step.data_schema || []).map((f) => [f.name, firstValue(f)]));
      }
      if (step.type === "create_entry" || step.type === "abort") {
        s.flow = null;
        const kept = step.type === "create_entry" || step.reason === "reconfigure_successful";
        if (!kept) {
          s.failed = this._setText(`abort.${step.reason}`) || step.reason;
          s.step = null;
        } else if (s.id || s.kind === "house") {
          // Saved: its parts again, with what is stored now.
          const name = s.kind === "house" ? s.name : null;
          this._setStart({ kind: s.kind, house: s.house, id: s.id, name: name ?? s.name }, null, "saved");
          return;
        } else {
          this._set = { kind: null, note: "saved" };
        }
      }
      this._setDraw();
    }

    async _setSend(data) {
      const s = this._set;
      const run = this._setRun;
      s.busy = true;
      s.note = null;
      this._setDraw();
      try {
        const step = await this._hass.callApi("POST", `${s.url}/${s.flow}`, data);
        if (run === this._setRun) return this._setNext(step, s.values);
      } catch (err) {
        if (run !== this._setRun) return;
        const errors = err?.body?.errors;
        Object.assign(s, { busy: false, errors: errors && typeof errors === "object" ? errors : {}, bad: errors ? this._p("check") : this._p("failed_save", { error: this._setError(err) }) });
        this._setDraw();
      }
    }

    /** The next answer; the same form again keeps what was typed. */
    _setNext(step, values) {
      const same = step.type === "form" && step.step_id === this._set.step?.step_id && Object.keys(step.errors || {}).length;
      this._setStep(step);
      if (!same) {
        if (step.type === "form") {
          window.scrollTo(0, 0);
          this._pset.querySelector(".spane h2")?.focus({ preventScroll: true });
        }
        return;
      }
      Object.assign(this._set, { values, dirty: true, bad: this._p("check") });
      this._setDraw();
      this._pset.querySelector(".sf.bad")?.scrollIntoView({ block: "center" });
    }

    _setGo(part) {
      this._set.part = part;
      return this._setSend({ next_step_id: part });
    }

    _setSubmit() {
      const s = this._set;
      const schema = s.step.data_schema || [];
      const errors = {};
      for (const f of schema) {
        const w = wrong(f, s.values[f.name]);
        if (w) errors[f.name] = this._p(...w);
      }
      if (Object.keys(errors).length) {
        Object.assign(s, { errors, bad: this._p("check") });
        this._setDraw();
        const field = this._pset.querySelector(".sf.bad");
        field?.scrollIntoView({ block: "center" });
        field?.querySelector("input, select, textarea, button")?.focus({ preventScroll: true });
        return;
      }
      this._setSend(answer(schema, s.values));
    }

    // ------------------------------------------------------------------ drawing
    /** Draw the settings now (they are not drawn again by a change of the house: a form is being filled in). */
    _setDraw() {
      this._setDirty = true;
      if (this._tab === "settings") this._render();
    }

    _drawSettings(houses) {
      const s = (this._set ||= { kind: null });
      // While a house starts again its entities are gone: the list stays as it was.
      if (houses.length) this._setHouses = houses.map((h) => ({ id: h.id, name: h.name, rooms: h.rooms.map((r) => ({ id: r.attributes.room_id, name: r.attributes.room_name })) }));
      const known = this._setHouses || [];
      const key = JSON.stringify([known, this._setScenarios, this._setAllowed(), this._narrow]);
      if (!this._setDirty && key === this._setKey) return;
      this._setDirty = false;
      this._setKey = key;
      if (!this._setAllowed()) {
        this._pset.innerHTML = `<section class="spane"><p>${esc(this._p("admin"))}</p></section>`;
        return;
      }
      // On a wide screen the house is open at once.
      if (!s.kind && !this._narrow && known.length) {
        const note = s.note;
        queueMicrotask(() => this._tab === "settings" && !this._set?.kind && this._setStart({ kind: "house", house: known[0].id, name: known[0].name }, null, note));
      }
      this._setLists(known);
      const focus = this.shadowRoot.activeElement?.dataset?.f;
      const tree = this._pset.querySelector(".stree")?.scrollTop || 0;
      this._pset.classList.toggle("open", !!s.kind);
      this._pset.innerHTML = `${this._setTree(known)}<section class="spane" aria-busy="${!!s.busy}">${this._setPane()}</section>`;
      this._pset.querySelector(".stree").scrollTop = tree;
      if (focus) this._pset.querySelector(`[data-f="${CSS.escape(focus)}"]`)?.focus({ preventScroll: true });
    }

    /** The scenarios of each house (the rooms are known from their sensors); asked once, and after a change. */
    async _setLists(houses) {
      const key = houses.map((h) => h.id).join("|");
      if (!key || this._setListed === key) return;
      this._setListed = key;
      const out = {};
      for (const h of houses) {
        try {
          const subs = await this._hass.callWS({ type: "config_entries/subentries/list", entry_id: h.id });
          out[h.id] = (subs || []).filter((x) => x.subentry_type === "scenario").map((x) => ({ id: x.subentry_id, name: x.title }));
        } catch (_err) {
          out[h.id] = [];
        }
      }
      this._setScenarios = out;
      if (this._tab === "settings") this._render();
    }

    _setTree(houses) {
      const s = this._set;
      const item = (kind, house, id, name, ic, cls = "") => {
        const on = s.kind === kind && s.house === house && (s.id ?? null) === id;
        return `<button class="sti ${on ? "active" : ""} ${cls}" data-set="open" data-kind="${kind}" data-house="${esc(house ?? "")}" data-id="${esc(id ?? "")}" data-name="${esc(name)}"
          data-f="${esc(`t-${kind}-${house}-${id}`)}" ${on ? 'aria-current="true"' : ""}>${icon(ic)}<span>${esc(name)}</span></button>`;
      };
      const note = !s.kind && s.note ? `<p class="sok" role="status">${icon("check-circle")}${esc(this._p(s.note))}</p>` : "";
      return `<nav class="stree" aria-label="${esc(this._p("nav_settings"))}">${note}${houses
        .map(
          (h) => `<div>${houses.length > 1 ? "" : `<h2>${esc(this._p("set_house"))}</h2>`}${item("house", h.id, null, h.name || this._p("set_house"), "home-outline")}</div>
          <div><h2>${esc(this._p("set_rooms"))}</h2>${h.rooms.map((r) => item("room", h.id, r.id, r.name, "door")).join("")}${item("room", h.id, null, this._p("add_room"), "plus", "add")}</div>
          <div><h2>${esc(this._p("set_scenarios"))}</h2>${(this._setScenarios?.[h.id] || []).map((x) => item("scenario", h.id, x.id, x.name, "playlist-check")).join("")}${item("scenario", h.id, null, this._p("add_scenario"), "plus", "add")}</div>`
        )
        .join("")}<div>${item("about", null, null, this._p("set_about"), "information-outline")}</div></nav>`;
    }

    _setPane() {
      const s = this._set;
      if (!s.kind) return "";
      if (s.kind === "about") return this._setAbout();
      const form = s.step?.type === "form";
      const back = form && s.parts && !this._narrow
        ? `<button class="ib" data-set="back" aria-label="${esc(this._p("back"))}" title="${esc(this._p("back"))}">${icon("arrow-left")}</button>`
        : "";
      const title = form ? this._setText(`step.${s.step.step_id}.title`) || s.name : s.name;
      const head = `<div class="scrumb">${back}<div>${form && title !== s.name ? `<small class="muted">${esc(s.name)}</small>` : ""}<h2 tabindex="-1">${esc(title)}</h2></div></div>`;
      const ask = s.ask
        ? `<div class="sask" role="alertdialog"><span>${esc(s.ask.text)}</span><button class="sb" data-set="no">${esc(s.ask.no)}</button><button class="sb ${s.ask.bad ? "bad" : "main"}" data-set="yes">${esc(s.ask.yes)}</button></div>`
        : "";
      if (s.failed) return `${head}${ask}<p class="sbad" role="alert">${esc(s.failed)}</p><div><button class="sb" data-set="retry">${esc(this._p("retry"))}</button></div>`;
      if (form) return `${head}${this._setForm(ask)}`;
      const note = s.note ? `<p class="sok" role="status">${icon("check-circle")}<span>${esc(this._p(s.note))}</span>${s.busy ? ` <span class="muted">${esc(this._p("house_loading"))}</span>` : ""}</p>` : "";
      if (!s.parts) return `${head}${note || `<p class="muted">${esc(this._p("loading"))}</p>`}`;
      const parts = this._setParts();
      const groups = s.kind === "house" ? HOUSE_GROUPS : ROOM_GROUPS;
      const menu = s.step?.step_id || (s.kind === "house" ? "init" : "reconfigure");
      const tile = (p) => `<button class="spart" data-set="part" data-part="${esc(p)}" data-f="p-${esc(p)}">${icon(ICONS[p] || "cog-outline")}<span>${esc(this._setText(`step.${menu}.menu_options.${p}`) || p)}</span></button>`;
      const placed = new Set(groups.flatMap(([, list]) => list));
      // A part this page does not know yet (a newer version) is still shown.
      const rest = parts.filter((p) => !placed.has(p));
      const gone = s.kind !== "house" ? `<div><button class="sb bad" data-set="delete">${esc(this._p(`delete_${s.kind}`))}</button></div>` : "";
      return `${head}${note}<p class="muted">${esc(this._p(s.kind === "room" ? "set_room_intro" : "set_intro"))}</p>${groups
        .map(([g, list]) => [g, list.filter((p) => parts.includes(p))])
        .filter(([, list]) => list.length)
        .map(([g, list]) => `<div class="sgroup"><h3>${esc(this._p(g))}</h3><div class="sparts">${list.map(tile).join("")}</div></div>`)
        .join("")}${rest.length ? `<div class="sparts">${rest.map(tile).join("")}</div>` : ""}${ask}${s.error ? `<p class="sbad" role="alert">${esc(s.error)}</p>` : ""}${gone}`;
    }

    _setForm(ask) {
      const s = this._set;
      const { step_id: id, data_schema: schema = [], last_step: last } = s.step;
      const at = `step.${id}`;
      const err = (code) => this._setText(`error.${code}`) || code;
      const x = { hass: this._hass, p: (k, v) => this._p(k, v), option: (key, v) => this._setTexts?.[`component.heatbright.selector.${key}.options.${v}`] ?? v };
      const fields = (schema || [])
        .map((f, index) => {
          const help = this._setText(`${at}.data_description.${f.name}`);
          const bad = s.errors?.[f.name];
          const c = control(f, s.values[f.name], { ...x, index, help, bad });
          return `<div class="sf ${c.wide ? "wide" : ""} ${bad ? "bad" : ""}" data-row="${esc(f.name)}"><div><span class="sl" id="l-${index}">${esc(this._setText(`${at}.data.${f.name}`) || f.name)}</span>${
            help ? `<div class="sh" id="h-${index}">${this._setProse(help)}</div>` : ""
          }</div><div class="sc">${c.html}</div>${bad ? `<div class="se" role="alert">${esc(err(bad))}</div>` : ""}</div>`;
        })
        .join("");
      const base = s.errors?.base ? err(s.errors.base) : s.bad;
      const text = this._setText(`${at}.description`);
      // A scenario has its two forms and no list of parts: it is deleted from its first form.
      const gone = s.kind === "scenario" && s.id && id === "rooms" ? `<button class="sb bad" data-set="delete">${esc(this._p("delete_scenario"))}</button>` : "";
      const note = s.note ? `<p class="sok" role="status">${icon("check-circle")}${esc(this._p(s.note))}</p>` : "";
      return `${note}${text ? this._setProse(text) : ""}<div class="sform">${fields}</div>
        ${ask}<div class="send">${gone}<span class="grow">${base ? `<span class="sbad" role="alert">${esc(base)}</span>` : ""}</span>
          <button class="sb" data-set="cancel">${esc(this._p("cancel"))}</button>
          <button class="sb main" data-set="save" ${s.busy ? "disabled" : ""}>${esc(this._p(last === false ? "next" : "save"))}</button></div>`;
    }

    _setAbout() {
      return `<h2 tabindex="-1">HeatBright</h2><p>${esc(this._p("about_version", { version: LOADED_VERSION || "–" }))}. ${esc(this._p("about_by"))}</p>
        <p class="muted">${esc(this._p("about_shc"))}</p>
        <p><a href="https://github.com/DaanOlbi/heatbright" target="_blank" rel="noreferrer">github.com/DaanOlbi/heatbright</a><br>
          <a href="https://github.com/sandreialexandru/Smart-Heating-Control" target="_blank" rel="noreferrer">github.com/sandreialexandru/Smart-Heating-Control</a></p>`;
    }

    // ------------------------------------------------------------------ events
    _setField(name) {
      return this._set?.step?.data_schema?.find((f) => f.name === name);
    }

    _setValue(name, value, draw = true) {
      const s = this._set;
      s.values[name] = value;
      s.dirty = true;
      if (s.errors?.[name]) {
        s.errors = { ...s.errors, [name]: undefined };
        draw = true;
      }
      if (draw) this._setDraw();
    }

    /** A press on the page of the settings; true when it was one. */
    _setClick(ev) {
      const room = ev.target.closest?.('[data-action="set-room"]');
      if (room) {
        const r = this._rooms().find((x) => x.attributes.room_id === room.dataset.room)?.attributes;
        if (r) {
          this._keepTab("settings");
          this._room = null;
          this._writeHash();
          window.scrollTo(0, 0);
          this._setStart({ kind: "room", house: r.entry_id, id: r.room_id, name: r.room_name });
        }
        return true;
      }
      if (!this._pset?.contains(ev.target)) return false;
      const el = ev.target.closest("[data-set]");
      if (!el || (this._set?.busy && !["open", "back", "cancel"].includes(el.dataset.set))) return true;
      const { set, field, value, kind, house, id, name, part, dir } = el.dataset;
      const s = this._set;
      const f = field ? this._setField(field) : null;
      const chosen = f ? [].concat(s.values[field] ?? []) : [];
      if (set === "open") {
        const go = () => this._setStart({ kind, house: house || null, id: id || null, name });
        if (!this._setGuard(go)) go();
      } else if (set === "part") this._setGo(part);
      else if (set === "back" || set === "cancel") {
        if (set === "cancel") s.dirty = false;
        if (set === "cancel" && !s.parts && !this._narrow) {
          const h = this._setHouses?.[0];
          if (h) this._setStart({ kind: "house", house: h.id, name: h.name });
        } else this._setBack();
      } else if (set === "retry") this._setStart({ kind: s.kind, house: s.house, id: s.id, name: s.name });
      else if (set === "save") this._setSubmit();
      else if (set === "no") {
        s.ask = null;
        this._setDraw();
      } else if (set === "yes") {
        const { go } = s.ask;
        s.ask = null;
        go();
      } else if (set === "delete") {
        s.ask = { text: this._p("delete_sure", { name: s.name }), yes: this._p("delete"), no: this._p("cancel"), bad: true, go: () => this._setDelete() };
        this._setDraw();
        this._pset.querySelector(".sask")?.scrollIntoView({ block: "nearest" });
      } else if (set === "toggle") this._setValue(field, !s.values[field]);
      else if (set === "pick") this._setValue(field, value);
      else if (set === "tick") this._setValue(field, chosen.map(String).includes(value) ? chosen.filter((v) => String(v) !== value) : [...chosen, value]);
      else if (set === "drop") this._setValue(field, kindOf(f).config.multiple ? chosen.filter((v) => v !== value) : null);
      else if (set === "take") {
        this._setValue(field, kindOf(f).config.multiple ? [...chosen, value] : value);
        this._pset.querySelector(`[data-find="${CSS.escape(field)}"]`)?.blur();
      } else if (set === "step") {
        const { config } = kindOf(this._setField(el.dataset.name));
        const by = typeof config.step === "number" ? config.step : 1;
        const from = num(s.values[el.dataset.name]) ?? num(config.min) ?? 0;
        const next = Math.round((from + by * Number(dir)) * 1000) / 1000;
        this._setValue(el.dataset.name, Math.min(config.max ?? Infinity, Math.max(config.min ?? -Infinity, next)));
      }
      return true;
    }

    /** A field left (or a choice made); true when it was one of the settings. */
    _setChange(ev) {
      const el = ev.target;
      if (!this._pset?.contains(el)) return false;
      const f = this._setField(el.dataset?.field);
      if (f) this._setValue(f.name, typed(f, el), false);
      return true;
    }

    /** Typing: the value is kept at once; the search of an entity shows what it finds. */
    _setInput(ev) {
      const el = ev.target;
      if (!this._pset?.contains(el)) return;
      if (el.dataset.find) return this._setSearch(el);
      const f = this._setField(el.dataset?.field);
      if (f) this._setValue(f.name, typed(f, el), false);
    }

    _setSearch(el) {
      const f = this._setField(el.dataset.find);
      const box = el.parentElement.querySelector(".sfound");
      if (!f || !box) return;
      box.innerHTML = found(f, this._hass, [].concat(this._set.values[f.name] ?? []), el.value, (k, v) => this._p(k, v));
      el.setAttribute("aria-expanded", "true");
    }

    constructor() {
      super();
      const root = this.shadowRoot;
      root.addEventListener("input", (ev) => this._setInput(ev));
      root.addEventListener("focusin", (ev) => {
        const el = ev.target;
        if (el.dataset?.find && this._pset?.contains(el)) this._setSearch(el);
        // Another field: the list of the search before it closes.
        for (const box of root.querySelectorAll(".sfound")) if (box.childElementCount && !box.parentElement.contains(el)) box.replaceChildren();
      });
      root.addEventListener("keydown", (ev) => {
        const find = ev.target.closest?.(".sfind");
        if (find) {
          const all = [find.querySelector("input"), ...find.querySelectorAll(".sres")];
          const step = { ArrowDown: 1, ArrowUp: -1 }[ev.key];
          if (step) {
            ev.preventDefault();
            all[Math.max(0, Math.min(all.length - 1, all.indexOf(ev.target) + step))]?.focus();
          } else if (ev.key === "Escape") find.querySelector(".sfound").replaceChildren();
        } else if (ev.key === "Enter" && ev.target.tagName === "INPUT" && this._pset?.contains(ev.target)) {
          ev.preventDefault();
          this._setSubmit();
        }
      });
    }

    async _setDelete() {
      const s = this._set;
      this._setCancel();
      s.busy = true;
      this._setDraw();
      try {
        await this._hass.callWS({ type: "config_entries/subentries/delete", entry_id: s.house, subentry_id: s.id });
      } catch (err) {
        Object.assign(s, { busy: false, failed: this._p("failed_save", { error: this._setError(err) }) });
        this._setDraw();
        return;
      }
      for (const h of this._setHouses || []) h.rooms = h.rooms.filter((r) => r.id !== s.id);
      this._setListed = null;
      this._set = { kind: null, note: "saved" };
      this._setDraw();
    }

    /** The panel is left (another page of Home Assistant): the open form is closed. */
    disconnectedCallback() {
      super.disconnectedCallback?.();
      setTimeout(() => {
        if (!this.isConnected && this._set) this._setClose();
      }, 1000);
    }
  };
