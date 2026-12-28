// The research tree page (docs/research-tree.md): pick mods and their load order, then browse the tree they make, as MeitouClient lays it out.
import {mods} from '../lib/fcs-mods.mjs';
import {mergeResearch, contested, categoryOf, requirementsOf, layout, tier, madeIn, unlockLinks, shownFields} from '../lib/research-tree.mjs';

const root = document.querySelector('#research-tree');
const modsSite = root.dataset.modsSite;
const setup = root.querySelector('.rt-setup'), bar = root.querySelector('.rt-bar'), main = root.querySelector('.rt-main');
const modList = root.querySelector('#rt-mod-list'), modSearch = root.querySelector('#rt-mod-search'), order = root.querySelector('#rt-order');
const search = root.querySelector('#rt-search'), counter = root.querySelector('#rt-count'), pills = root.querySelector('#rt-categories');
const status = root.querySelector('#rt-status'), canvas = root.querySelector('#rt-canvas'), dossier = root.querySelector('#rt-dossier');
const modById = new Map(mods.map(mod => [mod.id, mod]));
const fieldLabel = Object.fromEntries(shownFields);
const unlockLabel = Object.fromEntries(unlockLinks);
/** Card size and gaps in pixels. */
const card = {w: 232, h: 84, colGap: 56, rowGap: 12, pad: 16, head: 30};

/** The category pill that shows every category. */
const every = 'all';
let chosen = [], category = null, query = '', selected = null, hovered = null;
let base = null, nodes = new Map(), names = new Map(), owners = new Map(), drawn = null, ticket = 0;
const files = new Map();

/** An element with its attributes and children; text is only ever set as text, never as HTML. */
function el(name, attributes = {}, ...children) {
  const node = document.createElement(name);
  for (const [key, value] of Object.entries(attributes)) if (value != null && value !== false) node.setAttribute(key, value === true ? '' : value);
  node.append(...children.flat().filter(child => child != null));
  return node;
}
function svg(name, attributes = {}) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', name);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
  return node;
}
/** A data file of the viewer, asked for once; a missing one (a mod with no research) is empty. */
function load(file, optional = false) {
  if (!files.has(file)) files.set(file, fetch('/fcs-viewer/' + file + '.json').then(response => {
    if (response.ok) return response.json();
    if (optional && response.status === 404) return {};
    throw Error(file + ': ' + response.status);
  }).catch(error => { files.delete(file); throw error; }));
  return files.get(file);
}
const headingId = title => title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const entryUrl = id => { const owner = owners.get(id); return '/fcs-viewer?' + (owner ? 'mod=' + owner.id + '&' : '') + 'id=' + encodeURIComponent(id); };

// #region Address
function readAddress() {
  const params = new URLSearchParams(location.search);
  chosen = (params.get('mods') ?? '').split(',').filter(id => modById.has(id)).filter((id, i, all) => all.indexOf(id) === i);
  category = params.get('category');
  query = params.get('q') ?? '';
  selected = params.get('id');
}
function writeAddress() {
  const params = new URLSearchParams();
  if (chosen.length) params.set('mods', chosen.join(','));
  if (category) params.set('category', category);
  if (query) params.set('q', query);
  if (selected) params.set('id', selected);
  const url = location.pathname + (params.size ? '?' + params : '') + location.hash;
  if (url !== location.pathname + location.search + location.hash) history.replaceState(null, '', url);
}
// #endregion

