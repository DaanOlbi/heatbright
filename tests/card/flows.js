// The settings forms of the integration, as Home Assistant answered them (flows.json,
// written by tests/ha/test_panel_settings.py): given to a fake Home Assistant in the page.
const flows = require("./flows.json");

/** In the page: ``hass`` answers the forms; what is sent is kept in window.sent. */
const answer = (flows, opts = {}) => {
  const open = {};
  let n = 0;
  window.sent = [];
  window.flowsOpen = open;
  const form = (id, step) => ({ ...step, flow_id: id });
  window.answerFlows = (hass) => {
    const ws = hass.callWS;
    hass.callWS = async (msg) => {
      if (msg.type === "frontend/get_translations") return { resources: flows.texts[msg.language] || flows.texts.en };
      if (msg.type === "config_entries/subentries/list") return opts.scenarios || [];
      if (msg.type === "config_entries/subentries/delete") return void window.sent.push(msg);
      return ws(msg);
    };
    hass.callApi = async (method, path, data) => {
      window.sent.push({ method, path, data });
      const id = path.split("/flow/")[1];
      if (method === "DELETE") return void delete open[id];
      if (!id) {
        const kind = Array.isArray(data.handler) ? data.handler[1] : "house";
        const flow = `f${++n}`;
        open[flow] = { kind, steps: [], existing: kind === "house" || !!data.subentry_id };
        if (kind === "scenario") open[flow].steps = [...flows.scenario];
        else if (!data.subentry_id && kind === "room") open[flow].steps = [flows.new_room];
        else return form(flow, flows[`${kind}_menu`]);
        return form(flow, open[flow].steps.shift());
      }
      const flow = open[id];
      if (!flow) throw { status_code: 404, body: { message: "Invalid flow specified" } };
      if (data.next_step_id) flow.steps = [...flows[flow.kind][data.next_step_id]];
      else if (opts.refuse) throw { status_code: 400, body: { errors: opts.refuse } };
      const next = flow.steps.shift();
      if (next) return form(id, next);
      delete open[id];
      return flow.kind !== "house" && flow.existing ? { type: "abort", reason: "reconfigure_successful" } : { type: "create_entry" };
    };
    return hass;
  };
};
module.exports = { flows, answer };
