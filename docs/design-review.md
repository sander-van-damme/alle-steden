# Ontwerpcontrole · Alle Steden

Werklijst bij de [De-slop-index](de-slop-no-nos.md). Een bevinding beschrijft een concreet scherm en wordt na publicatie pas afgevinkt na controle op desktop en mobiel. Niet elke afgevinkte controle hoeft tot een wijziging te leiden. Niet-toepasselijke verkoop- en galerijpatronen tellen niet als gebreken.

## Eerste controle · 28 november 2026

| Scherm / toestand | Controles | Gezien en beslissing | Bewijs |
| --- | --- | --- | --- |
| Planner, leeg en met gekozen vervoer | G10, G14, G25, G32, D58, D62 | Omlijning van niet-geselecteerde vervoerswijzen en route-eindes had onvoldoende onderscheid met salie. Verduidelijk de grenzen; behoud tekst, zichtbare focus en het non-kleurverschil van de gekozen toestand. | Chromium: desktop en mobiel; herhaal op productie |
| Planner, pauze toevoegen op een smal scherm | G28, D41, D46, D47 | De dropdown vroeg op smalle schermen tegelijk plaats voor de knop en herhaalde duur in elke optie. Geef het label en de duur één plek, laat de gekozen plaats voluit staan en plaats de knop eronder op smalle schermen. | Chromium: desktop en mobiel; herhaal op productie |
| Stadsfiche, meerdere buitenstops | G31, G36, D26, D47, D61 | In de lijst herhaalde elke buitenstop een lange status met een rode streep. Maak er korte metadata van en licht de betekenis één keer toe; binnenbezoek blijft onbevestigd. | Chromium: desktop en mobiel; herhaal op productie |
| Stadsfiche op aanraakscherm, titellinks | G28, D41, D44, D46, D62 | Een naam onder de sectiekop was alleen binnen de kleine tekstregel aantikbaar. Geef de link zelf minimaal 44 × 44 px zonder bronlinks, informatie of naburige rijen te bedekken. Behoud de compacte desktoplijst. | `tests/browser.mjs`: Gent, Dinant en een dynamische route in Andenne |
| Bezochte stad | G10, G25, D58, D62 | Eén knop bij de stad in de lijst en op de stadspagina. De kaart deelt de lokale bezoekstatus en de oude url leidt naar Steden. | Chromium: desktop en mobiel; herhaal op productie |
| Over, Privacy en Gebruiksvoorwaarden | G7, D48–D51, D60 | Dit zijn leesdocumenten, geen landingspagina’s: links blijven onderlijnd, regelbreedte is beperkt, privacytekst blijft in bullets. Geen nieuwe decoratie nodig; juridische inhoud van dit werk valt buiten scope. | Controle van opbouw en mobile overflow |
| Kalender, maand en gekozen dag | G14, G31, D01, D43, D47, D58, D62 | Het maandrooster volgt direct op de titel; de secundaire kaart, dubbele uitleg, bronstatus per aanbieder en handmatige paginering zijn weg. De volledige agenda volgt onder het rooster. Filter en sortering openen pas op verzoek. Afstand is in vogelvlucht tot het stadscentrum, alleen na browserlocatie. | `tests/calendar-browser.mjs`, `tests/location-browser.mjs` |
| Steden, kaart en lijst | G14, G38, D43 | Steden is een overzicht: alleen de titel, kaart en alfabetische lijst staan centraal. De foto, zoekteller, locatiezoeker en overbodige sprong naar de lijst zijn weg. Namen blijven herkenbaar als links; de kaart werkt met toetsenbord en aanraking. Kalender behoudt de locatiezoeker. | `tests/city-map-browser.mjs`, `tests/location-browser.mjs` |
| Planner, route berekenen met verfijning open | G26, G31, D43, D47, D62 | De zoek- en foutmelding en het resultaat stonden onder het hele verfijningsblok. Geef zoekfeedback bij Bereken route en daar één sprong naar het klaargekomen resultaat. Verplaats focus alleen als de bezoeker die sprong kiest. | `tests/planner-mobility-browser.mjs` |
| Routekaart, buitenstop vlak bij vertrek of aankomst | D42, D59, D62 | Een ster of andere stop kon over A of B vallen. Alleen het symbool van de stop schuift op, met een lijn naar de echte locatie; de route en GPX veranderen niet. | `tests/route-view-browser.mjs`, `tests/planner-map-stops-browser.mjs` |
| Routekaarten, gegevensbronnen en waarschuwingsstatus | G24, G31, D26, D32, D59 | A–B, kaarten, stops, jacht/RAVeL en bewegende laadfeedback zijn betekenisvol. Geen verplichte bron, toetsenbordbediening of waarschuwing verbergen op basis van een esthetische suggestie. | Bestaande route- en browsertests |

