// Data and image credits follow the content. Required on-map tile credits are separate.
export const regionBoundaryCredit = 'Gewestgrenzen: <a href="https://simplemaps.com/gis/country/be">SimpleMaps</a> (<a href="https://creativecommons.org/licenses/by/4.0/" rel="license">CC BY 4.0</a>). Coördinaten afgerond voor de kaart.';
export const allSourcesLink = '<a href="/over/#bronnen">Alle databronnen</a>';

export function sourceSection(content, { attributes = '' } = {}) {
  return `<section class="page-sources" aria-labelledby="bronnen"${attributes}>
    <h2 id="bronnen">Bronnen</h2>
    ${content}
  </section>`;
}
