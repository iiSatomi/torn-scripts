'use strict';
const test=require('node:test'), assert=require('node:assert/strict');
const {WarPayoutDomain:domain}=require('../lib/war-payout-domain.cjs');
const {classifyWarHits}=require('../lib/war-report-audit.cjs');
const {buildChainEvidence}=require('../lib/war-report-chains.cjs');
const {apply}=require('../lib/war-past-goal.cjs');

test('same-second chain ordinal controls the cutoff; outside bonus and a later chain stay distinct',()=>{
  const scope={warId:51,factionId:12,opponentId:88,start:100,end:500};
  const player=(id,side)=>({id,name:'Fixture '+id,faction:side===null?null:{id:side}});
  const attack=(id,chain, extra={})=>({id,chain,result:'Attacked',started:199,ended:200,
      attacker:player(1,12),defender:player(2,88),is_interrupted:false,is_ranked_war:true,respect_gain:9,...extra});
  // Deliberately reverse the hit ID order relative to the chain ordinal.
  const attacks=[attack(90,999),attack(70,1000,{attacker:player(3,12),defender:player(4,null),
    is_ranked_war:false,respect_gain:1280}),attack(42,1001),attack(30,null),
    attack(15,25,{started:355,ended:356})];
  const chains=[{id:905,start:110,end:201,chain:1002},{id:906,start:290,end:400,chain:30}];
  const milestone={chain:1000,attacker_id:3,defender_id:4,respect:1280};
  const reports=chains.map(c=>({id:c.id,start:c.start,end:c.end,faction_id:12,details:{chain:c.chain},bonuses:c.id===905?[milestone]:[]}));
  const evidence={scope,live:false,attacks,baseAttackCount:attacks.length,scanned:attacks.length};
  const baseline=domain.aggregate(attacks,scope);
  const snapshot={...baseline,scope,live:false,scanned:attacks.length};
  const chainModel=buildChainEvidence({scope,attacks,chains,reports,coverage:{status:'partial'}});
  const audit=classifyWarHits(attacks,{...scope,chainGoal:1000,stopAt:200,chains:chains.map((c,i)=>({...c,bonuses:reports[i].bonuses}))});
  const milestoneRow=chainModel.chains[0].milestones.find(m=>m.ordinal===1000);
  assert.deepEqual([milestoneRow.attackerId,milestoneRow.defenderId,milestoneRow.attackId,milestoneRow.status],[3,4,70,'matched']);
  const rows=new Map(audit.rows.map(r=>[r.id,r]));
  assert.equal(rows.get(70).classification,'outside');
  assert.equal(rows.get(70).goalReached,true);
  assert.equal(rows.get(30).chainId,null);
  assert.equal(rows.get(15).chainId,906);
  assert.equal(rows.get(15).afterStop,true);
  assert.equal(rows.get(15).pastGoal,false);
  assert.equal(snapshot.totals.hits,4);
  const cutoff=apply({snapshot,evidence,chainModel,audit,goal:1000,aggregate:domain.aggregate});
  assert.deepEqual([...cutoff.excluded],[42]);
  assert.equal(cutoff.totals.hits,3);
  assert.deepEqual(snapshot.rows,baseline.rows);
});