De audit via URL op de kalender gaf een oude of onjuiste beschrijving (serif, crème en drie keuzelijsten). De huidige pagina heeft salie en Barlow. De locatiezoeker staat in het uitklapbare filter van de kalender en de secundaire kaart is verwijderd. Die score is geen meting van de huidige interface; gebruik een gecontroleerde verse schermafbeelding voor een nieuwe audit.

### Planner: vertrek eerst, verfijnen na de voorstellen

De uitgeklapte oude planner combineerde drie vervoerskeuzes, dubbele stadsbediening, twee afstanden met schuiven en bezoekfilters op één formulier. De nieuwe bediening heeft één actie per stap, twee vervoerskeuzes en één richtafstand; bezoekfilters en tussensteden staan bij de routevoorstellen. Hetzelfde zoekveld houdt suggesties voor stad, adres en huidige locatie bij elkaar. De getoonde resultaten, GPX en bezoekkeuzes blijven beschikbaar. Controleer klein scherm, toetsenbord, werkelijke adresantwoorden en bijsturen na een voorstel apart.

### Homepage: vind de steden onder de planner

De bruikbare aanwijzing uit de homepage-audit (C, `YzB4vj2rTW`) was om het doorbladeren van de steden visueel los te maken van de routeplanning. De actuele pagina had al maar één pijl, bij ‘Bekijk alle steden’. Behoud die ene pijl, de herkenbare gemeentecontouren en de onderlijnde stadsnamen. Een afzonderlijke saliegroene strook scheidt de vier steden van het formulier zonder de algemene paginakleur of de compacte bronnen te wijzigen. Controleer leesbaarheid, toetsenbordfocus, aanraakdoelen en breedte op mobiel en desktop.

### Planner: een stad herstellen

De fout bij een ongeldige of dubbele stad stond eerder onder de formulierknoppen of het verfijningsblok, ver van de focus. Toon één korte herstelactie direct onder het betreffende veld. Koppel de boodschap aan het veld, zet de focus daar en verwijder de melding zodra iemand de invoer verbetert. Bij een dubbele tussenstad wijst de melding het werkelijke invoerveld aan. Geen extra tekst bij geldige invoer.

### Planner: bediening tijdens het laden van stops

Kaartsuggesties en stadsgemeenten verschijnen soms pas nadat iemand een pauze heeft toegevoegd. Werk dan de suggesties en kaartmarkeringen bij zonder de al gekozen stops en hun bediening opnieuw op te bouwen. Een vertraagde suggestie verplaatst geen toetsenbordfocus of gekozen duur.

### Planner: open voorzieningen blijven bedienbaar

De lijst krijgt toilet-, pomp- en drinkwatergegevens op verschillende momenten. Houd de uitklapper open en laat toetsenbordfocus op de gekozen link staan wanneer een bron later bijlaadt. Als de gekozen vermelding verdwijnt, gaat focus terug naar de samenvatting. Geen nieuw tekstblok of nieuwe bediening.

### Planner: één accent voor de route en de GPX

Een verse De-slop-schermafbeelding van het resultaat van een rit van 29,1 km vanaf Gent (29 november, commit `b27b546`, score C) maakte duidelijk dat de groene GPX-knop visueel losstond van de route. Laat het bestaande routerood terugkomen in de GPX-knop en de A/B-punten. De letters en tekst blijven duidelijk zonder kleur; route, kaarttegels en bronvermelding blijven ongewijzigd. Behoud de warme saliegroene achtergrond: de audit beoordeelde één scherm, terwijl die kleur een bewuste keuze is.

### Planner: bezoeksteden verplaatsen

