"""An existing room is edited part by part: only that part changes."""

from __future__ import annotations

import pytest
from homeassistant.config_entries import ConfigSubentryData
from homeassistant.core import HomeAssistant
from homeassistant.data_entry_flow import FlowResultType
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.heatbright.const import DOMAIN, PRESETS, ROOM_DEFAULTS, SUBENTRY_ROOM
from custom_components.heatbright.flow_room import SECTIONS
from tests.ha.room_form import edit_room

TRV = {
    **ROOM_DEFAULTS,
    "source": "climate",
    "climates": ["climate.trv"],
    "command_mode": "temperature",
    "temperature_sensors": ["sensor.room"],
    "emitter": "floor",
    "priority": "high",
    "fast_climates": ["climate.radiator"],
    "preset_names": {p: p for p in PRESETS},
    "levels": {
        "comfort": 22.0, "home": 21.0, "activity": 20.5, "eco": 18.0, "sleep": 17.0, "away": 16.0,
    },
    "schedule": "all: 00:00 sleep, 07:00 home, 22:00 sleep",
}  # fmt: skip


def _house(hass: HomeAssistant, data: dict, **options) -> tuple[MockConfigEntry, str]:
    hass.states.async_set("climate.trv", "heat", {"hvac_action": "idle"})
    hass.states.async_set("sensor.room", "20", {"device_class": "temperature"})
    entry = MockConfigEntry(
        domain=DOMAIN,
        title="Home",
        options={"boiler_entity": "switch.boiler", "weather": "weather.home", **options},
        subentries_data=[
            ConfigSubentryData(
                data=data, subentry_type=SUBENTRY_ROOM, title="Living", unique_id=None
            )
        ],
    )
    entry.add_to_hass(hass)
    return entry, next(iter(entry.subentries))


async def _submit(hass: HomeAssistant, result, answers: dict | None = None) -> tuple[list, dict]:
    """Submit the forms (as they are, or with ``answers`` by form) until the flow ends."""
    seen = []
    flow = hass.config_entries.subentries
    while result["type"] is FlowResultType.FORM:
        assert not result["errors"], result["errors"]
        seen.append(result["step_id"])
        # What the form shows and is not its default is sent too, as the screens do.
        shown = {
            str(k): k.description["suggested_value"]
            for k in result["data_schema"].schema
            if k.description and k.description.get("suggested_value") is not None
        }
        given = {**shown, **(answers or {}).get(result["step_id"], {})}
        result = await flow.async_configure(result["flow_id"], given)
    return seen, result


async def test_the_parts_that_have_something_to_ask(hass: HomeAssistant) -> None:
    """The menu has the parts of this room, with its text."""
    entry, room = _house(hass, TRV)
    result = await entry.start_subentry_reconfigure_flow(hass, room)
    assert result["type"] is FlowResultType.MENU
    menu = set(result["menu_options"])
    assert menu == {f"edit_{p}" for p in SECTIONS if p != "control"} | {"edit_all"}

    entry, room = _house(
        hass,
        {**ROOM_DEFAULTS, "source": "switch", "switches": ["switch.a"], "use_house_source": False},
        weather=None,
    )
    result = await entry.start_subentry_reconfigure_flow(hass, room)
    menu = set(result["menu_options"])
    assert "edit_control" in menu
    assert not menu & {"edit_emitter", "edit_priority", "edit_second_heating", "edit_extras"}


@pytest.mark.parametrize("part", [p for p in SECTIONS if p != "control"])
async def test_a_part_saved_as_it_is_changes_nothing(hass: HomeAssistant, part: str) -> None:
    """Only the forms of the part are shown, and every other setting is kept."""
    entry, room = _house(hass, TRV)
    before = dict(entry.subentries[room].data)
    seen, result = await _submit(hass, await edit_room(hass, entry, room, part))
    assert result["reason"] == "reconfigure_successful"
    assert seen and set(seen) <= set(SECTIONS[part]), seen
    after = dict(entry.subentries[room].data)
    # A choice never saved before is saved as its default; what was there is not touched.
    assert {k: after.get(k) for k in before} == before
    assert entry.subentries[room].title == "Living"


async def test_one_part_is_changed(hass: HomeAssistant) -> None:
    """The priority of a room: nothing else asked, the second heating kept."""
    entry, room = _house(hass, TRV)
    result = await edit_room(hass, entry, room, "priority")
    assert result["last_step"] is True
    seen, _ = await _submit(hass, result, {"priority": {"priority": "low"}})
    assert seen == ["priority"]
    data = entry.subentries[room].data
    assert data["priority"] == "low"
    assert data["fast_climates"] == ["climate.radiator"]


async def test_heated_in_another_way_asks_what_follows(hass: HomeAssistant) -> None:
    """From a thermostat to a relay: its devices, control and sensors are asked again."""
    entry, room = _house(hass, TRV)
    seen, result = await _submit(
        hass,
        await edit_room(hass, entry, room, "basics"),
        {"basics": {"source": "switch"}, "devices": {"switches": ["switch.valve"]}},
    )
    assert result["reason"] == "reconfigure_successful"
    assert {"devices", "control_on_off", "levels", "sensors", "schedule"} <= set(seen), seen
    assert entry.subentries[room].data["source"] == "switch"


async def test_a_second_heating_turned_on_is_asked(hass: HomeAssistant) -> None:
    """Turned on with the devices: its form follows, then the room is saved."""
    entry, room = _house(hass, {k: v for k, v in TRV.items() if k != "fast_climates"})
    seen, _ = await _submit(
        hass,
        await edit_room(hass, entry, room, "devices"),
        {
            "devices": {"second_heating": True},
            "second_heating": {"fast_climates": ["climate.radiator"]},
        },
    )
    assert seen[-1] == "second_heating"
    assert "priority" not in seen
    assert entry.subentries[room].data["fast_climates"] == ["climate.radiator"]
