import {CONTACT_ENDPOINT} from '../contact/policy.mjs';
import {handleContact} from './contact.mjs';
import {handleMissing} from './pages.mjs';
import * as addresses from './moved.mjs';
export default {async fetch(request,env){
  if(new URL(request.url).pathname===CONTACT_ENDPOINT)return handleContact(request,env);
  const found=await env.ASSETS.fetch(request);
  return found.status===404?handleMissing(request,env,addresses):found;
}};
