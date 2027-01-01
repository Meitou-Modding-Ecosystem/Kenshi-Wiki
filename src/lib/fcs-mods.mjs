// Mods whose data the viewer shows beside the base game, and whose page the wiki has. English only: mod pages are not translated.
// under: the .mod files it is built on, in load order (build.mjs --under); what it changes in them counts as changed.
// sample: show only that many entries made in its own file for each table of its page, and only those in the viewer.
// found: the least share of its own characters and squads that live somewhere (the mod tests check it; default 0.5). Lower it only for a mod whose
// people arrive mostly with world events and campaigns, and say so.
// github: Owner/Repo for a mod published as GitHub releases; the page links its releases unless the mod has a workshop id as well.
// file: the .mod file's name, which ends the string ids of the records made in it (a list for a set of mods shown as one). Data: scripts/mod-data/build.mjs (docs/fcs-viewer.md "Mods").
export const mods = [
  {id: 'uwe', name: 'Universal Wasteland Expansion', short: 'UWE', author: 'TreadLightly77', file: 'Universal Wasteland Expansion.mod', workshop: '2142406806', updated: '2025-06-26', page: '/mods/universal-wasteland-expansion'},
  {id: 'kaizo', name: 'Kenshi Kaizo', short: 'Kaizo', author: 'Seth', file: 'Kaizo.mod', workshop: '1880985984', updated: '2020-02-29', page: '/mods/kenshi-kaizo'},
  {id: 'ser', name: 'Second Empire Restored', short: 'SER', author: 'Jcolesandwich', file: 'Second Empire Restored.mod', workshop: '3847710413', updated: '2026-11-29', page: '/mods/second-empire-restored'},
  // One author's series of 46 mods, one a faction (Steam collection 3573413089), shown as one; each file is a section of its page.
  {id: 'fu', name: 'Faction Upgrades', short: 'FU', author: 'Azamat97El', file: ['FU (Anti-Slavers) ENG.mod', 'FU (Black Desert Ninjas) ENG.mod', 'FU (Black Dog) ENG.mod', 'FU (Blackshifters) ENG.mod', 'FU (Bloodraiders) ENG.mod', 'FU (Crab Raiders) ENG.mod', 'FU (Deadcat) ENG.mod', 'FU (Dust Bandits) ENG.mod', 'FU (Fishmen) ENG.mod', 'FU (Flotsam Ninjas) ENG.mod', 'FU (Grayflayers) ENG.mod', 'FU (Holy Nation Outlaws) ENG.mod', 'FU (Holy Nation) ENG.mod', 'FU (Kral\'s Chosen) ENG.mod', 'FU (Machinists) ENG.mod', 'FU (Manhunters) ENG.mod', 'FU (Mercenary Guild) ENG.mod', 'FU (Mongrel) (ENG).mod', 'FU (Nomads) ENG.mod', 'FU (Preacher Cult)(ENG).mod', 'FU (Reavers) ENG.mod', 'FU (Rebel Farmers) ENG.mod', 'FU (Red Sabre) ENG.mod', 'FU (Sand Ninja) ENG.mod', 'FU (Scavengers) ENG.mod', 'FU (Shek Kingdom) ENG.mod', 'FU (Shinobi Thieves) ENG.mod', 'FU (Shrieking Bandit) ENG.mod', 'FU (Skeletons) ENG.mod', 'FU (Skin Bandits)ENG.mod', 'FU (Slave Traders) ENG.mod', 'FU (Southern Hive) ENG.mod', 'FU (Stone Rats) ENG.mod', 'FU (Swamp Ninjas) ENG.mod', 'FU (Swampers) ENG.mod', 'FU (Tech Hunters) ENG.mod', 'FU (Trade Guild) ENG.mod', 'FU (United Cities) ENG.mod', 'FU (Yabuta Outlaws) ENG.mod', 'FU(Berserkers) ENG.mod', 'FU(Black Dragon Ninja) ENG.mod', 'FU(Canibal Hunters)(ENG).mod', 'FU(Cannibal)ENG.mod', 'FU(Grass Pirates)(ENG).mod', 'FU(Skeleton Bandits) ENG.mod', 'FU(United Heroes League)(ENG).mod'], workshop: '3573413089', updated: '2026-12-13', page: '/mods/faction-upgrades'},
  {id: 'kuo', name: 'Kenshi Ultimate Overhaul', short: 'KUO', author: 'BeatTheCount', file: 'Kenshi Ultimate Overhaul.mod', workshop: '3837593428', updated: '2026-12-25', page: '/mods/kenshi-ultimate-overhaul',
    // Most of KUO's own people arrive with world events and campaigns, not in towns.
    found: 0.3,
    under: ['Kaizo Expanded.mod', 'Universal Wasteland Expansion.mod', 'UWE - Kaizo Compatibility Patch.mod']},
  {id: 'genesis', name: 'Kenshi Genesis', short: 'Genesis', author: 'Atlas', file: 'Genesis.mod', workshop: '2228579107', updated: '2023-07-05', page: '/mods/kenshi-genesis'},
  {id: 'new-weapons-dissemination-mod', name: 'New Weapons Dissemination Mod', short: 'New Weapons Dissemination Mod', author: 'ikahurula', file: 'New Weapons Dissemination Mod.mod', workshop: '1552374986', updated: '2023-01-12', page: '/mods/new-weapons-dissemination-mod'},
  {id: 'cre', name: 'Chocolate Robotics Expansion', short: 'CRE', author: 'TheIvoryDisaster', file: 'ChocolateRoboticsExpansion.mod', workshop: '3866596621', github: 'Meitou-Modding-Ecosystem/ChocolateRoboticsExpansion', updated: '2026-12-30', page: '/mods/chocolate-robotics-expansion'},
  {id: 'living-world', name: 'Living World', short: 'Living World', author: 'Mad Scientist', file: 'LivingWorld.mod', workshop: '1772722749', updated: '2021-11-28', page: '/mods/living-world'},
  {id: 'reactive-world', name: 'Reactive World', short: 'Reactive World', author: 'Shidan', file: 'Reactive World.mod', workshop: '1358096888', updated: '2026-08-09', page: '/mods/reactive-world'},
  {id: 'amputations', name: 'Amputations', short: 'Amputations', author: 'Jame', file: 'OperatingTables.mod', workshop: '3842289155', updated: '2026-12-22', page: '/mods/amputations'},
  {id: 'building-variety', name: 'Building Variety', short: 'BV', author: 'Jame', file: 'BuildingVariety.mod', workshop: '3846561746', updated: '2026-12-24', page: '/mods/building-variety'},
  {id: 'twr', name: 'The Wasteland Remembers', short: 'TWR', author: 'aaallleeeccc', file: 'LivingWasteland.mod', workshop: '3839368189', updated: '2026-12-31', page: '/mods/the-wasteland-remembers',
    // Its outlaws, rivals, bounty hunters and bar recruits are spawned by its code, not by towns.
    found: 0.15},
  {id: 'guild-and-quests', meitou: true, name: 'Guild & Quests', short: 'G&Q', author: 'BeatTheCount', file: 'GuildQuests.mod', workshop: '3834435274', updated: '2026-12-28', about: 'Join the Adventurers Guild in 20 towns, with quest boards and trials to climb the guild ranks.', page: '/mods/guild-quests', under: ['Little Garden.mod', 'Random Furniture.mod', 'beakthing statue.mod', 'Interior Plus.mod', 'Weapon statue.mod', 'Shek Statue.mod', 'Samurai of the Nameless.mod', 'Bounty Hunter Hq.mod'],
    // Its examiners, rival camps, robbers, caravans and guild staff are spawned by its code.
    found: 0.2},
  {id: 'landmark-banners', meitou: true, name: 'Landmark Banners', short: 'Landmark Banners', author: 'BeatTheCount', file: 'LandmarkBanners.mod', workshop: '3839659223', updated: '2026-11-29', about: 'Colored banner signs on town buildings, so you can spot a bar, doctor or shop from the street.', page: '/mods/landmark-banners'},
];
// Code mods: a page each, with no viewer data (their few records show nothing; what they do is in code).
export const codeMods = [
  {id: 'supply-lines', name: "PZA's Supply Lines", author: 'PZA', workshop: '3853017634', updated: '2026-12-25', page: '/mods/supply-lines'},
  {id: 'dustlife', name: 'Dustlife', author: 'PZA', workshop: '3861739608', github: 'Meitou-Modding-Ecosystem/Dustlife', updated: '2026-12-31', page: '/mods/dustlife'},
  {id: 'leaf', name: "PZA's LEAF", author: 'PZA', workshop: '3846717847', updated: '2026-12-26', page: '/mods/leaf'},
  {id: 'excavation', name: 'Excavation', author: 'PaiDelaDeNike', workshop: '3859655142', updated: '2026-12-31', page: '/mods/excavation'},
  {id: 'unintrusive-character-titles', name: 'Unintrusive Character Titles', author: 'Jame', workshop: '3852688498', updated: '2026-12-31', page: '/mods/unintrusive-character-titles'},
  {id: 'dynamic-names', name: 'Dynamic Names', author: 'Jame', workshop: '3853164842', updated: '2026-12-25', page: '/mods/dynamic-names'},
  {id: 'fiefdom', name: 'Fiefdom', author: 'Jame', workshop: '3843652260', updated: '2026-12-31', page: '/mods/fiefdom'},
  {id: 'body-sliders', name: 'Body Sliders', author: 'Jame', workshop: '3858878124', updated: '2026-12-29', page: '/mods/body-sliders'},
  {id: 'execution', name: 'Execution', author: 'Jame', workshop: '3838346946', updated: '2026-12-21', page: '/mods/execution'},
  {id: 'timelight-map', name: 'TimeLight Map', author: 'pizzy', workshop: '3839458940', updated: '2026-12-29', about: 'A live 3D minimap that follows your squad, with hostiles, routes, injuries and towns.', page: '/mods/timelight-map'},
];
export const modById = id => mods.find(mod => mod.id === id) ?? codeMods.find(mod => mod.id === id);
/** The mods with viewer data by name, A to Z, for pickers: the list above is in the order they came to the wiki. */
export const modsByName = [...mods].sort((a, b) => a.name.localeCompare(b.name, 'en', {sensitivity: 'base'}));

export const workshopUrl = mod => 'https://steamcommunity.com/sharedfiles/filedetails/?id=' + mod.workshop;
/** Where players get the mod: its Workshop page, or its GitHub releases for a mod not on the Workshop. */
export const getUrl = mod => mod.workshop ? workshopUrl(mod) : 'https://github.com/' + mod.github + '/releases';
/** The name of the place getUrl leads to. */
export const getWhere = mod => mod.workshop ? 'Steam Workshop' : 'GitHub';
