import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {packPictures} from '../scripts/pack-pictures.mjs';
import {modPictureFiles,weaponCaption,ordered} from '../scripts/fcs-export/picture-files.mjs';
import {search,articleFor,colour} from '../src/lib/fcs-search.mjs';
import {placeInPack,readPack,writePack} from '../src/lib/fcs-packs.mjs';
import {typeLabels} from '../src/lib/fcs-types.mjs';
const read = file => JSON.parse(fs.readFileSync(file, 'utf8'));
const summary = read('src/data/fcs.json'), index = read('public/fcs-viewer/data/index.json');
const types = Object.fromEntries(index.types.map(type => [type, read('public/fcs-viewer/data/' + type + '.json')]));

test('a search puts the name itself first, then names starting with it, and holds to every word', () => {
  const rows = [['1-a', 'Old Beak Thing', 0], ['2-a', 'Beak Thing Egg', 1], ['3-a', 'Beak Thing', 0], ['4-a', 'Unbeaked Thing', 0], ['5-a', 'Goat', 0]];
  assert.deepEqual(search(rows, ' beak  THING ').map(r => r[0]), ['3-a', '2-a', '1-a', '4-a']);
  assert.deepEqual(search(rows, 'thing beak', 1).map(r => r[0]), ['2-a']);
  assert.deepEqual(search(rows, '5-A').map(r => r[1]), ['Goat']);
  assert.equal(search(rows, '', 0).length, 4);
});

test('an entry links to an article only when its name is one article’s title', () => {
  const titles = [['Beak Thing', '/beak-thing'], ['Hub', '/hub'], ['hub', '/the-hub']];
  assert.equal(articleFor('beak thing', titles), '/beak-thing');
  assert.equal(articleFor('Beak', titles), null);
  assert.equal(articleFor('Hub', titles), null);
});

test('only whole numbers in colour fields are shown as colours', () => {
  assert.equal(colour('color 1', 0x8b6c2e), '#8b6c2e');
  assert.equal(colour('sky colour multiplier', 0.6), null);
  assert.equal(colour('color channel', 2), null);
  assert.equal(colour('money', 0x8b6c2e), null);
});

test('every listed entry can be opened, and its links lead to entries or stay plain', () => {
  assert.equal(index.records.length, summary.records);
  for (const [id, , type] of index.records) assert.ok(types[index.types[type]][id], id);
  assert.equal(Object.values(types).reduce((n, records) => n + Object.keys(records).length, 0), summary.records);
  for (const type of index.types) assert.ok(typeLabels[type], type);
  const known = new Set(index.records.map(r => r[0]));
  for (const records of Object.values(types)) for (const entry of Object.values(records)) for (const ids of Object.values(entry.from ?? {})) for (const id of ids) assert.ok(known.has(id), id);
});

test('what characters say is left out', () => {
  for (const type of ['DialogueLine', 'DialogAction', 'WordSwaps']) assert.ok(!index.types.includes(type));
  assert.ok(Object.values(types.Dialogue).some(entry => entry.references?.lines?.length === 1 && entry.references.lines[0] > 0));
});

test('every picture an entry names is there, none is left over, and only pictures are published', () => {
  // The mods' pictures (scripts/mod-data/pictures.mjs) share the folder; tests/mod-data.test.mjs checks theirs.
  const mods = modPictureFiles('public/fcs-viewer/mods');
  const files = fs.readdirSync('public/fcs-viewer/pictures'), named = new Set(Object.values(types).flatMap(records => Object.values(records)).flatMap(entry => entry.pictures ?? []).map(p => p[1] + '.webp'));
  assert.deepEqual(files.filter(file => !named.has(file) && !mods.has(file)), []);
  assert.equal(new Set([...named, ...mods]).size, files.length);
  assert.equal(named.size, summary.pictures);
  for (const row of index.records) if (row[3]) assert.ok(named.has(row[3] + '.webp'), row[0]);
  for (const file of files) assert.equal(fs.readFileSync('public/fcs-viewer/pictures/' + file).toString('latin1', 8, 12), 'WEBP', file);
});

test('pictures come out of a pack as they went in', () => {
  const pictures = [[1, 2, 3], [], [255], Array.from({length: 70000}, (_, i) => i % 251)].map(bytes => Uint8Array.from(bytes));
  assert.deepEqual(readPack(writePack(pictures).buffer), pictures);
  assert.deepEqual(readPack(writePack([]).buffer), []);
  assert.deepEqual(placeInPack('0a1b.12'), ['0a1b', 12]);
  assert.equal(placeInPack('0e8614781ed1'), null);
});

