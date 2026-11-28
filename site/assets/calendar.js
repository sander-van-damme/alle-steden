import { creditLinks, liveCityCredit, staticCityCredit } from './city-credits.js';
import { locationFromUrl, locationModel, selectedCitySlugs, writeLocations } from './location-model.js';
import { installLocationSearch } from './location-search.js';
import { sitePath } from './site-paths.js';
import { addCalendarDays, compact, getJson, localToday } from './sources.js';
import { calendarDay, calendarEvent, calendarMonth, eventTime, eventsByDay, firstMonth, labelDay, labelMonth, lastMonth,
  mergeCalendarEvents, monthDays, moveMonth, scopeDates } from './calendar-core.js';
import { fetchCalendarMonth, liveCalendarSpan } from './calendar-live.js';

const find = (id) => document.getElementById(id);
const node = (tag, className = '', content = '') => {
  const result = document.createElement(tag);
  if (className) result.className = className;
  if (content !== '') result.textContent = content;
  return result;
};
const addOption = (field, value, name) => field.append(new Option(name, value));
const shortDay = new Intl.DateTimeFormat('nl-BE', { day: 'numeric', month: 'short', timeZone: 'UTC' });

function calendarCredit(source) {
  const credit = liveCityCredit(source);
  return credit?.visitorHref ? { ...credit, href: credit.visitorHref } : credit;
}

function eventCard(item, cities, selectedDay, month, category, distance) {
  const article = node('article', 'calendar-event');
  article.dataset.calendarSource = item.source;
  article.dataset.calendarKey = JSON.stringify([item.city, item.id, item.name, item.start]);
  const date = item.sessions?.find(({ day }) => day.startsWith(month))?.day ?? item.day;
  const heading = node('h3');
  if (item.url) {
    const a = node('a', '', item.name);
    a.href = item.url;
    heading.append(a);
  } else heading.textContent = item.name;

  if (selectedDay) article.classList.add('calendar-event-on-day');
  else if (date.slice(0, 7) < month) article.append(node('span', 'calendar-event-date', 'Loopt al'));
  else {
    const dateLabel = node('time', 'calendar-event-date', shortDay.format(new Date(date + 'T12:00:00Z')));
    dateLabel.dateTime = date;
    article.append(dateLabel);
  }
  const body = node('div', 'calendar-event-body');
  const place = node('a', 'calendar-event-city', cities[item.city].name);
  place.href = sitePath('/steden/' + item.city + '/');
  const details = node('p', 'calendar-event-details');
  const meta = node('span', 'calendar-event-meta');
  meta.append(place, ' · ' + eventTime(item, selectedDay));
  if (distance !== undefined) {
    const label = Number.isFinite(distance) ? 'ca. ' + kmLabel.format(distance) + ' km' : 'Afstand onbekend';
    meta.append(' · ', node('span', 'calendar-event-distance', label));
  }
  details.append(meta);
  if (!category) details.append(' · ', node('span', 'calendar-category', item.category));
  body.append(heading, details);
  if (item.venue && item.venue !== cities[item.city].name) body.append(node('p', 'calendar-event-venue', item.venue));
  if (item.scheduleBased && !item.description) body.append(node('p', 'calendar-event-venue',
    'Normaal marktrooster. Controleer eventuele uitzonderingen bij de bron.'));
  if (item.description) body.append(node('p', 'calendar-event-description', item.description));

  article.append(body);
  return article;
}

