import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {load} from 'cheerio';
import {pageRows,presetLines,settingsHtml} from '../src/lib/meitou-settings.mjs';
const data=JSON.parse(readFileSync('src/data/meitou-settings.json')),prose=readFileSync('src/content/site/meitouclient/settings.md','utf8');
const slots=[...prose.matchAll(/data-meitou-settings="([^"]+)"/g)].map(m=>m[1].replace('&amp;','&'));
test('every settings page has its table, once, and every setting a default and a description',()=>{
  const drawn=new Set(slots.map(s=>s.split(': ')[0]));
  assert.deepEqual([...drawn],data.pages.map(p=>p.menu===p.name?p.name:`${p.menu} / ${p.name}`));
  for(const page of data.pages)for(const row of page.rows){assert.ok(row.default,row.name);assert.ok(row.about,row.name);if(row.choices)assert.ok(row.choices.includes(row.default),`${row.name}: ${row.default}`);}
  const ids=slots.flatMap(slot=>load(settingsHtml(data,slot))('tbody tr').get().map(tr=>tr.attribs.id));
  assert.equal(new Set(ids).size,ids.length);
  assert.equal(ids.length,data.pages.reduce((n,p)=>n+pageRows(p).length,0));
});
test('the page names the version its tables were read from',()=>assert.ok(prose.includes('version '+data.version.slice(1))));
test('presets that agree are named together',()=>{
  assert.deepEqual(presetLines(data.presets,['Off','Off','On','On','On','On']),['Potato and Low: Off','Medium to Extreme: On']);
  assert.deepEqual(presetLines(data.presets,['1','1','2','3','4','5']),['Potato and Low: 1','Medium: 2','High: 3','Ultra: 4','Extreme: 5']);
});
test('an unknown page stops the build',()=>assert.throws(()=>settingsHtml(data,'Sounds'),/No Meitou settings page/));
