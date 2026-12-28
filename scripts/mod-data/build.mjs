// Writes a mod's data for the data viewer and its wiki page:
// node scripts/mod-data/build.mjs <mod id> [--under <a .mod it is built on>]... <its .mod files, in load order...> <level files, base game first, in load order...>
// --under names the mods it needs loaded first: what it changes in them is shown as a change, against them on top of the base game.
// The mod must be listed in src/lib/fcs-mods.mjs. See docs/fcs-viewer.md "Mods".
import fs from 'node:fs';
import path from 'node:path';
import {readMod,removes,merge} from './read-mod.mjs';
import {townPositions,mergedReferences,foundAt,near} from './places.mjs';
import {mods} from '../../src/lib/fcs-mods.mjs';
import {typeLabels} from '../../src/lib/fcs-types.mjs';
import {thumbFrom,iconFirst} from '../fcs-export/picture-files.mjs';

import {linkMods} from './link-mods.mjs';

const [modId, ...args] = process.argv.slice(2);
const mod = mods.find(m => m.id === modId);
const underFiles = args.flatMap((arg, i) => args[i - 1] === '--under' ? [arg] : []);
const modFiles = args.filter((arg, i) => arg !== '--under' && args[i - 1] !== '--under' && arg.endsWith('.mod'));
const levelFiles = args.filter(arg => arg.endsWith('.level'));
if (!mod || !modFiles.length || !levelFiles.length) throw Error('Usage: node scripts/mod-data/build.mjs <' + mods.map(m => m.id).join('|') + '> [--under <file.mod>]... <file.mod>... <leveldata.level files...>');

const baseFolder = 'public/fcs-viewer/data', outFolder = path.join('public/fcs-viewer/mods', mod.id), pageFile = path.join('src/data/mods', mod.id + '.json');
// What characters say is left out, as for the base game (docs/fcs-viewer.md "Limits").
const spoken = new Set(['DialogueLine', 'DialogAction', 'WordSwaps']);

/** For each record, the names of the mod's files that have it. */
const inFiles = new Map();
const all = readMods(modFiles, inFiles);
/** The mods it is built on, merged in load order: what they make or change counts as there before it. */
const under = readMods(underFiles);
const baseIndex = JSON.parse(fs.readFileSync(path.join(baseFolder, 'index.json'), 'utf8'));
const baseRows = new Map(baseIndex.records.map(row => [row[0], row]));
const baseTypes = {};
const baseEntry = (type, id) => (baseTypes[type] ??= readJson(path.join(baseFolder, type + '.json')) ?? {})[id];

const kept = [...all.values()].filter(record => typeLabels[record.type] && !spoken.has(record.type));
/** The types whose entries say where they are found. */
const findable = new Set(['Character', 'AnimalCharacter', 'SquadTemplate', 'Weapon', 'Crossbow', 'Armour', 'Item', 'LimbReplacement', 'Container', 'MapItem', 'Blueprint']);
const isSpoken = id => spoken.has(all.get(id)?.type);
const nameOf = id => all.get(id)?.name || under.get(id)?.name || baseRows.get(id)?.[1] || '';
/** Whether the record was there before the mod: in the base game or in a mod it is built on. */
const changes = id => baseRows.has(id) || under.has(id);
/** Whether the record was made in one of the mod's own files. */
const ownFile = id => [mod.file].flat().some(file => id.endsWith('-' + file));
const entries = new Map(kept.map(record => [record.id, entry(record)]));
addLinkedFrom();
const places = addPlaces();
const thumbs = addPictures();
const shown = writePageData();
writeViewerData();

/** .mod files merged in load order (read-mod.mjs merge). */
function readMods(files, sources) {
  const out = new Map();
  for (const file of files) for (const [id, record] of readMod(fs.readFileSync(file))) {
    sources?.set(id, [...sources.get(id) ?? [], path.basename(file, '.mod')]);
    if (out.has(id)) merge(out.get(id), record);
    else out.set(id, record);
  }
  return out;
}

/** A record's values before the mod: the base game's with those of the mods it is built on on top. */
function before(record) {
  const base = baseRows.has(record.id) ? baseEntry(record.type, record.id) : null, lower = under.get(record.id);
  if (!base && !lower) return null;
  return {fields: {...base?.fields, ...lower?.fields}, paths: {...base?.paths, ...lower?.paths}};
}

function same(a, b) { return JSON.stringify(a) === JSON.stringify(b); }
function readJson(file) { return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null; }

