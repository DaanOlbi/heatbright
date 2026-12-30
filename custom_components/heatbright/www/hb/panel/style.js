// The style of the panel: its menu and pages, the settings, and the pages of the insights.

export const PANEL_STYLE = `
  :host { display: block; min-height: 100%; background: var(--primary-background-color);
    --rail: var(--sidebar-background-color, var(--card-background-color)); --rail-ink: var(--sidebar-text-color, var(--primary-text-color)); }
  :host([own]) { --rail: #010101; --rail-ink: #fff; }
  .shell { display: grid; grid-template-columns: 216px minmax(0, 1fr); min-height: 100vh; }
  /* The menu: a black column; on a phone a bar at the bottom. */
  .rail { position: sticky; top: 0; height: 100vh; box-sizing: border-box; display: flex; flex-direction: column; gap: 28px; padding: 20px 12px;
    background: var(--rail); color: var(--rail-ink); border-right: 1px solid var(--ac-line); }
  .brand { display: flex; align-items: center; gap: 10px; padding: 0 8px; min-height: 40px; }
  .brand svg { width: 34px; height: 34px; flex: none; }
  .brand b { font-size: 1.2em; font-weight: 700; letter-spacing: -0.03em; }
  .brand small { display: block; font-size: 0.75em; font-weight: 500; letter-spacing: 0; color: color-mix(in srgb, var(--rail-ink) 65%, transparent);
    max-width: 130px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .pnav { display: flex; flex-direction: column; gap: 4px; }
  .pn { position: relative; display: flex; align-items: center; gap: 12px; min-height: 46px; padding: 0 12px; border: 0; border-radius: var(--hr); background: none;
    color: inherit; font: inherit; font-size: 0.95em; font-weight: 500; text-align: left; cursor: pointer; }
  .pn ha-icon { --mdc-icon-size: 21px; flex: none; }
  .pn:hover { background: color-mix(in srgb, var(--rail-ink) 12%, transparent); }
  .pn.active { background: var(--y); color: var(--on-y); font-weight: 700; }
  .pn .tabcount { margin-left: auto; }
  .pn:focus-visible { outline: 2px solid var(--y); outline-offset: 2px; }
  .tabcount { display: inline-flex; min-width: 1.5em; justify-content: center; padding: 1px 5px; box-sizing: border-box; border-radius: var(--rp);
    font-size: 0.78em; font-weight: 700; background: var(--ac-warn); color: #010101; }
  :host([own]) .tabcount { background: #ffb547; }
  .rail .grow { flex: 1; }
  /* The head of a page: its name, what can be chosen for it. */
  .view { min-width: 0; }
  .phead { display: flex; align-items: center; gap: 8px 12px; flex-wrap: wrap; max-width: 1500px; margin: 0 auto; box-sizing: border-box; padding: 22px 24px 0; min-height: 62px; }
  .phead h1 { margin: 0; font-size: 1.75em; font-weight: 700; letter-spacing: -0.035em; line-height: 1.15; min-width: 0; overflow-wrap: anywhere; }
  .phead .grow { flex: 1; }
  .phead button.ib { width: 44px; height: 44px; padding: 0; border: 1px solid var(--ac-line); border-radius: var(--hr); background: var(--card-background-color); color: inherit; cursor: pointer;
    display: inline-flex; align-items: center; justify-content: center; }
  .phead button.ib:hover { background: var(--ac-active-bg); color: var(--ac-active-fg); }
  .phead [hidden] { display: none !important; }
  .phead .segmented { flex: 0 1 420px; }
  .pbody { box-sizing: border-box; max-width: 1500px; margin: 0 auto; padding: 16px 24px 32px; display: grid; gap: 16px; grid-template-columns: minmax(0, 1fr); align-items: start;
    container-type: inline-size; }
  .pbody > * { min-width: 0; }
  .pbody > [hidden] { display: none !important; }
  .pbody > ha-card.phouse, .pbody > ha-card.pside, .pbody > ha-card.pmain, .pbody > ha-card.pextra { padding: 0; border: 0; background: none; box-shadow: none; backdrop-filter: none; gap: 16px; }
  .pextra > section, .pextra > .block, .pmain > section { background: var(--ha-card-background, var(--card-background-color)); border: 1px solid var(--ha-card-border-color, var(--divider-color));
    border-radius: var(--hr); }
  .pextra > section { padding: 18px; }
  .pheat { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 360px), 1fr)); gap: 16px; align-items: start; }
  .pheat > div { display: grid; gap: 16px; }

  /* The house: what goes on in one sentence, the values, then how it runs. On the ground of the other colour. */
  .pbar { gap: 18px; padding: 22px; border-radius: var(--hr); border: 0; background: var(--ha-card-background, var(--card-background-color)); }
  :host([own]) .pbar { background: #010101; color: #fff; --primary-text-color: #fff; --secondary-text-color: #b8b8b8; --card-background-color: #010101; --divider-color: #333; }
  :host([own][dark]) .pbar { background: #181818; --card-background-color: #181818; box-shadow: inset 4px 0 0 var(--y); }
  .pb-top { display: flex; align-items: flex-start; justify-content: space-between; gap: 18px 32px; flex-wrap: wrap; }
  .pb-say { flex: 1 1 280px; min-width: 0; }
  .pb-say h2 { margin: 0; font-size: 1.55em; line-height: 1.2; font-weight: 700; letter-spacing: -0.03em; text-wrap: balance; }
  .pb-say p { margin: 6px 0 0; color: var(--ac-muted); display: flex; align-items: center; gap: 6px 10px; flex-wrap: wrap; }
  .pb-say .pb-name { margin: 0 0 6px; font-size: 0.85em; font-weight: 600; color: var(--ac-muted); }
  .pb-stats { display: flex; gap: 0; flex-wrap: wrap; }
  .pb-stat { display: inline-flex; flex-direction: column; align-items: flex-start; gap: 2px; padding: 0 18px; border: 0; border-left: 1px solid var(--ac-line);
    background: none; font: inherit; color: inherit; text-align: left; cursor: default; }
  .pb-stat:first-child { padding-left: 0; border-left: 0; }
  .pb-stat .k { font-size: 0.78em; color: var(--ac-muted); white-space: nowrap; }
  .pb-stat .v { font-size: 1.45em; font-weight: 700; letter-spacing: -0.03em; font-variant-numeric: tabular-nums; white-space: nowrap; }
  .pb-stat.hot .v { color: var(--ac-hot); }
  .pb-stat.link, button.pb-stat { cursor: pointer; }
  .pb-stat.link:hover .k, button.pb-stat:hover .k { text-decoration: underline; }
  .pb-row2 { display: flex; align-items: center; gap: 12px 16px; flex-wrap: wrap; }
  .pb-row2 > .segmented { flex: 1 1 380px; max-width: 600px; }
  .pb-row2 .scenarios { flex: 1 1 320px; }
  .pb-actions { display: flex; flex-wrap: wrap; gap: 6px; }
  .pb-actions .abtn { min-height: 44px; padding: 0 12px; }

  /* The rooms of the overview: a tile each, with its scale and its target to set at once. */
  .pside { display: grid !important; grid-template-columns: repeat(auto-fill, minmax(min(100%, 270px), 1fr)); gap: 12px !important; }
  .pside[hidden] { display: none !important; }
  .pside > .hname { grid-column: 1 / -1; margin: 10px 0 0; font-size: 1.05em; font-weight: 700; letter-spacing: -0.02em; }
  .pside > .hname.gname { font-size: 0.9em; font-weight: 600; letter-spacing: 0; text-transform: none; color: var(--ac-muted); margin: 6px 0 0; }
  .rt { display: flex; flex-direction: column; background: var(--ha-card-background, var(--card-background-color)); border: 1px solid var(--ha-card-border-color, var(--divider-color));
    border-radius: var(--hr); overflow: hidden; transition: border-color .15s; }
  .rt:hover { border-color: var(--primary-text-color); }
  .rt.al-error { border-color: var(--ac-err); } .rt.al-warn { border-color: var(--ac-warn); }
  .rt-open { flex: 1; display: flex; flex-direction: column; gap: 14px; padding: 16px 16px 14px; border: 0; background: none; font: inherit; color: inherit; text-align: left; cursor: pointer; min-width: 0; }
  .rt-open:focus-visible { outline-offset: -3px; }
  .rt-head { display: flex; align-items: center; gap: 8px; min-height: 28px; }
  .rt-head b { flex: 1; min-width: 0; font-weight: 600; font-size: 1.05em; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .rt .gauge { width: 100% !important; gap: 12px; }
  .rt .gnum { font-size: 36px; }
  .rt .gtrend ha-icon { --mdc-icon-size: 22px; }
  .rt .gscale { height: 8px; }
  .rt .gring { width: 12px; height: 12px; }
  .rt-line { display: flex; align-items: center; gap: 8px; font-size: 0.86em; color: var(--ac-muted); min-width: 0; }
  .rt-line > span:last-child { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .rt-line .dot { width: 8px; height: 8px; border-radius: 2px; }
  .rt-set { display: flex; align-items: center; border-top: 1px solid var(--ac-line); min-height: 48px; }
  .rt-set .rt-t { flex: 1; text-align: center; font-size: 0.86em; color: var(--ac-muted); }
  .rt-set .rt-t b { color: var(--primary-text-color); font-size: 1.2em; font-variant-numeric: tabular-nums; }
  .rt-set .rt-t.nudging b { animation: hb-nudge 1s ease-in-out infinite; }
  .rt-set .nudge { border-radius: 0; }
  .rt .error { padding: 0 16px 10px; }

  /* An open room: the other rooms one tap away, the room and its chart, then the day. */
  .rnav { display: flex; gap: 6px; overflow-x: auto; scrollbar-width: thin; padding: 2px; }
  .rn { flex: none; display: inline-flex; align-items: center; gap: 8px; min-height: 40px; padding: 0 12px; border: 1px solid var(--ac-line); border-radius: var(--hr);
    background: var(--card-background-color); color: inherit; font: inherit; font-size: 0.9em; font-weight: 500; cursor: pointer; }
  .rn small { font-size: 0.92em; font-variant-numeric: tabular-nums; }
  .rn ha-icon { --mdc-icon-size: 16px; color: var(--ac-hot); }
  .rn:hover { border-color: var(--primary-text-color); }
  .rn.active { background: var(--ac-active-bg); color: var(--ac-active-fg); border-color: var(--ac-active-line); font-weight: 700; }
  .rn.active small, .rn.active ha-icon { color: inherit; }
  .pmain.wide { display: grid !important; grid-template-columns: minmax(0, 1fr); align-items: start; }
  @container (min-width: 1040px) {
    .pmain.wide { grid-template-columns: minmax(400px, 5fr) minmax(0, 7fr); }
    /* Side by side, the chart grows to the height of the room (no empty space under it). */
    .pmain.wide > .prw-chart { align-self: stretch; display: flex; flex-direction: column; }
    .pmain.wide > .prw-chart .chart-card { flex: 1; }
    .pmain.wide > .prw-chart .hchart { flex: 1 0 auto; }
  }
  .pmain > section.block { padding: 20px; }
  .pmain.wide > .prw-below, .pmain > .rnav { grid-column: 1 / -1; }
  .prw-chart .chart-card { margin: 0; padding: 0; background: none; box-shadow: none; }
  .pmain .room-title { cursor: default; }
  .pmain .room-title .chev { display: none; }

  /* Phone: the menu at the bottom, a room on the whole screen. */
  :host([narrow]) .shell { display: block; }
  :host([narrow]) .rail { position: fixed; z-index: 5; inset: auto 0 0 0; height: auto; padding: 4px 4px calc(4px + env(safe-area-inset-bottom, 0px)); gap: 0; border: 0; border-top: 1px solid var(--ac-line); }
  :host([narrow]) .rail .brand, :host([narrow]) .rail .grow { display: none; }
  :host([narrow]) .pnav { display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); gap: 2px; }
  :host([narrow]) .pn { flex-direction: column; justify-content: center; gap: 3px; min-height: 54px; padding: 4px 2px; font-size: 11px; text-align: center; }
  :host([narrow]) .pn > span:not(.tabcount) { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  :host([narrow]) .pn .tabcount { position: absolute; top: 2px; left: calc(50% + 8px); margin: 0; font-size: 10px; }
  :host([narrow]) .view { padding-bottom: calc(72px + env(safe-area-inset-bottom, 0px)); }
  :host([narrow]) .phead { position: sticky; top: 0; z-index: 4; padding: 8px 12px; min-height: 60px; background: var(--primary-background-color); }
  :host([narrow]) .phead h1 { font-size: 1.35em; }
  :host([narrow]) .phead .segmented { flex: 1 1 100%; }
  :host([narrow]) .pbody { padding: 4px 12px 16px; gap: 12px; }
  :host([narrow]) .pbar { padding: 16px; }
  :host([narrow]) .pb-stats { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; } :host([narrow]) .pb-stat { padding: 0; border-left: 0; } :host([narrow]) .pb-stat .v { font-size: 1.2em; }
  :host([narrow]) .pb-row2 > .segmented { flex-basis: 100%; }
  :host([narrow]) .pb-actions { width: 100%; } :host([narrow]) .pb-actions .abtn { flex: 1 1 auto; }
  :host([narrow]) .pmain > section.block { padding: 16px; }

  /* The settings: what to change at the left, the part itself at the right. */
  .pset { display: grid; grid-template-columns: 260px minmax(0, 1fr); gap: 24px; align-items: start; }
  .stree { display: flex; flex-direction: column; gap: 20px; position: sticky; top: 16px; max-height: calc(100vh - 110px); overflow: auto; }
  .stree h2, .sgroup h3 { margin: 0 0 6px; font-size: 0.85em; font-weight: 600; color: var(--ac-muted); }
  .sti { width: 100%; display: flex; align-items: center; gap: 10px; min-height: 42px; padding: 0 12px; border: 0; border-left: 3px solid var(--ac-line); background: none; color: inherit;
    font: inherit; font-size: 0.95em; text-align: left; cursor: pointer; }
  .sti:hover { background: var(--ac-surface-2); }
  .sti.active { border-left-color: var(--y); background: var(--ha-card-background, var(--card-background-color)); font-weight: 700; }
  .sti ha-icon { --mdc-icon-size: 18px; }
  .sti span { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .sti.add { color: var(--ac-muted); }
  .spane { background: var(--ha-card-background, var(--card-background-color)); border: 1px solid var(--ha-card-border-color, var(--divider-color)); border-radius: var(--hr); padding: 24px; min-width: 0;
    display: flex; flex-direction: column; gap: 20px; }
  .spane h2 { margin: 0; font-size: 1.4em; font-weight: 700; letter-spacing: -0.03em; }
  .spane p { margin: 0; line-height: 1.5; max-width: 70ch; }
  .scrumb { display: flex; align-items: center; gap: 12px; }
  .scrumb .ib { width: 44px; height: 44px; flex: none; border: 1px solid var(--ac-line); border-radius: var(--hr); background: none; color: inherit; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; }
  .scrumb .ib:hover { background: var(--ac-surface-2); }
  .scrumb small { display: block; font-size: 0.85em; }
  .sgroup { display: flex; flex-direction: column; }
  .sparts { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 250px), 1fr)); gap: 8px; }
  .spart { display: flex; align-items: center; gap: 12px; min-height: 60px; padding: 10px 14px; border: 1px solid var(--ac-line); border-radius: var(--hr); background: none; color: inherit;
    font: inherit; font-weight: 600; text-align: left; cursor: pointer; line-height: 1.3; }
  .spart ha-icon { --mdc-icon-size: 22px; flex: none; }
  .spart:hover { border-color: var(--primary-text-color); background: var(--ac-surface); }
  .sform { display: flex; flex-direction: column; }
  .sf { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 340px); gap: 6px 28px; padding: 16px 0; border-top: 1px solid var(--ac-line); align-items: start; }
  .sf:first-child { border-top: 0; padding-top: 0; }
  .sf.wide { grid-template-columns: minmax(0, 1fr); }
  .sf .sl { font-weight: 600; display: block; padding-top: 8px; }
  .sf.wide .sl { padding-top: 0; }
  .sf .sh { margin-top: 4px; font-size: 0.87em; color: var(--ac-muted); line-height: 1.5; max-width: 62ch; }
  .sf .se { grid-column: 1 / -1; color: var(--ac-err-fg); font-size: 0.9em; font-weight: 600; }
  .sf.bad { box-shadow: inset 3px 0 0 var(--ac-err); padding-left: 14px; }
  .sc { min-width: 0; display: flex; flex-direction: column; align-items: stretch; gap: 6px; }
  .sc input, .sc select, .sc textarea { width: 100%; min-height: 44px; font: inherit; color: inherit; box-sizing: border-box; border: 1px solid var(--ac-line); border-radius: var(--hr); padding: 8px 12px;
    background: var(--ac-opaque, var(--card-background-color)); }
  .sc textarea { min-height: 130px; line-height: 1.6; font-variant-numeric: tabular-nums; resize: vertical; }
  .sc input:focus, .sc select:focus, .sc textarea:focus { outline: 2px solid var(--ac-accent); outline-offset: 0; }
  .sc input[type="color"] { padding: 4px; width: 72px; cursor: pointer; }
  .snum { display: grid; grid-template-columns: 44px minmax(0, 1fr) auto 44px; align-items: stretch; border: 1px solid var(--ac-line); border-radius: var(--hr); overflow: hidden; background: var(--ac-opaque, var(--card-background-color)); }
  .snum input { border: 0; text-align: right; font-weight: 600; padding: 8px 4px; -moz-appearance: textfield; appearance: textfield; }
  .snum input::-webkit-inner-spin-button, .snum input::-webkit-outer-spin-button { -webkit-appearance: none; margin: 0; }
  .snum em { align-self: center; font-style: normal; color: var(--ac-muted); padding-right: 12px; min-width: 2em; }
  .snum button { border: 0; background: var(--ac-surface); color: inherit; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; }
  .snum button:hover { background: var(--ac-active-bg); color: var(--ac-active-fg); }
  .spick { display: flex; flex-wrap: wrap; gap: 6px; }
  .sopt { display: inline-flex; align-items: center; gap: 8px; min-height: 44px; padding: 6px 14px; border: 1px solid var(--ac-line); border-radius: var(--hr); background: none; color: inherit; font: inherit;
    font-size: 0.93em; font-weight: 500; text-align: left; cursor: pointer; line-height: 1.3; }
  .sopt:hover { border-color: var(--primary-text-color); }
  .sopt[aria-checked="true"], .sopt[aria-pressed="true"] { background: var(--ac-active-bg); color: var(--ac-active-fg); border-color: var(--ac-active-line); font-weight: 700; }
  .sopt ha-icon { --mdc-icon-size: 18px; }
  .sswitch { align-self: flex-end; display: inline-flex; align-items: center; gap: 12px; min-height: 44px; border: 0; background: none; color: inherit; font: inherit; font-weight: 600; cursor: pointer; padding: 0; }
  .sswitch i { width: 48px; height: 26px; border-radius: var(--hr); background: var(--disabled-color, #9a9a9a); position: relative; transition: background .15s; }
  .sswitch i::after { content: ""; position: absolute; top: 4px; left: 4px; width: 18px; height: 18px; border-radius: max(2px, calc(var(--hr) - 2px)); background: #fff; transition: transform .15s; }
  .sswitch[aria-checked="true"] i { background: var(--ac-accent); }
  .sswitch[aria-checked="true"] i::after { transform: translateX(22px); }
  :host([own]:not([dark])) .sswitch[aria-checked="true"] i::after { background: var(--y); }
  :host([own][dark]) .sswitch[aria-checked="true"] i::after { background: #010101; }
  .sents { display: flex; flex-direction: column; gap: 6px; }
  .sent { display: flex; align-items: center; gap: 10px; min-height: 44px; padding: 4px 4px 4px 12px; border-radius: var(--hr); background: var(--ac-surface-2); }
  .sent > span { flex: 1; min-width: 0; line-height: 1.25; overflow-wrap: anywhere; }
  .sent small, .sres small { display: block; color: var(--ac-muted); overflow-wrap: anywhere; }
  .sent button { width: 40px; height: 40px; flex: none; border: 0; background: none; color: inherit; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; border-radius: var(--hr); }
  .sent button:hover { background: var(--ac-surface-2); }
  .sfind { position: relative; }
  .sreslist { max-height: 260px; overflow: auto; border: 1px solid var(--ac-line); border-radius: var(--hr); margin-top: 4px; background: var(--ac-opaque, var(--card-background-color)); }
  .sres { display: block; width: 100%; border: 0; border-bottom: 1px solid var(--ac-line); background: none; color: inherit; font: inherit; text-align: left; padding: 9px 12px; cursor: pointer; line-height: 1.3; }
  .sres:last-child { border-bottom: 0; }
  .sres:hover, .sres:focus-visible { background: var(--ac-surface-2); outline-offset: -2px; }
  .sreslist p { padding: 10px 12px; color: var(--ac-muted); }
  .send { position: sticky; bottom: 0; display: flex; align-items: center; gap: 10px; flex-wrap: wrap; justify-content: flex-end; padding: 14px 0 0; border-top: 1px solid var(--ac-line);
    background: var(--ha-card-background, var(--card-background-color)); }
  .send .grow { flex: 1; }
  .sb { min-height: 46px; padding: 0 22px; border: 1px solid var(--ac-line); border-radius: var(--hr); background: none; color: inherit; font: inherit; font-weight: 600; cursor: pointer; }
  .sb:hover { border-color: var(--primary-text-color); }
  .sb.main { background: var(--y); border-color: var(--y); color: var(--on-y); font-weight: 700; }
  .sb.bad { color: var(--ac-err-fg); border-color: var(--ac-err); }
  .sb:disabled { opacity: .55; cursor: progress; }
  .sok { display: inline-flex; align-items: center; gap: 8px; font-weight: 600; } .sok ha-icon { color: var(--ac-ok); }
  .sbad { color: var(--ac-err-fg); font-weight: 600; }
  .sask { padding: 14px 16px; border-radius: var(--hr); background: color-mix(in srgb, var(--ac-warn) 14%, transparent); display: flex; align-items: center; flex-wrap: wrap; gap: 10px; }
  .sask > span { flex: 1 1 240px; font-weight: 600; }
  @container (max-width: 700px) { .sf { grid-template-columns: minmax(0, 1fr); } .sswitch { align-self: flex-start; } }
  .spane { container-type: inline-size; }
  :host([narrow]) .pset { grid-template-columns: minmax(0, 1fr); }
  :host([narrow]) .pset.open .stree, :host([narrow]) .pset:not(.open) .spane { display: none; }
  :host([narrow]) .stree { position: static; max-height: none; }
  :host([narrow]) .sti { min-height: 50px; background: var(--ha-card-background, var(--card-background-color)); margin-bottom: 4px; }
  :host([narrow]) .spane { padding: 16px; }
  :host([narrow]) .send { bottom: calc(63px + env(safe-area-inset-bottom, 0px)); padding: 12px 0; margin-bottom: -16px; }

  /* The schedule of the week, the statistics, the history and the devices. */
  .pgroup { height: 40px; padding: 0 10px; border-radius: var(--hr); border: 1px solid var(--ac-line); background: var(--ac-surface-2);
    color: var(--primary-text-color); font: inherit; font-size: 0.9em; }
  .pw-group, .pd-group { grid-column: 1 / -1; margin-top: 8px; font-size: 0.8em; font-weight: 600; color: var(--ac-muted);
    }
  /* The name of a house when there are several (two of their rooms can share a name). */
  .pw-group.ps-house, .pd-group.pd-house { margin-top: 14px; font-size: 1em; text-transform: none; letter-spacing: 0; color: var(--primary-text-color); }
  .pw-group.ps-house:first-child, .pd-group.pd-house:first-child { margin-top: 0; }
  .ps-stats .segmented, .ph-filters .segmented { max-width: 420px; }
  .ps-title { margin: 8px 0 0; font-size: 0.95em; font-weight: 600; }
  .ps-pres { display: flex; flex-direction: column; }
  .ps-pre { display: grid; grid-template-columns: minmax(70px, 160px) 1fr; gap: 10px; padding: 6px 0;
    border-bottom: 1px solid color-mix(in srgb, var(--primary-text-color) 6%, transparent); }
  .ps-pre:last-child { border-bottom: none; }
  :host([narrow]) .ps-pre { grid-template-columns: 1fr; gap: 2px; }
  .ps-house { margin: 12px 0 0; font-size: 1.1em; }
  /* The columns touch (their room is padding), so the centre of column i is at (i + ½) / n of the width:
     the line of the outdoor temperature is drawn over them in those units. */
  .ps-cols { height: 190px; overflow-x: auto; }
  .ps-inner { position: relative; display: flex; min-width: 100%; height: 100%; }
  .ps-col { flex: 1 0 40px; box-sizing: border-box; padding: 0 3px; display: flex; flex-direction: column; align-items: center;
    gap: 4px; min-width: 0; }
  .ps-col .ps-val, .ps-col .ps-lab { height: 14px; line-height: 14px; }
  .ps-col .ps-out { height: 13px; line-height: 13px; min-height: 0; }
  svg.ps-line { position: absolute; left: 0; right: 0; top: 18px; bottom: 18px; width: 100%; height: calc(100% - 36px);
    overflow: visible; pointer-events: none; }
  svg.ps-line .ps-hit { fill: transparent; stroke: none; pointer-events: all; cursor: pointer; }
  svg.ps-line circle.on { fill: var(--primary-text-color); }
  /* The mean, lowest and highest of a point tapped, next to it. */
  .ps-tip { position: absolute; top: calc(18px + (100% - 36px) * var(--y)); transform: translate(10px, -50%); z-index: 1;
    display: flex; flex-direction: column; padding: 4px 8px; border-radius: var(--hr); font-size: 0.8em; white-space: nowrap;
    background: var(--ha-card-background, var(--card-background-color, #fff)); box-shadow: 0 2px 8px rgba(0, 0, 0, 0.25);
    pointer-events: none; }
  .ps-tip.right { transform: translate(calc(-100% - 10px), -50%); }
  .ps-tip small { color: var(--ac-muted); }
  :host([narrow]) .ps-tip { top: calc((100% - 18px) * var(--y)); }
  svg.ps-line.under { bottom: 35px; height: calc(100% - 53px); }
  svg.ps-line line { stroke: var(--ac-out); stroke-width: 2; stroke-linecap: round; }
  svg.ps-line text { fill: var(--ac-out); font-size: 11px; font-weight: 600; paint-order: stroke;
    stroke: var(--ha-card-background, var(--card-background-color, #fff)); stroke-width: 3px; }
  svg.ps-line circle { fill: var(--ac-out); stroke: var(--ha-card-background, var(--card-background-color, #fff)); stroke-width: 1.5; }
  .ps-legend { display: inline-flex; align-items: center; gap: 6px; margin-left: 10px; font-size: 0.85em; font-weight: 400;
    color: var(--ac-muted); }
  .ps-legend i { width: 16px; height: 2px; border-radius: 1px; background: var(--ac-out); }
  .ps-area { flex: 1; width: 100%; display: flex; align-items: flex-end; justify-content: center; }
  .ps-bar { width: 100%; max-width: 40px; background: var(--c); border-radius: 6px 6px 2px 2px; }
  .ps-val, .ps-lab { font-size: 0.72em; color: var(--ac-muted); white-space: nowrap; }
  button.ps-col { border: 0; background: none; padding: 0; font: inherit; color: inherit; cursor: pointer; border-radius: 6px; }
  button.ps-col:hover .ps-bar { filter: brightness(1.1); }
  .ps-col.dim .ps-bar { opacity: 0.35; }
  .ps-col.picked .ps-lab, .ps-col.picked .ps-val { color: var(--primary-text-color); font-weight: 600; }
  .ps-detail { display: flex; align-items: center; gap: 8px; padding: 6px 6px 6px 12px; border-radius: var(--hr);
    background: var(--ac-surface-2); box-shadow: inset 3px 0 0 var(--y); }
  .ps-detail > span { flex: 1; min-width: 0; }
  .ps-unpick { width: 32px; height: 32px; border: 0; border-radius: 50%; background: none; color: inherit; cursor: pointer;
    display: inline-flex; align-items: center; justify-content: center; padding: 0; }
  .ps-unpick:hover { background: var(--ac-surface-2); }
  /* One grid for all the rooms, so their bars and values line up. */
  .ps-rows { display: grid; grid-template-columns: minmax(70px, 160px) minmax(40px, 1fr) auto auto 3em; gap: 8px 10px; }
  .ps-row { grid-column: 1 / -1; display: grid; grid-template-columns: subgrid; align-items: center; }
  .ps-temp { font-size: 0.85em; color: var(--ac-muted); white-space: nowrap; text-align: right; }
  .ps-out { font-size: 0.68em; color: var(--ac-out); white-space: nowrap; min-height: 1.2em; }
  .ps-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .ps-track { height: 10px; border-radius: 5px; background: var(--ac-surface-2); overflow: hidden; }
  .ps-fill { display: block; height: 100%; background: var(--c); border-radius: 5px; }
  .ps-h, .ps-pct { font-size: 0.9em; text-align: right; white-space: nowrap; }
  /* What HeatBright did: a row per rule, its icon in its colour. */
  .ps-rules { display: grid; grid-template-columns: auto minmax(70px, 160px) minmax(40px, 1fr) auto; gap: 8px 10px; }
  .ps-rule { grid-column: 1 / -1; display: grid; grid-template-columns: subgrid; align-items: center; }
  .ps-rule ha-icon { --mdc-icon-size: 18px; color: var(--c); }
  /* A period against the one before, for the same cold (less heating in green). */
  .ps-weather { margin: 4px 0 0; font-size: 0.9em; }
  .ps-weather.less { color: color-mix(in srgb, var(--ac-ok) 75%, var(--primary-text-color)); }
  .ps-pct { color: var(--ac-muted); }
  /* On a phone: narrower bars without their values (the title of a bar has it), a room on two lines. */
  :host([narrow]) .ps-col { flex-basis: 19px; padding: 0 1.5px; }
  :host([narrow]) svg.ps-line, :host([narrow]) svg.ps-line.under { top: 0; bottom: 18px; height: calc(100% - 18px); }
  :host([narrow]) .ps-val { display: none; }
  :host([narrow]) .ps-rows { grid-template-columns: minmax(0, 1fr) auto 3em; column-gap: 8px; }
  :host([narrow]) .ps-temp { grid-column: 1 / -1; grid-row: 3; text-align: left; margin-top: -2px; }
  :host([narrow]) .ps-row { row-gap: 4px; }
  :host([narrow]) .ps-out { display: none; }
  :host([narrow]) .ps-track { grid-column: 1 / -1; grid-row: 2; }
  .ph-filters { display: flex; gap: 10px; flex-wrap: wrap; align-items: center; }
  .ph-filters .segmented { flex: 1 1 260px; }
  .ph-day { margin: 12px 0 0; font-size: 0.9em; font-weight: 600; color: var(--ac-muted); }
  .ph-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; }
  .ph-list li { display: flex; gap: 10px; align-items: flex-start; padding: 8px 0; border-bottom: 1px solid var(--ac-line); }
  .ph-list li:last-child { border-bottom: 0; }
  .ph-time { flex: none; min-width: 3.2em; color: var(--ac-muted); padding-top: 2px; }
  .ph-ico { flex: none; display: inline-flex; color: var(--ac-muted); }
  .ph-ico.warn { color: var(--ac-warn); }
  .ph-ico.error { color: var(--ac-err); }
  .ph-text { flex: 1; min-width: 0; }
  /* The week: every room on one day, its bar on a shared time line. */
  .pw-days .seg { position: relative; }
  /* On a phone the weekday over the day of the month, so both fit. */
  :host([narrow]) .pw-days .seg { display: flex; flex-direction: column; align-items: center; justify-content: center; line-height: 1.15; height: auto; min-height: 44px; }
  :host([narrow]) .pw-wd { font-size: 0.85em; }
  :host([narrow]) .pw-dn { font-weight: 600; }
  .pw-today { position: absolute; left: 50%; bottom: 3px; width: 4px; height: 4px; margin-left: -2px; border-radius: 50%; background: currentColor; }
  .pw-rows { display: grid; grid-template-columns: minmax(70px, 180px) minmax(0, 1fr) minmax(0, 8em) 40px; gap: 4px 12px; margin-top: 8px; }
  .pw-ticks, .pw-row, .pw-main { grid-column: 1 / -1; display: grid; grid-template-columns: subgrid; align-items: center; }
  .pw-main { grid-column: 1 / 4; }
  .pw-ticks .bar-ticks { margin: 0; }
  /* Each hour where it falls on that day (23 or 25 hours at a change of the clock). */
  .pw-tickline { position: relative; display: block; height: 1.3em; }
  .pw-tickline > span { position: absolute; top: 0; transform: translateX(-50%); }
  .pw-tickline > span:first-child { transform: none; }
  .pw-tickline > span:last-child { transform: translateX(-100%); }
  button.pw-main { border: 0; background: none; font: inherit; color: inherit; text-align: left; padding: 8px 6px; margin: 0 -6px;
    border-radius: var(--hr); cursor: pointer; }
  button.pw-main:hover { background: var(--ac-surface-2); }
  div.pw-row > .pw-name { padding: 8px 0; }
  .pw-copy { width: 40px; height: 40px; border: 0; border-radius: 50%; background: none; color: var(--ac-muted); cursor: pointer;
    display: inline-flex; align-items: center; justify-content: center; padding: 0; }
  .pw-copy:hover { background: var(--ac-surface-2); color: var(--primary-text-color); }
  .pw-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 500; }
  .pw-bar.sbar.ro { height: 22px; border-radius: 6px; }
  .pw-now { position: absolute; top: -3px; bottom: -3px; width: 2px; margin-left: -1px; background: var(--primary-text-color); border-radius: 1px; }
  .pw-gap { height: 22px; border-radius: 6px; display: flex; align-items: center; padding: 0 8px; font-size: 0.8em;
    background: repeating-linear-gradient(135deg, color-mix(in srgb, var(--c) 22%, transparent) 0 6px, transparent 6px 12px); }
  .pw-prof, .pw-ext { font-size: 0.85em; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .pw-ext { grid-column: 2 / -1; }
  :host([narrow]) .pw-rows { grid-template-columns: minmax(0, 1fr) auto 40px; }
  :host([narrow]) .pw-ticks > span:not(.bar-ticks) { display: none; }
  :host([narrow]) .pw-ticks .bar-ticks { grid-column: 1 / 3; }
  :host([narrow]) .pw-main { grid-column: 1 / 3; row-gap: 6px; }
  :host([narrow]) .pw-bar, :host([narrow]) .pw-gap { grid-column: 1 / -1; grid-row: 2; }
  :host([narrow]) .pw-ext { grid-column: 1 / -1; grid-row: 2; }
  :host([narrow]) .pw-copy { grid-row: 1; grid-column: 3; }
  .pw-note { margin-top: 12px; }
  .pw-ov { position: absolute; top: 0; bottom: 0; box-sizing: border-box; border: 2px solid var(--c); border-radius: 4px;
    background: repeating-linear-gradient(135deg, color-mix(in srgb, var(--c) 75%, transparent) 0 5px, color-mix(in srgb, var(--c) 35%, transparent) 5px 10px); }
  .pw-notes { list-style: none; margin: 6px 0 0; padding: 0; display: flex; flex-wrap: wrap; gap: 6px; }
  .pw-notes li { padding: 4px 10px; border-radius: var(--hr); font-size: 0.85em; background: var(--ac-surface-2); box-shadow: inset 3px 0 0 var(--y); }
  :host([narrow]) .pw-ticks > span:first-child, :host([narrow]) .pw-ticks > span:last-child { display: none; }
  :host([narrow]) .pw-bar, :host([narrow]) .pw-gap, :host([narrow]) .pw-ext { grid-column: 1 / -1; grid-row: 2; }
  :host([narrow]) .pw-row { row-gap: 6px; }
  /* Every device of the rooms. */
  .pd-badcount { color: var(--ac-err); }
  .pd-humidity { margin-bottom: 16px; }
  .ph-hum.risk .pd-ico, .ph-hum.risk .pd-name small { color: var(--ac-warn); }
  .ph-hum .pl-lab { font-size: 0.75em; color: var(--ac-muted); }
  .pd-list { list-style: none; margin: 8px 0 0; padding: 0; display: flex; flex-direction: column; }
  .pd-row { display: grid; grid-template-columns: 28px minmax(0, 1fr) minmax(0, 14em) 6em 9em; gap: 4px 12px; align-items: center;
    padding: 8px 6px; margin: 0 -6px; border-radius: var(--hr); border-bottom: 1px solid var(--ac-line); cursor: pointer; }
  .pd-row:hover { background: var(--ac-surface-2); }
  .pd-ico { display: inline-flex; color: var(--ac-muted); }
  .pd-row.bad .pd-ico, .pd-row.bad .pd-val { color: var(--ac-err); }
  .pd-name { display: flex; flex-direction: column; min-width: 0; }
  .pd-name > span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .pd-name small { color: var(--ac-muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .pd-val { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .pd-bat { display: inline-flex; align-items: center; gap: 2px; font-size: 0.9em; white-space: nowrap; }
  .pd-bat.low { color: var(--ac-err); }
  .pd-ago { font-size: 0.85em; text-align: right; white-space: nowrap; }
  :host([narrow]) .pd-row { grid-template-columns: 28px minmax(0, 1fr) auto; }
  :host([narrow]) .pd-val { grid-column: 2 / 3; grid-row: 2; font-size: 0.9em; }
  :host([narrow]) .pd-bat { grid-column: 3; grid-row: 1; }
  :host([narrow]) .pd-ago { grid-column: 3; grid-row: 2; }
  /* The heating by hour: a row of 24 hours for each room, the darker the more minutes heated. */
  .hm { margin-top: 16px; }
  .hm-days { margin: 8px 0; }
  .hm-grid { display: grid; gap: 3px; }
  .hm-row { display: grid; grid-template-columns: minmax(70px, 140px) repeat(24, minmax(0, 1fr)); gap: 2px; align-items: center; }
  .hm-name { font-size: 0.85em; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; padding-right: 6px; }
  .hm-hour { font-size: 0.68em; color: var(--ac-muted); }
  .hm-cell { height: 22px; border-radius: 3px; background: color-mix(in srgb, var(--ac-hot) var(--p), var(--ac-surface-2)); }
  .hm-cell.none { background: none; box-shadow: inset 0 0 0 1px var(--ac-line); }
  button.hm-cell { border: 0; padding: 0; margin: 0; cursor: pointer; font: inherit; min-width: 0; }
  button.hm-cell:hover { filter: brightness(1.1); }
  .hm-cell.picked { box-shadow: 0 0 0 2px var(--primary-text-color); }
  .hm-detail { margin-top: 8px; }
  .hm-legend { display: flex; align-items: center; gap: 8px; margin-top: 8px; font-size: 0.75em; color: var(--ac-muted); }
  .hm-legend i { width: 120px; height: 10px; border-radius: 3px; background: linear-gradient(90deg, var(--ac-surface-2), var(--ac-hot)); }
  /* On a phone: the name of a room on a line of its own, above its 24 hours. */
  :host([narrow]) .hm-row { grid-template-columns: repeat(24, minmax(0, 1fr)); gap: 1px; }
  :host([narrow]) .hm-name { grid-column: 1 / -1; padding: 4px 0 1px; }
  :host([narrow]) .hm-head > span:first-child { display: none; }
  :host([narrow]) .hm-cell { height: 18px; border-radius: 2px; }
  :host([narrow]) .hm-days .seg { font-size: 0.8em; padding: 0 1px; }
  /* The Mean chip as wide as its word, the 7 days share the rest. */
  :host([narrow]) .hm-days { grid-template-columns: auto repeat(calc(var(--n) - 1), minmax(0, 1fr)); }
  :host([narrow]) .hm-days .seg:first-child { padding: 0 6px; }
  /* The alerts on now, on top of the history. */
  .pa-now { margin-bottom: 16px; }
  .pa-now .acount { display: inline-flex; min-width: 1.4em; justify-content: center; padding: 0 6px; border-radius: var(--rp); font-size: 0.8em;
    background: var(--ac-warn); color: #000; }
  .pa-list li { align-items: center; flex-wrap: wrap; }
  :host([narrow]) .pa-list .ph-text { flex-basis: calc(100% - 40px); }
  :host([narrow]) .pa-list li > .btn { margin-left: auto; }
  .pa-list .ph-text.link { cursor: pointer; }
  .prw-levels { display: flex; flex-wrap: wrap; gap: 6px; }
  .prw-level { display: inline-flex; align-items: center; gap: 6px; padding: 4px 10px; border-radius: var(--rp); font-size: 0.85em;
    background: var(--ac-surface-2); }
  .prw-level .dot { width: 8px; height: 8px; border-radius: 50%; background: var(--c); }
  .prw-level b { font-variant-numeric: tabular-nums; }
  button.prw-level { border: 0; font: inherit; font-size: 0.85em; color: inherit; cursor: pointer; }
  button.prw-level:hover, button.prw-level:focus-visible { background: var(--ac-surface); outline: 1px solid var(--c); }
  .prw-level.on { box-shadow: inset 0 0 0 1.5px var(--c); font-weight: 600; }
  /* The scale of the outdoor temperature of the statistics, on its own right of the columns. */
  .ps-chart { display: flex; align-items: stretch; }
  .ps-chart > .ps-cols { flex: 1; min-width: 0; }
  .ps-axis { --t: 18px; --b: 18px; position: relative; flex: none; width: 3.2em; height: 190px; margin-left: 4px;
    border-left: 1px solid color-mix(in srgb, var(--ac-out) 45%, transparent); }
  .ps-axis.under { --b: 35px; }
  .ps-axis.empty { border-left-color: transparent; }
  .ps-axis span { position: absolute; left: 6px; top: calc(var(--t) + (100% - var(--t) - var(--b)) * var(--y)); transform: translateY(-50%);
    font-size: 11px; font-weight: 600; color: var(--ac-out); white-space: nowrap; }
  :host([narrow]) .ps-axis, :host([narrow]) .ps-axis.under { --t: 0px; --b: 18px; width: 30px; margin-left: 2px; }
  :host([narrow]) .ps-axis span { left: 3px; font-size: 10px; }
  /* The copy button of a row of the week: on hover or focus (always on a touch screen). */
  @media (hover: hover) {
    :host(:not([narrow])) .pw-copy { opacity: 0; transition: opacity .15s; }
    :host(:not([narrow])) .pw-row:hover .pw-copy, :host(:not([narrow])) .pw-copy:focus-visible { opacity: 1; }
  }
  .spane h2:focus { outline: none; }
`;
