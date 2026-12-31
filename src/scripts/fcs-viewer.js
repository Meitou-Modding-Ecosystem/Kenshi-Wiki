import {typeLabels,articleTypes,sortedTypeGroups} from '../lib/fcs-types.mjs';
import {search,articleFor,colour} from '../lib/fcs-search.mjs';
import {placeInPack,readPack} from '../lib/fcs-packs.mjs';
import {mods,getUrl,getWhere} from '../lib/fcs-mods.mjs';
import {loadTitles} from './title-search.js';
import {mapElement,enableMapSizes} from '../lib/world-map.mjs';

enableMapSizes();
const page = 120, listed = 24;
const form = document.querySelector('#fcs-search'), query = document.querySelector('#fcs-query'), typeSelect = document.querySelector('#fcs-type'), modSelect = document.querySelector('#fcs-mod');
const status = document.querySelector('#fcs-status'), view = document.querySelector('#fcs-view'), types = document.querySelector('#fcs-types');
const scroller = document.querySelector('#reading'), pageTitle = document.title, count = new Intl.NumberFormat('en');
// index and byId are the data shown: the base game's, or a mod's (mod). baseIndex and baseById are the base game's, which a mod's entries link into.
let index, byId, baseIndex, baseById, mod = null, shown = 0;
const loaded = new Map();

/** An element with its attributes and children; text is only ever set as text, never as HTML. */
function el(name, attributes = {}, ...children) {
  const node = document.createElement(name);
  for (const [key, value] of Object.entries(attributes)) if (value != null && value !== false) node.setAttribute(key, value === true ? '' : value);
  node.append(...children.flat().filter(child => child != null));
  return node;
}

async function getJson(file) {
  const response = await fetch('/fcs-viewer/' + file + '.json');
  if (!response.ok) throw Error(file + ': ' + response.status);
  return response.json();
}
/** A file is asked for once; one that failed is asked for again the next time. */
function load(file) {
  if (!loaded.has(file)) loaded.set(file, getJson(file).catch(error => { loaded.delete(file); throw error; }));
  return loaded.get(file);
}
/** A data file of the base game, or of the mod shown. */
const dataFile = file => (mod ? 'mods/' + mod.id + '/' : 'data/') + file;
async function loadIndex() {
  baseIndex ??= await load('data/index');
  baseById ??= new Map(baseIndex.records.map(row => [row[0], row]));
  if (!mod) { index = baseIndex; byId = baseById; return; }
  const own = await load(dataFile('index'));
  if (index !== own) { index = own; byId = new Map(own.records.map(row => [row[0], row])); }
}

const typeOf = row => index.types[row[2]];
/** A mod's entry opens in the mod's data, any other in the base game's. */
const entryUrl = id => '/fcs-viewer?' + (mod && byId?.has(id) ? 'mod=' + mod.id + '&' : '') + 'id=' + encodeURIComponent(id);
const listUrl = (type = '') => '/fcs-viewer' + (mod || type ? '?' : '') + [mod ? 'mod=' + mod.id : '', type ? 'type=' + type : ''].filter(Boolean).join('&');
/** In a mod's data, whether an entry is the mod's own or changes one of the base game's. */
const kindOf = row => row[4] ? (mod.under && !baseById.has(row[0]) ? 'Changes a mod it is built on' : 'Changes the base game') : carried(row[0]) ? 'Carried by ' + mod.short + ' from another mod' : 'New in ' + mod.short;

