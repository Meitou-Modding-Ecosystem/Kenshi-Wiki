import {merges} from '../src/lib/merged-pages.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {handleContact,handleConfirm,verifyTurnstile,emailFor,providerCode,lookUpWorkshop,validateSubmission,readConfirmLink,requesterCode,confirmEmail,CONFIRM_DAYS} from '../src/worker/contact.mjs';
import {workshopId} from '../src/contact/policy.mjs';
import {createRequire} from 'node:module';
import {contactConfiguration,packageContact} from '../scripts/contact/package.mjs';
import {mkdtempSync,mkdirSync,copyFileSync,readFileSync,writeFileSync,rmSync} from 'node:fs';
import {basename,dirname,join,resolve} from 'node:path';
import {getWorkerBundleDir} from '@cloudflare/build-output-utils';
import {Miniflare} from 'miniflare';
import {buildCatalog} from '../src/lib/catalog.mjs';
import {randomPaths} from '../src/lib/search-policy.mjs';
const sample={kind:'general',topic:'correction',name:'Example contributor',email:'editor@example.invalid',affected:'/catun',message:'Please check the source. <script>test</script>',website:'',token:'valid'};
const env={CONTACT_ENABLED:'true',CONTACT_ORIGIN:'https://kenshiwiki.com'};
const req=(data=sample,headers={})=>new Request('https://kenshiwiki.com/api/contact',{method:'POST',headers:{origin:'https://kenshiwiki.com','content-type':'application/json',...headers},body:typeof data==='string'?data:JSON.stringify(data)});
function services(overrides={}){const mail=[],logs=[];return {mail,logs,options:{verify:async()=>true,deliver:async m=>{mail.push(m);},log:r=>logs.push(r),...overrides}};}
test('private acceptance awaits the service and fixes the recipient/sender',async()=>{
 let finish;const s=services({deliver:()=>new Promise(resolve=>{finish=resolve;})});
 let done=false;const pending=handleContact(req(),env,s.options).then(r=>{done=true;return r});
 while(!finish)await new Promise(r=>setTimeout(r,1));assert.equal(done,false);finish();
 const response=await pending;assert.equal(response.status,202);const body=await response.json();assert.match(body.reference,/^KW-/);assert.match(body.message,/does not confirm inbox delivery/);
 const message=emailFor(sample,body.reference);assert.equal(message.to,'admin@kenshiwiki.com');assert.equal(message.from,'forms@kenshiwiki.com');assert.equal(message.replyTo,sample.email);assert.ok(message.text.includes(sample.message));assert.equal(message.html,undefined);
 assert.doesNotMatch(JSON.stringify(s.logs)+JSON.stringify(body),/editor@example|Example contributor|<script>/);
 assert.equal(response.headers.get('cache-control'),'no-store');
});
test('server validates required, bounded and unexpected fields without delivery',async()=>{
 const cases=[
  [{...sample,email:'a@example.invalid\r\nBcc: victim@example.invalid'},'email'],
  [{...sample,name:'Someone\nCc: elsewhere'},'name'],
  [{...sample,email:'not-an-email'},'email'],
  [{...sample,kind:'copyright',topic:'removal',affected:''},'affected'],
  [{...sample,topic:'invalid'},'topic'],
  [{...sample,kind:'other'},'form'],
  [{...sample,kind:['general']},'form'],
  [{...sample,email:'a..b@example.invalid'},'email'],
  [{...sample,email:'.name@example.invalid'},'email'],
  [{...sample,message:''},'message'],
  [{...sample,message:'a'.repeat(10001)},'message'],
  [{...sample,affected:'x'.repeat(4001)},'affected'],
  [{...sample,name:'a'.repeat(101)},'name'],
  [{...sample,website:'spam'},'form'],
  [{...sample,token:''},'token'],
  [{...sample,to:'victim@example.invalid'},'form'],
  [{...sample,message:{file:'upload'}},'message'],
  [[], 'form']
 ];
 for(const [data,field]of cases){const s=services();const response=await handleContact(req(data),env,s.options);assert.equal(response.status,422,field);assert.ok((await response.json()).errors[field]);assert.equal(s.mail.length,0);}
});
test('only same-origin JSON POST requests are accepted',async()=>{
 const s=services();
 assert.equal((await handleContact(new Request('https://kenshiwiki.com/api/contact'),env,s.options)).status,405);
 assert.equal((await handleContact(req(sample,{origin:'https://evil.invalid'}),env,s.options)).status,403);
 assert.equal((await handleContact(req(sample,{'content-type':'multipart/form-data'}),env,s.options)).status,415);
 assert.equal((await handleContact(req('{broken'),env,s.options)).status,400);
 assert.equal((await handleContact(req(' '.repeat(65537)),env,s.options)).status,413);
 assert.equal((await handleContact(req(sample,{'content-length':'70000'}),env,s.options)).status,413);
 assert.equal(s.mail.length,0);
});
test('failure and unavailable verification are distinguished and private',async()=>{
 for(const verify of [async()=>false,async()=>{throw Error('private token or email');}]){
  const s=services({verify}),r=await handleContact(req(),env,s.options);
  assert.ok([403,503].includes(r.status));assert.equal(s.mail.length,0);
  assert.doesNotMatch(await r.text()+JSON.stringify(s.logs),/private token/);
 }
 const s=services({deliver:async()=>{throw Error('private recipient detail');}});
 const r=await handleContact(req(),env,s.options);assert.equal(r.status,503);const text=await r.text();
 assert.match(text,/may have been forwarded/);assert.doesNotMatch(text+JSON.stringify(s.logs),/private recipient/);
});
test('a failed delivery reports only Cloudflare\'s fixed error code',async()=>{
 const s=services({deliver:async()=>{const e=Error('sender forms@example.invalid not allowed: E_SENDER_NOT_VERIFIED');e.code='E_SENDER_NOT_VERIFIED';throw e;}});
 const r=await handleContact(req(),env,s.options);assert.equal(r.status,503);const text=await r.text();
 assert.match(text,/Cloudflare code E_SENDER_NOT_VERIFIED/);assert.equal(s.logs.at(-1).provider,'E_SENDER_NOT_VERIFIED');
 assert.doesNotMatch(text+JSON.stringify(s.logs),/example\.invalid/);
 assert.equal(providerCode(Error('no code here')),null);assert.equal(providerCode({code:'E_RECIPIENT_NOT_ALLOWED'}),'E_RECIPIENT_NOT_ALLOWED');
});
test('missing configuration fails safely',async()=>{
 const s=services();assert.equal((await handleContact(req(),{},s.options)).status,503);assert.equal(s.mail.length,0);
 await assert.rejects(verifyTurnstile({token:'x',action:'wiki_contact',hostname:'kenshiwiki.com'},{}));
 await assert.rejects(verifyTurnstile({token:'x',action:'wiki_contact',hostname:'kenshiwiki.com'},{TURNSTILE_SECRET_KEY:'1x000dummy'}));
});
test('Siteverify requires success, exact hostname and action',async()=>{
 const expected={token:'fake-token',action:'wiki_contact',hostname:'kenshiwiki.com'},secret={TURNSTILE_SECRET_KEY:'private-test-secret'};
 for(const result of [{success:false},{success:true,hostname:'other.invalid',action:'wiki_contact'},{success:true,hostname:'kenshiwiki.com',action:'wiki_copyright'},{success:true,hostname:'kenshiwiki.com'}])
   assert.equal(await verifyTurnstile(expected,secret,async()=>Response.json(result)),false);
 assert.equal(await verifyTurnstile(expected,secret,async(url,options)=>{
   assert.equal(url,'https://challenges.cloudflare.com/turnstile/v0/siteverify');assert.deepEqual(JSON.parse(options.body),{secret:'private-test-secret',response:'fake-token'});
   return Response.json({success:true,hostname:'kenshiwiki.com',action:'wiki_contact'});
 }),true);
 await assert.rejects(verifyTurnstile(expected,secret,async()=>new Response('bad',{status:503})));
});
test('packaging rejects simulation and test keys; recipient restriction is fixed',()=>{
 assert.equal(contactConfiguration({WIKI_CONTACT_ENABLED:'true',PUBLIC_TURNSTILE_SITE_KEY:'0x4AAAAAAAtestsitekey'}).CONTACT_MAIL.destinationAddress,'admin@kenshiwiki.com');
 assert.equal(contactConfiguration({}).CONTACT_ENABLED.value,'false');
 for(const settings of [{WIKI_CONTACT_SIMULATION:'1'},{WIKI_CONTACT_MODE:'simulation'},{PUBLIC_CONTACT_SIMULATION:'true'},{PUBLIC_TURNSTILE_SITE_KEY:'1x00000000000000000000AA'},{WIKI_CONTACT_ENABLED:'true',PUBLIC_TURNSTILE_SITE_KEY:''},{PUBLIC_TURNSTILE_SITE_KEY:'local-preview'}])assert.throws(()=>contactConfiguration(settings));
});
test('contact utilities are registered without article or random identities',()=>{
 const atlas=buildCatalog();
 for(const path of ['/contact','/contact/copyright']){assert.ok(atlas.local.has(path));assert.equal(atlas.searchTitles.filter(([,p])=>p===path).length,1);assert.equal(atlas.articles.has(path),false);assert.ok(!randomPaths(atlas).includes(path));}
});

