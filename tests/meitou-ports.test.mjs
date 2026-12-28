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
test('a mod typed over the first headings is still read, and so are the rows below it',()=>{
 const mods=readPorts('Typed over,Ported,'+steam(3)+',Port Link,Ported By,Notes,\nBelow,Redundant in Meitou,,,,,\n');
 assert.deepEqual(mods.map(m=>[m.name,m.status,m.original]),[['Below','Built in',[]],['Typed over','Ported',[steam(3)]]]);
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
test('the saved list is valid and the daily job proposes it to beta, never pushing to a protected branch',()=>{
 const saved=JSON.parse(fs.readFileSync('src/data/meitou-ports.json','utf8'));assert.ok(saved.mods.length);
 for(const mod of saved.mods){assert.ok(['Ported','Built in'].includes(mod.status));for(const url of [...mod.original,...mod.port])assert.deepEqual(links(url),[url]);}
 const flow=parse(fs.readFileSync('.github/workflows/meitou-ports.yml','utf8'));assert.equal(flow.on.schedule.length,1);assert.equal(flow.on.pull_request,undefined);
 assert.deepEqual(flow.permissions,{contents:'read'});
 const {env,steps}=flow.jobs.update,commands=steps.map(s=>s.run??'').join('\n');
 assert.equal(steps[0].with.ref,'beta');assert.equal(steps[0].with['persist-credentials'],false);assert.ok(!['main','beta'].includes(env.BRANCH));
 assert.deepEqual(commands.match(/git push .*/g),['git push --force origin "HEAD:refs/heads/$BRANCH"']);
 assert.match(commands,/gh pr create --head "\$BRANCH" --base beta /);assert.match(commands,/gh pr merge "\$BRANCH" --auto --merge /);
 // The sheet is read before the bot's key is used, and only the last step gets its token.
 const read=steps.findIndex(s=>s.id==='sheet'),bot=steps.findIndex(s=>s.id==='bot');assert.ok(read>0&&read<bot);
 assert.deepEqual(steps.filter(s=>JSON.stringify(s).includes('steps.bot.outputs.token')),[steps.at(-1)]);
});
test('site pages send port requests to the request form, not the tracking sheet',()=>{
 const pages=['meitou.md','meitouclient/index.md','meitouclient/obsolete-mods.md'].map(p=>fs.readFileSync('src/content/site/'+p,'utf8'));
 for(const text of pages){
  assert.doesNotMatch(text,/docs\.google\.com\/spreadsheets/);
  assert.match(text,/\]\(\/contact\/mod-request\?topic=port\)/);
 }
});
