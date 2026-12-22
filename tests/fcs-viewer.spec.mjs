import {test,expect} from '@playwright/test';
import data from '../src/data/fcs.json' with {type:'json'};
for(const [device,viewport] of [['desktop',{width:1280,height:900}],['phone',{width:390,height:844}]])test.describe(device+' data viewer',()=>{
 test.use({viewport});
 test('types, search, entries and their links work and can be stepped back through',async({page})=>{
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('/fcs-viewer');await expect(page.locator('h1')).toHaveText('FCS data viewer');
  await page.locator('#fcs-types').getByRole('link',{name:/^Animals/}).click();
  await expect(page).toHaveURL(/type=AnimalCharacter$/);await expect(page.locator('#fcs-view .fcs-tile')).toHaveCount(data.counts.AnimalCharacter);
  await page.getByLabel('Find an entry').fill('beak thing');await expect(page.locator('#fcs-status')).toContainText('“beak thing”');
  await page.locator('#fcs-view .fcs-tile').first().click();
  const heading=page.locator('#fcs-view h2');await expect(heading).toHaveText('Beak Thing');await expect(heading).toBeFocused();
  await expect(page.locator('.fcs-pictures img').first()).toHaveJSProperty('complete',true);
  expect(await page.locator('.fcs-pictures img').first().evaluate(img=>img.naturalWidth)).toBeGreaterThan(100);
  await expect(page.locator('.fcs-article a')).toHaveAttribute('href','/beak-thing');
  await expect(page.locator('.fcs-values')).toContainText('faction');
  await page.locator('.fcs-links').filter({has:page.locator('summary',{hasText:/^race /})}).getByRole('link').first().click();
  await expect(page.locator('#fcs-view .fcs-crumbs')).toContainText('Races');await expect(page).toHaveTitle(/^Beak Thing · FCS data viewer/);
  await page.goBack();await expect(page.locator('#fcs-view .fcs-crumbs')).toContainText('Animals');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth)).toBeLessThanOrEqual(0);expect(errors).toEqual([]);
 });
 test('races are listed as peoples and kinds of animal, and heads as heads',async({page})=>{
  await page.goto('/fcs-viewer?type=Race');
  const part=title=>page.locator('.fcs-section',{has:page.getByRole('heading',{name:title})}).locator('.fcs-tile');
  await expect(part(/^Peoples/)).toHaveCount(data.counts.Race-data.animalRaces);await expect(part(/^Kinds of animal/)).toHaveCount(data.animalRaces);
  await expect(part(/^Peoples/).filter({hasText:'Greenlander'})).toHaveCount(1);await expect(part(/^Kinds of animal/).filter({hasText:'Beak Thing'})).toHaveCount(1);
  await page.goto('/fcs-viewer?type=Head');await page.locator('#fcs-view .fcs-tile',{hasText:'BonePeopleMale00'}).click();
  await expect(page.locator('.fcs-pictures figcaption').first()).toHaveText('Head of a Shek');
 });
 test('an address that names nothing says so',async({page})=>{
  await page.goto('/fcs-viewer?id=no-such-entry');await expect(page.locator('#fcs-status')).toContainText('no-such-entry');
  await page.goto('/fcs-viewer?q=zzzz');await expect(page.locator('#fcs-status')).toContainText('No entry has');
 });
});
