"""The priorities of rooms: their schedule, and which rooms leave the heat to others."""

from __future__ import annotations

from datetime import UTC, date, datetime

import pytest

from tests.pure import priority, schedule

Claim = priority.Claim
HIGH, NORMAL, LOW = 2, 1, 0


def workday(day: date) -> bool:
    return day.weekday() < 5


def _p(text, base="normal"):
    return priority.Priorities(base, priority.parse_priorities(text))


def _at(p, *when):
    return p.at(datetime(*when, tzinfo=UTC), workday)


def test_night_and_day():
    bedroom = _p("22:00 hoog, 07:00 laag")
    # Monday 12 January 2026.
    assert _at(bedroom, 2026, 1, 12, 3, 0) == "high"  # still that of yesterday evening
    assert _at(bedroom, 2026, 1, 12, 7, 0) == "low"
    assert _at(bedroom, 2026, 1, 12, 21, 59) == "low"
    assert _at(bedroom, 2026, 1, 12, 22, 0) == "high"
    change = bedroom.next_change(datetime(2026, 1, 12, 23, 0, tzinfo=UTC), workday)
    assert change == datetime(2026, 1, 13, 7, 0, tzinfo=UTC)
    assert bedroom.today(datetime(2026, 1, 12, 12, 0, tzinfo=UTC), workday) == [
        {"time": "00:00", "priority": "high"},
        {"time": "07:00", "priority": "low"},
        {"time": "22:00", "priority": "high"},
    ]


def test_most_precise_day_applies():
    p = _p("07:00 high\nweekend: 09:00 low\nsun: 10:00 normal")
    assert _at(p, 2026, 1, 16, 12, 0) == "high"  # Friday
    assert _at(p, 2026, 1, 17, 8, 0) == "high"  # Saturday before its first time
    assert _at(p, 2026, 1, 17, 12, 0) == "low"
    assert _at(p, 2026, 1, 18, 12, 0) == "normal"


def test_without_schedule_and_text_kept():
    assert _at(_p("", "low"), 2026, 1, 12, 12, 0) == "low"
    assert _p("").next_change(datetime(2026, 1, 12, tzinfo=UTC), workday) is None
    text = "07:00 low, 22:00 high\nweekend: 09:00 low"
    assert priority.format_priorities(priority.parse_priorities(text)) == text


@pytest.mark.parametrize("text", ["25:00 high", "07:00 urgent", "holiday: 07:00 high"])
def test_wrong_text(text):
    with pytest.raises(schedule.ScheduleError):
        priority.parse_priorities(text)


def test_warmer_rooms_leave_the_heat():
    claims = [
        Claim("bed", HIGH, 1.5, True, 0.8),
        Claim("living", LOW, 4.0, True, 0.3),
        Claim("office", NORMAL, 1.5, True, 0.4),
    ]
    needy = priority.needing(claims, set())
    assert needy == {"bed"}
    assert priority.yielding(claims, needy, 0.0) == {"living", "office"}
    # The boiler needs 3 kW: the living room leaves its heat, the office helps to take it.
    assert priority.yielding(claims, needy, 3.0) == {"living"}
    # And 6 kW: nobody, there is heat enough.
    assert priority.yielding(claims, needy, 6.0) == set()
    # A loop without a valve takes heat too.
    assert priority.yielding(claims, needy, 6.0, 1.0) == {"office"}


def test_nobody_yields_to_an_equal_or_when_fixed():
    claims = [
        Claim("a", NORMAL, 1.0, True, 1.0),
        Claim("b", NORMAL, 1.0, True, 0.3),
        Claim("c", LOW, 1.0, True, 0.3, fixed=True),
    ]
    assert priority.yielding(claims, {"a"}, 0.0) == set()
    assert priority.yielding(claims, set(), 0.0) == set()


def test_needs_until_almost_warm():
    room = [Claim("a", HIGH, 1.0, True, 0.3)]
    assert priority.needing(room, set()) == set()
    assert priority.needing(room, {"a"}) == {"a"}
    assert priority.needing([Claim("a", HIGH, 1.0, True, 0.05)], {"a"}) == set()
