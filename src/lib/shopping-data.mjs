// What every town's shops sell, for how much and how often, worked out from the game's own records (docs/shopping.md).
import {existsSync,readFileSync} from 'node:fs';
import {townShopping} from './shopping-pages.mjs';

const read=file=>JSON.parse(readFileSync(file,'utf8'));
const records=type=>read('public/fcs-viewer/data/'+type+'.json');
const exported=name=>read('src/data/game-export/'+name+'.json').entries;
const refs=(record,name)=>record?.references?.[name]??[];
const round=Math.round,cut=Math.trunc;

let cache;
/** All towns: [{town, path, faction, states}]. The first state is the town as a new game has it. */
export function shoppingTowns(){return cache??=build();}

function build(){
  const names=new Map(read('public/fcs-viewer/data/index.json').records.map(([id,name])=>[id,name]));
  const [items,weapons,armours,crossbows,limbs,containers,maps,lists,squads,factions,towns,cultures,makers]=
    ['Item','Weapon','Armour','Crossbow','LimbReplacement','Container','MapItem','VendorList','SquadTemplate','Faction','Town','ItemsCulture','WeaponManufacturer'].map(records);
  const factionIds=new Map(Object.keys(factions).map(id=>[names.get(id),id]).reverse());
  const factionOf=name=>factions[factionIds.get(name)];

  // ---- Prices: the game's own arithmetic, truncations included.
  const between=(low,high,share)=>low+(high-low)*share;
  const itemPrice=(id,plain=true,depth=0)=>{
    const record=items[id],{value=0,profitability=0,artifact,'food crop':crop}=record?.fields??{},parts=refs(record,'ingredients');
    if(parts.length)return depth>8?0:parts.reduce((sum,[part,share])=>sum+(items[part]?round(itemPrice(part,true,depth+1)*share/100*(1+profitability)):0),0);
    return !plain||artifact?value:round(value*(crop?.5:.6));
  };
  const armourPrices=id=>{
    const {fields}=armours[id],covers=refs(armours[id],'part coverage').length;
    const [low,high]=[[100,5000],[400,30000],[800,35000],[400,40000]][fields.class],[lowMaterial,highMaterial]=[[.2,.8],[.5,1],[1,1.5],[1.5,1.5]][fields['material type']];
    const slot={3:.3,6:.5,8:1.5,9:.2}[fields.slot]??1;
    return gradeLevels.map(s=>cut(cut(cut((covers?cut(between(low*lowMaterial,high*highMaterial,s*s)):fields.value)*(covers?.6:1))*(fields['relative price mult']??1))*slot));
  };
  const gradedPrices=({fields})=>gradeLevels.map(s=>cut(between(fields.value??0,fields['value 1']??0,s*s)));

  // ---- Grades a shop rolls, and what it stocks.
  const armourGrades=faction=>{
    if(!faction)return [0,1,2,3];
    const grades=[0,1,2,3,4,5].filter(grade=>(faction.fields['armors '+grade]??[50,100,50,2,0,0][grade])>0);
    return grades.length?grades:[0];
  };
  const nearGrades=level=>level===5?[3,4,5]:[level-2,level-1,level,level+1,level+2].filter(grade=>grade>=0&&grade<=5);
  const crossbowGrades=level=>level===5?[5]:nearGrades(level);
  const vendorList=id=>{
    const list=lists[id],entries=Object.entries(goodsKinds).flatMap(([field,kind])=>refs(list,field).filter(([,weight])=>weight>=0).map(([item,weight])=>({id:item,kind,weight:weight||100})));
    return {entries,total:entries.reduce((sum,{weight})=>sum+weight,0),makers:refs(list,'weapon manufacturers').map(([maker])=>maker)};
  };
  // The chance that a restock holds each thing at least once, over every size a restock can have.
  const stockOf=id=>{
    const squad=squads[id],vendors=refs(squad,'vendors'),amount=squad.fields['vendors fill total amount'],all=vendors.reduce((sum,[,weight])=>sum+weight,0)||1;
    const stocked=vendors.map(([list,weight])=>({...vendorList(list),share:weight/all})),chances=new Map(),steps=100;
    for(let step=0;step<steps;step++){
      const count=Math.max(1,round((.8+.4*(step+.5)/steps)*amount)),missing=new Map();let left=count;
      stocked.forEach(({entries,total,share},at)=>{
        const taken=round(share*count),draws=Math.max(0,at===stocked.length-1?Math.max(left,taken):taken);left-=taken;
        for(const {id:item,kind,weight} of entries){const key=kind+'|'+names.get(item);missing.set(key,(missing.get(key)??1)*(1-weight/total)**draws);if(!chances.has(key))chances.set(key,{id:item,kind,name:names.get(item),chance:0});}
      });
      for(const [key,miss] of missing)chances.get(key).chance+=(1-miss)/steps;
    }
    return {goods:[...chances.values()].filter(({name,chance})=>name&&chance>0),makers:new Set(stocked.flatMap(({makers:made})=>made))};
  };
  const stocks=new Map(),stock=id=>{if(!stocks.has(id))stocks.set(id,stockOf(id));return stocks.get(id);};

  // ---- One shop in one state of a town.
  const shopIn=(record,type,count,{faction,prices})=>{
    const squad=squads[record],{fields}=squad,own=refs(squad,'faction')[0]?.[0],{goods,makers:made}=stock(record);
    const levels=[...made].flatMap(maker=>refs(makers[maker],'weapon models').map(([,level])=>[level,makers[maker].fields['price mod']])).sort((a,b)=>a[0]-b[0]);
    const grades={armour:armourGrades(own?factions[own]:factionOf(faction)),crossbow:crossbowGrades(fields['crossbow levels']??1),limb:nearGrades(fields['robotics levels']??1)};
    const range=good=>{
      const graded=(values,list)=>[values[list[0]],values[list.at(-1)]];
      if(good.kind==='weapon'){const {value}=weapons[good.id].fields;const each=levels.map(([level,maker])=>weaponPrice(value,level,maker));return each.length?[Math.min(...each),Math.max(...each)]:null;}
      if(good.kind==='armour')return graded(armourPrices(good.id),grades.armour);
      if(good.kind==='crossbow')return graded(gradedPrices(crossbows[good.id]),grades.crossbow);
      if(good.kind==='limb')return graded(gradedPrices(limbs[good.id]),grades.limb);
      const price=good.kind==='container'?containers[good.id].fields.value:good.kind==='map'?round(maps[good.id].fields.value*(maps[good.id].fields.artifact?1:.6)):itemPrice(good.id);
      return [price,price];
    };
    const factor=good=>(fields['buy mult']??1)*(prices.get(good.id)??1);
    const priced=goods.filter(({kind})=>kind!=='blueprint').map(good=>({...good,price:range(good)?.map(value=>cut(value*factor(good)))}));
    const ordered=priced.sort((a,b)=>round(b.chance*100)-round(a.chance*100)||a.name.localeCompare(b.name,'en'));
    return {record,type,count,goods:ordered,blueprints:goods.filter(({kind})=>kind==='blueprint').map(({name})=>name).sort((a,b)=>a.localeCompare(b,'en',{numeric:true})),
      hours:fields['vendors refresh time'],buysStolen:!!fields['buys stolen'],buysIllegal:!!fields['buys illegal'],priceFactor:fields['buy mult']??1,slaves:refs(squad,'slaves').length+refs(squad,'slave squads').length>0};
  };

  // ---- The towns and their later states.
  const shops=exported('shops'),townList=new Map(exported('towns').map(town=>[town.id,town])),overrides=new Map(exported('overrides').map(({data})=>[data.townId,data]));
  const recordTypes=new Map();
  for(const {data} of shops){const seen=recordTypes.get(data.record)??new Map();seen.set(data.type,(seen.get(data.type)??0)+1);recordTypes.set(data.record,seen);}
  const typeOf=record=>shopName(recordTypes.has(record)?[...recordTypes.get(record)].sort((a,b)=>b[1]-a[1])[0][0]:typeFromName(names.get(record)));
  const tradePrices=(town,faction)=>new Map([factionOf(faction),towns[town]].flatMap(owner=>refs(owner,'trade culture')).flatMap(([culture])=>refs(cultures[culture],'trade prices')).map(([item,percent])=>[item,(percent||100)/100]));
  const state=(list,where)=>{
    const counts=new Map();for(const record of list)counts.set(record,(counts.get(record)??0)+1);
    return [...counts].map(([record,count])=>shopIn(record,typeOf(record),count,where)).sort((a,b)=>shopOrder(a.type)-shopOrder(b.type)||a.type.localeCompare(b.type,'en'));
  };
  return townShopping.map(({town,path,article})=>{
    const here=shops.filter(({data})=>data.town===town),id=here[0].data.townId,first=here.filter(({data})=>data.townId===id).map(({data})=>data.record);
    const {faction='',aliases:[record]=[]}=townList.get(id)??{};
    const states=[{name:null,faction,when:[],shops:state(first,{faction,prices:tradePrices(record,faction)})}];
    for(const variant of overrides.get(id)?.variants??[]){
      const {fields,...rest}=towns[variant.record],traders=(field,times)=>refs(rest,field).filter(([squad])=>squads[squad]?.fields['is trader']).flatMap(([squad,count])=>Array(times?Math.max(1,count):1).fill(squad));
      const list=[...traders('residents',true),...traders('bar squads',false),...(fields['residents override']?[]:first)];
      const next={name:stateName(variant,faction),faction:variant.faction,when:[variant.when.map(condition)],shops:state(list,{faction:variant.faction,prices:tradePrices(variant.record,variant.faction)})};
      const same=states.find(({name,shops:sold})=>name===next.name&&JSON.stringify(sold)===JSON.stringify(next.shops));
      if(same)same.when.push(...next.when);else states.push(next);
    }
    for(const name of new Set(states.map(each=>each.name))){const alike=states.filter(each=>each.name===name);if(alike.length>1)alike.forEach((each,at)=>{each.name=name+' ('+(at+1)+')';});}
    return {town,path,article,faction,states};
  });
}

