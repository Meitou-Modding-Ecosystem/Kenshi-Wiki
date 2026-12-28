import {CONTACT_RECIPIENT,CONTACT_SENDER,CONFIRM_ENDPOINT,MAX_BODY_BYTES,fields,optionalFields,forms,workshopId,originalLink,PORT_REPORT,KENSHI_APP} from '../contact/policy.mjs';
const headers={'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex'};
const reply=(status,body)=>new Response(JSON.stringify(body),{status,headers});
const controls=/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u;
const oneLine=/[\r\n\u0000-\u001f\u007f\u2028\u2029]/u;
// Invisible format characters (right-to-left override, zero-width) can make a name or a Steam title look like something else.
const hidden=/[\p{Cf}\u2028\u2029]/u;
/** Text from Steam on one line, without control or invisible characters. */
const steamText=(value,max)=>String(value??'').replace(/[\r\n\u0000-\u001f\u007f\u2028\u2029]|\p{Cf}/gu,' ').slice(0,max);
export function validateSubmission(input){
  if(!input||typeof input!=='object'||Array.isArray(input))return {errors:{form:'Send the form as a JSON object.'}};
  if(Object.keys(input).some(k=>!['kind','topic',...Object.keys(fields),...Object.keys(optionalFields)].includes(k)))return {errors:{form:'Unexpected form fields. Reload the form and try again.'}};
  const errors={},data={};
  if(typeof input.kind!=='string'||!Object.hasOwn(forms,input.kind))errors.form='Choose a valid contact form.';
  else {data.kind=input.kind;if(typeof input.topic!=='string'||!Object.hasOwn(forms[input.kind].topics,input.topic))errors.topic='Choose a listed topic.';else data.topic=input.topic;}
  for(const [key,max] of Object.entries(fields)){
    if(typeof input[key]!=='string'){errors[key]='Use plain text in this field.';continue;}
    if(input[key].length>max||controls.test(input[key])){errors[key]='This field is too long or contains unsupported characters.';continue;}
    data[key]=input[key].trim();
  }
  for(const [key,max] of Object.entries(optionalFields)){
    const value=input[key]??'';
    if(typeof value!=='string'||value.length>max||oneLine.test(value)||hidden.test(value)){errors[key]='Use a single link in this field.';continue;}
    data[key]=value.trim();
  }
  if(data.name&&(oneLine.test(input.name)||hidden.test(input.name)))errors.name='Use a single line for your name or preferred credit.';
  const optionalEmail=data.kind==='mod'&&!data.email;
  if(!optionalEmail&&(!data.email||/^\.|\.@|\.\./.test(data.email)||data.email.split('@')[0].length>64||data.email.split('@').slice(1).join('@').split('.').some(label=>label.length>63)||oneLine.test(input.email??'')||!/^[-A-Za-z0-9.!#$%&'*+/=?^_`{|}~]+@[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?)+$/.test(data.email)))errors.email='Enter a valid reply email address.';
  if(!data.message&&data.kind!=='mod')errors.message='Explain your question, proposal or concern.';
  if(data.kind==='mod'&&!workshopId(data.affected))errors.affected='Paste the mod\'s Steam Workshop link, such as https://steamcommunity.com/sharedfiles/filedetails/?id=1880985984.';
  // A port report names the port as its Workshop link, and may name the original mod it ports; no other topic takes an original.
  const report=data.kind==='mod'&&data.topic===PORT_REPORT;
  if(data.original&&!report)errors.original='Leave this field empty unless you are reporting a port.';
  else if(data.original&&!originalLink(data.original))errors.original='Paste the original mod\'s Steam Workshop, Nexus Mods or GitHub link.';
  else if(data.original&&workshopId(data.original)&&workshopId(data.original)===workshopId(data.affected))errors.original='Paste the original mod here, and your port above.';
  if(data.kind==='copyright'&&!data.affected)errors.affected='Identify the affected wiki URL or file.';
  if(!data.token)errors.token='Complete the verification before sending.';
  if(data.website)errors.form='The submission could not be accepted.';
  return {data,errors};
}
async function readBounded(request){
  if(Number(request.headers.get('content-length'))>MAX_BODY_BYTES)throw new RangeError('body');
  const reader=request.body?.getReader();if(!reader)throw new SyntaxError('body');
  const chunks=[];let size=0;
  try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>MAX_BODY_BYTES){await reader.cancel();throw new RangeError('body');}chunks.push(value);}}
  finally{reader.releaseLock();}
  const bytes=new Uint8Array(size);let offset=0;for(const c of chunks){bytes.set(c,offset);offset+=c.byteLength;}
  return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
}
export async function verifyTurnstile({token,action,hostname},env,fetcher=fetch){
  const secret=env.TURNSTILE_SECRET_KEY;
  if(!secret||/^[123]x0/.test(secret))throw Error('verification_configuration');
  const response=await fetcher('https://challenges.cloudflare.com/turnstile/v0/siteverify',{
    method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({secret,response:token}),signal:AbortSignal.timeout(10000)
  });
  if(!response.ok)throw Error('verification_unavailable');
  const result=await response.json();
  return result.success===true&&result.action===action&&result.hostname===hostname;
}
// Only Cloudflare's fixed error codes (E_SENDER_NOT_VERIFIED and the like) leave the handler, never an error's free text.
export function providerCode(error){
  const code=[error?.code,String(error?.message??'')].map(value=>String(value??'').match(/\bE_[A-Z][A-Z_]{2,40}\b/)?.[0]).find(Boolean);
  return code??null;
}
/** What Steam says of a requested Workshop item, through its public API (no key). Throws when Steam cannot be asked. */
export async function lookUpWorkshop(id,fetcher=fetch){
  const body=new URLSearchParams({itemcount:'1','publishedfileids[0]':id});
  const response=await fetcher('https://api.steampowered.com/ISteamRemoteStorage/GetPublishedFileDetails/v1/',{method:'POST',body,signal:AbortSignal.timeout(10000)});
  if(!response.ok)throw Error('steam_unavailable');
  const item=(await response.json())?.response?.publishedfiledetails?.[0];
  if(!item||item.result!==1)return {found:false};
  const app=Number(item.consumer_app_id||item.creator_app_id);
  return {found:true,kenshi:app===KENSHI_APP,title:steamText(item.title,200),creator:steamText(item.creator,40),
    updated:item.time_updated?new Date(item.time_updated*1000).toISOString().slice(0,10):'',size:Number(item.file_size)||0,
    tags:(item.tags??[]).map(tag=>steamText(tag?.tag,60).trim()).filter(Boolean).join(', ').slice(0,300)};
}
/** A mod request's email: fixed "Key: value" lines that the request sheet's script reads (docs/mod-requests.md). */
function modEmail(data,reference,item,confirm,original){
  const id=workshopId(data.affected),wanted=forms.mod.topics[data.topic],link=data.original?originalLink(data.original):'';
  // A port report also names the mod it ports, which the request sheet files with it (docs/mod-requests.md "Port reports").
  const ported=data.topic===PORT_REPORT?['Original link: '+(link||'(none given)'),'Original title: '+(original?.title||'(unknown)')]:[];
  return {from:CONTACT_SENDER,to:CONTACT_RECIPIENT,...(data.email?{replyTo:data.email}:{}),
    subject:'[mod-request] '+id+' — '+(item?.title||'(Steam did not answer)')+' — '+reference,
    text:['Kenshi Wiki mod request','Reference: '+reference,'Workshop ID: '+id,'Workshop link: https://steamcommunity.com/sharedfiles/filedetails/?id='+id,
      'Title: '+(item?.title||'(unknown)'),'Author Steam ID: '+(item?.creator||'(unknown)'),'Last updated: '+(item?.updated||'(unknown)'),
      'Size (MB): '+(item?.size?(item.size/1048576).toFixed(1):'(unknown)'),'Tags: '+(item?.tags||'(none)'),'Wanted: '+wanted,...ported,
      'Reply address: '+(data.email||'(none given)'),'Requester code: '+(confirm?.who||'(none)'),'Confirm link: '+(confirm?.url||'(none)'),'Name / preferred credit: '+(data.name||'(not supplied)'),'','Note:',data.message||'(none)','',
      ...(item?[]:['Steam did not answer the lookup, so the item is unchecked.']),
      data.topic===PORT_REPORT?'This is an unreviewed port report. Nothing is listed until you approve it.':'This is an unreviewed request. Nothing is added to the wiki until you approve it.'].join('\n')};
}
export function emailFor(data,reference,item,confirm,original){
  if(data.kind==='mod')return modEmail(data,reference,item,confirm,original);
  return {from:CONTACT_SENDER,to:CONTACT_RECIPIENT,replyTo:data.email,
    subject:'[Kenshi Wiki] '+forms[data.kind].topics[data.topic]+' — '+reference,
    text:['Private Kenshi Wiki form submission','Reference: '+reference,
      'Topic: '+forms[data.kind].topics[data.topic],'Name / preferred credit: '+(data.name||'(not supplied)'),
      'Reply address: '+data.email,'','Affected URL or file:',data.affected||'(not supplied)','',
      'Message:',data.message,'','This is an unreviewed submission. Links and claims are supplied by the sender.',
      'Submission does not publish content or authorize removal.'].join('\n')};
}
export async function handleContact(request,env,services={}){
  const requestedReference=request.headers.get('X-Contact-Reference');
  const reference=/^KW-[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(requestedReference??'')?requestedReference:'KW-'+crypto.randomUUID();
  const log=services.log??(record=>console.log(JSON.stringify(record)));
  const finish=(status,code,body={},provider)=>{log({event:'contact',reference,status,code,...(provider?{provider}:{})});return reply(status,{reference,...body});};
  if(request.method!=='POST')return new Response(JSON.stringify({error:'Use the contact form to send a message.'}),{status:405,headers:{...headers,Allow:'POST'}});
  const origin=env.CONTACT_ORIGIN||'https://kenshiwiki.com';
  if(new URL(request.url).origin!==origin||request.headers.get('origin')!==origin)return finish(403,'origin',{error:'Open the form on Kenshi Wiki before sending.'});
  if(env.CONTACT_ENABLED!=='true')return finish(503,'disabled',{error:'The form is not accepting messages yet. Please email admin@kenshiwiki.com.'});
  if(request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json')return finish(415,'content_type',{error:'Send plain text through the contact form; attachments are not supported.'});
  let input;try{input=await readBounded(request);}catch(error){return finish(error instanceof RangeError?413:400,'invalid_body',{error:error instanceof RangeError?'The message exceeds the 64 KiB limit.':'The form data could not be read.'});}
  const {data,errors}=validateSubmission(input);
  if(Object.keys(errors).length)return finish(422,'validation',{error:'Please check the highlighted fields.',errors});
  // One address may send a few submissions a minute (CONTACT_LIMIT); more wait, and cost no verification or email.
  if(env.CONTACT_LIMIT&&!(await env.CONTACT_LIMIT.limit({key:request.headers.get('cf-connecting-ip')||'unknown'})).success)
    return finish(429,'rate_limited',{error:'Too many messages from your connection in the last minute. Your text is still here; wait a minute and send it again.'});
  let verified;
  try{verified=await (services.verify??verifyTurnstile)({token:data.token,action:forms[data.kind].action,hostname:new URL(origin).hostname},env);}
  catch{return finish(503,'verification_unavailable',{error:'Verification is unavailable. Your text is still here; try again or email admin@kenshiwiki.com.'});}
  if(!verified)return finish(403,'verification',{error:'Verification expired or did not pass. Please complete it again.',errors:{token:'Complete a fresh verification.'}});
  // A mod request names a Kenshi Workshop item: Steam is asked once the sender is verified, so the form cannot be used to query Steam freely.
  let item=null;
  if(data.kind==='mod'){
    try{item=await (services.steam??lookUpWorkshop)(workshopId(data.affected));}catch{item=null;}
    if(item&&!item.found)return finish(422,'validation',{error:'Please check the highlighted fields.',errors:{affected:'Steam has no public Workshop item with that link.'}});
    if(item&&!item.kenshi)return finish(422,'validation',{error:'Please check the highlighted fields.',errors:{affected:'That Workshop item is not a Kenshi mod.'}});
  }
  // A reported port's original on the Workshop is checked the same way, so the sheet gets its title.
  let original=null;
  const originalId=data.kind==='mod'&&data.original?workshopId(data.original):null;
  if(originalId){
    try{original=await (services.steam??lookUpWorkshop)(originalId);}catch{original=null;}
    if(original&&!original.found)return finish(422,'validation',{error:'Please check the highlighted fields.',errors:{original:'Steam has no public Workshop item with that link.'}});
    if(original&&!original.kenshi)return finish(422,'validation',{error:'Please check the highlighted fields.',errors:{original:'That Workshop item is not a Kenshi mod.'}});
  }
  // A requester who gave an address gets a link to confirm it from the sheet, which counts each person once (docs/mod-requests.md).
  let confirm=null;
  // A port report asks for nothing, so it is not counted.
  if(data.kind==='mod'&&data.topic!==PORT_REPORT&&data.email){try{confirm=await confirmLink(workshopId(data.affected),data.email,env,services.now?.());}catch{confirm=null;}}
  try{await (services.deliver??(message=>env.CONTACT_MAIL.send(message)))(emailFor(data,reference,item,confirm,original));}
  catch(error){const provider=providerCode(error);return finish(503,'delivery_unconfirmed',{error:'We could not confirm acceptance for forwarding. The message may have been forwarded. Keep this reference and use admin@kenshiwiki.com if needed; no automatic retry was made.'+(provider?' (Cloudflare code '+provider+')':'')},provider);}
  return finish(202,'accepted',{accepted:true,message:'Accepted for forwarding to the wiki maintainer. This does not confirm inbox delivery or completed review. No acknowledgment email will be sent, and there is no guaranteed response deadline.'});
}

// Confirm links: a requester's address is counted as a keyed code, never kept, and a link proves only that its address got the sheet's email.
const encoder=new TextEncoder(),DAY=86400000;
/** How many days a confirm link works. */
export const CONFIRM_DAYS=14;
const hex=bytes=>[...new Uint8Array(bytes)].map(b=>b.toString(16).padStart(2,'0')).join('');
async function hmac(key,text){
  const imported=await crypto.subtle.importKey('raw',key,{name:'HMAC',hash:'SHA-256'},false,['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC',imported,encoder.encode(text)));
}
// Derived from the Turnstile secret under a label of its own, so no second secret needs keeping and the two uses stay apart.
async function confirmKey(env){
  const secret=env.TURNSTILE_SECRET_KEY;
  if(!secret)throw Error('confirm_configuration');
  return hmac(encoder.encode(secret),'kenshi-wiki mod-request confirm v1');
}
/** An address as the sheet counts it: a keyed code that can't be turned back into the address or guessed from it without the key. */
export async function requesterCode(email,env){
  return hex(await hmac(await confirmKey(env),'requester\n'+email.trim().toLowerCase())).slice(0,32);
}
const signature=async(id,who,until,env)=>hex(await hmac(await confirmKey(env),'confirm\n'+id+'\n'+who+'\n'+until)).slice(0,32);
/** The link a requester opens to confirm a request for mod id, and the code that counts them. */
export async function confirmLink(id,email,env,now=Date.now()){
  const who=await requesterCode(email,env),until=String(Math.floor(now/DAY)+CONFIRM_DAYS);
  const url=new URL(CONFIRM_ENDPOINT,env.CONTACT_ORIGIN||'https://kenshiwiki.com');
  url.search=new URLSearchParams({m:id,w:who,u:until,s:await signature(id,who,until,env)}).toString();
  return {who,url:url.href};
}
const same=(a,b)=>{let diff=a.length^b.length;for(let i=0;i<Math.min(a.length,b.length);i++)diff|=a.charCodeAt(i)^b.charCodeAt(i);return diff===0;};
/** What a confirm link names, if this site signed it: {id, who}, {expired:true} past its day, or null. */
export async function readConfirmLink(params,env,now=Date.now()){
  const [m,w,u,s]=['m','w','u','s'].map(key=>params.get(key)??'');
  if(!/^\d{4,12}$/.test(m)||!/^[0-9a-f]{32}$/.test(w)||!/^\d{1,8}$/.test(u)||!/^[0-9a-f]{32}$/.test(s))return null;
  if(!same(await signature(m,w,u,env),s))return null;
  return Number(u)<Math.floor(now/DAY)?{expired:true}:{id:m,who:w};
}
/** The email that tells the request sheet a requester confirmed: fixed lines, like a request's. */
export function confirmEmail({id,who}){
  return {from:CONTACT_SENDER,to:CONTACT_RECIPIENT,subject:'[mod-confirm] '+id+' — '+who,
    text:['Kenshi Wiki mod request confirmed','Workshop ID: '+id,'Requester code: '+who].join('\n')};
}
// The link's page holds only digits and hex from a checked link, so nothing a sender wrote reaches it.
const pageHeaders={'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex',
  'Referrer-Policy':'same-origin','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'"};
function confirmPage(status,title,text,button){
  const body='<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+title+
    ' · Kenshi Wiki</title><style>body{font:16px/1.5 system-ui,sans-serif;max-width:36rem;margin:3rem auto;padding:0 1rem;color:#222}button{font:inherit;padding:.5rem 1.2rem}</style></head><body><h1>'+title+'</h1><p>'+text+'</p>'+
    (button?'<form method="post"><button type="submit">'+button+'</button></form>':'')+'<p><a href="https://kenshiwiki.com/">Kenshi Wiki</a></p></body></html>';
  return new Response(body,{status,headers:pageHeaders});
}
/**
 * A confirm link: opening it shows a button, and only pressing it (a POST from this page) confirms, so a mail scanner that opens links
 * confirms nothing. Confirming emails the request sheet the mod and the requester's code.
 */
export async function handleConfirm(request,env,services={}){
  const log=services.log??(record=>console.log(JSON.stringify(record)));
  const finish=(code,...page)=>{log({event:'confirm',code});return confirmPage(...page);};
  if(!['GET','HEAD','POST'].includes(request.method))return new Response(null,{status:405,headers:{Allow:'GET, POST'}});
  if(env.CONTACT_ENABLED!=='true')return finish('disabled',503,'Not available','Confirming requests is not available right now.');
  const origin=env.CONTACT_ORIGIN||'https://kenshiwiki.com',url=new URL(request.url);
  if(url.origin!==origin)return finish('origin',403,'Not available','Open the link from your email.');
  let link;try{link=await readConfirmLink(url.searchParams,env,services.now?.());}catch{link=null;}
  if(link?.expired)return finish('expired',410,'Link expired','This link has expired. Send the request again to get a new one.');
  if(!link)return finish('invalid',400,'Link not valid','This confirmation link is not valid. Copy the whole link from the email.');
  if(request.method!=='POST')return finish('shown',200,'Confirm your request','Press the button to confirm that you asked Kenshi Wiki for Workshop mod '+link.id+'. It is counted once, however often you confirm.','Confirm my request');
  if(request.headers.get('origin')!==origin)return finish('origin',403,'Not available','Press the button on the confirmation page.');
  if(env.CONTACT_LIMIT&&!(await env.CONTACT_LIMIT.limit({key:request.headers.get('cf-connecting-ip')||'unknown'})).success)
    return finish('rate_limited',429,'Please wait','Too many confirmations from your connection in the last minute. Wait a minute and press the button again.','Confirm my request');
  try{await (services.deliver??(message=>env.CONTACT_MAIL.send(message)))(confirmEmail(link));}
  catch{return finish('delivery_unconfirmed',503,'Not confirmed yet','The confirmation could not be sent. Try again in a few minutes.','Confirm my request');}
  return finish('confirmed',200,'Request confirmed','Thank you. Your request for Workshop mod '+link.id+' is confirmed and counted.');
}
