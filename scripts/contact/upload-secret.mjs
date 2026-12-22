import {mkdtemp,writeFile,unlink,rmdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
export function requireContactSecret(value){
 if(typeof value!=='string'||!/^0x[A-Za-z0-9_-]{20,100}$/.test(value))throw Error('Configure the real TURNSTILE_SECRET_KEY GitHub Actions secret before deploying');
 return value;
}
export const redactContactSecret=(text,secret)=>secret?text.split(secret).join('[REDACTED]'):text;
export async function withContactUploadSecrets(config,env,upload){
 if(config.env.CONTACT_ENABLED.value!=='true')return upload([]);
 if(config.env.TURNSTILE_SECRET_KEY?.type!=='secret')throw Error('Missing runtime Turnstile secret binding');
 const value=requireContactSecret(env.TURNSTILE_SECRET_KEY);
 const directory=await mkdtemp(join(tmpdir(),'wiki-contact-secret-'));
 const file=join(directory,'secrets.json');
 try{
  await writeFile(file,JSON.stringify({TURNSTILE_SECRET_KEY:value}),{mode:0o600,flag:'wx'});
  return await upload(['--secrets-file',file]);
 }finally{await unlink(file).catch(e=>{if(e.code!=='ENOENT')throw e});await rmdir(directory);}
}
