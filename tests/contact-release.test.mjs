import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {parse} from 'yaml';
import {contactSettings,contactOrigin} from '../src/contact/config.mjs';
import {contactConfiguration} from '../scripts/contact/package.mjs';
import {withContactUploadSecrets,requireContactSecret,redactContactSecret} from '../scripts/contact/upload-secret.mjs';
const sitekey='0x4AAAAAAAtestsitekey',on={WIKI_RELEASE_TARGET:'production',WIKI_CONTACT_ENABLED:'true',PUBLIC_TURNSTILE_SITE_KEY:sitekey};
const fakeSecret='0x'+'A'.repeat(32);
test('the form is off, without mail or secret bindings, until it is switched on with a sitekey',()=>{
 assert.deepEqual(contactSettings({}),{enabled:false,sitekey:'',origin:contactOrigin});
 assert.equal(contactSettings({WIKI_RELEASE_TARGET:'staging'}).enabled,false);
 assert.equal(contactSettings({WIKI_RELEASE_TARGET:'production'}).enabled,false);assert.throws(()=>contactSettings({WIKI_CONTACT_ENABLED:'true'}));
 const off=contactConfiguration({WIKI_RELEASE_TARGET:'production'});assert.equal(off.CONTACT_ENABLED.value,'false');assert.equal(off.CONTACT_MAIL,undefined);assert.equal(off.TURNSTILE_SECRET_KEY,undefined);
 const p=contactSettings(on);assert.equal(p.enabled,true);assert.equal(p.sitekey,sitekey);
 const config=contactConfiguration(on);assert.equal(config.CONTACT_ENABLED.value,'true');assert.equal(config.CONTACT_ORIGIN.value,'https://kenshiwiki.com');assert.equal(config.CONTACT_MAIL.destinationAddress,'admin@kenshiwiki.com');assert.deepEqual(config.TURNSTILE_SECRET_KEY,{type:'secret'});
 assert.equal(contactSettings({...on,WIKI_CONTACT_ENABLED:'false'}).sitekey,'');
 for(const value of ['',undefined,'1x0000000000000000000000000000000','0xhas\nnewlines'])assert.throws(()=>requireContactSecret(value));
});
test('upload supplies only the runtime secret in a temporary file and removes it after success or failure',async()=>{
 const config={env:contactConfiguration(on)};
 for(const fail of [false,true]){
  let file;
  const run=()=>withContactUploadSecrets(config,{TURNSTILE_SECRET_KEY:fakeSecret,CONTACT_TEST_ACCESS_KEY:'must-not-copy'},async args=>{
   assert.equal(args[0],'--secrets-file');file=args[1];assert.deepEqual(JSON.parse(fs.readFileSync(file,'utf8')),{TURNSTILE_SECRET_KEY:fakeSecret});
   if(fail)throw Error('simulated upload failure');return 'done';
  });
  if(fail)await assert.rejects(run,/simulated upload failure/);else assert.equal(await run(),'done');
  assert.ok(file);assert.equal(fs.existsSync(file),false);assert.ok(!file.includes('reports'));
 }
 let called=false;await assert.rejects(()=>withContactUploadSecrets(config,{},()=>{called=true}));assert.equal(called,false);
 assert.deepEqual(await withContactUploadSecrets({env:contactConfiguration({})},{},args=>args),[]);
 assert.equal(redactContactSecret('error '+fakeSecret+' '+fakeSecret,fakeSecret),'error [REDACTED] [REDACTED]');
});
test('only the deploy step receives the contact secret; the build and PR checks do not',()=>{
 const workflow=parse(fs.readFileSync('.github/workflows/release.yml','utf8'));
 assert.equal(workflow.env.TURNSTILE_SECRET_KEY,undefined);assert.equal(workflow.jobs.deploy.env.TURNSTILE_SECRET_KEY,undefined);
 const uses=workflow.jobs.deploy.steps.filter(s=>s.env?.TURNSTILE_SECRET_KEY);
 assert.deepEqual(uses.map(s=>s.run),['npm run release:deploy']);assert.equal(uses[0].env.TURNSTILE_SECRET_KEY,'${{ secrets.TURNSTILE_SECRET_KEY }}');
 assert.ok(!fs.readFileSync('.github/workflows/restoration.yml','utf8').includes('TURNSTILE_SECRET_KEY'));
 const deploy=fs.readFileSync('scripts/release/deploy.mjs','utf8');assert.ok(deploy.includes('const {TURNSTILE_SECRET_KEY,...env}=process.env'));assert.ok(deploy.includes('redactContactSecret'));
});
