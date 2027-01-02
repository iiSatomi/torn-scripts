'use strict';
const test=require('node:test'),a=require('node:assert/strict');
const {WarPayoutAPI}=require('../lib/war-payout-api.cjs');
const scope={warId:51,factionId:12,opponentId:88,start:100,end:200};
const links={next:null,prev:null};
const party=(id,f)=>({id,name:'Synthetic '+id,faction:{id:f}});
const hit=(id,ended,ranked=true)=>({id,started:ended-3,ended,result:'Attacked',attacker:party(1,12),defender:party(2,88),is_ranked_war:ranked,is_interrupted:false,chain:id,respect_gain:2});
function setup(id=12,valid=true) {
 const calls=[];
 const api=WarPayoutAPI.createClient({delayMs:0,request:async(path,params)=>{
  calls.push({path,params});
  if(path==='/faction/basic')return {basic:{id}};
  if(path==='/faction/attacks')return {attacks:params.to===200?[hit(4,200,false)]:[hit(4,200,false),hit(5,202),hit(6,209)],_metadata:{links}};
  if(path==='/faction/12/chains')return {chains:[{id:24,start:101,end:202,chain:5},{id:25,start:300,end:350,chain:11}]};
  if(path==='/faction/24/chainreport')return {chainreport:{id:24,faction_id:valid?12:13,start:101,end:202,bonuses:[]}};
  if(path==='/faction/51/rankedwarreport')return {rankedwarreport:{factions:[]}};
  throw Error('unexpected route');
 }});
 return {api,calls};
}
test('report adds isolated bounded boundary rows, chains and trusted reports but does not change payout snapshot',async()=>{
 const {api,calls}=setup();const baseline=await api.loadWar(scope);
 const r=await api.loadWarEvidence(scope);
 a.deepEqual(r.attacks.map(x=>x.id),[4,5]);a.deepEqual(r.chains.map(x=>x.id),[24]);a.deepEqual(r.reports.map(x=>x.id),[24]);
 a.equal(baseline.totals.hits,0);a.deepEqual(await api.loadWar(scope),baseline);
 a.equal(calls.find(x=>x.params.to===205).params.from,195);
});
test('faction key mismatch stops before private attack scan; foreign chain evidence is not attached',async()=>{
 const bad=setup(13);await a.rejects(()=>bad.api.loadWarEvidence(scope),/selected war’s faction/);a.equal(bad.calls.length,1);
 const untrusted=await setup(12,false).api.loadWarEvidence(scope);a.deepEqual(untrusted.reports,[]);a.match(untrusted.issues.join(' '),/unavailable/);
});
test('cancelled audit starts no requests',async()=>{
 const {api,calls}=setup();const c=new AbortController();c.abort();await a.rejects(()=>api.loadWarEvidence(scope,c.signal),{name:'AbortError'});a.equal(calls.length,0);
});
test('documented explicit-null defender survives evidence loading and earns only report flags',async()=>{
 const {classifyWarHits}=require('../lib/war-report-audit.cjs');
 const outside={...hit(5,170,false),defender:{id:3,name:'Synthetic 3',faction:null}};
 const opponent=hit(4,140);
 const api=WarPayoutAPI.createClient({delayMs:0,request:async(path,params)=>{
  if(path==='/faction/basic')return {basic:{id:12}};
  if(path==='/faction/attacks')return {attacks:params.from>=195?[]:[opponent,outside],_metadata:{links}};
  if(path==='/faction/12/chains')return {chains:[{id:24,start:101,end:190,chain:5}]};
  if(path==='/faction/24/chainreport')return {chainreport:{id:24,faction_id:12,start:101,end:190,bonuses:[]}};
  if(path==='/faction/51/rankedwarreport')return {rankedwarreport:{factions:[]}};
  throw Error('unexpected route');
 }});
 const before=await api.loadWar(scope);
 const evidence=await api.loadWarEvidence(scope);
 a.equal(evidence.attacks.find(x=>x.id===5).defender.faction,null);
 const report=classifyWarHits(evidence.attacks,{...scope,chainGoal:4,chains:[{id:24,start:101,end:190,length:5}]});
 a.equal(report.counts.outside,1);
 a.equal(report.counts.pastGoal,1);
 a.equal(report.counts.chainSupport,1);
 a.equal(before.totals.hits,1);
 a.deepEqual(await api.loadWar(scope),before);
});
