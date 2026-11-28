import {
  sources, safeUrl, visitorUrl, compact, dateValue, displayDate,
  cityEventSources, getOsmHours,
  upcomingEvents, dedupeEvents, placeDisambiguation,
} from './sources.js';
import { displayedPlaces, placeProviders } from './place-providers.js';
import { isHistoriaVenue } from './historia-visit.js';
import { livePlaceFragment } from './place-rdf.js';
import { enhanceVerifiedLinks, isLinkRecord } from './link-check.js';
import { creditLinks, liveCityCredit, staticCityCredit } from './city-credits.js';
import { activityCategories } from './planner-activities.js';

const root = document.querySelector('[data-city]');
const el = (tag, text, classname) => {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (classname) node.className = classname;
  return node;
};
function link(label, url) {
  const a = el('a', label);
  a.href = url;
  return a;
}
const plainHeading = (card) => {
  const heading = card.querySelector('h3')?.cloneNode(true);
  heading?.querySelectorAll('[aria-hidden="true"]').forEach((node) => node.remove());
  return compact(heading?.textContent);
};

function renderCredits(root) {
  const section = root.querySelector('[data-city-credits]');
  const list = section?.querySelector('[data-credit-items]');
  if (!list) return () => {};
  const groups = new Map();
  let fixed = [];
  try { fixed = JSON.parse(section.dataset.fixedCredits ?? '[]'); } catch { /* The data sources still work. */ }
  let last;
  return (group, credits) => {
    groups.set(group, credits);
    const staticCredits = [...root.querySelectorAll('[data-activity-origin=static]:not([hidden]), [data-city-route-links] > li[data-item-source-url]')]
      .map(({ dataset }) => staticCityCredit({ url: dataset.itemSourceUrl, label: dataset.itemSourceLabel }));
    const all = creditLinks([...fixed, ...staticCredits, ...[...groups.values()].flat()]);
    const signature = JSON.stringify(all);
    if (signature === last) return;
    last = signature;
    const focused = list.contains(document.activeElement) ? document.activeElement.href : undefined;
    list.replaceChildren(...all.map(({ label, href, references, terms }, index) => {
      const row = el('li');
      row.append(href ? link(label, href) : label);
      for (const credit of references) row.append(' · ', credit);
      for (const term of terms) {
        const a = link(term.label, term.href);
        if (term.type === 'license') a.rel = 'license';
        row.append(' · ', a);
      }
      if (index < all.length - 1) row.append(', ');
      return row;
    }));
    section.hidden = !all.length;
    if (focused) [...list.querySelectorAll('a')].find((a) => a.href === focused)?.focus({ preventScroll: true });
  };
}

const itemCredits = (item) => [item.source, ...(item.alternateSources ?? [])].map(liveCityCredit);

const visitorNotices = new Map([
  ['Q3330123', {
    url: 'https://www.museedesceltes.be/',
    text: 'Het museum kondigt een sluiting aan vanaf 1 december 2026 wegens verhuizing.',
  }],
  ['Q1165167', {
    url: 'https://www.mjb-jmb.org/votre-visite/infos-pratiques/',
    text: 'Het museumgebouw is gesloten voor renovatie. Er zijn wel activiteiten op andere locaties.',
  }],
]);
function visitNotice(item) {
  const qid = item.wikidata ?? /^https?:\/\/www\.wikidata\.org\/entity\/(Q[1-9]\d*)$/.exec(item.id ?? '')?.[1];
  if (visitorNotices.has(qid)) return visitorNotices.get(qid);
  // Only this exact venue identity can inherit the closure outside Wikidata.
  // A link to an off-site event from the same museum does not imply closure there.
  const website = visitorUrl(item.website);
  if (website && /^(musée juif de belgique|joods museum van belgië|jewish museum of belgium)$/iu.test(item.name) &&
    /^(www\.)?mjb-jmb\.org$/.test(new URL(website).hostname)) return visitorNotices.get('Q1165167');
}
function appendVisitNotice(card, item) {
  const notice = visitNotice(item);
  if (!notice) return false;
  card.querySelectorAll('[data-hours], .entry-meta:has(strong)').forEach((node) => node.remove());
  if (!card.querySelector('[data-visit-notice]')) {
    const row = el('p', notice.text + ' ', 'entry-description');
    row.dataset.visitNotice = '';
    row.append(link('Actuele informatie bij het museum', notice.url));
    card.append(row);
  }
  return true;
}