/** In a mod's data, whether a new entry was first made in another mod's file (its ID ends with that file's name) that the mod carries a copy of. */
const carried = id => !/-(gamedata\.base|rebirth\.mod|Newwworld\.mod|Dialogue\.mod)$/.test(id) && ![mod.file].flat().some(file => id.endsWith('-' + file));
/** An id for a heading the viewer draws, so that it can be linked to as page#id. */
const headingId = title => title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** A picture that loads when it comes near the view. */
function picture(name, alt = '') {
  const image = el('img', {alt, loading: 'lazy', decoding: 'async'}), place = placeInPack(name);
  if (place) { packed.set(image, place); near.observe(image); } else image.src = '/fcs-viewer/pictures/' + name + '.webp';
  return image;
}
const packs = new Map(), packed = new WeakMap();
// On a wide window the article scrolls by itself, on a phone the page does: scrollMargin is for the first, rootMargin for the second.
const near = new IntersectionObserver(seen => { for (const {isIntersecting, target} of seen) if (isIntersecting) { near.unobserve(target); unpack(target); } }, {rootMargin: '600px', scrollMargin: '600px'});

/** Gives an image its picture's address, and the link around it the same. A pack is asked for once; one that failed is asked for again the next time. */
async function unpack(image) {
  const [pack, place] = packed.get(image);
  if (!packs.has(pack)) packs.set(pack, getPack(pack).catch(() => { packs.delete(pack); return []; }));
  const address = (await packs.get(pack))[place];
  if (!address) return;
  image.src = address;
  image.closest('a[target]')?.setAttribute('href', address);
}
async function getPack(pack) {
  const response = await fetch('/fcs-viewer/pictures/' + pack + '.pack');
  if (!response.ok) throw Error(pack + ': ' + response.status);
  return readPack(await response.arrayBuffer()).map(bytes => URL.createObjectURL(new Blob([bytes], {type: 'image/webp'})));
}
const thumb = row => el('span', {class: 'fcs-thumb'}, row?.[3] ? picture(row[3]) : null);

/** One entry as a tile that opens it. */
function tile(row, note = mod ? typeLabels[typeOf(row)] + ' · ' + kindOf(row) : typeLabels[typeOf(row)], pictured = true) {
  return el('li', {}, el('a', {class: 'fcs-tile', href: entryUrl(row[0])}, pictured ? thumb(row) : null, el('span', {class: 'fcs-name'}, row[1] || row[0]), el('span', {class: 'fcs-note'}, note)));
}

/** A list that shows its first items and a button for the next ones. */
function growing(items, draw, size, attributes = {class: 'fcs-tiles'}, tag = 'ul') {
  const list = el(tag, attributes), box = el('div', {}, list);
  let at = 0;
  const more = el('button', {type: 'button', class: 'fcs-more'});
  const grow = () => {
    const first = at;
    list.append(...items.slice(at, at + size).map(draw));
    at = Math.min(at + size, items.length);
    more.textContent = 'Show ' + count.format(Math.min(size, items.length - at)) + ' more of ' + count.format(items.length);
    if (at >= items.length) more.remove();
    return list.children[first];
  };
  grow();
  if (at < items.length) box.append(more);
  more.addEventListener('click', () => { const next = grow(); size = Math.max(size, page); (next?.querySelector('a') ?? next)?.focus?.({preventScroll: true}); });
  return box;
}

function showList(text, type) {
  const typeAt = type ? index.types.indexOf(type) : -1;
  // A type the shown data has none of lists nothing, not everything.
  const rows = type && typeAt < 0 ? [] : search(index.records, text, typeAt), label = type ? typeLabels[type] : 'All entries', pictured = rows.some(row => row[3]);
  status.textContent = rows.length ? count.format(rows.length) + (rows.length === 1 ? ' entry' : ' entries') + (text ? ' for “' + text + '”' : '') : text ? 'No entry has “' + text + '” in its name or ID.' : 'No entries of this type' + (mod ? ' in ' + mod.name : '') + '.';
  const tiles = some => growing(some, row => tile(row, type ? (mod ? kindOf(row) : row[0]) : undefined, pictured), page);
  view.replaceChildren(...modBanner(), crumbs(), el('h2', {tabindex: '-1', id: 'entries'}, label), ...(type === 'Race' && !mod ? raceLists(rows, tiles) : [tiles(rows)]));
  document.title = label + ' · ' + pageTitle;
}

