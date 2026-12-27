# The Weapons page

`/weapons` shows every weapon at every quality. The classes' articles share the page ([how](merged-pages.md)): each class has its table first and its
article's text folded under it. Nothing in the tables is typed by hand.

| File | What it does |
| --- | --- |
| `src/lib/weapon-data.mjs` | Works out each weapon's numbers at every quality, for the world's makers and for the player's smiths, and the crossbows'. |
| `src/lib/weapon-html.mjs` | Turns them into tables and cards. `folds` names the fold under each article. |
| `src/components/WeaponTools.astro`, `src/scripts/weapons.js` | The class buttons and the menus. Without scripts the page shows cut and blunt damage. |
| `scripts/shops/icons.mjs` | Draws the pictures into `public/icons/weapon.webp`. Run it after a weapon or its icon changes. |

The page's texts are translated in `src/translations/<code>/interface.json`.

## Numbers

From the game's records in the [data viewer](fcs-viewer.md) (`public/fcs-viewer/data/`), with q = the quality's level ÷ 100:

| Number | Formula |
| --- | --- |
| Cut damage | (0.3 + 1.7q) × the weapon's cut × the maker's cut |
| Blunt damage | 2q × the weapon's blunt × the maker's blunt |
| Strength needed | the larger of 40 × blunt damage and weight × the maker's weight |
| Weight | the same with the first part × `weight mult` × 0.5 |
| Attack, defence | the weapon's bonus + the quality's (Rusted Junk: −1) |
| Value | the shops' formula ([Prices](shopping.md#prices)), in single precision as the game does |

- A maker makes the weapons its record lists. Bull Horn Axe and Exile Plank are on no list: they have the maker of their one owner's weapons.
- The player's smiths stop at Edge Type 2: no skill reaches Edge Type 3.
- Crossbows lie between their lowest and highest quality by the grade (Prototype 0.05, Masterwork 0.95), their value by its square. Damage is × 1.1 at the lowest and × 1.3 at the highest.
