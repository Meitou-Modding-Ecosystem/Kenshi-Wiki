// Writes src/data/outpost-events.json: everything the base game can send to a player's outpost, from its FactionCampaign records.
// node scripts/fcs-export/outpost-events.mjs <records.jsonl>
import {readFileSync, writeFileSync} from 'node:fs';
import {articleFor, spokenStart, senderOf} from '../../src/lib/outpost-events.mjs';

const records = new Map(readFileSync(process.argv[2], 'utf8').trim().split('\n').map(line => JSON.parse(line)).map(r => [r.id, r]));
const campaigns = [...records.values()].filter(r => r.type === 'FactionCampaign');
const name = id => records.get(id)?.name ?? id;
const own = (record, list) => record.references[list] ?? [];

/** A campaign and everything it inherits from: the game adds a parent's lists to the child's. */
function family(id, seen = new Set()) {
  const record = records.get(id);
  if (!record || seen.has(id)) return seen;
  seen.add(id);
  for (const [parent] of own(record, 'inherits from')) family(parent, seen);
  return seen;
}

/** A list with the parents' entries, the campaign's own first; each target once. */
function inherited(id, list) {
  const found = new Map();
  for (const member of family(id)) for (const [target, ...values] of own(records.get(member), list)) if (!found.has(target)) found.set(target, values);
  return [...found];
}

/** Ally help is replaced by a child that names its own, not added to. */
const allies = id => { for (const member of family(id)) { const list = own(records.get(member), 'trigger player ally'); if (list.length) return list.map(([t]) => t); } return []; };

const the = faction => /^Kral/.test(faction) ? faction : 'the ' + faction.replace(/^the /i, '');
/** Titles read as titles in a sentence; people keep their names. */
const titles = new Map([['The Queen', 'the Queen of the Western Hive'], ['Holy Lord Phoenix', 'the Holy Lord Phoenix'], ...['Bugmaster', 'Queen of the South', 'Dust King', 'Crab Queen', 'Red Sabre Boss', 'Sand Ninja Oni'].map(n => [n, 'the ' + n])]);
const called = person => titles.get(person) ?? person;
const listed = (names, word) => names.length < 2 ? names.join('') : names.slice(0, -1).join(', ') + ` ${word} ` + names.at(-1);
const are = names => names.length > 1 ? 'are' : 'is';

/** A world state in a reader's words, and whether it is a deed that brings the event on. The record's own name often says something else. */
function condition(id, wanted) {
  const state = records.get(id), yours = state.fields['player involvement'], deeds = [], parts = [];
  const named = (list, value) => own(state, list).filter(([, v]) => v === value).map(([target]) => called(name(target).trim()));
  const add = (names, positive, negative, deed) => { if (names.length) { parts.push(wanted ? positive(names) : negative(names)); deeds.push(deed); } };
  // Unique states: 0 dead, 1 alive and free, 2 imprisoned. "Player involvement" asks that it was the player's doing.
  add(named('NPC is NOT', 1), n => yours ? `you have killed or captured ${listed(n, 'and')}` : `${listed(n, 'and')} ${are(n)} dead or captured`,
    n => n.length > 1 ? yours ? `you have not killed or captured all of ${listed(n, 'and')}` : `${listed(n, 'or')} is still alive and free` : yours ? `you have not killed or captured ${n[0]}` : `${n[0]} is alive and free`, !!wanted);
  add(named('NPC is NOT', 0), n => `${listed(n, 'and')} ${are(n)} not dead`, n => `${listed(n, 'or')} is dead`, !wanted);
  add(named('NPC is', 0), n => yours ? `you have killed ${listed(n, 'and')}` : `${listed(n, 'and')} ${are(n)} dead`, n => yours ? `you have not killed ${listed(n, 'or')}` : `${listed(n, 'or')} is not dead`, !!wanted);
  add(named('NPC is', 2), n => yours ? `you have captured ${listed(n, 'and')}` : `${listed(n, 'and')} ${are(n)} captured`, n => `${listed(n, 'or')} is not captured`, !!wanted);
  add(named('NPC is', 1), n => `${listed(n, 'and')} ${are(n)} alive and free`, n => `${listed(n, 'or')} is dead or captured`, !wanted);
  for (const [list, word] of [['player ally', 'allied with'], ['player enemy', 'at war with']]) {
    add(named(list, 1).map(the), n => `you are ${word} ${listed(n, 'and')}`, n => `you are not ${word} ${listed(n, 'or')}`, !!wanted && list === 'player enemy');
    add(named(list, 0).map(the), n => `you are not ${word} ${listed(n, 'or')}`, n => `you are ${word} ${listed(n, 'and')}`, false);
  }
  if (!parts.length || (!wanted && parts.length > 1)) throw new Error(`No words for the world state "${state.name}" being ${wanted}`);
  return {text: parts.join(' while '), deed: deeds.includes(true)};
}

