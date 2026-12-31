---
pageId: mod-timelight-map
title: "TimeLight Map (mod)"
description: "What the TimeLight Map code mod for MeitouClient does: a live 3D top-down minimap that follows your squad, with hostiles, routes, injuries and towns."
---

TimeLight Map is a code mod for MeitouClient by pizzy on the [Steam Workshop](https://steamcommunity.com/sharedfiles/filedetails/?id=3839458940), with its source on [GitHub](https://github.com/pizzy00/timelight-map) (version 1.13.4). It adds a live 3D top-down minimap that follows your squad, with a ring or an edge pointer that shows where to look, and the bearing and distance from your squad. Its author calls it a beta. Everything it does is in its code, so it has no entries in the data viewer.

## What it does

- **Your squad** as named dots, the leader in gold and anyone out cold as a hollow dot, with orange and red rings on the hurt and badly hurt, and a dotted line to where your selected people are walking. Your other squads show as small grey-blue dots.
- **Around you:** hostiles as red dots with faction labels, up to 384 non-player dots, the names of towns you have discovered, moving trade caravans, and a cone for where the camera is looking, with a scale bar and a north arrow.
- **Map updates.** It can point you to downed squad members, fights and stealth alerts first, and in quiet moments rotate through injuries, hostiles, routes, traders, places and squad spread.
- **Extras:** stealth view cones, running arrows, a combat close-up zoom, and optional widgets for squad health and hunger, the clock, cats and speed.

## Keys and settings

N shows and hides the map, Shift+N makes it big in the middle of the screen, and = and - zoom, from 10 m to 5 km across. Under Settings, Mods, TimeLight Map you choose its corner, size, round or square shape, tilt, see-through, quality presets for slower PCs, and each kind of mark. The same options are in a small config file and in the console (`topcam ...`). It hides when you hide the interface (F7).

## Requirements and compatibility

- MeitouClient 0.28.0 or newer (checked against 0.57.0); older versions of the mod are on GitHub for older MeitouClient. It does not work in the original game or with RE_Kenshi.
- It needs no other mod. A key bound in the game's own controls wins over the map's hotkeys.
- Its code ships as Meitou.Tests.dll on purpose: that assembly name lets MeitouClient show it the renderer.

## Source and licence

It is free software under the GNU GPL, version 3 or later. Its source is on GitHub at pizzy00/timelight-map. Its author says it was built with AI-assisted coding.
