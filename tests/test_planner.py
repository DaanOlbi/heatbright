"""The boiler planner: when a call starts the boiler, and what a floor does ahead."""

from __future__ import annotations

from datetime import UTC, datetime, timedelta

from tests.pure import learning, planner

NOW = datetime(2026, 1, 12, 9, 0, tzinfo=UTC)
WAIT = timedelta(minutes=60)
Call = planner.Call


def _start(calls, running=False, store=0.0, min_load=6.0, now=NOW):
    return planner.decide_start(now, running, calls, store, min_load, WAIT)


def test_small_call_waits_and_then_starts():
    small = Call("bath", 1.0, NOW)
    waiting = _start([small])
    assert (waiting.run, waiting.reason, waiting.until) == (False, "bundle", NOW + WAIT)
    assert _start([small], now=NOW + timedelta(minutes=59)).run is False
    assert _start([small], now=NOW + WAIT).reason == planner.REASON_WAITED


def test_enough_heat_together_starts():
    calls = [Call("a", 2.0, NOW), Call("b", 4.0, NOW)]
    assert _start(calls).reason == planner.REASON_LOAD
    # A floor that needs heat later takes the rest.
    assert _start(calls[1:], store=2.0).reason == planner.REASON_STORE
    assert _start(calls[1:], store=1.9).run is False
    # But a small call alone still waits: the run would end with it.
    assert _start(calls[:1], store=20.0).run is False


def test_urgent_running_and_no_bundling():
    small = Call("a", 1.0, NOW)
    assert _start([Call("a", 1.0, NOW, urgent=True)]).reason == planner.REASON_URGENT
    assert _start([small], running=True).run is True
    assert _start([small], min_load=0.0).run is True
    # Without a call nothing starts, however much the floors would take.
    assert _start([], store=20.0).run is False


def _outlook(indoor, outdoor=0.0, sun=None, s=0.0, target=lambda _m: 21.0, learned=True, **tuning):
    # Rises 0.5 °C/h at full heat, falls 0.3 °C/h at 0 °C outside.
    model = learning.ThermalModel(h=0.8, k=0.3 / 21, s=s, tau=60.0, learned=learned)
    return planner.floor_outlook(
        model,
        indoor,
        0.0,
        0.3,
        0.4,
        target,
        lambda _m: outdoor,
        sun,
        planner.FloorTuning(**tuning),
    )


def test_floor_takes_heat_only_when_it_needs_it_later():
    cold = _outlook(21.0)
    assert cold.needs_heat and cold.can_store
    # Mild outside: it stays warm for 12 hours by itself.
    assert not _outlook(21.0, outdoor=20.9).needs_heat
    # Full: at its ceiling no more goes in.
    assert not _outlook(21.4).can_store


def test_floor_is_filled_towards_a_warmer_level_soon():
    late = _outlook(18.0, target=lambda m: 21.0 if m >= 600 else 18.0)
    soon = _outlook(18.0, target=lambda m: 21.0 if m >= 60 else 18.0)
    assert late.ceiling == 18.4
    assert soon.ceiling == 21.4


def test_a_cool_floor_is_left_to_the_sun():
    bright = _outlook(20.65, sun=lambda _m: 1.0, s=1.0)
    assert bright.sun_helps
    assert not _outlook(20.65, sun=lambda _m: 0.0, s=1.0).sun_helps
    # Too cold already: not left waiting.
    assert not _outlook(20.0, sun=lambda _m: 1.0, s=1.0).sun_helps


def test_nothing_learned_yet_never_above_the_target():
    outlook = _outlook(20.9, learned=False)
    assert (outlook.needs_heat, outlook.can_store, outlook.ceiling) == (True, True, 21.0)
    assert not _outlook(21.0, learned=False).can_store


def test_the_fine_tuning():
    # Falls 0.3 °C/h: 0.6 °C above its band is gone after two hours, not after one.
    assert _outlook(21.2).needs_heat
    assert not _outlook(21.2, horizon=60).needs_heat
    soon = {"target": lambda m: 21.0 if m >= 60 else 18.0}
    assert _outlook(18.0, **soon, early=0).ceiling == 18.4
    # Not left to the sun at all, or longer in the cold for it.
    bright = {"sun": lambda _m: 1.0, "s": 1.0}
    assert not _outlook(20.65, **bright, sun_horizon=0).sun_helps
    assert not _outlook(20.0, **bright).sun_helps
    assert _outlook(20.0, **bright, sun_drop=1.0).sun_helps
    # The rooms must ask for more, or for nothing, before floors take the rest.
    calls = [planner.Call("a", 2.0, NOW)]
    wait = timedelta(minutes=60)
    assert not planner.decide_start(NOW, False, calls, 9.0, 6.0, wait).run
    assert planner.decide_start(NOW, False, calls, 9.0, 6.0, wait, 0.3).reason == "store"
