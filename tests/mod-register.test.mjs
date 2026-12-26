import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {registerEntry,registerPage,checkSpec,modLine} from '../scripts/mod-data/register.mjs';

/** A copy of the files register.mjs changes, in a temporary folder. */
function copyRoot() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'wiki-register-'));
  for (const file of ['src/lib/fcs-mods.mjs', 'src/lib/mod-pages.mjs', 'src/lib/utility-routes.mjs', 'src/content.config.ts', 'src/content/site/fcs-viewer.md']) {
    fs.mkdirSync(path.dirname(path.join(root, file)), {recursive: true});
    fs.copyFileSync(file, path.join(root, file));
  }
  for (const folder of ['src/pages/mods', 'src/content/site/mods', 'src/data/mods']) fs.mkdirSync(path.join(root, folder), {recursive: true});
  return root;
}
const spec = {id: 'tmod', name: "Tester's Mod", short: 'TM', author: 'Someone', file: "Tester's Mod.mod", workshop: '1234567890', updated: '2026-12-26', slug: 'testers-mod'};

test('a new data mod is listed, routed, linked on the viewer page and given a draft page from its data', async () => {
  const root = copyRoot();
  try {
    const changed = registerEntry(spec, root);
    assert.ok(changed.includes('src/pages/mods/testers-mod.astro'));
    const {mods, modById} = await import(pathToFileURL(path.join(root, 'src/lib/fcs-mods.mjs')).href);
    assert.equal(modById('tmod').file, "Tester's Mod.mod");
    assert.equal(mods.at(-1).page, '/mods/testers-mod');
    const viewer = fs.readFileSync(path.join(root, 'src/content/site/fcs-viewer.md'), 'utf8');
    const linked = [...viewer.matchAll(/\/fcs-viewer\?mod=([\w-]+)/g)].map(m => m[1]);
    assert.deepEqual([...new Set(linked)].sort(), mods.map(mod => mod.id).sort());
    assert.match(fs.readFileSync(path.join(root, 'src/lib/utility-routes.mjs'), 'utf8'), /\{id:'mod-testers-mod',path:'\/mods\/testers-mod',title:"Tester's Mod \(mod\)",provenance:'original',renderer:'mod'\}/);
    assert.match(fs.readFileSync(path.join(root, 'src/content.config.ts'), 'utf8'), /'mod-testers-mod'/);
    assert.throws(() => registerEntry(spec, root), /already listed/);

    const data = {records: 12, all: 20, counts: {}, merged: [['Other.mod', 3]], tables: {characters: [['1-x', 'A', 0]], weapons: [], armour: [['2-x', 'B', 1]]}};
    fs.writeFileSync(path.join(root, 'src/data/mods/tmod.json'), JSON.stringify(data));
    await registerPage('tmod', root);
    const page = fs.readFileSync(path.join(root, 'src/content/site/mods/testers-mod.md'), 'utf8');
    assert.match(page, /^---\npageId: mod-testers-mod\ntitle: "Tester's Mod \(mod\)"\n/);
    assert.deepEqual([...page.matchAll(/data-mod-table="([a-z]+)"/g)].map(m => m[1]), ['characters', 'armour']);
    assert.match(page, /data-mod-merged/);
    assert.match(page, /20 entries, version of 26 December 2026/);
    assert.match(fs.readFileSync(path.join(root, 'src/lib/mod-pages.mjs'), 'utf8'), /import tmod from '\.\.\/data\/mods\/tmod\.json' with \{type: 'json'\};[\s\S]*const data = \{[^}]*, tmod\};/);
    await assert.rejects(registerPage('tmod', root), /already/);
  } finally { fs.rmSync(root, {recursive: true, force: true}); }
});

test('a code mod gets a page and no viewer link, and a bad spec changes nothing', () => {
  const root = copyRoot();
  try {
    const before = fs.readFileSync(path.join(root, 'src/lib/fcs-mods.mjs'), 'utf8');
    assert.throws(() => registerEntry({...spec, slug: 'Bad Slug'}, root), /slug/);
    assert.throws(() => registerEntry({...spec, id: 'uwe'}, root), /already listed/);
    assert.equal(fs.readFileSync(path.join(root, 'src/lib/fcs-mods.mjs'), 'utf8'), before);
    registerEntry({...spec, code: true, file: undefined}, root);
    const mods = fs.readFileSync(path.join(root, 'src/lib/fcs-mods.mjs'), 'utf8');
    assert.ok(mods.indexOf("id: 'tmod'") > mods.indexOf('export const codeMods'));
    assert.doesNotMatch(fs.readFileSync(path.join(root, 'src/content/site/fcs-viewer.md'), 'utf8'), /mod=tmod/);
    assert.match(fs.readFileSync(path.join(root, 'src/content/site/mods/testers-mod.md'), 'utf8'), /code mod for Kenshi by Someone/);
  } finally { fs.rmSync(root, {recursive: true, force: true}); }
});

test('a spec line quotes names with apostrophes and leaves out empty lists', () => {
  assert.equal(modLine(checkSpec({...spec, under: []})), "  {id: 'tmod', name: 'Tester\\'s Mod', short: 'TM', author: 'Someone', file: 'Tester\\'s Mod.mod', workshop: '1234567890', updated: '2026-12-26', page: '/mods/testers-mod'},\n");
});

test('a name or author with HTML or a line break is refused, as it would go into the page as written', async () => {
  const {checkSpec} = await import('../scripts/mod-data/register.mjs');
  const spec = {id: 'tmod', name: 'Tester', author: 'Someone', workshop: '1', updated: '2026-01-01', slug: 'tester', file: 'T.mod'};
  assert.equal(checkSpec({...spec, name: '[RE_Kenshi] Tester & Co'}).name, '[RE_Kenshi] Tester & Co');
  for (const bad of [{name: '<img src=x onerror=alert(1)>'}, {author: 'A\nB'}, {short: 'x>'}]) assert.throws(() => checkSpec({...spec, ...bad}), /plainly/);
});
