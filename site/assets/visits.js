import { changeVisit, matchesPlace, parseVisits, visitIdentity, visitStorageKey } from './visits-store.js';

const overview = document.querySelector('#steden');
const cityPage = document.querySelector('main[data-city]');
const places = cityPage?.querySelector('[data-city-activities], [data-visit-places], [data-live-places]');
const buttons = new WeakMap();
const anchorPrefix = /^[\w.:-]{1,210}$/;
const create = (tag, text) => {
  const el = document.createElement(tag);
  if (text) el.textContent = text;
  return el;
};
let available = true, state, focusedPlace = null;

function read() {
  try { return parseVisits(window.localStorage.getItem(visitStorageKey)); }
  catch { available = false; return state ?? parseVisits(null); }
}
state = read();

const flash = create('p');
flash.className = 'visits-storage-note';
flash.setAttribute('role', 'status');
flash.hidden = true;
const target = cityPage?.querySelector('header') ?? overview?.querySelector('header');
target?.append(flash);

function save(kind, item) {
  if (!available) return;
  const fresh = read();
  if (available) {
    const next = changeVisit(fresh, kind, item);
    if (next !== fresh) {
      try { window.localStorage.setItem(visitStorageKey, JSON.stringify(next)); state = next; }
      catch { available = false; }
    }
  }
  sync();
}
function pressed(kind, item) {
  return kind === 'city' ? state.cities.some(({ slug }) => slug === item.slug)
    : state.places.some((place) => matchesPlace(place, item));
}
function button(host, kind, item, key) {
  let control = host.querySelector(':scope > [data-visit-toggle]');
  if (!control) {
    control = create('button');
    control.type = 'button';
    control.className = 'visits-toggle';
    control.dataset.visitToggle = kind;
    control.dataset.visitKey = key;
    const icon = create('span');
    icon.className = 'visits-toggle-icon';
    icon.setAttribute('aria-hidden', 'true');
    control.append(icon);
    if (kind === 'place') control.append(create('span'));
    host.append(control);
  }
  buttons.set(control, { kind, item });
  const checked = pressed(kind, item);
  control.disabled = !available;
  control.setAttribute('aria-pressed', String(checked));
  // The accessible name of a toggle stays constant when its state changes.
  control.setAttribute('aria-label', item.name + ' als bezocht markeren');
  control.title = checked ? 'Bezocht' : 'Markeer als bezocht';
  control.children[0].textContent = checked ? '✓' : '+';
  if (control.children[1]) control.children[1].textContent = checked ? 'Bezocht' : 'Afvinken';
}
function currentPlace(card) {
  const anchor = [...card.children].find((el) => el.id.startsWith('bron-'))?.id ?? '';
  const aliases = [...card.children].map((el) => el.id).filter((id) => id.startsWith('bron-'));
  const id = visitIdentity(card.dataset.itemId || anchor);
  const city = { slug:cityPage.dataset.city, name:cityPage.dataset.name };
  const heading = card.querySelector(':scope > h3');
  const name = (heading?.querySelector('a')?.textContent ?? heading?.textContent)?.trim();
  return id && name ? { city, id, aliases, name, anchor:anchorPrefix.test(anchor) ? anchor : '' } : null;
}
function sync() {
  flash.textContent = available ? '' : 'Je browser kan bezoeken nu niet bewaren. Controleer de instellingen voor browseropslag.';
  flash.hidden = available;
  for (const host of document.querySelectorAll('[data-visit-city]:not(button)')) {
    const slug = host.dataset.visitCity;
    const name = host.dataset.visitCityName;
    if (slug && name) button(host, 'city', { slug,name }, slug);
  }
  if (places) for (const card of places.querySelectorAll('.entry-list > li:not([data-activity-kind=event])')) {
    const place = currentPlace(card);
    if (place) button(card, 'place', place, place.id);
  }
  if (places && focusedPlace && !focusedPlace.isConnected && document.activeElement === document.body && available) {
    const saved = buttons.get(focusedPlace);
    const replacements = [...places.querySelectorAll('[data-visit-toggle="place"]')];
    const next = replacements.find((control) => !control.closest('[hidden]') && matchesPlace(buttons.get(control).item, saved.item));
    next?.focus({ preventScroll:true });
  }
  if (overview) {
    const marked = new Set(state.cities.map(({ slug }) => slug));
    for (const pin of overview.querySelectorAll('[data-city-pin]')) {
      const visited = marked.has(pin.dataset.cityPin);
      const name = pin.querySelector('title')?.textContent;
      pin.toggleAttribute('data-visit-marked', visited);
      if (name) pin.setAttribute('aria-label', visited ? name + ' (bezocht)' : name);
    }
  }
}
if (cityPage || overview) {
  document.addEventListener('focusin', (event) => { focusedPlace = event.target.dataset?.visitToggle === 'place' ? event.target : null; });
  document.addEventListener('click', (event) => {
    const control = event.target.closest?.('button');
    const entry = buttons.get(control);
    if (entry) save(entry.kind, entry.item);
  });
  window.addEventListener('storage', (event) => {
    if (event.key === visitStorageKey || event.key === null) { available = true; state = read(); sync(); }
  });
  window.addEventListener('pageshow', (event) => { if (event.persisted) { available = true; state = read(); sync(); } });
  if (places) new MutationObserver((records) => {
    if (records.some(({ addedNodes }) => [...addedNodes].some((node) => node.nodeType === 1 &&
      (node.matches('li') || node.id.startsWith('bron-'))))) sync();
  }).observe(places, { childList:true, subtree:true });
  sync();
}
