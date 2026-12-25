import {load} from 'cheerio';
import {merges} from '../src/lib/merged-pages.mjs';
import {standalonePage} from '../scripts/conversion/merged.mjs';
import {articleFiles} from '../scripts/article-files.mjs';
const data=new Map(articleFiles().map(entry=>[entry.data.articleId,entry.data]));
// Where an article is read now: its own page, or its section of the page it shares.
export const at=article=>{const path=typeof article==='string'?article:article.path;return merges.members.get(path)?.path??path;};
// The article as recorded: taken out of the page it shares, or without the articles that share its page.
export function shown(article,html){
  if(merges.members.has(article.path))return standalonePage(html,{id:article.id,formerPath:article.path,title:article.title},data.get(article.id));
  if(!merges.hosts.has(article.path))return html;
  const $=load(html);$('.merged-articles').remove();return $.html();
}
// The part of the page an article is on, for selectors that would otherwise match its neighbours.
export const area=path=>merges.members.has(path)?'[data-merged="'+path.slice(1)+'"]':'main';
