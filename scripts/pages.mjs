import { mobilityIcon, mobilityModes } from '../site/assets/planner-mobility.js';
import { routeServicesSource } from '../site/assets/route-services.js';
import { allSourcesLink, regionBoundaryCredit, sourceSection } from './source-section.mjs';
import { locationSearch } from './location-template.mjs';
import { calendarMain, calendarHead } from './calendar-template.mjs';
import { cityDirectoryMap } from './city-directory-map.mjs';
import { routeCityBoundaryCredit } from '../site/assets/route-city-passages.js';

import { coarseItineraryKm, itineraryDistanceSteps, maximumItineraryKm, minimumItineraryMaxKm, sliderIndexForKm } from '../site/assets/planner-distance-scale.js';
import { visitorUrl } from '../site/assets/sources.js';
import { creditLinks, staticCityCredit } from '../site/assets/city-credits.js';
const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (char) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[char]);
const arrow = '<svg class="arrow" viewBox="0 0 12 12" aria-hidden="true" focusable="false"><path d="M3 9 9 3M4 3h5v5" fill="none" stroke="currentColor" stroke-width="1.3"/></svg>';

const brandMark = '<svg class="brand-mark" viewBox="0 0 46 23" aria-hidden="true" focusable="false"><path d="M5 17c7 1 10-10 15-10s7 10 14 10c3 0 5-1 7-2" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/><circle cx="5" cy="17" r="2.4" fill="var(--paper)" stroke="currentColor" stroke-width="2"/><circle cx="41" cy="15" r="2.6" fill="currentColor"/></svg>';
const visitsAssets = '<link rel="stylesheet" href="/assets/visits.css"><script type="module" src="/assets/visits.js"></script>';

export function layout({ title, main, script = '', active = '' }) {
  return `<!doctype html>
<html lang="nl-BE">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="description" content="Ontdek de Belgische steden met een officiële stadstitel.">
  <title>${escapeHtml(title)}</title>
  <link rel="stylesheet" href="/assets/site.css">
  ${script}
</head>
<body>
  <a class="skip" href="#inhoud">Naar de inhoud</a>
  <header class="top">
    <div class="wrap top-inner">
      <a class="brand" href="/">${brandMark}Alle Steden</a>
      <nav aria-label="Hoofdnavigatie"><a href="/"${active === 'planner' ? ' aria-current="page"' : ''}>Planner</a><a href="/steden/"${active === 'cities' ? ' aria-current="page"' : active === 'city-detail' ? ' aria-current="location"' : ''}>Steden</a><a href="/kalender/"${active === 'calendar' ? ' aria-current="page"' : ''}>Kalender</a><a href="/mijn-bezoeken/"${active === 'visits' ? ' aria-current="page"' : ''}>Mijn bezoeken</a></nav>
    </div>
  </header>
  ${main}
  <footer class="wrap footer">
    <a class="brand" href="/">Alle Steden</a>
    <nav aria-label="Over de site"><a href="/over/"${active === 'about' ? ' aria-current="page"' : ''}>Over</a><a href="/privacy/"${active === 'privacy' ? ' aria-current="page"' : ''}>Privacy</a><a href="/gebruiksvoorwaarden/"${active === 'terms' ? ' aria-current="page"' : ''}>Gebruiksvoorwaarden</a></nav>
  </footer>
</body>
</html>`;
}

export function calendarPage(catalog) {
  return layout({ title: 'Kalender · Alle Steden', active: 'calendar', script: calendarHead, main: calendarMain(catalog) });
}

function itinerarySlider(id, label, floor, km) {
  const last = itineraryDistanceSteps.length - 1;
  const first = sliderIndexForKm(floor);
  const marker = 100 * (sliderIndexForKm(coarseItineraryKm) - first) / (last - first);
  return `<div class="itinerary-slider-scale">
    <input id="itinerary-${id}-slider" aria-label="${label}" aria-valuetext="${km} km" type="range" min="${first}" max="${last}" value="${sliderIndexForKm(km)}">
    <span class="itinerary-slider-axis" aria-hidden="true" style="--breakpoint:${marker}%">
      <span class="itinerary-slider-breakpoint">${coarseItineraryKm} km</span>
    </span>
  </div>`;
}