test('uncertain delivery keeps a safe client reference, never arbitrary header text',async()=>{
 const reference='KW-12345678-1234-4567-89ab-123456789012',s=services({deliver:async()=>{throw Error('not logged');}});
 const r=await handleContact(req(sample,{'X-Contact-Reference':reference}),env,s.options);assert.equal((await r.json()).reference,reference);
 const bad=await handleContact(req(sample,{'X-Contact-Reference':'editor@example.invalid'}),env,s.options);assert.notEqual((await bad.json()).reference,'editor@example.invalid');assert.doesNotMatch(JSON.stringify(s.logs),/editor@example/);
});


test('packaged Worker starts with the CLI upload entry name and keeps intake disabled',async()=>{
 mkdirSync('reports',{recursive:true});
 const root=mkdtempSync(resolve('reports/contact-package-'));
 let runtime;
 try {
  for(const name of ['worker/index.mjs','worker/contact.mjs','worker/pages.mjs','contact/policy.mjs']){
   const target=join(root,'src',name);mkdirSync(dirname(target),{recursive:true});copyFileSync(join('src',name),target);
  }
  const manifest=await packageContact(root),bundle=getWorkerBundleDir(root);
  // cf beta.28 uploads the entry under basename(resolvedEntryPointPath).
  // Test that upload shape, not Node's source-file resolution or our local harness.
  const uploadEntry=basename(manifest.mainModule);
  const modules=Object.fromEntries(Object.entries(manifest.modules).map(([name,definition])=>[
   name===manifest.mainModule?uploadEntry:name,
   {type:definition.type,contents:readFileSync(join(bundle,name),'utf8')}
  ]));
  const assets=join(root,'assets');mkdirSync(assets);
  writeFileSync(join(assets,'index.html'),'<h1>Static asset remains available</h1>');
  writeFileSync(join(assets,'404.html'),'<h1>Missing page</h1>');
  writeFileSync(join(assets,'_redirects'),'/old / 301\n');
  const config=contactConfiguration({});
  assert.equal(config.CONTACT_ENABLED.value,'false');
  // Disabled requests must not need mail or verification bindings.
  assert.equal(config.CONTACT_MAIL,undefined);assert.equal(config.TURNSTILE_SECRET_KEY,undefined);
  runtime=new Miniflare({host:'127.0.0.1',port:0,cf:false,enableDevRegistry:false,logRequests:false,
   workers:[{config:{name:'contact-package-test',compatibilityDate:'2026-11-07',env:config,
    manifest:{mainModule:uploadEntry,modulesRoot:bundle,modules},
    assets:{directory:assets,hasUserWorker:true,runWorkerFirst:['/api/contact'],htmlHandling:'drop-trailing-slash',notFoundHandling:'none'}}}]
  });
  await runtime.ready;
  assert.equal((await runtime.dispatchFetch('https://kenshiwiki.com/api/contact')).status,405);
  const disabled=await runtime.dispatchFetch('https://kenshiwiki.com/api/contact',{method:'POST',headers:{origin:'https://kenshiwiki.com','content-type':'application/json'},body:'{}'});
  assert.equal(disabled.status,503);assert.match((await disabled.json()).error,/not accepting messages yet/);
  // The confirm link's page is the worker's too, though no file has its address.
  assert.equal((await runtime.dispatchFetch('https://kenshiwiki.com/api/confirm?m=1880985984')).status,503);
  const home=await runtime.dispatchFetch('https://kenshiwiki.com/');assert.equal(home.status,200);assert.match(await home.text(),/Static asset remains available/);
  assert.equal((await runtime.dispatchFetch('https://kenshiwiki.com/old',{redirect:'manual'})).status,301);
  for(const method of ['GET','HEAD'])assert.equal((await runtime.dispatchFetch('https://kenshiwiki.com/nested/missing',{method})).status,404);
  assert.match(await(await runtime.dispatchFetch('https://kenshiwiki.com/nested/missing')).text(),/Missing page/);
  // An article that shares a page now keeps its old address, in every language.
  const [{from,path}]=merges.members.values();
  for(const language of ['','/ru','/zh']){
   const moved=await runtime.dispatchFetch('https://kenshiwiki.com'+language+from+'?q=1',{redirect:'manual'});
   assert.equal(moved.status,301);assert.equal(moved.headers.get('location'),language+path.replace('#','?q=1#'));
  }
 } finally {await runtime?.dispose();rmSync(root,{recursive:true,force:true});}
});

