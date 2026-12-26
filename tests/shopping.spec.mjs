import {expect,test} from '@playwright/test';
const noOverflow=async page=>expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(0);

test('a town page opens on the default state and shows later ones only after the spoiler warning',async({page})=>{
  await page.goto('/stack/shopping');
  const state=page.getByLabel('Town state'),warning=page.locator('.spoiler-warning');
  await expect(state.locator('option')).toHaveText(['Default State','Later states (spoilers)…']);
  await expect(page.getByRole('heading',{name:'General Storage'})).toBeVisible();await expect(page.locator('.state-note:visible')).toHaveCount(1);await expect(page.getByText('High Inquisitor Seta').first()).toBeHidden();
  await noOverflow(page);
  await state.selectOption('ask');await expect(warning).toBeVisible();
  await page.getByRole('button',{name:'Keep them hidden'}).click();await expect(warning).toBeHidden();await expect(state).toHaveValue('0');
  await state.selectOption('ask');await page.getByRole('button',{name:'Show later states'}).click();
  await expect(state.locator('option')).toHaveText(['Default State','Held by the Shek Kingdom',"Held by Kral's Chosen",'Destroyed']);
  await state.selectOption({label:'Held by the Shek Kingdom'});
  await expect(page).toHaveURL(/#held-by-the-shek-kingdom$/);await expect(page.getByRole('heading',{name:'General Storage'})).toBeHidden();
  await expect(page.getByRole('heading',{name:'Travel Gear'})).toBeVisible();await expect(page.getByText('High Inquisitor Seta is dead or captured').first()).toBeVisible();
  await state.selectOption({label:'Destroyed'});await expect(page.getByText('No shops are left.')).toBeVisible();await expect(page.locator('.town-shops')).toBeHidden();
  await page.goto('/heft/shopping');await expect(page.getByLabel('Town state').locator('option').nth(1)).not.toHaveAttribute('value','ask');
});
test('an address reaches a shop, and one in a later state asks first',async({page})=>{
  await page.goto('/stack/shopping#armour-shop');await expect(page.locator('#armour-shop')).toBeInViewport();
  await page.goto('/admag/shopping');await page.goto('/stack/shopping#held-by-the-shek-kingdom-travel-gear');
  await expect(page.locator('.spoiler-warning')).toBeVisible();await expect(page.locator('#held-by-the-shek-kingdom-travel-gear')).toBeHidden();
  await page.getByRole('button',{name:'Show later states'}).click();
  await expect(page.getByLabel('Town state')).toHaveValue('1');await expect(page.locator('#held-by-the-shek-kingdom-travel-gear')).toBeInViewport();
});
test('the search finds an item in every shop of the town, folded stock included',async({page})=>{
  await page.goto('/stack/shopping');
  const search=page.getByLabel('Find an item in this town');await search.fill('LEATHER');
  await expect(page.locator('.goods-filter output')).toHaveText(/^\d+ found in \d+ shops$/);
  for(const name of await page.locator('.goods li:visible .good-name').allTextContents())expect(name.toLowerCase()).toContain('leather');
  await search.fill('no such thing');await expect(page.locator('.goods-filter output')).toHaveText('No shop here sells that.');await expect(page.locator('.town-shop:visible')).toHaveCount(0);
  await search.fill('');await expect(page.locator('#general-storage')).toBeVisible();await expect(page.locator('.town-shop details[open]')).toHaveCount(0);
});
test('the table narrows to towns with what the reader needs and leads to the shop',async({page})=>{
  await page.goto('/shopping');const rows=page.locator('.town-needs tbody tr:visible'),all=await rows.count();expect(all).toBeGreaterThan(50);
  await noOverflow(page);
  await page.getByRole('button',{name:'Robotics'}).click();
  await expect(page.locator('.needs-filter output')).toHaveText(new RegExp('^\\d+ of '+all+' towns$'));expect(await rows.count()).toBeLessThan(all);
  for(const row of await rows.all())await expect(row.locator('td').nth(6).locator('a')).toHaveCount(1);
  const link=page.getByRole('row',{name:/^Heft/}).locator('td').nth(6).locator('a'),shop=await link.getAttribute('title');
  await link.click();await expect(page).toHaveURL(/\/heft\/shopping#/);await expect(page.getByRole('heading',{name:shop,exact:true})).toBeInViewport();
});
test('town and shop articles lead to the shopping pages, translated ones too',async({page})=>{
  await page.goto('/stack');await page.getByRole('link',{name:'Shopping in Stack'}).click();await expect(page).toHaveURL(/\/stack\/shopping$/);
  await page.goto('/ru/stack/shopping');await expect(page.getByRole('heading',{level:1})).toContainText('Покупки');
  await expect(page.locator('#town-state option')).toHaveText(['Исходное состояние','Поздние состояния (спойлеры)…']);
  await page.locator('#goods-search').fill('xyzzy');await expect(page.locator('.goods-filter output')).toHaveText('Здесь этого нигде не продают.');
});
