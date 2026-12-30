"""What the boiler planner needs of a room: its power, a floor as a store, a second heating.

Part of :class:`~.room.Room` (a mixin): the methods use the state the room
keeps (``self``), set up in ``Room.__init__``.
"""

from __future__ import annotations

from collections.abc import Callable
from datetime import datetime, timedelta
from typing import TYPE_CHECKING

from homeassistant.const import ATTR_ENTITY_ID, ATTR_TEMPERATURE, STATE_ON
from homeassistant.core import State

from .const import (
    CONF_EMITTER,
    CONF_FAST_BELOW,
    CONF_FAST_CLIMATES,
    CONF_FAST_MIN_OUTDOOR,
    CONF_FAST_REST,
    CONF_FAST_ROLE,
    CONF_FAST_SWITCHES,
    CONF_FAST_USES_SOURCE,
    CONF_FLOOR_EARLY_HOURS,
    CONF_FLOOR_HOURS,
    CONF_HEAT_POWER,
    CONF_HYSTERESIS,
    CONF_PASSIVE_POWER,
    CONF_PRIORITY_HIGH_DROP,
    CONF_STORE_DEGREES,
    CONF_SUN_DROP,
    CONF_SUN_HOURS,
    EMITTER_POWER,
    FAST_ROLE_FIRST,
    RULE_MODE_OFF,
    RULE_OPTIMAL_START,
    RULE_OUT_OF_SEASON,
    RULE_OVERRIDE,
    RULE_PAUSE,
    RULE_SCHEDULE,
    RULE_STARTING,
    RULE_SUMMER,
    RULE_WINDOW,
    SLOW_EMITTERS,
    SOURCE_CLIMATE,
    SOURCE_SWITCH,
)
from .engine import KIND_OFF
from .planner import FloorOutlook, FloorTuning, floor_outlook
from .util import as_list, climate_temp, from_celsius, heat_mode, system_unit, valid

if TYPE_CHECKING:
    from .house import House

# The second heating helps until this close to the target (°C).
FAST_OFF = 0.1
# A radiator valve that does not take the value is not asked again sooner.
FAST_RETRY = timedelta(minutes=10)


