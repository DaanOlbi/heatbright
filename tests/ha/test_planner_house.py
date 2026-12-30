"""The boiler planner, the radiators next to a floor and the gas in a house."""

from __future__ import annotations

import voluptuous as vol
from freezegun.api import FrozenDateTimeFactory
from homeassistant.core import HomeAssistant
from homeassistant.setup import async_setup_component

from tests.ha.test_ha_devices import _house, _room, _tick, _unload
from tests.ha.test_top_up import ROOM, Trvs

BOILER = "input_boolean.boiler"


async def _setup(hass: HomeAssistant, freezer: FrozenDateTimeFactory, bath=None, **options):
    trvs = Trvs(hass)
    assert await async_setup_component(
        hass, "input_boolean", {"input_boolean": {"boiler": {}, "floor": {}}}
    )
    hass.states.async_set("sensor.living", "21.0", {"unit_of_measurement": "°C"})
    hass.states.async_set("sensor.gas", "100", {"unit_of_measurement": "m³"})
    for name in ("bath", "office", "living"):
        trvs.report(f"climate.{name}", "idle", 21.0)
    entry = await _house(
        hass,
        freezer,
        [
            ("Bath", {**ROOM, "climates": ["climate.bath"], "heat_power": 1.0, **(bath or {})}),
            ("Office", {**ROOM, "climates": ["climate.office"], "heat_power": 1.5}),
            (
                "Living",
                {
                    "source": "switch",
                    "switches": ["input_boolean.floor"],
                    "temperature_sensors": ["sensor.living"],
                    "emitter": "floor",
                    "heat_power": 4.0,
                    "fast_climates": ["climate.living"],
                },
            ),
        ],
        boiler_entity=BOILER,
        gas_sensor="sensor.gas",
        **{"boiler_min_load": 5.0, **options},
    )
    for name in ("bath", "office"):
        trvs.report(f"climate.{name}", "idle", 21.0)
    hass.states.async_set("sensor.living", "22.5", {"unit_of_measurement": "°C"})
    await _tick(hass, freezer, 60)
    return entry, trvs


def _on(hass: HomeAssistant, entity_id: str) -> bool:
    return hass.states.get(entity_id).state == "on"


def _call(entry, trvs: Trvs, name: str, below: float) -> None:
    room = _room(entry, name)
    trvs.report(f"climate.{name.lower()}", "heating", room.target_temperature - below)


async def test_small_call_waits_for_the_longest_wait(hass, freezer) -> None:
    entry, trvs = await _setup(hass, freezer)
    house = entry.runtime_data
    _call(entry, trvs, "Bath", 0.4)
    await _tick(hass, freezer, 60)
    await _tick(hass, freezer, 60)
    assert not _on(hass, BOILER)
    assert _room(entry, "Bath").no_heat_reason()["code"] == "source_bundle"
    assert hass.states.get("switch.home_smart_boiler_control").attributes["reason"] == "bundle"
    for _ in range(60):
        await _tick(hass, freezer, 60)
    assert _on(hass, BOILER)
    assert house.gas.starts_total == 1
    await _unload(hass, entry)


async def test_cold_room_and_planner_off_start_at_once(hass, freezer) -> None:
    entry, trvs = await _setup(hass, freezer)
    _call(entry, trvs, "Bath", 0.4)
    await _tick(hass, freezer, 60)
    assert not _on(hass, BOILER)
    _call(entry, trvs, "Bath", 0.8)
    await _tick(hass, freezer, 60)
    assert _on(hass, BOILER)
    trvs.report("climate.bath", "idle", 23.0)
    await _tick(hass, freezer, 60)
    await _tick(hass, freezer, 60)
    assert not _on(hass, BOILER)
    await hass.services.async_call(
        "switch", "turn_off", {"entity_id": "switch.home_smart_boiler_control"}, blocking=True
    )
    _call(entry, trvs, "Bath", 0.4)
    await _tick(hass, freezer, 60)
    await _tick(hass, freezer, 5)
    assert _on(hass, BOILER)
    await _unload(hass, entry)


async def test_frost_never_waits(hass, freezer) -> None:
    entry, trvs = await _setup(hass, freezer)
    await entry.runtime_data.async_set_mode("off")
    await _tick(hass, freezer, 60)
    bath = _room(entry, "Bath")
    trvs.report("climate.bath", "heating", bath.frost_temp() - 0.2)
    await _tick(hass, freezer, 60)
    await _tick(hass, freezer, 5)
    assert bath.frost_demand
    assert _on(hass, BOILER)
    await _unload(hass, entry)


