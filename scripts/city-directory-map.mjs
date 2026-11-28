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
    return `<a href="/steden/${esc(slug)}/" class="directory-pin" data-city-pin="${esc(slug)}" data-pin-region="${esc(region)}" aria-label="${esc(name)}" tabindex="${index === 0 ? '0' : '-1'}"><title>${esc(name)}</title><path class="directory-pin-hit" d="M${target}Z"/><circle class="directory-pin-dot" cx="${x}" cy="${y}" r="3.7"/></a>`;
  }).join('');
  return `<figure class="directory-map" aria-labelledby="directory-map-title">
    <div class="directory-map-heading">
      <h2 id="directory-map-title" class="directory-map-title">Kaart</h2>
      <a href="#city-list-heading" class="directory-list-jump">Naar de lijst <svg viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="M8 2v11m-4-4 4 4 4-4"/></svg></a>
    </div>
    <svg class="directory-map-svg" viewBox="0 0 ${width} ${height}" role="group" aria-label="Stedenkaart. Kies een stad met de pijltjestoetsen en open ze met Enter.">
      <g aria-hidden="true">${shapes}</g><g data-map-pins>${pins}</g>
      <g class="directory-pin-highlight" data-highlight-layer aria-hidden="true" pointer-events="none" hidden>
        <circle class="directory-pin-halo" r=".1"/>
        <circle class="directory-pin-edge" r=".1"/>
        <circle class="directory-pin-ring" r=".1"/>
        <circle class="directory-pin-center" r=".1"/>
      </g>
      <text class="directory-pin-name" data-pin-name aria-hidden="true" hidden></text>
    </svg>
  </figure>`;
}
