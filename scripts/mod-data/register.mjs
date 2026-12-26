// Lists a new mod on the wiki and drafts its page, for Add-WikiMod.ps1 (docs/fcs-viewer.md "Adding a mod from the Workshop").
//   node scripts/mod-data/register.mjs entry <spec.json> [root]   lists the mod: src/lib/fcs-mods.mjs, its route, the viewer page's Mods line
//   node scripts/mod-data/register.mjs page <mod id> [root]       after build.mjs: adds its data to src/lib/mod-pages.mjs and drafts its page
// A spec is {id, name, short, author, file (a name or a list), workshop, updated, slug, under?, sample?, code?}; code: true lists a code mod, with a page and no data.
// Both steps refuse to run twice for the same mod and leave every file as it was when anything is missing.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';

const files = {
  mods: 'src/lib/fcs-mods.mjs', pages: 'src/lib/mod-pages.mjs', routes: 'src/lib/utility-routes.mjs', config: 'src/content.config.ts',
  viewer: 'src/content/site/fcs-viewer.md',
};
const quote = text => "'" + String(text).replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "'";
const literal = value => Array.isArray(value) ? '[' + value.map(quote).join(', ') + ']' : typeof value === 'number' ? String(value) : quote(value);

/** The file's text with `marker` replaced by `text`, which must appear exactly once. */
function replaceOnce(text, marker, replacement, file) {
  const at = text.indexOf(marker);
  if (at < 0 || text.indexOf(marker, at + 1) >= 0) throw Error(file + ': expected one ' + JSON.stringify(marker));
  return text.slice(0, at) + replacement + text.slice(at + marker.length);
}

/** Checks a spec and fills in what can be derived. */
export function checkSpec(spec) {
  for (const key of ['id', 'name', 'author', 'workshop', 'updated', 'slug']) if (!spec[key]) throw Error('The spec needs ' + key);
  if (!/^[a-z][a-z0-9-]*$/.test(spec.id)) throw Error('A mod id is lower-case letters, digits and hyphens: ' + spec.id);
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(spec.slug)) throw Error('A page slug is lower-case words joined by hyphens: ' + spec.slug);
  if (!/^\d+$/.test(spec.workshop)) throw Error('A Workshop id is digits: ' + spec.workshop);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(spec.updated)) throw Error('updated is a date, YYYY-MM-DD: ' + spec.updated);
  if (!spec.code && !spec.file) throw Error('The spec needs file, the .mod file name (or names)');
  // Names come from the Workshop and the .mod file, which anyone writes, and go into the page's Markdown, where HTML would run.
  for (const key of ['name', 'short', 'author']) if (spec[key] != null && /[<>\u0000-\u001f\u007f]/u.test(spec[key])) throw Error('The ' + key + ' has < > or a control character: give it plainly (-' + key[0].toUpperCase() + key.slice(1) + '): ' + JSON.stringify(spec[key]));
  return {...spec, short: spec.short || spec.name, page: '/mods/' + spec.slug};
}

/** The line of src/lib/fcs-mods.mjs that lists the mod. */
export function modLine(spec) {
  const keys = spec.code ? ['id', 'name', 'author', 'workshop', 'updated', 'page'] : ['id', 'name', 'short', 'author', 'file', 'workshop', 'updated', 'page', 'under', 'sample'];
  return '  {' + keys.filter(key => spec[key] != null && !(Array.isArray(spec[key]) && !spec[key].length)).map(key => key + ': ' + literal(spec[key])).join(', ') + '},\n';
}

