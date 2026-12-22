---
pageId: meitouclient-obsolete-mods
title: "MeitouClient: Obsolete Workshop mods"
description: Steam Workshop and RE_Kenshi mods replaced by MeitouClient's built-in settings, optional bug fixes, and engine features.
---

Many popular Steam Workshop mods and RE_Kenshi plugins exist to work around limitations or bugs in the original Kenshi engine. Because MeitouClient implements these features directly in the engine or as toggleable settings, those mods are no longer needed when playing on MeitouClient.

For mods tracked in MeitouClient's built-in table (`CoveredMods.BuiltIn`), leaving the mod enabled is detected automatically: the launcher notes that MeitouClient covers it, the game imports its setting once where applicable, and redundant code mods are skipped so they do not double-apply. You can safely disable or unsubscribe from them.

## Auto-detected Workshop mods built into MeitouClient

MeitouClient explicitly detects the following Steam Workshop items and maps them to native settings.

| Workshop mod | Workshop ID | Type | MeitouClient built-in replacement |
| --- | --- | --- | --- |
| [256 Recruitment Limit](https://steamcommunity.com/sharedfiles/filedetails/?id=705119823) (and 15 similar cap mods: [256 Squad Limit](https://steamcommunity.com/sharedfiles/filedetails/?id=3746322010), [256 People](https://steamcommunity.com/sharedfiles/filedetails/?id=1767015632), [Increased Party Size 256](https://steamcommunity.com/sharedfiles/filedetails/?id=1701119801), [64 Faction Size Limit](https://steamcommunity.com/sharedfiles/filedetails/?id=1723792132), [256 Recruits - V.1.0.68](https://steamcommunity.com/sharedfiles/filedetails/?id=3405818838), [Wolves Max Squad limits](https://steamcommunity.com/sharedfiles/filedetails/?id=1362433476), [_256 Squad Limit](https://steamcommunity.com/sharedfiles/filedetails/?id=1578601833), [increased recruitment (60 version)](https://steamcommunity.com/sharedfiles/filedetails/?id=773491398), [100 Character Limit](https://steamcommunity.com/sharedfiles/filedetails/?id=1996458247), [Max Party Size (256)](https://steamcommunity.com/sharedfiles/filedetails/?id=2133492547), [Maximized Faction size](https://steamcommunity.com/sharedfiles/filedetails/?id=801089396), [48 Faction Size Limit](https://steamcommunity.com/sharedfiles/filedetails/?id=1723790671), [100factions 22Squads](https://steamcommunity.com/sharedfiles/filedetails/?id=2018675754), [Recruitment Limit 200](https://steamcommunity.com/sharedfiles/filedetails/?id=2994957775), [Increased Faction Limit & Squad Size](https://steamcommunity.com/sharedfiles/filedetails/?id=3551190789)) | 705119823 (and 15 variants) | FCS data mod | **Settings -> Advanced -> Max faction size**, **Max squad size**, and **Max squads** |
| [Player-Only XP x10](https://steamcommunity.com/sharedfiles/filedetails/?id=3679678086) and [[MeitouClient] Player-Only XP x10](https://steamcommunity.com/sharedfiles/filedetails/?id=3838916871) | 3679678086, 3838916871 | RE_Kenshi plugin / code mod | **Settings -> Advanced -> Squad XP** (plus per-skill XP multipliers and **Others XP**) |
| [Character Highlight](https://steamcommunity.com/sharedfiles/filedetails/?id=3688641949) | 3688641949 | RE_Kenshi plugin | **Settings -> Advanced -> Hover outline** and **Highlight range** |
| [Copper Ore Drills](https://steamcommunity.com/sharedfiles/filedetails/?id=893422439) (and its 7 translation Workshop items) | 893422439 | FCS data mod | **Settings -> Advanced -> Copper drills** (adds Copper Ore Drills I to III under the same record IDs; on by default) |
| [Swamp Turtle FIX](https://steamcommunity.com/sharedfiles/filedetails/?id=2237731365) | 2237731365 | FCS data mod | **Settings -> Fixes -> Swamp turtle attacks** (on by default) |
| [Flies Are Muted](https://steamcommunity.com/sharedfiles/filedetails/?id=1173024319), [Silent Corpse Flies](https://steamcommunity.com/sharedfiles/filedetails/?id=1661152630), [Removes fly buzzing sound](https://steamcommunity.com/sharedfiles/filedetails/?id=3249760334) | 1173024319, 1661152630, 3249760334 | Audio / data mod | **Settings -> Audio -> Mute corpse flies** |
| [Immersive Flies](https://steamcommunity.com/sharedfiles/filedetails/?id=2385009404) | 2385009404 | Audio / data mod | **Settings -> Audio -> Quiet corpse flies** (with range slider) |
| [BFrizz's Extra Extensions](https://steamcommunity.com/sharedfiles/filedetails/?id=3625832102) | 3625832102 | RE_Kenshi plugin | Built directly into the engine (`VARIABLE` records, dialogue conditions 1000 to 1006, variable checks/effects, and item actions work automatically) |

## Common Workshop mod categories replaced by built-in features

Beyond the auto-detected items above, MeitouClient natively provides features that make many common categories of Workshop mods unnecessary.

| Workshop mod category / common examples | MeitouClient built-in feature | Notes |
| --- | --- | --- |
| **Attack slots mods** (Attack Slots x2, x3, x5) | **Settings -> Advanced -> Attack slots** | Configurable slider directly in settings without editing FCS combat records. |
| **Hide hats / helmets** (Invisible Hats, Hide Helmets) | **Settings -> Advanced -> Hide hats** | Supports `Off`, `Portraits only`, `On`, and **Hide other factions' hats**. |
| **Camera mods** (ErasmianFolly's Camera Tweaks, unrestricted camera / zoom mods) | **Settings -> Advanced -> Follow camera offset**, **Camera stays near your squads**, **Shift pan boost**, **Fast zone hopping** | Adjusts follow height, over-the-shoulder offset, head lock, camera leash, and pan speed. |
| **Inventory item rotation** (GetRotatedIdiot) | **Settings -> Advanced -> Item rotation** | Middle-click rotates items in inventory grids. |
| **Squad formation mods** (Formations) | **Settings -> Advanced -> Formation drag** and **Advanced squad formations** | Right-drag lines to set facing and spacing, with Line, Box, Circle, Wedge, and Column shapes per squad. |
| **Armour and backpack dyeing fixes** (Colorable Armour / Backpacks) | **Settings -> Advanced -> Dye all colourable player gear** | Bypasses `dont colorise` on 32 vanilla armours and 3 backpacks that already have colour maps. |
| **Town building unlock mods** (Build Town Buildings) | **Settings -> Advanced -> Research town buildings** | Makes town-only vanilla structures (such as Swamp/Lagoon houses, Hive Commune Hut, and Tier V walls) researchable. |
| **Build placement and furniture tweaks** | Native **Build Mode 3D gizmo**, **1mm Grid**, **Precision (Shift)**, and **Ctrl+Z / Ctrl+Y** undo/redo | Move and rotate queued ghosts and placed furniture directly in Build Mode. |
| **Simple custom-start mods** | Built-in **Custom Start** generator | Configure squad members, races, animals, missing/prosthetic limbs, skills, gear, supplies, faction relations, and a world-map start position with a live 3D preview. |
| **UI readability and dark-theme reskins** (e.g. Dark UI) | Native **Meitou UI** and **HUD Edit Mode** | Optional GPU-rendered dark rust/parchment UI with draggable docks and layout codes. Existing UI reskins like Dark UI remain usable in **Faithful** mode. |
| **Performance and reduction packs** (Compressed Textures Project, Less Foliage and Rocks, Reduced Weather Effects, Reduced Particle Effects) | Native Vulkan/Metal renderer, per-category **Texture quality**, **Foliage / Grass / Particle density**, **Low-resolution weather particles**, auto-LODs, impostors, and DLSS / FSR / MetalFX | Performance scales via built-in quality tiers and sliders instead of replacing game textures or meshes with lower-resolution mod files. |
| **Faster game-speed mods** | Customizable **2x / 5x fast speed** sliders in Settings | Adjust simulation speed multipliers directly without patching the executable. |
| **Stack splitting and looting QoL plugins** | Built-in **Split stacks** (Shift half, Alt 1, Shift+Alt slider), **Loot into backpack**, and **Drop from loot** | Works natively across inventory, bag, storage, and loot windows. |
| **Vanilla bug-fix mods** (slave escape fixes, slaver purse fixes, turret wall shots, armour clipping, mod bed alignment, heightmap hole fixes, research queue lock) | **Settings -> Fixes** (40+ optional engine fixes) | Includes **Freed slaves stay free**, **Slavers pay for slaves**, **Shots into buildings**, **Armour clipping**, **Sleepers lie along mod beds**, **Holes and needles in the ground**, **Reorder research freely**, and more (all individually toggleable, on by default). |

## RE_Kenshi plugins and endorsed C# ports

MeitouClient does **not** load native RE_Kenshi `.dll` plugins. However:

- **File rebinds and sound banks:** `RE_Kenshi.json` `FileRebinds` (including `HIDE` and `$(modroot ...)`) and `SoundBanks` work natively in MeitouClient without a DLL.
- **Endorsed Steam Workshop ports:** The Meitou Launcher tracks over 50 community-maintained C# ports of popular RE_Kenshi plugins (including Execution, Proving Grounds, Disarm, Kill Counter, Stack Sort, Job Tabs, Kenshi Affixes, Vital Read/Sense, Wanted Map, Nitoryu, Quests & Contracts, Sparring, and Transmog). When an original RE_Kenshi mod is in your list, the launcher detects it and offers one-click subscription to its MeitouClient port, along with a **Hide incompatible RE_Kenshi plugins** filter.

For details on migrating or testing a plugin, see [Does my RE_Kenshi mod need a port?](/modding/meitou/porting-re-kenshi-mods), browse [Meitou community mods](/modding/meitou), or request a port on the [RE_Kenshi port wishlist](https://docs.google.com/spreadsheets/d/1h6HXRgT1MbioPtgj3enuXIdevj2JWaRU8qSz-99Haoo/edit?gid=0#gid=0).
