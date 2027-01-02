// Read-only War Report presentation. Never calls Torn, changes payouts, or stores rules.
function createWarReportUI({mount,onRulesChange=()=>{},onLoad=()=>{},initialRules={},externalNavigate=null}){
  if(!mount?.ownerDocument)throw new TypeError('War Report mount is required.');
  const doc=mount.ownerDocument;
  const make=(tag,text,cls)=>{const el=doc.createElement(tag);if(text!==null&&text!==undefined)el.textContent=String(text);if(cls)el.className=cls;return el;};
  const label=(text,control)=>{const el=make('label',text);el.append(control);return el;};
  const button=(text,handler,cls)=>{const el=make('button',text,cls);el.type='button';el.addEventListener('click',handler);return el;};
  const badge=(text,warning=false)=>make('span',text,warning?'twrv-badge twrv-warn':'twrv-badge');
  const fmt=new Intl.NumberFormat('en-US');
  const number=n=>Number.isSafeInteger(n)&&n>=0?fmt.format(n):'—';
  const seconds=v=>Number.isSafeInteger(v)&&v>=0&&v<8640000000000?v:null;
  const iso=v=>seconds(v)===null?null:new Date(v*1000).toISOString();
  const tct=v=>iso(v)?.slice(0,19).replace('T',' ')+' TCT';
  const timeText=v=>iso(v)?tct(v):'Time unavailable';
  const cleanString=v=>typeof v==='string'&&v.trim()?v.trim().slice(0,160):null;
  const normalizedRules=r=>({
    chainGoal:Number.isSafeInteger(r?.chainGoal)&&r.chainGoal>0?r.chainGoal:null,
    stopAt:seconds(r?.stopAt),
  });
  let disposed=false, scopeKey=null, rules=normalizedRules(initialRules), model={};
  let filter='all', member='', shown=30, selected='summary';
  const FILTERS=[['all','All'],['outside','Outside'],['pastGoal','Past chain goal'],['pastScoreGoal','Past score target'],['scoreGoalReview','Score timing review'],['afterScoreUnranked','Unranked after score'],['unranked','Opponent unranked'],['afterStop','After stop'],['review','Needs review']];
  const root=make('div',null,'twrv');
  const style=make('style',warReportReviewCss());
  const heading=make('div',null,'twrv-heading');
  const eyebrow=make('span','RANKED WAR / READ-ONLY REVIEW','twrv-eyebrow');
  const title=make('h2','War Report');title.tabIndex=-1;
  const description=make('p','Review chain milestones and hit evidence. Apply the draft payout rule separately in Payouts.');
  heading.append(eyebrow,title,description);
  const nav=make('div',null,'twrv-switch');nav.setAttribute('aria-label','War Report pages');nav.setAttribute('role','group');
  const tabs=new Map();
  const panel=make('div',null,'twrv-view');panel.tabIndex=-1;
  const topStatus=make('p','Select or scan a war to load its evidence.','twrv-notice');topStatus.setAttribute('role','status');
  let loading=false, baseScanPending=false, loadEpoch=0;
  const updateLoadButton=()=>{loadButton.disabled=!scopeKey||loading||baseScanPending||coverageMeta().status==='loading';};
  const loadButton=button('Load report evidence',async ()=>{
    if(disposed||!scopeKey||loading||baseScanPending)return;
    const epoch=++loadEpoch;
    loading=true;loadButton.disabled=true;topStatus.textContent='Loading evidence…';
    try{await onLoad();}
    catch(_){if(!disposed&&epoch===loadEpoch)topStatus.textContent='Could not load report evidence. Try again.';}
    finally{if(!disposed&&epoch===loadEpoch){loading=false;updateLoadButton();}}
  },'twrv-primary');
  loadButton.disabled=true;
  const rulesBox=make('details',null,'twrv-card');
  rulesBox.append(make('summary','Chain goal and stop call'));
  const form=make('form');
  const fields=make('div',null,'twrv-fields');
  const goalInput=make('input');goalInput.type='number';goalInput.min='1';goalInput.step='1';goalInput.inputMode='numeric';goalInput.placeholder='e.g. 1000';
  const stopInput=make('input');stopInput.type='datetime-local';stopInput.step='1';
  fields.append(label('Chain goal',goalInput),label('Stop call (TCT)',stopInput));
  const explanation=make('p','Leave a field blank to leave it unset. Enter the Torn City Time shown in game, not your local time.');
  const save=make('button','Apply audit rules','twrv-primary');save.type='submit';
  const ruleStatus=make('p');ruleStatus.setAttribute('role','status');
  form.append(fields,explanation,save,ruleStatus);rulesBox.append(form);
  root.append(style);
  if(!externalNavigate)root.append(heading,nav);
  const toolbar=make('div',null,'twrv-tools');toolbar.append(loadButton,topStatus);
  root.append(toolbar,rulesBox,panel);
  mount.append(root);

  for(const [key,text] of [['summary','Overview'],['chains','Chains'],['audit','Hit Audit']]){
    const control=button(text,()=>go(key),null);
    control.setAttribute('aria-pressed',key==='summary'?'true':'false');
    nav.append(control);tabs.set(key,control);
  }
  function go(key,nextFilter){
    if(externalNavigate){externalNavigate(key,nextFilter);return;}
    showPage(key,nextFilter,true);
  }
  function showPage(key,nextFilter,focus=false){
    if(disposed||!tabs.has(key))return;
    selected=key;if(nextFilter){filter=nextFilter;member='';shown=30;}
    tabs.forEach((tab,id)=>tab.setAttribute('aria-pressed',id===key?'true':'false'));
    drawView();if(focus)panel.focus({preventScroll:true});
  }
  function coverageMeta(){
    const code=typeof model.coverage==='string'?model.coverage:model.coverage?.status;
    if(code==='verified'||code==='complete')return {status:'verified',text:'Coverage verified',warning:false};
    if(code==='partial')return {status:'partial',text:'Partial coverage',warning:true};
    if(code==='loading')return {status:'loading',text:'Loading evidence',warning:false};
    return {status:'unavailable',text:'Coverage unavailable',warning:true};
  }
  function fillRules(){
    goalInput.value=rules.chainGoal===null?'':String(rules.chainGoal);
    stopInput.value=iso(rules.stopAt)?.slice(0,19)||'';
  }
  function ruleChanges(e){
    e.preventDefault();
    if(disposed||!scopeKey)return;
    const g=goalInput.value.trim(), s=stopInput.value.trim();
    const nextGoal=g===''?null:Number(g);
    const cooked=s.length===16?s+':00':s;
    const parsed=s===''?null:Date.parse(cooked+'Z')/1000;
    const nextStop=seconds(parsed);
    if((g!==''&&(!Number.isSafeInteger(nextGoal)||nextGoal<1))||(s!==''&&(nextStop===null||iso(nextStop).slice(0,19)!==cooked))){
      ruleStatus.textContent='Enter a positive whole-number chain goal and a valid TCT date and time.';return;
    }
    if(nextStop!==null&&((seconds(model.scope?.start)!==null&&nextStop<model.scope.start)
      ||(seconds(model.scope?.end)!==null&&nextStop>model.scope.end))){
      ruleStatus.textContent='The stop call must be within the selected war window.';return;
    }
    const accepted={chainGoal:nextGoal,stopAt:nextStop};
    try{
      // Handler is expected to reclassify existing report rows only, not fetch anything.
      onRulesChange(accepted);
      rules=accepted;ruleStatus.textContent='Audit rules applied. Only the enabled payout cutoff rules can exclude confirmed hits.';
    }catch(_){ruleStatus.textContent='The rules could not be applied.';}
  }
  form.addEventListener('submit',ruleChanges);
  function auditRows(){return Array.isArray(model.rows)?model.rows:[];}
  function chains(){return Array.isArray(model.chains)?model.chains:[];}
  const actor=r=>({id:r.attackerId,name:r.attackerName});
  const target=r=>({id:r.defenderId,name:r.defenderName});
  const person=(o,fallback)=>cleanString(o?.name)||(Number.isSafeInteger(o?.id)?'Player #'+o.id:fallback);
  function rowMatches(row,key){
    if(key==='all')return true;
    if(key==='outside')return row.classification==='outside';
    if(key==='review')return row.classification==='review';
    if(key==='unranked')return row.classification==='opponent-unranked';
    return row[key]===true;
  }
  function count(key){
    const rows=auditRows();
    return rows.filter(row=>rowMatches(row,key)).length;
  }
  function showCount(n,available){
    if(!available)return '—';
    return n===0&&coverageMeta().warning?'—':number(n);
  }
  function sectionTitle(name,copy){
    const block=make('div',null,'twrv-section');
    block.append(make('h4',name),make('p',copy));return block;
  }
  function summary(){
    const scope=model.viewScope;
    const label=scope?'vs. '+(cleanString(scope.opponent)||'Unknown opponent'):'War at a glance';
    const sub=scope?'Ranked war #'+number(scope.id)+' · '+timeText(scope.start)+' → '+(scope.end?timeText(scope.end):'End not recorded'):'Choose a ranked war above. Open a count to see matching records.';
    const overview=sectionTitle(label,sub);overview.classList.toggle('twrv-scope',!!scope);panel.append(overview);
    const cards=make('div',null,'twrv-metrics');
    const specs=[
      ['Chains',showCount(chains().length,Array.isArray(model.chains)),'Overlapping the war','chains'],
      ['Outside hits',showCount(count('outside'),Array.isArray(model.rows)),'Confirmed away from opponent','audit','outside'],
      ['Past chain goal',rules.chainGoal===null?'—':showCount(count('pastGoal'),Array.isArray(model.rows)),rules.chainGoal===null?'Goal not set':'Goal hit itself is not flagged','audit','pastGoal'],
      ['Past faction score',model.scoreAudit?number(model.scoreAudit.excluded):'—',model.scoreAudit?'Target '+model.scoreAudit.target+' · '+model.scoreAudit.ambiguous+' tied hits kept payable':'Set score cutoff in Payouts','audit','pastScoreGoal'],
      ['After stop call',rules.stopAt===null?'—':showCount(count('afterStop'),Array.isArray(model.rows)),rules.stopAt===null?'Stop call not set':'Within the war window','audit','afterStop'],
    ];
    for(const [name,value,note,key,filterKey] of specs){
      const c=button('',()=>go(key,filterKey),'twrv-metric');
      c.append(make('span',name),make('strong',value),make('small',note));cards.append(c);
    }
    panel.append(cards);
    const countReview=count('review');
    if(countReview){
      const review=make('article',null,'twrv-card');
      review.append(make('h4','Needs a second look'),make('p',number(countReview)+' record'+(countReview===1?'':'s')+' require review before attribution.'),button('Open review queue',()=>go('audit','review')));
      panel.append(review);
    }
  }
  function chainPage(){
    panel.append(sectionTitle('Chains','See who landed bonus hits and which confirmed hits went outside the war opponent.'));
    if(!chains().length){panel.append(make('p',Array.isArray(model.chains)?'No chains are shown in the available data.':'Chain data is unavailable.'));return;}
    const validId=id=>Number.isSafeInteger(id)&&id>0;
    const byAttack=new Map(), names=new Map(), byLink=new Map(), linksByChain=new Map();
    const evidenceReady=Array.isArray(model.chainLinks)&&Array.isArray(model.rows);
    for(const row of auditRows()){
      if(validId(row.id))byAttack.set(row.id,byAttack.has(row.id)?null:row);
      for(const who of [actor(row),target(row)])if(validId(who.id)&&cleanString(who.name)&&!names.has(who.id))names.set(who.id,who.name);
    }
    for(const link of evidenceReady?model.chainLinks:[]){
      if(!validId(link?.attackId)||!validId(link.chainId)||!validId(link.chain))continue;
      byLink.set(link.attackId,byLink.has(link.attackId)?null:link);
    }
    for(const link of byLink.values()){
      if(!link||link.warWindow!=='in-war')continue;
      const row=byAttack.get(link.attackId);
      // A review/duplicate/mismatched record cannot power a confirmed outside-hit count.
      if(!row||row.ordinal!==link.chain||row.ended!==link.ended||row.chainId!==link.chainId)continue;
      if(!linksByChain.has(link.chainId))linksByChain.set(link.chainId,[]);
      linksByChain.get(link.chainId).push({row,link});
    }
    const knownPerson=(id,name,fallback)=>person({id:validId(id)?id:null,name:cleanString(name)||names.get(id)},fallback);
    const whoHitWho=(row,attackerId,defenderId)=>
      knownPerson(attackerId,row&&row.attackerId===attackerId?row.attackerName:null,'Member unavailable')+' → '+
      knownPerson(defenderId,row&&row.defenderId===defenderId?row.defenderName:null,'Target unavailable');
    const describeWindow=(win)=>({
      'in-war':'During war','before-war':'Before war','after-war':'After war','boundary-review':'War boundary (review)'
    })[win]||'War timing unverified';
    const describeBonus=(m)=>({
      'matched':'Matched attack log','matched-boundary':'Boundary match (review)','ambiguous':'Conflicting evidence',
      'report-only':'Official bonus report; matching attack unavailable'
    })[m.status]||'Matching attack unverified';
    const respectFormat=new Intl.NumberFormat('en-US',{maximumFractionDigits:4});
    function evidenceRow(group,title,meta,tags=[]){
      const row=make('div',null,'twrv-card');
      row.append(make('h4',title),make('p',meta));
      if(tags.length){const flag=make('div',null,'twrv-tags');for(const text of tags)flag.append(badge(text));row.append(flag);}
      group.append(row);
    }
    for(const entry of chains()){
      const card=make('article',null,'twrv-card');
      const header=make('div',null,'twrv-row');
      const ongoing=entry.ongoing===true||entry.status==='ongoing';
      header.append(make('h4','Chain #'+number(entry.id)));
      if(ongoing)header.append(badge('Ongoing'));
      if(seconds(entry.end)!==null&&seconds(model.scope?.end)!==null&&entry.end>model.scope.end)header.append(badge('Continued after war'));
      card.append(header,make('p',timeText(entry.start)+' · '+(ongoing?'Still ongoing':timeText(entry.end))));
      const total=entry.wholeHits;
      const during=entry.inWarHits;
      const inWarLabel=Number.isSafeInteger(during)?number(during)+(entry.inWarHitsStatus==='complete'?' confirmed in war':' observed in war (partial)')
        :Number.isSafeInteger(entry.observedInWarHits)&&entry.observedInWarHits>0?number(entry.observedInWarHits)+' observed in war (incomplete)':'In-war hits unavailable';
      card.append(make('p',inWarLabel+' · '+number(total)+' whole chain','twrv-numbers'));
      if(Number.isSafeInteger(during)&&Number.isSafeInteger(total)&&total>0&&during>=0&&during<=total){
        const bar=make('progress');bar.max=total;bar.value=during;bar.setAttribute('aria-label','Confirmed in-war hits relative to whole-chain total');card.append(bar);
      }

      const milestones=Array.isArray(entry.milestones)?entry.milestones:[];
      const details=make('details');details.append(make('summary','Bonus hits'+(milestones.length?' · '+number(milestones.length):'')));
      if(!milestones.length)details.append(make('p',entry.reportStatus==='available'?
        'The available bonus report shows no bonus hits.':'Bonus evidence is unavailable for this chain.'));
      for(const m of milestones){
        const row=byAttack.get(m.attackId);
        const text=['Hit #'+number(m.ordinal),whoHitWho(row,m.attackerId,m.defenderId)].join(' · ');
        const facts=[describeBonus(m),describeWindow(m.warWindow)];
        if(Number.isFinite(m.respect)&&m.respect>=0)facts.push('+'+respectFormat.format(m.respect)+' respect');
        if(seconds(m.ended)!==null)facts.push(timeText(m.ended));
        const labelOutside=m.status==='matched'&&m.warWindow==='in-war'&&row?.classification==='outside'&&
          row.attackerId===m.attackerId&&row.defenderId===m.defenderId&&row.chainId===entry.id&&
          byLink.get(m.attackId)?.chainId===entry.id&&byLink.get(m.attackId)?.warWindow==='in-war';
        evidenceRow(details,text,facts.join(' · '),labelOutside?['Outside hit']:[]);
      }

      const inChain=linksByChain.get(entry.id)||[];
      const outside=inChain.filter(({row})=>row.classification==='outside')
        .sort((a,b)=>a.link.chain-b.link.chain||a.link.ended-b.link.ended);
      const classificationComplete=entry.inWarHitsStatus==='complete'&&inChain.length===during&&
        inChain.every(({row})=>['outside','war','opponent-unranked'].includes(row.classification));
      const outer=make('details');
      outer.append(make('summary','Outside hits during war'+(outside.length?' · '+number(outside.length)+(classificationComplete?'':' confirmed'):'')));
      if(!evidenceReady)outer.append(make('p','Outside-hit attribution is unavailable. Load the chain and attack evidence first.'));
      else if(outside.length===0)outer.append(make('p',classificationComplete?
        'No outside hits in the reconciled in-war chain.':'No confirmed outside hits in the available logs. Coverage is incomplete.'));
      else {
        if(!classificationComplete)outer.append(make('p','Only confirmed links are listed. Other hits may be missing from the available evidence.'));
        const list=make('div');
        const more=button('',()=>fillOutside());
        let visible=0;
        function fillOutside(){
          for(const {row,link} of outside.slice(visible,visible+12)){
            const flags=[];
            if(row.pastGoal)flags.push('Past chain goal');
            if(row.afterStop)flags.push('After stop call');
            evidenceRow(list,'Hit #'+number(link.chain)+' · '+whoHitWho(row,row.attackerId,row.defenderId),
              timeText(link.ended)+' · Attack #'+number(link.attackId),flags);
          }
          visible=Math.min(visible+12,outside.length);
          more.hidden=visible>=outside.length;
          more.textContent='Show '+number(Math.min(12,outside.length-visible))+' more outside hits';
        }
        outer.addEventListener('toggle',()=>{if(outer.open&&!visible)fillOutside();});
        outer.append(list,more);more.hidden=true;
      }
      card.append(details,outer);panel.append(card);
    }
    panel.append(make('p','An attack that reached the configured goal is not counted as past it.','twrv-notice'));
  }
  const classification={
    war:'War hit',outside:'Outside hit','opponent-unranked':'Opponent / unranked',
    review:'Needs review','post-war':'Post-war','non-win':'Not a winning hit',
  };
  function auditPage(){
    panel.append(sectionTitle('Hit Audit','A hit can appear in more than one filter. Only explicit verified payout cutoff rules affect a draft.'));
    if(!Array.isArray(model.rows)){panel.append(make('p','Attack details are unavailable. Run a report scan to review them.'));return;}
    const controls=make('div',null,'twrv-switch');
    controls.setAttribute('aria-label','Hit audit filters');controls.setAttribute('role','group');
    for(const [key,name] of FILTERS){
      const b=button(name+' · '+(['pastScoreGoal','scoreGoalReview','afterScoreUnranked'].includes(key)?(model.scoreAudit?number(count(key)):'—'):showCount(count(key),true)),()=>{
        filter=key;shown=30;drawView();
        panel.querySelector('[data-twrv-filter="'+key+'"]')?.focus();
      });
      b.dataset.twrvFilter=key;b.setAttribute('aria-pressed',filter===key?'true':'false');controls.append(b);
    }
    const roster=new Map();
    for(const row of auditRows()){
      const a=actor(row);
      if(Number.isSafeInteger(a?.id)&&a.id>0)roster.set(String(a.id),person(a,'Unknown member'));
    }
    const select=make('select');
    select.append(make('option','All members'));
    select.firstChild.value='';
    [...roster].sort((a,b)=>a[1].localeCompare(b[1])).forEach(([id,name])=>{
      const option=make('option',name+' [#'+id+']');option.value=id;select.append(option);
    });
    if(member&&!roster.has(member))member='';
    select.value=member;
    select.addEventListener('change',()=>{member=select.value;shown=30;drawView();panel.querySelector('select')?.focus();});
    panel.append(controls,label('Member',select));
    const rows=auditRows().filter(row=>rowMatches(row,filter)&&(!member||String(actor(row)?.id)===member));
    const status=make('p',rows.length?number(rows.length)+' matching record'+(rows.length===1?'':'s'):'No matching records in the available data.');
    status.setAttribute('role','status');panel.append(status);
    for(const row of rows.slice(0,shown)){
      const card=make('article',null,'twrv-card');
      const head=make('div',null,'twrv-row');
      head.append(make('h4',person(actor(row),'Unattributed member')),badge(classification[row.classification]||'Unclassified',row.classification==='review'));
      const rival=person(target(row),'Target unavailable');
      card.append(head,make('p',rival+' · '+timeText(row.ended)));
      const tags=make('div',null,'twrv-tags');
      if(row.goalReached)tags.append(badge('Goal reached'));
      if(row.pastGoal)tags.append(badge('Past chain goal',true));
      if(row.pastScoreGoal)tags.append(badge('Past faction score · not paid',true));
      if(row.scoreGoalReview)tags.append(badge('Score timing review · kept payable',true));
      if(row.afterScoreUnranked)tags.append(badge('Unranked finished after score · already unpaid',true));
      if(row.afterStop)tags.append(badge('After stop call',true));
      if(row.chainSupport)tags.append(badge('Chain support'));
      if(tags.childElementCount)card.append(tags);
      const details=make('details');details.append(make('summary','View evidence'));
      if(Number.isSafeInteger(row.id))details.append(make('p','Attack #'+number(row.id)));
      details.append(make('p','Started: '+timeText(row.started)+' · Ended: '+timeText(row.ended)));
      const ordinal=row.ordinal;
      if(Number.isSafeInteger(ordinal)&&ordinal>0)details.append(make('p','Chain hit #'+number(ordinal)));
      const reason=cleanString(row.reason);
      if(reason)details.append(make('p','Reason: '+reason.replace(/-/g,' ')+'.'));
      if(row.stopStatus==='in-flight'||row.stopStatus==='cutoff')details.append(make('p',row.stopStatus==='in-flight'?'This fight crossed the stop time. It is not automatically a late hit.':'Starts or ends at the stop time. Review before attributing.'));
      if(row.classification==='review')details.append(make('p','Not counted as a confirmed violation.'));
      card.append(details);panel.append(card);
    }
    if(rows.length>shown)panel.append(button('Show '+Math.min(30,rows.length-shown)+' more',()=>{shown+=30;drawView();panel.focus({preventScroll:true});}));
  }
  function drawView(){
    panel.replaceChildren();
    if(selected==='audit')auditPage();
    else if(selected==='chains')chainPage();
    else summary();
  }
  function render(next={}){
    if(disposed)return;
    model=next||{};
    const modelId=model.scope?.warId??model.scope?.id;
    const newScope=modelId?String(model.scope?.factionId??'')+':'+String(modelId):null;
    if(scopeKey!==newScope){
      scopeKey=newScope;loadEpoch++;loading=false;member='';filter='all';shown=30;
      rules=normalizedRules(model.rules);fillRules();ruleStatus.textContent='';
    }else if(model.rules){
      const nextRules=normalizedRules(model.rules);
      if(nextRules.chainGoal!==rules.chainGoal||nextRules.stopAt!==rules.stopAt){
        rules=nextRules;fillRules();
      }
    }
    goalInput.disabled=stopInput.disabled=save.disabled=!scopeKey;
    const cov=coverageMeta();
    updateLoadButton();
    topStatus.classList.toggle('twrv-warn',cov.warning);
    topStatus.textContent=cov.text+(cleanString(model.coverage?.message)?': '+cleanString(model.coverage.message):'.');
    if(!scopeKey)topStatus.textContent='Select a war and load its evidence to start.';
    drawView();
  }
  fillRules();render();
  return {render,showPage,setBaseScanPending(value){baseScanPending=!!value;updateLoadButton();},openRules(){if(disposed)return;rulesBox.open=true;if(!goalInput.disabled)goalInput.focus();else rulesBox.querySelector?.('summary')?.focus();},destroy(){disposed=true;root.remove();}};
}

