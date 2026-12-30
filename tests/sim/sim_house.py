"""A simulated house under the real integration: every call starts the boiler, or bundled.

Not a test of the suite; run it by hand (about a minute, one process per case):

    pytest -n 4 -s tests/sim/sim_house.py

``shc``: the planner switched off, which is the behaviour of SHC. ``shc_topup``: the same with
"top up" of SHC on in every room. ``smart``: the planner on. The house, the boiler and the
weather are made up; the results show the direction, not what a real house will save.
"""

from __future__ import annotations

import json
import math
import os
from datetime import datetime, timedelta
from pathlib import Path

import pytest
import voluptuous as vol
from homeassistant.core import Context, HomeAssistant, SupportsResponse
from homeassistant.setup import async_setup_component
from homeassistant.util import dt as dt_util

from tests.ha.conftest import *
from tests.ha.test_ha_devices import _house, _tick

LEARN_DAYS = int(os.environ.get("SIM_LEARN", "4"))
DAYS = int(os.environ.get("SIM_DAYS", "4"))
OUT = Path(os.environ.get("SIM_OUT", "/tmp/sim"))
START = datetime.fromisoformat("2026-01-12T00:00:00+00:00")
MIN_KW, MAX_KW = 5.0, 20.0  # the burner
WATER, WATER_MAX, WATER_AGAIN = 60.0, 66.0, 52.0
KWH_M3 = 10.5


class Room:
    """One room: its air and walls, and for a floor the screed too."""

    def __init__(self, name, loss, capacity, emit, floor=False, sun=0.0):
        self.name, self.loss, self.capacity = name, loss, capacity
        self.emit, self.floor, self.sun = emit, floor, sun
        self.t = 19.5
        self.slab = 23.0
        self.open = False
        self.setpoint = 18.0
        self.cold = self.hours = self.hot = 0.0


def make_rooms():
    # loss kW/K, capacity kWh/K, heat given by the water kW/K
    return [
        Room("living", 0.100, 4.0, 0.25, floor=True, sun=1.2),
        Room("kitchen", 0.045, 1.8, 0.12, floor=True),
        Room("bath", 0.022, 0.6, 0.030),
        Room("office", 0.030, 1.0, 0.035),
        Room("bed1", 0.032, 1.1, 0.035),
        Room("bed2", 0.028, 1.0, 0.032),
    ]


def outdoor(now, mean):
    hours = (now - START).total_seconds() / 3600
    return mean + 3 * math.sin((hours % 24 - 9) / 24 * 2 * math.pi) + 1.5 * math.sin(hours / 31)


def cover(now):
    return (20, 90, 60, 100, 10, 80)[(now - START).days % 6]


def sun_kw(now):
    hour = now.hour + now.minute / 60
    return (
        max(0.0, math.sin((hour - 8) / 8 * math.pi)) * (1 - 0.8 * cover(now) / 100)
        if (8 < hour < 16)
        else 0.0
    )


class Plant:
    """The boiler with its water."""

    def __init__(self, rooms):
        self.rooms, self.water = rooms, 30.0
        self.fire, self.since = False, 99.0
        self.reset()

    def reset(self):
        self.gas = self.burn = 0.0
        self.starts = self.relay_starts = self.short = 0
        self.length, self.relay = 0.0, getattr(self, "relay", False)

    def minute(self, relay, out, sun):
        if relay and not self.relay:
            self.relay_starts += 1
        self.relay = relay
        for _ in range(6):
            h = 10 / 3600
            self.since += 1 / 6
            if self.fire and (not relay or self.water > WATER_MAX):
                self.fire, self.since = False, 0.0
                self.short += self.length < 5
            elif not self.fire and relay and self.water < WATER_AGAIN and self.since >= 3:
                self.fire, self.since, self.length = True, 0.0, 0.0
                self.starts += 1
                self.gas += 0.06 / KWH_M3  # purge and heating up the boiler itself
            heat = 0.0
            if self.fire:
                heat = min(MAX_KW, max(MIN_KW, 1.5 * (WATER - self.water)))
                # Condensing: better with cooler water back.
                eff = 0.96 - 0.0025 * max(0.0, self.water - 10 - 30)
                self.gas += heat * h / eff / KWH_M3
                self.burn += h
                self.length += 1 / 6
            given = 0.010 * (self.water - 15)  # pipes and boiler, lost
            for r in self.rooms:
                source = r.slab if r.floor else r.t
                warm = min(self.water, 38.0) if r.floor else self.water
                # The pump of the floors and the radiators runs with the boiler only.
                kw = max(0.0, r.emit * (warm - source)) if r.open and relay else 0.0
                given += kw
                inside = kw
                if r.floor:
                    inside = 0.40 * r.capacity / 4 * (r.slab - r.t)
                    r.slab += (kw - inside) * h / (0.6 * r.capacity)
                r.t += (inside - r.loss * (r.t - out) + r.sun * sun) * h / r.capacity
            self.water += (heat - given) * h / 0.06


