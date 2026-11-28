import { belgiumMapPoint, belgiumMapSize, pinTarget } from './belgium-map.js';

const svgNS = 'http://www.w3.org/2000/svg';
const compareName = new Intl.Collator('nl-BE').compare;
const { width, height } = belgiumMapSize;
const nationalView = [0, 0, width, height];

// Fit eligible city anchors, not live events: changing day or loading another
// feed should never move the map that the visitor is about to tap.
export function calendarAreaView(cities, slugs) {
  if (!slugs || slugs.size < 2) return nationalView;
  const points = cities.filter(({ slug, lat, lon }) => slugs.has(slug) && Number.isFinite(lat) && Number.isFinite(lon))
    .map(({ lat, lon }) => belgiumMapPoint(lon, lat).map(Number));
  if (points.length < 2) return nationalView;
  const xs = points.map(([x]) => x), ys = points.map(([,y]) => y);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
  const viewWidth = Math.min(width, Math.ceil(Math.max(width / 3, (maxX - minX) / .74, (maxY - minY) * width / height / .74)));
  const viewHeight = viewWidth * height / width;
  const center = (min, max, span, extent) => Math.max(0, Math.min(extent-span,(min+max-span)/2));
  return [center(minX,maxX,viewWidth,width), center(minY,maxY,viewHeight,height), viewWidth, viewHeight];
}
const labelCount = (events) => events + (events === 1 ? ' evenement' : ' evenementen');
function svg(doc, tag, attrs) {
  const element = doc.createElementNS(svgNS, tag);
  for (const [key, value] of Object.entries(attrs)) element.setAttribute(key, value);
  return element;
}

export function calendarMapEntries(events, cities) {
  const counts = new Map();
  for (const { city } of events) counts.set(city, (counts.get(city) ?? 0) + 1);
  return cities.filter(({ slug, lat, lon }) => counts.has(slug) && Number.isFinite(lat) && Number.isFinite(lon))
    .map(({ slug, name, lat, lon }) => ({ slug, name, count: counts.get(slug), center: belgiumMapPoint(lon, lat).map(Number) }))
    .sort((a,b) => compareName(a.name, b.name) || a.slug.localeCompare(b.slug));
}

