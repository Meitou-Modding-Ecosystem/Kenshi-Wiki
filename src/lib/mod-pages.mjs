// The tables of a mod's wiki page, made from its data (scripts/mod-data/build.mjs writes src/data/mods/<mod>.json). docs/fcs-viewer.md "Mods".
import uwe from '../data/mods/uwe.json' with {type: 'json'};
import kaizo from '../data/mods/kaizo.json' with {type: 'json'};
import ser from '../data/mods/ser.json' with {type: 'json'};
import fu from '../data/mods/fu.json' with {type: 'json'};
import kuo from '../data/mods/kuo.json' with {type: 'json'};
import genesis from '../data/mods/genesis.json' with {type: 'json'};
import newWeaponsDisseminationMod from '../data/mods/new-weapons-dissemination-mod.json' with {type: 'json'};
import cre from '../data/mods/cre.json' with {type: 'json'};
import livingWorld from '../data/mods/living-world.json' with {type: 'json'};
import reactiveWorld from '../data/mods/reactive-world.json' with {type: 'json'};
import amputations from '../data/mods/amputations.json' with {type: 'json'};
import buildingVariety from '../data/mods/building-variety.json' with {type: 'json'};
import twr from '../data/mods/twr.json' with {type: 'json'};
import guildAndQuests from '../data/mods/guild-and-quests.json' with {type: 'json'};
import landmarkBanners from '../data/mods/landmark-banners.json' with {type: 'json'};
import storage from '../data/mods/storage.json' with {type: 'json'};
import husbandry from '../data/mods/husbandry.json' with {type: 'json'};
import bathhouse from '../data/mods/bathhouse.json' with {type: 'json'};
import {modById,mods,codeMods,getUrl,getWhere} from './fcs-mods.mjs';
import {mapHtml} from './world-map.mjs';