/** A record as the viewer shows it: a changed base game record keeps only what the mod changes, with the base game's values beside them. */
function entry(record) {
  const base = before(record);
  const out = {files: [origin(record.id)], fields: {}, paths: {}, references: {}};
  if (base) out.base = {};
  for (const [key, value] of Object.entries(record.fields)) {
    if (base && same(base.fields?.[key], value)) continue;
    out.fields[key] = value;
    if (base) out.base[key] = base.fields?.[key] ?? null;
  }
  for (const [key, value] of Object.entries(record.paths)) if (!base || base.paths?.[key] !== value) out.paths[key] = value;
  for (const [list, links] of Object.entries(record.references)) {
    const lines = links.filter(([target]) => isSpoken(target)).length, others = links.filter(([target]) => !isSpoken(target));
    const removed = others.filter(([, ...values]) => removes(values)).map(([target]) => target);
    const added = others.filter(([, ...values]) => !removes(values));
    if (removed.length) (out.removed ??= {})[list] = removed;
    if (added.length || lines) out.references[list] = lines ? [lines, ...added] : added;
  }
  for (const [key, value] of Object.entries(out)) if (value && typeof value === 'object' && !Array.isArray(value) && !Object.keys(value).length) delete out[key];
  return out;
}

/** The mod a record was first made in: the mod's own, a base game file, or a mod it merged into itself. */
function origin(id) { return id.slice(id.indexOf('-') + 1); }

function addLinkedFrom() {
  for (const record of kept) for (const [list, links] of Object.entries(entries.get(record.id).references ?? {})) for (const link of links) {
    if (!Array.isArray(link) || !entries.has(link[0])) continue;
    const from = (entries.get(link[0]).from ??= {})[list] ??= [];
    if (from.at(-1) !== record.id) from.push(record.id);
  }
}

/**
 * Where things are found (places.mjs): an entry's `found` lists [town, squad, how]; `places` gives each such town's place near a base game town, and `at`
 * its position in world units ([x, z], rounded), which the world map marks (src/lib/world-map.mjs).
 */
function addPlaces() {
  for (const type of baseIndex.types) baseEntry(type, '');
  const baseIds = baseIndex.records.map(row => row[0]);
  const ids = [...new Set([...baseIds, ...under.keys(), ...kept.map(record => record.id)])];
  const baseRefs = id => baseRows.has(id) ? baseEntry(baseIndex.types[baseRows.get(id)[2]], id)?.references : null;
  const merged = new Map();
  const references = id => merged.get(id) ?? merged.set(id, mergedReferences(mergedReferences(baseRefs(id), under.get(id)?.references), all.get(id)?.references)).get(id);
  const positions = townPositions(levelFiles.map(file => readMod(fs.readFileSync(file))), references);
  const wanted = kept.filter(record => findable.has(record.type)).map(record => record.id);
  const found = foundAt(ids, references, positions, wanted);
  // Landmarks: the base game's towns (kind 2) that the level data places.
  const landmarks = new Map([...positions].filter(([id, {town}]) => town === id && baseRows.has(id) && baseEntry('Town', id)?.fields?.type === 2).map(([id, {xz}]) => [id, xz]));
  const places = {}, at = {};
  const place = town => {
    if (town in places || !positions.has(town)) return;
    places[town] = near(positions.get(town).xz, landmarks);
    // The landmark too: a mod can move a base game town, and the place is told from where it stands with the mod.
    for (const id of [town, places[town]?.[0]]) if (id) at[id] = (landmarks.get(id) ?? positions.get(id).xz).map(Math.round);
  };
  for (const [id, list] of found) { entries.get(id).found = list.slice(0, 12); for (const [town] of list) place(town); }
  for (const record of kept) if (record.type === 'Town') place(record.id);
  console.log(mod.id + ': ' + found.size + ' entries found at ' + Object.keys(places).length + ' placed towns');
  return {places, found, at};
}

/**
 * The mod's pictures (pictures.mjs) on its entries, and the one each is listed with: its own; else, for an entry it changes, the base game's; else one of
 * what it is about, as for the base game (picture-files.mjs thumbFrom). Returns id → picture name.
 */
