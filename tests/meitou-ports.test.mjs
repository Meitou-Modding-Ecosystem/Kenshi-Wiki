import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {load} from 'cheerio';import {parse} from 'yaml';
import {parseCsv,links,readPorts,update} from '../scripts/meitou/ports.mjs';
import {portsHtml} from '../src/lib/meitou-ports.mjs';
const head=',Status,https://steamcommunity.com/workshop/filedetails/?id=1,Port Link,Ported By,Notes,\n';
const steam=id=>'https://steamcommunity.com/sharedfiles/filedetails/?id='+id;
test('CSV cells keep quoted commas, quotes and line breaks',()=>{
 assert.deepEqual(parseCsv('a,"b, ""c""\nd",\r\ne,f,g'),[['a','b, "c"\nd',''],['e','f','g']]);assert.throws(()=>parseCsv('"open'));
});
test('only ported and built-in mods are listed, in name order, without copying notes',()=>{
 const mods=readPorts(head+'Zed,Ported,https://steamcommunity.com/workshop/filedetails/?id=5,https://steamcommunity.com/sharedfiles/filedetails/?edit=true&id=6,Port by dxseba,private chatter,\n"Alpha\n",Redundant in Meitou,,,,,\nLater,Not started,,,,,\nHalf,Partial,,,,,\nNOTE TO ANYONE,,,,,,\n');
 assert.deepEqual(mods,[{name:'Alpha',status:'Built in',original:[],port:[],by:'',note:false},{name:'Zed',status:'Ported',original:[steam(5)],port:[steam(6)],by:'dxseba',note:true}]);
});
test('links are limited to known mod hosts',()=>{
 assert.deepEqual(links('javascript:alert(1) http://steamcommunity.com/sharedfiles/filedetails/?id=1 https://evil.example/?id=2 https://steamcommunity.com.evil.example/a https://steamcommunity.com/linkfilter/?url=https://evil.example https://user@github.com/a/b'),[]);
 assert.deepEqual(links('https://www.nexusmods.com/kenshi/mods/1?tab=posts '+steam(9)+' (dxseba) '+steam(9)),['https://www.nexusmods.com/kenshi/mods/1',steam(9)]);
});
test('a changed layout, an empty sheet or a sudden shrink stops the update; an unchanged list keeps its date',()=>{
 assert.throws(()=>readPorts('Name,State\nA,Ported\n'),/column/);
 const mods=Array.from({length:8},(_,i)=>({name:'Mod '+i})),previous={updated:'2026-01-01',mods};
 assert.throws(()=>update(previous,[],'2026-01-02'));assert.throws(()=>update(previous,mods.slice(0,5),'2026-01-02'),/shrank/);
 assert.equal(update(previous,structuredClone(mods),'2026-01-02'),previous);assert.equal(update(previous,mods.slice(0,7),'2026-01-02').updated,'2026-01-02');
});
test('sheet text cannot add markup to the page',()=>{
 const $=load(portsHtml({updated:'2026-12-21',mods:[{name:'<img src=x onerror=alert(1)>',status:'Ported',original:[],port:[steam(1)],by:'<b>x</b>',note:false}]}));
 assert.equal($('img,b').length,0);assert.equal($('tbody th').text(),'<img src=x onerror=alert(1)>');
});
test('the saved list is valid and the daily job updates both branches then publishes them',()=>{
 const saved=JSON.parse(fs.readFileSync('src/data/meitou-ports.json','utf8'));assert.ok(saved.mods.length);
 for(const mod of saved.mods){assert.ok(['Ported','Built in'].includes(mod.status));for(const url of [...mod.original,...mod.port])assert.deepEqual(links(url),[url]);}
 const flow=parse(fs.readFileSync('.github/workflows/meitou-ports.yml','utf8'));assert.equal(flow.on.schedule.length,1);assert.equal(flow.on.pull_request,undefined);
 assert.match(flow.jobs.update.strategy.matrix.branch,/\["main","beta"\]/);assert.match(flow.jobs.update.steps.at(-1).run,/gh workflow run release\.yml --ref "\$BRANCH"/);
});
