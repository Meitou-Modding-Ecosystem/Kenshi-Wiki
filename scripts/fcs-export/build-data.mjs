// Turns the exporter's records and pictures into what the /fcs-viewer page loads: public/fcs-viewer/data/*.json, public/fcs-viewer/pictures/*.webp and
// src/data/fcs.json. See docs/fcs-viewer.md.
//   node scripts/fcs-export/build-data.mjs <records.jsonl> <objects folder> <characters folder> <heads folder> <icons folder>
import {createHash} from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import sharp from 'sharp';
import {typeLabels} from '../../src/lib/fcs-types.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const [recordsFile, objects, characters, heads, icons] = process.argv.slice(2);
if (!icons) throw Error('Usage: build-data.mjs <records.jsonl> <objects folder> <characters folder> <heads folder> <icons folder>');
const pictureFolder = path.join(root, 'public/fcs-viewer/pictures'), dataFolder = path.join(root, 'public/fcs-viewer/data');
const readJson = file => JSON.parse(fs.readFileSync(file, 'utf8'));

const records = fs.readFileSync(recordsFile, 'utf8').trimEnd().split('\n').map(line => JSON.parse(line));
const byId = new Map(records.map(record => [record.id, record]));
const pictures = await gatherPictures();
const animalRaces = new Set(records.filter(r => r.type === 'AnimalCharacter').flatMap(animal => links(animal, 'race').map(([race]) => race)));
const thumbs = chooseThumbs();
writeData();
removeOldPictures();

/** Every record's pictures as [caption, file], what shows the whole thing first. */
async function gatherPictures() {
  const wanted = new Map(records.map(record => [record.id, []]));
  const add = (id, caption, source, size) => wanted.get(id)?.push({caption, source, size});
  // Names.cs names a character's file after its record in the same way.
  const safe = id => [...id].map(c => /[A-Za-z0-9._-]/.test(c) ? c : '_').join('');
  for (const {id} of records) {
    const file = path.join(characters, safe(id) + '.png');
    if (fs.existsSync(file)) add(id, 'Appearance', file, 480);
  }

  // A head's textures mean little by themselves: the head drawn with them comes first.
  for (const [id, entries] of Object.entries(readJson(path.join(heads, 'heads.json')))) for (const entry of entries) add(id, entry.field, path.join(heads, entry.file), 480);

  const drawn = readJson(path.join(objects, 'pictures.json')), isTexture = entry => entry.file.startsWith('t');
  for (const [id, entries] of Object.entries(drawn)) for (const entry of entries.filter(e => !isTexture(e))) add(id, entry.field || 'Model', path.join(objects, entry.file), 480);
  for (const icon of readJson(path.join(icons, 'icons.json'))) {
    if (icon.variants) for (const v of icon.variants) add(icon.stringId, [v.manufacturer, v.modelName].filter(Boolean).join(': '), path.join(icons, v.file), 512);
    else if (icon.file) add(icon.stringId, 'Icon', path.join(icons, icon.file), 512);
  }
  for (const [id, entries] of Object.entries(drawn)) for (const entry of entries.filter(isTexture)) add(id, entry.field, path.join(objects, entry.file), 256);

  const sources = new Map([...wanted.values()].flat().map(p => [p.source, p.size])), names = await convert(sources);
  return new Map([...wanted].map(([id, list]) => [id, ordered(byId.get(id), list.map(p => [p.caption, names.get(p.source)]).filter(p => p[1]))]));
}

/** What shows the thing itself first and each picture once. A weapon's blade gets its look from its maker, so only its icons and sheath are right. */
function ordered(record, list) {
  const rank = ([caption]) => /normal|mask|metalness/i.test(caption) ? 2 : /^(live ammo|extra mesh)/.test(caption) ? 1 : 0, seen = new Set();
  if (record.type === 'Weapon') list = [...list.filter(p => p[0].includes(': ')), ...list.filter(p => p[0] === 'sheath')];
  return list.filter(([, file]) => !seen.has(file) && seen.add(file)).sort((a, b) => rank(a) - rank(b));
}

/** Converts each picture to WebP, named by its content so that an unchanged one keeps its address. */
async function convert(sources) {
  fs.mkdirSync(pictureFolder, {recursive: true});
  const names = new Map(), queue = [...sources];
  const worker = async () => {
    for (let next = queue.pop(); next; next = queue.pop()) {
      const [source, size] = next;
      if (!fs.existsSync(source)) { console.warn('missing picture', source); continue; }
      const data = await sharp(source).resize(size, size, {fit: 'inside', withoutEnlargement: true}).webp({quality: 80, alphaQuality: 90, effort: 5}).toBuffer();
      const name = createHash('sha256').update(data).digest('hex').slice(0, 12);
      fs.writeFileSync(path.join(pictureFolder, name + '.webp'), data);
      names.set(source, name);
    }
  };
  await Promise.all(Array.from({length: 4}, worker));
  return names;
}