export function bindCalendarMap(root, cities, onChoose) {
  if (!root) return () => {};
  const doc = root.ownerDocument;
  const map = root.querySelector('svg');
  const content = root.querySelector('#calendar-map-content');
  const count = root.querySelector('#calendar-map-count');
  const pins = root.querySelector('[data-calendar-map-pins]');
  const highlight = root.querySelector('.calendar-map-highlight');
  const spot = root.querySelector('[data-calendar-map-spot]');
  const stable = new Map();
  let active = [];
  let roving, hovered, focused, chosen, targetKey, area;
  let view = nationalView;
  const applyDotScale = dot => dot.setAttribute('r', 7 * view[2] / width);
  function paint() {
    const point = stable.get(hovered ?? focused ?? chosen);
    const visible = point && !point.pin.hasAttribute('hidden');
    highlight.toggleAttribute('hidden', !visible);
    if (visible) highlight.setAttribute('transform', `translate(${point.center.join(' ')})`);
    spot.textContent = visible ? point.name + ' · ' + labelCount(point.count) : '';
  }
  function tabStop(slug) {
    stable.get(roving)?.pin.setAttribute('tabindex', '-1');
    roving = slug;
    stable.get(roving)?.pin.setAttribute('tabindex', '0');
  }
  function make(entry) {
    const pin = svg(doc, 'g', { class: 'calendar-map-pin', role: 'button', 'data-calendar-map-city': entry.slug, tabindex: '-1' });
    const hit = svg(doc, 'path', { class: 'calendar-map-pin-hit', 'aria-hidden': 'true' });
    const [cx, cy] = entry.center;
    const dot = svg(doc, 'circle', { class: 'calendar-map-pin-dot', cx, cy, r: 7, 'aria-hidden': 'true' });
    applyDotScale(dot);
    const point = { ...entry, pin, hit, dot };
    pin.append(hit, dot);
    pin.addEventListener('click', () => onChoose(point.slug));
    pin.addEventListener('focus', () => {
      focused = point.slug;
      if (pin.matches(':focus-visible')) hovered = undefined;
      tabStop(point.slug);
      paint();
    });
    pin.addEventListener('blur', () => { if (focused === point.slug) focused = undefined; paint(); });
    pin.addEventListener('pointerenter', ({ pointerType }) => {
      if (pointerType !== 'touch') { hovered = point.slug; paint(); }
    });
    pin.addEventListener('pointerleave', () => { if (hovered === point.slug) hovered = undefined; paint(); });
    pin.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        if (!event.repeat) onChoose(point.slug);
        return;
      }
      const back = ['ArrowLeft', 'ArrowUp'].includes(event.key);
      if (!back && !['ArrowRight', 'ArrowDown', 'Home', 'End'].includes(event.key)) return;
      event.preventDefault();
      hovered = undefined;
      const index = active.indexOf(point);
      const next = (index + (back ? -1 : 1) + active.length) % active.length;
      (event.key === 'Home' ? active[0] : event.key === 'End' ? active.at(-1) : active[next])?.pin.focus();
    });
    pins.append(pin);
    return point;
  }
  function updateTargets() {
    // The invisible targets adapt to the compact map's actual CSS width. Where
    // two points are close, split the shared hit area at their midpoint.
    const measured = map.getBoundingClientRect().width;
    if (!measured || !active.length) return;
    const radius = Math.ceil(22 * view[2] / measured);
    const key = radius + '|' + active.map(({slug}) => slug).join('|');
    if (targetKey === key) return;
    targetKey = key;
    for (const { center, hit } of active) {
      const target = pinTarget(center, active, radius).map(vertex => vertex.join(' ')).join('L');
      hit.setAttribute('d', 'M' + target + 'Z');
    }
  }
  if (typeof doc.defaultView.ResizeObserver === 'function') new doc.defaultView.ResizeObserver(updateTargets).observe(map);
  return (events, selectedCity = '', scopedCities) => {
    if (area !== scopedCities) {
      area = scopedCities;
      view = calendarAreaView(cities, area);
      map.setAttribute('viewBox', view.join(' '));
      highlight.querySelector('circle').setAttribute('r', 12 * view[2] / width);
      for (const { dot } of stable.values()) applyDotScale(dot);
    }
    chosen = selectedCity;
    const next = calendarMapEntries(events, cities);
    const keys = new Set(next.map(({ slug }) => slug));
    const removedFocus = Boolean(focused && !keys.has(focused));
    for (const point of stable.values()) point.pin.toggleAttribute('hidden', !keys.has(point.slug));
    if (!keys.has(hovered)) hovered = undefined;
    if (removedFocus) focused = undefined;
    active = next.map((entry) => {
      let point = stable.get(entry.slug);
      if (!point) { point = make(entry); stable.set(entry.slug, point); }
      point.count = entry.count;
      point.pin.setAttribute('aria-label', entry.name + ', ' + labelCount(entry.count) + ' — filter op deze stad');
      if (entry.slug === chosen) point.pin.setAttribute('aria-current', 'true');
      else point.pin.removeAttribute('aria-current');
      return point;
    });
    tabStop(keys.has(roving) ? roving : (active[0]?.slug));
    const size = active.length;
    count.textContent = size ? size + (size === 1 ? ' stad' : ' steden') + ' met evenementen.'
      : 'Geen steden met evenementen op deze kaart.';
    content.hidden = !size;
    updateTargets();
    paint();
    // Streaming results can remove a previously focused pin. Keep the keyboard
    // user in the same region instead of sending focus to the document body.
    if (removedFocus) {
      if (active.length) stable.get(roving)?.pin.focus({preventScroll:true});
      else {
        count.tabIndex = -1;
        count.focus({preventScroll:true});
      }
    }
  };
}
