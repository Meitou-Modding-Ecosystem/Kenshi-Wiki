// Requests that name no file: an old address of an article that now shares a page, else the not-found page.
const split=(pathname,languages)=>pathname.match(new RegExp('^(/(?:'+(languages.join('|')||'-')+'))?(/.*?)/?$'))??[];
export function newAddress(pathname,{moved,languages}){
  const [,prefix='',path]=split(pathname,languages);
  const target=path&&Object.hasOwn(moved,path)?moved[path]:null;
  return target&&prefix+target;
}
/** The not-found page in the language of the address asked for: /ja/... gets /ja/404. */
export function notFoundPage(pathname,{languages}){
  const [,prefix='']=split(pathname,languages);
  return prefix+'/404';
}
export async function handleMissing(request,env,list){
  const url=new URL(request.url),target=newAddress(url.pathname,list);
  if(target)return new Response(null,{status:301,headers:{location:target.replace('#',url.search+'#')}});
  const page=await env.ASSETS.fetch(new Request(new URL(notFoundPage(url.pathname,list),url),{method:request.method==='HEAD'?'HEAD':'GET'}));
  return new Response(page.body,{status:404,headers:page.headers});
}
