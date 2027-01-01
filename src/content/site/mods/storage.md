---
pageId: mod-storage
title: "Storage (mod)"
description: "What the Storage code mod for MeitouClient does: a storehouse whose flow grid sends haulers between every storage and machine in range, plus production holds and building names."
---

Storage is a code mod for MeitouClient by TheIvoryDisaster on the [Steam Workshop](https://steamcommunity.com/sharedfiles/filedetails/?id=3848810521), with its source on [GitHub](https://github.com/Meitou-Modding-Ecosystem/Storage) (version 0.2.14). It adds a storehouse with a flow grid: every storage and machine in range is a card, and a wire from one card to another tells up to three haulers where goods go. Wire farms to a granary, the granary to your stoves and the stoves back to the storehouse, and food flows from field to plate on its own. Its storehouse is made by its code when the game loads, so it has no entries in the data viewer.

## What it does

- **The storehouse.** A large general storage, 16 by 12, that takes any item, with stacks ten times larger than in a character's inventory. It is in the Storage build category from the start, costs 40 building materials, must stand outside, and reaches every storage and machine you own within 1,500 m.
- **Storage filters.** Allow or forbid items by category, sub-category or single item, and give allowed items a tier from Low to Critical, which haulers fill first. The game's own haulers respect the filters too. Put and Take priority are set here.
- **The flow grid.** Drag cards onto the grid and draw wires between them. Haulers work the grid like a page, top row first and left to right, carrying what the first card holds to the second whenever it has room. Wires pull from any storage and can feed a machine its own product, so a line of wells can pass water along to a water tower.
- **Copies and pick-up.** Copy a card (up to 8) to send one storage's goods to several places in turn, and tick Pick up to have haulers bring it loose items from the ground.
- **Problems at a glance.** Full storages show in red and idle senders in amber, with a note on the card saying what is wrong.
- **Haulers.** Up to three per storehouse, up to 20 units a trip, keeping each item's quality and wear. Haulers never stay loaded: what a target can't take goes back to the storehouse or the nearest storage that takes it.
- **Network inventory.** Every stack in range by category and container, with a search box, and a right-click that sends your selected character there.
- **Production holds.** Give any machine, farm or crafting bench a Pause at and a Resume at number: it stops making an item once your stock reaches the first and starts again when it falls to the second. A held farm keeps growing its current crop and only waits to replant.
- **Building names.** A Rename button on every building you built and own, whose name the game keeps in the save.

## Controls and settings

Select the storehouse and press N (rebindable), or click Manage storehouse, to open its window. Under Settings, Mods: whether haulers gather loose items, the window's size, and how far away a character can open an inventory with a click.

## Requirements and compatibility

- MeitouClient 0.28.0 or newer, in single-player and multiplayer. It does not run in the original game.
- It needs no other mod. Filters, the grid, wires, copies, holds and what each hauler carries are kept in your save.
- Languages: English, German, Spanish, French, Italian, Japanese, Korean, Brazilian Portuguese, Russian, Ukrainian and Simplified Chinese.

## Source and licence

It is open source under GPL-3.0-or-later. Its source is on GitHub at Meitou-Modding-Ecosystem/Storage.
