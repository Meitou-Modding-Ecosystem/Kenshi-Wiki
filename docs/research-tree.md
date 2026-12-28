# Research tree

`/research-tree` shows the research tree that the base game and a chosen set of mods (picked from a list A to Z) make together, in the order
they load, laid out as MeitouClient's research tab lays it out. Its text is `src/content/site/research-tree.md`; the data viewer links to it at the top
(`#fcs-research`, which carries the mod shown).

## Address

`/research-tree?mods=uwe,genesis&category=Core&q=steel&id=<research ID>`: `mods` is the load order after the base game, `category` the category
shown (`all` for every one), `q` a search, `id` the research selected. A published wiki has no mod data, so a tree with mods opens on the mods
site, which serves the page too (`modsSiteFiles` in `scripts/mods-site.mjs`).

## How it is made

- Data: the viewer's files, `fcs-viewer/data/Research.json` and `index.json`, and each chosen mod's `fcs-viewer/mods/<id>/Research.json`
  (missing when the mod has no research) and `index.json`. Nothing is built for the page alone, so a mod added to the viewer is in the tree.
- Merging (`mergeResearch` in `src/lib/research-tree.mjs`): a mod's own entry replaces any earlier copy whole, as in the viewer's *In other
  mods*; its change to an entry already there sets the values it names, adds or changes the links it names and takes out those in `removed`.
  Its name comes from the mod's `index.json`. Every value keeps the value each file set, in load order, so the page can say which file wins.
- Layout (`layout`): MeitouClient's `OverviewTechTreeTab.EnsureLayout`. A research starts in its tech level's column (levels 0 and 1 share the
  first) and moves right of every research it needs; a cycle is broken at its lowest research; empty columns close up; a column is sorted tech
  level upgrades first, then by category and name, then twice by the average row of what each research needs.
- Marks on a card: the mod that made it, *Moved* or *Renamed* when a mod changed the base game's category or name, *Changed by* for each mod
  that changes it, and *Load order* where files disagree on a value or a later mod replaced an earlier copy.

## Tests

`tests/research-tree.test.mjs` checks the merge (load order, links, renames, replaced copies), the layout and UWE's moved research;
`tests/research-tree.spec.mjs` the page.
