import {merges} from '../src/lib/merged-pages.mjs';
import {test,expect} from '@playwright/test';
import {load} from 'cheerio';

import {verifyHttpResponses} from './release-http.mjs';
test('deployed assets, aliases and genuine 404 responses',async({request})=>{
 await verifyHttpResponses(request,process.env.WIKI_RELEASE_VERIFY);
});

for(const phone of [false,true])for(const theme of ['light','dark'])test('deployed reader journey '+(phone?'phone':'desktop')+' '+theme,async({page},info)=>{
 await page.setViewportSize(phone?{width:390,height:844}:{width:1440,height:900});
 await page.addInitScript(theme=>localStorage.setItem('wiki-theme',theme),theme);
 const errors=[];page.on('pageerror',error=>errors.push(error.message));
 await page.goto('/category/locations');
 await expect(page.locator('[data-member="/catun"]')).toHaveAttribute('href','/catun');
 await page.locator('[data-member="/catun"]').click();await page.waitForLoadState('load');
 await expect(page.locator('h1')).toHaveText('Catun');
 await expect(page.locator('html')).toHaveAttribute('data-theme',theme);
 await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href','https://kenshiwiki.com/catun');
 await expect(page.locator('.opening .factbox')).toContainText('Bonefields');
 await expect(page.locator('.source-links').getByRole('link',{name:'Recorded Markdown'})).toHaveAttribute('href',/github\.com\/Meitou-Modding-Ecosystem\/Kenshi-Wiki\/blob\/[a-f0-9]{40}\//);
 if(process.env.WIKI_EDIT_BRANCH){if(phone){await page.locator('#wiki-tools > summary').click();await expect(page.locator('.small-tools').getByRole('link',{name:'Edit on GitHub',exact:true})).toHaveAttribute('href',/\/edit\/main\/src\/content\/articles\/locations\/towns\/catun\.md$/);await page.keyboard.press('Escape');}
 else await expect(page.locator('.wide-tools').getByRole('link',{name:'Edit on GitHub',exact:true})).toHaveAttribute('href',/\/edit\/main\/src\/content\/articles\/locations\/towns\/catun\.md$/);}
 if(phone){await page.locator('#toggle-navigation').click();await page.keyboard.press('Escape');await expect(page.locator('#toggle-navigation')).toBeFocused();}
 await page.screenshot({path:info.outputPath('catun-'+theme+'.png')});
 await page.locator('[data-work-note="catun"] a').click();await page.waitForLoadState('load');
 await expect(page.locator('article:target')).toBeVisible();
 if(process.env.WIKI_EDIT_BRANCH)await expect(page.locator('article:target').getByRole('link',{name:'Edit on GitHub',exact:true})).toHaveAttribute('href',/\/edit\/main\/src\/content\/articles\//);
 await page.goto('/catun-alpha');
 await page.locator('#cite_ref-1 a').press('Enter');await expect(page.locator('#cite_note-1')).toBeFocused();
 await page.keyboard.press('Tab');await expect(page.locator('#cite_note-1 a[href="#cite_ref-1"]')).toBeFocused();await page.keyboard.press('Enter');
 await expect(page).toHaveURL(/#cite_ref-1$/);await expect(page.locator('#cite_ref-1')).toBeFocused();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
 expect(errors).toEqual([]);
});

test('deployed title search, full-text index and random navigation',async({page,request})=>{
 await page.goto('/search');
 await page.locator('#query').fill('Beep');await expect(page.locator('.full-search [role=option]').first()).toHaveText('Beep');
 await page.locator('#query').press('ArrowDown');await page.locator('#query').press('Enter');await expect(page).toHaveURL(/\/beep$/);
 await page.goto('/search?q=armour&fulltext=1');await expect(page.locator('.search-results>li')).toHaveCount(20);
 const random=load(await(await request.get('/random')).text()),pool=JSON.parse(random('#random-pool').text());
 expect(pool.length).toBeGreaterThan(1500);expect(pool.filter(path=>merges.members.has(path))).toEqual([]);expect(new Set(pool).size).toBe(pool.length);
 await page.goto('/random');await expect(page).not.toHaveURL(/\/random$/);
 expect(pool).toContain(new URL(page.url()).pathname);
});

// Previews must never accept contact submissions or need a real CAPTCHA.
test('contact pages carry the live address and keep sending unavailable in previews',async({page,request})=>{
 for(const route of ['/contact','/contact/copyright']){
  await page.goto(route);
  await expect(page.locator('#contact-form')).toHaveAttribute('data-origin','https://kenshiwiki.com');
  if(process.env.WIKI_CONTACT_ENABLED==='true'){
   await expect(page.locator('#contact-form')).toHaveAttribute('data-sitekey',/^0x/);
   await expect(page.locator('#contact-availability')).toContainText('This preview does not send messages');
  }else await expect(page.locator('#contact-availability')).toContainText('not accepting messages yet');
  await expect(page.locator('#contact-send')).toBeDisabled();
 }
 const response=await request.post('/api/contact',{headers:{Origin:'https://kenshiwiki.com'},data:{}});
 expect(response.status()).toBe(403);
});
