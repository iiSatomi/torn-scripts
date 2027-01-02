let now = 1764522000;
const mem=new Map();
window.GM_info={scriptHandler:'Tampermonkey'};
window.GM_getValue=(id,d)=>mem.has(id)?mem.get(id):d;window.GM_setValue=(id,val)=>mem.set(id,val);window.GM_deleteValue=id=>mem.delete(id);
window.GM_registerMenuCommand=(label,fn)=>{const b=document.createElement('button');b.textContent='Launch '+label;b.addEventListener('click',fn);document.body.append(b)};
const f=(id,name)=>({id,name});
const party=(id,name,fac)=>({id,name,faction:fac===12?f(12,'Frostbite'):fac===88?f(88,'Northstar'):f(fac,'Sandbox')});
const it=(id,t,ranked,target,chain)=>({id,started:t-5,ended:t,result:'Attacked',attacker:party(1,'Amina',12),defender:party(2,'Vesper',target),is_ranked_war:ranked,is_interrupted:false,chain,respect_gain:22});
const responses=[];
const foot=document.createElement('p');foot.id='fixture-requests';document.body.append(foot);
window.GM_xmlhttpRequest=o=>{
 const u=new URL(o.url), p=u.pathname, t=Number(u.searchParams.get('to')), links={prev:null,next:null};let result;
 if(u.origin!=='https://api.torn.com')throw Error('Unexpected fixture request');
 if(p==='/v2/faction/basic')result={basic:{id:12}};
 if(p==='/v2/faction/rankedwars')result={rankedwars:[{id:51,start:now,end:now+3600,factions:[f(12,'Frostbite'),f(88,'Northstar')]},{id:50,start:now-7200,end:now-3601,factions:[f(12,'Frostbite'),f(27,'Sandbox')]}]};
 if(p==='/v2/faction/attacks')result={attacks:t>now+3600?[it(9,now+3602,true,88,0)]:[it(2,now+65,true,88,1000),it(3,now+72,false,27,1001),it(4,now+75,true,88,1002),it(8,now+3600,false,88,0)],_metadata:{links}};
 if(/^\/v2\/faction\/(50|51)\/rankedwarreport$/.test(p))result={rankedwarreport:{id:Number(p.match(/(50|51)\/rankedwarreport$/)[1]),start:now,end:now+3600,winner:12,forfeit:false,template:{mode:null,rules:[]},factions:[{id:12,score:44,attacks:2,members:[{id:1,attacks:2,score:44}],rewards:{items:[]}},{id:88,score:0,attacks:0,members:[],rewards:{items:[]}}]}};
 if(p==='/v2/faction/12/chains')result={chains:[{id:24,start:now+20,end:now+90,chain:1005}]};
 if(p==='/v2/faction/24/chainreport')result={chainreport:{id:24,faction_id:12,start:now+20,end:now+90,details:{chain:1005},bonuses:[{attacker_id:1,defender_id:2,chain:1000,respect:22}]}};
 responses.push(p);foot.textContent=responses.join(' ');
 let stopped=false;queueMicrotask(()=>{if(!stopped)o.onload({status:200,responseText:JSON.stringify(result||{error:{code:4}})});});
 return {abort(){stopped=true;o.onabort?.();}};
};
const artifact=document.createElement('output');artifact.id='fixture-artifact';document.body.append(artifact);
const originalObjectURL=URL.createObjectURL;
URL.createObjectURL=function(value){
  if(value instanceof Blob&&value.type==='image/png')value.arrayBuffer().then(buffer=>{
    const bytes=new DataView(buffer);
    if(bytes.byteLength>24&&bytes.getUint32(0)===0x89504e47&&bytes.getUint32(4)===0x0d0a1a0a)
      artifact.textContent='PNG '+bytes.getUint32(16)+'×'+bytes.getUint32(20)+' · '+bytes.byteLength+' bytes';
  });
  if(value instanceof Blob&&value.type.startsWith('text/csv'))value.text().then(csv=>{
    artifact.textContent=csv.includes('Amina')&&csv.includes('200')?'CSV includes fixture member and payout':'CSV missing expected data';
  });
  return originalObjectURL.call(URL,value);
};
