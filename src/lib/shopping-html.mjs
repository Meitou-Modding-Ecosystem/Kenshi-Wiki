// The shopping pages' HTML (docs/shopping.md). A shop that several states of a town share is on the page once and names every state it stands in.
import atlas from '../data/shopping-icons.json' with {type:'json'};
import exported from '../data/game-export/shops.json' with {type:'json'};
import {slug} from 'github-slugger';
import {shoppingTowns} from './shopping-data.mjs';

const number=new Intl.NumberFormat('en');
export const escape=text=>String(text??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt()+';');
const spans=texts=>texts.filter(Boolean).map(text=>'<span>'+escape(text)+'</span>').join(' ');

/** A thing's picture, cut out of the one file that holds them all. */
export function picture(id){
  const at=atlas.icons[id];if(!at)return '<span class="good-art"></span>';
  const [x,y,width,height]=at.map(value=>value/2);
  return '<span class="good-art"><i style="width:'+width+'px;height:'+height+'px;background-position:-'+x+'px -'+y+'px"></i></span>';
}
export const atlasWidth=atlas.size[0]/2;

const price=range=>{
  if(!range||!range[1])return '';
  const [low,high]=range;return low===high?'c.'+number.format(low):'c.'+number.format(low)+'–'+number.format(high);
};
const percent=chance=>{const value=Math.round(chance*100);return value>=90?'':value<1?'under 1%':value+'%';};
const good=(each,link)=>{
  const facts=[price(each.price),percent(each.chance)].filter(Boolean),path=link(each.name);
  return '<li'+(['weapon','crossbow'].includes(each.kind)?' class="wide"':'')+'>'+picture(each.id)+'<span class="good-name">'+(path?'<a href="'+escape(path)+'">'+escape(each.name)+'</a>':'<span>'+escape(each.name)+'</span>')+'</span>'+
    (facts.length?'<small>'+facts.map(fact=>'<span>'+fact+'</span>').join(' ')+'</small>':'')+'</li>';
};
const goodsList=(goods,link)=>'<ul class="goods">'+goods.map(each=>good(each,link)).join('')+'</ul>';
const folded=(label,count,inside)=>count?'<details><summary><span>'+label+'</span> <span class="count">'+count+'</span></summary>'+inside+'</details>':'';
const nameList=names=>'<ul class="good-names">'+names.map(name=>'<li>'+escape(name)+'</li>').join('')+'</ul>';
const isPoster=({name})=>name.startsWith('WANTED: ');
const isReading=({name,price:range})=>!isPoster({name})&&!range?.[1]||/^(?:Scripture|The Guiding Light|The Holy|A Holy)/.test(name);

function shopBody(shop,link){
  const things=shop.goods.filter(each=>!isPoster(each)&&!isReading(each)),usual=things.filter(({chance})=>chance>=.395),rare=things.filter(({chance})=>chance<.395);
  const notes=spans([shop.count>1&&shop.count+' of these in town.',shop.slaves&&'Sells slaves.',shop.buysStolen&&'Buys stolen goods.',shop.buysIllegal&&'Buys illegal goods.',
    shop.priceFactor===.5&&'Prices are half the usual.',shop.priceFactor===1.5&&'Prices are one and a half times the usual.',!shop.goods.length&&!shop.slaves&&'The game files list no stock for it.']);
  const posters=shop.goods.filter(isPoster).map(({name})=>name.slice(8)),books=shop.goods.filter(isReading).map(({name})=>name);
  return (notes?'<p class="shop-notes">'+notes+'</p>':'')+(usual.length?goodsList(usual,link):'')+folded('Only sometimes in stock',rare.length,goodsList(rare,link))+
    folded('Blueprints',shop.blueprints.length,nameList(shop.blueprints))+folded('Books and scriptures',books.length,nameList(books))+folded('Wanted posters',posters.length,nameList(posters));
}
// The picture on a shop's button.
const faces={'General Shop':'Luxury Goods',Bar:'Sake',Bakery:'Bread',Armoury:'Iron Club','Armour Shop':'Holy Chest Plate','Clothes Shop':"Drifter's Leather Jacket",'Headgear Shop':'Flared Helmet',
  'Boot Shop':"Drifter's Boots",'Mechanical Shop':'Electrical Components','General Storage':'Iron Plates',"Thieves' Guild":'Thieves Backpack'};
