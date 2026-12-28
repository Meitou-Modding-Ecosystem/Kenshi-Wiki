// The research tree as a chosen set of mods makes it, loaded in order after the base game (docs/research-tree.md). Pure functions: the page's
// script (src/scripts/research-tree.js) gives them the viewer's data files, and tests/research-tree.test.mjs checks them.

/** The base game's own files. An ID ending in one of these was made by the base game. */
export const baseFiles = ['gamedata.base', 'Newwworld.mod', 'Dialogue.mod', 'rebirth.mod'];
/** What a research unlocks, by the FCS's name for the link, with the word the tree shows. */
export const unlockLinks = [['enable buildings', 'Building'], ['improve buildings', 'Improves'], ['blueprint item', 'Blueprint'], ['enable item', 'Item'],
  ['enable armour', 'Armour'], ['enable weapon type', 'Weapon'], ['enable weapon model', 'Weapon finish'], ['enable crossbow', 'Crossbow'],
  ['enable backpack', 'Backpack'], ['enable robotics', 'Robotic limb']];
/** The values the tree reads from a research, with the words it shows for them. */
export const shownFields = [['name', 'Name'], ['category', 'Category'], ['level', 'Tech level'], ['time', 'Hours'], ['money', 'Money'],
  ['blueprint only', 'Blueprint only'], ['is level upgrade', 'Tech level upgrade'], ['description', 'Description']];
/** Mod research with no category is listed under this one, as Meitou does. */
export const uncategorized = 'Uncategorized';

const fileOf = id => id.slice(id.indexOf('-') + 1);
const copyLinks = links => Object.fromEntries(Object.entries(links ?? {}).map(([key, list]) => [key, list.map(link => [...link])]));

/**
 * Merges the base game's research with each loaded mod's, in load order.
 * base: {research: data/Research.json, names: id -> name}. loaded: [{mod: {id, short}, research: its Research.json or {}, rows: its index records}].
 * A mod's new entry replaces any earlier copy whole; its change to an entry already there sets the values it names, adds or changes the links it
 * names and takes out the ones in `removed`, so with two mods changing one value the later one wins (docs/fcs-viewer.md, "In other mods").
 * Returns id -> node: {id, name, fields, links, madeBy, changes: [{mod, fields, added, removed}], history: {value: [[mod or null, value], ...]}}.
 */
export function mergeResearch(base, loaded) {
  const nodes = new Map();
  for (const [id, entry] of Object.entries(base.research)) {
    const fields = {...entry.fields, name: base.names.get(id) ?? id};
    nodes.set(id, {id, fields, links: copyLinks(entry.references), madeBy: null, changes: [], history: Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, [[null, v]]]))});
  }
  for (const {mod, research, rows} of loaded) {
    const names = new Map(rows.map(row => [row[0], row]));
    for (const [id, entry] of Object.entries(research)) {
      const row = names.get(id), name = row?.[1] ?? id, changed = row ? Boolean(row[4]) : 'base' in entry;
      const node = nodes.get(id);
      if (!changed || !node) { nodes.set(id, made(id, entry, name, mod, node)); continue; }
      change(node, entry, name, mod);
    }
  }
  return nodes;
}

/** A mod's own copy of an entry: it replaces whatever an earlier file had. */
function made(id, entry, name, mod, earlier) {
  const fields = {...entry.fields, name}, history = earlier?.history ?? {};
  for (const [key, value] of Object.entries(fields)) (history[key] ??= []).push([mod, value]);
  const replaced = earlier ? [...(earlier.replaced ?? []), earlier.madeBy] : [];
  return {id, fields, links: copyLinks(entry.references), madeBy: mod, replaced, changes: [], history};
}

/** A mod's change to an entry an earlier file made. */
function change(node, entry, name, mod) {
  // A changed entry's name is in the mod's index, not its values: it counts as a change only when it differs.
  const fields = {...entry.fields};
  if (name !== node.fields.name) fields.name = name;
  for (const [key, value] of Object.entries(fields)) {
    (node.history[key] ??= [[null, node.fields[key]]]).push([mod, value]);
    node.fields[key] = value;
  }
  const added = {}, removed = {};
  for (const [key, list] of Object.entries(entry.references ?? {})) {
    const links = node.links[key] ??= [];
    for (const link of list) {
      const at = links.findIndex(old => old[0] === link[0]);
      if (at < 0) links.push([...link]); else links[at] = [...link];
      (added[key] ??= []).push(link[0]);
    }
  }
  for (const [key, list] of Object.entries(entry.removed ?? {})) {
    node.links[key] = (node.links[key] ?? []).filter(link => !list.includes(link[0]));
    removed[key] = [...list];
  }
  node.changes.push({mod, fields, added, removed});
}