[Komoot](https://support.komoot.com/hc/en-us/articles/10206792140826-Plan-routes-in-the-app) maakt de sleepgreep onderdeel van iedere routepositie. Hier blijft A/B de volgorde aangeven, met één greep en één verwijdericoon per rij. Touch verbergt de pijltjes; een tik op de greep laat de nieuwe positie rechtstreeks kiezen. Dat is ook de [niet-slepende bediening](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html) voor toetsenbord en touch. Slepen gebeurt alleen via de greep zodat de rest van de lijst kan scrollen. De plaats verandert pas bij loslaten, niet bij een geannuleerd gebaar.

### Bocht als sitebrede identiteit

Na vergelijking van routeproducten, plaatsmerken en bewegwijzering blijft Bocht het hoofdmerk. Gebruik een vaste asymmetrische knik met een open en een gevuld eindpunt, op het tabblad en naast de naam. Geen verzonnen merkroute in de kaart. Een gedeeld mineraalgroen oppervlak, inkt, randkleur en rode selectie verbinden Planner en resultaat, Steden, Kalender, stadsfiches en leesbare informatiepagina's. De kalender houdt buitenmaanddagen en weekenden zichtbaar subtiel apart; de gekozen datum houdt een zichtbare eigen rand. De stadslaag behoudt zijn echte geografische vormen en fotografie. Op telefoon en desktop checken we de echte taken, contrast en afwezigheid van zijwaartse scroll vóór publicatie; de uitgevoerde vergelijking is een interne browserproef, geen gemeten merkherkenning bij gebruikers.

### Overlappende routepunten

De verse B-audit van de Gentse voorbeeldrit wees op kaartpunten die elkaar bedekten. Houd begin en eind vast, geef geplande stops en buitenstops als eerste ruimte, en schuif zo nodig de symbolen van suggesties en voorzieningen uit elkaar. Een lijn blijft wijzen naar de echte locatie. De route, de bediening van elke stop en de GPX veranderen niet.

### Planner: minder voorzieningsiconen op een drukke kaart

In een verse De-slop-opname van dezelfde Gentse rit waren alle 12 kaarttegels en 27 punten geladen (29/30 november, `9dee5b7`, score C). Ook zonder letterlijke overlap bleef de start druk. De eerdere B-opname had minder geladen punten en is geen gecontroleerde vergelijking. Groepeer in de kaart alleen voorzieningen van hetzelfde type die dicht bij elkaar staan. Het icoon toont het aantal; op tik, klik of Enter zijn de namen direct beschikbaar en kan je één plek op de kaart aanwijzen. Bij inzoomen vallen groepen vanzelf uiteen als er genoeg ruimte is. Behoud afzonderlijke suggesties, vertrek, aankomst en geplande stops, en dezelfde route en GPX.

### Planner: samenvatting is geen invoerveld

Verse De-slop-audit van Gent, 29,1 km op `d4aafd0` (30 november, 12 geladen kaarttegels, 27 ruwe punten en vier voorzieningsgroepen, score C). Bij het resultaat kwam de omrande samenvatting nog altijd over als een veld zonder duidelijke actie. Toon vertrek, vervoerswijze en richtafstand als gewone tekst; maak alleen ‘Wijzigen’ met een potloodicoon bedienbaar. Houd een tikvlak van minstens 44 px en zet bij openen de focus terug op het vertrekpunt. De route, de GPX en de bijsturing van stops blijven ongewijzigd. Kaartdrukte en het contrast met rode basiskaartwegen zijn afzonderlijke observaties, geen kleurwijzigingen in deze ronde.

### Planner: de route ligt voor de wegenkaart

De verse De-slop-audit van de Gentse 29,1 km-rit op `d4aafd0` wees erop dat de rode wegen op de achtergrond met de baksteenrode route concurreren. Temper alleen de kleurverzadiging van de kaarttegels. Laat labels en contrast op de kaart zichtbaar, met dezelfde felle routelijn, witte rand, gestippelde terugweg, haltes, GPX en bronvermelding. Pas dit niet toe op andere kaarten.

### Planner: afstanden en tijden op leesgrootte

Verse De-slop-opname van de Gentse rit van 29,1 km op `050a0ea` (30 november, 12 geladen tegels en 27 ruwe kaartpunten, score C). De routelijn en de GPX vielen duidelijk op; de tijd, afstand en stationstekst vroegen meer inspanning. Gebruik inktkleur en een gewone tekstgrootte voor de routecijfers en trajectdetails, met de afstand vet. Geen extra uitleg, badges of gewijzigde afstanden. Verdere kaartdrukte en de vormgeving van de routekeuze zijn afzonderlijke punten.

### Planner: routevarianten lezen als één keuze

De verse De-slop-audit van de Gentse rit op `050a0ea` vond de losse witte routeknoppen generiek. Zet de alternatieven op één rustige rij die zo nodig afbreekt. Onderstreep de gekozen route met dezelfde rode lijn als op de kaart, zonder kleurcodes voor routes die niet tegelijk zichtbaar zijn. De streep en de ingedrukte status maken de selectie ook zonder kleur herkenbaar. Behoud korte routenummers en afstanden, toetsenbordfocus en tikvlakken van minstens 44 px.

### Planner: mogelijke stops groeperen op de kaart

Op de geladen Gentse kaart van `d4f16d5` bleef het druk rond het vertrek, met 27 ruwe punten. De verse De-slop-poging vroeg mensverificatie en gaf geen score; de vorige C-audit signaleerde dezelfde drukte. Groepeer nabije ongekozen stops met hetzelfde icoon op overzichtszoom. Tik op de groep voor de namen en open van daaruit het gewone stopkaartje. Vanaf zoomniveau 15 staan de stops weer afzonderlijk. Vertrek, aankomst, bezienswaardigheden waar je langs rijdt en geplande stops blijven altijd afzonderlijk; route en GPX wijzigen niet door groeperen.

### Planner: één lijn voor het traject

De Gentse C-audit op `050a0ea` wees ook op de onrustige trajectmarkeringen. In de lijst ‘Je traject’ volgen vertrek en aankomst dezelfde beeldtaal als het Bocht-woordmerk: een open begin, een gevuld einde en kleine punten voor de tussenstappen. De lijn loopt door het midden van de punten. Bij één stap blijft alleen het open begin over, zonder uitstekende lijn of fictief eindpunt. De bestaande namen, tijden en links blijven staan; er is geen extra legenda nodig.

### Planner: één afstand per stationsaansluiting

Verse gast-audit van alleen ‘Je traject’ (Gent 29,1 km, `06f9b377`, 30 november, C) waardeerde de trajectlijn en duidelijke eindpunten, maar vond de tekststapel zwaar. De kaart zat bewust niet in deze uitsnede. Houd stationslinks herkenbaar. Kort de afstand bij een stationsoptie in; zij blijft als hemelsbreed aangeduid. Als er voor diezelfde stationsaansluiting ook een fietsafstand in het dagtraject verschijnt, verdwijnt de schatting. Zo hoeft niemand twee afstanden voor hetzelfde stuk te vergelijken. Geen details achter de aanmelding bekeken.

### Planner: na berekenen meteen naar de route

Na een geslaagde berekening gaat de focus naar ‘Je route’, niet naar ‘Wijzigen’. Op een klein scherm komt de samenvatting met de wijzigknop zo nodig bovenaan in beeld, direct gevolgd door de routevarianten en de gekozen rit. De eerste Tab gaat naar een bediening in het resultaat; Shift+Tab gaat naar ‘Wijzigen’. Het formulier blijft op dezelfde pagina en bij terugkeren gaat de focus naar het vertrekveld. Geen extra tekst, animatie of herberekening nodig.

### Planner: kaartbeeld behouden tijdens scrollen

Bij het bekijken van de Gentse voorbeeldrit op `5a4a7d02` waren eerst twaalf tegels beschikbaar; na een wijziging van het zichtvenster stonden tijdelijk alleen route en punten op de kaart. Bewaar de tegels van het laatst getoonde kaartvenster zolang de kaart buiten beeld is. Vraag daar geen nieuwe tegels op. Bij het terugkeren, zoomen of schuiven blijven de gewone laadregels gelden. Geen kaart, route, bronvermelding of bediening vervangen. Geen audit ingestuurd met ontbrekende kaartachtergrond.

### Planner: rustiger oppervlak voor de berekende rit

Verse De-slop-audit (30 november, `a243667`, Gent 29,1 km, volledig geladen kaart, C): de rode lijn, de smalle letter en de A/B-markering werken samen. Het grote grijsgroene vlak drukt die samenhang weg. Houd saliegroen tijdens het plannen en gebruik bij een berekende rit het bestaande, lichtere merkoppervlak. De kaart krijgt meer aandacht zonder extra paneel, kleur, illustratie of tekst. ‘Wijzigen’ brengt het saliegroen terug. De drie opmerkingen achter aanmelding zijn niet bekeken.
