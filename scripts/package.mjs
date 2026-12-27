import {contactConfiguration,packageContact} from './contact/package.mjs';
import {releaseConfiguration} from './release/config.mjs';
import {readBuildOutput} from '@cloudflare/build-output-utils';
import {writeFileSync,readFileSync,existsSync,readdirSync} from 'node:fs';
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {mergedRedirects} from '../src/lib/merged-pages.mjs';
import {packPictures} from './pack-pictures.mjs';
import {sitesOf} from '../src/lib/sites.mjs';
import {packageModsSite,trimWiki,dropUnpackedPictures} from './mods-site.mjs';
import { cleanBuildOutputDir, writeAssets, writeRootConfig, writeWorkerConfig } from '@cloudflare/build-output-utils';
import { fileURLToPath } from 'node:url';

const release=releaseConfiguration(),compatibilityDate='2026-11-07';
const root = fileURLToPath(new URL('../', import.meta.url));
const contactEnv=contactConfiguration();
await cleanBuildOutputDir(root);
const contactManifest=await packageContact(root);
await writeRootConfig(root, undefined, { isPreview: false });
await writeWorkerConfig({
  root,
  config: {
    name: release.worker,
    ...release.addresses,
    env: contactEnv,
    compatibilityDate,
    // A request that names no file reaches the worker, which knows the old addresses and serves the 404 page (src/worker/pages.mjs).
    assets: { runWorkerFirst:['/api/contact'], htmlHandling: 'drop-trailing-slash', notFoundHandling: 'none' },
  },
  manifest: contactManifest,
});
await writeAssets({ root, sourceDirectory: fileURLToPath(new URL('../dist/', import.meta.url)) });

const {assetsDir}=(await readBuildOutput(root)).workers.default;
const redirectFile=join(assetsDir,'_redirects');writeFileSync(redirectFile,mergedRedirects(readFileSync(redirectFile,'utf8')));
// A published build is two sites: the wiki, and the mods site with the mod pages and every mod's viewer data (docs/mods-site.md).
const sites=sitesOf(release.target);
let modsAssets=null;
if(sites){
 modsAssets=await packageModsSite(join(root,'.mods-site'),fileURLToPath(new URL('../dist/', import.meta.url)),sites,compatibilityDate);
 const {pictures,packs}=packPictures(modsAssets);console.log('Mods site: packed '+pictures+' data viewer pictures into '+packs+' files.');
 trimWiki(assetsDir,sites);
}
if(existsSync(join(assetsDir,'fcs-viewer/data'))){const {pictures,packs}=packPictures(assetsDir);console.log('Packed '+pictures+' data viewer pictures into '+packs+' files.');}
if(sites)console.log('Left out '+dropUnpackedPictures(assetsDir)+' pictures only mods use.');
// Cloudflare's free plan refuses a site with more (docs/translations.md).
const fileLimit=20000,count=dir=>readdirSync(dir,{recursive:true,withFileTypes:true}).filter(entry=>entry.isFile()).length;
for(const [name,dir] of [['The site',assetsDir],...(modsAssets?[['The mods site',modsAssets]]:[])]){
 const files=count(dir);assert.ok(files<=fileLimit,name+' has '+files+' files; the hosting takes '+fileLimit);console.log(name+' has '+files+' of at most '+fileLimit+' files.');
}

if(release.target==='staging')for(const dir of [assetsDir,modsAssets].filter(Boolean)){
 const file=join(dir,'_headers');
 const prior=existsSync(file)?readFileSync(file,'utf8'):'';
 writeFileSync(file,prior+'\n/*\n  X-Robots-Tag: noindex, nofollow\n');
}
