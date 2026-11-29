import { grasleiPumpSource } from '../site/assets/route-local-services.js';
import { antwerpToiletsSource } from '../site/assets/antwerp-toilets.js';
import { brusselsToiletsSource } from '../site/assets/brussels-toilets.js';
import { brusselsPumpsSource } from '../site/assets/brussels-pumps.js';
import { brusselsWaterSource } from '../site/assets/brussels-water.js';
import { forestNoticeSource } from '../site/assets/route-forest-notices.js';
import { ravelNoticeSource } from '../site/assets/ravel-source.js';
import { mobilityIcon, mobilityModes } from '../site/assets/planner-mobility.js';
import { sliderIndexForKm, targetDistanceStepsFor } from '../site/assets/planner-distance-scale.js';
import { routeServicesSource } from '../site/assets/route-services.js';
import { sourceSection } from './source-section.mjs';
import { calendarMain, calendarHead } from './calendar-template.mjs';
import { cityDirectoryMap, belgiumRegionPaths } from './city-directory-map.mjs';
import { cityEditorial } from './city-editorial.mjs';
import { belgiumMapPoint, belgiumMapSize } from '../site/assets/belgium-map.js';
import { activityCategories } from '../site/assets/planner-activities.js';
import { routeCityBoundaryCredit } from '../site/assets/route-city-passages.js';

import { upcomingEvents, visitorUrl } from '../site/assets/sources.js';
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
      <nav aria-label="Hoofdnavigatie"><a href="/"${active === 'planner' ? ' aria-current="page"' : ''}>Planner</a><a href="/steden/"${active === 'cities' ? ' aria-current="page"' : active === 'city-detail' ? ' aria-current="location"' : ''}>Steden</a><a href="/kalender/"${active === 'calendar' ? ' aria-current="page"' : ''}>Kalender</a></nav>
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

function plannerPlace(id, label, placeholder, options='', icon='') {
  const errorId=id==='origin' ? '' : `itinerary-${id}-error`;
  return `<div class="itinerary-place" data-planner-place="${id}">
    <label for="itinerary-${id}">${icon ? `<span class="itinerary-icon-label">${mobilityIcon(icon)}${label}</span>` : label}<input id="itinerary-${id}" type="text" placeholder="${placeholder}" autocomplete="off" maxlength="${id==='origin'?150:100}" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="itinerary-${id}-choices" ${errorId ? `aria-describedby="${errorId}"` : ''} ${options}></label>
    ${errorId ? `<p id="${errorId}" class="itinerary-form-error" role="status"></p>` : ''}
    <ul role="listbox" aria-label="Suggesties voor ${label.toLowerCase()}" id="itinerary-${id}-choices" class="itinerary-suggestions" hidden></ul>
  </div>`;
}

