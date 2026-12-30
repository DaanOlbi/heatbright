// The style of the small cards: the look of HeatBright, or the theme of Home Assistant.

import { LOOK } from "../core/theme.js";

export const SMALL_STYLE = `${LOOK}
  :host { --line: color-mix(in srgb, var(--primary-text-color) 12%, transparent);
    --soft: color-mix(in srgb, var(--primary-text-color) 5%, transparent);
    --surface: var(--ha-card-background, var(--card-background-color, #fff));
    --muted: color-mix(in srgb, var(--secondary-text-color) 80%, var(--primary-text-color));
    --accent: var(--hb-accent-color, var(--primary-color)); --chosen: var(--hb-accent-color, var(--y)); --on-chosen: var(--on-y);
    --hot: var(--hb-heat-color, light-dark(#d9480f, #e76624));
    --other: var(--hb-blue-color, light-dark(#257de0, #338ced));
    /* An order, so one colour from strong to faint. */
    --p-high: var(--hot); --p-normal: color-mix(in srgb, var(--hot) 45%, var(--surface)); --p-low: color-mix(in srgb, var(--hot) 16%, var(--surface));
    --round: min(var(--ha-card-border-radius, 12px), var(--hr));
    display: block; color: var(--primary-text-color); font-variant-numeric: tabular-nums; }
  * { box-sizing: border-box; }
  ha-card { position: relative; display: flex; flex-direction: column; gap: 14px; padding: 16px; height: 100%; container-type: inline-size; }
  h2 { margin: 0; font-size: 1.15em; font-weight: 600; flex: 1; min-width: 0; }
  h3 { margin: 0; font-size: .85em; font-weight: 600; color: var(--muted); }
  p { margin: 0; line-height: 1.45; }
  .head { display: flex; align-items: center; gap: 10px; }
  .note { color: var(--muted); font-size: .9em; }
  .error { color: var(--error-color, #db4437); font-size: .9em; }
  ha-icon { --mdc-icon-size: 20px; flex: none; }
  [role="link"] { cursor: pointer; }
  :focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; border-radius: 4px; }
  .state { display: flex; gap: 12px; align-items: center; }
  .state > ha-icon { --mdc-icon-size: 26px; width: 44px; height: 44px; display: grid; place-items: center; border-radius: var(--round); background: var(--soft); color: var(--muted); }
  .state.burning > ha-icon { background: color-mix(in srgb, var(--hot) 16%, transparent); color: var(--hot); }
  .state b { font-size: 1.15em; font-weight: 600; }
  .state p { font-size: .9em; color: var(--muted); }
  .tiles { display: grid; grid-template-columns: repeat(auto-fit, minmax(104px, 1fr)); gap: 8px; }
  .tiles:not(:has(*)) { display: none; }
  .tile { display: flex; flex-direction: column; justify-content: space-between; gap: 2px; padding: 10px 12px; border-radius: var(--round); background: var(--soft); min-width: 0; }
  .tile .k { font-size: .8em; color: var(--muted); }
  .tile .v { font-size: 1.25em; font-weight: 600; overflow-wrap: anywhere; }
  .tile small { font-size: .65em; font-weight: 500; color: var(--muted); }
  .rows { display: flex; flex-direction: column; }
  .rows > * + * { border-top: 1px solid var(--line); }
  .r { display: flex; align-items: center; gap: 10px; min-height: 44px; padding: 6px 0; }
  .r .n { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 500; }
  .r .t { text-align: right; } .r .t small { display: block; color: var(--muted); font-size: .8em; }
  .r ha-icon { color: var(--muted); } .r ha-icon.hot { color: var(--hot); }
  dl { margin: 0; display: grid; gap: 8px; font-size: .9em; }
  dt { color: var(--muted); font-size: .9em; } dd { margin: 0; font-weight: 500; }
  .switch { display: inline-flex; align-items: center; gap: 8px; min-height: 36px; background: none; border: 0; padding: 0; font: inherit; font-size: .9em; color: inherit; cursor: pointer; }
  .switch i { width: 34px; height: 20px; border-radius: 10px; background: color-mix(in srgb, var(--primary-text-color) 35%, transparent); position: relative; }
  .switch i::after { content: ""; position: absolute; top: 3px; left: 3px; width: 14px; height: 14px; border-radius: 50%; background: #fff; transition: transform .15s; }
  .switch[aria-checked="true"] i { background: var(--accent); }
  .switch[aria-checked="true"] i::after { transform: translateX(14px); }
  :host([own]:not([dark])) .switch[aria-checked="true"] i::after { background: var(--y); } :host([own][dark]) .switch[aria-checked="true"] i::after { background: #010101; }
  :host([own]) .switch i, :host([own]) .switch i::after { border-radius: 3px; }
  /* The mark of HeatBright over every card of the own look. */
  :host([own]) ha-card::before { content: ""; position: absolute; top: -1px; left: 16px; width: 28px; height: 4px; background: var(--y); }
  :host([own]) h2 { font-weight: 700; letter-spacing: -.02em; } :host([own]) .tile .v { font-weight: 700; letter-spacing: -.02em; }

  figure { margin: 0; display: flex; flex-direction: column; gap: 8px; }
  figcaption { font-size: .85em; font-weight: 600; color: var(--muted); }
  .legend { display: flex; flex-wrap: wrap; gap: 4px 14px; font-size: .82em; }
  .legend span { display: inline-flex; align-items: center; gap: 6px; }
  .legend i { width: 10px; height: 10px; border-radius: 2px; }
  .plot { position: relative; height: 130px; margin: 8px 0 20px 30px; }
  .g { position: absolute; left: 0; right: 0; border-bottom: 1px solid var(--line); }
  .g.base { border-color: color-mix(in srgb, var(--primary-text-color) 35%, transparent); }
  .g span { position: absolute; right: 100%; bottom: -.65em; padding-right: 6px; font-size: .72em; color: var(--muted); }
  .cols { position: absolute; inset: 0; display: flex; }
  .col { flex: 1; min-width: 0; position: relative; }
  .stackbar { height: 100%; width: 62%; max-width: 24px; margin: auto; display: flex; flex-direction: column; justify-content: flex-end; }
  .stackbar i { display: block; min-height: 2px; } .stackbar i:first-child { border-radius: 4px 4px 0 0; } .stackbar i + i { border-top: 2px solid var(--surface); }
  .col:hover, .col:focus-visible { background: var(--soft); outline-offset: -2px; }
  .x { position: absolute; top: calc(100% + 5px); left: 50%; transform: translateX(-50%); font-size: .72em; color: var(--muted); white-space: nowrap; }
  .c-hot { background: var(--hot); } .c-other { background: var(--other); }
  .tip { position: absolute; z-index: 3; pointer-events: none; max-width: 240px; padding: 8px 10px; border-radius: 6px; font-size: .82em; background: var(--surface); border: 1px solid var(--line); box-shadow: 0 3px 12px #0004; }
  .tip div { display: flex; justify-content: space-between; gap: 14px; } .tip span { color: var(--muted); } .tip strong { font-weight: 600; }
  summary { cursor: pointer; font-size: .85em; color: var(--muted); min-height: 28px; }
  .scroll { overflow-x: auto; max-height: 260px; overflow-y: auto; }
  table { width: 100%; border-collapse: collapse; font-size: .82em; } th, td { padding: 5px 8px 5px 0; text-align: right; border-bottom: 1px solid var(--line); font-weight: 400; } th:first-child { text-align: left; } thead th { color: var(--muted); }
  .cmp { display: grid; gap: 6px; } .cmp .line { display: grid; grid-template-columns: minmax(0, 11em) 1fr auto; gap: 10px; align-items: center; font-size: .9em; }
  .cmp .track { height: 12px; } .cmp .track i { display: block; height: 100%; border-radius: 0 4px 4px 0; background: var(--hot); } .cmp .line.off .track i { background: color-mix(in srgb, var(--primary-text-color) 35%, transparent); }
  @container (max-width: 340px) { .cmp .line { grid-template-columns: 1fr auto; } .cmp .track { grid-column: 1 / -1; grid-row: 2; } }

  /* priorities */
  .group { display: flex; flex-direction: column; } .group h3 { display: flex; align-items: center; gap: 8px; }
  .dot { width: 10px; height: 10px; border-radius: 3px; flex: none; box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--hot) 60%, transparent); }
  .p-high { background: var(--p-high); } .p-normal { background: var(--p-normal); } .p-low { background: var(--p-low); }
  .room { border-bottom: 1px solid var(--line); padding: 8px 0 12px; } .room:last-child { border: 0; padding-bottom: 0; }
  .open { width: 100%; display: flex; align-items: center; gap: 10px; min-height: 40px; padding: 0; border: 0; background: none; color: inherit; font: inherit; text-align: left; cursor: pointer; }
  .open .n { flex: 1; min-width: 0; } .open .n b { font-weight: 500; display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .open .n small { color: var(--muted); font-size: .82em; }
  .open ha-icon { color: var(--muted); }
  .day { position: relative; margin-top: 6px; } .strip { display: flex; gap: 2px; height: 14px; }
  .strip i { display: block; min-width: 2px; border-radius: 3px; box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--hot) 45%, transparent); }
  .nowline { position: absolute; top: -3px; height: 20px; width: 2px; margin-left: -1px; background: var(--primary-text-color); box-shadow: 0 0 0 1px var(--surface); }
  .hours { display: flex; justify-content: space-between; font-size: .7em; color: var(--muted); margin-top: 3px; }
  .edit { display: flex; flex-direction: column; gap: 12px; margin-top: 12px; padding: 12px; border-radius: var(--round); background: var(--soft); }
  .seg { display: flex; flex-wrap: wrap; gap: 6px; }
  .b { display: inline-flex; align-items: center; justify-content: center; gap: 6px; min-height: 36px; padding: 6px 12px; border: 1px solid var(--line); border-radius: var(--round); background: var(--surface); color: inherit; font: inherit; font-size: .88em; cursor: pointer; }
  .b:hover { border-color: var(--muted); } .b[aria-pressed="true"] { background: var(--chosen); border-color: var(--chosen); color: var(--on-chosen); font-weight: 600; } .b.main { background: var(--chosen); border-color: var(--chosen); color: var(--on-chosen); font-weight: 600; } .b:disabled { opacity: .55; cursor: default; }
  .slot { display: flex; gap: 8px; align-items: center; margin-top: 6px; }
  input, select, textarea { font: inherit; font-size: .92em; min-height: 36px; padding: 5px 8px; border: 1px solid var(--line); border-radius: var(--round); background: var(--surface); color: inherit; min-width: 0; }
  .slot select { flex: 1; } textarea { width: 100%; min-height: 88px; }
  .check { display: inline-flex; gap: 8px; align-items: center; font-size: .9em; min-height: 36px; cursor: pointer; } .check input { min-height: 0; width: 18px; height: 18px; accent-color: var(--accent); }
  .end { display: flex; justify-content: flex-end; gap: 8px; }
  @media (prefers-reduced-motion: reduce) { * { transition: none !important; } }
`;
