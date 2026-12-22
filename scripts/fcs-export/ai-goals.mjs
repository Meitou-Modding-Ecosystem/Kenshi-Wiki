// Writes src/data/ai-goals.json: the base game's AI goals (its AiTask records), what each runs and who uses it.
// node scripts/fcs-export/ai-goals.mjs <records.jsonl> <MeitouClient>/docs/game/ai-tasks.md
import {readFileSync, writeFileSync} from 'node:fs';

const [recordsFile, tasksFile] = process.argv.slice(2);
const records = readFileSync(recordsFile, 'utf8').trim().split('\n').map(line => JSON.parse(line));
/** The task registry's rows: | number | text the game shows | flags | ... */
const shown = new Map([...readFileSync(tasksFile, 'utf8').matchAll(/^\| (\d+) \| ([^|]*?) \| 0x/gm)].map(m => [Number(m[1]), m[2]]));

const users = new Map(records.filter(r => r.type === 'AiTask').map(r => [r.id, {packages: new Set(), races: new Set(), characters: new Set(), factions: new Set()}]));
const kinds = {AiPackage: 'packages', Race: 'races', Character: 'characters', AnimalCharacter: 'characters', Faction: 'factions'};
for (const record of records.filter(r => kinds[r.type])) for (const list of Object.values(record.references)) for (const [target] of list)
  if (users.has(target)) users.get(target)[kinds[record.type]].add(record.id);

const goals = records.filter(r => r.type === 'AiTask').map(({id, name, fields}) => ({
  id, name: name.trim(), task: fields.enum, shown: shown.get(fields.enum) ?? null, importance: fields.classification, target: fields.targeting, ending: fields.ending,
  ...Object.fromEntries(Object.entries(users.get(id)).filter(([, set]) => set.size).map(([kind, set]) => [kind, set.size]))
})).sort((a, b) => a.name.localeCompare(b.name, 'en', {sensitivity: 'base'}) || a.task - b.task);
writeFileSync('src/data/ai-goals.json', '[\n' + goals.map(goal => ' ' + JSON.stringify(goal)).join(',\n') + '\n]\n');
console.log(goals.length + ' goals');
