# Bocht: bezoekersinterface voor Alle Steden

De website helpt iemand een stad opzoeken, een datum kiezen of een fietsrit samenstellen. Laat die handeling de pagina vormgeven. De vormgeving is herkenbaar door de Belgische kaart, echte plaatsnamen in hun lokale talen, Belgische datum- en tijdnotatie en de routekaart. De asymmetrische Bocht-lijn verbindt A en B in het woordmerk, langs de route en in het dagverloop. De bediening blijft rustig: geen decoratieve achtergrondvlakken of herhaling van die knik op losse knoppen.

- **Steden**: een kaart en alfabetische lijst, zonder zoekveld of sfeerbeeld. De provincie staat onder de naam; dezelfde marker reageert op aanwijzen, toetsenbord en aantikken. De locatiezoeker staat in Kalender. Bezoekknoppen staan naast de stadslinks, dezelfde markering verschijnt op de kaart. Bij inzoomen verschijnen namen waar ze elkaar niet bedekken.
- **Stadsfiche**: naam en streek eerst; vervolgens gebruikslinks, bezoekplekken en gedateerde evenementen. Geen generieke illustratie in het titelblok. Houd openingsuren, buitenaanzicht en onbevestigde toegang bij het item waarop ze slaan. Verwijs bij het item naar bezoek- of reservatie-informatie. Bundel gewone bronvermeldingen onderaan bij de getoonde resultaten; laat verplichte credits voor individuele foto’s of teksten bij het item.
- **Kalender**: eerst de maand en dagkeuze, dan de volledige agenda. Filteren en sorteren bij de daglijst, niet boven het maandrooster. Het stadscentrum dient als schatting voor sorteren op afstand. Lijn regels en datums uit in plaats van telkens een kaart te tekenen. Markeer een geselecteerde dag met vorm of tekst én kleur. Geen permanente plaatsen vermomd als evenementen.
- **Fietsplanner**: begin met vertrek en Fietsen of Wandelen. Houd de datum, het toepasselijke vertrekuur, de afstandsschuif en de geordende bezoeksteden op dezelfde pagina. Na berekening maken de invoer en startersteden plaats voor een bewerkbare samenvatting en het traject. In een resultaat komen route, kilometers, tijd en stops eerst. Onder het formulier op de startpagina blijft de selectie klein: vier doorklikbare stadsportretten met een echte, vereenvoudigde gemeentecontour, centrumstip en één herkenbare plek per stad. Dit zijn geen routes. De grensbron staat beneden bij Bronnen. Toon wegdek en hoogte waar mogelijk grafisch; een legenda of voetnoot draagt de onzekerheid. Extra voorzieningen en omwegen horen bij de route, niet tussen de verplichte stops.

## Bouwstenen

