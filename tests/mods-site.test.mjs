import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import {join} from 'node:path';
import {readBuildOutput} from '@cloudflare/build-output-utils';
import {isModsPath,canonicalUrl,sitesOf,modListPath} from '../src/lib/sites.mjs';
import {trimWiki,dropUnpackedPictures,packageModsSite,modsOnly} from '../scripts/mods-site.mjs';
import {mods,codeMods} from '../src/lib/fcs-mods.mjs';
import {originalUtilities} from '../src/lib/utility-routes.mjs';

const write = (root, file, text = '') => { fs.mkdirSync(join(root, file, '..'), {recursive: true}); fs.writeFileSync(join(root, file), text); };
const temp = () => fs.mkdtempSync(join(os.tmpdir(), 'mods-site-'));

test('mod pages and the list of mods belong to the mods site, and the wiki keeps its own /mods article and the viewer', () => {
  for (const mod of [...mods, ...codeMods]) assert.ok(isModsPath(mod.page), mod.page);
  assert.ok(isModsPath(modListPath));
  for (const path of ['/mods', '/fcs-viewer', '/catun', '/modding']) assert.ok(!isModsPath(path), path);
  assert.equal(canonicalUrl(modListPath), 'https://mods.kenshiwiki.com/');
  assert.equal(canonicalUrl('/mods/kenshi-kaizo'), 'https://mods.kenshiwiki.com/mods/kenshi-kaizo');
  assert.equal(canonicalUrl('/catun'), 'https://kenshiwiki.com/catun');
  assert.ok(originalUtilities.some(page => page.path === modListPath));
  assert.equal(sitesOf('local'), null, 'a local build keeps one site');
});

test('a published wiki leaves out the mods site\'s files and pictures and sends their addresses there', () => {
  const root = temp(), sites = sitesOf('production');
  write(root, '_redirects', '/old /new 301\n');
  write(root, 'mod-list.html');
  write(root, 'mods/kenshi-kaizo.html');
  write(root, 'modding/meitou.html');
  write(root, 'ja/modding/meitou.html');
  write(root, 'modding/meitou/code-mod-hooks.html');
  write(root, 'fcs-viewer/mods/kaizo/index.json', '{}');
  write(root, 'fcs-viewer/data/index.json', '{}');
  write(root, 'fcs-viewer.html', '<img src="/fcs-viewer/pictures/page.webp">');
  write(root, 'fcs-viewer/pictures/page.webp');
  write(root, 'fcs-viewer/pictures/modonly.webp');
  write(root, 'fcs-viewer/pictures/abc.pack');
  trimWiki(root, sites);
  assert.equal(dropUnpackedPictures(root), 1);
  const left = fs.readdirSync(root, {recursive: true}).map(file => file.replaceAll('\\', '/'));
  assert.deepEqual(left.filter(modsOnly), []);
  for (const kept of ['fcs-viewer/data/index.json', 'fcs-viewer/pictures/page.webp', 'fcs-viewer/pictures/abc.pack']) assert.ok(left.includes(kept), kept);
  const redirects = fs.readFileSync(join(root, '_redirects'), 'utf8');
  assert.match(redirects, /^\/mods\/\* https:\/\/mods\.kenshiwiki\.com\/mods\/:splat 301$/m);
  assert.match(redirects, /^\/mod-list https:\/\/mods\.kenshiwiki\.com\/ 301$/m);
  assert.match(redirects, /^\/old \/new 301$/m, 'the wiki\'s own redirects stay');
  // The community mods page moved to the mods site's home, in every language; the guides under it stay.
  assert.match(redirects, /^\/modding\/meitou https:\/\/mods\.kenshiwiki\.com\/ 301$/m);
  assert.match(redirects, /^\/ja\/modding\/meitou https:\/\/mods\.kenshiwiki\.com\/ 301$/m);
  assert.ok(redirects.indexOf('/modding/meitou ') < redirects.indexOf('/mods/*'), 'before the splat rule');
  assert.ok(!left.includes('modding/meitou.html') && !left.includes('ja/modding/meitou.html'));
  assert.ok(left.includes('modding/meitou/code-mod-hooks.html'));
  // A splat rule stops Cloudflare applying the external redirects after it, so the mods site's come last.
  assert.ok(redirects.indexOf('/old /new') < redirects.indexOf('/mods/*'), 'the mods site\'s redirects come after the wiki\'s');
});

