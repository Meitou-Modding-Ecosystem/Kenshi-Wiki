// The generated parts of the Weapons page (docs/weapons.md): a table of every weapon at every quality for each class, the same weapons as cards, and the crossbows.
import atlas from '../data/weapon-icons.json' with {type:'json'};
import {escape} from './shopping-html.mjs';
import {classes,makers,weaponData} from './weapon-data.mjs';

const number=new Intl.NumberFormat('en');
const signed=value=>value>0?'+'+value:value<0?'−'+-value:'0';
const percent=share=>signed(Math.round(share*100))+'%';
const place=id=>'#'+id;
/** The numbers the page's script gets for a weapon at one quality, in this order. */
export const numbers=['cut','blunt','strength','weight','value','attack','defence'];
export const crossbowSection={id:'crossbow-stats',heading:'Crossbow stats'};
/** What the fold under each article's heading is called. */
export const folds={katanas:'About katanas',sabres:'About sabres',hackers:'About hackers','heavy-weapons':'About heavy weapons','blunt-weapons':'About blunt weapons',polearms:'About polearms',
  'weapon-classes':'Show the classes and makers','damage-comparison':'Show the table','modifier-comparison':'Show the table'};
export const isClass=anchor=>classes.some(([,,id])=>id===anchor);

/** A weapon's picture, cut out of the one file that holds them all. */
function picture(id){
  const at=atlas.icons[id];if(!at)return '<span class="weapon-art"></span>';
  const [x,y,width,height]=at.map(value=>value/2);
  return '<span class="weapon-art"><i style="width:'+width+'px;height:'+height+'px;background-position:-'+x+'px -'+y+'px"></i></span>';
}
export const atlasWidth=atlas.size[0]/2;

const indexed=()=>weaponData().weapons.map((weapon,index)=>({...weapon,index}));
const total=each=>each?each.cut+each.blunt:0;
const named=(weapon,link)=>{const path=link(weapon.name),inside=picture(weapon.id)+'<span>'+escape(weapon.name)+'</span>';return path?'<a href="'+escape(path)+'">'+inside+'</a>':inside;};
const scroll=(label,table)=>'<div class="table-scroll weapon-scroll" tabindex="0" role="region" aria-label="'+escape(label)+' table">'+table+'</div>';

/** One button for each class, with its first weapon's picture. */
export function classButtons(){
  const all=indexed(),{crossbows}=weaponData();
  return '<nav class="weapon-jump" aria-label="Weapon classes">'+classes.map(([,name,id])=>{const own=all.filter(weapon=>weapon.class===id);return '<a href="'+place(id)+'">'+picture(own[0].id)+'<span>'+name+'</span> <small>'+own.length+'</small></a>';}).join('')+
    '<a href="'+place(crossbowSection.id)+'">'+picture(crossbows.at(-1).id)+'<span>Crossbows</span> <small>'+crossbows.length+'</small></a></nav>';
}

/** The numbers behind the page's menus: each weapon at each quality as made in the world and by the player's smiths, its armour penetration and its reach. */
export function pageData(){
  const rows=list=>list.map(each=>each&&numbers.map(name=>each[name]));
  return JSON.stringify(weaponData().weapons.map(({world,own,penetration,reach})=>({world:rows(world),own:rows(own),penetration,reach})));
}

/** A class: its weapons at every quality, and as cards for one quality at a time. */
export function classHtml(id,link){
  const {qualities}=weaponData(),all=indexed(),most=Math.max(...all.flatMap(({world})=>world.map(total)));
  const cell=each=>each?'<td style="--heat:'+Math.round(total(each)/most*46)+'%">'+each.cut.toFixed(2)+(each.blunt?'<i>'+each.blunt.toFixed(2)+'</i>':'')+'</td>':'<td>–</td>';
  const weapons=all.filter(weapon=>weapon.class===id),label=classes.find(each=>each[2]===id)[1];
  const top=makers.map(([maker,name])=>'<th scope="colgroup" colspan="'+qualities.filter(each=>each.makerId===maker).length+'">'+name+'</th>').join('');
  return scroll(label,'<table class="weapon-grid"><thead><tr data-made="world"><th scope="col" rowspan="2">Weapon</th>'+top+'</tr><tr data-made="own" hidden><th scope="col" rowspan="2">Weapon</th><th scope="colgroup" colspan="'+qualities.length+'">Your own smiths</th></tr>'+
    '<tr>'+qualities.map(({name})=>'<th scope="col">'+name+'</th>').join('')+'</tr></thead><tbody>'+
    weapons.map(weapon=>'<tr data-weapon="'+weapon.index+'"><th scope="row">'+named(weapon,link)+'</th>'+weapon.world.map(cell).join('')+'</tr>').join('')+'</tbody></table>')+
    '<ul class="weapon-cards" hidden>'+weapons.map(weapon=>card(weapon,link)).join('')+'</ul>';
}
function card(weapon,link){
  const {index,penetration,bleed,reach,indoors,against,size}=weapon,row=(name,value)=>'<dt>'+name+'</dt><dd>'+value+'</dd>',live=(name,at)=>'<dt>'+name+'</dt><dd data-number="'+at+'"></dd>';
  return '<li data-weapon="'+index+'"><div class="weapon-name">'+named(weapon,link)+'</div><dl>'+live('Cut',0)+live('Blunt',1)+live('Attack',5)+live('Defence',6)+row('Armour',percent(penetration))+row('Bleed',bleed+'x')+row('Reach',reach)+row('Indoors',signed(indoors))+
    live('Strength',2)+live('Weight',3)+live('Value',4)+row('Size',size.join('×'))+'</dl>'+(against.length?'<p>'+against.map(([who,share])=>'<span>'+percent(share)+' <span>'+escape(who)+'</span></span>').join(' ')+'</p>':'')+'</li>';
}

/** Every crossbow at its lowest and its highest quality. */
export function crossbowsHtml(link){
  const {crossbows}=weaponData(),fields=['Damage','Range (m)','Reload (s)','Value'],span=([low,high])=>low===high?low:low+'–'+high;
  return scroll('Crossbows','<table class="weapon-grid crossbow-grid"><thead><tr><th scope="col" rowspan="2">Crossbow</th>'+crossbows[0].grades.map(({name})=>'<th scope="colgroup" colspan="'+fields.length+'">'+name+'</th>').join('')+'<th scope="col" rowspan="2">Weight (kg)</th></tr><tr>'+
    crossbows[0].grades.map(()=>fields.map(name=>'<th scope="col">'+name+'</th>').join('')).join('')+'</tr></thead><tbody>'+
    crossbows.map(bow=>'<tr><th scope="row">'+named(bow,link)+'</th>'+bow.grades.map(({damage,range,reload,value})=>'<td>'+span(damage)+'</td><td>'+range+'</td><td>'+span(reload)+'</td><td>'+number.format(value)+'</td>').join('')+'<td>'+bow.weight+'</td></tr>').join('')+'</tbody></table>');
}
