// The world map: an X on Kenshi's map for each place given, with the base game's cities named. docs/world-map.md.
// Positions are world units [x, z] (+X east, +Z south), as scripts/mod-data/build.mjs writes them in a mod's `at`.
// One tree is drawn two ways: as HTML for the pages (mapHtml) and as elements in the viewer (mapElement), whose text is only ever set as text.
import towns from '../data/world-map-towns.json' with {type: 'json'};

/**
 * The picture: any square picture of the whole world, north up, covering -extent to +extent on both axes. `small` is shown; `large` only in a
 * close-up, which shows a `closeUp`th of the world's width.
 */
export const worldMap = {
  extent: 147456,
  small: '/images/world-map/kenshi-1024.webp',
  large: '/images/world-map/kenshi-4096.webp',
  closeUp: 5,
  credit: 'Map: Kenshi’s own world map, by Lo-Fi Games.',
};

/** Where a world position lies on the map, in percent from its left and top edges; null for one off the map or not a position. */
export function mapSpot(xz) {
  if (!Array.isArray(xz) || !xz.every(Number.isFinite)) return null;
  const spot = xz.map(n => (n + worldMap.extent) / (2 * worldMap.extent) * 100);
  return spot.every(n => n >= 0 && n <= 100) ? spot : null;
}

/** Marks at one spot become one: [{spot, names, ids, href}], an X for each place, in the order first given. A mark is {xz, name, href, id}; id is optional. */
export function mapMarks(marks) {
  const out = new Map();
  for (const {xz, name, href, id} of marks) {
    const spot = mapSpot(xz);
    if (!spot) continue;
    const key = spot.map(n => n.toFixed(1)).join(' ');
    const mark = out.get(key) ?? out.set(key, {spot, names: [], ids: [], href}).get(key);
    if (!mark.names.includes(name)) mark.names.push(name);
    if (id != null && !mark.ids.includes(id)) mark.ids.push(id);
  }
  return [...out.values()];
}

const percent = n => +n.toFixed(3) + '%';
const at = ([left, top]) => 'left:' + percent(left) + ';top:' + percent(top);
const listed = names => names.length > 3 ? names.slice(0, 3).join(', ') + ' and ' + (names.length - 3) + ' more' : names.join(', ');

/** Past this many marks they are drawn smaller, so that the map stays readable. */
const many = 40;

/**
 * The map as a tree of [tag, attributes, ...children], children being trees or text. `label` names what is marked; `closeUp` adds a close-up
 * of the first mark beside the whole map. A mark's ids are in its data-ids, for a page that hides the marks of what it filters out. Returns null
 * when no mark is on the map.
 */
export function mapTree(marks, {label, closeUp = false} = {}) {
  const shown = mapMarks(marks);
  if (!shown.length) return null;
  const x = mark => ['a', {class: 'world-map-mark', style: at(mark.spot), href: mark.href, title: listed(mark.names), 'aria-label': listed(mark.names),
    ...mark.ids.length && {'data-ids': mark.ids.join('\n')}}];
  const named = towns.map(([, name, ...xz]) => ['span', {class: 'world-map-town', style: at(mapSpot(xz)), 'aria-hidden': 'true'}, name]);
  const whole = ['div', {class: 'world-map-frame'},
    ['img', {src: worldMap.small, width: 1024, height: 1024, loading: 'lazy', decoding: 'async', alt: 'Map of Kenshi’s world with ' + label + ' marked'}],
    ...named, ...shown.map(x)];
  const frames = [whole];
  if (closeUp) frames.push(closeUpTree(shown[0], x));
  const kind = 'world-map' + (closeUp ? ' with-close-up' : '') + (shown.length > many ? ' many' : '');
  return ['figure', {class: kind, 'data-pagefind-ignore': ''},
    ['div', {class: 'world-map-frames'}, ...frames],
    ['figcaption', {}, 'Each X marks ' + label + '. ' + worldMap.credit + ' ',
      ['button', {type: 'button', class: 'world-map-size', 'aria-expanded': 'false'}, 'Larger map']]];
}

/** A close-up of one mark: the large picture moved so that the mark lies in its middle, the other marks near it with it. */
function closeUpTree(mark, x) {
  const scale = worldMap.closeUp, [left, top] = mark.spot;
  // Inside the close-up, a spot s lies at 50% + (s - mark) * scale.
  const near = spot => [50 + (spot[0] - left) * scale, 50 + (spot[1] - top) * scale];
  return ['div', {class: 'world-map-frame world-map-close'},
    ['img', {src: worldMap.large, width: 4096, height: 4096, loading: 'lazy', decoding: 'async', alt: 'Close-up of ' + mark.names[0],
      style: 'width:' + scale * 100 + '%;' + at(near([0, 0]))}],
    x({...mark, spot: [50, 50]})];
}

const escape = text => String(text).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const empty = new Set(['img']);

/** The map as HTML for a page (mapTree), or '' when no mark is on the map. */
export function mapHtml(marks, options) {
  const html = node => {
    if (typeof node === 'string') return escape(node);
    const [tag, attributes, ...children] = node;
    const open = '<' + tag + Object.entries(attributes).map(([key, value]) => ' ' + key + (value === '' ? '' : '="' + escape(value) + '"')).join('') + '>';
    return empty.has(tag) ? open : open + children.map(html).join('') + '</' + tag + '>';
  };
  const tree = mapTree(marks, options);
  return tree ? html(tree) : '';
}

/**
 * A map is drawn small; its button, or a click on it outside a mark, draws it large, and the button small again. One listener on the document
 * serves every map, those the viewer draws later too.
 */
export function enableMapSizes(document = globalThis.document) {
  if (document.worldMapSizes) return;
  document.worldMapSizes = true;
  document.addEventListener('click', event => {
    const target = event.target instanceof Element ? event.target : null;
    const button = target?.closest('.world-map-size'), frame = !button && !target?.closest('a') && target?.closest('.world-map:not(.large) .world-map-frames');
    if (!button && !frame) return;
    const map = (button ?? frame).closest('.world-map'), large = !map.classList.contains('large');
    map.classList.toggle('large', large);
    const toggle = map.querySelector('.world-map-size');
    toggle.setAttribute('aria-expanded', String(large));
    toggle.textContent = large ? 'Smaller map' : 'Larger map';
  });
}

/** The map as elements, for the viewer (mapTree), or null when no mark is on the map. */
export function mapElement(marks, options, document = globalThis.document) {
  const element = node => {
    if (typeof node === 'string') return document.createTextNode(node);
    const [tag, attributes, ...children] = node, out = document.createElement(tag);
    for (const [key, value] of Object.entries(attributes)) out.setAttribute(key, value);
    out.append(...children.map(element));
    return out;
  };
  const tree = mapTree(marks, options);
  return tree ? element(tree) : null;
}
