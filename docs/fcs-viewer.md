# FCS data viewer

`/fcs-viewer` shows every record of Kenshi's base game: its values, its links both ways and pictures of its art. It only reads.

## What loads

| File | Holds |
| --- | --- |
| `src/data/fcs.json` | counts and a picture for each type; built into the page |
| `public/fcs-viewer/data/index.json` | one row a record: ID, name, type, picture |
| `public/fcs-viewer/data/<Type>.json` | the type's records in full, loaded when one is opened |
| `public/fcs-viewer/pictures/<hash>.webp` | pictures, named by their content; each is stored once |

`scripts/package.mjs` puts the pictures of a built site into packs of about ten (128 KB, `scripts/pack-pictures.mjs`, `src/lib/fcs-packs.mjs`), named
`<hash>.pack`, and renames them in the data to `<hash>.<place in the pack>`. The viewer loads a pack when one of its pictures comes near the view. The
pictures on the page itself stay files. `astro dev` serves every picture as its own file.

Addresses: `/fcs-viewer?type=Weapon`, `/fcs-viewer?q=beak`, `/fcs-viewer?id=476-gamedata.base`. The page's text is `src/content/site/fcs-viewer.md`, the viewer
`src/components/FcsViewer.astro` and `src/scripts/fcs-viewer.js`, the types' names and groups `src/lib/fcs-types.mjs`.

A head's entry holds only textures, so it is drawn on the bare body of the races that have it, one picture set for each different body model.

The FCS keeps peoples and kinds of animal in one type, Races, and the animals themselves in another. The viewer keeps the two types and lists the
races in two parts: a race that an Animals entry has is a kind of animal (`animalRaces` in `index.json`).

A race of people is drawn on a character who wears nothing; one that character cannot be (a robot body with women only, an animal body nothing is born as) on the first character or animal of that race, or of a race with the same body model. An animal race takes its animal's picture; in a mod (`--mod`), each race the mod makes that an animal
lists, such as a colour or a tame kind, is drawn as the first animal that lists it, born as that race, because an animal's own picture shows only
one of its races. A weapon with no model at all, such as martial arts bindings, shows its flat inventory icon.

An entry links to a wiki article when its name is an article's title and its type is one articles are about (`articleTypes`).

## Limits

- No model files: only pictures drawn from the models.
- Dialogue lines, their conditions and effects, and word swaps are left out; a record that links to them says how many.
- The packs keep the site within Cloudflare's file limit ([translations](translations.md#file-limit)).

## Updating the data

This needs a Kenshi install (`KENSHI_PATH`), the .NET SDK MeitouClient uses, a MeitouClient checkout and, for the characters and heads, a Vulkan driver (a
software one is enough). It is not run on GitHub.

```
dotnet build scripts/fcs-export -c Release -p:MeitouEngine=<MeitouClient> -o <build>
<build>/meitou-tools records <out>/records.jsonl
<build>/meitou-tools objects <out>/objects
<build>/meitou-tools characters <out>/characters
<build>/meitou-tools heads <out>/heads
<build>/meitou-tools weapons <out>/weapons
dotnet run --project <MeitouClient>/tools/Meitou.Tools -c Release -- icons <out>/icons --enhanced
node scripts/fcs-export/build-data.mjs <out>/records.jsonl <out>/objects <out>/characters <out>/heads <out>/icons <out>/weapons
```

`objects` and `characters` skip pictures that exist, so an interrupted run goes on where it stopped; `2/4` after the folder draws the third of four
parts. Load only the base game: the exporter ignores enabled mods, and `icons` needs an empty mod list.

A weapon's blade takes its finish from whoever makes it. `icons` draws each weapon out of its sheath in every manufacturer's model that makes it;
`weapons` draws every weapon with a blade model in one finish, Ancient's Mid-Grade Salvage (`scripts/fcs-export/WeaponPictures.cs`), captioned
*Shown with Ancient's finish*. build-data.mjs keeps it only where it adds something, as for a weapon no manufacturer makes (an identical picture is
kept once), and never shows a weapon by its sheath alone.

## Outpost events

The tables of [`/events`](../src/content/articles/gameplay/events/events.md) (what can come to an outpost) are made from the same records:
`node scripts/fcs-export/outpost-events.mjs <out>/records.jsonl` writes `src/data/outpost-events.json`.

## Mods

`/fcs-viewer?mod=<id>` shows a mod's entries instead of the base game's, for the mods in `src/lib/fcs-mods.mjs`. Each also has an English-only page
(`src/content/site/mods/`, `src/pages/mods/`); mod pages are not translated.

| File | Holds |
| --- | --- |
| `public/fcs-viewer/mods/<id>/index.json` | one row an entry: ID, name, type, its picture (or none), 1 when it changes a base game entry |
| `public/fcs-viewer/mods/<id>/<Type>.json` | the type's entries; a changed base game entry has only the values the mod changes, with the base game's in `base`, and the links it takes out in `removed` |
| `src/data/mods/<id>.json` | the counts and tables of the mod's page (`src/lib/mod-pages.mjs`) |
| `public/fcs-viewer/mods/<id>/also.json` | its entries that other mods here also have (not base game entries): each other mod, how many values its copy differs in and the first few |

Made from the mod's `.mod` files, the level files (base game first, then the mod's) and the base game data above:

```
node scripts/mod-data/build.mjs <id> "<Workshop folder>/<item>/<name>.mod" "<Kenshi>/data/newland/leveldata/Newwworld/leveldata.level" "<Kenshi>/data/newland/leveldata/rebirth/leveldata.level" "<Kenshi>/data/newland/leveldata/Dialogue/leveldata.level" "<Workshop folder>/<item>/leveldata/leveldata.level"
```

