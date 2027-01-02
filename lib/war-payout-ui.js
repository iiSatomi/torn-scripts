function installWarPayoutCalculator() {
  const D = WarPayoutDomain;
  const id = 'war-payout-calculator';
  const env = getHubPlatformEnvironment();
  const warCache = WarPayoutCache.createCache({...env,isActive:()=>awake()&&!!shell?.ui.getState().active});
  const privateStore = createHubCredentialStorage(env, 'twpc-private-v1');
  const credentialClient = createHubCredentialClient({storage: privateStore, crypto: globalThis.crypto, scriptId: id});
  const metrics = ['hits', 'losses', 'assists', 'stalemates', 'defends'];
  const labels = {hits:'War hits', losses:'Losses to enemy', assists:'Assists', stalemates:'Stalemates', defends:'Successful defends'};
  let dialog, style, opener, snapshot = null, wars = [], job = null, sharedKey = null, personalKey = '', revision = 0;
  let creditUI=null, raffleUI=null, draftForumClipboard=null, shell=null, selectedTab='calculator',draftHtmlRevision=0,draftPngRevision=0;
  let scoreResult=null,scoreShown=30;
  let reviewUI=null, reportEvidence=null, reportAnalysis=null, reportUsable=false, reportJob=null, reportError='', reportRules={chainGoal:null,stopAt:null};
  let disposed = false, attached = false, pdaActive = true, current = null, estimate = null, generation = 0, draftEdited = false;
  let localKeyRevision = 0;
  let keyPolicyReady=false,hubManaged=false,hubFallback=false;
  let keyPersistence = Promise.resolve();
  let exportUrl = null, exportTimer = null, savedPrefs = null, payoutCsvJob = null, payoutCopyJob = null;
  let cacheReady = null, cacheLoaded = false, cacheIssue = '', reportSource = '';
  const $ = name => dialog?.querySelector('#twpc-' + name);
  const money = value => '$' + Number(value).toLocaleString('en-US');
  const isReportTab = name => ['review','chains','audit'].includes(name);
  const awake = () => !disposed && attached && document.visibilityState !== 'hidden' && pdaActive && (!shell || shell.ui.getState().active);
  const key = () => sharedKey || (keyPolicyReady&&!hubManaged?personalKey:'');
  const number = (name, allowBlank = false) => {
    const raw = $(name)?.value.trim();
    if (allowBlank && !raw) return undefined;
    if (!raw || !Number.isFinite(Number(raw))) throw new Error('Enter a valid number for ' + ($(name)?.labels?.[0]?.textContent || name) + '.');
    return Number(raw);
  };
  const node = (tag, text, className) => { const el=document.createElement(tag);if(text!==undefined)el.textContent=text;if(className)el.className=className;return el; };
  function status(text) { if ($('status')) $('status').textContent = text; }
  function releaseExport() { clearTimeout(exportTimer);exportTimer=null;if(exportUrl)URL.revokeObjectURL(exportUrl);exportUrl=null; }
  function cancel(text = 'Loading cancelled. Load again when ready.') {
    generation++;cancelReview();
    if (job) { job.abort(); job=null; status(text); }
    busy(false);
  }
  function busy(value) {
    if (!dialog) return;
    for (const name of ['list-wars','load','war']) $(name).disabled=value||(name==='load'&&!$('war').value);
    $('cancel-load').hidden=!value;
    reviewUI?.setBaseScanPending(value);
    dialog.setAttribute('aria-busy',String(value));
    creditUI?.refresh();
    raffleUI?.refresh();
  }
  function clearSnapshot(keepRule=false) { if(!keepRule)resetSupplyDraft();resetReview(keepRule);snapshot=null;current=null;reportSource='';updateCoverage();recalculate(); }
  function resetCacheRows() {
    if(!$('cache-rows'))return;
    $('cache-rows').replaceChildren();addCache();
  }
  // Native storage calls can complete out of order. Queue replacements and
  // deletion together so a delayed save cannot resurrect a forgotten key.
  function persistPersonalKey(value) {
    const operation=keyPersistence.then(()=>value===null?privateStore.delete('personal-key'):privateStore.set('personal-key',value));
    keyPersistence=operation.catch(()=>false);
    return operation;
  }
  function resetConnectionData() {
    wars=cacheLoaded?warCache.list():[];renderWars();resetCacheRows();
    for(const field of draftCostFields)if($(field))$(field).value='';
    clearSnapshot();
  }
  const warKey=war=>`${war.factionId}:${war.warId}`;
  const choice=war=>wars.filter(item=>item.warId===war.warId).length>1?warKey(war):String(war.warId);
  function mergeWars(remote,factionId) {
    const combined=new Map((cacheLoaded?warCache.list():[]).filter(war=>!factionId||war.factionId===factionId).map(war=>[warKey(war),war]));
    for(const war of remote)combined.set(warKey(war),war);
    wars=[...combined.values()].sort((a,b)=>b.start-a.start);
  }
  function renderWars(selected) {
    if(!$('war'))return;
    selected=selected||wars.find(war=>choice(war)===$('war').value);
    $('war').replaceChildren(new Option(wars.length?'Select a war':'Sync wars or reopen a saved report',''));
    for(const war of wars){
      let saved=null;try{if(cacheLoaded)saved=warCache.get(war);}catch(_){}
      const state=war.end?saved?' · saved':'':war.start>Math.floor(Date.now()/1000)?' · scheduled':saved?' · live snapshot':' · live';
      const faction=wars.filter(item=>item.warId===war.warId).length>1?` · faction ${war.factionId}`:'';
      $('war').append(new Option(`${war.opponentName} · ${new Date(war.start*1000).toISOString().slice(0,10)}${state}${faction}`,choice(war)));
    }
    if(selected&&wars.some(war=>warKey(war)===warKey(selected)))$('war').value=choice(wars.find(war=>warKey(war)===warKey(selected)));
    if($('cache-delete-war')){
      const previous=$('cache-delete-war').value;
      $('cache-delete-war').replaceChildren(new Option('Select saved war',''));
      for(const war of warCache.list())$('cache-delete-war').append(new Option(`${war.opponentName} · war #${war.warId} · faction ${war.factionId}`,warKey(war)));
      $('cache-delete-war').value=previous;
      $('cache-delete').disabled=!$('cache-delete-war').value;
      $('cache-storage-note').textContent=cacheIssue||`${warCache.list().length} / 50 saved wars. Saves counts and reward quantities; payout receipts are kept separately. Refresh scans again. Live snapshots are provisional.`;
    }
    busy(!!job);
  }
  function hydrateCache() {
    if(!cacheReady)cacheReady=warCache.load().then(()=>{cacheLoaded=true;},error=>{cacheIssue=WarPayoutCache.message(error);});
    return cacheReady;
  }
  function showSavedWars() {
    hydrateCache().then(()=>{if(disposed||!shell?.ui.getState().active||!awake())return;const selected=wars.find(war=>choice(war)===$('war').value);mergeWars(wars);renderWars(selected);});
  }
  async function deleteSavedWar() {
    const selected=warCache.list().find(war=>warKey(war)===$('cache-delete-war').value);if(!selected)return;
    if(!window.confirm(`Delete saved counts for war #${selected.warId} against ${selected.opponentName}? Payout receipts are kept.`))return;
    $('cache-delete').disabled=true;
    try{await warCache.remove(selected.factionId,selected.warId);if(disposed)return;cacheIssue='';renderWars();if(snapshot&&warKey(snapshot.scope)===warKey(selected)){snapshot={...snapshot,savedAt:undefined};reportSource='Unsaved';updateCoverage();}status('Saved war counts deleted. Payout receipts were kept.');}
    catch(error){if(!disposed){cacheIssue=WarPayoutCache.message(error);status(cacheIssue);renderWars();}}
  }
  function connection() {
    if ($('key-state')) $('key-state').textContent=hubManaged?(sharedKey?(hubFallback?'Using global fallback from Hub.':'Using assigned Hub key.'):'Managed by Hub. API paused: configure an approved key in Hub API Keys.'):sharedKey?'Approved Hub Torn key available.':personalKey?'Standalone key configured.':'Configure a key in Hub API Keys or use a standalone key before enrolling.';
    for(const name of ['key','use-key','remember-key'])if($(name))$(name).disabled=hubManaged||!keyPolicyReady||(name==='remember-key'&&!privateStore.eligible);
    if ($('storage-note')) $('storage-note').textContent=privateStore.eligible?'Saved personal keys use this script\u2019s manager/native storage.':'Private persistent key storage is unavailable here. A personal key can be used for this page only.';
  }
  function readRates(skipHitRate=false) { return Object.fromEntries(metrics.map(metric=>[metric,metric==='hits'&&skipHitRate?0:number('rate-'+metric)])); }
  function cacheInput() {
    if ($('cache-source').value==='total') return {cacheTotal:showMoneyInput('cache-total')};
    return {caches:[...$('cache-rows').children].map(row=>{
      const quantity=row.querySelector('[data-cache-qty]').value.trim(),price=row.querySelector('[data-cache-price]').value.trim();
      if(!quantity||!price)throw new Error('Enter a quantity and estimated price for each cache.');
      return {name:row.querySelector('[data-cache-name]').value,quantity:Number(quantity),price:Number(price)};
    })};
  }
  const draftCostFields=['cost-xanax','lottery-each','lottery-winners','cost-other','cost-description','cache-sales-actual','profit','cache-total','opponent-payment','opponent-refunds','other-proceeds'];
  const showMoneyInput=(name,allowBlank=false)=>{
    const value=$(name).value.trim();
    if(!value)return allowBlank?undefined:0;
    if(!/^(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(value))throw new Error('Enter a whole number for '+($(name).labels?.[0]?.firstChild?.textContent||name)+'.');
    const result=Number(value.replaceAll(',',''));
    if(!Number.isSafeInteger(result))throw new Error('Amount exceeds the whole-dollar limit.');
    return result;
  };
  function resetSupplyDraft(){if($('supply-rows'))$('supply-rows').replaceChildren();if($('reimburse-enabled'))$('reimburse-enabled').checked=false;if($('rounding-mode'))$('rounding-mode').value='off';if($('itemize-income'))$('itemize-income').checked=false;}
  function reimburseInput(){
    if(!$('reimburse-enabled').checked)return [];
    const rows=[...$('supply-rows').children];if(!rows.length)return [];
    if(!snapshot)throw new Error('Load the selected war before applying reimbursements.');
    const eligible=new Set(snapshot.rows.filter(r=>r.hits>0).map(r=>r.id));
    const entries=rows.map(row=>{const get=k=>row.querySelector('[data-supply="'+k+'"]').value.trim();const memberId=Number(get('member'));if(!eligible.has(memberId))throw new Error('Choose a player with an eligible ranked hit from the loaded war.');const parse=k=>{const v=get(k);if(!/^(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(v))throw new Error('Enter whole positive quantities and costs for every reimbursement.');return Number(v.replaceAll(',',''));};return {memberId,category:get('category'),quantity:parse('quantity'),unitCost:parse('cost'),reference:get('reference')};});
    return D.supplyReimbursements(entries).items;
  }
  function supplyControls(){
    const enabled=$('reimburse-enabled').checked,rough=$('mode').value==='estimate';$('supply-fields').hidden=!enabled;$('add-supply').disabled=!enabled||!snapshot||rough||!snapshot.rows.some(r=>r.hits>0);$('supply-total').textContent='—';
  }
  function addSupply(){
    if(!snapshot||!$('reimburse-enabled').checked||$('mode').value!=='actual')return;
    const box=$('supply-rows');if(box.children.length>=200){status('Maximum 200 reimbursement lines.');return;}
    const row=node('div',undefined,'twpc-cost-line');
    function selection(key,title,options){const label=node('label',title),select=node('select');select.dataset.supply=key;select.append(new Option('Choose…',''));for(const [value,name] of options)select.append(new Option(name,value));label.append(select);return label;}
    function entry(key,title,type){const label=node('label',title),input=node('input');input.dataset.supply=key;input.type='text';input.inputMode=type==='number'?'numeric':'text';input.maxLength=type==='number'?24:80;if(key==='quantity')input.value='1';label.append(input);return label;}
    row.append(selection('member','Player',snapshot.rows.filter(r=>r.hits>0).slice().sort((a,b)=>a.name.localeCompare(b.name)).map(r=>[String(r.id),r.name+' ['+r.id+']'])),selection('category','Supply',D.reimbursementCategories.map(x=>[x,x])),entry('quantity','Quantity','number'),entry('cost','Paid per unit ($)','number'),entry('reference','Receipt reference (optional)','text'));
    const remove=node('button','Remove reimbursement');remove.type='button';remove.addEventListener('click',()=>{row.remove();recalculate();});row.append(remove);box.append(row);recalculate();
  }
  function costInput(){
    return {xanax:showMoneyInput('cost-xanax'),prizeEach:showMoneyInput('lottery-each'),
      winners:showMoneyInput('lottery-winners'),other:showMoneyInput('cost-other'),description:$('cost-description').value};
  }
  function showFactionBudget(b){
    const costs=b?.costs;
    for(const [field,value] of Object.entries({'xanax-total':costs?.xanax??0,'cut-total':b?.cut,'lottery-total':costs?.lottery??0,
      'other-total':costs?.other??0,'faction-costs-total':b?b.cut+(costs?.expenses??0):undefined}))
      $(field).textContent=b&&value!==undefined?money(value):'—';
    $('cost-issue').textContent=b&&b.pool<0?'Faction costs exceed proceeds by '+money(-b.pool)+'. Add funding before payouts.':'';
    $('open-loss-raffle').disabled=!b||b.pool<0||!snapshot||!(costs?.winners>0);
  }
  function countsInput(rates,filtered) {
    if ($('count-source').value==='loaded') {
      if (!snapshot) throw new Error('Load war data or choose expected counts for a planning estimate.');
      return filtered?.totals??snapshot.totals;
    }
    return Object.fromEntries(metrics.map(metric=>[metric,number('expected-'+metric,metric!=='hits' && rates[metric]===0)]));
  }
  function updateMode() {
    if (!dialog) return;
    const rough=$('mode').value==='estimate';
    $('mode').closest('.twpc-mode-row')?.classList.toggle('twpc-planning',rough);
    const auto=$('budget-auto').value;
    $('cut-mode').disabled=$('cut').disabled=auto==='cut';
    $('rate-hits').disabled=auto==='rate';
    $('count-controls').hidden=!rough&&auto==='off';
    $('auto-result').hidden=auto==='off';
    const pct=$('cut-mode').value==='percent';
    $('cut').step=pct?'0.01':'1';
    $('cut').inputMode=pct?'decimal':'numeric';
    if(shell)$('cut').labels[0].firstChild.textContent=$('cut-mode').value==='percent'?'Cut (%)':'Cut ($)';
    $('actual').hidden=rough; $('estimate').hidden=!rough;
    $('income-fields').hidden=!$('itemize-income').checked;$('profit').disabled=$('itemize-income').checked;supplyControls();
    $('mode-help').textContent=rough?'Estimate only. Switch to Actual proceeds to prepare member credits.':'Enter settled proceeds before costs. Nothing is paid from this tab.';
    $('cache-total-field').hidden=$('cache-source').value!=='total';
    $('cache-items').hidden=$('cache-source').value!=='items';
    $('expected').hidden=$('count-source').value!=='expected';
    $('estimate-manual-controls').hidden=auto!=='off';
    for (const metric of metrics.slice(1)) $('expected-'+metric+'-field').hidden=Number($('rate-'+metric).value)===0;
    recalculate();
  }
  function updateCoverage() {
    if (!dialog) return;
    if($('cache-state')){
      $('cache-state').hidden=!snapshot;
      $('cache-state').textContent=snapshot?`${snapshot.live?'Live snapshot':reportSource}${snapshot.savedAt?' · '+new Date(snapshot.savedAt).toLocaleString():''}`:'';
      $('cache-state').classList.toggle('twpc-live',!!snapshot?.live);
    }
    if (!snapshot) { if($('war-counts'))$('war-counts').textContent='War details';$('coverage').textContent='Load a war to calculate each player\u2019s payout. Planning estimates can use expected counts.'; return; }
    const totals=snapshot.totals;
    if($('war-counts'))$('war-counts').textContent=`${totals.hits} hits · ${totals.losses} losses · ${snapshot.rows.length} ${snapshot.rows.length===1?'player':'players'}`;
    $('coverage').textContent=`War #${snapshot.scope.warId} · ${totals.hits} war hits · ${totals.losses} losses to enemy. ${WarPayoutCache.verificationNote(snapshot)} ${snapshot.scanned} attacks checked across ${snapshot.pages} pages. ${snapshot.excluded} excluded, including ${snapshot.unattributed||0} unattributed and ${snapshot.unknownResults||0} unknown outcomes.`;
  }
  function renderRows(result, rates, filtered, score=null) {
    const columns=['hits','losses',...metrics.slice(2).filter(metric=>rates[metric]>0)];
    const table=$('players'); table.replaceChildren();const receipts=!!result.reimbursements?.length,rounded=!!result.rounding;
    const head=node('thead'), header=node('tr');
    for (const label of ['Player',...columns.map(metric=>metric==='hits'?'Paid ranked hits':labels[metric]),...(score?['Past score not paid']:[]),...(filtered?['Total excluded']:[]),...(receipts||rounded?['War earnings']:[]),...(receipts?['Reimbursements']:[]),'Payout']) {const th=node('th',label);th.scope='col';header.append(th);} head.append(header);table.append(head);
    const body=node('tbody');
    for (const row of result.rows) {
      const tr=node('tr');const name=node('td');name.append(node('strong',row.name),node('small',' ['+row.id+']'));tr.append(name);
      for (const metric of columns) tr.append(node('td',String(row[metric])));
      if(score)tr.append(node('td',String(score.byMember.get(row.id)||0)));
      if(filtered)tr.append(node('td',String(filtered.byMember.get(row.id)||0)));
      if(receipts||rounded)tr.append(node('td',money(row.warPay)));if(receipts)tr.append(node('td',money(row.reimbursement)));tr.append(node('td',money(row.payout),'twpc-pay'));body.append(tr);
    }
    table.append(body);
    $('empty').hidden=result.rows.length>0;
  }

  function combineRules(chain,score){
    if(!chain)return score;if(!score)return chain;
    const excluded=new Set([...chain.excluded,...score.excluded]);
    const byMember=new Map(),seen=new Set();
    for(const a of reportEvidence.attacks.slice(0,reportEvidence.baseAttackCount)){
      if(!excluded.has(a.id)||seen.has(a.id))continue;seen.add(a.id);
      const id=a.attacker?.id;
      if(!Number.isSafeInteger(id))throw new Error('Could not reconcile combined payout exclusions.');
      byMember.set(id,(byMember.get(id)||0)+1);
    }
    if(seen.size!==excluded.size)throw new Error('Could not reconcile combined payout exclusions.');
    const rows=snapshot.rows.map(r=>{const n=byMember.get(r.id)||0;if(n>r.hits)throw new Error('Combined exclusions exceed member hits.');return {...r,hits:r.hits-n};});
    const replay=D.aggregate(reportEvidence.attacks.slice(0,reportEvidence.baseAttackCount).filter(a=>!excluded.has(a.id)),snapshot.scope);
    const actual=new Map(replay.rows.map(r=>[r.id,r]));
    if(replay.totals.hits!==snapshot.totals.hits-excluded.size||rows.some(r=>metrics.some(k=>r[k]!== (actual.get(r.id)?.[k]??0))))throw new Error('Combined exclusions do not match payout counts.');
    return {rows,totals:{...snapshot.totals,hits:snapshot.totals.hits-excluded.size},excluded,byMember};
  }
  function scoreTarget(){
    const raw=$('score-target')?.value.trim();
    if(!raw||!/^\d+$/.test(raw)||!Number.isSafeInteger(Number(raw))||Number(raw)<1)throw new Error('Enter a positive whole-number faction score target.');
    return Number(raw);
  }
  function renderScoreList(){
    const box=$('score-audit-list'),details=$('score-audit-details'),more=$('score-audit-more');
    if(!box||!details||!more)return;
    box.replaceChildren();
    const score=scoreResult;
    details.hidden=!score;
    more.hidden=true;
    if(!score)return;
    const names=new Map(snapshot.rows.map(r=>[r.id,r.name]));
    const fmt=n=>Number(n).toLocaleString('en-US',{maximumFractionDigits:9});
    const stamp=t=>new Date(t*1000).toISOString().slice(0,19).replace('T',' ')+' TCT';
    box.append(node('p','Exact faction score: '+fmt(score.exactScore)+' · Torn report: '+fmt(score.officialScore)));
    if(score.crossing){
      const hit=score.crossing.attackId===null?null:reportEvidence?.attacks.find(a=>a.id===score.crossing.attackId);
      const who=hit?(names.get(hit.attacker?.id)||'Player #'+hit.attacker?.id)+' · Attack #'+hit.id:'Same-second group (order unavailable)';
      box.append(node('p','Goal reached: '+who+' · '+fmt(score.crossing.scoreBefore)+' → '+fmt(score.crossing.scoreAfter)+' · '+stamp(score.crossing.ended)+' · kept payable'));
    }

    for(const [member,count] of [...score.byMember].sort((a,b)=>b[1]-a[1]||a[0]-b[0])){
      box.append(node('p',(names.get(member)||'Player #'+member)+' ['+member+'] · '+count+' excluded hit'+(count===1?'':'s')+' · '+fmt(score.excludedScoreByMember.get(member))+' score'));
    }
    if(!score.excluded.size)box.append(node('p','No confirmed hits after the faction score target.'));
    const events=[...score.excludedHits.map(x=>({...x,label:'Not paid'})),...score.ambiguous.map(x=>({...x,label:'Same-second review; kept payable'}))];
    for(const h of events.slice(0,scoreShown)){
      const line=node('p',(names.get(h.memberId)||'Player #'+h.memberId)+' · '+h.label+' · +'+fmt(h.score)+' score · #'+h.id+' · '+stamp(h.ended));
      box.append(line);
    }
    more.hidden=events.length<=scoreShown;more.textContent='Show '+Math.min(30,Math.max(0,events.length-scoreShown))+' more attacks';
  }
  function scoreRulesActive(){return !!($('score-cutoff')?.checked||$('past-goal')?.checked);}
  function draftPngNote(message){const node=$('png-download-status');if(node)node.textContent=message;}
  function retireDraftPng(){draftPngRevision++;draftPngNote('');}
  function recalculate() {
    retirePayoutCsv();draftHtmlRevision++;retireDraftPng();draftForumClipboard?.invalidate();
    if (!dialog) return;
    refreshSavedPrefsMessage();
    creditUI?.resetReview();
    current=null;estimate=null;scoreResult=null;scoreShown=30;renderScoreList();
    // Reset feedback for the previous calculation before either new preview.
    $('estimate-note').textContent='';$('table-note').textContent='';$('auto-result').textContent='';
    $('past-goal-note').textContent='Off. No chain-based deductions.';
    $('score-cutoff-note').textContent='Off. No faction-score deductions.';
    $('score-target').disabled=!$('score-cutoff').checked;
    $('total-label').textContent='Player payouts';$('balance-label').textContent='Leftover';$('balance').classList.remove('twpc-warning');
    $('rounding-note').textContent='';$('supply-total').textContent='—';
    $('validation').textContent='';$('copy').disabled=true;$('csv').disabled=true;$('sheet').disabled=true;$('sheet-png').disabled=true;$('sheet-forum-png').disabled=true;$('copy-forum-png').disabled=true;$('forum-sheet').disabled=true;$('apply-rate').disabled=true;
    $('est-rate').textContent='—';showFactionBudget(null);
    for (const name of ['summary-profit','summary-cut','pool','total','balance']) $(name).textContent='—';
    $('players').replaceChildren();$('players').hidden=false;$('empty').hidden=false;
    try {
      const auto=$('budget-auto').value;
      const cutMode=auto==='cut'?'amount':$('cut-mode').value,cutValue=auto==='cut'?0:number('cut'),costs=costInput();
      const rough=$('mode').value==='estimate';
      if(!rough&&$('itemize-income').checked&&!$('cache-sales-actual').value.trim())throw new Error('Enter actual cache sales (0 if none) to itemize proceeds.');
      const income=!rough&&$('itemize-income').checked?D.incomeDetails({cacheSales:showMoneyInput('cache-sales-actual'),opponentPayment:showMoneyInput('opponent-payment'),opponentReimbursement:showMoneyInput('opponent-refunds'),otherProceeds:showMoneyInput('other-proceeds')}):undefined;
      const cacheSales=rough?undefined:income?income.cacheSales:showMoneyInput('cache-sales-actual',true);
      const cache=rough?cacheInput():null;
      const gross=rough?D.estimate(cache,{hits:0}).profit:income?income.total:showMoneyInput('profit');
      const reimbursements=reimburseInput(),rounding=$('rounding-mode').value;
      $('supply-total').textContent=money(D.supplyReimbursements(reimbursements).total);
      if(rough&&(reimbursements.length||rounding!=='off'))throw new Error('Switch to Actual proceeds for approved reimbursements or global rounding, or turn them off.');
      showFactionBudget(D.budget({cutMode,cutValue,costs,cacheSales,income},gross,true));
      const rates=auto==='rate'?readRates(true):readRates();
      const planning=(rough||auto!=='off')&&$('count-source').value==='expected';
      let chainFiltered=null,filtered=null,score=null;
      if($('past-goal').checked){
        $('past-goal-note').textContent='Enabled. A verified scan and a chain goal are required for the loaded draft.';
        if (!planning) {
          if(!reportUsable||reportJob||reportError) throw new Error('Load report evidence from Overview before using the chain goal rule.');
          chainFiltered=WarPastGoal.apply({snapshot,evidence:reportEvidence,chainModel:reportAnalysis?.chain,
            audit:reportAnalysis?.audit,goal:reportRules.chainGoal,aggregate:D.aggregate});
          $('past-goal-note').textContent=chainFiltered.excluded.size+' confirmed past-goal war '+(chainFiltered.excluded.size===1?'hit excluded':'hits excluded')+
            ' across '+chainFiltered.byMember.size+(chainFiltered.byMember.size===1?' member.':' members.')+' The goal hit still pays. Uncertain hits are not deducted.';
        } else $('past-goal-note').textContent='Expected counts are for planning. Use loaded counts to apply the rule and produce an exportable draft.';
      }
      if($('score-cutoff').checked){
        $('score-cutoff-note').textContent='Enabled. Load the completed war and its evidence to verify the faction score cutoff.';
        const target=scoreTarget();
        if(!planning){
          if(!reportUsable||reportJob||reportError||snapshot?.countPolicy!=='ranked-v2'||snapshot.countVerification!=='matched'||reportEvidence?.countVerification!=='matched')throw new Error('Score cutoff requires matching official ranked counts. Refresh the finished war, then load report evidence.');
          score=WarScoreCutoff.apply({snapshot,evidence:reportEvidence,target,aggregate:D.aggregate,isConfirmedBoundary:D.isConfirmedBoundary});
          scoreResult=score;renderScoreList();
          const pretty=x=>Number(x).toLocaleString('en-US',{maximumFractionDigits:9});
          $('score-cutoff-note').textContent=score.crossing?
            'Goal '+pretty(score.target)+' reached at '+new Date(score.crossing.ended*1000).toISOString().slice(11,19)+' TCT. Crossing hit pays. '+score.excluded.size+' later '+(score.excluded.size===1?'hit':'hits')+' not paid across '+score.byMember.size+' '+(score.byMember.size===1?'member':'members')+'. '+score.ambiguous.length+' tied '+(score.ambiguous.length===1?'hit':'hits')+' kept payable for review.':
            'Goal '+pretty(score.target)+' not reached (verified score '+pretty(score.exactScore)+'). No hits deducted.';
        }else $('score-cutoff-note').textContent='Expected counts are planning only. Use loaded counts for score deductions.';
      }
      filtered=combineRules(chainFiltered,score);
      if(planning&&(reimbursements.length||rounding!=='off'))throw new Error('Use loaded member counts for reimbursements and global rounding.');
      const memberRows=filtered?.rows??snapshot?.rows??[];
      let effective={profit:gross,cutMode,cutValue,cacheSales,income,costs,rates,reimbursements,rounding},planCounts=null;
      if(auto!=='off'){
        const counts=countsInput(rates,filtered);
        if(planning)planCounts=counts;
        if(!(counts.hits>0))throw new Error('Load a war with eligible hits or enter a positive expected hit count.');
        const solved=D.solveBudget(effective,counts,auto,memberRows);
        if(solved.shortfall){
          const text='Funding shortfall: '+money(solved.shortfall)+'. Lower payouts or costs, or add proceeds.';
          $('auto-result').textContent=text;
          throw new Error(text);
        }
        effective=solved.input;
        const base=cacheSales??gross;
        const share=base>0?' ('+new Intl.NumberFormat('en-US',{style:'percent',maximumFractionDigits:2}).format(solved.cut/base)+' of cache sales)':'';
        $('auto-result').textContent=(auto==='cut'?'Automatic faction cut: '+money(solved.cut)+share:
          'Automatic pay per hit: '+money(solved.hitRate)+' · '+money(solved.remainder)+' left after whole-dollar rounding.')+
          ' Based on '+counts.hits.toLocaleString('en-US')+(planning?' expected':' loaded eligible')+' hits.';
        showFactionBudget(D.budget(effective,gross,true));
      }
      if(rough&&auto==='off'){
        const counts=countsInput(rates,filtered);
        if(planning)planCounts=counts;
        estimate=D.estimate({...cache,cutMode,cutValue,costs,rates},counts);
        $('est-rate').textContent=estimate.rate===null?'—':money(estimate.rate);
        $('estimate-note').textContent=estimate.shortfall>0?`Other payouts exceed the pool by ${money(estimate.shortfall)}.`:estimate.rate===null?'Enter a positive hit count to estimate dollars per hit.':`After reserving ${money(estimate.reserved)} for other payouts. Rounding leaves ${money(estimate.remainder)}. ${planning?'Expected counts are planning assumptions.':snapshot?.live?'Loaded hits are counts so far.':'Uses loaded war counts.'} Use the estimated rate to update the player table.`;
        $('apply-rate').disabled=estimate.rate===null||estimate.shortfall>0;
      }
      const result=D.calculate(effective,memberRows);
      const summary=planCounts?D.calculate(effective,[{...planCounts,id:1,name:'Expected totals'}]):result;
      $('summary-profit').textContent=money(summary.profit);$('summary-cut').textContent=money(summary.cut);$('pool').textContent=money(summary.pool);$('total').textContent=money(summary.total);
      $('total-label').textContent=planning?'Expected player payouts':result.reimbursements?.length?'Player payouts incl. reimbursements':'Player payouts';
      $('balance-label').textContent=summary.leftover<0?'Funding shortfall':'Leftover';$('balance').textContent=money(Math.abs(summary.leftover));$('balance').classList.toggle('twpc-warning',summary.leftover<0);
      if(planning){$('players').hidden=true;$('empty').hidden=true;}
      else renderRows(result,effective.rates,filtered,score);
      $('rounding-note').textContent=result.rounding?'Global rounding adjustment: '+(result.roundingAdjustment<0?'-':'+')+money(Math.abs(result.roundingAdjustment))+'. Supply reimbursements stay exact.':'';
      $('table-note').textContent=planning?'Expected counts are for planning only. Switch to loaded counts to export or prepare credits.':rough?'Draft estimate: unsold caches are not actual proceeds.':auto==='off'?'A shortfall does not change anyone\u2019s fixed rate.':'The calculated amount is used in this draft. Existing locked payouts are unchanged.';
      current={result,context:{reportStatus:snapshot?.live?'Live preview':WarPayoutCache.verified(snapshot)?'Draft with verified hits and losses':'Draft pending verification',warId:snapshot?.scope.warId||'',opponent:snapshot?.opponentName||'',start:snapshot?.scope.start||'',end:snapshot?.scope.end||'',mode:rough?'Cache estimate':'Actual profit',coverage:snapshot?.coverage||'Not loaded',coverageStatus:snapshot?.coverageStatus||'not-loaded',live:!!snapshot?.live,unattributed:snapshot?.unattributed||0,unknownResults:snapshot?.unknownResults||0,...(chainFiltered?{chainGoal:reportRules.chainGoal,excludedPastGoalWarHits:chainFiltered.excluded.size}:{}),...(score?{scoreCutoff:{target:score.target,officialScore:score.officialScore,exactScore:score.exactScore,excluded:score.excluded.size,excludedScore:score.excludedScore,ambiguous:score.ambiguous.length,combinedExcluded:filtered.excluded.size,memberCounts:Object.fromEntries(score.byMember)}}:{}),countVerification:snapshot?.countVerification||'unavailable',lossVerification:snapshot?.lossVerification||'unavailable',recoveredLosses:snapshot?.recoveredLosses||0,pendingLosses:snapshot?.pendingLosses||0,countPolicy:snapshot?.countPolicy||'legacy',cutMode:effective.cutMode,cutValue:effective.cutValue,budgetAuto:auto,countSource:planning?'expected':'loaded',...(rough?cache:{})}};
      const canExport=!planning&&(WarPayoutCache.verified(snapshot)||snapshot?.live&&snapshot.countPolicy==='ranked-v2'&&snapshot.lossVerification==='unavailable');
      if(snapshot&&!planning&&!WarPayoutCache.verified(snapshot))$('table-note').textContent=WarPayoutCache.verificationNote(snapshot);
      $('copy').disabled=!canExport||!!payoutCopyJob;$('csv').disabled=!canExport;$('sheet').disabled=$('sheet-png').disabled=$('sheet-forum-png').disabled=$('copy-forum-png').disabled=$('forum-sheet').disabled=!canExport||!result.rows.length;
    } catch (error) { $('validation').textContent=error.message; }
    const shareNote=$('share-draft-status');
    if(shareNote)shareNote.textContent=$('csv').disabled
      ? ($('validation').textContent||(snapshot&&!WarPayoutCache.verified(snapshot)?WarPayoutCache.verificationNote(snapshot):'Load a war and prepare the payout draft to enable exports.'))
      : (snapshot.live?'Live preview for war #':'Draft for war #')+snapshot.scope.warId+' · '+current.result.rows.length+(current.result.rows.length===1?' member · ':' members · ')+money(current.result.total)+' in payouts.';
    creditUI?.refresh();
    raffleUI?.refresh();
  }
  function addCache(cache = {}) {
    if ($('cache-rows').children.length>=12) {status('Use the estimated total for more than 12 cache types.');return;}
    const row=node('div',undefined,'twpc-cache-row');
    for (const [field,title,value] of [['name','Cache',cache.name||'Cache'],['qty','Quantity',cache.quantity??0],['price','Estimated $ each',cache.price??0]]) {
      const label=node('label',title),input=node('input');input.dataset['cache'+field[0].toUpperCase()+field.slice(1)]='';input.type=field==='name'?'text':'number';input.value=value;
      if(field==='name')input.maxLength=80;else{input.min='0';input.step='1';input.inputMode='numeric';}
      label.append(input);row.append(label);
    }
    const remove=node('button','Remove');remove.type='button';remove.addEventListener('click',()=>{row.remove();recalculate();});row.append(remove);$('cache-rows').append(row);
  }
  function exportText() { if(!current||$('csv').disabled)throw new Error('Load complete available war data before exporting.');return D.csv(current.result,current.context); }
  function syncPayoutCopy(){
    const button=$('copy');if(!button)return;
    if(payoutCopyJob)button.setAttribute('aria-busy','true');else button.removeAttribute('aria-busy');
    button.disabled=!!payoutCopyJob||!current||!snapshot||$('csv').disabled;
  }
  async function copy(event) {
    if(!event.isTrusted||payoutCopyJob||!current||!snapshot||!awake()||selectedTab!=='share'||$('csv').disabled)return;
    const view={draft:current,war:snapshot,dialog,selection:$('war').value,retired:false};
    const owns=()=>payoutCopyJob===view&&!view.retired&&dialog===view.dialog&&awake()&&selectedTab==='share'&&current===view.draft&&snapshot===view.war&&$('war')?.value===view.selection&&!$('csv').disabled;
    const tell=text=>{if(owns())$('copy-draft-status').textContent=text;};
    const fail=()=>tell('Could not copy. Use Export draft CSV instead.');
    payoutCopyJob=view;syncPayoutCopy();tell('Copying draft...');
    try {
      const text=exportText(),manager=env.GM_info?.scriptHandler||env.GM?.info?.scriptHandler;
      const pda=!!(env.flutter_inappwebview||window.flutter_inappwebview||env.__PDA_platformReadyPromise||env.PDA_storage||env.PDA_getTabState||env.PDA_httpGet||env.__tornpda)||manager==='Torn PDA';
      const clipboard=window.navigator.clipboard,observable=typeof clipboard?.writeText==='function';
      let receipt;
      // Torn PDA's legacy GM wrapper may discard the clipboard promise.
      if(pda&&observable)receipt=clipboard.writeText(text);
      else if(pda){fail();return;}
      else if(typeof env.GM?.setClipboard==='function')receipt=env.GM.setClipboard(text);
      else if(typeof env.GM_setClipboard==='function')receipt=env.GM_setClipboard(text);
      else if(typeof GM_setClipboard==='function')receipt=GM_setClipboard(text);
      else if(observable)receipt=clipboard.writeText(text);
      else {fail();return;}
      if(typeof receipt?.then!=='function'){tell('Could not confirm the clipboard write. Try pasting, or export CSV.');return;}
      const reply=await receipt;if(reply===false||reply?.status==='error'){fail();return;}
      tell('Payout draft copied.');
    }catch(_){fail();}
    finally{if(payoutCopyJob===view){payoutCopyJob=null;syncPayoutCopy();}}
  }
  function payoutCsvStatus(text){
    const feedback=$('csv-status');if(feedback)feedback.textContent=text;
  }
  function syncPayoutCsv(){
    const button=$('csv');if(!button)return;
    if(payoutCsvJob)button.setAttribute('aria-busy','true');else button.removeAttribute('aria-busy');
  }
  function retirePayoutCsv(){
    payoutCsvStatus('');
    if(payoutCopyJob)payoutCopyJob.retired=true;
    if($('copy-draft-status'))$('copy-draft-status').textContent='';
    if(payoutCsvJob){
      payoutCsvJob.retired=true;
      // An already-issued native share cannot be undone. It retains the lane
      // until settlement; an unissued readiness wait can be replaced safely.
      if(!payoutCsvJob.started)payoutCsvJob=null;
    }
    syncPayoutCsv();
  }
  async function download(event) {
    if(!event.isTrusted||payoutCsvJob||!current||!snapshot||!dialog?.isConnected||!awake()||selectedTab!=='share'||$('csv').disabled)return;
    const view={draft:current,war:snapshot,selection:$('war').value,dialog,started:false,retired:false};
    const owns=()=>payoutCsvJob===view&&!view.retired&&dialog===view.dialog&&awake()&&selectedTab==='share'&&current===view.draft&&snapshot===view.war&&$('war')?.value===view.selection;
    const initialBridge=env.flutter_inappwebview;
    const manager=env.GM_info?.scriptHandler||env.GM?.info?.scriptHandler;
    const pda=!!(initialBridge||env.__PDA_platformReadyPromise||env.PDA_storage||env.PDA_getTabState||env.PDA_httpGet||env.__tornpda)||manager==='Torn PDA';
    const failed=()=>payoutCsvStatus(pda?'Could not hand off the payout CSV. Try Export draft CSV again, use Copy draft CSV text, or download on desktop.':'Could not start the payout CSV download. Try Export draft CSV again or use Copy draft CSV text.');
    payoutCsvJob=view;payoutCsvStatus('');syncPayoutCsv();
    try{
      const text=exportText(),fileName='war-payout-'+view.war.scope.warId+'.csv';
      if(pda){
        payoutCsvStatus('Opening the PDA share menu...');
        await env.__PDA_platformReadyPromise;
        if(!owns())return;
        const bridge=env.flutter_inappwebview||window.flutter_inappwebview;
        if(typeof bridge?.callHandler!=='function'){failed();return;}
        const bytes=new TextEncoder().encode(text);let binary='';for(const byte of bytes)binary+=String.fromCharCode(byte);
        view.started=true;
        const result=await bridge.callHandler('shareFile',{base64Data:btoa(binary),fileName});
        if(!owns())return;
        if(result?.status==='success')payoutCsvStatus('Payout CSV handed to the PDA share menu. Choose where to save or share it.');
        else failed();
        return;
      }
      releaseExport();exportUrl=URL.createObjectURL(new Blob(['\uFEFF'+text],{type:'text/csv;charset=utf-8'}));
      const link=node('a'); link.href=exportUrl;link.download=fileName;
      try{dialog.append(link);link.click();}
      finally{link.remove();exportTimer=setTimeout(releaseExport,1000);}
      if(owns())payoutCsvStatus('Payout CSV exported.');
    }catch(_){if(owns())failed();}
    finally{if(payoutCsvJob===view){payoutCsvJob=null;syncPayoutCsv();}}
  }
  async function downloadPayoutSheet(mode) {
    const forum=mode==='forum',compact=mode==='forum-png',png=mode==='png'||compact;
    if(!current||!snapshot||!awake()||selectedTab!=='share'||$('csv').disabled||$(forum?'forum-sheet':compact?'sheet-forum-png':png?'sheet-png':'sheet').disabled)return;
    const exact=current,war=snapshot,htmlRevision=mode==='html'?++draftHtmlRevision:null,pngRevision=draftPngRevision;
    const stillCurrent=()=>awake()&&selectedTab==='share'&&current===exact&&snapshot===war&&(png?draftPngRevision===pngRevision:(mode!=='html'||draftHtmlRevision===htmlRevision));
    try {
      const estimateMode=exact.context.mode==='Cache estimate';
      const kind=war.live?(estimateMode?'live-estimate':'live'):(estimateMode?'estimate':'draft');
      const html=WarPayoutSheet.build({scope:war.scope,result:exact.result,rows:exact.result.rows,kind,opponent:war.opponentName,auditSummary:exact.context.scoreCutoff});
      if(forum){
        await WarPayoutSheet.copyForForum(document,html);
        if(stillCurrent())status('Forum table copied. Check the formatting after pasting.');
        return;
      }
      const saved=await (png?WarPayoutSheetPng:WarPayoutSheet).deliver({doc:document,env,html,fileName:'war-payout-'+war.scope.warId+'-'+kind+(compact?'-forum.png':png?'.png':'.html'),stillCurrent,compact});
      if(saved&&stillCurrent())(png?draftPngNote:status)(png?WarPayoutSheetPng.outcome(saved,false):saved==='native'?'Payout sheet handed to the PDA share menu. Choose where to save or share it.':'Payout sheet prepared. Review it before sharing.');
    } catch(error){if(stillCurrent())(png?draftPngNote:status)(forum?'Formatted copy unavailable. Try Download forum PNG, or open More export options to copy the draft CSV text.':png?WarPayoutSheetPng.message(error):'Could not hand off the HTML sheet. Try Copy for Torn forum, or download the sheet on desktop.');}
  }
  function request(path,params,signal) {
    const publicError=WarPayoutAPI.requestError;
    const url=new URL('https://api.torn.com/v2'+path);
    for(const [name,value] of Object.entries(params||{}))url.searchParams.set(name,String(value));
    url.searchParams.set('comment','WarPayoutCalculator');
    const apiKey=key();
    if(!apiKey)return Promise.reject(publicError('Configure a Torn key in Hub API Keys or API connection.'));
    return new Promise((resolve,reject)=>{
      let handle, settled=false;
      const finish=(error,response)=>{if(settled)return;settled=true;clearTimeout(timer);signal?.removeEventListener('abort',abort);if(error)reject(error);else resolve(response);};
      const abort=()=>{finish(publicError('Loading cancelled.'));try{handle?.abort?.();}catch(_){}};
      const timer=setTimeout(()=>{finish(publicError('Torn API request timed out. Try loading again.'));try{handle?.abort?.();}catch(_){}},30000);
      signal?.addEventListener('abort',abort,{once:true});
      if(signal?.aborted){abort();return;}
      const parse=response=>{
        try {
          if(response.status!==200)throw publicError('Torn API is unavailable. Try loading again.');
          let data;
          try{data=JSON.parse(response.responseText);}catch(_){throw publicError('Torn returned an unreadable response. Try loading again.');}
          if(!data||typeof data!=='object')throw publicError('Torn returned an unexpected response.');
          if(data.error) {const code=Number(data.error.code);throw publicError([2,16].includes(code)?'Torn rejected the API key. Check your key.':[7,10].includes(code)?'Check faction API permission and access to basic, rankedwars, attacks and rankedwarreport.':code===5?'Torn API rate limit reached. Wait before loading again.':'Torn API could not provide this data (code '+(Number.isInteger(code)?code:'unknown')+').');}
          finish(null,data);
        } catch(error) {finish(error);}
      };
      const options={url:url.href,method:'GET',headers:{Authorization:'ApiKey '+apiKey},timeout:30000,onload:parse,onerror:()=>finish(publicError('Torn API request failed. Check your connection.')),ontimeout:()=>finish(publicError('Torn API request timed out.')),onabort:abort};
      try {
        if(typeof GM_xmlhttpRequest==='function')handle=GM_xmlhttpRequest(options);
        else if(typeof GM!=='undefined'&&typeof GM.xmlHttpRequest==='function')handle=GM.xmlHttpRequest(options);
        else if(typeof env.PDA_httpGet==='function')Promise.resolve(env.PDA_httpGet(url.href,options.headers)).then(parse,options.onerror);
        else {const controller=new AbortController();handle=controller;fetch(url.href,{headers:options.headers,signal:controller.signal}).then(async response=>parse({status:response.status,responseText:await response.text()}),options.onerror);}
      } catch (_) {finish(publicError('Torn API transport is unavailable.'));}
    });
  }
  const client=WarPayoutAPI.createClient({request});
  async function run(work) {
    if(!awake()){status('Bring this tab to the foreground before loading.');return;}
    cancel();const token=++generation,controller=new AbortController();job=controller;busy(true);
    try {
      await work(controller.signal,token);
    } catch(error) {if(token===generation)status(error.message);}
    finally {if(token===generation){job=null;busy(false);}}
  }
  function selectedReviewWar() { return wars.find(war=>choice(war)===$('war')?.value); }
  function cancelReview() {
    if (reportJob) { reportJob.abort();reportJob=null; }
  }
  function resetReview(keepRule=false) {
    cancelReview();reportEvidence=null;reportAnalysis=null;reportUsable=false;reportError='';
    if(!keepRule){reportRules={chainGoal:null,stopAt:null};if($('past-goal'))$('past-goal').checked=false;if($('score-cutoff'))$('score-cutoff').checked=false;if($('score-target'))$('score-target').value='';}scoreResult=null;scoreShown=30;renderScoreList();
    renderReview();
  }
  function renderReview() {
    if (!reviewUI) return;
    const war=selectedReviewWar(), e=reportEvidence;
    const viewScope=war?{id:war.warId,opponent:war.opponentName,start:war.start,end:e&&warKey(war)===warKey(e.scope)&&!e.live?e.scope.end:war.end}:null;
    if (!war || !e || warKey(war)!==warKey(e.scope)) {
      reportAnalysis=null;
      reviewUI.render({scope:war||null,viewScope,rules:reportRules,coverage:{
        status:reportJob?'loading':'unavailable',
        message:reportJob?'Loading attack and chain evidence…':reportError||(war?'Tap Load report evidence to scan this war.':'Select a war above, then load report evidence.')
      }});
      return;
    }
    const boundedRules={...reportRules,stopAt:reportRules.stopAt!=null&&reportRules.stopAt>=e.scope.start&&reportRules.stopAt<=e.scope.end?reportRules.stopAt:null};
    const chain=WarReportChains.buildChainEvidence({scope:e.scope,chains:e.chains,reports:e.reports,attacks:e.attacks,coverage:{status:'partial'},boundarySeconds:e.boundarySeconds});
    const byId=new Map(e.reports.map(r=>[r.id,r]));
    const chainRules=e.chains.map(c=>({...c,bonuses:byId.get(c.id)?.bonuses}));
    const audit=WarReportAudit.classifyWarHits(e.attacks,{...e.scope,...boundedRules,chains:chainRules,boundarySeconds:e.boundarySeconds});
    reportAnalysis={chain,audit};
    const score=scoreResult;
    if(score&&snapshot&&WarPastGoal.sameScope(snapshot.scope,e.scope)){
      const ambiguousIds=new Set(score.ambiguous.map(a=>a.id));
      for(const row of audit.rows){
        row.pastScoreGoal=score.excluded.has(row.id);row.scoreGoalReview=ambiguousIds.has(row.id);
        row.afterScoreUnranked=!!score.crossing&&row.isRanked===false&&row.defenderFactionId===e.scope.opponentId&&['Attacked','Mugged','Hospitalized'].includes(row.result)&&row.ended>score.crossing.ended&&!['review','non-win'].includes(row.classification);
      }
    }
    const notes=[...e.issues, ...(chain.issues.length ? ['Some chain evidence could not be reconciled.'] : []),...(boundedRules.stopAt!==reportRules.stopAt?['The stop time is outside this war snapshot; stop tags are not applied.']:[])];
    reviewUI.render({scope:e.scope,viewScope,rules:reportRules,chains:chain.chains,chainLinks:chain.attackLinks,rows:audit.rows,counts:audit.counts,scoreAudit:score?{target:score.target,excluded:score.excluded.size,ambiguous:score.ambiguous.length}:null,coverage:{
      status:reportJob?'loading':'partial',
      message:reportJob?'Refreshing report evidence…':(reportError?reportError+' Showing the prior sample. ':'')+e.scanned+' attacks across '+e.pages+(e.pages===1?' page.':' pages.')+' '+WarPayoutCache.verificationNote(e)+' '+notes.slice(0,4).join(' ')
    }});
  }
  async function loadReview() {
    const war=selectedReviewWar();
    if (!war || !awake() || !isReportTab(selectedTab) || reportJob) return;
    if (job) { reportError='Wait for the payout scan to finish, then load evidence.';renderReview();return; }
    if (!key()) { reportError='Configure an authorized Torn faction key in Settings.';renderReview();return; }
    if (war.start>Math.floor(Date.now()/1000)) { reportError='The selected war has not started.';renderReview();return; }
    const controller=new AbortController(), currentKey=key(); reportError='';reportUsable=false;reportJob=controller;renderReview();if(scoreRulesActive())recalculate();
    const active=()=>reportJob===controller&&awake()&&isReportTab(selectedTab)&&key()===currentKey&&warKey(selectedReviewWar()||{})===warKey(war);
    try {
      const e=await client.loadWarEvidence(war,controller.signal);
      if (active()) {reportEvidence=e;reportUsable=true;}
    } catch(error) {
      if(active()) reportError='Could not load evidence. Check faction API permissions or try again.';
    } finally {
      if (reportJob===controller) { reportJob=null;renderReview();if(scoreRulesActive()){recalculate();renderReview();} }
    }
  }
  function listWars() {
    run(async(signal,token)=>{
      status('Loading faction and recent wars…');const result=await client.listWars(signal);
      await hydrateCache();
      if(token!==generation||!awake())return;
      mergeWars(result.wars,result.factionId);renderWars();$('war').value='';
      clearSnapshot();status('Choose a war above to load its attacks.');
    });
  }
  function showReport(data,source) {
    snapshot=data;reportSource=source;updateCoverage();supplyControls();$('cache-rows').replaceChildren();
    if(data.caches?.length)for(const cache of data.caches)addCache(cache);else addCache();
    recalculate();
  }
  function loadWar(force=false) {
    const war=wars.find(value=>choice(value)===$('war').value);
    if(!war){status('Select a war first.');return;}
    if(war.start>Math.floor(Date.now()/1000)){clearSnapshot();status('This war has not started yet. Choose a completed or active war.');return;}
    clearSnapshot(force===true);
    run(async(signal,token)=>{
      await hydrateCache();if(token!==generation||!awake())return;
      const saved=!force&&cacheLoaded?warCache.get(war):null;
      if(saved&&(WarPayoutCache.verified(saved)||!key())){
        showReport(saved,'Cached');
        status(WarPayoutCache.verified(saved)?'':'Preview only. Connect a key and refresh the war.');
        return;
      }
      let selected=war;
      {
        status('Checking the war\u2019s current status…');
        const refreshed=await client.listWars(signal);
        if(refreshed.factionId!==war.factionId)throw new Error('This API key belongs to a different faction. Use the saved war\u2019s faction key to Refresh. Saved counts were kept.');
        const latest=refreshed.wars.find(item=>item.warId===war.warId);
        if(war.end===0&&!latest)throw new Error('Selected war details changed. Sync wars and select it again.');
        if(latest&&(latest.factionId!==war.factionId||latest.opponentId!==war.opponentId||latest.start!==war.start||(war.end&&latest.end!==war.end)))throw new Error('Selected war details changed. Sync wars and select it again.');
        selected=latest||war;
        if(token!==generation||!awake())return;
        mergeWars(refreshed.wars,refreshed.factionId);renderWars(selected);
      }
      status('Loading war attacks…');const data=await client.loadWar(selected,signal,progress=>{if(token===generation)status('Loading attack page '+progress.pages+'…');});
      if(token!==generation||!awake())return;
      const report={...data,opponentName:selected.opponentName};showReport(report,'Unsaved');
      if(!awake()||signal.aborted)return;
      try{
        await warCache.put(selected,report);
        if(token!==generation||!awake())return;
        cacheIssue='';snapshot=warCache.get(selected);reportSource='Saved';updateCoverage();renderWars(selected);recalculate();
        status(selected.end?'':'Live preview saved. Refresh scans for updated counts.');
      }catch(error){if(token===generation&&awake()){cacheIssue=WarPayoutCache.message(error);renderWars(selected);status(cacheIssue);}}
    });
  }
  async function useKey() {
    if(hubManaged||!keyPolicyReady){status('Manage this connection in Hub API Keys.');return;}
    const value=$('key').value.trim();$('key').value='';
    if(!/^[A-Za-z0-9]{16}$/.test(value)){status('Enter a 16-character Torn API key.');return;}
    cancel();personalKey=value;revision++;const localRevision=++localKeyRevision;resetConnectionData();
    if($('remember-key').checked) {
      const ok=await persistPersonalKey(value);
      if(localRevision!==localKeyRevision||disposed)return;
      status(ok?'Personal fallback saved.':'Key is available for this page; saving failed.');
    } else status('Personal fallback set for this page.');
    connection();
  }
  const payoutPrefsKey='twpc-preferences-v1';
  const prefsRemembered='Faction cut and payout rates remembered.';
  const prefsDiffer='Current cut and rates differ from remembered settings.';
  function savedPrefsMessage(value) {
    try {
      return value && value.cutMode===$('cut-mode')?.value && value.cutValue===number('cut') &&
        metrics.every(metric=>value.rates?.[metric]===number('rate-'+metric)) ? prefsRemembered : prefsDiffer;
    } catch (_) {return prefsDiffer;}
  }
  function refreshSavedPrefsMessage() {
    const shown=$('status')?.textContent;
    if(shown===prefsRemembered||shown===prefsDiffer)status(savedPrefsMessage(savedPrefs));
  }
  let payoutPrefsQueue=Promise.resolve(), payoutPrefsAttempt=0;
  function rememberRates() {
    const attempt=++payoutPrefsAttempt;
    const tell=message=>{if(!disposed&&attempt===payoutPrefsAttempt)status(message);};
    let value;
    try {
      const rates=readRates(),cutMode=$('cut-mode').value,cutValue=number('cut');
      D.calculate({profit:cutMode==='amount'?cutValue:0,cutMode,cutValue,rates},[]);
      value={rates,cutMode,cutValue};
    } catch (_) {tell('Could not remember preferences. Check the faction cut and rates.');return;}
    // Serialize saves, but do not let an older result take over the latest attempt's status.
    payoutPrefsQueue=payoutPrefsQueue.then(async()=>{
      if(disposed)return;
      try {
        if(typeof GM_setValue==='function')await GM_setValue(payoutPrefsKey,value);
        else if(typeof GM!=='undefined'&&typeof GM.setValue==='function')await GM.setValue(payoutPrefsKey,value);
        else throw new Error();
        const stored=typeof GM_getValue==='function'?await GM_getValue(payoutPrefsKey,null):typeof GM!=='undefined'&&typeof GM.getValue==='function'?await GM.getValue(payoutPrefsKey,null):null;
        if(stored?.cutMode!==value.cutMode||stored.cutValue!==value.cutValue||metrics.some(metric=>stored.rates?.[metric]!==value.rates[metric]))throw new Error();
        savedPrefs=value;tell(savedPrefsMessage(value));
      } catch (_) {tell('Could not confirm your cut and rates were saved. Your current inputs are unchanged.');}
    });
  }
  function applyPrefs() {
    if(!dialog||!savedPrefs||draftEdited)return;
    try {
      const {cutMode,cutValue,rates}=savedPrefs;
      D.calculate({profit:cutMode==='amount'?cutValue:0,cutMode,cutValue,rates},[]);
      $('cut-mode').value=cutMode;$('cut').value=cutValue;for(const metric of metrics)$('rate-'+metric).value=rates[metric]??0;
    } catch (_) {}
  }
  function build() {
    style=node('style');style.textContent=warPayoutShellCss();document.head.append(style);
    dialog=node('div');
    const field=(name,label,value=0)=>`<label id="twpc-${name}-field" for="twpc-${name}">${label}<input id="twpc-${name}" type="number" min="0" step="1" inputmode="numeric" value="${value}"></label>`;
    const cashField=(name,label)=>`<label id="twpc-${name}-field" for="twpc-${name}">${label}<input id="twpc-${name}" inputmode="numeric" type="text" maxlength="24" placeholder="0"></label>`;
    const costLine=(title,detail,inputs,total)=>`<div class="twpc-cost-line"><div><h4>${title}</h4><small>${detail}</small></div><div class="twpc-cost-fields">${inputs}</div><div class="twpc-cost-value"><small>Subtotal</small><strong id="twpc-${total}">—</strong></div></div>`;
    dialog.innerHTML=`<header><div><h2 id="twpc-title">War Report</h2><small>Enemy-only counts · standalone Hub tool</small></div><button id="twpc-close" aria-label="Close calculator">×</button></header>
    <div class="twpc-content"><section><h3>1 · War</h3><label for="twpc-war">Ranked war<select id="twpc-war"><option value="">Load recent wars</option></select></label><div class="twpc-actions"><button id="twpc-list-wars">Load recent wars</button><button id="twpc-load" class="twpc-primary">Load war data</button><button id="twpc-cancel-load" hidden>Cancel loading</button></div><p id="twpc-coverage"></p>
    <details id="twpc-connection"><summary>API connection</summary><p id="twpc-key-state"></p><label for="twpc-key">Personal Torn API key<input id="twpc-key" type="password" maxlength="16" autocomplete="new-password" spellcheck="false" placeholder="Enter a replacement key"></label><label class="twpc-checkbox"><input id="twpc-remember-key" type="checkbox">Remember this personal fallback</label><div class="twpc-actions"><button id="twpc-use-key">Use personal key</button><button id="twpc-forget-key">Forget personal key</button></div><p id="twpc-storage-note"></p><p>Final checks require faction API permission and the basic, rankedwars, attacks and rankedwarreport selections. Chain evidence also uses chains and chainreport. Approve this calculator separately in Hub API Keys to use a shared key.</p></details></section>
    <section id="twpc-proceeds"><h3>War proceeds</h3><div class="twpc-grid"><label for="twpc-mode">Calculator mode<select id="twpc-mode" aria-describedby="twpc-mode-help"><option value="actual">Actual proceeds</option><option value="estimate">Planning estimate</option></select></label></div>
    <p id="twpc-mode-help" class="twpc-mode-help"></p>
    <div id="twpc-actual" class="twpc-grid twpc-two" style="margin-top:12px">${cashField('profit','Total war proceeds before costs ($)')}${cashField('cache-sales-actual','Actual cache sales only ($), optional')}<small>Include all proceeds in the total, or enable the breakdown below to sum them automatically. Percentage cut is based on cache sales.</small><label class="twpc-checkbox"><input type="checkbox" id="twpc-itemize-income"> Itemize additional proceeds</label><div id="twpc-income-fields" class="twpc-grid" hidden>${cashField('opponent-payment','Opponent payment ($)')}${cashField('opponent-refunds','Opponent supply reimbursements ($)')}${cashField('other-proceeds','Other proceeds ($)')}<small>Enter actual cache sales above. The total is automatically calculated; the manual total is ignored while itemized.</small></div></div>
    <div id="twpc-estimate" hidden><p>Estimate from unsold caches. Enter your expected sale values; prices are assumptions.</p><div class="twpc-grid twpc-two"><label for="twpc-cache-source">Cache value input<select id="twpc-cache-source"><option value="total">Estimated total</option><option value="items">Quantities × prices</option></select></label>${cashField('cache-total','Estimated cache total ($)')}</div><div id="twpc-cache-items" hidden><div id="twpc-cache-rows"></div><button id="twpc-add-cache">Add cache type</button></div>
    <div id="twpc-estimate-manual-controls"><div class="twpc-rate-box"><div><small>Estimated dollars per war hit</small><div id="twpc-est-rate">—</div></div><button id="twpc-apply-rate" class="twpc-primary" disabled>Use estimated hit rate</button></div><p id="twpc-estimate-note"></p></div></div></section>
    <section id="twpc-budget-controls" aria-labelledby="twpc-budget-heading"><h3 id="twpc-budget-heading">Budget calculator</h3><label for="twpc-budget-auto">Calculate automatically<select id="twpc-budget-auto"><option value="off">Off (enter both)</option><option value="cut">Faction cut from pay per hit</option><option value="rate">Pay per hit from faction cut</option></select></label>
    <div id="twpc-count-controls" hidden>
    <label for="twpc-count-source" style="margin-top:12px">Hit and other payout counts<select id="twpc-count-source"><option value="loaded">Loaded war counts</option><option value="expected">Expected counts (planning)</option></select></label><div id="twpc-expected" class="twpc-grid" style="margin-top:12px" hidden>${metrics.map(metric=>field('expected-'+metric,'Expected '+labels[metric].toLowerCase(),metric==='hits'?0:'')).join('')}</div>
    </div><p id="twpc-auto-result" role="status" hidden></p><small>Auto calculations include Xanax, the loss lottery, other faction costs, and any non-hit payouts. The disabled field keeps your previous manual value so you can switch back.</small></section>
    <section id="twpc-faction-costs" aria-labelledby="twpc-costs-heading"><h3 id="twpc-costs-heading">Faction Costs</h3><p>These amounts come out of the player pool. Rates change only in automatic pay-per-hit mode. Nothing is paid here.</p>
    ${costLine('Xanax Cost','Total spent on in-game pre-war stacking.',cashField('cost-xanax','Amount spent ($)'),'xanax-total')}
    ${costLine('Faction Cut','Percent is based on cache sales only.',`<label for="twpc-cut-mode">Cut type<select id="twpc-cut-mode"><option value="amount">Dollar amount</option><option value="percent">Percentage</option></select></label>${field('cut','Faction cut',0)}`,'cut-total')}
    ${costLine('Loss Lottery','Reserve a prize for each winner. The draw and any payments are separate.',cashField('lottery-each','Amount each ($)')+cashField('lottery-winners','Number of winners'),'lottery-total')}
    <button id="twpc-open-loss-raffle" type="button" disabled>Set up loss raffle</button>
    ${costLine('Other Costs (Optional)','Add another approved war expense.',`<label for="twpc-cost-description">Description<input id="twpc-cost-description" type="text" maxlength="120" placeholder="Optional"></label>`+cashField('cost-other','Amount ($)'),'other-total')}
    <div class="twpc-cost-grand" aria-live="polite"><strong>Total Faction Costs</strong><strong id="twpc-faction-costs-total">—</strong></div><p id="twpc-cost-issue" role="status"></p><details id="twpc-supply-details"><summary>Player supply reimbursements</summary><label class="twpc-checkbox"><input id="twpc-reimburse-enabled" type="checkbox"> Include approved personal purchases</label><div id="twpc-supply-fields" hidden><p>Only enter self-funded items used for the war and approved by leadership. Do not include faction-supplied items or expenses already entered above. Quantity × actual paid unit cost. Draft lines reset for another war.</p><div id="twpc-supply-rows"></div><button id="twpc-add-supply" type="button">Add reimbursement</button><div class="twpc-cost-grand"><strong>Reimbursements included in member payments</strong><strong id="twpc-supply-total">—</strong></div></div></details></section>
    <section><h3>3 · Player rates</h3><div class="twpc-grid twpc-two">${field('rate-hits','$ per successful war hit')}${field('rate-losses','$ per loss to enemy')}</div><p>A loss means an enemy attack that defeats your player. Failed attacks your players start do not earn loss pay.</p><details><summary>More payout options</summary><div class="twpc-grid">${metrics.slice(2).map(metric=>field('rate-'+metric,'$ per '+({assists:'assist',stalemates:'offensive stalemate',defends:'successful defend'}[metric]))).join('')}</div><p>Enemy-only assists and offensive stalemates. A successful defend means the enemy attacker lost; escapes and timeouts are excluded.</p></details><label for="twpc-rounding-mode">Global payout rounding<select id="twpc-rounding-mode"><option value="off">Off — exact dollar amounts</option><option value="down">Round down to $100,000</option><option value="up">Round up to $100,000</option></select></label><small>Applies once to each member’s combined war earnings. Approved supply reimbursements remain exact. Uses actual proceeds and loaded member counts.</small><p id="twpc-rounding-note" role="status"></p><button id="twpc-remember-rates">Remember cut and rates</button></section>
    <p id="twpc-validation" role="alert"></p><div class="twpc-summary" aria-live="polite"><div><small>Profit / estimate</small><strong id="twpc-summary-profit">—</strong></div><div><small>Faction cut</small><strong id="twpc-summary-cut">—</strong></div><div><small>Player pool</small><strong id="twpc-pool">—</strong></div><div><small id="twpc-total-label">Player payouts</small><strong id="twpc-total">—</strong></div><div><small id="twpc-balance-label">Leftover</small><strong id="twpc-balance">—</strong></div></div>
    <section><h3>Faction score cutoff</h3><label class="twpc-checkbox"><input type="checkbox" id="twpc-score-cutoff" aria-describedby="twpc-score-cutoff-note">Do not pay ranked hits after our faction score target</label><label for="twpc-score-target">Our cumulative faction score (not lead or chain length)<input id="twpc-score-target" type="number" min="1" step="1" inputmode="numeric" placeholder="e.g. 11250" disabled></label><p id="twpc-score-cutoff-note" role="status"></p><small>Goal-reaching hit still pays. Hits tied in an ambiguous second stay payable. Load final ranked-war evidence to reconcile score and member totals.</small><button id="twpc-open-score-evidence" type="button">Open war evidence</button><details id="twpc-score-audit-details" hidden><summary>Post-score hit audit by member</summary><div id="twpc-score-audit-list"></div><button id="twpc-score-audit-more" type="button" hidden>Show more attacks</button></details></section>
    <section><h3>Chain goal payout rule</h3><label class="twpc-checkbox"><input type="checkbox" id="twpc-past-goal" aria-describedby="twpc-past-goal-note">Do not pay for confirmed war hits past the chain goal</label><p id="twpc-past-goal-note" role="status"></p><button type="button" id="twpc-open-chain-rules">Set goal and load evidence</button></section>
    <section><h3>Player payouts</h3><p id="twpc-table-note"></p><div class="twpc-table-scroll"><table id="twpc-players"></table></div><p id="twpc-empty">Load a war to see players.</p><div class="twpc-posting" aria-labelledby="twpc-posting-title" role="group"><h4 id="twpc-posting-title">Post payout sheet</h4><div class="twpc-posting-image-copy"><button id="twpc-copy-forum-png" type="button" class="twpc-primary" aria-describedby="twpc-posting-copy-help twpc-forum-copy-status" disabled>Copy forum image</button><p id="twpc-posting-copy-help">Copies the styled image without saving a file. Tap again when it is ready.</p><p id="twpc-forum-copy-status" class="twpc-copy-image-status" role="status"></p></div><div class="twpc-posting-formats"><div class="twpc-posting-format"><button id="twpc-forum-sheet" type="button" aria-describedby="twpc-posting-editable" disabled>Copy for Torn forum</button><p id="twpc-posting-editable">Editable table to paste into a forum post.</p></div><div class="twpc-posting-format"><button id="twpc-sheet-forum-png" type="button" aria-describedby="twpc-posting-image twpc-png-download-status" disabled>Download forum PNG</button><p id="twpc-posting-image">Styled image with colors and totals.</p></div></div><details id="twpc-more-export"><summary>More export options</summary><div class="twpc-actions"><button id="twpc-sheet-png" type="button" aria-describedby="twpc-png-download-status" disabled>Download full-size PNG</button><button id="twpc-sheet" type="button" disabled>Download HTML sheet</button><button id="twpc-copy" aria-describedby="twpc-copy-draft-status" disabled>Copy draft CSV text</button><button id="twpc-csv" aria-describedby="twpc-csv-status" disabled>Export draft CSV</button></div></details><p id="twpc-png-download-status" role="status"></p><p id="twpc-copy-draft-status" role="status"></p><p id="twpc-csv-status" role="status"></p></div></section><p id="twpc-status" role="status"></p></div>`;
    document.body.append(dialog);addCache();applyPrefs();connection();updateCoverage();updateMode();
    $('coverage').before($('status'));
    $('list-wars').textContent='Find wars';$('load').textContent='Reload war data';busy(false);
    $('war').after(node('small','Choose a war to load its attacks automatically.'));
    const calculatorContent=dialog.querySelector('.twpc-content');calculatorContent.id='twpc-calculator-panel';
    creditUI=createWarPayoutCreditUI({dialog,env,awake,isOpen:()=>!!shell?.ui.getState().active,onMessage:status,nativeAdapter:createWarPayoutNativeCreditAdapter({doc:document,win:window,awake:()=>awake()&&!!creditUI?.isActive()}),readDraft:()=>{
      if(job||!WarPayoutCache.verified(snapshot)||!current||$('mode').value!=='actual'||current.context.countSource!=='loaded')return null;
      return {scope:snapshot.scope,live:snapshot.live,mode:'actual',coverage:'unverified',result:current.result};
    }});
    raffleUI=createWarPayoutRaffleUI({doc:document,env,readSnapshot:()=>snapshot,isActive:()=>awake()&&selectedTab==='raffle'&&!job});dialog.append(raffleUI.panel);
    const reviewMount=node('div');reviewMount.id='twpc-review-panel';dialog.append(reviewMount);
    reviewUI=createWarReportUI({mount:reviewMount,externalNavigate:(page,filter)=>{
      selectTab(page==='summary'?'review':page);
      reviewUI.showPage(page,filter,true);
    },onLoad:loadReview,onRulesChange:rules=>{reportRules=rules;renderReview();if(scoreRulesActive())recalculate();}});
    shell=mountWarPayoutShell({staging:dialog,themeClient:appearanceAdapter?.client,onClose:close,onSelect:sectionChanged,onVisibilityChange:surfaceActivity,
      readLayout:()=>readUiValue('twpc-ui-layout-v1'),writeLayout:value=>writeUiValue('twpc-ui-layout-v1',value),
      onDestroy(){retirePayoutCsv();draftHtmlRevision++;retireDraftPng();draftForumClipboard?.invalidate();draftForumClipboard=null;cancel();releaseExport();creditUI?.destroy();raffleUI?.destroy();creditUI=null;raffleUI=null;reviewUI?.destroy();reviewUI=null;reportEvidence=null;reportAnalysis=null;reportUsable=false;shell=null;dialog=null;style?.remove();style=null;},
    });
    dialog=shell.root;
    $('add-supply').addEventListener('click',event=>{if(event.isTrusted)addSupply();});
    $('open-loss-raffle').addEventListener('click',event=>{
      if(!event.isTrusted||!snapshot||!awake()||$('open-loss-raffle').disabled)return;
      const costs=D.factionCosts(costInput());
      if(!costs.winners||!raffleUI.prepareLossDraw(costs.winners))return;
      selectTab('raffle');
    });
    const calculatorInput=event=>!event.target.closest?.('#twpc-credit-panel,#twpc-raffle-panel,#twpc-review-panel')&&event.target!==$('key')&&event.target!==$('remember-key');
    dialog.addEventListener('input',event=>{if(!calculatorInput(event))return;draftEdited=true;updateMode();});
    dialog.addEventListener('change',event=>{if(!calculatorInput(event))return;draftEdited=true;if(event.target===$('war')){cancel();resetCacheRows();for(const field of draftCostFields)$(field).value='';clearSnapshot();if($('war').value)loadWar();}updateMode();});
    draftForumClipboard=WarPayoutSheetPng.createClipboard({doc:document,button:$('copy-forum-png'),note:message=>{$('forum-copy-status').textContent=message;},readNote:()=>$('forum-copy-status')?.textContent,readSource(){
      if(!current||!snapshot||!awake()||selectedTab!=='share'||$('csv').disabled)return null;
      const exact=current,war=snapshot,estimateMode=exact.context.mode==='Cache estimate';
      const kind=war.live?(estimateMode?'live-estimate':'live'):(estimateMode?'estimate':'draft');
      return {current:()=>awake()&&selectedTab==='share'&&current===exact&&snapshot===war,
        html:()=>WarPayoutSheet.build({scope:war.scope,result:exact.result,rows:exact.result.rows,kind,opponent:war.opponentName,auditSummary:exact.context.scoreCutoff})};
    }});
    for(const [id,mode] of [['sheet','html'],['sheet-png','png'],['sheet-forum-png','forum-png'],['forum-sheet','forum']])$(id).addEventListener('click',event=>{if(event.isTrusted)void downloadPayoutSheet(mode);});
    $('open-score-evidence').addEventListener('click',()=>selectTab('review'));
    $('score-audit-more').addEventListener('click',()=>{scoreShown+=30;renderScoreList();});
    $('open-chain-rules').addEventListener('click',()=>{
      selectTab('review');reviewUI.openRules();
    });
    const actions={'list-wars':listWars,'load':()=>loadWar(true),'cancel-load':()=>cancel(),'use-key':useKey,'forget-key':async()=>{cancel();personalKey='';revision++;const localRevision=++localKeyRevision;resetConnectionData();connection();const ok=await persistPersonalKey(null);if(localRevision===localKeyRevision&&!disposed)status(ok?'Personal fallback removed.':'Personal fallback cleared for this page. Stored-key removal is unavailable; clear it in your userscript manager or PDA storage.');},'add-cache':()=>{addCache();recalculate();},'apply-rate':()=>{if(estimate?.rate!==null&&estimate?.shortfall===0){$('rate-hits').value=estimate.rate;draftEdited=true;recalculate();}},'remember-rates':rememberRates,'csv':download,'copy':copy};
    for(const [name,action] of Object.entries(actions))$(name).addEventListener('click',action);
    const cacheState=node('p',undefined,'twpc-cache-state');cacheState.id='twpc-cache-state';cacheState.title='Saved counts reopen without scanning. Refresh deliberately scans again. Live snapshots are provisional.';cacheState.hidden=true;$('war-details').before(cacheState);
    const cacheSettings=node('details');cacheSettings.id='twpc-cache-settings';cacheSettings.append(node('summary','Saved war reports'));
    const cacheSelect=node('select');cacheSelect.id='twpc-cache-delete-war';const cacheLabel=node('label','Saved war');cacheLabel.htmlFor=cacheSelect.id;cacheLabel.append(cacheSelect);cacheSettings.append(cacheLabel);
    const cacheNote=node('p');cacheNote.id='twpc-cache-storage-note';cacheSettings.append(cacheNote);
    const cacheDelete=node('button','Delete saved counts');cacheDelete.id='twpc-cache-delete';cacheDelete.type='button';cacheDelete.disabled=true;cacheDelete.addEventListener('click',deleteSavedWar);cacheSelect.addEventListener('change',()=>{cacheDelete.disabled=!cacheSelect.value;});cacheSettings.append(cacheDelete);$('settings-panel').append(cacheSettings);
    renderWars();
    updateCoverage();updateMode();
  }
  function readUiValue(name){
    if(typeof GM_getValue==='function')return GM_getValue(name,null);
    if(typeof GM!=='undefined'&&typeof GM.getValue==='function')return GM.getValue(name,null);
    return null;
  }
  function writeUiValue(name,value){
    if(typeof GM_setValue==='function')return GM_setValue(name,value);
    if(typeof GM!=='undefined'&&typeof GM.setValue==='function')return GM.setValue(name,value);
    throw new Error('Window settings storage unavailable');
  }
  function sectionChanged(name){
    retirePayoutCsv();draftHtmlRevision++;retireDraftPng();draftForumClipboard?.invalidate();
    selectedTab=name;if(!shell||!creditUI)return;
    if(isReportTab(name)){
      shell.placeReport(name);reviewUI.showPage(name==='review'?'summary':name);
      if(!reportJob)renderReview();
    }else cancelReview();
    shell.ui.content.scrollTop=0;
    dialog.querySelector('.tsui-body').scrollTop=0;
    if(name==='credits'&&awake())creditUI.show();else creditUI.hide();
    if(name==='raffle'&&awake())raffleUI?.show();else raffleUI?.hide();
    if(name!=='settings'&&$('key'))$('key').value='';
  }
  function selectTab(name){shell?.ui.select(name);}
  function surfaceActivity(active){
    if(!active){retirePayoutCsv();draftHtmlRevision++;retireDraftPng();draftForumClipboard?.invalidate();cancel('Loading paused while the calculator is inactive. Refresh when ready.');creditUI?.pause();raffleUI?.hide();releaseExport();if($('key'))$('key').value='';}
    else if(selectedTab==='credits')creditUI?.show();else if(selectedTab==='raffle')raffleUI?.show();
  }
  function open(tab='review') {
    if(disposed||!document.body)return false;
    if(!dialog)build();opener=document.activeElement;
    if(shell.ui.getState().minimized)shell.ui.restore();else{shell.ui.show();shell.ui.collapse(false);}
    selectTab(['calculator','credits','settings','raffle','review','chains','audit','share'].includes(tab)?tab:'review');
    sectionChanged(selectedTab);showSavedWars();
    shell.ui.nav.querySelector('[aria-current="page"]:not([hidden])')?.focus();return true;
  }
  function close() {
    retirePayoutCsv();draftHtmlRevision++;retireDraftPng();draftForumClipboard?.invalidate();cancel();releaseExport();creditUI?.hide();raffleUI?.hide();if($('key'))$('key').value='';shell?.ui.hide();
    const target=opener?.isConnected&&opener.getClientRects().length?opener:document.getElementById('tsh-launcher');target?.focus();
  }
  function activity(event) {
    if(event?.type==='tornpda:tabState'){const detail=event.detail;if(typeof detail?.isActiveTab!=='boolean'||typeof detail?.isWebViewVisible!=='boolean')return;pdaActive=detail.isActiveTab&&detail.isWebViewVisible;}
    if(!awake()){retirePayoutCsv();draftHtmlRevision++;retireDraftPng();draftForumClipboard?.invalidate();cancel('Loading stopped while this tab is inactive. Load again when ready.');creditUI?.pause();raffleUI?.hide();if($('key'))$('key').value='';}else if(selectedTab==='credits')creditUI?.show();else if(selectedTab==='raffle')raffleUI?.show();
  }
  function attach() {
    if(attached||disposed)return;attached=true;
    document.addEventListener('visibilitychange',activity);window.addEventListener('tornpda:tabState',activity);window.addEventListener('hashchange',route);window.addEventListener('popstate',route);
  }
  function detach() {
    if(!attached)return;attached=false;close();sharedKey=null;connection();
    document.removeEventListener('visibilitychange',activity);window.removeEventListener('tornpda:tabState',activity);window.removeEventListener('hashchange',route);window.removeEventListener('popstate',route);
  }
  function route() {close();}
  const apiPage={id:'connection',title:'API connection',sections:[{id:'key',title:'Torn connection',fields:[{id:'sharedPresent',type:'checkbox',label:'Approved Hub Torn key available',readOnly:true},{id:'personalPresent',type:'checkbox',label:'Personal fallback configured',readOnly:true},{id:'personalApiKey',type:'secret',label:'Replace personal fallback',minLength:16,maxLength:16}]}]};
  let appearanceAdapter=null;
  const adapter=registerTornScriptMenu(document,window,{id,name:'War Report',version:WAR_PAYOUT_RELEASE_VERSION,icon:'war',category:'Faction',url:'https://www.torn.com/factions.php?step=your&type=1',actions:[{id:'open',label:'Open War Report'},{id:'review',label:'War overview'},{id:'credits',label:'Payout members'},{id:'raffle',label:'War raffle'},{id:'settings',label:'API connection'}],pages:[{id:'connection',title:'API connection'}],capabilities:['settings','credentials','secret-settings','appearance']},{open:()=>open('review'),review:()=>open('review'),credits:()=>open('credits'),raffle:()=>open('raffle'),settings:()=>{open('settings');shell?.showSettings();}}, {
    credentialClient, sharedProviders:['torn'],credentialContext:true,credentialScope:'script',
    onCredentialPolicyReady(ready,isManaged){keyPolicyReady=ready;hubManaged ||= isManaged('torn');connection();},
    onHubManagementChange(provider,managed){if(provider==='torn'&&managed){hubManaged=true;connection();}},
    onCredentialPolicyFailure(provider){if(provider==='torn'){keyPolicyReady=false;cancel('Hub enrollment could not be saved. Reload to retry.');connection();}},
    onCredentialContext(provider,context){if(provider==='torn'){hubFallback=context.fallback;connection();}},
    onSharedCredentialChange(provider,value){if(provider!=='torn')return;const previous=key();sharedKey=typeof value==='string'&&/^[A-Za-z0-9]{16}$/.test(value)?value:null;revision++;if(previous!==key()){cancel('API connection changed. Reload war data.');resetConnectionData();}connection();},
    describePage:()=>hubManaged?{...apiPage,description:'Managed by Hub. Configure keys and assignments in API Keys.',sections:apiPage.sections.map(section=>({...section,fields:section.fields.filter(field=>field.id!=='personalApiKey')}))}:apiPage, readSettings:()=>({values:{sharedPresent:!!sharedKey,personalPresent:!!personalKey},revision:String(revision)}),
    saveSettings:()=>({values:{sharedPresent:!!sharedKey,personalPresent:!!personalKey},revision:String(revision)}),
    async saveSecrets(page,patch){if(hubManaged||!keyPolicyReady||page!=='connection'||Object.keys(patch).some(name=>name!=='personalApiKey')||!/^[A-Za-z0-9]{16}$/.test(patch.personalApiKey))throw new Error('Unavailable');const localRevision=++localKeyRevision;if(!await persistPersonalKey(patch.personalApiKey))throw new Error('Unavailable');if(localRevision!==localKeyRevision||disposed)return;cancel();personalKey=patch.personalApiKey;revision++;resetConnectionData();connection();},
    onAttach:attach,onDetach:detach,onDispose(){appearanceAdapter?.dispose();detach();disposed=true;shell?.ui.destroy();creditUI?.destroy();raffleUI?.destroy();dialog?.remove();style?.remove();snapshot=null;wars=[];current=null;personalKey='';sharedKey=null;},
  });
  if(typeof createScriptUiAppearanceAdapter==='function'){
    const appearanceKey='twpc-ui-appearance-v1';
    appearanceAdapter=createScriptUiAppearanceAdapter({doc:document,win:window,id,selectors:['#twpc-dialog'],getInstance:()=>adapter.instance,
      read:()=>typeof GM_getValue==='function'?GM_getValue(appearanceKey,null):typeof GM!=='undefined'&&typeof GM.getValue==='function'?GM.getValue(appearanceKey,null):null,
      write:value=>{if(typeof GM_setValue==='function')return GM_setValue(appearanceKey,value);if(typeof GM!=='undefined'&&typeof GM.setValue==='function')return GM.setValue(appearanceKey,value);throw new Error('Appearance storage unavailable');}});
    appearanceAdapter.start().catch(()=>{});
  }
  if(typeof GM_registerMenuCommand==='function')GM_registerMenuCommand('War Report',()=>open('review'));
  else if(typeof GM!=='undefined'&&typeof GM.registerMenuCommand==='function')GM.registerMenuCommand('War Report',()=>open('review'));
  Promise.resolve().then(async()=>{
    let preferences=null;
    try{preferences=typeof GM_getValue==='function'?await GM_getValue(payoutPrefsKey,null):typeof GM!=='undefined'&&GM.getValue?await GM.getValue(payoutPrefsKey,null):null;}catch(_){}
    const stored=await privateStore.get('personal-key');
    if(disposed)return;
    if(localKeyRevision===0&&typeof stored==='string'&&/^[A-Za-z0-9]{16}$/.test(stored))personalKey=stored;
    savedPrefs=preferences;applyPrefs();connection();updateMode();
  });
}