class RoomFloor:
    """The planner side of a room (mixin of the room)."""

    house: House

    @property
    def is_floor(self) -> bool:
        """The room is heated by its floor, wall or ceiling (slow, and it stores heat)."""
        return self.config.get(CONF_EMITTER) in SLOW_EMITTERS

    @property
    def power(self) -> float:
        """The heat the room takes (kW), as filled in, else a usual value."""
        value = float(self.config.get(CONF_HEAT_POWER) or 0)
        return value if value > 0 else EMITTER_POWER[self.config[CONF_EMITTER]]

    @property
    def passive_power(self) -> float:
        """The heat (kW) the room takes unasked while the heat source runs."""
        if not self.uses_house_source:
            return 0.0
        value = float(self.config.get(CONF_PASSIVE_POWER) or 0)
        if self.follows_source and self.circuit is None and not self.heat_demand:
            value += self.power  # no valve: its heating runs along for others
        return value

    def _target_ahead(self, now: datetime) -> Callable[[float], float]:
        """The target so many minutes from now: the one of now, moved with the schedule."""
        target = self.target_temperature
        assert target is not None
        steps: list[tuple[float, float]] = []
        if self.rule in (RULE_SCHEDULE, RULE_OPTIMAL_START) and self.schedule_state is not None:
            base = self.level_temp(self.schedule_state.preset)
            if self.rule == RULE_OPTIMAL_START and self.schedule_state.next_preset:
                base = self.level_temp(self.schedule_state.next_preset)
            for item in self.plan(now, max(12.0, float(self.house.options[CONF_FLOOR_HOURS])))[1:]:
                level = self.level_temp(item["preset"])
                if level is None or base is None:
                    continue
                at = (datetime.fromisoformat(item["at"]) - now).total_seconds() / 60
                # The adjustments of now (weather, price) stay.
                steps.append((at, target + level - base))

        def ahead(minute: float) -> float:
            value = target
            for at, temperature in steps:
                if at <= minute:
                    value = temperature
            return value

        return ahead

    def outlook(self, now: datetime) -> FloorOutlook | None:
        """The plan of a floor for the coming hours (None: not a floor, or it cannot be planned)."""
        if (
            not self.is_floor
            or self.current_temp is None
            or self.target_temperature is None
            or self.decision is None
            or self.decision.target.kind == KIND_OFF
            or self.rule not in (RULE_SCHEDULE, RULE_OPTIMAL_START)
            or self.window_open
            or self.other_heat is not None
        ):
            return None
        options = self.house.options
        return floor_outlook(
            self.learner.model,
            self.current_temp,
            self.learner.q,
            float(self.config[CONF_HYSTERESIS]),
            float(self.config.get(CONF_STORE_DEGREES) or 0.0),
            self._target_ahead(now),
            self.house.outdoor_at(now),
            self.house.sun_ahead(now),
            FloorTuning(
                int(float(options[CONF_FLOOR_HOURS]) * 60),
                int(float(options[CONF_FLOOR_EARLY_HOURS]) * 60),
                int(float(options[CONF_SUN_HOURS]) * 60),
                float(options[CONF_SUN_DROP]),
            ),
        )

    @property
    def can_store(self) -> bool:
        """A floor on the heat source that the integration can open (relay or thermostat)."""
        return (
            self.is_floor
            and self.source in (SOURCE_CLIMATE, SOURCE_SWITCH)
            and not self.follows_source
            and self.uses_house_source
            and not self.sensor_failed
        )

    def store_wanted(self, now: datetime, active: bool) -> bool:
        """The floor takes heat that is made anyway: it needs it later today."""
        if not self.can_store or self.yields or (self.heat_demand and not active):
            return False
        gap = self.temperature_gap()
        if gap is not None and gap >= float(self.config[CONF_HYSTERESIS]):
            return False  # cold by now (a warmer level): it asks itself, and holds the boiler
        outlook = self.outlook(now)
        if outlook is None:
            return False
        # Once open it goes on until it is full: the forecast changes a little each time.
        return outlook.can_store and (active or outlook.needs_heat)

    def left_to_sun(self, now: datetime) -> bool:
        """A call of a cool floor that the sun will answer (never one already heating)."""
        if self.heating or not self.is_floor or self.rule != RULE_SCHEDULE:
            return False
        outlook = self.outlook(now)
        return outlook is not None and outlook.sun_helps

    def is_urgent(self, max_drop: float) -> bool:
        """The room is not left waiting for others."""
        if self.frost_demand or self.rule in (RULE_OVERRIDE, RULE_OPTIMAL_START):
            return True
        if self.fast_on and self.fast_uses_source:
            return True
        gap = self.temperature_gap()
        high = float(self.house.options[CONF_PRIORITY_HIGH_DROP])
        return gap is None or gap >= max_drop * (high / 100 if self.is_first else 1.0)

    # -- the second heating of a room ---------------------------------------
    @property
    def fast_climates(self) -> list[str]:
        """The thermostats of the second heating (radiator valves, an air conditioner)."""
        return as_list(self.config.get(CONF_FAST_CLIMATES))

    @property
    def fast_switches(self) -> list[str]:
        """The switches of the second heating (an electric heater, a zone valve)."""
        return as_list(self.config.get(CONF_FAST_SWITCHES))

    @property
    def fast_uses_source(self) -> bool:
        """The second heating gets its heat from the heat source of the house."""
        return self.uses_house_source and bool(self.config.get(CONF_FAST_USES_SOURCE, True))

    def _fast_off(self) -> bool:
        """The room is not to be heated now."""
        return (
            self.decision is None
            or self.decision.target.kind == KIND_OFF
            or self.target_temperature is None
            or self.rule in (RULE_WINDOW, RULE_MODE_OFF, RULE_SUMMER, RULE_OUT_OF_SEASON)
        )

    @property
    def fast_first(self) -> bool:
        """It is mild enough for the second heating to heat the room alone."""
        if (
            self.config.get(CONF_FAST_ROLE) != FAST_ROLE_FIRST
            or not (self.fast_climates or self.fast_switches)
            or self.fast_uses_source
            or self._fast_off()
        ):
            return False
        outdoor = self.house.outdoor_now
        return outdoor is not None and outdoor >= float(self.config[CONF_FAST_MIN_OUTDOOR])

    def left_to_fast(self) -> bool:
        """The heat source is not started for the room: its second heating does it.

        Not when that falls short (or none of its devices answers), nor for frost.
        """
        if not self.fast_first or self.frost_demand:
            return False
        if not any(
            valid(self.hass.states.get(e)) for e in (*self.fast_climates, *self.fast_switches)
        ):
            return False
        gap = self.temperature_gap()
        if gap is None or gap >= float(self.config[CONF_FAST_BELOW]):
            self._fast_short = True
        elif gap <= FAST_OFF:
            self._fast_short = False
        # Once the heat source was needed it goes on until the room is warm.
        return not self._fast_short

    async def _async_fast_heating(self, now: datetime) -> None:
        """Run the second heating: only while the first is too slow, or first when it is mild."""
        if not (self.fast_climates or self.fast_switches) or self.rule in (
            RULE_PAUSE,
            RULE_STARTING,
        ):
            self.fast_on = False
            return
        off = self._fast_off()
        # Radiator valves rest this far below the target: they still help when the floor fails.
        rest = float(self.config[CONF_FAST_REST])
        gap = None if off else self.temperature_gap()
        first = self.fast_first
        if gap is None or gap <= (-FAST_OFF if first else FAST_OFF):
            self.fast_on = False
        elif gap >= (FAST_OFF if first else float(self.config[CONF_FAST_BELOW])):
            self.fast_on = True
        for entity_id in self.fast_switches:
            await self._async_fast_switch(entity_id, now)
        for entity_id in self.fast_climates:
            state = self.hass.states.get(entity_id)
            if not valid(state):
                continue
            assert state is not None
            if self.fast_uses_source:
                if off:
                    wanted = self.frost_temp()
                elif self.fast_on:
                    wanted = self.max_temp()
                else:
                    wanted = max(self.frost_temp(), self.target_temperature - rest)
                await self._async_fast_climate(entity_id, state, wanted, now)
            elif self.fast_on:
                self.fast_started.add(entity_id)
                await self._async_fast_climate(entity_id, state, self.target_temperature, now)
            elif entity_id in self.fast_started:
                # Only what was started here is stopped: an air conditioner that cools,
                # or was turned on by hand, is left alone.
                mode = heat_mode(state.attributes.get("hvac_modes"))
                if state.state != mode:
                    self.fast_started.discard(entity_id)
                elif self._fast_again(entity_id, "off", now):
                    await self._call(
                        "climate", "set_hvac_mode", {ATTR_ENTITY_ID: entity_id, "hvac_mode": "off"}
                    )

    def _fast_again(self, entity_id: str, value: float | str, now: datetime) -> bool:
        """A command is due: a new one, or one that was not followed for a while."""
        sent = self._fast_sent.get(entity_id)
        if sent is not None and sent[0] == value and now - sent[1] < FAST_RETRY:
            return False
        self._fast_sent[entity_id] = (value, now)
        return True

    async def _async_fast_switch(self, entity_id: str, now: datetime) -> None:
        """An electric heater or a valve: on while it helps, off when it was started here."""
        state = self.hass.states.get(entity_id)
        if not valid(state):
            return
        assert state is not None
        is_on = state.state == STATE_ON
        if self.fast_on:
            self.fast_started.add(entity_id)
        elif not is_on:
            self.fast_started.discard(entity_id)
        if is_on == self.fast_on or (is_on and entity_id not in self.fast_started):
            return
        if self._fast_again(entity_id, "on" if self.fast_on else "off", now):
            await self._call(
                entity_id.split(".")[0],
                "turn_on" if self.fast_on else "turn_off",
                {ATTR_ENTITY_ID: entity_id},
            )

    async def _async_fast_climate(
        self, entity_id: str, state: State, wanted: float, now: datetime
    ) -> None:
        """Heat with a thermostat of the second heating at ``wanted``."""
        value = min(
            max(wanted, climate_temp(self.hass, state, "min_temp") or wanted),
            climate_temp(self.hass, state, "max_temp") or wanted,
        )
        actual = climate_temp(self.hass, state, ATTR_TEMPERATURE)
        step = float(state.attributes.get("target_temp_step") or 0.5)
        mode = heat_mode(state.attributes.get("hvac_modes"))
        if state.state == mode and actual is not None and abs(actual - value) <= step:
            self._fast_sent.pop(entity_id, None)
            return
        if not self._fast_again(entity_id, value, now):
            return
        if state.state != mode:
            await self._call(
                "climate", "set_hvac_mode", {ATTR_ENTITY_ID: entity_id, "hvac_mode": mode}
            )
        shown = from_celsius(value, system_unit(self.hass))
        await self._call(
            "climate",
            "set_temperature",
            {ATTR_ENTITY_ID: entity_id, ATTR_TEMPERATURE: round(shown, 1)},
        )
