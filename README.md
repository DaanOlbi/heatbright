# HeatBright

Integratie voor Home Assistant die een huis kamer per kamer verwarmt en een ketel met aan/uit-contact zo weinig mogelijk laat starten. Gemaakt voor woningen met vloerverwarming, radiatoren of allebei.

Gebouwd op [Smart Heating Control (SHC) 2.7.3](https://github.com/sandreialexandru/Smart-Heating-Control) van sandreialexandru (MIT-licentie). Schema's, aanwezigheid, ramen, meldingen en het zelflerende kamermodel komen daaruit. De ketelregeling, de prioriteiten, het paneel, het configuratiescherm en de vormgeving zijn van HeatBright.

![Het overzicht van HeatBright](docs/overzicht.png)

## Wat is er anders dan SHC

| | SHC | HeatBright |
|---|---|---|
| Ketel starten | zodra een kamer (of een vast aantal kamers) vraagt | zodra de kamers samen genoeg warmte opnemen (kW), met een maximale wachttijd |
| Vloerverwarming | regelt als elke andere kamer | kijkt 12 uur vooruit en neemt warmte op terwijl de ketel toch draait |
| Zon | telt mee in de voorspelling | een koele vloer die de zon zelf opwarmt, start de ketel niet |
| Tweede verwarming in een kamer | niet | springt bij, of verwarmt eerst bij zacht weer |
| Prioriteit per ruimte | niet | hoog, normaal of laag, met een eigen schema (nacht: slaapkamer, dag: leefruimte) |
| Kring zonder kraan | niet bekend | telt mee als warmteafname |
| Instellen | in de schermen van Home Assistant, stap na stap | op het paneel, per onderdeel |
| Uitzicht | volgt het thema van Home Assistant | eigen stijl, licht en donker, met instelbare kleur |
| Gas | niet | gas voor verwarming, ketelstarts en gas per graaddag, met en zonder slimme regeling |

Vorst, een kamer die ver onder haar doel zit, een handmatige wijziging en een optimale start wachten nooit.

## Installeren

Je hebt Home Assistant 2026.6 of nieuwer nodig.

### Via HACS

[![Openen in HACS](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=DaanOlbi&repository=heatbright&category=integration)

1. Klik op de knop hierboven. Of voeg in HACS via ⋮ → Aangepaste repositories `https://github.com/DaanOlbi/heatbright` toe, type **Integratie**.
2. Kies **Downloaden** en herstart Home Assistant.
3. Instellingen → Apparaten en diensten → Integratie toevoegen → **HeatBright**.

### Met de hand

Kopieer de map `custom_components/heatbright` uit deze repository naar `config/custom_components/heatbright` en herstart Home Assistant. Voeg daarna de integratie toe zoals in stap 3.

### Overstappen van SHC of van Slimme Verwarming 0.1.0

HeatBright heette in versie 0.1.0 Slimme Verwarming. De stappen zijn dezelfde.

1. Maak een back-up van Home Assistant.
2. Kies bij het toevoegen **Bestaand huis overnemen**. Kamers, schema's en alles wat geleerd is, worden gekopieerd. Aan het bestaande huis verandert niets.
3. Het nieuwe huis start in pauze. Zolang de vorige integratie dezelfde apparaten aanstuurt, kan de pauze niet af.
4. Schakel de vorige integratie uit: Apparaten en diensten → de integratie → ⋮ → Uitschakelen.
5. Zet de pauze van HeatBright af.

Terug: zet HeatBright in pauze, schakel het uit en schakel de vorige integratie weer in. Werkt alles, dan mag je de vorige integratie verwijderen, met haar map in `custom_components`.

De entiteiten krijgen nieuwe namen. Pas eigen automatiseringen en kaarten aan (`custom:heatbright-card`).

## Het paneel

HeatBright staat in de zijbalk van Home Assistant, met vijf pagina's:

| Pagina | Toont |
|---|---|
| Overzicht | het huis in één zin en een tegel per ruimte, met + en − voor het doel. Klik op een tegel voor de grafiek, het schema en de niveaus. |
| Ketel | ketelstarts, gas en prioriteiten |
| Planning | wat het schema vandaag en de komende zes dagen doet |
| Inzichten | statistieken, geschiedenis en toestellen |
| Instellingen | het huis, elke ruimte en elk scenario (alleen voor beheerders) |

![De instellingen van een ruimte](docs/instellingen.png)

**Instellingen** is opgedeeld in onderdelen. Je opent alleen wat je wilt wijzigen, de rest blijft zoals het was. Dezelfde instellingen staan ook onder Apparaten en diensten → HeatBright.

De stijl kies je onder Instellingen → het huis → **Weergave**: de stijl van HeatBright of het thema van Home Assistant, licht of donker, en de kleur van de gekozen knoppen. Dit geldt ook voor de kaarten.

## Ketel instellen

Paneel → Instellingen → het huis → Warmtebron:

- **Minimale warmtevraag voor een start**: het kleinste vermogen van de ketel in kW (staat in de handleiding). Dit zet de slimme ketelregeling aan. 0 = uit, dan gedraagt de ketel zich zoals bij SHC.
- **Langste wachttijd op andere kamers**: standaard 60 minuten.
- **Meteen starten vanaf zoveel onder het doel**: standaard 0,6 °C.

Onder **Fijnregeling van de slimme starts** staan de waarden voor vloeren en zon. De standaardwaarden passen voor de meeste huizen:

| Instelling | Standaard |
|---|---|
| Deel van de warmtevraag dat kamers zelf moeten vragen | 50 % |
| Vloeren vooruit plannen | 12 uur |
| Een vloer hoogstens zo vroeg vullen voor een warmer niveau | 4 uur |
| Op de zon wachten | 5 uur (0 = niet) |
| Extra afkoeling van een vloer terwijl ze op de zon wacht | 0,2 °C |

De schakelaar **Slimme ketelregeling** zet dit tijdelijk uit, om dagen met en zonder te vergelijken.

## Kamer instellen

Elke kamer heeft een eerste verwarming en eventueel een tweede.

| Situatie | Verwarmd door | Verdere keuzes |
|---|---|---|
| Radiatoren met slimme kranen | Andere thermostaten / radiatorkranen | Warmteafgifte: radiatoren |
| Vloerkring met een relais of zoneklep | Schakelaar | Warmteafgifte: vloer in chape of droogbouw |
| Vloerkring met een eigen thermostaat | Andere thermostaten | Warmteafgifte: vloer |
| Vloer en radiatoren, elk apart te sturen | De vloer | Tweede verwarming: de radiatorkranen, via de warmtebron van het huis |
| Vloer en radiatoren op één kraan | De kraan of het relais | Warmteafgifte: vloer en radiatoren op één kraan |
| Vloer niet te sturen, radiatoren wel | De radiatorkranen | Kring zonder kraan: het vermogen van de vloer |
| Niets te sturen in de kamer | Schakelaar, zonder relais | De sensor van de kamer start de ketel |
| Wand- of plafondverwarming, convectoren | Kraan of relais | Warmteafgifte: naar keuze |
| Kamer met airco én ketel | De kranen of de vloer | Tweede verwarming: de airco, taak Bijspringen of Eerst |
| Elektrische verwarming als hulp | De kranen of de vloer | Tweede verwarming: de schakelaar |
| Alleen elektrisch, airco of kachel | Thermostaat of schakelaar | "Verwarmt via de warmtebron van het huis" uit |
| Meerdere kamers op één pomp of zoneklep | Per kamer | Circuit: het relais van die pomp |
| Kamer die de ketel niet mag starten | Naar keuze | "Kan de warmtebron starten" uit |

Blijft een kraan warmte vragen terwijl de kamersensor al boven het doel zit, dan start HeatBright daarvoor de ketel niet. Je stelt dit per kamer in bij **Sensoren**: aan of uit, en vanaf hoeveel graden boven het doel (standaard 0,5 °C; een kleinere waarde houdt de kamer dichter bij het doel, maar kan de ketel vaker laten starten). De kraan zelf blijft open tot haar eigen voeler warm genoeg is; stel daarom ook de **kalibratie** in, of zet **Verwarmen op de kamersensor** aan.

**Bijspringen** helpt alleen zolang de kamer te ver onder haar doel zit. **Eerst** verwarmt de kamer alleen bij zacht weer; de ketel start voor die kamer pas als dat niet volstaat. Een airco die koelt of die je zelf aanzette, blijft ongemoeid.

Koelen met de integratie zit er niet in.

## Prioriteiten

Elke kamer heeft een prioriteit: **hoog**, **normaal** of **laag**, met eventueel een schema. Instellen kan bij de kamer (stap Prioriteit), op de prioriteitenkaart, met de keuzelijst **Prioriteit** van de kamer of met de actie `heatbright.set_priority`.

```
22:00 hoog, 07:00 normaal
weekend: 23:00 hoog, 09:00 normaal
```

Een regel zonder naam geldt elke dag. `workday`, `weekend` en `mon` tot `sun` gelden voor die dagen. Voor het eerste tijdstip van een dag loopt de laatste prioriteit van de dag ervoor door.

| Prioriteit | Wat het doet |
|---|---|
| Hoog | De ketel wacht hoogstens een kwart van de wachttijd op andere kamers en start al bij een kleinere daling. Zit de kamer 0,5 °C of meer onder haar doel, dan wijken kamers met een lagere prioriteit. |
| Normaal | Zoals zonder prioriteiten. |
| Laag | Warmt mee op als de ketel toch draait. Start hem pas zelf vanaf 1 °C onder het doel. |

Wijken betekent: het doel ligt tijdelijk 0,5 °C lager en hoogstens 3 uur. Een kamer wijkt alleen als de andere kamers samen nog genoeg warmte opnemen voor de ketel. Vorstbeveiliging en een handmatige wijziging wijken nooit. De getallen hierboven zijn standaardwaarden: pas ze aan onder Instellingen → het huis → **Gewicht van de prioriteiten**. Bij de kamer zelf stel je in hoeveel zij wijkt (0 = nooit). Een prioriteit verandert het temperatuurschema niet. Een kamer die met optimale start vroeger begint te verwarmen, krijgt dan al de prioriteit van het moment waarop ze warm moet zijn.

Gebruik voor een leefruimte met vloerverwarming 's nachts liever **normaal** dan **laag**: een vloer die 's nachts verder afkoelt, haalt dat overdag bij vriesweer moeilijk in.

## Kaarten

Alle kaarten komen mee met de integratie en staan in de kaartkiezer van het dashboard.

| Kaart | Type | Toont |
|---|---|---|
| HeatBright | `custom:heatbright-card` | alles van huis en kamers, met schema's |
| Overzicht | `custom:heatbright-status-card` | ketel, buiten, aanwezigheid en de koudste kamers |
| Ketel | `custom:heatbright-boiler-card` | wat de ketel doet en waarom, starts en branduren per dag, slimme starts aan/uit |
| Gas | `custom:heatbright-gas-card` | gas per dag, per graaddag met en zonder slimme starts, kosten als je `price` invult |
| Prioriteiten | `custom:heatbright-priority-card` | wie nu voorrang krijgt, de dag van elke kamer, en aanpassen |

Alles is in de visuele editor in te stellen: titel, huis, ruimtes en per onderdeel of het getoond wordt.

| Kaart | Eigen opties |
|---|---|
| Overzicht | `sort` (`cold`, `name`, `priority`, `own`), `cold_from` (0,5°), `max_rooms` (5), `show_boiler`, `show_outdoor`, `show_presence`, `show_rooms` |
| Ketel | `chart` (`starts`, `hours`), `days` (14), `show_switch`, `show_why`, `show_rooms`, `show_values`, `show_chart`, `show_table` |
| Gas | `price` (per m³), `days` (14), `show_values`, `show_chart`, `show_other`, `show_compare`, `show_table` |
| Prioriteiten | `day_start` (07:00), `night_start` (22:00), `rest_level` (`normal`, `low`), `show_temperature`, `show_day`, `editable` |

Voor alle vier: `title`, `show_title`, `house` (sensor Aanwezigheid, bij meer dan één huis) en, bij overzicht en prioriteiten, `rooms`. De ketelkaart heeft een ingestelde ketel nodig, de gaskaart een gasmeter. De vier kleine kaarten zijn er in het Nederlands en het Engels.

## Gasverbruik

Kies onder Energie de gasmeterstand. Gas dat verbruikt wordt terwijl de ketel niet verwarmt (warm water, koken) wordt apart geteld. De digitale meter geeft de gasstand hoogstens om de 5 minuten door, dus warm water tijdens het verwarmen telt mee als verwarming. **Gas per graaddag** haalt het weer eruit, zodat je weken kunt vergelijken. De grens voor de graaddagen is instelbaar (standaard 16,5 °C).

## Veiligheid

De integratie schakelt alleen de warmtevraag. De eigen beveiligingen van de ketel, de maximaalthermostaat van de vloerverwarming en de oververhittingsbeveiliging van elektrische toestellen moeten altijd los hiervan blijven werken.

## Simulatie

`tests/sim/sim_house.py` laat de echte code een verzonnen woning verwarmen (2 vloeren, 4 radiatorkamers, ketel van 5 tot 20 kW), 3 dagen leren en 3 dagen meten, met en zonder de slimme regeling.

| Per dag | Zonder (zoals SHC) | Met |
|---|---|---|
| Branderstarts bij gemiddeld 7 °C buiten | 12,7 | 8,0 |
| Gemiddelde brandtijd bij 7 °C | 57 min | 89 min |
| Kou onder het doel bij 7 °C | 12,0 graaduren | 7,9 graaduren |
| Gas bij 7 °C | 9,5 m³ | 9,4 m³ |
| Branderstarts bij gemiddeld 0 °C buiten | 7,7 | 7,7 |
| Kou onder het doel bij 0 °C | 29,2 graaduren | 21,0 graaduren |
| Gas bij 0 °C | 13,7 m³ | 13,7 m³ |

Dit toont de richting, niet wat een echt huis zal besparen. In deze simulatie daalt het aantal starts bij zacht weer en zijn de kamers warmer, maar het gasverbruik blijft gelijk.

Met prioriteiten (slaapkamers 's nachts hoog, leefruimte overdag hoog, verder normaal) hadden de slaapkamers bij 7 °C ongeveer een vijfde minder kou en ging het van 8,0 naar 8,7 branderstarts per dag. Bij 0 °C maakte het bijna niets uit, want dan brandt de ketel bijna de hele dag voor alle kamers.

## Licentie

MIT, zie [LICENSE](LICENSE). Gebaseerd op Smart Heating Control van sandreialexandru (MIT). Het lettertype Inter valt onder de SIL Open Font License, zie `custom_components/heatbright/www/hb/fonts/LICENSE-Inter.txt`.
