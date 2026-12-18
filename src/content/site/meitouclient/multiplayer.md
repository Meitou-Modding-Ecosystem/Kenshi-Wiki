---
pageId: meitouclient-multiplayer
title: "MeitouClient: Multiplayer and Clans"
description: Guide to MeitouClient's experimental multiplayer modes, Clans leadership, diplomacy, Mutual War, PvP zones, player economy, chat, and dedicated servers.
---

MeitouClient includes an **experimental** server-authoritative multiplayer mode built on zone-chunked world replication. Sessions support two distinct play styles: **Co-op** (one shared faction) and **Clans** (independent player factions sharing the same world).

<aside class="utility-note" role="note">
<p><strong>Experimental feature:</strong> Multiplayer is under active development. Servers and clients must run matching MeitouClient versions (matching protocol versions), and behaviour or server options can change between releases.</p>
</aside>

## Game modes: Co-op vs. Clans

When hosting a session or configuring a dedicated server, choose either `--player-mode coop` (default) or `--player-mode clans`.

| Feature | Co-op (`coop`) | Clans (`clans`) |
| --- | --- | --- |
| Factions | All players share the single player faction. | Each player founds or joins a separate human faction. |
| Cats, research, and bases | Shared across all players. | Tracked independently per clan. |
| Character and squad caps | Shared faction cap (default 30 characters, 20 per squad, 10 squads; configurable). | Per-player character cap (default 10 characters per seated player in the clan; configurable 1 to 256). |
| Pausing and game speed | Slowest voted speed wins; any player can pause. | Slowest active vote wins; only admins can pause. |
| Diplomacy and PvP | No player-vs-player faction wars. | Full pairwise treaties (Neutral, Allied, War), Mutual War option, and PvP zones. |

### Joining, character creation, and restarting

- **First join:** Joining a Clans server for the first time spawns one starting character and opens character creation (race, name, and appearance). Until creation is finished, the new clan is held suspended out of the world so it cannot be attacked or starved.
- **Persistent identity:** Players are bound to their faction by a cryptographic key (`player.key` in the data folder) or authenticated SteamID, not by display name. Changing your display name or reconnecting after a server restart automatically returns you to your faction.
- **Restarting a clan:** In Clans mode, a player can restart from the Escape menu or from the wipeout banner/prompt when no living characters remain. Restarting moves the player into a fresh clan from the server's game start; if they were alone in their old clan, the old clan's remaining characters die in place and the clan is dissolved.

## Clans, ranks, and squad control

When two or more players are in a session, the Overview window adds a **Clan** tab.

### Inviting, joining, and splitting off

- **Invites:** Invite another player from the Clan tab search or by right-clicking one of their characters (**Invite to Faction**). Invitations expire after 180 game seconds.
- **Accepting:** Accepting moves you into the inviter's clan and brings your chosen characters (up to the target clan's character cap and squad size) into a new squad. If you were the last player in your previous clan, its [Cats](/cats) transfer to your new clan.
- **Leaving / founding a new clan:** Members of a shared clan can split off using **Leave faction**, taking controllable squads or characters into a new clan while keeping completed research and known factions from the split. At least one character must remain behind if other players stay in the old clan, and you cannot take characters currently selected by another active teammate.
- **Teammate indicators:** Characters selected by a teammate display a pale-blue subtitle under their name tag and an **Also controlled by ...** indicator above the squad bar.

### Owner, Leaders, and squad delegation

Every human faction has one **Owner** (the founder, or the first player to join an unowned faction on a dedicated server). If the Owner leaves, ownership passes to the first remaining Leader, then the first seated player.

- **Leaders:** The Owner can **Promote** or **Demote** faction members to **Leader** in the Clan tab. Only the Owner and Leaders can declare war, offer or end alliances, start player-to-player barter trades, or invoke eminent domain. Peace offers, withdrawals, and declines remain available to all members.
- **Squad control:** In the Squads tab, the Owner can delegate or restrict control of individual squads per member. Squads without restrictions remain open to every member of the clan.

### Dissolved clans and claiming ruins

