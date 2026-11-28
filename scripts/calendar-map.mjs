import { belgiumMapSize } from '../site/assets/belgium-map.js';
import { belgiumRegionPaths } from './city-directory-map.mjs';

export function calendarMap(escape) {
  const { width, height } = belgiumMapSize;
  return `<section id="calendar-map" class="calendar-map" aria-labelledby="calendar-map-title">
    <h3 id="calendar-map-title">Op de kaart</h3>
    <p id="calendar-map-count" class="calendar-map-count"></p>
    <div id="calendar-map-content" hidden>
      <p id="calendar-map-help" class="calendar-map-help">Kies een stip om op stad te filteren.<span class="visually-hidden"> Gebruik de pijltjestoetsen om steden te kiezen en Enter om te filteren.</span></p>
      <svg class="calendar-map-svg" viewBox="0 0 ${width} ${height}" role="group" aria-label="Steden met evenementen" aria-describedby="calendar-map-help">
        <g aria-hidden="true">${belgiumRegionPaths(escape, 'calendar-map-land')}</g>
        <g data-calendar-map-pins></g>
        <g class="calendar-map-highlight" aria-hidden="true" hidden><circle r="12"/></g>
      </svg>
      <p class="calendar-map-spot" data-calendar-map-spot aria-hidden="true"></p>
    </div>
  </section>`;
}
