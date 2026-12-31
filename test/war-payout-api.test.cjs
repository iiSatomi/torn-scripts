'use strict';
const assert = require('node:assert/strict');
const {WarPayoutAPI} = require('../lib/war-payout-api.cjs');
const war = {warId:7,factionId:10,opponentId:20,opponentName:'Opponent',start:100,end:200};
const actor = (id,factionId) => ({id,name:`Player ${id}`,faction:{id:factionId}});
const attack = (id,ended,from=10,to=20,result='Hospitalized') => ({id,started:ended,ended,attacker:actor(1,from),defender:actor(2,to),result,is_ranked_war:true,respect_gain:3,is_interrupted:false});
const page = (attacks,older=null) => ({attacks,_metadata:{links:{next:null,prev:older}}});
const next = to => `https://api.torn.com/v2/faction/attacks?from=99&to=${to}&sort=DESC&limit=100`;
const tests = [];
const test = (name,run) => tests.push({name,run});
function client(responses, options={}) {
  const calls=[];
  const instance=WarPayoutAPI.createClient({delayMs:0,...options,request:async (path,params,signal) => {
    calls.push({path,params:{...params},signal});
    const value=responses.shift();
    if (value instanceof Error) throw value;
    return typeof value === 'function' ? value(path,params,signal) : value;
  }});
  return {...instance,calls};
}

