import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {worldMap,mapSpot,mapMarks,mapTree,mapHtml} from '../src/lib/world-map.mjs';
const towns = JSON.parse(fs.readFileSync('src/data/world-map-towns.json', 'utf8'));
const e = worldMap.extent;

test('a world position lies on the map by its extent, north up and +Z south, and one off the map has no spot', () => {
  assert.deepEqual(mapSpot([-e, -e]), [0, 0]);
  assert.deepEqual(mapSpot([0, 0]), [50, 50]);
  assert.deepEqual(mapSpot([e, e]), [100, 100]);
  assert.deepEqual(mapSpot([e / 2, -e / 2]), [75, 25]);
  assert.equal(mapSpot([e + 1, 0]), null);
  assert.equal(mapSpot(undefined), null);
  assert.equal(mapSpot([NaN, 0]), null);
});

test('places at one spot share one X, which names them all; places off the map get none', () => {
  const marks = mapMarks([{xz: [0, 0], name: 'A', href: '/a'}, {xz: [10, 10], name: 'B', href: '/b'}, {xz: [0, 0], name: 'A', href: '/a'}, {xz: [9e9, 0], name: 'C', href: '/c'}, {xz: [e, 0], name: 'D', href: '/d'}]);
  assert.deepEqual(marks.map(mark => mark.names), [['A', 'B'], ['D']]);
  assert.equal(marks[0].href, '/a');
  assert.equal(mapHtml([{xz: [9e9, 0], name: 'C', href: '/c'}], {label: 'C'}), '');
});

test('the map is HTML with the picture, an X a spot linking to its place, and every name escaped', () => {
  const html = mapHtml([{xz: [0, 0], name: 'Fort <Desolation> & "co"', href: '/fcs-viewer?mod=uwe&id=1'}, {xz: [e, e], name: 'Edge', href: '/e'}], {label: 'a place'});
  assert.equal((html.match(/class="world-map-mark"/g) ?? []).length, 2);
  assert.ok(html.includes('src="' + worldMap.small + '"'));
  assert.ok(html.includes('href="/fcs-viewer?mod=uwe&amp;id=1"'));
  assert.ok(html.includes('title="Fort &lt;Desolation&gt; &amp; &quot;co&quot;"'));
  assert.ok(!html.includes('<Desolation>'));
  assert.ok(html.includes('style="left:50%;top:50%"'));
  assert.ok(!html.includes(worldMap.large), 'no close-up unless asked for');
});

test('a close-up puts its first place in its middle, the large picture moved by that place', () => {
  const tree = mapTree([{xz: [e / 2, -e / 2], name: 'A', href: '/a'}], {label: 'A', closeUp: true});
  const close = tree[2].slice(2).find(frame => frame[1].class.includes('world-map-close'));
  const [, , image, mark] = close;
  assert.equal(image[1].src, worldMap.large);
  // The place lies at 75%, 25% of the map: the picture, worldMap.closeUp times as wide, starts so that it lands at 50%, 50%.
  const s = worldMap.closeUp;
  assert.equal(image[1].style, 'width:' + s * 100 + '%;left:' + (50 - 75 * s) + '%;top:' + (50 - 25 * s) + '%');
  assert.equal(mark[1].style, 'left:50%;top:50%');
});

test('the map pictures are there, square at the sizes drawn, and it names the base game’s cities and towns', () => {
  for (const [file, size] of [[worldMap.small, 1024], [worldMap.large, 4096]]) {
    const bytes = fs.readFileSync('public' + file);
    assert.equal(bytes.toString('ascii', 0, 4), 'RIFF');
    assert.equal(bytes.toString('ascii', 8, 12), 'WEBP');
    assert.ok(mapTree([{xz: [0, 0], name: 'A', href: '/a'}], {label: 'A', closeUp: true}).flat(9).some(node => node?.src === file && node.width === size));
  }
  assert.ok(towns.length >= 20, towns.length + ' towns');
  for (const [id, name, ...xz] of towns) { assert.ok(typeof name === 'string' && name, id); assert.ok(mapSpot(xz), id); }
  for (const name of ['The Hub', 'Squin', 'Admag', 'Shark']) assert.ok(towns.some(town => town[1] === name), name);
});