export function plannerPage(cities, {home = false, featuredCities = []} = {}) {
  const featured = home ? `<section class="planner-featured" aria-labelledby="planner-featured-title">
    <h2 id="planner-featured-title">Een paar steden om te beginnen</h2>
    <ul class="planner-featured-list">${featuredCities.map(city=>`<li><a href="/steden/${encodeURIComponent(city.slug)}/">
      <svg class="featured-city-map" viewBox="0 0 216 90" aria-hidden="true" focusable="false">
        <path class="featured-city-grid" d="M36 0V90M72 0V90M108 0V90M144 0V90M180 0V90M0 30H216M0 60H216"/>
        <path class="featured-city-outline" d="${city.outline}" fill-rule="evenodd"/>
        <circle class="featured-city-centre" cx="${city.x}" cy="${city.y}" r="3.8"/>
      </svg>
      <strong class="featured-city-name">${escapeHtml(city.name)}</strong>
      <small>${escapeHtml(city.highlight)}</small>
    </a></li>`).join('')}</ul>
    <a class="planner-featured-more" href="/steden/">Bekijk alle steden ${arrow}</a>
  </section>` : '';
  const boundaryCredit = ` <a href="${routeCityBoundaryCredit.href}">${routeCityBoundaryCredit.label}</a> (<a href="${routeCityBoundaryCredit.license}" rel="license">CC BY 4.0</a>),`;
  const cityOptions = [...cities].sort((a,b)=>a.name.localeCompare(b.name,'nl-BE'))
    .map(city => `<option value="${escapeHtml(city.name)}"></option>`).join('');
  return layout({
    title: 'Routeplanner · Alle Steden',
    active: 'planner',
    script: '<link rel="stylesheet" href="/assets/planner.css"><link rel="stylesheet" href="/assets/planner-route-view.css"><script type="module" src="/assets/planner.js"></script>',
    main: `<main id="inhoud" class="wrap planner">
      <header class="planner-heading">
        <h1>${home ? 'Plan je route' : 'Routeplanner'}</h1>
      </header>
      <section id="planner-itinerary" aria-labelledby="planner-itinerary-title">
        <form id="planner-itinerary-form" class="planner-panel itinerary-form" aria-labelledby="planner-itinerary-title">
          <h2 id="planner-itinerary-title" class="visually-hidden">Je route maken</h2>
              <div class="itinerary-mobility-fields">
                <div class="itinerary-origin-group">
                <div class="itinerary-origin-wrap">
                  <label for="itinerary-origin"><span class="itinerary-icon-label">${mobilityIcon("pin")} Vanwaar vertrek je?</span>
                    <input id="itinerary-origin" type="text" list="itinerary-city-list" placeholder="Stad of Straat 12, 9000" autocomplete="off" maxlength="150" aria-describedby="itinerary-location-note">
                  </label>
                  <button type="button" class="itinerary-location-button" id="itinerary-use-location">Gebruik mijn locatie</button>
                  <span id="itinerary-location-status" role="status" class="planner-hint"></span>
                  <span id="itinerary-nearby-start" class="planner-hint" hidden>Als je geen beginstad kiest, start de route in een nabije stad.</span>
                </div>
                <p class="planner-hint" id="itinerary-location-note" hidden><span id="itinerary-address-note">Bij Bereken route zoekt BeSt je ingevoerde adres op. </span><span id="itinerary-coordinate-note">Voor de fietsverbinding naar of van je vertrekpunt krijgt BRouter de exacte coördinaten en bewaart die tijdelijk.</span> <a href="/privacy/">Privacy</a></p>
                </div>
                <fieldset class="itinerary-mode-picker">
                  <legend>Met wat ga je op pad?</legend>
                  <div class="itinerary-mode-options">
                    ${Object.entries(mobilityModes).map(([mode,config])=>`<label class="itinerary-mode">
                      <input name="itineraryMode" type="radio" value="${mode}" ${mode==='cycle'?'checked':''}>
                      <span>${mobilityIcon(mode)}${config.label}</span>
                    </label>`).join('')}
                  </div>
                  <p id="itinerary-mode-hint" class="planner-hint">${mobilityModes.cycle.hint}</p>
                </fieldset>
                <div class="itinerary-day-fields">
                <label for="itinerary-date"><span class="itinerary-icon-label">${mobilityIcon("calendar")} Wanneer? <small class="itinerary-optional">Optioneel</small></span>
                  <input type="date" id="itinerary-date" name="itineraryDate">
                </label>
                <label for="itinerary-departure" id="itinerary-departure-field" hidden>Om hoe laat vertrek je?
                  <input type="time" id="itinerary-departure" value="09:00" disabled>
                </label>
                </div>
              </div>
          <div class="itinerary-essentials">
            <div class="itinerary-journey-fields">
              <div class="itinerary-point">
                <span aria-hidden="true" class="itinerary-point-index">A</span>
                <label for="itinerary-start"><span class="itinerary-icon-label">${mobilityIcon("city")} Beginstad van je route <small class="itinerary-optional">Optioneel</small></span>
                  <input id="itinerary-start" type="text" list="itinerary-city-list" placeholder="Laat de planner kiezen" autocomplete="off" maxlength="100">
                </label>
              </div>
              <fieldset class="itinerary-point itinerary-end-point">
                <legend class="visually-hidden">Waar wil je eindigen?</legend>
                <span aria-hidden="true" class="itinerary-point-index">B</span>
                <div>
                  <p aria-hidden="true" class="itinerary-end-label">Waar wil je eindigen?</p>
                  <div class="itinerary-finish">
                    <label><input name="itineraryFinish" type="radio" value="any" checked><span>Maakt niet uit</span></label>
                    <label><input name="itineraryFinish" type="radio" value="loop"><span>Terug naar vertrek</span></label>
                    <label><input name="itineraryFinish" type="radio" value="specific"><span>In een stad</span></label>
                  </div>
                  <label id="itinerary-end-field" for="itinerary-end" hidden>Eindstad
                    <input id="itinerary-end" type="text" list="itinerary-city-list" placeholder="Typ een stad" autocomplete="off" maxlength="100" disabled>
                  </label>
                </div>
              </fieldset>
              <datalist id="itinerary-city-list">${cityOptions}</datalist>

            </div>
            <fieldset class="planner-distance itinerary-distance">
              <legend><span class="itinerary-icon-label">${mobilityIcon("distance")} <span id="itinerary-distance-label">Fietsafstand</span></span></legend>
              <div class="planner-controls planner-range-controls">
                <div class="planner-slider-label">
                  <label for="itinerary-min-km">Minimaal</label>
                  <div class="itinerary-km-field">
                    <input id="itinerary-min-km" aria-label="Minimale fietsafstand in kilometer" type="number" inputmode="numeric" min="0" max="${maximumItineraryKm}" step="1" value="15" required>
                    <span aria-hidden="true">km</span>
                  </div>
                  ${itinerarySlider('min', 'Minimale fietsafstand', 0, 15)}
                </div>
                <div class="planner-slider-label">
                  <label for="itinerary-max-km">Maximaal</label>
                  <div class="itinerary-km-field">
                    <input id="itinerary-max-km" aria-label="Maximale fietsafstand in kilometer" type="number" inputmode="numeric" min="${minimumItineraryMaxKm}" max="${maximumItineraryKm}" step="1" value="45" required>
                    <span aria-hidden="true">km</span>
                  </div>
                  ${itinerarySlider('max', 'Maximale fietsafstand', minimumItineraryMaxKm, 45)}
                </div>
              </div>
            </fieldset>
          </div>
          <div class="itinerary-actions">
            <button type="submit" id="itinerary-build" class="button primary" disabled>Bereken route <span aria-hidden="true">→</span></button>
          </div>
          <p id="itinerary-form-error" class="planner-hint itinerary-form-error" role="status"></p>
          <p id="planner-itinerary-status" class="planner-status" role="status"></p>
          <a id="itinerary-show-result" href="#planner-itinerary-result" hidden>Bekijk je route <span aria-hidden="true">↓</span></a>
          <details class="itinerary-advanced" id="itinerary-advanced">
            <summary>Route verfijnen · tussensteden en stops</summary>
            <div class="itinerary-advanced-body">
            <label for="itinerary-stop-budget" class="itinerary-budget">Tijd voor stops
              <select id="itinerary-stop-budget">
                <option value="">Geen voorkeur</option><option value="15">15 minuten</option>
                <option value="45">45 minuten</option><option value="90">90 minuten</option>
              </select>
            </label>

              <fieldset class="itinerary-via-fields">
                <legend><span class="itinerary-icon-label">${mobilityIcon("city")} Via welke steden? <small class="itinerary-optional">Optioneel</small></span></legend>
                <label for="itinerary-via-first">Eerste tussenstad
                  <input id="itinerary-via-first" type="text" list="itinerary-city-list" placeholder="Typ een stad" autocomplete="off" maxlength="100">
                </label>
                <label for="itinerary-via-next">Tweede tussenstad
                  <input id="itinerary-via-next" type="text" list="itinerary-city-list" placeholder="Typ een stad" autocomplete="off" maxlength="100">
                </label>
              </fieldset>
              <fieldset class="planner-activities itinerary-activities">
                <legend>Wat wil je bezoeken?</legend>
                <div class="planner-activity-options">
                  <label class="planner-check"><input type="checkbox" name="itineraryActivity" value="museum" checked> Musea</label>
                  <label class="planner-check"><input type="checkbox" name="itineraryActivity" value="heritage" checked> Erfgoed</label>
                  <label class="planner-check"><input type="checkbox" name="itineraryActivity" value="nature" checked> Natuur</label>
                  <label class="planner-check"><input type="checkbox" name="itineraryActivity" value="culture" checked> Cultuur</label>
                  <label class="planner-check"><input type="checkbox" name="itineraryActivity" value="event" checked> Evenementen</label>
                  <label class="planner-check"><input type="checkbox" name="itineraryActivity" value="other" checked> Overige</label>
                </div>
                <label class="planner-check"><input type="checkbox" id="itinerary-scheduled-only"> Alleen met bevestigde bezoekuren</label>
              </fieldset>
            </div>
          </details>
          <noscript><p>De planner werkt met JavaScript. Je kunt wel de <a href="/steden/">stedenlijst</a> bekijken.</p></noscript>
        </form>
        <div id="planner-itinerary-result" role="region" aria-label="Je route" tabindex="-1" hidden></div>
      </section>
      ${featured}
      ${sourceSection(`<p><a href="https://www.openstreetmap.org/copyright">OpenStreetMap-bijdragers</a>, <a href="https://brouter.de/brouter-web/">BRouter</a>, <a href="https://www.wikidata.org/">Wikidata</a>, <a href="https://docs.irail.be/#stations">iRail</a>, <a href="https://opendata.bosa.be/index.nl.html">BeSt / FOD BOSA</a> (<a href="https://creativecommons.org/licenses/by/4.0/" rel="license">CC BY 4.0</a>), <a href="https://www.chasseonweb.be/">ChasseOnWeb</a>, <a href="https://ravel.wallonie.be/">RAVeL</a> (SPW · <a href="https://creativecommons.org/licenses/by/4.0/" rel="license">CC BY 4.0</a>),${boundaryCredit} <a href="${routeServicesSource.url}">Pin je punt · Toerisme Vlaanderen</a>. ${allSourcesLink}.</p>`)}
    </main>`,
  });
}

