import {at} from './addresses.mjs';
import {test,expect} from '@playwright/test';
import {snapshot, origin} from '../src/lib/catalog.mjs';
import {includedIds, geographyIds, checkpoint, roster} from '../scripts/geography/batches.mjs';
import {load} from 'cheerio';

test('geography aliases and public paths resolve on the static server',async({request})=>{
  const accepted = new Set(['catun',...includedIds]);
  const paths = new Set(snapshot.articles.filter(a=>accepted.has(a.id)).map(a=>a.path));
  const rules=snapshot.redirects.filter(r=>paths.has(r.to));
  for(const rule of rules){
    const res=await request.get(rule.from,{maxRedirects:0});
    expect(res.status(),rule.from).toBe(rule.status);
    expect(res.headers().location.replace(origin,'')).toBe(at(rule.to));
  }
  if(checkpoint.included===roster.batches.length) {
    expect(geographyIds.size).toBe(382);
    expect(rules).toHaveLength(42);
    for(const [route,count] of [['zones',72],['spawning-locations',18]]) {
      const $=load(await(await request.get('/category/'+route)).text());
      const links=$('[data-member]').toArray();
      expect(links).toHaveLength(count);
      expect(links.every(a=>a.attribs.href===a.attribs['data-member'])).toBe(true);
    }
    const $=load(await(await request.get('/blood-bandit-camp')).text());
    expect($('.end-categories a')).toHaveLength(0);
  }
});

for(const phone of [false,true]) test('Catun journey and original geography bookmarks '+(phone?'on phone':'on desktop'),async({page})=>{
  test.skip(!includedIds.has('catun/fishmen'));
  await page.setViewportSize(phone?{width:390,height:844}:{width:1440,height:900});
  await page.goto('/category/locations');
  await page.locator('[data-member="/catun#fishmen"]').focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/catun#fishmen$/);
  const fishmen=page.locator('[data-merged="catun/fishmen"]');
  await expect(fishmen.getByRole('heading',{name:'Fishmen',exact:true})).toBeInViewport();
  await expect(fishmen.locator('.factbox')).toContainText('1533709-__world reactions Slavers.mod');
  await expect(fishmen).toContainText('Every building is destroyed');
  // Its former address still opens the section.
  await page.goto('/catun/fishmen');
  await expect(page).toHaveURL(/\/catun#fishmen$/);
  await page.locator('.lead-text a[href="/bonefields"]').first().click();
  await expect(page.locator('.opening-copy .quote figcaption')).toContainText('Skeleton');
  await expect(page.locator('.factbox a:not(.self-link)')).toHaveCount(9);
  await page.locator('.article-body a[href="/catun"]').first().click();
  await page.locator('main a[href="/catun-alpha"]').click();
  // Completing a deferred module can reapply the native fragment focus.
  // Begin the keyboard round trip after the destination finishes loading.
  await page.waitForLoadState('load');
  await expect(page.locator('.historical-notice')).toBeVisible();
  await expect(page.locator('.lead-text')).toContainText('0.90.0');
  await page.locator('#cite_ref-1 a').press('Enter');
  await expect(page).toHaveURL(/#cite_note-1$/);
  await expect(page.locator('#cite_note-1')).toBeFocused();
  await page.locator('#cite_note-1 a[href="#cite_ref-1"]').press('Enter');
  await expect(page).toHaveURL(/#cite_ref-1$/);
  await expect(page.locator('#cite_ref-1')).toBeFocused();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBe(0);
});

test('keyboard sorts loot prices across the two-column item heading',async({page})=>{
  test.skip(!includedIds.has('berserker-village'));
  await page.setViewportSize({width:390,height:844});
  await page.goto('/berserker-village');
  const table=page.locator('.article-body table[data-sortable]').first();
  const header=table.getByRole('columnheader',{name:/Price each/});
  const button=header.getByRole('button',{name:'Sort by Price each'});
  for(const direction of ['ascending','descending']){
    await button.press('Enter');
    await expect(header).toHaveAttribute('aria-sort',direction);
    const prices=await table.locator('tbody tr').evaluateAll(rows=>rows.map(row=>Number(row.cells[row.cells.length-1].dataset.sortValue)));
    expect(new Set(prices).size).toBeGreaterThan(1);
    expect(prices).toEqual([...prices].sort((a,b)=>direction==='ascending'?a-b:b-a));
  }
});

test('World States keeps the table heading fragment on its original element',async({page})=>{
  test.skip(!includedIds.has('world-states'));
  await page.goto('/world-states#United_Cities');
  await expect(page.locator('h3 > #United_Cities')).toHaveText('United Cities');
  await expect(page.locator('.page-outline a[href="#United_Cities"]')).toHaveCount(1);
});

test('Bad Teeth retains its five override destinations in source priority order',async({page})=>{
  test.skip(!includedIds.has('bad-teeth'));
  await page.goto('/bad-teeth#town-overrides');
  const rule=page.locator('#town-overrides ~ ul').first().getByRole('link');
  expect(await rule.evaluateAll(as=>as.map(a=>a.getAttribute('href')))).toEqual(
    ['half-destroyed','destroyed','shek-kingdom','krals-chosen','united-cities'].map(s=>'/bad-teeth#'+s));
  await rule.nth(2).press('Enter');
  await expect(page.locator('h1')).toHaveText('Bad Teeth');
  await expect(page).toHaveURL(/\/bad-teeth#shek-kingdom$/);
  await expect(page.locator('#shek-kingdom')).toBeInViewport();
});

for (const phone of [false, true]) for (const theme of ['light', 'dark']) {
  test(`Catun citation return after delayed scripts: ${phone ? 'phone' : 'desktop'} ${theme}`, async ({page}) => {
    await page.setViewportSize(phone ? {width: 390, height: 844} : {width: 1440, height: 900});
    await page.addInitScript(theme => localStorage.setItem('wiki-theme', theme), theme);
    await page.goto('/catun');
    let releaseScripts;
    const scripts = new Promise(resolve => { releaseScripts = resolve; });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.route('**/*', async route => {
      if (route.request().resourceType() === 'script') await scripts;
      await route.continue();
    });
    try {
      await page.locator('main a[href="/catun-alpha"]').click();
      await expect(page.locator('.historical-notice')).toBeVisible();
      // The DOM exists while the destination's deferred modules are still held.
      expect(await page.evaluate(() => document.readyState)).not.toBe('complete');
      const loaded = page.waitForLoadState('load');
      releaseScripts();
      await loaded;
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
      await page.locator('#cite_ref-1 a').press('Enter');
      await expect(page).toHaveURL(/#cite_note-1$/);
      await expect(page.locator('#cite_note-1')).toBeFocused();
      await page.keyboard.press('Tab');
      await expect(page.locator('#cite_note-1 a[href="#cite_ref-1"]')).toBeFocused();
      await page.keyboard.press('Enter');
      await expect(page).toHaveURL(/#cite_ref-1$/);
      await expect(page.locator('#cite_ref-1')).toBeFocused();
      await expect(page.locator('#cite_ref-1')).toBeInViewport();
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
      expect(errors).toEqual([]);
    } finally {
      releaseScripts();
      await page.unrouteAll({behavior: 'wait'});
    }
  });
}
