import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {readMod} from '../scripts/mod-data/read-mod.mjs';
import {sharedEntries,differences} from '../scripts/mod-data/link-mods.mjs';
import {townPositions,mergedReferences,foundAt,near} from '../scripts/mod-data/places.mjs';
import {mods,codeMods,getUrl,modsByName} from '../src/lib/fcs-mods.mjs';
import {typeLabels} from '../src/lib/fcs-types.mjs';
import {tableHtml,countsHtml} from '../src/lib/mod-pages.mjs';
import {originalUtilities} from '../src/lib/utility-routes.mjs';
/** Where a mod's page sends players: its Workshop item, or a GitHub repository's releases. */
const source = /^https:\/\/(steamcommunity\.com\/sharedfiles\/filedetails\/\?id=\d+|github\.com\/[\w.-]+\/[\w.-]+\/releases)$/;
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

test('a town is placed by the last level that lists it, and an override lies where the town it stands for lies', () => {
  const level = instances => new Map([['0-townlist', {instances}]]);
  const levels = [level([{id: 'a', target: 'town', position: [0, 5, 0]}, {id: 'b', target: 'gone', position: [9, 0, 9]}]),
    level([{id: 'a', target: 'town', position: [10000, 5, -20000]}, {id: 'b', target: '', position: [0, 0, 0]}])];
  const positions = townPositions(levels, id => id === 'town' ? {'override town': [['town (override)', 0, 0, 0]]} : {});
  assert.deepEqual(positions.get('town'), {xz: [10000, -20000], town: 'town'});
  assert.deepEqual(positions.get('town (override)'), {xz: [10000, -20000], town: 'town'});
  assert.ok(!positions.has('gone'));
});

test('a mod’s removal takes a base game link out of the merged references', () => {
  assert.deepEqual(mergedReferences({residents: [['a', 1, 0, 0], ['b', 1, 0, 0]]}, {residents: [['a', 2147483647, 2147483647, 2147483647], ['c', 1, 0, 0]]}),
    {residents: [['b', 1, 0, 0], ['c', 1, 0, 0]]});
});

test('a character is found where its squad lives, an item where a squad sells it, both under the placed town of an override', () => {
  const refs = {
    town: {residents: [['guards', 1, 0, 0]]}, 'town (override)': {'bar squads': [['traders', 1, 0, 0]]},
    guards: {leader: [['boss', 0, 0, 0]], 'special items': [['key', 0, 0, 0]]}, traders: {vendors: [['stock', 0, 0, 0]]}, stock: {weapons: [['sword', 0, 0, 0]]},
  };
  const positions = new Map([['town', {xz: [0, 0], town: 'town'}], ['town (override)', {xz: [0, 0], town: 'town'}]]);
  const found = foundAt(Object.keys(refs), id => refs[id] ?? {}, positions, ['boss', 'key', 'sword', 'nobody']);
  assert.deepEqual(found.get('boss'), [['town', 'guards', 'member']]);
  assert.deepEqual(found.get('key'), [['town', 'guards', 'carried']]);
  assert.deepEqual(found.get('sword'), [['town', 'traders', 'sold']]);
  assert.ok(!found.has('nobody'));
});