/** Lists the mod: its entry, its route, its page id and, for a data mod, a link on the viewer page. */
export function registerEntry(spec, root = '.') {
  spec = checkSpec(spec);
  const read = file => fs.readFileSync(path.join(root, file), 'utf8');
  const out = {};
  let mods = read(files.mods);
  if (new RegExp("\\bid: '" + spec.id + "'").test(mods)) throw Error(spec.id + ' is already listed in ' + files.mods);
  if (mods.includes("workshop: '" + spec.workshop + "'")) throw Error('Workshop item ' + spec.workshop + ' is already listed in ' + files.mods);
  // Each list ends with its own "];": the data mods' first, then the code mods'.
  const list = spec.code ? 'export const codeMods = [' : 'export const mods = [';
  const start = mods.indexOf(list);
  if (start < 0) throw Error(files.mods + ': no ' + list);
  const end = mods.indexOf('\n];', start);
  out[files.mods] = mods.slice(0, end + 1) + modLine(spec) + mods.slice(end + 1);

  const id = 'mod-' + spec.slug;
  const route = "{id:'" + id + "',path:'" + spec.page + "',title:" + JSON.stringify(spec.name + ' (mod)') + ",provenance:'original',renderer:'mod'}";
  const routes = read(files.routes);
  if (routes.includes("path:'" + spec.page + "'")) throw Error(spec.page + ' already has a route');
  out[files.routes] = replaceOnce(routes, "{id:'mod-universal-wasteland-expansion'", route + ", {id:'mod-universal-wasteland-expansion'", files.routes);
  out[files.config] = replaceOnce(read(files.config), "'mod-universal-wasteland-expansion'", "'mod-universal-wasteland-expansion','" + id + "'", files.config);

  if (!spec.code) {
    // The Mods line of the viewer page links every mod with viewer data (tests/fcs-viewer.test.mjs); a new one goes before Kenshi Genesis' samples.
    const viewer = read(files.viewer), line = viewer.split('\n').find(l => l.startsWith('- **Mods:**'));
    if (!line) throw Error(files.viewer + ': no Mods line');
    const link = '[' + spec.name + '](/fcs-viewer?mod=' + spec.id + ')';
    const updated = line.includes(' and samples of ') ? line.replace(' and samples of ', ', ' + link + ' and samples of ') : line.replace(/\) and \[/, '), ' + link + ' and [');
    if (updated === line) throw Error(files.viewer + ': could not add ' + spec.name + ' to the Mods line');
    out[files.viewer] = viewer.replace(line, updated);
  }
  const astro = 'src/pages/mods/' + spec.slug + '.astro';
  if (fs.existsSync(path.join(root, astro))) throw Error(astro + ' already exists');
  out[astro] = "---\nimport ModArticle from '../../components/ModArticle.astro';\n---\n<ModArticle id=\"" + spec.id + '"/>\n';
  if (spec.code) out['src/content/site/mods/' + spec.slug + '.md'] = codePage(spec);
  for (const [file, text] of Object.entries(out)) fs.writeFileSync(path.join(root, file), text);
  return Object.keys(out);
}

