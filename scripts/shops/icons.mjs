// Draws pictures of the generated pages into one file each, at twice the size the pages show them: public/icons/<name>.webp and src/data/<name>-icons.json.
// `shopping` holds every good of the shopping pages (docs/shopping.md), `weapon` every weapon of the Weapons page (docs/weapons.md).
import {writeFileSync} from 'node:fs';
import sharp from 'sharp';
import {goodPicture,shoppingTowns} from '../../src/lib/shopping-data.mjs';
import {weaponData} from '../../src/lib/weapon-data.mjs';

async function draw(name,ids,box,width){
  const gap=2,pictures=await Promise.all([...ids].map(async id=>{
    const {data,info}=await sharp(goodPicture(id)).trim().resize({...box(id),fit:'inside',withoutEnlargement:true}).png().toBuffer({resolveWithObject:true});
    return {id,data,width:info.width,height:info.height};
  }));
  pictures.sort((a,b)=>b.height-a.height||a.id.localeCompare(b.id));
  const places={},parts=[];let x=0,y=0,row=0;
  for(const picture of pictures){
    if(x+picture.width>width){x=0;y+=row+gap;row=0;}
    places[picture.id]=[x,y,picture.width,picture.height];parts.push({input:picture.data,left:x,top:y});
    x+=picture.width+gap;row=Math.max(row,picture.height);
  }
  const {size}=await sharp({create:{width,height:y+row,channels:4,background:{r:0,g:0,b:0,alpha:0}}}).composite(parts).webp({quality:82,effort:6}).toFile('public/icons/'+name+'.webp');
  const sorted=Object.fromEntries(Object.entries(places).sort(([a],[b])=>a.localeCompare(b)));
  writeFileSync('src/data/'+name+'-icons.json','{"size":['+width+','+(y+row)+'],"icons":{\n'+Object.entries(sorted).map(([id,at])=>JSON.stringify(id)+':'+JSON.stringify(at)).join(',\n')+'\n}}\n');
  console.log(name+': '+pictures.length+' pictures, '+Math.round(size/1024)+' KB');
}

const kinds=new Map();
for(const {states} of shoppingTowns())for(const {shops} of states)for(const {goods} of shops)for(const {id,kind} of goods)if(goodPicture(id))kinds.set(id,kind);
await draw('shopping',kinds.keys(),id=>['weapon','crossbow'].includes(kinds.get(id))?{width:160,height:80}:{width:88,height:88},2048);
const {weapons,crossbows}=weaponData();
await draw('weapon',[...weapons,...crossbows].map(({id})=>id),()=>({width:272,height:104}),1120);
