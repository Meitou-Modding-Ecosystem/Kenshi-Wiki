// Splits a published build into the wiki and the mods site (docs/mods-site.md). The two share one Astro build, so the mods site's base game data
// and viewer are always the wiki's of the same commit, and each keeps its own copy: neither reads the other's files.
import fs from 'node:fs';
import {join,dirname} from 'node:path';
import {languages} from '../src/lib/languages.mjs';
import {movedToMods} from '../src/lib/sites.mjs';
import {cleanBuildOutputDir,writeAssets,writeRootConfig,writeWorkerConfig,getWorkerBundleDir,readBuildOutput} from '@cloudflare/build-output-utils';

/** What the mods site serves from the build: its pages, the data viewer with every mod's data, and what any page needs to show. */
export const modsSiteFiles = ['mod-list.html', 'mods', 'fcs-viewer.html', 'research-tree.html', 'fcs-viewer', '404.html', '_astro', 'fonts', 'icons', 'images', 'notices', 'favicon.ico',
  'kenshi-logo.png', 'kenshi-wordmark.png', 'search-titles.json'];

/** Whether a built file belongs to the mods site only, and leaves the wiki's package. */
export const modsOnly = file => file === 'mod-list.html' || file.startsWith('mods/') || file.startsWith('fcs-viewer/mods/');

/** Takes the mods site's files out of the wiki's package, and sends their old addresses on the wiki to the mods site. */
export function trimWiki(assetsDir, sites) {
  fs.rmSync(join(assetsDir, 'mod-list.html'), {force: true});
  fs.rmSync(join(assetsDir, 'mods'), {recursive: true, force: true});
  fs.rmSync(join(assetsDir, 'fcs-viewer/mods'), {recursive: true, force: true});
  const redirects = join(assetsDir, '_redirects');
  // Appended: Cloudflare stops applying the external redirects that follow a splat rule (the historical source redirects).
  const before = fs.readFileSync(redirects, 'utf8').replace(/\n*$/, '\n');
  // Wiki pages whose content moved to the mods site go there, in every language.
  const moved = Object.entries(movedToMods).flatMap(([from, to]) => [from, ...languages.map(({code}) => '/' + code + from)].map(path => [path, to]));
  for (const [path] of moved) fs.rmSync(join(assetsDir, path.slice(1) + '.html'), {force: true});
  fs.writeFileSync(redirects, before + '# The mod pages moved to the mods site (docs/mods-site.md).\n/mod-list ' + sites.mods + '/ 301\n'
    + moved.map(([path, to]) => path + ' ' + sites.mods + to + ' 301\n').join('') + '/mods/* ' + sites.mods + '/mods/:splat 301\n');
}

/** The pictures only mods use, left as files once the wiki's data has packed its own (scripts/pack-pictures.mjs). */
export function dropUnpackedPictures(assetsDir) {
  const folder = join(assetsDir, 'fcs-viewer/pictures'), page = fs.readFileSync(join(assetsDir, 'fcs-viewer.html'), 'utf8');
  let dropped = 0;
  for (const name of fs.readdirSync(folder).filter(file => file.endsWith('.webp'))) {
    if (page.includes('/fcs-viewer/pictures/' + name)) continue;
    fs.rmSync(join(folder, name));
    dropped++;
  }
  return dropped;
}

/** Writes the mods site's Cloudflare package into root/.cloudflare/output from the built site in dist, and returns its assets folder. */
export async function packageModsSite(root, dist, sites, compatibilityDate) {
  await cleanBuildOutputDir(root);
  const bundle = getWorkerBundleDir(root);
  fs.mkdirSync(join(bundle, 'worker'), {recursive: true});
  fs.copyFileSync(new URL('../src/worker/mods.mjs', import.meta.url), join(bundle, 'worker/mods.mjs'));
  fs.writeFileSync(join(bundle, 'index.mjs'), "export {default} from './worker/mods.mjs';\n");
  await writeRootConfig(root, undefined, {isPreview: false});
  await writeWorkerConfig({
    root,
    config: {
      name: sites.modsWorker,
      domains: sites.modsDomains, workersDev: !sites.modsDomains.length, previewUrls: false,
      env: {ASSETS: {type: 'assets'}, WIKI_ORIGIN: {type: 'text', value: sites.wiki}},
      compatibilityDate,
      assets: {htmlHandling: 'drop-trailing-slash', notFoundHandling: 'none'},
    },
    manifest: {type: 'complete', mainModule: 'index.mjs', modules: {'index.mjs': {type: 'esm'}, 'worker/mods.mjs': {type: 'esm'}}},
  });

  const source = join(root, 'site');
  fs.rmSync(source, {recursive: true, force: true});
  for (const name of modsSiteFiles) if (fs.existsSync(join(dist, name))) fs.cpSync(join(dist, name), join(source, name), {recursive: true});
  fs.renameSync(join(source, 'mod-list.html'), join(source, 'index.html'));
  // The mods site's home is the list of mods, so the wiki's own home stays a link to the wiki. Its viewer has every mod's data, so it sends no
  // mod's entries elsewhere (the wiki's viewer sends them here).
  for (const file of fs.readdirSync(source, {recursive: true}).filter(file => file.endsWith('.html'))) {
    const path = join(source, file);
    fs.writeFileSync(path, fs.readFileSync(path, 'utf8').replaceAll('href="/"', 'href="' + sites.wiki + '/"').replace(/data-mods-site="[^"]*"/g, 'data-mods-site=""'));
  }
  fs.writeFileSync(join(source, '_redirects'), '/mod-list / 301\n');
  fs.writeFileSync(join(source, 'robots.txt'), 'User-agent: *\nAllow: /\n\nSitemap: ' + sites.mods + '/sitemap.xml\n');
  fs.writeFileSync(join(source, 'sitemap.xml'), sitemap(source, sites.mods));
  await writeAssets({root, sourceDirectory: source});
  fs.rmSync(source, {recursive: true, force: true});
  return (await readBuildOutput(root)).workers.default.assetsDir;
}

/** The mods site's own pages, for search engines: the index and each mod's page. */
function sitemap(source, origin) {
  const pages = ['/', ...fs.readdirSync(join(source, 'mods')).filter(file => file.endsWith('.html')).sort().map(file => '/mods/' + file.slice(0, -5))];
  return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
    + pages.map(page => '<url><loc>' + origin + page + '</loc></url>\n').join('') + '</urlset>\n';
}