/** The races in two lists: the data keeps an animal's kind in the same type as the peoples. */
function raceLists(rows, tiles) {
  const animals = new Set(index.animalRaces), parts = [['Peoples', rows.filter(([id]) => !animals.has(id))], ['Kinds of animal', rows.filter(([id]) => animals.has(id))]];
  const about = el('p', {class: 'fcs-facts'}, 'The FCS keeps both in one list, Races. The animals themselves are under ', el('a', {href: '/fcs-viewer?type=AnimalCharacter'}, typeLabels.AnimalCharacter), '.');
  return [about, ...parts.filter(([, some]) => some.length).map(([title, some]) => section(title + ' (' + count.format(some.length) + ')', tiles(some)))];
}

function crumbs(type) {
  return el('nav', {class: 'fcs-crumbs', 'aria-label': 'Viewer'}, el('a', {href: listUrl()}, mod ? 'All of ' + mod.short : 'All types'), type ? [' › ', el('a', {href: listUrl(type)}, typeLabels[type])] : null);
}

async function showEntry(id, ticket) {
  const row = byId.get(id);
  // A mod's page links base game entries (towns, factions) the mod doesn't change: show them as the base game's.
  if (!row && mod && baseById.has(id)) { history.replaceState(history.state, '', entryUrl(id)); return show(); }
  if (!row) { status.textContent = 'There is no entry with the ID ' + id + (mod ? ' in ' + mod.name : '') + '.'; view.replaceChildren(...modBanner(), crumbs()); return; }

  const type = typeOf(row), entry = (await load(dataFile(type)))[id], also = mod ? (await load(dataFile('also')))[id] : null;
  if (ticket !== shown) return;

  status.textContent = '';
  const article = el('p', {class: 'fcs-article', hidden: true});
  view.replaceChildren(...modBanner(), crumbs(type), el('h2', {tabindex: '-1', id: 'entry'}, row[1] || row[0], mod ? [' ', el('span', {class: 'fcs-mod-tag'}, mod.short)] : null),
    el('p', {class: 'fcs-facts'}, typeLabels[type], ' · ID ', el('code', {}, id), ' · from ', entry.files.join(', '), mod ? ' · ' + kindOf(row) : null), article,
    ...[mod ? changes(row, entry) : null, mod ? otherMods(id, also) : null, pictures(row, entry), mod ? foundAt(row, entry) : null, mod && row[4] ? null : values(entry), linked(entry), removedLinks(entry), placed(entry), from(entry)].filter(Boolean));
  document.title = (row[1] || row[0]) + ' · ' + pageTitle;
  if (articleTypes.has(type) && !mod) loadTitles().then(titles => {
    const path = articleFor(row[1], titles);
    if (path) { article.replaceChildren('Wiki article: ', el('a', {href: path}, row[1])); article.hidden = false; }
  }, () => {});
}

function section(title, ...children) { return el('section', {class: 'fcs-section'}, el('h3', {id: headingId(title)}, title), ...children); }

/** The wiki's mod whose file an entry was first made in, if any (its ID ends with that file's name). */
const madeIn = id => mods.find(other => [other.file].flat().some(file => id.endsWith('-' + file))) ?? null;
/** The values two copies differ in, as a phrase: "weight kg, cut damage multiplier and 4 more". */
function differing(count, names) {
  const rest = count - names.length;
  return rest > 0 ? names.join(', ') + ' and ' + rest + ' more' : names.length > 1 ? names.slice(0, -1).join(', ') + ' and ' + names.at(-1) : names[0];
}

/**
 * Where the wiki's other mods have the same entry, made by a mod (scripts/mod-data/link-mods.mjs): which mod made it, if it is one of them, and each
 * other mod's copy with what it differs in. When two mods carry one entry, whichever loads last replaces the other's copy whole.
 */
