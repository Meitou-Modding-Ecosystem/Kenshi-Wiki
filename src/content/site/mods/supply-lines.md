---
pageId: mod-supply-lines
title: PZA's Supply Lines (mod)
description: "What the PZA's Supply Lines code mod for MeitouClient does: a living economy of goods, caravans, prices and shortages across Kenshi's towns."
---

PZA's Supply Lines is a code mod for MeitouClient by PZA on the Steam Workshop, in beta (version 0.13.5). Every town makes, eats and stores real goods, and caravans carry the difference along the roads, all the time and whether or not you are near. It reads everything from the game's own data, so it covers towns that other mods add too. Almost all of it is code, so it has no entries in the data viewer; its one data entry is the Stolen Caravan Route item.

## What it does

- **Goods.** Ten goods move between towns: grain, rice, cactus, fruit, meat, building materials, iron, arms, contraband and labour. Each town eats only the foods of its culture, people use up building materials, soldiers wear out arms, and smithies make arms from iron.
- **Food.** Farms restock their region's food, and a faction without farms feeds its towns from its capital. A town that is cut off forages on short rations instead of starving.
- **Shortages you can see.** A town short of food keeps its townsfolk hungry and restocks less fresh food. After three bad days it sends refugees to a fed town of its faction.
- **Caravans.** Caravans travel the road network, and each road has a danger rating. Near you a caravan is a real squad with pack animals, and its cargo is lost if it is destroyed. A caravan belongs to the town that sent it, so robbing a Holy Nation caravan angers the Holy Nation. Swamp towns smuggle contraband to cities that ban it.
- **Rich caravans.** Every two or three weeks a rich caravan carries 4,000 to 20,000 cats. The Shinobi Thieves sell a Stolen Caravan Route that marks one on your map.
- **Prices and purses.** Shop prices follow each town's stores, from 0.6 times the usual price when it has plenty to 2.2 times when it is short. A town's treasury sets its shops' purses and its wages.
- **War.** Sieges and raids hit stores and roads, and ruins that are held rebuild from the materials delivered to them. Raiding a faction's farms and caravans makes its towns go hungry.

## Windows and commands

- **World map (M):** the live road network, caravan routes, dangerous and smugglers' roads, and moving caravans.
- **Supply Ledger (Shift+U):** shortages, prices, caravans, the richest and poorest towns, and the latest events.
- **Console:** `supply help` lists the commands (`status`, `ledger`, `stock`, `on`, `off`, `reset`).

## Settings

Under Settings, Mods, PZA's Supply Lines, each part has its own switch: the whole mod, prices, real caravan squads, rich caravans and stolen routes, smuggling, ruin rebuilding, purses and wages, hungry townsfolk, half-empty food shops, refugees, the map's routes and markers, and each link to another mod.

## Requirements and compatibility

- MeitouClient 0.23.0 or newer. It is a MeitouClient code mod, not an RE_Kenshi plugin, and does not work in the original game.
- It needs no other mod. It links up with [Dustlife](/mods/dustlife), The Wasteland Remembers, Cats & Banking and Fiefdom when they are there.
- Multiplayer: it runs on the server, which sends the ledger and the map's routes to the other players. It works on Clans and dedicated servers.
- Its state is kept in your save.

## For modders

A squad template with `<SupplyLines>`, `<SupplyLines:Smuggler>` or `<SupplyLines:Guard>` in its name is used for caravans, so a mod can supply its own caravan squads. Other code mods can read its state through its economy API.

## Source and licence

It is free software under the GNU GPL, version 3 or later. Its source comes with it in the mod folder and is on GitHub at PZA-Mods/PZASupplyLines.
