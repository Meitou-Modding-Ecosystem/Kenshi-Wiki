import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import exported from '../src/data/game-export/shops.json' with {type:'json'};
import atlas from '../src/data/shopping-icons.json' with {type:'json'};
import {condition,goodPicture,shoppingTowns,weaponPrice} from '../src/lib/shopping-data.mjs';
import {needs,townHtml,townNeeds,townShops} from '../src/lib/shopping-html.mjs';
import {isShoppingPath,shoppingPages} from '../src/lib/shopping-pages.mjs';
import {buildCatalog} from '../src/lib/catalog.mjs';
import {languages,translatedPaths} from '../src/lib/languages.mjs';
const towns=shoppingTowns(),town=name=>towns.find(each=>each.town===name),shop=(name,type,state=0)=>town(name).states[state].shops.find(each=>each.type===type);
const price=(name,type,good)=>shop(name,type).goods.find(each=>each.name===good)?.price;

test('every town with a shop has a page at an address of its own',()=>{
  const {local}=buildCatalog();
  assert.equal(shoppingPages.length,new Set(shoppingPages.map(page=>page.path)).size);
  for(const {path} of shoppingPages){assert.ok(isShoppingPath(path),path);assert.ok(local.has(path),path);}
  assert.deepEqual(towns.map(each=>each.town),[...new Set(exported.entries.map(({data})=>data.town))].sort((a,b)=>a.localeCompare(b,'en')));
  for(const {town,states:[first]} of towns)assert.ok(first.shops.length,town);
});
test('prices follow the game: plain, crafted, cheap at the Thieves’ Guild and graded',()=>{
  assert.deepEqual(price('Stack','General Shop','Copper'),[180,180]);
  assert.deepEqual(price('Stack','General Shop','Basic First Aid Kit'),[76,76]);
  assert.equal(shop('Stack',"Thieves' Guild").priceFactor,.5);
  assert.ok(weaponPrice(100,80,1)>weaponPrice(100,20,1));
  // The game multiplies in single precision: 350 x 1.4 is 490, not 489.
  assert.equal(weaponPrice(350,80,1.4),28996);
  for(const {town,states} of towns)for(const {shops} of states)for(const {type,goods} of shops)for(const {name,chance,price} of goods){
    assert.ok(chance>0&&chance<=1.0001,[town,type,name,chance].join());
    if(price)assert.ok(Number.isInteger(price[0])&&price[0]>=0&&price[1]>=price[0],[town,type,name,price].join());
  }
});
test('a town names its later states and what brings them about',()=>{
  const stack=town('Stack').states;
  assert.deepEqual(stack.map(each=>each.name),[null,'Held by the Shek Kingdom',"Held by Kral's Chosen",'Destroyed']);
  assert.deepEqual(stack[1].when,[['High Inquisitor Seta is dead or captured','Esata the Stone Golem is alive']]);
  assert.equal(stack[3].shops.length,0);
  assert.equal(condition('not (Seto is alive (you took part))'),'Seto is dead or captured');
  assert.equal(condition('Seto is not alive (you took part)'),'you killed or captured Seto');
  for(const {town,states} of towns){assert.equal(new Set(states.map(each=>each.name)).size,states.length,town);for(const {when} of states.slice(1))assert.ok(when.length&&when.flat().every(Boolean),town);}
});
test('every shop of every state is on its page once, under a heading that can be linked',()=>{
  for(const each of towns){
    const shops=townShops(each),ids=shops.map(({id})=>id);
    assert.equal(new Set(ids).size,ids.length,each.town);
    each.states.forEach(({shops:here},at)=>{
      const shown=shops.filter(({states})=>states.includes(at));
      assert.equal(shown.length,here.length,each.town+' '+at);assert.equal(new Set(shown.map(({heading})=>heading)).size,shown.length,each.town+' '+at);
    });
    const {html}=townHtml(each.town,()=>null);
    for(const id of ids)assert.ok(html.includes('<h2 id="'+id+'"'),each.town+'#'+id);
    // Without the reader's yes, nothing of a later state is shown or searched.
    for(const [tag,states] of html.matchAll(/<(?:div|a|section)[^>]* data-states="([^"]+)"[^>]*>/g))assert.equal(/ data-pagefind-ignore hidden/.test(tag),!states.split(' ').includes('0'),each.town+' '+tag);
  }
});
test('the table knows every kind of shop',()=>{
  // Homes, headquarters and slavers sell nothing a column stands for.
  const none=['Slave Shop','Ray empire pro-slave','Residential','Residential Small','Hideout','Thief Group','Skinhouse','Cannibal Hunter HQ','Tech Workshop','The Great Library','Bank'];
  const kinds=[...new Set(exported.entries.map(({data})=>data.type))],known=needs.flatMap(([,types])=>types);
  assert.deepEqual(kinds.filter(kind=>!known.includes(kind)&&!none.includes(kind)),[]);
  for(const {path,shops} of townNeeds())for(const each of shops)if(each)assert.ok(each.id&&!each.id.startsWith('held-by'),path);
});
test('the picture of the goods is up to date',()=>{
  const wanted=new Set(towns.flatMap(({states})=>states.flatMap(({shops})=>shops.flatMap(({goods})=>goods.map(({id})=>id)))).filter(goodPicture));
  assert.deepEqual(Object.keys(atlas.icons).sort(),[...wanted].sort(),'Run node scripts/shops/icons.mjs');
  for(const [x,y,width,height] of Object.values(atlas.icons))assert.ok(x+width<=atlas.size[0]&&y+height<=atlas.size[1]);
  assert.ok(fs.statSync('public/icons/shopping.webp').size<700_000);
});
test('one file translates every shopping page',()=>{
  for(const {code} of languages)if(fs.existsSync('src/translations/'+code+'/pages/shopping.json'))for(const {path} of shoppingPages)assert.ok(translatedPaths().get(code).has(path),code+path);
});
