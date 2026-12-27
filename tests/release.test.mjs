import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {parse} from 'yaml';
import {releaseConfiguration,assertRehearsal,assertReleaseRun,deployedUrl} from '../scripts/release/config.mjs';
import {correctionLink} from '../src/lib/page-source.mjs';
test('release targets reject unknown targets and absent edit branches; only main reaches the live domain',()=>{
 assert.equal(releaseConfiguration({}).target,'local');assert.throws(()=>releaseConfiguration({WIKI_RELEASE_TARGET:'anything'}));assert.throws(()=>releaseConfiguration({WIKI_RELEASE_TARGET:'staging'}));assert.throws(()=>releaseConfiguration({WIKI_RELEASE_TARGET:'production',WIKI_EDIT_BRANCH:'rebuild/restoration'}));
 const live=releaseConfiguration({WIKI_RELEASE_TARGET:'production',WIKI_EDIT_BRANCH:'main'}),beta=releaseConfiguration({WIKI_RELEASE_TARGET:'staging',WIKI_EDIT_BRANCH:'main'});
 assert.equal(live.worker,'kenshi-wiki');assert.deepEqual(live.addresses.domains,['kenshiwiki.com','www.kenshiwiki.com']);
 assert.equal(beta.worker,'kenshi-wiki-beta');assert.equal(beta.addresses.domains,undefined);assert.equal(beta.addresses.workersDev,true);
});
test('software scope and correction form retain the approved license boundaries and article prefill',()=>{
 assert.equal(fs.readFileSync('LICENSE','utf8'),fs.readFileSync('public/notices/FreshWiki-MIT.txt','utf8'));assert.match(fs.readFileSync('LICENSING.md','utf8'),/does not relicense article prose/);
 const template=parse(fs.readFileSync('.github/ISSUE_TEMPLATE/article-correction.yml','utf8'));assert.ok(template.body.some(f=>f.id==='article'&&f.type==='input'));const url=new URL(correctionLink('https://kenshiwiki.com/catun#town-override'));assert.equal(url.searchParams.get('template'),'article-correction.yml');assert.equal(url.searchParams.get('article'),'https://kenshiwiki.com/catun#town-override');
});


test('PR checks report each phase without push runs or deployment credentials',()=>{
 const workflow=parse(fs.readFileSync('.github/workflows/restoration.yml','utf8'));
 assert.equal(workflow.name,'PR checks');assert.equal(workflow.on.push,undefined);
 assert.deepEqual(workflow.on.pull_request.branches,['main','beta']);
 assert.equal(workflow.on.pull_request.paths,undefined);assert.equal(workflow.on.pull_request['paths-ignore'],undefined);
 const job=workflow.jobs.checks;assert.equal(job.name,'Development readiness');
 // A promotion runs every phase, editing included, after a full build: about 30 minutes, so 25 cancelled it.
 assert.ok(job['timeout-minutes']>=45,'room for a promotion run');assert.equal(job['runs-on'],'ubuntu-24.04');
 const steps=job.steps;
 for(const phase of ['build','catalog','browser','package','editing','summary'])assert.ok(steps.some(s=>s.run==='npm run ci:check -- --phase '+phase),phase);
 assert.equal(steps.find(s=>s.name==='Summarize results').if,'always()');
 assert.ok(!JSON.stringify(workflow).includes('CLOUDFLARE_API_TOKEN'));
 assert.deepEqual(workflow.permissions,{contents:'read'});
 assert.equal(steps[0].with['fetch-depth'],0);assert.equal(steps[0].with['persist-credentials'],false);
 const artifact=steps.find(s=>s.uses?.startsWith('actions/upload-artifact@'));
 assert.equal(artifact.with['retention-days'],14);assert.ok(!artifact.with.path.includes('.cloudflare/output'));
});

test('deployment builds once, checks the result and keeps its key away from the build',()=>{
 const workflow=parse(fs.readFileSync('.github/workflows/release.yml','utf8'));
 assert.deepEqual(workflow.on.push.branches,['main','beta']);assert.equal(workflow.on.pull_request,undefined);
 assert.deepEqual(workflow.permissions,{contents:'read'});assert.equal(workflow.concurrency['cancel-in-progress'],false);
 const steps=workflow.jobs.deploy.steps,commands=steps.map(s=>s.run).filter(Boolean);
 // The mods site is deployed first, so the wiki's redirects to it never point at nothing.
 const order=['npm run release:prepare','npm run release:deploy-mods','npm run release:deploy','npm run release:smoke','npm run release:smoke-mods'].map(c=>commands.indexOf(c));
 assert.ok(order.every(i=>i>=0));assert.deepEqual(order,[...order].sort((a,b)=>a-b));
 assert.ok(!steps.some(s=>s['continue-on-error']));
 assert.deepEqual(steps.filter(s=>JSON.stringify(s.env??{}).includes('secrets.')).map(s=>s.run),['npm run release:deploy-mods','npm run release:deploy']);
 const deploy=fs.readFileSync('scripts/release/deploy.mjs','utf8');
 assert.ok(deploy.includes("assert.deepEqual(hashes(resolve('.cloudflare/output')),candidate.packageFiles"));assert.ok(!deploy.includes('await build'));
 // The mods site is published from the package prepared with the wiki's, never rebuilt (docs/mods-site.md).
 const mods=fs.readFileSync('scripts/release/deploy-mods.mjs','utf8');
 assert.ok(mods.includes("assert.deepEqual(hashes(resolve(modsRoot, '.cloudflare/output')), candidate.modsPackageFiles"));assert.ok(!mods.includes('await build'));
});