function otherMods(id, also) {
  const maker = madeIn(id);
  if (!also?.length) return null;
  const item = ([other, count, names]) => {
    const theirs = mods.find(m => m.id === other);
    return el('li', {}, el('a', {href: '/fcs-viewer?mod=' + other + '&id=' + encodeURIComponent(id)}, theirs.name), theirs === maker ? ' (made it)' : null,
      count ? ': differs in ' + differing(count, names) : ': the same');
  };
  const first = maker && maker !== mod ? [el('p', {}, 'First made in ', el('a', {href: '/fcs-viewer?mod=' + maker.id + '&id=' + encodeURIComponent(id)}, maker.name), '.')] : [];
  return section('In other mods', ...first, el('p', {class: 'fcs-facts'}, 'These mods on the wiki have this entry too. With both loaded, whichever loads later replaces the other’s copy whole.'),
    el('ul', {class: 'fcs-also'}, also.map(item)));
}

/** Above a mod's data: that it is a mod, whose, where to get it and its wiki page. */
function modBanner() {
  if (!mod) return [];
  return [el('aside', {class: 'fcs-mod', 'aria-label': 'Mod'}, el('span', {class: 'fcs-mod-tag'}, 'Mod'),
    el('p', {}, el('strong', {}, mod.name), ' by ' + mod.author + ', from ' + (mod.workshop ? 'the Steam Workshop' : 'GitHub') + '. This is a mod’s data, not the base game’s. ', el('a', {href: mod.page}, 'Wiki page'), ' · ', el('a', {href: '/fcs-viewer'}, 'Base game data')),
    el('a', {class: 'fcs-mod-get', href: getUrl(mod)}, 'Get it on ' + getWhere(mod)))];
}

/**
 * What a mod changes in an earlier entry: each value beside the one before it. For a mod built on others (mod.under) that is the base game's with
 * theirs on top, and the entry may be one of theirs.
 */
function changes(row, entry) {
  if (!row[4]) return null;
  const rows = [...Object.entries(entry.fields ?? {}), ...Object.entries(entry.paths ?? {})].sort(([a], [b]) => a.localeCompare(b, 'en', {numeric: true}));
  const inBase = baseById.has(row[0]), under = mod.under?.map(file => file.replace(/\.mod$/, '')).join(', ');
  const base = el('p', {class: 'fcs-facts'}, mod.short + ' changes this ' + (inBase ? 'base game entry' : 'entry of a mod it is built on') + '. Only what it changes is listed. ',
    under ? 'Before is the base game with ' + under + ' on top. ' : '', inBase ? el('a', {href: '/fcs-viewer?id=' + encodeURIComponent(row[0])}, 'The base game entry') : '', inBase ? '.' : '');
  if (!rows.length) return section('Changed by ' + mod.short, base, el('p', {class: 'fcs-note'}, 'It changes only links.'));
  const was = key => key in (entry.base ?? {}) ? (entry.base[key] == null ? el('span', {class: 'fcs-empty'}, 'not set') : shownValue(key, entry.base[key])) : '';
  return section('Changed by ' + mod.short, base, el('table', {class: 'fcs-values fcs-changes'},
    el('thead', {}, el('tr', {}, el('th', {scope: 'col'}, 'Name'), el('th', {scope: 'col'}, mod.under ? 'Before' : 'Base game'), el('th', {scope: 'col'}, mod.short))),
    el('tbody', {}, rows.map(([key, value]) => el('tr', {}, el('th', {scope: 'row'}, key), el('td', {class: 'fcs-was'}, was(key)), el('td', {}, shownValue(key, value)))))));
}

/** The base game links a mod takes out of an entry's lists. */
function removedLinks(entry) {
  const lists = Object.entries(entry.removed ?? {});
  if (!lists.length) return null;
  return section('Links ' + mod.short + ' removes', lists.map(([name, ids]) => group(name, ids.length, growing(ids, id => linkRow(id), listed, {class: 'fcs-rows'}))));
}

