import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {load} from 'cheerio';
import * as pagefind from 'pagefind';
import {buildCatalog} from '../src/lib/catalog.mjs';
import {articleFiles} from './article-files.mjs';
import {utilityStage} from '../src/lib/utility-routes.mjs';
import {searchCandidates,randomPaths} from '../src/lib/search-policy.mjs';
import {languages,translatedPaths,localPath} from '../src/lib/languages.mjs';
// Indexes the pages' own text into one Pagefind index. maxFragments bundles the pages' search entries into that many files.
async function indexPages(pages,language,outputPath,maxFragments){
 const records=[],{index,errors}=await pagefind.createIndex({forceLanguage:language,keepIndexUrl:true,maxFragments});assert.ok(!errors?.length,JSON.stringify(errors));
 for(const {title,path,file}of pages){
  const $=load(fs.readFileSync(file,'utf8'));
  let content=$('article').first().clone();
  if(path.endsWith('/pages-needing-work'))content=$('<section></section>').append($('.work-page>h1').clone(),$('.work-page>p').first().clone());
  assert.equal(content.length,1,path);
  content.find('.import-history,.article-actions,.source-links,.work-note,.end-categories,.portal-indexes,[data-pagefind-ignore],form,script,nav').remove();
  const sourceHeading=content.find('#source-history');sourceHeading.nextAll().remove();sourceHeading.remove();
  content.attr('data-pagefind-body','');content.find('h1').first().attr('data-pagefind-meta','title');
  const document=load('<!doctype html><html><head></head><body></body></html>');document('html').attr('lang',language);document('head').append(document('<title></title>').text(title));document('body').append(content);
  const html=document.html(),result=await index.addHTMLFile({url:path,content:html});assert.ok(!result.errors?.length,JSON.stringify(result.errors));assert.ok(result.file,path);assert.equal(result.file.url,path);assert.equal(result.file.meta.title,title);
  records.push({title,path,sha256:createHash('sha256').update(html).digest('hex'),uniqueWords:result.file.uniqueWords});
 }
 const written=await index.writeFiles({outputPath});assert.ok(!written.errors?.length,JSON.stringify(written.errors));
 return records;
}
// Keeps the site within the hosting's file limit (docs/translations.md): each language's search entries go into at most this many files.
const searchFragments=200;
if(utilityStage>=4){
 const atlas=buildCatalog(articleFiles()),candidates=searchCandidates(atlas);
 let records;
 try{
 records=await indexPages(candidates.map(([title,path])=>({title,path,file:'dist'+path+'.html'})),'en','dist/pagefind',searchFragments);
 for(const {code,pagefind:language,name}of languages){
  const translated=translatedPaths().get(code);if(!translated.size)continue;
  const pages=candidates.filter(([,path])=>translated.has(path)).map(([,path])=>{
   const file='dist'+localPath(code,path)+'.html',title=load(fs.readFileSync(file,'utf8'))('article h1,.work-page>h1').first().text().replace(/\s+/g,' ').trim();
   return {title,path:localPath(code,path),file};
  });
  await indexPages(pages,language,'dist/'+code+'/pagefind',searchFragments);console.log('Pagefind indexed '+pages.length+' pages in '+name+'.');
 }
 }finally{await pagefind.close();}
 assert.equal(records.length,atlas.searchTitles.filter(([,path])=>!path.includes('#')).length);
 fs.mkdirSync('reports/utilities',{recursive:true});fs.writeFileSync('reports/utilities/search-coverage.json',JSON.stringify({version:'1.6.0',language:'Shared English-controls index includes Turkish text verbatim; Turkish stemming is not claimed.',indexed:records.length,excluded:['navigation','source controls','maintenance entries and history','categories','Home','search','random','404'],records,random:{count:randomPaths(atlas).length,paths:randomPaths(atlas),excludedCategories:['Removed Content','Candidates for deletion']}},null,2)+'\n');
 console.log('Pagefind indexed '+records.length+' canonical pages.');
}
