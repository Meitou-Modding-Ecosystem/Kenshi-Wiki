// Writes the base game towns the world map names (src/data/world-map-towns.json): the cities and towns (Town type 2) the level files place.
// node scripts/world-map/landmarks.mjs "<Kenshi>/data/newland/leveldata/Newwworld/leveldata.level" "<...>/rebirth/leveldata.level" "<...>/Dialogue/leveldata.level"
import fs from 'node:fs';
import {readMod} from '../mod-data/read-mod.mjs';
import {townPositions} from '../mod-data/places.mjs';

const levels = process.argv.slice(2);
if (!levels.length) throw Error('Usage: node scripts/world-map/landmarks.mjs <base game leveldata.level files, in load order...>');
const towns = JSON.parse(fs.readFileSync('public/fcs-viewer/data/Town.json', 'utf8'));
const names = new Map(JSON.parse(fs.readFileSync('public/fcs-viewer/data/index.json', 'utf8')).records.map(row => [row[0], row[1]]));
const positions = townPositions(levels.map(file => readMod(fs.readFileSync(file))), id => towns[id]?.references ?? {});
const rows = [...positions]
  .filter(([id, {town}]) => town === id && towns[id]?.fields?.type === 2 && names.get(id))
  .map(([id, {xz}]) => [id, names.get(id), ...xz.map(Math.round)])
  .sort((a, b) => a[1].localeCompare(b[1], 'en'));
fs.writeFileSync('src/data/world-map-towns.json', JSON.stringify(rows) + '\n');
console.log(rows.length + ' towns');
