/* Static baseline, updated by discovering image files on the published branch. */
(()=>{
 'use strict';
 const endpoint='https://api.github.com/repos/iiSatomi/torn-scripts/git/trees/gh-pages?recursive=1';
 const index=new URL('../images.json',document.currentScript.src);
 const cacheKey='frostbite:list:gh-pages:2';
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
   const cat=top==='buttons'?'Buttons':titles[(parts[0]||'').toLowerCase()]||readable(parts[0]||'Other');
   return {path,bytes,id:path,title:readable(stem),category:cat,color,collection:parts.map(readable).join(' / '),fresh:true};
 }
 function read(){try{const item=JSON.parse(localStorage.getItem(cacheKey));if(Array.isArray(item?.paths)&&item.paths.length&&item.paths.every(x=>Array.isArray(x)&&allowed(x[0])))return item}catch{}return null}
 let base=null;
 window.loadFrostbiteLibrary=async function load(refresh=false){
  let cached=read(),offline=false;
  const scan=refresh||!cached||Date.now()-cached.time>90000;
  const [catalog,live]=await Promise.allSettled([!refresh&&base?base:json(index,12000),scan?json(endpoint,6000):null]);
  if(catalog.status==='fulfilled'&&Array.isArray(catalog.value))base=catalog.value.filter(x=>allowed(x.path));
  const tree=live.value;
  if(tree&&!tree.truncated&&Array.isArray(tree.tree)){
   const paths=tree.tree.filter(x=>x.type==='blob'&&x.mode==='100644'&&allowed(x.path)).map(x=>[x.path,x.size]);
   if(paths.length){
    cached={time:Date.now(),paths};
    try{localStorage.setItem(cacheKey,JSON.stringify(cached))}catch{}
   }else offline=true
  }else if(scan)offline=true;
  if(!base&&!cached)throw Error('The library could not be loaded. Check your connection and try again.');
  const present=new Set(cached?.paths.map(t=>t[0]));
  const library=base||[], known=new Set(library.map(x=>x.path));
  const found=(cached?.paths||[]).filter(([p])=>!known.has(p)).map(([p,b])=>extra(p,b));
  const list=found.concat(cached&&(!offline||!base)?library.filter(x=>present.has(x.path)):library);
  list.offline=offline;
  return list
 }
})();