test('packing a site keeps every picture, under the name its data then has', t => {
  const site = fs.mkdtempSync(path.join(os.tmpdir(), 'fcs-')), folder = path.join(site, 'fcs-viewer');
  t.after(() => fs.rmSync(site, {recursive: true}));
  const picture = {a: 'first', b: 'second', c: 'on the page', d: 'x'.repeat(140000), m: 'a mod’s own'};
  fs.mkdirSync(path.join(folder, 'data'), {recursive: true});
  fs.mkdirSync(path.join(folder, 'pictures'));
  fs.writeFileSync(path.join(site, 'fcs-viewer.html'), '<img src="/fcs-viewer/pictures/c.webp">');
  for (const [name, bytes] of Object.entries(picture)) fs.writeFileSync(path.join(folder, 'pictures', name + '.webp'), bytes);
  fs.writeFileSync(path.join(folder, 'data/index.json'), JSON.stringify({types: ['Item'], records: [['1', 'One', 0, 'a'], ['2', 'Two', 0, 'c'], ['3', 'Three', 0]]}));
  fs.writeFileSync(path.join(folder, 'data/Item.json'), JSON.stringify({1: {pictures: [['Icon', 'a'], ['Model', 'd'], ['Side', 'b']]}, 2: {pictures: [['Icon', 'c']]}, 3: {borrowed: ['a', '1']}}));
  // A mod's data shares the pictures: one of its own, and one of the base game's.
  fs.mkdirSync(path.join(folder, 'mods/test'), {recursive: true});
  fs.writeFileSync(path.join(folder, 'mods/test/index.json'), JSON.stringify({types: ['Item'], records: [['4', 'Four', 0, 'm', 0], ['1', 'One', 0, 'b', 1]]}));
  fs.writeFileSync(path.join(folder, 'mods/test/Item.json'), JSON.stringify({4: {pictures: [['Icon', 'm']]}, 1: {}}));

  assert.deepEqual(packPictures(site), {pictures: 4, packs: 3});
  const shown = name => {
    const place = placeInPack(name), file = path.join(folder, 'pictures', place ? place[0] + '.pack' : name + '.webp');
    return Buffer.from(place ? readPack(Uint8Array.from(fs.readFileSync(file)).buffer)[place[1]] : fs.readFileSync(file)).toString();
  };
  const packedIndex = read(path.join(folder, 'data/index.json')), items = read(path.join(folder, 'data/Item.json'));
  assert.deepEqual(packedIndex.records.map(row => row[3] && shown(row[3])), [picture.a, picture.c, undefined]);
  assert.deepEqual(items[1].pictures.map(([, name]) => shown(name)), [picture.a, picture.d, picture.b]);
  assert.deepEqual([shown(items[2].pictures[0][1]), shown(items[3].borrowed[0])], [picture.c, picture.a]);
  const modIndex = read(path.join(folder, 'mods/test/index.json')), modItems = read(path.join(folder, 'mods/test/Item.json'));
  assert.deepEqual(modIndex.records.map(row => shown(row[3])), [picture.m, picture.b]);
  assert.equal(shown(modItems[4].pictures[0][1]), picture.m);
  assert.deepEqual(fs.readdirSync(path.join(folder, 'pictures')).filter(file => !file.endsWith('.pack')), ['c.webp']);
});

test('a head is shown as a head before its textures', () => {
  for (const [id, head] of Object.entries(types.Head)) if (head.paths) assert.match(head.pictures[0][0], /^Head of /, id);
});

test('the races that animals have, and no others, are listed as kinds of animal', () => {
  const kinds = new Set(Object.values(types.AnimalCharacter).flatMap(animal => (animal.references?.race ?? []).map(([id]) => id)));
  assert.deepEqual([...index.animalRaces].sort(), [...kinds].sort());
  for (const id of kinds) assert.ok(types.Race[id], id);
  assert.equal(summary.animalRaces, kinds.size);
});

test('the things players know are pictured', () => {
  for (const type of ['Character', 'AnimalCharacter', 'Armour', 'Item', 'Building', 'Crossbow', 'LimbReplacement', 'Container', 'FarmPart', 'FoliageMesh']) {
    const all = Object.values(types[type]), pictured = all.filter(entry => entry.pictures).length;
    assert.ok(pictured / all.length > .9, type + ': ' + pictured + ' of ' + all.length);
  }
});

test('the viewer page lists no mods: the picker beside the search does', () => {
  const page = fs.readFileSync('src/content/site/fcs-viewer.md', 'utf8');
  assert.doesNotMatch(page, /\*\*Mods:\*\*|\/fcs-viewer\?mod=/);
  assert.doesNotMatch(page, /so far/);
});

test('every base game weapon but the animals\' attacks and fists is shown out of its sheath', () => {
  const names = new Map(index.records.map(row => [row[0], row[1]]));
  for (const [id, entry] of Object.entries(types.Weapon)) {
    if (/^(_|FISTS)/.test(names.get(id))) continue;
    assert.ok(entry.pictures?.some(([caption]) => caption.includes(': ') || caption.startsWith('Shown with ')), id + ' ' + names.get(id));
  }
});

test('a weapon drawn in the finish all are shown with says whose it is, and comes before its sheath', () => {
  assert.equal(weaponCaption({manufacturer: 'Ancient', modelName: 'Mid-Grade Salvage', assumed: true}), "Shown with Ancient's finish");
  assert.equal(weaponCaption({manufacturer: 'Edgewalkers', modelName: 'Edge Type 1'}), 'Edgewalkers: Edge Type 1');
  assert.deepEqual(ordered('Weapon', [['sheath', 'a'], ['bare sword', 'b'], ["Shown with Ancient's finish", 'c']]), [["Shown with Ancient's finish", 'c'], ['sheath', 'a']]);
});
test('each type group lists its types A to Z, and no type is lost',async()=>{
 const {typeGroups,sortedTypeGroups}=await import('../src/lib/fcs-types.mjs');
 for(const [i,[title,types]] of sortedTypeGroups.entries()){
  assert.equal(title,typeGroups[i][0]);
  assert.deepEqual(types.map(t=>t[1]),[...types.map(t=>t[1])].sort((a,b)=>a.localeCompare(b,'en')));
  assert.deepEqual(new Set(types.map(t=>t[0])),new Set(typeGroups[i][1].map(t=>t[0])));
 }
});