test('the mods site package holds its pages and the viewer with the base game data, and sends other addresses to the wiki', async () => {
  const dist = temp(), root = temp(), sites = sitesOf('staging');
  write(dist, 'mod-list.html', '<a href="/">Kenshi Wiki</a>');
  write(dist, 'mods/kenshi-kaizo.html', '<a href="/">Kenshi Wiki</a><a href="/catun">Catun</a>');
  write(dist, 'fcs-viewer.html');
  write(dist, 'fcs-viewer/data/index.json', '{}');
  write(dist, 'fcs-viewer/mods/kaizo/index.json', '{}');
  write(dist, 'catun.html');
  write(dist, '_astro/site.css');
  const assets = await packageModsSite(root, dist, sites, '2026-11-07');
  const files = fs.readdirSync(assets, {recursive: true}).map(file => file.replaceAll('\\', '/'));
  for (const file of ['index.html', 'mods/kenshi-kaizo.html', 'fcs-viewer.html', 'fcs-viewer/data/index.json', 'fcs-viewer/mods/kaizo/index.json', '_astro/site.css', 'sitemap.xml'])
    assert.ok(files.includes(file), file);
  assert.ok(!files.includes('catun.html'), 'wiki articles stay on the wiki');
  assert.ok(!files.includes('mod-list.html'));
  const page = fs.readFileSync(join(assets, 'mods/kenshi-kaizo.html'), 'utf8');
  assert.ok(page.includes('href="' + sites.wiki + '/"'), 'the wiki\'s home link leads to the wiki');
  assert.ok(page.includes('href="/catun"'), 'other links stay paths, which the worker sends to the wiki');
  assert.match(fs.readFileSync(join(assets, 'sitemap.xml'), 'utf8'), new RegExp('<loc>' + sites.mods + '/mods/kenshi-kaizo</loc>'));
  const {config} = (await readBuildOutput(root)).workers.default;
  assert.equal(config.name, sites.modsWorker);
  assert.equal(config.env.WIKI_ORIGIN.value, sites.wiki);
});

test('the mods site worker serves its files and sends any other address to the wiki', async () => {
  const {default: worker} = await import('../src/worker/mods.mjs');
  const env = {WIKI_ORIGIN: 'https://kenshiwiki.com', ASSETS: {fetch: async request => new Response(null, {status: new URL(request.url).pathname === '/mods/kenshi-kaizo' ? 200 : 404})}};
  assert.equal((await worker.fetch(new Request('https://mods.kenshiwiki.com/mods/kenshi-kaizo'), env)).status, 200);
  const away = await worker.fetch(new Request('https://mods.kenshiwiki.com/catun?x=1'), env);
  assert.equal(away.status, 301);
  assert.equal(away.headers.get('location'), 'https://kenshiwiki.com/catun?x=1');
});

test('the mods site sends other paths to the wiki, but answers a missing mod page with its own 404', async () => {
  const {default: worker} = await import('../src/worker/mods.mjs');
  const env = {WIKI_ORIGIN: 'https://kenshiwiki.com', ASSETS: {fetch: async request => new URL(request.url).pathname === '/404' ? new Response('not here', {status: 200}) : new Response(null, {status: 404})}};
  const away = await worker.fetch(new Request('https://mods.kenshiwiki.com/catun?x=1'), env);
  assert.equal(away.status, 301);
  assert.equal(away.headers.get('location'), 'https://kenshiwiki.com/catun?x=1');
  for (const path of ['/mods/no-such-mod', '/fcs-viewer/mods/none/index.json']) {
    const missing = await worker.fetch(new Request('https://mods.kenshiwiki.com' + path), env);
    assert.equal(missing.status, 404, path);
    assert.equal(await missing.text(), 'not here');
  }
});
