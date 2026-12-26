import {CONTACT_RECIPIENT,CONTACT_SENDER,MAX_BODY_BYTES,fields,forms,workshopId,KENSHI_APP} from '../contact/policy.mjs';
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
  if(Object.keys(input).some(k=>!['kind','topic',...Object.keys(fields)].includes(k)))return {errors:{form:'Unexpected form fields. Reload the form and try again.'}};
  const errors={},data={};
  if(typeof input.kind!=='string'||!Object.hasOwn(forms,input.kind))errors.form='Choose a valid contact form.';
  else {data.kind=input.kind;if(typeof input.topic!=='string'||!Object.hasOwn(forms[input.kind].topics,input.topic))errors.topic='Choose a listed topic.';else data.topic=input.topic;}
  for(const [key,max] of Object.entries(fields)){
    if(typeof input[key]!=='string'){errors[key]='Use plain text in this field.';continue;}
    if(input[key].length>max||controls.test(input[key])){errors[key]='This field is too long or contains unsupported characters.';continue;}
    data[key]=input[key].trim();
  }
  if(data.name&&(oneLine.test(input.name)||hidden.test(input.name)))errors.name='Use a single line for your name or preferred credit.';
  const optionalEmail=data.kind==='mod'&&!data.email;
  if(!optionalEmail&&(!data.email||/^\.|\.@|\.\./.test(data.email)||data.email.split('@')[0].length>64||data.email.split('@').slice(1).join('@').split('.').some(label=>label.length>63)||oneLine.test(input.email??'')||!/^[-A-Za-z0-9.!#$%&'*+/=?^_`{|}~]+@[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?)+$/.test(data.email)))errors.email='Enter a valid reply email address.';
  if(!data.message&&data.kind!=='mod')errors.message='Explain your question, proposal or concern.';
  if(data.kind==='mod'&&!workshopId(data.affected))errors.affected='Paste the mod\'s Steam Workshop link, such as https://steamcommunity.com/sharedfiles/filedetails/?id=1880985984.';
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
function modEmail(data,reference,item){
  const id=workshopId(data.affected),wanted=forms.mod.topics[data.topic];
  return {from:CONTACT_SENDER,to:CONTACT_RECIPIENT,...(data.email?{replyTo:data.email}:{}),
    subject:'[mod-request] '+id+' — '+(item?.title||'(Steam did not answer)')+' — '+reference,
    text:['Kenshi Wiki mod request','Reference: '+reference,'Workshop ID: '+id,'Workshop link: https://steamcommunity.com/sharedfiles/filedetails/?id='+id,
      'Title: '+(item?.title||'(unknown)'),'Author Steam ID: '+(item?.creator||'(unknown)'),'Last updated: '+(item?.updated||'(unknown)'),
      'Size (MB): '+(item?.size?(item.size/1048576).toFixed(1):'(unknown)'),'Tags: '+(item?.tags||'(none)'),'Wanted: '+wanted,
      'Reply address: '+(data.email||'(none given)'),'Name / preferred credit: '+(data.name||'(not supplied)'),'','Note:',data.message||'(none)','',
      ...(item?[]:['Steam did not answer the lookup, so the item is unchecked.']),
      'This is an unreviewed request. Nothing is added to the wiki until you approve it.'].join('\n')};
}
export function emailFor(data,reference,item){
  if(data.kind==='mod')return modEmail(data,reference,item);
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
  try{await (services.deliver??(message=>env.CONTACT_MAIL.send(message)))(emailFor(data,reference,item));}
  catch(error){const provider=providerCode(error);return finish(503,'delivery_unconfirmed',{error:'We could not confirm acceptance for forwarding. The message may have been forwarded. Keep this reference and use admin@kenshiwiki.com if needed; no automatic retry was made.'+(provider?' (Cloudflare code '+provider+')':'')},provider);}
  return finish(202,'accepted',{accepted:true,message:'Accepted for forwarding to the wiki maintainer. This does not confirm inbox delivery or completed review. No acknowledgment email will be sent, and there is no guaranteed response deadline.'});
}
