// The fields of the settings: every kind of field Home Assistant asks for, drawn in the look of the panel.
// ``f``: { name, required, selector: { <kind>: {…} } }; ``v``: its value; ``x``: the texts and lists it needs.

import { esc, num } from "../core/format.js";

const list = (v) => (Array.isArray(v) ? v : v === null || v === undefined || v === "" ? [] : [v]);
const icon = (name) => `<ha-icon icon="mdi:${name}" aria-hidden="true"></ha-icon>`;

/** The kind of a field and its settings. */
export const kindOf = (f) => {
  const [kind, config] = Object.entries(f.selector || {})[0] || [f.type === "boolean" ? "boolean" : "text", {}];
  return { kind, config: config || {} };
};

/** The value a form opens with: what is set, else the usual value. */
export const firstValue = (f) => {
  const v = f.description?.suggested_value ?? f.default;
  if (v !== undefined && v !== null) return Array.isArray(v) ? [...v] : v;
  const { kind, config } = kindOf(f);
  if (kind === "boolean") return false;
  return config.multiple ? [] : null;
};

const options = (f, x) => {
  const { config } = kindOf(f);
  return (config.options || []).map((o) =>
    typeof o === "object" ? { value: String(o.value), label: o.label ?? o.value } : { value: String(o), label: x.option(config.translation_key, o) }
  );
};

/** The entities a field may take, by name; ``find``: words that all must be in the name or the id. */
export const matches = (f, hass, chosen, find = "") => {
  const { config } = kindOf(f);
  // The kinds are in the settings of the field, or in filters of it (any of them).
  const filters = list(config.filter).length ? list(config.filter) : [config];
  const fits = (id, s) =>
    filters.some(
      (q) =>
        (!list(q.domain).length || list(q.domain).includes(id.split(".")[0])) &&
        (!list(q.device_class).length || list(q.device_class).includes(s.attributes?.device_class))
    );
  const words = find.toLocaleLowerCase().split(/\s+/).filter(Boolean);
  return Object.entries(hass.states)
    .filter(([id, s]) => !chosen.includes(id) && fits(id, s))
    .map(([id, s]) => ({ id, name: String(s.attributes?.friendly_name || id) }))
    .filter(({ id, name }) => words.every((w) => `${name} ${id}`.toLocaleLowerCase().includes(w)))
    .sort((a, b) => a.name.localeCompare(b.name));
};

const hex = (rgb) => `#${list(rgb).map((c) => Math.round(Number(c) || 0).toString(16).padStart(2, "0")).join("").padEnd(6, "0")}`;
export const rgbOf = (value) => [1, 3, 5].map((i) => parseInt(value.slice(i, i + 2), 16));

