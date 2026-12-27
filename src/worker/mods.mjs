// The mods site's worker (docs/mods-site.md). It runs only for requests that name none of the site's files: everything else of the wiki,
// which its pages link to by plain paths (articles, search, categories), is on the wiki, so it sends the reader there.
export default {async fetch(request,env){
  const found=await env.ASSETS.fetch(request);
  if(found.status!==404)return found;
  const url=new URL(request.url);
  // The wiki sends /mods/ here, so a missing mod page is this site's 404, not a redirect back and forth.
  if(/^\/(mods|fcs-viewer)(\/|$)/.test(url.pathname)){
    const page=await env.ASSETS.fetch(new Request(new URL('/404',url)));
    return new Response(page.body,{status:404,headers:page.headers});
  }
  return new Response(null,{status:301,headers:{location:env.WIKI_ORIGIN+url.pathname+url.search}});
}};
