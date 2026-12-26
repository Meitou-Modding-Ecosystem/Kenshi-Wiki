// Draws every good of the shopping pages into one picture at twice the size the page shows them: public/icons/shopping.webp and src/data/shopping-icons.json (docs/shopping.md).
import {writeFileSync} from 'node:fs';
import sharp from 'sharp';
import {goodPicture,shoppingTowns} from '../../src/lib/shopping-data.mjs';

const width=2048,gap=2,kinds=new Map();
for(const {states} of shoppingTowns())for(const {shops} of states)for(const {goods} of shops)for(const {id,kind} of goods)if(goodPicture(id))kinds.set(id,kind);
const pictures=await Promise.all([...kinds].map(async([id,kind])=>{
  const wide=['weapon','crossbow'].includes(kind);
  const {data,info}=await sharp(goodPicture(id)).trim().resize({width:wide?160:88,height:wide?80:88,fit:'inside',withoutEnlargement:true}).png().toBuffer({resolveWithObject:true});
  return {id,data,width:info.width,height:info.height};
}));
pictures.sort((a,b)=>b.height-a.height||a.id.localeCompare(b.id));
const places={},parts=[];let x=0,y=0,row=0;
for(const picture of pictures){
  if(x+picture.width>width){x=0;y+=row+gap;row=0;}
  places[picture.id]=[x,y,picture.width,picture.height];parts.push({input:picture.data,left:x,top:y});
  x+=picture.width+gap;row=Math.max(row,picture.height);
}
const {size}=await sharp({create:{width,height:y+row,channels:4,background:{r:0,g:0,b:0,alpha:0}}}).composite(parts).webp({quality:82,effort:6}).toFile('public/icons/shopping.webp');
const sorted=Object.fromEntries(Object.entries(places).sort(([a],[b])=>a.localeCompare(b)));
writeFileSync('src/data/shopping-icons.json','{"size":['+width+','+(y+row)+'],"icons":{\n'+Object.entries(sorted).map(([id,at])=>JSON.stringify(id)+':'+JSON.stringify(at)).join(',\n')+'\n}}\n');
console.log(pictures.length+' pictures, '+Math.round(size/1024)+' KB');
