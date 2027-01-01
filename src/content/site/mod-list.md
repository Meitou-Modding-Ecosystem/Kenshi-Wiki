---
pageId: mod-list
title: Kenshi mods
seoTitle: "Kenshi Mods: MeitouClient Community Mods and Workshop Overhauls"
description: "Find Kenshi mods for MeitouClient and the Steam Workshop: overhauls, factions, buildings, physics and code mods, with what each changes and every entry in the data viewer."
---

Kenshi mods from the Steam Workshop and the community mods made for [MeitouClient](/meitou), the free, open-source engine for the Kenshi you own. Each mod has a page here saying what it changes. Each data mod's entries open in the [data viewer](/fcs-viewer), beside the base game's, and the [research tree](/research-tree) shows what they add to research. Get the mods themselves from the Steam Workshop: this site describes them and hosts none of the mods' files.

Missing a mod? [Request it](/contact/mod-request) with its Steam Workshop link, the creator's preferred credit and what it changes. You can also meet mod authors and discuss releases in the **meitou-mods** channel on the [Meitou Discord](https://discord.gg/DVAHH2n9DR).

## Data mods

Mods that add or change game data, such as factions, towns, characters, gear and buildings. Ordinary Workshop mods made with the [Forgotten Construction Set](/forgotten-construction-set) run on MeitouClient unchanged; the ones marked MeitouClient are made for it.

<div data-mod-index="data"></div>

## Code mods

Community mods for MeitouClient that are mostly code, so they have no entries in the data viewer.

<div data-mod-index="code"></div>

## Make a Meitou code mod

Ordinary Kenshi mods can change game records in the [Forgotten Construction Set](/forgotten-construction-set) or supply new assets. Meitou code mods can also run C# inside the client. Follow the [MeitouClient code-mod guide][guide] for setup instructions that match your client version.

1. [Create your first mod][quickstart]. Build a C# library against your installed client and identify its entry type in the [`meitou.json` manifest][manifest].
2. [Choose what it changes][extensions]. The guide shows how to add a dialogue condition, react to a combat hit, or extend the interface. For a versioned overview of extension points and their limits, see [Code mod hooks](/modding/meitou/code-mod-hooks).
3. [Check it in game][check]. Enable the mod in the launcher and try the feature. To check that simulation results repeat, run `meitou-tools mod-check` on a save. It compares three runs and reports the first tick that differs. See [troubleshooting][troubleshooting] if the mod fails to load.

Bringing an existing mod? [Assess one RE_Kenshi feature](/modding/meitou/porting-re-kenshi-mods). To try making a dependent mod, [fit a saddle to a Pack Bull](/modding/meitou/make-a-saddle-pack) and hand the ZIP to another player.

## Tools for mod authors

- **[LEAF](/mods/leaf):** cloth physics for capes, coats, skirts, sashes and chains, with its [rigging conventions](/mods/leaf/rigging) and [leaf.json reference](/mods/leaf/spec).
- **[AI goals](/meitouclient/ai-goals):** how characters choose what to do, and what code mods can add.
- **[Blender plugins](/modding/blender-plugins):** which plugins import and export Kenshi models, skeletons and animations.
- **[Data viewer](/fcs-viewer)** and **[research tree](/research-tree):** every entry of the base game and these mods, and the research they add.

[guide]: https://github.com/VlcekM/MeitouClient/wiki/Writing-code-mods
[quickstart]: https://github.com/VlcekM/MeitouClient/wiki/Writing-code-mods#a-code-mod-in-five-minutes
[manifest]: https://github.com/VlcekM/MeitouClient/wiki/Writing-code-mods#the-manifest
[extensions]: https://github.com/VlcekM/MeitouClient/wiki/Writing-code-mods#what-you-can-register
[check]: https://github.com/VlcekM/MeitouClient/wiki/Writing-code-mods#checking-your-mod
[troubleshooting]: https://github.com/VlcekM/MeitouClient/wiki/Writing-code-mods#troubleshooting
