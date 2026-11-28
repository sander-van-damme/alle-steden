# Ontwerpcontrole · Alle Steden

Werklijst bij de [De-slop-index](de-slop-no-nos.md). Een bevinding beschrijft een concreet scherm en wordt na publicatie pas afgevinkt na controle op desktop en mobiel. Niet elke afgevinkte controle hoeft tot een wijziging te leiden. Niet-toepasselijke verkoop- en galerijpatronen tellen niet als gebreken.

## Eerste controle · 28 november 2026

| Scherm / toestand | Controles | Gezien en beslissing | Bewijs |
| --- | --- | --- | --- |
| Planner, leeg en met gekozen vervoer | G10, G14, G25, G32, D58, D62 | Omlijning van niet-geselecteerde vervoerswijzen en route-eindes had onvoldoende onderscheid met salie. Verduidelijk de grenzen; behoud tekst, zichtbare focus en het non-kleurverschil van de gekozen toestand. | Chromium: desktop en mobiel; herhaal op productie |
| Planner, pauze toevoegen op een smal scherm | G28, D41, D46, D47 | De dropdown vroeg op smalle schermen tegelijk plaats voor de knop en herhaalde duur in elke optie. Geef het label en de duur één plek, laat de gekozen plaats voluit staan en plaats de knop eronder op smalle schermen. | Chromium: desktop en mobiel; herhaal op productie |
| Stadsfiche, meerdere buitenstops | G31, G36, D26, D47, D61 | In de lijst herhaalde elke buitenstop een lange status met een rode streep. Maak er korte metadata van en licht de betekenis één keer toe; binnenbezoek blijft onbevestigd. | Chromium: desktop en mobiel; herhaal op productie |
| Mijn bezoeken, stad toevoegen | G10, G25, D58, D62 | De selectierand verloor zich tussen het matte formulier en de achtergrond. Gebruik dezelfde controlerand als de planner. Labels, kaart en lokale opslag blijven. | Chromium: desktop en mobiel; herhaal op productie |
| Over, Privacy en Gebruiksvoorwaarden | G7, D48–D51, D60 | Dit zijn leesdocumenten, geen landingspagina’s: links blijven onderlijnd, regelbreedte is beperkt, privacytekst blijft in bullets. Geen nieuwe decoratie nodig; juridische inhoud van dit werk valt buiten scope. | Controle van opbouw en mobile overflow |
| Kalender, maand en gekozen dag | G14, G31, D01, D43, D47, D58, D62 | Op mobiel stond de agenda onder kalender én kaart. Voeg een korte sprong toe die focus meeneemt. Dagweergave herhaalt de dag niet per regel; een eerder gestart evenement krijgt ‘Loopt al’ in plaats van een datum uit een andere maand. Gelijkwaardige randen bij Locatie en activiteitstype. | `tests/calendar-browser.mjs`, `tests/calendar-map-browser.mjs` |
| Steden, lijst, filter en geen treffer | G14, G38, D43, D44, D47 | Namen waren zonder hover niet goed herkenbaar als link. Maak de link permanent herkenbaar, zet op mobiel een sprong naar de lijst en laat geen lege lijst of kaart staan bij nul treffers. | `tests/city-map-browser.mjs`, `tests/location-browser.mjs` |
| Routekaart, buitenstop vlak bij vertrek of aankomst | D42, D59, D62 | Een ster of andere stop kon over A of B vallen. Alleen het symbool van de stop schuift op, met een lijn naar de echte locatie; de route en GPX veranderen niet. | `tests/route-view-browser.mjs`, `tests/planner-map-stops-browser.mjs` |
| Routekaarten, gegevensbronnen en waarschuwingsstatus | G24, G31, D26, D32, D59 | A–B, kaarten, stops, jacht/RAVeL en bewegende laadfeedback zijn betekenisvol. Geen verplichte bron, toetsenbordbediening of waarschuwing verbergen op basis van een esthetische suggestie. | Bestaande route- en browsertests |

De audit via URL op de kalender gaf een oude of onjuiste beschrijving (serif, crème en drie keuzelijsten). De huidige pagina heeft salie, Barlow, één locatiezoeker en de kaart. Die score is geen meting van de huidige interface; gebruik een gecontroleerde verse schermafbeelding voor een nieuwe audit.
