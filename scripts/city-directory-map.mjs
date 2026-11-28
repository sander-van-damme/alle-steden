import { regions } from '../site/assets/planner-regions.js';

import { belgiumMapPoint as point, belgiumMapSize, pinTarget } from '../site/assets/belgium-map.js';
const { width, height } = belgiumMapSize;

export function belgiumRegionPaths(esc, className) {
  return regions.map(({ name, polygons }) => {
    const path = polygons.flatMap((polygon) => polygon.map((ring) =>
      'M' + ring.map(([lon, lat]) => point(lon, lat).join(' ')).join('L') + 'Z')).join('');
    return `<path class="${className}" d="${path}" data-map-region="${esc(name)}" fill-rule="evenodd"/>`;
  }).join('');
}

export function cityDirectoryMap(cities, esc) {
  const shapes = belgiumRegionPaths(esc, 'directory-land');
  const positioned = cities.filter(({ coordinates }) => coordinates).map(city => ({
    ...city, center: point(Number(city.coordinates.longitude), Number(city.coordinates.latitude)).map(Number),
  }));
  const pins = positioned.map(({ name, slug, region, center }, index) => {
    const [x, y] = center;
    const target = pinTarget(center, positioned).map(vertex => vertex.join(' ')).join('L');
    return `<a href="/steden/${esc(slug)}/" class="directory-pin" data-city-pin="${esc(slug)}" data-pin-region="${esc(region)}" aria-label="${esc(name)}" tabindex="${index === 0 ? '0' : '-1'}"><title>${esc(name)}</title><path class="directory-pin-hit" d="M${target}Z"/><circle class="directory-pin-dot" cx="${x}" cy="${y}" r="3.7"/><path class="directory-pin-tick" d="m-3 0 2 2 4-4" transform="translate(${x} ${y})" aria-hidden="true"/></a>`;
  }).join('');
  return `<figure class="directory-map" aria-labelledby="directory-map-title">
    <h2 id="directory-map-title" class="visually-hidden">Kaart</h2>
    <div class="directory-map-controls" role="group" aria-label="Kaartzoomen" hidden>
      <button type="button" data-map-zoom="in" aria-label="Kaart vergroten" title="Kaart vergroten">+</button>
      <button type="button" data-map-zoom="out" aria-label="Kaart verkleinen" title="Kaart verkleinen">−</button>
      <button type="button" data-map-zoom="reset" aria-label="Volledige kaart" title="Volledige kaart">
        <svg viewBox="0 0 20 20" aria-hidden="true" focusable="false"><path d="M4 8V4h4m4 0h4v4m0 4v4h-4m-4 0H4v-4"/></svg>
      </button>
    </div>
    <svg class="directory-map-svg" viewBox="0 0 ${width} ${height}" role="group" aria-label="Stedenkaart. Kies een stad met de pijltjestoetsen en open ze met Enter.">
      <g aria-hidden="true">${shapes}</g><g data-map-pins>${pins}</g>
      <g class="directory-pin-highlight" data-highlight-layer aria-hidden="true" pointer-events="none" hidden>
        <circle class="directory-pin-halo" r=".1"/>
        <circle class="directory-pin-edge" r=".1"/>
        <circle class="directory-pin-ring" r=".1"/>
        <circle class="directory-pin-center" r=".1"/>
        <path class="directory-highlight-tick" d="m-3 0 2 2 4-4"/>
      </g>
      <g data-map-labels aria-hidden="true"></g>
      <text class="directory-pin-name" data-pin-name aria-hidden="true" hidden></text>
    </svg>
  </figure>`;
}