export function plannerPage(cities, {home = false, featuredCities = []} = {}) {
  const targetSteps=targetDistanceStepsFor('cycle');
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
  const cc='https://creativecommons.org/licenses/by/4.0/';
  const sources=[
    ['BeSt / FOD BOSA','https://opendata.bosa.be/index.nl.html','CC BY 4.0',cc],
    ['BRouter','https://brouter.de/brouter-web/'],
    ['Brussel Mobiliteit · Fietspompen',brusselsPumpsSource.url,'CC0',brusselsPumpsSource.license,'brusselsPumps'],
    ['bron stad Antwerpen · toiletten',antwerpToiletsSource.url,'Gratis Open Data Licentie',antwerpToiletsSource.license,'antwerpToilets'],
    ['ChasseOnWeb · SPW / DNF',forestNoticeSource.metadata,'CC BY 4.0',forestNoticeSource.license],
    [grasleiPumpSource.label,grasleiPumpSource.url,null,null,'grasleiPump'],
    ['Digitaal Vlaanderen · adressuggesties Brussel','https://www.vlaanderen.be/datavindplaats/catalogus/geolocation-service'],
    ['Eurostat GISCO · adressuggesties','https://gisco-services.ec.europa.eu/addressapi/docs/'],
    ['iRail','https://docs.irail.be/#stations'],
    [routeCityBoundaryCredit.label,routeCityBoundaryCredit.href,'CC BY 4.0',routeCityBoundaryCredit.license],
    ['OpenStreetMap-bijdragers','https://www.openstreetmap.org/copyright'],
    ['Pin je punt · Toerisme Vlaanderen',routeServicesSource.url],
    ['RAVeL · Service public de Wallonie',ravelNoticeSource.metadata,'CC BY 4.0',ravelNoticeSource.license],
    [brusselsWaterSource.label,brusselsWaterSource.url,'CC0',brusselsWaterSource.license,'brusselsWater'],
    [brusselsToiletsSource.label,brusselsToiletsSource.url,'CC BY 4.0',brusselsToiletsSource.license,'brusselsToilets'],
    ['Wikidata','https://www.wikidata.org/'],
  ].sort(([left],[right])=>left.localeCompare(right,'nl-BE'));
  const lastBase=sources.findLastIndex(entry=>!entry[4]);
  const plannerCredits=sources.map(([label,url,license,terms,facility],index)=>
    `<li${facility ? ` data-facility-credit="${facility}" hidden` : ''}><a href="${url}">${escapeHtml(label)}</a>${license ? ` (<a href="${terms}" rel="license">${license}</a>)` : ''}<span data-credit-separator>${!facility&&index!==lastBase?', ':''}</span></li>`).join('');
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
          <section class="itinerary-step" id="itinerary-step-one" aria-labelledby="itinerary-departure-title">
            <h3 id="itinerary-departure-title" tabindex="-1"><small>1/2</small> Vertrek</h3>
            <div class="itinerary-mobility-fields">
              <div class="itinerary-origin-group">
                ${plannerPlace('origin','Vanwaar vertrek je?','Stad of adres','aria-describedby="itinerary-location-note"')}
                <p id="itinerary-location-status" role="status" class="planner-hint" hidden></p>
                <p class="planner-hint" id="itinerary-location-note" hidden><span id="itinerary-address-note">Voor adressuggesties sturen we je zoektekst door. </span><a href="/privacy/">Privacy</a></p>
              </div>
              <fieldset class="itinerary-mode-picker">
                <legend class="visually-hidden">Vervoer</legend>
                <div class="itinerary-mode-options">
                  ${['cycle','walk'].map(mode=>`<label class="itinerary-mode">
                    <input name="itineraryMode" type="radio" value="${mode}" ${mode==='cycle'?'checked':''}>
                    <span>${mobilityIcon(mode)}${mobilityModes[mode].label}</span>
                  </label>`).join('')}
                </div>
              </fieldset>
            </div>
            <button type="button" class="button primary itinerary-next" id="itinerary-next" disabled>Verder <span aria-hidden="true">→</span></button>
          </section>
          <section class="itinerary-step itinerary-route-preferences" id="itinerary-step-two" aria-labelledby="itinerary-preferences-title" hidden>
            <h3 id="itinerary-preferences-title" tabindex="-1"><small>2/2</small> Je route</h3>
            <p class="itinerary-trip-summary" id="itinerary-trip-summary"></p>
            <p class="planner-hint itinerary-coordinate-note" id="itinerary-coordinate-note" hidden>Voor fietsstukken van of naar het station krijgt BRouter je coördinaten. <a href="/privacy/">Privacy</a></p>
            <div class="itinerary-simple-grid">
              <div class="itinerary-when">
                <label for="itinerary-date"><span class="itinerary-icon-label">${mobilityIcon('calendar')}Datum <small>optioneel</small></span>
                  <input type="date" id="itinerary-date" name="itineraryDate">
                </label>
                <label for="itinerary-departure" id="itinerary-departure-field" hidden><span class="itinerary-icon-label">${mobilityIcon('clock')}Vertrekuur</span>
                  <input type="time" id="itinerary-departure" value="09:00" disabled>
                </label>
              </div>
              <div class="itinerary-target itinerary-distance">
                <div class="itinerary-target-heading">
                  <label for="itinerary-target-km" id="itinerary-distance-label" class="itinerary-icon-label">${mobilityIcon('distance')}<span id="itinerary-distance-text">Hoeveel wil je fietsen?</span></label>
                  <output id="itinerary-km-readout" for="itinerary-target-km" aria-live="off">± 30 km</output>
                </div>
                <div class="itinerary-slider-scale">
                  <input id="itinerary-target-km" type="range" min="0" max="${targetSteps.length-1}" step="1" value="${sliderIndexForKm(30,targetSteps)}" aria-valuetext="30 kilometer">
                  <div class="itinerary-target-axis" aria-hidden="true"><span>2 km</span><span id="itinerary-target-limit">500 km</span></div>
                </div>
              </div>
              <fieldset class="itinerary-visit-cities">
                <legend class="itinerary-icon-label">${mobilityIcon('city')}Bezoeksteden <small>optioneel</small></legend>
                <div class="itinerary-visit-row">
                  ${plannerPlace('start','Eerste bezoekstad','Laat de planner kiezen','','pin')}
                  <div id="itinerary-end-field" hidden>${plannerPlace('end','Eindstad','Typ een stad','disabled','flag')}</div>
                </div>
                <div class="itinerary-finish-options">
                  <button type="button" id="itinerary-toggle-end" class="itinerary-optional-stop" aria-controls="itinerary-end-field" aria-expanded="false"><span aria-hidden="true">+</span> Eindstad toevoegen</button>
                  <label class="planner-check itinerary-loop"><input id="itinerary-finish" type="checkbox"><span class="itinerary-icon-label">${mobilityIcon('loop')}Lus maken</span></label>
                </div>
              </fieldset>
            </div>
          </section>
          <div class="itinerary-actions" id="itinerary-step-actions" hidden>
            <button type="button" class="button" id="itinerary-back">Terug</button>
            <button type="submit" id="itinerary-build" class="button primary" disabled>Bereken route <span aria-hidden="true">→</span></button>
          </div>
          <p id="planner-itinerary-status" class="planner-status" role="status"></p>
          <a id="itinerary-show-result" href="#planner-itinerary-result" hidden>Bekijk je route <span aria-hidden="true">↓</span></a>
          <noscript><p>De planner werkt met JavaScript. Je kunt wel de <a href="/steden/">stedenlijst</a> bekijken.</p></noscript>
        </form>
        <div id="planner-itinerary-result" role="region" aria-label="Je route" tabindex="-1" hidden></div>
        <section id="itinerary-refinements" class="planner-panel itinerary-refinements" aria-label="Je route aanpassen" hidden>
            <details class="itinerary-advanced" id="itinerary-advanced">
              <summary>Route aanpassen</summary>
              <div class="itinerary-advanced-body">
                <fieldset class="itinerary-via-fields">
                  <legend>Tussensteden</legend>
                  ${plannerPlace('via-first','Eerste tussenstad','Typ een stad')}
                  ${plannerPlace('via-next','Tweede tussenstad','Typ een stad')}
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
                <button class="button" id="itinerary-refine-submit" type="submit" form="planner-itinerary-form">Pas route aan</button><p id="itinerary-refine-status" class="planner-hint" role="status"></p>
              </div>
            </details>
        </section>
      </section>
      ${featured}
      ${sourceSection(`<ul role="list" id="planner-credits">${plannerCredits}</ul>`)}
    </main>`,
  });
}

export function indexPage(cities) {
  const cards = cities.map(({ name, slug, region, province }) => `
    <li class="city-card" data-city-slug="${escapeHtml(slug)}">
      <a href="/steden/${slug}/">
        <span><strong>${escapeHtml(name)}</strong><small>${escapeHtml(province ?? region)}</small></span>
      </a>
      <span data-visit-city="${escapeHtml(slug)}" data-visit-city-name="${escapeHtml(name)}"></span>
    </li>`).join('');

  return layout({
    title: 'Steden · Alle Steden',
    active: 'cities',
    script: '<link rel="stylesheet" href="/assets/city-directory.css"><script type="module" src="/assets/filter.js"></script>' + visitsAssets,
    main: `<main id="inhoud" class="wrap home">
      <section id="steden" class="directory" aria-labelledby="directory-title">
        <header class="directory-heading">
          <h1 id="directory-title">Steden van België</h1>
        </header>
        <div class="directory-workspace">
          ${cityDirectoryMap(cities, escapeHtml)}
          <div class="directory-list"><h2 class="visually-hidden" id="city-list-heading">Op naam</h2><ul class="city-grid" id="city-list" aria-labelledby="city-list-heading">${cards}</ul></div>
        </div>
      </section>
      ${sourceSection(`<p><a href="https://simplemaps.com/gis/country/be">SimpleMaps</a> (<a href="https://creativecommons.org/licenses/by/4.0/" rel="license">CC BY 4.0</a>; gewestgrenzen, coördinaten afgerond), <a href="https://www.wikidata.org/">Wikidata</a> (steden en locaties).</p>`)}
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

function cityCredits(items, fixed = []) {
  const markup = creditLinks([...fixed, ...items.map(({ source }) => staticCityCredit(source))])
    .map(({ label, href, references, terms }, index, all) =>
      `<li>${href ? `<a href="${escapeHtml(href)}">${escapeHtml(label)}</a>` : escapeHtml(label)}${references
        .map((credit) => ' · ' + escapeHtml(credit)).join('')}${terms.map((term) =>
          ` · <a href="${escapeHtml(term.href)}"${term.type === 'license' ? ' rel="license"' : ''}>${escapeHtml(term.label)}</a>`).join('')}${index < all.length - 1 ? ', ' : ''}</li>`).join('');
  return sourceSection(`<ul role="list" data-credit-items>${markup}</ul>`, {
    attributes: ` data-city-credits data-fixed-credits="${escapeHtml(JSON.stringify(fixed))}"` + (markup ? '' : ' hidden'),
  });
}

function entryCard(item, type, linkIds) {
  const { id, name, description, url, start, end, openingHours, exterior, source } = item;
  const website = visitorUrl(url);
  const hours = (Array.isArray(openingHours) ? openingHours : [openingHours]).filter(Boolean).join(' · ');
  const kind = type === 'event' ? 'event' : activityCategories(item.activity, 'place').includes('museum') ? 'museum' : 'sight';
  return `<li data-activity-origin="static" data-activity-kind="${kind}"${id ? ` data-item-id="${escapeHtml(id)}"` : ''}${entryProvenance(source)}>
    <h3>${website ? `<a href="${escapeHtml(website)}"${verifyAttributes(url, linkIds)}>${escapeHtml(name)}</a>` : escapeHtml(name)}</h3>
    ${type === 'event' ? '<span class="entry-kind">Evenement</span>' : kind === 'museum' ? '<span class="entry-kind">Museum</span>' : ''}
    ${entryDate(start, end)}
    ${exterior === true ? '<span class="entry-outdoors" data-exterior>Buiten te zien</span>' : ''}
    ${hours ? `<p class="entry-meta"><strong>Openingsuren:</strong> ${escapeHtml(hours)}</p>` : ''}
    ${description ? `<p class="entry-description">${escapeHtml(description)}</p>` : ''}
  </li>`;
}

const cityActivityModes = [['all', 'Alles'], ['museum', 'Musea'], ['sight', 'Bezienswaardigheden'], ['event', 'Evenementen']];
function cityActivity(places, events, linkIds) {
  const dated = upcomingEvents(events.filter(({ start }) => start));
  const undated = events.filter(({ start }) => !start);
  const activeEvents = [...dated, ...undated];
  let cards = '';
  for (let i = 0; i < Math.max(places.length, activeEvents.length); ++i) {
    if (places[i]) cards += entryCard(places[i], 'place', linkIds);
    if (activeEvents[i]) cards += entryCard(activeEvents[i], 'event', linkIds);
  }
  return `<section id="places" class="entries city-activity" aria-labelledby="city-activity-title" data-city-activities>
    <div class="entries-heading"><h2 id="city-activity-title">Te doen</h2>
      <div class="city-activity-filters" role="group" aria-label="Soort activiteit" data-activity-filters hidden>${cityActivityModes.map(([value, label]) =>
        `<button type="button" data-activity-filter="${value}" aria-pressed="${value === 'all'}">${label}</button>`).join('')}</div>
    </div>
    <ul class="entry-list" data-activity-results>${cards}</ul>
    <p class="source-status" data-activity-empty role="status" hidden></p>
    <noscript>${cards ? '' : '<p>Er staan nog geen activiteiten in dit overzicht.</p>'}</noscript>
  </section>`;
}

const locatorCredit = {
  label: 'SimpleMaps', href: 'https://simplemaps.com/gis/country/be',
  license: 'https://creativecommons.org/licenses/by/4.0/', licenseLabel: 'CC BY 4.0',
  credit: 'Gewestgrenzen, coördinaten afgerond',
};

function cityLocator(name, coordinates) {
  const lon = Number(coordinates?.longitude), lat = Number(coordinates?.latitude);
  if (!coordinates || !Number.isFinite(lon) || !Number.isFinite(lat)) return '';
  const [x,y] = belgiumMapPoint(lon, lat);
  const { width, height } = belgiumMapSize;
  return `<svg class="city-locator" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapeHtml(name)} op de kaart van België">
    <g aria-hidden="true">${belgiumRegionPaths(escapeHtml, 'city-locator-region')}<circle class="city-locator-pin" cx="${x}" cy="${y}" r="17"/></g>
  </svg>`;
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

export function cityPage(city, linkIds, editorialRecord) {
  const { name, names, slug, region, province, code, coordinates, cityUrl, description, places, events } = city;
  const aliases = names.filter((value) => value !== name);
  const { summary, summarySourceUrl, image } = cityEditorial(editorialRecord);
  const locator = cityLocator(name, coordinates);
  const fixedCredits = [
    ...(locator ? [locatorCredit] : []),
    ...(summarySourceUrl ? [
      new URL(summarySourceUrl).hostname.replace(/^www\./u, '') === 'wikidata.org'
        ? { label: 'Wikidata', href: summarySourceUrl } : staticCityCredit(summarySourceUrl),
    ] : []),
    ...(image ? [{ label: 'Wikimedia Commons · foto: ' + image.author, href: image.sourceUrl, license: image.licenseUrl, licenseLabel: image.license }] : []),
  ];
  const qid = new URL(cityUrl).pathname.split('/').at(-1);

  return layout({
    title: `${name} · Alle Steden`,
    active: 'city-detail',
    script: '<link rel="stylesheet" href="/assets/city-detail.css"><script type="module" src="/assets/city-live.js"></script>' + visitsAssets,
    main: `<main id="inhoud" class="wrap detail" data-city="${escapeHtml(slug)}"
      data-name="${escapeHtml(name)}" data-region="${escapeHtml(region)}" data-qid="${escapeHtml(qid)}"
      data-code="${escapeHtml(code)}" data-aliases="${escapeHtml(JSON.stringify(aliases))}">
      <header class="city-heading">
        <div class="city-intro">
          <h1>${escapeHtml(name)}</h1>
          ${aliases.length ? `<p class="aliases">${escapeHtml(aliases.join(' · '))}</p>` : ''}
          <p class="location">${escapeHtml([region, province].filter(Boolean).join(' · '))}</p>
          ${summary || description ? `<p class="city-description">${escapeHtml(summary || description)}</p>` : ''}
          <div class="city-links">
            ${coordinates ? `<a class="button primary" href="/planner/?route=1&amp;city=${encodeURIComponent(slug)}">Route maken <span aria-hidden="true">→</span></a>` : ''}
            <span data-visit-city="${escapeHtml(slug)}" data-visit-city-name="${escapeHtml(name)}"></span>
          </div>
        </div>
        ${locator}
      </header>
      ${image ? `<figure class="city-cover"><img src="${escapeHtml(image.url)}" alt="${escapeHtml(image.alt)}" decoding="async" referrerpolicy="no-referrer"></figure>` : ''}
      ${cityActivity(places, events, linkIds)}
      ${localRoutes(slug)}
      <div class="city-activity-status" data-activity-status-wrap hidden>
        <p class="source-status" data-activity-status role="status"></p>
        <button type="button" class="button secondary retry" data-activity-retry>Opnieuw proberen</button>
      </div>
      ${cityCredits([...places, ...events.filter((item) => !item.start || upcomingEvents([item]).length), ...(Object.hasOwn(cityRouteLinks, slug) ? cityRouteLinks[slug].rides : [])], fixedCredits)}
    </main>`,
  });
}