/** Prototype to Masterwork, as the share of the best quality. */
export const gradeLevels=[.05,.2,.4,.6,.8,.95];
/** A weapon's price at a quality level, by a maker with this price modifier. */
export const weaponPrice=(value,level,maker)=>cut(cut((15+145/(1+Math.exp(-4*(level/50-1))))*cut(Math.fround(value*Math.fround(maker))))*.4);
// The goods a vendor list names, by its field.
const goodsKinds={items:'item',weapons:'weapon',armours:'armour',clothing:'armour',containers:'container',crossbows:'crossbow',robotics:'limb',maps:'map',
  blueprints:'blueprint','armour blueprints':'blueprint','crossbow blueprints':'blueprint','backpack blueprints':'blueprint'};
const shopNames={Armory:'Armoury','Armor Shop':'Armour Shop',Thieves:"Thieves' Guild",'Thief Group':'Thieves in the bar','Shop bar black desert':'Bar','Ray empire pro-slave':'Slave Shop',Residential:'House','Residential Small':'House'};
const shopName=type=>shopNames[type]??type;
const orderedShops=['General Shop','Bar','Bakery','Weapon Shop','Armoury','Armour Shop','Clothes Shop','Headgear Shop','Boot Shop','Travel Gear','Mechanical Shop','General Storage'];
const shopOrder=type=>type==="Thieves' Guild"?98:type==='Thieves in the bar'?99:orderedShops.includes(type)?orderedShops.indexOf(type):50;
// A shop that only stands in a later state has no kind of its own in the export: its name says what it sells.
const typeFromName=name=>[[/\bbar\b/,'Bar'],[/thieves/,'Thieves'],[/weapons|smithy/,'Weapon Shop'],[/armour/,'Armor Shop'],[/tools/,'Mechanical Shop'],[/slaver/,'Slave Shop'],[/fish/,'Fish Shop'],
  [/bakery/,'Bakery'],[/adventure|travel/,'Travel Gear']].find(([words])=>words.test(name.toLowerCase()))?.[1]??'General Shop';

