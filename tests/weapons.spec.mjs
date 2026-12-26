// The Weapons page in a browser: its menus, its cards and the articles folded into it (docs/weapons.md).
import {expect,test} from '@playwright/test';
const row=(page,name)=>page.locator('.weapon-grid tr[data-weapon]').filter({has:page.getByRole('link',{name,exact:true})});
const card=(page,name)=>page.locator('.weapon-cards li:visible').filter({has:page.getByRole('link',{name,exact:true})});

test('the table changes with the stat and the maker',async({page})=>{
  await page.goto('/weapons');
  await expect(page.locator('.weapon-grid tr[data-weapon]')).toHaveCount(34);
  const katana=row(page,'Katana'),plank=row(page,'Plank');
  await expect(katana.locator('td').nth(8)).toHaveText('1.15');await expect(plank.locator('td').nth(8)).toHaveText('0.921.20');
  await page.locator('select[name=stat]').selectOption({label:'Value'});
  await expect(katana.locator('td').nth(8)).toHaveText('21,000');await expect(page.getByText('The stronger the shading, the higher the number.')).toBeVisible();
  await page.locator('select[name=made]').selectOption('own');
  await expect(katana.locator('td').last()).toHaveText('–');await expect(page.locator('.weapon-grid').first().getByText('Your own smiths')).toBeVisible();
  await expect(page.locator('.weapon-grid').first().getByText('Edgewalkers')).toBeHidden();
});
test('one quality shows cards, sorted across the classes',async({page})=>{
  await page.goto('/weapons');
  await page.getByRole('button',{name:'One quality, all stats'}).click();
  await expect(page.locator('#katanas ~ .weapon-scroll')).toBeHidden();await expect(card(page,'Katana').locator('dd').first()).toHaveText('1.15');
  await page.locator('select[name=quality]').selectOption({label:'Meitou'});await expect(card(page,'Katana').locator('dd').first()).toHaveText('2.20');
  await page.locator('select[name=sort]').selectOption({label:'Blunt damage'});
  await expect(page.locator('.weapon-cards li:visible .weapon-name').first()).toHaveText('Fragment Axe');
  await page.locator('select[name=made]').selectOption('own');await expect(page.getByText('Your own smiths cannot make this quality.')).toBeVisible();
  await page.locator('select[name=quality]').selectOption({label:'Mk I'});await expect(page.getByText('Your own smiths cannot make this quality.')).toBeHidden();
  await page.locator('select[name=sort]').selectOption('class');await expect(page.locator('[data-merged=katanas] .weapon-cards li:visible')).toHaveCount(6);
});
test('old addresses lead to the class, and an address inside a folded article opens it',async({page})=>{
  await page.goto('/heavy-weapons');await expect(page).toHaveURL(/\/weapons#heavy-weapons$/);
  await expect(page.getByRole('heading',{name:'Heavy Weapons',exact:true})).toBeInViewport();
  await expect(page.locator('[data-merged=katanas] .weapon-about')).not.toHaveAttribute('open');
  await page.goto('/weapons#katanas-footnotes');await expect(page.locator('#katanas-footnotes')).toBeInViewport();
  await page.goto('/weapons/damage');await expect(page.locator('[data-merged="weapons/damage"] .item-comparison').first()).toBeVisible();
});
test('without scripts the page still has its numbers',async({browser})=>{
  const context=await browser.newContext({javaScriptEnabled:false}),page=await context.newPage();await page.goto('/weapons');
  await expect(row(page,'Katana').locator('td').nth(8)).toHaveText('1.15');await expect(page.locator('.weapon-tools')).toBeHidden();await context.close();
});
for(const theme of ['light','dark'])test('the page fits a phone, '+theme,async({browser})=>{
  const context=await browser.newContext({viewport:{width:390,height:844},colorScheme:theme}),page=await context.newPage();await page.goto('/weapons');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBe(0);
  await page.getByRole('button',{name:'One quality, all stats'}).click();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBe(0);await context.close();
});