const headings = {settlements: 'Settlements', factions: 'Factions', characters: 'Characters', races: 'Races', weapons: 'Weapons', armour: 'Armour', items: 'Items', buildings: 'Buildings', research: 'Research'};
const notes = {
  settlements: "Where gives the distance and direction from the nearest base game town. Nests and town overrides are left out of this table; the data viewer lists them under Towns and places.",
  characters: "Unique characters. Found at names the towns whose squads they belong to; a character with none there arrives with a world event or a faction's campaign instead. The data viewer lists every character, and for each one the squad it is with.",
  weapons: 'Most valuable first.', armour: 'Most valuable first.', items: 'Most valuable first.',
};
const date = updated => new Date(updated + 'T00:00:00Z').toLocaleDateString('en-GB', {day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC'});
const frontmatter = (spec, description) => '---\npageId: mod-' + spec.slug + '\ntitle: ' + JSON.stringify(spec.name + ' (mod)') + '\ndescription: ' + JSON.stringify(description) + '\n---\n\n';

/** A code mod's page: what can be said without its data. */
export function codePage(spec) {
  return frontmatter(spec, 'The ' + spec.name + ' code mod for Kenshi, by ' + spec.author + ' on the Steam Workshop.') +
    spec.name + ' is a code mod for Kenshi by ' + spec.author + ' on the [Steam Workshop](https://steamcommunity.com/sharedfiles/filedetails/?id=' + spec.workshop + '). What it does is in its code, so the data viewer has no entries for it.\n';
}

/** A data mod's draft page from its built data (src/data/mods/<id>.json): every table that has rows, its files and the mods it merged. */
export function dataPage(spec, data) {
  const files = [spec.file].flat().map(file => file.replace(/\.mod$/, ''));
  const kept = data.records, all = data.all;
  let text = frontmatter(spec, 'What the ' + spec.name + ' mod adds to Kenshi and changes in it, read from its own data, with every entry in the data viewer.') +
    spec.name + ' is a mod for Kenshi by ' + spec.author + ' on the [Steam Workshop](https://steamcommunity.com/sharedfiles/filedetails/?id=' + spec.workshop + ').' +
    (spec.under?.length ? ' It is built on ' + spec.under.map(file => file.replace(/\.mod$/, '')).join(', then ') + ', which load before it in that order.' : '') + '\n\n' +
    'Everything on this page is read from the mod\'s own data ' + (files.length > 1 ? files.length + ' files' : 'file') + ' (' + all.toLocaleString('en') + ' entries, version of ' + date(spec.updated) + '). ' +
    'The lines characters speak are left out, as they are for the base game. That leaves ' + kept.toLocaleString('en') + ' entries, and each one opens in the [data viewer](/fcs-viewer?mod=' + spec.id + ').\n\n' +
    '## Overview\n\nEntries ' + spec.short + ' adds (new) or changes in the base game (changed):\n\n<div data-mod="' + spec.id + '" data-mod-counts></div>\n';
  for (const [name, heading] of Object.entries(headings)) if (data.tables[name]?.length)
    text += '\n## ' + heading + '\n\n' + (notes[name] ? notes[name] + '\n\n' : '') + '<div data-mod="' + spec.id + '" data-mod-table="' + name + '"></div>\n';
  if (files.length > 1) text += '\n## Its files\n\nWhat each file makes, in load order.\n' + files.map(file => '\n### ' + file + '\n\n<div data-mod="' + spec.id + '" data-mod-part="' + file.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/'/g, '&#39;') + '"></div>\n').join('');
  if (data.merged?.length) text += '\n## Merged mods\n\n' + spec.short + ' takes other mods into its own file. An entry keeps the ID of the mod it was first made in, which the tables above show as *Started in*.\n\n<div data-mod="' + spec.id + '" data-mod-merged></div>\n';
  return text + '\n## In the data viewer\n\nPick *' + spec.name + ' (mod)* in the [data viewer](/fcs-viewer?mod=' + spec.id + ') to search all of its entries. An entry it changes shows each changed value beside the ' + (spec.under?.length ? 'one before it' : "base game's") + '.\n';
}

/** After build.mjs: imports the mod's data for its page and writes the draft page. */
export async function registerPage(id, root = '.') {
  const {mods} = await import(pathToFileURL(path.resolve(root, files.mods)).href + '?' + Date.now());
  const found = mods.find(mod => mod.id === id);
  if (!found) throw Error(id + ' is not listed in ' + files.mods + ' (run the entry step first)');
  const spec = {...found, slug: found.page.replace('/mods/', '')};
  const dataFile = path.join(root, 'src/data/mods', id + '.json');
  if (!fs.existsSync(dataFile)) throw Error('No ' + dataFile + ' (run build.mjs first)');
  const data = JSON.parse(fs.readFileSync(dataFile, 'utf8'));
  const variable = id.replace(/-([a-z0-9])/g, (_, c) => c.toUpperCase());
  let pages = fs.readFileSync(path.join(root, files.pages), 'utf8');
  if (pages.includes("'../data/mods/" + id + ".json'")) throw Error(id + ' is already in ' + files.pages);
  // The new import goes just above the registry's, whatever that one names.
  const registry = pages.match(/^import \{[^}]*\} from '\.\/fcs-mods\.mjs';$/m)?.[0] ?? "import {modById} from './fcs-mods.mjs';";
  pages = replaceOnce(pages, registry, 'import ' + variable + " from '../data/mods/" + id + ".json' with {type: 'json'};\n" + registry, files.pages);
  pages = pages.replace(/^const data = \{([^}]*)\};$/m, (_, names) => 'const data = {' + names + ', ' + (variable === id ? id : "'" + id + "': " + variable) + '};');
  if (!pages.includes(variable + '};') && !pages.includes(': ' + variable + '}')) throw Error(files.pages + ': could not add ' + id + ' to its data');
  const page = path.join(root, 'src/content/site', spec.page + '.md');
  if (fs.existsSync(page)) throw Error(page + ' already exists');
  fs.writeFileSync(path.join(root, files.pages), pages);
  fs.writeFileSync(page, dataPage(spec, data));
  return [files.pages, path.relative(root, page).replace(/\\/g, '/')];
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [step, arg, root = '.'] = process.argv.slice(2);
  if (step === 'entry') console.log(registerEntry(JSON.parse(fs.readFileSync(arg, 'utf8')), root).join('\n'));
  else if (step === 'page') console.log((await registerPage(arg, root)).join('\n'));
  else { console.error('Usage: node scripts/mod-data/register.mjs entry <spec.json> [root] | page <mod id> [root]'); process.exit(2); }
}
