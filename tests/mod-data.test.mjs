import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {readMod} from '../scripts/mod-data/read-mod.mjs';
import {mods,workshopUrl} from '../src/lib/fcs-mods.mjs';
import {typeLabels} from '../src/lib/fcs-types.mjs';
import {tableHtml} from '../src/lib/mod-pages.mjs';
import {originalUtilities} from '../src/lib/utility-routes.mjs';
const read = file => JSON.parse(fs.readFileSync(file, 'utf8'));
const baseIndex = read('public/fcs-viewer/data/index.json'), baseIds = new Set(baseIndex.records.map(row => row[0]));

/** A type 16 .mod file of the given records: [type, name, id, flags, ints, references]. */
function modFile(records) {
  const parts = [];
  const int = n => { const b = Buffer.alloc(4); b.writeInt32LE(n); parts.push(b); };
  const string = s => { const b = Buffer.from(s, 'utf8'); int(b.length); parts.push(b); };
  int(16); int(1); string('author'); string(''); string(''); string(''); int(0); int(records.length);
  for (const [type, name, id, flags, ints, references] of records) {
    int(0); int(type); int(0); string(name); string(id); int(flags);
    int(0); int(0);
    int(Object.keys(ints).length); for (const [key, value] of Object.entries(ints)) { string(key); int(value); }
    int(0); int(0); int(0); int(0);
    int(Object.keys(references).length);
    for (const [list, links] of Object.entries(references)) { string(list); int(links.length); for (const [target, ...values] of links) { string(target); values.forEach(int); } }
    int(0);
  }
  return new Uint8Array(Buffer.concat(parts));
}

test('a .mod file reads into records, a repeated record merged into the first and a removal taking its link out', () => {
  const max = 2147483647;
  const records = readMod(modFile([
    [2, 'Blade', '1-test.mod', 0, {value: 10}, {material: [['a', 1, 0, 0], ['b', 2, 0, 0]]}],
    [2, 'Better blade', '1-test.mod', 2, {value: 20}, {material: [['a', max, max, max], ['c', 3, 0, 0]]}],
    [4, 'Bread', '7-gamedata.base', 0, {value: 5}, {}],
  ]));
  assert.equal(records.size, 2);
  const blade = records.get('1-test.mod');
  assert.equal(blade.type, 'Weapon');
  assert.equal(blade.name, 'Better blade');
  assert.deepEqual(blade.fields, {value: 20});
  assert.deepEqual(blade.references.material.map(([id]) => id), ['b', 'c']);
  assert.equal(records.get('7-gamedata.base').type, 'Item');
});

for (const mod of mods) {
  const folder = 'public/fcs-viewer/mods/' + mod.id + '/', index = read(folder + 'index.json'), page = read('src/data/mods/' + mod.id + '.json');
  const types = Object.fromEntries(index.types.map(type => [type, read(folder + type + '.json')]));
  const ids = new Set(index.records.map(row => row[0]));

  test(mod.name + ': every entry can be opened, and a changed one is a base game entry with the base game’s values beside its own', () => {
    assert.equal(index.mod, mod.id);
    assert.equal(index.records.length, page.records);
    for (const [id, , type, , changed] of index.records) {
      const entry = types[index.types[type]][id];
      assert.ok(entry, id);
      assert.equal(changed === 1, baseIds.has(id), id);
      if (changed) for (const key of Object.keys(entry.fields ?? {})) assert.ok(key in entry.base, id + ' ' + key);
    }
    assert.equal(Object.values(types).reduce((n, records) => n + Object.keys(records).length, 0), index.records.length);
    for (const type of index.types) assert.ok(typeLabels[type], type);
    for (const records of Object.values(types)) for (const entry of Object.values(records)) for (const list of Object.values(entry.from ?? {})) for (const id of list) assert.ok(ids.has(id), id);
  });

  test(mod.name + ': what characters say is left out, and it has no pictures or model files', () => {
    for (const type of ['DialogueLine', 'DialogAction', 'WordSwaps']) assert.ok(!index.types.includes(type));
    assert.ok(index.records.every(row => row[3] === null));
    assert.deepEqual(fs.readdirSync(folder).filter(file => !file.endsWith('.json')), []);
  });

  test(mod.name + ': its page names it a mod, links its Workshop page and lists only entries the viewer has', () => {
    assert.match(workshopUrl(mod), /^https:\/\/steamcommunity\.com\/sharedfiles\/filedetails\/\?id=\d+$/);
    assert.ok(originalUtilities.some(page => page.path === mod.page && page.renderer === 'mod'));
    assert.ok(!fs.existsSync('src/translations/ru/pages' + mod.page + '.json'), 'mod pages are English only');
    for (const [name, rows] of Object.entries(page.tables)) {
      assert.ok(rows.length, name);
      for (const row of rows) assert.ok(ids.has(row[0]), name + ' ' + row[0]);
      const html = tableHtml(mod, page, name, path => path);
      assert.equal((html.match(/<tr data-kind=/g) ?? []).length, rows.length);
      assert.ok(html.includes('/fcs-viewer?mod=' + mod.id + '&amp;id='), name);
    }
  });
}
