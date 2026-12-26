// The numbers behind the Weapons page (docs/weapons.md), against what the game shows for the same weapons.
import test from 'node:test';
import assert from 'node:assert/strict';
import atlas from '../src/data/weapon-icons.json' with {type:'json'};
import {classes,weaponData} from '../src/lib/weapon-data.mjs';
import {classButtons,classHtml,crossbowsHtml,folds,pageData} from '../src/lib/weapon-html.mjs';
import {membersOf,merges} from '../src/lib/merged-pages.mjs';
const {qualities,weapons,crossbows}=weaponData(),weapon=name=>weapons.find(each=>each.name===name),at=(name,quality,made='world')=>weapon(name)[made][qualities.findIndex(each=>each.name===quality)];

test('the qualities run from the worst maker to the best',()=>{
  assert.deepEqual(qualities.map(({name})=>name),['Rusted Junk','Rusting Blade','Mid-Grade Salvage','Old Refitted Blade','Refitted Blade','Catun No.1','Catun No.2','Catun No.3','Mk I','Mk II','Mk III','Edge Type 1','Edge Type 2','Edge Type 3','Meitou']);
});
test('a weapon has the numbers the game shows',()=>{
  assert.deepEqual(at('Katana','Catun No.1'),{cut:.81,blunt:0,strength:2.4,weight:2.4,value:9445,attack:4,defence:-4});
  assert.deepEqual(at('Bull Horn Axe','Old Refitted Blade'),{cut:.173,blunt:.72,strength:28.8,weight:14.4,value:4762,attack:0,defence:0});
  assert.deepEqual(at('Exile Plank','Meitou'),{cut:1.76,blunt:2.4,strength:96,weight:48,value:62956,attack:0,defence:0});
  assert.equal(at('Long Cleaver','Edge Type 3').value,28996);
  assert.equal(at('Katana','Rusted Junk').attack,3);
});
test('only what is made is shown',()=>{
  assert.equal(at('Bull Horn Axe','Mk I'),null);assert.equal(at('Exile Plank','Edge Type 3'),null);
  assert.ok(at('Katana','Edge Type 2','own'));
  for(const quality of ['Edge Type 3','Meitou'])for(const {name} of weapons)assert.equal(at(name,quality,'own'),null,name);
  for(const {name,world} of weapons)assert.ok(world.some(Boolean),name+' is made by nobody');
});
test('damage grows with the quality of one maker, and every number is sound',()=>{
  for(const {name,world,own} of weapons)for(const list of [world,own])list.forEach((each,index)=>{
    if(!each)return;for(const [key,value] of Object.entries(each))assert.ok(Number.isFinite(value),[name,key].join());
    const before=list[index-1];if(before&&(list===own||qualities[index].maker===qualities[index-1].maker))assert.ok(each.cut+each.blunt>before.cut+before.blunt&&each.value>before.value,name+' '+qualities[index].name);
  });
});
test('a crossbow has the numbers the game shows',()=>{
  const {weight,grades}=crossbows.find(({name})=>name==='Ranger');
  assert.equal(weight,3.5);
  assert.deepEqual(grades,[{name:'Prototype',damage:[23,34],range:61,reload:[3,4.5],value:1546},{name:'Masterwork',damage:[38,57],range:79,reload:[2,4],value:18196}]);
});
test('every weapon is on the page once, with a picture, in the class whose article shares it',()=>{
  const sections=membersOf(merges.hosts.get('/weapons')).map(({anchor})=>anchor),link=()=>null;
  assert.deepEqual(sections.slice(0,classes.length),classes.map(([,,id])=>id));assert.deepEqual(Object.keys(folds).sort(),sections.toSorted());
  const html=classes.map(([,,id])=>classHtml(id,link)).join('');
  for(const index of weapons.keys())assert.equal(html.split('data-weapon="'+index+'"').length-1,2,weapons[index].name);
  for(const {id,name} of [...weapons,...crossbows])assert.ok(atlas.icons[id],name+' has no picture: run scripts/shops/icons.mjs');
  assert.equal(JSON.parse(pageData()).length,weapons.length);
  for(const [,,id] of classes)assert.ok(classButtons().includes('href="#'+id+'"'));
  for(const {name} of crossbows)assert.ok(crossbowsHtml(link).includes(name.replace("'",'&#39;')),name);
});
