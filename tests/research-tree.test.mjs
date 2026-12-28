import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {mergeResearch,contested,layout,categoryOf,tier} from '../src/lib/research-tree.mjs';

const base={research:{
  'r1-gamedata.base':{fields:{category:'Core',level:1,time:4},references:{'enable buildings':[['b1-gamedata.base',0,0,0],['b2-gamedata.base',0,0,0]]}},
  'r2-gamedata.base':{fields:{category:'Core',level:1},references:{requirements:[['r1-gamedata.base',0,0,0]]}},
},names:new Map([['r1-gamedata.base','Basics'],['r2-gamedata.base','More']])};
const a={mod:{id:'a',short:'A'},rows:[['r1-gamedata.base','Basics',0,null,1],['n1-A.mod','Shared',0,null,0]],research:{
  'r1-gamedata.base':{fields:{category:'Industry'},references:{'enable buildings':[['b3-A.mod',0,0,0]]},removed:{'enable buildings':['b2-gamedata.base']},base:{category:'Core'}},
  'n1-A.mod':{fields:{category:'Industry',level:2},references:{}}}};
const b={mod:{id:'b',short:'B'},rows:[['r1-gamedata.base','Better basics',0,null,1],['n1-A.mod','Shared',0,null,0]],research:{
  'r1-gamedata.base':{fields:{category:'Farming'},base:{category:'Core'}},
  'n1-A.mod':{fields:{category:'Smithing',level:3},references:{}}}};

test('a later mod wins a value two mods set, and every file\'s value is kept in load order',()=>{
  const r1=mergeResearch(base,[a,b]).get('r1-gamedata.base');
  assert.equal(r1.fields.category,'Farming');
  assert.deepEqual(contested(r1).find(c=>c.key==='category').values.map(([mod,v])=>[mod?.short??null,v]),[[null,'Core'],['A','Industry'],['B','Farming']]);
  const swapped=mergeResearch(base,[b,a]).get('r1-gamedata.base');
  assert.equal(swapped.fields.category,'Industry');
  assert.equal(contested(swapped).find(c=>c.key==='category').winner.short,'A');
});
test('a change adds and takes out the links it names and keeps the rest; the base game is untouched',()=>{
  const r1=mergeResearch(base,[a]).get('r1-gamedata.base');
  assert.deepEqual(r1.links['enable buildings'].map(l=>l[0]),['b1-gamedata.base','b3-A.mod']);
  assert.deepEqual(r1.changes[0].removed,{'enable buildings':['b2-gamedata.base']});
  assert.equal(base.research['r1-gamedata.base'].references['enable buildings'].length,2);
  assert.equal(mergeResearch(base,[]).get('r1-gamedata.base').fields.category,'Core');
});
test('a rename comes from the mod\'s index, and a new entry in two mods is replaced whole by the later one',()=>{
  const nodes=mergeResearch(base,[a,b]);
  assert.equal(nodes.get('r1-gamedata.base').fields.name,'Better basics');
  assert.deepEqual(nodes.get('r1-gamedata.base').history.name.map(([mod,v])=>[mod?.short??null,v]),[[null,'Basics'],['B','Better basics']]);
  const shared=nodes.get('n1-A.mod');
  assert.equal(shared.madeBy.short,'B');assert.equal(shared.fields.category,'Smithing');assert.deepEqual(shared.replaced.map(m=>m.short),['A']);
});
test('the layout puts research in its tech level\'s column, right of what it needs, and closes empty columns',()=>{
  const nodes=mergeResearch(base,[a,b]);
  const {columns,edges}=layout(nodes,[...nodes.keys()]);
  assert.deepEqual(columns.map(c=>c.ids),[['r1-gamedata.base'],['r2-gamedata.base'],['n1-A.mod']]);
  assert.deepEqual(columns.map(c=>c.levels),[[1,1],[1,1],[3,3]]);
  assert.deepEqual(edges,[['r1-gamedata.base','r2-gamedata.base']]);
});
test('a cycle in requirements is broken instead of hanging, and every research is placed once',()=>{
  const loop={research:{x:{fields:{level:1},references:{requirements:[['y',0,0,0]]}},y:{fields:{level:2},references:{requirements:[['x',0,0,0]]}}},names:new Map()};
  const nodes=mergeResearch(loop,[]),{columns}=layout(nodes,['x','y']);
  assert.deepEqual(columns.flatMap(c=>c.ids).sort(),['x','y']);
});
test('research with no category is uncategorized, and tiers are Roman numerals',()=>{
  assert.equal(categoryOf({fields:{category:'  '}}),'Uncategorized');
  assert.deepEqual([1,4,6].map(tier),['I','IV','VI']);
});
test('with UWE loaded, research it moves to another category shows where it was',()=>{
  const read=f=>JSON.parse(fs.readFileSync('public/fcs-viewer/'+f,'utf8'));
  const index=read('data/index.json'),names=new Map(index.records.map(r=>[r[0],r[1]]));
  const nodes=mergeResearch({research:read('data/Research.json'),names},[{mod:{id:'uwe',short:'UWE'},research:read('mods/uwe/Research.json'),rows:read('mods/uwe/index.json').records}]);
  const moved=[...nodes.values()].filter(n=>n.history.category?.[0][0]===null&&n.history.category.at(-1)[1]!==n.history.category[0][1]);
  assert.ok(moved.length>10,'UWE moves base game research');
  assert.ok(nodes.size>Object.keys(read('data/Research.json')).length,'UWE adds research');
  const {columns}=layout(nodes,[...nodes.keys()]);
  assert.equal(columns.flatMap(c=>c.ids).length,nodes.size);
});
