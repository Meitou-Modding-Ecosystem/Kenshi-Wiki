import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {load} from 'cheerio';
import {eachSegment,replaceSegment,replaceStop,markupProblem,translator} from '../scripts/translations/core.mjs';
import {translatePage} from '../scripts/translations/build.mjs';
import {isGeneratedUtilityPath,isIndexablePath} from '../src/lib/utility-routes.mjs';
import {languages,translatedPaths,translationsRoot,pageFile,localPath} from '../src/lib/languages.mjs';

function translate(html,find){
  const $=load(html,null,false),segments=[];$('div').first().each((_,root)=>eachSegment(root,s=>segments.push(s)));
  for(const segment of segments){const t=find(segment.key);if(t)replaceSegment($,segment,t);}
  return {html:$.html(),keys:segments.map(s=>s.key)};
}
test('text is cut at blocks and its markup is numbered',()=>{
  const {keys}=translate('<div><h2>Wild  life</h2><p><a href="/x">Beak <b>Things</b></a> are fast.<br>Run!</p><ul><li><a href="/y">Crab</a></li></ul><p><a>One</a> <a>Two</a></p><p>12 <img alt="x"></p><code>npm run</code></div>',()=>null);
  assert.deepEqual(keys,['Wild life','<1>Beak <2>Things</2></1> are fast.<3/>Run!','Crab','One','Two']);
});
test('a translation may reorder markup and keeps attributes, code and spaces around it',()=>{
  const {html}=translate('<div><p>Eat <a href="/x" id="a">raw <i>meat</i></a> with <code>x &lt; y</code></p><p>plain</p></div>',key=>({'Eat <1>raw <2>meat</2></1> with <3/>':'<3/> & <1><2>мясо</2> сырое</1>',plain:'просто'})[key]);
  assert.equal(html,'<div><p><code>x &lt; y</code> &amp; <a href="/x" id="a"><i>мясо</i> сырое</a></p><p>просто</p></div>');
});
test('a mark that stood after a text takes the form of the language',()=>{
  const stops={'.':'。',':':'：',')':'）'},after=(html,translation)=>{
    const $=load(html,null,false),segments=[];eachSegment($.root()[0],segment=>segments.push(segment));
    replaceStop(segments[0],translation,stops);replaceSegment($,segments[0],translation);return $.html();
  };
  assert.equal(after('<p>See <a>Shek</a>.</p>','<1>シェク</1>を参照'),'<p><a>シェク</a>を参照。</p>');
  assert.equal(after('<p><b>Shek</b>: </p>','シェク'),'<p><b>シェク</b>：</p>');
  assert.equal(after('<p>Tall<sup>[1]</sup>.</p>','背が高い。'),'<p>背が高い。<sup>[1]</sup></p>');
  assert.equal(after('<p>Bast (<a>Heng</a>).</p>','バスト（<1>ヘング</1>'),'<p>バスト（<a>ヘング</a>）。</p>');
  assert.equal(after('<p>Shek<br>.5</p>','シェク'),'<p>シェク<br>.5</p>');
});
test('a translation that loses markup or a number is refused',()=>{
  assert.equal(markupProblem('<1>a</1> b','<1>б</1>'),null);
  assert.ok(markupProblem('<1>a</1>','а'));assert.ok(markupProblem('<1>a</1><2>b</2>','<1>а<2>б</1></2>'));assert.ok(markupProblem('{#} kg','кг'));assert.ok(markupProblem('a',' '));
});
test('lookup goes page, interface, name, numbers, pattern, list',()=>{
  const find=translator({page:{Bar:'Бар стр.'},interface:{Bar:'Бар',Shek:'Шек','{#} hours':'{#} ч'},names:{Hive:'Улей'},patterns:[['(.+) table','Таблица: $1'],['[A-Z]','=']]});
  assert.equal(find('Bar'),'Бар стр.');assert.equal(find('12 hours'),'12 ч');assert.equal(find('Hive table'),'Таблица: Улей');assert.equal(find('X'),'X');
  assert.equal(find('<1>Shek</1>, <2>Hive</2>'),'<1>Шек</1>, <2>Улей</2>');assert.equal(find('Unknown table'),undefined);assert.equal(find('Shek, unknown'),undefined);
  const chinese=translator({interface:{Shek:'沙克族',Hive:'蜂巢族'},marks:{', ':'、'}});
  assert.equal(chinese('<1>Shek</1>, <2>Hive</2>'),'<1>沙克族</1>、<2>蜂巢族</2>');
});
test('a translated page keeps readers in their language where it can',()=>{
  const page='<!doctype html><html lang="en"><head><title>Catun · Kenshi Wiki</title><meta name="description" content="Town."><link rel="canonical" href="https://kenshiwiki.com/catun"></head><body><details class="languages"><a href="/catun" data-language="en">English</a><a href="/ru" data-language="ru">Русский</a></details><form action="/search"></form><main><article lang="en"><h1>Catun</h1><p><a href="/hub#x">Hub</a> <a href="/other">Other</a></p></article></main></body></html>';
  const {html,missing}=translatePage(page,'/catun',languages[0],{interface:{Catun:'Катун',Hub:'Хаб'},patterns:[],scripts:{'translation-note':'Перевод. |English|'},names:{}},path=>['/hub','/search'].includes(path));
  const $=load(html);
  assert.equal($('html').attr('lang'),'ru');assert.equal($('h1').text(),'Катун');assert.equal($('title').text(),'Катун · Kenshi Wiki');assert.equal($('link[rel=canonical]').attr('href'),'https://kenshiwiki.com/ru/catun');
  assert.deepEqual($('main p a').toArray().map(a=>$(a).attr('href')),['/catun','/ru/hub#x','/other']);assert.equal($('form').attr('action'),'/ru/search');
  assert.equal($('.languages a').first().attr('href'),'/catun');assert.equal($('a[href="/other"]').attr('lang'),'en');assert.deepEqual(missing.map(m=>m.key),['Other']);
});
test('search and random pages stay out of search engines in every language',()=>{
  for(const {code} of languages){
    assert.ok(isIndexablePath(localPath(code,'/catun')),code);assert.ok(!isIndexablePath(localPath(code,'/search')),code);assert.ok(!isIndexablePath(localPath(code,'/random')),code);
    assert.ok(isGeneratedUtilityPath(localPath(code,'/')),code);assert.ok(isGeneratedUtilityPath(localPath(code,'/catun')),code);
  }
  assert.ok(!isGeneratedUtilityPath('/zhou'));
});
test('every translation file is for a page of the wiki and keeps its markup',()=>{
  for(const {code} of languages)for(const path of translatedPaths().get(code)){
    const file=pageFile(code,path);
    for(const [source,translation] of Object.entries(JSON.parse(fs.readFileSync(file,'utf8'))))assert.equal(markupProblem(source,translation),null,`${file}: ${source}`);
  }
  for(const {code} of languages){
    const file=`${translationsRoot}/${code}/interface.json`;if(!fs.existsSync(file))continue;
    const {text,patterns}=JSON.parse(fs.readFileSync(file,'utf8'));
    for(const [source,translation] of Object.entries(text))assert.equal(markupProblem(source,translation),null,`${file}: ${source}`);
    for(const [from] of patterns)RegExp(from,'u');
  }
  assert.equal(localPath('ru','/'),'/ru');assert.equal(localPath('ru','/catun'),'/ru/catun');
});
test('every language translates the same patterns and script texts',()=>{
  const read=code=>JSON.parse(fs.readFileSync(`${translationsRoot}/${code}/interface.json`,'utf8')),russian=read('ru');
  for(const {code} of languages){
    if(code==='ru'||!fs.existsSync(`${translationsRoot}/${code}/interface.json`))continue;
    const {patterns,scripts}=read(code);
    assert.deepEqual(patterns.map(([from])=>from).sort(),russian.patterns.map(([from])=>from).sort(),`${code}: patterns`);
    assert.deepEqual(Object.keys(scripts).sort(),Object.keys(russian.scripts).sort(),`${code}: scripts`);
  }
});
