# Vergelijking routeplanners

Bureauonderzoek vóór implementatie. Productdocumentatie beschrijft de interacties. De publieke ingang alleen bewijst geen geslaagde berekening. De bestaande Bocht-planner verdeelt vertrek en routevoorkeuren over twee stappen.

- Webplanner: routepunten via zoeken of kaart, automatische invoegpositie. Laat expliciete stadsvolgorde voorgaan. [Bron](https://support.komoot.com/hc/en-us/articles/10194270667034)
- Routebeschrijving: oorsprong wijzigen, tussenbestemmingen toevoegen en verslepen. Transit kent andere beperkingen. [Bron](https://support.google.com/maps/answer/144339)
- Puntenlijst en kaart zijn twee ingangen op één route. Bewerk dezelfde stop vanuit beide. [Bron](https://www.outdooractive.com/en/knowledgepage/how-does-the-route-planner-work-/50992312/)
- Mobiel: optrekbaar paneel neemt minder kaartruimte in. Vat invoer na berekening samen. [Bron](https://support.komoot.com/hc/en-us/articles/10206792140826)
- Activiteit kiezen en routepunten plaatsen. Houd de activiteit naast het vertrek. [Bron](https://www.outdooractive.com/en/knowledgepage/creating-a-route/812698184/)
- Publieke ingang toont app- en aanmeldpromotie in tekstweergave. Geen afgeronde route getest. [Bron](https://www.komoot.com/plan)
- Directe route Gent–Deinze niet bereikbaar via tekstweergave. [Bron](https://www.google.com/maps/dir/Gent/Deinze)
- Publieke planner scheidt routepunten en kaartlagen. [Bron](https://www.outdooractive.com/en/routeplanner/)
- Routeringsprofielen en kaart zijn afzonderlijke keuzes. [Bron](https://brouter.de/brouter-web/)
- Fietsplanner biedt vertrek en bestemming naast de kaart. [Bron](https://cycle.travel/map)
- Behoud toetsenbordbediening en geef iedere marker een unieke naam. [Bron](https://leafletjs.com/examples/accessibility/)
- Controleer markeropties en attributie bij kaartwijzigingen. [Bron](https://leafletjs.com/reference.html)
- OpenStreetMap-credit zichtbaar bij de kaart houden. [Bron](https://www.openstreetmap.org/copyright)
- Herkenbare silhouetten gebruiken voor voorzieningen. [Bron](https://labs.mapbox.com/maki-icons/)
- Native datumkiezer houdt toestelgebonden invoer. [Bron](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/input/date)
- Tijdwaarde apart van de lokale presentatie behandelen. [Bron](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/input/time)
- Benoem de actuele afstand in km bij de schuif. [Bron](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/input/range)
- Geef omhoog/omlaag als alternatief voor slepen. [Bron](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html)
- Alle routebewerkingen met toetsen bereikbaar maken. [Bron](https://www.w3.org/WAI/WCAG22/Understanding/keyboard.html)
- Behoud focus bij verplaatsing of verwijdering. [Bron](https://www.w3.org/WAI/WCAG22/Understanding/focus-order.html)
- Kondig wachten en resultaat aan. [Bron](https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html)
- Gebruik vorm en lijnpatroon naast kleur. [Bron](https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html)
- Zorg voor herkenbare knoppen en lijnen. [Bron](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html)
- Ruimte tussen verplaats- en verwijderknop. [Bron](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html)
- Laat rijen op een smal scherm herschikken. [Bron](https://www.w3.org/WAI/WCAG22/Understanding/reflow.html)

## Hoogte, wegdek en kaart

Outdooractive verbindt een selectie in het hoogteprofiel met de kaart. Hier delen profiel en wegdek één afstandsas. Alleen geordende bronsegmenten mogen een positie aanwijzen. Een totaal per materiaal zonder segmentvolgorde blijft een verdeling. Gebruik tik voor directe selectie en laat verticaal scrollen aan de browser. Lang indrukken voegt bij deze actie wachttijd toe en concurreert met scrollen. Een native bereikbediening levert ook Home, End en pijltjes. [Sliderpatroon](https://www.w3.org/WAI/ARIA/apg/patterns/slider/) · [Pointer cancellation](https://www.w3.org/WAI/WCAG22/Understanding/pointer-cancellation.html) · [Hover en focus](https://www.w3.org/WAI/WCAG22/Understanding/content-on-hover-or-focus.html).

De publieke De-slop-index kon niet worden opgehaald. De projectkopie wijst op functionele pictogrammen, voldoende tikruimte en controle van de ingevulde toestand. Toegepast op de vorm van de voorzieningen en de compacte samenvatting. [Projectchecklist](de-slop-no-nos.md)

Bij controle in Chromium op 29 november gaf Komoot de navigatie Planner en de aanmeldactie vrij. Outdooractive toonde de keuze tussen kaartpunten en het invoeren van begin en einde links, met een accountgrens voor extra punten. cycle.travel toonde From, To en ondergrondkeuze direct in de publieke kaart. De Google Maps-route Gent–Deinze en De-slop bereikten binnen 20 seconden geen geladen pagina. Voor de Google-volgorde komt het bewijs uit de productdocumentatie.
