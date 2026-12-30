"""The settings page of the panel: the same requests as it sends, over the real REST API.

With ``HB_RECORD=1`` the answers are written to tests/card/flows.json, which the tests of
the panel in a browser use.
"""

from __future__ import annotations

import json
import os
from pathlib import Path
from typing import Any

import pytest
from homeassistant.core import HomeAssistant
from homeassistant.helpers.translation import async_get_translations
from homeassistant.setup import async_setup_component

from custom_components.heatbright.const import DOMAIN
from tests.ha.test_room_parts import TRV, _house

OPTIONS = "/api/config/config_entries/options/flow"
SUBENTRIES = "/api/config/config_entries/subentries/flow"
RECORDED = Path(__file__).parent.parent / "card" / "flows.json"


def _as_shown(form: dict[str, Any]) -> dict[str, Any]:
    """What the panel sends for a form saved as it opens (forms.js: firstValue, answer)."""
    out = {}
    for field in form["data_schema"]:
        value = (field.get("description") or {}).get("suggested_value", field.get("default"))
        kind = next(iter(field["selector"]))
        if value is None and kind == "boolean":
            value = False
        if value is None and field["selector"][kind].get("multiple"):
            value = []
        if value is None or (value == "" and not (field.get("required") and kind == "text")):
            continue
        out[field["name"]] = value
    return out


async def _walk(client: Any, url: str, start: dict, part: str) -> tuple[list[dict], dict]:
    """Open a part and save each form as shown; the forms and the last answer."""
    menu = await (await client.post(url, json=start)).json()
    assert menu["type"] == "menu", menu
    step = await (await client.post(f"{url}/{menu['flow_id']}", json={"next_step_id": part})).json()
    forms = []
    while step["type"] == "form":
        forms.append(step)
        answer = await client.post(f"{url}/{step['flow_id']}", json=_as_shown(step))
        step = await answer.json()
        assert answer.status == 200 and not step.get("errors"), (forms[-1]["step_id"], step)
    return forms, step


@pytest.fixture
async def client(hass: HomeAssistant, hass_client: Any) -> Any:
    """The REST API of the configuration."""
    assert await async_setup_component(hass, "config", {})
    return await hass_client()


async def test_every_part_saved_as_shown_keeps_the_settings(
    hass: HomeAssistant, client: Any
) -> None:
    """Each part of the house and of a room, saved without a change over the REST API."""
    entry, room = _house(hass, TRV)
    record: dict[str, Any] = {"house": {}, "room": {}}
    start = {"handler": entry.entry_id}
    menu = await (await client.post(OPTIONS, json=start)).json()
    record["house_menu"] = menu
    # Saved once, every default is stored; from there nothing may change any more.
    for part in menu["menu_options"]:
        forms, end = await _walk(client, OPTIONS, start, part)
        assert end["type"] == "create_entry"
        record["house"][part] = forms
    before = dict(entry.options)
    for part in menu["menu_options"]:
        await _walk(client, OPTIONS, start, part)
    assert dict(entry.options) == before

    start = {"handler": [entry.entry_id, "room"], "subentry_id": room}
    menu = await (await client.post(SUBENTRIES, json=start)).json()
    record["room_menu"] = menu
    before = dict(entry.subentries[room].data)
    for part in menu["menu_options"]:
        forms, end = await _walk(client, SUBENTRIES, start, part)
        assert end == {**end, "type": "abort", "reason": "reconfigure_successful"}
        record["room"][part] = forms
        data = dict(entry.subentries[room].data)
        assert {k: data[k] for k in before} == before, part

    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    scenario = await client.post(SUBENTRIES, json={"handler": [entry.entry_id, "scenario"]})
    rooms = await scenario.json()
    answer = {"name": "Film", "rooms": [room]}
    profiles = await client.post(f"{SUBENTRIES}/{rooms['flow_id']}", json=answer)
    record["scenario"] = [rooms, await profiles.json()]
    new = await client.post(SUBENTRIES, json={"handler": [entry.entry_id, "room"]})
    record["new_room"] = await new.json()
    assert [x["type"] for x in (*record["scenario"], record["new_room"])] == ["form"] * 3

    if os.environ.get("HB_RECORD"):
        texts = {}
        for language in ("en", "nl"):
            texts[language] = {}
            for category in ("options", "config_subentries", "selector"):
                texts[language] |= await async_get_translations(hass, language, category, [DOMAIN])
        record["texts"] = texts
        RECORDED.write_text(json.dumps(record, ensure_ascii=False, separators=(",", ":")) + "\n")


async def test_a_wrong_value_is_told_by_field(hass: HomeAssistant, client: Any) -> None:
    """A value that is refused comes back with the field it is about."""
    entry, _ = _house(hass, TRV)
    menu = await (await client.post(OPTIONS, json={"handler": entry.entry_id})).json()
    url = f"{OPTIONS}/{menu['flow_id']}"
    form = await (await client.post(url, json={"next_step_id": "display"})).json()
    answer = await client.post(url, json={**_as_shown(form), "look": "pink"})
    assert answer.status == 400
    assert "look" in (await answer.json())["errors"]
