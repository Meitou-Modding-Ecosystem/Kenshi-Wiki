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
 test('every section and setting links to itself',async({page})=>{
  await page.goto('/meitouclient/settings');
  const article=page.locator('.utility-prose'),rows=article.locator('.settings-table tbody tr');
  expect(await article.locator(':is(h2,h3)[id]:not(:has(> a.self-link))').count()).toBe(0);
  expect(await rows.locator('.setting-name > a.self-link').count()).toBe(await rows.count());
  expect(await article.locator('a.self-link').evaluateAll(links=>links.filter(a=>a.closest('[id]').id!==a.hash.slice(1)).length)).toBe(0);
  const setting=page.getByRole('link',{name:'Attackers per target',exact:true});
  await setting.click();await expect(page).toHaveURL(/#advanced-attackers-per-target$/);
  for(const id of ['advanced-attackers-per-target','audio']){
   await page.goto('/meitouclient');await page.goto('/meitouclient/settings#'+id);
   const target=page.locator('#'+id);await expect(target).toBeInViewport();
   // Nothing that stays at the top of the screen covers it.
   await expect.poll(()=>target.evaluate(el=>{const {left,top}=el.getBoundingClientRect(),hit=document.elementFromPoint(left+12,top+6);return el.contains(hit);})).toBe(true);
  }
 });
 test('a link to a setting the filter hides shows it',async({page})=>{
  await page.goto('/meitouclient/settings');
  const search=page.getByLabel('Find a setting'),target=page.locator('#audio');
  await search.fill('attack move');await expect(target).toBeHidden();
  await page.evaluate(()=>{location.hash='audio';});
  await expect(target).toBeInViewport();await expect(search).toHaveValue('');
 });
});