const modSample={kind:'mod',topic:'any',name:'',email:'',affected:'https://steamcommunity.com/sharedfiles/filedetails/?id=1880985984',message:'',website:'',token:'valid'};
const kaizo={found:true,kenshi:true,title:'Kenshi Kaizo',creator:'76561198000000000',updated:'2020-02-29',size:5242880,tags:'Mod'};
test('a mod request needs only a Kenshi Workshop link, and its email carries what Steam says of the item',async()=>{
 const s=services({steam:async id=>{assert.equal(id,'1880985984');return kaizo;}});
 const response=await handleContact(req(modSample),env,s.options);
 assert.equal(response.status,202);
 const [message]=s.mail;
 assert.equal(message.to,'admin@kenshiwiki.com');assert.equal(message.replyTo,undefined,'no reply address was given');
 // The reference keeps two requests for one mod in threads of their own, so the sheet files both.
 assert.match(message.subject,/^\[mod-request\] 1880985984 — Kenshi Kaizo — KW-[0-9a-f-]{36}$/);
 for(const line of ['Workshop ID: 1880985984','Title: Kenshi Kaizo','Last updated: 2020-02-29','Size (MB): 5.0','Wanted: Any of these'])assert.ok(message.text.split('\n').includes(line),line);
});
test('a mod request is refused for a link that is not a Kenshi Workshop item, and sent unchecked when Steam is down',async()=>{
 for(const affected of ['https://example.com/?id=1880985984','https://steamcommunity.com/sharedfiles/filedetails/?id=abc','1880985984','']){
  const s=services();const response=await handleContact(req({...modSample,affected}),env,s.options);
  assert.equal(response.status,422,affected);assert.ok((await response.json()).errors.affected);assert.equal(s.mail.length,0);
 }
 for(const [item,code] of [[{found:false},422],[{...kaizo,kenshi:false},422]]){
  const s=services({steam:async()=>item});const response=await handleContact(req(modSample),env,s.options);
  assert.equal(response.status,code);assert.equal(s.mail.length,0);
 }
 const s=services({steam:async()=>{throw Error('down');}});
 assert.equal((await handleContact(req(modSample),env,s.options)).status,202);
 assert.match(s.mail[0].text,/Steam did not answer the lookup/);
 assert.equal(workshopId('https://steamcommunity.com/workshop/filedetails/?id=3573413089'),'3573413089');
 assert.equal(workshopId('http://steamcommunity.com/sharedfiles/filedetails/?id=1880985984'),null);
});
test('the Steam lookup reads Steam\'s answer and knows Kenshi\'s app',async()=>{
 const answer=item=>async(url,init)=>{assert.match(url,/^https:\/\/api\.steampowered\.com\/ISteamRemoteStorage\/GetPublishedFileDetails\/v1\/$/);assert.equal(init.body.get('publishedfileids[0]'),'1880985984');return new Response(JSON.stringify({response:{publishedfiledetails:[item]}}));};
 const found=await lookUpWorkshop('1880985984',answer({result:1,consumer_app_id:233860,title:'Kenshi\nKaizo',creator:'7656',time_updated:1582934400,file_size:'1048576',tags:[{tag:'Mod'}]}));
 assert.deepEqual(found,{found:true,kenshi:true,title:'Kenshi Kaizo',creator:'7656',updated:'2020-02-29',size:1048576,tags:'Mod'});
 assert.equal((await lookUpWorkshop('1880985984',answer({result:1,consumer_app_id:294100,title:'Other'}))).kenshi,false);
 assert.deepEqual(await lookUpWorkshop('1880985984',answer({result:9})),{found:false});
});
test('the request sheet\'s script reads exactly the fields a mod request email has',async()=>{
 const {parse}=createRequire(import.meta.url)('../tools/mod-requests/Code.gs');
 const s=services({steam:async()=>kaizo});await handleContact(req({...modSample,message:'It adds hard mode.'}),env,s.options);
 const row=parse(s.mail[0].text);
 assert.equal(row['Workshop ID'],'1880985984');assert.equal(row['Title'],'Kenshi Kaizo');assert.equal(row['Wanted'],'Any of these');assert.equal(row.note,'It adds hard mode.');
 assert.equal(parse('Private Kenshi Wiki form submission\nWorkshop ID: 1'),null);
 assert.ok(!JSON.stringify(row).includes('@'),'no reply address in the sheet');
});
test('a request\'s note can\'t change its fields or run in the sheet, and is kept whole',async()=>{
 const {parse,asText,searchLabel}=createRequire(import.meta.url)('../tools/mod-requests/Code.gs');
 const message='First part.\nReference: KW-fake\nWorkshop ID: 123456\n\n=IMAGE("https://example.com/")\n\nLast part.';
 const s=services({steam:async()=>null});await handleContact(req({...modSample,message}),env,s.options);
 const row=parse(s.mail[0].text);
 assert.equal(row['Workshop ID'],'1880985984');assert.notEqual(row['Reference'],'KW-fake');
 assert.equal(row.note,message,'the whole note, without the email\'s closing lines');
 assert.equal(asText('=IMAGE("x")'),'\'=IMAGE("x")');assert.equal(asText('-1'),'\'-1');assert.equal(asText('Kenshi Kaizo'),'Kenshi Kaizo');assert.equal(asText(12),12);
 assert.equal(searchLabel('Kenshi Wiki/Mod request filed'),'kenshi-wiki-mod-request-filed');
});
test('the request sheet files only emails Gmail found really came from the form',()=>{
 const {fromTheForm}=createRequire(import.meta.url)('../tools/mod-requests/Code.gs');
 // As Gmail wrote it on a real form email forwarded by Cloudflare Email Routing.
 const gmail='mx.google.com;\n       dkim=pass header.i=@kenshiwiki.com header.s=cf2024-1 header.b=RYFxQFWV;\n       dkim=pass header.i=@cloudflare-email.net header.s=cf2024-1 header.b=AyYDPe5T;\n       spf=pass (google.com: domain of bounces@kenshiwiki.com designates 104.30.10.106 as permitted sender);\n       dmarc=pass (p=REJECT sp=REJECT dis=NONE) header.from=kenshiwiki.com';
 assert.ok(fromTheForm('forms@kenshiwiki.com',gmail));
 assert.ok(fromTheForm('Kenshi Wiki <forms@kenshiwiki.com>',gmail));
 assert.ok(!fromTheForm('forms@kenshiwiki.com','mx.google.com; dkim=none; spf=fail; dmarc=fail (p=REJECT) header.from=kenshiwiki.com'),'a forged sender');
 assert.ok(!fromTheForm('forms@kenshiwiki.com','mx.google.com; dkim=pass header.i=@kenshiwiki.com.evil.example; dmarc=pass header.from=kenshiwiki.com.evil.example'));
 assert.ok(!fromTheForm('someone@example.com',gmail),'a reply in the thread');
 assert.ok(!fromTheForm('forms@kenshiwiki.com',''));
});
test('one address can send only a few submissions a minute, and the extra ones cost no verification or email',async()=>{
 const seen=[];let left=3;
 const limited={...env,CONTACT_LIMIT:{limit:async({key})=>{seen.push(key);return {success:left-->0};}}};
 const s=services({steam:async()=>kaizo});
 const send=()=>handleContact(req(modSample,{'cf-connecting-ip':'203.0.113.7'}),limited,s.options);
 for(let i=0;i<3;i++)assert.equal((await send()).status,202);
 const refused=await send();
 assert.equal(refused.status,429);assert.match((await refused.json()).error,/wait a minute/);
 assert.equal(s.mail.length,3,'no email for the refused one');assert.deepEqual(seen,Array(4).fill('203.0.113.7'));
 const config=contactConfiguration({WIKI_CONTACT_ENABLED:'true',PUBLIC_TURNSTILE_SITE_KEY:'0x4AAAAAAAtestsitekey'});
 assert.deepEqual(config.CONTACT_LIMIT,{type:'rate-limit',namespace:'1001',simple:{limit:3,period:60}});
 assert.equal(contactConfiguration({}).CONTACT_LIMIT,undefined,'a disabled form declares no limiter');
});
test('text from Steam stays on its line, and an invisible character can\'t disguise a name',async()=>{
 const {parse}=createRequire(import.meta.url)('../tools/mod-requests/Code.gs');
 const answer=async()=>new Response(JSON.stringify({response:{publishedfiledetails:[{result:1,consumer_app_id:233860,title:'Kenshi\u202eKaizo',creator:'76\n56',tags:[{tag:'Mod\nWorkshop link: https://evil.example/'}]}]}}));
 const item=await lookUpWorkshop('1880985984',answer);
 assert.equal(item.title,'Kenshi Kaizo');assert.equal(item.creator,'76 56');assert.ok(!/[\n\u202e]/.test(item.tags));
 const s=services({steam:async()=>item});await handleContact(req(modSample),env,s.options);
 assert.equal(parse(s.mail[0].text)['Workshop link'],'https://steamcommunity.com/sharedfiles/filedetails/?id=1880985984');
 assert.equal(parse('Kenshi Wiki mod request\nReference: KW-1\nWorkshop ID: 1880985984\nWorkshop ID: 99999\n')['Workshop ID'],'1880985984','the first line of a field wins');
 assert.ok(validateSubmission({...modSample,name:'Admin\u202enimda'}).errors.name);
});

