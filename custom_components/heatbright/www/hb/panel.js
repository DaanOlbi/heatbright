/*
 * HeatBright panel: the whole house on its own page in the sidebar.
 *
 * A menu (a column, on a phone a bar at the bottom) with five pages: the overview (the
 * house in one sentence and a tile per room; a room opens on its own page), the boiler
 * (with gas and priorities: the small cards), the schedule of the week, the insights
 * (statistics, history, devices) and the settings (settings.js).
 * It extends the same base as the card (HbBase): the parts of a room and the insights are
 * the card's own code. What is shown is kept in the address (#room, #page).
 */

import { registerSmallCards } from "./cards/register.js";
import { HbBase } from "./core/base.js";
import { DEFAULTS, PRESET_COLORS } from "./core/constants.js";
import { esc, num } from "./core/format.js";
import { STYLE } from "./core/style.js";
import { SettingsMixin } from "./panel/settings.js";
import { PANEL_STYLE } from "./panel/style.js";
import { panelText } from "./panel/texts.js";

// How the rooms are grouped (none, by floor, by circuit), kept in the browser.
const GROUP_STORE = "hb-panel-group";
const TAB_STORE = "hb-panel-tab";
const TABS = ["rooms", "heat", "week", "stats", "history", "devices", "settings"];
const INSIGHTS = ["stats", "history", "devices"];
// The menu: each page with its icon; the insights are three pages behind one button.
const NAV = [
  ["rooms", "view-grid-outline"],
  ["heat", "fire"],
  ["week", "calendar-week"],
  ["insight", "chart-line"],
  ["settings", "tune-variant"],
];
// The name of the integration, the title when there are several houses.
const NAME = "HeatBright";
// The mark: a radiator with the sun over it.
const MARK = `<svg viewBox="0 0 40 40" aria-hidden="true"><rect width="40" height="40" rx="4" fill="var(--y)"/><path fill="var(--on-y)" d="M10 17a10 10 0 0 1 20 0Zm0 3h4v12h-4Zm8 0h4v12h-4Zm8 0h4v12h-4Z"/></svg>`;
// The small cards on the page of the boiler, by column.
const HEAT_CARDS = [["boiler"], ["gas"], ["priority"]];

const readTab = () => {
  try {
    const tab = localStorage.getItem(TAB_STORE);
    return TABS.includes(tab) ? tab : "rooms";
  } catch (_err) {
    return "rooms";
  }
};
const readGroup = () => {
  try {
    return localStorage.getItem(GROUP_STORE) || "none";
  } catch (_err) {
    return "none";
  }
};
// The address: "#<room>" a room on the Rooms tab, "#week", "#stats", ... another tab (a room id is never a page name).
const readHash = () => {
  const h = decodeURIComponent((location.hash || "").slice(1)) || null;
  return TABS.includes(h) ? { tab: h, room: null } : { tab: h ? "rooms" : null, room: h };
};

class HbPanel extends SettingsMixin(HbBase) {
  constructor() {
    super();
    // The parts are drawn as in a card with every option on, each room open.
    this._config = { ...DEFAULTS };
    const { tab, room } = readHash();
    this._room = room;
    this._tab = tab || readTab();
    this._group = readGroup();
    // A changed address: its tab (kept as the last one) and its room.
    this._onHash = () => {
      const { tab, room } = readHash();
      if (tab) this._keepTab(tab);
      if (tab === "rooms" || !tab) {
        this._keepTab("rooms");
        this._room = room;
      }
      this._render();
    };
  }

  connectedCallback() {
    super.connectedCallback();
    window.addEventListener("hashchange", this._onHash);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    window.removeEventListener("hashchange", this._onHash);
  }

  /** Set by Home Assistant: a narrow screen (phone) shows the list or one room. */
  set narrow(value) {
    if (!!value === this._narrow) return;
    this._narrow = !!value;
    this.toggleAttribute("narrow", this._narrow);
    this._render();
  }

  get narrow() {
    return !!this._narrow;
  }

  /** Set by Home Assistant (the panel and its route): nothing to read from them. */
  set panel(_value) {}
  set route(_value) {}

