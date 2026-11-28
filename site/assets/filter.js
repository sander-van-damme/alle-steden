import { locationFromUrl, locationModel, searchLocations, selectedCitySlugs, writeLocations } from './location-model.js';
import { installLocationSearch } from './location-search.js';

const form = document.querySelector('#filters');
const query = document.querySelector('#query');
const count = document.querySelector('#count');
const empty = document.querySelector('#empty');
const workspace = document.querySelector('.directory-workspace');
const map = document.querySelector('.directory-map');
const highlight = map?.querySelector('[data-highlight-layer]');
const pinName = map?.querySelector('[data-pin-name]');
const mapBox = pinName?.ownerSVGElement?.viewBox.baseVal;
const pins = new Map([...document.querySelectorAll('[data-city-pin]')].map(pin => [pin.dataset.cityPin, pin]));
const entries = [...document.querySelectorAll('.city-card')].map((card) => ({
  card, id: card.dataset.citySlug, names: card.dataset.names, province: card.dataset.province,
  region:card.dataset.region, name: card.querySelector('strong')?.textContent, link: card.querySelector('a'),
  pin: pins.get(card.dataset.citySlug),
}));
const locations = locationModel(entries.map(({id,...entry}) => ({...entry,slug:id})));
let chosen = locationFromUrl(locations, new URLSearchParams(location.search));
const byId = new Map(entries.map(entry => [entry.id, entry]));
let focused, hovered, emphasized, roving;

function paint() {
  const next = [hovered, focused].find(id => id && !byId.get(id)?.card.hidden);
  if (emphasized !== next) {
    const old = byId.get(emphasized), entry = byId.get(next);
    old?.card.classList.remove('is-active');
    old?.pin?.classList.remove('is-active');
    entry?.card.classList.add('is-active');
    entry?.pin?.classList.add('is-active');
    // A separate top layer highlights exactly the normal marker's center,
    // without moving the focused link or changing which pin receives input.
    if (highlight) {
      const dot = entry?.pin?.querySelector('.directory-pin-dot');
      if (dot) {
        const x = Number(dot.getAttribute('cx')), y = Number(dot.getAttribute('cy'));
        highlight.setAttribute('transform', `translate(${x} ${y})`);
        if (pinName && mapBox?.width) {
          const right = x <= mapBox.width / 2;
          pinName.textContent = entry.name;
          pinName.setAttribute('text-anchor', right ? 'start' : 'end');
          pinName.setAttribute('x', x + (right ? 23 : -23));
          pinName.setAttribute('y', Math.min(mapBox.height - 16, Math.max(16, y)));
          pinName.removeAttribute('hidden');
        }
        highlight.dataset.pinHighlight = next;
        highlight.removeAttribute('hidden');
      } else {
        highlight.setAttribute('hidden', '');
        delete highlight.dataset.pinHighlight;
        pinName?.setAttribute('hidden', '');
      }
    }
    emphasized = next;
  }
}

function updateResults() {
  const selection = selectedCitySlugs(locations, chosen);
  const kust = chosen.includes('area:kust') || (!chosen.length && !!query.value.trim() &&
    searchLocations(locations,query.value).some(([,matches])=>matches.some(({key})=>key==='area:kust')));
  const brugge = byId.get('brugge')?.card.querySelector('small');
  if (brugge) brugge.textContent = kust ? 'West-Vlaanderen · kust via Zeebrugge' : 'West-Vlaanderen';
  const typed = !selection && query.value.trim() ? new Set(searchLocations(locations, query.value).flatMap(([, matches]) =>
    matches.flatMap(({slugs})=>[...slugs]))) : null;
  let results = 0;
  for (const { card, id, pin } of entries) {
    const matches = (!selection || selection.has(id)) && (!typed || typed.has(id));
    card.hidden = !matches;
    if (pin) {
      pin.toggleAttribute('hidden', !matches);
    }
    if (matches) results++;
  }
  count.textContent = results === 1 ? '1 stad' : `${results} steden`;
  empty.hidden = results > 0;
  workspace.hidden = results === 0;
  if (!roving || byId.get(roving)?.card.hidden) roving = entries.find(entry => entry.pin && !entry.card.hidden)?.id;
  for (const { id, pin } of entries) pin?.setAttribute('tabindex', id === roving ? '0' : '-1');
  paint();
}

function movePin(entry, key) {
  const usable = entries.filter(({ card, pin }) => !card.hidden && pin);
  if (usable.length < 2) return;
  const index = usable.indexOf(entry);
  const other = key === 'Home' ? usable[0] : key === 'End' ? usable.at(-1) :
    usable[(index + (key === 'ArrowLeft' || key === 'ArrowUp' ? -1 : 1) + usable.length) % usable.length];
  if (other) other.pin.focus();
}

for (const entry of entries) {
  for (const target of [entry.link, entry.pin].filter(Boolean)) {
    target.addEventListener('pointerenter', (event) => { if (event.pointerType !== 'touch') { hovered = entry.id; paint(); } });
    target.addEventListener('pointerleave', () => { if (hovered === entry.id) { hovered = undefined; paint(); } });
    target.addEventListener('focus', () => {
      focused = entry.id;
      if (target.matches(':focus-visible')) hovered = undefined;
      if (target === entry.pin && roving !== entry.id) {
        byId.get(roving)?.pin?.setAttribute('tabindex', '-1');
        roving = entry.id;
        entry.pin.setAttribute('tabindex', '0');
      }
      paint();
    });
    target.addEventListener('blur', () => {
      if (focused === entry.id) focused = undefined;
      paint();
    });
  }
  entry.pin?.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) {
      event.preventDefault();
      hovered = undefined;
      movePin(entry, event.key);
    }
    if (event.key === 'Escape') {
      hovered = undefined;
      query.focus();
    }
  });
}
map?.addEventListener('pointerleave', () => { hovered = undefined; paint(); });
form.addEventListener('submit', (event) => event.preventDefault());
const control = installLocationSearch(form.querySelector('[data-location-search]'), locations, chosen, (keys) => {
  chosen = keys;
  history.replaceState(null,'',writeLocations(locations,new URL(location.href),keys));
  updateResults();
}, updateResults);
window.addEventListener('pageshow', () => {
  chosen = locationFromUrl(locations, new URLSearchParams(location.search));
  control.set(chosen,false); updateResults();
});
form.hidden = false;
updateResults();
