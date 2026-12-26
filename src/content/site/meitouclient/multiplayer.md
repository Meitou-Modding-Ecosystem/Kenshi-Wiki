---
pageId: meitouclient-multiplayer
title: "MeitouClient: Multiplayer and Clans"
description: Guide to MeitouClient's experimental multiplayer modes, Clans leadership, coalitions, N-to-N wars, Mutual War, PvP zones, boss loot claims, player economy, proximity voice chat, and dedicated servers.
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
| Character and squad caps | Shared faction cap (default 30 characters, 20 per squad, 10 squads; configurable 1 to 2048). | Per-player character cap (default 10 characters per human player in the clan; configurable 1 to 2048). |
| Pausing and game speed | Slowest voted speed wins; any player can pause. | Slowest active vote wins; only admins can pause. |
| Diplomacy and PvP | No player-vs-player faction wars. | Coalitions, N-to-N wars, pairwise treaties, Mutual War, PvP zones, sparring, and boss loot claims. |

### Joining, character creation, and restarting

- **First join and onboarding guide:** Joining a Clans server for the first time spawns one starting character and opens character creation (race, name, appearance, and starting town if `--spawn-towns` is configured). Until creation is finished, the new clan is held suspended out of the world so it cannot be attacked or starved. Joining a Clans server also opens a two-column MOTD window displaying the server's greeting and active rules beside a 9-slide Clans onboarding guide (reopenable anytime with `/motd`).
- **Persistent identity:** Players are bound to their faction by a cryptographic key (`player.key` in the data folder, including Proton/Wine support via bcrypt P-256 fallback) or authenticated SteamID, not by display name. Changing your display name or reconnecting after a server restart automatically returns you to your faction.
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

- **Leaders:** The Owner can **Promote** or **Demote** faction members to **Leader** in the Clan tab. Only the Owner and Leaders can declare war, offer or end alliances, manage coalitions, start player-to-player barter trades, or invoke eminent domain. Peace offers, withdrawals, and declines remain available to all members.
- **Squad control:** In the Squads tab, the Owner can delegate or restrict control of individual squads per member. Squads without restrictions remain open to every member of the clan.

<div class="utility-gallery">
<figure><img src="/images/meitouclient/clans-factions.jpg" alt="MeitouClient Squads tab showing the faction character cap and a per-squad player control delegation checkbox" width="960" height="540" loading="lazy"><figcaption>Squads tab with scaled character limits and per-squad player control delegation.</figcaption></figure>
<figure><img src="/images/meitouclient/clans-invites.jpg" alt="MeitouClient Clan tab showing faction Owner and Member roles, Promote button, and Invite a Player list" width="960" height="540" loading="lazy"><figcaption>Clan tab for managing Owner/Leader roles and inviting other players.</figcaption></figure>
</div>

### Dissolved clans and claiming ruins