const rolledBy = new Map();
for (const faction of records.values()) if (faction.type === 'Faction') for (const [id] of own(faction, 'campaigns')) rolledBy.set(id, faction.name);
const rolls = c => !!c.fields['territorial triggers'] && rolledBy.has(c.id);
// The Black Dogs' thugs are only sent by a visit that no faction rolls.
const spoken = c => c.spoken['trigger campaign'] > 0 && c.name !== 'Black Dog Assault';

// What can really happen: rolled by a faction, started by a conversation, or following from one of those.
const senders = new Map(), queue = campaigns.filter(c => rolls(c) || spoken(c)).map(c => [c.id, null]);
for (let next; (next = queue.shift());) {
  const [id, from] = next, c = records.get(id);
  if (senders.has(id) || !c) continue;
  const override = own(c, 'faction override')[0];
  senders.set(id, override ? name(override[0]) : rolledBy.get(id) ?? senderOf(c.name) ?? from);
  for (const list of ['loss trigger', 'victory trigger']) for (const [target] of inherited(id, list)) queue.push([target, senders.get(id)]);
  for (const target of allies(id)) queue.push([target, null]);
}

const rows = new Map(), unique = list => [...new Set(list)], real = value => value > 0;
for (const id of senders.keys()) {
  const c = records.get(id), key = articleFor(c.name, c.fields['display name']);
  if (!rows.has(key)) rows.set(key, {article: key, name: c.fields['display name'], from: [], kind: c.fields.key, hostile: false, rolls: [], sizes: [], needs: {characters: 0, level: 0}, variants: [], spoken: [], after: [], failed: [], succeeded: [], allies: []});
  const row = rows.get(key), f = c.fields;
  row.from.push(senders.get(id)); row.hostile ||= f['is hostile']; row.sizes.push(f['num forces']);
  const roll = rolls(c) && {near: f['range near'], far: f['range far'], chance: f['chance per day'], days: f['repeat limit'], ignoresOption: f['ignores chance mults']};
  if (roll) row.rolls.push(roll);
  row.variants.push({roll, states: inherited(id, 'world state').map(([target, [value]]) => condition(target, value))});
  if (spoken(c) && spokenStart(key)) row.spoken.push(spokenStart(key));
  row.needs.characters = Math.max(row.needs.characters, rolls(c) ? f['target population min'] : 0);
  row.needs.level = Math.max(row.needs.level, rolls(c) ? f['target tech level >='] : 0);
  row.allies.push(...allies(id).map(target => articleFor(name(target), records.get(target).fields['display name'])));
  for (const [list, into] of [['loss trigger', 'failed'], ['victory trigger', 'succeeded']]) for (const [target, [from, to, percent]] of inherited(id, list)) {
    if (!real(percent)) continue;
    const t = records.get(target), article = articleFor(t.name, t.fields['display name']), had = row[into].find(x => x.article === article);
    if (had) { had.hours = [Math.min(had.hours[0], from), Math.max(had.hours[1], to)]; had.percent = [Math.min(had.percent[0], percent), Math.max(had.percent[1], percent)]; }
    else row[into].push({article, hours: [from, to], percent: [percent, percent]});
  }
}
for (const row of rows.values()) {
  for (const list of ['from', 'spoken', 'allies']) row[list] = unique(row[list]).filter(Boolean);
  row.sizes = unique(row.sizes).sort((a, b) => a - b);
  row.after = unique([...rows.values()].filter(r => r !== row && [...r.failed, ...r.succeeded].some(x => x.article === row.article)).map(r => r.article));
  row.against = unique([...rows.values()].filter(r => r.allies.includes(row.article)).map(r => r.article));
  // What the faction rolls for decides the conditions; variants a conversation or a defeat sends have their own, told on the event's article.
  const variants = row.variants.filter(v => v.roll || !row.rolls.length), all = variants.map(v => v.states.filter(s => !v.roll || !s.deed).map(s => s.text));
  row.rolls = variants.flatMap(v => v.roll ? [{...v.roll, deeds: v.states.filter(s => s.deed).map(s => s.text)}] : []);
  row.holds = unique(all.flat()).filter(text => all.every(texts => texts.includes(text)));
  row.sometimes = row.kind === 2 ? unique(all.flat()).filter(text => !row.holds.includes(text)) : [];
  delete row.variants;
}
const list = [...rows.values()].map(({allies: _, ...row}) => row);
writeFileSync(new URL('../../src/data/outpost-events.json', import.meta.url), JSON.stringify(list, null, 1) + '\n');
console.log(list.length, 'events from', senders.size, 'campaign records');
