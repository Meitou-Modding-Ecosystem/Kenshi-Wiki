import {test,expect} from '@playwright/test';
// A published build has mod data only on the mods site, which serves this page too (docs/mods-site.md); a local build is one site.
if(process.env.WIKI_MODS_PREVIEW_URL)test.use({baseURL:process.env.WIKI_MODS_PREVIEW_URL});
test('the research tree merges chosen mods in load order and explains a research',async({page})=>{
 const errors=[];page.on('pageerror',error=>errors.push(error.message));
 await page.goto('/fcs-viewer?mod=uwe');
 await expect(page.locator('#fcs-research')).toHaveAttribute('href','/research-tree?mods=uwe');
 await page.goto('/research-tree');
 await expect(page.locator('.rt-card').first()).toBeVisible();
 await expect(page.locator('.rt-pill[aria-pressed=true]')).toHaveText('Core');
 expect(await page.locator('.rt-card .rt-tag').count()).toBe(0);
 // The mods to add are listed by name, A to Z.
 const names=await page.locator('#rt-mod-list label').allTextContents();
 expect(names.length).toBeGreaterThan(1);expect(names).toEqual([...names].sort((a,b)=>a.trim().localeCompare(b.trim(),'en',{sensitivity:'base'})));
 await page.locator('#rt-mod-search').fill('universal');
 await expect(page.locator('#rt-mod-list li:not([hidden])')).toHaveCount(1);
 await page.locator('#rt-mod-list input[value=uwe]').check();
 await expect(page).toHaveURL(/mods=uwe/);
 await page.locator('.rt-pill',{hasText:/^Smith - Weapons$/}).click();
 const heavy=page.locator('.rt-card',{hasText:'Heavy Weapons'});
 await expect(heavy.locator('.rt-mark',{hasText:'Moved'})).toBeVisible();
 await heavy.click();
 await expect(page.locator('#rt-dossier h2')).toHaveText('Heavy Weapons');
 await expect(page.locator('#rt-dossier h2')).toHaveAttribute('id',/^research-/);
 await expect(page.locator('#rt-dossier .rt-history')).toContainText('Smithing (base game)');
 await expect(page).toHaveURL(/id=/);
 await page.locator('#rt-search').fill('heavy weapons');
 await expect(page.locator('#rt-count')).toContainText('found');
 expect(await page.locator('.rt-card').count()).toBeGreaterThan(0);
 expect(errors).toEqual([]);
});
test('moving a mod in the load order changes which value wins',async({page})=>{
 await page.goto('/research-tree?mods=uwe,genesis&q=heavy+weapons');
 const order=page.locator('#rt-order li[data-id]');
 await expect(order).toHaveText([/Universal Wasteland Expansion/,/Kenshi Genesis/]);
 await page.locator('#rt-order li[data-id=genesis] button[data-move="-1"]').click();
 await expect(page).toHaveURL(/mods=genesis%2Cuwe|mods=genesis,uwe/);
 await expect(order).toHaveText([/Kenshi Genesis/,/Universal Wasteland Expansion/]);
 await page.locator('#rt-order li[data-id=uwe] button[data-remove]').click();
 await expect(order).toHaveCount(1);
});
