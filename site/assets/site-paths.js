// The GitHub Pages build configures its static mount and API availability.
export const siteBasePath = '';
export const hasSiteApi = true;
export const sitePath = (path) => siteBasePath + path;

export function unavailableSiteApi(url, location = globalThis.location) {
  if (hasSiteApi || !location) return false;
  const target = new URL(url, location.href);
  return target.origin === location.origin && target.pathname.startsWith('/api/');
}
