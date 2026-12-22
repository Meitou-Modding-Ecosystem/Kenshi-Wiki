import {load} from 'cheerio';
// Clearer words where the game's own hint only repeats the setting's name.
const plainer={
  'Character texture quality':'Size of the textures on characters and their gear. Lower needs less video memory; a change needs a restart.',
  'Terrain texture quality':'Size of the ground textures. Lower needs less video memory; a change needs a restart.',
  'Object & foliage texture quality':'Size of the textures on buildings, objects and plants. Lower needs less video memory; a change needs a restart.',
  'Light shafts strength':'How strong the light shafts look.',
  'Water clarity multiplier':'How far you can see into the water: higher is clearer.',
  'Far water clarity':'How clear the water is far from the camera.',
  'Ground relief depth':'How deep the bumps in the ground are.',
  'Ground displacement distance':'How far from the camera the ground has real bumps (Ground displacement).',
  'Ground parallax depth':'How deep the bumps drawn by Ground parallax look.',
  'Ground parallax distance':'How far from the camera Ground parallax is drawn.',
  'GI bounce intensity':'How bright the light bounced off objects is. Needs Global illumination.',
  'GI bounce saturation':'How much colour the bounced light takes from what it bounces off. Needs Global illumination.',
  'Night grading strength':'How strongly Night grading turns dark colours blue.',
  'Vignette strength':'How dark Vignette makes the corners of the picture.',
  'Film grain strength':'How strong the grain of Film grain is.',
  'Letterbox aspect':'The shape of the picture between the bars of Letterbox, as width to height.',
  'Edit Hud':'Open or close the editor for the Meitou HUD layout.'
};
export const describe=row=>upper(plainer[row.name]??row.about);
export const settingId=(page,row,keys=false)=>slug((keys?'key':page.name)+' '+row.name);
const upper=text=>text.charAt(0).toUpperCase()+text.slice(1);
const slug=name=>name.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
// The skills' own multipliers all work alike, so one row stands for them.
const skill=row=>row.name.startsWith('Squad XP ');
export function pageRows(page){
  const skills=page.rows.filter(skill);
  if(!skills.length)return page.rows;
  const first=page.rows.indexOf(skills[0]);
  const one={...skills[0],name:'Squad XP for one skill',under:'Squad XP',about:`${skills[0].about} There is one for each of ${skills.length} skills: ${skills.map(r=>r.name.slice(9)).join(', ')}.`};
  return page.rows.toSpliced(first,skills.length,one);
}
// "Low: Off. Medium to Ultra: On." from the value at each preset.
export function presetLines(names,values){
  const runs=[];
  values.forEach((value,i)=>{if(runs.at(-1)?.value===value)runs.at(-1).to=i;else runs.push({value,from:i,to:i});});
  return runs.map(({value,from,to})=>`${names[from]}${to===from?'':(to===from+1?' and ':' to ')+names[to]}: ${value}`);
}
const choices=row=>row.choices?row.choices.join(', '):row.range?`${row.range[0]} to ${row.range[1]}`:'—';

// A link from a section or a setting to itself, so its address can be copied.
const selfLink=($,id,inside)=>$('<a class="self-link">').attr('href','#'+id).append(inside);
export function linkHeadings($){
  for(const heading of $('h2[id],h3[id]').toArray()){const el=$(heading);el.append(selfLink($,el.attr('id'),el.contents()));}
}

// Returns the table placed at <div data-meitou-settings="Audio"></div>; "Controls: keys" is the bindings of a page, "Controls: options" the rest.
export function settingsHtml({pages,presets},slot){
  const [name,part]=slot.split(': '),[menu,tab]=name.split(' / ');
  const page=pages.find(p=>p.menu===menu && p.name===(tab??menu));
  if(!page)throw Error('No Meitou settings page '+slot);
  const binding=row=>!row.choices && !row.range;
  const rows=pageRows(page).filter(row=>part==='keys'?binding(row):part==='options'?!binding(row):true);
  const $=load('<div class="table-scroll settings-table" role="region" tabindex="0"><table><thead><tr></tr></thead><tbody></tbody></table></div>',{},false);
  const label=part==='keys'?'Default keys':(tab??menu)+' settings';
  $('.settings-table').attr('aria-label',label+' table');
  const columns=[[part==='keys'?'Default key':'Default',row=>[row.default]]];
  if(part!=='keys')columns.push(['Can be set to',row=>[choices(row)]]);
  if(rows.some(row=>row.presets))columns.push(['By quality preset',row=>row.presets?presetLines(presets,row.presets):['—']]);
  if(['Advanced','Audio'].includes(menu))columns.push(['Original game',row=>[row.original??'—']]);
  for(const heading of [part==='keys'?'Action':'Setting',...columns.map(c=>c[0])])$('thead tr').append($('<th scope="col">').text(heading));
  for(const row of rows){
    const id=settingId(page,row,part==='keys');
    const head=$('<th scope="row">').append($('<span class="setting-name">').append(selfLink($,id,row.name)));
    if(row.under)head.append($('<span class="setting-under">').text('Under '+row.under));
    head.append($('<span class="setting-about">').text(describe(row)));
    if(row.vulkanOnly)head.append($('<span class="setting-under">').text('Not on macOS (Metal)'));
    const tr=$('<tr>').attr('id',id).append(head);
    for(const [heading,lines] of columns){const td=$('<td>').attr('data-label',heading);for(const line of lines(row))td.append($('<span>').text(line));tr.append(td);}
    $('tbody').append(tr);
  }
  return $.html();
}
