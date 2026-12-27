// Sizes up a mod before it is added: what its .mod files hold against the base game data, and what else its folder ships.
//   node scripts/mod-data/survey.mjs <Workshop item folder>
import fs from 'node:fs';
import path from 'node:path';
import {readMod} from './read-mod.mjs';
import {typeLabels} from '../../src/lib/fcs-types.mjs';

const folder = process.argv[2];
if (!folder) throw Error('Usage: node scripts/mod-data/survey.mjs <mod folder>');
const base = new Set(JSON.parse(fs.readFileSync('public/fcs-viewer/data/index.json', 'utf8')).records.map(row => row[0]));
const spoken = new Set(['DialogueLine', 'DialogAction', 'WordSwaps']);
const files = [], walk = dir => { for (const e of fs.readdirSync(dir, {withFileTypes: true})) { const p = path.join(dir, e.name); if (e.isDirectory()) walk(p); else files.push([p, fs.statSync(p).size]); } };
walk(folder);

const byExt = {};
for (const [file, size] of files) { const ext = path.extname(file).toLowerCase() || '(none)'; const s = byExt[ext] ??= [0, 0]; s[0]++; s[1] += size; }
console.log('Files by kind (count, MB):');
for (const [ext, [n, size]] of Object.entries(byExt).sort((a, b) => b[1][1] - a[1][1]).slice(0, 15)) console.log('  ' + ext, n, (size / 1e6).toFixed(1));

for (const [file] of files.filter(([f]) => /\.(mod|level)$/i.test(f))) {
  let records;
  try { records = readMod(fs.readFileSync(file)); } catch (e) { console.log(file + ': not read (' + e.message + ')'); continue; }
  const types = {};
  for (const r of records.values()) { const t = types[r.type] ??= [0, 0]; t[base.has(r.id) ? 1 : 0]++; }
  const kept = Object.entries(types).filter(([t]) => typeLabels[t] && !spoken.has(t));
  const sum = list => list.reduce((n, [, [a, b]]) => [n[0] + a, n[1] + b], [0, 0]);
  const [added, changed] = sum(kept);
  console.log('\n' + path.relative(folder, file) + ': ' + records.size + ' records; for the viewer ' + added + ' new, ' + changed + ' changed in ' + kept.length + ' types; spoken lines ' + sum(Object.entries(types).filter(([t]) => spoken.has(t)))[0]);
  for (const [t, [a, b]] of kept.sort((x, y) => (y[1][0] + y[1][1]) - (x[1][0] + x[1][1])).slice(0, 25)) console.log('  ' + t, a, b);
}
