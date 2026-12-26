// Turns the exporter's records and pictures into what the /fcs-viewer page loads: public/fcs-viewer/data/*.json, public/fcs-viewer/pictures/*.webp and
// src/data/fcs.json. See docs/fcs-viewer.md.
//   node scripts/fcs-export/build-data.mjs <records.jsonl> <objects folder> <characters folder> <heads folder> <icons folder> [<weapons folder>]
// The weapons folder (the exporter's weapons command) adds a weapon in Ancient's finish where no manufacturer's icon shows it out of its sheath.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {gatherPictures,thumbFrom,iconFirst,modPictureFiles} from './picture-files.mjs';
import {typeLabels} from '../../src/lib/fcs-types.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const [recordsFile, objects, characters, heads, icons, weapons] = process.argv.slice(2);
if (!icons) throw Error('Usage: build-data.mjs <records.jsonl> <objects folder> <characters folder> <heads folder> <icons folder>');
const pictureFolder = path.join(root, 'public/fcs-viewer/pictures'), dataFolder = path.join(root, 'public/fcs-viewer/data');

const records = fs.readFileSync(recordsFile, 'utf8').trimEnd().split('\n').map(line => JSON.parse(line));
const byId = new Map(records.map(record => [record.id, record]));
const pictures = await gatherPictures(records.map(record => record.id), id => byId.get(id).type, {objects, characters, heads, icons: [icons, weapons]}, pictureFolder);
const animalRaces = new Set(records.filter(r => r.type === 'AnimalCharacter').flatMap(animal => links(animal, 'race').map(([race]) => race)));
const thumbs = chooseThumbs();
writeData();
removeOldPictures();

/** The picture a record is listed with: its own, else one of what it is about (a squad's leader, what a research unlocks). */
function chooseThumbs() {
  const own = id => pictures.get(id)?.[0]?.[1], thumbs = new Map();
  const about = thumbFrom;
  const animals = new Map();
  for (const animal of records.filter(r => r.type === 'AnimalCharacter')) for (const [race] of links(animal, 'race')) if (!animals.has(race) && own(animal.id)) animals.set(race, animal.id);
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
  // The mods' pictures (scripts/mod-data/pictures.mjs) share the folder.
  const used = new Set([...[...pictures.values()].flat().map(p => p[1] + '.webp'), ...modPictureFiles(path.join(root, 'public/fcs-viewer/mods'))]);
  for (const file of fs.readdirSync(pictureFolder)) if (!used.has(file)) fs.rmSync(path.join(pictureFolder, file));
}
