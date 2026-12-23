// Saves the game's own translations of the names and texts the wiki shows: src/translations/<code>/names.json.
//   node scripts/translations/names.mjs ru "<Kenshi>/locale/ru_RU"   (needs dist: npx astro build)
import fs from 'node:fs';
import {load} from 'cheerio';
import {languages,translationsRoot} from '../../src/lib/languages.mjs';
import {eachSegment} from './core.mjs';
const [code,folder]=process.argv.slice(2);
if(!languages.some(l=>l.code===code)||!folder)throw Error('Usage: names.mjs '+languages.map(l=>l.code).join('|')+' <Kenshi>/locale/<language>');
const official=new Map();
for(const file of [folder+'/gamedata.po',folder+'/LC_MESSAGES/main.po']){
  const text=fs.readFileSync(file,'utf8').replace(/\r/g,'');
  for(const [,id,translation] of text.matchAll(/^msgid ((?:".*"\n)+)msgstr ((?:".*"(?:\n|$))+)/gm)){
    const [from,to]=[id,translation].map(lines=>lines.trim().split('\n').map(line=>line.slice(1,-1)).join('').replace(/\\n/g,' ').replace(/\\"/g,'"').replace(/\\\\/g,'\\').replace(/\s+/g,' ').trim());
    if(from&&to&&!/[<>|]/.test(from+to)&&!official.has(from.toLowerCase()))official.set(from.toLowerCase(),to);
  }
}
// The game's Russian writes both genders into one text ("Охотни/кца1/"): the wiki uses the masculine.
const genders={кца:'к',аяий:'ий',аяый:'ый',каец:'ец'};
// The game writes some headings in capitals or with a small letter; the wiki writes them as its English does. Chinese and Japanese have no capitals: there only
// a numeral or an abbreviation is in them.
const upperFirst=text=>text[0].toUpperCase()+text.slice(1);
function wikiName(key){
  let name=official.get(key.toLowerCase());if(!name||name.toLowerCase()===key.toLowerCase())return;
  name=name.replace(/\/([а-яё]+)\d?\//g,(all,forms)=>genders[forms]??all);if(/\/[а-яё]+\d?\//.test(name)){console.log('Left out: '+key+' = '+name);return;}
  if(name===name.toUpperCase()&&key!==key.toUpperCase()&&name.length>3&&!/[\u3040-\u9fff]/.test(name))name=name.toLowerCase();
  return key[0]===key[0].toUpperCase()?upperFirst(name):name;
}
const names={},prefixes=languages.map(l=>l.code+'/');
for(const file of fs.readdirSync('dist',{recursive:true}))if(file.endsWith('.html')&&!prefixes.some(p=>file.startsWith(p)))
  eachSegment(load(fs.readFileSync('dist/'+file,'utf8'))('body')[0],({key})=>{const name=wikiName(key);if(name)names[key]=name;});
fs.writeFileSync(`${translationsRoot}/${code}/names.json`,JSON.stringify(Object.fromEntries(Object.entries(names).sort(([a],[b])=>a<b?-1:1)),null,1)+'\n');
console.log(Object.keys(names).length+' official names for '+code);
