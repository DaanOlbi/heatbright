"""Priorities of the rooms: which one gets the heat first, and when (pure Python).

A room has a priority (high, normal or low) and optionally a schedule of
priorities, e.g. a bedroom that matters at night and a living room by day::

    22:00 high, 07:00 low
    weekend: 23:00 high, 09:00 low

A line without a name is for every day; ``workday``, ``weekend`` and
``mon`` ... ``sun`` are for those days (the most precise one applies). Before
the first time of a day the last priority of the day before goes on.

No Home Assistant imports, so it can be unit tested and simulated.
"""

from __future__ import annotations

import re
from collections.abc import Callable, Iterable
from dataclasses import dataclass, field
from datetime import date, datetime, time, timedelta

from .const import WEEKDAYS
from .schedule import ScheduleError, Slot, parse_schedule

HIGH = "high"
NORMAL = "normal"
LOW = "low"
PRIORITIES = [HIGH, NORMAL, LOW]
RANK = {LOW: 0, NORMAL: 1, HIGH: 2}
# The words of the forms in Dutch are understood too.
_WORDS = {"hoog": HIGH, "normaal": NORMAL, "laag": LOW}

ALL_DAYS = "all"
DAY_NAMES = (ALL_DAYS, "workday", "weekend", *WEEKDAYS)

# A room gets priority from this far below its target (°C), until it is this close.
NEEDS_FROM = 0.5
NEEDS_UNTIL = 0.1
# A room of low priority starts the heat source for itself only from this far below (°C).
LOW_STARTS_FROM = 1.0
# The part of the longest wait, and of the largest drop, a room of high priority has.
HIGH_WAIT = 0.25
HIGH_DROP = 0.75

IsWorkday = Callable[[date], bool]


def parse_priorities(text: str | None) -> dict[str, list[Slot]]:
    """The schedule of priorities by kind of day (empty: none)."""
    lines = []
    for raw in (text or "").splitlines():
        line = raw.split("#", 1)[0].strip()
        if not line:
            continue
        if re.match(r"^\d{1,2}:\d{2}\s", line):
            line = f"{ALL_DAYS}: {line}"
        for word, level in _WORDS.items():
            line = re.sub(rf"\b{word}\b", level, line, flags=re.IGNORECASE)
        lines.append(line)
    if not lines:
        return {}
    parsed = parse_schedule("\n".join(lines), PRIORITIES)
    for name in parsed:
        if name not in DAY_NAMES:
            raise ScheduleError(f"Unknown day '{name}' (valid: {', '.join(DAY_NAMES)})")
    return parsed


def format_priorities(slots: dict[str, list[Slot]]) -> str:
    """Back to the text."""
    return "\n".join(
        ("" if name == ALL_DAYS else f"{name}: ")
        + ", ".join(f"{s.time_str} {s.preset}" for s in line)
        for name, line in slots.items()
    )


@dataclass(slots=True)
class Priorities:
    """The priority of one room over time."""

    base: str = NORMAL
    slots: dict[str, list[Slot]] = field(default_factory=dict)

    def _day(self, day: date, workday: IsWorkday) -> list[Slot]:
        """The times of a day."""
        for name in (WEEKDAYS[day.weekday()], "workday" if workday(day) else "weekend", ALL_DAYS):
            if name in self.slots:
                return self.slots[name]
        return []

    def _changes(
        self, start: date, days: int, workday: IsWorkday, now: datetime
    ) -> list[tuple[datetime, str]]:
        """Every time in those days, in the time zone of ``now``."""
        result = []
        for i in range(days):
            day = start + timedelta(days=i)
            for slot in self._day(day, workday):
                clock = time(slot.minute // 60, slot.minute % 60)
                result.append((datetime.combine(day, clock, now.tzinfo), slot.preset))
        return result

    def at(self, now: datetime, workday: IsWorkday) -> str:
        """The priority at a local time."""
        before = [
            p for t, p in self._changes(now.date() - timedelta(days=7), 8, workday, now) if t <= now
        ]
        return before[-1] if before else self.base

    def next_change(self, now: datetime, workday: IsWorkday) -> datetime | None:
        """The next time the priority becomes another one (within a week)."""
        current = self.at(now, workday)
        for moment, priority in self._changes(now.date(), 8, workday, now):
            if moment > now and priority != current:
                return moment
        return None

    def today(self, now: datetime, workday: IsWorkday) -> list[dict[str, str]]:
        """Today from midnight, for the card."""
        midnight = datetime.combine(now.date(), time(0), now.tzinfo)
        result = [{"time": "00:00", "priority": self.at(midnight, workday)}]
        for slot in self._day(now.date(), workday):
            if slot.minute and slot.preset != result[-1]["priority"]:
                result.append({"time": slot.time_str, "priority": slot.preset})
        return result


@dataclass(slots=True)
class Claim:
    """A room on the heat source, for dividing the heat."""

    room: str
    rank: int
    power: float
    calling: bool
    gap: float | None  # °C below its own target, without what it yields
    fixed: bool = False  # never yields (a manual change, frost protection)


def needing(claims: Iterable[Claim], before: set[str]) -> set[str]:
    """The rooms clearly below their target, until they are almost there."""
    return {
        c.room
        for c in claims
        if c.gap is not None and c.gap >= (NEEDS_UNTIL if c.room in before else NEEDS_FROM)
    }


def yielding(
    claims: Iterable[Claim], needy: set[str], min_load: float, always: float = 0.0
) -> set[str]:
    """The rooms that leave the heat to one of a higher priority.

    The lowest priority first, then the warmest. The rooms that go on must take the
    least load of the heat source together (``min_load``; ``always``: what loops without
    a valve take): else it would only start and stop more, with heat to spare.
    """
    claims = list(claims)
    top = max((c.rank for c in claims if c.room in needy), default=0)
    load = always + sum(c.power for c in claims if c.calling)
    result = set()
    for c in sorted(claims, key=lambda c: (c.rank, c.gap if c.gap is not None else 0.0)):
        if c.rank >= top or c.fixed:
            continue
        if c.calling:
            if min_load > 0 and load - c.power < min_load:
                continue
            load -= c.power
        result.add(c.room)
    return result