function warReportReviewCss(){return `
.twrv{font-size:14px;--twrv-text:var(--tsui-text,#f1f7ff);--twrv-muted:var(--tsui-muted,#a9bfd3);--twrv-bg:var(--tsui-background,#080f1b);--twrv-surface:var(--tsui-surface,#101c2a);--twrv-raised:var(--tsui-raised,#142437);--twrv-border:var(--tsui-border,#2b4054);--twrv-accent:var(--tsui-accent,#8bdcff);--twrv-warn:var(--tsui-warning,#ffd590);color:var(--twrv-text);width:100%;min-width:0}
.twrv>.twrv-heading{border:1px solid var(--twrv-border);border-radius:12px;background:var(--twrv-raised);padding:14px 16px;margin-bottom:10px}
.twrv .twrv-eyebrow{color:var(--twrv-accent);font-size:11px;font-weight:800;letter-spacing:.12em}.twrv .twrv-heading h2{font-size:27px;line-height:1.1;margin:5px 0 7px;color:var(--twrv-text)}
.twrv h4{color:var(--twrv-text);font-size:15px;margin:0}.twrv .twrv-section{margin:13px 0 8px}.twrv .twrv-section h4{font-size:18px}.twrv p{font-size:13px;color:var(--twrv-muted);margin:5px 0}
.twrv button,.twrv input,.twrv select,#twpc-dialog .twrv button,#twpc-dialog .twrv input,#twpc-dialog .twrv select{min-height:44px;max-width:100%;font-size:14px}.twrv button:focus-visible,.twrv summary:focus-visible{outline:2px solid var(--twrv-accent);outline-offset:2px}
.twrv .twrv-switch,.twrv .twrv-tags,.twrv .twrv-row{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
.twrv .twrv-switch{margin:5px 0 9px}.twrv .twrv-row{justify-content:space-between}.twrv .twrv-switch button[aria-pressed=true]{color:var(--twrv-accent);border-color:var(--twrv-accent);background:var(--twrv-raised)}
.twrv .twrv-notice,.twrv .twrv-card{border:1px solid var(--twrv-border);border-radius:10px;background:var(--twrv-surface);padding:11px 12px;margin:8px 0;overflow-wrap:anywhere}
.twrv .twrv-notice{border-inline-start:3px solid var(--twrv-accent)}.twrv .twrv-notice.twrv-warn{border-inline-start-color:var(--twrv-warn)}
.twrv .twrv-badge{border:1px solid var(--twrv-border);border-radius:999px;padding:2px 8px;background:var(--twrv-raised);color:var(--twrv-accent);font-size:12px;font-weight:650}
.twrv .twrv-badge.twrv-warn{color:var(--twrv-warn)}
.twrv label,#twpc-dialog .twrv label{display:flex;flex-direction:column;gap:9px;margin:10px 0;font-size:14px}.twrv label input,.twrv label select{margin-top:0;min-width:0;width:100%}.twrv>.twrv-primary{margin:0 0 8px}
.twrv .twrv-metrics,.twrv .twrv-fields{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.twrv .twrv-metric{min-width:0;text-align:start;border:1px solid var(--twrv-border);border-radius:9px;background:var(--twrv-surface);padding:9px}
.twrv .twrv-metric span,.twrv .twrv-metric small{display:block;white-space:normal;overflow-wrap:anywhere;color:var(--twrv-muted);font-size:12px}.twrv .twrv-metric strong{display:block;color:var(--twrv-accent);font-size:22px}
.twrv .twrv-numbers{font-weight:750;color:var(--twrv-text)}.twrv progress{width:100%;accent-color:var(--twrv-accent)}.twrv .twrv-primary{color:var(--tsui-on-accent,#071421);background:var(--twrv-accent);font-weight:750}
.twrv .twrv-view:focus{outline:0}
#twpc-dialog .twrv-tools{display:flex;flex-wrap:wrap;align-items:center;gap:8px}
#twpc-dialog .twrv-tools .twrv-notice{flex:1 1 245px;margin:0;min-width:0}
#twpc-dialog .twrv-card summary{min-height:44px;align-content:center}
#twpc-dialog .twrv-scope{padding:12px;border:1px solid var(--twrv-border);border-radius:10px;background:var(--twrv-raised)}
#twpc-dialog .twrv-metric{min-height:82px}
#twpc-dialog .twrv-metric :is(span,strong,small){text-align:start}

@media(max-width:600px){.twrv .twrv-fields{grid-template-columns:1fr}.twrv .twrv-fields input,.twrv select,#twpc-dialog .twrv .twrv-fields input,#twpc-dialog .twrv select{font-size:16px}}
`; }

if(typeof module!=='undefined'&&module.exports)module.exports={createWarReportUI,warReportReviewCss};
