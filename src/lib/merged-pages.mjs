// Articles that share one page: docs/merged-pages.md.
import {slug} from 'github-slugger';
import {load} from 'cheerio';
import config from '../data/merged-pages.json' with {type:'json'};

// A group is a heading over some articles, or an article with others under it. Neither: the articles follow the page's own text.
export function readMerges({pages}){
  const hosts=new Map(),members=new Map();
  for(const {path,groups,layout}of pages){
    if(hosts.has(path))throw Error('A page is listed twice: '+path);
    const member=(from,value,level)=>{
      const [label,anchor=slug(label)]=[value].flat();
      if(members.has(from))throw Error('An article is merged twice: '+from);
      const record={from,label,anchor,host:path,path:path+'#'+anchor,level};members.set(from,record);return record;
    };
    const overview=layout==='research'?'All research':null;
    hosts.set(path,{path,layout:layout??null,overview:overview?{heading:overview,id:slug(overview)}:null,groups:groups.map(group=>{
      const top=group.article?member(...Object.entries(group.article)[0],2):null,level=top||group.heading?3:2;
      return {heading:group.heading??null,id:group.heading?slug(group.heading):null,top,members:Object.entries(group.members).map(([from,value])=>member(from,value,level))};
    })});
  }
  for(const {from,host}of members.values())if(hosts.has(from)||members.has(host))throw Error('A merged article cannot hold others: '+from);
  return {hosts,members};
}
export const merges=readMerges(config);
export const membersOf=host=>host.groups.flatMap(group=>[...(group.top?[group.top]:[]),...group.members]);
// The site's redirects with those of the merged articles: older ones go straight to the section. English only; the worker has every
// language, because Cloudflare takes 2,000 of these.
export function mergedRedirects(text,{members}=merges){
  const kept=text.split(/\r?\n/).map(line=>{
    const [from,to,status]=line.trim().split(/\s+/),target=members.get(to);
    return target&&!line.startsWith('#')?[from,target.path,status].join(' '):line;
  }).join('\n').trimEnd();
  const added=[...members.values()].map(({from,path})=>from+' '+path+' 301');
  const rules=(kept+'\n'+added.join('\n')).split('\n').filter(line=>line.trim()&&!line.startsWith('#')).length;
  if(rules>2000)throw Error('The hosting takes 2,000 redirects; there are '+rules);
  return kept+(added.length?'\n\n# Articles that share a page (src/data/merged-pages.json)\n'+added.join('\n'):'')+'\n';
}

// The addresses a merged article's own headings, notes and links get, so that they stay unique on the shared page.
export const scopedId=(anchor,id)=>anchor+'-'+id;
export function scopeSection(html,{anchor,level}){
  const $=load(html,{},false),ids=new Set($('[id]').toArray().map(e=>e.attribs.id));
  for(const el of $('[id]').toArray())el.attribs.id=scopedId(anchor,el.attribs.id);
  for(const el of $('a[href^="#"]').toArray()){
    let id=el.attribs.href.slice(1);try{id=decodeURIComponent(id);}catch{}
    if(ids.has(id))el.attribs.href='#'+scopedId(anchor,id);
  }
  for(const name of ['aria-labelledby','aria-describedby','aria-controls','data-bookmark-target','for','headers'])
    for(const el of $('['+name+']').toArray())el.attribs[name]=el.attribs[name].split(' ').map(id=>ids.has(id)?scopedId(anchor,id):id).join(' ');
  const headings=$('h1,h2,h3,h4,h5,h6').toArray(),top=Math.min(...headings.map(h=>Number(h.name[1])));
  for(const heading of headings)heading.name='h'+Math.min(6,Number(heading.name[1])-top+level+1);
  return $.html();
}
