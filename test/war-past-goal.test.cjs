'use strict';
const test=require('node:test'), assert=require('node:assert/strict');
const {WarPayoutDomain:D}=require('../lib/war-payout-domain.cjs');
const {classifyWarHits}=require('../lib/war-report-audit.cjs');
const {buildChainEvidence}=require('../lib/war-report-chains.cjs');
const {apply}=require('../lib/war-past-goal.cjs');
const scope={warId:51,factionId:12,opponentId:88,start:100,end:200};
const player=(id,f)=>({id,name:'Player '+id,faction:f===null?null:{id:f}});
const hit=(id,ordinal,more={})=>({id,attacker:player(4,12),defender:player(6,88),started:140+id,ended:145+id,result:'Attacked',chain:ordinal,respect_gain:5,is_interrupted:false,is_ranked_war:true,...more});
const chain={id:75,start:110,end:185,chain:1100};
const report={id:75,faction_id:12,start:110,end:185,details:{chain:1100},bonuses:[{chain:1000,attacker_id:4,defender_id:6,respect:5}]};
function setup({rows,chains=[chain],reports=[report],goal=1000}={}) {
 const attacks=rows||[
  hit(1,999),hit(2,1000),hit(3,1001),hit(4,1002,{defender:player(9,null),is_ranked_war:false}),
  hit(5,1003,{attacker:player(5,12)}),hit(6,null,{result:'Assist'}),
  hit(7,null,{attacker:player(6,88),defender:player(4,12)}),hit(8,1004,{started:196,ended:202}),
  hit(9,1005,{attacker:player(5,12),started:180,ended:185,is_ranked_war:false})
 ];
 const base=attacks.filter(a=>a.ended<=200);
 const evidence={scope,live:false,attacks:[...base,...attacks.filter(a=>a.ended>200)],baseAttackCount:base.length,scanned:new Set(base.map(a=>a.id)).size};
 const snapshot={...D.aggregate(base,scope),scope,live:false,scanned:evidence.scanned};
 const chainModel=buildChainEvidence({scope,attacks,chains,reports,coverage:{status:'partial'}});
 const audit=classifyWarHits(attacks,{...scope,chainGoal:goal,stopAt:145,chains:chains.map(c=>({...c,bonuses:reports.find(r=>r.id===c.id)?.bonuses})),boundarySeconds:5});
 return {snapshot,evidence,chainModel,audit,goal,aggregate:D.aggregate};
}
test('strictly later matched ranked hits alone are excluded; actual goal, losses and assists preserved, unranked excluded',()=>{
 const args=setup(), before=JSON.stringify(args.snapshot);
 const r=apply(args);
 assert.deepEqual([...r.excluded],[3,5]);assert.deepEqual([...r.byMember],[[4,1],[5,1]]);
 assert.deepEqual(r.rows.map(x=>[x.id,x.hits,x.losses,x.assists]),[[4,2,1,1],[5,0,0,0]]);
 assert.equal(r.totals.hits,args.snapshot.totals.hits-2);
 assert.equal(JSON.stringify(args.snapshot),before);
 assert.equal(D.calculate({profit:999,rates:{hits:20,losses:10,assists:5}},r.rows).total,55);
});
test('one chain goal does not use a stop call or ambiguous/duplicate chain attribution as proof',()=>{
 const dup=hit(3,1001,{defender:player(7,87),is_ranked_war:false});
 const args=setup({rows:[hit(1,1000),hit(3,1001),dup,hit(4,1002),hit(5,1002)]});
 assert.equal(apply(args).excluded.size,0);
 const overlap={...chain,id:76};
 assert.equal(apply(setup({chains:[chain,overlap]})).excluded.size,0);
});
test('missing or mismatched data blocks an enabled rule rather than silently paying unfiltered',()=>{
 const args=setup();
 assert.throws(()=>apply({...args,goal:null}),/positive chain goal/);
 assert.throws(()=>apply({...args,snapshot:{...args.snapshot,live:true}}),/finished war/);
 assert.throws(()=>apply({...args,evidence:null}),/same finished war/);
 assert.throws(()=>apply({...args,evidence:{...args.evidence,scope:{...scope,opponentId:99}}}),/same finished war/);
 assert.throws(()=>apply({...args,snapshot:{...args.snapshot,totals:{...args.snapshot.totals,hits:6}}}),/counts differ/);
 assert.throws(()=>apply({...args,snapshot:{...args.snapshot,scanned:100}}),/counts differ/);
 assert.throws(()=>apply(setup({reports:[]})),/No verified completed chain/);
});