export function indexPage(cities) {
  const cards = cities.map(({ name, names, slug, region, province }) => `
    <li class="city-card" data-city-slug="${escapeHtml(slug)}" data-names="${escapeHtml(names.join(' '))}" data-region="${escapeHtml(region)}" data-province="${escapeHtml(province ?? '')}">
      <a href="/steden/${slug}/">
        <span><strong>${escapeHtml(name)}</strong><small>${escapeHtml(province ?? region)}</small></span>

      </a>
    </li>`).join('');

  return layout({
    title: 'Steden · Alle Steden',
    active: 'cities',
    script: '<link rel="stylesheet" href="/assets/city-directory.css"><link rel="stylesheet" href="/assets/location-search.css"><script type="module" src="/assets/filter.js"></script>',
    main: `<main id="inhoud" class="wrap home">
      <section id="steden" class="directory" aria-labelledby="directory-title">
        <header class="directory-heading">
          <h1 id="directory-title">Steden van België</h1>
          <p id="count" role="status">${cities.length} steden</p>
        </header>
        <p class="directory-scope">Gemeenten met een officiële stadstitel.</p>
        <form id="filters" class="filters" role="search" hidden>
          ${locationSearch('query')}
        </form>
        <p id="empty" class="source-status" hidden>Geen steden gevonden. Zoek op een andere plaatsnaam, streek of provincie.</p>
        <div class="directory-workspace">
          ${cityDirectoryMap(cities, escapeHtml)}
          <div class="directory-list"><h2 id="city-list-heading" tabindex="-1">Op naam</h2><ul class="city-grid" id="city-list">${cards}</ul></div>
        </div>
      </section>
      <aside class="field-note" aria-label="Uit de stedengids">
        <img src="/assets/graslei-gent.webp" alt="Historische gevels langs de Graslei in Gent, aan de Leie" width="1120" height="840" loading="lazy" decoding="async">
        <div><h2>De Graslei in Gent</h2><p>Historische gevels aan de Leie.</p>
        <a href="/steden/gent/">Naar de stadsfiche van Gent ${arrow}</a></div>
      </aside>
      ${sourceSection(`<p>${regionBoundaryCredit}</p><p>Steden en locaties: <a href="https://www.wikidata.org/">Wikidata</a>. Foto van de Graslei: <a href="https://commons.wikimedia.org/wiki/File:The_Graslei,_Gent.jpg">Poliphilo</a> (<a href="https://creativecommons.org/publicdomain/zero/1.0/" rel="license">CC0</a>).</p><p><a href="/over/#streekindeling">Bronnen voor de streekindeling</a>.</p>`)}
    </main>`,
  });
}