const eventName = new Intl.Collator('nl-BE', { sensitivity: 'base', numeric: true });
const kmLabel = new Intl.NumberFormat('nl-BE', { maximumFractionDigits: 1 });
function validPoint(point) {
  return Number.isFinite(point?.lat) && Math.abs(point.lat) <= 90 &&
    Number.isFinite(point?.lon) && Math.abs(point.lon) <= 180;
}
function distanceTo(point, city) {
  if (!validPoint(point) || !validPoint(city)) return Infinity;
  const radians = Math.PI / 180;
  const dLat = (city.lat - point.lat) * radians, dLon = (city.lon - point.lon) * radians;
  const a = Math.sin(dLat / 2) ** 2 +
    Math.cos(point.lat * radians) * Math.cos(city.lat * radians) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(a)));
}
function timedStartToday(item, day) {
  const session = item.sessions?.find((candidate) => candidate.day === day && candidate.start.includes('T'));
  return dateValue(session?.start ?? (item.day === day && !item.allDay ? item.start : ''));
}
function dateValue(raw) {
  return raw?.includes('T') ? Date.parse(raw) : Infinity;
}
function orderAgenda(items, distances, day, month) {
  const byTime = (a, b) => {
    if (day) {
      const aTime = timedStartToday(a, day), bTime = timedStartToday(b, day);
      if (aTime !== bTime) return aTime - bTime;
      // Starts on this day, including all-day events, come before ongoing events without a start hour.
      const starts = (item) => item.sessions?.some((session) => session.day === day) ?? item.day === day;
      if (starts(a) !== starts(b)) return starts(a) ? -1 : 1;
    }
    const inMonth = (item) => item.sessions?.find((session) => session.day.startsWith(month))?.start ?? item.start;
    const aStart = day ? a.start : inMonth(a), bStart = day ? b.start : inMonth(b);
    return Date.parse(aStart) - Date.parse(bStart) || eventName.compare(a.name, b.name);
  };
  return [...items].sort((a, b) => (distances ? distances.get(a.city) - distances.get(b.city) : 0) || byTime(a, b));
}

