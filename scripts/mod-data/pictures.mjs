// Makes a mod's pictures from the exporter's output (scripts/fcs-export, run with --mod) and lists them in src/data/mods/<mod id>.pictures.json, which
// build.mjs adds to the mod's data. See docs/fcs-viewer.md "Mods".
//   node scripts/mod-data/pictures.mjs <mod id> <objects folder> <characters folder> <heads folder>
import fs from 'node:fs';
import path from 'node:path';
import {gatherPictures} from '../fcs-export/picture-files.mjs';
import {mods} from '../../src/lib/fcs-mods.mjs';

const [modId, objects, characters, heads] = process.argv.slice(2);
const mod = mods.find(m => m.id === modId);
if (!mod || !heads) throw Error('Usage: node scripts/mod-data/pictures.mjs <' + mods.map(m => m.id).join('|') + '> <objects> <characters> <heads>');

const index = JSON.parse(fs.readFileSync(path.join('public/fcs-viewer/mods', mod.id, 'index.json'), 'utf8'));
const types = new Map(index.records.map(row => [row[0], index.types[row[2]]]));
const pictures = await gatherPictures([...types.keys()], id => types.get(id), {objects, characters, heads}, 'public/fcs-viewer/pictures');
const listed = Object.fromEntries([...pictures].filter(([, list]) => list.length).sort(([a], [b]) => a < b ? -1 : 1));
fs.writeFileSync(path.join('src/data/mods', mod.id + '.pictures.json'), JSON.stringify(listed));
console.log(mod.id + ': ' + Object.keys(listed).length + ' entries with ' + new Set(Object.values(listed).flat().map(p => p[1])).size + ' pictures');
