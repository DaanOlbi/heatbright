// The settings on the panel: the forms of the integration (flows.json: as Home Assistant answers them) in its own look.
const { flows, answer } = require("./flows");
const ROOMS = [{ id: "r1", name: "Bedroom" }, { id: "r2", name: "Office" }];
const open = async (p, { opts = {}, hass = {}, narrow = false } = {}) => {
  await p.evaluate(`(${answer})(${JSON.stringify(flows)}, ${JSON.stringify(opts)})`);
  await p.evaluate(([h, n]) => {
    if (!window.plainHass) { window.plainHass = window.makeHass; window.makeHass = (o) => answerFlows(plainHass(o)); }
    history.replaceState(null, "", "#settings");
    mountPanel(h, { narrow: n });
  }, [{ rooms: ROOMS, extra: [["switch.boiler", "off", { friendly_name: "Boiler relay" }], ["switch.pump", "off", { friendly_name: "Floor pump" }], ["light.hall", "on", { friendly_name: "Hall" }]], ...hass }, narrow]);
  await p.waitForTimeout(150);
};
const q = (p, fn, arg) => p.evaluate(([f, a]) => new Function("sr", "a", `return (${f})(sr, a)`)(panel.shadowRoot, a), [fn.toString(), arg]);
const press = async (p, sel) => {
  await q(p, (sr, s) => { const el = sr.querySelector(s); if (!el) throw new Error("no " + s); el.click(); }, sel);
  await p.waitForTimeout(60);
};
const sent = (p) => p.evaluate(() => window.sent.filter((s) => s.method === "POST" && s.path.split("/flow/")[1] && !s.data.next_step_id).map((s) => s.data));
const title = (p) => q(p, (sr) => sr.querySelector(".spane h2")?.innerText);
const shownAs = (steps) => steps.map((form) => Object.fromEntries(form.data_schema.map((f) => {
  const kind = Object.keys(f.selector)[0];
  const v = f.description?.suggested_value ?? f.default ?? (kind === "boolean" ? false : f.selector[kind].multiple ? [] : null);
  return [f.name, v, kind, f.required];
}).filter(([, v, kind, required]) => v !== null && !(v === "" && !(required && kind === "text")))));

test("settings: the house, its rooms and scenarios on the side; the parts of the house, each with a name", async (p) => {
  await open(p, { opts: { scenarios: [{ subentry_id: "s1", subentry_type: "scenario", title: "Film" }] } });
  const r = await q(p, (sr) => ({
    tree: [...sr.querySelectorAll(".sti")].map((b) => b.innerText),
    parts: [...sr.querySelectorAll(".spart")].map((b) => [b.dataset.part, b.innerText]),
    old: sr.querySelectorAll("ha-form, ha-selector").length,
  }));
  eq(r.tree, ["Home", "Bedroom", "Office", "Add a room", "Film", "Add a scenario", "About"], "the side");
  eq(r.parts.map(([k]) => k).sort(), [...flows.house_menu.menu_options].sort(), "every part");
  ok(r.parts.every(([k, t]) => t && t !== k), "with its name: " + JSON.stringify(r.parts));
  eq(r.old, 0, "no form of Home Assistant");
});

test("settings: every form of the house and of a room, saved as it opens, sends what it showed", async (p) => {
  await open(p);
  for (const kind of ["house", "room"]) {
    for (const [part, steps] of Object.entries(flows[kind])) {
      if (kind === "room") await press(p, '.sti[data-kind="room"][data-id="r1"]');
      await p.evaluate(() => { window.sent.length = 0; });
      await press(p, `[data-part="${part}"]`);
      for (const step of steps) {
        const names = await q(p, (sr) => [...sr.querySelectorAll(".sf .sl")].map((l) => l.innerText));
        eq(names.length, step.data_schema.length, `${part}/${step.step_id}: every field`);
        ok(names.every((n, i) => n && n !== step.data_schema[i].name), `${part}: names: ${names}`);
        await press(p, '[data-set="save"]');
      }
      eq(await sent(p), shownAs(steps), `${kind} ${part}`);
      eq(await q(p, (sr) => sr.querySelector(".sok")?.innerText.trim() || ""), "Saved", `${part}: said`);
    }
  }
});

