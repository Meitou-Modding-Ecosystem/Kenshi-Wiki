---
pageId: mod-dustlife
title: Dustlife (mod)
description: "What the Dustlife code mod for MeitouClient does: a real war between Kenshi's factions, with warbands, sieges and towns won and lost."
---

Dustlife is a code mod for MeitouClient by PZA, made together with the Meitou Modding Ecosystem group, on the Steam Workshop, in beta (version 0.9.7). Kenshi's factions fight a real war across the whole map, whether you are there or not: they raise warbands from what their towns produce, march along the roads, besiege towns, and win or lose them. Near you the warbands are real squads; far away you hear about it later. Almost all of it is code, so it has no entries in the data viewer; its one data entry is the Stolen War Orders item.

## What it does

- **Wars with reasons.** Factions go to war over hunger, revenge or creed, and the news says which. Wars wear out into truces and start again later.
- **Armies cost something.** Towns pay for the warbands, and a town that is cut off from its faction sends nothing.
- **Sieges.** A siege takes days and most fail: the town has to run out of endurance before the besiegers lose patience. The siege's map tooltip shows how long each side can last.
- **Stolen War Orders.** Attacks are planned two to four days ahead, and the Shinobi Thieves sell a copy of the plan. It tells you who attacks, where, when and with how many, marks the target on your map, and tells you when they march or call it off.
- **You can change how a siege ends.** Destroy the besiegers' supply columns (two usually end it), sell food to the town to help it hold, or buy its food to help it fall.
- **Damage and repair.** Sieges and falls damage towns and leave ruins, never your own buildings, and the holders repair them in peacetime.
- **Town takeovers (off by default).** A fallen town can switch to the game's own version of it for the new owner. This change stays in your save.

## Windows and commands

- **World map (M):** sieges, taken towns, marching warbands, supply columns and the attack plans you know of.
- **Console:** `dustlife help` lists the commands (`war`, `siege`, `status`, `off`).

## Settings

Under Settings, Mods, Dustlife, each part has its own switch: war plans, siege supply, siege damage and ruins, peacetime repairs, town takeovers, real squads near you, map markers, and each link to another mod. Changes take effect at the next new game or load. For war without lasting changes to towns, leave takeovers off and turn off siege damage.

## Requirements and compatibility

- MeitouClient 0.40.0 or newer. It is a MeitouClient code mod, not an RE_Kenshi plugin, and does not work in the original game.
- It needs no other mod. It links up with [PZA's Supply Lines](/mods/supply-lines) (warbands then use up their towns' food and arms) and The Wasteland Remembers when they are there.
- Multiplayer: the war runs on the server, and warbands can turn up near any player's people.
- The war is kept in your save. Its author advises keeping a save from before you add it.

## Source and licence

It is free software under the GNU GPL, version 3 or later. Its source comes with it in the mod folder.