async function start() {
  const data = await getJson(sitePath('/calendar-data.json'), { credentials: 'same-origin' });
  if (!Array.isArray(data.cities) || !Array.isArray(data.events)) throw new Error('Ongeldige kalendergegevens');
  const cities = data.cities.filter(({ slug, name, region }) => /^[a-z0-9-]+$/.test(slug) && compact(name) && compact(region));
  if (!cities.length) throw new Error('Geen steden in kalendergegevens');
  const byCity = Object.fromEntries(cities.map((city) => [city.slug, city]));
  const localCredits = new Map();
  const known = data.events.map((item) => {
    if (!Object.hasOwn(byCity, item?.city)) return null;
    const event = calendarEvent(item, item.city);
    if (event?.id) localCredits.set(event.city + ':' + event.id, staticCityCredit(item.source));
    return event;
  }).filter(Boolean);
  const today = localToday();
  const search = new URLSearchParams(location.search);
  const locations = locationModel(cities);
  let chosen = locationFromUrl(locations, search);
  let allowed = selectedCitySlugs(locations, chosen);
  const scope = { region:'', city:'', category:compact(search.get('soort'), 60) };
  let sort = 'date', position = null, distanceRequest = 0;
  let locationStatus = '';
  function syncScope() {
    allowed = selectedCitySlugs(locations, chosen);
    const legacy = chosen.find((key)=>key.startsWith('legacy:'));
    const regions = new Set((allowed ? [...allowed] : []).map((slug)=>byCity[slug]?.region));
    scope.city = chosen.length === 1 && chosen[0].startsWith('city:') ? chosen[0].slice(5) : '';
    scope.region = scope.city ? byCity[scope.city].region : legacy ? locations.entries.get(legacy).name :
      regions.size === 1 ? [...regions][0] : '';
  }
  syncScope();
  let selectedDay = calendarDay(search.get('dag')) ?? '';
  let month = (selectedDay && selectedDay.slice(0, 7)) || (calendarMonth(search.get('maand')) ?? today.slice(0, 7));
  let focusedDay = selectedDay || (month === today.slice(0, 7) ? today : month + '-01');
  let pending = false;
  let liveUnavailable = false;
  let live = { items: [], coverage: [] };
  let abort;
  let sequence = 0;
  const cache = new Map();

  const categoryControl = find('calendar-category');
  const calendarGrid = find('calendar-grid');
  const interactive = find('calendar-app');
  const sortControl = find('calendar-sort-by');
  const filterToggle = find('calendar-filter-toggle');
  const sortToggle = find('calendar-sort-toggle');
  const filters = find('calendar-filters');
  const sortPanel = find('calendar-sort');
  const panels = [[filterToggle, filters], [sortToggle, sortPanel]];
  function openPanel(open = null) {
    for (const [toggle, panel] of panels) {
      toggle.setAttribute('aria-expanded', String(panel === open));
      panel.hidden = panel !== open;
    }
  }
  for (const [toggle, panel] of panels) {
    toggle.addEventListener('click', () => openPanel(panel.hidden ? panel : null));
    panel.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      openPanel();
      toggle.focus();
    });
  }
  sortControl.value = sort;

  const updateUrl = () => {
    const url = writeLocations(locations,new URL(location.href),chosen);
    for (const [param, value] of [['maand', month], ['dag', selectedDay], ['soort', scope.category]]) {
      if (value) url.searchParams.set(param, value);
      else url.searchParams.delete(param);
    }
    history.replaceState(null, '', url);
  };

  function render({ focus = false } = {}) {
    const span = monthDays(month);
    const label = labelMonth(month);
    find('calendar-month').textContent = label;
    find('calendar-prev').disabled = month === firstMonth;
    find('calendar-next').disabled = month === lastMonth;
    const events = mergeCalendarEvents([...known, ...live.items].filter(({city})=>!allowed || allowed.has(city)));
    const cityMonth = scopeDates(events, span, { ...scope, category: '' }, byCity);
    const categories = [...new Set(cityMonth.map(({ category }) => category))].sort((a, b) => a.localeCompare(b, 'nl-BE'));
    if (scope.category && !categories.includes(scope.category)) categories.push(scope.category);
    categoryControl.replaceChildren(new Option('Alle soorten', ''));
    for (const category of categories) addOption(categoryControl, category, category);
    categoryControl.value = scope.category;

    const shown = scope.category ? cityMonth.filter(({ category }) => category === scope.category) : cityMonth;
    const perDay = eventsByDay(shown, span.days);
    const rows = [];
    for (let week = 0; week < span.days.length; week += 7) {
      const row = node('div', 'calendar-week');
      row.setAttribute('role', 'row');
      for (const day of span.days.slice(week, week + 7)) {
        const date = day.slice(-2).replace(/^0/, '');
        const cell = node('div', 'calendar-cell');
        cell.setAttribute('role', 'gridcell');
        if (!day.startsWith(month)) {
          cell.classList.add('calendar-outside');
          cell.setAttribute('aria-disabled', 'true');
          cell.append(node('span', 'calendar-day-number', date));
        } else {
          cell.setAttribute('aria-selected', String(day === selectedDay));
          const items = perDay.get(day);
          const button = node('button', 'calendar-day');
          button.type = 'button';
          button.dataset.day = day;
          button.tabIndex = day === focusedDay ? 0 : -1;
          button.setAttribute('aria-label', labelDay(day) + ', ' + items.length + (items.length === 1 ? ' evenement' : ' evenementen'));
          if (day === today) button.setAttribute('aria-current', 'date');
          if (day === selectedDay) button.classList.add('calendar-selected');
          button.append(node('span', 'calendar-day-number', date));
          if (items.length) {
            const count = node('span', 'calendar-day-count', String(items.length));
            count.setAttribute('aria-hidden', 'true');
            button.append(count);
          }
          cell.append(button);
        }
        row.append(cell);
      }
      rows.push(row);
    }
    calendarGrid.replaceChildren(...rows);
    if (focus) calendarGrid.querySelector('[tabindex="0"]')?.focus();

    find('calendar-clear-day').hidden = !selectedDay;
    find('calendar-agenda-title').textContent = selectedDay ? labelDay(selectedDay) : 'Evenementen deze maand';
    const matching = selectedDay ? perDay.get(selectedDay) ?? [] : shown;
    const distances = sort === 'near' && position ? new Map([...new Set(matching.map(({ city }) => city))]
      .map((slug) => [slug, distanceTo(position, byCity[slug])])) : null;
    const selection = orderAgenda(matching, distances, selectedDay, month);
    sortToggle.toggleAttribute('data-active', Boolean(distances));
    sortToggle.setAttribute('aria-label', distances ? 'Sorteren (dichtstbij)' : 'Sorteren');
    find('calendar-distance-note').textContent = locationStatus || (distances ? 'Afstand in vogelvlucht tot het stadscentrum.' : '');
    filterToggle.toggleAttribute('data-active', Boolean(chosen.length || scope.category));
    filterToggle.setAttribute('aria-label', chosen.length || scope.category ? 'Filteren (actief)' : 'Filteren');
    const status = find('calendar-status');
    const itemList = find('calendar-events');
    itemList.setAttribute('aria-busy', String(pending));
    status.textContent = !selection.length && pending ? 'Evenementen laden…' : '';
    if (selection.length) {
      // Repeat renders while feeds settle should not lose focus on a link
      // selected by someone using the results that already appeared.
      const active = itemList.contains(document.activeElement) ? document.activeElement : null;
      const activeEvent = active?.closest('.calendar-event');
      const activeKey = activeEvent?.dataset.calendarKey;
      const activeHref = active?.getAttribute('href');
      itemList.replaceChildren(...selection.map((item) => eventCard(item, byCity, selectedDay, month, scope.category, distances?.get(item.city))));
      if (activeKey && activeHref) {
        const matchingLink = [...itemList.querySelectorAll('a')].find((link) =>
          link.getAttribute('href') === activeHref && link.closest('.calendar-event').dataset.calendarKey === activeKey);
        matchingLink?.focus({ preventScroll:true });
      }
    } else {
      const panel = node('div', 'calendar-empty');
      if (!pending) panel.append(node('p', '', liveUnavailable ? 'Evenementen konden niet worden opgehaald.'
        : selectedDay ? 'Geen evenementen gevonden op deze dag.' : 'Geen evenementen gevonden.'));
      itemList.replaceChildren(panel);
    }

    const sourceList = find('calendar-sources');
    const credits = creditLinks(selection.flatMap((item) => [
      calendarCredit(item.source), localCredits.get(item.city + ':' + item.id) ?? staticCityCredit(item.source),
    ]));
    const sourceItems = credits.map(({ label, href, references, terms }, index) => {
      const item = node('li');
      if (href) {
        const link = node('a', '', label);
        link.href = href;
        item.append(link);
      } else item.append(label);
      for (const credit of references) item.append(' · ', credit);
      for (const term of terms) {
        const link = node('a', '', term.label);
        link.href = term.href;
        if (term.type === 'license') link.rel = 'license';
        item.append(' · ', link);
      }
      if (index < credits.length - 1) item.append(', ');
      return item;
    });
    sourceList.replaceChildren(...sourceItems);
    sourceList.closest('.page-sources').hidden = !sourceItems.length;
  }

  async function loadLive() {
    const token = ++sequence;
    liveUnavailable = false;
    abort?.abort();
    const span = liveCalendarSpan(monthDays(month), today);
    const key = [span.from, span.through, scope.city, scope.region].join('|');
    const cached = cache.get(key);
    const empty = { items: [], coverage: [] };
    if (span.reason || cached) {
      live = cached ?? empty;
      pending = false;
      render();
      return;
    }
    live = empty;
    pending = true;
    render();
    const controller = new AbortController();
    abort = controller;
    try {
      const normalize = (result) => ({ ...result, items: result.items
        .map((item) => Object.hasOwn(byCity, item?.city) && calendarEvent(item, item.city)).filter(Boolean)
        .filter(({ day, last }) => day <= span.through && last >= span.from) });
      let previousCount = 0;
      const onProgress = (result) => {
        if (token !== sequence || !result.items.length && !previousCount) return;
        previousCount = result.items.length;
        live = normalize(result);
        render({ focus:calendarGrid.contains(document.activeElement) });
      };
      const result = await fetchCalendarMonth(cities, { ...scope, span, origin: location.origin, today,
        signal:controller.signal,onProgress });
      if (token !== sequence) return;
      live = normalize(result);
      liveUnavailable = Boolean(live.coverage.length) && live.coverage.every(
        ({ state }) => state === 'failed' || state === 'unavailable');
      if (!live.coverage.some(({ state }) => state === 'failed' || state === 'stale')) {
        if (cache.size >= 12) cache.delete(cache.keys().next().value);
        cache.set(key, live);
      }
    } catch {
      if (token !== sequence) return;
      live = empty;
      liveUnavailable = true;
    }
    pending = false;
    // A settled request must not throw keyboard focus back to the page top.
    render({ focus: calendarGrid.contains(document.activeElement) });
  }

  function selectMonth(next, day = '', { focus = false } = {}) {
    if (!calendarMonth(next)) return;
    const changed = month !== next;
    month = next;
    selectedDay = day;
    focusedDay = day || month + '-01';
    updateUrl();
    if (changed) void loadLive();
    else render();
    if (focus) calendarGrid.querySelector('[tabindex="0"]')?.focus();
  }

  find('calendar-filters').addEventListener('submit', (event) => event.preventDefault());
  const locationPicker = installLocationSearch(find('calendar-filters').querySelector('[data-location-search]'),locations,chosen,(keys)=>{
    chosen = keys;
    syncScope();
    updateUrl();
    void loadLive();
  });
  categoryControl.addEventListener('change', () => { scope.category = categoryControl.value; updateUrl(); render(); });
  sortControl.addEventListener('change', () => {
    const request = ++distanceRequest;
    locationStatus = '';
    if (sortControl.value !== 'near' || position) {
      sort = sortControl.value;
      render();
      return;
    }
    const unavailable = () => {
      if (request !== distanceRequest) return;
      sortControl.value = sort = 'date';
      locationStatus = 'Locatie niet beschikbaar. De agenda blijft op tijd gesorteerd.';
      render();
    };
    if (!navigator.geolocation) { unavailable(); return; }
    locationStatus = 'Locatie bepalen…';
    render();
    try {
      navigator.geolocation.getCurrentPosition(({ coords }) => {
        if (request !== distanceRequest) return;
        const point = { lat: coords.latitude, lon: coords.longitude };
        if (!validPoint(point)) { unavailable(); return; }
        position = point;
        sort = 'near';
        locationStatus = '';
        render();
      }, unavailable, { timeout: 8000 });
    } catch { unavailable(); }
  });
  find('calendar-prev').addEventListener('click', () => selectMonth(moveMonth(month, -1)));
  find('calendar-next').addEventListener('click', () => selectMonth(moveMonth(month, 1)));
  find('calendar-today').addEventListener('click', () => selectMonth(today.slice(0, 7), today));
  find('calendar-clear-day').addEventListener('click', () => {
    selectedDay = '';
    updateUrl();
    render({ focus: true });
  });
  calendarGrid.addEventListener('click', (event) => {
    const day = event.target.closest('button[data-day]')?.dataset.day;
    if (!day) return;
    selectMonth(month, day, { focus: true });
  });
  calendarGrid.addEventListener('keydown', (event) => {
    const day = event.target.closest('button[data-day]')?.dataset.day;
    const by = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
    if (!day) return;
    if (Object.hasOwn(by, event.key)) {
      event.preventDefault();
      const next = addCalendarDays(day, by[event.key]);
      const target = next.slice(0, 7);
      if (!calendarMonth(target)) return;
      if (target !== month) {
        month = target;
        selectedDay = '';
        focusedDay = next;
        updateUrl();
        void loadLive();
        calendarGrid.querySelector('[tabindex="0"]')?.focus();
      } else {
        focusedDay = next;
        render({ focus: true });
      }
    } else if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault();
      const span = monthDays(month);
      focusedDay = event.key === 'Home' ? span.first : span.last;
      render({ focus: true });
    } else if (event.key === 'PageUp' || event.key === 'PageDown') {
      event.preventDefault();
      selectMonth(moveMonth(month, event.key === 'PageUp' ? -1 : 1), '', { focus: true });
    }
  });

  if (search.has('dag')) updateUrl();
  interactive.hidden = false;
  find('calendar-fallback').hidden = true;
  void loadLive();
}

start().catch(() => { find('calendar-load-error').hidden = false; });