  /** The room shown: the one in the address; none: the overview. */
  _chosen(rooms) {
    return this._room && rooms.some((r) => r.attributes.room_id === this._room) ? this._room : null;
  }

  /** A text of the panel itself. */
  _p(key, values) {
    return panelText(this._hass, key, values);
  }

  /** Open a room (null: back to the list), in the address too. */
  _choose(room) {
    const from = this._room;
    this._room = room;
    this._writeHash(!!room && !from);
    this._render();
    if (from === room) return;
    window.scrollTo(0, 0);
    // The keyboard goes along: to the way back, and from there to the tile it came from.
    if (room) this._top.querySelector(".pback").focus({ preventScroll: true });
    else this._side.querySelector(`.rt-open[data-room="${CSS.escape(from)}"]`)?.focus();
  }

  /** The address of what is shown: the room on the Rooms tab, else the tab (a link to it). */
  _writeHash(step = false) {
    const at = this._tab === "rooms" ? this._room : this._tab;
    const url = `${location.pathname}${location.search}${at ? `#${encodeURIComponent(at)}` : ""}`;
    // A room opened from the overview is a step the Back of the browser (the phone) undoes.
    if (step) history.pushState(history.state, "", url);
    else history.replaceState(history.state, "", url);
  }

  /** The tab shown, kept in the browser as the last one. */
  _keepTab(tab) {
    this._tab = TABS.includes(tab) ? tab : "rooms";
    try {
      localStorage.setItem(TAB_STORE, this._tab);
    } catch (_err) {
      // No storage: the tab is not kept.
    }
  }

  /** Show a page, in the address too; the overview from the menu is never a room. */
  _showTab(tab) {
    if (this._setGuard(() => this._showTab(tab))) return;
    if (this._tab === "settings" && tab !== "settings") this._setClose();
    if (tab === "rooms") this._room = null;
    this._keepTab(tab);
    this._writeHash();
    this._render();
    window.scrollTo(0, 0);
  }

  /** The skeleton (menu, head, pages) and the styles, made once. */
  _ensureCard() {
    if (this._card) return;
    registerSmallCards();
    this._addStyle(STYLE + PANEL_STYLE);
    const shell = document.createElement("div");
    shell.className = "shell";
    shell.innerHTML = `<aside class="rail"><div class="brand">${MARK}<span><b>${NAME}</b><small></small></span></div><nav class="pnav"></nav></aside>
      <main class="view"><header class="phead"></header>
        <div class="pbody"><ha-card class="phouse"></ha-card><ha-card class="pside"></ha-card><ha-card class="pmain"></ha-card>
          <div class="pheat"></div><ha-card class="pextra"></ha-card><div class="pset"></div></div></main>`;
    // The chart window: alone in its holder, so a patch never moves it (it stays modal).
    this._popHolder = document.createElement("div");
    this.shadowRoot.append(this._popHolder, shell);
    const el = (cls) => shell.querySelector(`.${cls}`);
    this._tabs = el("pnav");
    this._top = el("phead");
    this._top.innerHTML = `<button class="ib pmenu" aria-label="Menu"><ha-icon icon="mdi:menu"></ha-icon></button>
      <button class="ib pback"><ha-icon icon="mdi:arrow-left"></ha-icon></button><h1></h1><span class="grow"></span><span class="ptools"></span>`;
    this._top.querySelector(".pmenu").addEventListener("click", () =>
      this.dispatchEvent(new Event("hass-toggle-menu", { bubbles: true, composed: true }))
    );
    this._top.querySelector(".pback").addEventListener("click", () => (this._tab === "settings" ? this._setBack() : this._choose(null)));
    this._house = el("phouse");
    this._side = el("pside");
    this._card = el("pmain");
    this._heat = el("pheat");
    this._extra = el("pextra");
    this._pset = el("pset");
    // The keyboard: the arrows go from tile to tile and from page to page.
    this._side.addEventListener("keydown", (ev) => this._arrows(ev, this._side, ".rt-open"));
    this._tabs.addEventListener("keydown", (ev) => this._arrows(ev, this._tabs, ".pn"));
  }