A clan (other than the host's main faction) with no seated or bound players and no living characters automatically dissolves. Its treaties and pending offers end, its name becomes free again, and its player-built structures become damaged ruins. Any other started clan can walk a living character within 1000 units of an abandoned outpost or town house and use **Claim** on the building panel to take ownership for free.

## Diplomacy, PvP, Mutual War, and PvP zones

Human factions interact through pairwise treaties: **Neutral**, **Allied**, or **War**. Fights between human factions never trigger NPC crimes or bounties.

- **Standard Clans diplomacy:** Leaders can declare war from the Faction tab, and issuing **Attack Unprovoked** on another clan's character also starts a war once the attack engages. Peace and alliances require mutual agreement (offers expire after 300 game seconds, with HUD accept/decline alerts in Meitou UI).
- **Stealth and name tags:** Rival clans spot sneaking characters using the spot meter just like NPCs. Rival name tags display only within the **Player tag range** setting (default 3000 units) of a living member of your faction and stay hidden while a character is sneaking until spotted.
- **Mutual War (`--mutual-war`):** An optional server rule (off by default) requiring **both** clans to declare or accept war before hostilities begin. While not at war, non-warring clans cannot attack, shoot, turret-target, stealth KO, loot, kidnap, cage, or pick/bash each other's locks and doors. Picking up and healing downed players stays allowed, and a **Get dropped** button lets you force a non-warring carrier to put your character down.
- **PvP zones (`--pvp-zone <biomes>`):** Dedicated servers designate one or more biome groups as a PvP zone (default: **Bast**; set `off` to disable). Inside a PvP zone, Mutual War protections are lifted and **Attack Unprovoked** does not start a formal war, allowing free-for-all combat and looting in that area.

## Player economy, shops, public use, and real estate

### Barter trade and player shops

- **Live barter trade:** In Clans mode, an Owner or Leader can right-click another clan's character and pick **Trade** to open a shared barter window. Both sides can offer Cats, items (displaying item grades and full tooltips), characters, and owned town houses or outposts. Modifying an offer resets both approvals before the trade executes.
- **Player shop counters:** Owners can configure completed indoor Shop Counters with per-item sale prices and buy orders. Visiting players within 20 units can buy or sell directly through the counter, transferring Cats between faction treasuries (disable with `--no-player-shops`).
- **Town shop notices and signs:** Entering a town or player outpost that contains player shops shows a top-center HUD banner listing the shops and outlining their buildings on hover. Owners can also hang cosmetic **Shop signs** on buildings that have exterior sign spots.
- **Crafted item attribution:** Weapons and armour crafted by a clan record the smith's clan and players in item tooltips.

### Public use and haul reach

- **Public access:** Production buildings and storage containers default to **Private**, but the owner can toggle them to **Public** (`Access:` on the building panel). Any human faction can operate public machines, queue or cancel crafts, and transfer items to or from them.
- **Haul to storage reach:** In the AI tab, each faction chooses **Private** (default), **Ally**, or **Public** to control whether automatic hauling jobs use only their own storages, allied clans' public storages, or any clan's public storages.

### Property transfers, renting, eminent domain, and inns

- **Property gifting:** Factions can offer to gift a bought town house, an entire player outpost, or an individual house (plot) inside an outpost, including its interiors and storage contents.
- **House renting:** Bought town houses and outpost plots can be listed on the house market for daily Cat rent. Rent renews automatically every 24 game hours with a 24-hour grace period; tenants can end a lease immediately, while landlords give notice (matching `--reclaim-notice`, default 24 game hours) and refund the unused part of the day.
- **Eminent domain:** A town or outpost owner (or a server admin for NPC towns) can reclaim a house held by another clan, paying **1.25x** the deed price (capped at 5x base value) or 1.25x base value after the notice period (`--reclaim-notice`). Disable landlords, plots, renting, and reclaims with `--no-landlords`, or cap houses per town with `--max-houses-per-town <n>`.
- **Inn rentals:** Owners can set daily rent on individual beds (including skeleton repair beds), storage chests, or bed-and-chest combos. Tenants gain exclusive use of the rented unit and can pass through locked private doors and outpost gates to reach it even while the landlord is offline.

## Chat, map sharing, and Unstuck

Press **Enter** (default `OpenChat` key) to open chat and **Tab** to cycle channels:

- **Channels:** **Global** (`[G]`), **Local** (`[L]`, default 2250-unit radius from your first living selected character, configured with `--chat-local-radius`), and **Faction** (`[F]`). Sent messages also appear as overhead speech bubbles above the speaking character.
- **Mentions and shared locations:** Type `@name` (with Tab autocomplete) to mention and ping a player. Type `@location` to insert your camera coordinates as a clickable link that opens the map and places a temporary 5-minute marker visible to recipients.
- **Meitou carrier highlight:** Players carrying a [Meitou](/meitou)-grade weapon have their names highlighted yellow in chat with a tooltip (disable with `--no-meitou-chat-highlight`).
- **Chat commands:** `/players` (opens the roster, also on **O** or **Esc -> Players**), `/unstuck`, `/ignore <name>`, `/unignore <name>`, `/ignored`, `/help`, and admin `/announce <text>` or `/say <text>`.
- **Unstuck:** Typing `/unstuck` or clicking **Esc -> Unstuck** starts a 10-game-second wind-up (cancelled by combat, hits, imprisonment, or being picked up) with a 5-minute per-character cooldown, relocating stuck characters to safe walkable ground outside foreign outposts and locked buildings.

## Hosting, dedicated servers, and server rules

- **Transports:** **UDP** (default, port `27015`), **TCP**, or **Steam P2P** (Friends-Only lobbies, Steam Rich Presence, Join Game, and `meitou://` invite links).
- **In-game hosting:** Open **Multiplayer** from the title screen to host a new game or an existing save in the background (with `--stop-with-host`) or join by IP/address, invite link, or recent servers list.
- **Dedicated server:** Run `MeitouClient --server --no-gpu --listen 27015` with CLI flags or a `meitou.server.json` config file, or deploy the official Docker image `ghcr.io/vlcekm/meitou-server`. Dedicated servers support an allowlist (`allowlist.txt`), persistent kicks/bans/mutes (`moderation.json`), Source RCON (`--rcon-port`), and a Web Admin Dashboard (`--admin-port`) with live player/property maps, load charts, chat/RCON console, and character history.
- **Mod parity:** Clients and servers verify a SHA-256 manifest of active mods and load order. If a client's mods differ, the join screen offers one-click **Use the server's mods and join** or **Sync from Steam Workshop and join**.
- **Offline characters and sleep:** Safe unattended player characters leave the world after 60 game seconds (immediately inside a placed town or their own outpost), and factions with all players offline enter dormant sleep after 300 game seconds so unloaded zones stop costing simulation time.

### Common optional server rules

All rules below can be passed as CLI flags or camelCase keys in `meitou.server.json`.

| Flag / config key | Effect |
| --- | --- |
| `--freeze-offline` / `freezeOffline` | Suspends offline factions' characters, construction, production, farms, and power draw. |
| `--no-offline-raids` / `noOfflineRaids` | Prevents hostile campaigns from targeting offline factions and retreats active raids. |
| `--offline-cages-open` / `offlineCagesOpen` | Lets prisoners escape or be freed from cages, poles, and peelers owned by an offline clan. |
| `--mutual-war` / `mutualWar` | Requires mutual war declarations and protects non-warring clans from PvP harm and theft. |
| `--pvp-zone <biomes>` / `pvpZone` | Sets free-PvP biome groups (default `Bast`; `off` disables). |
| `--learn-in-place` / `learnInPlace` | Blueprints and map items are right-clicked to learn where they lie and cannot be moved or hoarded. |
| `--vendor-respawn` / `vendorRespawn` | Replaces killed or kidnapped town shop vendors after 24 game hours. |
| `--daily-restock` / `dailyRestock` | Restocks NPC traders 24 game hours after the first trade with them since their last refill. |
| `--per-player-vendor-cats` / `perPlayerVendorCats` | Gives each player faction its own share of an NPC trader's Cats purse. |
| `--boss-respawn <hours>` / `bossRespawn` | Respawns dead or imprisoned unique characters after the configured game hours. |
| `--nest-respawn <hours>` / `nestRespawn` | Rebuilds wiped-out nests after the configured game hours when no player outpost blocks them. |
| `--loot-respawn <hours>` / `lootRespawn` | Refills camp ground items and non-shop town containers after the configured game hours. |
| `--unique-respawn <hours>` / `uniqueRespawn` | Restores missing town artifacts and special items after the configured game hours. |
| `--blueprint-recovery <days>` / `blueprintRecovery` | Restores a destroyed one-time-loot blueprint once to its original container after the delay. |
| `--no-takeovers` / `noTakeovers` | Prevents world-state town overrides from replacing towns. |
| `--no-camera-leash` / `noCameraLeash` | Disables the server-enforced camera leash for non-admin clients. |
| `--free-building-moves` / `freeBuildingMoves` | Removes the dedicated-server limit on Build Mode gizmo move distance. |
| `--pause-when-empty` / `pauseWhenEmpty` | Pauses the simulation automatically when no players are connected. |
