'use strict';
// Fully synthetic. No real API, private identifiers, payments, storage or draws.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {WarPayoutAPI}=require('../lib/war-payout-api.cjs');
const {WarPayoutDomain:D}=require('../lib/war-payout-domain.cjs');
const {WarPayoutCache:C}=require('../lib/war-payout-cache.cjs');
const {WarPayoutRaffle:R}=require('../lib/war-payout-raffle.cjs');

const war={warId:7,factionId:11,opponentId:22,start:1000,end:2000};
const actor=(id,faction)=>({id,name:'Actor'+id,faction:{id:faction}});
const a=actor(1,11),b=actor(2,11),r=actor(3,22),other=actor(4,33);
const hit=(id,attacker=a,defender=r,extra={})=>({
  id,started:1000+id,ended:1010+id,attacker,defender,result:'Attacked',
  is_ranked_war:true,is_interrupted:false,respect_gain:1.25,...extra
});
const page=(attacks,prev=null)=>({attacks,_metadata:{links:{prev,next:null}}});
const cursor=to=>'https://api.torn.com/v2/faction/attacks?from=999&to='+to+'&sort=DESC&limit=100';
function report(hits=1,score=1.25,losses=1,conceded=1.25){
  return {id:7,start:1000,end:2000,winner:11,forfeit:false,template:{mode:null,rules:[]},
    factions:[
      {id:11,name:'Home',attacks:hits,score:Math.floor(score),members:[{id:a.id,attacks:hits,score},{id:b.id,attacks:0,score:0}]},
      {id:22,name:'Visitors',attacks:losses,score:Math.floor(conceded),members:[{id:r.id,attacks:losses,score:conceded}]}
    ]};
}
function client({base=[hit(1),hit(2,r,b)],final=report(),closing=[],second,read,maxPages}={}){
  const calls=[];
  const api=WarPayoutAPI.createClient({delayMs:0,maxPages,request:async(path,p)=>{
    calls.push({path,...p});
    if(path==='/faction/basic')return {basic:{id:11}};
    if(path==='/faction/11/chains')return {chains:[]};
    if(path==='/faction/7/rankedwarreport')return {rankedwarreport:final};
    if(path!=='/faction/attacks')throw Error('Unsupported mock request');
    if(read)return read(p);
    if(p.filters==='incoming')return page(second??base.filter(x=>x.defender.faction.id===11));
    if(p.from>=war.end-5)return page(closing);
    return page(base);
  }});
  return {api,calls,load:(selected=war)=>api.loadWar(selected)};
}
function rejectsDraw(s){
  assert.equal(C.verified(s),false);
  let sampled=false;
  assert.throws(()=>R.draw(s,{weights:{losses:1}},{getRandomValues(){sampled=true;}}),/completed|verify|refresh/i);
  assert.equal(sampled,false);
}

test('live ranked hits and hidden incoming losses count once, unusual finishes stay pending',async()=>{
  const base=[hit(1),hit(2,null,b),hit(2,null,b),hit(3,r,a,{result:'Special'}),
    hit(4,null,a,{result:'Arrested'}),hit(5,a,r,{result:'Lost'}),hit(6,r,a,{result:'Lost'}),
    hit(7,a,r,{result:'Assist'}),hit(8,a,r,{result:'Stalemate'})];
  for(const [from,to] of [[a,r],[r,a],[null,a]]){
    for(const changes of [{started:999},{is_interrupted:true},{is_ranked_war:false},{respect_gain:0}])
      base.push(hit(base.length+1,from,to,changes));
  }
  base.push(hit(30,other,a),hit(31,a,other),hit(32,null,other));
  const f=client({base});
  const s=await f.load({...war,end:0});
  assert.equal(s.live,true);
  assert.equal(f.calls.length,1);
  assert.equal(f.calls[0].to,s.scope.end);
  assert.deepEqual(s.totals,{hits:1,losses:1,defends:1,assists:1,stalemates:1});
  assert.deepEqual(s.rows.map(m=>[m.id,m.hits,m.losses]),[[1,1,0],[2,0,1]]);
  assert.equal(s.pendingLosses,2);
  assert.equal(s.recoveredLosses,0);
  assert.match(C.verificationNote(s),/live/i);
  rejectsDraw(s);
});

test('ambiguous or absent evidence cannot supply fresh ranked rows',async()=>{
  for(const change of [{started:undefined},{ended:undefined},{started:1012},{is_interrupted:null},
    {is_ranked_war:1},{respect_gain:undefined},{defender:null},{attacker:undefined}]){
    await assert.rejects(client({base:[hit(1,a,r,change)]}).load(),/invalid/i);
  }
  for(const final of [null,{...report(),id:8},{...report(),start:998}]){
    const s=await client({final}).load();
    assert.equal(s.countVerification,'unavailable');
    rejectsDraw(s);
  }
  const final=report();
  delete final.factions[1].members;
  const s=await client({final}).load();
  assert.equal(s.countVerification,'matched');
  assert.equal(s.lossVerification,'unavailable');
  rejectsDraw(s);
});