const faceOf=({type,goods})=>(goods.find(({name})=>name===faces[type])??goods.find(({kind})=>type==='Armour Shop'&&kind==='armour')??goods.find(each=>atlas.icons[each.id]&&!isPoster(each)&&!isReading(each)))?.id;

/** Every shop of a town once, with the states it stands in: [{id, heading, body, states: [state's place in the list], shop}]. */
export function townShops(town,link=()=>null){
  const all=[],used=new Set();
  town.states.forEach(({name,shops},at)=>{
    const here=[],totals=new Map(),seen=new Map();for(const {type} of shops)totals.set(type,(totals.get(type)??0)+1);
    for(const shop of shops){
      const body=shopBody(shop,link),shared=all.find(each=>each.shop.type===shop.type&&each.body===body&&!here.includes(each));
      seen.set(shop.type,(seen.get(shop.type)??0)+1);
      if(shared){shared.states.push(at);here.push(shared);continue;}
      let heading=shop.type;for(let n=seen.get(shop.type);(totals.get(shop.type)>1&&n)||here.some(each=>each.heading===heading);n++){heading=shop.type+' '+n;if(!here.some(each=>each.heading===heading))break;}
      const base=(name?slug(name)+'-':'')+slug(heading);let id=base;for(let n=2;used.has(id);n++)id=base+'-'+n;
      used.add(id);const made={id,heading,body,states:[at],shop};all.push(made);here.push(made);
    }
  });
  return all;
}
const territory=faction=>faction?faction.replace(/^The /,'')+' territory.':'';
const listed=names=>[...new Set(names)].join(', ');
function stateNote(town,state,at){
  const {shops,when,faction}=state,count=shops.reduce((sum,shop)=>sum+shop.count,0),hours=[...new Set(shops.map(shop=>shop.hours))].sort((a,b)=>a-b);
  const facts=count?spans([count+(count===1?' shop.':' shops.'),territory(faction),'Stock refills every '+hours.join(', ').replace(/, (\d+)$/,' or $1')+' hours.']):'<span>No shops are left.</span>';
  let changes='';
  if(at){
    const before=new Set(town.states[0].shops.map(({type})=>type)),after=new Set(shops.map(({type})=>type)),gone=[...before].filter(type=>!after.has(type)),added=[...after].filter(type=>!before.has(type));
    changes='<p>'+(when.length>1?'This state needs one of these:':'This state needs:')+'</p><ul>'+when.map(all=>'<li>'+escape(all.join(', '))+'</li>').join('')+'</ul>'+
      (!count?'':gone.length||added.length?(gone.length?'<p><b>Gone:</b> <span>'+escape(listed(gone))+'</span></p>':'')+(added.length?'<p><b>New:</b> <span>'+escape(listed(added))+'</span></p>':''):'<p>The same kinds of shop as in the default state, with other owners or stock.</p>');
  }
  return '<div class="state-note" data-states="'+at+'"'+(at?' data-pagefind-ignore hidden':'')+'>'+changes+'<p class="state-facts">'+facts+'</p></div>';
}