function visitDate(value) {
  const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(value);
  const date = new Date(dateOnly ? value + 'T12:00:00Z' : value);
  if (Number.isNaN(date.getTime())) return escapeHtml(value);
  return escapeHtml(new Intl.DateTimeFormat('nl-BE', {
    timeZone: 'Europe/Brussels', day: 'numeric', month: 'short', year: 'numeric',
    ...(!dateOnly && { hour: 'numeric', minute: '2-digit' }),
  }).format(date));
}

function entryDate(start, end) {
  const time = (value) => `<time datetime="${escapeHtml(value)}">${visitDate(value)}</time>`;
  return start ? `<p class="entry-meta">${time(start)}${end && end !== start ? ` tot ${time(end)}` : ''}</p>` : '';
}

function verifyAttributes(url, linkIds) {
  const id = linkIds?.get(url);
  return id ? ` data-link-source="static" data-link-id="${id}"` : '';
}

function entryProvenance(source) {
  const url = visitorUrl(typeof source === 'string' ? source : source?.url);
  if (!url) return '';
  const label = typeof source === 'object' ? source.label : null;
  return ` data-item-source-url="${escapeHtml(url)}"${label ? ` data-item-source-label="${escapeHtml(label)}"` : ''}`;
}

function cityCredits(items) {
  const markup = creditLinks(items.map(({ source }) => staticCityCredit(source))).map(({ label, href, references, terms }, index, all) =>
    `<li><a href="${escapeHtml(href)}">${escapeHtml(label)}</a>${references.map((credit) => ' · ' + escapeHtml(credit)).join('')}${terms
      .map((term) => ` · <a href="${escapeHtml(term.href)}">${escapeHtml(term.label)}</a>`).join('')}${index < all.length - 1 ? ', ' : ''}</li>`).join('');
  return sourceSection(`<ul role="list" data-credit-items>${markup}</ul>`, {
    attributes: ' data-city-credits' + (markup ? '' : ' hidden'),
  });
}

