---
pageId: mod-amputations
title: "Amputations (mod)"
description: "What the Amputations mod for MeitouClient adds to Kenshi: two operating tables where a surgeon removes a limb on purpose, with every entry in the data viewer."
---

Amputations is a mod for Kenshi by Jame on the [Steam Workshop](https://steamcommunity.com/sharedfiles/filedetails/?id=3842289155), with its source on [GitHub](https://github.com/teppuM/Kenshi-Mods-by-Jame/tree/main/amputations). It adds surgery: two operating tables where your surgeon takes off a squad member's arm or leg on purpose, for instance to make room for a better prosthetic. It is a code mod for [MeitouClient](/meitouclient) 0.33.0 or newer, which the original game ignores, and it needs no other mod. Its data file holds the tables, their research and their models; the surgery itself is in its code.

- **Operating Table,** for people. Research Surgery unlocks it (level 4, after Medicine, for an Ancient Science Book), and it is built indoors from Building Material and Fabrics. It heals like a bed.
- **Skeleton Operating Bed,** for skeletons. Research Skeleton Operating Beds unlocks it (level 4, after Skeleton Repair Beds, for two Engineering Research), and it is built indoors from Electrical Components, Iron Plates and Copper. It repairs faster than a Skeleton Repair Bed.
- **Operating.** Put the patient on the table, select your surgeon, right-click the patient and choose Amputate, then pick the limb. After a few seconds the limb drops to the ground and the stump is already tended.
- **Skill.** The surgeon's First Aid (Robotics for a skeleton) decides how much blood or oil the patient loses, from about a fifth for a master to about three fifths for a beginner. A beginner often botches it, which costs two and a half times as much and can knock the patient out, and a second botch can kill. The surgeon gains experience, and the patient toughness, as from any lost limb.

Its author made the table models from base game furniture. [Execution](/mods/execution), by the same author, cuts limbs off knocked-out enemies instead.

Everything on this page is read from the mod's own data file (8 entries, version of 22 December 2026). The lines characters speak are left out, as they are for the base game. That leaves 8 entries, and each one opens in the [data viewer](/fcs-viewer?mod=amputations).

## Overview

Entries Amputations adds (new) or changes in the base game (changed):

<div data-mod="amputations" data-mod-counts></div>

## Buildings

<div data-mod="amputations" data-mod-table="buildings"></div>

## Research

<div data-mod="amputations" data-mod-table="research"></div>

## In the data viewer

Pick *Amputations (mod)* in the [data viewer](/fcs-viewer?mod=amputations) to search all of its entries. An entry it changes shows each changed value beside the base game's.
