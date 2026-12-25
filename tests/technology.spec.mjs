import {fields} from '../src/lib/research-page.mjs';
import {at,shown} from './addresses.mjs';
import {expectEditable} from './edit-target.mjs';
import {test,expect} from '@playwright/test';import {readFileSync} from 'node:fs';import {load} from 'cheerio';import {selectedIds,expectedIds} from '../scripts/conversion/batches.mjs';import {snapshot,origin} from '../src/lib/catalog.mjs';
const craft=selectedIds('crafting'),tech=selectedIds('technology'),included=new Set([...craft,...tech]);
// The research page has a technology's levels, and a branch's lists of them, in its tables.
test('Crafting and Technology registered routes, all bookmarks, fixed tables and research aliases agree',async({request})=>{test.setTimeout(180000);test.skip(!included.size);for(const family of ['crafting','technology']){const proof=JSON.parse(readFileSync('conversion/'+family+'/reference.json')),roster=JSON.parse(readFileSync('conversion/'+family+'/roster.json'));for(const id of selectedIds(family)){const a=snapshot.articles.find(a=>a.id===id),r=await request.get(a.path),$=load(shown(a,await r.text()));expect(r.status()).toBe(200);const ids=new Set($('[id]').toArray().map(e=>e.attribs.id));const inTable=new Set(proof.articles[id].headings.filter(([,,text])=>['Details','Results',...fields].includes(text)||/^Tech Level \d+$/.test(text)).map(([,id])=>id));for(const f of proof.articles[id].ids)if(!(at(a).startsWith('/technology#')&&inTable.has(f)))expect(ids.has(f),id+'#'+f).toBe(true);expectEditable($,'src/content/articles/'+roster.home+'/'+a.sourceFile.slice('src/content/wiki/'.length));expect($('[data-sortable]').length).toBe(0);await r.dispose();}}
if(tech.size){const r=await request.get('/category/technology'),$=load(await r.text()),members=snapshot.articles.filter(a=>a.categories.includes('Technology'));expect($('[data-member]').toArray().map(e=>e.attribs['data-member']).sort()).toEqual(members.map(at).sort());for(const a of members)expect($('[data-member="'+at(a)+'"]').attr('href')).toBe((expectedIds.has(a.id)?'':origin)+at(a));await r.dispose();}
const paths=new Set(snapshot.articles.filter(a=>included.has(a.id)).map(a=>a.path));for(const alias of snapshot.redirects.filter(r=>paths.has(r.to))){const r=await request.get(alias.from,{maxRedirects:0});expect(r.status()).toBe(alias.status);expect(r.headers().location.replace(origin,'')).toBe(at(alias.to));await r.dispose();}});
for(const phone of [false,true])for(const theme of ['light','dark'])test.describe((phone?'phone':'desktop')+' research '+theme,()=>{test.use({viewport:phone?{width:390,height:844}:{width:1440,height:900},hasTouch:phone,colorScheme:theme});
test('practical instructions retain local station and material journeys',async({page})=>{test.skip(!craft.size);for(const [from,to]of [['/crafting','/clothing-bench'],['/construction','/building-materials']]){await page.goto(from+'?theme='+theme);await page.locator('main a[href="'+to+'"]').first().click();await expect(page).toHaveURL(new RegExp(to+'$'));}await page.goto('/construction?theme='+theme);if(phone)await page.locator('#toggle-navigation').press('Enter');const link=page.locator('.page-outline a').filter({hasText:'Construction Phase'}).first();await link.press('Enter');await expect(page.locator('#construction-phase')).toBeFocused();if(phone)await expect(page.locator('#toggle-navigation')).toHaveAttribute('aria-expanded','false');expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBe(0);});
test('research facts, versions, late-level outline and unlock lists remain readable',async({page})=>{test.skip(!tech.size);await page.goto('/robotics-tech?theme='+theme);
await expect(page).toHaveURL(new RegExp('/technology\\?theme='+theme+'#robotics$'));
const section=page.locator('[data-merged="robotics-tech"]');await expect(section.getByRole('heading',{name:'Robotics',exact:true})).toBeInViewport();
await expect(section.locator('.research-table')).toContainText('5 Hours');await expect(section).toContainText('unlocks the ability for the player to construct');
await section.locator('.research-table a[href="/technology#steel-bars"]').press('Enter');await expect(page).toHaveURL(/#steel-bars$/);await expect(page.locator('#steel-bars')).toBeInViewport();
expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBe(0);
// Every level of every technology is a row of the first table.
const all=page.locator('#all-research ~ .table-scroll table').first();await expect(all.locator('tbody tr').filter({hasText:'Advanced Battery Capacity'})).toHaveCount(6);
if(tech.has('advanced-battery-capacity-tech')){await page.goto('/advanced-battery-capacity-tech?theme='+theme);await expect(page.locator('.page-outline a[href="#advanced-battery-capacity"]')).toHaveCount(1);const level=page.locator('#advanced-battery-capacity-advanced-battery-capacity-6');await page.goto('/technology?theme='+theme+'#advanced-battery-capacity-advanced-battery-capacity-6');await expect(level).toBeInViewport();if(phone){await page.locator('#toggle-navigation').press('Enter');await page.keyboard.press('Escape');await expect(page.locator('#toggle-navigation')).toBeFocused();}}
if(tech.has('basic-weapon-smithing-tech')){await page.goto('/basic-weapon-smithing-tech?theme='+theme);await expect(page.locator('[data-merged="basic-weapon-smithing-tech"] .research-table li')).toHaveText(['Rusted Junk']);}
if(tech.has('crafting-tech')){await page.goto('/crafting-tech?theme='+theme);await expect(page.locator('[data-merged="crafting-tech"] figure.quote figcaption a').first()).toHaveCSS('display','inline');const region=page.locator('.research-overview').locator('..');await region.scrollIntoViewIfNeeded();await region.focus();await page.keyboard.press('End');expect(await region.evaluate(el=>el.scrollLeft+el.clientWidth>=el.scrollWidth-1)).toBe(true);expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBe(0);}
if(tech.has('hiver-skeleton-legs-tech')) {
  for(const [from,to] of [
    ['/robot-limbs','/technology#crafting'],
    ['/technology','#hiver-skeleton-legs'],
    ['/hiver-skeleton-legs-tech','/skeleton-limb-bench'],
    ['/hiver-skeleton-arms-tech','/technology#hiver-skeleton-legs']
  ]) {
    await page.goto(from+'?theme='+theme);
    await page.locator('main a[href="'+to+'"]').first().click();
    await expect(page).toHaveURL(new RegExp(to+'$'));
  }
}
await page.goto('/tech-tree?theme='+theme);
await expect(page.locator('[data-merged="tech-tree"] .source-qualification')).toContainText('diagram described in this article is missing');
await expect(page.locator('[data-merged="tech-tree"]')).toContainText('Skelliboi');
await expect(page.locator('main')).toContainText('FrankieWuzTaken');
await expect(page.locator('main')).toContainText('Not sure');
});});