// "not (X is alive (you took part))" as a reader would say it.
export function condition(text){
  const denied=/^not \((.*)\)$/.exec(text),inner=(denied?.[1]??text).replace(' (you took part)',''),yours=text.includes('(you took part)'),alive=/^(.+) is (not )?alive$/.exec(inner);
  if(!alive)return (denied?'not: ':'')+inner;
  const [,who,dead]=alive;
  if(denied)return dead?(yours?'you have not killed or captured '+who:who+' is alive'):who+' is dead or captured';
  return dead?(yours?'you killed or captured '+who:who+' is dead or captured'):who+' is alive';
}
function stateName({becomes,type,faction},before){
  const name=becomes.toLowerCase(),marks=[name.includes('malnourished')&&'malnourished',name.includes('half destroyed')?'half destroyed':type==='Ruins'&&'destroyed',name.includes('prosperous')&&'prosperous'].filter(Boolean);
  const all=[faction!==before&&'held by '+(/^(?:the|kral)/i.test(faction)?faction.replace(/^the /i,'the '):'the '+faction),marks.join(' and ')].filter(Boolean).join(', ')||'later state';
  return all[0].toUpperCase()+all.slice(1);
}
/** The picture of a thing in the shops, or null. */
export const goodPicture=id=>existsSync('public/icons/items/'+id+'.png')?'public/icons/items/'+id+'.png':null;
