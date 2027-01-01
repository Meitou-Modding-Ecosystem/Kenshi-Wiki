// The wiki and its mods site (mods.kenshiwiki.com), built together and published as two Workers (docs/mods-site.md).

/** The live wiki. */
export const wikiOrigin = 'https://kenshiwiki.com';

/** The live mods site. */
export const modsOrigin = 'https://mods.kenshiwiki.com';

/** The list of mods, built at this path and served as the mods site's home page. The wiki's own /mods is an article about mods in general. */
export const modListPath = '/mod-list';

/** Whether a page belongs to the mods site: the mod pages and their list. The data viewer is on both. */
export const isModsPath = path => path === modListPath || path.startsWith('/mods/');

/** Wiki pages whose content moved to the mods site, and where it is there. A local build keeps the page, which the conversion checks read; the
 * wiki's package sends it, and its translations, to the mods site, and the sitemaps leave it out. */
export const movedToMods = {'/modding/meitou': '/'};

/** Whether an English path moved to the mods site. */
export const isMovedPath = path => Object.hasOwn(movedToMods, path);

/** A page's own address: a mods site page's on the mods site, any other on the wiki. */
export const canonicalUrl = path => isModsPath(path) ? modsOrigin + (path === modListPath ? '/' : path) : wikiOrigin + path;

/** Where a release target's mods site and wiki answer. A local build serves both from one origin, so it has none. */
const published = {
  production: {wiki: wikiOrigin, mods: modsOrigin, modsWorker: 'kenshi-wiki-mods', modsDomains: ['mods.kenshiwiki.com']},
  staging: {wiki: 'https://kenshi-wiki-beta.kenshiwiki.workers.dev', mods: 'https://kenshi-wiki-mods-beta.kenshiwiki.workers.dev', modsWorker: 'kenshi-wiki-mods-beta', modsDomains: []},
};

/** The addresses of a release target (WIKI_RELEASE_TARGET): null for a local build, which keeps everything on one site. */
export const sitesOf = target => published[target] ?? null;
