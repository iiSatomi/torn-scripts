'use strict';
// Browser-only, local fixture. Do not select a winner or initiate a credit.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require(process.env.TORN_PLAYWRIGHT||'playwright');
const root=path.resolve(__dirname,'../..');
const userscript=fs.readFileSync(path.join(root,'Torn_War_Payout_Calculator.user.js'),'utf8');
const fixture=fs.readFileSync(path.join(root,'qa/dist/fixture.js'),'utf8');
const labels=['old','live','mismatch','outgoing','final'];
const records=labels.map((label,n)=>{
 const counts={hits:2,losses:3,assists:0,stalemates:0,defends:0};
 return {scope:{warId:n+100,factionId:12,opponentId:88,start:1200,end:2300},opponentName:label,
   live:label==='live',rows:[{id:1,name:'Alpha',...counts}],totals:counts,scanned:6,pages:1,excluded:1,caches:[],savedAt:2301000,
   countPolicy:'ranked-v2',countVerification:label==='outgoing'?'mismatch':'matched',
   ...(label==='old'?{}:{lossVerification:label==='mismatch'?'mismatch':'matched'}),
   ...(label==='live'?{pendingLosses:1}:label==='final'?{recoveredLosses:1}:{})};
});
(async()=>{
 const b=await chromium.launch({executablePath:process.env.TORN_BROWSER||undefined,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 try {
  for(const width of [390,1280]){
   const p=await b.newPage({viewport:{width,height:844},isMobile:width<500,hasTouch:width<500});
   p.setDefaultTimeout(5000);
   const errors=[];p.on('pageerror',err=>errors.push(err.message));
   await p.route('**/*',r=>r.fulfill({status:200,contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><body><aside id="sidebar"><a href="/messages.php">Mail</a></aside>'}));
   await p.goto('https://www.torn.com/factions.php?step=your&type=1');
   await p.evaluate(fixture);
   await p.evaluate(entries=>{window.GM_setValue('twpc-war-cache-v1',JSON.stringify({version:1,records:entries}));},records);
   await p.evaluate(userscript);
   await p.getByText('Launch War Report',{exact:true}).click();
   await p.waitForFunction(()=>document.querySelector('#twpc-war option[value="104"]'));
   for(const n of [4,0,1,2,3,4]){
    await p.click('#twpc-tab-calculator');
    await p.selectOption('#twpc-war',String(n+100));
    await p.waitForFunction(id=>document.querySelector('#twpc-coverage').textContent.includes('War #'+id+' '),n+100);
    await p.fill('#twpc-profit','1000');await p.fill('#twpc-rate-hits','100');
    assert.equal(await p.textContent('#twpc-total'),'$200');
    assert.equal(await p.isDisabled('#twpc-csv'),n!==4&&n!==1);
    await p.click('#twpc-tab-raffle');
    await p.waitForFunction(()=>document.querySelector('#twpc-raffle-summary').textContent.includes('3 tickets'));
    assert.equal(await p.isDisabled('#twpc-raffle-draw'),n!==4);
    if(n===1)assert.match(await p.textContent('#twpc-raffle-note'),/possible loss/);
    if(n===0)assert.match(await p.textContent('#twpc-raffle-note'),/older saved counts/i);
    await p.selectOption('#twpc-raffle-preset','hits');
    assert.match(await p.textContent('#twpc-raffle-summary'),/2 tickets/);
    assert.equal(await p.isDisabled('#twpc-raffle-draw'),n!==4);
    await p.selectOption('#twpc-raffle-preset','losses');
   }
   assert.equal(await p.textContent('#fixture-requests'),'');assert.deepEqual(errors,[]);
   console.log(width+'px cached raffle and payout checks passed');await p.close();
  }
 } finally {await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
