// Where a mod's characters, squads and items are found: the towns whose squads hold them, and where those towns lie.
// Town positions come from the level files' `0-townlist` (MeitouClient docs/formats/zones.md "Level data").
import {removes} from './read-mod.mjs';

/** The lists by which a town has squads living in or roaming from it. */
export const townSquadLists = ['residents', 'bar squads', 'roaming squads', 'default resident'];
/** The lists by which a squad has characters. */
export const squadMemberLists = ['leader', 'squad', 'squad2', 'dialog leader', 'dialog squad', 'housemates', 'slaves', 'prisoners'];
/** The lists by which a squad has items: sold by its traders (through vendor lists) or carried. */
export const squadItemLists = ['special items', 'special map items'];
export const vendorItemLists = ['items', 'clothing', 'weapons', 'crossbows', 'blueprints', 'armour blueprints', 'crossbow blueprints', 'robotics', 'maps', 'containers'];

/** The town placements of level files merged in load order: town id → {xz: [x, z], town}. An override town is listed under the placed town it stands for. */
export function townPositions(levels, references) {
  const instances = new Map();
  for (const level of levels) for (const {id, target, position} of level.get('0-townlist')?.instances ?? []) {
    instances.delete(id);
    if (target) instances.set(id, [target, position[0], position[2]]);
  }
  const at = new Map([...instances.values()].map(([town, x, z]) => [town, {xz: [x, z], town}]));
  for (const [town, place] of [...at]) for (const [override] of references(town)['override town'] ?? []) if (!at.has(override)) at.set(override, place);
  return at;
}

/** A record's references with a later file's changes on top of the base game's (see read-mod.mjs merge). */
export function mergedReferences(baseReferences, modReferences) {
  const out = {};
  for (const [list, links] of Object.entries(baseReferences ?? {})) out[list] = links.filter(Array.isArray).map(link => [...link]);
  for (const [list, links] of Object.entries(modReferences ?? {})) {
    const current = out[list] ??= [];
    for (const link of links) {
      const at = current.findIndex(([target]) => target === link[0]);
      if (removes(link.slice(1))) { if (at >= 0) current.splice(at, 1); }
      else if (at >= 0) current[at] = link;
      else current.push(link);
    }
  }
  return out;
}

/**
 * For each id in `wanted`: the placed towns it is found at, by squad. `ids` lists every record, `references(id)` gives its merged references.
 * Returns id → [[town id, squad id, how]], how being 'member', 'sold' or 'carried'.
 */
export function foundAt(ids, references, positions, wanted) {
  const townsOf = new Map(), membersOf = new Map(), vendorsOf = new Map();
  const add = (map, key, value) => { const list = map.get(key) ?? map.set(key, []).get(key); if (!list.some(v => v[0] === value[0] && v[1] === value[1])) list.push(value); };
  for (const id of ids) {
    const refs = references(id);
    if (positions.has(id)) for (const list of townSquadLists) for (const [squad] of refs[list] ?? []) add(townsOf, squad, [id]);
    for (const list of squadMemberLists) for (const [character] of refs[list] ?? []) add(membersOf, character, [id, 'member']);
    for (const list of squadItemLists) for (const [item] of refs[list] ?? []) add(membersOf, item, [id, 'carried']);
    for (const [vendor] of refs.vendors ?? []) add(vendorsOf, vendor, [id]);
  }
  const soldBy = new Map();
  for (const id of ids) {
    const refs = references(id), squads = vendorsOf.get(id);
    if (!squads) continue;
    for (const list of vendorItemLists) for (const [item] of refs[list] ?? []) for (const [squad] of squads) add(soldBy, item, [squad, 'sold']);
  }
  const out = new Map();
  for (const id of wanted) {
    const found = [];
    for (const [squad, how] of [...(membersOf.get(id) ?? []), ...(soldBy.get(id) ?? []), ...(townsOf.has(id) ? [[id, 'squad']] : [])])
      for (const [override] of townsOf.get(squad) ?? []) {
        const town = positions.get(override).town;
        if (!found.some(f => f[0] === town && f[2] === how)) found.push([town, squad, how]);
      }
    if (found.length) out.set(id, found);
  }
  return out;
}

const directions = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];

/** Where a point lies from the nearest of `landmarks` (id → [x, z]): [landmark id, kilometres, direction], or the landmark alone within 1 km. */
export function near([x, z], landmarks) {
  let best = null;
  for (const [id, [lx, lz]] of landmarks) {
    const d = Math.hypot(x - lx, z - lz);
    if (!best || d < best[1]) best = [id, d, lx, lz];
  }
  if (!best) return null;
  // World units are 10 to a metre; +X is east and +Z is south on the game's map.
  const km = Math.round(best[1] / 1000) / 10;
  if (km < 1) return [best[0]];
  const angle = Math.atan2(x - best[2], -(z - best[3])) * 180 / Math.PI;
  return [best[0], km, directions[Math.round(((angle + 360) % 360) / 45) % 8]];
}