function addPictures() {
  const file = path.join('src/data/mods', mod.id + '.pictures.json'), drawn = readJson(file) ?? {}, thumbs = new Map();
  const own = id => drawn[id]?.[0]?.[1] ?? baseRows.get(id)?.[3];
  for (const record of kept) {
    const list = drawn[record.id];
    if (list) entries.get(record.id).pictures = list;
    const icon = iconFirst.has(record.type) ? list?.find(([caption]) => caption === 'Icon') : null;
    if (list) { thumbs.set(record.id, (icon ?? list[0])[1]); continue; }
    if (baseRows.get(record.id)?.[3]) { thumbs.set(record.id, baseRows.get(record.id)[3]); continue; }
    const refs = record.references;
    const shown = (thumbFrom[record.type] ?? []).flatMap(list => (refs[list] ?? []).filter(([, ...v]) => !removes(v))).map(([id]) => id).find(own);
    if (shown) { thumbs.set(record.id, own(shown)); entries.get(record.id).borrowed = [own(shown), shown]; }
  }
  if (Object.keys(drawn).length) console.log(mod.id + ': ' + thumbs.size + ' entries with a picture');
  return thumbs;
}

function writeViewerData() {
  fs.rmSync(outFolder, {recursive: true, force: true});
  fs.mkdirSync(outFolder, {recursive: true});
  const written = kept.filter(record => shown.has(record.id));
  const types = [...new Set(written.map(record => record.type))].sort((a, b) => Object.keys(typeLabels).indexOf(a) - Object.keys(typeLabels).indexOf(b));
  const rows = written.map(record => [record.id, nameOf(record.id), types.indexOf(record.type), thumbs.get(record.id) ?? null, changes(record.id) ? 1 : 0])
    .sort((a, b) => a[1].localeCompare(b[1], 'en') || a[0].localeCompare(b[0], 'en'));
  // Names of what its found towns and squads point to and the viewer has no entries for: in the mods it is built on, or left out of samples.
  const names = {};
  for (const record of written) for (const [town, squad] of entries.get(record.id).found ?? []) for (const id of [town, squad]) if (!shown.has(id) && !baseRows.has(id)) names[id] = nameOf(id);
  fs.writeFileSync(path.join(outFolder, 'index.json'), JSON.stringify({mod: mod.id, types, records: rows, places: places.places, at: places.at, ...Object.keys(names).length && {names}}));
  for (const type of types) {
    const records = Object.fromEntries(written.filter(record => record.type === type).map(record => [record.id, shownEntry(entries.get(record.id))]));
    fs.writeFileSync(path.join(outFolder, type + '.json'), JSON.stringify(records));
  }
  console.log(mod.id + ': ' + rows.length + ' entries in ' + (types.length + 1) + ' files');
  // The entries it shares with the wiki's other mods, for each of them (link-mods.mjs).
  linkMods();
}

/** A name that marks a record the mod uses behind the scenes (a world event's faction, an animal's weapon, a copy, a code name), left out of samples. */
function helper(name) {
  return /^[_!]/.test(name) || / copy$/i.test(name) || !/[a-z]/.test(name) || (!name.includes(' ') && name.includes('_'));
}

/**
 * A table's samples: its first rows, characters with a town first, and for variety one row of each family first (the first word of a name without
 * what is in brackets, so one Azuchi piece or Dust King Tower state before a second).
 */
function sampled(name, rows) {
  const placed = row => name === 'characters' && row[4].length > 1 ? 0 : 1;
  const seen = new Map(), family = row => row[1].replace(/[([].*?[)\]]/g, '').trim().split(/\s+/)[0].toLowerCase();
  const order = rows.map((row, at) => [row, at, seen.set(family(row), (seen.get(family(row)) ?? -1) + 1).get(family(row))]);
  return order.sort(([a, i, m], [b, j, n]) => placed(a) - placed(b) || m - n || i - j).map(([row]) => row).slice(0, mod.sample);
}

/** An entry as written: what links to it only from entries left out of samples is not listed. */
function shownEntry(entry) {
  if (!entry.from) return entry;
  const from = Object.fromEntries(Object.entries(entry.from).map(([list, ids]) => [list, ids.filter(id => shown.has(id))]).filter(([, ids]) => ids.length));
  const out = {...entry, from};
  if (!Object.keys(from).length) delete out.from;
  return out;
}

/**
 * What the mod's wiki page lists: counts by type, the mods merged into it, and the tables under its section headings. For a mod shown by samples
 * (`sample` in fcs-mods.mjs), each table keeps its first rows made in the mod's own file. Returns the ids the viewer shows.
 */
