"""The boiler planner: bundled starts, and floors used as a store (pure Python).

An on / off boiler has no use for a call of one small radiator: it makes more
heat than that radiator can give away, gets hot at once and stops again. So a
start waits until the rooms that ask can take enough heat together, or floors
that will need heat in the coming hours take the rest. No room waits for long:
frost, a cold room, a change by hand and an optimal start go first.

No Home Assistant imports, so it can be unit tested and simulated.
"""

from __future__ import annotations

from collections.abc import Callable, Iterable
from dataclasses import dataclass
from datetime import datetime, timedelta

from .learning import ThermalModel, _q_after

# Step of the predictions over many hours (minutes).
STEP = 10
# Minutes of heating a floor is taken to get when it is filled.
FILL_MINUTES = 30

REASON_LOAD = "load"  # the rooms that ask take enough heat together
REASON_STORE = "store"  # with the floors that need heat later they do
REASON_URGENT = "urgent"  # a room is not left waiting
REASON_WAITED = "waited"  # the longest wait is over
REASON_RUNNING = "running"
REASON_OFF = "off"  # no bundling set

At = Callable[[float], float | None]


@dataclass(frozen=True, slots=True)
class FloorTuning:
    """How a floor is planned (the fine tuning of the house)."""

    # How far ahead (minutes).
    horizon: int = 12 * 60
    # A floor filled now stays a store only this long before a warmer level (minutes).
    early: int = 4 * 60
    # How far ahead a call may be left to the sun (minutes; 0: never).
    sun_horizon: int = 5 * 60
    # °C a floor may fall below its band while the sun is awaited.
    sun_drop: float = 0.2


@dataclass(slots=True)
class Call:
    """A room that asks for heat."""

    room: str
    power: float
    since: datetime
    urgent: bool = False
    wait: float = 1.0  # the part of the longest wait it has


@dataclass(slots=True)
class Start:
    """Whether the boiler runs for the calls, why, and until when it waits."""

    run: bool
    reason: str
    until: datetime | None = None


def decide_start(
    now: datetime,
    running: bool,
    calls: Iterable[Call],
    store_power: float,
    min_load: float,
    max_wait: timedelta,
    share: float = 0.5,
) -> Start:
    """Start now, or wait for more rooms."""
    calls = list(calls)
    if not calls:
        return Start(False, REASON_OFF)
    if min_load <= 0:
        return Start(True, REASON_OFF)
    if running:
        # The heat is there: the rooms that asked are heated to the end.
        return Start(True, REASON_RUNNING)
    if any(call.urgent for call in calls):
        return Start(True, REASON_URGENT)
    load = sum(call.power for call in calls)
    # The run lasts as long as the calls do: a store alone does not make a small
    # call worth a start, so at least a part of the heat (``share``) is asked for.
    if load >= min_load:
        return Start(True, REASON_LOAD)
    if load >= min_load * share and load + store_power >= min_load:
        return Start(True, REASON_STORE)
    until = min(call.since + max_wait * call.wait for call in calls)
    if now >= until:
        return Start(True, REASON_WAITED)
    return Start(False, "bundle", until)


def free_run(
    model: ThermalModel,
    indoor: float,
    q: float,
    outdoor: At,
    sun: At | None,
    minutes: int,
    heating: int = 0,
) -> list[tuple[int, float]]:
    """The room temperature every ``STEP`` minutes: heated for ``heating``, then left alone."""
    result = []
    t = indoor
    for minute in range(0, minutes, STEP):
        q, mean = _q_after(q, 1.0 if minute < heating else 0.0, STEP, model.tau, model.tau_off)
        middle = minute + STEP / 2
        light = sun(middle) if sun is not None and model.s else 0.0
        t += model.rate(t, outdoor(middle), mean, light or 0.0) * STEP / 60
        result.append((minute + STEP, t))
    return result


@dataclass(slots=True)
class FloorOutlook:
    """What a floor does in the coming hours."""

    needs_heat: bool  # left alone it falls below its band within the horizon
    can_store: bool  # it takes heat now without getting too warm
    sun_helps: bool  # a call now can be left to the sun
    ceiling: float  # °C up to which it is filled


def floor_outlook(
    model: ThermalModel,
    indoor: float,
    q: float,
    hysteresis: float,
    store: float,
    target_at: Callable[[float], float],
    outdoor: At,
    sun: At | None,
    tuning: FloorTuning = FloorTuning(),  # noqa: B008 - frozen
) -> FloorOutlook:
    """Plan a floor with its learned model, the schedule, the forecast and the sun."""
    target = target_at(0)
    # A warmer level soon: the floor may be filled towards it already, no earlier than
    # the time it needs anyway (its inertia), so a bedroom is not warm all night.
    ahead = int(min(tuning.early, max(STEP, 2 * model.tau)))
    aim = max(target, *(target_at(m) for m in range(0, ahead + 1, STEP)))
    ceiling = aim + store
    if not model.learned:
        # Nothing known yet: only the last tenths below the target.
        return FloorOutlook(indoor < target, indoor < target, False, target)
    alone = free_run(model, indoor, q, outdoor, sun, tuning.horizon)
    needs = any(t < target_at(m) - hysteresis for m, t in alone)
    filled = free_run(model, indoor, q, outdoor, sun, tuning.horizon // 2, FILL_MINUTES)
    can_store = indoor < ceiling and max(t for _, t in filled) <= ceiling
    sun_helps = False
    soon = [(m, t) for m, t in alone if m <= tuning.sun_horizon]
    if sun is not None and model.s:
        # Never too cold on the way, and back at the target of that moment by itself.
        sun_helps = all(t >= target_at(m) - hysteresis - tuning.sun_drop for m, t in soon) and any(
            t >= target_at(m) for m, t in soon
        )
    return FloorOutlook(needs, can_store, sun_helps, ceiling)