/** The picture a record is listed with: its own, else one of what it is about (a squad's leader, what a research unlocks). */
function chooseThumbs() {
  const own = id => pictures.get(id)?.[0]?.[1], thumbs = new Map();
  const about = {
    SquadTemplate: ['leader', 'squad', 'squad2', 'animals', 'choosefrom list', 'building'], UniqueSquadTemplate: ['leader', 'squad'], NewGameStartoff: ['squad'],
    Research: ['enable buildings', 'enable armour', 'enable weapon type', 'enable crossbow', 'enable robotics', 'enable backpack', 'enable item', 'improve buildings', 'blueprint item'],
    FoliageLayer: ['meshes', 'grass'], FarmData: ['plants'], BuildingsSwap: ['replace with'], VendorList: ['items', 'clothing', 'weapons', 'crossbows', 'robotics', 'containers', 'maps'],
    ItemPlacementGroup: ['items', 'clothing', 'weapons'], BuildingFunctionality: ['produces', 'consumes'],
  };
  const animals = new Map();
  for (const animal of records.filter(r => r.type === 'AnimalCharacter')) for (const [race] of links(animal, 'race')) if (!animals.has(race) && own(animal.id)) animals.set(race, animal.id);
  const iconFirst = new Set(['Item', 'Weapon', 'Armour', 'Crossbow', 'LimbReplacement', 'Container', 'MapItem', 'NestItem']);
  for (const record of records) {
    const list = pictures.get(record.id), icon = iconFirst.has(record.type) ? list.find(([caption]) => caption === 'Icon') : null;
    if (list.length) { thumbs.set(record.id, [(icon ?? list[0])[1]]); continue; }
    const shown = record.type === 'Race' ? animals.get(record.id) : (about[record.type] ?? []).flatMap(list => links(record, list)).map(([id]) => id).find(own);
    if (shown) thumbs.set(record.id, [own(shown), shown]);
  }
  return thumbs;
}

/** A list's entries, without the count of left-out lines that may lead it. */
function links(record, list) { return (record.references[list] ?? []).filter(Array.isArray); }

function writeData() {
  fs.rmSync(dataFolder, {recursive: true, force: true});
  fs.mkdirSync(dataFolder, {recursive: true});
  const from = linkedFrom(), types = Object.keys(typeLabels).filter(type => records.some(r => r.type === type));
  for (const record of records) if (!typeLabels[record.type]) throw Error('No label for record type ' + record.type + ' in src/lib/fcs-types.mjs');

  // One row a record: id, name, position of its type in the types, picture.
  const index = {types, animalRaces: [...animalRaces].sort(), records: []};
  for (const [position, type] of types.entries()) {
    const own = records.filter(r => r.type === type).sort((a, b) => a.name.localeCompare(b.name, 'en', {numeric: true}) || (a.id < b.id ? -1 : 1));
    for (const {id, name} of own) index.records.push([id, name, position, ...(thumbs.has(id) ? [thumbs.get(id)[0]] : [])]);
    fs.writeFileSync(path.join(dataFolder, type + '.json'), JSON.stringify(Object.fromEntries(own.map(record => [record.id, entry(record, from)]))));
  }
  fs.writeFileSync(path.join(dataFolder, 'index.json'), JSON.stringify(index));

  const samples = Object.fromEntries(types.map(type => [type, sample(type, index.records.filter(row => index.types[row[2]] === type))]).filter(([, file]) => file));
  const summary = {records: records.length, pictures: new Set([...pictures.values()].flat().map(p => p[1])).size,
    counts: Object.fromEntries(types.map(type => [type, records.filter(r => r.type === type).length])), animalRaces: animalRaces.size, samples};
  fs.writeFileSync(path.join(root, 'src/data/fcs.json'), JSON.stringify(summary, null, 1) + '\n');
  console.log(summary.records + ' records, ' + summary.pictures + ' pictures');
}

/** The picture a type's tile shows: a well-known entry's, else the middle one of those that have one. The races' is a people's, as Animals has its own tile. */
function sample(type, rows) {
  if (type === 'Race') rows = rows.filter(([id]) => !animalRaces.has(id));
  const known = new Set(['Tengu', 'Beak Thing', 'Shek', 'Bugmaster', 'Katana', 'Samurai Armour', 'Storm House', 'Leviathan']);
  const shown = rows.filter(row => row[3]);
  return (shown.find(row => known.has(row[1])) ?? shown[Math.floor(shown.length / 2)])?.[3];
}

function entry(record, from) {
  const {files, fields, paths, references, instances} = record, borrowed = thumbs.get(record.id)?.[1];
  const out = {files, fields, paths, references, instances, from: from.get(record.id) ?? {}, pictures: pictures.get(record.id)};
  if (borrowed) out.borrowed = [thumbs.get(record.id)[0], borrowed];
  for (const [key, value] of Object.entries(out)) if (Object.keys(value).length === 0) delete out[key];
  return out;
}

/** For each record, the entries that link to it by the list they do it in. */
function linkedFrom() {
  const from = new Map();
  const add = (target, list, source) => {
    if (!byId.has(target)) return;
    if (!from.has(target)) from.set(target, {});
    const sources = from.get(target)[list] ??= [];
    if (sources.at(-1) !== source) sources.push(source);
  };
  for (const record of records) {
    for (const list of Object.keys(record.references)) for (const [target] of links(record, list)) add(target, list, record.id);
    for (const [target] of record.instances) add(target, 'placed in', record.id);
  }
  return from;
}

function removeOldPictures() {
  const used = new Set([...pictures.values()].flat().map(p => p[1] + '.webp'));
  for (const file of fs.readdirSync(pictureFolder)) if (!used.has(file)) fs.rmSync(path.join(pictureFolder, file));
}