function entryList(title, intro, kind, items, linkIds) {
  const liveNotice = kind === 'places' ? 'bezienswaardigheden' : 'evenementen';
  const cards = items.map(({ id, name, description, url, start, end, openingHours, exterior, source }) => {
    const website = visitorUrl(url);
    const hours = (Array.isArray(openingHours) ? openingHours : [openingHours]).filter(Boolean).join(' · ');
    return `<li${id ? ` data-item-id="${escapeHtml(id)}"` : ''}${entryProvenance(source)}>
      <h3>${website ? `<a href="${escapeHtml(website)}"${verifyAttributes(url, linkIds)}>${escapeHtml(name)}</a>` : escapeHtml(name)}</h3>
      ${entryDate(start, end)}
      ${exterior === true ? '<span class="entry-outdoors" data-exterior>Buiten te zien</span>' : ''}
      ${hours ? `<p class="entry-meta"><strong>Openingsuren:</strong> ${escapeHtml(hours)}</p>` : ''}
      ${description ? `<p class="entry-description">${escapeHtml(description)}</p>` : ''}
    </li>`;
  }).join('');

  return `<section id="${kind}" class="entries" aria-labelledby="${kind}-title" data-live-${kind}>
    <div class="entries-heading"><h2 id="${kind}-title">${title}</h2>${intro ? `<p>${intro}</p>` : ''}</div>
    <ul class="entry-list" data-static-results${!cards ? ' hidden' : ''}>${cards}</ul>
    <ul class="entry-list" data-results></ul>
    <p class="source-status" data-status role="status" aria-live="polite"></p>
    <button type="button" class="button secondary retry" data-retry hidden>Opnieuw proberen</button>
    <div class="official-links" data-official-links hidden></div>
    <noscript><p class="source-status">Je ziet hier een selectie van ${liveNotice}.</p></noscript>
  </section>`;
}

