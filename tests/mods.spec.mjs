import {test,expect} from '@playwright/test';
import uwe from '../src/data/mods/uwe.json' with {type:'json'};
const workshop='https://steamcommunity.com/sharedfiles/filedetails/?id=2142406806';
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
  await table.getByRole('searchbox').fill(uwe.tables.weapons[0][1]);
  await expect(rows.first()).toContainText(uwe.tables.weapons[0][1]);
  await table.getByRole('searchbox').fill('');
  await table.getByLabel('New or changed').selectOption('changed');
  for(const kind of await rows.evaluateAll(r=>r.map(row=>row.dataset.kind)))expect(kind).toBe('changed');
  await table.getByRole('searchbox').fill('');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth)).toBeLessThanOrEqual(0);expect(errors).toEqual([]);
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
  await expect(page.locator('#fcs-view')).toContainText('New in UWE');
  await page.goto('/fcs-viewer');await expect(page.locator('.fcs-mod')).toHaveCount(0);
  expect(errors).toEqual([]);
 });
});
