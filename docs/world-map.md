# World map

Mod pages and the data viewer mark places on Kenshi's world map: an X for each place, with the base game's cities and towns named. The written
distance and direction stay beside it.

| Where | What it marks |
| --- | --- |
| A mod page's *Settlements* table | every settlement in the table; the table's filter hides the marks of the rows it leaves out (`src/scripts/mod-page.js`) |
| The viewer's *Where it is* (a mod's town) | the town, with a close-up |
| The viewer's *Found at* (a mod's character, squad or item) | each town it is found at, with a close-up of the first |

A map is drawn small, with the cities as dots; its *Larger map* button, or a click on the map outside an X, draws it large with the cities
named, and *Smaller map* shrinks it again.

Code: `src/lib/world-map.mjs` (one tree drawn as HTML for pages and as elements in the viewer), styles `src/styles/world-map.css`, tests
`tests/world-map.test.mjs`.

## Positions

A place's position is its town placement in the level files, in world units `[x, z]` (+X east, +Z south, 10 to a metre), rounded. `build.mjs`
writes them as `at` in a mod's `index.json` (every town it names, and each landmark a place is told from, as placed with the mod) and in its page
data (its settlements). Only placed towns have one: people and squads that roam, spawn across a region or come with world events get no X.

The towns the map names are `src/data/world-map-towns.json`, the base game's cities and towns (Town type 2) as its level files place them:

```
node scripts/world-map/landmarks.mjs "<Kenshi>/data/newland/leveldata/Newwworld/leveldata.level" "<Kenshi>/data/newland/leveldata/rebirth/leveldata.level" "<Kenshi>/data/newland/leveldata/Dialogue/leveldata.level"
```

## The picture

`public/images/world-map/kenshi-1024.webp` is shown; `kenshi-4096.webp` loads only for a close-up. Both are the game's own map,
`data/gui/gfx/GUI_Map.dds`, which covers -147456 to 147456 world units on both axes, north up:

```
python scripts/world-map/make-map.py "<Kenshi>/data/gui/gfx/GUI_Map.dds"
```

To use another picture, save any square picture of the same extent at those two sizes under those names, or point `worldMap` in
`src/lib/world-map.mjs` at other files (and change `extent` for another extent). Update `credit` there, and the notice in
`public/notices/artwork.txt`.
