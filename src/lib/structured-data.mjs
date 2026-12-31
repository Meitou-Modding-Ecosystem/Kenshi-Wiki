// Search engines' structured data (schema.org JSON-LD) for the pages that describe something more than an article.
import {modListPath, modsOrigin, wikiOrigin} from './sites.mjs';

/** MeitouClient as a free game application, on the page that starts players with it. */
const meitou = {
  '@context': 'https://schema.org', '@type': 'SoftwareApplication', name: 'MeitouClient', alternateName: 'Meitou',
  applicationCategory: 'GameApplication', operatingSystem: 'Windows, Linux, macOS', license: 'https://www.gnu.org/licenses/gpl-3.0.html',
  description: 'A free, open-source engine that runs the Kenshi you already own, with faster loading, modern graphics, built-in fixes and co-op multiplayer.',
  downloadUrl: 'https://github.com/VlcekM/MeitouClient/releases/latest', offers: {'@type': 'Offer', price: '0', priceCurrency: 'USD'},
  url: wikiOrigin + '/meitou',
};

/** The list of mods as a collection page of the mods site. */
const modList = {
  '@context': 'https://schema.org', '@type': 'CollectionPage', name: 'Kenshi mods', url: modsOrigin + '/',
  about: {'@type': 'VideoGame', name: 'Kenshi'}, isPartOf: {'@type': 'WebSite', name: 'Kenshi Wiki', url: wikiOrigin + '/'},
};

const byPath = {'/meitou': meitou, [modListPath]: modList};

/** A page's structured data, or undefined. */
export const structuredData = path => byPath[path];
