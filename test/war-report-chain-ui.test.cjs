'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {createWarReportUI}=require('../lib/war-report-ui.js');

class Element {
  constructor(tag){this.tag=tag;this.children=[];this.attrs={};this.dataset={};this.events={};this.classList={toggle(){}};}
  get firstChild(){return this.children[0];}
  set textContent(value){this.text=String(value);this.children=[];}
  get textContent(){return (this.text||'')+this.children.map(x=>x.textContent).join(' ');}
  append(...nodes){this.children.push(...nodes);}
  replaceChildren(...nodes){this.children=nodes;this.text='';}
  setAttribute(key,value){this.attrs[key]=value;}
  addEventListener(key,fn){this.events[key]=fn;}
  click(){this.events.click?.();}
  focus(){}
  querySelector(){return null;}
}
const find=(root,accept)=>accept(root)?root:root.children.map(x=>find(x,accept)).find(Boolean);
const matches=(root,tag,starts)=>find(root,x=>x.tag===tag&&x.textContent.startsWith(starts));
function setup(data){
  const mount=new Element('div');mount.ownerDocument={createElement:tag=>new Element(tag)};
  const ui=createWarReportUI({mount});ui.render({scope:{warId:7,factionId:10,start:110,end:350},coverage:{status:'partial'},...data});
  matches(mount,'button','Chains').click();
  return mount;
}
const row=(id,chainId,ordinal,ended,classification='outside')=>({
  id,chainId,ordinal,ended,attackerId:1,attackerName:'Mira',defenderId:2,defenderName:'Rill',classification
});
const link=(attackId,chainId,chain,ended,warWindow='in-war')=>({attackId,chainId,chain,ended,warWindow});
const chain=(id,milestones=[])=>({id,start:120,end:300,wholeHits:1000,inWarHits:3,inWarHitsStatus:'partial',reportStatus:'available',milestones});
const card=(dom,id)=>matches(dom,'article','Chain #'+id);
const details=(c,key)=>c.children.find(e=>e.tag==='details'&&e.children[0].textContent.startsWith(key));
function expand(node){node.open=true;node.events.toggle?.();}

