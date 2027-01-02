'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {classifyWarHits}=require('../lib/war-report-audit.cjs');
const p=(id,fid)=>({id,name:'Member '+id,faction:{id:fid}});
const hit=(id,extra={})=>({id,started:130,ended:135,attacker:p(4,1),defender:p(5,2),
  result:'Attacked',chain:null,is_interrupted:false,is_ranked_war:true,respect_gain:4,...extra});
const scope={start:100,end:200,factionId:1,opponentId:2,stopAt:150,chainGoal:1000,chains:[{id:70,start:101,end:180,length:1010}]};
const run=(rows,x={})=>classifyWarHits(rows,{...scope,...x});
test('different opponent/goal/stop dimensions can apply to the same unique confirmed hit',()=>{
  const result=run([
    hit(1,{chain:1000,started:145,ended:150}),
    hit(2,{chain:1001,started:151,ended:160,defender:p(6,3),is_ranked_war:false}),
    hit(2,{chain:1001,started:151,ended:160,defender:p(6,3),is_ranked_war:false})
  ]);
  assert.deepEqual(result.rows.map(r=>[r.classification,r.goalReached,r.pastGoal,r.afterStop,r.chainSupport]),[
    ['war',true,false,false,false],['outside',false,true,true,true]]);
  assert.equal(result.counts.duplicates,1);
});
test('explicit null affiliation from Torn v2 is outside only for an identified defender and non-ranked hit',()=>{
  const result=run([
    hit(1,{defender:{id:5,faction:null},is_ranked_war:false,chain:1001}),
    hit(2,{defender:{id:5,faction:null},is_ranked_war:false,chain:0}),
    hit(3,{defender:{id:5,faction:null},is_ranked_war:false,chain:null}),
    hit(4,{defender:{id:5},is_ranked_war:false}),
    hit(5,{defender:{id:5,faction:{},factionless:true},is_ranked_war:false}),
    hit(6,{defender:{faction:null},is_ranked_war:false}),
    hit(7,{defender:{id:5,faction:null},is_ranked_war:true}),
    hit(8,{defender:{id:5,faction:null},is_ranked_war:undefined}),
    hit(9,{attacker:null}),hit(10,{defender:p(5,3),is_ranked_war:true}),
    hit(11,{attacker:p(5,2),defender:p(4,1)}),
    hit(12,{attacker:{faction:{id:1}},defender:p(5,3),is_ranked_war:false})]);
  assert.deepEqual(result.rows.filter(r=>r.classification==='outside').map(r=>r.id),[1,2,3,12]);
  assert.equal(result.counts.review,7);
  assert.equal(result.counts.pastGoal,1);
  assert.equal(result.counts.chainSupport,1);
  assert.equal(result.counts.unattributedOutside,1);
  assert.equal(result.rows.find(r=>r.id===9).attackerId,null);
});
test('explicit null and omitted or malformed affiliation conflict in either duplicate order',()=>{
  const known=hit(1,{defender:{id:5,faction:null},is_ranked_war:false,chain:1001});
  for (const defender of [{id:5}, {id:5,faction:undefined}, {id:5,faction:{}}]) {
    const unknown={...known,defender};
    for(const pair of [[known,unknown],[unknown,known]]) {
      const result=run(pair);
      assert.equal(result.rows[0].reason,'duplicate-conflict');
      assert.equal(result.counts.outside,0);
      assert.equal(result.counts.chainSupport,0);
      assert.equal(result.counts.pastGoal,0);
    }
  }
  assert.equal(run([known,{...known}]).counts.outside,1);
});
test('ranked boundary, same-second unranked, true post-war, and missing pagination data remain distinct',()=>{
  const result=run([
    hit(1,{started:198,ended:202}),hit(2,{started:198,ended:200,is_ranked_war:false}),
    hit(3,{started:201,ended:203,is_ranked_war:false}),hit(4,{started:202,ended:205,is_ranked_war:false}),
    hit(5,{started:99,ended:101,is_ranked_war:false}),hit(6,{started:180,ended:undefined})
  ]);
  assert.deepEqual(result.rows.map(r=>r.reason),['war-boundary','same-second-unranked','ranked-war-boundary','started-after-war','timing-unverified']);
  assert.equal(result.counts.afterStop,0);
});
test('passed stop call is strictly after started time, not a finishing time or tied at cutoff',()=>{
  const {rows}=run([hit(1,{started:140,ended:151}),hit(2,{started:150,ended:156}),hit(3,{started:151,ended:157})]);
  assert.deepEqual(rows.map(x=>[x.stopStatus,x.afterStop]),[['in-flight',false],['cutoff',false],['after',true]]);
});
test('only unique official bonus evidence links a milestone settling after the listed chain end',()=>{
  const ev=hit(1,{chain:1000,started:170,ended:181,respect_gain:640});
  const opts={chains:[{id:70,start:101,end:180,bonuses:[{attacker_id:4,defender_id:5,chain:1000,respect:640}]}]};
  const x=run([ev],opts).rows[0];assert.equal(x.chainStatus,'boundary-confirmed');assert.equal(x.goalReached,true);
  assert.equal(run([ev, {...ev,id:2}],opts).counts.goalReached,0);
  assert.equal(run([{...ev,respect_gain:'640'}],opts).rows[0].chainStatus,'unmatched');
});
test('unknown ordinals, overlaps, wrong-faction chain and conflicting duplicate never overrun goal',()=>{
  const opts={chains:[{id:70,start:101,end:180},{id:71,start:110,end:181},{id:72,start:110,end:190,faction_id:8}]};
  const r=run([hit(1,{chain:1001}),hit(2,{chain:0}),hit(3,{chain:null}),hit(4,{chain:'1001'}),
    hit(5,{chain:1001}),hit(5,{chain:1002})],opts);
  assert.deepEqual(r.rows.map(x=>x.chainStatus),['ambiguous','none','none','unknown','unmatched']);
  assert.equal(r.rows[4].reason,'duplicate-conflict');
  assert.equal(r.counts.pastGoal,0);
});
test('input validation and immutability',()=>{
  assert.throws(()=>run([], {factionId:2}));
  assert.throws(()=>run([], {stopAt:99}));
  assert.throws(()=>run([], {boundarySeconds:61}));
  const input=Object.freeze([Object.freeze(hit(1))]);const output=run(input);
  assert.equal(input[0].classification,undefined);assert.equal(output.counts.war,1);
});
