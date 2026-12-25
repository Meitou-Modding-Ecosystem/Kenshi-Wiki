import {contactConfiguration,packageContact} from './contact/package.mjs';
import {releaseConfiguration} from './release/config.mjs';
import {readBuildOutput} from '@cloudflare/build-output-utils';
import {writeFileSync,readFileSync,existsSync,readdirSync} from 'node:fs';
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {mergedRedirects} from '../src/lib/merged-pages.mjs';
import {packPictures} from './pack-pictures.mjs';
import { cleanBuildOutputDir, writeAssets, writeRootConfig, writeWorkerConfig } from '@cloudflare/build-output-utils';
import { fileURLToPath } from 'node:url';

const release=releaseConfiguration();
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
    compatibilityDate: '2026-11-07',
    // A request that names no file reaches the worker, which knows the old addresses and serves the 404 page (src/worker/pages.mjs).
    assets: { runWorkerFirst:['/api/contact'], htmlHandling: 'drop-trailing-slash', notFoundHandling: 'none' },
  },
  manifest: contactManifest,
});
await writeAssets({ root, sourceDirectory: fileURLToPath(new URL('../dist/', import.meta.url)) });

const {assetsDir}=(await readBuildOutput(root)).workers.default;
const redirectFile=join(assetsDir,'_redirects');writeFileSync(redirectFile,mergedRedirects(readFileSync(redirectFile,'utf8')));
if(existsSync(join(assetsDir,'fcs-viewer/data'))){const {pictures,packs}=packPictures(assetsDir);console.log('Packed '+pictures+' data viewer pictures into '+packs+' files.');}
// Cloudflare's free plan refuses a site with more (docs/translations.md).
const files=readdirSync(assetsDir,{recursive:true,withFileTypes:true}).filter(entry=>entry.isFile()).length,fileLimit=20000;
assert.ok(files<=fileLimit,'The site has '+files+' files; the hosting takes '+fileLimit);console.log('The site has '+files+' of at most '+fileLimit+' files.');

if(release.target==='staging'){
 const file=join(assetsDir,'_headers');
 const prior=existsSync(file)?readFileSync(file,'utf8'):'';
 writeFileSync(file,prior+'\n/*\n  X-Robots-Tag: noindex, nofollow\n');
}
