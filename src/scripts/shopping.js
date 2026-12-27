// The shopping pages: a town's states behind a spoiler warning, the search over its goods, and the table of towns by need.
import {t} from './text.js';
const page=document.querySelector('.shopping-page');
const fold=text=>text.normalize('NFKD').replace(/\p{M}/gu,'').toLocaleLowerCase('en');

const picker=page.querySelector('.town-state');
if(picker){
  const select=picker.querySelector('select'),warning=page.querySelector('.spoiler-warning'),parts=[...page.querySelectorAll('[data-states]')];
  const shops=[...page.querySelectorAll('.town-shop')],list=page.querySelector('.town-shops'),filter=page.querySelector('.goods-filter'),search=filter.querySelector('input'),found=filter.querySelector('output');
  const later=[...select.options].filter(option=>option.dataset.key),ask=[...select.options].find(option=>option.value==='ask');
  const saved='kenshi-wiki-later-states';
  let accepted=false,state='0',wanted=null;
  try{accepted=localStorage.getItem(saved)==='shown';}catch{}
  const inState=el=>el.dataset.states.split(' ').includes(state);
  const options=()=>{for(const option of later)option.remove();ask?.remove();if(accepted)select.append(...later);else if(ask)select.append(ask);select.value=state;};
  const things=shops.map(shop=>[shop,[...shop.querySelectorAll('.goods li,.good-names li')].map(li=>[li,fold((li.querySelector('.good-name')??li).textContent)]),[...shop.querySelectorAll('details')]]);
  // The page's outline lists the shops of the default state.
  const outline=shops.flatMap(shop=>[...document.querySelectorAll('a[href="#'+shop.querySelector('h2').id+'"]')].filter(link=>!page.contains(link)).map(link=>[link.closest('li')??link,shop]));
  const refine=()=>{
    const words=fold(search.value).split(/\s+/).filter(Boolean),active=words.length>0;let items=0,places=0;
    for(const [shop,rows,groups] of things){
      let here=0;
      for(const [li,name] of rows){li.hidden=active&&!words.every(word=>name.includes(word));if(!li.hidden)here++;}
      for(const group of groups){
        if(active&&group.dataset.was===undefined)group.dataset.was=group.open;
        if(active){group.hidden=!group.querySelector('li:not([hidden])');group.open=true;}
        else{group.hidden=false;if(group.dataset.was!==undefined){group.open=group.dataset.was==='true';delete group.dataset.was;}}
      }
      shop.hidden=!inState(shop)||(active&&!here);
      if(active&&!shop.hidden){items+=here;places++;}
    }
    found.value=!active?'':!items?t('No shop here sells that.'):t('{1} found in {2} shops',items,places);
  };
  const show=next=>{
    state=next;warning?.setAttribute('hidden','');options();
    for(const part of parts)part.hidden=!inState(part);
    for(const [entry,shop] of outline)entry.hidden=!inState(shop);
    list.hidden=!shops.some(inState);search.value='';refine();
  };
  const address=hash=>history.replaceState(null,'',location.pathname+location.search+hash);
  const warn=then=>{wanted=then;select.value='ask';warning.hidden=false;};
  select.addEventListener('change',()=>{
    if(select.value==='ask')return warn(null);
    const option=select.selectedOptions[0];show(select.value);address(option.dataset.key?'#'+option.dataset.key:'');
  });
  warning?.addEventListener('click',event=>{
    const choice=event.target.closest('button')?.dataset.spoilers;if(!choice)return;
    if(choice==='hide'){wanted=null;show('0');address('');}
    else{
      accepted=true;try{localStorage.setItem(saved,'shown');}catch{}
      const next=wanted;show(next?.state??'0');
      if(next?.target)next.target.scrollIntoView();
      else if(!next){warning.hidden=true;try{select.showPicker();}catch{}}
    }
    select.focus({preventScroll:true});
  });
  picker.addEventListener('submit',event=>event.preventDefault());filter.addEventListener('submit',event=>event.preventDefault());
  search.addEventListener('input',refine);
  // An address can name a later state, or a shop that only stands in one.
  const open=()=>{
    const id=decodeURIComponent(location.hash.slice(1));if(!id)return;
    const option=later.find(each=>each.dataset.key===id),target=document.getElementById(id),shop=target?.closest('.town-shop');
    if(!option&&(!shop||!shop.hidden))return;
    const next={state:option?.value??(shop.dataset.states.split(' ').includes('0')?'0':shop.dataset.states.split(' ')[0]),target:shop&&target};
    if(next.state!=='0'&&!accepted)return warn(next);
    show(next.state);next.target?.scrollIntoView();
  };
  picker.hidden=false;filter.hidden=false;show('0');open();window.addEventListener('hashchange',open);
}

const needs=page.querySelector('.needs-filter');
if(needs){
  const rows=[...page.querySelectorAll('.town-needs tbody tr')],buttons=[...needs.querySelectorAll('button')],output=needs.querySelector('output');
  const pick=need=>{
    for(const button of buttons)button.setAttribute('aria-pressed',button.dataset.need===String(need));
    for(const row of rows)row.hidden=need>0&&!row.children[need].querySelector('a');
    output.value=t('{1} of {2} towns',rows.filter(row=>!row.hidden).length,rows.length);
  };
  needs.addEventListener('click',event=>{const button=event.target.closest('button');if(button)pick(Number(button.dataset.need));});
  needs.hidden=false;pick(0);
}
