"""A TRV that reads colder than the room does not start the boiler for a warm room."""

from __future__ import annotations

from datetime import timedelta

import pytest
from homeassistant.core import HomeAssistant
from homeassistant.util import dt as dt_util
from pytest_homeassistant_custom_component.common import (
    async_fire_time_changed,
    async_mock_service,
)

from tests.ha.test_room_parts import TRV, _house

LEVELS = dict.fromkeys(TRV["levels"], 20.0)


async def _start(hass: HomeAssistant, temp: float, **data):
    """A house with one TRV room at ``temp``, its TRV reading 19.5 and heating."""
    config = {**TRV, "fast_climates": [], "emitter": "radiators", "levels": LEVELS, **data}
    entry, room = _house(hass, config, weather=None)
    _trv(hass)
    _sensor(hass, temp)
    hass.states.async_set("switch.boiler", "off")
    assert await hass.config_entries.async_setup(entry.entry_id)
    # After the setup: the platforms of the integration register the real ones.
    async_mock_service(hass, "climate", "set_temperature")
    calls = async_mock_service(hass, "switch", "turn_on")
    await _later(hass)
    return entry.runtime_data.rooms[room], calls


def _trv(hass: HomeAssistant, target: float = 20.0, current: float = 19.5) -> None:
    hass.states.async_set(
        "climate.trv",
        "heat",
        {
            "hvac_action": "heating",
            "current_temperature": current,
            "temperature": target,
            "min_temp": 5,
            "max_temp": 30,
            "hvac_modes": ["heat", "off"],
            "supported_features": 1,
        },
    )


def _sensor(hass: HomeAssistant, temp: float | str) -> None:
    hass.states.async_set(
        "sensor.room", str(temp), {"device_class": "temperature", "unit_of_measurement": "°C"}
    )


async def _later(hass: HomeAssistant) -> None:
    await hass.async_block_till_done()
    async_fire_time_changed(hass, dt_util.utcnow() + timedelta(minutes=3))
    await hass.async_block_till_done()


async def _at(hass: HomeAssistant, temp: float | str) -> None:
    _sensor(hass, temp)
    await _later(hass)


async def test_a_warm_room_does_not_start_the_boiler(hass: HomeAssistant) -> None:
    """20.9° with a target of 20° (the TRV reads 19.5 and heats): no demand, and said why."""
    room, calls = await _start(hass, 20.9)
    assert not room.heat_demand
    assert not calls
    assert room.device_verdicts["climate.trv"].kind == "warm"


async def test_from_the_margin_until_back_at_the_target(hass: HomeAssistant) -> None:
    """It ends at the target + margin and may come back at the target, not in between."""
    room, calls = await _start(hass, 20.4)
    assert room.heat_demand
    assert calls[0].data["entity_id"] in ("switch.boiler", ["switch.boiler"])
    await _at(hass, 20.5)
    assert not room.heat_demand
    await _at(hass, 20.4)
    assert not room.heat_demand
    await _at(hass, 20.0)
    assert room.heat_demand


@pytest.mark.parametrize(
    ("data", "temp"),
    [({"sensor_limit": False}, 20.9), ({"sensor_limit_above": 1.0}, 20.9), ({}, 19.0)],
)
async def test_the_trv_decides(hass: HomeAssistant, data: dict, temp: float) -> None:
    """Off, within a wider margin, or in a cold room."""
    room, _ = await _start(hass, temp, **data)
    assert room.heat_demand


async def test_a_sensor_that_failed_ends_nothing(hass: HomeAssistant) -> None:
    """Without its room sensor the TRV decides again."""
    room, _ = await _start(hass, 20.9)
    assert not room.heat_demand
    await _at(hass, "unavailable")
    assert room.heat_demand


async def test_a_trv_without_hvac_action(hass: HomeAssistant) -> None:
    """Judged by its own reading: the room sensor ends that too."""
    room, _ = await _start(hass, 19.0)
    state = hass.states.get("climate.trv")
    own = {k: v for k, v in state.attributes.items() if k != "hvac_action"}
    hass.states.async_set("climate.trv", "heat", {**own, "current_temperature": 19.0})
    await _later(hass)
    assert room.heat_demand
    await _at(hass, 20.9)
    assert not room.heat_demand
    assert room.device_verdicts["climate.trv"].kind == "warm"


async def test_frost_protection_goes_first(hass: HomeAssistant) -> None:
    """At the frost protection the room sensor ends no demand; frost asks by itself."""
    room, _ = await _start(hass, 20.9)
    assert not room.heat_demand
    room._boost_demand = True  # the frost protection of a room with TRVs
    room._update_demand()
    assert room.heat_demand
    room._boost_demand = False
    room.target_temperature = room.frost_temp()
    room.current_temp = room.frost_temp() + 1
    _trv(hass, room.frost_temp(), room.frost_temp() - 0.5)
    room._update_demand()
    assert room.heat_demand


async def test_the_second_heating_still_asks(hass: HomeAssistant) -> None:
    """A second heating on the house source asks for itself."""
    room, _ = await _start(hass, 20.9)
    assert room.fast_uses_source
    room.fast_on = True
    room._update_demand()
    assert room.heat_demand