function appendHours(card, item) {
  if (appendVisitNotice(card, item)) return;
  const officialHours = ['historiaVisit','visitDiest'].includes(item.hoursSource);
  if (officialHours) {
    card.querySelectorAll('[data-hours], [data-official-hours-note], .entry-meta:has(strong)').forEach(node=>node.remove());
  }
  if (!item.hours || card.querySelector('[data-hours], .entry-meta strong')) return;
  const row = el('p', '', 'entry-meta');
  row.dataset.hours = '';
  if (item.hoursSource) row.dataset.hoursSource = item.hoursSource;
  row.append(el('strong', officialHours?'Gewone openingsuren: ':'Openingsuren: '), item.hours);
  if (item.hoursSource === 'osm') {
    row.append(' · ', link('Controleer de openingsuren', item.hoursUrl));
  }
  card.append(row);
  if (item.hoursNote) {
    const note = el('p',item.hoursNote,'entry-meta');
    note.dataset.officialHoursNote = '';
    if (item.card && officialHours) note.append(' ',link('Controleer de openingsuren',item.website));
    card.append(note);
  }
}

const placeFragments = (item) => [...new Set([item, ...(item.recordReferences ?? [])].map(livePlaceFragment).filter(Boolean))];

function ensurePlaceAnchors(card, item) {
  for (const id of placeFragments(item)) {
    if (card.id === id || document.getElementById(id)) continue;
    const alias = el('span');
    alias.id = id;
    alias.setAttribute('aria-hidden', 'true');
    card.prepend(alias);
  }
}

function kindOfPlace(item) {
  return activityCategories(item, 'place').includes('museum') || item.alternateSources?.includes('fwbMuseums') ||
    /^(?:(?:erkend )?museum|musée)$/iu.test(item.category ?? '') ? 'museum' : 'sight';
}

function setKind(card, kind) {
  card.dataset.activityKind = kind;
  const previous = card.querySelector('.entry-kind');
  const label = kind === 'museum' ? 'Museum' : kind === 'event' ? 'Evenement' : '';
  if (label && !previous) card.querySelector('h3')?.after(el('span', label, 'entry-kind'));
  else if (!label) previous?.remove();
}

function buildCard(item, originKind) {
  const card = el('li');
  if (item.id) card.dataset.itemId = item.id;
  placeFragments(item).forEach((id) => {
    const alias = el('span');
    alias.id = id;
    alias.setAttribute('aria-hidden', 'true');
    card.append(alias);
  });
  const heading = el('h3');
  const website = visitorUrl(item.website);
  if (website) {
    const headingLink = link(item.name, website);
    if (item.source === 'wallonia' && item.verificationHref === website && isLinkRecord(item.source, item.sourceId)) {
      headingLink.dataset.linkSource = item.source;
      headingLink.dataset.linkId = item.sourceId;
    }
    heading.append(headingLink);
  } else {
    heading.append(document.createTextNode(item.name));
  }
  card.append(heading);
  card.dataset.activityOrigin = 'live';
  setKind(card, originKind === 'events' ? 'event' : kindOfPlace(item));
  if (item.start) {
    const date = el('p', '', 'entry-meta');
    const time = (value) => {
      const node = el('time', displayDate(value)); node.dateTime = value; return node;
    };
    date.append(time(item.start));
    if (item.end && item.end !== item.start) date.append(' tot ', time(item.end));
    card.append(date);
  }
  const where = [item.category, item.artist, item.address || item.venue || item.disambiguation].filter(Boolean).join(' · ');
  if (where) card.append(el('p', where, 'entry-meta'));
  if (item.description) card.append(el('p', item.description, 'entry-description'));
  appendHours(card, item);
  const source = sources[item.source];
  const sourceUrl = visitorUrl(source?.visitorHref ?? source?.href);
  if (sourceUrl) card.dataset.itemSourceUrl = sourceUrl;
  return card;
}

function fromStatic(list, type) {
  return [...list.querySelectorAll('[data-activity-origin="static"]')].filter((card) =>
    (card.dataset.activityKind === 'event') === (type === 'events')).map((card) => {
    const date = [...card.querySelectorAll('time')].map((time) => dateValue(time.dateTime));
    return { card, item: { id: card.dataset.itemId, name: plainHeading(card), start: date[0], end: date[1],
      ...(card.dataset.activityKind === 'museum' && { museumStatus: 'museum' }),
      website: safeUrl(card.querySelector('h3 a')?.href) } };
  });
}

