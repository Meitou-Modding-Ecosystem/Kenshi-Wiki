// Writes a mod's data for the data viewer and its wiki page: node scripts/mod-data/build.mjs <mod id> <path to the .mod file>
// The mod must be listed in src/lib/fcs-mods.mjs. See docs/fcs-viewer.md "Mods".
import fs from 'node:fs';
import path from 'node:path';
import {readMod,removes} from './read-mod.mjs';
import {mods} from '../../src/lib/fcs-mods.mjs';
import {typeLabels} from '../../src/lib/fcs-types.mjs';

const [modId, modFile] = process.argv.slice(2);
const mod = mods.find(m => m.id === modId);
if (!mod || !modFile) throw Error('Usage: node scripts/mod-data/build.mjs <' + mods.map(m => m.id).join('|') + '> <file.mod>');

const baseFolder = 'public/fcs-viewer/data', outFolder = path.join('public/fcs-viewer/mods', mod.id), pageFile = path.join('src/data/mods', mod.id + '.json');
// What characters say is left out, as for the base game (docs/fcs-viewer.md "Limits").
const spoken = new Set(['DialogueLine', 'DialogAction', 'WordSwaps']);

const all = readMod(fs.readFileSync(modFile));
const baseIndex = JSON.parse(fs.readFileSync(path.join(baseFolder, 'index.json'), 'utf8'));
const baseRows = new Map(baseIndex.records.map(row => [row[0], row]));
const baseTypes = {};
const baseEntry = (type, id) => (baseTypes[type] ??= readJson(path.join(baseFolder, type + '.json')) ?? {})[id];

const kept = [...all.values()].filter(record => typeLabels[record.type] && !spoken.has(record.type));
const isSpoken = id => spoken.has(all.get(id)?.type);
const nameOf = id => all.get(id)?.name || baseRows.get(id)?.[1] || '';
const entries = new Map(kept.map(record => [record.id, entry(record)]));
addLinkedFrom();
writeViewerData();
writePageData();

function same(a, b) { return JSON.stringify(a) === JSON.stringify(b); }
function readJson(file) { return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null; }

/** A record as the viewer shows it: a changed base game record keeps only what the mod changes, with the base game's values beside them. */
function entry(record) {
  const base = baseRows.has(record.id) ? baseEntry(record.type, record.id) : null;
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

function writeViewerData() {
  fs.rmSync(outFolder, {recursive: true, force: true});
  fs.mkdirSync(outFolder, {recursive: true});
  const types = [...new Set(kept.map(record => record.type))].sort((a, b) => Object.keys(typeLabels).indexOf(a) - Object.keys(typeLabels).indexOf(b));
  const rows = kept.map(record => [record.id, nameOf(record.id), types.indexOf(record.type), null, baseRows.has(record.id) ? 1 : 0])
    .sort((a, b) => a[1].localeCompare(b[1], 'en') || a[0].localeCompare(b[0], 'en'));
  fs.writeFileSync(path.join(outFolder, 'index.json'), JSON.stringify({mod: mod.id, types, records: rows}));
  for (const type of types) {
    const records = Object.fromEntries(kept.filter(record => record.type === type).map(record => [record.id, entries.get(record.id)]));
    fs.writeFileSync(path.join(outFolder, type + '.json'), JSON.stringify(records));
  }
  console.log(mod.id + ': ' + rows.length + ' entries in ' + (types.length + 1) + ' files');
}

/** What the mod's wiki page lists: counts by type, the mods merged into it, and the tables under its section headings. */
function writePageData() {
  const counts = {};
  for (const record of kept) (counts[record.type] ??= [0, 0])[baseRows.has(record.id) ? 1 : 0]++;
  const merged = {};
  for (const record of kept) if (!baseRows.has(record.id) && !record.id.endsWith('-' + mod.file)) merged[origin(record.id).replace(/\.mod$/, '')] = (merged[origin(record.id).replace(/\.mod$/, '')] ?? 0) + 1;
  // A changed record's values are the base game's with the mod's on top.
  const values = record => ({...(baseRows.has(record.id) ? baseEntry(record.type, record.id)?.fields : {}), ...record.fields});
  const linked = (record, list) => (record.references[list] ?? []).find(([target, ...v]) => !removes(v))?.[0];
  const row = (record, ...cells) => [record.id, nameOf(record.id), baseRows.has(record.id) ? 1 : 0, ...cells, merged[origin(record.id).replace(/\.mod$/, '')] ? origin(record.id).replace(/\.mod$/, '') : ''];
  const of = (...types) => kept.filter(record => types.includes(record.type) && nameOf(record.id));
  const byName = rows => rows.sort((a, b) => a[1].localeCompare(b[1], 'en'));
  const byValue = rows => rows.sort((a, b) => (b[4] ?? 0) - (a[4] ?? 0) || a[1].localeCompare(b[1], 'en'));
  const number = v => typeof v === 'number' ? v : null;
  const townKinds = ['Nest', 'Outpost', 'Town', 'Village', 'Ruins', 'Slave camp', 'Military', 'Prison', 'Nest marker', 'Point of interest'];
  // Nests, nest markers and town overrides are left out of the settlements table; the viewer has them.
  const settlements = of('Town').filter(r => ![0, 8, 10].includes(values(r).type) && !/override/i.test(nameOf(r.id)) && !nameOf(r.id).startsWith('-'));
  const tables = {
    settlements: byName(settlements.map(r => row(r, townKinds[values(r).type] ?? '', nameOf(linked(r, 'faction') ?? '')))).sort((a, b) => a[3].localeCompare(b[3], 'en')),
    factions: byName(of('Faction').map(r => row(r))),
    characters: byName(of('Character').filter(r => values(r).unique === true).map(r => row(r, nameOf(linked(r, 'race') ?? '')))),
    races: byName(of('Race').map(r => row(r))),
    weapons: byValue(of('Weapon', 'Crossbow').map(r => row(r, typeLabels[r.type], number(values(r).value), number(values(r)['weight kg'])))),
    armour: byValue(of('Armour').map(r => row(r, '', number(values(r).value), number(values(r)['weight kg'])))),
    items: byValue(of('Item', 'LimbReplacement', 'Container').map(r => row(r, typeLabels[r.type], number(values(r).value), number(values(r)['weight kg'])))),
    buildings: byName(of('Building').map(r => row(r))),
    research: byName(of('Research').map(r => row(r, number(values(r).level)))),
  };
  fs.mkdirSync(path.dirname(pageFile), {recursive: true});
  fs.writeFileSync(pageFile, JSON.stringify({records: kept.length, all: all.size, counts, merged: Object.entries(merged).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'en')), tables}));
}
