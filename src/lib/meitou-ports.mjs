import {load} from 'cheerio';
import {sheetUrl} from '../../scripts/meitou/ports.mjs';
const host=url=>({'steamcommunity.com':'Steam Workshop','www.nexusmods.com':'Nexus Mods','github.com':'GitHub'})[new URL(url).hostname];
const count=(n,one,many)=>n+' '+(n===1?one:many);

/**
 * The community sheet's list with the approved port reports added (docs/mod-requests.md "Port reports"). A report whose port or original
 * the sheet already lists completes that row: Ported, with the port's link, and its credit where the sheet has none. The rest are added.
 */
export function mergePorts(sheet,reported){
  const mods=sheet.mods.map(mod=>({...mod}));
  for(const report of reported.mods){
    const same=mods.find(mod=>report.port.some(url=>mod.port.includes(url))||report.original.some(url=>mod.original.includes(url)));
    if(!same){mods.push({name:report.name,status:'Ported',original:report.original,port:report.port,by:report.by,note:false});continue;}
    same.status='Ported';same.port=[...new Set([...same.port,...report.port])];same.by||=report.by;
  }
  const order=new Intl.Collator('en',{numeric:true,sensitivity:'base'});
  mods.sort((a,b)=>order.compare(a.name,b.name)||(a.name<b.name?-1:a.name>b.name?1:0));
  return {updated:[sheet.updated,reported.updated].filter(Boolean).sort().at(-1),mods};
}

// Returns the searchable list placed at <div data-meitou-ports></div>.
export function portsHtml({updated,mods}){
  const $=load('<div class="meitou-ports"></div>',{},false),box=$('.meitou-ports');
  const ported=mods.filter(m=>m.status==='Ported').length;
  const date=new Date(updated+'T00:00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'});
  box.append($('<p>').text(`${count(ported,'mod has','mods have')} been ported and ${count(mods.length-ported,'mod is','mods are')} built into MeitouClient. The list last changed on ${date}.`));
  box.append('<form class="ports-filter" role="search" hidden><label for="ports-search">Find a mod</label><input type="search" id="ports-search" autocomplete="off"/><output for="ports-search"></output></form>');
  const table=$('<table><thead><tr><th scope="col">RE_Kenshi mod</th><th scope="col">Status</th><th scope="col">Meitou version</th><th scope="col">Ported by</th></tr></thead><tbody></tbody></table>');
  const anchors=(cell,urls,label)=>urls.forEach((url,i)=>{if(i)cell.append(', ');cell.append($('<a>').attr('href',url).text(label(url,i)));});
  for(const mod of mods){
    const row=$('<tr>'),name=$('<th scope="row" translate="no">'),port=$('<td>');
    if(mod.original.length){name.append($('<a>').attr('href',mod.original[0]).text(mod.name));if(mod.original.length>1){name.append(' (');anchors(name,mod.original.slice(1),(_,i)=>'link '+(i+2));name.append(')');}}
    else name.text(mod.name);
    if(mod.status==='Built in')port.text('Not needed');
    else if(mod.port.length)anchors(port,mod.port,(url,i)=>host(url)+(mod.port.length>1?' '+(i+1):''));
    else port.text('No link in the sheet');
    if(mod.note)port.append($('<span class="ports-note">').append($('<a>').attr('href',sheetUrl).text('See sheet note')));
    row.append(name,$('<td>').text(mod.status),port,$('<td translate="no">').text(mod.by||'—'));table.find('tbody').append(row);
  }
  box.append($('<div class="table-scroll ports-table" role="region" tabindex="0" aria-label="Ported and built-in RE_Kenshi mods table"></div>').append(table));
  return $.html();
}
