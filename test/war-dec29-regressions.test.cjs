'use strict';
const {test}=require('node:test'), a=require('node:assert/strict');
const {WarPayoutDomain:D}=require('../lib/war-payout-domain.cjs');
const {WarPayoutCredits:C}=require('../lib/war-payout-credits.cjs');
const {classifyWarHits}=require('../lib/war-report-audit.cjs');
const {WarPayoutAPI}=require('../lib/war-payout-api.cjs');
const scope={warId:7,factionId:10,opponentId:20,start:100,end:200};
const p=(id,f)=>({id,name:'Synthetic '+id,faction:f===null?null:{id:f}});
const hit=(id,extra={})=>({id,started:145,ended:150,attacker:p(1,10),defender:p(2,20),result:'Attacked',chain:0,is_interrupted:false,is_ranked_war:true,respect_gain:4,...extra});
test('Jan 1 chain sentinel duplicates merge, missing or malformed values remain review',()=>{
 for(const [left,right,expected] of [[0,null,'war'],[null,0,'war'],[null,undefined,'review'],[0,undefined,'review'],[0,'0','review'],[1,0,'review'],[1,2,'review']]){
  const v=classifyWarHits([hit(1,{chain:left}),hit(1,{chain:right})],scope);
  a.equal(v.counts.duplicates,1);a.equal(v.rows[0].classification,expected);
 }
});
test('unranked successful attacks in final second do not count as scored hits or losses',()=>{
 const result=D.aggregate([hit(1,{ended:200,started:195,is_ranked_war:false}),hit(2,{ended:200,started:196}),hit(3,{ended:200,started:199,attacker:p(2,20),defender:p(1,10),is_ranked_war:false}),hit(4,{ended:200,started:199,attacker:p(2,20),defender:p(1,10)}),hit(5,{ended:200,started:199,result:'Assist',is_ranked_war:false})],scope);
 a.equal(result.totals.hits,1);a.equal(result.totals.losses,1);a.equal(result.totals.assists,0);a.equal(result.excluded,3);
});
test('numeric negative CSV amounts stay numbers; formula-like strings stay escaped',()=>{
 const result=D.calculate({profit:50,rates:{hits:100}},[{id:1,name:'=EVIL()',hits:1}]);
 const text=D.csv(result,{synthetic:'-DANGEROUS'});
 a.match(text,/leftover,-50(?:\r?\n|$)/);a.match(text,/'=EVIL\(\)/);a.match(text,/'-DANGEROUS/);
});
test('zero-value skipped members become payable on re-lock; manual skips and credited receipts remain protected',async()=>{
 let stored=null;const c=C.createController({store:{async load(){return structuredClone(stored)},async save(v){stored=structuredClone(v)}},now:()=>1000000});await c.init();
 const make=(loss)=>({scope,live:false,mode:'actual',coverage:'unverified',result:D.calculate({profit:500,rates:{hits:100,losses:loss},costs:{xanax:5,prizeEach:3,winners:2}},[{id:1,name:'A',hits:1},{id:2,name:'B',losses:1}])});
 await c.lock(make(0));a.equal(c.snapshot().entries.find(x=>x.id===2).status,'skipped');
 await c.lock(make(20));a.equal(c.snapshot().entries.find(x=>x.id===2).status,'pending');a.equal(c.snapshot().result.costs.expenses,11);
 await c.skip(2);await c.lock(make(25));a.equal(c.snapshot().entries.find(x=>x.id===2).status,'skipped');
});
test('a live war review refreshes the selected scope before scanning',async()=>{
 const calls=[];const api=WarPayoutAPI.createClient({delayMs:0,request:async(path,params)=>{
  calls.push([path,params]);if(path==='/faction/basic')return {basic:{id:10}};
  if(path==='/faction/rankedwars')return {rankedwars:[{id:7,start:100,end:200,factions:[{id:10,name:'A'},{id:20,name:'B'}]}]};
  if(path==='/faction/attacks')return {attacks:params.to===200?[hit(1)]:[],_metadata:{links:{next:null,prev:null}}};
  if(path==='/faction/10/chains')return {chains:[]};
  throw Error('unexpected route '+path);
 }});
 const result=await api.loadWarEvidence({...scope,end:0});
 a.equal(result.live,false);a.equal(result.scope.end,200);a.equal(calls.find(x=>x[0]==='/faction/attacks')[1].to,200);
});
test('expense math, auto-cut and auto-rate agree on a 100-hit loaded draft',()=>{
 const input={profit:2e9,cutMode:'percent',cutValue:20,cacheSales:2e9,costs:{xanax:75000000,prizeEach:25000000,winners:4},rates:{hits:0}};
 const plan=D.solveBudget(input,{hits:100},'rate');a.equal(plan.hitRate,14250000);
 const r=D.calculate(plan.input,[{id:1,hits:100}]);a.equal(r.pool,1425000000);a.equal(r.leftover,0);
 const cut=D.solveBudget({...input,rates:{hits:14000000}},{hits:100},'cut');a.equal(cut.cut,425000000);
});