async def test_floor_takes_the_rest_of_the_heat(hass, freezer) -> None:
    entry, trvs = await _setup(hass, freezer, bath={"heat_power": 2.5})
    living = _room(entry, "Living")
    # A little under its target, inside its band: it does not ask itself.
    hass.states.async_set("sensor.living", str(living.target_temperature - 0.1))
    await _tick(hass, freezer, 60)
    assert not living.heat_demand and not _on(hass, BOILER)
    _call(entry, trvs, "Bath", 0.4)
    await _tick(hass, freezer, 60)
    await _tick(hass, freezer, 60)
    assert entry.runtime_data.start.reason in ("store", "running")
    assert _on(hass, BOILER) and _on(hass, "input_boolean.floor")
    assert living.storing and not living.heat_demand
    # Colder than its band meanwhile: it asks itself again, and is not cut off.
    hass.states.async_set("sensor.living", str(living.target_temperature - 0.5))
    await _tick(hass, freezer, 60)
    assert living.heat_demand and not living.storing
    hass.states.async_set("sensor.living", str(living.target_temperature + 0.35))
    await _tick(hass, freezer, 60)
    # The bath is warm: the floor alone does not hold the boiler.
    trvs.report("climate.bath", "idle", 23.0)
    await _tick(hass, freezer, 60)
    await _tick(hass, freezer, 60)
    assert not _on(hass, BOILER)
    assert not _on(hass, "input_boolean.floor")
    await _unload(hass, entry)


async def test_radiators_help_a_slow_floor(hass, freezer) -> None:
    entry, trvs = await _setup(hass, freezer)
    living = _room(entry, "Living")
    target = living.target_temperature
    assert trvs.sent("climate.living") == target - 2
    hass.states.async_set("sensor.living", str(target - 1))
    await _tick(hass, freezer, 60)
    await _tick(hass, freezer, 60)
    assert living.fast_on
    assert trvs.sent("climate.living") > target + 2
    assert _on(hass, "input_boolean.floor")
    hass.states.async_set("sensor.living", str(target))
    await _tick(hass, freezer, 60)
    await _tick(hass, freezer, 60)
    assert not living.fast_on
    assert trvs.sent("climate.living") == target - 2
    await _unload(hass, entry)


async def test_gas_sensors(hass, freezer) -> None:
    entry, trvs = await _setup(hass, freezer)
    hass.states.async_set("sensor.gas", "100.4", {"unit_of_measurement": "m³"})
    await _tick(hass, freezer, 60)
    _call(entry, trvs, "Bath", 1.0)
    await _tick(hass, freezer, 60)
    await _tick(hass, freezer, 60)
    hass.states.async_set("sensor.gas", "101.0", {"unit_of_measurement": "m³"})
    await _tick(hass, freezer, 60)
    state = hass.states.get("sensor.home_gas_for_heating")
    assert float(state.state) == 0.6
    assert state.attributes["other"] == 0.4
    assert hass.states.get("sensor.home_boiler_starts").state == "1"
    assert hass.states.get("sensor.home_gas_per_degree_day") is not None
    await _unload(hass, entry)


# ---------------------------------------------------------------------------
# The second heating of a room, and loops that cannot be closed
# ---------------------------------------------------------------------------
AC = {"hvac_modes": ["off", "heat", "cool"], "min_temp": 16.0, "max_temp": 30.0}


async def _with_second(hass, freezer, second: dict, **options):
    """One relay room on the boiler with a second heating of its own."""
    assert await async_setup_component(
        hass, "input_boolean", {"input_boolean": {"boiler": {}, "zone": {}, "heater": {}}}
    )

    async def mode(call):
        old = hass.states.get("climate.ac")
        hass.states.async_set("climate.ac", call.data["hvac_mode"], old.attributes)

    async def temperature(call):
        old = hass.states.get("climate.ac")
        hass.states.async_set(
            "climate.ac", old.state, {**old.attributes, "temperature": call.data["temperature"]}
        )

    schema = vol.Schema(dict, extra=vol.ALLOW_EXTRA)
    hass.services.async_register("climate", "set_hvac_mode", mode, schema)
    hass.services.async_register("climate", "set_temperature", temperature, schema)
    hass.states.async_set("climate.ac", "off", {**AC, "temperature": 20.0})
    hass.states.async_set("sensor.room", "22.5", {"unit_of_measurement": "°C"})
    hass.states.async_set("sensor.out", "9", {"unit_of_measurement": "°C"})
    entry = await _house(
        hass,
        freezer,
        [
            (
                "Living",
                {
                    "source": "switch",
                    "switches": ["input_boolean.zone"],
                    "temperature_sensors": ["sensor.room"],
                    "fast_uses_source": False,
                    **second,
                },
            )
        ],
        boiler_entity=BOILER,
        outdoor_sensor="sensor.out",
        **options,
    )
    return entry, _room(entry, "Living")