const data = {uwe, kaizo, ser, fu, kuo, genesis, 'new-weapons-dissemination-mod': newWeaponsDisseminationMod, cre, 'living-world': livingWorld, 'reactive-world': reactiveWorld, amputations, 'building-variety': buildingVariety, 'landmark-banners': landmarkBanners, 'guild-and-quests': guildAndQuests, twr, 'guild-and-quests': guildAndQuests, 'landmark-banners': landmarkBanners, storage, husbandry, bathhouse};
const number = new Intl.NumberFormat('en');
const escape = text => String(text ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const amount = value => value == null || value === '' ? '' : number.format(value);

// Each table's columns after the name: [heading, place in the row, 'number' or 'towns' (a list of [id, name] and how many more)]. A row is [id, name, changed, ...cells, mod it started in].
const tables = {
  settlements: [['Kind', 3], ['Faction', 4], ['Where', 5], ['Started in', 6]],
  factions: [['Started in', 3]],
  characters: [['Race', 3], ['Found at', 4, 'towns'], ['Started in', 5]],
  races: [['Started in', 3]],
  weapons: [['Type', 3], ['Value', 4, 'number'], ['Weight (kg)', 5, 'number'], ['Started in', 6]],
  armour: [['Value', 4, 'number'], ['Weight (kg)', 5, 'number'], ['Started in', 6]],
  items: [['Type', 3], ['Value', 4, 'number'], ['Weight (kg)', 5, 'number'], ['Started in', 6]],
  buildings: [['Started in', 3]],
  research: [['Tech level', 3, 'number'], ['Started in', 4]],
  // One file of a set of mods (data-mod-part).
  part: [['Kind', 3]],
};

// The page's overview bars: groups of record types.
const groups = [
  ['People', ['Character', 'AnimalCharacter', 'SquadTemplate', 'UniqueSquadTemplate', 'Race', 'RaceGroup', 'Head', 'Attachment', 'Stats', 'Personality', 'ColorData', 'LocationalDamage']],
  ['Items', ['Item', 'Weapon', 'Crossbow', 'GunData', 'Armour', 'LimbReplacement', 'Container', 'MapItem', 'NestItem', 'Artifacts', 'MaterialSpecsClothing', 'MaterialSpecsWeapon', 'WeaponManufacturer', 'VendorList', 'ItemPlacementGroup', 'ItemsCulture']],
  ['Factions and places', ['Faction', 'FactionTemplate', 'Town', 'FactionCampaign', 'DiplomaticAssaults', 'SingleDiplomaticAssault', 'WorldEventState', 'NewGameStartoff', 'BiomeGroup', 'Biomes', 'Weather', 'Season', 'EnvironmentResources', 'Constants', 'Road', 'FoliageBuilding', 'FoliageLayer', 'FoliageMesh', 'WildlifeBirds']],
  ['Buildings', ['Building', 'BuildingPart', 'BuildingFunctionality', 'BuildingsSwap', 'RepeatableBuildingPartSlot', 'FarmData', 'FarmPart', 'Light', 'CharacterPhysicsAttachment']],
  ['Research', ['Research']],
  ['Behaviour and talk', ['AiPackage', 'AiTask', 'DaySchedule', 'DialoguePackage', 'Dialogue', 'CombatTechnique', 'Animation', 'AnimalAnimation', 'AnimationFile']],
  ['Materials and effects', ['MaterialSpec', 'MaterialSpecsCollection', 'Effect', 'EffectFogVolume', 'AmbientSound']],
];

/** The HTML that replaces one of a mod page's slots: data-mod-table, data-mod-part, data-mod-counts or data-mod-merged, each with data-mod naming the mod. */
export function modSlotHtml(slot, href) {
  if (slot.is('[data-mod-index]')) return indexHtml(slot.attr('data-mod-index'), href);
  const mod = modById(slot.attr('data-mod')), mine = data[mod?.id];
  if (!mine) throw Error('No data for mod ' + slot.attr('data-mod'));
  if (slot.is('[data-mod-counts]')) return countsHtml(mine);
  if (slot.is('[data-mod-merged]')) return mergedHtml(mine);
  if (slot.is('[data-mod-part]')) return partHtml(mod, mine, slot.attr('data-mod-part'), href);
  return tableHtml(mod, mine, slot.attr('data-mod-table'), href);
}

export function tableHtml(mod, mine, name, href, list = name) {
  const columns = tables[name], rows = mine.tables[name];
  if (!columns || !rows) throw Error('No table ' + name + ' for mod ' + mod.id);
  const viewer = id => href('/fcs-viewer') + '?mod=' + mod.id + '&id=' + encodeURIComponent(id);
  const head = ['Name', ...columns.map(([heading]) => heading)].map(h => '<th scope="col">' + escape(h) + '</th>').join('');
  const body = rows.map(row => '<tr data-kind="' + (row[2] ? 'changed' : 'new') + '"><td><a href="' + escape(viewer(row[0])) + '">' + escape(row[1]) + '</a> ' +
    (row[2] ? '<span class="mod-kind changed">Changed</span>' : '<span class="mod-kind new">New</span>') + '</td>' +
    columns.map(([, at, kind]) => '<td' + (kind === 'number' ? ' class="num"' : '') + '>' + cell(row[at], kind, viewer) + '</td>').join('') + '</tr>').join('');
  const changed = rows.filter(row => row[2]).length;
  // Left out of the wiki's search: a search for a base game place or item should find its own page, not every mod table that names it.
  return placesMap(mod, mine, name, rows, viewer) + '<div class="mod-table" data-pagefind-ignore data-mod-list="' + escape(list) + '"><p class="mod-table-count">' + number.format(rows.length - changed) + ' new, ' + number.format(changed) +
    ' changed from the base game.</p><table><thead><tr>' + head + '</tr></thead><tbody>' + body + '</tbody></table></div>';
}

/** Over the settlements table, the world map with an X for each of them that the level files place (`at`, scripts/mod-data/build.mjs). */
function placesMap(mod, mine, name, rows, viewer) {
  if (name !== 'settlements' || !mine.at) return '';
  const marks = rows.filter(row => mine.at[row[0]]).map(row => ({xz: mine.at[row[0]], name: row[1], href: viewer(row[0]), id: row[0]}));
  return mapHtml(marks, {label: 'a place in ' + mod.short});
}

/** One file of a set of mods: what it adds and changes, as a table. */
export function partHtml(mod, mine, file, href) {
  const rows = mine.parts?.[file];
  if (!rows) throw Error('No part ' + file + ' for mod ' + mod.id);
  return tableHtml(mod, {tables: {part: rows}}, 'part', href, file);
}

function cell(value, kind, viewer) {
  if (kind === 'number') return escape(amount(value));
  if (kind !== 'towns') return escape(value);
  const more = value.at(-1), towns = value.slice(0, -1);
  return towns.map(([id, name]) => '<a href="' + escape(viewer(id)) + '">' + escape(name) + '</a>').join(', ') + (more ? ' and ' + number.format(more) + ' more' : '');
}

export function countsHtml(mine) {
  const bars = groups.map(([label, types]) => {
    const counts = types.map(type => mine.counts[type] ?? [0, 0]);
    return [label, counts.reduce((n, c) => n + c[0], 0), counts.reduce((n, c) => n + c[1], 0)];
  });
  const listed = new Set(groups.flatMap(([, types]) => types)), left = Object.keys(mine.counts).filter(type => !listed.has(type));
  if (left.length) throw Error('Types missing from the overview groups: ' + left.join(', '));
  const most = Math.max(...bars.map(([, a, b]) => a + b));
  return '<div class="mod-bars">' + bars.map(([label, added, changed]) => '<div class="mod-bar"><span>' + escape(label) + '</span><span class="mod-track" aria-hidden="true">' +
    '<span class="new" style="width:' + (added / most * 100).toFixed(2) + '%"></span><span class="changed" style="width:' + (changed / most * 100).toFixed(2) + '%"></span></span>' +
    '<span class="mod-bar-value">' + number.format(added) + ' new, ' + number.format(changed) + ' changed</span></div>').join('') + '</div>';
}

export function mergedHtml(mine) {
  return '<table class="mod-merged"><thead><tr><th scope="col">Mod</th><th scope="col">Entries in it</th></tr></thead><tbody>' +
    mine.merged.map(([name, n]) => '<tr><td>' + escape(name) + '</td><td class="num">' + number.format(n) + '</td></tr>').join('') + '</tbody></table>';
}


/** The list of mods (the mods site's home): one row per data mod or per code mod, with what it does, its author, its page and, for a data mod,
 * its entries in the viewer. A data mod made for MeitouClient says so. */
export function indexHtml(kind, href) {
  const list = kind === 'code' ? codeMods : mods;
  const rows = list.map(mod => '<tr><th scope="row"><a href="' + escape(href(mod.page)) + '">' + escape(mod.name) + '</a>'
    + (kind !== 'code' && mod.meitou ? ' <span class="mod-tag">MeitouClient</span>' : '') + '</th><td>' + escape(mod.about ?? '') + '</td><td>' + escape(mod.author) + '</td><td>'
    + (kind === 'code' ? '' : '<a href="' + escape(href('/fcs-viewer') + '?mod=' + mod.id) + '">Entries</a> · ') + '<a href="' + escape(getUrl(mod)) + '">' + getWhere(mod) + '</a></td></tr>');
  return '<div class="table-scroll"><table class="mod-table mod-index"><thead><tr><th scope="col">Mod</th><th scope="col">What it does</th><th scope="col">Author</th><th scope="col">Links</th></tr></thead><tbody>' + rows.join('') + '</tbody></table></div>';
}
