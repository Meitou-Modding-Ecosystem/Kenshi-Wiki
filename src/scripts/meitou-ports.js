import { t } from './text.js';
const box=document.querySelector('.meitou-ports'),form=box?.querySelector('.ports-filter');
if(form){
  const input=form.querySelector('input'),output=form.querySelector('output'),rows=[...box.querySelectorAll('tbody tr')];
  const fold=text=>text.normalize('NFKD').replace(/\p{M}/gu,'').toLocaleLowerCase('en');
  const names=rows.map(row=>fold(row.textContent));
  const filter=()=>{
    const words=fold(input.value).split(/\s+/).filter(Boolean);let shown=0;
    rows.forEach((row,i)=>{row.hidden=!words.every(word=>names[i].includes(word));if(!row.hidden)shown++;});
    output.value=words.length?(shown?t('{1} of {2} mods',shown,rows.length):t('No match. It may not be ported yet.')):'';
  };
  form.addEventListener('submit',event=>event.preventDefault());
  input.addEventListener('input',filter);form.hidden=false;filter();
}