// #region Mods and load order
function showChosen() {
  for (const box of modList.querySelectorAll('input')) box.checked = chosen.includes(box.value);
  order.replaceChildren(el('li', {class: 'rt-base'}, 'Base game'), ...chosen.map((id, i) => {
    const mod = modById.get(id);
    return el('li', {draggable: 'true', 'data-id': id},
      el('span', {class: 'rt-order-name'}, mod.name),
      el('button', {type: 'button', 'data-move': '-1', 'aria-label': 'Load ' + mod.name + ' earlier', disabled: i === 0}, '↑'),
      el('button', {type: 'button', 'data-move': '1', 'aria-label': 'Load ' + mod.name + ' later', disabled: i === chosen.length - 1}, '↓'),
      el('button', {type: 'button', 'data-remove': '', 'aria-label': 'Remove ' + mod.name}, '×'));
  }));
}
function setChosen(next) {
  chosen = next;
  showChosen();
  writeAddress();
  if (chosen.length && modsSite && location.origin !== modsSite) { location.assign(modsSite + location.pathname + location.search); return; }
  rebuild();
}
modList.addEventListener('change', event => {
  const id = event.target.value;
  setChosen(event.target.checked ? [...chosen, id] : chosen.filter(other => other !== id));
});
modSearch.addEventListener('input', () => {
  const words = modSearch.value.toLowerCase().split(/\s+/).filter(Boolean);
  for (const item of modList.children) item.hidden = !words.every(word => item.dataset.name.includes(word));
});
order.addEventListener('click', event => {
  const button = event.target.closest('button'), id = button?.closest('li')?.dataset.id;
  if (!id) return;
  const next = [...chosen], at = next.indexOf(id);
  if (button.hasAttribute('data-remove')) next.splice(at, 1);
  else { const to = at + Number(button.dataset.move); [next[at], next[to]] = [next[to], next[at]]; }
  setChosen(next);
  order.querySelector(`li[data-id="${CSS.escape(id)}"] button[data-move="${button.dataset.move}"]:not([disabled])`)?.focus();
});
let dragging = null;
order.addEventListener('dragstart', event => { dragging = event.target.closest('li[data-id]')?.dataset.id ?? null; event.dataTransfer?.setData('text/plain', dragging ?? ''); });
order.addEventListener('dragover', event => { if (dragging) event.preventDefault(); });
order.addEventListener('drop', event => {
  event.preventDefault();
  const over = event.target.closest('li[data-id]')?.dataset.id;
  if (!dragging || !over || over === dragging) { dragging = null; return; }
  const next = chosen.filter(id => id !== dragging);
  next.splice(next.indexOf(over) + (chosen.indexOf(dragging) < chosen.indexOf(over) ? 1 : 0), 0, dragging);
  dragging = null;
  setChosen(next);
});
// #endregion

// #region Data
/** Loads the base game and the chosen mods, and merges their research in load order. */
async function rebuild() {
  const mine = ++ticket;
  const wait = setTimeout(() => { if (mine === ticket) status.textContent = 'Loading…'; }, 250);
  try {
    base ??= await Promise.all([load('data/Research'), load('data/index')]);
    const loaded = await Promise.all(chosen.map(async id => {
      const [research, index] = await Promise.all([load('mods/' + id + '/Research', true), load('mods/' + id + '/index')]);
      return {mod: modById.get(id), research, rows: index.records};
    }));
    if (mine !== ticket) return;
    names = new Map(base[1].records.map(row => [row[0], row[1]]));
    owners = new Map();
    for (const {mod, rows} of loaded) for (const row of rows) { names.set(row[0], row[1]); if (!row[4]) owners.set(row[0], mod); }
    nodes = mergeResearch({research: base[0], names: new Map(base[1].records.map(row => [row[0], row[1]]))}, loaded);
    status.textContent = '';
    if (selected && !nodes.has(selected)) selected = null;
    draw();
  } catch {
    if (mine === ticket) status.textContent = 'The data did not load. Check your connection and try again.';
  } finally { clearTimeout(wait); }
}
/** Who made something: a chosen mod, the base game, or a file of a mod that is not loaded. */
function maker(id) {
  const owner = owners.get(id);
  if (owner) return {mod: owner, text: owner.short};
  const {file, base: own} = madeIn(id);
  return own || names.has(id) ? {mod: null, text: 'Base game'} : {mod: null, text: file + ' (not loaded)', missing: true};
}
const unlocksOf = node => unlockLinks.flatMap(([key]) => (node.links[key] ?? []).map(link => ({key, id: link[0]})));
// #endregion

