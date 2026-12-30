// A house for the tests of the small cards (what sensor.py, switch.py and binary_sensor.py give).
const day = (i) => new Date(Date.UTC(2026, 11, 30 - i)).toISOString().slice(0, 10);
const DAYS = Array.from({ length: 16 }, (_, k) => {
  const i = 15 - k;
  const smart = i < 8 ? 1 : 0;
  const dd = 12 + 4 * Math.sin(k);
  return { date: day(i), gas_m3: +(dd * (smart ? 0.72 : 0.76)).toFixed(3), other_m3: +(0.5 + (k % 3) * 0.3).toFixed(3), starts: (smart ? 8 : 13) + (k % 3), burn_hours: +(dd * 0.45).toFixed(2), degree_days: +dd.toFixed(2), smart };
}).filter((d) => d.date !== day(5));
const HE = { smart_boiler: "switch.home_smart_boiler", boiler_starts: "sensor.home_boiler_starts", gas_heating: "sensor.home_gas_heating", gas_per_degree_day: "sensor.home_gas_per_degree_day" };
const NIGHT = [{ time: "07:00", priority: "low" }, { time: "22:00", priority: "high" }];
const DAY = [{ time: "07:00", priority: "high" }, { time: "22:00", priority: "low" }];
const at = (h, m = 0) => new Date(Date.UTC(2026, 11, 30, h - 2, m)).toISOString();
const prio = (id, now, schedule, today, extra = {}) => ({ entities: undefined, priority: now, priority_choice: "auto", priority_base: "normal", priority_schedule: schedule, priority_today: today, priority_next: Object.keys(schedule).length ? at(22) : null, priority_yields: false, ...extra });

const house = (o = {}) => ({
  now: Date.parse(at(14, 30)),
  houseEntities: o.bare ? {} : HE,
  houseName: "Thuis", outdoor: 3.4,
  houseDemandAttrs: o.bare ? {} : { heat_source: { entity_id: "switch.ketel", on: true, since: at(13, 50), waiting: null, until: null, ...(o.source || {}) } },
  rooms: [
    { id: "r1", name: "Leefruimte", current: 20.1, target: 21, heating: true, demand: true, attrs: prio("r1", "high", { all: DAY }, [{ time: "00:00", priority: "low" }, ...DAY]) },
    { id: "r2", name: "Slaapkamer", current: 17.6, target: 18, heating: false, demand: true, attrs: prio("r2", "low", { all: NIGHT }, [{ time: "00:00", priority: "high" }, ...NIGHT]) },
    { id: "r3", name: "Badkamer", current: 21.8, target: 22, heating: true, demand: true, attrs: prio("r3", "normal", {}, [{ time: "00:00", priority: "normal" }]) },
    { id: "r4", name: "Bureau <b>x</b>", current: 18.2, target: 19.5, heating: false, demand: false, attrs: prio("r4", "normal", { mon: NIGHT, all: DAY }, [{ time: "00:00", priority: "normal" }], { priority_yields: true }) },
  ].map((r) => ({ ...r, attrs: Object.fromEntries(Object.entries(r.attrs).filter(([, v]) => v !== undefined)) })),
  extra: o.bare ? [] : [
    [HE.smart_boiler, "on", { reason: "running", waits_until: null, stores: ["Badkamer"], yielding: ["Bureau <b>x</b>"], low_priority: ["Slaapkamer"], left_to_sun: [] }],
    [HE.boiler_starts, "210", { days: o.days || DAYS }],
    [HE.gas_heating, "140.2", { other: 12.1 }],
    [HE.gas_per_degree_day, "0.72", { smart_on: 0.72, smart_off: 0.76, ...(o.dd || {}) }],
  ],
  ...(o.hass || {}),
});
module.exports = { house, DAYS, HE, at };
