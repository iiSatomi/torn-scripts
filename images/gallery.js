(()=>{
'use strict';
const $=id=>document.getElementById(id),root=new URL('../',document.baseURI);
const gallery=$('gallery'),detail=$('detail'),query=$('query'),category=$('collection'),tone=$('color');
const fresh='New uploads',order=['Headers','Footers','Banners','Blank headers','Buttons','Posters','Badges','Backgrounds','Artwork','Icons','Dividers','Overlays'];
const mine='My Creations',creations='All creations';
const initial=new URLSearchParams(location.search).get('view');
let initialFilter=initial==='mine'?mine:initial==='creations'?creations:'';
const text=v=>String(v||'').trim(),norm=v=>text(v).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const count=n=>n.toLocaleString('en-US');
const path=v=>{
 if(!text(v))return '';
 try{const u=new URL(v,root);return ['https:','http:'].includes(u.protocol)?u.href:''}catch{return ''}
};
const join=(...parts)=>[...new Set(parts.filter(Boolean))].join(' · ');
const dims=(w,h)=>+w>0&&+h>0?w+' × '+h:'';
let all=[],matches=[],shown=0,index=0,timer;
function prepare(data){
 const seen=new Set(),standard=[],newUploads=[];
 for(const item of data){
  if(!item)continue;
  const src=location.origin==='https://frostbite-publisher.twist610.chatgpt.site'?new URL(item.path,'https://iisatomi.github.io/torn-scripts/').href:path(item.path);
  if(!src||seen.has(src))continue;
  seen.add(src);
  const file=new URL(src).pathname.split('/').pop();
  const title=(item.creation?text(item.title||file).replace(/ [a-f0-9]{8}$/i,''):text(item.title||file))||'Frostbite',color=text(item.color||item.palette),type=text(item.category)||'Artwork';

  const visual=path(item.path)+(item.version?'?v='+item.version.slice(0,12):'');
  const x={...item,src,visual,file,type,title,color,thumb:path(item.thumb)||visual,
    keywords:norm([title,type,color,item.collection,file,item.mine?mine:'',item.creation?'creations':''].join(' '))};
  if(x.fresh)newUploads.push(x);
  else standard.push(x)
 }
 return [...newUploads,...standard]
}
function message(msg){
 const toast=$('toast');clearTimeout(timer);
 (detail.open?detail:document.body).append(toast);
 toast.textContent=msg;toast.hidden=false;
 timer=setTimeout(()=>toast.hidden=true,2400)
}
function filters(){
 const old=initialFilter||category.value,selected=tone.value;
 initialFilter='';
 const types=new Map([['',all.length],[mine,0],[creations,0]]);
 for(const x of all){
  if(x.fresh)types.set(fresh,(types.get(fresh)||0)+1);
  if(x.creation)types.set(creations,types.get(creations)+1);
  if(x.mine)types.set(mine,types.get(mine)+1);
  types.set(x.type,(types.get(x.type)||0)+1)
 }
 const preferred=['',mine,creations,fresh,...order];
 const keys=[...new Set([...preferred,...types.keys()])].filter(key=>types.has(key));
 const cats=$('categories');
 cats.replaceChildren();category.replaceChildren();
 for(const key of keys){
  const name=key||'All images',b=document.createElement('button'),n=document.createElement('span');
  n.textContent=count(types.get(key));
  b.textContent=name;b.append(n);b.value=key;
  cats.append(b);category.add(new Option(name,key))
 }
 if(types.has(old))category.value=old;
 tone.replaceChildren(new Option('All colors',''));
 const colors=[...new Set(all.map(x=>x.color).filter(Boolean))].sort((a,b)=>a.localeCompare(b));
 for(const c of colors)tone.add(new Option(c,c));
 if(colors.includes(selected))tone.value=selected;
 tone.disabled=!colors.length
}
// GitHub's tree can update before Pages deploys. Keep the public share URL
// stable while an image preview falls back to the same file on gh-pages.
function creationPreview(img,x,host,loaded){
 const previous=img._frostCleanup;
 if(previous)previous();
 let retries=0,timerId=0;
 const wait=[5000,12000,25000,45000,75000];
 const raw='https://raw.githubusercontent.com/iiSatomi/torn-scripts/gh-pages/'+x.path;
 const note=document.createElement('span');
 note.textContent='Publishing preview…';
 note.style.cssText='position:absolute;inset:0;display:grid;place-items:center;color:#bceeff;background:#102638;font:600 13px system-ui;pointer-events:none';
 function clean(){clearTimeout(timerId);note.remove();img.onerror=null;img.onload=null;img._frostCleanup=null}
 img._frostCleanup=clean;
 host.classList.remove('missing');
 img.referrerPolicy='no-referrer';
 img.onload=()=>{clean();if(loaded)loaded()};
 img.onerror=()=>{
  if(!img.isConnected)return clean();
  if(!retries++){img.src=raw+'?v='+(x.version||'new');return}
  const pause=wait[retries-2];
  if(!pause){clean();host.classList.add('missing');return}
  if(!note.isConnected)host.append(note);
  timerId=setTimeout(()=>{
   if(!img.isConnected||img._frostCleanup!==clean)return clean();
   const target=new URL(x.src);target.searchParams.set('v',Date.now().toString(16));
   img.src=target.href
  },pause)
 };
 img.src=x.visual
}
function showMore(){
 const batch=document.createDocumentFragment(),end=Math.min(matches.length,shown+24);
 while(shown<end){
  const x=matches[shown],item=$('card').content.firstElementChild.cloneNode(true);
  item.dataset.id=shown++;
  const art=item.querySelector('.art'),img=item.querySelector('img'),c=item.querySelector('.copy');
  const title=join(x.title,x.color);
  art.setAttribute('aria-label','Preview '+title);c.setAttribute('aria-label','Copy link for '+title);
  item.querySelector('h3').textContent=x.title;
  item.querySelector('p').textContent=join(x.type,x.color,x.mine?'Published here':'');
  if(x.height&&x.width<1.12*x.height&&x.type!=='Icons'&&x.type!=='Badges')art.classList.add('tall');
  else if(x.height&&x.width<2.5*x.height)art.classList.add('small');
  if(x.creation)creationPreview(img,x,art);
  else{
   img.onerror=()=>{if(img.src!==x.src)img.src=x.src;else art.classList.add('missing')};
   if(window.frostbitePreview)window.frostbitePreview(img,x.thumb);else img.src=x.thumb
  }
  batch.append(item)
 }
 gallery.append(batch);
 const more=$('more');more.hidden=shown>=matches.length;
 more.textContent='Show more ('+count(matches.length-shown)+' left)'
}
function filter(){
 gallery.dataset.type=category.value;
 const cat=category.value,c=tone.value,terms=norm(query.value).split(' ').filter(Boolean);
 const inCollection=x=>!cat||(cat===fresh?x.fresh:cat===mine?x.mine:cat===creations?x.creation:x.type===cat);
 matches=all.filter(x=>inCollection(x)&&(!c||c===x.color)&&terms.every(t=>x.keywords.includes(t)));
 if(cat===mine)matches.sort((a,b)=>a.rank-b.rank);
 for(const b of $('categories').children)b.setAttribute('aria-pressed',String(b.value===cat));
 $('title').textContent=cat||'All images';
 const scope=$('scope');
 scope.hidden=cat!==mine&&cat!==creations;
 scope.textContent=cat===mine?'Your published images on this device. Private drafts stay in the editor.':'Public images published by all Frostbite editors.';
 const blank=!c&&!terms.length&&!scope.hidden;
 $('empty').querySelector('h3').textContent=blank?'No published images yet':'No matches';
 $('empty').querySelector('p').textContent=blank?(cat===mine?'Check All creations for images published on another device.':'New images will appear here after publication.'):'Try a different search or clear your filters.';
 $('count').textContent=count(matches.length)+(matches.length===1?' image':' images');
 $('empty').hidden=!!matches.length;
 $('clear').hidden=!(cat||c||query.value);
 shown=0;gallery.replaceChildren();showMore()
}
function reset(){
 query.value='';tone.value='';category.value='';filter()
}
function preview(i){
 if(!matches.length)return;
 $('toast').hidden=true;
 index=(i+matches.length)%matches.length;
 const x=matches[index],img=$('full');
 $('name').textContent=x.title;
 $('position').textContent=(index+1)+' / '+matches.length;
 $('next').disabled=$('prev').disabled=matches.length===1;
 const setSize=size=>$('meta').textContent=join(x.type,x.collection,x.color,size);
 setSize(dims(x.width,x.height));
 $('manual').hidden=true;
 $('link').value=x.src;$('original').href=x.src;$('download').href=x.src;$('download').download=x.file;
 img.alt=x.title;img.parentElement.classList.remove('missing');
 img._frostCleanup?.();
 const loaded=()=>setSize(dims(img.naturalWidth,img.naturalHeight));
 if(x.creation)creationPreview(img,x,img.parentElement,loaded);
 else{
  img.onerror=()=>img.parentElement.classList.add('missing');
  img.onload=loaded;
  img.src=x.visual
 }
 if(!detail.open)detail.showModal();
 detail.scrollTop=0
}
async function copy(x,html=false){
 const tag=document.createElement('img');
 tag.src=x.src;tag.alt=join(x.title,x.color);tag.setAttribute('style','max-width:100%;height:auto;');
 const val=html?tag.outerHTML:x.src;
 try{await navigator.clipboard.writeText(val)}
 catch{
  const area=document.createElement('textarea');
  area.value=val;area.readOnly=true;area.style.cssText='position:fixed;opacity:0;inset:0 auto auto 0';
  (detail.open?detail:document.body).append(area);area.focus({preventScroll:true});area.select();
  let ok=false;try{ok=document.execCommand('copy')}catch{}
  area.remove();
  if(!ok){
   if(!detail.open)preview(matches.indexOf(x));
   $('manual').hidden=false;$('manualText').value=val;$('manualText').select();
   $('manual').scrollIntoView({block:'nearest'});return
  }
 }
 message(html?'Torn HTML copied':'Image link copied')
}
async function load(refresh=false){
 const b=$('refresh'),alert=$('alert');
 b.disabled=true;b.querySelector('span').textContent='Checking…';alert.hidden=true;
 try{
  const data=await window.loadFrostbiteLibrary(refresh);
  if(!Array.isArray(data))throw Error();
  const incoming=prepare(data);if(!incoming.length)throw Error();
  if(!data.offline||!all.length||incoming.some(x=>x.mine&&!all.some(y=>y.mine&&y.path===x.path))){all=incoming;filters();filter()}
  if(data.offline){alert.textContent='Showing the saved library. Refresh to check GitHub for new uploads.';alert.hidden=false}
  else if(refresh)message('Library updated · '+count(all.length)+' images');
 }catch{
  alert.textContent=all.length?'Could not check for new images. Your current library is still available.':'Could not load images. Check your connection and choose Refresh.';
  alert.hidden=false;
  if(!all.length)$('count').textContent='Unavailable'
 }finally{b.disabled=false;b.querySelector('span').textContent='Refresh';if(relist)syncLocal()}
}
// Let an open library catch new commits without rebuilding an unchanged view.
let scanning=false;
async function watchLibrary(){
 if(scanning||document.hidden||detail.open||$('refresh').disabled||!all.length)return;
 scanning=true;
 try{
  const data=await window.loadFrostbiteLibrary();
  if(data.offline||detail.open||document.hidden||$('refresh').disabled)return;
  const updated=prepare(data);
  if(!updated.length||updated.length===all.length&&updated.every((x,i)=>x.path===all[i].path&&x.version===all[i].version&&x.mine===all[i].mine))return;
  const keep=shown;
  all=updated;filters();filter();
  while(shown<Math.min(keep,matches.length))showMore()
 }catch{}finally{scanning=false}
}
setInterval(watchLibrary,95000);
document.addEventListener('visibilitychange',watchLibrary);
let relist=false;
function syncLocal(){
 if(detail.open||$('refresh').disabled){relist=true;return}
 relist=false;load()
}
window.addEventListener('storage',e=>{
 if(e.key==='frostbite:published:v1'||e.key===null)syncLocal()
});
$('refresh').onclick=()=>load(true);
$('clear').onclick=$('reset').onclick=reset;
$('more').onclick=showMore;
$('categories').onclick=e=>{
 const b=e.target.closest('button');if(!b)return;
 category.value=b.value;filter();
 window.scrollTo(0,0)
};
category.onchange=tone.onchange=filter;
query.oninput=filter;
gallery.onclick=e=>{
 const card=e.target.closest('article');if(!card)return;
 const i=Number(card.dataset.id);
 if(e.target.closest('.copy'))copy(matches[i]);else preview(i)
};
$('link').onclick=e=>e.target.select();
$('close').onclick=()=>detail.close();
detail.onclose=()=>{$('full')._frostCleanup?.();$('full').removeAttribute('src');$('toast').hidden=true;if(relist)syncLocal()};
detail.onclick=e=>{
 if(e.target!==detail)return;
 const r=detail.getBoundingClientRect();
 if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)detail.close()
};
$('prev').onclick=()=>preview(index-1);
$('next').onclick=()=>preview(index+1);
detail.onkeydown=e=>{
 if(e.target.matches('textarea,input'))return;
 if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();preview(index+(e.key==='ArrowLeft'?-1:1))}
};
$('copyUrl').onclick=()=>copy(matches[index]);
$('html').onclick=()=>copy(matches[index],true);
$('download').onclick=async e=>{
 const x=matches[index];
 if(new URL(x.src).origin===location.origin)return;
 e.preventDefault();
 try{
  const res=await fetch(x.src);if(!res.ok)throw Error();
  const a=document.createElement('a');a.href=URL.createObjectURL(await res.blob());a.download=x.file;
  document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000)
 }catch{message('Open the image and use Save image in your browser.')}
};
// Same-origin editor embeds keep the open project alive behind the gallery.
let integrated=false;
try{integrated=window.parent!==window&&window.parent.location.origin===location.origin}catch{}
if(integrated){
 for(const a of document.querySelectorAll('.home'))a.addEventListener('click',e=>{
  e.preventDefault();
  if(detail.open)detail.close();
  window.parent.postMessage({type:'frostbite-home'},location.origin)
 });
 $('insert').hidden=false;
 $('insert').onclick=()=>{
  const x=matches[index];
  window.parent.postMessage({type:'frostbite-art',path:x.path,title:x.title},location.origin);
  detail.close()
 }
}
load();
})();
