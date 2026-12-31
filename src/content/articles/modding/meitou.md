---
articleId: modding/meitou
title: Meitou community mods
description: "Where to find community mods for MeitouClient, the open-source Kenshi engine, and how to write a C# code mod of your own."
categories:
  - Modding
layout: modding
---

Community mods for MeitouClient are described on the [Kenshi mods site](/mod-list), beside the Workshop's data mods. This page shows how to make one of your own.

## Browse mods

The [Kenshi mods site](/mod-list) lists every Meitou mod and Workshop mod the wiki describes. To have one added, [request it](/contact/mod-request) with its Steam Workshop link.

<div class="community-mod-list">

- ### [Execution](/mods/execution)
- ### [Guild & Quests](/mods/guild-and-quests)
- ### [Kenshi Ultimate Overhaul](/mods/kenshi-ultimate-overhaul)
- ### [Landmark Banners](/mods/landmark-banners)
- ### [TimeLight Map](/mods/timelight-map)

</div>


You can also meet authors and discuss releases in the **meitou-mods** channel on the [Meitou Discord](https://discord.gg/DVAHH2n9DR).

## Make a code mod

<p data-contribution="pr-44">For a versioned overview of extension points and their limits, see <a href="/modding/meitou/code-mod-hooks">Code mod hooks</a>.</p>

Bringing an existing mod? [Assess one RE_Kenshi feature](/modding/meitou/porting-re-kenshi-mods). To try making a dependent mod, [fit a saddle to a Pack Bull](/modding/meitou/make-a-saddle-pack) and hand the ZIP to another player.

Ordinary Kenshi mods can change game records in the [Forgotten Construction Set](/forgotten-construction-set) or supply new assets. Meitou code mods can also run C# inside the client. Follow the [MeitouClient code-mod guide][guide] for setup instructions that match your client version.

1. [Create your first mod][quickstart]. Build a C# library against your installed client and identify its entry type in the [`meitou.json` manifest][manifest].
2. [Choose what it changes][extensions]. The guide shows how to add a dialogue condition, react to a combat hit, or extend the interface.
3. [Check it in game][check]. Enable the mod in the launcher and try the feature. To check that simulation results repeat, run `meitou-tools mod-check` on a save. It compares three runs and reports the first tick that differs. See [troubleshooting][troubleshooting] if the mod fails to load.

[guide]: https://github.com/VlcekM/MeitouClient/wiki/Writing-code-mods
[quickstart]: https://github.com/VlcekM/MeitouClient/wiki/Writing-code-mods#a-code-mod-in-five-minutes
[manifest]: https://github.com/VlcekM/MeitouClient/wiki/Writing-code-mods#the-manifest
[extensions]: https://github.com/VlcekM/MeitouClient/wiki/Writing-code-mods#what-you-can-register
[check]: https://github.com/VlcekM/MeitouClient/wiki/Writing-code-mods#checking-your-mod
[troubleshooting]: https://github.com/VlcekM/MeitouClient/wiki/Writing-code-mods#troubleshooting