test('a place is told from the nearest landmark, north being -Z', () => {
  const landmarks = new Map([['hub', [0, 0]], ['far', [100000, 100000]]]);
  assert.deepEqual(near([0, -41000], landmarks), ['hub', 4.1, 'north']);
  assert.deepEqual(near([-20000, 20000], landmarks), ['hub', 2.8, 'south-west']);
  assert.deepEqual(near([500, 0], landmarks), ['hub']);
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
      // A mod built on others also changes their entries, which the base game doesn't have.
      if (changed !== 1 || !mod.under) assert.equal(changed === 1, baseIds.has(id), id);
      if (changed) for (const key of Object.keys(entry.fields ?? {})) assert.ok(key in entry.base, id + ' ' + key);
    }
    assert.equal(Object.values(types).reduce((n, records) => n + Object.keys(records).length, 0), index.records.length);
    for (const type of index.types) assert.ok(typeLabels[type], type);
    for (const records of Object.values(types)) for (const entry of Object.values(records)) for (const list of Object.values(entry.from ?? {})) for (const id of list) assert.ok(ids.has(id), id);
  });

  test(mod.name + ': every town an entry is found at is placed, and its squad is an entry', () => {
    for (const records of Object.values(types)) for (const [id, entry] of Object.entries(records)) for (const [town, squad, how] of entry.found ?? []) {
      assert.ok(town in index.places, id + ' ' + town);
      // A squad or town of a mod it is built on is named in the index instead.
      for (const target of [town, squad]) assert.ok(ids.has(target) || baseIds.has(target) || index.names?.[target], id + ' ' + target);
      assert.ok(['member', 'sold', 'carried', 'squad'].includes(how));
    }
    // Most of the mod's own characters and squads live somewhere; the rest arrive with world events and campaigns (its `found` setting, fcs-mods.mjs).
    const own = ['Character', 'SquadTemplate'].flatMap(type => Object.values(types[type] ?? {})).filter(entry => !entry.base);
    const least = mod.found ?? 0.5;
    assert.ok(least > 0 && least <= 1, 'found is a share');
    assert.ok(own.filter(entry => entry.found).length >= own.length * least, own.filter(entry => entry.found).length + ' of ' + own.length + ', below ' + least);
    for (const place of Object.values(index.places)) if (place) assert.ok(baseIds.has(place[0]), place[0]);
  });

  test(mod.name + ': each placed town’s position on the world map agrees with the distance and direction its page gives', () => {
    assert.ok(index.at, 'index.json has positions');
    // Positions are rounded to a world unit, so a distance may round the other way at a tenth of a kilometre's edge. A landmark's position is
    // the one it has with the mod, which can move a base game town.
    for (const [town, xz] of Object.entries(index.at)) {
      const told = index.places[town];
      if (!told) continue;
      assert.ok(index.at[told[0]], town + ': its landmark ' + told[0] + ' has a position');
      if (told.length > 1) assert.ok(Math.abs(Math.hypot(xz[0] - index.at[told[0]][0], xz[1] - index.at[told[0]][1]) / 10000 - told[1]) <= 0.051, town);
    }
    // A town whose position could not be read again from its level files keeps only its written place: at most 1 in 200.
    const placed = Object.keys(index.at).length, told = Object.keys(index.places).length;
    assert.ok(placed >= told * 0.995, placed + ' of ' + told + ' places on the map');
    for (const [id, xz] of Object.entries(page.at ?? {})) assert.deepEqual(xz, index.at[id], id);
    for (const row of page.tables.settlements) if (index.at[row[0]]) assert.ok(page.at?.[row[0]], row[0] + ' ' + row[1]);
  });

  test(mod.name + ': what characters say is left out, every picture it names is in the pictures folder, and it has no model files', () => {
    for (const type of ['DialogueLine', 'DialogAction', 'WordSwaps']) assert.ok(!index.types.includes(type));
    const exists = name => fs.existsSync('public/fcs-viewer/pictures/' + name + '.webp');
    for (const row of index.records) if (row[3]) assert.ok(exists(row[3]), row[0] + ' ' + row[3]);
    for (const records of Object.values(types)) for (const [id, entry] of Object.entries(records)) for (const [, name] of entry.pictures ?? []) assert.ok(exists(name), id + ' ' + name);
    assert.deepEqual(fs.readdirSync(folder).filter(file => !file.endsWith('.json')), []);
  });

  test(mod.name + ': every weapon of its own with a blade model is shown out of its sheath, in the finish the caption names', () => {
    for (const [id, entry] of Object.entries(types.Weapon ?? {})) {
      if (entry.base || !entry.paths?.['bare sword']) continue;
      assert.ok(entry.pictures?.length, id + ' has no picture');
      assert.match(entry.pictures[0][0], /^Shown with .+'s finish$|: /, id + ' is first shown as ' + entry.pictures[0][0]);
      assert.equal(index.records.find(row => row[0] === id)[3], entry.pictures[0][1], id + ' is listed with another picture');
    }
  });

  test(mod.name + ': its page names it a mod, links its Workshop or GitHub page and lists only entries the viewer has', () => {
    assert.match(getUrl(mod), source);
    assert.ok(originalUtilities.some(page => page.path === mod.page && page.renderer === 'mod'));
    assert.ok(!fs.existsSync('src/translations/ru/pages' + mod.page + '.json'), 'mod pages are English only');
    assert.doesNotThrow(() => countsHtml(page), 'every type is in an overview group');
    // The page shows exactly the tables that have rows.
    const markdown = fs.readFileSync('src/content/site' + mod.page + '.md', 'utf8');
    const shown = [...markdown.matchAll(/data-mod-table="([a-z]+)"/g)].map(m => m[1]);
    assert.deepEqual(shown.sort(), Object.keys(page.tables).filter(name => page.tables[name].length).sort());
    assert.ok([...markdown.matchAll(/data-mod="([^"]+)"/g)].every(m => m[1] === mod.id));
    // A set of mods has a section for each of its files, and only for those.
    const files = [mod.file].flat().map(file => file.replace(/\.mod$/, ''));
    const sections = [...markdown.matchAll(/data-mod-part="([^"]+)"/g)].map(m => m[1].replaceAll('&#39;', "'"));
    assert.deepEqual(sections.sort(), files.length > 1 ? [...files].sort() : []);
    for (const [file, rows] of Object.entries(page.parts ?? {})) {
      assert.ok(files.includes(file), file);
      for (const row of rows) assert.ok(ids.has(row[0]), file + ' ' + row[0]);
    }
    for (const [name, rows] of Object.entries(page.tables)) {
      for (const row of rows) assert.ok(ids.has(row[0]), name + ' ' + row[0]);
      const html = tableHtml(mod, page, name, path => path);
      assert.equal((html.match(/<tr data-kind=/g) ?? []).length, rows.length);
      if (rows.length) assert.ok(html.includes('/fcs-viewer?mod=' + mod.id + '&amp;id='), name);
    }
  });

  test(mod.name + ': it has a digest of what it changes, five paragraphs at most, with no headings', () => {
    const file = 'src/data/mod-digests/' + mod.id + '.md';
    assert.ok(fs.existsSync(file), file + ' is missing: write what the mod changes in the game (docs/fcs-viewer.md "Mods")');
    const paragraphs = fs.readFileSync(file, 'utf8').trim().split(/\n\s*\n/);
    assert.ok(paragraphs.length >= 1 && paragraphs.length <= 5, file + ' has ' + paragraphs.length + ' paragraphs');
    for (const paragraph of paragraphs) assert.doesNotMatch(paragraph, /^(#|---|[-*] |\d+\. )/m, file + ': plain paragraphs only');
  });
}

test('every digest belongs to a mod with viewer data', () => {
  const ids = new Set(mods.map(mod => mod.id));
  for (const file of fs.readdirSync('src/data/mod-digests')) assert.ok(ids.has(file.replace(/\.md$/, '')), file);
});

for (const mod of codeMods) test(mod.name + ': a code mod has a page that names it a mod and links its Workshop page, and no viewer data', () => {
  assert.match(getUrl(mod), source);
  assert.ok(originalUtilities.some(page => page.path === mod.page && page.renderer === 'mod'));
  assert.ok(fs.existsSync('src/content/site' + mod.page + '.md'));
  assert.ok(!fs.existsSync('public/fcs-viewer/mods/' + mod.id));
  assert.ok(!mods.some(other => other.id === mod.id));
});

test('two copies of an entry differ by their values, link lists and models, and nothing else', () => {
  const a = {files: ['a.mod'], fields: {'weight kg': 7, name: 'Axe'}, references: {material: [['x', 1, 0, 0]]}, paths: {mesh: 'a.mesh'}};
  assert.deepEqual(differences(a, structuredClone({...a, files: ['b.mod']})), []);
  assert.deepEqual(differences(a, {...a, fields: {'weight kg': 4, name: 'Axe'}, references: {}, paths: {mesh: 'b.mesh'}}), ['weight kg', 'material', 'model']);
});

test('every mod’s list of the entries other mods share with it is current, and goes both ways', () => {
  const shared = sharedEntries();
  for (const mod of mods) assert.deepEqual(JSON.parse(fs.readFileSync('public/fcs-viewer/mods/' + mod.id + '/also.json', 'utf8')), shared[mod.id], mod.id + ': run node scripts/mod-data/link-mods.mjs');
  for (const [mod, entries] of Object.entries(shared)) for (const [id, others] of Object.entries(entries)) for (const [other, count] of others) {
    const back = shared[other][id]?.find(([m]) => m === mod);
    assert.ok(back && back[1] === count, mod + ' ' + id + ' ' + other);
  }
});

test('every race a mod makes has a picture, animal colours too', () => {
  // Races that cannot be drawn: Genesis's Lost Whistler and Skimmer Nymph name models in their author's own folder (mods/Genesis/...), which a
  // Workshop install does not have, and its "RACE" is an unused placeholder whose head draws black.
  const undrawable = new Set(['4999120-Whistler.mod', '1535375-Aminals.mod', '35989803-Genesis.mod']);
  for (const mod of mods) {
    const index = read('public/fcs-viewer/mods/' + mod.id + '/index.json');
    const missing = index.records.filter(row => index.types[row[2]] === 'Race' && !row[4] && !row[1]?.startsWith('_') && !row[3] && !undrawable.has(row[0]));
    assert.deepEqual(missing.map(row => row[0] + ' ' + row[1]), [], mod.id);
  }
});

test('the mod pickers list every mod with viewer data A to Z, the base game first', () => {
  assert.deepEqual(modsByName.map(mod => mod.id).sort(), mods.map(mod => mod.id).sort());
  for (let k = 1; k < modsByName.length; k++)
    assert.ok(modsByName[k - 1].name.localeCompare(modsByName[k].name, 'en', {sensitivity: 'base'}) <= 0, modsByName[k - 1].name + ' before ' + modsByName[k].name);

  const viewer = fs.readFileSync('src/components/FcsViewer.astro', 'utf8');
  assert.match(viewer, /<select id="fcs-mod" name="mod"><option value="">the base game<\/option>\{modsByName\.map\(/);
  assert.match(fs.readFileSync('src/components/ResearchTree.astro', 'utf8'), /\{modsByName\.map\(/);
});
