import {createHash} from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {writePack} from '../src/lib/fcs-packs.mjs';

// About ten pictures. A bigger pack saves few more files, and a page showing unrelated entries would load much that it does not show.
const packSize = 128 * 1024;

/** Puts the data viewer's pictures in a built site into packs and renames them in its data, to keep the site within the hosting's file limit. */
export function packPictures(site) {
  const folder = path.join(site, 'fcs-viewer'), page = fs.readFileSync(path.join(site, 'fcs-viewer.html'), 'utf8');
  const pictureFile = name => path.join(folder, 'pictures', name + '.webp');
  // The base game's data and each mod's (scripts/mod-data), which share the pictures folder.
  const mods = path.join(folder, 'mods');
  const sets = [path.join(folder, 'data'), ...(fs.existsSync(mods) ? fs.readdirSync(mods).sort().map(mod => path.join(mods, mod)) : [])].map(data => {
    const readJson = file => JSON.parse(fs.readFileSync(path.join(data, file), 'utf8'));
    const index = readJson('index.json');
    return {data, index, types: new Map(index.types.map(type => [type + '.json', readJson(type + '.json')]))};
  });

  // Neighbours in a list share packs: first what the lists show, then the rest entry by entry. The page's own pictures stay files.
  const order = sets.flatMap(({index, types}) => {
    const entries = [...types.values()].flatMap(records => Object.values(records));
    return [...index.records.map(row => row[3]).filter(Boolean), ...entries.flatMap(entry => (entry.pictures ?? []).map(([, name]) => name))];
  });
  const names = [...new Set(order)].filter(name => !page.includes('/fcs-viewer/pictures/' + name + '.webp'));

  const places = new Map();
  let pack = [], size = 0;
  const close = () => {
    if (!pack.length) return;
    const bytes = writePack(pack.map(([, picture]) => picture)), name = createHash('sha256').update(bytes).digest('hex').slice(0, 12);
    fs.writeFileSync(path.join(folder, 'pictures', name + '.pack'), bytes);
    pack.forEach(([picture], i) => places.set(picture, name + '.' + i));
    pack = [];
    size = 0;
  };
  for (const name of names) {
    const picture = fs.readFileSync(pictureFile(name));
    if (size + picture.length > packSize) close();
    pack.push([name, picture]);
    size += picture.length;
  }
  close();

  const renamed = name => places.get(name) ?? name;
  for (const {data, index, types} of sets) {
    for (const row of index.records) if (row[3]) row[3] = renamed(row[3]);
    for (const entry of [...types.values()].flatMap(records => Object.values(records))) {
      for (const picture of entry.pictures ?? []) picture[1] = renamed(picture[1]);
      if (entry.borrowed) entry.borrowed[0] = renamed(entry.borrowed[0]);
    }
    for (const [file, content] of [['index.json', index], ...types]) fs.writeFileSync(path.join(data, file), JSON.stringify(content));
  }
  for (const name of names) fs.rmSync(pictureFile(name));
  return {pictures: names.length, packs: new Set([...places.values()].map(place => place.split('.')[0])).size};
}
