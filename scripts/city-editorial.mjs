import { safeUrl } from '../site/assets/sources.js';

const text = (value, max) => typeof value === 'string' ? value.trim().replace(/\s+/gu, ' ').slice(0, max) : '';
function https(value) {
  const url = safeUrl(value);
  return url?.startsWith('https://') ? url : undefined;
}

export function cityEditorial(record) {
  const summary = text(record?.summary, 520);
  const summarySourceUrl = summary ? https(record?.summarySourceUrl) : undefined;
  const image = record?.image;
  const local = typeof image?.url === 'string' && /^\/assets\/(?:[\w-]+\/)*[\w.-]+\.(?:jpe?g|png|webp|avif)$/iu.test(image.url);
  const remote = https(image?.url);
  const upload = remote && new URL(remote);
  const listed = upload && ['upload.wikimedia.org', 'thumb.wikimedia.org'].includes(upload.hostname) && !upload.port &&
    /^\/wikipedia\/commons\/.+\.(?:jpe?g|png|webp|avif)$/iu.test(upload.pathname);
  const url = local ? image.url : listed ? remote : undefined;
  const sourceUrl = https(image?.sourceUrl);
  const licenseUrl = https(image?.licenseUrl);
  const author = text(image?.author, 200);
  const license = text(image?.license, 90);
  const alt = text(image?.alt, 250);
  return { summary, summarySourceUrl, ...(url && sourceUrl && author && license && licenseUrl && alt && {
    image: { url, sourceUrl, author, license, licenseUrl, alt },
  }) };
}