/** One town's page below its title: {html, outline}. link(name) gives a thing's own page, or nothing. */
export function townHtml(name,link){
  const town=shoppingTowns().find(each=>each.town===name),shops=townShops(town,link),states=town.states.slice(1);
  const at=states=>' data-states="'+states.join(' ')+'"'+(states.includes(0)?'':' data-pagefind-ignore hidden');
  const picker='<form class="town-state" hidden><label for="town-state">Town state</label><select id="town-state"'+(states.length?'':' disabled')+'><option value="0">Default State</option>'+
    (states.length?'<option value="ask">Later states (spoilers)…</option>'+states.map((state,i)=>'<option value="'+(i+1)+'" data-key="'+slug(state.name)+'">'+escape(state.name)+'</option>').join(''):'')+'</select>'+
    (states.length?'':'<p>The game has no other states for this town.</p>')+'</form>'+
    (states.length?'<div class="spoiler-warning" data-pagefind-ignore hidden><p><b>Spoiler warning.</b> <span>Later states show what can happen to this town during the game, and which characters decide it.</span></p>'+
      '<button type="button" data-spoilers="show">Show later states</button> <button type="button" data-spoilers="hide">Keep them hidden</button></div>':'');
  const buttons='<nav class="shop-buttons" aria-label="Shops in this town">'+shops.map(({id,heading,states:where,shop})=>'<a href="#'+id+'"'+at(where)+'>'+picture(faceOf(shop))+'<span>'+escape(heading)+'</span></a>').join('')+'</nav>';
  const filter='<form class="goods-filter" role="search" hidden><label for="goods-search">Find an item in this town</label><input type="search" id="goods-search" autocomplete="off"/><output for="goods-search"></output></form>';
  const key='<p class="goods-key">A percentage is the chance of finding it after a restock. Without one, it is nearly always there. A price range runs over the grades the shop can have.</p>';
  const html=picker+town.states.map((state,i)=>stateNote(town,state,i)).join('')+'<div class="town-shops">'+buttons+filter+key+
    shops.map(({id,heading,body,states:where})=>'<section class="town-shop" aria-labelledby="'+id+'"'+at(where)+'><h2 id="'+id+'" tabindex="-1">'+escape(heading)+'</h2>'+body+'</section>').join('')+'</div>';
  return {html,outline:shops.filter(({states:where})=>where.includes(0)).map(({id,heading})=>({id,label:heading,children:[]}))};
}

// What a shop is good for, by the kind it has in the game's files.
export const needs=[
  ['Weapons',['Weapon Shop','Armory','Catun Scrapmasters','Smithy','Crab Smithy','Scrapyard']],
  ['Armour',['Armor Shop','Armory','Armour King','Crab Smithy']],
  ['Clothes',['Clothes Shop','Clothing Shop','Used Clothing Shop','Headgear Shop','Boot Shop']],
  ['Food and drink',['Bar','Bakery','Slaver Bar','Skeleton Bar','The Dancing Skeleton','Shop bar black desert','Crab Bar']],
  ['Tools and materials',['Mechanical Shop','General Storage','Materials Wholesaler','Travel and Repairs']],
  ['General and travel',['General Shop','Big Shop','Shop','Travel Gear','Ranger Shop','Tech Hunter Shop','Hive Trader','Crab Shop','Waystation','Harmothoe']],
  ['Robotics',['Robotics Shop','Robotics Workshop']],['Medical',['Hospital']],['Farm',['Farm Shop','Nomad Animal Shop']],["Thieves' Guild",['Thieves']],
];
/** The table of towns: [{town, path, faction, shops: [the first shop for each need, or null]}], the towns with most first. */
export function townNeeds(){
  const kinds=new Map();for(const {data} of exported.entries)kinds.set(data.record,(kinds.get(data.record)??new Set()).add(data.type));
  return shoppingTowns().map(town=>{
    const shops=townShops(town).filter(({states})=>states.includes(0));
    return {town:town.town,path:town.path,faction:town.faction,shops:needs.map(([,types])=>shops.find(({shop})=>types.some(type=>kinds.get(shop.record).has(type)))??null)};
  }).sort((a,b)=>b.shops.filter(Boolean).length-a.shops.filter(Boolean).length||a.town.localeCompare(b.town,'en'));
}
export function townsHtml(){
  const towns=townNeeds();
  const filter='<form class="needs-filter" hidden><fieldset><legend>Show towns with</legend>'+['Everything',...needs.map(([name])=>name)].map((name,i)=>'<button type="button" data-need="'+i+'" aria-pressed="'+!i+'">'+escape(name)+'</button>').join('')+'</fieldset><output></output></form>';
  return filter+'<div class="table-scroll" tabindex="0" role="region" aria-label="Shopping by town table"><table class="town-needs"><thead><tr><th scope="col">Town</th>'+needs.map(([name])=>'<th scope="col">'+escape(name)+'</th>').join('')+'</tr></thead><tbody>'+
    towns.map(({town,path,faction,shops})=>'<tr><th scope="row"><a href="'+path+'">'+escape(town)+'</a>'+(faction&&faction!==town?'<small>'+escape(faction)+'</small>':'')+'</th>'+
      shops.map(shop=>shop?'<td><a href="'+path+'#'+shop.id+'" aria-label="'+escape(shop.heading)+'" title="'+escape(shop.heading)+'">✓</a></td>':'<td></td>').join('')+'</tr>').join('')+'</tbody></table></div>';
}
