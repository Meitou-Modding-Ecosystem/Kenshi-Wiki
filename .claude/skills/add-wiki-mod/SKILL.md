---
name: add-wiki-mod
description: Add a Steam Workshop Kenshi mod to the mods site (data viewer, pictures, places, shared entries, page) when pointed at a Workshop item or a newly downloaded mod. Runs scripts/mod-data/Add-WikiMod.ps1, then does the parts a script cannot: the page's opening, checks, and the pull request text.
---

# Add a Workshop mod to the mods site

`scripts/mod-data/Add-WikiMod.ps1` does the mechanical work in one command (docs/fcs-viewer.md "Adding a mod from the Workshop"). It looks the item up,
downloads it with its own anonymous SteamCMD, draws its pictures, builds its viewer data (places on the map, entries shared with other mods on the
site), drafts its page, runs the mod tests and opens a pull request into beta. A small mod takes about five minutes. A large overhaul takes hours,
because of the drawing. This skill adds the steps that need judgement.

## Rules

- Work in a new worktree from `origin/beta`. Never in someone's own checkout with uncommitted changes.
- Pictures and facts only: never add model, texture or .mod files to the repository.
- Never use `C:\steamcmd`, which holds a Workshop publishing login. The script fetches its own SteamCMD into its work folder.
- Never change the real Kenshi mods folder or mods.cfg. The script builds a linked install in its work folder.
- Leave the pull request open for review, unless told to merge it.

## Steps

1. **Read the item.** Get its Workshop description and tags from Steam's public API:

   ```powershell
   $d = (Invoke-RestMethod -Method Post -Uri 'https://api.steampowered.com/ISteamRemoteStorage/GetPublishedFileDetails/v1/' -Body @{itemcount=1; 'publishedfileids[0]'='<id>'}).response.publishedfiledetails[0]
   $d.title; $d.description
   ```

   - If the description names required mods, or the mod is a patch or submod for another mod, pass those items as `-Under`, in load order.
   - A mod already on the site (src/lib/fcs-mods.mjs) can be an `-Under` too.
   - If the item ships several .mod files, choose one with `-ModFile`.
   - For an overhaul with tens of thousands of entries, check the mods site's file count after building (step 4) instead of reaching for `-Sample`.
     Pictures are packed, so the limit is rarely reached.
   - A code-only mod (an RE_Kenshi plugin, a MeitouClient code mod) takes `-Code -Name "..."`: it gets a page and no data.

2. **Run the script** from the worktree. Run it in the background when the mod is large.

   ```powershell
   .\scripts\mod-data\Add-WikiMod.ps1 <id> [-Under <id>, ...] [-Id <id>] [-Short <short>] -WorkDir C:\Users\<you>\source\repos\wiki-mods-work
   ```

   - It prints each step. Its logs are in `<WorkDir>\logs`: `draw-<id>-<kind>-<stamp>.log` for each picture kind.
   - The default `-Id`, `-Name` and `-Short` come from the Workshop title. Give shorter ones when the title is long, or ends in "Mod".

3. **Check the pictures.**
   - Search the draw logs for `mesh not found`, `no look`, `empty:` and `not drawn:`.
   - Count the mod's own entries that name a model or icon file but have no picture. These are rows in `public/fcs-viewer/mods/<id>/index.json` whose picture column is null and whose changed column is 0, and whose entry in `<Type>.json` has a `.mesh`, `.png` or `.dds` path.
   - Open a few new pictures from `public/fcs-viewer/pictures` to check they show the thing.
   - Find out why anything is missing. A path into the author's own folder (`mods\<their folder>\...`) cannot be found in a Workshop install, so the game cannot show it either.

4. **Check places and shared entries.**
   - The build prints how many entries were found at placed towns. The page's Settlements table and the viewer's "Found at" come from that.
   - `public/fcs-viewer/mods/<id>/also.json` lists entries other mods on the site also have, with what differs. The viewer shows them on each entry.
   - For a large mod, run `npm run build` with `WIKI_RELEASE_TARGET=staging`, `WIKI_EDIT_BRANCH=main` and `WIKI_CANDIDATE_BRANCH=main`. Packaging prints both sites' file counts, and each must stay under 20,000.

5. **Write the page's opening.**
   - The draft at `src/content/site/mods/<slug>.md` says only who made the mod. Add what it adds and changes, from the Workshop description, checked against the counts in `src/data/mods/<id>.json`.
   - Say whether it needs other mods.
   - Credit the author, and any mods it merges.
   - Write its digest, `src/data/mod-digests/<id>.md`: what it changes in the game overall, in at most five plain paragraphs. Borrow from the Workshop
     description, and where that is thin, read the mod's data (`public/fcs-viewer/mods/<id>/`, compared with `public/fcs-viewer/data/`): new and
     changed crops (FarmData), benches and what they make (BuildingFunctionality), research, constants and world states. Say which of farming,
     crafting and production it changes, or that it changes none.
   - Run `node --test tests/mod-data.test.mjs tests/mod-register.test.mjs`. Commit and push to the script's branch, `add-mod/<id>`.

6. **Fill in the pull request.** Use `gh pr edit <n> --body-file`. Include:
   - entries, and entries with a picture;
   - what was drawn, and anything not drawn with the reason;
   - places;
   - shared entries;
   - testing;
   - a short "Source and rights" section: pictures drawn from the base game and the mod as downloaded from the Workshop, with no game or mod files published.

   Wait for CI, and report the pull request link and those counts.
