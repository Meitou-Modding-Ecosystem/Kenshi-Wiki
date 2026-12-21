import assert from 'node:assert/strict';
import {join} from 'node:path';
import {chromium} from '@playwright/test';
import {snapshot,effectiveSnapshot} from '../../src/lib/catalog.mjs';
import {families} from '../conversion/batches.mjs';

export async function captureBatch(base, batch, output, family='geography') {
  const {roster}=families[family];
  const articles=new Map(effectiveSnapshot.articles.map(a=>[a.id,a]));
  const extra={
    'representative-structures':batch.ids,'long-reference-material':batch.ids,'world-and-history':batch.ids,'historical-wiki':batch.ids,
    'manufacturer-pilots':batch.ids,'historical-structures':batch.ids,'historical-qualifications':batch.ids,
    'pr44-contribution':['modding/meitou/code-mod-hooks','modding/meitou/code-mod-hooks#npcs-and-the-world','modding/meitou#make-a-code-mod','modding','particle-script-examples-and-experiments'],
    'modding-fcs':batch.ids,'modding-structures':batch.ids,'modding-pr43':batch.ids,'modding-projects':batch.ids,
    'lore-pilots':batch.ids,'lore-structures':batch.ids,
    'event-pilots':batch.ids,'event-structures':batch.ids,'event-trade-stock':batch.ids,'event-overview-and-routes':['events','world-state-routes','flotsam-ninjas-route','united-cities-route'],
    'gameplay-pilots':['gameplay',...batch.ids], 'technical-structures':batch.ids, 'player-walkthroughs':['guides',...batch.ids], 'complex-comparisons':batch.ids, 'skill-siblings':['swimming','stronger-opponent-logic'], 'mechanics-and-guides-1':['guide-to-equipment','combat-speed'],
    'shop-pilots':batch.ids,'shop-structures':batch.ids,'historical-vendors':batch.ids,'vendor-tutorials':batch.ids,'trading-directories':batch.ids,
    'crafting-construction':batch.ids,
    'technology-pilots':batch.ids,
    'technology-structures':batch.ids,
    'building-pilots':batch.ids,
    'building-siblings-2':['cooking-stove','defensive-gates','defensive-walls'],
    'building-variants':batch.ids,
    'building-conditions':batch.ids,
    'building-overviews':batch.ids,
    'item-pilots':['katana#variations','samurai-armour','economy-arm-left','basic-first-aid-kit','building-materials'],
    'item-structures':batch.ids,
    'item-comparisons':batch.ids,
    'item-qualifications':batch.ids,
    'character-pilots':['beep#statistics','armour-king#equipment','emperor-tengu#world-states','samurai#statistics'],
    'recruit-indexes':['unique-recruits#named-recruits','generic-recruits','slave-recruits'],
    'varied-statistics-and-stock':['drifter#statistics','fish-and-drugs-seller','alpha-gurgler'],
    'removed-characters':['crow-face'],
    'animal-pilots':['bonedog#stats','pack-bull#anatomy','beak-thing#movement'],
    'animal-structures':['elder-beak-thing','cleanser-unit','cage-beast'],
    'animal-overview-and-care':['fauna#aggressive','guide-to-animals#purchasable-animals','barnabus'],
    'animal-siblings-1':['crab#anatomy','garru','king'],
    'animal-siblings-2':['swamp-turtle','titus','category/animals'],
    'race-pilots':['greenlander#anatomy','hive-worker-drone#anatomy','skeleton-race#experience-multipliers'],
    'race-structures':['races','how-to-make-a-new-race','whistler'],
    'race-siblings-1':['hive#cite_note-1','hive-queen','deadhive-prince'],
    'race-siblings-2':['shek/health#anatomy','skeleton','category/races'],
    'major-factions':batch.ids,
    'infobox-variants':batch.ids,
    'historical-factions':batch.ids,
    'overview-and-guides':['factions','guide-to-faction-relations#after-harming-relations','hostile-factions'],
    'bad-teeth':['bad-teeth#town-overrides','bad-teeth/shek-kingdom'],
    'catun-pilot':batch.ids,
    'spawns-loot-and-citations':batch.ids,
    'bark-overrides':['bark#town-overrides'],
    'geography-indexes':['world-of-kenshi','major-towns']
  };
  const samples=[...(extra[batch.name] ?? [batch.ids[0]])];
  if (family==='geography' && batch.name===roster.batches.at(-1).name) samples.push('catun/fishmen','catun-alpha','bonefields','bad-teeth#town-overrides','old-world#old-world-towns','category/zones','category/spawning-locations');
  if(family==='factions' && batch.name===roster.batches.at(-1).name) samples.push('category/factions','united-cities#emperor-tengus-entourage','guide-to-faction-relations#after-harming-relations');
  if(family==='characters' && batch.name===roster.batches.at(-1).name)samples.push('category/characters','unique-recruits#named-recruits','samurai#statistics','beep#statistics','armour-king#equipment','emperor-tengu#world-states','skeleton-bandit');
  if(family==='items' && batch.name===roster.batches.at(-1).name)samples.push('category/items','katana','samurai-armour','economy-arm-left','robot-limbs','light-armour','map-of-the-united-cities-extended-territories','weapons/damage','weapons/modifiers','fabrics#used-in','robotics-components#used-in');
  if(family==='buildings' && batch.name===roster.batches.at(-1).name)samples.push('category/buildings','small-shack','stone-processor','weapon-smithing-bench','wind-generator','medical-workbench','cactus-farm','oil-drill','storage','clothing-bench');
  if(family==='technology'&&batch.name===roster.batches.at(-1).name)samples.push('category/technology','technology','tech-tree','tech-level-tech','crafting-tech','basic-weapon-smithing-tech','hiver-skeleton-arms-tech','advanced-battery-capacity-tech#advanced-battery-capacity-6');
          if(family==='shops'&&batch.name===roster.batches.at(-1).name)samples.push('category/town-residents','category/traders','category/vendors','adventurer-bar','armour-kings-shop#vendor-list','bakery','holy-nation-bar','hiver-merchant-caravan','traders#trading-with-an-unconscious-squad-member','how-vendor-lists-work-and-how-to-set-one-up-a-modding-guide');
  if(family==='gameplay'&&batch.name===roster.batches.at(-1).name)samples.push('gameplay','guides','statistics','strength','jobs','science','wheatstraw-60-or-cactus-100','npc-shopping-behavior','guide-to-training-statistics','category/statistics','category/guides');
  if(family==='events'&&batch.name===roster.batches.at(-1).name)samples.push('category/events','events','prayer-day','tax-collector','bandit-demands','crab-tournament','elite-hunter-assault','base-assault','caravan-visit','farm-trader','materials-trader','world-state-routes','flotsam-ninjas-route','tribute-round#tips');
  if(family==='lore'&&batch.name===roster.batches.at(-1).name)samples.push('category/books','category/lore','letter-from-bad-teeth','ludins-reports','history-of-kenshi','history-of-kenshi/tr','wanted-posters','a-holy-purpose','birth-of-the-phoenix','flotsam-safehouse-note','the-holy-flame','the-little-boy-that-got-dismembered-by-skeletons','lore-books');
  if(family==='modding'&&batch.name===roster.batches.at(-1).name)samples.push('modding','category/modding','forgotten-construction-set','using-the-fcs','modding/meitou','modding/meitou/porting-re-kenshi-mods','user-node-rotations-quarternions');
  if(family==='manufacturers'&&batch.name===roster.batches.at(-1).name)samples.push('category/manufacturers','category/removed-content','category/retired-items','dried-gristle-flaps','metal-purity','the-old-empire','flat-topper#variations','potatoes','blackened-chain-headwrap','chain-headwrap');
  const shots=[], errors=[];
  const browser=await chromium.launch({headless:true,executablePath:process.env.WIKI_CHROME});
  try {
    for (const [device,width,height] of [['desktop',1440,900],['phone',390,844]]) for(const theme of ['light','dark']){
      const context=await browser.newContext({viewport:{width,height},colorScheme:theme,hasTouch:device==='phone'});
      const page=await context.newPage();
      page.on('pageerror',e=>errors.push(e.message));
      page.on('response',res=>{if(res.status()>=400 && res.url().startsWith(base)) errors.push(res.status()+' '+res.url());});
      // Every incoming article gets both widths; save both palettes for the representatives.
      const checks=theme==='light' ? [...new Set([...samples,...batch.ids])] : samples;
      for(const sample of checks){
        const [id,anchor]=sample.split('#'),article=articles.get(id);
        const route=article?.path ?? '/'+id;
        const url=new URL(route,base);url.searchParams.set('theme',theme);if(anchor)url.hash=anchor;
        const res=await page.goto(url.href,{waitUntil:'domcontentloaded'});
        const response=res ?? await page.request.get(url.href); // Same-document fragment navigation has no new response.
        assert.equal(response.status(),200,url.href);if(!res)await response.dispose();
        await page.evaluate(async()=>{await document.fonts.ready;await new Promise(requestAnimationFrame)});
        const geometry=await page.evaluate(()=>{
          const main=document.querySelector('main');
          return {screen:document.documentElement.scrollWidth-innerWidth,body:main.scrollWidth-main.clientWidth,
            theme:document.documentElement.dataset.theme,id:document.querySelector('article[data-article-id]')?.dataset.articleId,
            canonical:document.querySelector('link[rel="canonical"]').href};
        });
        if(article)assert.equal(geometry.id,id);
        assert.equal(geometry.canonical,'https://kenshiwiki.com'+route);assert.equal(geometry.theme,theme);
        assert.ok(geometry.screen<=1 && geometry.body<=1,route+' '+device+' overflow '+JSON.stringify(geometry));
        if(samples.includes(sample)){
          if(family==='factions' && id==='united-cities' && anchor) {
            const outline=page.locator('.page-outline a[href="#'+anchor+'"]');
            await outline.evaluate(el=>{for(let p=el.parentElement;p;p=p.parentElement)if(p.tagName==='DETAILS')p.open=true;});
            if(device==='phone')await page.locator('#toggle-navigation').press('Enter');
            await outline.scrollIntoViewIfNeeded();
            const expanded='united-cities-outline-'+device+'-'+theme+'.png';
            await page.screenshot({path:join(output,expanded),animations:'disabled'});
            shots.push({id,anchor,device,theme,file:expanded});
            if(device==='phone')await page.keyboard.press('Escape');
          }
          if(family==='remainder'&&id==='changelog'){const link=page.locator('.page-outline a').nth(530);await link.evaluate(el=>{for(let p=el.parentElement;p;p=p.parentElement)if(p.tagName==='DETAILS')p.open=true});if(device==='phone')await page.locator('#toggle-navigation').press('Enter');await link.scrollIntoViewIfNeeded();await link.focus();const file='changelog-outline-'+device+'-'+theme+'.png';await page.screenshot({path:join(output,file),animations:'disabled'});shots.push({id,device,theme,file});if(device==='phone')await page.keyboard.press('Escape');}
          if(family==='events'&&id==='crab-tournament'){const link=page.locator('.page-outline a[href="#crab-champion"]');await link.evaluate(el=>{for(let p=el.parentElement;p;p=p.parentElement)if(p.tagName==='DETAILS')p.open=true});if(device==='phone')await page.locator('#toggle-navigation').press('Enter');await link.scrollIntoViewIfNeeded();await link.focus();const file='crab-outline-'+device+'-'+theme+'.png';await page.screenshot({path:join(output,file),animations:'disabled'});shots.push({id,device,theme,file});if(device==='phone')await page.keyboard.press('Escape');}
          if(family==='gameplay'&&id==='guide-to-training-statistics'){
            const target='#'+await page.locator('.article-body h4,.article-body h3').last().getAttribute('id'),link=page.locator('.page-outline a[href="'+target+'"]');
            await link.evaluate(el=>{for(let p=el.parentElement;p;p=p.parentElement)if(p.tagName==='DETAILS')p.open=true});
            if(device==='phone')await page.locator('#toggle-navigation').press('Enter');
            await link.scrollIntoViewIfNeeded();await link.focus();
            const expanded='training-outline-'+device+'-'+theme+'.png';await page.screenshot({path:join(output,expanded),animations:'disabled'});shots.push({id,device,theme,file:expanded});
            if(device==='phone')await page.keyboard.press('Escape');
          }
          if(id==='races') {await page.locator('table.race-comparison').locator('..').evaluate(el=>el.scrollIntoView({block:'start'}));}
          if(id==='guide-to-faction-relations') {
            const region=page.locator('.article-body .table-scroll');
            await region.scrollIntoViewIfNeeded();await region.focus();await page.keyboard.press('Home');
          }
          const file=sample.replaceAll('/','--').replace('#','-')+'-'+device+'-'+theme+'.png';
          await page.screenshot({path:join(output,file),animations:'disabled'});
          shots.push({id,anchor,device,theme,file});
          if(family==='remainder'&&id==='kenshi-dedicated-server-providers'){const region=page.locator('.article-body .table-scroll').first();await region.scrollIntoViewIfNeeded();await region.focus();await page.keyboard.press('End');const file='providers-right-'+device+'-'+theme+'.png';await page.screenshot({path:join(output,file),animations:'disabled'});shots.push({id,device,theme,file});}
          if(family==='pr44' && id==='modding/meitou/code-mod-hooks' && anchor==='npcs-and-the-world' && device==='phone'){
            const region=page.locator('#npcs-and-the-world').locator('xpath=following-sibling::div[contains(@class,"table-scroll")][1]');
            await region.evaluate(el=>{el.scrollIntoView({block:'start'});el.focus({preventScroll:true});});await page.keyboard.press('End');await page.evaluate(()=>window.scrollBy(0,-90));
            const file='hooks-table-right-phone-'+theme+'.png';await page.screenshot({path:join(output,file),animations:'disabled'});shots.push({id,anchor,device,theme,file});
          }
          if(family==='lore'&& await page.locator('.recorded-item-text').count()){await page.locator('.recorded-item-text').evaluate(el=>{el.scrollIntoView({block:'start'});if(innerWidth<600)window.scrollBy(0,-90)});const file=id+'-text-'+device+'-'+theme+'.png';await page.screenshot({path:join(output,file),animations:'disabled'});shots.push({id,device,theme,file});}
          if(family==='events'&& await page.locator('.factbox').count()){await page.locator('.factbox').evaluate(el=>{el.scrollIntoView({block:'start'});if(innerWidth<600)window.scrollBy(0,-90)});const file=id+'-facts-'+device+'-'+theme+'.png';await page.screenshot({path:join(output,file),animations:'disabled'});shots.push({id,device,theme,file});}
          if(family==='gameplay'&&['statistics','science','wheatstraw-60-or-cactus-100'].includes(id)&&device==='phone'){const region=page.locator('.gameplay-wide').first().locator('..');await region.evaluate(el=>{el.scrollIntoView({block:'start'});el.focus({preventScroll:true});});await page.keyboard.press('End');await region.evaluate(el=>{el.scrollIntoView({block:'start'});window.scrollBy(0,-90);});const right=id+'-right-phone-'+theme+'.png';await page.screenshot({path:join(output,right),animations:'disabled'});shots.push({id,device,theme,file:right});}
          if(family==='events'&&['caravan-visit','farm-trader','materials-trader'].includes(id)){const region=page.locator('.shop-stock').first().locator('..');await region.evaluate(el=>{el.scrollIntoView({block:'start'});el.focus({preventScroll:true});});await page.keyboard.press('End');await region.evaluate(el=>{el.scrollIntoView({block:'start'});if(innerWidth<600)window.scrollBy(0,-90)});const file=id+'-stock-right-'+device+'-'+theme+'.png';await page.screenshot({path:join(output,file),animations:'disabled'});shots.push({id,device,theme,file});}
          if(family==='shops'&&['adventurer-bar','armour-kings-shop','holy-nation-bar','hiver-merchant-caravan'].includes(id)&&device==='phone'){const region=page.locator('.shop-stock').first().locator('..');await region.evaluate(el=>{el.scrollIntoView({block:'start'});el.focus({preventScroll:true});});await page.keyboard.press('End');const right=id+'-stock-right-phone-'+theme+'.png';await page.screenshot({path:join(output,right),animations:'disabled'});shots.push({id,device,theme,file:right});}
          if(family==='buildings' && ['weapon-smithing-bench','storage'].includes(id) && device==='phone'){const region=page.locator('.building-comparison').first().locator('..');await region.scrollIntoViewIfNeeded();await region.focus();await page.keyboard.press('End');const right=id+'-right-phone-'+theme+'.png';await page.screenshot({path:join(output,right),animations:'disabled'});shots.push({id,device,theme,file:right});}
          if(family==='manufacturers' && id==='flat-topper' && device==='phone'){const region=page.locator('.item-comparison').first().locator('..');await region.scrollIntoViewIfNeeded();await region.focus();await page.keyboard.press('End');const right='flat-topper-right-phone-'+theme+'.png';await page.screenshot({path:join(output,right),animations:'disabled'});shots.push({id,device,theme,file:right});}
          if(family==='items' && ['robot-limbs','light-armour','weapons/damage','weapons/modifiers'].includes(id) && device==='phone'){const region=page.locator('.item-comparison').first().locator('..');await region.scrollIntoViewIfNeeded();await region.focus();await page.keyboard.press('End');const right=id.replaceAll('/','--')+'-right-phone-'+theme+'.png';await page.screenshot({path:join(output,right),animations:'disabled'});shots.push({id,device,theme,file:right});}
          if(id==='unique-recruits' && device==='phone') {
            const region=page.locator('.recruit-comparison').locator('..');await region.scrollIntoViewIfNeeded();await region.focus();await page.keyboard.press('End');
            const right='recruits-right-phone-'+theme+'.png';await page.screenshot({path:join(output,right),animations:'disabled'});shots.push({id,device,theme,file:right});
          }
          if(id==='fauna' && device==='phone') {
            const region=page.locator('.fauna-comparison').first().locator('..');await region.scrollIntoViewIfNeeded();await region.focus();await page.keyboard.press('End');
            const right='fauna-right-phone-'+theme+'.png';await page.screenshot({path:join(output,right),animations:'disabled'});shots.push({id,device,theme,file:right});
          }
          if(id==='races' && device==='phone') {
            const region=page.locator('table.race-comparison').locator('..');await region.focus();await page.keyboard.press('End');
            const right='race-comparison-right-'+device+'-'+theme+'.png';await page.screenshot({path:join(output,right),animations:'disabled'});shots.push({id,device,theme,file:right});
          }
          if(id==='guide-to-faction-relations' && device==='phone') {
            const region=page.locator('.article-body .table-scroll');
            await region.focus();await page.keyboard.press('End');
            const right='pacifier-costs-right-'+device+'-'+theme+'.png';
            await page.screenshot({path:join(output,right),animations:'disabled'});
            shots.push({id,anchor,device,theme,file:right});
          }
        }
      }
      await context.close();
    }
    assert.deepEqual(errors,[]);
    return shots;
  } finally {await browser.close();}
}
