// The mods site's half of a release (docs/mods-site.md): its package audit, deployment and live checks. The wiki's are in this folder's other files.
import fs from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {load} from 'cheerio';
import {readBuildOutput} from '@cloudflare/build-output-utils';
import {sitesOf,modsOrigin} from '../../src/lib/sites.mjs';
import {mods,codeMods} from '../../src/lib/fcs-mods.mjs';
import {modsOnly} from '../mods-site.mjs';

/** The mods site's package folder: its own root beside the wiki's .cloudflare/output. */
export const modsRoot = '.mods-site';

/** Checks the mods site's package and that the wiki's keeps none of its files. */
export async function auditModsPackage(target, wikiRoot = process.cwd()) {
  const sites = sitesOf(target);
  assert.ok(sites, 'Only a published build has a mods site');
  const {config, assetsDir: root} = (await readBuildOutput(modsRoot)).workers.default;
  assert.equal(config.name, sites.modsWorker);
  assert.equal(config.env.WIKI_ORIGIN.value, sites.wiki);
  assert.equal(config.assets.notFoundHandling, 'none', 'The worker sends other addresses to the wiki');

  const headers = fs.existsSync(join(root, '_headers')) ? fs.readFileSync(join(root, '_headers'), 'utf8') : '';
  assert.equal(/X-Robots-Tag:\s*noindex/i.test(headers), target === 'staging', 'Indexing policy does not match target');
  for (const mod of [...mods, ...codeMods]) {
    const $ = load(fs.readFileSync(join(root, mod.page.slice(1) + '.html'), 'utf8'));
    assert.equal($('link[rel=canonical]').attr('href'), modsOrigin + mod.page, mod.page);
  }
  assert.equal(load(fs.readFileSync(join(root, 'index.html'), 'utf8'))('link[rel=canonical]').attr('href'), modsOrigin + '/');
  for (const mod of mods) assert.ok(fs.existsSync(join(root, 'fcs-viewer/mods', mod.id, 'index.json')), 'viewer data of ' + mod.id);
  assert.ok(fs.existsSync(join(root, 'fcs-viewer/data/index.json')), 'the base game data the mods are compared with');

  const wiki = (await readBuildOutput(wikiRoot)).workers.default.assetsDir;
  const left = fs.readdirSync(wiki, {recursive: true}).map(file => file.replaceAll('\\', '/')).filter(modsOnly);
  assert.deepEqual(left, [], 'The wiki keeps no mods site files');
  assert.match(fs.readFileSync(join(wiki, '_redirects'), 'utf8'), new RegExp('^/mods/\\* ' + sites.mods + '/mods/:splat 301$', 'm'));
  return {worker: config.name, pages: mods.length + codeMods.length + 1};
}

/** Where a mods site deployment answers. */
export function modsUrl(target, output) {
  const sites = sitesOf(target);
  if (sites.modsDomains.length) return sites.mods;
  const url = output.match(new RegExp('https://' + sites.modsWorker + '\\.[a-z0-9-]+\\.workers\\.dev'))?.[0];
  if (!url) throw Error('Cloudflare did not report a workers.dev address for ' + sites.modsWorker);
  return url;
}

/** One pass of the live checks: the mods site serves its pages and data, and the wiki and the mods site send readers to each other. */
export async function checkModsLive(url, wikiUrl, target) {
  const get = (base, path) => fetch(base + path, {redirect: 'manual', headers: {'cache-control': 'no-cache'}, signal: AbortSignal.timeout(15000)});
  const index = await get(url, '/');
  assert.equal(index.status, 200, 'Mods index');
  assert.equal((index.headers.get('x-robots-tag') ?? '').includes('noindex'), target === 'staging', 'Search engine visibility');
  assert.equal((await get(url, mods[0].page)).status, 200, 'A mod page');
  assert.equal((await get(url, '/fcs-viewer/mods/' + mods[0].id + '/index.json')).status, 200, 'A mod\'s viewer data');
  const article = await get(url, '/catun');
  assert.equal(article.status, 301, 'A wiki address on the mods site');
  assert.equal(article.headers.get('location'), sitesOf(target).wiki + '/catun');
  const old = await get(wikiUrl, mods[0].page);
  assert.equal(old.status, 301, 'A mod page\'s address on the wiki');
  assert.equal(old.headers.get('location'), sitesOf(target).mods + mods[0].page);
}
