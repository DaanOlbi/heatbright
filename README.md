# HeatBright

Integratie voor Home Assistant die een huis kamer per kamer verwarmt en een ketel met aan/uit-contact zo weinig mogelijk laat starten. Gemaakt voor woningen met vloerverwarming, radiatoren of allebei.

Gebouwd op [Smart Heating Control (SHC) 2.7.3](https://github.com/sandreialexandru/Smart-Heating-Control) van sandreialexandru (MIT-licentie). Schema's, aanwezigheid, ramen, meldingen, zelflerend kamermodel, kaart en paneel komen daaruit.

## Wat is er anders dan SHC

| | SHC | HeatBright |
|---|---|---|
| Ketel starten | zodra een kamer (of een vast aantal kamers) vraagt | zodra de kamers samen genoeg warmte opnemen (kW), met een maximale wachttijd |
| Vloerverwarming | regelt als elke andere kamer | kijkt 12 uur vooruit en neemt warmte op terwijl de ketel toch draait |
| Zon | telt mee in de voorspelling | een koele vloer die de zon zelf opwarmt, start de ketel niet |
| Tweede verwarming in een kamer | niet | springt bij, of verwarmt eerst bij zacht weer |
| Kring zonder kraan | niet bekend | telt mee als warmteafname |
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

## Ketel instellen

Huis → Instellingen → Warmtebron:

- **Minimale warmtevraag voor een start**: het kleinste vermogen van de ketel in kW (staat in de handleiding). Dit zet de slimme ketelregeling aan. 0 = uit, dan gedraagt de ketel zich zoals bij SHC.
- **Langste wachttijd op andere kamers**: standaard 60 minuten.
- **Meteen starten vanaf zoveel onder het doel**: standaard 0,6 °C.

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

**Bijspringen** helpt alleen zolang de kamer te ver onder haar doel zit. **Eerst** verwarmt de kamer alleen bij zacht weer; de ketel start voor die kamer pas als dat niet volstaat. Een airco die koelt of die je zelf aanzette, blijft ongemoeid.

Koelen met de integratie zit er niet in.

## Gasverbruik

Kies onder Energie de gasmeterstand. Gas dat verbruikt wordt terwijl de ketel niet verwarmt (warm water, koken) wordt apart geteld. De digitale meter geeft de gasstand hoogstens om de 5 minuten door, dus warm water tijdens het verwarmen telt mee als verwarming. **Gas per graaddag** haalt het weer eruit, zodat je weken kunt vergelijken.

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
