import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {load} from 'cheerio';
import {changes,changesHtml,goalsHtml,usedBy} from '../src/lib/meitou-ai-goals.mjs';
import {settingsHtml} from '../src/lib/meitou-settings.mjs';
const read=path=>readFileSync(path,'utf8');
const settings=JSON.parse(read('src/data/meitou-settings.json')),goals=JSON.parse(read('src/data/ai-goals.json')),prose=read('src/content/site/meitouclient/ai-goals.md');
test('every group of changes has its table on the page, and every change links to its row on the settings page',()=>{
  assert.deepEqual([...prose.matchAll(/data-meitou-ai="([^"]+)"/g)].map(m=>m[1]),[...Object.keys(changes),'goals']);
  const rows=new Set(['Fixes','Advanced'].flatMap(page=>load(settingsHtml(settings,page))('tbody tr').get().map(tr=>tr.attribs.id)));
  for(const group of Object.keys(changes)){
    const links=load(changesHtml(settings,group))('tbody a').get().map(a=>a.attribs.href.split('#')[1]);
    assert.equal(links.length,changes[group].length);
    for(const link of links)assert.ok(rows.has(link),link);
  }
});
test('every AI goal of the data viewer is listed once and links to its entry',()=>{
  const viewer=JSON.parse(read('public/fcs-viewer/data/index.json')),type=viewer.types.indexOf('AiTask');
  const ids=viewer.records.filter(r=>r[2]===type).map(r=>r[0]).sort();
  assert.ok(ids.length>100);
  assert.deepEqual(goals.map(g=>g.id).sort(),ids);
  assert.equal(load(goalsHtml(goals))('tbody tr').length,ids.length);
});
test('who uses a goal is counted in words',()=>{
  assert.deepEqual(usedBy({packages:1,races:3}),['1 AI package','3 races']);
  assert.deepEqual(usedBy({}),[]);
});
test('the page names the version its settings were read from',()=>assert.ok(prose.includes('version '+settings.version.slice(1))));
test('a group or setting that is gone stops the build',()=>{
  assert.throws(()=>changesHtml(settings,'Cooking'),/No group/);
  assert.throws(()=>changesHtml({pages:[]},'Fighting'),/no setting/);
});
