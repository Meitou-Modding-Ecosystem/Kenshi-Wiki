import {activeUtilityPaths,originalUtilities,contactEndpoints,proseUtilities,historicalSourceRedirects,isGeneratedUtilityPath,utilityStage} from './utility-routes.mjs';
import {shoppingPages} from './shopping-pages.mjs';
import {workRoute,workIndexRoute,isWorkRoute} from './work-routes.mjs';
import policy from '../../conversion/category-policy.json' with { type: 'json' };
import reference from '../../conversion/reference.json' with { type: 'json' };

import {merges,scopedId} from './merged-pages.mjs';
import additions from '../../conversion/additions.json' with {type:'json'};
// The imported registry stays frozen. An article that gives up its address is listed in additions.json.
export function applyMoves(base, moves=[]) {
  const pending=new Map(moves.map(move=>[move.id,move])),paths=new Map(moves.map(move=>[move.from,move.to]));
  const articles=base.articles.map(article=>{
    const move=pending.get(article.id);if(!move)return article;
    if(move.from!==article.path)throw Error('Moved article has a different original path: '+move.id);
    pending.delete(article.id);return {...article,path:move.to};
  });
  if(pending.size)throw Error('Move names an unknown article: '+[...pending.keys()].join(', '));
  return {...base,articles,redirects:base.redirects.map(rule=>paths.has(rule.to)?{...rule,to:paths.get(rule.to)}:rule)};
}
export const snapshot=applyMoves(reference,additions.moves);
export { policy, additions };
export function composeRegistry(base, added) {
  if(added.baselineRevision!==base.revision) throw Error('Addition baseline mismatch');
  return {...base,articles:[...base.articles,...added.articles]};
}
export const effectiveSnapshot=composeRegistry(snapshot,additions);
export const origin = 'https://kenshiwiki.com';
import {legacyOrigin} from './page-source.mjs';
export {repo} from './page-source.mjs';

export function categoryPath(name) {
  const segments = name.replaceAll(': ', ' ').split(/[:/]/u);
  const slug = segments.map(part => part.toLowerCase().replace(/[\s_]+/gu, '-')
    .replace(/(?<!\d)\.|\.(?!\d)/gu, '').replace(/[^\p{L}\p{N}.\-]/gu,'')
    .replace(/-{2,}/gu,'-').replace(/^-|-$/gu,'')).filter(Boolean).join('/');
  return '/category/' + slug;
}

export function displayCategories(raw) {
  const names = raw.filter(n => !Object.hasOwn(policy.excluded, n)).map(n => policy.aliases[n] ?? n);
  return Array.from(new Set(names));
}

function claim(map, key, owner) {
  if (!key || map.has(key)) throw Error('Missing or duplicate ' + owner + ' [' + key + '], already held by ' + map.get(key));
  map.set(key, owner);
}

