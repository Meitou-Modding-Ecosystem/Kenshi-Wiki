---
pageId: meitouclient-ai-goals
title: "MeitouClient: AI goals"
description: How characters choose what to do in MeitouClient, what it changes in their behaviour, what code mods can add, and every AI goal of the base game.
---

MeitouClient runs the same AI goals and AI packages as original Kenshi, from the same game files. A mod made in the [Forgotten Construction Set](/forgotten-construction-set) that changes them works without a port. This page is about what is different, and lists every goal of the base game. For the list of enums and what the fields mean, see [AI Goals](/ai-goals).

Settings and defaults are those of version 0.43.3.

## How a character chooses

MeitouClient follows the original game here. A character takes the first of these that it can carry out:

1. An order you gave it.
2. A job that can't wait: a turret guard with an enemy in sight, or an obedient slave's work.
3. An urgent goal, such as fighting or first aid.
4. A job from its job list, from the top down.
5. A non-urgent goal, such as patrolling, eating or sleeping.
6. A fluff goal.
7. Standing idle.

Between goals of the same importance, the highest score wins:

- The score is how much the character wants the goal right now, times the goal's weight.
- The goal it is already doing counts a quarter more, so characters don't flip between two goals that are nearly equal.
- Some goals count less for each squad mate already doing the same thing, so a squad spreads out.
- A goal outside its hours is not weighed.

### The three values of a goal

In an AI package, each goal has three values: the hour it starts, the hour it ends, and its weight in percent. A weight of 0 counts as 100. So 0 does not put a goal above the others: its importance (**classification**) does that. In a race's **AI Goals**, the second value is the weight, and there are no hours.

### Timing

Characters reconsider twice a second at normal speed, whatever the frame rate. In the original game, that depends on the frame rate and on how many characters are near.

## What MeitouClient changes

Each of these is a setting you can switch, and each links to its row on the [settings page](/meitouclient/settings). In the descriptions, *the game* means original Kenshi. **All fixes** on the Fixes page and **All gameplay changes** on the Advanced page set the whole page back to the original.

### Fighting

<div data-meitou-ai="Fighting"></div>

### Guards, prisoners and slaves

<div data-meitou-ai="Guards, prisoners and slaves"></div>

### Work

<div data-meitou-ai="Work"></div>

### Eating, sleeping and following

<div data-meitou-ai="Eating, sleeping and following"></div>

### Far from your squads

<div data-meitou-ai="Far from your squads"></div>

## Your squads' AI tab

The AI tab has the original game's options and four more, all for characters with the medic job:

- **Heal Neutrals:** also heal downed characters of factions that are not hostile.
- **Heal All:** heal any downed character, enemies included.
- **Heal Players:** in multiplayer, also heal downed characters of other players' factions that are not hostile.
- **Heal Carried:** also heal characters outside your allies that your characters are carrying. This is on, as in the original game. The other three start off.

## On dedicated servers

A server has rules of its own for bosses and factions:

- **Bosses and their guards stop chasing** 500 metres from home. They break off and run back. `--boss-leash` sets the distance, and 0 removes the limit.
- **Factions run by the game keep their relations with each other.** `--npc-relations-change` lets what happens in play change them, as in the original game.
- **`--no-boss-assassination`** stops unique characters from being knocked out from behind or kidnapped in their sleep. It is off by default.

## What code mods can add

C# mods can do things the Forgotten Construction Set can't:

- **New goals and jobs.** A mod claims a number from 1000 up. An AI goal with that number as its enum is weighed beside the game's own. Without the mod, that goal does nothing.
- **Orders.** A mod can give any character an order, through the same queue as your own orders.
- **Player squads on AI packages.** A mod can let the AI run one of your squads, with a home and AI packages like any other squad. Your orders and jobs still come first.

The [code mod hooks guide](/modding/meitou/code-mod-hooks) says where to start, and MeitouClient's [modding reference](https://github.com/VlcekM/MeitouClient/blob/master/docs/modding.md) has the details.

## Every goal in the base game

Each goal links to its entry in the [data viewer](/fcs-viewer), which shows the packages that use it. **Target** is the field that says who or what the goal is aimed at. Goals used by nothing are in the game's files, but no package, race or character has them.

<div data-meitou-ai="goals"></div>
