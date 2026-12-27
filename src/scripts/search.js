import {loadTitles} from './title-search.js';
import {normalizeTitle} from '../lib/search-policy.mjs';
import {t,localPath} from './text.js';
const form=document.querySelector('.full-search'),input=form.querySelector('[name=q]'),full=form.querySelector('[name=fulltext]'),status=document.querySelector('#search-status'),results=document.querySelector('.search-results'),pager=document.querySelector('.search-pagination'),retry=document.querySelector('#search-retry');
let serial=0,engine,attempt=0;
function searchUrl(q,page,all){const p=new URLSearchParams({q});if(all)p.set('fulltext','1');if(page>1)p.set('page',page);return localPath('/search')+'?'+p;}
const weight=section=>section.weighted_locations.reduce((sum,{balanced_score,weight})=>sum+(balanced_score??weight),0);
function plainExcerpt(html){const doc=new DOMParser().parseFromString(html,'text/html');return doc.body.textContent??''}
async function run(){const current=++serial,params=new URLSearchParams(location.search),q=params.get('q')??'',all=params.get('fulltext')==='1';input.value=q;full.checked=all;results.replaceChildren();pager.replaceChildren();retry.hidden=true;for(const a of document.querySelectorAll('.languages a[data-translated],.languages a[data-language=en]'))a.search=location.search;
 if(!normalizeTitle(q)){status.textContent=t('Enter a title or words to search the wiki.');return}
 status.textContent=t('Searching…');
 try{
  const titles=await loadTitles().catch(()=>[]);if(current!==serial)return;
  const exact=titles.find(([title])=>normalizeTitle(title)===normalizeTitle(q));if(exact&&!all){location.assign(exact[1]);return}
  engine??=import(/* @vite-ignore */ localPath('/pagefind/pagefind.js')+(attempt++?'?retry='+attempt:''));const api=await engine;if(current!==serial)return;
  // Pagefind would otherwise put the index's own folder (/ru/) before every address.
  await api.options({baseUrl:'/'});if(current!==serial)return;
  const found=await api.search(q.replaceAll('_',' ').trim());if(current!==serial)return;
  const total=found.results.length,last=Math.max(1,Math.ceil(total/20)),page=Math.min(last,Math.max(1,Number.parseInt(params.get('page')??'1',10)||1));
  if(!total){status.textContent=t('No matches. Try fewer words, a different spelling, or browse a topic below.');return}
  const data=await Promise.all(found.results.slice((page-1)*20,page*20).map(r=>r.data()));if(current!==serial)return;
  results.start=(page-1)*20+1;
  for(const record of data){const li=document.createElement('li'),h=document.createElement('h2'),a=document.createElement('a'),p=document.createElement('p');const url=new URL(record.url,location.origin);if(url.origin!==location.origin)throw Error('Unexpected search destination');a.href=url.pathname+url.hash;a.textContent=record.meta.title;h.append(a);p.textContent=plainExcerpt(record.excerpt??'');li.append(h,p);
   // The sections that match best, so that an article that shares a page is one click away.
   const sections=(record.sub_results??[]).filter(s=>s.url.includes('#')).sort((x,y)=>weight(y)-weight(x)).slice(0,3);
   if(sections.length){const list=document.createElement('ul');list.className='search-sections';for(const section of sections){const at=new URL(section.url,location.origin),item=document.createElement('li'),link=document.createElement('a');link.href=at.pathname+at.hash;link.textContent=section.title;item.append(link);list.append(item);}li.append(list);}
   results.append(li)}
  status.textContent=total===1?t('1 result — page 1 of 1.'):t('{1} results — page {2} of {3}.',total,page,last);
  for(const [label,n]of [[t('Previous'),page-1],[t('Next'),page+1]])if(n>=1&&n<=last){const a=document.createElement('a');a.href=searchUrl(q,n,true);a.textContent=label;pager.append(a)}
 }catch(error){if(current!==serial)return;engine=null;status.textContent=t('The search index could not be loaded. Retry, or use the browsing links below.');retry.hidden=false;}
}
form.addEventListener('submit',e=>{e.preventDefault();history.pushState(null,'',searchUrl(input.value,1,full.checked));run()});pager.addEventListener('click',e=>{const a=e.target.closest('a');if(a){e.preventDefault();history.pushState(null,'',a.href);run();status.focus()}});retry.addEventListener('click',run);addEventListener('popstate',run);run();