// #region Tree
const matches = (node, words) => !words.length || words.every(word => [node.fields.name, categoryOf(node), ...unlocksOf(node).map(u => names.get(u.id) ?? u.id)]
  .some(text => String(text).toLowerCase().includes(word)));
function draw() {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const all = [...nodes.values()], categories = [...new Set(all.map(categoryOf))].sort((a, b) => a.localeCompare(b, 'en'));
  if (category && category !== every && !categories.includes(category)) category = null;
  if (!category && !words.length) category = categories.includes('Core') ? 'Core' : categories[0];
  const inView = all.filter(node => (words.length || !category || category === every ? true : categoryOf(node) === category) && matches(node, words));
  const found = words.length ? new Set(inView.map(categoryOf)) : null;
  showPills(categories, found);
  counter.textContent = words.length ? inView.length + ' found' : '';
  [setup, bar, pills, main].forEach(part => { part.hidden = false; });
  drawn = layout(nodes, inView.map(node => node.id));
  drawCanvas(inView.length);
  showDossier();
  writeAddress();
}
function showPills(categories, found) {
  const pill = (name, label = name) => el('button', {type: 'button', class: 'rt-pill', 'aria-pressed': String(category === name), 'data-category': name ?? ''}, label);
  const shown = found ? categories.filter(name => found.has(name)) : categories;
  pills.replaceChildren(pill(every, 'All'), ...shown.map(name => pill(name)));
}
pills.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button) return;
  category = button.dataset.category;
  query = '';
  search.value = '';
  draw();
});
function drawCanvas(count) {
  if (!count) { canvas.replaceChildren(el('p', {class: 'rt-empty'}, 'No research matches.')); return; }
  const width = card.pad * 2 + drawn.columns.length * (card.w + card.colGap) - card.colGap;
  const height = card.pad * 2 + card.head + Math.max(...drawn.columns.map(column => column.ids.length)) * (card.h + card.rowGap);
  const place = new Map();
  drawn.columns.forEach((column, c) => column.ids.forEach((id, r) => place.set(id, [card.pad + c * (card.w + card.colGap), card.pad + card.head + r * (card.h + card.rowGap)])));
  const lines = svg('svg', {class: 'rt-lines', width, height, 'aria-hidden': 'true'});
  for (const [from, to] of drawn.edges) {
    const [x1, y1] = place.get(from), [x2, y2] = place.get(to), mid = x2 - card.colGap / 2;
    lines.append(svg('path', {d: `M${x1 + card.w} ${y1 + card.h / 2}H${mid}V${y2 + card.h / 2}H${x2}`, 'data-from': from, 'data-to': to}));
  }
  const heads = drawn.columns.map((column, c) => {
    const [low, high] = column.levels;
    return el('div', {class: 'rt-column', style: `left:${card.pad + c * (card.w + card.colGap)}px;width:${card.w}px`}, 'Tier ' + tier(low) + (high > low ? '–' + tier(high) : ''));
  });
  const cards = [...place].map(([id, [x, y]]) => nodeCard(nodes.get(id), x, y));
  const board = el('div', {class: 'rt-board', style: `width:${width}px;height:${height}px`}, lines, ...heads, ...cards);
  canvas.replaceChildren(board);
  light();
  if (selected) canvas.querySelector(`[data-id="${CSS.escape(selected)}"]`)?.scrollIntoView({block: 'nearest', inline: 'nearest'});
}
function nodeCard(node, x, y) {
  const made = node.madeBy, marks = [];
  const moved = node.history.category?.length > 1 && node.history.category[0][0] === null && node.history.category[0][1] !== node.fields.category;
  const renamed = node.history.name?.length > 1 && node.history.name[0][0] === null && node.history.name[0][1] !== node.fields.name;
  if (moved) marks.push(el('span', {class: 'rt-mark'}, 'Moved'));
  if (renamed) marks.push(el('span', {class: 'rt-mark'}, 'Renamed'));
  if (node.changes.length) marks.push(el('span', {class: 'rt-mark'}, 'Changed by ' + [...new Set(node.changes.map(change => change.mod.short))].join(', ')));
  if (contested(node).length || node.replaced?.length) marks.push(el('span', {class: 'rt-mark rt-clash', title: 'Files disagree: load order decides'}, 'Load order'));
  return el('button', {type: 'button', class: 'rt-card', 'data-id': node.id, 'aria-pressed': String(node.id === selected), style: `left:${x}px;top:${y}px;width:${card.w}px;height:${card.h}px`},
    el('span', {class: 'rt-card-name'}, String(node.fields.name)),
    el('span', {class: 'rt-card-marks'}, made ? el('span', {class: 'rt-tag'}, made.short) : null, ...marks));
}
/** Lights up the selected or pointed-at research with everything before and after it. */
function light() {
  const focus = hovered ?? selected, line = new Set();
  if (focus && drawn) {
    const before = new Map(), after = new Map();
    for (const [from, to] of drawn.edges) { (before.get(to) ?? before.set(to, []).get(to)).push(from); (after.get(from) ?? after.set(from, []).get(from)).push(to); }
    const walk = (start, next) => { const seen = [start]; for (let i = 0; i < seen.length; i++) for (const id of next.get(seen[i]) ?? []) if (!seen.includes(id)) seen.push(id); return seen; };
    [...walk(focus, before), ...walk(focus, after)].forEach(id => line.add(id));
  }
  canvas.classList.toggle('rt-lit', line.size > 0);
  for (const node of canvas.querySelectorAll('.rt-card')) node.classList.toggle('rt-on', line.has(node.dataset.id));
  for (const path of canvas.querySelectorAll('path')) path.classList.toggle('rt-on', line.has(path.dataset.from) && line.has(path.dataset.to));
}
canvas.addEventListener('click', event => {
  const button = event.target.closest('.rt-card');
  if (!button) return;
  select(button.dataset.id);
});
canvas.addEventListener('pointerover', event => { const id = event.target.closest('.rt-card')?.dataset.id ?? null; if (id !== hovered) { hovered = id; light(); } });
canvas.addEventListener('pointerleave', () => { hovered = null; light(); });
search.addEventListener('input', () => { query = search.value.trim(); if (query) category = null; draw(); });
function select(id, move = false) {
  selected = id;
  for (const node of canvas.querySelectorAll('.rt-card')) node.setAttribute('aria-pressed', String(node.dataset.id === id));
  if (move && !canvas.querySelector(`[data-id="${CSS.escape(id)}"]`)) { category = categoryOf(nodes.get(id)); query = ''; search.value = ''; draw(); }
  else { light(); showDossier(); writeAddress(); }
  canvas.querySelector(`[data-id="${CSS.escape(id)}"]`)?.scrollIntoView({block: 'nearest', inline: 'nearest'});
}
// #endregion