test("settings: a switch, a choice, a number, a time, a colour and texts, changed and sent", async (p) => {
  await open(p);
  await press(p, '[data-part="display"]');
  await press(p, '[data-field="look"][data-value="home_assistant"]');
  await press(p, '[data-set="toggle"]');
  await q(p, (sr) => { const c = sr.querySelector('input[type="color"]'); c.value = "#143c8c"; c.dispatchEvent(new Event("input", { bubbles: true })); });
  const off = await q(p, (sr) => { const b = sr.querySelector('[role="checkbox"][aria-checked="true"]'); const r = [b.dataset.field, b.dataset.value]; b.click(); return r; });
  const flipped = await q(p, (sr) => sr.querySelector('[data-set="toggle"]').dataset.field);
  const was = shownAs(flows.house.display)[0];
  await press(p, '[data-set="save"]');
  const got = (await sent(p))[0];
  eq([got.look, got.look_accent, got[flipped]], ["home_assistant", [20, 60, 140], !was[flipped]], "sent");
  eq(got[off[0]], was[off[0]].filter((v) => v !== off[1]), "one less of the list");

  await press(p, '.sti[data-kind="room"][data-id="r1"]');
  await press(p, '[data-part="edit_levels"]');
  await p.evaluate(() => { window.sent.length = 0; });
  const before = shownAs(flows.room.edit_levels)[0];
  const f = flows.room.edit_levels[0].data_schema.find((x) => x.selector.number);
  await press(p, `[data-set="step"][data-dir="1"][data-name="${f.name}"]`);
  await press(p, '[data-set="save"]');
  eq((await sent(p))[0], { ...before, [f.name]: before[f.name] + f.selector.number.step }, "a step up, nothing else changed");
});

test("settings: an entity is found by its name, taken and taken away; only the kinds that fit", async (p) => {
  await open(p);
  await press(p, '[data-part="boiler"]');
  const field = await q(p, (sr) => sr.querySelector(".sent button").dataset.field);
  eq(await q(p, (sr) => sr.querySelector(".sent span").innerText.split("\n")), ["Boiler relay", "switch.boiler"], "its name and its id");
  await press(p, `.sent [data-set="drop"][data-field="${field}"]`);
  await q(p, (sr, f) => sr.querySelector(`[data-find="${f}"]`).focus(), field);
  const names = () => q(p, (sr) => [...sr.querySelectorAll(".sres")].map((b) => b.childNodes[0].textContent));
  ok(!(await names()).includes("Hall") && (await names()).includes("Floor pump"), "a light is not a heat source: " + (await names()));
  await p.keyboard.type("floor pu");
  eq(await names(), ["Floor pump"], "found");
  await p.keyboard.press("ArrowDown"); await p.keyboard.press("Enter"); await p.waitForTimeout(80);
  await press(p, '[data-set="save"]');
  eq((await sent(p))[0][field], "switch.pump", "sent");
});

test("settings: what is refused is told at its field, and what was typed stays", async (p) => {
  await open(p, { opts: { refuse: { look: "required" } } });
  await press(p, '[data-part="display"]');
  await press(p, '[data-field="look_mode"][data-value="dark"]');
  await press(p, '[data-set="save"]');
  const r = await q(p, (sr) => ({ bad: [...sr.querySelectorAll(".sf.bad")].map((x) => x.dataset.row), told: sr.querySelector(".sf.bad .se").innerText, kept: sr.querySelector('[data-field="look_mode"][aria-pressed="true"]').dataset.value, all: !!sr.querySelector(".send .sbad") }));
  eq([r.bad, r.kept, r.all], [["look"], "dark", true], "the field");
  ok(r.told.length > 3, r.told);
});

test("settings: a number outside its limits is not sent", async (p) => {
  await open(p);
  await press(p, '.sti[data-kind="room"][data-id="r1"]');
  await press(p, '[data-part="edit_levels"]');
  await q(p, (sr) => { const i = sr.querySelector('.snum input'); i.value = "99"; i.dispatchEvent(new Event("input", { bubbles: true })); });
  await press(p, '[data-set="save"]');
  eq([(await sent(p)).length, await q(p, (sr) => sr.querySelectorAll(".sf.bad").length)], [0, 1], "told, not sent");
});

