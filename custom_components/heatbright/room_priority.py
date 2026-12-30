"""The priority of a room: from its settings, its schedule of priorities or chosen by hand.

Part of :class:`~.room.Room` (a mixin): the methods use the state the room keeps.
"""

from __future__ import annotations

import logging
from datetime import datetime
from typing import TYPE_CHECKING, Any

from homeassistant.util import dt as dt_util

from .const import (
    CONF_PRIORITY,
    CONF_PRIORITY_LOW_FROM,
    CONF_PRIORITY_SCHEDULE,
    CONF_PRIORITY_YIELD,
    CONF_ROOM_YIELD,
    RULE_OPTIMAL_START,
    RULE_OVERRIDE,
)
from .priority import (
    HIGH,
    LOW,
    NEEDS_UNTIL,
    NORMAL,
    PRIORITIES,
    RANK,
    Claim,
    Priorities,
    parse_priorities,
)
from .schedule import ScheduleError

if TYPE_CHECKING:
    from .house import House
    from .schedule import ScheduleState

_LOGGER = logging.getLogger(__name__)

# The adjustment of the target of a room that leaves the heat to another one.
OFFSET_PRIORITY = "priority"


class RoomPriority:
    """Which rooms come first (mixin of the room)."""

    house: House
    priorities: Priorities
    priority_choice: str | None
    _low_starts: bool
    schedule_state: ScheduleState | None

    def apply_priorities(self) -> None:
        """Read the settings again (also in place, without a reload)."""
        base = self.config.get(CONF_PRIORITY)
        try:
            slots = parse_priorities(self.config.get(CONF_PRIORITY_SCHEDULE))
        except ScheduleError as err:
            _LOGGER.warning("%s: schedule of priorities not used: %s", self.name, err)
            slots = {}
        self.priorities = Priorities(base if base in PRIORITIES else NORMAL, slots)

    @property
    def priority(self) -> str:
        """The priority now."""
        if self.priority_choice in PRIORITIES:
            return self.priority_choice
        return self.priorities.at(dt_util.now(), self.house.is_workday)

    @property
    def working_priority(self) -> str:
        """The priority the heat is divided by.

        A room that heats early for the next time of its schedule has the priority
        of that time already, when higher: a living room that is first from 6 h on
        must be warm at 6 h, also when it is last during the night.
        """
        now = self.priority
        state = self.schedule_state
        if self.priority_choice is not None or self.rule != RULE_OPTIMAL_START:
            return now
        if state is None or state.next_change is None:
            return now
        moment = dt_util.as_local(state.next_change)
        return max(now, self.priorities.at(moment, self.house.is_workday), key=RANK.__getitem__)

    def priority_change(self, now: datetime) -> datetime | None:
        """When the schedule gives another priority."""
        if self.priority_choice is not None:
            return None
        return self.priorities.next_change(dt_util.as_local(now), self.house.is_workday)

    async def async_choose_priority(self, choice: str | None) -> None:
        """A priority by hand, until another one is chosen (None: by the settings)."""
        self.priority_choice = choice if choice in PRIORITIES else None
        await self.house.async_evaluate_or_notify()

    @property
    def yields(self) -> bool:
        """The room leaves the heat to a room of a higher priority."""
        return self.id in self.house.yielding_rooms

    @property
    def yield_degrees(self) -> float:
        """How much the room gives way: its own setting, else the one of the house."""
        own = self.config.get(CONF_ROOM_YIELD)
        return float(self.house.options[CONF_PRIORITY_YIELD] if own is None else own)

    def _priority_offset(self) -> list[tuple[str, float]]:
        """How much lower the target is meanwhile."""
        degrees = self.yield_degrees
        return [(OFFSET_PRIORITY, -degrees)] if self.yields and degrees > 0 else []

    def _own_gap(self) -> float | None:
        """Degrees below the target the room has without yielding."""
        gap = self.temperature_gap()
        if gap is None or self.decision is None:
            return None
        yielded = sum(delta for label, delta in self.decision.offsets if label == OFFSET_PRIORITY)
        return round(gap - yielded, 2)

    def claim(self) -> Claim:
        """What the room asks, for dividing the heat."""
        return Claim(
            self.id,
            RANK[self.working_priority],
            self.power,
            self.heat_demand,
            self._own_gap(),
            self.rule == RULE_OVERRIDE or self.frost_demand or not self.can_yield,
        )

    @property
    def can_yield(self) -> bool:
        """The room has something to close (a valve or a relay), and may give way."""
        return self.uses_house_source and not self.follows_source and self.yield_degrees > 0

    def left_for_priority(self) -> bool:
        """A room of low priority does not start the heat source for itself yet.

        It takes heat while the source runs for others. Clearly cold it does
        start it, and then until it is warm.
        """
        if self.working_priority != LOW or self.frost_demand or self.rule == RULE_OVERRIDE:
            self._low_starts = False
            return False
        gap = self._own_gap()
        if gap is None or gap >= float(self.house.options[CONF_PRIORITY_LOW_FROM]):
            self._low_starts = True
        elif gap <= NEEDS_UNTIL:
            self._low_starts = False
        return not self._low_starts

    @property
    def is_first(self) -> bool:
        """A room of high priority."""
        return self.working_priority == HIGH

    def priority_details(self) -> dict[str, Any]:
        """For the card and automations."""
        now = dt_util.now()
        change = self.priority_change(dt_util.utcnow())
        return {
            "priority": self.priority,
            "priority_choice": self.priority_choice or "auto",
            "priority_base": self.priorities.base,
            "priority_schedule": {
                name: [{"time": s.time_str, "priority": s.preset} for s in slots]
                for name, slots in self.priorities.slots.items()
            },
            "priority_today": self.priorities.today(now, self.house.is_workday),
            "priority_next": change.isoformat() if change else None,
            "priority_yields": self.yields,
        }
