import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {load} from 'cheerio';import {parse} from 'yaml';
import {parseCsv,links,readPorts,update} from '../scripts/meitou/ports.mjs';
import {portsHtml,mergePorts} from '../src/lib/meitou-ports.mjs';
import {reportsUrl,publishedCsv,readReports,scrape,collect,personaName,update as updateReported} from '../scripts/meitou/reported.mjs';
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
 // The retired community sheet's final list: all 124 of its entries stay, and nothing links back to the sheet.
 const saved=JSON.parse(fs.readFileSync('src/data/meitou-ports.json','utf8'));assert.equal(saved.mods.length,124);
 assert.doesNotMatch(portsHtml(saved),/docs\.google\.com|sheet note/);
 for(const mod of saved.mods){assert.ok(['Ported','Built in'].includes(mod.status));for(const url of [...mod.original,...mod.port])assert.deepEqual(links(url),[url]);}
 const flow=parse(fs.readFileSync('.github/workflows/meitou-ports.yml','utf8'));assert.equal(flow.on.schedule.length,1);assert.equal(flow.on.pull_request,undefined);
 assert.deepEqual(flow.permissions,{contents:'read'});
 const {env,steps}=flow.jobs.update,commands=steps.map(s=>s.run??'').join('\n');
 assert.equal(steps[0].with.ref,'beta');assert.equal(steps[0].with['persist-credentials'],false);assert.ok(!['main','beta'].includes(env.BRANCH));
 assert.deepEqual(commands.match(/git push .*/g),['git push --force origin "HEAD:refs/heads/$BRANCH"']);
 assert.match(commands,/gh pr create --head "\$BRANCH" --base beta /);assert.match(commands,/gh pr merge "\$BRANCH" --auto --merge /);
 // The sheet is read before the bot's key is used, and only the last step gets its token.
 const read=steps.findIndex(s=>s.id==='sheet'),bot=steps.findIndex(s=>s.id==='bot');assert.ok(read>0&&read<bot);
 const open=steps.findIndex(s=>s.name==='Open the pull request');assert.ok(open>bot);
 assert.deepEqual(steps.filter(s=>JSON.stringify(s).includes('steps.bot.outputs.token')),[steps[open]]);
 // The retired community sheet is no longer read; a failed report read still turns the run red, after the pull request.
 const reports=steps.findIndex(s=>s.id==='reports');assert.ok(reports>0&&reports<read);assert.equal(steps[reports]['continue-on-error'],true);
 assert.doesNotMatch(commands,/ports\.mjs/);assert.doesNotMatch(JSON.stringify(flow),/docs\.google\.com\/spreadsheets\/d\/1h6H/);
 assert.equal(steps.findIndex(s=>s.id==='reports'),steps.findIndex(s=>s.env?.PORT_REPORTS_CSV==='${{ vars.PORT_REPORTS_CSV }}'));
 assert.ok(steps.at(-1).if.includes("steps.reports.outcome == 'failure'"));assert.match(steps.at(-1).run,/exit 1/);
 assert.match(env.LIST,/meitou-reported-ports\.json/);
});
test('site pages send port requests to the request form, not the tracking sheet',()=>{
 const pages=['meitou.md','meitouclient/index.md','meitouclient/obsolete-mods.md'].map(p=>fs.readFileSync('src/content/site/'+p,'utf8'));
 for(const text of pages){
  assert.doesNotMatch(text,/docs\.google\.com\/spreadsheets/);
  assert.match(text,/\]\(\/contact\/mod-request\?topic=port\)/);
 }
});

