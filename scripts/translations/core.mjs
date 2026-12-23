// Cuts a built page into segments (a paragraph, a heading, a table cell, a label) and puts translations back.
// Inline markup is numbered in reading order: "<1>Beak Things</1> are fast." The numbers may move, never go missing.
const inline=new Set(['a','abbr','b','bdi','br','cite','code','del','em','i','img','ins','kbd','mark','q','s','small','span','strong','sub','sup','time','u','svg','wbr']);
const skipped=new Set(['script','style','noscript','pre','template','svg','code','kbd']);
export const attributes=['alt','title','aria-label','placeholder','data-label'];
const letters=/\p{L}/u;
const isText=node=>node.type==='text';
const isTag=node=>node.type==='tag'||node.type==='script'||node.type==='style';
const inlineOnly=node=>isText(node)||node.type==='comment'||(isTag(node)&&inline.has(node.name)&&!node.attribs['data-language']&&(node.children??[]).every(inlineOnly));
const hasWords=node=>isText(node)?letters.test(node.data):isTag(node)&&!skipped.has(node.name)&&node.children.some(hasWords);

function serialize(nodes){
  const tags=[];
  const visit=node=>{
    if(isText(node))return node.data.replaceAll('<','&lt;');
    if(!isTag(node))return '';
    const n=tags.push(node);
    if(!hasWords(node))return '<'+n+'/>';
    return '<'+n+'>'+node.children.map(visit).join('')+'</'+n+'>';
  };
  return {key:nodes.map(visit).join('').replace(/\s+/g,' ').trim(),tags};
}
// Calls visit({key,nodes,tags,parent}) for every segment under root.
export function eachSegment(root,visit){
  const run=(nodes,parent)=>{
    if(!nodes.some(hasWords))return;
    // Pictures, line breaks and marks at either end stay where they are; code belongs to the sentence.
    const loose=node=>!hasWords(node)&&node.name!=='code'&&node.name!=='kbd';
    while(loose(nodes[0]))nodes=nodes.slice(1);
    while(loose(nodes.at(-1)))nodes=nodes.slice(0,-1);
    // A lone wrapper, such as a link that is the whole cell, is not part of the text.
    if(nodes.length===1&&isTag(nodes[0]))return nodes[0].attribs?.translate==='no'?undefined:run([...nodes[0].children],nodes[0]);
    // Nor are links or labels standing side by side one text.
    if(nodes.every(node=>isTag(node)||!/[\p{L}\p{N}(),.;:]/u.test(node.data??''))){for(const node of nodes)run([node],parent);return;}
    visit({...serialize(nodes),nodes,parent});
  };
  const walk=element=>{
    if(skipped.has(element.name)||element.attribs?.['data-language']||element.attribs?.translate==='no')return;
    let pending=[];
    for(const child of [...element.children]){
      if(inlineOnly(child))pending.push(child);
      else{run(pending,element);pending=[];if(isTag(child))walk(child);}
    }
    run(pending,element);
  };
  walk(root);
}
export function tagNumbers(text){
  return [...text.matchAll(/<(\d+)(\/?)>/g)].map(m=>Number(m[1])).sort((a,b)=>a-b).join();
}
// A problem with a translation's markup, or null.
export function markupProblem(source,translation){
  if(typeof translation!=='string'||!translation.trim())return 'is empty';
  if(tagNumbers(source)!==tagNumbers(translation))return 'must keep the numbered tags of its source';
  if(source.split('{#}').length!==translation.split('{#}').length)return 'must keep every {#} of its source';
  const open=[];
  for(const [,close,n,self] of translation.matchAll(/<(\/?)(\d+)(\/?)>/g)){
    if(self)continue;
    if(!close)open.push(n);else if(open.pop()!==n)return 'has crossed tags';
  }
  return open.length?'leaves a tag open':null;
}
export function replaceSegment($,{nodes,tags},translation){
  const before=/^\s/.test(isText(nodes[0])?nodes[0].data:'')?' ':'',after=/\s$/.test(isText(nodes.at(-1))?nodes.at(-1).data:'')?' ':'';
  const root={children:[]},stack=[root];
  const text=value=>{if(value)stack.at(-1).children.push(value.replaceAll('&lt;','<'));};
  let at=0;
  for(const m of translation.matchAll(/<(\/?)(\d+)(\/?)>/g)){
    text(translation.slice(at,m.index));at=m.index+m[0].length;
    if(m[1])stack.pop();
    else{const node={tag:tags[m[2]-1],keep:!!m[3],children:[]};stack.at(-1).children.push(node);if(!m[3])stack.push(node);}
  }
  text(translation.slice(at));
  const parent=nodes[0].parent,start=parent.children.indexOf(nodes[0]);
  const put=(target,children)=>{target.children=children;children.forEach((child,i)=>{child.parent=target;child.prev=children[i-1]??null;child.next=children[i+1]??null;});};
  const built=children=>children.map(child=>{
    if(typeof child==='string')return $('<i></i>').text(child)[0].children[0];
    if(!child.keep)put(child.tag,built(child.children));
    return child.tag;
  });
  put(parent,[...parent.children.slice(0,start),...built([before,...root.children,after].filter(c=>c!=='')),...parent.children.slice(start+nodes.length)]);
}
// The marks that stood after a translated text, past any footnote mark, in the language's own form: "." is "。", ")" is "）" where the text opened "（".
export function replaceStop({nodes},translation,stops){
  let last=nodes.at(-1);
  while(!last.next&&inline.has(last.parent?.name))last=last.parent;
  let next=last.next;while(next&&isTag(next)&&inline.has(next.name)&&!hasWords(next))next=next.next;
  const marks=next&&isText(next)&&next.data.match(/^[).,:]+(?=\s|$)/)?.[0];
  if(!marks)return;
  const plain=translation.replace(/<[^>]*>/g,''),open=plain.split('（').length>plain.split('）').length;
  const own=[...marks].map(mark=>mark===')'&&!open?mark:/[。！？]$/.test(plain)&&mark==='.'?'':stops[mark]??mark).join('');
  next.data=own+next.data.slice(marks.length).trimStart();
}
// The text with its numbers taken out: "3 open tasks" and "4 open tasks" are both "{#} open tasks".
export function withoutNumbers(key){
  const values=[],masked=key.replace(/<\/?\d+\/?>|\d+(?:[.,]\d+)*/g,m=>m[0]==='<'?m:(values.push(m),'{#}'));
  return {masked,values};
}
// Finds a translation: the page's own, then the interface's, then a name, then the same text with other numbers, then a pattern.
export function translator({page={},interface:ui={},names={},patterns=[],marks={}}){
  const sets=[page,ui,names].map(set=>new Map(Object.entries(set)));
  const direct=key=>{for(const text of key.includes('’')?[key,key.replaceAll('’',"'")]:[key])for(const set of sets)if(set.has(text))return set.get(text);};
  const compiled=patterns.map(([from,to])=>[RegExp('^'+from+'$','u'),to]);
  const find=(key,depth=0)=>{
    const known=direct(key);if(known!==undefined)return known;
    const {masked,values}=withoutNumbers(key),same=values.length&&direct(masked);
    if(same){let i=0;return same.replace(/\{#\}/g,()=>values[i++]);}
    if(depth<4)for(const [from,to] of compiled){
      const m=key.match(from);if(!m)continue;
      if(to==='=')return key;
      let complete=true;
      const out=to.replace(/\$(\d)(\??)/g,(_,n,optional)=>{const value=m[n]??'';if(optional)return find(value,depth+1)??value;const inner=find(value,depth+1);if(inner===undefined&&letters.test(value))complete=false;return inner??value;});
      if(complete)return out;
    }
    if(depth>5)return;
    // A link inside a list, then the list: "<1>Human</1>, <2>Shek</2>".
    const wrapped=key.match(/^<(\d+)>(.*)<\/\1>$/);
    if(wrapped){const inner=find(wrapped[2],depth+1);return inner===undefined?undefined:`<${wrapped[1]}>${inner}</${wrapped[1]}>`;}
    const parts=key.split(/(, | · | – | — | \/ |(?<!<)\/(?!>)|: | \+ | → |<\d+\/>)/);
    if(parts.length>1){
      const out=parts.map((part,i)=>i%2?marks[part]??part:!letters.test(part)?part:find(part.trim(),depth+1));
      if(!out.includes(undefined))return out.join('');
    }
  };
  return find;
}
