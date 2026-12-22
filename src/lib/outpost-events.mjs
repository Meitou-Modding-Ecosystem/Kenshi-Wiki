import {load} from 'cheerio';

// Which article an event record belongs to: several records share a name on screen, and some articles cover several names.
const byRecord=[
  [/^Ally AS/,'anti-slaver-reinforcements'],[/^Ally FL/,'flotsam-ninja-reinforcements'],[/^Ally HN/,'holy-nation-reinforcements'],
  [/^Ally RF/,'rebel-farmers-reinforcements'],[/^Ally SK/,'shek-kingdom-reinforcements'],[/^Ally UC/,'united-cities-reinforcements'],
  [/^HN Assault Bigger/,'holy-nation-assault-major'],[/^HN Inquisitor/,'holy-nation-assault-inquisitor'],[/^HN Assault \(trigger\)/,'holy-nation-assault-minor'],
  [/^Hiver Queen Rescue South|^south Hiver Queen/,'hive-attack-southern-hive'],[/^Hiver Queen Rescue/,'hive-attack-western-hive'],
  [/^Band Of B Assault/,'shek-challengers-band-of-bones'],[/^Shek Assault \(loss/,'shek-challengers-shek-kingdom'],
  [/^crab (tournament|champion)/i,'crab-tournament'],[/^Slave Capture/,'slave-capture']
];
const byName={'eyegore assault':'eyegores-assault','mighty canhead':'mighty-canhead-event'};
export const articleFor=(record,display)=>byRecord.find(([test])=>test.test(record))?.[1]
  ??byName[display.toLowerCase()]??display.toLowerCase().replaceAll("'",'').trim().replace(/[^a-z0-9]+/g,'-');

// Conversations are not part of the export: what starts these is known from play and written here.
const conversations={
  'holy-nation-assault-minor':'Failing Prayer Day, having no men at the outpost, or housing non-humans',
  'nobles-wrath':'Harming, robbing or insulting a noble','drug-bust':'Being caught growing or processing hemp',
  'crab-tournament':'Crab Raiders spotting your outpost','slave-capture':'Harbouring escaped slaves','thug-attack':'Refusing the Traders Guild\'s fee',
  'bandit-rage':'Stabbing the Dust Boss when they come with demands','bandit-demands':'Paying: they come back for more',
  'return-for-blood':'Refusing the Shek tribute','return-for-tribute':'Paying the Shek tribute','tax-evasion-enforcement':'Refusing to pay tax',
  'tax-collector':'Paying the tax','traders-guild-visit':'Paying the fee: they come back for more','stone-rat-visit':'Paying the Stone Rats: they come back for more'
};
export const spokenStart=article=>conversations[article];

// The faction behind a record that only a conversation starts.
const speakers=[[/^HN /,'The Holy Nation'],[/^Empire /,'United Cities'],[/^dustbandit/,'Dust Bandits'],[/^Crab|^crab/,'Crab Raiders'],
  [/^Shek /,'Shek Kingdom'],[/^Traders Guild/,'Traders Guild'],[/^Swamp Stonerat/,'Stone Rats'],[/^Hound/,'Hounds']];
export const senderOf=record=>speakers.find(([test])=>test.test(record))?.[1];


const number=n=>n.toLocaleString('en');
const upper=text=>text.charAt(0).toUpperCase()+text.slice(1);
const span=([from,to])=>from===to?number(from):number(from)+'–'+number(to);
const groupsOf=[
  ['traders','Trader arrivals','Caravans that come to sell. They ignore the raid frequency option.'],
  ['visits','Visits, taxes and demands','They come to talk first. What you answer decides what follows.'],
  ['raids','Raids','Attacks that need no reason beyond living near the faction.'],
  ['revenge','Revenge','Attacks for being at war with a faction, or for what you did to its leaders.'],
  ['followups','What follows','Never rolled for: each of these comes after a conversation or an earlier event.'],
  ['allies','Allies who come to help','Sent when the event they answer is on its way.']
];
const talks=['prayer-day','tax-man-visit','tribute-round','traders-guild-visit','bandit-demands','stone-rat-visit','hound-check-in','hounds-welcome'];
export const groupOf=row=>row.kind===2?'allies':!row.rolls.length?'followups':row.kind===3?'traders':talks.includes(row.article)?'visits':row.rolls.some(r=>r.deeds.length)?'revenge':'raids';

// Ways to the same event as one phrase: a way that only adds to another says nothing new, and names after the same words read as one list.
export function either(ways){
  const sets=ways.filter((way,i)=>!ways.some((other,j)=>i!==j&&other.every(t=>way.includes(t))&&(other.length<way.length||j<i)));
  const list=sets.map(way=>way.join(' and ')),lead='you have killed or captured ';
  if(list.length>1&&list.every(t=>t.startsWith(lead)&&!/ (while|and) /.test(t)))return lead+list.map(t=>t.slice(lead.length)).join(', ').replace(/, ([^,]*)$/,' or $1');
  return list.join(', or ');
}
export function conditions(row){
  const list=[],deeds=row.rolls.map(r=>r.deeds);
  if(deeds.some(d=>d.length))list.push(either(deeds));
  list.push(...row.holds);
  // Allies come under several records that split one alliance by who else is an ally.
  if(row.sometimes.length)list.push(row.sometimes[0].split(/ while | and /)[0]);
  if(row.needs.characters>1)list.push(`you have ${row.needs.characters} or more characters`);
  if(row.needs.level)list.push(`your outpost is level ${row.needs.level} or higher`);
  return list.map(upper);
}
// Ranges are in tenths of a unit: 1,000 of them are the 1,000 metres the event articles speak of.
export function rollText({near,far,chance}){
  if(!far)return 'Never, as its range is 0 in the game data';
  const percent=Math.min(100,Math.round(chance*100))+'% a day';
  return near>=50000?percent+', anywhere on the map':`${percent} within ${number(near)} m, falling to none at ${number(far)} m`;
}
// Variants with chances of their own say which deed each belongs to.
export function rollLines(rolls){
  const texts=[...new Set(rolls.map(rollText))];
  return texts.length<2?texts:texts.map(text=>upper(either(rolls.filter(r=>rollText(r)===text).map(r=>r.deeds)))+': '+text.charAt(0).toLowerCase()+text.slice(1));
}
const again=days=>days>=9999?'Once':`After ${days} days`;

// The tables on the Events article. Every game-data string goes in as text.
export function eventsHtml(rows,href,{title,path,faction}){
  const $=load('<div class="outpost-events"></div>',{},false),box=$('.outpost-events');
  const link=(cell,to,text)=>cell.append(to?$('<a>').attr('href',href(to)).text(text):$('<span>').text(text));
  const event=(cell,article)=>link(cell,path(article),title(article));
  const lines=texts=>{const td=$('<td>');for(const t of texts)td.append($('<p>').text(t));if(!texts.length)td.text('—');return td;};
  const joined=(td,list,add)=>list.forEach((item,i)=>{if(i)td.append(i===list.length-1?' or ':', ');add(td,item);});
  const named=row=>{const th=$('<th scope="row">');event(th,row.article);const p=$('<p class="event-from">');joined(p,row.from,(cell,name)=>link(cell,faction(name),name));return th.append(p);};
  const size=row=>$('<td>').append(row.sizes.length>1?`${row.sizes[0]}–${row.sizes.at(-1)}`:String(row.sizes[0]));
  const starts=row=>{
    const td=lines(row.spoken);if(!row.spoken.length)td.text('');
    if(row.after.length){const p=$('<p>').text('After ');joined(p,row.after,event);td.append(p);}
    return td;
  };
  const then=row=>{
    const td=$('<td>');
    for(const [list,lead] of [[row.failed,'If they fail: '],[row.succeeded,'If they succeed: ']])for(const next of list){
      const p=$('<p>').text(lead);if(next.article===row.article)p.append('the same again');else event(p,next.article);
      td.append(p.append(` in ${span(next.hours)} hours`+(next.percent[0]===100?'':` (${span(next.percent)}%)`)));
    }
    return td.contents().length?td:td.text('—');
  };
  const rolled=[['Event',named],['Only if',row=>lines(conditions(row))],['Chance and distance',row=>lines(rollLines(row.rolls))],['Size',size],['Can come again',row=>lines([...new Set(row.rolls.filter(r=>r.far).map(r=>again(r.days)))])],['Afterwards',then]];
  const columns={followups:[['Event',named],['What brings it',starts],['Size',size],['Afterwards',then]],
    allies:[['Event',named],['Only if',row=>lines(conditions(row))],['Size',size],['Comes to help against',row=>{const td=$('<td>');joined(td,row.against,event);return td;}]]};
  for(const [group,heading,about] of groupsOf){
    const own=rows.filter(r=>groupOf(r)===group).sort((a,b)=>title(a.article).localeCompare(title(b.article),'en'));
    if(!own.length)continue;
    const table=$('<table><thead><tr></tr></thead><tbody></tbody></table>'),cells=columns[group]??rolled;
    for(const [label] of cells)table.find('thead tr').append($('<th scope="col">').text(label));
    for(const row of own)table.find('tbody').append($('<tr>').append(...cells.map(([,cell])=>cell(row))));
    box.append($('<h3>').attr('id','outpost-'+group).text(heading),$('<p>').text(about),$('<div class="table-scroll" role="region" tabindex="0"></div>').attr('aria-label',heading+' table').append(table));
  }
  return $.html();
}
export const eventGroups=groupsOf.map(([id,label])=>({id:'outpost-'+id,label}));