const published='https://docs.google.com/spreadsheets/d/e/2PACX-1vTabcdefghijklmnopqrstuvwxyz/pub?gid=1&single=true&output=csv';
const kenshi=(title,creator='76561198000000001')=>({found:true,kenshi:true,title,creator});
test('the approved ports are read only from a published Google Sheets CSV',()=>{
 assert.ok(publishedCsv(published));assert.ok(publishedCsv(reportsUrl));
 for(const link of ['http://docs.google.com/spreadsheets/d/e/2PACX-1vTabcdefghijklmnopqrstuvwxyz/pub?output=csv','https://docs.google.com.evil.example/spreadsheets/d/e/2PACX-1vTabcdefghijklmnopqrstuvwxyz/pub?output=csv',
  'https://docs.google.com/spreadsheets/d/1h6HXRgT1MbioPtgj3enuXIdevj2JWaRU8qSz-99Haoo/export?format=csv',published.replace('output=csv','output=html'),'',undefined])assert.equal(publishedCsv(link),false,String(link));
});
test('approved reports keep each port once, known links only, and a plain credit',()=>{
 const reports=readReports('Port Workshop ID,Original link,Ported by\n3845649561,'+steam(3742288543)+',"dx\u202eseba"\n3845649561,,again\nnot an id,,x\n1111,https://evil.example/a,"=HYPERLINK(""x"")"\n2222,'+steam(2222)+',\n');
 assert.deepEqual(reports,[{id:'3845649561',original:[steam(3742288543)],by:'dx seba'},{id:'1111',original:[],by:'=HYPERLINK("x")'},{id:'2222',original:[],by:''}]);
 assert.throws(()=>readReports('Workshop,Link\n1,2\n'),/column/);
});
test('a reported port is named and credited from Steam, and leaves the list when Steam no longer has it',async()=>{
 const items={'3845649561':kenshi('Advanced Medic AI Port'),'3742288543':kenshi('Advanced Medic AI'),'4000':{found:false},'5000':{found:true,kenshi:false,title:'RimWorld mod'}};
 const services={steam:async id=>items[id],persona:async id=>{assert.equal(id,'76561198000000001');return 'dxseba';}};
 assert.deepEqual(await scrape({id:'3845649561',original:[steam(3742288543)],by:''},services),
  {id:'3845649561',name:'Advanced Medic AI',status:'Ported',original:[steam(3742288543)],port:[steam(3845649561)],by:'dxseba'});
 assert.equal((await scrape({id:'3845649561',original:['https://www.nexusmods.com/kenshi/mods/1'],by:'Credit'},services)).name,'Advanced Medic AI Port','a port of a mod off the Workshop is named after itself');
 assert.equal((await scrape({id:'3845649561',original:[],by:'Credit'},services)).by,'Credit','the reported credit wins');
 assert.equal(await scrape({id:'4000',original:[],by:''},services),null);assert.equal(await scrape({id:'5000',original:[],by:''},services),null);
});
test('a port Steam could not be asked about keeps its last entry, and an unchanged list keeps its date',async()=>{
 const kept={id:'7000',name:'Kept',status:'Ported',original:[],port:[steam(7000)],by:'x'};
 const {mods,failed}=await collect([{id:'7000',original:[],by:''},{id:'8000',original:[],by:''},{id:'3845649561',original:[],by:'B'}],{mods:[kept]},
  {steam:async id=>{if(id!=='3845649561')throw Error('down');return kenshi('Alpha');},persona:async()=>''});
 assert.deepEqual(failed,['7000','8000']);assert.deepEqual(mods.map(m=>m.name),['Alpha','Kept']);
 const previous={updated:'2026-12-01',mods};assert.equal(updateReported(previous,structuredClone(mods),'2026-12-02'),previous);
 assert.equal(updateReported(previous,mods.slice(1),'2026-12-02').updated,'2026-12-02');
});
test('a Steam persona name is read from the profile XML as plain text',async()=>{
 const xml=name=>async url=>{assert.equal(url,'https://steamcommunity.com/profiles/76561198000000001/?xml=1');return new Response('<profile><steamID><![CDATA['+name+']]></steamID></profile>');};
 assert.equal(await personaName('76561198000000001',xml('<b>dx\nseba</b>')),'<b>dx seba</b>');
 assert.equal(await personaName('../x',xml('no')),'');
});
test('approved reports complete the sheet\'s rows or join the list, and the page shows them',()=>{
 const sheet={updated:'2026-12-20',mods:[{name:'Medic',status:'Built in',original:[steam(1)],port:[],by:''},{name:'Other',status:'Ported',original:[],port:[steam(5)],by:'Sheet',note:false}]};
 const reported={updated:'2026-12-27',mods:[{id:'2',name:'Medic',status:'Ported',original:[steam(1)],port:[steam(2)],by:'Porter'},
  {id:'5',name:'Other port',status:'Ported',original:[],port:[steam(5)],by:'Reporter'},{id:'9',name:'Brand new',status:'Ported',original:[],port:[steam(9)],by:'Z'}]};
 const merged=mergePorts(sheet,reported);
 assert.equal(merged.updated,'2026-12-27');
 assert.deepEqual(merged.mods,[{name:'Brand new',status:'Ported',original:[],port:[steam(9)],by:'Z'},
  {name:'Medic',status:'Ported',original:[steam(1)],port:[steam(2)],by:'Porter'},{name:'Other',status:'Ported',original:[],port:[steam(5)],by:'Sheet',note:false}]);
 assert.equal(sheet.mods[0].status,'Built in','the sheet\'s list is not changed in place');
 assert.equal(mergePorts(sheet,{updated:'',mods:[]}).updated,'2026-12-20');
 const $=load(portsHtml(merged));assert.equal($('tbody tr').length,3);
 const saved=JSON.parse(fs.readFileSync('src/data/meitou-reported-ports.json','utf8'));assert.ok(Array.isArray(saved.mods));
});
