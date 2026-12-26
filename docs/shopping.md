# Shopping pages

`/shopping` lists every town by what it sells. `/<town>/shopping` shows each shop's goods, prices and chances. Nothing on them is typed by hand.

| File | What it does |
| --- | --- |
| `src/lib/shopping-pages.mjs` | The addresses, one for every town in `src/data/game-export/shops.json`. |
| `src/lib/shopping-data.mjs` | Works out the stock, prices, chances and later states. |
| `src/lib/shopping-html.mjs` | Turns them into the pages; `needs` decides which column of `/shopping` a kind of shop ticks. |
| `src/scripts/shopping.js` | The town state menu, its spoiler warning, the item search and the table's buttons. |
| `scripts/shops/icons.mjs` | Draws all goods into `public/icons/shopping.webp`. Run it after a good or its icon changes. |
| `src/translations/<code>/pages/shopping.json` | The translations of every shopping page. |

The game's records come from the [data viewer](fcs-viewer.md) (`public/fcs-viewer/data/`), the shops and town states from `src/data/game-export/`.

## Town states

- The first state is **Default State**, the town in a new game. The others are its vanilla overrides, with the conditions that bring them about.
- Later states stay hidden, and out of the search, until the reader accepts the spoiler warning. The browser remembers the answer.
- A shop that is the same in several states is on the page once. One that only stands in a later state has that state in its address:
  `/stack/shopping#held-by-the-shek-kingdom-general-shop`. `/stack/shopping#held-by-the-shek-kingdom` opens the state itself.

## Chances

A restock holds 80 to 120% of the shop's `vendors fill total amount`, shared over its vendor lists by weight; every draw picks one entry by its
weight. A list whose share rounds to none is never stocked. The page gives the chance that at least one of a thing is there. It is left out from 90% up; goods under 40% are folded away.

## Prices

What a trader asks, before the town's and the shop's own multipliers (`trade prices`, `buy mult`):

| Goods | Price |
| --- | --- |
| Plain items | value × 0.6; food crops × 0.5; artifacts × 1 |
| Crafted items | the sum of each ingredient's price × its share × (1 + `profitability`) |
| Weapons | (15 + 145 ÷ (1 + e^(−4 × (level ÷ 50 − 1)))) × value × maker's `price mod` × 0.4, for every maker and level the shop stocks |
| Armour | from its class, material, coverage and slot, for the grades the shop's faction sells (`armors 0` to `armors 5`) |
| Crossbows and limbs | value to `value 1` by the square of the grade |
| Backpacks | value |
