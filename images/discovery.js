/* Static baseline, updated by discovering image files on the published branch. */
(()=>{
 'use strict';
 const endpoint='https://api.github.com/repos/iiSatomi/torn-scripts/git/trees/gh-pages?recursive=1';
 const index=new URL('../images.json',document.currentScript.src);
 const cacheKey='frostbite:list:gh-pages:2';
 const created=/^images\/creations\/[a-z0-9][a-z0-9_-]*\/[a-z0-9][a-z0-9_-]*\.png$/i;
 function published(){
   try{
    const a=JSON.parse(localStorage.getItem('frostbite:published:v1'));
    if(Array.isArray(a))return new Set(a.filter(p=>typeof p==='string'&&created.test(p)));
   }catch{}
   return new Set()
 }
 const titles={clean:'Blank headers',original:'Artwork',home:'Artwork',icons:'Icons',headers:'Headers',banners:'Banners',backgrounds:'Backgrounds',overlays:'Overlays',posters:'Posters',badges:'Badges',footers:'Footers',dividers:'Dividers'};
 function allowed(p){
  return typeof p==='string'&&/^(?:images|buttons)\/(?!\.)(?!.*\/\.)[^\\\x00-\x1F?#%]*\.(?:avif|png|jpe?g|webp|gif)$/i.test(p);
 }
 async function json(url,ms){
   const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),ms);
   try{
    const r=await fetch(url,{cache:'no-cache',credentials:'omit',signal:controller.signal,referrerPolicy:'no-referrer'});
    if(!r.ok)throw Error('Status '+r.status);
    return await r.json()
   }finally{clearTimeout(timer)}
 }
 function readable(s){return s.replace(/[-_]+/g,' ').replace(/\b\w/g,c=>c.toUpperCase()).trim()}
 function extra(path,bytes){
   const [top,...parts]=path.split('/'),stem=parts.pop().replace(/\.[^.]+$/,'');
   const color=['Glacier','Aurora','Gold','Violet','Crimson','Rose','Silver'].find(x=>new RegExp('(^|[/_. -])'+x+'([/_. -]|$)','i').test(path))||'';
   const group=created.test(path)?parts[1]:parts[0];
   const cat=top==='buttons'?'Buttons':titles[(group||'').toLowerCase()]||readable(group||'Other');
   return {path,bytes,id:path,title:readable(stem),category:cat,color,collection:created.test(path)?'Creations':parts.map(readable).join(' / '),fresh:true};
 }
 function read(){try{const item=JSON.parse(localStorage.getItem(cacheKey));if(Array.isArray(item?.paths)&&item.paths.length&&item.paths.every(x=>Array.isArray(x)&&allowed(x[0])))return item}catch{}return null}
 let base=null,lastScan=null;
 window.loadFrostbiteLibrary=async function load(refresh=false){
  let cached=read()||lastScan,offline=false;
  const beforeScan=published();
  const scan=refresh||!cached||Date.now()-cached.time>90000;
  const [catalog,live]=await Promise.allSettled([!refresh&&base?base:json(index,12000),scan?json(endpoint,6000):null]);
  if(catalog.status==='fulfilled'&&Array.isArray(catalog.value))base=catalog.value.filter(x=>allowed(x.path));
  const tree=live.value;
  if(tree&&!tree.truncated&&Array.isArray(tree.tree)){
   const paths=tree.tree.filter(x=>x.type==='blob'&&x.mode==='100644'&&allowed(x.path)).map(x=>created.test(x.path)?[x.path,x.size,x.sha]:[x.path,x.size]);
   if(paths.length){
    // A complete scan supersedes local hints, including any since-deleted files.
    cached=lastScan={time:Date.now(),paths,checked:[...beforeScan]};
    try{localStorage.setItem(cacheKey,JSON.stringify(cached))}catch{}
   }else offline=true
  }else if(scan)offline=true;
  const mine=published(),ranks=new Map([...mine].map((p,i)=>[p,i]));
  if(!base&&!cached&&!mine.size)throw Error('The library could not be loaded. Check your connection and try again.');
  const present=new Set(cached?.paths.map(t=>t[0]));
  const checked=new Set(Array.isArray(cached?.checked)?cached.checked:[]);
  const versions=new Map((cached?.paths||[]).filter(t=>created.test(t[0])&&/^[a-f0-9]{40}$/i.test(t[2])).map(t=>[t[0],t[2]]));
  const library=base||[], known=new Set(library.map(x=>x.path));
  const found=(cached?.paths||[]).filter(([p])=>!known.has(p)).map(([p,b])=>extra(p,b));
  const hints=[...mine].filter(p=>!present.has(p)&&!checked.has(p)&&!known.has(p)).map(p=>extra(p));
  const list=hints.concat(found,cached&&(!offline||!base)?library.filter(x=>present.has(x.path)):library)
    .map(x=>created.test(x.path)?{...x,creation:true,mine:mine.has(x.path),rank:ranks.get(x.path),version:versions.get(x.path)}:x);
  list.offline=offline;
  return list
 }
})();
