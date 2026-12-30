// The small cards: status, boiler, gas and priorities.
const { house, at } = require("./small_scenes");
const show = async (p, name, config = {}, hass = house()) => {
  await p.clock.install({ time: new Date(at(14, 30)) });
  await p.evaluate(([n, c, h]) => mountSmall(n, c, h), [name, config, { lang: "nl", ...hass }]);
};
const text = (p) => p.evaluate(() => card.shadowRoot.querySelector("ha-card").innerText.replace(/\s+/g, " "));
const click = (p, sel) => p.evaluate((s) => { const el = card.shadowRoot.querySelector(s); if (!el) throw new Error("no " + s); el.click(); }, sel);
const has = async (p, ...parts) => { const t = await text(p); for (const x of parts) ok(t.includes(x), `"${x}" not in: ${t}`); };
const services = (p) => p.evaluate(() => calls.service);
const fill = (p, sel, value) => p.evaluate(([s, v]) => { const el = card.shadowRoot.querySelector(s); if (el.type === "checkbox") el.checked = v; else el.value = v; el.dispatchEvent(new Event("change", { bubbles: true })); }, [sel, value]);

test("status: the boiler, outside and the coldest room first", async (p) => {
  await show(p, "status");
  await has(p, "Ketel: verwarmt", "2 ruimtes onder hun doel", "3.4°", "Bureau <b>x</b>");
  eq(await p.evaluate(() => [...card.shadowRoot.querySelectorAll(".r .n")].map((e) => e.textContent)), ["Bureau <b>x</b>", "Leefruimte", "Slaapkamer", "Badkamer"]);
  // A cold room that does not ask for heat has no tick.
  eq(await p.evaluate(() => card.shadowRoot.querySelector(".r ha-icon").getAttribute("icon")), "mdi:thermometer-low");
});
test("status: at most max_rooms, and a tap opens the room", async (p) => {
  await show(p, "status", { max_rooms: 2 });
  await has(p, "en nog 2");
  await p.evaluate(() => card.addEventListener("hass-more-info", (e) => (window.opened = e.detail.entityId)));
  await click(p, ".r:nth-child(2)");
  eq(await p.evaluate(() => window.opened), "sensor.leefruimte_decision");
});
test("status: without a boiler or readings nothing breaks", async (p) => {
  const h = house({ bare: true }); h.rooms[0].current = null; h.noOutdoor = true;
  await show(p, "status", {}, h);
  await has(p, "Leefruimte –");
});
test("boiler: running, who asks, starts and hours", async (p) => {
  await show(p, "boiler");
  await has(p, "Verwarmt", "Starts vandaag 8", "Badkamer, Leefruimte, Slaapkamer", "Starts per dag, 7 dagen");
  eq(await p.evaluate(() => card.shadowRoot.querySelectorAll(".col").length), 14);
});
test("boiler: waiting says why and until when", async (p) => {
  await show(p, "boiler", {}, house({ source: { on: false, waiting: "bundle", until: at(15, 10) } }));
  await has(p, "Wacht tot uiterlijk 15:10", "Wacht op meer warmtevraag");
});
test("boiler: unavailable is not shown as off", async (p) => {
  await show(p, "boiler", {}, house({ source: { on: null } }));
  await has(p, "Niet beschikbaar");
});
test("boiler: no boiler, and no day yet", async (p) => {
  await show(p, "boiler", {}, house({ bare: true }));
  await has(p, "geen ketel ingesteld");
  await show(p, "boiler", {}, house({ days: [] })).catch(() => {});
  await p.evaluate(([h]) => mountSmall("boiler", {}, h), [{ lang: "nl", ...house({ days: [] }) }]);
  await has(p, "eerste dag wordt nog gemeten");
});
test("boiler: the switch of the smart starts", async (p) => {
  await show(p, "boiler");
  await click(p, '[data-action="smart"]');
  eq((await services(p)).at(-1), { domain: "switch", service: "toggle", data: { entity_id: "switch.home_smart_boiler" } });
});
test("boiler: a day without a start has no bar; the scale is whole numbers", async (p) => {
  await show(p, "boiler", { days: 3 }, house({ days: [{ date: "2026-12-29", starts: 0, burn_hours: 0 }, { date: "2026-12-30", starts: 1, burn_hours: 0.5 }] }));
  eq(await p.evaluate(() => [card.shadowRoot.querySelectorAll(".stackbar i").length, [...card.shadowRoot.querySelectorAll(".g span")].map((e) => e.textContent)]), [1, ["0", "1"]]);
});
test("gas: today, the split, the comparison and the price", async (p) => {
  await show(p, "gas", { price: 0.8 });
  await has(p, "10,51 m³", "Warm water en koken", "Per graaddag: 5% minder", "€");
});
test("gas: more gas with the smart starts is said as it is; nothing to compare yet", async (p) => {
  await show(p, "gas", {}, house({ dd: { smart_on: 0.8, smart_off: 0.76 } }));
  await has(p, "5% meer");
  await p.evaluate(([h]) => mountSmall("gas", {}, h), [{ lang: "nl", ...house({ dd: { smart_off: null } }) }]);
  await has(p, "De vergelijking verschijnt na");
});
test("gas: no gas meter", async (p) => {
  await show(p, "gas", {}, house({ bare: true }));
  await has(p, "geen gasmeter ingesteld");
});
test("gas: the tooltip on focus, the table stays open after an update", async (p) => {
  await show(p, "gas");
  await p.evaluate(() => card.shadowRoot.querySelector(".col:last-child").focus());
  ok((await p.evaluate(() => card.shadowRoot.querySelector(".tip").innerText)).includes("10,51"));
  await p.evaluate(() => (card.shadowRoot.querySelector("details").open = true));
  await p.evaluate(([h]) => (card.hass = makeHass({ ...h, tick: 5 })), [{ lang: "nl", ...house() }]);
  ok(await p.evaluate(() => card.shadowRoot.querySelector("details").open));
});
test("priority: grouped now, who goes first, who yields and who waits", async (p) => {
  await show(p, "priority");
  await has(p, "Hoog Leefruimte krijgt voorrang · laag vanaf 22:00", "laat de warmte aan een andere ruimte", "Laag Slaapkamer wacht op een andere ruimte · hoog vanaf 22:00");
  eq(await p.evaluate(() => [...card.shadowRoot.querySelectorAll(".strip")].map((e) => e.children.length)), [3, 1, 1, 3]);
});
test("priority: a choice by hand", async (p) => {
  await show(p, "priority");
  await click(p, '[data-room="r2"]'); await click(p, '[data-action="choose"][data-value="high"]');
  eq((await services(p)).at(-1), { domain: "select", service: "select_option", data: { entity_id: "select.slaapkamer_priority", option: "high" } });
});
test("priority: a night room in two taps, then a different weekend", async (p) => {
  await show(p, "priority");
  await click(p, '[data-room="r3"]'); await click(p, '[data-value="tpl_night"]');
  await fill(p, '[data-field="split"]', true);
  await fill(p, '[data-day="weekend"][data-i="0"][data-field="time"]', "09:30");
  await click(p, '[data-action="add"][data-day="workday"]');
  await click(p, '[data-action="save"]');
  eq((await services(p)).at(-1).data, { room: "r3", priority: "normal", schedule: "workday: 01:00 normal, 07:00 normal, 22:00 high\nweekend: 09:30 normal, 22:00 high" });
  await p.waitForFunction(() => !card.shadowRoot.querySelector(".edit"));
});
test("priority: no schedule, with a fixed priority", async (p) => {
  await show(p, "priority");
  await click(p, '[data-room="r1"]'); await click(p, '[data-value="tpl_none"]'); await click(p, '[data-action="base"][data-value="low"]'); await click(p, '[data-action="save"]');
  eq((await services(p)).at(-1).data, { room: "r1", priority: "low", schedule: "" });
});
test("priority: times per weekday are kept as text", async (p) => {
  await show(p, "priority");
  await click(p, '[data-room="r4"]');
  eq(await p.evaluate(() => card.shadowRoot.querySelector("textarea").value), "mon: 07:00 low, 22:00 high\n07:00 high, 22:00 low");
});
test("priority: equal times are refused; a failed save says so and keeps the draft", async (p) => {
  await show(p, "priority", {}, { ...house(), serviceFails: true });
  await click(p, '[data-room="r1"]');
  await fill(p, '[data-i="0"][data-field="time"]', "22:00"); await click(p, '[data-action="save"]');
  await has(p, "Twee tijdstippen zijn gelijk");
  eq((await services(p)).length, 0);
  await fill(p, '[data-i="0"][data-field="time"]', "08:00"); await click(p, '[data-action="save"]');
  await p.waitForFunction(() => card.shadowRoot.querySelector(".error"));
  await has(p, "boom");
  eq(await p.evaluate(() => card.shadowRoot.querySelector('[data-i="0"][data-field="time"]').value), "08:00");
});
test("every small card: listed, with a form, every text in Dutch, no sideways scrolling on a phone", async (p) => {
  for (const n of ["status", "boiler", "gas", "priority"]) {
    await (n === "status" ? show(p, n) : p.evaluate(([x, h]) => mountSmall(x, {}, h), [n, { lang: "nl", ...house() }]));
    const r = await p.evaluate((x) => {
      const c = card.shadowRoot.querySelector("ha-card"); c.style.display = "flex";
      const form = customElements.get(`heatbright-${x}-card`).getConfigForm();
      return { listed: customCards.filter((k) => k.type === `heatbright-${x}-card`).length, labels: form.schema.flatMap((f) => f.schema || [f]).every((f) => f.selector && !form.computeLabel(f).startsWith("ed_")), wide: c.scrollWidth > c.clientWidth + 1 };
    }, n);
    eq(r, { listed: 1, labels: true, wide: false }, n);
  }
  eq(await p.evaluate(() => Object.keys(CARD_TEXT.en).filter((k) => !CARD_TEXT.nl[k])), []);
}, { viewport: { width: 330, height: 800 }, touch: true });
test("no HeatBright house", async (p) => {
  await p.evaluate(() => { mountSmall("gas", {}, {}); const h = makeHass({ lang: "nl" }); h.states = {}; card.hass = h; });
  await has(p, "Geen HeatBright-huis gevonden");
});
test("status: the order, the cold limit and the parts are chosen", async (p) => {
  await show(p, "status", { sort: "priority", cold_from: 1, show_boiler: false, show_presence: false, show_title: false });
  eq(await p.evaluate(() => [...card.shadowRoot.querySelectorAll(".r .n")].map((e) => e.textContent)), ["Leefruimte", "Bureau <b>x</b>", "Badkamer", "Slaapkamer"]);
  const t = await text(p);
  ok(t.includes("Buiten") && !t.includes("Ketel") && !t.includes("Aanwezigheid") && !t.includes("Verwarming"), t);
  await p.evaluate(([h]) => mountSmall("status", { cold_from: 1, sort: "name" }, h), [{ lang: "nl", ...house() }]);
  await has(p, "1 ruimte onder haar doel");
});
test("boiler: burning hours in the chart; without the other parts", async (p) => {
  await show(p, "boiler", { chart: "hours", show_switch: false, show_values: false, show_table: false, show_rooms: false });
  await has(p, "Branduren per dag");
  const t = await text(p);
  ok(!/Slimme starts|Starts vandaag|Vragen warmte|tabel/.test(t), t);
});
test("gas: only the chart, without hot water", async (p) => {
  await show(p, "gas", { show_other: false, show_values: false, show_compare: false, show_table: false });
  ok(!/Warm water|vandaag|graaddag|tabel/.test(await text(p)), await text(p));
  eq(await p.evaluate(() => card.shadowRoot.querySelectorAll(".c-other").length), 0);
});
test("priority: own times for a night room", async (p) => {
  await show(p, "priority", { day_start: "06:30:00", night_start: "20:15", rest_level: "low" });
  await click(p, '[data-room="r3"]'); await click(p, '[data-value="tpl_night"]'); await click(p, '[data-action="save"]');
  eq((await services(p)).at(-1).data.schedule, "06:30 low, 20:15 high");
});
test("priority: only to look at", async (p) => {
  await show(p, "priority", { editable: false, show_day: false, show_temperature: false });
  eq(await p.evaluate(() => [card.shadowRoot.querySelectorAll("button, .strip").length, card.shadowRoot.querySelectorAll('[role="link"]').length]), [0, 4]);
  ok(!(await text(p)).includes("20.1"));
});
