'use strict';
const {test}=require('node:test'), a=require('node:assert/strict');
const {WarPayoutDomain:D}=require('../lib/war-payout-domain.cjs');
const {WarPayoutAPI}=require('../lib/war-payout-api.cjs');
const {WarPayoutCache}=require('../lib/war-payout-cache.cjs');
const S=require('../lib/war-score-cutoff.cjs');
const scope={warId:7,factionId:10,opponentId:20,start:100,end:200};
const p=(id,f)=>({id,name:'Synthetic '+id,faction:{id:f}});
const hit=(id,ended,score,by=1,extra={})=>({id,started:ended-1,ended,attacker:p(by,10),defender:p(40,20),result:'Attacked',is_ranked_war:true,is_interrupted:false,chain:0,respect_gain:score,...extra});
function fixture(base, members, total, options={}){
 const calls=[],api=WarPayoutAPI.createClient({delayMs:0,request:async(path,params)=>{
  calls.push({path,params});
  if(path==='/faction/basic')return{basic:{id:10}};
  if(path==='/faction/attacks'){
   const attacks=params.to===200?base:(options.boundary||[]);
   return{attacks,_metadata:{links:{next:null,prev:null}}};
  }
  if(path==='/faction/7/rankedwarreport')return{rankedwarreport:{id:7,start:100,end:200,forfeit:false,winner:10,template:options.template??{mode:null,rules:[]},factions:[{id:10,name:'Own',attacks:members.reduce((n,m)=>n+m.attacks,0),score:total,members,rewards:{items:[]}},{id:20,name:'Opp',attacks:0,score:0,members:[]}]}};
  if(path==='/faction/10/chains')return{chains:[]};
  throw Error('unexpected '+path);
 }});
 return{api,calls};
}
test('only positive, successful, non-interrupted, explicitly ranked own-to-opponent attacks earn hit pay',()=>{
 const data=[hit(1,150,5),hit(2,151,5,1,{is_ranked_war:false}),hit(3,152,5,1,{defender:p(40,30)}),
 hit(4,153,0),hit(5,154,5,1,{is_interrupted:true}),hit(6,155,5,1,{result:'Interrupted'}),hit(7,156,5,1,{result:'Assist'}),hit(8,157,5,1,{is_ranked_war:undefined}),hit(9,158,5,1,{result:'Special'}),hit(10,201,5),hit(11,99,5),hit(12,159,5,1,{respect_gain:undefined})];
 const r=D.aggregate(data,scope);a.equal(r.totals.hits,1);a.equal(r.totals.assists,1);a.equal(r.excluded,10);
});
test('actual API reconciliation and exact faction score cutoff preserve crossing hit and loss payout',async()=>{
 const base=[hit(1,110,11243.3,1),hit(2,120,6.7,2),hit(3,130,12.4,1),hit(4,131,999,1,{is_ranked_war:false}),hit(5,132,0,2),hit(6,133,6,1,{attacker:p(40,20),defender:p(1,10)})];
 const {api}=fixture(base,[{id:1,attacks:2,score:11255.7},{id:2,attacks:1,score:6.7}],11262);
 const snapshot=await api.loadWar(scope);a.equal(snapshot.countVerification,'matched');a.equal(snapshot.totals.hits,3);
 const evidence=await api.loadWarEvidence(scope);const score=S.apply({snapshot,evidence,target:11250,aggregate:D.aggregate,isConfirmedBoundary:D.isConfirmedBoundary});
 a.equal(score.exactScore,'11262.4');a.equal(score.officialScore,'11262');a.equal(score.crossing.attackId,2);a.deepEqual([...score.excluded],[3]);a.equal(score.totals.hits,2);a.equal(score.totals.losses,1);
 const result=D.calculate({profit:1000,rates:{hits:10,losses:20}},score.rows);a.equal(result.total,40);
 const csv=D.csv(result,{scoreCutoff:{target:score.target,memberCounts:Object.fromEntries(score.byMember)}});a.match(csv,/pastScoreNotPaid/);a.match(csv,/1,Synthetic 1,1,1,0,0,0,30,1/);
});
test('bounded ranked completion after war end only counted after exact member report match',async()=>{
 const base=[hit(1,110,8)], boundary=[hit(2,201,4,2,{started:198}),hit(3,202,6,1,{started:201}),hit(4,201,7,1,{started:199,is_ranked_war:false})];
 const {api}=fixture(base,[{id:1,attacks:1,score:8},{id:2,attacks:1,score:4}],12,{boundary});
 const s=await api.loadWar(scope);a.equal(s.totals.hits,2);a.equal(s.scanned,2);a.equal(s.boundaryCount,1);a.equal(s.countVerification,'matched');
 const ev=await api.loadWarEvidence(scope);
 a.equal(ev.attacks.filter(x=>x.id===2).length,1);a.equal(D.isConfirmedBoundary(ev.attacks.find(x=>x.id===2)),true);
 a.equal(ev.baseAttackCount,2);const cutoff=S.apply({snapshot:s,evidence:ev,target:8,aggregate:D.aggregate,isConfirmedBoundary:D.isConfirmedBoundary});a.deepEqual([...cutoff.excluded],[2]);
 a.throws(()=>S.apply({snapshot:s,evidence:ev,target:9,aggregate:D.aggregate,isConfirmedBoundary:D.isConfirmedBoundary}),/boundary/i);
 const forged=fixture(base,[{id:1,attacks:1,score:8},{id:2,attacks:1,score:5}],13,{boundary});
 const bad=await forged.api.loadWar(scope);a.equal(bad.totals.hits,1);a.equal(bad.countVerification,'mismatch');a.equal(bad.boundaryCount,0);
});
test('conflicting duplicate and unsupported score template cannot trigger exclusions',async()=>{
 const {api}=fixture([hit(1,110,8),hit(1,110,9)],[{id:1,attacks:1,score:8}],8);
 await a.rejects(api.loadWar(scope),/conflicting duplicate/i);
 const alternate=fixture([hit(1,110,8),hit(2,120,7)],[{id:1,attacks:2,score:15}],15,{template:{mode:null,rules:['Frying Pans']}});
 const alt=await alternate.api.loadWar(scope),e=await alternate.api.loadWarEvidence(scope);
 a.equal(alt.countVerification,'matched');a.throws(()=>S.apply({snapshot:alt,evidence:e,target:8,aggregate:D.aggregate}),/template/i);
});
test('cache preserves ranked count verification, historical cache has no proof',async()=>{
 const {api}=fixture([hit(1,110,8)],[{id:1,attacks:1,score:8}],8);
 const data=await api.loadWar(scope);
 let store=null;const cache=WarPayoutCache.createCache({GM_getValue:()=>store,GM_setValue:(_k,v)=>{store=v;},locks:{request:(_k,_o,fn)=>fn()}});
 await cache.put(scope,data);const reloaded=cache.get(scope);
 a.equal(reloaded.countPolicy,'ranked-v2');a.equal(reloaded.countVerification,'matched');a.equal(reloaded.official,undefined);
});
