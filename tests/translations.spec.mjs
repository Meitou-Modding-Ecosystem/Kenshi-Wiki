import {expect,test} from '@playwright/test';
test('a reader switches to Russian and stays in it',async({page},info)=>{
  await page.goto('/catun');await page.locator('#languages summary').click();await page.getByRole('link',{name:'Русский'}).click();
  await expect(page).toHaveURL(/\/ru\/catun$/);await expect(page.locator('html')).toHaveAttribute('lang','ru');await expect(page.locator('h1')).toHaveText('Катун');
  await expect(page.locator('.translation-note a')).toHaveAttribute('href','/catun');
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href','https://kenshiwiki.com/ru/catun');
  await expect(page.locator('main a[href="/ru/category/locations"],.context-row a[href="/ru/category/locations"]').first()).toBeAttached();
  await page.goto('/ru');await expect(page.locator('main')).toContainText('Основы');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.locator('#languages summary').click();await page.getByRole('link',{name:'English'}).click();await expect(page).toHaveURL(/\/$/);
});
test('English pages name their translations',async({page})=>{
  await page.goto('/catun');await expect(page.locator('link[hreflang=ru]')).toHaveAttribute('href','https://kenshiwiki.com/ru/catun');
  await expect(page.locator('link[hreflang=en]')).toHaveAttribute('href','https://kenshiwiki.com/catun');
});
test('search, title suggestions and script texts are in the page’s language',async({page})=>{
  await page.goto('/ru/search?q=Катун&fulltext=1');await expect(page.locator('#search-status')).toContainText('страница 1');
  await expect(page.locator('.search-results a[href="/ru/catun"]')).toHaveText('Катун');
  await page.locator('#query').fill('Кату');await expect(page.locator('.full-search .title-suggestions a').first()).toHaveAttribute('href','/ru/catun');
  await page.locator('#query').fill('Клювастая тварь');await page.locator('.full-search button').click();await expect(page).toHaveURL(/search|beak-thing/);
});
test('Russian categories are listed by Russian letters',async({page})=>{
  await page.goto('/ru/category/locations');await expect(page.locator('.az-group h2').first()).toHaveText('А');
  await expect(page.locator('.az-group',{has:page.locator('[id="letter-К"]')}).locator('a[href="/ru/catun"]')).toHaveText('Катун');
});
test('the Russian sitemap lists translated pages',async({request})=>{
  expect(await(await request.get('/sitemap-index.xml')).text()).toContain('https://kenshiwiki.com/sitemap-ru.xml');
  const xml=await(await request.get('/sitemap-ru.xml')).text();expect(xml).toContain('<loc>https://kenshiwiki.com/ru/catun</loc>');expect(xml).not.toContain('/ru/search<');
});
test('Ukrainian categories are listed by Ukrainian letters',async({page})=>{
  await page.goto('/uk/category/locations');await expect(page.locator('html')).toHaveAttribute('lang','uk');
  await expect(page.locator('[id="letter-Ґ"]')).toBeAttached();await expect(page.locator('[id="letter-Ї"]')).toBeAttached();
  await expect(page.locator('.az-group',{has:page.locator('[id="letter-К"]')}).locator('a[href="/uk/catun"]')).toHaveText('Катун');
});
