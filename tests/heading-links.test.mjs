import test from 'node:test';
import assert from 'node:assert/strict';
import {load} from 'cheerio';
import {linkPageHeadings,withoutHeadingLinks,unlinkedHeadings} from '../src/lib/heading-links.mjs';

const linked=body=>{const $=load('<main>'+body+'</main>');linkPageHeadings($);return $;};
test('a heading gets the usual address and links to it',()=>{
  const $=linked('<h2>Damage against</h2><h3 id="damage-against-1">Damage against</h3><h2>Damage against</h2>');
  assert.deepEqual($('h2,h3').map((_,e)=>e.attribs.id).get(),['damage-against','damage-against-1','damage-against-2']);
  assert.deepEqual($('.self-link').map((_,e)=>e.attribs.href).get(),['#damage-against','#damage-against-1','#damage-against-2']);
});
test('a published id stays and the usual address reaches the heading too',()=>{
  const $=linked('<h2><span class="mw-headline" id="See_also">See <b>also</b></span></h2><h2 id="gallery">Gallery</h2>');
  assert.equal($('.mw-headline').attr('id'),'See_also');
  assert.equal($('#see-also').attr('data-bookmark-target'),'See_also');
  assert.equal($('h2').first().text(),'See also');
  assert.equal($('.bookmark').length,1);
});
test('a heading never shares its id with an earlier element',()=>{
  const $=linked('<div id="tools"></div><h3 id="tools">Tools</h3>');
  assert.equal($('h3').attr('id'),'tools-1');
  assert.deepEqual(unlinkedHeadings($),[]);
});
test('a heading that already links elsewhere keeps its link',()=>{
  const $=linked('<h3><a href="/controls">Basics</a></h3>');
  assert.equal($('h3#basics a').attr('href'),'/controls');
});
test('the check names a heading that cannot be linked to',()=>{
  const $=load('<div id="twice"></div><main><h2 id="twice">Twice</h2><h2>No address</h2><h2 id="fine">Fine</h2></main>');
  assert.deepEqual(unlinkedHeadings($),['Twice','No address']);
});
test('the links come off again without a trace of them',()=>{
  const body='<h2 id="See_also" tabindex="-1">See <b>also</b></h2><h3 id="tools" tabindex="-1"><a href="/tools">Tools</a></h3>',$=linked(body);
  assert.ok($('.self-link,.bookmark').length);withoutHeadingLinks($);assert.equal($('main').html(),body);
});
