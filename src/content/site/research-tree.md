---
pageId: research-tree
title: Research tree
description: See Kenshi's research tree with the mods you choose, in your load order, as MeitouClient draws it, with what each research unlocks and which mod it comes from.
---

Pick mods below and put them in your load order to see the research tree they make together, laid out the way MeitouClient's research tab lays it out. Select a research to see what it needs, what it costs and what it unlocks.

## Reading the tree

- **Columns** are tech levels: a research sits in its own level's column, or further right when it needs research from that column or later.
- **Lines** run from a research to each research that needs it. Select or point at a research to light up everything before and after it.
- **The tag** on each research names the mod that made it. Research from the base game has none.
- **Changed by** marks research that mods change. **Moved** and **Renamed** mark research a mod put in another category or gave another name, as UWE does with many of the base game's.
- **Load order matters** where a mark says two files set a value differently: the file loaded last wins. The selected research lists every value each file set, in load order. Move a mod up or down to see the tree change.

## About this data

- Research comes from the base game and each mod's data in the [data viewer](/fcs-viewer), merged the way the game merges mods: a mod's new research replaces any earlier copy, and a mod's change to research already there sets only the values and links it names.
- Research that code mods add while the game runs is not shown, and neither is research from mods the viewer does not have. A link to something from a mod that is not loaded shows the file it comes from.
- [Request a mod](/contact/mod-request) to have it added.
