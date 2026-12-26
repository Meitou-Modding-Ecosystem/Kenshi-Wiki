// The article about a thing a shop sells: the one with its name, in the singular or the plural.
export function articleLinks(articles){
  const paths=new Map();
  for(const {title,path,categories} of articles)if(title&&!categories.includes('Removed Content')&&!paths.has(title.toLowerCase()))paths.set(title.toLowerCase(),path);
  return name=>{const key=name.toLowerCase().trim();return paths.get(key)??paths.get(key+'s')??(key.endsWith('s')?paths.get(key.slice(0,-1)):undefined)??null;};
}
