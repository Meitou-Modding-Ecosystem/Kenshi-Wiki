import {test,expect} from '@playwright/test';
import {mods} from '../src/lib/fcs-mods.mjs';
import uwe from '../src/data/mods/uwe.json' with {type:'json'};
const workshop='https://steamcommunity.com/sharedfiles/filedetails/?id=2142406806';
// A published build serves the mod pages from the mods site's own package (docs/mods-site.md); a local build is one site.
if(process.env.WIKI_MODS_PREVIEW_URL)test.use({baseURL:process.env.WIKI_MODS_PREVIEW_URL});
for(const [device,viewport] of [['desktop',{width:1280,height:900}],['phone',{width:390,height:844}]])test.describe(device+' mod pages',()=>{
 test.use({viewport});
 test('the UWE page says it is a mod, links to the Workshop, and its headings and tables work',async({page})=>{
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('/mods/universal-wasteland-expansion#weapons');
  await expect(page.locator('.mod-banner .mod-tag')).toHaveText('Mod');
  await expect(page.locator('.mod-banner a.mod-get')).toHaveAttribute('href',workshop);
  await expect(page.locator('#weapons')).toBeInViewport();
  for(const id of ['overview','settlements','factions','characters','races','items','weapons','armour','buildings','research','merged-mods'])await expect(page.locator('#'+id)).toHaveCount(1);
  const table=page.locator('.mod-table[data-mod-list=weapons]'),rows=table.locator('tbody tr:visible');
  await expect(rows).toHaveCount(15);
  const people=page.locator('.mod-table[data-mod-list=characters]');await people.getByRole('searchbox').fill('Desolate Plunderer King');
  await expect(people.locator('tbody tr:visible').first().locator('td').nth(2)).toContainText('Fort Desolation');
  await table.getByRole('searchbox').fill(uwe.tables.weapons[0][1]);
  await expect(rows.first()).toContainText(uwe.tables.weapons[0][1]);
  await table.getByRole('searchbox').fill('');
  await table.getByLabel('New or changed').selectOption('changed');
  for(const kind of await rows.evaluateAll(r=>r.map(row=>row.dataset.kind)))expect(kind).toBe('changed');
  await table.getByRole('searchbox').fill('');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth)).toBeLessThanOrEqual(0);expect(errors).toEqual([]);
 });
 test('every data mod page shows only the tables it has, and its viewer entries open with their pictures',async({page})=>{
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  // Every data mod, so a mod added with Add-WikiMod is checked with no test of its own.
  for(const {page:path,id,workshop:workshopId} of mods){
   const data=(await import('../src/data/mods/'+id+'.json',{with:{type:'json'}})).default;
   await page.goto(path);
   await expect(page.locator('.mod-banner a.mod-get')).toHaveAttribute('href','https://steamcommunity.com/sharedfiles/filedetails/?id='+workshopId);
   for(const [name,rows] of Object.entries(data.tables))if(!rows.length)await expect(page.locator('.mod-table[data-mod-list='+name+']')).toHaveCount(0);
   const people=page.locator('.mod-table[data-mod-list=characters]');
   await expect(people.locator('tbody tr')).toHaveCount(data.tables.characters.length);
   const drawn=data.tables.characters.find(row=>row[4].length>1);
   if(drawn){
    await page.goto('/fcs-viewer?mod='+id+'&id='+encodeURIComponent(drawn[0]));
    await expect(page.locator('#found-at')).toHaveText('Found at');
    await expect(page.locator('.fcs-found li').first()).toContainText(drawn[4][0][1]);
   }else{
    // A mod with no characters found in towns, such as one of furniture or buildings: its first listed entry with a picture opens with it.
    const pictures=(await import('../src/data/mods/'+id+'.pictures.json',{with:{type:'json'}})).default;
    const first=Object.values(data.tables).flat().find(row=>row[0] in pictures);
    await page.goto('/fcs-viewer?mod='+id+'&id='+encodeURIComponent(first[0]));
    const picture=page.locator('.fcs-pictures img').first();await expect.poll(()=>picture.evaluate(img=>img.naturalWidth)).toBeGreaterThan(0);
   }
  }
  expect(errors).toEqual([]);
 });
 test('the Faction Upgrades page has a linkable section for each faction with its entries',async({page})=>{
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const fu=(await import('../src/data/mods/fu.json',{with:{type:'json'}})).default;
  await page.goto('/mods/faction-upgrades#reavers');
  await expect(page.locator('.mod-banner a.mod-get')).toHaveAttribute('href','https://steamcommunity.com/sharedfiles/filedetails/?id=3573413089');
  await expect(page.locator('#reavers')).toBeInViewport();
  await expect(page.locator('.mod-table[data-mod-list]').filter({has:page.locator('tbody')})).toHaveCount(46+Object.values(fu.tables).filter(rows=>rows.length).length);
  const reavers=page.locator('.mod-table[data-mod-list="FU (Reavers) ENG"]');
  await expect(reavers.locator('tbody tr')).toHaveCount(fu.parts['FU (Reavers) ENG'].length);
  await expect(page.locator('#cannibal-hunters')).toHaveCount(1);
  expect(errors).toEqual([]);
 });
 test('KUO names the squads of the mods under it, and the code mods have pages without viewer data',async({page})=>{
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const index=(await import('../public/fcs-viewer/mods/kuo/index.json',{with:{type:'json'}})).default;
  const characters=(await import('../public/fcs-viewer/mods/kuo/Character.json',{with:{type:'json'}})).default;
  const [id,entry]=Object.entries(characters).find(([,e])=>(e.found??[]).some(([,squad])=>index.names?.[squad]));
  const squad=entry.found.find(([,s])=>index.names?.[s])[1];
  await page.goto('/fcs-viewer?mod=kuo&id='+encodeURIComponent(id));
  await expect(page.locator('.fcs-found')).toContainText(index.names[squad]);
  await expect(page.locator('.fcs-found a',{hasText:index.names[squad]})).toHaveCount(0);
  for(const [path,workshopId] of [['/mods/supply-lines','3853017634'],['/mods/dustlife','3861739608'],['/mods/leaf','3846717847']]){
   await page.goto(path);
   await expect(page.locator('.mod-banner a.mod-get')).toHaveAttribute('href','https://steamcommunity.com/sharedfiles/filedetails/?id='+workshopId);
   await expect(page.locator('#what-it-does')).toHaveCount(1);
  }
  expect(errors).toEqual([]);
 });
 test('a mod entry showing a base game picture opens, and a type the mod lacks lists nothing',async({page})=>{
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const index=(await import('../public/fcs-viewer/mods/uwe/index.json',{with:{type:'json'}})).default,own=new Set(index.records.map(r=>r[0]));
  const squads=(await import('../public/fcs-viewer/mods/uwe/SquadTemplate.json',{with:{type:'json'}})).default;
  const [id,entry]=Object.entries(squads).find(([,e])=>e.borrowed&&!own.has(e.borrowed[1]));
  await page.goto('/fcs-viewer?mod=uwe&id='+encodeURIComponent(id));
  await expect(page.locator('#picture')).toHaveCount(1);
  await expect(page.locator('#fcs-view figcaption a')).toHaveAttribute('href',new RegExp('id='+encodeURIComponent(entry.borrowed[1]).replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'$'));
  await page.goto('/fcs-viewer?mod=uwe');
  // The mod's digest sits under its name, above its types.
  await expect(page.locator('#fcs-view > h2 + .fcs-digest + .fcs-group')).toHaveCount(1);
  await expect(page.locator('#fcs-view .fcs-digest p').first()).toContainText('Universal Wasteland Expansion is a total overhaul');
  const groups=page.locator('#fcs-view .fcs-group');await expect(groups.first().locator('h3')).toHaveText('People and animals');
  for(const group of await groups.all()){
   await expect(group.locator('h3')).toHaveAttribute('id',/^group-/);
   const names=await group.locator('.fcs-name').allTextContents();expect(names).toEqual([...names].sort((a,b)=>a.localeCompare(b,'en')));
  }
  await page.goto('/fcs-viewer?mod=genesis&type=AmbientSound');
  await expect(page.locator('#fcs-status')).toHaveText('No entries of this type in Kenshi Genesis.');
  await expect(page.locator('#fcs-view .fcs-tile, #fcs-view li')).toHaveCount(0);
  expect(errors).toEqual([]);
 });
 test('an entry other mods have too links their copies and the mod that made it',async({page})=>{
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const axe='56132-ArkWeaponPack-CORE.mod';
  await page.goto('/fcs-viewer?mod=fu&id='+encodeURIComponent(axe));
  await expect(page.locator('#in-other-mods')).toHaveCount(1);
  await expect(page.locator('.fcs-also a',{hasText:'Universal Wasteland Expansion'})).toHaveAttribute('href','/fcs-viewer?mod=uwe&id='+encodeURIComponent(axe));
  await expect(page.locator('.fcs-also li').first()).toContainText('differs in');
  const also=(await import('../public/fcs-viewer/mods/kuo/also.json',{with:{type:'json'}})).default;
  const id=Object.keys(also).find(key=>key.endsWith('-Universal Wasteland Expansion.mod'));
  await page.goto('/fcs-viewer?mod=kuo&id='+encodeURIComponent(id));
  await expect(page.locator('#in-other-mods + p')).toContainText('First made in Universal Wasteland Expansion');
  await page.goto('/fcs-viewer?mod=fu&id='+encodeURIComponent('98806-Tanegashima_Gun.mod'));
  await expect(page.locator('h3').first()).toBeVisible();
  await expect(page.locator('#in-other-mods')).toHaveCount(0);
  expect(errors).toEqual([]);
 });
 test('the list of mods links every mod page and its entries, with linkable headings',async({page})=>{
  const {mods,codeMods}=await import('../src/lib/fcs-mods.mjs');
  await page.goto('/mod-list#code-mods');
  await expect(page.locator('#code-mods')).toBeInViewport();
  await expect(page.locator('#data-mods')).toHaveCount(1);
  for(const mod of [...mods,...codeMods])await expect(page.locator('.mod-index a[href="'+mod.page+'"]')).toHaveCount(1);
  for(const mod of mods)await expect(page.locator('.mod-index a[href="/fcs-viewer?mod='+mod.id+'"]')).toHaveCount(1);
  await expect(page.locator('main a[href="/contact/mod-request"]')).toHaveCount(1);
 });
 test('the Genesis page lists all of its entries, with credits, and they open in the viewer',async({page})=>{
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const genesis=(await import('../src/data/mods/genesis.json',{with:{type:'json'}})).default;
  await page.goto('/mods/kenshi-genesis#credits');
  await expect(page.locator('#credits')).toBeInViewport();
  await expect(page.locator('main')).toContainText('Atlas');
  for(const [name,rows] of Object.entries(genesis.tables))if(rows.length){await expect(page.locator('.mod-table[data-mod-list='+name+'] tbody tr')).toHaveCount(rows.length);}
  const index=(await import('../public/fcs-viewer/mods/genesis/index.json',{with:{type:'json'}})).default;
  expect(index.records.length).toBeGreaterThan(18000);
  expect(genesis.tables.buildings.length).toBeGreaterThan(12);
  // The first character the page lists that lives in a town (many arrive with world events instead).
  const character=genesis.tables.characters.find(row=>Array.isArray(row[4][0]));
  await page.goto('/fcs-viewer?mod=genesis&id='+encodeURIComponent(character[0]));
  await expect(page.locator('#fcs-view h2')).toContainText(character[1]);
  await expect(page.locator('#found-at')).toHaveText('Found at');
  expect(errors).toEqual([]);
 });
 test('the data viewer shows a changed record beside the base game and a new one as the mod\'s',async({page})=>{
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('/fcs-viewer?mod=uwe&id=1408-gamedata.base');
  await expect(page.locator('.fcs-mod a.fcs-mod-get')).toHaveAttribute('href',workshop);
  await expect(page.locator('#fcs-view h3',{hasText:'Changed by UWE'})).toHaveAttribute('id','changed-by-uwe');
  await expect(page.locator('.fcs-changes')).toContainText('bounty amount');
  const added=uwe.tables.weapons.find(row=>!row[2]);
  await page.goto('/fcs-viewer?mod=uwe&id='+encodeURIComponent(added[0]));
  await expect(page.locator('#fcs-view h2')).toContainText(added[1]);
  await expect(page.locator('#fcs-view')).toContainText(added[0].endsWith('-Universal Wasteland Expansion.mod')?'New in UWE':'Carried by UWE from another mod');
  // A copy Faction Upgrades carries of another mod's entry says so, and its own entries are new in it.
  await page.goto('/fcs-viewer?mod=fu&id='+encodeURIComponent('1535120-Animal Backpacks.mod'));
  await expect(page.locator('#fcs-view .fcs-facts').first()).toContainText('from Animal Backpacks.mod · Carried by FU from another mod');
  const king=Object.values(uwe.tables.characters).find(row=>row[1]==='Desolate Plunderer King');
  await page.goto('/fcs-viewer?mod=uwe&id='+encodeURIComponent(king[0]));
  const art=page.locator('.fcs-pictures img').first();await expect.poll(()=>art.evaluate(img=>img.naturalWidth)).toBeGreaterThan(100);
  const found=page.locator('#found-at');await expect(found).toHaveText('Found at');
  // The map starts small and its button draws it large and small again.
  const map=page.locator('.fcs-found ~ .world-map, #fcs-view .world-map').first(),size=map.locator('.world-map-size'),width=()=>map.locator('.world-map-frame').first().evaluate(e=>e.getBoundingClientRect().width);
  const small=await width();expect(small).toBeLessThanOrEqual(300);
  await size.click();await expect(size).toHaveAttribute('aria-expanded','true');await expect(size).toHaveText('Smaller map');expect(await width()).toBeGreaterThan(small);
  await size.click();await expect(size).toHaveText('Larger map');expect(await width()).toBeCloseTo(small,0);
  await expect(page.locator('.fcs-found li').first()).toContainText(/Fort Desolation \(\d+(\.\d)? km [a-z-]+ of .+\), with Desolate Plunderer HQ/);
  await page.locator('.fcs-found a',{hasText:'Fort Desolation'}).click();
  await expect(page.locator('#where-it-is')).toHaveText('Where it is');await expect(page.locator('#fcs-view')).toContainText(/km [a-z-]+ of /);
  await page.goto('/fcs-viewer');await expect(page.locator('.fcs-mod')).toHaveCount(0);
  expect(errors).toEqual([]);
 });
 test('a mod entry shown with a base game picture opens, and a base game entry asked for under a mod opens as the base game\'s',async({page})=>{
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('/fcs-viewer?mod=uwe&id='+encodeURIComponent('5036670-Universal Wasteland Expansion.mod'));
  await expect(page.locator('.fcs-pictures figcaption')).toContainText('No art of its own');
  await page.goto('/fcs-viewer?mod=uwe&id='+encodeURIComponent('1533662-rebirth.mod'));
  await expect(page).toHaveURL(/\/fcs-viewer\?id=1533662-rebirth\.mod$/);
  await expect(page.locator('#fcs-status')).not.toContainText('no entry');
  await page.goto('/fcs-viewer?mod=genesis&type=Camera');
  await expect(page.locator('#fcs-status')).toHaveText('No entries of this type in Kenshi Genesis.');
  await expect(page.locator('#fcs-view .fcs-tile')).toHaveCount(0);
  expect(errors).toEqual([]);
 });
});