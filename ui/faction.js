'use strict';
window.FrostUI = (() => {
 const $ = id => document.getElementById(id);
 const esc = v => String(v ?? '').replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const icons = {
  home:'M3 11l9-8 9 8v10h-6v-7H9v7H3Z', announcement:'M3 9h5l12-5v16L8 15H3V9Zm5 0v6l2 6H6l-2-6', chart:'M3 3v18h18M8 16v-5m5 5V5m5 11v-8',
  plus:'M12 5v14M5 12h14',close:'M6 6l12 12M18 6 6 18', up:'m5 15 7-7 7 7',down:'m5 9 7 7 7-7',
  copy:'M9 9h12v12H9zM15 6V3H3v12h3',delete:'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7',
  undo:'m8 4-6 6 6 6M2 10h11q8 0 8 9',redo:'m16 4 6 6-6 6m6-6h-11q-8 0-8 9',
  save:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',open:'M12 15V3M7 8l5-5 5 5M4 15v5h16v-5',
  code:'m7 6-6 6 6 6M17 6l6 6-6 6M14 3l-4 18',phone:'M6 2h12v20H6zM11 19h2',screen:'M2 4h20v13H2zM12 17v4m-5 0h10',
  player:'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21a8 6 0 0 1 16 0',text:'M4 5h16M4 10h11M4 15h16M4 20h9',
  image:'M3 3h18v18H3zM4 18l5-5 3 3 4-5 5 6M10 8a1.5 1.5 0 1 1-3 0 1.5 1.5 0 1 1 3 0',
  link:'m9 15 6-6M8 10l-3 3a4 4 0 1 0 6 6l3-3m2-2 3-3a4 4 0 1 0-6-6l-3 3',event:'M3 5h18v16H3zM7 3v4m10-4v4M3 10h18m-14 5h5',
  divider:'M3 12h18',eye:'M2 12Q12-4 22 12 12 28 2 12Zm13 0a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  edit:'m3 21 1-5L17 3l4 4-13 13Zm11-15 4 4',refresh:'M20 11a8 8 0 1 0-2 7M20 4v7h-7',folder:'M2 5h8l2 3h10v12H2Z'
 };
 const icon = (name,size=17) => '<svg width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+icons[name]+'"/></svg>';
 const button = (name,label,action,disabled=false) => '<button type="button" class="quiet icon '+(name==='delete'?'danger':'')+'" data-action="'+action+'" title="'+esc(label)+'" aria-label="'+esc(label)+'" '+(disabled?'disabled':'')+'>'+icon(name,16)+'</button>';
 const mark = (root=document) => root.querySelectorAll('[data-icon]').forEach(el=>el.outerHTML=icon(el.dataset.icon));
 let timer;
 function notify(text){$('toast').textContent=text;$('toast').hidden=false;clearTimeout(timer);timer=setTimeout(()=>$('toast').hidden=true,4200)}
 function save(name,data,type='application/json'){
  const url=URL.createObjectURL(data instanceof Blob?data:new Blob([data],{type}));
  const a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
 }
 function init(active){
  $('mast').innerHTML='<div class="frame"><a class="brand" href="../"><img alt="" src="../images/home/logo.webp"><span>Frostbite<small>Image Tool</small></span></a><nav aria-label="Faction tools">'+
   [['home','../','Main menu'],['announcement','../announcements/','Announcements'],['chart','../war-charts/','War tools']].map(([id,href,title])=>'<a href="'+href+'" '+(active===id?'aria-current="page"':'')+'>'+icon(id)+title+'</a>').join('')+'</nav></div>';
  mark();
  document.addEventListener('click',e=>{if(e.target.closest('[data-close]'))e.target.closest('dialog').close()});
 }
 return {$,esc,icon,button,mark,notify,save,init};
})();