  /** The arrows (Home, End) move the focus over a row of buttons; Enter opens. */
  _arrows(ev, root, sel) {
    const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1, Home: -Infinity, End: Infinity }[ev.key];
    const from = ev.target.closest?.(sel);
    if (step === undefined || !from || ev.altKey || ev.ctrlKey || ev.metaKey) return;
    ev.preventDefault();
    const all = [...root.querySelectorAll(sel)];
    all[Math.max(0, Math.min(all.length - 1, all.indexOf(from) + step))]?.focus();
  }

  /** What goes on in the house, in one sentence, and what the boiler does. */
  _houseSays(house, demand) {
    const short = house.rooms.filter((r) => {
      const { target_temperature: t, current_temperature: c } = r.attributes;
      return num(t) !== null && num(c) !== null && num(t) - num(c) >= (String(r.attributes.temperature_unit || "").includes("F") ? 0.9 : 0.5);
    }).length;
    const main = !house.rooms.length ? "" : short === 0 ? this._p("all_warm") : short === 1 ? this._p("room_cold") : this._p("rooms_cold", { n: short });
    const src = demand?.attributes?.heat_source;
    const on = demand?.state === "on";
    if (!src || src.on === null || src.on === undefined) return { main, sub: demand ? this._p(on ? "heat_on" : "heat_off") : "", entity: null };
    const waits = !src.on && src.waiting;
    const when = waits && src.until ? this._p("until", { time: this._fmtTime(src.until) }) : src.since ? this._p("since", { time: this._fmtTime(src.since) }) : "";
    return { main, sub: `${this._p(src.on ? "boiler_burning" : waits ? "boiler_waiting" : "boiler_off")} ${waits && !src.until ? "" : when}`.trim(), entity: src.entity_id };
  }

  /** The house on top of the overview: the sentence, the values, the mode and the buttons. */
  _houseBarHtml(house, several) {
    const e = house.entities;
    const presence = this._state(e.presence);
    const mode = this._state(e.mode);
    const source = this._state(e.heat_source);
    const outdoor = this._state(e.outdoor_average);
    const season = this._state(e.heating_season);
    const cutoff = this._state(e.outdoor_cutoff);
    const demand = this._state(e.heat_demand);
    const runtime = this._state(e.heating_runtime);
    const pause = this._state(e.pause);
    const display = this._display(house);
    const people = display.people ? this._people(house) : { count: 0 };
    const onOff = (st) => (st ? (st.state === "on" ? this._t("on") : this._t("off")) : "–");
    const stat = (label, value, entityId, cls = "", title = null) =>
      `<span class="pb-stat ${cls} ${entityId ? "link" : ""}" ${this._more(entityId, title)}><span class="k">${esc(label)}</span><span class="v">${esc(value)}</span></span>`;
    // The heat demand: since when and its heat source said on hover.
    const times = this._demandTimes(demand);
    const demandTitle = [times.when, times.source?.text].filter(Boolean).join("\n");
    // The heating time; a tap changes its period (as in the card).
    const runtimeChip = runtime
      ? `<button class="pb-stat" data-action="period" title="${esc(this._t("period_hint"))}"><span class="k">${esc(
          `${this._t("runtime")} · ${this._t(`period_${this._period()}`)}`
        )}</span><span class="v">${esc(this._runtimeText(e.heating_runtime))}</span></button>`
      : "";
    const modeOptions = this._modeOptions(house, mode);
    const modes = modeOptions
      .map(
        (opt) => `<button class="seg ${mode?.state === opt ? "active" : ""}" data-action="mode" aria-pressed="${mode?.state === opt}"
          data-entity="${esc(e.mode)}" data-option="${esc(opt)}">${esc(this._label(mode, opt))}</button>`
      )
      .join("");
    const says = this._houseSays(house, demand);
    return `<section class="block house inv pbar">
        <div class="pb-top">
          <div class="pb-say">
            ${several ? `<p class="pb-name">${esc(house.name || "")}</p>` : ""}
            <h2>${esc(says.main)}</h2>
            <p>${demand?.state === "on" ? this._flame(this._houseHeating(house), e.heat_demand) : ""}<span class="${says.entity ? "link" : ""}" ${this._more(says.entity)}>${esc(says.sub)}</span>
              <span class="pill presence-state ${esc(presence?.state)} link" ${this._more(e.presence)}>${esc(this._label(presence))}</span>
              ${people.count ? `<span class="avatars sm ${people.overlap}" title="${esc(people.who)}">${people.list(true, 8)}</span>` : ""}
              ${presence?.attributes?.arriving ? `<span class="pill arriving">${esc(this._t("arriving"))}</span>` : ""}</p>
          </div>
          ${
            display.values
              ? `<div class="pb-stats">
            ${stat(this._outdoorLabel(outdoor), this._temp(outdoor?.state), e.outdoor_average)}
            ${stat(this._t("season"), onOff(season), e.heating_season)}
            ${stat(this._t("demand"), onOff(demand), e.heat_demand, demand?.state === "on" ? "hot" : "", demandTitle || null)}
            ${runtimeChip}
          </div>`
              : ""
          }
        </div>
        <div class="pb-row2">
          <div class="segmented ${modeOptions.length > 5 ? "many" : ""}" style="--n:${modeOptions.length}" role="group" aria-label="${esc(
            this._t("mode")
          )}">${modes}</div>
          ${source ? this._sourceHtml(source, e.heat_source) : ""}
          ${this._scenariosHtml(house)}
          <div class="pb-actions">${this._houseActions(house).join("")}</div>
        </div>
        ${this._cutoffHtml(outdoor, cutoff, e.outdoor_cutoff, mode, season, pause)}
        ${this._vacPanelHtml(house)}
      </section>`;
  }

  /** A room of the overview: its temperature on its scale, why, and its target to set at once. */
  _roomTile(stateObj) {
    const a = stateObj.attributes;
    const id = a.room_id;
    const next = this._roomNext(a);
    const line = [a.preset ? this._presetName(a, a.preset) : "", next].filter(Boolean).join(" · ") || this._reasonText(a);
    const [down, up] = this._nudgeHtml(a, stateObj);
    const nudged = this._nudgeValue(a);
    const error = this._error[`nudge-${id}`];
    return `<section class="rt ${this._alertLevel(a)}" style="--c:${this._roomColor(a)}">
        <button class="rt-open" data-action="open-room" data-room="${esc(id)}" aria-label="${esc(
          `${this._p("open_room", { room: a.room_name })}: ${this._temp(a.current_temperature)}, ${this._t("target_tag")} ${this._temp(a.target_temperature)}`
        )}">
          <span class="rt-head"><b>${esc(a.room_name)}</b>${this._statusIcons(a)}</span>
          ${this._gauge(a, null, 240, false, stateObj)}
          <span class="rt-line"><span class="dot"></span><span title="${esc(line)}">${esc(line)}</span></span>
        </button>
        <div class="rt-set">${down}<span class="rt-t ${nudged !== null ? "nudging" : ""}">${esc(this._t("target_tag"))} <b>${this._temp(
          nudged ?? a.target_temperature
        )}</b></span>${up}</div>
        ${error ? `<p class="error" role="alert">${esc(error)}</p>` : ""}
      </section>`;
  }

  /** The other rooms, over the open one. */
  _roomNav(rooms, room) {
    return `<nav class="rnav" aria-label="${esc(this._p("other_rooms"))}">${rooms
      .map((r) => {
        const a = r.attributes;
        const on = a.room_id === room;
        return `<button class="rn ${on ? "active" : ""}" data-action="open-room" data-room="${esc(a.room_id)}" ${on ? 'aria-current="page"' : ""}>${
          a.heating ? this._icon("fire") : ""
        }${esc(a.room_name)} <small>${esc(this._temp(a.current_temperature))}</small></button>`;
      })
      .join("")}</nav>`;
  }

  /** The level temperatures of a room as chips ("Eco 18°"), the level it is on marked. */
  _levelChips(a) {
    const levels = Object.keys(a.levels || {}).filter((p) => num(a.levels[p]) !== null);
    if (!levels.length) return "";
    // With For a while shown, a tap on a level opens it with that level marked (not set yet).
    const tap = !!this._config.show_quick_override;
    return `<div class="prw-levels" role="list" aria-label="${esc(this._t("levels"))}">${levels
      .map((p) => {
        const inner = `<span class="dot"></span>${esc(this._presetName(a, p))} <b>${esc(this._levelTemp(a, p))}</b>`;
        const style = `style="--c:${PRESET_COLORS[p] || "var(--ac-accent)"}"`;
        return tap
          ? `<span role="listitem"><button type="button" class="prw-level ${a.preset === p ? "on" : ""}" ${style}
              data-action="level-quick" data-room="${esc(a.room_id)}" data-preset="${esc(p)}" title="${esc(this._t("btn_quick"))}">${inner}</button></span>`
          : `<span role="listitem" class="prw-level ${a.preset === p ? "on" : ""}" ${style}>${inner}</span>`;
      })
      .join("")}</div>`;
  }

  /** The open room on a wide screen: the room (scale, reason, next, buttons), its chart, then its day, levels and open sections. */
  _wideRoomBlocks(stateObj) {
    const a = stateObj.attributes;
    const e = a.entities || {};
    const id = a.room_id;
    const color = this._roomColor(a);
    const { head, hero, overrideMsg } = this._roomTop(stateObj);
    const sections = this._sectionParts(a, e, stateObj, true);
    const blocks = [
      {
        k: `room-${id}`,
        html: `<section class="block room open prw-left ${this._alertLevel(a)}" style="--c:${color}">${[
          this._lightHtml(a),
          head,
          hero,
          overrideMsg,
          this._noHeatHtml(a),
          this._alertsHtml(a),
          sections ? sections.buttons : "",
        ].join("")}</section>`,
      },
    ];
    if (this._config.show_timeline) {
      const failed = this._hist?.[id]?.failed ? `<p class="hint warn">${esc(this._t("chart_failed"))}</p>` : "";
      blocks.push({
        k: `chart-${id}`,
        html: `<section class="block prw-chart">${failed}${this._timelineHtml(a) || `<p class="empty">${esc(this._t("loading"))}</p>`}</section>`,
      });
    }
    const below = [this._todayHtml(a), this._levelChips(a), sections ? sections.bodies : ""].filter(Boolean).join("");
    if (below) blocks.push({ k: `below-${id}`, html: `<section class="block prw-below" style="--c:${color}">${below}</section>` });
    return blocks;
  }


  /** What redraws the panel: on the Devices tab also every device, its battery, and each minute (how long ago). */
  _watched() {
    const ids = super._watched();
    if (this._tab !== "devices") return ids;
    return [...ids, ...this._deviceIds(this._houses()), `minute:${Math.floor(Date.now() / 60000)}`];
  }

  /** Open a room on the Rooms tab; with a part of it (its schedule, its Details) shown. */
  _openRoom(room, key = null) {
    if (this._setGuard(() => this._openRoom(room, key))) return;
    if (this._tab === "settings") this._setClose();
    this._keepTab("rooms");
    this._choose(room);
    if (!key) return;
    const part = this._card?.querySelector(`[data-section="${CSS.escape(key)}"], [data-key="${CSS.escape(key)}"]`);
    part?.scrollIntoView({ block: "start", behavior: "smooth" });
  }

  /** The insights: statistics, history or devices, as the pages of one button of the menu. */
  _insightTabs(tab, alerts) {
    return `<div class="segmented" style="--n:${INSIGHTS.length}" role="group" aria-label="${esc(this._p("nav_insight"))}">${INSIGHTS.map(
      (t) => `<button class="seg ${t === tab ? "active" : ""}" aria-pressed="${t === tab}" data-action="panel-tab" data-option="${t}">${esc(this._t(`tab_${t}`))}${
        t === "history" && alerts ? ` <span class="tabcount" aria-label="${esc(`${this._t("an_title")}: ${alerts}`)}">${alerts}</span>` : ""
      }</button>`
    ).join("")}</div>`;
  }

  /** The small cards of a house on the page of the boiler: made once, then only updated. */
  _drawHeat(houses) {
    const key = houses.map((h) => h.id).join("|");
    if (key !== this._heatKey) {
      this._heatKey = key;
      this._heatCards = [];
      this._heat.replaceChildren();
      for (const house of houses) {
        for (const column of HEAT_CARDS) {
          const box = this._heat.appendChild(document.createElement("div"));
          for (const name of column) {
            const card = document.createElement(`heatbright-${name}-card`);
            const title = houses.length > 1 ? { title: `${this._p("nav_heat")} · ${house.name}` } : {};
            card.setConfig({ house: house.entities.presence, ...(name === "boiler" ? title : {}) });
            box.append(card);
            this._heatCards.push(card);
          }
        }
      }
    }
    for (const card of this._heatCards) card.hass = this._hass;
  }

  /** Draw the panel: only the blocks that changed are replaced (as in the card). */
  _render() {
    if (!this._config || !this._hass) return;
    this._ensureCard();
    const focused = this.shadowRoot.activeElement;
    const houses = this._houses();
    const rooms = houses.flatMap((h) => h.rooms);
    const tab = this._tab;
    const room = tab === "rooms" ? this._chosen(rooms) : null;
    const chosen = rooms.find((r) => r.attributes.room_id === room);
    this.toggleAttribute("room", !!chosen);
    this.setAttribute("tab", tab);
    const admin = this._setAllowed();
    // The alerts on now, counted on the insights.
    const alerts = this._activeAlerts(houses).length;
    const page = INSIGHTS.includes(tab) ? "insight" : tab;
    this._patch(
      this._tabs,
      NAV.filter(([k]) => k !== "settings" || admin).map(([k, icon]) => ({
        k,
        html: `<button class="pn ${k === page ? "active" : ""}" data-action="panel-tab" data-option="${k === "insight" ? this._insight || (alerts ? "history" : "stats") : k}" ${
          k === page ? 'aria-current="page"' : ""
        }>${this._icon(icon)}<span>${esc(this._p(`nav_${k}`))}</span>${
          k === "insight" && alerts ? `<span class="tabcount" aria-label="${esc(`${this._t("an_title")}: ${alerts}`)}">${alerts}</span>` : ""
        }</button>`,
      }))
    );
    this._tabs.setAttribute("aria-label", this._p("nav"));
    const brand = this.shadowRoot.querySelector(".brand small");
    brand.textContent = houses.length === 1 ? houses[0].name || "" : "";

    // The head: the way back, the name of the page or the room, what can be chosen for it.
    const back = this._top.querySelector(".pback");
    back.hidden = !(chosen || (tab === "settings" && this._narrow && this._setOpen()));
    back.setAttribute("aria-label", chosen ? this._p("all_rooms") : this._t("back"));
    back.title = back.getAttribute("aria-label");
    // The menu of Home Assistant: its sidebar has its own button when docked,
    // so ours only on a phone or with the sidebar always hidden.
    const sidebar = this._hass?.dockedSidebar === "always_hidden";
    this._top.querySelector(".pmenu").hidden = !back.hidden || !(this._narrow || sidebar);
    this._top.querySelector("h1").textContent = chosen ? chosen.attributes.room_name : this._p(`nav_${page}`);
    // The grouping of the rooms (when the rooms have floors or circuits).
    const modes = this._groupModes(rooms);
    const gmode = this._groupMode(rooms);
    this._gmodeNow = gmode;
    const tools =
      page === "insight"
        ? this._insightTabs(tab, alerts)
        : chosen && admin
          ? `<button class="ib" data-action="set-room" data-room="${esc(room)}" aria-label="${esc(this._p("schedule_room"))}" title="${esc(this._p("schedule_room"))}">${this._icon("tune-variant")}</button>`
          : "";
    const grouped = !chosen && ["rooms", "week", "stats", "devices"].includes(tab) && modes.length > 1;
    const groupPick = grouped
      ? `<select class="pgroup" data-action="panel-group" aria-label="${esc(this._t("gr_label"))}" title="${esc(this._t("gr_label"))}">${modes
          .map((m) => `<option value="${m}" ${m === gmode ? "selected" : ""}>${esc(this._t(`gr_${m}`))}</option>`)
          .join("")}</select>`
      : "";
    const toolBox = this._top.querySelector(".ptools");
    toolBox.style.display = "contents";
    this._patch(toolBox, [...(groupPick ? [{ k: "group", html: groupPick }] : []), ...(tools ? [{ k: "tools", html: tools }] : [])]);

    const overview = tab === "rooms" && !chosen;
    this._house.hidden = tab !== "rooms";
    this._side.hidden = !overview || !rooms.length;
    this._card.hidden = !chosen;
    this._heat.hidden = tab !== "heat";
    this._extra.hidden = !["week", ...INSIGHTS].includes(tab);
    this._pset.hidden = tab !== "settings";

    // The house (each house, with its banners); over an open room only the banners.
    const top = [];
    if (!houses.length) top.push({ k: "empty", html: `<p class="empty">${this._t("no_rooms")}</p>` });
    const reload = this._reloadBanner();
    if (reload) top.push({ k: "reload", html: reload });
    for (const house of houses) {
      const pause = this._pauseBanner(house);
      if (pause) top.push({ k: `pause-${house.id}`, html: pause });
      const guest = this._guestBanner(house);
      if (guest) top.push({ k: `guest-${house.id}`, html: guest });
      if (overview) top.push({ k: `house-${house.id}`, html: this._houseBarHtml(house, houses.length > 1) });
    }
    this._patch(this._house, top);
    if (!top.length) this._house.hidden = true;

    // The rooms: a tile each; the house names when there are several.
    const list = [];
    const order = [];
    for (const house of houses) {
      if (houses.length > 1) list.push({ k: `hname-${house.id}`, html: `<p class="hname">${esc(house.name || "")}</p>` });
      for (const g of this._roomGroups(house.rooms, gmode)) {
        if (g.name !== null) list.push({ k: `gname-${house.id}-${g.key}`, html: `<p class="hname gname">${esc(g.name)}</p>` });
        for (const r of g.rooms) {
          order.push(r);
          if (overview) list.push({ k: `row-${r.attributes.room_id}`, html: this._roomTile(r) });
        }
      }
    }
    this._patch(this._side, overview ? list : []);

    // The open room: on a wide screen its chart beside it and its day under them; on a phone as in the card.
    if (chosen) this._open[`room-${room}`] = true;
    const wide = !!chosen && !this._narrow;
    this._card.classList.toggle("wide", wide);
    this._patch(
      this._card,
      !chosen
        ? []
        : [
            ...(order.length > 1 ? [{ k: "rnav", html: this._roomNav(order, room) }] : []),
            ...(wide ? this._wideRoomBlocks(chosen) : [{ k: `room-${room}`, html: this._roomHtml(chosen) }]),
          ]
    );
    if (tab === "heat") this._drawHeat(houses);
    if (tab === "settings") this._drawSettings(houses);

    // The week, the statistics or the history
    // (the alerts on now on top); fetched only while shown.
    const extra = [];
    if (tab === "week") extra.push({ k: "week", html: this._weekHtml(houses) });
    if (tab === "stats") {
      extra.push({ k: "stats", html: this._statsHtml(houses) });
      const heat = this._heatmapHtml(houses);
      if (heat) extra.push({ k: "heatmap", html: heat });
    }
    if (tab === "devices") {
      const humidity = this._humidityTabHtml(houses);
      if (humidity) extra.push({ k: "humidity", html: humidity });
      extra.push({ k: "devices", html: this._devicesTabHtml(houses) });
    }
    if (tab === "history") {
      const history = this._historyHtml(houses);
      extra.push({ k: "alerts-now", html: this._alertsNowHtml(houses) }, { k: "history", html: history });
    }
    this._patch(this._extra, extra);

    const popup = this._chartPopup();
    this._patch(this._popHolder, popup ? [popup] : []);
    this._tipColor();
    this._chartModal();
    // Another room: it fades in (not the first one shown).
    if (room !== this._shownRoom) {
      if (this._shownRoom !== undefined && chosen) {
        this._fadeIn(this._card);
        this._card.querySelector(".rn.active")?.scrollIntoView({ block: "nearest", inline: "nearest" });
      }
      this._shownRoom = room;
    }
    // The bars of the statistics grow once a period is shown (not on every update).
    // (Drawn again while they grow, e.g. as more comes in: they go on from where they were.)
    const bars = tab === "stats" ? [...this._extra.querySelectorAll(".ps-bar")].filter((b) => !b.__grown) : [];
    const period = tab === "stats" && this._extra.querySelector(".ps-bar") ? this._statsPeriod() : null;
    if (period && period !== this._statsGrown) this._statsGrowAt = performance.now();
    if (period && bars.length) this._growBars(bars, performance.now() - this._statsGrowAt);
    this._statsGrown = period;
    this._afterDraw();
    // A button drawn again (now the chosen one) keeps the keyboard.
    if (focused && !focused.isConnected && !this.shadowRoot.activeElement && focused.dataset.action) {
      const same = ["action", "option", "room", "entity", "key"].filter((k) => focused.dataset[k]).map((k) => `[data-${k}="${CSS.escape(focused.dataset[k])}"]`);
      this.shadowRoot.querySelector(same.join(""))?.focus({ preventScroll: true });
    }
  }

  /** A tile opens its room; the title of the open room does not fold it. */
  async _onClick(ev) {
    if (this._setClick(ev)) return;
    const open = ev.target.closest?.('[data-action="open-room"]');
    if (open) {
      this._choose(open.dataset.room);
      return;
    }
    const fold = ev.target.closest?.('[data-action="fold"][data-key^="room-"]');
    if (fold && this._card?.contains(fold)) return;
    // The tabs and the choices of the statistics and the history.
    // A room opened from the week (its schedule editor, or the rooms to copy its schedule to) or from an alert.
    const go = ev.target.closest?.(
      '[data-action="week-edit"], [data-action="week-copy"], [data-action="alert-room"], [data-action="humidity-room"]'
    );
    if (go) {
      const room = go.dataset.room;
      const action = go.dataset.action;
      if (action === "week-edit") this._startEdit(room);
      if (action === "week-copy") {
        this._copyFrom = room;
        this._copyTo = new Set();
        this._copyDone = null;
      }
      const key =
        action === "week-edit" || action === "week-copy" ? `sched-${room}` : action === "humidity-room" ? `details-${room}` : null;
      if (key) this._open[key] = true;
      this._openRoom(room, key);
      return;
    }
    const own = ev.target.closest?.(
      '[data-action="panel-tab"], [data-action="stats-period"], [data-action="stats-pick"], [data-action="history-kind"], [data-action="week-day"], [data-action="heat-day"], [data-action="stats-dot"], [data-action="heat-cell"]'
    );
    if (own) {
      const option = own.dataset.option;
      const action = own.dataset.action;
      if (action === "panel-tab") {
        if (INSIGHTS.includes(option)) this._insight = option;
        this._showTab(option);
        return;
      }
      if (action === "stats-period") {
        this._statsP = option;
        this._statsPick = null; // another period: the whole range again
      } else if (action === "stats-pick") {
        // A tap on a bar chooses its period; on the chosen one (or ✕) the whole range again.
        const t = own.dataset.t ? Number(own.dataset.t) : null;
        this._statsPick = t === this._statsPick ? null : t;
      } else if (action === "week-day") this._weekDay = option;
      else if (action === "heat-day") {
        this._heatDay = option;
        this._heatCell = null;
      } else if (action === "stats-dot") {
        // A tap on a point of the outdoor line: its mean, lowest and highest (again: hidden).
        const t = Number(own.dataset.t);
        this._statsDot = t === this._statsDot ? null : t;
      } else if (action === "heat-cell") {
        // A tap on an hour of the heating by hour: its minutes (again, or ✕: hidden).
        const cell = own.dataset.cell || null;
        this._heatCell = cell === this._heatCell ? null : cell;
      }
      else this._historyKind = option;
      this._render();
      return;
    }
    return super._onClick(ev);
  }

  /** The room chosen for the history. */
  async _onChange(ev) {
    if (this._setChange(ev)) return;
    if (ev.target?.dataset?.action === "panel-group") {
      this._group = ev.target.value;
      try {
        localStorage.setItem(GROUP_STORE, this._group);
      } catch (_err) {
        // No storage: the grouping is not kept.
      }
      ev.target.blur();
      this._render();
      return;
    }
    if (ev.target?.dataset?.action === "history-room") {
      this._historyRoom = ev.target.value;
      ev.target.blur();
      this._render();
      return;
    }
    return super._onChange(ev);
  }
}

if (!customElements.get("hb-panel")) customElements.define("hb-panel", HbPanel);