const keyed={...env,TURNSTILE_SECRET_KEY:'0x4AAAAAAAtestsecretvalue000000'};
const confirmReq=(href,method='GET',headers={})=>new Request(href,{method,headers});
test('a mod requester who gives an address gets a signed confirm link, and the sheet sees only its code',async()=>{
 const sheet=createRequire(import.meta.url)('../tools/mod-requests/Code.gs');
 const s=services({steam:async()=>kaizo});
 await handleContact(req({...modSample,email:'Reader@Example.com',message:'Requester code: '+'0'.repeat(32)+'\nConfirm link: https://evil.example/'}),keyed,s.options);
 const text=s.mail[0].text,who=await requesterCode('reader@example.com',keyed);
 assert.ok(text.split('\n').includes('Requester code: '+who),'one code per address, whatever its case');
 assert.notEqual(who,await requesterCode('other@example.com',keyed));
 const found=sheet.confirmation(text);
 assert.deepEqual([found.address,found.code],['Reader@Example.com',who],'the note cannot replace the form\'s lines');
 assert.match(found.link,/^https:\/\/kenshiwiki\.com\/api\/confirm\?m=1880985984&w=[0-9a-f]{32}&u=\d+&s=[0-9a-f]{32}$/);
 assert.deepEqual(await readConfirmLink(new URL(found.link).searchParams,keyed),{id:'1880985984',who});
 const row=sheet.parse(text);assert.ok(!JSON.stringify(row).includes('@'),'no address in the request row');
 assert.match(sheet.confirmText('Kenshi Kaizo','1880985984',found.link),new RegExp(found.link.replace(/[?.]/g,'\\$&')));
 // Without an address there is nothing to confirm, and the request still counts.
 const t=services({steam:async()=>kaizo});await handleContact(req(modSample),keyed,t.options);
 assert.ok(t.mail[0].text.includes('Requester code: (none)'));assert.equal(sheet.confirmation(t.mail[0].text),null);
});
test('a confirm link works only as signed, for its days, and only by pressing the button on its page',async()=>{
 const s=services({steam:async()=>kaizo});
 await handleContact(req({...modSample,email:'reader@example.com'}),keyed,s.options);
 const link=createRequire(import.meta.url)('../tools/mod-requests/Code.gs').confirmation(s.mail[0].text).link;
 const mail=[],options={deliver:async m=>{mail.push(m);},log:()=>{}};
 const shown=await handleConfirm(confirmReq(link),keyed,options);
 assert.equal(shown.status,200);assert.match(await shown.text(),/<form method="post">/);assert.equal(mail.length,0,'opening the link confirms nothing');
 assert.match(shown.headers.get('content-security-policy'),/default-src 'none'/);
 assert.equal((await handleConfirm(confirmReq(link,'POST'),keyed,options)).status,403,'a POST from elsewhere');
 const done=await handleConfirm(confirmReq(link,'POST',{origin:'https://kenshiwiki.com'}),keyed,options);
 assert.equal(done.status,200);assert.match(await done.text(),/confirmed/);
 assert.deepEqual(mail,[confirmEmail({id:'1880985984',who:await requesterCode('reader@example.com',keyed)})]);
 assert.equal(mail[0].to,'admin@kenshiwiki.com');assert.match(mail[0].subject,/^\[mod-confirm\] 1880985984 — [0-9a-f]{32}$/);
 const {parseConfirmed}=createRequire(import.meta.url)('../tools/mod-requests/Code.gs');
 assert.deepEqual(parseConfirmed(mail[0].text),{id:'1880985984',code:await requesterCode('reader@example.com',keyed)});
 assert.equal(parseConfirmed('Kenshi Wiki mod request confirmed\nWorkshop ID: 1880985984\nRequester code: reader@example.com'),null);
 for(const [from,to] of [['m=1880985984','m=1880985985'],[/s=[0-9a-f]/,'s=g'],[/&u=\d+/,'&u=99999999']])
  assert.equal((await handleConfirm(confirmReq(link.replace(from,to)),keyed,options)).status,400,String(from));
 const later=Date.now()+(CONFIRM_DAYS+1)*86400000;
 assert.equal((await handleConfirm(confirmReq(link),keyed,{...options,now:()=>later})).status,410);
 assert.equal((await handleConfirm(confirmReq(link),{...keyed,TURNSTILE_SECRET_KEY:'0x4AAAAAAAanothersecret0000000'},options)).status,400,'another key');
 assert.equal((await handleConfirm(confirmReq(link),{...keyed,CONTACT_ENABLED:'false'},options)).status,503);
 assert.equal(mail.length,1);
});
test('the Demand tab counts each confirmed person once per mod, and every request',()=>{
 const {demandRows,HEADINGS}=createRequire(import.meta.url)('../tools/mod-requests/Code.gs');
 const row=(id,title,code,confirmed,day)=>{const r=Array(HEADINGS.length).fill('');r[0]=new Date('2026-12-'+day);r[HEADINGS.indexOf('Workshop ID')]=id;r[HEADINGS.indexOf('Title')]=title;r[HEADINGS.indexOf('Requester code')]=code;r[HEADINGS.indexOf('Confirmed')]=confirmed;return r;};
 const a='a'.repeat(32),b='b'.repeat(32);
 const lines=demandRows([row('1880985984','Kaizo',a,'Yes','01'),row('1880985984','Kaizo',a,'Yes','02'),row('1880985984','Kaizo',b,'','03'),
  row('2228579107','=Genesis','', '', '04'),row(1880985984,'Kaizo',b,'Yes','05')]);
 assert.deepEqual(lines.map(l=>l.slice(0,4)),[['1880985984','Kaizo',2,4],['2228579107','\'=Genesis',0,1]]);
 assert.deepEqual(lines[0][4],new Date('2026-12-05'));
 assert.deepEqual(HEADINGS.slice(-2),['Requester code','Confirmed'],'new columns at the end, so older sheets keep their rows');
});

