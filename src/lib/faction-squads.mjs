import {load} from 'cheerio';
import squadsFile from '../data/game-export/squads.json' with {type:'json'};
import townsFile from '../data/game-export/towns.json' with {type:'json'};
import spawnsFile from '../data/game-export/spawns.json' with {type:'json'};

// Faction articles whose title is not the faction's name in the game data.
const aliases={'crimper (faction)':'crimper','mongrel (faction)':'mongrel'};
const key=name=>String(name??'').trim().toLowerCase();
export const gameFaction=title=>aliases[key(title)]??key(title);

// Where each squad turns up: towns that list it (by squad name, as the town records do) and biomes that spawn it (by record).
export function squadPlaces(towns,spawns){
  const byName=new Map(),byRecord=new Map(),add=(map,k,v)=>{if(!map.has(k))map.set(k,[]);map.get(k).push(v);};
  for(const town of towns)for(const [list,role] of [['residents','resident'],['bar','bar'],['roaming','roaming']])
    for(const squad of town.data?.[list]??[])add(byName,key(squad),{town:town.name,role});
  for(const biome of spawns)for(const squad of biome.data?.squads??[])add(byRecord,squad.record,{biome:biome.name,share:squad.sharePct});
  return {byName,byRecord};
}

// The faction's squads in name order; null for a faction the game data does not know.
export function factionSquads(title,{squads=squadsFile.entries,towns=townsFile.entries,spawns=spawnsFile.entries}={}){
  const faction=gameFaction(title),own=squads.filter(s=>key(s.faction)===faction&&!/^[_!]/.test(s.name)&&!empty(s.data));
  if(!own.length)return null;
  const places=squadPlaces(towns,spawns),compare=new Intl.Collator('en',{numeric:true,sensitivity:'base'});
  return own.map(s=>({
    name:s.name,unique:!!s.data.unique,trader:!!s.data.trader,
    composition:s.data.composition??{squad:(s.data.members??[]).map(name=>({name})),...(s.data.leader?{leader:{name:s.data.leader,min:1,max:1}}:{})},
    towns:[...new Map((places.byName.get(key(s.name))??[]).map(p=>[p.town+'|'+p.role,p])).values()],
    biomes:places.byRecord.get(s.data.record)??[]
  })).sort((a,b)=>compare.compare(a.name,b.name));
}

// Developer test templates start with _ or !, and a template that makes nobody (a building's storage) is no squad to list.
const listKeys=['leader','squad','squad2','random','animals','animals2'];
const empty=data=>data.composition?!listKeys.some(k=>data.composition[k]):!data.leader&&!data.members?.length;

// A character listed in both member groups (or twice) reads as one line with the counts added.
export function merged(entries){
  const by=new Map();
  for(const e of entries){const had=by.get(e.name);by.set(e.name,had?{...had,min:(had.min??0)+(e.min??0),max:(had.max??0)+(e.max??0)}:{...e});}
  return [...by.values()];
}

export const countText=({min,max})=>min===undefined?'':min===max?String(min):min+'–'+max;

// Squad names are record names, so translations leave them alone (translate="no").
// The table placed under the faction article's Squad templates heading. Every game-data string goes in as text.
export function squadsHtml(rows,href,link){
  const $=load('<div class="faction-squads"></div>',{},false),box=$('.faction-squads');
  const meta=squadsFile;
  box.append($('<p>').text(`Every squad template this faction fields in the base game, from its own data files (${meta.loadOrder}; exported ${String(meta.generated).slice(0,10)}). Squad names are the game data's internal names. Counts are at the default squad size: a larger Squad size setting multiplies them.`));
  const named=(cell,name)=>{const path=link(name);cell.append(path?$('<a>').attr('href',href(path)).text(name):$('<span>').text(name));};
  const list=(cell,entries,prefix)=>{if(!entries?.length)return;const ul=$('<ul>');for(const e of entries){const li=$('<li>'),n=countText(e);li.append((prefix??'')+(n?n+' × ':''));named(li,e.name);ul.append(li);}cell.append(ul);};
  const table=$('<table data-sortable><thead><tr><th scope="col">Squad</th><th scope="col" class="unsortable">Members</th><th scope="col" class="unsortable">Animals</th><th scope="col" class="unsortable">Found in</th></tr></thead><tbody></tbody></table>');
  for(const row of rows){
    const c=row.composition,name=$('<th scope="row">').append($('<span translate="no">').text(row.name)),members=$('<td>'),animals=$('<td>'),found=$('<td>');
    const tags=[row.unique&&'unique',row.trader&&'runs a shop'].filter(Boolean);
    if(tags.length)name.append($('<span class="squad-tags">').text(' ('+tags.join(', ')+')'));
    if(c.leader){const p=$('<p>').text('Leader: ');named(p,c.leader.name);members.append(p);}
    list(members,merged([...(c.squad??[]),...(c.squad2??[])]));
    if(c.random?.from?.length){const p=$('<p>').text(countText(c.random)+' drawn from: ');c.random.from.forEach((e,i)=>{if(i)p.append(', ');named(p,e.name);});members.append(p);}
    list(members,c.slaves,'Slaves: ');list(members,c.prisoners,'Prisoners: ');list(members,c.housemates,'With: ');
    list(animals,merged([...(c.animals??[]),...(c.animals2??[])]));
    for(const t of row.towns){const p=$('<p>');named(p,t.town);p.append(t.role==='resident'?'':' ('+t.role+')');found.append(p);}
    for(const b of row.biomes){const p=$('<p>');named(p,b.biome);p.append(` (${b.share}% of spawns there)`);found.append(p);}
    if(!members.contents().length)members.text('—');if(!animals.contents().length)animals.text('—');if(!found.contents().length)found.text('—');
    table.find('tbody').append($('<tr>').append(name,members,animals,found));
  }
  box.append($('<div class="table-scroll" role="region" tabindex="0" aria-label="Squads table"></div>').append(table));
  return $.html();
}