function pictures(row, entry) {
  if (!entry.pictures && !entry.borrowed) return null;
  if (!entry.pictures) {
    const other = byId.get(entry.borrowed[1]) ?? baseById.get(entry.borrowed[1]);
    return section('Picture', el('ul', {class: 'fcs-pictures'}, el('li', {}, el('figure', {}, picture(entry.borrowed[0], other[1]), el('figcaption', {}, 'No art of its own. Shown: ', el('a', {href: entryUrl(other[0])}, other[1]))))));
  }

  const figure = ([caption, file]) => {
    const image = picture(file, row[1] + ', ' + caption);
    return el('li', {}, el('figure', {}, el('a', {href: image.getAttribute('src'), target: '_blank', rel: 'noopener'}, image), el('figcaption', {}, caption)));
  };
  return section(entry.pictures.length === 1 ? 'Picture' : 'Pictures', growing(entry.pictures, figure, 12, {class: 'fcs-pictures'}));
}

function values(entry) {
  const rows = [...Object.entries(entry.fields ?? {}), ...Object.entries(entry.paths ?? {})].sort(([a], [b]) => a.localeCompare(b, 'en', {numeric: true}));
  if (!rows.length) return null;
  return section('Values', el('table', {class: 'fcs-values'}, el('thead', {class: 'visually-hidden'}, el('tr', {}, el('th', {scope: 'col'}, 'Name'), el('th', {scope: 'col'}, 'Value'))),
    el('tbody', {}, rows.map(([key, value]) => el('tr', {}, el('th', {scope: 'row'}, key), el('td', {}, shownValue(key, value)))))));
}

function shownValue(key, value) {
  if (Array.isArray(value)) return value.join(', ');
  if (value === '') return el('span', {class: 'fcs-empty'}, 'empty');
  const css = colour(key, value);
  if (!css) return String(value);
  const swatch = el('span', {class: 'fcs-swatch'});
  swatch.style.background = css;
  return [swatch, css + ' (' + value + ')'];
}

/** A link to another entry as a row: picture, name, what it is and the numbers that come with the link. */
function linkRow(id, note) {
  const own = byId.get(id), row = own ?? baseById.get(id), kind = own ? typeLabels[typeOf(own)] : row ? typeLabels[baseIndex.types[row[2]]] + (mod ? ' · base game' : '') : '';
  return el('li', {}, row ? el('a', {class: 'fcs-row', href: entryUrl(id)}, thumb(row), el('span', {class: 'fcs-name'}, row[1] || id), el('span', {class: 'fcs-note'}, note ?? kind))
    : el('span', {class: 'fcs-row'}, thumb(), el('span', {class: 'fcs-name'}, index.names?.[id] || id || 'nothing'), el('span', {class: 'fcs-note'}, 'not in this data')));
}

function group(title, total, body) { return el('details', {class: 'fcs-links', open: true}, el('summary', {}, title + ' ', el('span', {class: 'fcs-note'}, count.format(total))), body); }

function linked(entry) {
  const lists = Object.entries(entry.references ?? {});
  if (!lists.length) return null;
  return section('Links to', lists.map(([name, links]) => {
    const spoken = typeof links[0] === 'number' ? links[0] : 0, others = spoken ? links.slice(1) : links;
    const numbers = ([, ...values]) => values.some(Boolean) ? values.join(' · ') : undefined;
    return group(name, others.length + spoken, el('div', {}, spoken ? el('p', {class: 'fcs-note'}, count.format(spoken) + ' belonging to spoken lines, which this viewer leaves out.') : null,
      others.length ? growing(others, link => linkRow(link[0], numbers(link)), listed, {class: 'fcs-rows'}) : null));
  }));
}

