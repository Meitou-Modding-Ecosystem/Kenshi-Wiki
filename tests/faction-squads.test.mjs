import test from 'node:test';import assert from 'node:assert/strict';
import {load} from 'cheerio';
import {factionSquads,squadsHtml,countText,gameFaction,merged} from '../src/lib/faction-squads.mjs';
const squad=(name,faction,data)=>({name,faction,data:{record:name+'-r',unique:false,trader:false,...data}});
const squads=[
 squad('Patrol','Holy Nation',{composition:{leader:{name:'Paladin',min:1,max:1},squad:[{name:'Holy Sentinel',min:3,max:5}],animals:[{name:'Bull',min:1,max:1}],random:{min:1,max:2,from:[{name:'Monk',weight:100}]}}}),
 squad('Old','Holy Nation',{leader:'Inquisitor',members:['Paladin']}),
 squad('Other','United Cities',{}),squad('Storage','Holy Nation',{composition:{}}),squad('__test','Holy Nation',{leader:'Tester'})];
const towns=[{name:'Blister Hill',data:{residents:['patrol'],bar:[],roaming:['Patrol']}}];
const spawns=[{name:'Okran\'s Pride',data:{squads:[{record:'Patrol-r',sharePct:12.5}]}}];
test('a faction gets its own squads, without test or empty templates, in name order with towns and biomes',()=>{
 const rows=factionSquads('holy nation',{squads,towns,spawns});
 assert.deepEqual(rows.map(r=>r.name),['Old','Patrol']);
 assert.deepEqual(rows[1].towns,[{town:'Blister Hill',role:'resident'},{town:'Blister Hill',role:'roaming'}]);
 assert.deepEqual(rows[1].biomes,[{biome:'Okran\'s Pride',share:12.5}]);
 assert.deepEqual(rows[0].composition,{squad:[{name:'Paladin'}],leader:{name:'Inquisitor',min:1,max:1}});
 assert.equal(factionSquads('Nobody',{squads,towns,spawns}),null);
 assert.equal(gameFaction('Crimper (Faction)'),'crimper');
});
test('counts read as a number or a range, a name listed twice adds up',()=>{
 assert.deepEqual(merged([{name:'A',min:2,max:2},{name:'B',min:1,max:1},{name:'A',min:1,max:3}]),[{name:'A',min:3,max:5},{name:'B',min:1,max:1}]);
 assert.equal(countText({min:3,max:3}),'3');assert.equal(countText({min:2,max:5}),'2–5');assert.equal(countText({}),'');
});
test('the table links known articles and keeps game text as text',()=>{
 const rows=factionSquads('Holy Nation',{squads:[...squads,squad('<img src=x onerror=1>','Holy Nation',{leader:'X'})],towns,spawns});
 const $=load(squadsHtml(rows,p=>p,name=>name==='Paladin'?'/paladin':null));
 assert.equal($('img').length,0);
 const patrol=$('tbody tr').filter((_,r)=>$(r).find('th').text()==='Patrol');
 assert.equal(patrol.find('a[href="/paladin"]').text(),'Paladin');
 assert.match(patrol.find('td').eq(0).text(),/3–5 × Holy Sentinel/);
 assert.match(patrol.find('td').eq(0).text(),/1–2 drawn from: Monk/);
 assert.match(patrol.find('td').eq(2).text(),/Okran's Pride \(12\.5% of spawns there\)/);
});
