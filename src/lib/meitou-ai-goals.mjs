import {load} from 'cheerio';
import {describe,settingId} from './meitou-settings.mjs';
// The settings that change what characters decide to do, by the part of their day they change. Their words and defaults come from the settings' own data.
export const changes={
  Fighting:['Followers fight back','Kidnappers are fought','Animals get out of bed to fight','Failed stealth KO provokes retaliation','Keep group speed in combat','Attackers per target','Weak punch reach','Kick with an arm out','Shots into buildings','Gates stop shots'],
  'Guards, prisoners and slaves':['Guards stop passing bodies','Guards give up lost suspects','Bags in the inventory','Turret fire is a crime','Guards spare their own','Carried squad mates are put down','Freed slaves stay free','Freed prisoners always thank you','Slavers pay for slaves'],
  Work:['Builders fetch all they need','Builders keep what they fetch','Builders finish free upgrades','Haulers carry full loads','Workers carry what no storage takes','Repair beds for skeletons'],
  'Eating, sleeping and following':['Sleepers stay in bed','Squads relax with their leader','Animal bodyguards keep following','Hive Queens can eat','Animals eat severed limbs','Animals pick up items','Talk across shop counters'],
  'Far from your squads':['Squads keep their people','Wild squads stay','Knocked out stay','Fights far away','Healing far away','Towns keep their schedule','Towns change far away','Raids as written','Raids keep their progress']
};
const importance={0:'Just action',1:'Fluff',2:'Non-urgent',3:'Urgent',4:'Obedience'};
const targets=['Specific','Self','Leader','Squad mission','Home gate'];
const kinds=[['packages','AI package'],['races','race'],['characters','character'],['factions','faction']];
export const usedBy=goal=>kinds.filter(([key])=>goal[key]).map(([key,one])=>`${goal[key]} ${one}${goal[key]===1?'':'s'}`);

function table(label,headings){
  const $=load('<div class="table-scroll settings-table" role="region" tabindex="0"><table><thead><tr></tr></thead><tbody></tbody></table></div>',{},false);
  $('.settings-table').attr('aria-label',label+' table');
  for(const heading of headings)$('thead tr').append($('<th scope="col">').text(heading));
  const row=({name,link,lines,cells})=>{
    const head=$('<th scope="row">').append($('<span class="setting-name">').append($('<a>').attr('href',link).text(name)));
    for(const line of lines)head.append($('<span class="setting-about">').text(line));
    const tr=$('<tr>').append(head);
    cells.forEach((values,i)=>{const td=$('<td>').attr('data-label',headings[i+1]);for(const value of values)td.append($('<span>').text(value));tr.append(td);});
    $('tbody').append(tr);
  };
  return {row,html:()=>$.html()};
}

export function changesHtml({pages},group){
  if(!changes[group])throw Error('No group of AI changes '+group);
  const {row,html}=table(group,['What changes','Default','Set in']);
  for(const name of changes[group]){
    const page=pages.find(p=>['Fixes','Advanced'].includes(p.name) && p.rows.some(r=>r.name===name)),setting=page?.rows.find(r=>r.name===name);
    if(!setting)throw Error('MeitouClient has no setting '+name);
    row({name,link:'/meitouclient/settings#'+settingId(page,setting),lines:[describe(setting)],cells:[[setting.default],[page.name]]});
  }
  return html();
}

export function goalsHtml(goals){
  const {row,html}=table('Goals',['Goal','Importance','Target','Used by']);
  for(const goal of goals){
    const users=usedBy(goal);
    row({name:goal.name,link:'/fcs-viewer?id='+encodeURIComponent(goal.id),lines:[`Task ${goal.task}${goal.shown?', shown as '+goal.shown:''}`],
      cells:[[importance[goal.importance]],[targets[goal.target]],users.length?users:['Nothing']]});
  }
  return html();
}