@pytest.mark.parametrize("mean", [0.0, 7.0])
@pytest.mark.parametrize("mode", ["shc", "shc_topup", "smart", "priority"])
async def test_simulate(hass: HomeAssistant, freezer, mode: str, mean: float) -> None:
    """Run the days and write the figures."""
    # The clock jumps a minute at a time: not a slow callback to report.
    hass.loop.set_debug(False)
    rooms = make_rooms()
    plant = Plant(rooms)
    by_entity = {f"climate.{r.name}": r for r in rooms}
    await async_setup_component(
        hass,
        "input_boolean",
        {"input_boolean": {"boiler": {}, "living": {}, "kitchen": {}}},
    )

    def report():
        now = dt_util.utcnow()
        hass.states.async_set(
            "weather.sim",
            "sunny" if cover(now) < 50 else "cloudy",
            {
                "temperature": round(outdoor(now, mean), 1),
                "temperature_unit": "°C",
                "cloud_coverage": cover(now),
                "supported_features": 2,
            },
        )
        for r in rooms:
            shown = round(r.t, 1)
            if r.floor:
                r.open = hass.states.get(f"input_boolean.{r.name}").state == "on"
                hass.states.async_set(f"sensor.{r.name}", shown, {"unit_of_measurement": "°C"})
                continue
            if r.setpoint - shown >= 0.3:
                r.open = True
            elif shown >= r.setpoint:
                r.open = False
            hass.states.async_set(
                f"climate.{r.name}",
                "heat",
                {
                    "hvac_modes": ["heat", "off"],
                    "min_temp": 5.0,
                    "max_temp": 30.0,
                    "target_temp_step": 0.5,
                    "current_temperature": shown,
                    "temperature": r.setpoint,
                    "hvac_action": "heating" if r.open else "idle",
                },
                Context(),
            )

    async def nothing(call):
        return None

    async def forecast(call):
        now = dt_util.utcnow().replace(minute=0, second=0, microsecond=0)
        hours = [now + timedelta(hours=i) for i in range(48)]
        return {
            "weather.sim": {
                "forecast": [
                    {
                        "datetime": t.isoformat(),
                        "temperature": round(outdoor(t, mean), 1),
                        "cloud_coverage": cover(t),
                        "condition": "cloudy",
                    }
                    for t in hours
                ]
            }
        }

    any_schema = vol.Schema(dict, extra=vol.ALLOW_EXTRA)

    async def _set(call):
        ids = call.data["entity_id"]
        for entity_id in [ids] if isinstance(ids, str) else ids:
            by_entity[entity_id].setpoint = call.data["temperature"]

    hass.services.async_register("climate", "set_temperature", _set, any_schema)
    hass.services.async_register("climate", "set_hvac_mode", nothing, any_schema)
    hass.services.async_register(
        "weather", "get_forecasts", forecast, any_schema, SupportsResponse.ONLY
    )
    freezer.move_to(START)
    report()
    data = []
    for r in rooms:
        common = {"optimal_start": True, "top_up": mode == "shc_topup"}
        if r.floor:
            extra = {
                "source": "switch",
                "switches": [f"input_boolean.{r.name}"],
                "temperature_sensors": [f"sensor.{r.name}"],
                "emitter": "floor",
                "heat_power": round(r.emit * 12, 1),
            }
        else:
            extra = {
                "source": "climate",
                "command_mode": "temperature",
                "climates": [f"climate.{r.name}"],
                "heat_power": round(r.emit * 38, 1),
            }
        if mode == "priority" and r.name.startswith("bed"):
            extra["priority_schedule"] = "07:00 normal, 21:00 high"
        elif mode == "priority" and r.name == "living":
            extra["priority_schedule"] = "06:00 high, 21:00 normal"
        data.append((r.name, {**common, **extra}))
    entry = await _house(
        hass,
        freezer,
        data,
        at=START.isoformat(),
        boiler_entity="input_boolean.boiler",
        weather="weather.sim",
        boiler_min_on=5,
        boiler_min_off=5,
        boiler_min_load=MIN_KW,
    )
    house = entry.runtime_data
    # Both learn the same way first.
    await house.async_set_smart(False)
    log = []
    for minute in range((LEARN_DAYS + DAYS) * 1440):
        now = dt_util.utcnow()
        if minute == LEARN_DAYS * 1440:
            await house.async_set_smart(mode in ("smart", "priority"))
            plant.reset()
            heat0 = [(r.t, r.slab) for r in rooms]
        relay = hass.states.get("input_boolean.boiler").state == "on"
        plant.minute(relay, outdoor(now, mean), sun_kw(now))
        report()
        await _tick(hass, freezer, 60)
        if minute >= LEARN_DAYS * 1440:
            for r in rooms:
                live = next(x for x in house.rooms.values() if x.name == r.name)
                target = live.target_temperature
                if live.schedule_state is None or live.schedule_state.preset != "home":
                    continue
                r.hours += 1 / 60
                r.cold += max(0.0, target - 0.5 - r.t) / 60
                r.hot += max(0.0, r.t - target - 0.5) / 60
            log.append((relay, plant.fire, house.start.reason, [round(r.t, 2) for r in rooms]))
    # Heat left in the house differs at the end: counted in gas at 0.92.
    left = sum(
        r.capacity * (r.t - t) + (0.6 * r.capacity * (r.slab - s) if r.floor else 0)
        for r, (t, s) in zip(rooms, heat0, strict=True)
    )
    result = {
        "mode": mode,
        "mean": mean,
        "starts_day": round(plant.starts / DAYS, 1),
        "relay_starts_day": round(plant.relay_starts / DAYS, 1),
        "burn_min": round(plant.burn * 60 / max(1, plant.starts), 1),
        "short_day": round(plant.short / DAYS, 1),
        "gas_day": round((plant.gas - left / 0.92 / KWH_M3) / DAYS, 2),
        "cold_deg_h_day": round(sum(r.cold for r in rooms) / DAYS, 2),
        "hot_deg_h_day": round(sum(r.hot for r in rooms) / DAYS, 2),
        "cold_rooms": {r.name: round(r.cold / DAYS, 2) for r in rooms},
        "learned": [x.learner.learned for x in house.rooms.values()],
    }
    OUT.mkdir(exist_ok=True)
    (OUT / f"{mode}-{mean:g}.json").write_text(json.dumps({**result, "log": log}))
    print(json.dumps(result))
    await hass.config_entries.async_unload(entry.entry_id)
    await hass.async_block_till_done()
