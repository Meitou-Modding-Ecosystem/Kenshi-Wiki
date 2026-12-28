// A mod page's tables: a filter, New or changed, and the first rows with a button for the rest. Without JavaScript every row shows.
// A table's map (src/lib/world-map.mjs), just before it, marks only the rows the filter keeps.
import {enableMapSizes} from '../lib/world-map.mjs';
enableMapSizes();
const first = 15, count = new Intl.NumberFormat('en');

for (const box of document.querySelectorAll('.mod-table')) {
  const rows = [...box.querySelectorAll('tbody tr')], name = box.dataset.modList;
  const filter = Object.assign(document.createElement('input'), {type: 'search', placeholder: 'Filter by name', autocomplete: 'off'});
  filter.setAttribute('aria-label', 'Filter ' + name);
  const kind = document.createElement('select');
  kind.setAttribute('aria-label', 'New or changed');
  kind.append(...[['', 'New and changed'], ['new', 'New'], ['changed', 'Changed']].map(([value, text]) => Object.assign(document.createElement('option'), {value, textContent: text})));
  const shown = document.createElement('output'), more = Object.assign(document.createElement('button'), {type: 'button', className: 'mod-more'});
  const tools = document.createElement('div');
  tools.className = 'mod-tools';
  tools.append(filter, kind, shown);
  box.prepend(tools);
  box.append(more);
  let all = false;
  const map = box.previousElementSibling?.matches('.world-map') ? box.previousElementSibling : null;
  const marks = map ? [...map.querySelectorAll('.world-map-mark[data-ids]')].map(mark => [mark, mark.dataset.ids.split('\n')]) : [];
  const idOf = row => new URL(row.querySelector('a').href).searchParams.get('id');

  const draw = () => {
    const wanted = filter.value.trim().toLowerCase();
    const matching = rows.filter(row => (!kind.value || row.dataset.kind === kind.value) && (!wanted || row.cells[0].textContent.toLowerCase().includes(wanted)));
    const visible = new Set(all ? matching : matching.slice(0, first));
    for (const row of rows) row.hidden = !visible.has(row);
    if (marks.length) {
      const kept = new Set(matching.map(idOf));
      for (const [mark, ids] of marks) mark.hidden = !ids.some(id => kept.has(id));
    }
    shown.textContent = count.format(matching.length) + ' of ' + count.format(rows.length);
    more.hidden = matching.length <= first;
    more.textContent = all ? 'Show fewer' : 'Show all ' + count.format(matching.length);
  };
  filter.addEventListener('input', draw);
  kind.addEventListener('change', draw);
  more.addEventListener('click', () => { all = !all; draw(); });
  draw();
}
