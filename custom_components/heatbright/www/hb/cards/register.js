// The small cards of HeatBright, for the card picker and the dashboards.

import { BoilerCard } from "./boiler.js";
import { GasCard } from "./gas.js";
import { PriorityCard } from "./priority.js";
import { StatusCard } from "./status.js";
import { CARD_TEXT, cardText } from "./texts.js";

export const SMALL_CARDS = { status: StatusCard, boiler: BoilerCard, gas: GasCard, priority: PriorityCard };

/** Define the tags (again after a replaced registry, see card.js). */
export const registerSmallCards = () => {
  for (const [name, Card] of Object.entries(SMALL_CARDS)) {
    const tag = `heatbright-${name}-card`;
    try {
      // A class can be defined only once, so the tag gets its own subclass.
      if (!window.customElements.get(tag)) window.customElements.define(tag, class extends Card {});
    } catch (err) {
      console.warn(`${tag}: could not register on the current registry`, err);
    }
  }
};

/** List them in the card picker. */
export const listSmallCards = () => {
  const hass = document.querySelector("home-assistant")?.hass || { language: navigator.language.split("-")[0] };
  window.customCards = window.customCards || [];
  for (const name of Object.keys(SMALL_CARDS)) {
    const type = `heatbright-${name}-card`;
    if (window.customCards.some((c) => c.type === type)) continue;
    window.customCards.push({
      type,
      name: cardText(hass, `${name}_name`),
      description: cardText(hass, `${name}_desc`),
      preview: true,
      documentationURL: "https://github.com/DaanOlbi/heatbright",
    });
  }
};

export { CARD_TEXT };
