// The Weapons page: its menus over the tables of every quality and the cards of one quality (docs/weapons.md).
const tools=document.querySelector('.weapon-tools'),data=JSON.parse(document.getElementById('weapon-data').textContent),area=tools.closest('.article-sheet');
const all=selector=>[...area.querySelectorAll(selector)],format=new Intl.NumberFormat('en',{maximumFractionDigits:1});
const {stat,quality,sort,made}=tools.elements,buttons=[...tools.querySelectorAll('button')],lists=all('.merged-article .weapon-cards'),sorted=area.querySelector('[data-sorted]');
const cards=lists.flatMap(list=>[...list.children].map(card=>({card,list,weapon:data[card.dataset.weapon]})));
const rows=all('.weapon-grid tr[data-weapon]').map(row=>[data[row.dataset.weapon],[...row.querySelectorAll('td')]]);
let view='grid';
const signed=value=>value>0?'+'+value:value<0?'−'+-value:'0';
const shown=(value,at)=>at<2?value.toFixed(2):at>4?signed(value):format.format(value);

function drawGrid(){
  const damage=stat.value==='damage',at=Number(stat.value),number=each=>damage?each[0]+each[1]:each[at];
  const values=data.flatMap(weapon=>weapon[made.value]).filter(Boolean).map(number),least=Math.min(0,...values),most=Math.max(...values);
  for(const [weapon,cells] of rows)cells.forEach((cell,index)=>{
    const each=weapon[made.value][index];
    cell.style.setProperty('--heat',each?Math.round((number(each)-least)/(most-least||1)*46)+'%':'0%');
    cell.textContent=!each?'–':damage?shown(each[0],0):shown(each[at],at);
    if(each&&damage&&each[1]){const blunt=document.createElement('i');blunt.textContent=shown(each[1],1);cell.append(blunt);}
  });
  for(const text of all('.weapon-key [data-stat]'))text.hidden=(text.dataset.stat==='damage')!==damage;
  for(const row of all('.weapon-grid [data-made]'))row.hidden=row.dataset.made!==made.value;
}
function drawCards(){
  const at=Number(quality.value),order=sort.value,own=each=>each.weapon[made.value][at];
  const rank=each=>order==='penetration'||order==='reach'?-each.weapon[order]:order==='2'||order==='4'?own(each)[order]:-own(each)[order];
  for(const each of cards){
    const numbers=own(each);each.card.hidden=!numbers;
    if(numbers)for(const place of each.card.querySelectorAll('[data-number]'))place.textContent=shown(numbers[place.dataset.number],Number(place.dataset.number));
  }
  const there=cards.filter(own);
  if(order==='class')for(const {card,list} of cards)list.append(card);
  else sorted.append(...there.sort((a,b)=>rank(a)-rank(b)).map(({card})=>card));
  sorted.hidden=order==='class';for(const list of lists)list.hidden=order!=='class';
  area.querySelector('.weapon-none').hidden=there.length>0;
}
function draw(){
  const grid=view==='grid';
  for(const part of all('[data-for]'))part.hidden=part.dataset.for!==view;
  for(const table of all('.merged-article .weapon-scroll'))table.hidden=!grid;
  for(const button of buttons)button.setAttribute('aria-pressed',button.dataset.view===view);
  if(grid){for(const list of [sorted,...lists])list.hidden=true;area.querySelector('.weapon-none').hidden=true;drawGrid();}
  else drawCards();
}
tools.addEventListener('click',event=>{const next=event.target.closest('button')?.dataset.view;if(next){view=next;draw();}});
tools.addEventListener('change',draw);
tools.addEventListener('submit',event=>event.preventDefault());
// A browser that goes back keeps what the menus were set to.
tools.hidden=false;draw();window.addEventListener('pageshow',draw);

// An address inside a folded article opens it, and so does the address of a section with nothing above the fold.
function unfold(){
  let target;try{target=document.getElementById(decodeURIComponent(location.hash.slice(1)));}catch{}
  const section=target?.closest('.merged-article:not(:has(.weapon-grid))');
  const fold=target?.closest('details:not([open])')??section?.querySelector('.weapon-about:not([open])');if(!fold)return;
  fold.open=true;target.scrollIntoView();
}
unfold();window.addEventListener('hashchange',unfold);