/** Where a mod's entry is found: the towns whose squads have it, and where a town lies (scripts/mod-data/places.mjs). */
const foundHow = {member: 'with', sold: 'sold by', carried: 'carried by', squad: 'living there as'};
function foundAt(row, entry) {
  const name = id => (byId.get(id) ?? baseById.get(id))?.[1] || index.names?.[id] || id, where = id => placeText(index.places?.[id]);
  // An entry of a mod it is built on has no page here: its name only.
  const link = id => byId.has(id) || baseById.has(id) ? el('a', {href: entryUrl(id)}, name(id)) : el('span', {}, name(id));
  const towns = entry.found ?? [];
  const own = typeOf(row) === 'Town' && where(row[0]);
  if (!towns.length && !own) return null;
  const item = ([town, squad, how]) => el('li', {}, link(town), where(town) ? ' (' + where(town) + ')' : '', ', ' + foundHow[how] + ' ', link(squad));
  // The world map marks the place, or each town it is found at, with a close-up of the first (src/lib/world-map.mjs).
  const marked = own ? [row[0]] : [...new Set(towns.map(([town]) => town))];
  const marks = marked.map(town => ({xz: index.at?.[town], name: name(town), href: entryUrl(town)}));
  const map = mapElement(marks, {label: own ? name(row[0]) : marked.length > 1 ? 'a town where it is found' : name(marked[0]), closeUp: true});
  return section(own ? 'Where it is' : 'Found at', own ? el('p', {}, own[0].toUpperCase() + own.slice(1) + '.') : null, towns.length ? el('ul', {class: 'fcs-found'}, towns.map(item)) : null, map);
}
function placeText(place) {
  if (!place) return '';
  const name = (byId.get(place[0]) ?? baseById.get(place[0]))?.[1] ?? index.names?.[place[0]] ?? place[0];
  return place.length === 1 ? 'at ' + name : place[1] + ' km ' + place[2] + ' of ' + name;
}

function placed(entry) {
  if (!entry.instances) return null;
  const note = ([, x, y, z, turn]) => 'at ' + [x, y, z].map(n => Math.round(n * 100) / 100).join(', ') + (turn ? ', turned ' + turn + '°' : '');
  return section('Placed in it', group('objects', entry.instances.length, growing(entry.instances, item => linkRow(item[0], note(item)), listed, {class: 'fcs-rows'})));
}

function from(entry) {
  const lists = Object.entries(entry.from ?? {});
  if (!lists.length) return null;
  return section('Linked from', lists.map(([name, ids]) => group(name, ids.length, growing(ids, id => linkRow(id), listed, {class: 'fcs-rows'}))));
}

/** Shows what the address asks for: an entry, a type or a search, or the types. */
async function show({focus = false, top = 0} = {}) {
  const ticket = ++shown, wanted = new URLSearchParams(location.search), id = wanted.get('id'), text = (wanted.get('q') ?? '').trim();
  const type = typeLabels[wanted.get('type')] ? wanted.get('type') : '';
  mod = mods.find(m => m.id === wanted.get('mod')) ?? null; // only mods with viewer data
  // A mod's entries are on the mods site, which has its data; this page there has it too.
  const modsSite = document.querySelector('#fcs-viewer').dataset.modsSite;
  if (mod && modsSite && location.origin !== modsSite) { location.replace(modsSite + location.pathname + location.search + location.hash); return; }
  if (modSelect) modSelect.value = mod?.id ?? '';
  researchLink();
  if (document.activeElement !== query) query.value = text;
  typeSelect.value = type;
  const home = !id && !text && !type && !mod;
  types.hidden = !home;
  view.hidden = home;
  document.querySelector('#fcs-viewer').toggleAttribute('data-open', !home);
  if (home) { status.textContent = ''; document.title = pageTitle; scroller.scrollTop = top; return; }

  const wait = setTimeout(() => { if (ticket === shown) status.textContent = 'Loading…'; }, 250);
  try {
    await loadIndex();
    if (ticket !== shown) return;
    if (id) await showEntry(id, ticket); else if (mod && !text && !type) showModTypes(); else showList(text, type);
  } catch {
    if (ticket === shown) { view.replaceChildren(crumbs()); status.textContent = 'The data did not load. Check your connection and try again.'; }
  } finally { clearTimeout(wait); }
  if (ticket !== shown) return;
  if (focus) view.querySelector('h2')?.focus({preventScroll: true});
  scroller.scrollTop = top;
}

