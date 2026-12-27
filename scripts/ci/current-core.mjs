import assert from 'node:assert/strict';
import known from './known-site-findings.json' with {type:'json'};
import {targetOf} from '../gaps/core.mjs';
import {effectiveSnapshot} from '../../src/lib/catalog.mjs';
import {editableSource,recordedSource} from '../../src/lib/page-source.mjs';
export function changedTargets(pages,changed,redirects){
 const affected=new Set(changed);
 for(const [path,page]of pages)if(page.links.some(link=>changed.has(targetOf(link.href,path,redirects)?.path)))affected.add(path);
 return affected;
}

export function checkDuplicateIds(path,ids,recorded=known){
 const counts=new Map();for(const id of ids)counts.set(id,(counts.get(id)??0)+1);
 const findings=[];
 for(const [id,count]of counts)if(count>1){
  const baseline=recorded.find(f=>f.path===path&&f.id===id&&f.count===count);
  assert.ok(baseline,'Unrecorded duplicate ID '+path+'#'+id+' ('+count+')');
  findings.push({...baseline,observedCount:count});
 }
 return findings;
}

// Every article on a shared page keeps its heading, its edit link and its recorded sources.
export function checkMergedSources($,path,atlas,branch){
 const members=[...atlas.byId.values()].filter(a=>a.host===path);
 for(const article of members){
  const anchor=article.path.split('#')[1],section=$('[data-merged]').filter((_,e)=>e.attribs['data-merged']===article.id),sources=$('[data-source-of]').filter((_,e)=>e.attribs['data-source-of']===article.id);
  assert.equal(section.length,1,'Section of '+article.id);assert.equal(section.children().first().attr('id'),anchor,article.id);
  const edit=editableSource(article.filePath,branch);
  assert.equal(edit.url?section.find('.merged-edit a').attr('href'):section.find('.merged-edit code').text(),edit.url??edit.file,'Edit '+article.id);
  const recorded=recordedSource(article.sourceFile,article.sourceRevision,article.historyRevision??effectiveSnapshot.revision),hrefs=new Set(sources.find('a').map((_,a)=>a.attribs.href).get());
  assert.ok(hrefs.has(recorded.markdown),'Recorded source '+article.id);assert.ok(hrefs.has(recorded.history),'History '+article.id);
  assert.ok(sources.text().includes(article.credit),'Credit '+article.id);
 }
 return members;
}
// The recorded links of a page and of the articles it now holds, as links of the page.
export function mergedSourcePage(page,members,sourceById,href){
 const recorded=members.map(article=>[article,sourceById.get(article.id)]).filter(([,source])=>source);
 if(!recorded.length)return page;
 const links=recorded.flatMap(([article,source])=>source.links.map(link=>({...link,href:href(link.href.startsWith('#')?article.formerPath+link.href:link.href)})));
 return {...page,links:[...(page?.links??[]),...links]};
}
