import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {load} from 'cheerio';
import {readMerges,merges,mergedRedirects,scopeSection} from '../src/lib/merged-pages.mjs';
import {buildCatalog} from '../src/lib/catalog.mjs';
import {newAddress,notFoundPage} from '../src/worker/pages.mjs';
import {articleFiles} from '../scripts/article-files.mjs';
import {researchTiers,tierTable} from '../src/lib/research-page.mjs';

const sample=readMerges({pages:[{path:'/town',groups:[{heading:'World states',members:{'/town/ruined':'Ruined','/town/held':['Held','state-held']}},{article:{'/core':'Core'},members:{'/wells':'Wells'}}]}]});
test('a page lists its articles with their sections',()=>{
  assert.deepEqual([...sample.members.values()].map(m=>[m.from,m.path,m.level]),[['/town/ruined','/town#ruined',3],['/town/held','/town#state-held',3],['/core','/town#core',2],['/wells','/town#wells',3]]);
  assert.throws(()=>readMerges({pages:[{path:'/a',groups:[{members:{'/b':'B'}}]},{path:'/b',groups:[{members:{'/c':'C'}}]}]}),/cannot hold others/);
  assert.throws(()=>readMerges({pages:[{path:'/a',groups:[{members:{'/b':'B'}}]},{path:'/c',groups:[{members:{'/b':'B'}}]}]}),/merged twice/);
});
test('every listed article exists, once, and keeps its title in the search and its categories',()=>{
  const entries=articleFiles(),none={hosts:new Map(),members:new Map()};
  const before=buildCatalog(entries,undefined,undefined,none),after=buildCatalog(entries);
  for(const {from,path,host}of merges.members.values()){
    assert.ok(before.articles.has(from),from);assert.ok(after.articles.has(host),host);assert.ok(!after.articles.has(from),from);
    assert.equal(after.href(from),path);assert.equal(after.redirects.get(from),path);
  }
  for(const {path,groups,overview}of merges.hosts.values()){
    const anchors=[...groups.flatMap(g=>[g.id,g.top?.anchor,...g.members.map(m=>m.anchor)]),overview?.id].filter(Boolean);
    assert.equal(new Set(anchors).size,anchors.length,path+' has two sections at one address');
  }
  assert.equal(after.byId.size,before.byId.size);
  assert.deepEqual(after.searchTitles.map(([title])=>title).sort(),before.searchTitles.map(([title])=>title).sort());
  assert.deepEqual([...after.categories.values()].map(c=>[c.path,c.members.length]),[...before.categories.values()].map(c=>[c.path,c.members.length]));
});
test('old addresses lead to the section, also through older redirects and in other languages',()=>{
  assert.deepEqual(mergedRedirects('/ruins /town/ruined 301\n# Note\n/kept /town 301\n',sample).split('\n').filter(l=>l.startsWith('/')),
    ['/ruins /town#ruined 301','/kept /town 301','/town/ruined /town#ruined 301','/town/held /town#state-held 301','/core /town#core 301','/wells /town#wells 301']);
  assert.ok(mergedRedirects(readFileSync('public/_redirects','utf8')).length);
  const list={moved:{'/wells':'/town#wells'},languages:['ru','zh']};
  assert.equal(newAddress('/wells',list),'/town#wells');assert.equal(newAddress('/ru/wells/',list),'/ru/town#wells');
  for(const path of ['/missing','/de/wells','/constructor','/ru'])assert.equal(newAddress(path,list)||null,null);
  // A missing page is answered in the language of its address.
  assert.equal(notFoundPage('/ru/missing',list),'/ru/404');assert.equal(notFoundPage('/missing',list),'/404');assert.equal(notFoundPage('/de/x',list),'/404');
});
test('a section keeps its links, notes and headings to itself',()=>{
  const $=load(scopeSection('<h2 id="shops" tabindex="-1">Shops</h2><h3 id="bar">Bar</h3><p><a href="#shops">up</a><a href="#elsewhere">out</a><sup id="cite_ref-1"><a href="#cite_note-1">1</a></sup></p><ol><li id="cite_note-1">x</li></ol>',{anchor:'ruined',level:3}),{},false);
  assert.deepEqual($('h4,h5').map((_,e)=>e.name+e.attribs.id).get(),['h4ruined-shops','h5ruined-bar']);
  assert.deepEqual($('a').map((_,e)=>e.attribs.href).get(),['#ruined-shops','#elsewhere','#ruined-cite_note-1']);
});

const href=path=>path;
const facts=[{heading:'Details',rows:[['Estimated Time','<1 Hour'],['Tech Level','1'],['Costs','2 ',['Books','/book']]]}];
test('a technology\'s levels become one table and its other text stays',()=>{
  const level=(name,time)=>`<h2 id="${name.toLowerCase().replace(' ','-')}">${name}</h2><h2 id="details">Details</h2><h3><strong>Estimated Time</strong></h3><p>${time}</p><h3>Costs</h3><p>3 <a href="/book">Books</a></p>`;
  const {html,tiers}=researchTiers('<aside class="historical-notice"><blockquote><table><tr><td>This article has been updated for Kenshi version 1.0.68.</td></tr></table></blockquote></aside><p>Wells give water.</p>'+level('Wells II','5 Hours')+level('Wells III','7 Hours')+'<p>After the levels.</p><h2 id="bugs">Bugs</h2><p>None.</p>',{factGroups:facts},'Wells',href);
  assert.equal(html,'<p>Wells give water.</p><p>After the levels.</p><h2 id="bugs">Bugs</h2><p>None.</p>');
  assert.deepEqual(tiers.map(t=>t.name),['Wells','Wells II','Wells III']);
  const $=load(tierTable(tiers,'Wells'));
  assert.deepEqual($('tbody th').map((_,e)=>e.attribs.id??'').get(),['','wells-ii','wells-iii']);
  assert.deepEqual($('[data-sort-value]').map((_,e)=>e.attribs['data-sort-value']).get(),['0.5','5','7']);
  assert.equal($('tbody tr').eq(1).text(),'Wells II—5 Hours3 Books');
  assert.throws(()=>researchTiers('<h3>Costs</h3><h3>Results</h3>',{factGroups:[]},'Broken',href),/cannot be read/);
});