// #region Selected research
function showDossier() {
  const node = selected && nodes.get(selected);
  if (!node) { dossier.replaceChildren(el('p', {class: 'rt-hint'}, 'Select a research to see what it needs and unlocks.')); return; }
  const who = maker(node.id), mod = who.mod;
  const parts = [el('h2', {id: 'research-' + headingId(String(node.fields.name)), tabindex: '-1'}, String(node.fields.name)),
    el('p', {class: 'rt-made'}, mod ? ['Made by ', el('a', {href: mod.page}, mod.name)] : 'From the base game', ' · ', el('a', {href: entryUrl(node.id)}, 'Open in the data viewer')),
    el('dl', {class: 'rt-facts'}, ...[['Category', categoryOf(node)], ['Tech level', tier(Math.max(1, Number(node.fields.level ?? 0)))], ['Hours', node.fields.time], ['Money', node.fields.money || null]]
      .filter(([, value]) => value != null && value !== '').flatMap(([key, value]) => [el('dt', {}, key), el('dd', {}, String(value))]))];
  if (node.fields.description) parts.push(el('p', {class: 'rt-description'}, String(node.fields.description)));
  parts.push(...section('Needs', requirementList(node)), ...section('Costs', costList(node)), ...section('Unlocks', unlockList(node)), ...section('Load order', historyList(node)));
  dossier.replaceChildren(...parts);
}
function section(title, list) {
  return list ? [el('h3', {id: 'research-' + headingId(title)}, title), list] : [];
}
function linkTo(id) {
  const who = maker(id), name = names.get(id) ?? id;
  return [who.missing ? el('span', {}, name) : el('a', {href: entryUrl(id)}, name), ' ', el('span', {class: who.mod ? 'rt-tag' : 'rt-from'}, who.text)];
}
function requirementList(node) {
  const ids = (node.links.requirements ?? []).map(link => link[0]);
  if (!ids.length) return null;
  return el('ul', {}, ids.map(id => el('li', {}, nodes.has(id)
    ? [el('button', {type: 'button', class: 'rt-jump', 'data-jump': id}, String(nodes.get(id).fields.name)), ' ', ...(owners.get(id) ? [el('span', {class: 'rt-tag'}, owners.get(id).short)] : [])]
    : linkTo(id))));
}
function costList(node) {
  const links = node.links.cost ?? [];
  return links.length ? el('ul', {}, links.map(link => el('li', {}, String(link[1]) + ' × ', ...linkTo(link[0])))) : null;
}
function unlockList(node) {
  const unlocks = unlocksOf(node);
  if (!unlocks.length) return null;
  const changedBy = id => node.changes.filter(change => Object.values(change.added).some(list => list.includes(id))).map(change => change.mod.short);
  return el('ul', {}, unlocks.map(({key, id}) => {
    const by = changedBy(id);
    return el('li', {}, el('span', {class: 'rt-kind'}, unlockLabel[key] + ': '), ...linkTo(id), by.length ? el('span', {class: 'rt-from'}, ' · added by ' + by.join(', ')) : null);
  }));
}
/** Every value two files set differently, each file's value in load order, and what each mod changed. */
function historyList(node) {
  const items = [];
  if (node.replaced?.length) items.push(el('li', {}, 'Made by ' + node.replaced.map(mod => mod?.short ?? 'the base game').join(', then ') + ', then replaced whole by ' + node.madeBy.short + ', which loads later.'));
  for (const {key, values} of contested(node)) {
    const label = fieldLabel[key] ?? key;
    items.push(el('li', {}, el('strong', {}, label + ': '), ...values.flatMap(([mod, value], i) => [i ? ' → ' : '', el('span', {class: i === values.length - 1 ? 'rt-wins' : 'rt-was'}, show(value) + ' (' + (mod?.short ?? 'base game') + ')')])));
  }
  for (const change of node.changes) {
    const removed = Object.values(change.removed).flat();
    if (removed.length) items.push(el('li', {}, change.mod.short + ' takes out ', ...removed.flatMap((id, i) => [i ? ', ' : '', ...linkTo(id)])));
  }
  return items.length ? el('ul', {class: 'rt-history'}, items) : null;
}
const show = value => value === true ? 'yes' : value === false ? 'no' : value === '' ? '(empty)' : String(value);
dossier.addEventListener('click', event => { const id = event.target.closest('[data-jump]')?.dataset.jump; if (id) select(id, true); });
// #endregion

readAddress();
if (chosen.length && modsSite && location.origin !== modsSite) location.replace(modsSite + location.pathname + location.search + location.hash);
else {
  search.value = query;
  showChosen();
  setup.hidden = false;
  rebuild();
}