const dinantStationWalk = 'https://www.belgiantrain.be/nl/travel-ideas/inspiration/discover-belgium/walks/anseremme';
const brusselsStationWalk = 'https://www.belgiantrain.be/nl/travel-ideas/inspiration/discover-belgium/walks/brussel';
const cityRouteLinks = {
  brussel: {
    heading: 'Wandelroutes',
    rides: [
      { name: 'Wandeling langs straatkunst in Brussel',
        href: brusselsStationWalk,
        details: '7,7 km · station Brussel-Zuid → station Brussel-Centraal · gemakkelijk',
        source: { label: 'NMBS', url: brusselsStationWalk } },
    ],
  },
  dinant: {
    heading: 'Wandelroutes',
    rides: [
      { name: 'Wandelen langs Maas en Lesse',
        href: dinantStationWalk,
        details: '15 km · station Dinant → station Anseremme · moeilijk',
        source: { label: 'NMBS', url: dinantStationWalk } },
    ],
  },
  brugge: {
    intro: 'Door werken bij de Patentestraat moet je richting Zeebrugge omrijden. Check de omleiding vóór vertrek.',
    rides: [
      { name: 'Strandfietsroute Brugge–Zeebrugge', href: 'https://www.brugge.be/mobiliteit/duurzaam-verplaatsen/duurzaam-met-de-fiets/strandfietsroute',
        details: 'Ca. 15 km zonder omleiding · start aan de Krakeleweg',
        service: { name: 'Werken en omleiding', href: 'https://www.brugge.be/verkeershinder/ventilus-werkzaamheden-zeebrugge-lissewege' } },
    ],
  },
  poperinge: {
    intro: 'De twee hoofdroutes vertrekken op de Grote Markt. Kaart en GPX vind je bij Toerisme Poperinge.',
    rides: [
      { name: 'Hoppelandfietsroute', href: 'https://www.toerismepoperinge.be/Aanbod/fietsen/fietslussen/hoppelandfietsroute',
        details: '53,4 km · kortere lussen: 30,8 en 23,8 km' },
      { name: 'POP 14-18 fietsroute', href: 'https://www.toerismepoperinge.be/actief-genieten/fietsen/fietslussen/pop-14-18-fietsroute',
        details: '41 km · langs sporen van de Eerste Wereldoorlog' },
    ],
  },
  gent: {
    intro: 'Kaart en GPX vind je bij de aanbieders.',
    rides: [
      { name: 'Stadssafari', href: 'https://stad.gent/nl/cultuur-vrije-tijd/wandelen-en-fietsen-gent/fietsroute-stadssafari',
        details: '11 km · start en einde aan de Stadshal' },
      { name: 'Groene Gentse Gordel', href: 'https://fietsambassade.gent.be/nl/fiets-groene-gentse-gordel-zonder-veerboot',
        details: 'Ca. 51 km · via het veer van Langerbrugge',
        service: { name: 'Veeruren en status', href: 'https://www.agentschapmdk.be/nl/veerdiensten/veerdienst-langerbrugge' } },
    ],
  },
  'scherpenheuvel-zichem': {
    intro: 'Start bij het toerismekantoor aan Isabellaplein 1 in Scherpenheuvel. Knooppunten, kaart en GPX staan bij Visit Vlaams-Brabant.',
    rides: [
      { name: 'Route langs pelgrimswegen', href: 'https://www.visitvlaamsbrabant.be/fietsen/vind-een-fietsroute/route-langs-pelgrimswegen',
        details: '20 km · bewegwijzerde lus via Zichem en Diest' },
    ],
  },
  roeselare: {
    intro: 'Start bij KOERS aan het Polenplein 15. De lussen zijn bewegwijzerd; de kaarten staan bij Visit Roeselare.',
    rides: [
      { name: 'Roeselaarse Koersverhalen', href: 'https://www.visitroeselare.be/nl/zien-en-doen/fietsroutes/roeselaarse-koersverhalen',
        details: '35 km samen · Jempi Monseréroute: 13 km · Wielerheldenroute: 22 km' },
    ],
  },
};

