import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {search,articleFor,colour} from '../src/lib/fcs-search.mjs';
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
  const files = fs.readdirSync('public/fcs-viewer/pictures'), named = new Set(Object.values(types).flatMap(records => Object.values(records)).flatMap(entry => entry.pictures ?? []).map(p => p[1] + '.webp'));
  assert.deepEqual(files.filter(file => !named.has(file)), []);
  assert.equal(files.length, named.size);
  assert.equal(files.length, summary.pictures);
  for (const row of index.records) if (row[3]) assert.ok(named.has(row[3] + '.webp'), row[0]);
  for (const file of files) assert.equal(fs.readFileSync('public/fcs-viewer/pictures/' + file).toString('latin1', 8, 12), 'WEBP', file);
  assert.ok(files.length < 10000, 'Too close to the 20,000 files a site may have');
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
