---
pageId: meitouclient
title: MeitouClient
description: Overview of MeitouClient, an open-source C# / .NET 11 reimplementation of the Kenshi engine, with useful links, multiplayer and Clans guides, and obsolete Workshop mods.
---

**MeitouClient** is an open-source C# and .NET 11 reimplementation of the [Kenshi](/about-kenshi) engine with native Vulkan and Apple Silicon Metal renderers. It is designed as a drop-in replacement for Windows, Linux, and macOS that runs original game content, [Forgotten Construction Set](/forgotten-construction-set) mods, and vanilla save games unchanged.

MeitouClient distributes no original game assets: a legally installed copy of Kenshi (Steam or GOG) is required.

<aside class="utility-facts" aria-label="MeitouClient facts">
<dl>
<dt>Project</dt><dd>MeitouClient (open source)</dd>
<dt>Platforms</dt><dd>Windows, Linux, macOS</dd>
<dt>Renderers</dt><dd>Vulkan, Metal (macOS)</dd>
<dt>License</dt><dd>GPL-3.0-or-later</dd>
<dt>Requirement</dt><dd>Installed copy of Kenshi (Steam or GOG)</dd>
</dl>
<p><a href="https://meitou.kenshi.wiki/">Official website (meitou.kenshi.wiki)</a></p>
</aside>

## In this section

- **[Settings](/meitouclient/settings):** Every setting, what it does, its default, what it can be set to and how the original game has it.
- **[AI goals](/meitouclient/ai-goals):** How characters choose what to do, what MeitouClient changes in their behaviour, and every goal of the base game.
- **[Multiplayer and Clans](/meitouclient/multiplayer):** How experimental Co-op and Clans multiplayer works, including faction roles, squad delegation, coalitions, N-to-N wars, Mutual War, PvP zones, boss loot claims, player shops and rentals, proximity voice chat, and dedicated servers.
- **[Translation](/meitouclient/translation):** How to translate multiplayer chat and the game's text with LibreTranslate, Google or Azure, and what it costs.
- **[Obsolete Workshop mods](/meitouclient/obsolete-mods):** A table of Steam Workshop and RE_Kenshi mods replaced by MeitouClient's built-in settings, optional fixes, and engine features.
- **[Meitou community mods](/modding/meitou):** Browse community C# code mods built for MeitouClient, or read the [code mod hooks guide](/modding/meitou/code-mod-hooks), [porting RE_Kenshi mods](/modding/meitou/porting-re-kenshi-mods), and [Make a saddle pack](/modding/meitou/make-a-saddle-pack).

## What MeitouClient changes

MeitouClient separates vanilla fidelity from optional upgrades so players can tune how close the game stays to original Kenshi:

- **Faithful and Meitou modes:** Choose **Faithful** mode to keep the original game's look, UI, and behaviour, or **Meitou** mode (the default) for modernized graphics, UI, and quality-of-life features. Every visual, interface, gameplay, and bug-fix switch can be toggled independently.
- **Modern rendering and performance:** Replaces Ogre3D and DirectX 11 with Vulkan and native macOS Metal, multi-threaded simulation and data loading, cached async navmeshes, auto-generated LODs and impostors, upscaling and frame generation (DLSS, AMD FSR, Apple MetalFX), ray-traced global illumination and shadows, volumetric clouds, FFT ocean water, and HDR10 output.
- **Native UI and tools:** Includes a GPU-rendered Meitou UI with a drag-and-snap HUD Edit Mode, a node-based Research tech tree, a built-in Custom Start generator (with live 3D preview, limbs, supplies, relations, and map start picker), a 3D Build Mode gizmo with undo/redo, and a standalone launcher with load-order diagnostics and RE_Kenshi port detection.
- **Built-in fixes and gameplay options:** Ships over 40 optional vanilla bug fixes under **Settings -> Fixes** alongside built-in settings for squad caps, attack slots, squad formations, hat hiding, XP multipliers, and more.
- **Modding:** Loads standard FCS `.mod` files and assets, natively supports `RE_Kenshi.json` file rebinds and sound banks (without loading native DLL plugins), and adds a C# code-mod API.
- **Experimental multiplayer:** Supports both shared-faction Co-op and multi-faction Clans play over UDP, TCP, or Steam P2P, as well as standalone dedicated servers.

## Getting started

1. Install Kenshi through Steam or GOG (MeitouClient locates standard Steam and GOG installs automatically, or lets you pick your Kenshi folder on first launch).
2. Download the [Meitou Launcher](https://github.com/VlcekM/MeitouClient/releases/latest) for Windows, Linux (AppImage), or macOS (Apple Silicon, Intel, or macOS 13 legacy builds).
3. Use the launcher to install the latest stable or nightly MeitouClient build, manage your mod list and load order, pick a graphics preset, and launch the game.

## Useful links

- **Official website:** [meitou.kenshi.wiki](https://meitou.kenshi.wiki/) ([Benchmarks](https://meitou.kenshi.wiki/benchmarks) · [Build from source](https://meitou.kenshi.wiki/build/))
- **Downloads:** [Latest Meitou Launcher](https://github.com/VlcekM/MeitouClient/releases/latest) · [All GitHub releases](https://github.com/VlcekM/MeitouClient/releases)
- **Source code and docs:** [GitHub repository](https://github.com/VlcekM/MeitouClient) · [Engine and architecture docs](https://github.com/VlcekM/MeitouClient/blob/master/docs/README.md)
- **Community and support:** [Meitou Discord](https://discord.gg/DVAHH2n9DR) · [Support on Ko-fi](https://ko-fi.com/martinvlcek)
- **Video showcase:** [Hero's showcase on YouTube](https://www.youtube.com/watch?v=-GCkYYJ2isA)
- **Modding:** [Writing code mods (GitHub Wiki)](https://github.com/VlcekM/MeitouClient/wiki/Writing-code-mods) · [RE_Kenshi port wishlist](https://docs.google.com/spreadsheets/d/1h6HXRgT1MbioPtgj3enuXIdevj2JWaRU8qSz-99Haoo/edit?gid=0#gid=0) · [Meitou community mods](/modding/meitou)
- **Dedicated servers:** [Dedicated server guide](https://github.com/VlcekM/MeitouClient/blob/master/docs/dedicated-server.md) · Container image `ghcr.io/vlcekm/meitou-server`
