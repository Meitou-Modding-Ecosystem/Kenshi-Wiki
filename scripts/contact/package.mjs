import {contactSettings} from '../../src/contact/config.mjs';
import {mkdir,copyFile,writeFile} from 'node:fs/promises';
import {join,dirname} from 'node:path';
import {getWorkerBundleDir} from '@cloudflare/build-output-utils';
import {CONTACT_RECIPIENT} from '../../src/contact/policy.mjs';
import {merges} from '../../src/lib/merged-pages.mjs';
import {languages} from '../../src/lib/languages.mjs';
export function contactConfiguration(env=process.env){
  const {enabled,origin}=contactSettings(env);
  return {
    ASSETS:{type:'assets'},
    CONTACT_ORIGIN:{type:'text',value:origin},
    CONTACT_ENABLED:{type:'text',value:enabled?'true':'false'},
    // A mail binding needs a verified destination, so a disabled form does not declare one.
    ...(enabled?{CONTACT_MAIL:{type:'send-email',destinationAddress:CONTACT_RECIPIENT},TURNSTILE_SECRET_KEY:{type:'secret'},
      // At most 3 well-formed submissions a minute from one address, before Turnstile is asked (docs/contact-forms.md).
      CONTACT_LIMIT:{type:'rate-limit',namespace:'1001',simple:{limit:3,period:60}}}:{})
  };
}
export async function packageContact(root){
  const modules={'worker/index.mjs':{type:'esm'},'worker/contact.mjs':{type:'esm'},'worker/pages.mjs':{type:'esm'},'contact/policy.mjs':{type:'esm'}};
  for(const name of Object.keys(modules)){
    const destination=join(getWorkerBundleDir(root),name);await mkdir(dirname(destination),{recursive:true});
    await copyFile(join(root,'src',name),destination);
  }
  // Old addresses of merged articles, which the worker answers in every language (docs/merged-pages.md).
  await writeFile(join(getWorkerBundleDir(root),'worker/moved.mjs'),'export const languages='+JSON.stringify(languages.map(l=>l.code))+';\nexport const moved='+JSON.stringify(Object.fromEntries([...merges.members.values()].map(m=>[m.from,m.path])))+';\n');
  modules['worker/moved.mjs']={type:'esm'};
  // cf uploads the entry using its basename. Keep that entry at the bundle root
  // so the source modules retain their directory-relative imports.
  await writeFile(join(getWorkerBundleDir(root),'index.mjs'),"export {default} from './worker/index.mjs';\n");
  modules['index.mjs']={type:'esm'};
  return {type:'complete',mainModule:'index.mjs',modules};
}
