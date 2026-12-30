"""Taking over a house from Smart Heating Control (SHC), the integration this one is built on,
or from Slimme Verwarming, the name of HeatBright until 0.1.0.

The settings, rooms, scenarios and everything learned have the same form, so
they are copied as they are; the original is only read, never changed. Both
must not command the same devices: while SHC runs with one of them, this
house stays paused.
"""

from __future__ import annotations

import logging
from typing import Any

from homeassistant.config_entries import ConfigEntry, ConfigEntryState
from homeassistant.core import HomeAssistant
from homeassistant.helpers.storage import Store

from .const import (
    CONF_BOILER_ENTITY,
    CONF_CIRCUITS,
    CONF_CLIMATES,
    CONF_FAST_CLIMATES,
    CONF_FAST_SWITCHES,
    CONF_SCENARIO_ROOMS,
    CONF_SECONDARY_SOURCE,
    CONF_SWITCHES,
    DOMAIN,
    STORAGE_VERSION,
    SUBENTRY_ROOM,
    SUBENTRY_SCENARIO,
)
from .util import as_list

_LOGGER = logging.getLogger(__name__)

# The integrations with the same settings, the newest first, and their names.
SOURCES = {"slimme_verwarming": "Slimme Verwarming", "advanced_climate": "Smart Heating Control"}
# In the data of the entry: the SHC house whose saved state is still to be taken over.
CONF_IMPORT_FROM = "import_from"


def houses(hass: HomeAssistant) -> list[ConfigEntry]:
    """The houses of those integrations in this Home Assistant (of a known version)."""
    return [e for d in SOURCES for e in hass.config_entries.async_entries(d) if e.version == 1]


def label(entry: ConfigEntry) -> str:
    """The house with its integration."""
    return f"{entry.title} ({SOURCES[entry.domain]})"


def subentries_of(entry: ConfigEntry) -> list[dict[str, Any]]:
    """The rooms and scenarios, for a new entry (their ids are new: see ``async_take_over``)."""
    return [
        {
            "data": dict(sub.data),
            "subentry_type": sub.subentry_type,
            "title": sub.title,
            "unique_id": sub.unique_id,
        }
        for sub in entry.subentries.values()
        if sub.subentry_type in (SUBENTRY_ROOM, SUBENTRY_SCENARIO)
    ]


def _room_ids(old: ConfigEntry, new: ConfigEntry) -> dict[str, str]:
    """Old room id → new room id: the rooms were added in the same order."""

    def ids(entry: ConfigEntry) -> list[tuple[str, str]]:
        return [
            (sub.title, sid)
            for sid, sub in entry.subentries.items()
            if sub.subentry_type == SUBENTRY_ROOM
        ]

    left = ids(new)
    result: dict[str, str] = {}
    for title, old_id in ids(old):
        match = next((item for item in left if item[0] == title), None)
        if match is not None:
            left.remove(match)
            result[old_id] = match[1]
    return result


async def async_take_over(hass: HomeAssistant, entry: ConfigEntry) -> None:
    """Once, before the first start: what SHC saved (learning, levels, history), paused."""
    source = entry.data.get(CONF_IMPORT_FROM)
    if not source:
        return
    old = hass.config_entries.async_get_entry(source)
    if old is not None:
        rooms = _room_ids(old, entry)
        for sub in list(entry.subentries.values()):
            if sub.subentry_type == SUBENTRY_SCENARIO:
                chosen = sub.data.get(CONF_SCENARIO_ROOMS) or {}
                data = {
                    **sub.data,
                    CONF_SCENARIO_ROOMS: {rooms[k]: v for k, v in chosen.items() if k in rooms},
                }
                hass.config_entries.async_update_subentry(entry, sub, data=data)
        try:
            saved = await Store[dict[str, Any]](
                hass, STORAGE_VERSION, f"{old.domain}.{source}"
            ).async_load()
        except Exception:  # the settings are there; the rooms then learn again
            _LOGGER.exception("The saved state of %s could not be read", old.title)
            saved = None
        saved = saved or {}
        # Alerts, and the room ids inside them, stay with SHC.
        house = {
            k: v
            for k, v in (saved.get("house") or {}).items()
            if k not in ("alerts", "alert_journal")
        }
        house["paused"] = True
        await Store(hass, STORAGE_VERSION, f"{DOMAIN}.{entry.entry_id}").async_save(
            {
                "house": house,
                "rooms": {rooms[k]: v for k, v in (saved.get("rooms") or {}).items() if k in rooms},
            }
        )
    data = {k: v for k, v in entry.data.items() if k != CONF_IMPORT_FROM}
    hass.config_entries.async_update_entry(entry, data=data)


def _devices(entry: ConfigEntry) -> set[str]:
    """Everything a house commands."""
    options = {**entry.data, **entry.options}
    found = {options.get(CONF_BOILER_ENTITY), options.get(CONF_SECONDARY_SOURCE)}
    found |= set(as_list(options.get(CONF_CIRCUITS)))
    for sub in entry.subentries.values():
        for key in (CONF_CLIMATES, CONF_SWITCHES, CONF_FAST_CLIMATES, CONF_FAST_SWITCHES):
            found |= set(as_list(sub.data.get(key)))
    return {str(e) for e in found if e}


def running_conflict(hass: HomeAssistant, entry: ConfigEntry) -> ConfigEntry | None:
    """A house of SHC or Slimme Verwarming that is running and commands a device of this house."""
    mine = _devices(entry)
    for old in houses(hass):
        if (
            old.disabled_by is None
            and old.state in (ConfigEntryState.LOADED, ConfigEntryState.SETUP_IN_PROGRESS)
            and mine & _devices(old)
        ):
            return old
    return None