/** The research tree button opens the tree with the mod shown, if any. */
function researchLink() {
  const link = document.querySelector('#fcs-research');
  if (link) link.href = '/research-tree' + (mod ? '?mods=' + mod.id : '');
}

/** A mod's types, each with how many entries the mod adds or changes. */
function showModTypes() {
  const counts = new Map();
  for (const row of index.records) { const c = counts.get(row[2]) ?? [0, 0]; c[row[4] ? 1 : 0]++; counts.set(row[2], c); }
  status.textContent = count.format(index.records.length) + ' entries';
  const tile = type => { const i = index.types.indexOf(type); return el('li', {}, el('a', {class: 'fcs-tile', href: listUrl(type)}, el('span', {class: 'fcs-name'}, typeLabels[type]),
    el('span', {class: 'fcs-note'}, count.format(counts.get(i)?.[0] ?? 0) + ' new · ' + count.format(counts.get(i)?.[1] ?? 0) + ' changed'))); };
  // Under the base game's group headings, A to Z within each group (fcs-types.mjs).
  const groups = sortedTypeGroups.map(([title, types]) => [title, types.map(([type]) => type).filter(type => index.types.includes(type))]).filter(([, types]) => types.length);
  const sections = groups.map(([title, types]) => el('section', {class: 'fcs-group'}, el('h3', {id: 'group-' + title.toLowerCase().replace(/[^a-z]+/g, '-')}, title), el('ul', {class: 'fcs-tiles'}, types.map(tile))));
  view.replaceChildren(...modBanner(), el('h2', {tabindex: '-1', id: 'entries'}, mod.name), ...digest(), ...sections);
  document.title = mod.name + ' · ' + pageTitle;
}

/** What the mod shown changes in the game overall, in a few paragraphs (src/data/mod-digests), under its name. */
function digest() {
  const written = document.querySelector('template[data-mod-digest="' + mod.id + '"]');
  return written ? [el('section', {class: 'fcs-digest', 'aria-label': 'What ' + mod.short + ' changes'}, written.content.cloneNode(true))] : [];
}

function go(url, options) {
  history.replaceState({...history.state, top: scroller.scrollTop}, '');
  history.pushState({}, '', url);
  show(options);
}

document.querySelector('#fcs-viewer').addEventListener('click', event => {
  const link = event.target.closest('a[href]');
  if (!link || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || link.target) return;
  const url = new URL(link.href);
  if (url.origin !== location.origin || url.pathname !== '/fcs-viewer') return;
  event.preventDefault();
  go(url, {focus: true});
});
addEventListener('popstate', event => show({top: event.state?.top ?? 0}));

let typing;
function find() {
  clearTimeout(typing);
  const wanted = new URLSearchParams();
  if (modSelect?.value) wanted.set('mod', modSelect.value);
  if (typeSelect.value) wanted.set('type', typeSelect.value);
  if (query.value.trim()) wanted.set('q', query.value.trim());
  const url = '/fcs-viewer' + (wanted.size ? '?' + wanted : '');
  if (url === location.pathname + location.search) return;
  // Each letter typed is not a step back: only leaving another view for the search is.
  if (new URLSearchParams(location.search).has('q')) { history.replaceState({}, '', url); show(); } else go(url);
}
form.addEventListener('submit', event => { event.preventDefault(); find(); });
query.addEventListener('input', () => { clearTimeout(typing); typing = setTimeout(find, 200); });
typeSelect.addEventListener('change', find);
modSelect?.addEventListener('change', find);
form.hidden = false;
show({top: history.state?.top ?? 0});
