// The look of HeatBright: its own colours and letters, light and dark. With the look
// "Home Assistant" (options of the house, Display) everything follows the theme of the user.
// Every --hb-* variable of a theme still wins.

const FAMILY = "HB Inter";
let fonts = false;

/** The letters (Inter, SIL Open Font License), served with the cards; read once they are used. */
const addFonts = () => {
  if (fonts || typeof FontFace === "undefined" || !document.fonts) return;
  fonts = true;
  const face = (file, unicodeRange) =>
    document.fonts.add(
      new FontFace(FAMILY, `url(${new URL(`../fonts/${file}`, import.meta.url)}) format("woff2")`, { weight: "100 900", display: "swap", ...(unicodeRange ? { unicodeRange } : {}) })
    );
  try {
    face("inter-ext.woff2", "U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF");
    face("inter.woff2");
  } catch (_err) {
    // The letters of the page are used.
  }
};

/** Give an element the look chosen in the house (``display`` of its Presence sensor). */
export const applyLook = (el, display, hass) => {
  const own = display?.look !== "home_assistant";
  const mode = display?.look_mode;
  const dark = own && (mode === "light" || mode === "dark") ? mode === "dark" : !!hass?.themes?.darkMode;
  el.toggleAttribute("own", own);
  el.toggleAttribute("dark", dark);
  if (!own) {
    el.style.removeProperty("--y");
    el.style.removeProperty("--on-y");
    return { own, dark };
  }
  addFonts();
  const rgb = Array.isArray(display?.accent) && display.accent.length === 3 ? display.accent.map((c) => Math.min(255, Math.max(0, Number(c) || 0))) : [254, 214, 9];
  const lin = rgb.map((c) => (c / 255 <= 0.04045 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4));
  const light = 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
  el.style.setProperty("--y", `rgb(${rgb.join(", ")})`);
  // Black or white, whichever reads best on it.
  el.style.setProperty("--on-y", (light + 0.05) / 0.05 >= 1.05 / (light + 0.05) ? "#010101" : "#ffffff");
  return { own, dark };
};

/** The colours of the look; for the panel, the card and the small cards. */
export const LOOK = `
  :host { --y: var(--primary-color); --on-y: var(--text-primary-color, #fff); --hr: 10px; --rp: 999px; }
  :host([own]) {
    --hr: 4px; --rp: 4px;
    --primary-text-color: #010101; --secondary-text-color: #4d4d4d; --text-primary-color: #fff;
    --card-background-color: #fff; --ha-card-background: #fff; --primary-background-color: #f2f2f2; --secondary-background-color: #f2f2f2;
    --divider-color: #d9d9d9; --disabled-color: #9a9a9a; --primary-color: #010101; --error-color: #c42b1c; --warning-color: #b26a00;
    --ha-card-border-radius: 4px; --ha-card-border-width: 1px; --ha-card-border-color: #dedede; --ha-card-box-shadow: none;
    font-family: "${FAMILY}", Inter, Roboto, system-ui, sans-serif; letter-spacing: -0.005em;
  }
  :host([own][dark]) {
    --primary-text-color: #fff; --secondary-text-color: #b8b8b8; --text-primary-color: #010101;
    --card-background-color: #181818; --ha-card-background: #181818; --primary-background-color: #0c0c0c; --secondary-background-color: #242424;
    --divider-color: #333; --disabled-color: #6b6b6b; --primary-color: var(--y); --error-color: #ff6b5e; --warning-color: #ffb547;
    --ha-card-border-color: #2b2b2b;
  }
`;
