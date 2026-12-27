// Every weapon at every quality, worked out from the game's own records (docs/weapons.md).
import {readFileSync} from 'node:fs';
import {weaponPrice} from './shopping-data.mjs';

const read=file=>JSON.parse(readFileSync('public/fcs-viewer/data/'+file+'.json','utf8'));
const refs=(record,name)=>record?.references?.[name]??[];
const round=(value,places)=>Number(value.toFixed(places));

/** The six classes of melee weapon: [skill category in the game's files, class, its section's address]. */
export const classes=[[0,'Katanas','katanas'],[1,'Sabres','sabres'],[4,'Hackers','hackers'],[3,'Heavy Weapons','heavy-weapons'],[2,'Blunt Weapons','blunt-weapons'],[8,'Polearms','polearms']];
/** Who makes the weapons in the world, worst first, and the player's own smiths. */
export const makers=[['912-gamedata.base','Unknown'],['917-gamedata.base','Ancient'],['1057-gamedata.base','Catun Scrapmaster'],['927-gamedata.base','Skeleton Smiths'],['1070-gamedata.base','Edgewalkers'],['52288-rebirth.mod','Cross']];
const homemade='PLAYER_WEAPONS';

let cache;
/** {qualities: [{name, level, maker}], weapons, crossbows}. A weapon's `world` and `own` hold its numbers at each quality, or null. */
export function weaponData(){return cache??=build();}

function build(){
  const names=new Map(read('index').records.map(([id,name])=>[id,name])),[weapons,manufacturers,models,crossbows,constants,characters]=['Weapon','WeaponManufacturer','MaterialSpecsWeapon','Crossbow','Constants','Character'].map(read);
  const constant=name=>Object.values(constants).map(({fields})=>fields[name]).find(value=>value!==undefined);
  const lighter=constant('weapon inventory weight mult'),bow=[constant('bow damage 1'),constant('bow damage 99')];
  const modelsOf=maker=>refs(manufacturers[maker],'weapon models').map(([id,level])=>({name:names.get(id),id,level})).sort((a,b)=>a.level-b.level);
  const qualities=makers.flatMap(([id,maker])=>modelsOf(id).map(model=>({...model,maker,makerId:id})));
  // The game's arithmetic for one weapon: docs/weapons.md.
  const at=({fields},{id,level},maker)=>{
    const made=manufacturers[maker].fields,q=level/100,model=models[id]?.fields??{};
    const cut=(.3+1.7*q)*fields['cut damage multiplier']*made['cut damage mod'],blunt=2*q*fields['blunt damage multiplier']*made['blunt damage mod'];
    const least=fields['weight kg']*made['weight mod'],value=weaponPrice(fields.value,level,made['price mod']);
    return {cut:round(cut,3),blunt:round(blunt,3),strength:round(Math.max(least,40*blunt),1),weight:round(Math.max(least,40*blunt*fields['weight mult']*lighter),1),value,
      attack:fields['attack mod']+(model['attack mod']??0),defence:fields['defence mod']+(model['defence mod']??0)};
  };
  const lists=(maker,id)=>refs(manufacturers[maker],'weapon types').some(([type])=>type===id);
  const makes=(maker,id)=>makers.some(([each])=>lists(each,id))?lists(maker,id):!!owners.get(id)?.has(maker);
  // The files list Edge Type 3 for the player's smiths too, but no smith reaches it (the Weapon Smith skill's table of grades).
  const own=new Map(modelsOf(homemade).filter(({level})=>level<80).map(model=>[model.name,model]));
  // A weapon no maker lists has the maker its one owner's weapons come from.
  const owners=new Map();
  for(const record of Object.values(characters))for(const [weapon] of refs(record,'weapons'))for(const [maker] of refs(record,'weapon level')){
    if(!owners.has(weapon))owners.set(weapon,new Set());owners.get(weapon).add(maker);
  }
  const all=Object.entries(weapons).filter(([,{fields}])=>classes.some(([category])=>category===fields['skill category'])).map(([id,record])=>{
    const {fields}=record;
    return {id,name:names.get(id),class:classes.find(([category])=>category===fields['skill category'])[2],world:qualities.map(each=>makes(each.makerId,id)?at(record,each,each.makerId):null),
      own:qualities.map(({name})=>own.has(name)&&lists(homemade,id)?at(record,own.get(name),homemade):null),
      bleed:round(fields['bleed mult'],2),penetration:round(fields['armour penetration'],2),reach:fields.length,indoors:fields['indoors mod'],size:[fields['inventory footprint width'],fields['inventory footprint height']],
      against:[['humans','human damage mult'],['robots','robot damage mult'],['animals','animal damage mult']].map(([who,field])=>[who,round(fields[field]-1,2)]).concat(refs(record,'race damage').map(([race,percent])=>[names.get(race),round(percent/100-1,2)])).filter(([,share])=>share)};
  }).sort((a,b)=>a.name.localeCompare(b.name,'en'));
  // A crossbow's numbers lie between those of its lowest and its highest quality, its price by the square.
  const bolt=(fields,q)=>{
    const between=(from,to)=>from+(to-from)*q,damage=end=>round(between(fields['pierce damage '+end+' 0']*bow[0],fields['pierce damage '+end+' 1']*bow[1]),0);
    return {damage:[damage('min'),damage('max')],range:round(between(fields.range,fields['range 1'])/10,0),reload:['min','max'].map(end=>round(between(fields['reload time '+end],fields['reload time '+end+' 1']),1)),
      value:Math.trunc(fields.value+(fields['value 1']-fields.value)*q*q)};
  };
  const bows=Object.entries(crossbows).map(([id,{fields}])=>({id,name:names.get(id),weight:round(fields['weight kg']*lighter,1),grades:[['Prototype',.05],['Masterwork',.95]].map(([name,q])=>({name,...bolt(fields,q)}))}))
    .sort((a,b)=>a.grades[1].damage[1]-b.grades[1].damage[1]||a.name.localeCompare(b.name,'en'));
  return {qualities,weapons:all,crossbows:bows};
}