test('a live selection is rechecked before loading final evidence from the correct faction',async()=>{
  const calls=[];
  const api=WarPayoutAPI.createClient({delayMs:0,request:async(path,p)=>{
    calls.push(path);
    if(path==='/faction/basic')return {basic:{id:11}};
    if(path==='/faction/rankedwars')return {rankedwars:[report()]};
    if(path==='/faction/7/rankedwarreport')return {rankedwarreport:report()};
    if(path==='/faction/11/chains')return {chains:[]};
    if(path==='/faction/attacks')return page(p.to===2000?[hit(1),hit(2,null,b,{result:'Special'})]:[]);
    throw Error('Unexpected path');
  }});
  const ev=await api.loadWarEvidence({...war,end:0});
  assert.deepEqual(calls.slice(0,2),['/faction/basic','/faction/rankedwars']);
  assert.equal(ev.live,false);
  assert.equal(ev.scope.end,war.end);
  assert.equal(ev.lossVerification,'matched');
  assert.equal(ev.recoveredLosses,1);
  assert.equal(D.aggregate(ev.attacks,ev.scope).totals.losses,1);
  assert.equal(D.aggregate(JSON.parse(JSON.stringify(ev.attacks)),ev.scope).totals.losses,0,
    'Serialized fields cannot stand in for final-report proof');
});

test('a single repeated edge second is harmless, conflicting duplicates across reads fail closed',async()=>{
  const loss=hit(1,r,b),win=hit(2);
  const read=repeat=>p=>p.to===war.end?page([win,loss],cursor(loss.ended)):page([repeat]);
  const s=await client({read:read(loss)}).load();
  assert.equal(C.verified(s),true);
  assert.equal(s.scanned,2);
  for(const changes of [{defender:a},{respect_gain:1.26},{result:'Lost'},{attacker:null}]){
    await assert.rejects(client({read:read({...loss,...changes})}).load(),/conflicting/i);
  }
  const final=report(1,1.25,2,2.5);
  await assert.rejects(client({base:[win,loss],final,second:[{...loss,defender:a},hit(3,r,b)]}).load(),/conflicting/i);
});

test('empty continuation retries the same interval once, with a hard page limit',async()=>{
  const read=p=>p.limit===100?page([],cursor(1700)):page([hit(1),hit(2,r,b)]);
  const f=client({read});
  assert.equal(C.verified(await f.load()),true);
  assert.deepEqual(f.calls.slice(0,2).map(x=>[x.from,x.to,x.limit]),[[999,2000,100],[999,2000,97]]);
  await assert.rejects(client({read,maxPages:1}).load(),/limit/i);
  await assert.rejects(client({read:()=>page([],cursor(1700))}).load(),/stalled/i);
});

test('ordinary and unusual incoming finishes require a complete exact rival score, never a convenient subset',async()=>{
  const special=hit(3,r,a,{result:'Special',respect_gain:0.55});
  const arrest=hit(4,null,b,{result:'Arrested',respect_gain:0.2});
  const base=[hit(1),hit(2,null,b),special,arrest];
  const s=await client({base,final:report(1,1.25,3,2)}).load();
  assert.equal(C.verified(s),true);
  assert.equal(s.recoveredLosses,2);
  assert.deepEqual(R.pool(s.rows).entries.map(m=>[m.id,m.tickets]),[[1,1],[2,2]]);
  assert.equal(D.calculate({profit:100,rates:{hits:7}},s.rows).total,7);
  for(const final of [report(1,1.25,2,1.8),report(1,1.25,3,2.01)]){
    const partial=await client({base,final}).load();
    assert.equal(partial.totals.losses,1);
    assert.equal(partial.recoveredLosses,0);
    assert.equal(partial.lossVerification,'mismatch');
    rejectsDraw(partial);
  }
  const wrongScore=await client({final:report(1,1.25,1,1.26)}).load();
  assert.equal(wrongScore.lossVerification,'mismatch');
  rejectsDraw(wrongScore);
});

test('a late hit and a delayed loss need separate evidence and cannot duplicate a closing-second row',async()=>{
  const final=report(2,2.5,2,2.5);
  const close=hit(2,null,b,{started:1999,ended:2000});
  const lateHit=hit(3,a,r,{started:2000,ended:2005});
  const tooLate=hit(4,a,r,{started:2001,ended:2002});
  const lateLoss=hit(5,r,a,{started:1999,ended:2180});
  const f=client({base:[close,hit(1)],final,closing:[close,lateHit,tooLate],second:[lateLoss,close]});
  const s=await f.load();
  assert.equal(C.verified(s),true);
  assert.equal(s.boundaryCount,1);
  assert.equal(s.recoveredLosses,1);
  assert.equal(s.scanned,4);
  assert.deepEqual(s.rows.map(m=>[m.id,m.hits,m.losses]),[[1,2,1],[2,0,1]]);
  assert.equal(f.calls.at(-1).filters,'incoming');
  assert.equal(f.calls.at(-1).to,2180);
  for(const second of [[lateLoss],[close,{...lateLoss,started:2001}],[close,{...lateLoss,respect_gain:1.24}]]){
    const bad=await client({base:[close,hit(1)],final,closing:[lateHit],second}).load();
    assert.equal(bad.totals.losses,1);
    rejectsDraw(bad);
  }
});

test('equal hit totals cannot override a wrong member, fractional score or ambiguous extra closing hits',async()=>{
  const late=hit(3,a,r,{started:1999,ended:2002});
  for(const closing of [[{...late,attacker:b}],[{...late,respect_gain:1.24}],[late,{...late,id:4}]]){
    const s=await client({final:report(2,2.5),closing}).load();
    assert.equal(s.countVerification,'mismatch');
    assert.equal(s.boundaryCount,0);
    assert.equal(s.totals.hits,1);
    rejectsDraw(s);
  }
  const s=await client({final:report(1,1.24)}).load();
  assert.equal(s.countVerification,'mismatch');
  rejectsDraw(s);
});

test('stale one-sided proof and a nonzero pending count never enable a draw',async()=>{
  const s=await client().load();
  assert.equal(C.verified(s),true);
  for(const patch of [{lossVerification:undefined},{pendingLosses:1},{countPolicy:'old'},{live:true}])
    rejectsDraw({...s,...patch});
});