function createActivityView(section, updateCredits) {
  const list = section.querySelector('[data-activity-results]');
  const filters = section.querySelector('[data-activity-filters]');
  const empty = section.querySelector('[data-activity-empty]');
  const status = root.querySelector('[data-activity-status]');
  const statusWrap = status.parentElement;
  const retry = statusWrap.querySelector('[data-activity-retry]');
  const reports = new Map();
  let chosen = 'all';
  let fragmentReached = false;
  const fragment = location.hash.slice(1);
  const statuses = { all:'activiteiten', museum:'musea', sight:'bezienswaardigheden', event:'evenementen' };

  function render() {
    if (reports.size !== 2) return;
    const { rows:p, pending:placesPending, failed:placesFailed } = reports.get('places');
    const { rows:e, pending:eventsPending, failed:eventsFailed } = reports.get('events');
    const pending = placesPending || eventsPending;
    const rows = [];
    for (let i = 0; i < Math.max(p.length, e.length); ++i) {
      if (p[i]) rows.push(p[i]);
      if (e[i]) rows.push(e[i]);
    }
    const active = list.contains(document.activeElement) ? document.activeElement : null;
    const focusCard = active?.closest('li');
    const focusId = focusCard?.dataset.itemId;
    const focusHref = active?.getAttribute('href');
    const cards = rows.map(({ card }) => card);
    if (cards.length !== list.children.length || cards.some((card, index) => card !== list.children[index])) {
      list.replaceChildren(...cards);
    }
    let hasVisible = false;
    const activeCredits = [];
    for (const { card, credits } of rows) {
      card.hidden = chosen !== 'all' && card.dataset.activityKind !== chosen;
      if (!card.hidden) {
        hasVisible = true;
        activeCredits.push(...credits, ...[...card.querySelectorAll('[data-hours-source]')]
          .map(({ dataset }) => liveCityCredit(dataset.hoursSource)));
      }
    }
    if (active && active !== document.activeElement && active.isConnected && !focusCard.hidden) {
      active.focus({ preventScroll:true });
    } else if (focusHref) {
      const next = rows.find(({ card }) => !card.hidden && (focusId ? card.dataset.itemId === focusId
        : card.querySelector('h3 a')?.getAttribute('href') === focusHref));
      [...(next?.card.querySelectorAll('a') ?? [])].find((a) => a.getAttribute('href') === focusHref)
        ?.focus({ preventScroll:true });
    }
    filters.hidden = false;
    empty.hidden = hasVisible || Boolean(pending);
    empty.textContent = empty.hidden ? '' : 'Geen ' + statuses[chosen] + ' gevonden.';
    const failed = !pending && (placesFailed || eventsFailed);
    statusWrap.hidden = !failed;
    status.textContent = failed ? 'Een deel van het aanbod kon niet worden geladen.' : '';
    updateCredits('activities', activeCredits);
    if (!fragmentReached && fragment.startsWith('bron-')) {
      const target = document.getElementById(fragment);
      if (target && list.contains(target)) {
        fragmentReached = true;
        target.closest('li')?.scrollIntoView();
      }
    }
  }
  filters.addEventListener('click', (event) => {
    const button = event.target.closest('[data-activity-filter]');
    if (!button) return;
    chosen = button.dataset.activityFilter;
    for (const item of filters.querySelectorAll('button')) item.setAttribute('aria-pressed', String(item === button));
    render();
  });
  return { list, retry, report(type, report) { reports.set(type,report); render(); } };
}

