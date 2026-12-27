// The addresses of the shopping pages: one for every town with a shop, and the list of towns (docs/shopping.md).
import exported from '../data/game-export/shops.json' with {type:'json'};

export const shoppingIndex={path:'/shopping',title:'Shopping by town'};
export const townPath=town=>'/'+town.toLowerCase().replaceAll("'",'').replace(/[^a-z0-9]+/g,'-');
const towns=[...new Set(exported.entries.map(shop=>shop.data.town))].sort((a,b)=>a.localeCompare(b,'en'));
/** Every town page: its town, the town's own article and the page's address and title. */
export const townShopping=towns.map(town=>({town,article:townPath(town),path:townPath(town)+'/shopping',title:'Shopping in '+town}));
export const shoppingPages=[shoppingIndex,...townShopping];
export const isShoppingPath=path=>path==='/shopping'||path.endsWith('/shopping');
