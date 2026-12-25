// Requests that name no file: an old address of an article that now shares a page, else the not-found page.
export function newAddress(pathname,{moved,languages}){
  const [,prefix='',path]=pathname.match(new RegExp('^(/(?:'+(languages.join('|')||'-')+'))?(/.*?)/?$'))??[];
  const target=path&&Object.hasOwn(moved,path)?moved[path]:null;
  return target&&prefix+target;
}
export async function handleMissing(request,env,list){
  const url=new URL(request.url),target=newAddress(url.pathname,list);
  if(target)return new Response(null,{status:301,headers:{location:target.replace('#',url.search+'#')}});
  const page=await env.ASSETS.fetch(new Request(new URL('/404',url),{method:request.method==='HEAD'?'HEAD':'GET'}));
  return new Response(page.body,{status:404,headers:page.headers});
}
