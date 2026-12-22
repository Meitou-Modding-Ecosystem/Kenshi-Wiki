// main publishes kenshiwiki.com; beta publishes a noindex copy on workers.dev for testing.
const targets={
  production:{worker:'kenshi-wiki',branch:'main',addresses:{domains:['kenshiwiki.com','www.kenshiwiki.com'],workersDev:false,previewUrls:false}},
  staging:{worker:'kenshi-wiki-beta',branch:'beta',addresses:{workersDev:true,previewUrls:false}},
};
export function releaseConfiguration(env=process.env) {
  const target=env.WIKI_RELEASE_TARGET?.trim()||'local';
  if(!['local','staging','production'].includes(target))throw Error('Unknown release target: '+target);
  const editBranch=env.WIKI_EDIT_BRANCH?.trim()||'';
  if(target!=='local'&&!editBranch)throw Error('Published builds require WIKI_EDIT_BRANCH');
  if(target==='production'&&editBranch!=='main')throw Error('Production edit branch must be main');
  const {worker,addresses}=targets[target==='production'?'production':'staging'];
  return {target,editBranch,worker,addresses};
}
export function assertRehearsal(env,sha) {
 if(!/^[0-9a-f]{40}$/.test(env.WIKI_EXPECTED_SHA||'')||env.WIKI_EXPECTED_SHA!==sha)throw Error('Rehearsal requires the exact WIKI_EXPECTED_SHA');
 if(env.GITHUB_ACTIONS&&(env.GITHUB_EVENT_NAME!=='workflow_dispatch'||env.GITHUB_REF!=='refs/heads/main'||env.GITHUB_SHA!==sha))throw Error('Only an explicit trusted-main rehearsal may prepare a release');
}
export function assertReleaseRun(env,sha,{githubOnly=false}={}) {
 if(!/^[a-f0-9]{40}$/.test(sha)||env.WIKI_EXPECTED_SHA!==sha)throw Error('Select the exact release commit');
 const branch=Object.hasOwn(targets,env.WIKI_RELEASE_TARGET??'')?targets[env.WIKI_RELEASE_TARGET].branch:null;
 if(!branch)throw Error('Only production and staging can be released');
 if(githubOnly&&env.GITHUB_ACTIONS!=='true')throw Error('Deployment runs only in the visible GitHub workflow');
 if(env.GITHUB_ACTIONS&&(env.GITHUB_REF!=='refs/heads/'+branch||env.GITHUB_SHA!==sha||!['push','workflow_dispatch'].includes(env.GITHUB_EVENT_NAME)))throw Error('Release '+env.WIKI_RELEASE_TARGET+' only from '+branch);
}
export function deployedUrl(target,worker,output) {
 if(target==='production')return 'https://kenshiwiki.com';
 const url=output.match(new RegExp('https://'+worker+'\\.[a-z0-9-]+\\.workers\\.dev'))?.[0];
 if(!url)throw Error('Cloudflare did not report a workers.dev address for '+worker);
 return url;
}
