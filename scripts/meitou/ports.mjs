// Reads the community port sheet into src/data/meitou-ports.json. The sheet was retired on 2026-12-28: that file is its final copy, made
// from an export that kept each cell's link target, and nothing reads the sheet any more. Rerun only on such an export, as CSV:
// node scripts/meitou/ports.mjs --file=<export.csv>
// Anyone could edit the sheet, so only known statuses, plain text and links to known mod hosts are kept. Free-text notes are never copied.
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';

const dataFile=fileURLToPath(new URL('../../src/data/meitou-ports.json',import.meta.url));
const statuses=new Map([['ported','Ported'],['redundant in meitou','Built in']]);
const hosts=new Set(['steamcommunity.com','www.nexusmods.com','github.com']);

export function parseCsv(text){
  const rows=[];let row=[],cell='',quoted=false;
  for(let i=0;i<text.length;i++){
    const c=text[i];
    if(quoted){if(c==='"'&&text[i+1]==='"'){cell+=c;i++;}else if(c==='"')quoted=false;else cell+=c;}
    else if(c==='"')quoted=true;
    else if(c===','){row.push(cell);cell='';}
    else if(c==='\n'){row.push(cell.replace(/\r$/,''));rows.push(row);row=[];cell='';}
    else cell+=c;
  }
  if(quoted)throw Error('The sheet export ends inside a quoted cell.');
  if(cell||row.length){row.push(cell);rows.push(row);}
  return rows;
}
const plain=(value,limit)=>(value??'').normalize('NFC').replace(/[\p{Cc}\p{Cf}]+/gu,' ').replace(/\s+/g,' ').trim().slice(0,limit).trim();
export function links(value){
  const found=[];
  for(const [raw] of (value??'').matchAll(/https:\/\/[^\s"'<>]+/g)){
    let url;try{url=new URL(raw);}catch{continue;}
    if(!hosts.has(url.hostname)||url.username||url.port)continue;
    if(url.hostname==='steamcommunity.com'){
      const id=url.searchParams.get('id');
      if(!/^\/(sharedfiles|workshop)\/filedetails\/?$/.test(url.pathname)||!/^\d+$/.test(id??''))continue;
      found.push('https://steamcommunity.com/sharedfiles/filedetails/?id='+id);
    }else found.push(url.origin+url.pathname);
  }
  return [...new Set(found)];
}
export function readPorts(csv){
  const [header=[],...rows]=parseCsv(csv);
  const at=name=>{const i=header.findIndex(cell=>cell.trim()===name);if(i<0)throw Error('The sheet no longer has a "'+name+'" column.');return i;};
  const port=at('Port Link'),by=at('Ported By'),notes=at('Notes');
  // Anyone can edit the sheet: when a mod has been typed over the first headings, Status is still the column two before Port Link, and the
  // heading row is also a mod's row.
  const named=header.findIndex(cell=>cell.trim()==='Status'),status=named<0?port-2:named;
  if(status<1)throw Error('The sheet no longer has a "Status" column.');
  if(named<0)rows.unshift(header);
  // The mod name and original link sit either side of Status and have no headings.
  const mods=[];
  for(const row of rows){
    const name=plain(row[status-1],160),state=statuses.get(plain(row[status],60).toLowerCase());
    if(!name||!state)continue;
    mods.push({name,status:state,original:links(row[status+1]),port:links(row[port]),by:plain(row[by],80).replace(/^port(ed)?\s+by\s+/i,''),note:row.slice(notes).some(cell=>plain(cell,1))});
  }
  const order=new Intl.Collator('en',{numeric:true,sensitivity:'base'});
  return mods.sort((a,b)=>order.compare(a.name,b.name)||(a.name<b.name?-1:a.name>b.name?1:0));
}
export function update(previous,mods,today){
  if(!mods.length)throw Error('The sheet lists no ported mods.');
  if(mods.length<previous.mods.length*.75)throw Error(`The list shrank from ${previous.mods.length} to ${mods.length} mods. Check the sheet, then rerun with --allow-shrink if this is right.`);
  return JSON.stringify(mods)===JSON.stringify(previous.mods)?previous:{updated:today,mods};
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
  const file=process.argv.find(a=>a.startsWith('--file='))?.slice(7);
  if(!file)throw Error('The port sheet is retired: give an export of it with --file=<export.csv>.');
  const csv=fs.readFileSync(file,'utf8');
  const previous=fs.existsSync(dataFile)?JSON.parse(fs.readFileSync(dataFile,'utf8')):{mods:[]};
  const next=update(process.argv.includes('--allow-shrink')?{...previous,mods:previous.mods.slice(0,0)}:previous,readPorts(csv),new Date().toISOString().slice(0,10));
  // One mod per line keeps each day's change readable in Git history.
  fs.writeFileSync(dataFile,`{\n"updated": ${JSON.stringify(next.updated)},\n"mods": [\n${next.mods.map(({note,...m})=>JSON.stringify(m)).join(',\n')}\n]\n}\n`);
  console.log(`${next.mods.length} mods listed; ${next===previous?'no change':'list updated'}.`);
}
