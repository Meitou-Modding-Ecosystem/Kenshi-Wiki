import {CONTACT_ENDPOINT,CONFIRM_ENDPOINT} from '../contact/policy.mjs';
import {handleContact,handleConfirm} from './contact.mjs';
import {handleMissing} from './pages.mjs';
import * as addresses from './moved.mjs';
export default {async fetch(request,env){
  const path=new URL(request.url).pathname;
  if(path===CONTACT_ENDPOINT)return handleContact(request,env);
  if(path===CONFIRM_ENDPOINT)return handleConfirm(request,env);
  const found=await env.ASSETS.fetch(request);
  return found.status===404?handleMissing(request,env,addresses):found;
}};
