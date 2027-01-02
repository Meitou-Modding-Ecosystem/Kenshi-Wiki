---
pageId: mod-storage
title: "Storage (mod)"
description: "What the Storage mod for MeitouClient adds to Kenshi: a storehouse with a flow grid, wires between storages and machines, haulers, filters and a network inventory."
---

Storage is a mod for Kenshi by TheIvoryDisaster on the [Steam Workshop](https://steamcommunity.com/sharedfiles/filedetails/?id=3848810521), with its source on [GitHub](https://github.com/Meitou-Modding-Ecosystem/Storage). It wires your outpost together so it runs itself: a storehouse with a flow grid, where every storage and machine in range is a card and you drag a wire from one card to another to say where goods go. It is a code mod for [MeitouClient](/meitouclient) and does not run in the original game.

- **The storehouse:** a large general storage with a 16 by 12 grid that takes any item, with stacks ten times larger than a character's. It is in the Storage build category from the start, costs 40 building materials, must be built outside, and reaches every storage and machine you own within 1500 m.
- **The flow grid:** each wire is a standing order. Wire your farms to a granary, the granary to your stoves and the stoves back to the storehouse, and food flows from field to plate. Copies of a card split one source between several targets, wires can pull from any storage and feed a machine its own product, and red and amber highlights show where a chain is full or stuck.
- **Haulers:** up to three per storehouse, working the grid top row first, left to right, up to 20 units a trip. Items keep their quality and wear, and haulers never stay loaded: anything a target can't take goes back to storage.
- **Filters:** allow or forbid items by category, sub-category or single item, with a priority from Low to Critical. The game's own haulers respect them too.
- **Quotas:** a machine can craft until a stock is reached and resume below a lower mark.
- **Network inventory:** every item stack in range, by category and container, with search. Right-click a line to send your selected character there.

Select the storehouse and press N, or click Manage storehouse, to open its window. Filters, the grid, wires and what each hauler carries are kept in your save. It is free software under the GPL-3.0.

Its code makes the storehouse's building and its window as the game loads. Its data file holds the storehouse's model, with its part and material, which is what this page and the data viewer list.

Everything on this page is read from the mod's own data file (3 entries, version of 30 December 2026). The lines characters speak are left out, as they are for the base game. That leaves 3 entries, and each one opens in the [data viewer](/fcs-viewer?mod=storage).

## Overview

Entries Storage adds (new) or changes in the base game (changed):

<div data-mod="storage" data-mod-counts></div>

## Buildings

<div data-mod="storage" data-mod-table="buildings"></div>

## In the data viewer

Pick *Storage (mod)* in the [data viewer](/fcs-viewer?mod=storage) to search all of its entries. An entry it changes shows each changed value beside the base game's.
