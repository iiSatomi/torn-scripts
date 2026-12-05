'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {buildChainEvidence:build} = require('../lib/war-report-chains.cjs');
const scope={factionId:4,start:100,end:220};
const complete={status:'complete',from:90,to:225};
const entry=(id,chain,start,end)=>({id,chain,start,end,respect:1});
const attack=(id,chain,ended,extra={})=>({id,chain,started:ended-1,ended,result:'Attacked',
  attacker:{id:9,faction:{id:4}},defender:{id:10,faction:{id:8}},respect_gain:640,...extra});
const report=(row,bonuses=[],extra={})=>({chainreport:{id:row.id,start:row.start,end:row.end,
  faction_id:4,details:{chain:row.chain},bonuses,attackers:[],non_attackers:[],...extra}});
const bonus=(chain)=>({chain,attacker_id:9,defender_id:10,respect:640});

test('official wrappers, unique ids, and whole-chain reconciliation',()=>{
  const a=entry(1,3,120,150);
  const result=build({scope,chains:{chains:[a,a,entry(2,10,1,10)],_metadata:{links:{}}},
    reports:[report(a,[bonus(3)])], attacks:{attacks:[attack(1,1,120),attack(1,1,120),
      attack(2,2,130),attack(3,3,150),attack(4,2,130,{result:'Assist'})]},coverage:complete});
  assert.equal(result.chains.length,1);
  assert.equal(result.chains[0].inWarHits,3);
  assert.equal(result.chains[0].inWarHitsStatus,'complete');
  assert.equal(result.chains[0].wholeHits,3);
  assert.equal(result.chains[0].milestones[0].attackId,3);
  assert.equal(result.chains[0].milestones[0].status,'matched');
  assert.deepEqual(result.issues,[]);
});
test('boundary milestone links only with exact identity, ordinal and respect; never credits after war',()=>{
  const a=entry(3,1000,80,220);
  const result=build({scope,chains:[a],reports:report(a,[bonus(1000)]),
    attacks:[attack(5,1000,221,{started:217,is_ranked_war:true}),attack(6,999,221)],coverage:complete});
  assert.equal(result.chains[0].startsBeforeWar,true);
  assert.equal(result.chains[0].inWarHits,null);
  assert.equal(result.chains[0].inWarHitsStatus,'unavailable');
  assert.equal(result.chains[0].milestones[0].status,'matched-boundary');
  assert.equal(result.chains[0].milestones[0].warWindow,'boundary-review');
  assert.deepEqual(result.attackLinks.map(x=>x.attackId),[5]);
  assert.equal(result.attackLinks[0].boundary,true);
});
test('same milestone evidence matching multiple records is ambiguous, not attributed',()=>{
  const a=entry(3,1000,110,180);
  const result=build({scope,chains:[a],reports:[report(a,[bonus(1000)])],
    attacks:[attack(5,1000,180),attack(6,1000,181)],coverage:complete});
  assert.equal(result.chains[0].milestones[0].attackId,null);
  assert.equal(result.chains[0].milestones[0].status,'ambiguous');
  assert.equal(result.chains[0].unresolved,1);
  assert.deepEqual(result.attackLinks,[]);
});
test('reject wrong-faction and wrong-window chain reports without inventing details',()=>{
  const a=entry(1,10,120,150);
  const result=build({scope,chains:[a],reports:[report(a,[bonus(10)],{faction_id:6}),report(a,[bonus(10)],{end:500}),
      report(entry(2,4,160,170),[bonus(4)])],attacks:[]});
  assert.deepEqual(result.issues.map(x=>x.type),['invalid-report','report-scope-mismatch','report-scope-mismatch']);
  assert.equal(result.chains[0].reportStatus,'unavailable');
  assert.equal(result.chains[0].inWarHits,null);
});
test('coverage, list overlap, historical factions and nullable chain counts are distinct',()=>{
  const a=entry(1,11,80,240);
  const result=build({scope,chains:[a],coverage:{status:'partial',from:110,to:220},
    attacks:[attack(1,1,90),attack(2,2,120),attack(3,3,235),attack(4,0,141),attack(5,null,151),
      attack(6,4,160,{attacker:{id:9,faction:{id:8}}}),attack(7,5,180,{attacker:null})]});
  assert.equal(result.chains[0].wholeHits,11);
  assert.equal(result.chains[0].inWarHits,1);
  assert.equal(result.chains[0].inWarHitsStatus,'partial');
  assert.equal(result.chains[0].endsAfterWar,true);
  assert.deepEqual(result.attackLinks.map(x=>x.warWindow),['before-war','in-war','after-war']);
});
test('active own-faction chain may be displayable even before list entry',()=>{
  const a=entry(1,12,170,0);
  const result=build({scope,chains:[],reports:{1:report(a,[bonus(10)])},
    attacks:[attack(1,10,179)],coverage:complete});
  assert.equal(result.chains[0].status,'ongoing');
  assert.equal(result.chains[0].end,null);
  assert.equal(result.chains[0].wholeHits,12);
  assert.equal(result.chains[0].inWarHitsStatus,'partial');
});
test('overlapping chains and conflicting duplicated rows remain unresolved',()=>{
  const a=entry(1,10,120,170),b=entry(2,10,135,190);
  const result=build({scope,chains:[a,b],reports:[report(a,[bonus(10)]),report(b,[bonus(10)])],
    attacks:[attack(1,10,150),attack(2,8,130),attack(2,9,131)]});
  assert.deepEqual(result.attackLinks,[]);
  assert.deepEqual(result.chains.map(x=>x.unresolved),[1,1]);
  assert.deepEqual(result.issues,[{type:'conflicting-attack',attackId:2}]);
});
test('pre-war cooldown attack is not linked from null or zero chain ordinal',()=>{
  const a=entry(1,50,80,95);
  const result=build({scope,chains:[a],reports:[report(a)],attacks:[attack(1,0,110),attack(2,null,120)]});
  assert.deepEqual(result.chains,[]);
  assert.deepEqual(result.attackLinks,[]);
});
test('invalid scope and unexpectedly large boundary window are rejected',()=>{
  assert.throws(()=>build({scope:{factionId:4,start:220,end:100}}),TypeError);
  assert.throws(()=>build({scope,boundarySeconds:100}),TypeError);
});

test('cross-war and missing-start attacks are not silently counted as verified in-war',()=>{
  const a=entry(1,10,97,225);
  const result=build({scope,chains:[a],reports:[report(a,[bonus(10)])],
    attacks:[attack(1,1,100,{started:99}),attack(2,2,210,{started:null}),
      attack(3,3,223,{started:222}),attack(4,10,220,{started:215})],coverage:complete});
  assert.deepEqual(result.attackLinks.map(x=>x.warWindow),['boundary-review','boundary-review','in-war','after-war']);
  assert.equal(result.chains[0].inWarHits,1);
});
