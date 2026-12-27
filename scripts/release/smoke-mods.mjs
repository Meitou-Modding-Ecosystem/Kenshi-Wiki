// Confirms that the mods site serves this build and that the two sites send readers to each other. A new custom domain can take a few minutes.
import {setTimeout as wait} from 'node:timers/promises';
import {read} from './common.mjs';
import {checkModsLive} from './mods.mjs';
const {url, target} = read('reports/release/mods-deployment.json'), wiki = read('reports/release/deployment.json').url;
const deadline = Date.now() + 8 * 60 * 1000;
for (;;) {
  try { await checkModsLive(url, wiki, target); break; }
  catch (error) { if (Date.now() > deadline) throw error; console.log('Not ready: ' + error.message); await wait(15000); }
}
console.log('Live checks passed at ' + url);
