const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../lib/war-score-cutoff.cjs'),'utf8');
const S=require('../lib/war-score-cutoff.cjs');
const fields=['hits','losses','assists','defends','stalemates'];
const zeros=()=>Object.fromEntries(fields.map(k=>[k,0]));
const scope={warId:1,factionId:2,opponentId:3,start:100,end:700};
const a=(id,memberId,ended,respect_gain,override={})=>({id,started:ended-1,ended,respect_gain,result:'Attacked',is_ranked_war:true,is_interrupted:false,
 attacker:{id:memberId,faction:{id:2}},defender:{id:1000+id,faction:{id:3}},...override});
const wins=['Attacked','Mugged','Hospitalized'];
// Expected strict D semantics plus unchanged non-hit categories.
function aggregate(attacks,s){
 const rows=new Map(),totals=zeros(),seen=new Set();
 for(const x of attacks){
  if(seen.has(x.id))continue;seen.add(x.id);
  if(x.ended<s.start||(x.ended>s.end&&!x.confirmedBoundary)||x.attacker?.faction?.id!==2||x.defender?.faction?.id!==3)continue;
  let k=x.result==='Assist'?'assists':x.result==='Stalemate'?'stalemates':
    wins.includes(x.result)&&x.is_ranked_war===true&&x.is_interrupted!==true&&x.respect_gain>0?'hits':null;
  if(!k)continue;
  let row=rows.get(x.attacker.id)||{id:x.attacker.id,...zeros()};
  row[k]++;totals[k]++;rows.set(row.id,row);
 }
 return {rows:[...rows.values()],totals};
}
const fixture=input=>{
 const attacks=structuredClone(input);
 let snapshot={scope,live:false,scanned:new Set(attacks.map(x=>x.id)).size,...aggregate(attacks,scope)};
 let evidence={scope,live:false,scanned:snapshot.scanned,baseAttackCount:attacks.length,attacks};
 let members=new Map();for(const h of attacks){
  if(!wins.includes(h.result)||h.is_ranked_war!==true||h.is_interrupted===true||h.attacker?.faction?.id!==2||h.defender?.faction?.id!==3||!h.respect_gain||(h.ended>700&&!h.confirmedBoundary))continue;
  const m=members.get(h.attacker.id)||{id:h.attacker.id,cents:0,attacks:0};
  m.attacks++;m.cents+=Math.round(h.respect_gain*100);members.set(m.id,m);
 }
 const report=[...members.values()].map(m=>({id:m.id,attacks:m.attacks,score:m.cents/100}));
 const official={scope,mode:'standard',faction:{id:2,attacks:report.reduce((n,r)=>n+r.attacks,0),score:Math.floor(report.reduce((n,r)=>n+Math.round(r.score*100),0)/100),members:report}};
 return {snapshot,evidence,official,aggregate,target:11250};
};
let n=0;const test=(label,fn)=>{fn();n++;console.log('PASS '+label)};
const call=(arr,target=11250)=>S.apply({...fixture(arr),target});
const first=a(1,12,110,11243.3),cross=a(2,13,120,6.7),late=a(3,12,130,12);
test('exact target, threshold hit paid, later excluded',()=>{let r=call([late,first,cross]);assert.deepEqual([...r.excluded],[3]);assert.equal(r.crossing.attackId,2);assert.equal(r.crossing.scoreAfter,'11250');assert.equal(r.excludedScore,'12');assert.equal(r.byMember.get(12),1);assert.equal(r.rows.find(x=>x.id===12).hits,1)});
test('overshooting threshold hit paid',()=>{let r=call([a(1,11,110,11249),a(2,11,120,11),a(3,12,130,10)]);assert.deepEqual([...r.excluded],[3]);assert.equal(r.crossing.scoreAfter,'11260');assert.equal(r.target,'11250')});
test('exact decimals not binary floats',()=>{let r=call([a(1,11,110,0.1),a(2,12,110,0.2),a(3,11,120,0.7),a(4,11,130,1)],1);assert.equal(r.crossing.scoreAfter,'1');assert.deepEqual([...r.excluded],[4]);});
test('ambiguous simultaneous overshoot pays entire group, tracks review and later-second deduction',()=>{let r=call([a(1,11,110,11245),a(22,12,120,4),a(2,13,120,6),a(4,13,130,10)]);assert.equal(r.crossing.attackId,null);assert.deepEqual(r.ambiguous.map(x=>x.id),[22,2]);assert.deepEqual([...r.excluded],[4]);assert.equal(r.byMember.get(13),1);});
test('same-second exact score pays group without ambiguity',()=>{let r=call([a(1,11,110,11245),a(22,12,120,2),a(2,13,120,3),a(4,13,130,10)]);assert.deepEqual(r.ambiguous,[]);assert.deepEqual([...r.excluded],[4]);});
test('target not reached: no deduction',()=>{let r=call([a(1,11,110,10)]);assert.equal(r.crossing,null);assert.equal(r.excluded.size,0)});
test('outside, same-opponent unranked, assist ignored for score and nonhit categories retained',()=>{let r=call([a(1,11,110,11250),a(2,11,120,7,{is_ranked_war:false}),a(3,13,130,100,{defender:{id:3,faction:{id:4}},is_ranked_war:false}),a(4,12,140,0,{result:'Assist'}),a(5,11,150,8)]);assert.deepEqual([...r.excluded],[5]);assert.equal(r.totals.assists,1);assert.equal(r.rows.find(x=>x.id===12).assists,1)});
test('interrupted outcome not scored, successful later hit excluded',()=>{let r=call([a(1,11,110,11250),a(2,11,120,7,{is_interrupted:true}),a(3,11,130,1)]);assert.deepEqual([...r.excluded],[3]);});
test('official faction mismatch blocks',()=>{let f=fixture([first,cross,late]);f.official.faction.score++;assert.throws(()=>S.apply(f),/official faction/);});
test('official integer within less than one point accepted; exact sum tracked',()=>{let f=fixture([a(1,11,110,10.25)]);f.official.faction.score=10;let r=S.apply(f);assert.equal(r.exactScore,'10.25');assert.equal(r.officialScore,'10');f.official.faction.score=11;assert.equal(S.apply(f).officialScore,'11');f.official.faction.score=12;assert.throws(()=>S.apply(f),/official faction/);});
test('confirmed zero respect not a scoring hit',()=>{let f=fixture([first,cross,late,a(9,14,155,0)]);assert.deepEqual([...S.apply(f).excluded],[3]);});
test('authenticated end+2 well after crossing may be excluded',()=>{let f=fixture([first,cross,late,a(4,12,702,8,{started:699,confirmedBoundary:true})]);f.isConfirmedBoundary=x=>x.confirmedBoundary===true;let r=S.apply(f);assert.deepEqual([...r.excluded],[3,4]);});
test('authenticated end+2 near threshold crossing needs review',()=>{let f=fixture([a(1,11,695,11249),a(2,12,702,8,{started:699,confirmedBoundary:true})]);f.isConfirmedBoundary=x=>x.confirmedBoundary===true;assert.throws(()=>S.apply(f),/boundary hit/);});
test('unverified end+2 marker does not participate',()=>{let f=fixture([first,cross,late,a(4,12,702,8,{started:699,confirmedBoundary:true})]);assert.throws(()=>S.apply(f),/war boundary/);});
test('missing interrupted flag needs review',()=>{let f=fixture([first,cross,late]);delete f.evidence.attacks[2].is_interrupted;assert.throws(()=>S.apply(f),/Interrupted status/);});
test('member score mismatch blocks even with correct faction total',()=>{let f=fixture([first,cross,late]);f.official.faction.members[0].score++;f.official.faction.members[1].score--;assert.throws(()=>S.apply(f),/official member/);});
test('member count mismatch blocks',()=>{let f=fixture([first,cross,late]);f.official.faction.members[0].attacks--;assert.throws(()=>S.apply(f),/official member/);});
test('missing template blocks; unknown special rule blocks',()=>{let f=fixture([first,cross,late]);delete f.official.mode;assert.throws(()=>S.apply(f),/template/);f.official.template={mode:null,rules:['Frying Pans']};assert.throws(()=>S.apply(f),/template/);f.official.template={mode:'Tug of War',rules:['Day War','50% Reduced score requirement']};assert.equal(S.apply(f).excluded.size,1);});
test('snapshot/evidence mismatch blocks',()=>{let f=fixture([first,cross,late]);f.snapshot.scanned++;assert.throws(()=>S.apply(f),/evidence/);});
test('same ID distinct evidence blocks',()=>{let f=fixture([first,cross,late]);f.evidence.attacks.push({...late,respect_gain:7});f.evidence.baseAttackCount++;assert.throws(()=>S.apply(f),/duplicate/);});
test('duplicate identical rows counted once',()=>{let f=fixture([first,cross,late]);f.evidence.attacks.push({...late});f.evidence.baseAttackCount++;assert.equal(S.apply(f).excluded.size,1);});
test('missing rank status blocks',()=>{let f=fixture([first,cross,late]);delete f.evidence.attacks[2].is_ranked_war;assert.throws(()=>S.apply(f),/evidence|unverified ranked/i);});
test('boundary post-end sample never payable',()=>{let f=fixture([first,cross,late]);f.evidence.attacks.push(a(4,12,702,99,{started:699}));assert.deepEqual([...S.apply(f).excluded],[3]);});
test('boundary scoring count discrepancy blocks',()=>{let f=fixture([first,cross,late]);f.evidence.attacks.push(a(4,12,702,99,{started:699}));f.official.faction.score+=99;f.official.faction.attacks++;assert.throws(()=>S.apply(f),/official faction/);});
test('bad target rejects',()=>{let f=fixture([first,cross,late]);for(const v of [0,-1,NaN,11250.1,'11,250'])assert.throws(()=>S.apply({...f,target:v}),/Target score|target score|score target/);});
console.log(n+' score cutoff cases passed');
