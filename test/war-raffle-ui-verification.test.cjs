'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {WarPayoutCache}=require('../lib/war-payout-cache.cjs');
const {WarPayoutRaffle}=require('../lib/war-payout-raffle.cjs');
const source=fs.readFileSync(path.join(__dirname,'../lib/war-payout-raffle-ui.js'),'utf8');
const final={
  scope:{warId:51,start:100,end:500,factionId:12,opponentId:88},live:false,
  countPolicy:'ranked-v2',countVerification:'matched',lossVerification:'matched',recoveredLosses:1,
  rows:[{id:1,name:'Test',hits:2,losses:3,assists:0,stalemates:0,defends:0}]
};
function fixture(){
 const elements=new Map(),calls=[];
 class Element{
  constructor(){this.value='0';this.children=[];this.handlers={};}
  set value(v){this._value=String(v);}get value(){return this._value;}
  append(...items){this.children.push(...items);}
  replaceChildren(...items){this.children=items;}
  querySelector(id){if(!elements.has(id))elements.set(id,new Element());return elements.get(id);}
  addEventListener(event,fn){this.handlers[event]=fn;}
  setAttribute(){} removeAttribute(){}
 }
 const doc={visibilityState:'visible',defaultView:{Option:Element},createElement:()=>new Element()};
 const context={
  WarPayoutCache,createSavedRaffleAudience:()=>({sync(){},close(){}}),
  WarPayoutRaffle:{...WarPayoutRaffle,
   createArchive:()=>({load:async()=>{},list:()=>[]}),
   draw:s=>{calls.push(s);throw Error('Draw stub');}}
 };
 vm.runInNewContext(source,context);
 let current=final;
 const ui=context.createWarPayoutRaffleUI({doc,env:{crypto:{getRandomValues(){}}},readSnapshot:()=>current,isActive:()=>true});
 const el=id=>ui.panel.querySelector('#twpc-raffle-'+id);
 el('weight-losses').value='1';el('min').value=el('winners').value='1';el('preset').value='losses';
 return {ui,el,calls,set:s=>{current=s;},click:()=>el('draw').handlers.click({detail:1,isTrusted:true})};
}
test('live, legacy and mismatched snapshots show odds but cannot draw even with a changed selection',async()=>{
 const {ui,el,set,calls,click}=fixture();
 ui.show();await new Promise(r=>setImmediate(r));
 for(const preset of ['losses','hits']){
  el('preset').value=preset;el('preset').handlers.change();
  const tickets=preset==='losses'?3:2;
  for(const change of [{live:true,pendingLosses:1},{lossVerification:undefined},{countPolicy:'legacy'},
   {countVerification:'mismatch'},{lossVerification:'mismatch'},{lossVerification:'unavailable'}]){
   set(final);ui.refresh();assert.equal(el('draw').disabled,false,el('note').textContent);
   set({...final,...change});await click();
   assert.equal(el('draw').disabled,true);
   assert.match(el('summary').textContent,new RegExp(tickets+' tickets'));
   assert.match(el('note').textContent,/refresh/i);
  }
 }
 assert.equal(calls.length,0);
 set(final);ui.refresh();await click();
 assert.deepEqual(calls,[final]);
});