- Een lichte, warme saliegroene achtergrond vervangt koud wit, zonder terug te gaan naar crème. Invoervelden blijven wit. Donkere inkt draagt de tekst en primaire acties; rood hoort bij de Bocht-lijn en selectie. Koppen en woordmerk gebruiken Barlow Semi Condensed Bold: de smalle, rechte vormen sluiten aan bij bewegwijzering en de Bocht-lijn. Houd tekst en bediening in de leesbare systeemletter. Serveer het ene WOFF2-bestand op het eigen domein, met systeemletter als terugval. [Bronbestand en licentie](https://github.com/jpt/barlow/tree/dc2940e2e04ef4ec96c07e23e0f02aefbddd343b); de OFL-tekst staat naast het letterbestand. De heen- en teruglijn hebben een eigen patroon, niet alleen een andere kleur.
- Begin bij gewone tekst, rijen en dunne lijnen. Gebruik een vlak waar het iets groepeert (bijvoorbeeld de kaart, een invoerveld of een waarschuwing) en een kaart of badge alleen wanneer de inhoud daar baat bij heeft. Een pillenrij als navigatie, een losse tellerbadge of een icoon naast elke titel is geen standaard. Dit is geen verbod op ronding, illustratie of een krachtige kop als die een doel hebben.
- Schrijf “Kaart”, “Op naam” en “Fietsplanner” in plaats van te vertellen dat je iets kunt “ontdekken”. Eén korte uitleg alleen als die een vraag beantwoordt. Geen ontwikkelaarslinks of bronstatistieken in de bezoekersinterface. Bronnen en verplichte credits blijven wel zichtbaar.
- Bekijk bij een wijziging de bovenkant zonder scrollen én minstens één ingevulde of geselecteerde toestand, op circa 390 en 1440 px. Probeer ook 320 px en toetsenbord zonder horizontale scroll of verloren focus. Kijk naar echte schermafbeeldingen naast de automatische tests, niet alleen naar de HTML. Gebruik bij dataproblemen een deterministisch testantwoord en vermeld apart wat live is gecontroleerd.

## Waarom deze keuzes?

[NN/g’s evaluatie van AI-prototypingtools](https://www.nngroup.com/articles/ai-prototyping/) beschrijft hoe standaardcomponenten de verkeerde dingen kunnen benadrukken. [Microsoft Research over creatieve diversiteit bij generatieve AI](https://arxiv.org/abs/2603.13036) benoemt de uniformiteit van gemakkelijk hergebruikte defaults; [onderzoek naar concrete ontwerpvoorwaarden](https://doi.org/10.1371/journal.pone.0362573) ondersteunt het expliciet maken van component- en hiërarchiekeuzes. Hier gebruiken we die bevindingen om het echte werk vooraan te zetten, niet om uit stijlkenmerken af te leiden hoe een site gemaakt is.

## Afstandsbediening

Eén richtafstand in kilometers. De planner zoekt rond de opgegeven afstand met ongeveer 25% speling (minstens 2 km), binnen 500 km voor fietsen of 40 km voor wandelen. Eén schuifregelaar met de actuele richtafstand naast het label: per kilometer tot 60 km bij fietsen, grotere stappen voor lange ritten. Wandelen blijft per kilometer. De optionele datum gebruikt de eigen datumkiezer van het toestel; het vertrekuur staat er compact naast. Zie [USWDS datumkiezer](https://designsystem.digital.gov/components/date-picker/) voor de keuze voor een kalender bij planning. Geef een duidelijk antwoord als een gekozen eindstad of lus niet bij de afstand past.

## Bronvermeldingen

Gebruik één compact blok ‘Bronnen’ onderaan elke bezoekerspagina die bronnen toont. Vermeld licenties en aanpassingen daar, met een komma tussen verschillende bronnen. Actielinks naar openingsuren, reservaties, kaarten en officiële waarschuwingen blijven waar je ze nodig hebt. De verplichte OpenStreetMap-credit blijft zichtbaar op routekaarten die de OpenStreetMap-tegels gebruiken.

## Ontwerpcontrole

Controleer nieuwe bezoekersinterface tegen de [De-slop-index](de-slop-no-nos.md). Leg beslissingen en hertests vast bij de [uitvoeringscontrole](design-review.md), ook als een audit een oude opname gebruikte of een voorstel niet bij de taak past.

Scheidslijnen mogen subtiel zijn, maar randen die een bedienbaar veld herkenbaar maken gebruiken de donkerdere controlekleur. Schrap geen zichtbare gebruikersfeedback alleen omdat een patroon in abstracto op de checklist staat.

## Merknaad: vertrek en aankomst

Uit het merkonderzoek van 29 november 2026 (279 unieke sites, 41 verdiepingen) kiezen we de herkenbare Bocht boven een losse toeristische of treinidentiteit. Het open vertrekpunt en het gevulde eindpunt krijgen dezelfde betekenis in het woordmerk en in de dagstrook. Een getekende route gebruikt altijd de echte geometrie. Eén klein plaatsdetail mag de stadsfiche onderscheiden: een echte foto als die beschikbaar is, anders de bestaande kaart en de stadsbeschrijving. Geen verzonnen beeld of markering. Informatie blijft op de plek waar iemand handelt.

De minerale groentint is het algemene oppervlak. Een lichter oppervlak onderscheidt header, dagkalender en stadsportretten; wit blijft bij invoervelden. Inkt draagt gewone tekst en handelingen; rood wijst de actieve route, geplande dag en focus aan. Iedere selectie krijgt ook een tekstuele of vormelijke aanduiding. Houd het gemeenschappelijke woordmerk identiek op alle pagina's en maak één kleine variant voor het tabbladicoon.
