// Technologies on a shared page: one table for all of them, and a table of its levels for each (docs/merged-pages.md).
import {load} from 'cheerio';

const text=node=>node.text().replace(/\s+/g,' ').trim();
export const fields=['Tech Level','Estimated Time','Costs','Requirements','New Building(s)','New Item(s)','Improvements','Required For'];
const escape=value=>value.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
export const partsHtml=(parts,href)=>parts.map(part=>{
  if(typeof part==='string')return escape(part);
  if(Array.isArray(part))return '<a href="'+escape(href(part[1]))+'">'+escape(part[0])+'</a>';
  if(part.list)return '<ul>'+part.list.map(items=>'<li>'+partsHtml(items,href)+'</li>').join('')+'</ul>';
  throw Error('A table cannot show this fact yet: '+JSON.stringify(part));
}).join('');
const heading=node=>node.is('h2,h3,h4,h5,h6');
const notice=/^This article has been updated for Kenshi version 1\.0\.68\.$/;

function withoutNotice($){
  for(const table of $('table').toArray())if(notice.test(text($(table)))){
    let el=$(table);while(el.parent().is('blockquote,aside,.table-scroll')&&el.siblings().length===0)el=el.parent();
    el.remove();
  }
}
// Moves a technology's levels out of its text: the first from its facts, further ones from headings like "Wells II" with Details and Results.
export function researchTiers(html,{factGroups=[],factTitle},label,href){
  const $=load(html,{},false),field=el=>el.is('h3')&&fields.find(name=>name===text(el));
  const cellsOf=rows=>Object.fromEntries(rows.map(([name,...parts])=>{
    if(!fields.includes(name))throw Error(label+' has a fact the research table does not know: '+name);
    return [name,partsHtml(parts,href)];
  }));
  const tiers=factGroups.length?[{name:factTitle??label,cells:cellsOf(factGroups.flatMap(group=>group.rows))}]:[];
  let tier=tiers[0];
  for(const node of $.root().children().toArray()){
    const el=$(node);
    if(!node.parent)continue;
    if(el.is('h2')&&['Details','Results'].includes(text(el))){el.remove();continue;}
    if(el.is('h2')&&el.next().is('h2')&&text(el.next())==='Details'){tier={name:text(el),id:el.attr('id'),cells:{}};tiers.push(tier);el.remove();continue;}
    const name=field(el);
    if(name){
      const value=el.next();
      if(!tier||value.length!==1||heading(value)||tier.cells[name]!==undefined)throw Error(label+' has a research value that cannot be read: '+(tier?.name??'')+' '+name);
      // A grade list follows its label, and some levels give a grade a line of its own.
      const more=[];for(let next=value.next();(next.is('ul')&&text(value).endsWith(':')&&!more.length)||(next.is('p')&&/^Grade\b/.test(text(next))&&/^Grade\b/.test(text(value)));next=next.next())more.push(next);
      tier.cells[name]=[value,...more].map(e=>e.is('p')&&!more.length?e.html():$.html(e)).join('');for(const e of [value,...more,el])e.remove();
    }
  }
  // Each article repeated this notice; the page says it once.
  withoutNotice($);
  return {html:$.html().trim(),tiers};
}
const hours=value=>{const found=load(value??'',{},false).text().trim().match(/^(<)?\s*(\d+(?:\.\d+)?) Hours?$/i);return found?Number(found[2])-(found[1]?.5:0):null;};
const cell=(value,name)=>{
  const time=name==='Estimated Time'?hours(value):null;
  return value===undefined?'<td>—</td>':'<td'+(time===null?'':' data-sort-value="'+time+'"')+'>'+value+'</td>';
};
export function tierTable(tiers,label){
  if(!tiers.length)return '';
  const used=fields.filter(name=>tiers.some(tier=>tier.cells[name]!==undefined)),several=tiers.length>1;
  return '<div class="table-scroll" tabindex="0" role="region" aria-label="'+escape(label)+' table"><table class="research-table"><thead><tr>'+(several?'<th scope="col">Name</th>':'')+
    used.map(name=>'<th scope="col">'+name+'</th>').join('')+'</tr></thead><tbody>'+tiers.map(tier=>'<tr>'+
    (several?'<th scope="row"'+(tier.id?' id="'+tier.id+'" tabindex="-1"':'')+'>'+escape(tier.name)+'</th>':'')+used.map(name=>cell(tier.cells[name],name)).join('')+'</tr>').join('')+'</tbody></table></div>';
}
// A branch article lists its technologies by level; on the shared page the table above and the sections below do.
export function withoutLevelLists(html){
  const $=load(html,{},false);
  for(const node of $('h2').toArray())if(/^Tech Level \d$/.test(text($(node)))){$(node).nextUntil('h2').remove();$(node).remove();}
  for(const p of $('p').toArray())if(/^< Back to Technology\.$/.test(text($(p))))$(p).remove();
  withoutNotice($);
  return $.html().trim();
}
export function overviewTable(rows){
  return '<div class="table-scroll" tabindex="0" role="region" aria-label="All research table"><table class="research-overview" data-sortable><thead><tr>'+
    ['Name','Branch','Tech Level','Estimated Time','Costs'].map(name=>'<th scope="col"'+(name==='Costs'?' class="unsortable"':'')+'>'+name+'</th>').join('')+'</tr></thead><tbody>'+
    rows.map(({anchor,name,branch,cells})=>'<tr><th scope="row"><a href="#'+anchor+'">'+escape(name)+'</a></th><td>'+(branch?'<a href="#'+branch.anchor+'">'+escape(branch.label)+'</a>':'—')+'</td>'+
    ['Tech Level','Estimated Time','Costs'].map(field=>cell(cells[field],field)).join('')+'</tr>').join('')+'</tbody></table></div>';
}
