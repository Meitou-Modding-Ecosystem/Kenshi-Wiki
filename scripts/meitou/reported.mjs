// Refreshes src/data/meitou-reported-ports.json from the ports modders reported with the mod request form and the owner approved
// (docs/mod-requests.md "Port reports"). The request sheet publishes only the approved ports' Workshop ids, original links and credits; each
// port's name and author are read from Steam here, so the list shows what Steam serves, not what the report said.
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import {parseCsv,links} from './ports.mjs';
import {lookUpWorkshop} from '../../src/worker/contact.mjs';

/** The request sheet's Approved ports tab, published to the web as CSV. PORT_REPORTS_CSV, when set, reads another. */
export const reportsUrl='https://docs.google.com/spreadsheets/d/e/2PACX-1vQyoB3AyOAZokoHSnDJ1gzHKr9J6xmIFQz0DwGGNQZLiG-Pkhhd23_a905IHEewIjcyDKQ30JM0sIJ3/pub?gid=1261817637&single=true&output=csv';
const dataFile=fileURLToPath(new URL('../../src/data/meitou-reported-ports.json',import.meta.url));
const steam=id=>'https://steamcommunity.com/sharedfiles/filedetails/?id='+id;
const plain=(value,limit)=>(value??'').normalize('NFC').replace(/[\p{Cc}\p{Cf}]+/gu,' ').replace(/\s+/g,' ').trim().slice(0,limit).trim();
/** At most this many reports are read, so a mangled tab can't make the job ask Steam without end. */
export const MAX_REPORTS=500;

/** Whether a link is a Google Sheets tab published to the web as CSV, the only place the approved list is read from. */
export function publishedCsv(link){
  const url=URL.canParse(link??'')?new URL(link):null;
  return !!url&&url.protocol==='https:'&&url.hostname==='docs.google.com'&&/^\/spreadsheets\/d\/e\/[A-Za-z0-9_-]{20,200}\/pub$/.test(url.pathname)&&
    url.searchParams.get('output')==='csv'&&!url.username&&!url.port;
}

/** The approved ports in the published tab: each Workshop id once, with the original mod's link and the credit, if any. */
export function readReports(csv){
  const [header=[],...rows]=parseCsv(csv);
  const at=name=>{const i=header.findIndex(cell=>cell.trim()===name);if(i<0)throw Error('The approved ports tab no longer has a "'+name+'" column.');return i;};
  const id=at('Port Workshop ID'),original=at('Original link'),by=at('Ported by');
  const seen=new Set(),reports=[];
  for(const row of rows){
    const port=plain(row[id],20);
    if(!/^\d{4,12}$/.test(port)||seen.has(port))continue;
    seen.add(port);
    reports.push({id:port,original:links(row[original]).filter(link=>link!==steam(port)).slice(0,1),by:plain(row[by],80)});
    if(reports.length>=MAX_REPORTS)break;
  }
  return reports;
}

/** A Steam user's public name, from their profile's XML, or '' when Steam doesn't give one. */
export async function personaName(steamId,fetcher=fetch){
  if(!/^\d{17}$/.test(steamId??''))return '';
  const response=await fetcher('https://steamcommunity.com/profiles/'+steamId+'/?xml=1',{signal:AbortSignal.timeout(15000)});
  if(!response.ok)return '';
  const name=(await response.text()).match(/<steamID><!\[CDATA\[([\s\S]*?)\]\]><\/steamID>/)?.[1];
  return plain(name,80);
}

/**
 * The list entry for one approved port, from Steam: named after the original mod when that is a Workshop item, else after the port, and
 * credited as reported or else to the port's Steam author. Null when Steam has no public Kenshi item with the port's id (taken down or
 * hidden: it leaves the list). Throws when Steam can't be asked, so the caller can keep what it had.
 */
export async function scrape(report,{steam:look=lookUpWorkshop,persona=personaName}={}){
  const item=await look(report.id);
  if(!item.found||!item.kenshi)return null;
  const originalId=report.original[0]?.match(/^https:\/\/steamcommunity\.com\/sharedfiles\/filedetails\/\?id=(\d+)$/)?.[1];
  let name='';
  if(originalId){try{const original=await look(originalId);if(original.found&&original.kenshi)name=original.title;}catch{name='';}}
  let by=report.by;
  if(!by){try{by=await persona(item.creator);}catch{by='';}}
  return {id:report.id,name:plain(name||item.title,160)||'Workshop item '+report.id,status:'Ported',original:report.original,port:[steam(report.id)],by};
}

/** The new list: every report scraped again; one Steam could not be asked about keeps its last entry, if it had one. */
export async function collect(reports,previous,services={}){
  const before=new Map((previous.mods??[]).map(mod=>[mod.id,mod])),mods=[],failed=[];
  for(const report of reports){
    try{const mod=await scrape(report,services);if(mod)mods.push(mod);}
    catch{failed.push(report.id);if(before.has(report.id))mods.push(before.get(report.id));}
  }
  const order=new Intl.Collator('en',{numeric:true,sensitivity:'base'});
  mods.sort((a,b)=>order.compare(a.name,b.name)||(a.id<b.id?-1:a.id>b.id?1:0));
  return {mods,failed};
}

export function update(previous,mods,today){
  return JSON.stringify(mods)===JSON.stringify(previous.mods??[])?previous:{updated:today,mods};
}

if(process.argv[1]===fileURLToPath(import.meta.url)){
  const file=process.argv.find(a=>a.startsWith('--file='))?.slice(7),source=process.env.PORT_REPORTS_CSV||reportsUrl;
  let csv;
  if(file)csv=fs.readFileSync(file,'utf8');
  else{
    if(!publishedCsv(source))throw Error('PORT_REPORTS_CSV must be a Google Sheets tab published to the web as CSV.');
    const response=await fetch(source,{signal:AbortSignal.timeout(30_000)});
    if(!response.ok||!response.headers.get('content-type')?.startsWith('text/csv'))throw Error('The approved ports tab could not be read: HTTP '+response.status+'. Check that it is still published.');
    csv=await response.text();
  }
  const previous=fs.existsSync(dataFile)?JSON.parse(fs.readFileSync(dataFile,'utf8')):{updated:'',mods:[]};
  const {mods,failed}=await collect(readReports(csv),previous);
  const next=update(previous,mods,new Date().toISOString().slice(0,10));
  // One mod per line keeps each change readable in Git history.
  fs.writeFileSync(dataFile,`{\n"updated": ${JSON.stringify(next.updated)},\n"mods": [\n${next.mods.map(m=>JSON.stringify(m)).join(',\n')}\n]\n}\n`);
  console.log(`${next.mods.length} reported ports listed; ${next===previous?'no change':'list updated'}.`);
  if(failed.length){console.error('Steam could not be asked about '+failed.join(', ')+'; their last entries were kept.');process.exitCode=1;}
}
