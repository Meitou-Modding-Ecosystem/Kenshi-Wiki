/** Text as it is compared: no accents, no case, single spaces. */
export const fold = text => text.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim();

/**
 * The index rows ([id, name, type position, picture]) that hold every word of the query in their name or id, best first: the name itself, names
 * starting with the query, names with a word starting with it, the rest. Rows that match alike keep the index's order.
 */
export function search(rows, query, type = -1) {
  const wanted = fold(query), words = wanted.split(' ').filter(Boolean);
  const found = [];
  for (const row of rows) {
    if (type >= 0 && row[2] !== type) continue;
    if (!words.length) { found.push([0, row]); continue; }

    const name = fold(row[1]), id = row[0].toLowerCase();
    if (!words.every(word => name.includes(word) || id.includes(word))) continue;

    found.push([name === wanted || id === wanted ? 0 : name.startsWith(wanted) ? 1 : (' ' + name).includes(' ' + wanted) ? 2 : 3, row]);
  }
  return found.sort((a, b) => a[0] - b[0]).map(([, row]) => row);
}

/** The wiki article an entry's name is the title of, as its path; of several, none is known to be the right one. */
export function articleFor(name, titles) {
  const wanted = fold(name), paths = new Set(titles.filter(([title]) => fold(title) === wanted).map(([, path]) => path));
  return paths.size === 1 ? [...paths][0] : null;
}

/** A stored colour (0xRRGGBB) as CSS, if the value is one: the FCS keeps them as whole numbers in fields named so. */
export function colour(key, value) {
  return /colou?r/i.test(key) && Number.isInteger(value) && value > 255 && value <= 0xffffff ? '#' + value.toString(16).padStart(6, '0') : null;
}