/** What a field looks like; its label is drawn by the form. ``wide``: takes the whole width. */
export const control = (f, v, x) => {
  const { kind, config } = kindOf(f);
  const at = `data-field="${esc(f.name)}" data-f="${esc(f.name)}" aria-labelledby="l-${x.index}"${x.help ? ` aria-describedby="h-${x.index}"` : ""}${x.bad ? ' aria-invalid="true"' : ""}`;
  if (kind === "boolean") {
    return { html: `<button type="button" class="sswitch" role="switch" aria-checked="${!!v}" data-set="toggle" ${at}><span>${esc(x.p(v ? "on" : "off"))}</span><i></i></button>` };
  }
  if (kind === "number") {
    const step = config.step === "any" || config.step === undefined ? "any" : config.step;
    const press = (dir, name) =>
      `<button type="button" data-set="step" data-dir="${dir}" data-name="${esc(f.name)}" tabindex="-1" aria-hidden="true">${icon(name)}</button>`;
    return {
      html: `<span class="snum">${press(-1, "minus")}<input type="number" inputmode="decimal" ${config.min !== undefined ? `min="${esc(config.min)}"` : ""} ${
        config.max !== undefined ? `max="${esc(config.max)}"` : ""
      } step="${esc(step)}" value="${esc(v ?? "")}" ${at}><em>${esc(config.unit_of_measurement || "")}</em>${press(1, "plus")}</span>`,
    };
  }
  if (kind === "select") {
    const all = options(f, x);
    if (config.multiple) {
      const on = list(v).map(String);
      return {
        wide: all.length > 3,
        html: `<span class="spick" role="group" aria-labelledby="l-${x.index}">${all
          .map(
            (o) => `<button type="button" class="sopt" role="checkbox" aria-checked="${on.includes(o.value)}" data-set="tick" data-field="${esc(f.name)}" data-value="${esc(o.value)}"
              data-f="${esc(`${f.name}-${o.value}`)}">${icon(on.includes(o.value) ? "check" : "plus")}${esc(o.label)}</button>`
          )
          .join("")}</span>`,
      };
    }
    if (config.custom_value) {
      return { html: `<input type="text" list="d-${x.index}" value="${esc(v ?? "")}" ${at}><datalist id="d-${x.index}">${all.map((o) => `<option value="${esc(o.value)}">${esc(o.label)}</option>`).join("")}</datalist>` };
    }
    // A few choices: seen at once, chosen with one tap.
    if (all.length <= 4 && f.required) {
      return {
        wide: all.reduce((n, o) => n + String(o.label).length, 0) > 38,
        html: `<span class="spick" role="group" aria-labelledby="l-${x.index}">${all
          .map((o) => `<button type="button" class="sopt" aria-pressed="${String(v) === o.value}" data-set="pick" data-field="${esc(f.name)}" data-value="${esc(o.value)}" data-f="${esc(`${f.name}-${o.value}`)}">${esc(o.label)}</button>`)
          .join("")}</span>`,
      };
    }
    return {
      html: `<select ${at}>${f.required ? "" : `<option value="">${esc(x.p("none"))}</option>`}${f.required && (v === null || v === undefined) ? `<option value="" selected disabled>${esc(x.p("choose"))}</option>` : ""}${all
        .map((o) => `<option value="${esc(o.value)}" ${String(v) === o.value ? "selected" : ""}>${esc(o.label)}</option>`)
        .join("")}</select>`,
    };
  }
  if (kind === "area") {
    const areas = Object.values(x.hass.areas || {}).sort((a, b) => String(a.name).localeCompare(String(b.name)));
    // An area that is not known here (yet) is kept.
    if (v && !areas.some((a) => a.area_id === v)) areas.unshift({ area_id: v, name: v });
    return { html: `<select ${at}><option value="">${esc(x.p("none"))}</option>${areas.map((a) => `<option value="${esc(a.area_id)}" ${a.area_id === v ? "selected" : ""}>${esc(a.name)}</option>`).join("")}</select>` };
  }
  if (kind === "entity") {
    const chosen = list(v);
    const name = (id) => x.hass.states[id]?.attributes?.friendly_name || id;
    const rows = chosen
      .map(
        (id) => `<span class="sent"><span>${esc(name(id))}<small>${esc(id)}</small></span><button type="button" data-set="drop" data-field="${esc(f.name)}" data-value="${esc(id)}"
          aria-label="${esc(x.p("remove", { name: name(id) }))}" title="${esc(x.p("remove", { name: name(id) }))}">${icon("close")}</button></span>`
      )
      .join("");
    const more = config.multiple || !chosen.length;
    return {
      html: `<span class="sents">${rows}${
        more
          ? `<span class="sfind"><input type="search" autocomplete="off" role="combobox" aria-expanded="false" data-find="${esc(f.name)}" data-f="${esc(f.name)}" aria-labelledby="l-${x.index}"
              placeholder="${esc(x.p("search_entity"))}"><span class="sfound"></span></span>`
          : ""
      }</span>`,
    };
  }
  if (kind === "time") return { html: `<input type="time" value="${esc(String(v ?? "").slice(0, 5))}" ${at}>` };
  if (kind === "color_rgb") return { html: `<input type="color" value="${esc(hex(v))}" ${at}>` };
  if (kind === "media") {
    return { wide: true, html: `<input type="text" placeholder="media-source://media_source/local/…" value="${esc(v?.media_content_id ?? "")}" ${at}><small class="sh">${esc(x.p("media"))}</small>` };
  }
  if (kind === "text" && config.multiline) return { wide: true, html: `<textarea spellcheck="false" rows="${Math.min(14, Math.max(4, String(v ?? "").split("\n").length + 1))}" ${at}>${esc(v ?? "")}</textarea>` };
  return { html: `<input type="text" value="${esc(v ?? "")}" ${at}>` };
};

/** The found entities under the search of a field. */
export const found = (f, hass, chosen, find, p) => {
  const all = matches(f, hass, chosen, find);
  if (!all.length) return `<div class="sreslist"><p>${esc(p("no_match"))}</p></div>`;
  return `<div class="sreslist" role="listbox">${all
    .slice(0, 60)
    .map((e) => `<button type="button" class="sres" role="option" data-set="take" data-field="${esc(f.name)}" data-value="${esc(e.id)}">${esc(e.name)}<small>${esc(e.id)}</small></button>`)
    .join("")}</div>`;
};

/** What is typed in a field, as its value. */
export const typed = (f, el) => {
  const { kind } = kindOf(f);
  const raw = el.value;
  if (kind === "number") return raw === "" ? null : num(raw);
  if (kind === "color_rgb") return rgbOf(raw);
  if (kind === "media") {
    const id = raw.trim();
    const ext = id.split(".").pop().toLowerCase();
    return id ? { media_content_id: id, media_content_type: `image/${{ jpg: "jpeg" }[ext] || ext}` } : null;
  }
  if (kind === "time") return raw ? (raw.length === 5 ? `${raw}:00` : raw) : null;
  return raw === "" && kind !== "text" ? null : raw;
};

/** What is wrong with a value before it is sent: the key of a text and its numbers, or null. */
export const wrong = (f, v) => {
  const { kind, config } = kindOf(f);
  const empty = v === null || v === undefined || v === "";
  if (empty) return f.required && !(kind === "text" && f.default === "") && kind !== "boolean" ? ["required"] : null;
  if (kind === "number") {
    if (config.min !== undefined && v < config.min) return ["too_low", { min: config.min }];
    if (config.max !== undefined && v > config.max) return ["too_high", { max: config.max }];
  }
  return null;
};

/** What is sent: a field left empty is not (it is then cleared). */
export const answer = (schema, values) => {
  const out = {};
  for (const f of schema) {
    const v = values[f.name];
    const { kind } = kindOf(f);
    if (v === null || v === undefined || (v === "" && !(f.required && kind === "text"))) continue;
    out[f.name] = v;
  }
  return out;
};