/** Where each value of a node came from: the values two or more files set differently, each with every file's value in load order. */
export function contested(node) {
  return Object.entries(node.history)
    .filter(([, values]) => values.length > 1 && new Set(values.map(([, value]) => JSON.stringify(value))).size > 1)
    .map(([key, values]) => ({key, values, winner: values.at(-1)[0]}));
}

/** A node's category, with mod research that has none under {@link uncategorized}. */
export const categoryOf = node => String(node.fields.category ?? '').trim() || uncategorized;

/** A node's requirements that are research in the tree. */
export const requirementsOf = (node, nodes) => (node.links.requirements ?? []).map(link => link[0]).filter(id => nodes.has(id) && id !== node.id);

/**
 * Lays out the research of one category (or all, with category null) the way Meitou's tech tree does (MeitouClient OverviewTechTreeTab
 * EnsureLayout): a research starts in the column of its tech level (I in the first) and moves right of everything it needs; a cycle is broken at
 * its lowest research; empty columns close up; a column is sorted with tech level upgrades first, then by category and name, and then twice by the
 * average row of what each research needs, so lines cross less.
 * Returns {columns: [{levels: [lowest, highest], ids: [...]}], edges: [[from, to], ...]}.
 */
export function layout(nodes, ids) {
  const local = new Map(ids.map((id, i) => [id, i])), n = ids.length;
  const cols = ids.map(id => Math.max(0, Number(nodes.get(id).fields.level ?? 0) - 1));
  const needs = ids.map(() => []), dependents = ids.map(() => []), inDegree = new Array(n).fill(0);
  ids.forEach((id, i) => {
    for (const need of requirementsOf(nodes.get(id), nodes)) {
      const p = local.get(need);
      if (p === undefined || p === i || needs[i].includes(p)) continue;
      needs[i].push(p); dependents[p].push(i); inDegree[i]++;
    }
  });
  const visited = new Array(n).fill(false), ready = [];
  for (let i = 0; i < n; i++) if (!inDegree[i]) ready.push(i);
  for (let processed = 0; processed < n;) {
    if (!ready.length) {
      let best = -1;
      for (let i = 0; i < n; i++) if (!visited[i] && (best < 0 || cols[i] < cols[best])) best = i;
      if (best < 0) break;
      ready.push(best);
    }
    const u = ready.shift();
    if (visited[u]) continue;
    visited[u] = true; processed++;
    for (const v of dependents[u]) {
      if (visited[v]) continue;
      if (cols[u] + 1 > cols[v]) cols[v] = cols[u] + 1;
      if (--inDegree[v] <= 0) ready.push(v);
    }
  }
  const used = [...new Set(cols)].sort((a, b) => a - b), remap = new Map(used.map((c, i) => [c, i]));
  const buckets = used.map(() => []);
  cols.forEach((c, i) => buckets[remap.get(c)].push(i));
  const field = (i, key) => nodes.get(ids[i]).fields[key];
  const byName = (a, b) => String(field(a, 'name')).localeCompare(String(field(b, 'name')), 'en', {sensitivity: 'base'});
  for (const bucket of buckets) bucket.sort((a, b) => Number(Boolean(field(b, 'is level upgrade'))) - Number(Boolean(field(a, 'is level upgrade')))
    || categoryOf(nodes.get(ids[a])).localeCompare(categoryOf(nodes.get(ids[b])), 'en', {sensitivity: 'base'}) || byName(a, b));
  const row = new Array(n).fill(0), barycentre = i => needs[i].length ? needs[i].reduce((sum, p) => sum + row[p], 0) / needs[i].length : 10000;
  for (let sweep = 0; sweep < 2; sweep++) {
    buckets.forEach(bucket => bucket.forEach((i, r) => { row[i] = r; }));
    for (const bucket of buckets.slice(1)) bucket.sort((a, b) => barycentre(a) - barycentre(b) || byName(a, b));
  }
  const columns = buckets.map(bucket => {
    const levels = bucket.map(i => Math.max(1, Number(field(i, 'level') ?? 0)));
    return {levels: [Math.min(...levels), Math.max(...levels)], ids: bucket.map(i => ids[i])};
  });
  const edges = ids.flatMap((id, i) => needs[i].map(p => [ids[p], id]));
  return {columns, edges};
}

/** The Roman numeral of a tech level, as the tree's columns name them. */
export const tier = level => ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'][level - 1] ?? String(level);

/** The file an ID was made in, and whether that is the base game's. */
export const madeIn = id => {
  const file = fileOf(id);
  return {file, base: baseFiles.includes(file)};
};
