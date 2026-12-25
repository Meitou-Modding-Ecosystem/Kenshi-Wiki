// Mods whose data the viewer shows beside the base game, and whose page the wiki has. English only: mod pages are not translated.
// file: the .mod file's name, which ends the string ids of the records made in it (a list for a set of mods shown as one). Data: scripts/mod-data/build.mjs (docs/fcs-viewer.md "Mods").
export const mods = [
  {id: 'uwe', name: 'Universal Wasteland Expansion', short: 'UWE', author: 'TreadLightly77', file: 'Universal Wasteland Expansion.mod', workshop: '2142406806', updated: '2025-06-26', page: '/mods/universal-wasteland-expansion'},
  {id: 'kaizo', name: 'Kenshi Kaizo', short: 'Kaizo', author: 'Seth', file: 'Kaizo.mod', workshop: '1880985984', updated: '2020-02-29', page: '/mods/kenshi-kaizo'},
  {id: 'ser', name: 'Second Empire Restored', short: 'SER', author: 'Jcolesandwich', file: 'Second Empire Restored.mod', workshop: '3847710413', updated: '2026-11-29', page: '/mods/second-empire-restored'},
];
export const modById = id => mods.find(mod => mod.id === id);
export const workshopUrl = mod => 'https://steamcommunity.com/sharedfiles/filedetails/?id=' + mod.workshop;