function enhanceActivityType(view, city, type) {
  const stored = fromStatic(view.list, type);
  const configured = type === 'places' ? placeProviders(city) : cityEventSources(city);
  let requestId = 0;
  const load = async () => {
    const revision = ++requestId;
    const results = new Map();
    let mappedPlaces = [];
    let extraHours = new Map();
    let pending = configured.length;

    function render() {
      if (revision !== requestId) return;
      const groups = configured.map(({ key }) => results.get(key)?.items ?? []);
      let rows;
      if (type === 'places') {
        const merged = displayedPlaces(city, stored.map(({ item, card }) => ({ ...item, card })), groups);
        mappedPlaces = merged;
        const disambiguation = placeDisambiguation(merged);
        rows = merged.map(item => {
          const detail = disambiguation(item);
          const enriched = { ...item, ...extraHours.get(item.wikidata), disambiguation:detail };
          const card = item.card ?? buildCard(enriched, type);
          if (item.card) {
            ensurePlaceAnchors(card,item);
            setKind(card,kindOfPlace(item));
            const previous = card.querySelector('[data-place-disambiguation]');
            if (detail) {
              const row = previous ?? el('p', '', 'entry-meta');
              row.dataset.placeDisambiguation = '';
              row.textContent = detail;
              if (!previous) card.querySelector('h3')?.after(row);
            } else previous?.remove();
            appendHours(card, enriched);
          }
          return { card, credits:itemCredits(item) };
        });
      } else {
        const current = upcomingEvents(stored.filter(({ item }) => item.start).map(({ item, card }) => ({ ...item, card })));
        const undated = stored.filter(({ item }) => !item.start);
        const relevant = upcomingEvents(dedupeEvents([...current, ...upcomingEvents(groups.flat())]));
        let liveCount = 0;
        rows = [...relevant.filter(item => item.card || ++liveCount <= 20),
          ...undated.map(({ item, card }) => ({ ...item,card }))].map(item =>
          ({ card: item.card ?? buildCard(item, type), credits:itemCredits(item) }));
      }
      const failed = [...results.values()].some(({failed,partial}) => failed || partial);
      view.report(type,{rows,pending,failed});
    }

    render();
    await Promise.all(configured.map(async ({ key, run }) => {
      let result;
      try { result = await run(); }
      catch { result = { items: [], failed: true }; }
      if (revision !== requestId) return;
      results.set(key, result);
      pending -= 1;
      render();
    }));
    if (revision !== requestId || type !== 'places') return;
    extraHours = await getOsmHours(mappedPlaces.filter((item) => item.category !== 'Buitenkunst' && item.source !== 'fwbCulturalCentres' && !item.alternateSources?.includes('fwbCulturalCentres') && !isHistoriaVenue(item) && item.hoursSource!=='visitDiest' && !visitNotice(item)));
    if (revision !== requestId || !extraHours.size) return;
    render();
  };
  load();
  return load;
}

function enhanceLocalRoutes(section, city, updateCredits) {
  const list = section.querySelector('[data-routes-results]');
  const status = section.querySelector('[data-routes-status]');
  const retry = section.querySelector('[data-routes-retry]');
  async function load() {
    retry.hidden = true;
    retry.disabled = true;
    status.textContent = '';
    try {
      const { getLocalOutdoorRoutes, andenneOutdoor } = await import('./local-outdoor-routes.js');
      const { items, partial } = await getLocalOutdoorRoutes(city);
      list.replaceChildren(...items.map((item) => {
        const card = el('li');
        const heading = el('h3');
        heading.append(link(item.name, item.website));
        card.append(heading, el('p', item.category + ' · ' + item.distance + ' · Vertrek: ' + item.departure, 'entry-meta'));
        return card;
      }));
      list.hidden = !items.length;
      updateCredits('routes', items.length ? [{
        label: andenneOutdoor.attribution, href: andenneOutdoor.sourceHref, license: andenneOutdoor.license,
      }] : []);
      status.textContent = partial ? 'Een deel van de routes ontbreekt.' : '';
      retry.hidden = !partial;
    } catch {
      status.textContent = 'De routes konden niet worden opgehaald.';
      retry.hidden = false;
    } finally {
      retry.disabled = false;
    }
  }
  retry.addEventListener('click', load);
  load();
}

if (root) {
  enhanceVerifiedLinks(root);
  const cover = root.querySelector('.city-cover img');
  const hideBrokenCover = () => { cover.closest('figure').hidden = true; };
  if (cover) {
    cover.addEventListener('error',hideBrokenCover,{once:true});
    if (cover.complete && !cover.naturalWidth) hideBrokenCover();
  }
  const updateCredits = renderCredits(root);
  let names = [];
  try { names = JSON.parse(root.dataset.aliases ?? '[]'); } catch { /* The primary name is sufficient. */ }
  const city = { slug: root.dataset.city, region: root.dataset.region, qid: root.dataset.qid,
    name: root.dataset.name, code: root.dataset.code, names };
  const routes = root.querySelector('[data-local-routes]');
  if (routes) enhanceLocalRoutes(routes, city, updateCredits);
  const activity = root.querySelector('[data-city-activities]');
  if (activity) {
    const view = createActivityView(activity,updateCredits);
    const load = ['places','events'].map(type => enhanceActivityType(view,city,type));
    view.retry.addEventListener('click',()=>load.forEach(fn=>fn()));
  }
}