function writePageData() {
  const counts = {};
  for (const record of kept) (counts[record.type] ??= [0, 0])[changes(record.id) ? 1 : 0]++;
  const merged = {};
  for (const record of kept) if (!changes(record.id) && !ownFile(record.id)) merged[origin(record.id).replace(/\.mod$/, '')] = (merged[origin(record.id).replace(/\.mod$/, '')] ?? 0) + 1;
  // A changed record's values are those before it with the mod's on top.
  const values = record => ({...before(record)?.fields, ...record.fields});
  const linked = (record, list) => (record.references[list] ?? []).find(([target, ...v]) => !removes(v))?.[0];
  const row = (record, ...cells) => [record.id, nameOf(record.id), changes(record.id) ? 1 : 0, ...cells, merged[origin(record.id).replace(/\.mod$/, '')] ? origin(record.id).replace(/\.mod$/, '') : ''];
  const of = (...types) => kept.filter(record => types.includes(record.type) && nameOf(record.id));
  const byName = rows => rows.sort((a, b) => a[1].localeCompare(b[1], 'en'));
  const byValue = rows => rows.sort((a, b) => (b[4] ?? 0) - (a[4] ?? 0) || a[1].localeCompare(b[1], 'en'));
  const number = v => typeof v === 'number' ? v : null;
  // A character's towns: [town id, town name] of the first three, the count of the rest.
  const foundTowns = id => { const towns = [...new Set((places.found.get(id) ?? []).map(([town]) => town))]; return [...towns.slice(0, 3).map(t => [t, nameOf(t)]), towns.length - Math.min(3, towns.length)]; };
  const nearText = n => !n ? '' : n.length === 1 ? 'At ' + nameOf(n[0]) : n[1] + ' km ' + n[2] + ' of ' + nameOf(n[0]);
  const townKinds = ['Nest', 'Outpost', 'Town', 'Village', 'Ruins', 'Slave camp', 'Military', 'Prison', 'Nest marker', 'Point of interest'];
  // Nests, nest markers and town overrides are left out of the settlements table; the viewer has them.
  const settlements = of('Town').filter(r => ![0, 8, 10].includes(values(r).type) && !/override/i.test(nameOf(r.id)) && !nameOf(r.id).startsWith('-'));
  const tables = {
    settlements: byName(settlements.map(r => row(r, townKinds[values(r).type] ?? '', nameOf(linked(r, 'faction') ?? ''), nearText(places.places[r.id])))).sort((a, b) => a[3].localeCompare(b[3], 'en')),
    factions: byName(of('Faction').map(r => row(r))),
    characters: byName(of('Character').filter(r => values(r).unique === true).map(r => row(r, nameOf(linked(r, 'race') ?? ''), foundTowns(r.id)))),
    races: byName(of('Race').map(r => row(r))),
    weapons: byValue(of('Weapon', 'Crossbow').map(r => row(r, typeLabels[r.type], number(values(r).value), number(values(r)['weight kg'])))),
    armour: byValue(of('Armour').map(r => row(r, '', number(values(r).value), number(values(r)['weight kg'])))),
    items: byValue(of('Item', 'LimbReplacement', 'Container').map(r => row(r, typeLabels[r.type], number(values(r).value), number(values(r)['weight kg'])))),
    buildings: byName(of('Building').map(r => row(r))),
    research: byName(of('Research').map(r => row(r, number(values(r).level)))),
  };
  if (mod.sample) for (const [name, rows] of Object.entries(tables)) tables[name] = sampled(name, rows.filter(row => ownFile(row[0]) && !helper(row[1])));
  const ids = mod.sample ? new Set(Object.values(tables).flat().map(row => row[0])) : new Set(kept.map(record => record.id));
  fs.mkdirSync(path.dirname(pageFile), {recursive: true});
  const page = {records: ids.size, all: all.size, counts, merged: Object.entries(merged).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'en')), tables};
  // The settlements' positions, for the page's map (mod-pages.mjs mapHtml).
  page.at = Object.fromEntries(tables.settlements.map(row => row[0]).filter(id => places.at[id]).map(id => [id, places.at[id]]));
  if (Array.isArray(mod.file)) page.parts = parts(row, of);
  fs.writeFileSync(pageFile, JSON.stringify(page));
  return ids;
}

/** A set of mods' sections: for each file, the people, gear, places and research in it, by kind and then name. A row is [id, name, changed, kind]. */
function parts(row, of) {
  const shown = ['Character', 'SquadTemplate', 'Weapon', 'Crossbow', 'Armour', 'Item', 'Town', 'Faction', 'Research'];
  const out = Object.fromEntries(mod.file.map(file => [file.replace(/\.mod$/, ''), []]));
  for (const record of of(...shown)) for (const file of inFiles.get(record.id) ?? []) out[file].push(row(record, typeLabels[record.type]).slice(0, 4));
  for (const rows of Object.values(out)) rows.sort((a, b) => shown.indexOf(typeOf(a[0])) - shown.indexOf(typeOf(b[0])) || a[1].localeCompare(b[1], 'en'));
  return out;
}

function typeOf(id) { return all.get(id).type; }
