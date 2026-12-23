// Lists what a page still needs, and saves translations of it. docs/translations.md
//   node scripts/translations/work.mjs list ru /catun /hub   numbered untranslated text (needs dist: npx astro build)
//   node scripts/translations/work.mjs shared ru 3          the same for text found on 3 pages or more; save it as "== interface"
//   node scripts/translations/work.mjs titles ru            the same for the titles of every page and category; also "== interface"
//   node scripts/translations/work.mjs save ru answers.txt    "== /catun" lines, then "12|translation" lines
//   node scripts/translations/work.mjs status ru              pages done and words left
import fs from 'node:fs';
import {dirname} from 'node:path';
import {languages,pageFile,translatedPaths,translationsRoot} from '../../src/lib/languages.mjs';
import {translatePage,vocabulary,builtFile} from './build.mjs';
import {markupProblem,withoutNumbers,translator} from './core.mjs';
import {buildCatalog} from '../../src/lib/catalog.mjs';
import {articleFiles} from '../article-files.mjs';
const [command,code,...rest]=process.argv.slice(2),language=languages.find(l=>l.code===code);
if(!language||!['list','shared','titles','save','status'].includes(command))throw Error('Usage: work.mjs list|shared|titles|save|status '+languages.map(l=>l.code).join('|')+' …');
const words=vocabulary(code);
const needs=path=>{
  const {missing}=translatePage(fs.readFileSync(builtFile(path),'utf8'),path,language,words);
  return [...new Set(missing.map(m=>m.key))];
};
const count=keys=>keys.join(' ').split(/\s+/).filter(Boolean).length;
const queue='reports/translations/'+code+'-queue.json';
if(command==='list'){
  const saved=fs.existsSync(queue)?JSON.parse(fs.readFileSync(queue,'utf8')):{};const seen=new Map();
  for(const path of rest){const keys=needs(path).filter(k=>!seen.has(k));keys.forEach(k=>seen.set(k,path));saved[path]=keys;console.log('== '+path);keys.forEach((k,i)=>console.log((i+1)+'|'+k));}
  fs.mkdirSync(dirname(queue),{recursive:true});fs.writeFileSync(queue,JSON.stringify(saved));
}
if(command==='titles'){
  const find=translator({...words,marks:language.marks}),{categories}=buildCatalog(articleFiles()),titles=JSON.parse(fs.readFileSync('dist/search-titles.json','utf8')).map(([title])=>title);
  const keys=[...new Set([...categories.keys(),...titles])].filter(title=>find(title)===undefined);
  const saved=fs.existsSync(queue)?JSON.parse(fs.readFileSync(queue,'utf8')):{};saved.interface=keys;
  fs.writeFileSync(queue,JSON.stringify(saved));
  console.log('== interface');keys.forEach((k,i)=>console.log((i+1)+'|'+k));
}
if(command==='shared'){
  const pages=new Map(),variants=new Map();
  const walk=folder=>fs.readdirSync(folder,{withFileTypes:true}).flatMap(e=>e.isDirectory()?(languages.some(l=>'dist/'+l.code===folder+'/'+e.name)?[]:walk(folder+'/'+e.name)):e.name.endsWith('.html')?[folder+'/'+e.name]:[]);
  for(const file of walk('dist').filter(file=>!/^dist\/(?:pages-needing-work|recent-changes|fcs-viewer)/.test(file))){
    const path=file==='dist/index.html'?'/':file.slice(4,-5);
    for(const key of needs(path)){
      const {masked}=withoutNumbers(key);variants.set(masked,(variants.get(masked)??new Set()).add(key));
      pages.set(masked,(pages.get(masked)??0)+1);
    }
  }
  const keys=[...pages].filter(([,n])=>n>=Number(rest[0]??3)).sort((a,b)=>b[1]-a[1]).map(([key])=>variants.get(key).size>1?key:[...variants.get(key)][0]);
  const saved=fs.existsSync(queue)?JSON.parse(fs.readFileSync(queue,'utf8')):{};saved.interface=keys;
  fs.mkdirSync(dirname(queue),{recursive:true});fs.writeFileSync(queue,JSON.stringify(saved));
  console.log('== interface');keys.forEach((k,i)=>console.log((i+1)+'|'+k));
}
if(command==='save'){
  const saved=JSON.parse(fs.readFileSync(queue,'utf8')),pages=new Map();let path,problems=0;
  for(const line of fs.readFileSync(rest[0],'utf8').split('\n')){
    if(line.startsWith('== ')){path=line.slice(3).trim();if(!pages.has(path))pages.set(path,{});continue;}
    // "+English|translation" adds a text that is not on the list.
    const extra=line.match(/^\+(.+?)\|(.+)$/);if(extra){pages.get(path)[extra[1]]=extra[2].trim();continue;}
    const m=line.match(/^(\d+)\|(.*)$/);if(!m){if(line.trim()){console.log('Not understood: '+line.slice(0,80));problems++;}continue;}
    const key=saved[path]?.[m[1]-1];if(!key){console.log(path+' has no '+m[1]);problems++;continue;}
    // "=" keeps the English text, as for a name or a command.
    const value=m[2].trim()==='='?key:m[2].trim(),problem=markupProblem(key,value);
    if(problem){console.log(`${path} ${m[1]} ${problem}: ${key.slice(0,120)}`);problems++;continue;}
    pages.get(path)[key]=value;
  }
  for(const [page,added] of pages){
    // "== interface" adds to the shared texts instead of one page.
    const file=page==='interface'?`${translationsRoot}/${code}/interface.json`:pageFile(code,page),old=fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):{};
    const all=page==='interface'?{...old,text:{...old.text,...added}}:{...old,...added};
    fs.mkdirSync(dirname(file),{recursive:true});fs.writeFileSync(file,JSON.stringify(all,null,1)+'\n');
    const left=(saved[page]??[]).filter(k=>!(k in added)&&!(k in (page==='interface'?old.text??{}:old)));console.log(page+': '+Object.keys(added).length+' saved'+(left.length?', '+left.length+' left':''));
  }
  if(problems)process.exitCode=1;
}
if(command==='status'){
  const done=translatedPaths().get(code);let left=0,partial=0;
  for(const path of done){const keys=needs(path);if(keys.length){partial++;left+=count(keys);}}
  console.log(`${language.name}: ${done.size} pages started, ${partial} unfinished with about ${left} words to go.`);
}