test('exhaustive checks remain independently dispatchable and Actions stay pinned',()=>{
 const workflow=parse(fs.readFileSync('.github/workflows/audits.yml','utf8'));
 assert.deepEqual(Object.keys(workflow.on),['workflow_dispatch']);
 assert.deepEqual(workflow.on.workflow_dispatch.inputs.mode.options,['audit','release']);
 const steps=workflow.jobs.audit.steps;
 assert.ok(steps.some(s=>s.run==='npm run audit:check'));assert.ok(steps.some(s=>s.run==='npm run release:check'));
 assert.ok(!JSON.stringify(workflow).includes('CLOUDFLARE_API_TOKEN'));
 const artifact=steps.find(s=>s.uses?.startsWith('actions/upload-artifact@'));assert.equal(artifact.with['retention-days'],90);assert.ok(artifact.with.path.includes('.cloudflare/output'));assert.ok(!artifact.with.path.split('\n').includes('dist'));
 for(const file of ['restoration','release','audits']){
  const w=parse(fs.readFileSync('.github/workflows/'+file+'.yml','utf8'));
  for(const job of Object.values(w.jobs))for(const step of job.steps)if(step.uses)assert.match(step.uses,/@[a-f0-9]{40}$/);
 }
 const sha='a'.repeat(40);assert.throws(()=>assertRehearsal({},sha));assert.doesNotThrow(()=>assertRehearsal({WIKI_EXPECTED_SHA:sha},sha));
 const env={WIKI_EXPECTED_SHA:sha,GITHUB_ACTIONS:'true',GITHUB_EVENT_NAME:'workflow_dispatch',GITHUB_REF:'refs/heads/main',GITHUB_SHA:sha};
 assert.doesNotThrow(()=>assertRehearsal(env,sha));
 for(const change of [{GITHUB_REF:'refs/heads/topic'},{GITHUB_EVENT_NAME:'pull_request'},{WIKI_EXPECTED_SHA:'b'.repeat(40)},{GITHUB_SHA:'b'.repeat(40)}])assert.throws(()=>assertRehearsal({...env,...change},sha));
});

test('each target deploys only from its own branch and exact commit',()=>{
 const sha='a'.repeat(40),env={WIKI_EXPECTED_SHA:sha,GITHUB_SHA:sha,GITHUB_ACTIONS:'true',GITHUB_EVENT_NAME:'push',GITHUB_REF:'refs/heads/main',WIKI_RELEASE_TARGET:'production'};
 assert.doesNotThrow(()=>assertReleaseRun(env,sha,{githubOnly:true}));
 assert.doesNotThrow(()=>assertReleaseRun({...env,WIKI_RELEASE_TARGET:'staging',GITHUB_REF:'refs/heads/beta'},sha,{githubOnly:true}));
 for(const change of [{GITHUB_ACTIONS:undefined},{GITHUB_EVENT_NAME:'pull_request'},{GITHUB_REF:'refs/heads/beta'},{WIKI_RELEASE_TARGET:'staging'},{WIKI_RELEASE_TARGET:'local'},{WIKI_EXPECTED_SHA:'b'.repeat(40)},{GITHUB_SHA:'b'.repeat(40)}])assert.throws(()=>assertReleaseRun({...env,...change},sha,{githubOnly:true}));
});
test('the deployed address comes from Cloudflare for beta and is fixed for the live wiki',()=>{
 assert.equal(deployedUrl('production','kenshi-wiki',''),'https://kenshiwiki.com');
 assert.equal(deployedUrl('staging','kenshi-wiki-beta','Deployed\n  https://kenshi-wiki-beta.example.workers.dev\n'),'https://kenshi-wiki-beta.example.workers.dev');
 assert.throws(()=>deployedUrl('staging','kenshi-wiki-beta','https://other.example.workers.dev'));
});
test('git output past Node’s one-megabyte default comes back whole, as a promotion’s diff needs',()=>{
 return import('../scripts/release/common.mjs').then(({git})=>{
  const tree=git('ls-tree','-r','HEAD');
  assert.ok(tree.length>1024*1024,'the tree listing is over a megabyte');
  assert.equal(tree.split('\n').length,Number(git('ls-files').split('\n').length));
 });
});
