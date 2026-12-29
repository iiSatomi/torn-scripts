(() => {
'use strict';
const {$,esc,notify,save,init}=FrostUI;
init('chart');
const num=v=>Number(v).toLocaleString('en-US',{maximumFractionDigits:2});
const date=t=>new Date(t*1000).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
const iso=t=>new Date(t*1000).toISOString().slice(0,19).replace('T',' ');
const options=entries=>entries.map(([value,label])=>'<option value="'+esc(value)+'">'+esc(label)+'</option>').join('');
const show=(id,yes)=>$(id).hidden=!yes;
const value=id=>$(id).value;
const put=(id,v)=>$(id).textContent=v;
const checked=id=>$(id).checked;
const sum=(a,key)=>a.reduce((s,m)=>s+m[key],0);
const empty='—';
let raw,war,team,roster,metrics;
let mode='members',sort='hits',desc=true,page=0,rows=[],columns=[],partial=false,request=null;
let sessionKey='',list=null,selected=null,chartFrame;
const pageSize=20;
// Deterministic practice data. Never uses or writes faction data.
function sample(){
 let state=2112;
 function next(max){state=(Math.imul(state,1664525)+1013904223)>>>0;return Math.floor((state/4294967296)*max)}
 const names=['Polar','Tundra','Glacier','Arctic','Flurry','Sleet','Northstar','Alpine','Floe','Blizzard','Drift','Moonrise'];
 const home={id:1,name:'The Frostbite',score:0,members:[]},away={id:2,name:'Iron Harbor',score:0,members:[]};
 const start=Date.UTC(2026,11,12,16)/1000, end=start+28*3600;
 const attacks=[];
 [home,away].forEach((f,i)=>{
  f.members=names.map((name,n)=>({id:100*(1+i)+n,name:i?'Harbor'+(n+1):name,attacks:0,score:0}));
 });
 [home,away].forEach((f,i)=>{
  const enemy=i?home:away;
  f.members.forEach((m,n)=>{
   const count=(i?93:107)-8*n+next(9);
   for(let j=0;j<count;j++){
    const def=enemy.members[next(enemy.members.length)],roll=next(100);
    const win=roll<82,result=roll<68?'Attacked':roll<79?'Hospitalized':win?'Mugged':roll<90?'Assist':roll<98?'Lost':'Stalemate';
    const gain=win?(250+next(660))/100:0;
    if(win){m.attacks++;m.score=Math.round((m.score+gain)*100)/100;f.score+=gain}
    const time=next(3)?next(28*3600):next(4*3600)+(next(2)?0:23*3600);
    attacks.push({id:attacks.length+1,ended:start+time,is_ranked_war:true,attacker:{id:m.id,name:m.name,faction:{id:f.id}},defender:{id:def.id,name:def.name,faction:{id:enemy.id}},respect_gain:gain,result});
   }
  });f.score=Math.round(f.score);
 });
 return {report:{id:1001,start,end,factions:[home,away]},attacks,demo:true,factionId:home.id};
}
function apply(data,reset=true){
 const next=WarData.normalize(data);
 if(!Number.isFinite(new Date(next.start*1000).valueOf())||!Number.isFinite(new Date(next.end*1000).valueOf()))throw Error('The report has invalid dates.');
 raw=data;war=next;team=war.faction;
 partial=!!raw.partial||!!(war.detail&&war.official&&!war.events.length&&war.members.some(m=>m.hits));
 metrics={hits:war.official?'War hits':'Outgoing wins',score:war.official?'War score':'Respect gained'};
 if(war.detail)Object.assign(metrics,{wins:'Logged wins',attempts:'Outgoing attempts',assists:'Assists',incoming:'Incoming attacks',received:'Hits received',respect:'Logged respect'});
 if(!war.official){delete metrics.wins;delete metrics.respect}
 const players=new Map(war.members.map(m=>[m.id,{...m,wins:0,attempts:0,assists:0,incoming:0,received:0,respect:0}]));
 for(const row of war.events){
  if(!players.has(row.playerId))players.set(row.playerId,{id:row.playerId,name:row.name,hits:0,score:0,wins:0,attempts:0,assists:0,incoming:0,received:0,respect:0});
  const p=players.get(row.playerId);
  if(row.direction==='out'){
   p.attempts++;p.assists+=+row.assist;p.wins+=+row.win;
   if(row.win)p.respect=Math.round((p.respect+row.respect)*100)/100;
  }else{p.incoming++;p.received+=+row.win}
 }
 roster=[...players.values()].sort((a,b)=>b.hits-a.hits||b.score-a.score||a.name.localeCompare(b.name));
 put('home',team.name);put('away',war.opponent.name);put('ours',num(team.score));put('theirs',num(war.opponent.score));
 const total=team.score+war.opponent.score;
 $('fill').style.width=(total>0?Math.max(0,Math.min(100,100*team.score/total)):50)+'%';
 put('tag',raw.demo?'Demo war':raw.imported?'Imported':war.official?'War report':'Live snapshot');
 $('tag').classList.toggle('demo',!!raw.demo);show('demo',!raw.demo);show('reload',!!raw.liveSource&&!!sessionKey);
 const end=war.end||raw.asOf||Math.floor(Date.now()/1000);
 put('when',(raw.demo?'':'#'+war.id+' · ')+date(war.start)+' · '+(war.end?num((war.end-war.start)/3600)+' hours':'as of '+iso(end).slice(11,16)+' TCT'));
 const stats=[[metrics.hits,roster.length?num(sum(roster,'hits')):empty],['Hitters',roster.length?num(roster.filter(p=>p.hits>0).length):empty],['Score gap',(team.score>war.opponent.score?'+':'')+num(team.score-war.opponent.score)]];
 $('stats').innerHTML=stats.map(([k,v])=>'<div><small>'+esc(k)+'</small><b>'+esc(v)+'</b></div>').join('');
 const warnings=[...(raw.warnings||[])];
 if(partial)warnings.unshift(war.official?'Detailed log incomplete. Official totals are preserved.':'Partial live data. Member counts may be low.');
 if(raw.imported&&war.detail)warnings.push('Imported attack log. Check that all pages are present.');
 if(!war.official&&!war.detail)warnings.push('No detailed hits are available.');
 show('warning',warnings.length);put('warning',warnings.join(' '));
 const previous=value('metric'),player=value('player');
 $('metric').innerHTML=options(Object.entries(metrics));
 $('player').innerHTML=options([['','All members'],...roster.map(m=>[m.id,m.name])]);
 $('outcome').innerHTML=options([['','All results'],...[...new Set(war.events.map(e=>e.result))].sort().map(k=>[k,k])]);
 if(!reset){
  if(Object.hasOwn(metrics,previous))$('metric').value=previous;
  if(players.has(+player))$('player').value=player;
 }
 for(const o of $('kind').options)o.disabled=o.value!=='bars'&&!war.detail;
 $('log').disabled=!war.detail;show('needsDetails',!war.detail);
 if(reset||!war.detail){resetChart();setTable('members')}
 else {draw();setTable(mode)}
}
function resetChart(){
 for(const [k,v] of Object.entries({kind:'bars',title:'',metric:'hits',limit:10,player:'',direction:'both',interval:3600,count:'win',accent:'#62d6ff'}))$(k).value=v;
 $('cumulative').checked=false;draw();
}
function chartData(){
 const kind=value('kind'),metric=value('metric'),limit=+value('limit');
 const config={kind,accent:value('accent'),subtitle:team.name+' vs '+war.opponent.name,demo:!!raw.demo};
 const logMetric=!war.official||kind!=='bars'||!['hits','score'].includes(metric);
 const note=[date(war.start),raw.demo?'Sample data':'War #'+war.id];
 if(!war.official)note.push('Live snapshot');
 if(logMetric&&partial)note.push('Partial log');
 if(logMetric&&raw.imported)note.push('Unverified log');
 let title,info,caption;
 if(kind==='bars'){
  config.metric=metrics[metric];
  config.data=[...roster].sort((a,b)=>b[metric]-a[metric]).slice(0,limit).map(p=>({label:p.name,value:p[metric]}));
  title=metric==='hits'?'Top hitters':metrics[metric];
  info={
   hits:war.official?'Torn’s official attack count per member in the ranked war report.':'Successful outgoing attacks against the opposing faction in the loaded log.',
   score:war.official?'Official points credited to each member by Torn.':'Respect gained on outgoing wins. Official member scores are available when the war ends.',
   wins:'Outgoing wins include attacks, hospitalizations and muggings. Assists are separate.',
   attempts:'All outgoing ranked war attack records, including assists and losses.',
   assists:'Outgoing attacks recorded as assists, excluding interruptions.',
   incoming:'All logged enemy attacks against each member.',
   received:'Successful enemy attacks against each member.',
   respect:'Respect gained from successful outgoing attacks in the detailed log.'
  }[metric];
  caption='Top '+config.data.length+' by '+metrics[metric].toLowerCase()+' · '+(logMetric?'Faction attack log':'Ranked war report');
 }else{
  const pid=+value('player'),dir=value('direction'),both=dir==='both',side=both?'Both sides':dir==='in'?'Incoming':'Outgoing';
  const events=war.events.filter(e=>(!pid||pid===e.playerId)&&(both||dir===e.direction));
  if(pid)config.subtitle=roster.find(m=>m.id===pid)?.name+' · '+config.subtitle;
  if(kind==='donut'){
   const counts=new Map();
   events.forEach(e=>counts.set(e.result,(counts.get(e.result)||0)+1));
   const groups=[...counts].sort((a,b)=>b[1]-a[1]);
   if(groups.length>8)groups.push(['Other',groups.splice(7).reduce((s,p)=>s+p[1],0)]);
   config.data=groups.map(([label,value])=>({label,value}));
   title='Attack outcomes';config.metric='Attacks';note.push(side);
   info='Outcomes are from the attacker’s perspective. Use Outgoing to see how your faction performed.';
   caption=num(events.length)+' attacks · '+side;
  }else{
   const end=war.end||raw.asOf||Math.floor(Date.now()/1000),span=Math.max(1,end-war.start);
   const step=Math.max(+value('interval'),Math.ceil(span/1500/900)*900),len=Math.floor(span/step)+(span%step===0?0:1);
   const bucket=Array.from({length:len},(_,i)=>{
    const t=iso(war.start+i*step);return {label:span>86400?t.slice(8,10)+' '+t.slice(11,16):t.slice(11,16),value:0,...(both?{secondary:0}:{})};
   });
   let count=0;
   for(const e of events){
    if(value('count')!=='all'&&!e[value('count')])continue;
    const i=Math.min(len-1,Math.floor((e.time-war.start)/step));
    bucket[i][both&&e.direction==='in'?'secondary':'value']++;count++;
   }
   if(checked('cumulative'))for(let i=1;i<len;i++){bucket[i].value+=bucket[i-1].value;if(both)bucket[i].secondary+=bucket[i-1].secondary}
   const unit={win:'Wins',all:'Attempts',assist:'Assists'}[value('count')];
   config.data=bucket;config.series=both?['Outgoing','Incoming']:[side];config.metric=unit;
   title=(checked('cumulative')?'Cumulative ':'')+unit.toLowerCase()+' over time';title=title[0].toUpperCase()+title.slice(1);
   info='Buckets start at war kickoff in TCT. Incoming wins are successful enemy attacks. For longer wars the day of the month appears before the time.';
   const interval=step<3600?step/60+' min':num(step/3600)+' h';
   caption=num(count)+' '+unit.toLowerCase()+' · '+side+' · '+interval+' intervals from '+iso(war.start).slice(11,16)+' TCT';
   note.push(interval+' · TCT');if(!both)note.push(side);
  }
 }
 $('title').placeholder=title;config.title=value('title').trim()||title;config.note=note.join(' · ');
 put('definition',info);put('chartNote',caption+(partial&&logMetric?' · Partial log':''));
 return config;
}
function draw(){
 const kind=value('kind');show('ranking',kind==='bars');show('detail',kind!=='bars');show('timeline',kind==='line');show('cumulativeBox',kind==='line');
 document.querySelectorAll('[data-color]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.color===value('accent')));
 const config=chartData();
 $('chart').setAttribute('aria-label',config.title+'. '+config.subtitle+'. '+$('chartNote').textContent);
 drawWarChart($('chart'),config);
}
$('settings').oninput=()=>{cancelAnimationFrame(chartFrame);chartFrame=requestAnimationFrame(draw)};
$('swatches').onclick=e=>{const hex=e.target.dataset.color;if(hex){$('accent').value=hex;draw()}};
$('reset').onclick=resetChart;
const prefix=()=>['Frostbite',raw.demo?'demo':'war-'+war.id,'faction-'+team.id,partial?'partial':raw.imported?'imported':''].filter(Boolean).join('-');
const png=()=>new Promise((resolve,reject)=>$('chart').toBlob(b=>b?resolve(b):reject(Error()),'image/png'));
$('png').onclick=async()=>{try{save(prefix()+'-'+value('kind')+'.png',await png())}catch{notify('Could not encode this chart. Try a smaller member count.')}};
$('copy').onclick=async()=>{
 try{await navigator.clipboard.write([new ClipboardItem({'image/png':png()})]);notify('Chart copied.')}
 catch{notify('Image copy unavailable. Use Save PNG instead.')}
};
function setTable(tab){
 mode=tab;page=0;sort=mode==='members'?'hits':'time';desc=true;
 $('filter').value='';$('side').value='both';$('outcome').value='';
 for(const id of ['members','log'])$(id).setAttribute('aria-pressed',id===mode);
 for(const id of ['side','outcome'])show(id,mode==='log');
 columns=mode==='members'?[['name','Member'],...Object.entries(metrics)]:[['time','Ended (TCT)'],['name','Member'],['direction','Direction'],['opponent','Opponent'],['result','Result'],['respect','Attacker respect']];
 fill();
}
function fill(){
 const members=mode==='members',q=value('filter').trim().toLowerCase();
 rows=(members?roster:war.events).filter(r=>{
  if(!members&&((value('side')!=='both'&&r.direction!==value('side'))||(value('outcome')&&r.result!==value('outcome'))))return false;
  return !q||[r.name,r.playerId||r.id,r.opponent].join(' ').toLowerCase().includes(q);
 });
 rows.sort((a,b)=>(typeof a[sort]==='number'?a[sort]-b[sort]:String(a[sort]).localeCompare(b[sort]))*(desc?-1:1));
 $('columns').innerHTML='<tr>'+columns.map(([k,title])=>'<th scope="col" aria-sort="'+(k===sort?(desc?'descending':'ascending'):'none')+'"><button data-sort="'+k+'">'+esc(title)+(sort===k?(desc?' ↓':' ↑'):'')+'</button></th>').join('')+'</tr>';
 const start=page*pageSize;
 $('rows').innerHTML=rows.slice(start,start+pageSize).map(row=>'<tr>'+columns.map(([k])=>{
  if(k==='name'){
   const id=row.playerId||row.id;
   const name=raw.demo?esc(row.name):'<a target="_blank" rel="noopener noreferrer" href="https://www.torn.com/profiles.php?XID='+id+'">'+esc(row.name)+'</a><small>['+id+']</small>';
   return '<td>'+name+'</td>';
  }
  return '<td>'+esc(typeof row[k]==='number'&&k!=='time'?num(row[k]):rawValue(row,k))+'</td>';
 }).join('')+'</tr>').join('')||'<tr><td colspan="'+columns.length+'">No matching records</td></tr>';
 put('page',rows.length?(start+1)+'–'+Math.min(start+pageSize,rows.length)+' of '+num(rows.length)+(mode==='log'&&partial?' · Partial':''):'0 records');
 $('back').disabled=page===0;$('next').disabled=start+pageSize>=rows.length;$('csv').disabled=!rows.length;
}
function rawValue(r,k){return k==='time'?iso(r.time):k==='direction'?(r.direction==='out'?'Outgoing':'Incoming'):r[k]}
$('columns').onclick=e=>{const k=e.target.closest('[data-sort]')?.dataset.sort;if(!k)return;desc=sort===k?!desc:!['name','opponent','result'].includes(k);sort=k;page=0;fill()};
$('members').onclick=()=>setTable('members');$('log').onclick=()=>setTable('log');
for(const k of ['filter','side','outcome'])$(k).oninput=()=>{page=0;fill()};
$('back').onclick=()=>{page--;fill()};$('next').onclick=()=>{page++;fill()};
function csvCell(v){
 let t=String(v??'');
 if(typeof v==='string'&&/^(?:[\t\r\n]|\s*[=+\-@])/u.test(t))t="'"+t;
 return '"'+t.replace(/"/g,'""')+'"';
}
$('csv').onclick=()=>{
 const keys=(mode==='members'?[['id','Member ID']]:[['id','Attack ID'],['playerId','Member ID']]).concat(columns);
 const source=raw.demo?'DEMO':raw.imported?'Imported':war.official?'Report':'Live';
 const grid=[['Source','War ID','Faction','Opponent faction','Detailed log',...keys.map(c=>c[1])],...rows.map(r=>[source,war.id,team.name,war.opponent.name,partial?'Partial':!war.detail?'Omitted':raw.imported?'Unverified':'Loaded',...keys.map(([k])=>rawValue(r,k))])];
 save(prefix()+'-'+mode+'.csv','\ufeff'+grid.map(r=>r.map(csvCell).join(',')).join('\r\n'),'text/csv;charset=utf-8');
};
function clearKey(){
 sessionKey='';list=null;selected=null;$('key').value='';$('war').replaceChildren();put('faction','');
 show('forget',false);show('reload',false);show('login',true);show('selection',false);show('progress',false);
}
function message(msg,err=false){put('progress',msg);show('progress',!!msg);$('progress').classList.toggle('warning',err)}
function connected(){
 show('login',!sessionKey);show('selection',!!sessionKey);show('forget',!!sessionKey);
}
function selectWar(){
 const current=list?.wars.find(w=>w.id===+value('war'));
 $('details').disabled=!current||!current.end;
 if(current&&!current.end)$('details').checked=true;
 $('load').disabled=!current||current.start>Date.now()/1000;
 if(current&&$('load').disabled)message('This war has not started yet.');else if(!current)message('No ranked wars were found for your faction.');else message('');
}
function presentList(data,preferred){
 list=data;put('faction',data.faction.name);
 $('war').innerHTML=options(data.wars.map(w=>[w.id,date(w.start)+' · '+(w.factions.find(f=>+f.id!==+data.faction.id)?.name||'Opponent')+' · '+(w.start>Date.now()/1000?'Scheduled':w.end?'#'+w.id:'Live')]));
 const target=data.wars.find(w=>w.id===preferred)||data.wars.find(w=>w.start<=Date.now()/1000);
 if(target)$('war').value=target.id;
 connected();selectWar();
}
function cancel(){request?.abort()}
async function run(key,fn){
 if(request)return;
 if(!key||/\s/.test(key))return message('Enter your Torn API key.',true);
 const controller=new AbortController();request=controller;
 const busy=yes=>{show('cancel',yes);$('login').inert=yes;$('selection').inert=yes};
 busy(true);
 try{
  const api=WarData.api(key,{signal:controller.signal,onProgress:msg=>message(msg)});
  await fn(api,controller.signal);
 }catch(e){
  if(e.invalidKey)clearKey();
  message(e.name==='AbortError'?'Request canceled.':e.message,true);
 }finally{
  busy(false);request=null;
 }
}
$('connect').onclick=()=>{
 $('connection').showModal();connected();message('');
 if(list)presentList(list,selected?.id);
};
$('connection').onclose=()=>{cancel();$('key').value=''};
$('cancel').onclick=cancel;
$('disconnect').onclick=clearKey;
$('forget').onclick=()=>{clearKey();notify('Key cleared. The report stays open until you leave this page.')};
window.addEventListener('pagehide',()=>{cancel();clearKey()});
$('list').onclick=()=>{
 const key=value('key').trim();$('key').value='';
 run(key,async(api,signal)=>{
  const data=await api.list();if(signal.aborted)return;
  sessionKey=key;presentList(data);
 });
};
$('key').onkeydown=e=>{if(e.key==='Enter')$('list').click()};
$('war').onchange=selectWar;
function load(refresh){
 const id=refresh?selected.id:+value('war');
 const details=refresh?selected.details:checked('details');
 run(sessionKey,async(api,signal)=>{
  if(refresh||!list.wars.find(w=>w.id===id)?.end){
   const fresh=await api.list();if(signal.aborted)return;presentList(fresh,id);
  }
  const current=list.wars.find(w=>w.id===id);
  if(!current)throw Error('The requested war is no longer in this faction’s list.');
  const asOf=Math.floor(Date.now()/1000),loaded=await api.load(current,{details});
  if(signal.aborted)return;
  const factionId=refresh&&raw.factionId!==list.faction.id?raw.factionId:list.faction.id;
  apply({...loaded,war:current,factionId,liveSource:true,asOf},!refresh);
  selected={id,details};$('connection').close();notify(loaded.partial?'Report opened with warnings.':'Report loaded.');
 });
}
$('load').onclick=()=>load(false);
$('reload').onclick=()=>{$('connection').showModal();load(true)};
$('swap').onclick=()=>apply({...raw,factionId:war.opponent.id});
$('demo').onclick=()=>{clearKey();apply(sample())};
$('import').onclick=()=>{show('importError',false);$('imports').showModal()};
$('read').onclick=async()=>{
 const reportFile=$('report').files[0],pages=[...$('attacks').files];
 const fail=text=>{put('importError',text);show('importError',true)};
 if(!reportFile)return fail('Choose an official Torn ranked war report.');
 if([reportFile,...pages].reduce((n,f)=>n+f.size,0)>50000000)return fail('The selected JSON files exceed 50 MB.');
 $('read').disabled=true;
 try{
  const json=JSON.parse(await reportFile.text()),report=json.rankedwarreport||json;
  const factionId=report.factions?.[0]?.id;
  const attacks=pages.length?[]:null;
  for(const file of pages){
   const data=JSON.parse(await file.text()),records=data.attacks||data;
   if(!Array.isArray(records))throw Error('Please choose v2 faction attacks JSON files.');
   for(const row of records)attacks.push(row);
  }
  apply({report,factionId,attacks,imported:true});clearKey();$('imports').close();$('report').value='';$('attacks').value='';notify('Report opened.');
 }catch(e){fail(e instanceof SyntaxError?'Could not parse the JSON. Check your selected files.':e.message)}
 finally{$('read').disabled=false}
};
apply(sample());
})();
