// The filter over every settings table (and the tables laid out like them): rows that match stay, with the headings above them.
import { t } from './text.js';
const form=document.querySelector('.settings-filter'),prose=form?.closest('.utility-article').querySelector('.utility-prose');
if(prose){
  const what=form.dataset.rows ?? 'settings',input=form.querySelector('input'),output=form.querySelector('output');
  const fold=text=>text.normalize('NFKD').replace(/\p{M}/gu,'').toLocaleLowerCase('en');
  const parts=[...prose.children],rows=[...prose.querySelectorAll('.settings-table tbody tr')];
  const names=rows.map(row=>fold(row.querySelector('th').textContent));
  const level=el=>/^H[2-6]$/.test(el.tagName)?Number(el.tagName[1]):0;
  const filter=()=>{
    const words=fold(input.value).split(/\s+/).filter(Boolean),active=words.length>0;let shown=0;
    rows.forEach((row,i)=>{row.hidden=!words.every(word=>names[i].includes(word));if(!row.hidden)shown++;});
    for(const el of parts)el.hidden=active && !(el.matches('.settings-table') && el.querySelector('tbody tr:not([hidden])'));
    if(active)parts.forEach((el,i)=>{
      if(!level(el))return;
      for(const next of parts.slice(i+1)){if(level(next) && level(next)<=level(el))break;if(next.matches('.settings-table') && !next.hidden){el.hidden=false;break;}}
    });
    output.value=active?(shown?t('{1} of {2} '+what,shown,rows.length):t('No '+what+' match.')):'';
  };
  // A link to a setting or section that the filter hides clears the filter.
  const showLinked=()=>{
    const linked=document.getElementById(decodeURIComponent(location.hash.slice(1)));
    if(!linked?.closest('[hidden]') || !prose.contains(linked))return;
    input.value='';filter();linked.scrollIntoView();
  };
  form.addEventListener('submit',event=>event.preventDefault());
  input.addEventListener('input',filter);form.hidden=false;filter();
  window.addEventListener('hashchange',showLinked);showLinked();
}
