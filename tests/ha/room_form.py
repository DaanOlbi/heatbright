"""Open the forms of an existing room: all of them, or one part."""

from __future__ import annotations

from typing import Any


async def edit_room(hass: Any, entry: Any, subentry_id: str, part: str = "all") -> Any:
    """The first form of a part of the room ("all": every form, one after another)."""
    result = await entry.start_subentry_reconfigure_flow(hass, subentry_id)
    assert result["step_id"] == "reconfigure"
    return await hass.config_entries.subentries.async_configure(
        result["flow_id"], {"next_step_id": f"edit_{part}"}
    )
