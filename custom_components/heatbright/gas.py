"""Gas and boiler starts: how much the heating uses, per degree day (pure Python).

The gas meter also counts hot water and cooking. Gas that arrives while the
heat source did not run since the reading before is counted apart (*other*);
the rest is taken as heating. The digital meter sends a value every 5 minutes
at best, so hot water made while the boiler also heats is counted as heating.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import date, datetime, timedelta
from typing import Any

# Belgian degree days: the heating is taken to be needed below 16.5 °C.
DEGREE_DAY_BASE = 16.5
MAX_DAYS = 400
# A meter replaced or reset, or a wrong unit: more than this at once is not counted (m³).
MAX_STEP = 50.0
# A value sent this long after the heat source stopped may still hold gas it burned.
METER_DELAY = timedelta(minutes=6)

DAY_KEYS = ("gas", "other", "starts", "burn_s", "degree_s", "seconds", "smart_s")


@dataclass(slots=True)
class GasTracker:
    """Totals and one record per local day."""

    meter: float | None = None
    heating_total: float = 0.0
    other_total: float = 0.0
    starts_total: int = 0
    days: dict[str, dict[str, float]] = field(default_factory=dict)
    running: bool | None = None
    last_ran: datetime | None = None
    last: datetime | None = None

    def day(self, today: date) -> dict[str, float]:
        """The record of a day, made when new; the oldest ones are dropped."""
        key = today.isoformat()
        if key not in self.days:
            self.days[key] = dict.fromkeys(DAY_KEYS, 0.0)
            for old in sorted(self.days)[:-MAX_DAYS]:
                del self.days[old]
        return self.days[key]

    def observe(
        self,
        now: datetime,
        today: date,
        running: bool | None,
        outdoor: float | None,
        smart: bool,
        base: float = DEGREE_DAY_BASE,
    ) -> None:
        """Account the time since the last look, and a start of the heat source."""
        record = self.day(today)
        if self.last is not None:
            seconds = (now - self.last).total_seconds()
            # A gap (Home Assistant was off) is not known: not counted.
            if 0 < seconds <= 1800:
                if self.running:
                    record["burn_s"] += seconds
                if outdoor is not None:
                    record["seconds"] += seconds
                    record["degree_s"] += max(0.0, base - outdoor) * seconds
                if smart:
                    record["smart_s"] += seconds
        if running and self.running is False:
            self.starts_total += 1
            record["starts"] += 1
        if running or self.running:
            self.last_ran = now
        if running is not None:
            self.running = running
        self.last = now

    def read(self, now: datetime, today: date, value: float) -> None:
        """A new value of the gas meter (m³, a total)."""
        previous, self.meter = self.meter, value
        if previous is None or not 0 < value - previous <= MAX_STEP:
            return
        used = value - previous
        record = self.day(today)
        if self.running or (self.last_ran is not None and now - self.last_ran <= METER_DELAY):
            self.heating_total += used
            record["gas"] += used
        else:
            self.other_total += used
            record["other"] += used

    def per_degree_day(self, today: date, days: int = 7, smart: bool | None = None) -> float | None:
        """m³ of heating per degree day over the last whole days with enough data.

        ``smart``: only the days that ran with the planner on (or off) all day.
        """
        gas = degree_days = 0.0
        used = 0
        for key in sorted(self.days, reverse=True):
            if used >= days:
                break
            if key >= today.isoformat():
                continue
            record = self.days[key]
            # At least 20 hours known, and cold enough to say something.
            if record["seconds"] < 72000 or record["degree_s"] / 86400 < 1:
                continue
            if smart is not None:
                share = record["smart_s"] / record["seconds"]
                if (share < 0.95) if smart else (share > 0.05):
                    continue
            gas += record["gas"]
            degree_days += record["degree_s"] / record["seconds"]
            used += 1
        return gas / degree_days if degree_days and gas else None

    def history(self, count: int = 31) -> list[dict[str, Any]]:
        """The last days, for a table or a chart."""
        result = []
        for key in sorted(self.days)[-count:]:
            r = self.days[key]
            known = r["seconds"] > 0
            result.append(
                {
                    "date": key,
                    "gas_m3": round(r["gas"], 3),
                    "other_m3": round(r["other"], 3),
                    "starts": int(r["starts"]),
                    "burn_hours": round(r["burn_s"] / 3600, 2),
                    "degree_days": round(r["degree_s"] / r["seconds"], 2) if known else None,
                    "smart": round(r["smart_s"] / r["seconds"], 2) if known else None,
                }
            )
        return result

    def as_dict(self) -> dict[str, Any]:
        """To save."""
        return {
            "meter": self.meter,
            "heating_total": round(self.heating_total, 4),
            "other_total": round(self.other_total, 4),
            "starts_total": self.starts_total,
            "days": {k: {n: round(v, 4) for n, v in d.items()} for k, d in self.days.items()},
        }

    @classmethod
    def from_dict(cls, data: dict[str, Any] | None) -> GasTracker:
        """As saved."""
        data = data or {}
        return cls(
            meter=data.get("meter"),
            heating_total=float(data.get("heating_total", 0.0)),
            other_total=float(data.get("other_total", 0.0)),
            starts_total=int(data.get("starts_total", 0)),
            days={
                str(k): {n: float(d.get(n, 0.0)) for n in DAY_KEYS}
                for k, d in (data.get("days") or {}).items()
            },
        )