test("settings: a change is not lost by a press elsewhere: asked first; an update of the house keeps what is typed", async (p) => {
  await open(p);
  await press(p, '[data-part="display"]');
  await press(p, '[data-field="look_mode"][data-value="dark"]');
  await p.evaluate(() => { panel.hass = makeHass({ rooms: [{ id: "r1", name: "Bedroom", current: 20.7 }, { id: "r2", name: "Office" }] }); });
  await p.waitForTimeout(60);
  eq(await q(p, (sr) => sr.querySelector('[data-field="look_mode"][aria-pressed="true"]').dataset.value), "dark", "kept over an update");
  await press(p, '.pnav [data-option="rooms"]');
  eq(await q(p, (sr) => [sr.host.getAttribute("tab"), !!sr.querySelector(".sask")]), ["settings", true], "asked");
  await press(p, '[data-set="no"]');
  eq(await q(p, (sr) => sr.querySelector('[data-field="look_mode"][aria-pressed="true"]').dataset.value), "dark", "stays");
  await press(p, '.pnav [data-option="rooms"]');
  await press(p, '[data-set="yes"]');
  eq(await q(p, (sr) => sr.host.getAttribute("tab")), "rooms", "left");
  eq(await p.evaluate(() => Object.keys(window.flowsOpen).length), 0, "no form left open at Home Assistant");
  await p.evaluate(() => localStorage.removeItem("hb-panel-tab"));
});

test("settings: a room is deleted only after a yes; a new room starts its form", async (p) => {
  await open(p);
  await press(p, '.sti[data-kind="room"][data-id="r2"]');
  await press(p, '[data-set="delete"]');
  const gone = () => p.evaluate(() => window.sent.filter((s) => s.type === "config_entries/subentries/delete"));
  eq((await gone()).length, 0, "asked first");
  ok((await q(p, (sr) => sr.querySelector(".sask").innerText)).includes("Office"), "by its name");
  await press(p, '[data-set="yes"]'); await p.waitForTimeout(100);
  eq((await gone()).map((s) => s.subentry_id), ["r2"], "deleted");
  await press(p, '.sti.add[data-kind="room"]');
  eq(await q(p, (sr) => sr.querySelectorAll(".sf").length), flows.new_room.data_schema.length, "the first form of a new room");
  // A scenario: its rooms, then their profiles.
  await press(p, '.sti.add[data-kind="scenario"]');
  await q(p, (sr) => { const i = sr.querySelector('.sf input[type="text"]'); i.value = "Film"; i.dispatchEvent(new Event("input", { bubbles: true })); });
  await press(p, '.sopt[role="checkbox"]');
  await press(p, '[data-set="save"]');
  eq(await q(p, (sr) => sr.querySelector(".sf .sl").innerText), "Living", "the profiles of the chosen room");
});

test("settings: from the page of a room to its settings", async (p) => {
  await open(p);
  await p.evaluate(() => { location.hash = "#r2"; }); await p.waitForTimeout(150);
  await press(p, '[data-action="set-room"]'); await p.waitForTimeout(80);
  eq([await title(p), await q(p, (sr) => sr.querySelector(".sti.active").innerText)], ["Office", "Office"], "its parts");
  await p.evaluate(() => localStorage.removeItem("hb-panel-tab"));
});

test("settings: only for an administrator", async (p) => {
  await open(p);
  await p.evaluate(() => { const h = { ...panel._hass, user: { is_admin: false } }; const make = window.makeHass; window.makeHass = () => h; mountPanel({}); window.makeHass = make; }); await p.waitForTimeout(60);
  eq(await q(p, (sr) => [!!sr.querySelector('.pnav [data-option="settings"]'), sr.querySelectorAll(".spart, .sti").length]), [false, 0], "no button, nothing to change");
});

test("settings on a phone: the list, the parts, the form, and back again; no sideways scroll", async (p) => {
  await open(p, { narrow: true });
  const now = () => q(p, (sr) => [".stree", ".spane"].map((s) => { const e = sr.querySelector(s); return !!e && e.getClientRects().length > 0; }));
  eq(await now(), [true, false], "the list");
  await press(p, '.sti[data-kind="room"][data-id="r1"]');
  eq(await now(), [false, true], "the parts");
  for (const part of Object.keys(flows.room)) {
    await press(p, `[data-part="${part}"]`);
    const over = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    ok(over <= 0, `${part}: no sideways scroll: ${over}`);
    await press(p, ".pback");
  }
  await press(p, ".pback");
  eq(await now(), [true, false], "the list again");
  await p.evaluate(() => localStorage.removeItem("hb-panel-tab"));
}, { viewport: { width: 360, height: 740 }, touch: true });

test("about: what HeatBright is built on, with its licence", async (p) => {
  await open(p);
  await press(p, '.sti[data-kind="about"]');
  const t = await q(p, (sr) => sr.querySelector(".spane").innerText);
  ok(/Smart Heating Control/.test(t) && /sandreialexandru/.test(t) && /MIT/.test(t) && /Inter/.test(t), t);
});
