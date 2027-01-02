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
| Character and squad caps | Shared faction cap (default 30 characters, 20 per squad, 10 squads, configurable). | Per-player character cap (default 10 characters per seated player in the clan; configurable 1 to 2048). |
| Pausing and game speed | Slowest voted speed wins; any player can pause. | Slowest active vote wins; only admins can pause. |
| Diplomacy and PvP | No player-vs-player faction wars. | Coalitions, N-to-N wars, pairwise treaties, Mutual War, PvP zones, sparring, and boss loot claims. |

### Joining, character creation, and restarting

- **First join and onboarding guide:** Joining a Clans server for the first time spawns one starting character and opens character creation (race, name, appearance, and starting town if `--spawn-towns` is configured). Until creation is finished, the new clan is held suspended out of the world so it cannot be attacked or starved. Type `/motd` to reopen the server greeting, rules and Clans guide, including [outpost costs](#outpost-founding-and-upkeep).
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

### Boss loot claims

By default in Clans, at most **1** fighter at a time can attack an NPC boss in melee (`--boss-attack-slots`), and bosses and guards leash back home past **500 m** (`--boss-leash`). On servers with `--boss-loot-claim-seconds` above 0 (default `120` seconds), defeating or downing a unique boss grants an exclusive timed claim on its body and loot to the solo human faction or coalition that dealt **strictly more than 50%** of the boss's total damage received. Until the timer expires, bystanders outside the claiming clan or coalition cannot loot or carry away the boss's unique weapons and gear.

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

### Property transfers, renting, eminent domain, and inns

- **Town houses** cost **2%** of their assessed value per in-game day by default in Clans (`--town-property-upkeep`). In Properties, sell a house back to the city for **75%** of its current price (`--town-house-buyback`). [Outpost fees](#outpost-founding-and-upkeep) are calculated separately.
- **Expiry, inactivity, and dismantling:** Standalone camp items, standalone furniture outside buildings or outposts, and empty build plans expire after **72 in-game hours** once vacant (including containers and their contents, with inspector and inventory countdown warnings). Dissolved clan ruins remain claimable for **72 real hours** before removal. Inactive city houses are automatically reclaimed after **14** real days of clan inactivity by default in Clans (`--abandoned-house-reclaim`), empty player outposts are removed (`--remove-empty-outposts`), and servers can auto-dismantle inactive solo, unallied factions' buildings (`--abandoned-building-dismantle`) or run bulk RCON `dismantle` into a persistent claimable ingredient stash accessible from the top HUD banner.
- **Property gifting:** Select any owned town house, entire player outpost, or individual house (plot) inside an outpost and click **Give** to offer it to another clan, including its interiors and storage contents.
- **House renting:** Bought town houses and outpost plots can be listed on the Market for daily Cat rent. Rent renews automatically every 24 game hours with a 24-hour grace period; tenants can end a lease immediately, while landlords give notice (matching `--reclaim-notice`, default 24 game hours) and refund the unused part of the day.
- **Eminent domain:** A town or outpost owner (or a server admin for NPC towns) can reclaim a house held by another clan, paying **1.25x** the deed price (capped at 5x base value) or 1.25x base value after the notice period (`--reclaim-notice`). Disable landlords, plots, renting, and reclaims with `--no-landlords`, cap houses per town with `--max-houses-per-town <n>`, or block road building within 25 m with `--no-road-building`.
- **Inn rentals:** Owners can set daily rent on individual beds (including skeleton repair beds), storage chests, or bed-and-chest combos. Tenants gain exclusive use of the rented unit and can pass through locked private doors and outpost gates to reach it even while the landlord is offline.

<div class="utility-gallery">
<figure><img src="/images/meitouclient/clans-trade.jpg" alt="MeitouClient floating live barter trade window showing Cats, graded items, and Accept or Decline buttons" width="960" height="540" loading="lazy"><figcaption>Two-sided live barter window with Cats, item grades, and readiness checks.</figcaption></figure>
<figure><img src="/images/meitouclient/clans-market.jpg" alt="MeitouClient Overview Market tab listing a Small Shack for rent alongside building access and property controls" width="960" height="540" loading="lazy"><figcaption>Worldwide Market tab for player shops, buy orders, and house listings.</figcaption></figure>
</div>

### Outpost founding and upkeep

In Clans mode, upkeep is due **at midnight each in-game day** by default. At least one clan member must be online then. If the whole clan is offline, the game skips that day and never bills it later. Check **Plots → Fee ledger** for your clan's estimate and payment history.

**Founding** costs 25,000 Cats for your first outpost, 100,000 for the second, 250,000 for the third and 500,000 for each additional one. Build mode quotes the one-time fee and the new daily total before you confirm. Only new outposts left after merging count toward the fee.

**Daily upkeep** adds two amounts for each active outpost.

| Outpost tier | Base Cats per day |
| --- | ---: |
| 0 | 1,000 |
| 1 | 2,000 |
| 2 | 3,000 |
| 3 | 5,000 |

Add 1,000 Cats for each earlier active outpost in the same clan, in town number order. The first has no surcharge, the second adds 1,000, the third adds 2,000, and so on. The count continues across tiers.

With four tier 0 outposts and one tier 3, the base fees total 9,000 Cats (4 × 1,000 + 5,000). Expansion adds 10,000 (0 + 1,000 + 2,000 + 3,000 + 4,000). **You pay 19,000 Cats per in-game day** before any guard wages.

Retained mercenary guards have separate wages. Hosts can change the [billing rules](#common-optional-server-rules).

## Chat, proximity voice, map sharing, and Unstuck

Press **Enter** (default `OpenChat` key) to open chat and **Tab** to cycle channels:

- **Channels and shouting:** **Global** (`[G]`), **Local** (`[L]`, default 2250-unit radius from your first living selected character, configured with `--chat-local-radius`), **Faction** (`[F]`), **Coalition** (`[C]`), and persistent custom channels (managed by admins via RCON `channels`, or by players with `--player-chat-channels`; servers can also allow Global opt-out with `--global-chat-opt-out`). Sent messages also appear as overhead speech bubbles above the speaking character. Prefixing a message with `#` shouts in bold uppercase (larger in both chat and speech bubbles).
- **Mentions, shared locations, and highlights:** Type `@name` (with Tab autocomplete) to mention and ping a player. Type `@location` to insert your camera coordinates as a clickable link that opens the map and places a temporary 5-minute marker visible to recipients. Players carrying a [Meitou](/meitou-weapons)-grade weapon have their names highlighted yellow in chat with a tooltip (disable with `--no-meitou-chat-highlight`), while admin blue names take precedence over Meitou yellow. Servers can also enable automatic [chat translation](/meitouclient/translation) with `--chat-translation`.
- **3D proximity voice chat:** Built-in Opus voice chat runs over unreliable UDP or Steam P2P (with TCP fallback) with stereo spatialisation and distance rolloff matching the Local chat radius by default (configured with `--voice-radius`, disabled with `--no-voice`). Configure **Push to talk** (default `V`), **Voice activation**, microphone gain, and voice volume in Audio settings. Speaking indicators appear on overhead name tags and HUD overlays; open the Players window (**O** or `/players`) to locally **Mute voice** on any player, or use `/ignore <name>` to mute both their text and voice.
- **Chat commands:** `/players` (opens the roster, also on **O** or **Esc -> Players**), `/motd` (reopens the server's MOTD and Clans onboarding guide), `/hub` (Hub restoration contributions when progression is enabled), `/titles` (Clans chat badges), `/unstuck`, `/ignore <name>`, `/unignore <name>`, `/ignored`, `/help`, `/quicksave` and `/quickload` (when `--player-quicksaves` is enabled), and admin `/announce <text>`, `/say <text>`, `/granttitle`, `/revoketitle`, `/grantadmin`, and `/revokeadmin`.
- **Unstuck:** Typing `/unstuck` or clicking **Esc -> Unstuck** starts a 10-game-second wind-up (cancelled by combat, hits, imprisonment, or being picked up) with a 5-minute per-character cooldown, relocating stuck characters to safe walkable ground outside foreign outposts and locked buildings.

<div class="utility-gallery">
<figure><img src="/images/meitouclient/clans-chat-voice.jpg" alt="Characters in a town with player name tags and an overhead chat speech bubble mentioning another clan and voice chat" width="960" height="540" loading="lazy"><figcaption>Overhead chat speech bubbles, @mentions, and 3D proximity voice chat.</figcaption></figure>
<figure><img src="/images/meitouclient/clans-unstuck.jpg" alt="A lone character standing on a high plateau overlooking canyon terrain" width="960" height="540" loading="lazy"><figcaption>Use /unstuck for stuck characters or Restart Clan from the pause menu for a fresh start.</figcaption></figure>
</div>

## Clans progression and Hub restoration

Dedicated Clans servers can opt in with `--clan-progression on` (`"clanProgression": true` in `meitou.server.json`):

- **Hub restoration (`/hub`):** Enabled by default behind `clanProgression` (`--hub-restoration on|off`, custom bills via `--hub-costs`). Clans contribute Cats and materials toward five shared restoration tiers, expanding the build exclusion radius, adding 40 sale plots per tier (200 at tier V), guards, civilian walkers, +10,000 Cats per vendor per tier, and new public buildings (Watchtower, Barracks, shops, Hospital, and five large bars). Admins can cycle tiers 0 to 5 from F10 when `--admin-hub-tier on` is set.
- **Chat titles and badges (`/titles`):** Enabled by default behind `clanProgression` (`--chat-titles on|off`) for faction badge rentals, plus admin-awarded Veteran and Distinguished Veteran badges (`granttitle` / `revoketitle`).

## Hosting, dedicated servers, and server rules

- **Transports and listing:** **UDP** (default, port `27015`), **TCP**, or **Steam P2P** (Friends-Only lobbies, Steam Rich Presence, Join Game, and `meitou://` invite links). Pass `--public` and `--server-name` (plus `--public-port` if forwarded) to list a UDP server in the public browser.
- **Official community server:** Listed in the launcher's **Servers** tab with a verified shield at `play.cmp.martinvlcek.sk:27015`.
- **In-game hosting:** Open **Multiplayer** from the title screen to host a new game or an existing save in the background (with `--stop-with-host`) or join by IP/address, invite link, or recent servers list.
- **Dedicated server:** Run `MeitouClient --server --no-gpu --listen 27015` with CLI flags or a `meitou.server.json` config file, or deploy the official Docker image `ghcr.io/vlcekm/meitou-server`. Dedicated UDP/TCP servers support up to **500** players (hosted and Steam clamp to 200), login pacing (`--join-rate`, `--max-queue`), an allowlist (`allowlist.txt`), a SQLite server database (`multiplayer/server.sqlite3` for tickets, bans, mutes, warnings, channels, Global opt-outs, and remembered admin logins), Discord webhooks (`--ticket-webhook`, `--moderation-webhook`), Source RCON (`--rcon-port`), the Web Admin Dashboard (`--admin-port`: Overview, Economy via `economy.sqlite3`, Map, Chat, Players, Tickets, History via `characters.sqlite3`, and Server), optional anonymous combat CSV logging (`--combat-data`), and in-game admin cheats and tickets (**Esc -> Admin help** / **Tickets**).
- **Mod parity:** Clients and servers verify a SHA-256 manifest of active mods and load order (server-only plugins under `plugins/` or `--plugins-dir` are excluded). If a client's mods differ, the join screen offers one-click **Use the server's mods and join** or **Sync from Steam Workshop and join**.
- **Position history** records anonymous coordinates every five real seconds in `positions.sqlite3` on dedicated servers running without `--stop-with-host`.
- **Offline characters and sleep:** Safe unattended player characters leave the world after 60 game seconds (immediately inside a placed town or their own outpost), and factions with all players offline enter dormant sleep after 300 game seconds so unloaded zones stop costing simulation time.

### Common optional server rules

Every server option can be passed as a CLI flag or as its camelCase key in `meitou.server.json`. See the [MeitouClient Wiki](https://github.com/VlcekM/MeitouClient/wiki/Hosting-a-dedicated-server) for the full flag and RCON reference.

| Flag / config key | Effect |
| --- | --- |
| `--outpost-upkeep <t0,t1,t2,t3>` / `outpostUpkeep` | Sets [outpost base rates](#outpost-founding-and-upkeep) by tier. Use `0` to disable founding fees, tier prices and expansion charges. |
| `--offline-upkeep` / `offlineUpkeep` | Charges property and outpost upkeep even when the entire clan is offline. Off by default. |
| `--real-day-billing` / `realDayBilling` | Bills upkeep and rentals once per real UTC day. Off by default. |
| `--freeze-offline` / `freezeOffline` | Suspends offline factions' characters, construction, production, farms, and power draw. |
| `--no-offline-raids [on\|off]` / `noOfflineRaids` | Prevents hostile campaigns from targeting offline factions and retreats active raids (default on). |
| `--no-offline-break-ins [on\|off]` / `noOfflineBreakIns` | Blocks NPCs from bashing doors/gates/walls or picking/cutting locks into offline factions' bases (default on). |
| `--local-raid-spawns [on\|off]` / `localRaidSpawns` | Spawns hostile raids outside player outposts after the countdown (default on in Clans, off in Co-op). |
| `--raid-scaling combined\|outposts\|tier\|off` / `raidScaling` | Scales raid size by outpost count, target tier or both (Clans default). |
| `--raid-budget <n>` / `raidBudget` | Server-wide cap on marching and assaulting player raids (default `20`; `0` holds new starts). |
| `--adaptive-patrol-spawns on\|off` / `adaptivePatrolSpawns` | Allows closer wild patrol spawns away from cameras on crowded servers (default on). |
| `--offline-cages-open` / `offlineCagesOpen` | Lets prisoners escape or be freed from cages, poles, and peelers owned by an offline clan. |
| `--mutual-war` / `mutualWar` | Requires mutual war declarations and protects non-warring clans from PvP harm and theft. |
| `--pvp-zone <biomes>` / `pvpZone` | Sets free-PvP biome groups in Clans (default `Bast`; `off` disables). |
| `--max-coalition-factions <n>` / `maxCoalitionFactions` | Caps how many human factions may join one coalition (`0` = unlimited). |
| `--war-open-reinforcements` / `warOpenReinforcements` | Allows factions to join an active N-to-N war with only the joined side's war leader approving instead of both. |
| `--boss-loot-claim-seconds <s>` / `bossLootClaimSeconds` | Exclusive timed loot/carry claim on a downed unique boss for the faction or coalition dealing >50% damage (default `120`; `0` disables). |
| `--logout-near-enemies <s>` / `logoutNearEnemies` | Game seconds a nearby enemy keeps a character in the world after its player logs off (`0` = no limit). |
| `--no-sparring` / `noSparring` | Disables consensual 1v1 sparring in Clans mode. |
| `--sparring-xp <x>` / `sparringXp` | Clans: combat XP multiplier while sparring (default `0.5`; `0` = none, `1` = normal). |
| `--start-stats <n\|n-n>` / `startStats` | Sets starting stats (`15`) or range (`10-20`, 1 to 100) for new players' characters. |
| `--max-players <n>` / `maxPlayers` | Caps seated players including host (`0` = unlimited; up to 500 dedicated UDP/TCP, 200 hosted/Steam). |
| `--join-rate <n>` / `joinRate` | Max players admitted per second from the login queue (default `2` dedicated, `0` host). |
| `--max-queue <n>` / `maxQueue` | Max clients waiting in the login queue when full or pacing (default `64` dedicated, `0` host). |
| `--public-host <name>` / `publicHost` | DNS-only A record hostname advertised with `--public` (no port). |
| `--no-voice` / `noVoice` | Disables 3D proximity voice chat on the server (enabled by default). |
| `--voice-radius <units>` / `voiceRadius` | Sets proximity voice range in world units (defaults to `--chat-local-radius`, `2250`). |
| `--chat-translation <service>` / `chatTranslation` | Enables server-side chat translation (`off`, `libretranslate`, `google`, `azure`). |
| `--player-chat-channels` / `playerChatChannels` | Allows non-admins to create and manage custom chat channels. |
| `--global-chat-opt-out` / `globalChatOptOut` | Allows players to opt out of Global chat (announcements still arrive). |
| `--characters-per-player <n>` / `charactersPerPlayer` | Sets per-player character cap added to a clan in Clans mode (1 to 2048, default `10`). |
| `--coop-faction-size <n>` / `coopFactionSize` | Sets shared faction character cap in Co-op mode (default `30`; also `--coop-squad-size` `20`, `--coop-max-squads` `10`). |
| `--shared-hidden-slots` / `sharedHiddenSlots` | Shares hidden equipment slots with other players instead of keeping them local to the owning faction's view. |
| `--no-meitou-chat-highlight` / `noMeitouChatHighlight` | Disables yellow chat name highlights and tooltips for players carrying a Meitou weapon. |
| `--learn-in-place` / `learnInPlace` | Blueprints and map items are right-clicked to learn where they lie and cannot be moved or hoarded. |
| `--vendor-respawn [hours]` / `vendorRespawn` | Replaces killed or kidnapped town shop vendors after that many game hours (`12` when bare/`true`; `0` disables). |
| `--vendor-leash <metres>` / `vendorLeash` | Shop squad combat/aid radius around the shop (default `30` in Clans, `0` in Co-op). |
| `--daily-restock` / `dailyRestock` | Restocks NPC traders at midnight each game day regardless of trading. |
| `--per-player-vendor-cats` / `perPlayerVendorCats` | Gives each player faction its own share of an NPC trader's Cats purse. |
| `--bar-recruit-respawn <hours>` / `barRecruitRespawn` | Replenishes depleted non-unique bar recruit squads (default `24` in Clans, `0` in Co-op). |
| `--bar-recruit-despawn <hours>` / `barRecruitDespawn` | Despawns unhired non-unique bar recruits to free slots (default `48` in Clans, `0` in Co-op). |
| `--boss-respawn <hours>` / `bossRespawn` | Respawns dead or imprisoned unique characters (including unique animals and boss home loot) after the configured game hours. |
| `--nest-respawn <hours>` / `nestRespawn` | Rebuilds wiped-out nests after the configured game hours when no player outpost blocks them. |
| `--loot-respawn <hours>` / `lootRespawn` | Refills camp ground items and non-shop town containers after the configured game hours. |
| `--unique-respawn <hours>` / `uniqueRespawn` | Restores missing town artifacts and special items after the configured game hours. |
| `--blueprint-recovery <days>` / `blueprintRecovery` | Restores a destroyed one-time-loot blueprint once to its original container after the delay. |
| `--combat-data` / `combatData` | Records anonymous player fight, knockout, death, and loot CSV logs in `combat-data/`. |
| `--no-takeovers` / `noTakeovers` | Prevents world-state town overrides from replacing towns. |
| `--no-camera-leash` / `noCameraLeash` | Disables the server-enforced camera leash for non-admin clients. |
| `--free-building-moves` / `freeBuildingMoves` | Removes the dedicated-server limit on Build Mode gizmo move distance. |
| `--pause-when-empty` / `pauseWhenEmpty` | Pauses the simulation automatically when no players are connected. |
| `--slowshift on\|off\|always` / `slowshift` | Switches between 30 and 15 ticks per game second under load (`on`, default), keeps 30 (`off`), or keeps 15 (`always`). |
| `--nav-zone-budget <n>` / `navZoneBudget` | Evicts unused navmesh zones above this count (default: auto by available RAM). |
| `--nav-background-rebuild on\|off` / `navBackgroundRebuild` | Keeps compatible cached navmesh zones playable while refreshing in background (default on). |

#### Session, rules and PvP

| Flag / config key | Clans default | Effect |
| --- | --- | --- |
| `--player-mode coop\|clans` / `playerMode` | world's mode | Sets Co-op or Clans mode before the first client joins. |
| `--spawn-towns "<list>"` / `spawnTowns` | none | Comma-separated extra starting towns selectable at character creation. |
| `--admin-pause-key on\|off` / `adminPauseKey` | `off` | Lets admins toggle pause with the pause key (Space); HUD buttons always work. |
| `--release-normal-speed on\|off` / `releaseNormalSpeed` | `off` | Withdraws non-forced 1x speed votes after 30 unpaused seconds out of combat. |
| `--no-offline-war` / `noOfflineWar` | off | Blocks war declarations and unprovoked attacks against offline human factions. |
| `--local-hidden-slots` / `localHiddenSlots` | off | Hides gear only for the wearer's faction. |
| `--dye-all-gear off\|per-item\|on` / `dyeAllGear` | `per-item` | Overrides clients' *Dye all colourable player gear* setting. |

#### Economy, property, world and recovery

| Flag / config key | Clans default | Effect |
| --- | --- | --- |
| `--daily-npc-wages` / `--npc-shopping-allowance <cats>` | off / `2000` | Tops up NPC shoppers' wages or fallback daily shopping allowance (`0` disables). |
| `--npc-consume-purchases` / `--npc-price-ceiling <pct>` | off / `0` | NPCs consume purchases immediately; caps % of normal price paid at player counters. |
| `--market-order-expiry <days>` / `marketOrderExpiry` | `0` (off) | Expires inactive player buy orders after this many real days. |
| `--hide-unfunded-buy-orders` / `--suspend-abandoned-shops` | off | Hides unfunded buy orders; suspends shops of inactive or dissolved factions. |
| `--town-property-upkeep <pct>` / `--town-house-buyback <pct>` | `2` / `75` | Daily % upkeep on NPC-town houses; % city refund on house return (`0` disables). |
| `--abandoned-house-reclaim <days>` / `--abandoned-building-dismantle <days>` | `14` / `7` | Reclaims inactive city houses; auto-dismantles inactive solo factions' buildings into a claimable stash. |
| `--remove-empty-outposts on\|off` / `removeEmptyOutposts` | `on` | Removes player outposts once no meaningful structures remain. |
| `--no-road-building` / `--max-houses-per-town <n>` | off / `1` | Blocks exterior building within 25 m of roads; caps owned/rented houses per town. |
| `--boss-attack-slots <0-5>` / `--boss-leash <m>` | `1` / `500` | Simultaneous melee attackers per NPC boss; max boss/guard pursuit distance. |
| `--boss-regear <h>` / `--no-boss-assassination` | `72` / off | Re-equips looted bosses after the given game hours and optionally protects bosses against stealth KOs and kidnapping in their sleep. |
| `--boss-guards <factor>` / `--boss-guard-respawn <h>` | `1` / `0` | Multiplies living boss home guards and replenishes depleted guards. |
| `--relocate-nests` | off | Relocates freely placed nests within their zone when they respawn. |
| `--bar-recruit-respawn <h>` / `--npc-redress <h>` | `24` / `24` | Replenishes non-unique bar recruits and re-gears NPCs stripped by players (`0` disables). |
| `--town-guard-respawn` / `--police-respawn` / `--civilian-respawn` | `72` / `48` / `8` | Game hours to replace missing town guards, police chiefs, and civilians (`0` disables). |
| `--npc-prosthetics` / `--npc-return-home` / `--prisoner-decay` | `72` / `24` / `12` | Fits NPC prosthetics, returns stranded residents, removes dead NPC prisoners (`0` disables). |
| `--free-orphaned-slaves on\|off` | `on` | Frees NPC slaves when their entire captor squad dies. |
| `--npc-gate-repair` / `--npc-door-repair` / `--npc-building-repair` / `--npc-turret-repair` | `24` / `on` / `24` / `48` | Auto-repairs NPC town gates, overnight doors, damaged buildings, and broken turrets. |
| `--npc-relations-change` | off | Enables dynamic relations between NPC factions. |
| `--adaptive-send-rate` / `--plugins-dir` | `on` / `<data>/plugins` | Adjusts network updates to server load and sets the server-only plugin directory. |
