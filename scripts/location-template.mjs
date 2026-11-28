export function locationSearch(id) {
  return `<div class="location-search" data-location-search>
    <label for="${id}">Locatie</label>
    <div class="location-entry">
      <input id="${id}" type="search" inputmode="search" autocomplete="off" placeholder="Zoek een streek, stad of provincie" aria-controls="${id}-locations" aria-describedby="${id}-hint">
      <button class="location-disclosure" type="button" aria-expanded="false" aria-controls="${id}-locations" aria-label="Toon locaties"><span aria-hidden="true">⌄</span></button>
    </div>
    <span id="${id}-hint" class="location-visually-hidden">Open de locaties met Pijl omlaag. Selecteer met Enter.</span>
    <span class="location-announcement location-visually-hidden" role="status"></span>
    <div class="location-choices" id="${id}-locations" hidden></div>
    <ul class="location-picked" aria-label="Gekozen locaties" role="list" hidden></ul>
  </div>`;
}
