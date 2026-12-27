---
pageId: mod-leaf
title: "PZA's LEAF (mod)"
description: "What the LEAF mod does: capes, coats, sashes and chains that move, in the original game through RE_Kenshi and in MeitouClient, and how modders use it."
---

PZA's LEAF, the Loose Ends Attachment Framework, is a mod by PZA on the Steam Workshop, in beta. It makes loose clothing move: capes, coats, ponchos, skirts, sashes and chains swing, trail and settle on the wearer. One download works in both the original game (as an RE_Kenshi plugin) and MeitouClient (as a code mod). It has no entries in the data viewer, because what it does is in code.

## What it does

- **Automatic cloth.** LEAF finds the loose parts of worn clothing, from the base game and from mods, and moves them with nothing to set up.
- **Hand-made rigs.** A mod can bring its own rig for a garment, for shapes the automatic one gets wrong.
- **Per-item rules.** A mod can tell LEAF how each of its items should move, or to leave it still, in one small file.
- **Weapon sashes and tails (MeitouClient).** Sashes and tassels hang from weapons, and tails or braids on a modded race's body swing.

## Requirements and compatibility

- In the original game it needs RE_Kenshi. In MeitouClient it needs nothing else.
- Checked releases, December 2026: LEAF 1.0.0-beta.8.2 for RE_Kenshi and 0.6.25 for MeitouClient.
- Items made for LEAF still show without it. They just don't move.

## For modders

The guides are kept up to date at [leaf.pzapxrty.dev](https://leaf.pzapxrty.dev/). Start there to choose between the automatic rig and a hand rig. The two longest are also copied here:

- [Rigging conventions](/mods/leaf/rigging): the two meshes, bone names, parenting, weights, weapon sashes, tails, and what to do when nothing moves.
- [leaf.json reference](/mods/leaf/spec): every key, its limits, and which game reads it.

Try the automatic rig first. To tell LEAF about an item, put a file named `leaf.json` in your mod's folder, next to your `.mod`:

```json
{
  "leaf": 1,
  "mod": "My Cloak Mod",
  "items": [
    { "mesh": "my_cloak_m.mesh", "autocloth": "force", "feel": "cloth", "cloak": true },
    { "mesh": "my_cloak_f.mesh", "autocloth": "force", "feel": "cloth", "cloak": true }
  ]
}
```

List LEAF as a dependency on your Workshop page. Your meshes, textures and `leaf.json` keep whatever licence you choose.

## Source and licence

It is free software under the GNU GPL, version 3 or later. Its source is on GitHub at [PZA-Mods/LEAF](https://github.com/PZA-Mods/LEAF) and [PZA-Mods/LEAFMeitou](https://github.com/PZA-Mods/LEAFMeitou).
