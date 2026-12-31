---
pageId: mod-dynamic-names
title: "Dynamic Names (mod)"
description: "What the Dynamic Names code mod for MeitouClient does: names for new characters by culture, faction and status, from tens of thousands instead of 190."
---

Dynamic Names is a code mod for MeitouClient by Jame on the [Steam Workshop](https://steamcommunity.com/sharedfiles/filedetails/?id=3853164842), with its source on [GitHub](https://github.com/teppuM/Kenshi-Mods-by-Jame/tree/main/dynamic-names). The base game names every random character from one list of 190 names, whatever their race or faction. Dynamic Names makes up names by culture and faction instead, from JSON packs, with 55,824 base names in English and over a million and a half with modifiers. Everything it does is in its code, so it has no entries in the data viewer.

## What it does

- **Eight cultures:** Wasteland Drifter, United Cities, Holy Nation, Shek, Hiver (with Western and Southern Hive) and Skeleton.
- **Five modifiers** that stack: Outlaw or Bandit, Swamper, Slave, Noble, and a Veteran or Boss epithet.
- **Matching.** It matches base game races and factions first, falls back to keyword rules for modded ones, and lays faction rules over a race's culture.
- **Unique characters are safe.** Names of the base game's unique characters, and of every unique character in your load order, are blocked, along with names too close to them.
- **The character editor.** The new-name button at character creation, recruiting and plastic surgery rolls a name for the character's race, subrace and sex (MeitouClient 0.39.0 or newer).
- **Languages.** In a Russian or Simplified Chinese game the names are in that script, as in the base game; French and Spanish games use the English names.
- **Packs.** More packs can be dropped into its packs folder, or registered by another code mod, to add cultures and rules or replace the names for a conversion.
- **Existing saves.** It names only newly spawned named characters. Characters already in a save, unique characters, animals and names you set are left alone.

## Settings and console

Under Settings, Mods: on or off, editor name rolls, the automatic slave modifier, the veteran leader threshold, titles through [Unintrusive Character Titles](/mods/unintrusive-character-titles), and logging the names it makes. The console command `dynnames <race> [faction|--editor] [any|female|male] [count]` previews names.

## Requirements and compatibility

- MeitouClient 0.27.0 or newer. The original game ignores it.
- It needs no other mod. With Unintrusive Character Titles 0.2.0 or newer, titles such as Lord or Lady and veteran epithets become display titles instead of part of the name.

## Source and licence

Its source is on GitHub at teppuM/Kenshi-Mods-by-Jame.
