import { sourceSection } from './source-section.mjs';
import { locationSearch } from './location-template.mjs';
import { calendarEvent, eventTime, labelDay, mergeCalendarEvents } from '../site/assets/calendar-core.js';
import { creditLinks, staticCityCredit } from '../site/assets/city-credits.js';
import { localToday } from '../site/assets/sources.js';

const escape = (raw) => String(raw ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const weekdays = ['maandag', 'dinsdag', 'woensdag', 'donderdag', 'vrijdag', 'zaterdag', 'zondag'];
export const calendarHead = '<link rel="stylesheet" href="/assets/calendar.css"><link rel="stylesheet" href="/assets/location-search.css"><script type="module" src="/assets/calendar.js"></script>';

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
  const sourceItem = ({ label, href, references, terms }) => {
    const labelHtml = href ? `<a href="${escape(href)}">${escape(label)}</a>` : escape(label);
    return [labelHtml, ...references.map(escape), ...terms.map(({ href, type, label }) =>
      `<a href="${escape(href)}"${type === 'license' ? ' rel="license"' : ''}>${escape(label)}</a>`)].join(' · ');
  };
  const credits = creditLinks(safeEvents.map(({ source }) => staticCityCredit(source)));
  return `<main id="inhoud" class="wrap calendar">
    <header class="calendar-intro">
      <h1>Kalender</h1>
    </header>
    <section id="calendar-fallback" aria-labelledby="calendar-fallback-title">
      <h2 id="calendar-fallback-title">Binnenkort in de steden</h2>
      <p>Hier zie je een selectie van komende evenementen. De volledige maandkalender is in deze weergave niet beschikbaar.</p>
      ${fallback}
    </section>
    <div id="calendar-app" hidden>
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
        </section>
        <section class="calendar-list-panel" aria-labelledby="calendar-agenda-title">
          <div class="calendar-list-heading">
            <h2 id="calendar-agenda-title"></h2>
            <div class="calendar-agenda-actions">
              <button type="button" id="calendar-clear-day" hidden>Hele maand</button>
              <button class="calendar-icon-button" type="button" id="calendar-filter-toggle" aria-expanded="false" aria-controls="calendar-filters" aria-label="Filteren" title="Filteren">
                <svg viewBox="0 0 20 20" aria-hidden="true" focusable="false"><path d="M3 5h14M6 10h8m-5 5h2"/></svg>
              </button>
              <button class="calendar-icon-button" type="button" id="calendar-sort-toggle" aria-expanded="false" aria-controls="calendar-sort" aria-label="Sorteren" title="Sorteren">
                <svg viewBox="0 0 20 20" aria-hidden="true" focusable="false"><path d="M6 4v12m-3-3 3 3 3-3m2-8h6m-6 4h4m-4 4h2"/></svg>
              </button>
            </div>
          </div>
          <form class="calendar-filters" id="calendar-filters" aria-label="Evenementen filteren" hidden>
            <div class="calendar-type">
              <label for="calendar-category">Soort activiteit</label>
              <div class="calendar-type-field">
                <select name="category" id="calendar-category"><option value="">Alle soorten</option></select>
                <svg viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="m4 6 4 4 4-4"/></svg>
              </div>
            </div>
            ${locationSearch('calendar-location')}
          </form>
          <div class="calendar-sort calendar-type" id="calendar-sort" hidden>
            <label for="calendar-sort-by">Sorteer op</label>
            <div class="calendar-type-field">
              <select id="calendar-sort-by">
                <option value="date">Begint het eerst</option><option value="near">Dichtstbij</option>
              </select>
              <svg viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="m4 6 4 4 4-4"/></svg>
            </div>
          </div>
          <p id="calendar-distance-note" class="calendar-status" role="status"></p>
          <p id="calendar-status" class="calendar-status" role="status"></p>
          <div id="calendar-events" aria-busy="true"></div>
        </section>
      </div>
    </div>
    <p id="calendar-load-error" class="calendar-load-error" role="status" hidden>De interactieve kalender kon niet laden. Je vindt hierboven wel een selectie van komende evenementen.</p>
    ${sourceSection(`<ul role="list" id="calendar-sources">${credits.map((item, index) => `<li>${sourceItem(item)}${index < credits.length - 1 ? ', ' : ''}</li>`).join('')}</ul>`, { attributes: credits.length ? '' : ' hidden' })}
  </main>`;
}