function localRoutes(slug) {
  if (Object.hasOwn(cityRouteLinks, slug)) {
    const { heading = 'Fietsroutes', intro, rides } = cityRouteLinks[slug];
    const items = rides.map(({ name, href, details, service, source }) => `<li${entryProvenance(source)}>
      <h3><a href="${escapeHtml(href)}">${escapeHtml(name)} ${arrow}</a></h3>
      <p class="entry-meta">${escapeHtml(details)}${service ? ` · <a href="${escapeHtml(service.href)}">${escapeHtml(service.name)}</a>` : ''}</p>
    </li>`).join('');
    return `<section id="routes" class="entries calendar-city-link" aria-labelledby="routes-title">
      <div class="entries-heading"><h2 id="routes-title">${escapeHtml(heading)}</h2>${intro ? `<p>${escapeHtml(intro)}</p>` : ''}</div>
      <ul class="entry-list" data-city-route-links>${items}</ul>
    </section>`;
  }
  if (slug !== 'andenne') return '';
  return `<section id="routes" class="entries calendar-city-link" aria-labelledby="routes-title" data-local-routes>
    <div class="entries-heading"><h2 id="routes-title">Wandel- en fietsroutes</h2>
      <p>Uitgestippelde routes van de lokale aanbieder. Controleer vóór vertrek of je overal langs kunt.</p></div>
    <ul class="entry-list" data-routes-results hidden></ul>
    <p class="source-status" data-routes-status role="status"></p>
    <button type="button" class="button secondary retry" data-routes-retry hidden>Opnieuw proberen</button>
    <p><a href="https://www.andennetourisme.be/toutes-les-balades-a-proximite-dandenne/">Alle routes bij Andenne Tourisme ${arrow}</a></p>
  </section>`;
}

