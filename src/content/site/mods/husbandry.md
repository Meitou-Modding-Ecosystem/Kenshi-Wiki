---
pageId: mod-husbandry
title: "Husbandry (mod)"
description: "What the Husbandry code mod for MeitouClient does: hitch, breed, train and catch animals, with a Beastmaster in Mourn and Beast Capsules."
---

Husbandry is a code mod for MeitouClient by TheIvoryDisaster on the [Steam Workshop](https://steamcommunity.com/sharedfiles/filedetails/?id=3855327618) as Kenshi Monsters GO!, with its source on [GitHub](https://github.com/Meitou-Modding-Ecosystem/Husbandry) (version 0.11.45). You raise, breed, train and catch animals: hitch them at a post, let pairs breed, teach them six new skills, buy stock from a Beastmaster in Mourn, and carry tamed beasts in Beast Capsules. Its buildings and items are made by its code when the game loads, so it has no entries in the data viewer.

## What it does

- **Getting started.** Research Animal Husbandry (level 1, no blueprint) to unlock the Hitching Post, Training Post, Pet Station, Bone Pile and Capsule Bench under the Husbandry build tab. Each can stand outside or inside. Keep Feed Animals on and build an Animal Feeder, and working animals eat when they are hungry.
- **Hitching Post.** Right-click a post with animals selected and choose Hitch here. Up to 6 animals stay in a pen round it and graze. The post's Animals button lists each one's race, sex, age, hunger and what it is doing.
- **Breeding.** Every animal is male or female. An adult pair of the same race hitched to the same post tries to breed: 50% when well fed, 25% hungry, 10% starving, then both wait 3 days. The pup is born beside its mother, joins your squad and grows into an adult. Robots never breed.
- **The Beastmaster of Mourn.** A Western Hive Beastmaster in Mourn's bar sells a male and a female garru, crab and bonedog from his pen, which refills a day after each sale, and runs a shop with every animal pack from the game and your other mods, and a few Beast Capsules.
- **Training.** Six skills, each unlocking at 10: Fetch (carries finished goods from your machines into a storage), Guard (+30 melee attack and defence near a Pet Station), Hunt (brings back Raw Meat from past the edge of your outpost), Scout (stealth), Pack (strength, so more carrying) and Tie up (hits that can knock a foe out for a moment). A trainer drills the animal at the Training Post, feeding it Raw Meat as treats.
- **Animal Handling.** A new skill for your people: better trainers teach faster, from about two days to reach 10 for a beginner to half a day for a master.
- **Beast Capsules.** The Capsule Bench makes Beast Capsules, with Blue and Gold ones from the Advanced Capture and Pre-Collapse Capture research. Knock out a wild beast and capsule it by hand or throw a capsule from up to 30 m. A wild beast breaks free 40% of the time from a plain capsule, 20% from a Blue one and 5% from a Gold one. A filled capsule shows the beast's stats and skills, and summons or recalls it fully healed.

## Settings

Under Settings, Mods: breeding on or off, days between tries, the three breeding chances, the Beastmaster of Mourn, Capsule crafting and Beast capture. On a server the host and admins set the last two for everyone. Pen radius and grazing are Animal Behaviors' settings.

## Requirements and compatibility

- MeitouClient 0.28.0 or newer, in single-player and multiplayer. It does not run in the original game.
- It needs Animal Behaviors ([Steam Workshop](https://steamcommunity.com/sharedfiles/filedetails/?id=3855309841)), loaded above it. Mods that add races go above Husbandry so their people get its throw and drill animations.
- Other code mods can add trainable skills through its API, and animals through Animal Behaviors.
- Languages: English, German, Spanish, French, Italian, Japanese, Korean, Brazilian Portuguese, Russian, Ukrainian and Simplified Chinese.

## Source and licence

It is open source under GPL-3.0-or-later. Its source is on GitHub at Meitou-Modding-Ecosystem/Husbandry.