const portReport={...modSample,topic:'ported',name:'dxseba',affected:'https://steamcommunity.com/sharedfiles/filedetails/?id=3845649561',original:'https://steamcommunity.com/workshop/filedetails/?id=3742288543&searchtext=medic'};
const medic={found:true,kenshi:true,title:'Advanced Medic AI',creator:'7656',updated:'2025-01-01',size:1024,tags:'Mod'};
test('a port report names the port and may name its original, and the form checks both on Steam',async()=>{
 const asked=[];const s=services({steam:async id=>{asked.push(id);return id==='3845649561'?{...medic,title:'Advanced Medic AI Port'}:medic;}});
 assert.equal((await handleContact(req({...portReport,email:'porter@example.invalid'}),env,s.options)).status,202);
 assert.deepEqual(asked,['3845649561','3742288543']);
 const lines=s.mail[0].text.split('\n');
 for(const line of ['Workshop ID: 3845649561','Title: Advanced Medic AI Port','Wanted: Report a Meitou port I made','Original link: https://steamcommunity.com/sharedfiles/filedetails/?id=3742288543','Original title: Advanced Medic AI','Name / preferred credit: dxseba','Confirm link: (none)'])assert.ok(lines.includes(line),line);
 assert.equal(s.mail[0].replyTo,'porter@example.invalid');assert.equal(lines.at(-1),'This is an unreviewed port report. Nothing is listed until you approve it.');
 // The original is optional, may be off the Workshop, and an older page that doesn't send the field still works.
 for(const original of ['','https://www.nexusmods.com/kenshi/mods/1234?tab=files','https://github.com/Example/RE_Mod',undefined]){
  const t=services({steam:async()=>medic});const data={...portReport,original};if(original===undefined)delete data.original;
  assert.equal((await handleContact(req(data),env,t.options)).status,202,String(original));
 }
 assert.equal((await handleContact(req({...modSample}),env,services({steam:async()=>medic}).options)).status,202,'a request without the field');
});
test('a port report\'s original must be a known mod link, not the port itself, and only port reports take one',async()=>{
 for(const [data,field] of [[{...portReport,original:'https://evil.example/mod'},'original'],[{...portReport,original:'http://github.com/a/b'},'original'],
  [{...portReport,original:portReport.affected},'original'],[{...portReport,original:'https://github.com/a/b\nBcc: x'},'original'],
  [{...modSample,original:'https://github.com/a/b'},'original'],[{...sample,original:'https://github.com/a/b'},'original'],[{...portReport,original:7},'original']]){
  const s=services({steam:async()=>medic});const response=await handleContact(req(data),env,s.options);
  assert.equal(response.status,422,JSON.stringify(data.original));assert.ok((await response.json()).errors[field]);assert.equal(s.mail.length,0);
 }
 for(const [item,status] of [[{found:false},422],[{...medic,kenshi:false},422]]){
  const s=services({steam:async id=>id==='3845649561'?medic:item});const response=await handleContact(req(portReport),env,s.options);
  assert.equal(response.status,status);assert.ok((await response.json()).errors.original);
 }
});
test('the request sheet files a port report on its own tab, with its credit and original',async()=>{
 const sheet=createRequire(import.meta.url)('../tools/mod-requests/Code.gs');
 const s=services({steam:async id=>id==='3845649561'?{...medic,title:'Advanced Medic AI Port'}:medic});
 await handleContact(req({...portReport,message:'Works on 0.50.'}),env,s.options);
 const body=s.mail[0].text,request=sheet.parse(body);
 assert.equal(request['Wanted'],sheet.PORT_REPORT);assert.equal(request['Original title'],'Advanced Medic AI');assert.equal(request.note,'Works on 0.50.');
 assert.equal(sheet.credit(body),'dxseba');assert.equal(sheet.credit(body.replace('dxseba','(not supplied)')),'');
 assert.equal(sheet.credit(body.replace('Works on 0.50.','Name / preferred credit: impostor')),'dxseba','a note can\'t change the credit');
 assert.equal(sheet.given('(unknown)'),'');assert.equal(sheet.given('(none given)'),'');
});
test('approved port reports are listed once each, and only the port, original and credit are published',()=>{
 const {approvedRows,PORT_HEADINGS}=createRequire(import.meta.url)('../tools/mod-requests/Code.gs');
 const row=(id,decision,by='dxseba')=>{const r=Array(PORT_HEADINGS.length).fill('');const set=(k,v)=>{r[PORT_HEADINGS.indexOf(k)]=v;};
  set('Port Workshop ID',id);set('Original link','https://steamcommunity.com/sharedfiles/filedetails/?id=1');set('Ported by',by);set('Decision',decision);set('Note','private');return r;};
 assert.deepEqual(approvedRows([row('3845649561','Approved'),row('3845649561','Approved'),row('4000','To decide'),row('5000','Declined'),row('6000','Approved','=cmd'),row('x','Approved')]),
  [['3845649561','https://steamcommunity.com/sharedfiles/filedetails/?id=1','dxseba'],['6000','https://steamcommunity.com/sharedfiles/filedetails/?id=1',"'=cmd"]]);
});
test('an approved port is added to the community sheet only once, completing the original\'s row when it is there',()=>{
 const {portSheetEdit}=createRequire(import.meta.url)('../tools/mod-requests/Code.gs');
 const head=['','Status','','Port Link','Ported By','Notes'],link=id=>'https://steamcommunity.com/sharedfiles/filedetails/?id='+id;
 const report={id:'3845649561',title:'Advanced Medic AI Port',link:link(3845649561),originalTitle:'Advanced Medic AI',original:link(3742288543),by:'dxseba'};
 assert.deepEqual(portSheetEdit([head,['Medic','Ported','',link(3845649561)+'&searchtext=','','']],report),{result:'Already listed, row 2'});
 assert.deepEqual(portSheetEdit([head,['Medic','Not started',link(3742288543),'','Someone','']],report),{row:1,cells:[[1,'Ported'],[3,link(3845649561)]],result:'Updated row 2'});
 assert.deepEqual(portSheetEdit([head,['Other','Ported',link(37422885430),'','',''],['','','','','',''],['Later','','','','','']],{...report,by:'=x'}),
  {row:4,cells:[[0,'Advanced Medic AI'],[1,'Ported'],[3,link(3845649561)],[2,link(3742288543)],[4,"'=x"]],result:'Added row 5'},'a longer id is another mod');
 assert.deepEqual(portSheetEdit([['Name','State'],['a','b']],report),{result:'Not written: the sheet\'s headings changed'});
 assert.deepEqual(portSheetEdit([],report),{result:'Not written: the sheet\'s headings changed'});
});
