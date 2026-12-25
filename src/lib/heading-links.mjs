import {readdirSync,readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {load} from 'cheerio';
import {slug} from 'github-slugger';

// Every section heading on every page can be linked to as <page>#<heading>: docs/heading-links.md.
const headings='main :is(h2,h3,h4,h5,h6)';
// A link from a heading, or from a row, to itself: its address can be copied.
export const selfLink=($,id,inside)=>$('<a class="self-link">').attr('href','#'+id).append(inside);
// Imported headings can keep their id on a child.
const holderOf=($,heading)=>heading.attribs.id?$(heading):$(heading).find('.mw-headline[id]').first();
const firstWith=($,id)=>$('[id]').toArray().find(e=>e.attribs.id===id);

// Ids a page already has stay, so published links keep working. Where such an id is not the heading's own words
// (See_also, letter-A), the usual address (see-also, a) reaches the heading too.
// Headings inside a merged article keep the address that names the article (docs/merged-pages.md).
export function linkPageHeadings($){
  const used=new Set($('[id]').toArray().map(e=>e.attribs.id));
  for(const heading of $(headings).toArray()){
    const el=$(heading),usual=slug(el.text().replace(/\s+/g,' ').trim())||'section',holder=holderOf($,heading);
    let id=holder.attr('id'),address=id;
    // An id that an earlier element has too would never reach the heading.
    if(!id||firstWith($,id)!==holder[0]){
      holder.removeAttr('id');
      for(let n=0;!id||used.has(id);n++)id=n?usual+'-'+n:usual;
      used.add(id);address=id;
      el.attr({id,tabindex:'-1'});
    }else if(id!==usual&&!used.has(usual)&&!el.closest('[data-merged] [data-merged-content]').length){
      used.add(usual);address=usual;
      el.prepend($('<span class="bookmark" aria-hidden="true"></span>').attr({id:usual,'data-bookmark-target':id,'data-heading-address':''}));
    }
    if(!el.find('a').length)el.append(selfLink($,address,el.contents()));
  }
}
// The page as it was before linkPageHeadings, for checks that compare an article with its recorded source.
export function withoutHeadingLinks($){
  $('[data-heading-address]').remove();
  for(const link of $(':is(h2,h3,h4,h5,h6) > a.self-link').toArray())$(link).replaceWith($(link).contents());
}
export function unlinkedHeadings($){
  return $(headings).toArray().filter(heading=>{
    const holder=holderOf($,heading);
    return !holder.length||firstWith($,holder.attr('id'))!==holder[0];
  }).map(heading=>$(heading).text().trim());
}
export function linkBuiltHeadings(folder){
  let pages=0;
  for(const entry of readdirSync(folder,{recursive:true,withFileTypes:true})){
    if(!entry.isFile()||!entry.name.endsWith('.html'))continue;
    const file=join(entry.parentPath,entry.name),$=load(readFileSync(file,'utf8'));
    linkPageHeadings($);
    const left=unlinkedHeadings($);if(left.length)throw Error(file+' has headings that cannot be linked to: '+left.join(', '));
    writeFileSync(file,$.html());pages++;
  }
  return pages;
}
export const headingLinks=()=>({name:'heading-links',hooks:{'astro:build:done':({dir,logger})=>logger.info('Linked the headings of '+linkBuiltHeadings(fileURLToPath(dir))+' pages.')}});