test('loads older DESC pages through live prev links with lowercase sort and stops without following newer next',async()=>{
  const older=next(170).replace('sort=DESC','sort=desc');
  const c=client([
    {attacks:[attack(1,190,10,99)],_metadata:{links:{next:null,prev:older}}},
    {attacks:[attack(2,160),attack(3,100,20,10)],_metadata:{links:{next:next(200),prev:null}}},
    {rankedwarreport:{factions:[]}}
  ]);
  const result=await c.loadWar(war);
  assert.equal(result.pages,2);
  assert.equal(result.totals.hits,1);
  assert.equal(result.totals.losses,1);
  assert.equal(result.scanned,3);
  assert.equal(c.calls[1].params.to,170);
  assert.equal(c.calls.length,3,'two attack pages and one optional report only');
});
test('lists own faction wars using v2 nested factions, including live wars', async () => {
  const c=client([{basic:{id:10}},{rankedwars:[{id:7,start:100,end:200,factions:[{id:20,name:'Enemy'},{id:10,name:'Ours'}]},
    {id:8,start:300,end:0,factions:[{id:10,name:'Ours'},{id:30,name:'Live enemy'}]}]}]);
  const result=await c.listWars();
  assert.equal(result.factionId,10);
  assert.deepEqual(result.wars,[{...war,opponentName:'Enemy'},{warId:8,factionId:10,opponentId:30,opponentName:'Live enemy',start:300,end:0}]);
  assert.deepEqual(c.calls.map(x=>x.path),['/faction/basic','/faction/rankedwars']);
  assert.equal(c.calls[1].params.limit,100);
});
test('aggregates paginated API attacks, dedupes boundary IDs, and never pays outsiders', async () => {
  const a=attack(1,190), b=attack(2,180,20,10), outsider=attack(3,170,10,99);
  const c=client([page([a,b],next(180)),page([b,outsider,attack(4,100)]),
    {rankedwarreport:{factions:[{id:10,rewards:{items:[{id:5,name:'Small cache',quantity:2}]}},{id:20,rewards:{items:[{id:6,name:'Enemy cache',quantity:8}]}}]}}]);
  const progress=[];
  const result=await c.loadWar(war,undefined,x=>progress.push(x));
  assert.deepEqual(result.totals,{hits:2,losses:1,assists:0,stalemates:0,defends:0});
  assert.equal(result.excluded,1);
  assert.equal(result.pages,2);
  assert.equal(result.coverage,'Available attack-log draft — completeness unverified');
  assert.equal(result.coverageStatus,'unverified');
  assert.equal(result.live,false);
  assert.deepEqual(result.scope,{warId:7,factionId:10,opponentId:20,start:100,end:200});
  assert.deepEqual(result.caches,[{id:5,name:'Small cache',quantity:2,price:0}]);
  assert.deepEqual(progress,[{pages:1},{pages:2}]);
  assert.deepEqual(c.calls[0].params,{from:99,to:200,sort:'DESC',limit:100});
  assert.equal(c.calls[1].params.to,180);
  assert.equal(c.calls[2].path,'/faction/7/rankedwarreport');
  assert.ok(!('attacks' in result));
  assert.ok(!JSON.stringify(result).includes('_metadata'));
});
test('live wars freeze their fetch end and remain provisional without report request', async () => {
  const now=Math.floor(Date.now()/1000);
  const c=client([page([attack(1,now)])]);
  const result=await c.loadWar({...war,end:0});
  assert.equal(result.live,true);
  assert.equal(result.coverage,'Available attack-log draft — completeness unverified; provisional counts so far');
  assert.equal(result.coverageStatus,'unverified');
  assert.ok(result.scope.end >= now && result.scope.end <= Math.floor(Date.now()/1000));
  assert.equal(c.calls.length,1);
});
test('missing or malformed primary response never becomes a zero-count completed report', async () => {
  for (const invalid of [{},{attacks:[]},page(null),{attacks:[],_metadata:{links:{next:7}}}, {error:{error:'sensitive raw message'}}]) {
    const c=client([invalid]);
    await assert.rejects(c.loadWar(war),e=> !e.message.includes('sensitive') && /response|data|page/i.test(e.message));
  }
  for (const invalid of [{}, {basic:{id:0}}]) await assert.rejects(client([invalid]).listWars());
  await assert.rejects(client([{basic:{id:10}},{}]).listWars());
});
test('empty retained history blocks a report but real nonqualifying logs permit a zero-count draft', async () => {
  const c=client([page([])]);
  await assert.rejects(c.loadWar(war),error=>error.message ===
    'No attack logs are available for this war. Use expected counts for a planning estimate.');
  assert.equal(c.calls.length,1);
  const d=client([page([attack(1,150,10,99),attack(2,140,10,20,'Lost')]),{}]);
  const result=await d.loadWar(war);
  assert.equal(result.totals.hits,0);
  assert.equal(result.excluded,2);
  assert.equal(result.coverageStatus,'unverified');
});
test('malformed attack actors and outcomes fail instead of silently excluding missing data', async () => {
  for (const change of [{attacker:undefined},{defender:null},{result:undefined},{attacker:{id:0,faction:{id:10}}},
    {defender:{id:2,faction:{id:'20'}}}]) {
    await assert.rejects(client([page([{...attack(1,150),...change}])]).loadWar(war),/response data/i);
  }
  const hidden={...attack(1,150,20,10),attacker:null};
  const result=await client([page([hidden]),{}]).loadWar(war);
  assert.equal(result.totals.losses,1);
});
test('pagination refuses off-origin, credentials, changed lower bound, filters and duplicate parameters', async () => {
  const invalid=[next(180).replace('api.torn.com','evil.example'),next(180).replace('https:','http:'),
    next(180).replace('api.torn.com','user:password@api.torn.com'),next(180).replace('/attacks','/basic'),
    next(180).replace('from=99','from=100'),next(180).replace('sort=DESC','sort=ASC'),
    next(180).replace('limit=100','limit=500'),next(180)+'&filters=ranked',next(180)+'&to=170',next(180)+'#fragment'];
  for (const link of invalid) {
    const c=client([page([attack(1,190)],link)]);
    await assert.rejects(c.loadWar(war),/pagination/i);
    assert.equal(c.calls.length,1);
  }
});
test('metadata credentials and decorative parameters cannot alter private transport', async () => {
  const c=client([page([attack(1,190)],next(180)+'&key=fixture-secret&comment=private&timestamp=123'),page([attack(2,170)]),{}]);
  await c.loadWar(war);
  assert.deepEqual(c.calls[1].params,{from:99,to:180,sort:'DESC',limit:100});
});
test('stalled cursors, repeated pages and cursor ranges fail instead of returning partial totals', async () => {
  for (const link of [next(200),next(201),next(98)]) {
    const c=client([page([attack(1,190)],link)]);
    await assert.rejects(c.loadWar(war),/pagination/i);
    assert.equal(c.calls.length,1);
  }
  for (const second of [page([attack(1,190)],next(170)),page([attack(2,170)],next(180))]) {
    const c=client([page([attack(1,190)],next(180)),second]);
    await assert.rejects(c.loadWar(war),/pagination/i);
    assert.equal(c.calls.length,2);
  }
});
test('cap stops before requesting another page, including the hard 250-page ceiling', async () => {
  const c=client([page([attack(1,190)],next(180))],{maxPages:1});
  await assert.rejects(c.loadWar(war),/page limit/i);
  assert.equal(c.calls.length,1);
  assert.throws(()=>WarPayoutAPI.createClient({request:async()=>{},maxPages:251}),/page/i);
});
test('hard 250-page ceiling stops after exactly 250 bounded requests', async () => {
  const responses=Array.from({length:250},(_,i)=>page([attack(i+1,1000-i)],next(999-i)));
  const c=client(responses);
  await assert.rejects(c.loadWar({...war,end:1000}),/page limit/i);
  assert.equal(c.calls.length,250);
  assert.ok(c.calls.every(call=>call.params.limit===100));
});
test('a terminal duplicate-only page also fails instead of silently accepting stale data', async () => {
  const c=client([page([attack(1,190)],next(180)),page([attack(1,190)])]);
  await assert.rejects(c.loadWar(war),/pagination/i);
});
test('abort before load or while awaiting a response prevents any subsequent request', async () => {
  const pre=new AbortController();pre.abort();
  const c=client([]);
  await assert.rejects(c.loadWar(war,pre.signal),e=>e.name==='AbortError');
  assert.equal(c.calls.length,0);
  const during=new AbortController();
  const d=client([()=>{during.abort();return page([attack(1,190)],next(180));}]);
  await assert.rejects(d.loadWar(war,during.signal),e=>e.name==='AbortError');
  assert.equal(d.calls.length,1);
});
test('cancellation clears pacing waits without sending the next request', async () => {
  const controller=new AbortController();
  const c=client([page([attack(1,190)],next(180))],{delayMs:1000});
  const promise=c.loadWar(war,controller.signal,()=>controller.abort());
  await assert.rejects(promise,e=>e.name==='AbortError');
  assert.equal(c.calls.length,1);
  const second=new AbortController();
  const d=client([page([attack(1,190)],next(180))],{delayMs:1000});
  const pending=d.loadWar(war,second.signal);
  await new Promise(resolve=>setTimeout(resolve,15));
  second.abort();
  await assert.rejects(pending,e=>e.name==='AbortError');
  assert.equal(d.calls.length,1);
});
test('transport failures are sanitized; optional cache failure does not lose aggregated counts', async () => {
  const secret='fixture-sensitive-key';
  const c=client([new Error(`https://api.torn.com/v2/faction/attacks?key=${secret} raw body`)]);
  await assert.rejects(c.loadWar(war),e=>!e.message.includes(secret)&&!e.message.includes('https:'));
  const d=client([page([attack(1,190)]),new Error(secret)]);
  const result=await d.loadWar(war);
  assert.equal(result.totals.hits,1);
  assert.deepEqual(result.caches,[]);
  const controller=new AbortController();
  const e=client([page([attack(1,150)]),()=>{controller.abort();throw new Error(secret);}]);
  await assert.rejects(e.loadWar(war,controller.signal),error=>error.name==='AbortError');
});
test('preserves sanitized calculator key/permission guidance but never arbitrary transport messages',async()=>{
  const c=client([WarPayoutAPI.requestError('Configure a Torn key in Hub API Keys or API connection.')]);
  await assert.rejects(c.listWars(),error=>error.message==='Configure a Torn key in Hub API Keys or API connection.');
  const d=client([WarPayoutAPI.requestError('This key needs faction attack access and faction API permission.')]);
  await assert.rejects(d.listWars(),error=>error.message.includes('faction attack access'));
});
// Synthetic two-sided report fixtures use independent player and war IDs.
{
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

  test('a verified ordinary finish takes priority over an extra possible loss with equal respect',async()=>{
    const uncertain=hit(2,r,a,{result:'Special'});
    const delayed=hit(3,r,b,{started:1998,ended:2003});
    const f=client({base:[hit(1),uncertain],closing:[delayed]});
    const s=await f.load();
    assert.equal(C.verified(s),true);
    assert.deepEqual(R.pool(s.rows).entries.map(m=>[m.id,m.tickets]),[[b.id,1]]);
    assert.equal(s.totals.hits,1);
  });

  test('non-scoring and unrelated results cannot fill a matching enemy score gap',async()=>{
    const invalid=[hit(2,r,b,{result:'Arrested',is_interrupted:true}),
      hit(3,r,b,{result:'Special',is_ranked_war:false}),hit(4,r,b,{result:'Arrested',respect_gain:0}),
      hit(5,other,b,{result:'Special'}),hit(6,a,r,{result:'Lost'}),hit(7,r,b,{result:'Looted'})];
    const s=await client({base:[hit(1),...invalid]}).load();
    assert.equal(s.totals.hits,1);
    assert.equal(s.totals.losses,0);
    assert.equal(s.recoveredLosses,0);
    assert.equal(s.lossVerification,'mismatch');
    rejectsDraw(s);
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
}

(async()=>{
  for (const {name,run} of tests) { await run(); console.log(`PASS ${name}`); }
  console.log(`War payout API: ${tests.length} tests passed.`);
})().catch(error=>{ console.error(error);process.exitCode=1; });
