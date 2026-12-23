import checkpoint from '../../conversion/utilities/checkpoint.json' with {type:'json'};
import snapshot from '../../conversion/reference.json' with {type:'json'};
import {recordedSource} from './page-source.mjs';
import {languages} from './languages.mjs';
const languageRoot='/(?:'+languages.map(({code})=>code).join('|')+')',languagePrefix=new RegExp('^'+languageRoot+'(?=/)'),languagePath=new RegExp('^'+languageRoot+'(?:/|$)');
export const utilityStage=checkpoint.included;
// New guidance is registered separately from the immutable prototype inventory.
export const originalUtilities=[{id:'copyright-and-permissions',path:'/copyright-and-permissions',title:'Copyright and permissions',provenance:'original'}, {id:'fcs-viewer',path:'/fcs-viewer',title:'FCS data viewer',provenance:'original',renderer:'fcs'}, {id:'contact',path:'/contact',title:'Contact Kenshi Wiki',provenance:'original',renderer:'contact'}, {id:'contact-copyright',path:'/contact/copyright',title:'Copyright, permission or removal concern',provenance:'original',renderer:'contact'}, {id:'meitou',path:'/meitou',title:'Play Kenshi with Meitou',provenance:'original',renderer:'meitouclient'}, {id:'meitouclient',path:'/meitouclient',title:'MeitouClient',provenance:'original',renderer:'meitouclient'}, {id:'meitouclient-multiplayer',path:'/meitouclient/multiplayer',title:'MeitouClient: Multiplayer and Clans',provenance:'original',renderer:'meitouclient'}, {id:'meitouclient-obsolete-mods',path:'/meitouclient/obsolete-mods',title:'MeitouClient: Obsolete Workshop mods',provenance:'original',renderer:'meitouclient'}, {id:'meitouclient-settings',path:'/meitouclient/settings',title:'MeitouClient: Settings',provenance:'original',renderer:'meitouclient'}, {id:'meitouclient-ai-goals',path:'/meitouclient/ai-goals',title:'MeitouClient: AI goals',provenance:'original',renderer:'meitouclient'}];
export const proseUtilities=[{id:'about-kenshi',path:'/about-kenshi',title:'About Kenshi',sourceFile:'src/pages/about-kenshi.astro'},{id:'contributors',path:'/contributors',title:'Contributors',sourceFile:'src/pages/contributors.astro'},...originalUtilities];
export const contactEndpoints=['/api/contact'];
export const activeUtilityPaths=[...(utilityStage>=3?['/about-kenshi','/contributors',...(utilityStage>=4?['/search','/random']:[])]:[]),...originalUtilities.map(p=>p.path)];
export function utilitySource(definition, editableFile, branch='main') {
  return definition.provenance==='original' ? recordedSource(editableFile,branch) : recordedSource(definition.sourceFile,snapshot.revision);
}
export const historicalSourceRedirects=[{from:'/sources/outland.css.txt',to:'https://github.com/Meitou-Modding-Ecosystem/Kenshi-Wiki/blob/'+snapshot.revision+'/src/styles/global.css',status:301},{from:'/sources/wiki-header.css.txt',to:'https://github.com/Meitou-Modding-Ecosystem/Kenshi-Wiki/blob/'+snapshot.revision+'/src/styles/wiki-header.css',status:301}];
export function isIndexablePath(path){path=path.replace(languagePrefix,'');return !['/search','/random','/404','/404.html'].includes(path)&&!path.startsWith('/pages-needing-work/');}
export function isGeneratedUtilityPath(path){return languagePath.test(path)||path.startsWith('/api/')||path==='/404'||path==='/404.html'||path==='/pagefind'||path.startsWith('/pagefind/');}