export function cityPage(city, linkIds) {
  const { name, names, slug, region, province, code, coordinates, cityUrl, description, places, events } = city;
  const aliases = names.filter((value) => value !== name);
  const mapUrl = coordinates
    ? `https://www.openstreetmap.org/?mlat=${coordinates.latitude}&mlon=${coordinates.longitude}#map=13/${coordinates.latitude}/${coordinates.longitude}`
    : undefined;
  const qid = new URL(cityUrl).pathname.split('/').at(-1);

  return layout({
    title: `${name} · Alle Steden`,
    active: 'city-detail',
    script: '<script type="module" src="/assets/city-live.js"></script>' + visitsAssets,
    main: `<main id="inhoud" class="wrap detail" data-city="${escapeHtml(slug)}"
      data-name="${escapeHtml(name)}" data-region="${escapeHtml(region)}" data-qid="${escapeHtml(qid)}"
      data-code="${escapeHtml(code)}" data-aliases="${escapeHtml(JSON.stringify(aliases))}">
      <a class="back" href="/steden/"><span aria-hidden="true">←</span> Alle steden</a>
      <header class="city-heading">
        <div class="city-intro">
          <p class="location">${escapeHtml([region, province].filter(Boolean).join(' · '))}</p>
          <h1>${escapeHtml(name)}</h1>
          ${aliases.length ? `<p class="aliases">${escapeHtml(aliases.join(' · '))}</p>` : ''}
          ${description ? `<p class="city-description">${escapeHtml(description)}</p>` : ''}
        </div>
        ${mapUrl ? `<div class="city-links">
          <a class="button primary" href="/planner/?route=1&amp;city=${encodeURIComponent(slug)}">Route maken <span aria-hidden="true">→</span></a>
          <a class="city-map-link" href="${escapeHtml(mapUrl)}">Bekijk op de kaart ${arrow}</a>
          <span data-visit-city="${escapeHtml(slug)}" data-visit-city-name="${escapeHtml(name)}"></span>
        </div>` : ''}
      </header>
      ${slug === 'andenne' ? '<nav class="city-nav" aria-label="Op deze pagina"><a href="#routes">Wandel- en fietsroutes</a></nav>' : ''}
      <div class="visit-grid">
        ${entryList('Bezienswaardigheden', 'Bij ‘Buiten te zien’ kun je de plek vanaf de openbare weg bekijken. Binnenbezoek is dan niet bevestigd.', 'places', places, linkIds)}
        ${entryList('Evenementen', '', 'events', events, linkIds)}
      </div>
      ${localRoutes(slug)}
      <p class="calendar-city-link"><a class="button secondary" href="/kalender/?stad=${encodeURIComponent(slug)}">Bekijk de kalender voor ${escapeHtml(name)} ${arrow}</a></p>
      ${cityCredits([...places, ...events, ...(Object.hasOwn(cityRouteLinks, slug) ? cityRouteLinks[slug].rides : [])])}
    </main>`,
  });
}
