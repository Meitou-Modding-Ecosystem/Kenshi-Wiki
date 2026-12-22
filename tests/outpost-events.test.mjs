import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {load} from 'cheerio';
import {conditions,either,eventsHtml,groupOf,rollLines,rollText} from '../src/lib/outpost-events.mjs';

const rows=JSON.parse(readFileSync(new URL('../src/data/outpost-events.json',import.meta.url)));
const row=article=>rows.find(r=>r.article===article);
const file=article=>new URL(`../src/content/articles/gameplay/events/${article}.md`,import.meta.url);

test('every event of the game data has an article, and every event article is in the tables',async()=>{
  for(const r of rows)assert.ok(existsSync(file(r.article)),r.article);
  const {readdirSync}=await import('node:fs');
  const articles=readdirSync(new URL('./',file('x'))).map(f=>f.replace(/\.md$/,'')).filter(a=>!['events','base-assault'].includes(a));
  assert.deepEqual(articles.filter(a=>!row(a)),[]);
});
test('the tables agree with what the event articles say of range and chance',()=>{
  let compared=0;
  for(const r of rows.filter(r=>r.rolls.length===1&&r.rolls[0].far)){
    const text=readFileSync(file(r.article),'utf8'),near=/Near Range\n\s+- ([\d,]+) Meters/i.exec(text),far=/Max Range\n\s+- ([\d,]+) Meters/i.exec(text);
    if(near){assert.equal(Number(near[1].replaceAll(',','')),r.rolls[0].near,r.article);compared++;}
    if(far)assert.equal(Number(far[1].replaceAll(',','')),r.rolls[0].far,r.article);
  }
  assert.ok(compared>15,`only ${compared} compared`);
});
test('events sort into the groups a player thinks in',()=>{
  const groups={'caravan-visit':'traders','beast-trader':'traders','tax-man-visit':'visits','cannibal-raid':'raids','the-fog':'raids','wrath-of-god':'revenge','holy-assault':'revenge','cannibal-swarm':'followups','slave-capture':'followups','shek-kingdom-reinforcements':'allies'};
  for(const [article,group] of Object.entries(groups))assert.equal(groupOf(row(article)),group,article);
});
test('an event that nothing rolls for says what brings it on',()=>{
  for(const r of rows.filter(r=>groupOf(r)==='followups'))assert.ok(r.spoken.length||r.after.length,r.article);
  for(const r of rows.filter(r=>groupOf(r)==='allies'))assert.ok(r.against.length,r.article);
});
test('ways to one event read as one phrase',()=>{
  assert.equal(either([['you have killed or captured A'],['you have killed or captured B'],['you have killed or captured C']]),'you have killed or captured A, B or C');
  assert.equal(either([['A is dead'],['A is dead','B is dead']]),'A is dead');
  assert.equal(either([['A is dead'],['A is dead']]),'A is dead');
  assert.match(conditions(row('retribution-of-god'))[0],/High Inquisitor (Seta|Valtena) is dead or captured, or High Inquisitor/);
});
test('distances read plainly',()=>{
  assert.equal(rollText({near:2200,far:4000,chance:.15}),'15% a day within 2,200 m, falling to none at 4,000 m');
  assert.equal(rollText({near:50000,far:90000,chance:1}),'100% a day, anywhere on the map');
  assert.match(rollText({near:0,far:0,chance:.25}),/^Never/);
  assert.equal(rollLines(row('eyegores-assault').rolls).length,2);
});
test('game data goes into the tables as text',()=>{
  const bad={...row('cannibal-raid'),from:['<img src=x>']};
  const $=load(eventsHtml([bad],p=>p,{title:()=>'<b>T</b>',path:()=>null,faction:()=>null}));
  assert.equal($('img,b').length,0);assert.match($('tbody th').text(),/<b>T<\/b><img src=x>/);
});