async def _at(hass, freezer, room, below: float) -> None:
    hass.states.async_set("sensor.room", str(round(room.target_temperature - below, 2)))
    for _ in range(3):
        await _tick(hass, freezer, 30)


async def test_air_conditioner_first_and_the_boiler_when_it_falls_short(hass, freezer) -> None:
    entry, room = await _with_second(
        hass, freezer, {"fast_climates": ["climate.ac"], "fast_role": "first"}
    )
    await _at(hass, freezer, room, 0.4)
    ac = hass.states.get("climate.ac")
    assert (ac.state, ac.attributes["temperature"]) == ("heat", room.target_temperature)
    assert room.heat_demand and not _on(hass, BOILER)
    assert room.no_heat_reason() == {"code": "source_fast"}
    # It falls short: the boiler helps until the room is warm, without stopping in between.
    await _at(hass, freezer, room, 0.8)
    assert _on(hass, BOILER) and _on(hass, "input_boolean.zone")
    await _at(hass, freezer, room, 0.5)
    assert _on(hass, BOILER)
    await _at(hass, freezer, room, -0.5)
    assert not _on(hass, BOILER)
    assert hass.states.get("climate.ac").state == "off"
    # Cold outside: the boiler heats, the air conditioner only helps.
    hass.states.async_set("sensor.out", "0", {"unit_of_measurement": "°C"})
    await _at(hass, freezer, room, 0.4)
    assert _on(hass, BOILER)
    assert hass.states.get("climate.ac").state == "off"
    await _unload(hass, entry)


async def test_dead_air_conditioner_does_not_leave_the_room_cold(hass, freezer) -> None:
    entry, room = await _with_second(
        hass, freezer, {"fast_climates": ["climate.ac"], "fast_role": "first"}
    )
    hass.states.async_set("climate.ac", "unavailable")
    await _at(hass, freezer, room, 0.4)
    assert _on(hass, BOILER)
    await _unload(hass, entry)


async def test_cooling_air_conditioner_is_left_alone(hass, freezer) -> None:
    entry, room = await _with_second(hass, freezer, {"fast_climates": ["climate.ac"]})
    hass.states.async_set("climate.ac", "cool", {**AC, "temperature": 22.0})
    await _at(hass, freezer, room, -1.0)
    assert hass.states.get("climate.ac").state == "cool"
    await _unload(hass, entry)


async def test_electric_heater_helps_and_stops(hass, freezer) -> None:
    entry, room = await _with_second(
        hass, freezer, {"fast_switches": ["input_boolean.heater"], "fast_below": 1.0}
    )
    await _at(hass, freezer, room, 0.8)
    assert not _on(hass, "input_boolean.heater")
    await _at(hass, freezer, room, 1.1)
    assert _on(hass, "input_boolean.heater")
    await _at(hass, freezer, room, 0.5)
    assert _on(hass, "input_boolean.heater")
    await _at(hass, freezer, room, 0.0)
    assert not _on(hass, "input_boolean.heater")
    # Off as soon as the room is not to be heated.
    await _at(hass, freezer, room, 1.1)
    await entry.runtime_data.async_set_mode("off")
    for _ in range(3):
        await _tick(hass, freezer, 30)
    assert not _on(hass, "input_boolean.heater")
    await _unload(hass, entry)


async def test_loop_without_a_valve_counts_as_load(hass, freezer) -> None:
    entry, room = await _with_second(
        hass, freezer, {"heat_power": 2.5, "passive_power": 4.0}, boiler_min_load=5.0
    )
    await _at(hass, freezer, room, 0.4)
    assert _on(hass, BOILER)
    assert entry.runtime_data.start.reason in ("store", "running")
    await _unload(hass, entry)
