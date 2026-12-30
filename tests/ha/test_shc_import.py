"""Taking over a house from Smart Heating Control."""

from __future__ import annotations

import pytest
from homeassistant.config_entries import ConfigEntryDisabler, ConfigEntryState
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import ServiceValidationError
from homeassistant.helpers import issue_registry as ir
from homeassistant.setup import async_setup_component
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.heatbright.const import DOMAIN

ROOM = {"source": "switch", "temperature_sensors": ["sensor.t"]}


@pytest.mark.parametrize("domain", ["advanced_climate", "slimme_verwarming"])
async def test_take_over(hass: HomeAssistant, hass_storage, domain: str) -> None:
    assert await async_setup_component(
        hass, "input_boolean", {"input_boolean": {"a": {}, "b": {}, "boiler": {}}}
    )
    hass.states.async_set("sensor.t", "20")
    old = MockConfigEntry(
        domain=domain,
        title="Thuis",
        version=1,
        minor_version=2,
        options={"persons": [], "nearby_zones": [], "boiler_entity": "input_boolean.boiler"},
        subentries_data=[
            {
                "data": {**ROOM, "switches": [f"input_boolean.{n}"]},
                "subentry_type": "room",
                "title": n.upper(),
                "unique_id": None,
            }
            for n in "ab"
        ],
        state=ConfigEntryState.LOADED,
    )
    old.add_to_hass(hass)
    ids = {sub.title: sid for sid, sub in old.subentries.items()}
    hass_storage[f"{domain}.{old.entry_id}"] = {
        "version": 1,
        "minor_version": 1,
        "key": f"{domain}.{old.entry_id}",
        "data": {
            "house": {"guest": True, "paused": False},
            "rooms": {
                ids["B"]: {"levels": {"home": 19.5}, "levels_config": {}, "runtime_s": 1234.0}
            },
        },
    }
    before = (dict(old.data), dict(old.options), dict(old.subentries))

    flow = hass.config_entries.flow
    result = await flow.async_init(DOMAIN, context={"source": "user"})
    assert result["type"] == "menu"
    result = await flow.async_configure(result["flow_id"], {"next_step_id": "shc"})
    result = await flow.async_configure(result["flow_id"], {"shc_house": old.entry_id})
    assert result["type"] == "create_entry"
    await hass.async_block_till_done()
    entry = result["result"]
    house = entry.runtime_data
    assert entry.title == "Thuis"
    assert "import_from" not in entry.data
    assert sorted(r.name for r in house.rooms.values()) == ["A", "B"]
    assert house.paused
    room = next(r for r in house.rooms.values() if r.name == "B")
    assert room.as_dict()["runtime_s"] == 1234.0
    assert (dict(old.data), dict(old.options), dict(old.subentries)) == before

    # While SHC runs the pause stays, and Repairs says why.
    with pytest.raises(ServiceValidationError):
        await house.async_set_pause(False)
    assert any(
        i.translation_key == "shc_running"
        for (domain, _), i in ir.async_get(hass).issues.items()
        if domain == DOMAIN
    )
    old.disabled_by = ConfigEntryDisabler.USER
    await house.async_set_pause(False)
    assert not house.paused
    assert await hass.config_entries.async_unload(entry.entry_id)


async def test_no_menu_without_shc(hass: HomeAssistant) -> None:
    result = await hass.config_entries.flow.async_init(DOMAIN, context={"source": "user"})
    assert (result["type"], result["step_id"]) == ("form", "user")
