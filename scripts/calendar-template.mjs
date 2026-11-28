import { allSourcesLink, regionBoundaryCredit, sourceSection } from './source-section.mjs';
import { locationSearch } from './location-template.mjs';
import { calendarMap } from './calendar-map.mjs';
import { calendarEvent, eventTime, labelDay, mergeCalendarEvents } from '../site/assets/calendar-core.js';
import { localToday } from '../site/assets/sources.js';

const escape = (raw) => String(raw ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const weekdays = ['maandag', 'dinsdag', 'woensdag', 'donderdag', 'vrijdag', 'zaterdag', 'zondag'];
export const calendarHead = '<link rel="stylesheet" href="/assets/calendar.css"><link rel="stylesheet" href="/assets/location-search.css"><link rel="stylesheet" href="/assets/calendar-map.css"><script type="module" src="/assets/calendar.js"></script>';

export function calendarMain({ cities, events }, now = new Date()) {
  const cityNames = Object.fromEntries(cities.map(({ slug, name }) => [slug, name]));
  const safeEvents = mergeCalendarEvents(events
    .map((event) => cityNames[event.city] && calendarEvent(event, event.city)).filter(Boolean))
    .filter(({ last }) => last >= localToday(now)).slice(0, 12);
  const fallback = safeEvents.length ? `<ul class="calendar-fallback-list">${safeEvents.map((item) => `<li>
    <time datetime="${item.day}">${escape(labelDay(item.day))}</time>
    <strong>${item.url ? `<a href="${escape(item.url)}">${escape(item.name)}</a>` : escape(item.name)}</strong>
    <span>${escape(cityNames[item.city])} · ${escape(eventTime(item))}</span>
  </li>`).join('')}</ul>` : '<p>Er staan nog geen toekomstige evenementen in het lokale overzicht.</p>';
  return `<main id="inhoud" class="wrap calendar">
    <header class="calendar-intro">
      <h1>Kalender</h1>
      <p>Evenementen in Belgische steden, per maand of per dag.</p>
    </header>
    <section id="calendar-fallback" aria-labelledby="calendar-fallback-title">
      <h2 id="calendar-fallback-title">Binnenkort in de steden</h2>
      <p>Hier zie je een selectie van komende evenementen. De volledige maandkalender is in deze weergave niet beschikbaar.</p>
      ${fallback}
    </section>
    <div id="calendar-app" hidden>
      <form class="calendar-filters" id="calendar-filters">
        ${locationSearch('calendar-location')}
        <div class="calendar-type">
          <label for="calendar-category">Soort activiteit</label>
          <div class="calendar-type-field">
            <select name="category" id="calendar-category"><option value="">Alle soorten</option></select>
            <svg viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="m4 6 4 4 4-4"/></svg>
          </div>
        </div>
      </form>
      <div class="calendar-mobile-jump"><a href="#calendar-agenda-title">Naar de evenementen <svg viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="M8 2v11m-4-4 4 4 4-4"/></svg></a></div>
      <div class="calendar-workspace">
        <section class="calendar-sheet" aria-labelledby="calendar-month">
          <div class="calendar-toolbar">
            <h2 id="calendar-month"></h2>
            <div class="calendar-paging">
              <button id="calendar-today" type="button">Vandaag</button>
              <button id="calendar-prev" type="button" aria-label="Vorige maand"><svg viewBox="0 0 20 20" aria-hidden="true" focusable="false"><path d="M16 10H4m5-5-5 5 5 5"/></svg></button>
              <button id="calendar-next" type="button" aria-label="Volgende maand"><svg viewBox="0 0 20 20" aria-hidden="true" focusable="false"><path d="M4 10h12m-5-5 5 5-5 5"/></svg></button>
            </div>
          </div>
          <div class="calendar-grid" role="grid" aria-labelledby="calendar-month">
            <div class="calendar-weekdays" role="row">
              ${weekdays.map((day) => `<span role="columnheader" aria-label="${day}">${day.slice(0, 2)}</span>`).join('')}
            </div>
            <div id="calendar-grid" role="rowgroup"></div>
          </div>
          <div class="calendar-key"><span class="calendar-day-count" aria-hidden="true">12</span> Aantal evenementen per dag</div>
          ${calendarMap(escape)}
        </section>
        <section class="calendar-list-panel" aria-labelledby="calendar-agenda-title">
          <div class="calendar-list-heading">
            <h2 id="calendar-agenda-title" tabindex="-1"></h2>
            <button type="button" id="calendar-clear-day" hidden>Hele maand</button>
          </div>
          <p id="calendar-status" class="calendar-status" role="status"></p>
          <div id="calendar-events"></div>
          <button id="calendar-more" type="button" aria-controls="calendar-events" hidden>Toon meer</button>
        </section>
      </div>
      <details class="calendar-sources"><summary>Over deze kalender</summary>
        <p>Niet alle evenementen staan in deze kalender. Kies één stad om ook de stadsgebonden agenda’s te raadplegen. Kijk ook bij de organisator.</p>
        <p>Alle tijden zijn Belgisch. Voor terugkerende markten tonen we de gewone uren. Controleer bij de organisator of de markt doorgaat en op dezelfde plek staat.</p>
      </details>
    </div>
    <p id="calendar-load-error" class="calendar-load-error" role="status" hidden>De interactieve kalender kon niet laden. Je vindt hierboven wel een selectie van komende evenementen.</p>
    ${sourceSection(`<ul role="list" id="calendar-sources" hidden></ul><p>${regionBoundaryCredit}</p><p>${allSourcesLink}.</p>`)}
  </main>`;
}