A set of mods shown as one (one author's series) lists every `.mod` in load order, and its `file` in `fcs-mods.mjs` is the list of their names. A mod
built on others names each with `--under "<file>.mod"` before its own, and their level files before its own: what it changes in them is shown as a
change, compared with them on top of the base game, and their entries count in where things are found. Their pictures are not borrowed.

Where things are found (`scripts/mod-data/places.mjs`): a character, squad or item lists the placed towns whose squads have it (`found`: town, squad, and
how: with the squad, sold by its traders, or carried), and `places` in `index.json` gives each such town's distance and direction from the nearest base
game town. Towns are placed by the level files' town list; an override town lies where the town it stands for lies. `at` in `index.json` gives their positions, which the
[world map](world-map.md) marks. Characters that arrive with world
events or faction campaigns are not found anywhere. The mod tests expect at least half of a mod's own characters and squads to be found somewhere; a mod
whose people mostly arrive that way sets a lower `found` share in `fcs-mods.mjs` (KUO: 0.3). Every data mod's page and viewer entries are checked
by the same tests, so a new mod needs no test of its own.

An entry other mods here also have gets a section *In other mods*: the mod whose file first made it, if that is one of them, and a link to each
other mod's copy with what it differs in (with both loaded, whichever loads later replaces the other's copy whole). `scripts/mod-data/link-mods.mjs`
writes `also.json` for every mod; `build.mjs` runs it after each export, and the mod tests check it is current. The viewer page names no mods: the
picker beside the search lists them.

Left out, as for the base game: dialogue lines, their conditions and effects, and word swaps. Also left out: the objects placed in towns and buildings.

Pictures: the exporter draws a mod's with `--mod "<mod name>"` (one for each file of a set; `--under "<mod name>"` for each mod it is built on,
loaded first but not drawn) on each of `objects`, `characters`, `heads` and `weapons` (Kenshi with the mod installed; it loads
the base game and that mod only, and draws only what the mod defines or changes). Then, before `build.mjs`:

```
node scripts/mod-data/pictures.mjs <id> <out>/objects <out>/characters <out>/heads <out>/weapons
```

It writes the WebP files into `public/fcs-viewer/pictures` (shared with the base game's, which keeps them) and lists them in
`src/data/mods/<id>.pictures.json`. An entry the mod changes without new art is listed with the base game's picture; one with none borrows one of what
it is about, as in the base game. The packs take the mods' pictures too. A mod's data is read only from its own files and those given with `--under`, so an entry it changes is compared with the base game data of this site. Run it again when the mod
or the base game data changes.

A mod shown by samples (`sample: <n>` in `fcs-mods.mjs`) keeps, in each table of its page, the first n rows made in its own file, and the viewer
has only those entries; what links to them from entries left out is not listed, and found squads and towns left out are named in the index.

Each data mod has a digest, `src/data/mod-digests/<id>.md`: what it changes in the game overall, in plain paragraphs (five at most, no headings),
shown under the mod's name above its types when the mod is picked. Start from its Workshop description and check it against its data: say what it
changes in farming, crafting, research and the production chains, or that it changes none of them. The mod tests fail for a data mod without one.

A code mod whose few records would show nothing gets a page only: list it in `codeMods` in `src/lib/fcs-mods.mjs` and write its page; the viewer
has no data for it.

To add a mod: list it in `src/lib/fcs-mods.mjs`, run the script, add its data to `src/lib/mod-pages.mjs`, link it in the *Mods* line of `src/content/site/fcs-viewer.md`, write its digest, and write its page with a route in
`src/lib/utility-routes.mjs` and `src/content.config.ts`.

### Adding a mod from the Workshop

`scripts/mod-data/Add-WikiMod.ps1` does every step above for one Workshop item and opens a pull request into `beta` (Windows, in Windows
PowerShell 5.1 or PowerShell 7, with git, node, dotnet, gh and a MeitouClient checkout beside this repository):

```powershell
.\scripts\mod-data\Add-WikiMod.ps1 <Workshop item ID or address> [-Id <id>] [-Short <short>] [-Under <item ID>, ...] [-Sample <n>]
.\scripts\mod-data\Add-WikiMod.ps1 <Workshop item ID> -Code -Author <name>
```

- It looks the item up on Steam and refuses one that is not a Kenshi item. Name and date come from Steam, the author from the `.mod` file.
- It downloads the item, and those given with `-Under`, with an anonymous SteamCMD of its own in `%LOCALAPPDATA%\KenshiWikiMods` (`-WorkDir`).
- The exporter draws against an install made of links there: the game's folders, an empty `mods` folder and the downloaded items as its
  Workshop. The real game, its `mods` folder and its mods.cfg are not touched, and the game can be running.
- On a branch `add-mod/<id>` from `origin/beta`, `scripts/mod-data/register.mjs` lists the mod (its entry, route, page id and viewer link), then
  `build.mjs`, `pictures.mjs` and `build.mjs` again make its data, `register.mjs page` drafts its page from the tables that have rows, and the mod
  tests run. Logs are in `<work folder>\logs`.
- The pull request stays open: the draft page says only who made the mod, and the mod has no digest yet. Write what it does in both, then merge.
- `-ExportOnly` only downloads and draws; `-NoPullRequest` commits without pushing. An item with several `.mod` files needs `-ModFile`; a set
  of mods shown as one (as Faction Upgrades) is still added by hand.
