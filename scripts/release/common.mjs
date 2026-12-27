import fs from 'node:fs';
import {spawn,execFileSync} from 'node:child_process';
import {resolve,join,dirname} from 'node:path';
import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';
export const read=p=>JSON.parse(fs.readFileSync(p));
export function save(p,value){fs.mkdirSync(resolve(p,'..'),{recursive:true});fs.writeFileSync(p,JSON.stringify(value,null,2)+'\n');}
export const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
// A promotion's diff lists every file it changes (over a megabyte, Node's default), so git's output gets room enough for the whole tree.
export const GIT_OUTPUT=256*1024*1024;
export const git=(...args)=>execFileSync('git',['-c','safe.directory='+process.cwd().replaceAll('\\','/'),...args],{encoding:'utf8',maxBuffer:GIT_OUTPUT}).trim();
const require=createRequire(import.meta.url);
export const npm=process.env.npm_execpath || (process.platform==='win32'?join(dirname(process.execPath),'node_modules/npm/bin/npm-cli.js'):require.resolve('npm/bin/npm-cli.js'));
export const cf=resolve('node_modules/cf/bin/cf');
export async function gate(folder,name,args,env={},{cwd}={}){
 fs.mkdirSync(folder,{recursive:true});const file=join(folder,name+'.log'),fd=fs.openSync(file,'w');
 const started=Date.now();let exitCode=null;
 try{const code=await new Promise((done,reject)=>{const p=spawn(process.execPath,args,{cwd,stdio:['ignore',fd,fd],env:{...process.env,ASTRO_TELEMETRY_DISABLED:'1',...env}});p.on('error',reject);p.on('close',done)});exitCode=code;if(code!==0){console.error(fs.readFileSync(file,'utf8').split('\n').slice(-150).join('\n'));throw Error(name+' failed ('+code+'): '+file);}}finally{fs.closeSync(fd);save(join(folder,name+'-timing.json'),{name,startedAt:new Date(started).toISOString(),durationMs:Date.now()-started,exitCode});}
 console.log('Passed '+name);
}
export function hashes(root){return Object.fromEntries(fs.readdirSync(root,{recursive:true,withFileTypes:true}).filter(e=>e.isFile()).map(e=>{const path=join(e.parentPath,e.name),relative=path.slice(root.length+1).replaceAll('\\','/');return [relative,sha(fs.readFileSync(path))]}).sort(([a],[b])=>a.localeCompare(b)));}
export function clean(){git('diff','--exit-code');git('diff','--cached','--exit-code');}
