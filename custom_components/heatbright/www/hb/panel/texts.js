// Texts of the panel of HeatBright (the menu, the overview, the settings). Other languages: English.

import { textLanguage } from "../core/i18n.js";

export const PANEL_TEXT = {
  en: {
    nav: "Menu", nav_rooms: "Overview", nav_heat: "Boiler", nav_week: "Schedule", nav_insight: "Insights", nav_settings: "Settings",
    all_rooms: "All rooms", other_rooms: "Rooms", all_warm: "Every room is warm enough", room_cold: "1 room below its target", rooms_cold: "{n} rooms below their target",
    boiler_burning: "The boiler heats", boiler_waiting: "The boiler waits", boiler_off: "The boiler is off", heat_on: "Heat is asked for", heat_off: "No heat is asked for",
    since: "since {time}", until: "until {time} at the latest", open_room: "Open {room}", schedule_room: "Room settings",
    set_house: "House", set_rooms: "Rooms", set_scenarios: "Scenarios", set_about: "About", set_find: "Search a setting group", add_room: "Add a room", add_scenario: "Add a scenario",
    set_intro: "Choose what you want to change.", set_room_intro: "Each part is saved on its own; the rest of the room stays as it is.",
    save: "Save", next: "Next", cancel: "Cancel", saved: "Saved", back: "Back", retry: "Try again", loading: "Loading…", none: "None", choose: "Choose…", add: "Add…", remove: "Remove {name}",
    search_entity: "Search by name or entity", no_match: "Nothing found", clear: "Clear", on: "On", off: "Off", per_line: "One line per day or group of days.",
    failed: "This could not be opened. {error}", failed_save: "Not saved. {error}", check: "Check the marked fields.", required: "Fill this in.", too_low: "At least {min}.", too_high: "At most {max}.",
    admin: "Only an administrator of Home Assistant can change the settings.", unsaved: "This form has changes that are not saved. Leave it?", leave: "Leave", stay: "Stay",
    delete_room: "Delete this room", delete_scenario: "Delete this scenario", delete_sure: "Delete {name}, with everything learned? This cannot be undone.", delete: "Delete",
    media: "The picture from the media of Home Assistant: its address (media-source://…)", in_ha: "Open in Home Assistant",
    about_version: "Version {version}", about_by: "Made for Olbright.", about_shc: "Built on Smart Heating Control (SHC) 2.7.3 by sandreialexandru, MIT licence. Letters: Inter, SIL Open Font License.",
    g_heat: "Heat", g_people: "People and time", g_tune: "Smart control", g_look: "Messages and look", g_room: "The room", g_warm: "How it is heated", g_when: "When and how warm", g_guard: "Sensors and limits",
    house_loading: "The house starts again with the new settings…",
  },
  nl: {
    nav: "Menu", nav_rooms: "Overzicht", nav_heat: "Ketel", nav_week: "Planning", nav_insight: "Inzichten", nav_settings: "Instellingen",
    all_rooms: "Alle ruimtes", other_rooms: "Ruimtes", all_warm: "Alle ruimtes zijn warm genoeg", room_cold: "1 ruimte onder haar doel", rooms_cold: "{n} ruimtes onder hun doel",
    boiler_burning: "De ketel verwarmt", boiler_waiting: "De ketel wacht", boiler_off: "De ketel is uit", heat_on: "Er is warmtevraag", heat_off: "Er is geen warmtevraag",
    since: "sinds {time}", until: "tot uiterlijk {time}", open_room: "{room} openen", schedule_room: "Instellingen van deze ruimte",
    set_house: "Huis", set_rooms: "Ruimtes", set_scenarios: "Scenario's", set_about: "Over", set_find: "Zoek een groep instellingen", add_room: "Ruimte toevoegen", add_scenario: "Scenario toevoegen",
    set_intro: "Kies wat je wilt aanpassen.", set_room_intro: "Elk onderdeel wordt apart bewaard; de rest van de ruimte blijft zoals ze is.",
    save: "Bewaren", next: "Verder", cancel: "Annuleren", saved: "Bewaard", back: "Terug", retry: "Opnieuw proberen", loading: "Laden…", none: "Geen", choose: "Kies…", add: "Toevoegen…", remove: "{name} verwijderen",
    search_entity: "Zoek op naam of entiteit", no_match: "Niets gevonden", clear: "Wissen", on: "Aan", off: "Uit", per_line: "Eén regel per dag of groep dagen.",
    failed: "Dit kon niet geopend worden. {error}", failed_save: "Niet bewaard. {error}", check: "Kijk de aangeduide velden na.", required: "Vul dit in.", too_low: "Minstens {min}.", too_high: "Hoogstens {max}.",
    admin: "Alleen een beheerder van Home Assistant kan de instellingen aanpassen.", unsaved: "Op dit scherm staan wijzigingen die niet bewaard zijn. Toch weggaan?", leave: "Weggaan", stay: "Blijven",
    delete_room: "Deze ruimte verwijderen", delete_scenario: "Dit scenario verwijderen", delete_sure: "{name} verwijderen, met alles wat geleerd is? Dit kan niet ongedaan gemaakt worden.", delete: "Verwijderen",
    media: "De afbeelding uit de media van Home Assistant: het adres (media-source://…)", in_ha: "Openen in Home Assistant",
    about_version: "Versie {version}", about_by: "Gemaakt voor Olbright.", about_shc: "Gebouwd op Smart Heating Control (SHC) 2.7.3 van sandreialexandru, MIT-licentie. Lettertype: Inter, SIL Open Font License.",
    g_heat: "Warmte", g_people: "Mensen en tijd", g_tune: "Slimme regeling", g_look: "Meldingen en stijl", g_room: "De ruimte", g_warm: "Hoe ze verwarmd wordt", g_when: "Wanneer en hoe warm", g_guard: "Sensoren en grenzen",
    house_loading: "Het huis start opnieuw met de nieuwe instellingen…",
  },
};

export const panelText = (hass, key, values = {}) => {
  const table = PANEL_TEXT[textLanguage(hass)] || PANEL_TEXT.en;
  return String(table[key] ?? PANEL_TEXT.en[key] ?? key).replace(/\{(\w+)\}/g, (m, k) => values[k] ?? m);
};
