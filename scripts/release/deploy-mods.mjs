// Publishes the mods site's prepared package (docs/mods-site.md), after the wiki's.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {resolve} from 'node:path';
import {assertReleaseRun,releaseConfiguration} from './config.mjs';
import {read,save,cf,git,hashes} from './common.mjs';
import {modsRoot,modsUrl} from './mods.mjs';
const candidate = read('reports/release/candidate.json'), sourceSha = git('rev-parse', 'HEAD'), release = releaseConfiguration();
assertReleaseRun(process.env, sourceSha, {githubOnly: true});
assert.equal(candidate.sourceSha, sourceSha);
assert.deepEqual(hashes(resolve(modsRoot, '.cloudflare/output')), candidate.modsPackageFiles, 'Prepared mods package changed');
const {TURNSTILE_SECRET_KEY, ...env} = process.env;
const run = spawnSync(process.execPath, [cf, 'deploy', '--prebuilt', '--tag', sourceSha.slice(0, 12), '--message', 'Kenshi Wiki mods ' + sourceSha],
  {cwd: modsRoot, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024, env});
const output = (run.stdout ?? '') + (run.stderr ?? '');
fs.writeFileSync('reports/release/deploy-mods.log', output);
console.log(output);
assert.equal(run.status, 0, 'Mods site deployment failed; see the output above');
const url = modsUrl(release.target, output);
save('reports/release/mods-deployment.json', {sourceSha, target: release.target, url});
if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, '## Deployed the mods site\n\n[Open ' + url + '](' + url + ')\n');
