// The exporter's pictures as the viewer shows them: gathered from its output folders, converted to WebP named by content. Used by build-data.mjs for the
// base game and by scripts/mod-data/pictures.mjs for a mod. See docs/fcs-viewer.md.
import {createHash} from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const readJson = file => JSON.parse(fs.readFileSync(file, 'utf8'));
// Names.cs names a character's file after its record in the same way.
const safe = id => [...id].map(c => /[A-Za-z0-9._-]/.test(c) ? c : '_').join('');

/** Every wanted record's pictures as [caption, WebP name], what shows the whole thing first. `typeOf(id)` gives a record's type. */
export async function gatherPictures(ids, typeOf, {objects, characters, heads, icons}, pictureFolder) {
  const wanted = new Map(ids.map(id => [id, []]));
  const add = (id, caption, source, size) => wanted.get(id)?.push({caption, source, size});
  for (const id of ids) {
    const file = path.join(characters, safe(id) + '.png');
    if (fs.existsSync(file)) add(id, 'Appearance', file, 480);
  }

  // A head's textures mean little by themselves: the head drawn with them comes first.
  for (const [id, entries] of Object.entries(readJson(path.join(heads, 'heads.json')))) for (const entry of entries) add(id, entry.field, path.join(heads, entry.file), 480);

  const drawn = readJson(path.join(objects, 'pictures.json')), isTexture = entry => entry.file.startsWith('t');
  for (const [id, entries] of Object.entries(drawn)) for (const entry of entries.filter(e => !isTexture(e))) add(id, entry.field || 'Model', path.join(objects, entry.file), 480);
  // icons: a folder in the icons format, or a list of them (MeitouClient's icons command, the exporter's weapons command).
  for (const folder of [icons].flat().filter(Boolean)) for (const icon of readJson(path.join(folder, 'icons.json'))) {
    if (icon.variants) for (const v of icon.variants) add(icon.stringId, weaponCaption(v), path.join(folder, v.file), 512);
    else if (icon.file) add(icon.stringId, 'Icon', path.join(folder, icon.file), 512);
  }
  for (const [id, entries] of Object.entries(drawn)) for (const entry of entries.filter(isTexture)) add(id, entry.field, path.join(objects, entry.file), 256);

  const sources = new Map([...wanted.values()].flat().map(p => [p.source, p.size])), names = await convert(sources, pictureFolder);
  return new Map([...wanted].map(([id, list]) => [id, ordered(typeOf(id), list.map(p => [p.caption, names.get(p.source)]).filter(p => p[1]))]));
}

/** A weapon icon's caption: whose model it is, or for one drawn in the finish every weapon is shown with (scripts/fcs-export/WeaponPictures.cs), whose finish. */
export const weaponCaption = v => v.assumed ? 'Shown with ' + v.manufacturer + "'s finish" : [v.manufacturer, v.modelName].filter(Boolean).join(': ');

/** What shows the thing itself first and each picture once. A weapon's blade gets its look from its maker, so only its icons and sheath are right: out of
 * its sheath first, then the sheath. A weapon with no model at all (martial arts bindings) shows its flat inventory icon. */
export function ordered(type, list) {
  const rank = ([caption]) => /normal|mask|metalness/i.test(caption) ? 2 : /^(live ammo|extra mesh)/.test(caption) ? 1 : 0, seen = new Set();
  if (type === 'Weapon') {
    const shown = [...list.filter(p => p[0].includes(': ') || p[0].startsWith('Shown with ')), ...list.filter(p => p[0] === 'sheath')];
    list = shown.length ? shown : list.filter(p => p[0] === 'icon').map(([, file]) => ['Icon', file]);
  }
  return list.filter(([, file]) => !seen.has(file) && seen.add(file)).sort((a, b) => rank(a) - rank(b));
}

/** Converts each picture to WebP, named by its content so that an unchanged one keeps its address. */
async function convert(sources, pictureFolder) {
  fs.mkdirSync(pictureFolder, {recursive: true});
  const names = new Map(), queue = [...sources];
  const worker = async () => {
    for (let next = queue.pop(); next; next = queue.pop()) {
      const [source, size] = next;
      if (!fs.existsSync(source)) { console.warn('missing picture', source); continue; }
      const data = await sharp(source).resize(size, size, {fit: 'inside', withoutEnlargement: true}).webp({quality: 80, alphaQuality: 90, effort: 5}).toBuffer();
      const name = createHash('sha256').update(data).digest('hex').slice(0, 12);
      fs.writeFileSync(path.join(pictureFolder, name + '.webp'), data);
      names.set(source, name);
    }
  };
  await Promise.all(Array.from({length: 4}, worker));
  return names;
}

/** The lists whose first entry with a picture lends it to a record that has none: a squad's leader, what a research unlocks. */
export const thumbFrom = {
  SquadTemplate: ['leader', 'squad', 'squad2', 'animals', 'choosefrom list', 'building'], UniqueSquadTemplate: ['leader', 'squad'], NewGameStartoff: ['squad'],
  Research: ['enable buildings', 'enable armour', 'enable weapon type', 'enable crossbow', 'enable robotics', 'enable backpack', 'enable item', 'improve buildings', 'blueprint item'],
  FoliageLayer: ['meshes', 'grass'], FarmData: ['plants'], BuildingsSwap: ['replace with'], VendorList: ['items', 'clothing', 'weapons', 'crossbows', 'robotics', 'containers', 'maps'],
  ItemPlacementGroup: ['items', 'clothing', 'weapons'], BuildingFunctionality: ['produces', 'consumes'],
};
/** Types listed by their icon first, when they have one. */
export const iconFirst = new Set(['Item', 'Weapon', 'Armour', 'Crossbow', 'LimbReplacement', 'Container', 'MapItem', 'NestItem']);

/** The pictures the mods' data uses, as file names in the picture folder: kept when the base game's pictures are made again. */
export function modPictureFiles(modsFolder) {
  const used = new Set();
  if (!fs.existsSync(modsFolder)) return used;
  for (const mod of fs.readdirSync(modsFolder)) for (const file of fs.readdirSync(path.join(modsFolder, mod))) {
    const data = readJson(path.join(modsFolder, mod, file));
    if (file === 'index.json') { for (const row of data.records) if (row[3]) used.add(row[3] + '.webp'); continue; }
    for (const entry of Object.values(data)) for (const [, name] of entry.pictures ?? []) used.add(name + '.webp');
  }
  return used;
}

/** The pictures the base game's data uses (public/fcs-viewer/data), as file names in the picture folder. */
export function basePictureFiles(dataFolder) {
  const used = new Set(), index = readJson(path.join(dataFolder, 'index.json'));
  for (const row of index.records) if (row[3]) used.add(row[3] + '.webp');
  for (const type of index.types) for (const entry of Object.values(readJson(path.join(dataFolder, type + '.json')))) for (const [, name] of entry.pictures ?? []) used.add(name + '.webp');
  return used;
}
