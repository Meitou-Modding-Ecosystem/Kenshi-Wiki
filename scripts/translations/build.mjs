// Writes the translated pages beside the English build: dist/catun.html + src/translations/ru -> dist/ru/catun.html.
import fs from 'node:fs';
import {dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {load} from 'cheerio';
import {languages,translatedPaths,localPath,pageFile,pageFiles,translationsRoot} from '../../src/lib/languages.mjs';
import {isIndexablePath} from '../../src/lib/utility-routes.mjs';
import {isMovedPath} from '../../src/lib/sites.mjs';
import {editableSource} from '../../src/lib/page-source.mjs';
import {merges} from '../../src/lib/merged-pages.mjs';
import {selfLink,unlinkedHeadings} from '../../src/lib/heading-links.mjs';
import {eachSegment,replaceSegment,replaceStop,translator,attributes,markupProblem} from './core.mjs';

const letters=/\p{L}/u;
const read=file=>fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):{};
export const builtFile=path=>'dist/'+(path==='/'?'index':path.slice(1))+'.html';
export function vocabulary(code){
  const root=translationsRoot+'/'+code+'/',{patterns=[],scripts={},...rest}=read(root+'interface.json');
  return {interface:rest.text??{},patterns,scripts,names:read(root+'names.json')};
}
// Translates one built page. missing lists what stayed English, with whether it is part of the page's own text.
export function translatePage(html,path,language,words,has=()=>false){
  const $=load(html),{code,tag}=language,page=Object.assign({},...pageFiles(code,path).reverse().map(read)),find=translator({...words,page,marks:language.marks}),missing=[];
  const own=node=>$(node).closest('main').length>0;
  const lookup=(key,node)=>{
    const translation=find(key);
    if(translation===undefined){missing.push({key,own:own(node)});return;}
    const problem=markupProblem(key,translation);if(problem)throw Error(`${pageFile(code,path)}: the translation of "${key}" ${problem}`);
    return translation;
  };
  $('html').attr({lang:tag,'data-language':code});
  const foreign=new Set($('main [lang]').toArray().filter(e=>e.attribs.lang!=='en'));
  $('body [lang=en]:not([data-language])').removeAttr('lang');
  const title=$('title').text(),name=title.endsWith(' · Kenshi Wiki')?title.slice(0,-14):title;
  $('title').text((find(name)??name)+(name===title?'':' · Kenshi Wiki'));
  const description=$('meta[name=description]');description.attr('content',find(description.attr('content').trim())??description.attr('content'));
  const segments=[];eachSegment($('body')[0],segment=>segments.push(segment));
  for(const segment of segments){
    if($(segment.parent).closest([...foreign]).length)continue;
    const translation=lookup(segment.key,segment.parent);
    if(translation===undefined){if(segment.parent.name!=='body')$(segment.parent).attr('lang','en');}
    else{if(language.stops)replaceStop(segment,translation,language.stops);replaceSegment($,segment,translation);}
  }
  for(const attribute of attributes)for(const el of $('body ['+attribute+']').toArray()){
    if($(el).closest('[data-language]:not(html)').length)continue;
    const value=el.attribs[attribute].replace(/\s+/g,' ').trim();
    if(letters.test(value)){const translation=lookup(value,el);if(translation!==undefined)$(el).attr(attribute,translation);}
  }
  // Links stay in the language wherever the page they name has been translated.
  for(const el of $('body a[href^="/"],body form[action^="/"]').toArray()){
    if($(el).closest('[data-language]:not(html)').length)continue;
    const attribute=el.name==='form'?'action':'href',[,target,rest]=el.attribs[attribute].match(/^([^?#]*)(.*)$/);
    if(has(target))$(el).attr(attribute,localPath(code,target)+rest);
    else if(el.name==='a'&&own(el))$(el).attr('hreflang','en');
  }
  regroup($,language);
  $('link[rel=canonical]').attr('href','https://kenshiwiki.com'+localPath(code,path));
  $('meta[property="og:url"]').attr('content','https://kenshiwiki.com'+localPath(code,path));$('meta[property="og:title"]').attr('content',$('title').text());$('meta[property="og:description"]').attr('content',$('meta[name=description]').attr('content'));
  const edit=editableSource(pageFile(code,path),process.env.WIKI_EDIT_BRANCH?.trim());
  if(edit.url)$('a[href*="/Kenshi-Wiki/edit/"]').attr('href',edit.url);
  $('.edit-panel code').text(edit.file);
  $('a[data-language]').removeAttr('aria-current').filter('[data-language='+code+']').attr('aria-current','page');
  $('[data-language-name]').text(language.name);
  const note=words.scripts['translation-note'];
  if(note&&path!=='/'&&$('main h1').length){
    const [before,label,after]=note.split('|');
    const line=$('<p class="translation-note" data-pagefind-ignore></p>').append(before,$('<a></a>').attr({href:path,hreflang:'en','data-language':'en'}).text(label),after??'');
    ($('main .article-head').first().length?$('main .article-head').first():$('main h1').first()).after(line);
  }
  $('head').append($('<script type="application/json" id="script-text"></script>').text(JSON.stringify(words.scripts).replaceAll('<','\\u003c')));
  const unlinked=unlinkedHeadings($);if(unlinked.length)throw Error(localPath(code,path)+' has headings that cannot be linked to: '+unlinked.join(', '));
  return {html:$.html(),missing,title:$('main h1').first().text().trim()||name};
}
// Sorts a category's articles by their translated titles.
function regroup($,{alphabet,tag}){
  const board=$('.az-board');if(!board.length||!alphabet)return;
  const order=new Intl.Collator(tag,{numeric:true,sensitivity:'base'}),groups=new Map([...alphabet].map(letter=>[letter,[]]));
  const title=li=>$(li).text().trim();
  for(const li of board.find('.az-entries li').toArray().sort((a,b)=>order.compare(title(a),title(b)))){
    const initial=title(li)[0].toUpperCase(),letter=/\p{L}/u.test(initial)?initial:'#';
    if(!groups.has(letter))groups.set(letter,[]);groups.get(letter).push(li);
  }
  const sections=[...groups].map(([letter,items])=>$('<section class="az-group"></section>').attr('aria-labelledby','letter-'+letter).append($('<h2></h2>').attr('id','letter-'+letter).append(selfLink($,'letter-'+letter,letter)),$('<div class="az-entries"></div>').append(items.length?$('<ul></ul>').append(items):'')));
  board.empty().append(sections);
}
function build(){
  const report={};
  const home=read('dist/search-titles.json');
  for(const language of languages){
    const {code}=language,paths=translatedPaths().get(code);if(!paths.size)continue;
    assert.ok(paths.has('/'),code+' needs a main page');
    // A second run on the same build starts over; an English page of that name stops it.
    const main='dist/'+code+'.html';
    if(fs.existsSync(main)&&load(fs.readFileSync(main,'utf8'))('html').attr('data-language')===code){fs.rmSync('dist/'+code,{recursive:true,force:true});fs.rmSync(main);}
    assert.ok(!fs.existsSync('dist/'+code)&&!fs.existsSync(main),'An English page already uses /'+code);
    const words=vocabulary(code),titles=new Map(),pages={};
    for(const path of [...paths].sort()){
      assert.ok(fs.existsSync(builtFile(path)),pageFile(code,path)+' translates a page the wiki does not have');
      const {html,missing,title}=translatePage(fs.readFileSync(builtFile(path),'utf8'),path,language,words,p=>paths.has(p));
      const file=builtFile(localPath(code,path));fs.mkdirSync(dirname(file),{recursive:true});fs.writeFileSync(file,html);
      titles.set(path,title);pages[path]=[...new Set(missing.map(m=>m.key))];
    }
    // An article that shares a page is found by its own title.
    for(const {from,path,host}of merges.members.values())if(paths.has(host)){
      const own=read(pageFile(code,from)),[title]=home.find(([,at])=>at===path);titles.set(path,translator({...words,page:own,marks:language.marks})(title)??title);
    }
    // A reader can still find pages that are only in English.
    fs.writeFileSync('dist/'+code+'/search-titles.json',JSON.stringify(home.map(([title,path])=>titles.has(path)?[titles.get(path),localPath(code,path)]:[title,path])));
    const urls=[...paths].filter(path=>isIndexablePath(path)&&!isMovedPath(path)).sort().map(path=>'<url><loc>https://kenshiwiki.com'+localPath(code,path)+'</loc></url>');
    fs.writeFileSync('dist/sitemap-'+code+'.xml','<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+urls.join('')+'</urlset>');
    const index=fs.readFileSync('dist/sitemap-index.xml','utf8');
    fs.writeFileSync('dist/sitemap-index.xml',index.replace('<sitemap><loc>https://kenshiwiki.com/sitemap-'+code+'.xml</loc></sitemap>','').replace('</sitemapindex>','<sitemap><loc>https://kenshiwiki.com/sitemap-'+code+'.xml</loc></sitemap></sitemapindex>'));
    report[code]={pages:paths.size,untranslated:Object.fromEntries(Object.entries(pages).filter(([,list])=>list.length))};
    console.log(`${language.name}: ${paths.size} pages, ${Object.keys(report[code].untranslated).length} with text still in English.`);
  }
  fs.mkdirSync('reports/translations',{recursive:true});fs.writeFileSync('reports/translations/report.json',JSON.stringify(report,null,1)+'\n');
}
if(process.argv[1]===fileURLToPath(import.meta.url))build();
