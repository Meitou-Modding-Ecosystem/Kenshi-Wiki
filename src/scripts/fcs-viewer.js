import {typeLabels,articleTypes} from '../lib/fcs-types.mjs';
import {search,articleFor,colour} from '../lib/fcs-search.mjs';
import {placeInPack,readPack} from '../lib/fcs-packs.mjs';
import {loadTitles} from './title-search.js';

const page = 120, listed = 24;
const form = document.querySelector('#fcs-search'), query = document.querySelector('#fcs-query'), typeSelect = document.querySelector('#fcs-type');
const status = document.querySelector('#fcs-status'), view = document.querySelector('#fcs-view'), types = document.querySelector('#fcs-types');
const scroller = document.querySelector('#reading'), pageTitle = document.title, count = new Intl.NumberFormat('en');
let index, byId, shown = 0;
const loaded = new Map();

/** An element with its attributes and children; text is only ever set as text, never as HTML. */
function el(name, attributes = {}, ...children) {
  const node = document.createElement(name);
  for (const [key, value] of Object.entries(attributes)) if (value != null && value !== false) node.setAttribute(key, value === true ? '' : value);
  node.append(...children.flat().filter(child => child != null));
  return node;
}

async function getJson(file) {
  const response = await fetch('/fcs-viewer/data/' + file + '.json');
  if (!response.ok) throw Error(file + ': ' + response.status);
  return response.json();
}
/** A file is asked for once; one that failed is asked for again the next time. */
function load(file) {
  if (!loaded.has(file)) loaded.set(file, getJson(file).catch(error => { loaded.delete(file); throw error; }));
  return loaded.get(file);
}
async function loadIndex() {
  index ??= await load('index');
  byId ??= new Map(index.records.map(row => [row[0], row]));
}

const typeOf = row => index.types[row[2]];
const entryUrl = id => '/fcs-viewer?id=' + encodeURIComponent(id);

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
function tile(row, note = typeLabels[typeOf(row)], pictured = true) {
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
  const rows = search(index.records, text, type ? index.types.indexOf(type) : -1), label = type ? typeLabels[type] : 'All entries', pictured = rows.some(row => row[3]);
  status.textContent = rows.length ? count.format(rows.length) + (rows.length === 1 ? ' entry' : ' entries') + (text ? ' for “' + text + '”' : '') : 'No entry has “' + text + '” in its name or ID.';
  const tiles = some => growing(some, row => tile(row, type ? row[0] : undefined, pictured), page);
  view.replaceChildren(crumbs(), el('h2', {tabindex: '-1'}, label), ...(type === 'Race' ? raceLists(rows, tiles) : [tiles(rows)]));
  document.title = label + ' · ' + pageTitle;
}

/** The races in two lists: the data keeps an animal's kind in the same type as the peoples. */
function raceLists(rows, tiles) {
  const animals = new Set(index.animalRaces), parts = [['Peoples', rows.filter(([id]) => !animals.has(id))], ['Kinds of animal', rows.filter(([id]) => animals.has(id))]];
  const about = el('p', {class: 'fcs-facts'}, 'The FCS keeps both in one list, Races. The animals themselves are under ', el('a', {href: '/fcs-viewer?type=AnimalCharacter'}, typeLabels.AnimalCharacter), '.');
  return [about, ...parts.filter(([, some]) => some.length).map(([title, some]) => section(title + ' (' + count.format(some.length) + ')', tiles(some)))];
}

function crumbs(type) {
  return el('nav', {class: 'fcs-crumbs', 'aria-label': 'Viewer'}, el('a', {href: '/fcs-viewer'}, 'All types'), type ? [' › ', el('a', {href: '/fcs-viewer?type=' + type}, typeLabels[type])] : null);
}

async function showEntry(id, ticket) {
  const row = byId.get(id);
  if (!row) { status.textContent = 'There is no entry with the ID ' + id + '.'; view.replaceChildren(crumbs()); return; }

  const type = typeOf(row), entry = (await load(type))[id];
  if (ticket !== shown) return;

  status.textContent = '';
  const article = el('p', {class: 'fcs-article', hidden: true});
  view.replaceChildren(crumbs(type), el('h2', {tabindex: '-1'}, row[1] || row[0]),
    el('p', {class: 'fcs-facts'}, typeLabels[type], ' · ID ', el('code', {}, id), ' · from ', entry.files.join(', ')), article,
    ...[pictures(row, entry), values(entry), linked(entry), placed(entry), from(entry)].filter(Boolean));
  document.title = (row[1] || row[0]) + ' · ' + pageTitle;
  if (articleTypes.has(type)) loadTitles().then(titles => {
    const path = articleFor(row[1], titles);
    if (path) { article.replaceChildren('Wiki article: ', el('a', {href: path}, row[1])); article.hidden = false; }
  }, () => {});
}

function section(title, ...children) { return el('section', {class: 'fcs-section'}, el('h3', {}, title), ...children); }

function pictures(row, entry) {
  if (!entry.pictures && !entry.borrowed) return null;
  if (!entry.pictures) {
    const other = byId.get(entry.borrowed[1]);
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
  const row = byId.get(id);
  return el('li', {}, row ? el('a', {class: 'fcs-row', href: entryUrl(id)}, thumb(row), el('span', {class: 'fcs-name'}, row[1] || id), el('span', {class: 'fcs-note'}, note ?? typeLabels[typeOf(row)]))
    : el('span', {class: 'fcs-row'}, thumb(), el('span', {class: 'fcs-name'}, id || 'nothing'), el('span', {class: 'fcs-note'}, 'not in this data')));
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
  if (document.activeElement !== query) query.value = text;
  typeSelect.value = type;
  const home = !id && !text && !type;
  types.hidden = !home;
  view.hidden = home;
  document.querySelector('#fcs-viewer').toggleAttribute('data-open', !home);
  if (home) { status.textContent = ''; document.title = pageTitle; scroller.scrollTop = top; return; }

  const wait = setTimeout(() => { if (ticket === shown) status.textContent = 'Loading…'; }, 250);
  try {
    await loadIndex();
    if (ticket !== shown) return;
    if (id) await showEntry(id, ticket); else showList(text, type);
  } catch {
    if (ticket === shown) { view.replaceChildren(crumbs()); status.textContent = 'The data did not load. Check your connection and try again.'; }
  } finally { clearTimeout(wait); }
  if (ticket !== shown) return;
  if (focus) view.querySelector('h2')?.focus({preventScroll: true});
  scroller.scrollTop = top;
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
form.hidden = false;
show({top: history.state?.top ?? 0});
