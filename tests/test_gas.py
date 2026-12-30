"""Gas for heating, boiler starts and degree days."""

from __future__ import annotations

from datetime import UTC, date, datetime, timedelta

import pytest

from tests.pure import gas

NOW = datetime(2026, 1, 12, 0, 0, tzinfo=UTC)
DAY = date(2026, 1, 12)


def _day(tracker, day, smart, outdoor=6.5, m3=5.0):
    """A whole day: an hour of heating, ``m3`` of gas in it."""
    start = datetime(day.year, day.month, day.day, tzinfo=UTC)
    for minute in range(0, 24 * 60, 10):
        now = start + timedelta(minutes=minute)
        tracker.observe(now, day, 600 <= minute < 660, outdoor, smart)
        if minute == 630:
            tracker.read(now, day, (tracker.meter or 0.0) + m3)


def test_heating_and_hot_water_apart():
    t = gas.GasTracker()
    t.read(NOW, DAY, 100.0)
    t.observe(NOW, DAY, False, 5.0, True)
    t.read(NOW, DAY, 100.5)
    assert (t.heating_total, t.other_total) == (0.0, 0.5)
    t.observe(NOW, DAY, True, 5.0, True)
    t.read(NOW + timedelta(minutes=5), DAY, 101.0)
    t.observe(NOW + timedelta(minutes=6), DAY, False, 5.0, True)
    # The value sent just after the stop still holds gas of the heating.
    t.read(NOW + timedelta(minutes=10), DAY, 101.2)
    assert t.heating_total == pytest.approx(0.7)
    t.read(NOW + timedelta(minutes=30), DAY, 101.3)
    assert t.other_total == pytest.approx(0.6)
    assert t.starts_total == 1


def test_meter_replaced_is_not_counted():
    t = gas.GasTracker()
    for value in (5000.0, 3.0, 4000.0):
        t.read(NOW, DAY, value)
    assert (t.heating_total, t.other_total) == (0.0, 0.0)


def test_per_degree_day_with_and_without_the_planner():
    t = gas.GasTracker()
    t.read(NOW, DAY, 0.0)
    for i in range(4):
        _day(t, DAY + timedelta(days=i), smart=i >= 2, m3=5.0 if i < 2 else 4.0)
    today = DAY + timedelta(days=4)
    # 6.5 °C outside: 10 degree days a day.
    assert t.per_degree_day(today, 60, False) == pytest.approx(0.5, abs=0.01)
    assert t.per_degree_day(today, 60, True) == pytest.approx(0.4, abs=0.01)
    assert t.per_degree_day(today) == pytest.approx(0.45, abs=0.01)
    # Today is not whole yet.
    assert t.per_degree_day(DAY) is None
    again = gas.GasTracker.from_dict(t.as_dict())
    assert again.history() == t.history()
    assert again.starts_total == 4