test('chain bonus shows both identities, respect and time; report-only bonus falls back to player IDs',()=>{
 const bonuses=[
   {ordinal:100,attackerId:1,defenderId:2,respect:40,warWindow:'in-war',ended:200,status:'matched',attackId:9},
   {ordinal:500,attackerId:11,defenderId:12,respect:320,warWindow:'unknown',status:'report-only'},
   {ordinal:1000,attackerId:null,defenderId:null,warWindow:'unknown',status:'ambiguous'}
 ];
 const dom=setup({chains:[chain(24,bonuses)],rows:[row(9,24,100,200)],chainLinks:[link(9,24,100,200)]});
 const bonus=details(card(dom,24),'Bonus hits');
 assert.match(bonus.textContent,/Hit #100 · Mira → Rill.*Matched attack log.*During war.*\+40 respect.*TCT.*Outside hit/);
 assert.match(bonus.textContent,/Hit #500 · Player #11 → Player #12.*Official bonus report; matching attack unavailable.*War timing unverified.*\+320 respect/);
 assert.match(bonus.textContent,/Hit #1,000 · Member unavailable → Target unavailable.*Conflicting evidence/);
});
test('per-chain outside evidence requires a unique in-war link with matching non-review audit record',()=>{
 const dom=setup({chains:[chain(24),chain(25),chain(26)],rows:[
   row(9,24,100,200),row(10,24,101,201,'review'),row(11,24,102,202),row(12,24,103,203),
   row(13,25,104,204),row(14,25,105,205),row(14,25,105,205),row(15,24,106,206)
 ],chainLinks:[
   link(9,24,100,200),link(10,24,101,201),link(11,24,102,202,'boundary-review'),
   link(12,24,103,203),link(12,25,103,203),link(13,25,104,204),link(14,25,105,205),
   link(15,24,106,207)
 ]});
 const head=details(card(dom,24),'Outside hits'), head2=details(card(dom,25),'Outside hits'), tail=details(card(dom,26),'Outside hits');
 assert.equal(head.children[0].textContent,'Outside hits during war · 1 confirmed');
 for(const x of [head,head2])expand(x);
 assert.match(head.textContent,/Hit #100 · Mira → Rill.*Attack #9/);
 assert.doesNotMatch(head.textContent,/Attack #1[0-9]/);
 assert.match(head2.textContent,/Attack #13/);
 assert.doesNotMatch(head2.textContent,/Attack #14/);
 assert.match(tail.textContent,/No confirmed outside hits.*Coverage is incomplete/);
});
test('missing evidence is not zero, reconciled evidence can show zero, and long lists expand in bounded batches',()=>{
 const unavailable=setup({chains:[chain(23)]});
 assert.match(details(card(unavailable,23),'Outside hits').textContent,/attribution is unavailable/);
 const exact=setup({chains:[{...chain(24),inWarHits:1,inWarHitsStatus:'complete'}],rows:[row(16,24,100,220,'war')],chainLinks:[link(16,24,100,220)]});
 assert.match(details(card(exact,24),'Outside hits').textContent,/No outside hits in the reconciled in-war chain/);
 const accepted=Array.from({length:16},(_,i)=>row(i+1,24,i+1,200+i));
 const many=setup({chains:[chain(24)],rows:accepted,chainLinks:accepted.map(r=>link(r.id,24,r.ordinal,r.ended))});
 const hits=details(card(many,24),'Outside hits');
 expand(hits);
 assert.match(hits.textContent,/Show 4 more outside hits/);
 assert.doesNotMatch(hits.textContent,/Attack #16/);
 matches(hits,'button','Show 4').click();
 assert.match(hits.textContent,/Attack #16/);
 assert.equal(hits.children.at(-1).hidden,true);
});

test('top-level Overview controls route to the correct evidence tab and filter',()=>{
 const mount=new Element('div');mount.ownerDocument={createElement:tag=>new Element(tag)};
 const calls=[],ui=createWarReportUI({mount,externalNavigate:(page,filter)=>{
   calls.push([page,filter]);ui.showPage(page,filter);
 }});
 const sample={scope:{warId:7,factionId:10,start:110,end:350},viewScope:{id:7,start:110,end:350,opponent:'Northstar'},
  chains:[chain(24)],rows:[row(9,24,100,200)],chainLinks:[link(9,24,100,200)],coverage:{status:'partial'}};
 ui.render(sample);
 assert.match(mount.textContent,/vs\. Northstar.*Ranked war #7/);
 assert.equal(matches(mount,'button','Overview'),undefined);
 matches(mount,'button','Outside hits').click();
 assert.deepEqual(calls,[['audit','outside']]);
 const pressed=find(mount,x=>x.dataset.twrvFilter==='outside');
 assert.equal(pressed.attrs['aria-pressed'],'true');
 ui.showPage('chains');
 assert.ok(card(mount,24));
 ui.render({...sample,scope:{...sample.scope,warId:8},chains:undefined,rows:undefined,chainLinks:undefined});
 assert.equal(card(mount,24),undefined);
 assert.match(mount.textContent,/Chain data is unavailable/);
});

test('a shared payout count scan disables the separate evidence scan',async()=>{
 const mount=new Element('div');mount.ownerDocument={createElement:tag=>new Element(tag)};
 let scans=0;
 const ui=createWarReportUI({mount,onLoad:()=>{scans++;}});
 ui.render({scope:{warId:7,factionId:10}});
 const button=matches(mount,'button','Load report evidence');
 ui.setBaseScanPending(true);
 assert.equal(button.disabled,true);
 await button.events.click();
 assert.equal(scans,0);
 ui.setBaseScanPending(false);
 assert.equal(button.disabled,false);
 await button.events.click();
 assert.equal(scans,1);
});

test('Overview shows explicit-null target in Outside Hits without hiding omitted affiliation review',()=>{
 const {classifyWarHits}=require('../lib/war-report-audit.cjs');
 const scope={warId:7,factionId:10,opponentId:20,start:110,end:350};
 const source=(id,defender,ordinal)=>({id,started:199,ended:200,attacker:{id:1,name:'Mira',faction:{id:10}},defender,
   result:'Attacked',chain:ordinal,is_ranked_war:false,respect_gain:4});
 const rows=classifyWarHits([
   source(9,{id:2,name:'Rill',faction:{id:30}},100),
   source(10,{id:3,name:'Quinn',faction:null},101),
   source(11,{id:4,name:'Vale'},102),
 ],{...scope,chains:[{id:24,start:120,end:300,length:1000}]}).rows;
 assert.deepEqual(rows.map(row=>[row.classification,row.chainSupport]),[['outside',true],['outside',true],['review',false]]);
 const mount=new Element('div');mount.ownerDocument={createElement:tag=>new Element(tag)};
 const ui=createWarReportUI({mount,externalNavigate:(page,filter)=>ui.showPage(page,filter)});
 ui.render({scope,chains:[chain(24)],rows,coverage:{status:'partial'}});
 assert.match(matches(mount,'button','Outside hits').textContent,/Outside hits 2/);
 matches(mount,'button','Outside hits').click();
 assert.match(mount.textContent,/Rill/);
 assert.match(mount.textContent,/Quinn/);
 assert.doesNotMatch(mount.textContent,/Vale/);
 find(mount,x=>x.dataset.twrvFilter==='review').click();
 assert.match(mount.textContent,/Vale/);
 assert.doesNotMatch(mount.textContent,/Quinn/);
});
