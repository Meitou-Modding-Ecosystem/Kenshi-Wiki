// Confirms that the deployed address serves this build. A new custom domain can take a few minutes to answer.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {setTimeout as wait} from 'node:timers/promises';
import {read} from './common.mjs';
import {merges} from '../../src/lib/merged-pages.mjs';
const {url,target}=read('reports/release/deployment.json');
const get=(path,options={})=>fetch(url+path,{redirect:'manual',headers:{'cache-control':'no-cache'},signal:AbortSignal.timeout(15000),...options});
async function check(){
 const titles=await get('/search-titles.json');assert.equal(titles.status,200,'Search index');
 assert.equal(await titles.text(),fs.readFileSync('dist/search-titles.json','utf8'),'Another build is being served');
 const home=await get('/');assert.equal(home.status,200,'Home');
 assert.equal((home.headers.get('x-robots-tag')??'').includes('noindex'),target==='staging','Search engine visibility');
 const article=await get('/catun');assert.equal(article.status,200,'Article');
 assert.ok((await article.text()).includes('<link rel="canonical" href="https://kenshiwiki.com/catun"'),'Canonical address');
 const alias=await get('/armor-king');assert.equal(alias.status,301,'Redirect');
 assert.equal(new URL(alias.headers.get('location'),url).pathname,'/armour-king');
 assert.equal((await get('/release-smoke-missing')).status,404,'Missing page');
 // An article that shares a page now keeps its old address in every language.
 for(const language of ['','/ru']){
  const [{from,path}]=merges.members.values(),old=await get(language+from);assert.equal(old.status,301,'Old address '+language+from);
  const to=new URL(old.headers.get('location'),url);assert.equal(to.pathname+to.hash,language+path);
 }
}
const deadline=Date.now()+8*60*1000;
for(;;){
 try{await check();break;}
 catch(error){if(Date.now()>deadline)throw error;console.log('Not ready: '+error.message);await wait(15000);}
}
console.log('Live checks passed at '+url);
