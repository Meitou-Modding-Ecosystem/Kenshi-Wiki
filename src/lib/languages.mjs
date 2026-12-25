import fs from 'node:fs';
import {join} from 'node:path';
import {merges,membersOf} from './merged-pages.mjs';

// alphabet: a category page lists its articles under these letters. Without one it keeps the English page's groups.
// marks: how it joins a list of names that are translated one by one.
// stops: its forms of a mark that follows a text without being part of it.
// English lives at the root; every other language has its own prefix. docs/translations.md
export const languages=[
  {code:'ru',tag:'ru',name:'Русский',pagefind:'ru',alphabet:'АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЭЮЯ'},
  {code:'zh',tag:'zh-Hans',name:'简体中文',pagefind:'zh',marks:{', ':'、',': ':'：'},stops:{'.':'。',',':'、',':':'：',')':'）'}},
  {code:'ja',tag:'ja',name:'日本語',pagefind:'ja',marks:{', ':'、',': ':'：'},stops:{'.':'。',',':'、',':':'：',')':'）'}},
  {code:'uk',tag:'uk',name:'Українська',pagefind:'uk',alphabet:'АБВГҐДЕЄЖЗИІЇЙКЛМНОПРСТУФХЦЧШЩЮЯ'},
];
export const translationsRoot='src/translations';
export const pageFile=(code,path)=>join(translationsRoot,code,'pages',(path==='/'?'index':path.slice(1))+'.json').replaceAll('\\','/');
export const localPath=(code,path)=>path==='/'?'/'+code:'/'+code+path;

let known;
// The English paths each language has a page for.
export function translatedPaths(){
  return known??=new Map(languages.map(({code})=>{
    const root=join(translationsRoot,code,'pages');
    const files=fs.existsSync(root)?fs.readdirSync(root,{recursive:true}).filter(f=>f.endsWith('.json')):[];
    return [code,new Set(files.map(f=>{const path='/'+f.replaceAll('\\','/').slice(0,-5);return path==='/index'?'/':path;}).filter(path=>!merges.members.has(path)))];
  }));
}
// The files with a page's translations: its own, then those of the articles that share it.
export const pageFiles=(code,path)=>[path,...(merges.hosts.has(path)?membersOf(merges.hosts.get(path)).map(member=>member.from):[])].map(from=>pageFile(code,from));
// What the language menu offers on a page: its translation, else the language's main page.
export function languageLinks(path){
  return languages.filter(({code})=>translatedPaths().get(code).has('/')).map(language=>{
    const translated=translatedPaths().get(language.code).has(path);
    return {...language,translated,href:localPath(language.code,translated?path:'/')};
  });
}
