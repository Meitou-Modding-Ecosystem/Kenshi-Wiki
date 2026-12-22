import {test,expect} from '@playwright/test';
for(const [device,viewport] of [['desktop',{width:1280,height:900}],['phone',{width:390,height:844}]])test.describe(device+' Meitou reference tables',()=>{
 test.use({viewport});
 const pages=[
  ['/meitouclient/settings','Find a setting','attack move','Attack move',/^\d+ of \d+ settings$/],
  ['/meitouclient/ai-goals','Find a goal or change','relax','Squads relax with their leader',/^\d+ of \d+ goals and changes$/]
 ];
 for(const [path,label,words,name,count] of pages)test(path+' can be searched and fits the screen',async({page})=>{
  await page.goto(path);
  const rows=page.locator('.settings-table tbody tr'),search=page.getByLabel(label),found=rows.filter({visible:true}),all=await rows.count();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  await search.fill(words);await expect(found.first()).toBeVisible();expect(await found.count()).toBeLessThan(all);
  await expect(found.locator('.setting-name',{hasText:name}).first()).toBeVisible();await expect(page.locator('.settings-filter output')).toHaveText(count);
  await search.fill('no such row zzz');await expect(found).toHaveCount(0);await expect(page.locator('.settings-filter output')).toContainText('match');
  await search.fill('');await expect(found).toHaveCount(all);
 });
});
