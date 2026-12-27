import {load} from 'cheerio';
import {merges,scopedId} from '../../src/lib/merged-pages.mjs';

const byPath=new Map([...merges.members.values()].map(m=>[m.path,m]));
// The address an article was recorded under: /iron-hq#destroyed-notes was /iron-hq/destroyed#notes.
export function recordedAddress(href){
  if(!href.includes('#'))return href;
  if(byPath.has(href))return byPath.get(href).from;
  for(let at=href.lastIndexOf('-');at>href.indexOf('#');at=href.lastIndexOf('-',at-1)){
    const member=byPath.get(href.slice(0,at));
    if(member)return member.from+'#'+href.slice(at+1);
  }
  return href;
}

// A merged article as a page of its own again, with the headings, ids and facts the recorded evidence describes.
export function standalonePage(html,{id,formerPath,title},data={}){
  const $=load(html),member=merges.members.get(formerPath),section=$('[data-merged]').filter((_,e)=>e.attribs['data-merged']===id);
  if(section.length!==1)throw Error('Expected one section for '+id);
  const area=section.children('[data-merged-content]').clone(),prefix=scopedId(member.anchor,'');
  area.children('summary').remove();
  for(const el of area.find('[id]').toArray())if(el.attribs.id.startsWith(prefix))el.attribs.id=el.attribs.id.slice(prefix.length);
  for(const el of area.find('a[href^="#'+prefix+'"]').toArray())el.attribs.href='#'+el.attribs.href.slice(prefix.length+1);
  const facts=area.find('.factbox');
  facts.find('h2,h3,h4,h5,h6').each((_,el)=>{el.name='h3';});
  if(facts.length)facts.prepend($('<h2></h2>').text(data.factTitle??data.title??title));
  const panel=area.children('.building-facts').add(area.find('.merged-facts > .building-facts')).remove(),text=area.find('.recorded-item-text').remove();
  area.find('.merged-facts').remove();
  const page=load('<main><article></article></main>'),article=page('article').attr('data-article-id',id);
  article.append($.html(facts),$.html(panel),$.html(text),'<div class="lead-text"></div><div class="article-body">'+area.html()+'</div>');
  article.append('<section class="import-history">'+$('[data-source-of]').filter((_,e)=>e.attribs['data-source-of']===id).find('p').eq(1).prop('outerHTML')+'</section>');
  const edit=section.children('.merged-edit');
  page('main').append('<div class="wide-tools">'+$.html(edit.find('a'))+'</div>',edit.find('code').length?'<div class="edit-file">'+$.html(edit.find('code'))+'</div>':'');
  return page.html();
}

// Sections sit deeper than the recorded headings; the outline inside them has to be the same.
export function recordedLevels(headings,level){
  const top=Math.min(...headings.map(([name])=>Number(name[1])));
  return headings.map(([name,...rest])=>['h'+Math.min(6,Number(name[1])-top+level+1),...rest]);
}
