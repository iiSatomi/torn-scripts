(() => {
'use strict';
const {$,esc,icon,button,notify,save,init}=FrostUI;
init('announcement');
const HOST='https://iisatomi.github.io/torn-scripts/';
const TORN='https://www.torn.com/';
const CACHE='frostbite.announcement.1';
const headers={
 'mountain-crest-alpine-roar':'Alpine roar','mountain-crest-moonlit-peaks':'Moonlit peaks',
 'war-starts-lookout':'War starts','chain-call-frozen-links':'Chain call',
 'organized-crimes-vault-heist':'Organized crimes','newsletter-radio-desk':'Newsletter','war-report-field-notes':'War report',
 custom:'Custom image',none:'No banner'
};
const colors={
 ice:['#02080e','#071b2b','#35566f','#9edcff','#f2faff','#a9c0d1','#176d9f','#0b2c44'],
 night:['#050918','#101831','#394673','#b4caff','#f5f6ff','#bcc8e2','#3551a0','#182848'],
 snow:['#eff8ff','#ffffff','#b3cedf','#08557d','#112d44','#365b71','#09658e','#dff1fc']
};
const blocks={
 text:['Text section','Paragraphs, bullets and emphasis',{heading:'',body:'',style:'plain'}],
 player:['Player status','Linked profile and Torn signature',{name:'',id:'',role:'Faction contact',style:'20'}],
 link:['Button','Link to Torn or another page',{text:'Faction page',url:TORN+'factions.php',style:'blue'}],
 image:['Image','Library artwork or an image URL',{url:'',alt:'',link:''}],
 event:['Event','Date and time in TCT',{title:'War starts',date:'',description:''}],
 divider:['Divider','A horizontal rule',{}]
};
const make=(type,overrides={})=>({type,...blocks[type][2],...overrides});
function template(key){
 const doc={template:key,badge:'THE FROSTBITE',title:'Faction update',banner:'mountain-crest-alpine-roar',art:'',theme:'ice',density:'normal',footer:'Cold Hearts  •  Sharp Minds  •  Deadly Force',blocks:[]};
 const contact=make('player',{name:'Westend',id:'107444',role:'Faction contact'});
 const link=make('link');
 const text=(heading,body,style='plain')=>make('text',{heading,body,style});
 if(key==='blank')return {...doc,badge:'',title:'',footer:'',banner:'none',blocks:[make('text')]};
 if(key==='war')return {...doc,title:'War briefing',banner:'war-starts-lookout',blocks:[make('event'),text('Before you hit','Check faction chat for the current terms and targets.','callout'),text('Rules of engagement','- Attack and leave.\n- Respect the agreed hit limits.\n- Keep it civil in chat.'),{...contact,role:'War contact'},link]};
 if(key==='chain')return {...doc,title:'Chain briefing',banner:'chain-call-frozen-links',blocks:[make('event',{title:'Chain starts'}),text('Watch the timer','Check in with the chain watcher before taking a bonus hit.','callout'),contact,link]};
 if(key==='oc')return {...doc,title:'Organized crimes',banner:'organized-crimes-vault-heist',blocks:[text('Before joining','Check the role requirements and make sure you have the required item.'),contact,make('link',{text:'Open crimes',url:TORN+'factions.php?step=your#/tab=crimes'})]};
 doc.blocks=[text('This week','Check **faction chat** before making war hits. If you need help with targets or chains, reach out to the contact below.'),contact,link];
 return doc;
}
const pick=(v,obj,fallback)=>Object.hasOwn(obj,v)?v:fallback;
function validate(doc){
 if(!Array.isArray(doc?.blocks)||doc.blocks.length>100)throw Error('Choose an announcement project with up to 100 blocks.');
 const clean=template('brief');
 for(const k in clean)if(k!=='blocks'&&typeof doc[k]==='string')clean[k]=doc[k].slice(0,k==='art'?2048:240);
 clean.template=pick(clean.template,{brief:1,blank:1,war:1,chain:1,oc:1},'brief');
 clean.theme=pick(clean.theme,colors,'ice');clean.banner=pick(clean.banner,headers,'none');
 clean.blocks=doc.blocks.map(b=>{
  if(typeof b?.type!=='string'||!Object.hasOwn(blocks,b.type))throw Error('Unknown block in this project.');
  const out=make(b.type);
  for(const k of Object.keys(out))if(k!=='type'&&typeof b[k]==='string')out[k]=b[k].slice(0,10000);
  return out;
 });
 return clean;
}
function url(s){
 try{const u=new URL(s);return u.protocol==='https:'&&!u.username&&!u.password&&u.hostname!=='api.torn.com'?u.href:''}catch{return ''}
}
function playerId(value){return String(value).match(/^\s*(\d{1,10})\s*$|[?&]XID=(\d{1,10})(?:&|$)|\[(\d{1,10})\]\s*$/i)?.slice(1).find(Boolean)?.replace(/^0+/,'')||''}
function optionList(o,selected){return Object.entries(o).map(([v,t])=>'<option value="'+esc(v)+'" '+(v===selected?'selected':'')+'>'+esc(t)+'</option>').join('')}
const markup=s=>esc(s).replace(/\*\*([^*\n]+)\*\*/g,'<strong>$1</strong>').replace(/_([^_\n]+)_/g,'<em>$1</em>').replace(/(^|\n)- /g,'$1&bull; &nbsp;').replace(/\n/g,'<br>');
function eventDate(s){
 if(!/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(s))return '';
 const d=new Date(s+'Z');return Number.isFinite(+d)?d.toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short',year:'numeric',timeZone:'UTC'})+' · '+s.slice(11)+' TCT':'';
}
function render(doc,preview=false){
 const [bg,panel,border,ice,ink,muted,blue,tint]=colors[doc.theme];
 const compact=doc.density==='compact',gap=compact?8:14,pad=compact?10:16;
 const issues=[];
 const link=(href,body,style='')=>'<a href="'+esc(href)+'" target="_blank" rel="noopener noreferrer" style="color:'+ice+';text-decoration:none;'+style+'">'+body+'</a>';
 function image(src,alt){
  if(!url(src)){issues.push('Add an HTTPS address for each image.');return ''}
  const path=preview&&src.startsWith(HOST)?'../'+src.slice(HOST.length):src;
  return '<img src="'+esc(path)+'" alt="'+esc(alt)+'" style="display:block;width:100%;height:auto;border:0;margin:0 auto;">';
 }
 const small='font-size:11px;font-weight:bold;color:'+ice+';letter-spacing:1.5px;text-transform:uppercase;';
 const title='font-weight:bold;font-size:17px;line-height:1.35;color:'+ice+';margin:0 0 6px;';
 const card=(content,highlight=false)=>'<div style="margin:0 0 '+gap+'px;padding:'+pad+'px;background-color:'+(highlight?tint:panel)+';border:1px solid '+border+';'+(highlight?'border-left:3px solid '+ice+';':'')+'border-radius:8px;text-align:left;">'+content+'</div>';
 const art=doc.banner==='none'?'':image(doc.banner==='custom'?doc.art:HOST+'images/headers/glacier/'+doc.banner+'.jpg',headers[doc.banner]);
 const content=doc.blocks.map(b=>{
  switch(b.type){
   case 'divider':return '<div style="border-top:1px solid '+border+';margin:0 0 '+gap+'px;"></div>';
   case 'text':return (b.heading||b.body)?card((b.heading?'<div style="'+title+'">'+esc(b.heading)+'</div>':'')+markup(b.body),b.style==='callout'):'';
   case 'image':{
    const img=image(b.url,b.alt);if(b.link&&!url(b.link))issues.push('Check the link on your image.');
    return img?'<div style="margin:0 0 '+gap+'px;">'+(url(b.link)?link(url(b.link),img):img)+'</div>':'';
   }
   case 'event':{
    const date=eventDate(b.date);if(!date)issues.push('Choose the TCT date and time for your event.');
    return card('<div style="'+small+'">'+esc(b.title)+'</div><div style="font-size:18px;font-weight:bold;">'+esc(date)+'</div>'+markup(b.description),true);
   }
   case 'link':{
    if(!url(b.url)||!b.text.trim()){issues.push('Check the button label and HTTPS address.');return ''}
    return '<div style="text-align:center;margin-bottom:'+gap+'px;">'+link(url(b.url),esc(b.text),'display:inline-block;font-weight:bold;color:#fff;background-color:'+(b.style==='discord'?'#5865f2':b.style==='dark'?'#244c68':blue)+';padding:10px 24px;border-radius:6px;border:1px solid '+border+';max-width:85%;')+'</div>';
   }
   case 'player':{
    const id=playerId(b.id);
    if(!id){issues.push('Enter a valid Torn ID for each player.');return ''}
    const profile=TORN+'profiles.php?XID='+id;
    const style=['20','17','7','18'].includes(b.style)?b.style:'';
    const src=style==='18'?TORN+'sigs/18_'+id+'.png':TORN+'signature.php?id='+style+'&user='+id;
    const status=style?link(profile,'<img alt="Torn player status" src="'+esc(src)+'" style="display:block;margin:9px 0 0;border:0;max-width:100%;height:auto;">'):'';
    return card((b.role?'<div style="'+small+'margin-bottom:4px;">'+esc(b.role)+'</div>':'')+link(profile,esc(b.name||'Player')+' <span style="color:'+muted+';font-weight:normal;">['+id+']</span>','font-size:17px;font-weight:bold;text-decoration:underline;color:'+ink+';')+status);
   }
  }
 }).join('');
 const head=(doc.badge||doc.title)?'<div style="text-align:center;padding:3px 0 '+(gap+3)+'px;">'+(doc.badge?'<div style="'+small+'">'+esc(doc.badge)+'</div>':'')+(doc.title?'<div style="font-size:'+(compact?22:26)+'px;font-weight:bold;line-height:1.3;color:'+ink+';">'+esc(doc.title)+'</div>':'')+'</div>':'';
 const foot=doc.footer?'<div style="color:'+muted+';font-size:11px;letter-spacing:1px;text-align:center;text-transform:uppercase;">'+esc(doc.footer)+'</div>':'';
 const html='<div style="max-width:760px;margin:0 auto;background-color:'+bg+';border:1px solid '+border+';color:'+ink+';font:14px/1.55 Arial,sans-serif;overflow-wrap:anywhere;">'+art+'<div style="padding:'+pad+'px;">'+head+content+foot+'</div></div>';
 return {html,issues:[...new Set(issues)].join(' ')};
}
let doc=template('brief'),undo=[],redo=[],lastEdit='',lastTime=0;
let loaded=false;
try{if(localStorage.getItem(CACHE)){doc=validate(JSON.parse(localStorage.getItem(CACHE)));loaded=true}}catch{}
const folded=new WeakSet();
function checkpoint(field=''){
 const now=Date.now();
 if(!field||field!==lastEdit||now-lastTime>900){undo.push(JSON.stringify(doc));if(undo.length>60)undo.shift()}
 lastEdit=field;lastTime=now;redo=[];
}
function history(from,to){if(!from.length)return;to.push(JSON.stringify(doc));doc=JSON.parse(from.pop());lastEdit='';paint()}
function update(store=true){
 if(store)try{localStorage.setItem(CACHE,JSON.stringify(doc));$('saved').textContent='Draft saved on this device'}catch{$('saved').textContent='Local storage unavailable. Save a project to keep your work.'}
 $('undo').disabled=!undo.length;$('redo').disabled=!redo.length;$('customBanner').hidden=doc.banner!=='custom';
 const {html,issues}=render(doc);
 $('size').textContent=html.length.toLocaleString()+' characters';$('issues').textContent=issues;$('issues').hidden=!issues;
 $('statusNote').hidden=!doc.blocks.some(b=>b.type==='player'&&b.style!=='off');
 $('sheet').innerHTML=render(doc,true).html;
}
$('sheet').addEventListener('error',e=>{
 const img=e.target;if(img.tagName!=='IMG')return;
 const msg=document.createElement('span');msg.className='unavailable';
 msg.textContent=img.src.startsWith(TORN)?'Status image unavailable · View profile':'Image could not load';
 img.replaceWith(msg);
},true);
function fields(b,i){
 const input=(k,label,placeholder='',type='text')=>'<label>'+label+'<input type="'+type+'" data-k="'+k+'" value="'+esc(b[k])+'" placeholder="'+esc(placeholder)+'" maxlength="'+(type==='url'?2048:150)+'"></label>';
 const select=(k,label,o)=>'<label>'+label+'<select data-k="'+k+'">'+optionList(o,b[k])+'</select></label>';
 const area=(k,label)=>'<textarea rows="4" data-k="'+k+'" maxlength="10000" aria-label="'+label+'">'+esc(b[k])+'</textarea>';
 switch(b.type){
 case 'text':return input('heading','Heading','Optional')+'<div><div class="fmt"><span class="label">Message</span><button data-format="**"><strong>Bold</strong></button><button data-format="_"><em>Italic</em></button><button data-format="- ">Bullets</button></div>'+area('body','Message')+'</div>'+select('style','Section style',{plain:'Standard',callout:'Highlight'});
 case 'player':return '<div class="two">'+input('name','Display name','Player name')+input('id','Player ID or link','107444')+'</div>'+input('role','Role or caption','Optional')+select('style','Torn signature',{'20':'Slim status bar','17':'Compact profile','7':'Wide profile','18':'Classic signature',off:'Profile link only'})+'<p class="help">Paste a profile URL or Name [ID] in the ID field. Torn updates the signature, which can lag behind a player’s current status.</p><button data-action="check">Check status now</button>';
 case 'link':return input('text','Button label')+input('url','Destination','https://','url')+select('style','Color',{blue:'Glacier blue',dark:'Slate',discord:'Discord'});
 case 'event':return input('title','Event title')+input('date','Date and time in TCT (UTC)','','datetime-local')+'<label>Details'+area('description','Details')+'</label>';
 case 'image':return '<button data-action="library">'+icon('image')+'Browse artwork</button>'+input('url','Image URL','https://','url')+input('alt','Image description')+input('link','Optional link','https://','url');
 case 'divider':return '';
 }
}
function showBlocks(){
 $('count').textContent=doc.blocks.length;
 $('blocks').innerHTML=doc.blocks.map((b,i)=>{
  const name=blocks[b.type][0],open=!folded.has(b),caption=b.name||b.heading||b.text||b.title||'';
  return '<article class="panel block" data-index="'+i+'"><div class="bar"><button class="quiet collapse" data-action="fold" aria-expanded="'+open+'">'+icon(b.type)+'<span>'+esc(name+(!open&&caption?' · '+caption:''))+'</span>'+icon('down',13)+'</button><div class="tools">'+
    button('up','Move up','up',!i)+button('down','Move down','down',i===doc.blocks.length-1)+button('copy','Duplicate block','duplicate')+button('delete','Remove block','delete')+'</div></div>'+
   (open&&b.type!=='divider'?'<div class="pad stack">'+fields(b,i)+'</div>':'')+'</article>';
 }).join('');
}
function paint(store=true){
 document.querySelectorAll('[data-top]').forEach(el=>el.value=doc[el.dataset.top]);$('template').value=doc.template;
 showBlocks();update(store);
}
$('banner').innerHTML=optionList(headers,doc.banner);
$('blockMenu').innerHTML=Object.entries(blocks).map(([id,[title,hint]])=>'<button data-type="'+id+'">'+icon(id,21)+'<strong>'+title+'</strong><small>'+hint+'</small></button>').join('');
$('editor').addEventListener('focusin',e=>{
 if(e.target.dataset.k==='id')e.target.dataset.origId=playerId(e.target.value);
});
$('editor').addEventListener('input',e=>{
 const el=e.target,k=el.dataset.k,top=el.dataset.top;
 if(top){checkpoint('top'+top);doc[top]=el.value;update()}
 if(!k)return;
 const node=el.closest('[data-index]'),idx=+node.dataset.index,b=doc.blocks[idx];
 const previousId=k==='id'?el.dataset.origId||'':'';
 checkpoint(idx+k);b[k]=el.value;
 if(k==='id'){
  const both=b.id.match(/^\s*(.+?)\s*\[\d+\]\s*$/);
  if(both||(previousId&&previousId!==playerId(b.id))){
   b.name=both?both[1]:'';
   node.querySelector('[data-k=name]').value=b.name;
  }
 }
 update();
});
$('template').onchange=e=>{checkpoint();doc=template(e.target.value);paint();notify('Template applied. Undo restores the previous page.')};
$('undo').onclick=()=>history(undo,redo);$('redo').onclick=()=>history(redo,undo);
$('add').onclick=$('addEnd').onclick=()=>$('addModal').showModal();
function reveal(i){const el=$('blocks').children[i];el?.scrollIntoView({block:'nearest'});el?.querySelector('input')?.focus({preventScroll:true})}
function full(){if(doc.blocks.length<100)return false;notify('This page already has 100 blocks.');return true}
$('blockMenu').onclick=e=>{
 const type=e.target.closest('[data-type]')?.dataset.type;if(!type)return;
 $('addModal').close();if(full())return;
 checkpoint();doc.blocks.push(make(type));paint();reveal(doc.blocks.length-1);
};
$('blocks').onclick=e=>{
 const el=e.target.closest('button');if(!el)return;
 const node=el.closest('[data-index]'),idx=+node.dataset.index,arr=doc.blocks,b=arr[idx],a=el.dataset.action,fmt=el.dataset.format;
 if(fmt){
  const t=node.querySelector('textarea'),s=t.selectionStart,end=t.selectionEnd,body=t.value.slice(s,end)||'Text';
  t.setRangeText(fmt==='- '?'- '+body.replace(/\n/g,'\n- '):fmt+body+fmt,s,end,'select');t.focus();t.dispatchEvent(new Event('input',{bubbles:true}));return;
 }
 if(a==='fold'){folded.has(b)?folded.delete(b):folded.add(b);showBlocks();return}
 if(a==='library'){gallery(b);return}
 if(a==='check'){check(b);return}
 if(a==='duplicate'&&full())return;
 checkpoint();let dest=idx;
 if(a==='delete')arr.splice(idx,1);
 if(a==='duplicate')arr.splice(dest=idx+1,0,{...b});
 if(a==='up'||a==='down'){dest=idx+(a==='up'?-1:1);arr.splice(dest,0,...arr.splice(idx,1))}
 paint();if(a!=='delete')$('blocks').children[dest].scrollIntoView({block:'nearest'});
};
let artTarget=null,catalog=[],slice=16;
async function gallery(target){
 artTarget=target;$('gallery').showModal();$('search').value='';$('artList').textContent='Loading artwork…';$('more').hidden=true;
 if(!catalog.length)try{
  const all=await (await fetch('../images.json')).json();
  catalog=all.filter(r=>/^images\/[^\s]+$/i.test(r.path)&&!r.path.includes('..'));
  if(!catalog.length)throw Error();
  const cats=[...new Set(catalog.map(r=>r.category))].sort();
  $('category').innerHTML=optionList(Object.fromEntries(['All artwork',...cats].map(k=>[k,k])),'Headers');
 }catch{$('artList').textContent='Could not load artwork. Try the full library or paste an image URL.';return}
 $('category').value=target?'All artwork':'Headers';paintArt();
}
function paintArt(append=false){
 if(!append)slice=16;
 const q=$('search').value.trim().toLowerCase(),cat=$('category').value;
 const matches=catalog.filter(r=>(cat==='All artwork'||cat===r.category)&&[r.title,r.path,r.collection].join(' ').toLowerCase().includes(q));
 $('artList').innerHTML=matches.slice(0,slice).map(r=>'<button data-art="'+catalog.indexOf(r)+'"><img loading="lazy" src="../'+esc(r.path)+'" alt="">'+esc(r.title)+'</button>').join('')||'<small>No artwork found.</small>';
 $('more').hidden=matches.length<=slice;
}
$('search').oninput=$('category').onchange=()=>paintArt();
$('more').onclick=()=>{slice+=16;paintArt(true)};
$('artList').onclick=e=>{
 const id=e.target.closest('button')?.dataset.art;if(id==null)return;
 const r=catalog[id];checkpoint();
 if(artTarget){artTarget.url=HOST+r.path;artTarget.alt=r.title}else{doc.banner='custom';doc.art=HOST+r.path}
 $('gallery').close();paint();
};
$('browse').onclick=()=>gallery(null);
let inspectId='',pending;
function check(b){
 inspectId=playerId(b.id);
 if(!inspectId)return notify('Enter a valid Torn player ID first.');
 $('who').textContent=(b.name||'Player')+' ['+inspectId+']';$('result').hidden=true;$('check').showModal();
}
$('check').onclose=()=>{pending?.abort();$('lookupKey').value=''};
$('lookup').onclick=async()=>{
 const key=$('lookupKey').value.trim();$('lookupKey').value='';
 const el=$('result');el.hidden=false;
 if(!key||/\s/.test(key)){el.textContent='Enter a Torn key to check this profile.';return}
 pending=new AbortController();$('lookup').disabled=true;el.textContent='Checking Torn…';
 const timer=setTimeout(()=>pending.abort(),15000);
 try{
  const response=await fetch('https://api.torn.com/v2/user/'+inspectId+'/profile',{headers:{Authorization:'ApiKey '+key},redirect:'error',credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',signal:pending.signal});
  const data=await response.json(),p=data.profile,last=p?.last_action;
  if(data.error||!response.ok)el.textContent='Torn rejected the request. Check your key, player ID and rate limit.';
  else if(!last?.status)el.textContent='Torn did not provide a status for this player.';
  else el.textContent=[p.name,last.status,last.relative,'Checked at '+new Date().toISOString().slice(11,19)+' TCT'].filter(Boolean).join(' · ');
 }catch{el.textContent='Could not reach Torn. Try again later.'}
 finally{clearTimeout(timer);$('lookup').disabled=false;pending=null}
};
$('lookupKey').onkeydown=e=>{if(e.key==='Enter')$('lookup').click()};
function togglePair(a,b,first){$(a).setAttribute('aria-pressed',first);$(b).setAttribute('aria-pressed',!first)}
for(const id of ['desktop','phone'])$(id).onclick=()=>{togglePair('desktop','phone',id==='desktop');$('stage').classList.toggle('phone',id==='phone')};
for(const id of ['editTab','previewTab'])$(id).onclick=()=>{
 togglePair('editTab','previewTab',id==='editTab');$('workspace').classList.toggle('show',id==='previewTab');
 if($('workspace').getBoundingClientRect().top<43)$('mobile').scrollIntoView({block:'start'});
};
$('surround').onclick=()=>$('surround').textContent=$('stage').classList.toggle('light')?'Dark canvas':'Light canvas';
$('open').onclick=()=>$('file').click();
$('file').onchange=async e=>{
 const file=e.target.files[0];if(!file)return;e.target.value='';
 try{
  if(file.size>2000000)throw Error();
  const loaded=validate(JSON.parse(await file.text()));checkpoint();doc=loaded;paint();notify('Project opened.');
 }catch{notify('Choose a valid announcement project (.json, up to 2 MB).')}
};
$('save').onclick=()=>save('Frostbite-announcement.json',JSON.stringify(doc,null,2));
function source(){
 const {html,issues}=render(doc);$('html').value=html;$('exportIssue').textContent=issues;$('exportIssue').hidden=!issues;
 if(!$('export').open)$('export').showModal();
}
function selectAll(){$('html').focus();$('html').select();$('html').setSelectionRange(0,$('html').value.length)}
$('source').onclick=source;$('select').onclick=selectAll;
$('download').onclick=()=>save('Frostbite-announcement.html','<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+esc(doc.title)+'</title><body>'+render(doc).html+'</body></html>','text/html');
async function copy(rich=false){
 const {html,issues}=render(doc);if(issues&&!$('export').open){source();return}
 try{
  if(rich)await navigator.clipboard.write([new ClipboardItem({'text/html':new Blob([html],{type:'text/html'}),'text/plain':new Blob([$('sheet').innerText],{type:'text/plain'})})]);
  else await navigator.clipboard.writeText(html);
  $('export').close();notify(rich?'Formatted page copied. Paste into the visual editor.':'HTML copied. Paste into Torn’s source view.');
 }catch{source();selectAll();$('exportIssue').textContent='Automatic copy is unavailable. Copy the selected HTML manually.';$('exportIssue').hidden=false}
}
$('copy').onclick=$('copySource').onclick=()=>copy();$('formatted').onclick=()=>copy(true);
paint(false);if(loaded)$('saved').textContent='Draft restored from this device';
})();
