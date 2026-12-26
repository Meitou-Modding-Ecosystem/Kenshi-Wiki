// Which of the wiki's mods have the same entry made by a mod (not the base game), for the data viewer's "In other mods" (docs/fcs-viewer.md "Mods").
//   node scripts/mod-data/link-mods.mjs      writes public/fcs-viewer/mods/<mod>/also.json for every mod; build.mjs runs it after each export
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {mods} from '../../src/lib/fcs-mods.mjs';

const folder = 'public/fcs-viewer/mods';
/** How many differing values are named; the viewer gives the count of the rest. */
const shown = 3;

const read = file => JSON.parse(fs.readFileSync(file, 'utf8'));
const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/** What two copies of one entry set apart: the names of the values and link lists they differ in, and "model" for their model files. */
export function differences(a, b) {
  const out = [];
  for (const key of new Set([...Object.keys(a.fields ?? {}), ...Object.keys(b.fields ?? {})])) if (!same(a.fields?.[key], b.fields?.[key])) out.push(key);
  for (const key of new Set([...Object.keys(a.references ?? {}), ...Object.keys(b.references ?? {})])) if (!same(a.references?.[key], b.references?.[key])) out.push(key);
  if (!same(a.paths, b.paths)) out.push('model');
  return out;
}

/**
 * For each mod, its entries that other mods' viewer data also has: {mod: {id: [[other mod, how many values differ, [the first few]]...]}}, the
 * other mods in the catalogue's order. None differing means the copies are the same.
 */
export function sharedEntries(root = '.') {
  // Base game entries that several mods change are left out: this is about entries that come from mods.
  const base = new Set(read(path.join(root, 'public/fcs-viewer/data/index.json')).records.map(([id]) => id));
  const holders = new Map(), entries = {};
  for (const mod of mods) {
    const index = read(path.join(root, folder, mod.id, 'index.json'));
    for (const [id, , type] of index.records) if (!base.has(id)) holders.set(id, [...holders.get(id) ?? [], [mod.id, index.types[type]]]);
  }
  const entry = (mod, type, id) => ((entries[mod] ??= {})[type] ??= read(path.join(root, folder, mod, type + '.json')))[id];
  const out = Object.fromEntries(mods.map(mod => [mod.id, {}]));
  for (const [id, copies] of holders) {
    if (copies.length < 2) continue;
    for (const [holder, type] of copies) out[holder][id] = copies.filter(([other]) => other !== holder).map(([other, otherType]) => {
      const differ = differences(entry(holder, type, id), entry(other, otherType, id));
      return [other, differ.length, differ.slice(0, shown)];
    });
  }
  return out;
}

/** Writes each mod's also.json. */
export function linkMods(root = '.') {
  for (const [mod, shared] of Object.entries(sharedEntries(root))) fs.writeFileSync(path.join(root, folder, mod, 'also.json'), JSON.stringify(shared));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) linkMods();
