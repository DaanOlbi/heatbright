"""Priorities of rooms in a house."""

from __future__ import annotations

from dataclasses import replace
from datetime import timedelta

import pytest
from homeassistant.exceptions import ServiceValidationError
from homeassistant.util import dt as dt_util

from custom_components.heatbright.const import DOMAIN
from custom_components.heatbright.priority import Priorities, parse_priorities
from tests.ha.test_ha_devices import _room, _tick, _unload
from tests.ha.test_planner_house import BOILER, _call, _on, _setup


async def _choose(hass, room: str, option: str) -> None:
    await hass.services.async_call(
        "select",
        "select_option",
        {"entity_id": f"select.{room}_priority", "option": option},
        blocking=True,
    )


async def _ticks(hass, freezer, count: int = 2, seconds: int = 60) -> None:
    for _ in range(count):
        await _tick(hass, freezer, seconds)


@pytest.mark.parametrize("min_load", [0.0, 5.0])
async def test_low_priority_rides_along(hass, freezer, min_load) -> None:
    entry, trvs = await _setup(hass, freezer, boiler_min_load=min_load)
    await _choose(hass, "bath", "low")
    _call(entry, trvs, "Bath", 0.5)
    # Longer than the longest wait: it does not start the boiler for itself.
    await _ticks(hass, freezer, 70)
    bath = _room(entry, "Bath")
    assert bath.heat_demand and not _on(hass, BOILER)
    assert bath.no_heat_reason() == {"code": "source_priority"}
    _call(entry, trvs, "Office", 0.7)
    await _ticks(hass, freezer)
    assert _on(hass, BOILER) and bath.heating
    trvs.report("climate.office", "idle", 23.0)
    await _ticks(hass, freezer)
    assert not _on(hass, BOILER)
    # Clearly cold: for itself too, until it is warm.
    _call(entry, trvs, "Bath", 1.1)
    await _ticks(hass, freezer)
    assert _on(hass, BOILER)
    _call(entry, trvs, "Bath", 0.5)
    await _ticks(hass, freezer)
    assert _on(hass, BOILER)
    await _unload(hass, entry)


async def test_high_priority_waits_shorter(hass, freezer) -> None:
    entry, trvs = await _setup(hass, freezer)
    await _choose(hass, "bath", "high")
    _call(entry, trvs, "Bath", 0.35)
    await _ticks(hass, freezer, 10)
    assert not _on(hass, BOILER)
    await _ticks(hass, freezer, 8)
    assert _on(hass, BOILER)
    await _unload(hass, entry)


async def test_lower_rooms_give_way_and_come_back(hass, freezer) -> None:
    entry, trvs = await _setup(hass, freezer, boiler_min_load=0.0)
    office, bath = _room(entry, "Office"), _room(entry, "Bath")
    own = office.target_temperature
    await _choose(hass, "bath", "high")
    _call(entry, trvs, "Office", 0.35)
    trvs.report("climate.bath", "heating", bath.target_temperature - 0.8)
    await _ticks(hass, freezer, 3)
    assert entry.runtime_data.yielding_rooms >= {office.id}
    assert office.target_temperature == own - 0.5
    assert trvs.sent("climate.office") == own - 0.5
    state = hass.states.get("sensor.office_decision")
    assert state.attributes["priority_yields"] is True
    assert ["priority", -0.5] in state.attributes["offsets"]
    # The bath is almost warm: the office gets its own target back.
    trvs.report("climate.bath", "heating", bath.target_temperature)
    await _ticks(hass, freezer, 3)
    assert not entry.runtime_data.yielding_rooms
    assert office.target_temperature == own
    await _unload(hass, entry)


async def test_a_room_that_stays_cold_does_not_hold_the_others(hass, freezer) -> None:
    entry, trvs = await _setup(hass, freezer, boiler_min_load=0.0)
    await _choose(hass, "bath", "high")
    _call(entry, trvs, "Bath", 2.0)
    await _ticks(hass, freezer, 3)
    assert entry.runtime_data.yielding_rooms
    await _ticks(hass, freezer, 40, 300)
    assert not entry.runtime_data.yielding_rooms
    await _unload(hass, entry)


async def test_schedule_by_service_without_reload(hass, freezer) -> None:
    entry, _ = await _setup(hass, freezer)  # Monday 12:00 local time
    house, bath = entry.runtime_data, _room(entry, "Bath")
    await hass.services.async_call(
        DOMAIN,
        "set_priority",
        {"room": "Bath", "priority": "low", "schedule": "07:00 low, 12:30 high"},
        blocking=True,
    )
    await _ticks(hass, freezer)
    assert entry.runtime_data is house
    assert bath.priority == "low"
    attributes = hass.states.get("sensor.bath_decision").attributes
    assert [p["time"] for p in attributes["priority_today"]] == ["00:00", "07:00", "12:30"]
    await _tick(hass, freezer, 1800)
    await _ticks(hass, freezer)
    assert hass.states.get("sensor.bath_decision").attributes["priority"] == "high"
    # By hand: until Automatic is chosen again, also over a restart.
    await _choose(hass, "bath", "low")
    assert bath.priority == "low" and bath.as_dict()["priority_choice"] == "low"
    await _choose(hass, "bath", "auto")
    assert bath.priority == "high"
    with pytest.raises(ServiceValidationError):
        await hass.services.async_call(
            DOMAIN, "set_priority", {"room": "Bath", "schedule": "07:00 soon"}, blocking=True
        )
    await _unload(hass, entry)


async def test_heating_early_has_the_priority_of_the_time_it_heats_for(hass, freezer) -> None:
    entry, _trvs = await _setup(hass, freezer)
    bath = _room(entry, "Bath")
    bath.priorities = Priorities("normal", parse_priorities("06:00 high, 21:00 low"))
    morning = (dt_util.now() + timedelta(days=1)).replace(hour=6, minute=0, second=0, microsecond=0)
    freezer.move_to(morning - timedelta(hours=2))
    bath.schedule_state = replace(bath.schedule_state, next_change=morning, next_preset="home")
    assert (bath.priority, bath.working_priority) == ("low", "low")
    bath.decision = replace(bath.decision, rule="optimal_start")
    assert (bath.priority, bath.working_priority) == ("low", "high")
    assert bath.is_first and not bath.left_for_priority()
    # Chosen by hand: that one counts.
    bath.priority_choice = "low"
    assert bath.working_priority == "low"
    await _unload(hass, entry)
