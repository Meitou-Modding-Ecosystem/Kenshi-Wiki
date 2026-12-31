import {test,expect} from '@playwright/test';
import ports from '../src/data/meitou-ports.json' with {type:'json'};
for(const [device,viewport] of [['desktop',{width:1280,height:900}],['phone',{width:390,height:844}]])test.describe(device+' Meitou landing page',()=>{
 test.use({viewport});
 test('ported mods can be searched and the page leads to every Meitou guide',async({page})=>{
  await page.goto('/meitou');await expect(page.locator('h1')).toHaveText('Play Kenshi with Meitou: multiplayer, Mac and Linux');
  const rows=page.locator('.meitou-ports tbody tr'),search=page.getByLabel('Find a mod');
  await expect(rows).toHaveCount(ports.mods.length);
  await search.fill(ports.mods[0].name);await expect(rows.first()).toBeVisible();expect(await rows.filter({visible:true}).count()).toBeLessThan(ports.mods.length);
  await search.fill('no such mod zzz');await expect(rows.filter({visible:true})).toHaveCount(0);await expect(page.locator('.ports-filter output')).toContainText('No match');
  await search.fill('');await expect(rows.filter({visible:true})).toHaveCount(ports.mods.length);
  for(const path of ['/meitouclient','/meitouclient/multiplayer','/meitouclient/obsolete-mods','/modding/meitou'])await expect(page.locator(`.utility-article a[href="${path}"]`).first()).toBeAttached();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
 });
});
