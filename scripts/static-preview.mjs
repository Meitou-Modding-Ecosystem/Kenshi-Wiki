import {fileURLToPath} from 'node:url';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {readBuildOutput} from '@cloudflare/build-output-utils';
import {Miniflare} from 'miniflare';

// mods: the mods site's package (.mods-site, docs/mods-site.md), whose addresses it has no file for go to wikiOrigin.
export async function openPreview(host,port,{contact=false,mods=false,wikiOrigin='https://kenshiwiki.com'}={}) {
  if(contact&&!['127.0.0.1','localhost','::1'].includes(host))throw Error('Contact simulation is loopback-only');
  const root=fileURLToPath(new URL('../',import.meta.url));
  const {workers}=await readBuildOutput(mods?join(root,'.mods-site'):root);
  const {config,assetsDir,bundleDir}=workers.default;
  const modules=Object.fromEntries(Object.entries(config.manifest.modules).map(([name,definition])=>[name,{type:definition.type,contents:readFileSync(join(bundleDir,name),'utf8')}]));
  let mainModule=config.manifest.mainModule;
  if(contact){
    mainModule='preview.mjs';
    modules[mainModule]={type:'esm',contents:readFileSync(join(root,'scripts/contact/preview-worker.mjs'),'utf8')};
    modules['preview-widget.js']={type:'text',contents:readFileSync(join(root,'scripts/contact/preview-widget.js'),'utf8')};
  }
  // No remote email or secret bindings in either local mode.
  const localEnv=mods?{ASSETS:{type:'assets'},WIKI_ORIGIN:{type:'text',value:wikiOrigin}}:{ASSETS:{type:'assets'},CONTACT_ENABLED:{type:'text',value:'false'},CONTACT_ORIGIN:{type:'text',value:'https://kenshiwiki.com'}};
  return new Miniflare({
    host,port,cf:false,enableDevRegistry:false,logRequests:false,
    workers:[{config:{...config,env:localEnv,
      manifest:{mainModule,modulesRoot:bundleDir,modules},
      assets:{...config.assets,directory:assetsDir,hasUserWorker:true,
        ...(contact?{runWorkerFirst:['/api/contact','/contact','/contact/copyright','/contact/mod-request','/__contact-preview/*']}: {})}}}]
  });
}