export function buildCatalog(entries = [], reference = effectiveSnapshot, deployedRedirects = [], merged = merges) {
  const byId = new Map();
  const articles = new Map();
  const publicPaths = new Map();
  const sourceFiles = new Map();
  for(const endpoint of contactEndpoints)claim(publicPaths,endpoint,'contact endpoint');
  claim(publicPaths,workRoute,'maintenance utility');
  claim(publicPaths,workIndexRoute,'maintenance index');
  for (const path of [...reference.portals, ...reference.utilities, ...reference.endpoints, ...originalUtilities.map(p=>p.path), ...shoppingPages.map(p=>p.path)]) claim(publicPaths, path, 'non-article route');
  for (const name of Object.keys(policy.excluded)) claim(publicPaths, categoryPath(name), 'excluded category');
  const redirects = new Map();
  for (const rule of reference.redirects) {
    if (redirects.has(rule.from)) throw Error('Duplicate redirect source: ' + rule.from);
    redirects.set(rule.from, rule.to);
  }
  for (const rule of deployedRedirects) {
    if(rule.to.startsWith('https://')) {if(!historicalSourceRedirects.some(r=>r.from===rule.from&&r.to===rule.to&&r.status===rule.status))throw Error('Unregistered historical redirect: '+rule.from);continue;}
    if (redirects.has(rule.from) && redirects.get(rule.from) !== rule.to) throw Error('Redirect conflict at ' + rule.from);
    redirects.set(rule.from, rule.to);
  }
  for (const from of redirects.keys()) {if(isGeneratedUtilityPath(from))throw Error('Redirect collides with generated search assets: '+from);if(isWorkRoute(from))throw Error('Redirect collides with maintenance routes: '+from);claim(publicPaths, from, 'redirect');}
  for (const record of reference.articles) {
    const {id, path, sourceFile, sourceRevision} = record;
    if (typeof id !== 'string' || !id.trim() || byId.has(id)) throw Error('Missing or duplicate article ID: ' + id);
    if (typeof path !== 'string' || !/^\/[a-z0-9.-]+(?:\/[a-z0-9.-]+)*$/.test(path) ||
        path.endsWith('.html') || new URL(path, origin).pathname !== path) throw Error('Invalid canonical path for ' + id);
    if (!sourceFile?.startsWith('src/content/wiki/') || !sourceFile.endsWith('.md') || sourceFile.split('/').includes('..') ||
        !/^[a-f0-9]{40}$/.test(sourceRevision) || !record.credit || !record.license) throw Error('Missing source mapping for ' + id);
    if (!/^[a-f0-9]{40}$/.test(record.originalCommit) ||
        !(record.source === 'original' || (record.source?.title && Number.isInteger(record.source.revision)))) {
      throw Error('Missing source history for ' + id);
    }
    if(isGeneratedUtilityPath(path))throw Error('Article collides with generated utility: '+path);
    if(isWorkRoute(path))throw Error('Article collides with maintenance routes: '+path);
    claim(sourceFiles, sourceFile, 'original source');
    claim(publicPaths, path, 'article ' + id);
    const article = {...record, filePath: null};
    byId.set(id, article);
    articles.set(path, article);
  }
  const editableFiles = new Map();
  for (const {filePath, data} of entries) {
    const id = data.articleId;
    const article = byId.get(id);
    if (!article) throw Error('Unregistered article ID ' + id + ' in ' + filePath);
    if (article.filePath) throw Error('Duplicate editable article ID ' + id + ' in ' + article.filePath + ' and ' + filePath);
    if (!filePath?.startsWith('src/content/articles/') || !filePath.endsWith('.md') || filePath.split('/').includes('..')) throw Error('Invalid editable file for ' + id);
    claim(editableFiles, filePath.toLowerCase(), 'editable file');
    Object.assign(article, {filePath, title: data.title, categories: data.categories});
  }
  // An article that shares a page is known by its section there. A partial corpus keeps it apart until both are in.
  const moved = new Map();
  for (const member of merged.members.values()) {
    const article = articles.get(member.from);
    if (!article?.filePath || !articles.get(member.host)?.filePath) continue;
    articles.delete(member.from);
    moved.set(member.from, member.path);
    Object.assign(article, {path: member.path, formerPath: member.from, host: member.host});
  }
  for (const [from, to] of [...redirects, ...moved]) redirects.set(from, moved.get(to) ?? to);
  const categories = new Map();
  const slugOwners = new Map();
  for (const article of byId.values()) {
    for (const name of displayCategories(article.categories)) {
      if (!categories.has(name)) {
        const path = categoryPath(name);
        if (slugOwners.has(path)) throw Error('Unmapped category collision: ' + name + ' / ' + slugOwners.get(path));
        slugOwners.set(path, name);
        if(isGeneratedUtilityPath(path))throw Error('Article collides with generated utility: '+path);
    if(isWorkRoute(path))throw Error('Category collides with maintenance routes: '+path);
        claim(publicPaths, path, 'category ' + name);
        categories.set(name, {name, path, members: []});
      }
      categories.get(name).members.push({path:article.path, title:article.title});
    }
  }
  const compare = new Intl.Collator('en', {numeric:true, sensitivity:'base'});
  for (const group of categories.values()) group.members.sort((a,b) =>
    compare.compare(a.title,b.title) || a.path.localeCompare(b.path,'en'));
  const local = new Set([...activeUtilityPaths,...shoppingPages.map(p=>p.path),workRoute,'/', ...entries.map(e => byId.get(e.data.articleId)).filter(a => !a.host).map(a => a.path), ...policy.reviewedCategories.map(categoryPath), ...policy.reviewedPortals]);
  const searchTitles = [
    ['Pages needing work',workRoute], ...[...proseUtilities,...shoppingPages].map(p=>[p.title,p.path]),
    ...[...byId.values()].map(a => [a.title, a.path]),
    ...reference.portals.map(path => [path.slice(1,2).toUpperCase() + path.slice(2), path])
  ];
  function href(path) {
    if(path.startsWith(legacyOrigin+'/'))path=path.slice(legacyOrigin.length);
    if(utilityStage>=4 && path.startsWith(origin+'/'))path=path.slice(origin.length);
    if (!path.startsWith('/') || path.startsWith('//')) return path;
    const plain = path.split(/[?#]/,1)[0];
    if (local.has(plain) || (utilityStage>=3&&historicalSourceRedirects.some(r=>r.from===plain))) return path;
    const [page, anchor] = redirects.get(plain)?.split('#') ?? [];
    if (local.has(page)) return page + (anchor ? '#' + sectionAnchor(anchor, path.slice(plain.length)) : path.slice(plain.length));
    return utilityStage>=4 ? path : origin + path;
  }
  return {articles, byId, categories, local, href, searchTitles, redirects};
}

// A link to a heading of an article that now is a section: /iron-hq/destroyed#notes is /iron-hq#destroyed-notes.
function sectionAnchor(anchor, rest) {
  const fragment = rest.split('#')[1];
  return fragment ? scopedId(anchor, fragment) : anchor;
}

export function letterGroups(members) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const groups = new Map([...('#'+alphabet)].map(letter => [letter, []]));
  for (const member of members) {
    const initial = member.title.charAt(0).toUpperCase();
    groups.get(alphabet.includes(initial) && initial.length === 1 ? initial : '#').push(member);
  }
  if (!groups.get('#').length) groups.delete('#');
  return [...groups].map(([letter,entries])=>({letter,entries}));
}