A clan (other than the host's main faction) with no seated or bound players and no living characters automatically dissolves. Its treaties and pending offers end, its name becomes free again, and its player-built structures become damaged ruins. Any other started clan can walk a living character within 1000 units of an abandoned outpost or town house and use **Claim** on the building panel to take ownership for free.

## Coalitions, diplomacy, PvP, and boss loot

Human factions interact through pairwise treaties (**Neutral**, **Allied**, or **War**), temporary **Coalitions**, and multi-faction **N-to-N wars**. Fights between human factions never trigger NPC crimes or bounties.

### Coalitions and tactical pings

- **Coalitions:** Clans can form temporary Coalitions from the **Faction -> Coalition** sub-tab without merging bases, inventories, or squad ownership (`--max-coalition-factions` caps members per coalition; default `0` is unlimited). A faction can belong to one coalition at a time and cannot join or invite a war enemy.
- **Shared coordination:** Coalition mates (along with permanent allies) share combat targeting, defence, building/door/gate repairs, medic/rescue AI (downed tactical allies can be picked up immediately without a carry offer), **Coalition** chat (`[C]`), live world map pips, custom map pin filters and scopes, four-tier building access, and boss loot claims.
- **Tactical pings:** Hold **Alt** and drag in the world to drop **Rally**, **Target**, **Defend**, or **Medic** pings visible to your clan and coalition for 15 seconds.

### N-to-N wars, Mutual War, PvP zones, sparring, and consent

- **N-to-N wars:** Multi-faction wars track two belligerent sides (attackers and defenders), each led by a war leader, with per-faction casualty counts on the **Faction -> Wars** sub-tab. Declaring war pulls permanent allies and coalition mates of both sides by default (excluding mutual allies of both). Mid-war reinforcements require approval from both war leaders by default (or only the joined side's leader with `--war-open-reinforcements`). Wars end through **Bloc peace** (between the two war leaders) or **Separate peace** (a non-leader exiting against the opposing war leader).
- **Standard Clans diplomacy:** Leaders can declare war from the Faction tab, and issuing **Attack Unprovoked** on another clan's character also starts a war once the attack engages. Peace and alliances require mutual agreement (offers expire after 300 game seconds, with HUD accept/decline alerts in Meitou UI).
- **Mutual War (`--mutual-war`):** An optional server rule (off by default) requiring **both** sides to agree before hostilities begin (war declarations start as proposals until the defending war leader accepts). While not at war, non-warring clans cannot attack, shoot, turret-target, stealth KO, loot, kidnap, cage, or pick/bash each other's locks and doors.
- **Sparring and consensual pick-up:** In Clans mode, select one fighter and right-click another clan's fighter to invite them to a consensual 1v1 spar until knockout (disable with `--no-sparring`). Right-click a friendly player's character and choose **Offer to Pick Up** to send a HUD banner prompt instead of hostile kidnapping; downed players can be healed and picked up, and **Get dropped** forces a non-warring carrier to put your character down.
- **PvP zones (`--pvp-zone <biomes>`):** Dedicated servers designate one or more biome groups as a PvP zone (default: **Bast**; set `off` to disable). Inside a PvP zone, Mutual War protections are lifted and **Attack Unprovoked** does not start a formal war, allowing free-for-all combat and looting in that area.
- **Stealth, name tags, and hidden gear:** Rival clans spot sneaking characters using the spot meter just like NPCs. Clans can set a 3-letter faction tag shown on player nameplates, which adapt to crowds with coloured faction labels. Rival name tags display only within the **Player tag range** setting (default 3000 units) of a living member of your faction and stay hidden while sneaking until spotted. By default, hidden equipment slots are revealed to hostiles and in PvP zones (`--local-hidden-slots` hides them only for the wearer's faction; `--shared-hidden-slots` hides them for everyone even in PvP).

### Bosses and boss loot claims

By default on servers, at most **1** fighter at a time can attack an NPC boss in melee (`--boss-attack-slots`), and bosses and guards leash back home past **500 m** (`--boss-leash`). On servers with `--boss-loot-claim-seconds` above 0 (default `120` seconds), defeating or downing a unique boss grants an exclusive timed claim on its body and loot to the solo human faction or coalition that dealt **strictly more than 50%** of the boss's total damage received. Until the timer expires, bystanders outside the claiming clan or coalition cannot loot or carry away the boss's unique weapons and gear.

<div class="utility-gallery">
<figure><img src="/images/meitouclient/clans-coalitions.jpg" alt="MeitouClient Faction tab showing Coalition management, Invite to coalition, Declare war, and Break alliance controls" width="960" height="540" loading="lazy"><figcaption>Faction and Coalition management, war declarations, and alliance controls.</figcaption></figure>
<figure><img src="/images/meitouclient/clans-boss-loot.jpg" alt="Player squad standing over a defeated Bugmaster with a HUD banner showing boss loot claimed" width="960" height="540" loading="lazy"><figcaption>Exclusive timed boss loot claim after defeating a unique boss.</figcaption></figure>
</div>

## Player economy, shops, four-tier access, and real estate

### Barter trade, player shops, and the Market tab

- **Live barter trade:** In Clans mode, an Owner or Leader can right-click another clan's character and pick **Trade** to open a floating barter window (accompanied by a top-center HUD trade status banner). Both sides can offer Cats, items (with item grades and full tooltips, including drag-and-drop from inventory), characters, and owned town houses or outposts. Modifying an offer resets both approvals before the trade executes.
- **Player shop counters and Shop stock:** Owners can configure completed indoor Shop Counters with per-item sale prices and buy orders. Any completed player storage in the same building or player outpost can toggle **Shop stock** (`On`/`Off`) so linked storages supply the shop counter and receive buy-order deliveries if the counter fills up. Visiting players within 20 units can buy or sell directly through the counter, transferring Cats between faction treasuries (disable with `--no-player-shops`).
- **Overview Market tab and cleanup rules:** Open the **Market** tab in the Overview window to search and browse player shops, active buy orders, and houses for sale or rent worldwide, with building icons, sortable columns, and map buttons. Servers can expire idle buy orders (`--market-order-expiry`), hide unfunded buy orders (`--hide-unfunded-buy-orders`), suspend shops of inactive factions (`--suspend-abandoned-shops`), and tune NPC counter shopping (`--daily-npc-wages`, `--npc-shopping-allowance`, `--npc-consume-purchases`, `--npc-price-ceiling`).
- **Town shop notices and signs:** Entering a town or player outpost that contains player shops shows a top-center HUD banner listing the shops and outlining their buildings on hover. Owners can also hang cosmetic **Shop signs** on buildings that have exterior sign spots.
- **Crafted item attribution:** Weapons and armour crafted by a clan record the smith's clan and players in item tooltips.

### Four-tier access and haul reach

- **Four-tier access (`Private` / `Ally` / `Coalition` / `Public`):** Building panels use four-tier dropdowns for building entry, storage and workbench usage, and shop counter trade/market visibility (keeping counter trading separate from storage usage so public shops stay safe from looting). Outpost trade visibility and custom map pins support the same tiers; **Coalition** grants access to both permanent allies and coalition mates.
- **Haul to storage reach:** In the AI tab, each faction chooses a default reach (**Private**, **Ally**, **Coalition**, or **Public**) controlling whether automatic hauling jobs use only their own storages, allied/coalition storages, or any clan's public storages. Individual production and hauling job rows can also override the faction default with a per-job reach setting.

### Property transfers, upkeep, renting, eminent domain, and inns

- **Property upkeep, outpost fees, and buyback:** By default on servers, player-owned NPC-town houses incur **1%** daily upkeep (`--town-property-upkeep`) and can be sold back to the city in Properties for **75%** of current city price (`--town-house-buyback`). Active player outposts pay daily upkeep by tier (`--outpost-upkeep`, default `100,200,400,800` Cats for tiers 0-3 in Clans, `0` otherwise), billed at midnight with no debt and itemized alongside raid strength in **Plots -> Fee ledger**.
- **Expiry, inactivity, and dismantling:** Standalone camp items, standalone furniture outside buildings or outposts, and empty build plans expire after **72 in-game hours** once vacant (including containers and their contents, with inspector and inventory countdown warnings). Dissolved clan ruins remain claimable for **72 real hours** before removal. Inactive city houses are automatically reclaimed after **14** real days of clan inactivity (`--abandoned-house-reclaim`), empty player outposts are removed (`--remove-empty-outposts`), and servers can auto-dismantle inactive solo, unallied factions' buildings (`--abandoned-building-dismantle`) or run bulk RCON `dismantle` into a persistent claimable ingredient stash accessible from the top HUD banner.
- **Property gifting:** Select any owned town house, entire player outpost, or individual house (plot) inside an outpost and click **Give** to offer it to another clan, including its interiors and storage contents.
- **House renting:** Bought town houses and outpost plots can be listed on the Market for daily Cat rent. Rent renews automatically every 24 game hours with a 24-hour grace period; tenants can end a lease immediately, while landlords give notice (matching `--reclaim-notice`, default 24 game hours) and refund the unused part of the day.
- **Eminent domain:** A town or outpost owner (or a server admin for NPC towns) can reclaim a house held by another clan, paying **1.25x** the deed price (capped at 5x base value) or 1.25x base value after the notice period (`--reclaim-notice`). Disable landlords, plots, renting, and reclaims with `--no-landlords`, cap houses per town with `--max-houses-per-town <n>`, or block road building within 25 m with `--no-road-building`.
- **Inn rentals:** Owners can set daily rent on individual beds (including skeleton repair beds), storage chests, or bed-and-chest combos. Tenants gain exclusive use of the rented unit and can pass through locked private doors and outpost gates to reach it even while the landlord is offline.

<div class="utility-gallery">
<figure><img src="/images/meitouclient/clans-trade.jpg" alt="MeitouClient floating live barter trade window showing Cats, graded items, and Accept or Decline buttons" width="960" height="540" loading="lazy"><figcaption>Two-sided live barter window with Cats, item grades, and readiness checks.</figcaption></figure>
<figure><img src="/images/meitouclient/clans-market.jpg" alt="MeitouClient Overview Market tab listing a Small Shack for rent alongside building access and property controls" width="960" height="540" loading="lazy"><figcaption>Worldwide Market tab for player shops, buy orders, and house listings.</figcaption></figure>
</div>

## Chat, proximity voice, map sharing, and Unstuck

Press **Enter** (default `OpenChat` key) to open chat and **Tab** to cycle channels:

- **Channels and shouting:** **Global** (`[G]`), **Local** (`[L]`, default 2250-unit radius from your first living selected character, configured with `--chat-local-radius`), **Faction** (`[F]`), **Coalition** (`[C]`), and persistent custom channels (managed by admins via RCON `channels`, or by players with `--player-chat-channels`; servers can also allow Global opt-out with `--global-chat-opt-out`). Sent messages also appear as overhead speech bubbles above the speaking character. Prefixing a message with `#` shouts in bold uppercase (larger in both chat and speech bubbles).
- **Mentions, shared locations, and highlights:** Type `@name` (with Tab autocomplete) to mention and ping a player. Type `@location` to insert your camera coordinates as a clickable link that opens the map and places a temporary 5-minute marker visible to recipients. Players carrying a [Meitou](/meitou-weapons)-grade weapon have their names highlighted yellow in chat with a tooltip (disable with `--no-meitou-chat-highlight`), while admin blue names take precedence over Meitou yellow.
- **3D proximity voice chat:** Built-in Opus voice chat runs over unreliable UDP or Steam P2P (with TCP fallback) with stereo spatialisation and distance rolloff matching the Local chat radius by default (configured with `--voice-radius`, disabled with `--no-voice`). Configure **Push to talk** (default `V`), **Voice activation**, microphone gain, and voice volume in Audio settings. Speaking indicators appear on overhead name tags and HUD overlays; open the Players window (**O** or `/players`) to locally **Mute voice** on any player, or use `/ignore <name>` to mute both their text and voice.
- **Chat commands:** `/players` (opens the roster, also on **O** or **Esc -> Players**), `/motd` (reopens the server's MOTD and Clans onboarding guide), `/unstuck`, `/ignore <name>`, `/unignore <name>`, `/ignored`, `/help`, `/quicksave` and `/quickload` (when `--player-quicksaves` is enabled), and admin `/announce <text>` or `/say <text>`.
- **Unstuck:** Typing `/unstuck` or clicking **Esc -> Unstuck** starts a 10-game-second wind-up (cancelled by combat, hits, imprisonment, or being picked up) with a 5-minute per-character cooldown, relocating stuck characters to safe walkable ground outside foreign outposts and locked buildings.

<div class="utility-gallery">
<figure><img src="/images/meitouclient/clans-chat-voice.jpg" alt="Characters in a town with player name tags and an overhead chat speech bubble mentioning another clan and voice chat" width="960" height="540" loading="lazy"><figcaption>Overhead chat speech bubbles, @mentions, and 3D proximity voice chat.</figcaption></figure>
<figure><img src="/images/meitouclient/clans-unstuck.jpg" alt="A lone character standing on a high plateau overlooking canyon terrain" width="960" height="540" loading="lazy"><figcaption>Use /unstuck for stuck characters or Restart Clan from the pause menu for a fresh start.</figcaption></figure>
</div>

## Hosting, dedicated servers, and server rules

- **Transports and listing:** **UDP** (default, port `27015`), **TCP**, or **Steam P2P** (Friends-Only lobbies, Steam Rich Presence, Join Game, and `meitou://` invite links). Pass `--public` and `--server-name` (plus `--public-port` if forwarded) to list a UDP server in the public browser.
- **In-game hosting:** Open **Multiplayer** from the title screen to host a new game or an existing save in the background (with `--stop-with-host`) or join by IP/address, invite link, or recent servers list.
- **Dedicated server:** Run `MeitouClient --server --no-gpu --listen 27015` with CLI flags or a `meitou.server.json` config file, or deploy the official Docker image `ghcr.io/vlcekm/meitou-server`. Dedicated servers support an allowlist (`allowlist.txt`), persistent kicks/bans/mutes (`moderation.json`), standalone server-only code plugins (`--plugins-dir`, default `<data>/plugins`, exempt from client mod parity), Source RCON (`--rcon-port`), a 7-tab Web Admin Dashboard (`--admin-port`: Overview, Economy/Player GDP via `economy.sqlite3`, Map, Chat, Players, History via `characters.sqlite3`, and Server saves/import/console; plus anonymous 5-second position telemetry in `positions.sqlite3`), and in-game admin cheats.
- **Mod parity:** Clients and servers verify a SHA-256 manifest of active mods and load order. If a client's mods differ, the join screen offers one-click **Use the server's mods and join** or **Sync from Steam Workshop and join**.
- **Offline characters and sleep:** Safe unattended player characters leave the world after 60 game seconds (immediately inside a placed town or their own outpost), and factions with all players offline enter dormant sleep after 300 game seconds so unloaded zones stop costing simulation time.

### Dedicated server options

Every server option can be passed as a CLI flag or as its camelCase key in `meitou.server.json`. See the [MeitouClient Wiki](https://github.com/VlcekM/MeitouClient/wiki/Hosting-a-dedicated-server) for the full flag and RCON reference.

#### Session, rules and PvP

| Flag / config key | Default | Effect |
| --- | --- | --- |
| `--player-mode coop\|clans` / `playerMode` | world's mode | Sets Co-op or Clans mode before the first client joins. |
| `--max-players <0-200>` / `maxPlayers` | `0` (unlimited) | Maximum simultaneous players (reconnects never refused). |
| `--spawn-towns "<list>"` / `spawnTowns` | none | Comma-separated extra starting towns selectable at character creation. |
| `--characters-per-player <1-2048>` / `charactersPerPlayer` | `10` | Clans: character cap added per human player in a faction. |
| `--coop-faction-size <1-2048>` / `coopFactionSize` | `30` | Co-op: shared faction cap (also `--coop-squad-size` `20`, `--coop-max-squads` `10`). |
| `--pause-when-empty` / `pauseWhenEmpty` | off | Pauses the world clock when no players are connected. |
| `--admin-pause-key on\|off` / `adminPauseKey` | `off` | Lets admins toggle pause with the pause key (Space); HUD buttons always work. |
| `--release-normal-speed on\|off` / `releaseNormalSpeed` | `off` | Withdraws non-forced 1x speed votes after 30 unpaused seconds out of combat. |
| `--freeze-offline` / `freezeOffline` | off | Suspends offline factions' characters, construction, production, farms, and power draw. |
| `--no-offline-raids` / `noOfflineRaids` | off | Blocks hostile campaigns against offline factions and recalls active raids. |
| `--no-offline-war` / `noOfflineWar` | off | Blocks war declarations and unprovoked attacks against offline human factions. |
| `--offline-cages-open` / `offlineCagesOpen` | off | Offline clans' locked cages, poles, and peelers do not hold other clans' player characters. |
| `--mutual-war` / `mutualWar` | off | Requires both sides to declare war and protects non-warring clans from PvP harm and theft. |
| `--war-open-reinforcements` / `warOpenReinforcements` | off | Allows joining an active N-to-N war with only the joined side's war leader approving. |
| `--max-coalition-factions <0-64>` / `maxCoalitionFactions` | `0` (unlimited) | Caps how many human factions may join one coalition. |
| `--no-sparring` / `noSparring` | off | Disables consensual 1v1 sparring until KO in Clans mode. |
| `--pvp-zone "<biomes>"` / `pvpZone` | `Bast` | Free-PvP biome groups (`off` disables). |
| `--boss-loot-claim-seconds <0-600>` / `bossLootClaimSeconds` | `120` | Exclusive loot/carry window on a downed unique boss for >50% damage (`0` disables). |
| `--no-camera-leash` / `noCameraLeash` | off | Disables the server-enforced camera leash for non-admin clients. |
| `--free-building-moves` / `freeBuildingMoves` | off | Removes the dedicated-server limit on Build Mode gizmo move distance. |
| `--local-hidden-slots` / `--shared-hidden-slots` | off | Controls whether hidden gear slots stay local or hide even in PvP. |
| `--dye-all-gear off\|per-item\|on` / `dyeAllGear` | `per-item` | Overrides clients' *Dye all colourable player gear* setting. |
| `--player-chat-channels` / `--global-chat-opt-out` | off | Allows player-managed custom chat channels and opting out of Global chat. |
| `--no-voice` / `--voice-radius <units>` | on / `2250` | Disables proximity voice chat or sets its range in world units. |
| `--no-meitou-chat-highlight` / `noMeitouChatHighlight` | off | Disables yellow chat name highlight for players carrying a Meitou weapon. |

#### Economy, property, world and recovery

| Flag / config key | Default | Effect |
| --- | --- | --- |
| `--daily-restock` / `dailyRestock` | off | NPC traders restock at midnight each game day. |
| `--per-player-vendor-cats` / `perPlayerVendorCats` | off | Gives each player faction its own share of an NPC trader's Cats purse. |
| `--vendor-respawn` / `vendorRespawn` | off | Replaces dead, caged, or kidnapped town shop vendors after a game day. |
| `--daily-npc-wages` / `--npc-shopping-allowance <cats>` | off / `2000` | Tops up NPC shoppers' wages or fallback daily shopping allowance (`0` disables). |
| `--npc-consume-purchases` / `--npc-price-ceiling <pct>` | off / `0` | NPCs consume purchases immediately; caps % of normal price paid at player counters. |
| `--market-order-expiry <days>` / `marketOrderExpiry` | `0` (off) | Expires inactive player buy orders after this many real days. |
| `--hide-unfunded-buy-orders` / `--suspend-abandoned-shops` | off | Hides unfunded buy orders; suspends shops of inactive or dissolved factions. |
| `--town-property-upkeep <pct>` / `--town-house-buyback <pct>` | `1` / `75` | Daily % upkeep on NPC-town houses; % city refund on house return (`0` disables). |
| `--outpost-upkeep <t0,t1,t2,t3>` / `outpostUpkeep` | `100,200,400,800` (Clans) | Daily Cats per active player outpost by tier 0-3 (`0` disables). |
| `--abandoned-house-reclaim <days>` / `--abandoned-building-dismantle <days>` | `14` / `0` | Reclaims inactive city houses; auto-dismantles inactive solo factions' buildings into a claimable stash. |
| `--remove-empty-outposts on\|off` / `removeEmptyOutposts` | `on` | Removes player outposts once no meaningful structures remain. |
| `--no-road-building` / `--max-houses-per-town <n>` | off / `0` | Blocks exterior building within 25 m of roads; caps owned/rented houses per town. |
| `--learn-in-place` / `--blueprint-recovery <days>` | off / `0` | Reads blueprints/maps in place; restores destroyed one-time loot blueprints once. |
| `--boss-attack-slots <1-5>` / `--boss-leash <m>` | `1` / `500` | Simultaneous melee attackers per NPC boss; max boss/guard pursuit distance. |
| `--boss-respawn <h>` / `--boss-regear <h>` / `--no-boss-assassination` | `0` / `72` / off | Unique boss respawn, looted boss re-gearing, and stealth-KO/sleep-kidnap protection. |
| `--boss-guards <factor>` / `--boss-guard-respawn <h>` | `1` / `0` | Multiplies living boss home guards and replenishes depleted guards. |
| `--nest-respawn <h>` / `--relocate-nests` | `0` / off | Rebuilds wiped-out nests and optionally relocates freely placed nests in their zone. |
| `--loot-respawn <h>` / `--unique-respawn <h>` | `0` / `0` | Refills camp/town loot containers and restores missing town artifacts/special items. |
| `--bar-recruit-respawn <h>` / `--npc-redress <h>` | `24` / `24` | Replenishes non-unique bar recruits and re-gears NPCs stripped by players (`0` disables). |
| `--town-guard-respawn` / `--police-respawn` / `--civilian-respawn` | `72` / `48` / `12` | Game hours to replace missing town guards, police chiefs, and civilians (`0` disables). |
| `--npc-prosthetics` / `--npc-return-home` / `--prisoner-decay` | `72` / `24` / `12` | Fits NPC prosthetics, returns stranded residents, removes dead NPC prisoners (`0` disables). |
| `--free-orphaned-slaves on\|off` | `on` | Frees NPC slaves when their entire captor squad dies. |
| `--npc-gate-repair` / `--npc-door-repair` / `--npc-building-repair` / `--npc-turret-repair` | `24` / `on` / `24` / `48` | Auto-repairs NPC town gates, overnight doors, damaged buildings, and broken turrets. |
| `--no-takeovers` / `--npc-relations-change` | off / off | Disables town overrides; enables dynamic NPC-to-NPC faction relations (fixed by default). |
| `--slowshift` / `--adaptive-send-rate` / `--plugins-dir` | `on` / `on` / `<data>/plugins` | Load-adaptive 15 Hz slowshift, adaptive send rate, and server-only plugin directory. |
