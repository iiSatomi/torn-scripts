// Read-only War Report presentation. Never calls Torn, changes payouts, or stores rules.
function createWarReportUI({mount,onRulesChange=()=>{},onLoad=()=>{},initialRules={}}){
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
  const FILTERS=[['all','All'],['outside','Outside'],['pastGoal','Past goal'],['afterStop','After stop'],['review','Needs review']];
  const root=make('div',null,'twrv');
  const style=make('style',warReportReviewCss());
  const heading=make('div',null,'twrv-heading');
  const eyebrow=make('span','RANKED WAR / READ-ONLY REVIEW','twrv-eyebrow');
  const title=make('h2','War Report');title.tabIndex=-1;
  const description=make('p','Review chain milestones and hit evidence without changing payouts.');
  heading.append(eyebrow,title,description);
  const nav=make('div',null,'twrv-switch');nav.setAttribute('aria-label','War Report pages');nav.setAttribute('role','group');
  const tabs=new Map();
  const panel=make('div',null,'twrv-view');panel.tabIndex=-1;
  const topStatus=make('p','Select or scan a war to load its evidence.','twrv-notice');topStatus.setAttribute('role','status');
  let loading=false, loadEpoch=0;
  const loadButton=button('Load report evidence',async ()=>{
    if(disposed||!scopeKey||loading)return;
    const epoch=++loadEpoch;
    loading=true;loadButton.disabled=true;topStatus.textContent='Loading evidence…';
    try{await onLoad();}
    catch(_){if(!disposed&&epoch===loadEpoch)topStatus.textContent='Could not load report evidence. Try again.';}
    finally{if(!disposed&&epoch===loadEpoch){loading=false;loadButton.disabled=!scopeKey||coverageMeta().status==='loading';}}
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
  root.append(style,heading,nav,topStatus,loadButton,rulesBox,panel);
  mount.append(root);

  for(const [key,text] of [['summary','Overview'],['chains','Chains'],['audit','Hit Audit']]){
    const control=button(text,()=>go(key),null);
    control.setAttribute('aria-pressed',key==='summary'?'true':'false');
    nav.append(control);tabs.set(key,control);
  }
  function go(key,nextFilter){
    selected=key;if(nextFilter){filter=nextFilter;member='';shown=30;}
    tabs.forEach((tab,id)=>tab.setAttribute('aria-pressed',id===key?'true':'false'));
    drawView();panel.focus({preventScroll:true});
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
      rules=accepted;ruleStatus.textContent='Audit rules applied. Payouts are unchanged.';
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
    panel.append(sectionTitle('War at a glance','Open a count to see the matching records.'));
    const cards=make('div',null,'twrv-metrics');
    const specs=[
      ['Chains',showCount(chains().length,Array.isArray(model.chains)),'Overlapping the war','chains'],
      ['Outside hits',showCount(count('outside'),Array.isArray(model.rows)),'Confirmed away from opponent','audit','outside'],
      ['Past chain goal',rules.chainGoal===null?'—':showCount(count('pastGoal'),Array.isArray(model.rows)),rules.chainGoal===null?'Goal not set':'Goal-reaching hit excluded','audit','pastGoal'],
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
    panel.append(sectionTitle('Chains','Compare whole-chain length with confirmed hits during the war.'));
    if(!chains().length){panel.append(make('p',Array.isArray(model.chains)?'No chains are shown in the available data.':'Chain data is unavailable.'));return;}
    for(const entry of chains()){
      const card=make('article',null,'twrv-card');
      const header=make('div',null,'twrv-row');
      header.append(make('h4','Chain #'+number(entry.id)));
      if(entry.ongoing===true||entry.status==='ongoing')header.append(badge('Ongoing'));
      if(seconds(entry.end)!==null&&seconds(model.scope?.end)!==null&&entry.end>model.scope.end)header.append(badge('Continued after war'));
      card.append(header,make('p',timeText(entry.start)+' · '+(entry.ongoing===true||entry.status==='ongoing'?'Still ongoing':timeText(entry.end))));
      const total=entry.wholeHits;
      const during=entry.inWarHits;
      const inWarLabel=Number.isSafeInteger(during)?number(during)+(entry.inWarHitsStatus==='complete'?' confirmed in war':' observed in war (partial)')
        :Number.isSafeInteger(entry.observedInWarHits)&&entry.observedInWarHits>0?number(entry.observedInWarHits)+' observed in war (incomplete)':'In-war hits unavailable';
      card.append(make('p',inWarLabel+' · '+number(total)+' whole chain','twrv-numbers'));
      if(Number.isSafeInteger(during)&&Number.isSafeInteger(total)&&total>0&&during>=0&&during<=total){
        const bar=make('progress');bar.max=total;bar.value=during;bar.setAttribute('aria-label','Confirmed in-war hits relative to whole-chain total');card.append(bar);
      }
      const milestones=Array.isArray(entry.milestones)?entry.milestones:[];
      const details=make('details');details.append(make('summary','Milestones and evidence'));
      if(!milestones.length)details.append(make('p','No milestone evidence is shown for this chain.'));
      for(const m of milestones){
        const name=person(actor(auditRows().find(x=>x.attackerId===m.attackerId)||m),'Member unavailable');
        const suffix=m.status==='matched-boundary'?' · Boundary match (review)':m.status==='matched'?' · Verified match':' · Per-hit match unverified';
        details.append(make('p','Hit #'+number(m.ordinal)+' · '+name+suffix+(seconds(m.ended)!==null?' · '+timeText(m.ended):'')));
      }
      card.append(details);panel.append(card);
    }
    panel.append(make('p','An attack that reached the configured goal is not counted as past it.','twrv-notice'));
  }
  const classification={
    war:'War hit',outside:'Outside hit','opponent-unranked':'Opponent / unranked',
    review:'Needs review','post-war':'Post-war','non-win':'Not a winning hit',
  };
  function auditPage(){
    panel.append(sectionTitle('Hit Audit','A hit can appear in more than one filter. These labels do not change payouts.'));
    if(!Array.isArray(model.rows)){panel.append(make('p','Attack details are unavailable. Run a report scan to review them.'));return;}
    const controls=make('div',null,'twrv-switch');
    controls.setAttribute('aria-label','Hit audit filters');controls.setAttribute('role','group');
    for(const [key,name] of FILTERS){
      const b=button(name+' · '+showCount(count(key),true),()=>{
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
      rules=normalizedRules(model.rules);fillRules();
    }
    goalInput.disabled=stopInput.disabled=save.disabled=!scopeKey;
    const cov=coverageMeta();
    loadButton.disabled=!scopeKey||loading||cov.status==='loading';
    topStatus.classList.toggle('twrv-warn',cov.warning);
    topStatus.textContent=cov.text+(cleanString(model.coverage?.message)?': '+cleanString(model.coverage.message):'.');
    if(!scopeKey)topStatus.textContent='Select a war and load its evidence to start.';
    drawView();
  }
  fillRules();render();
  return {render,destroy(){disposed=true;root.remove();}};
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
@media(max-width:600px){.twrv .twrv-fields{grid-template-columns:1fr}.twrv .twrv-fields input,.twrv select,#twpc-dialog .twrv .twrv-fields input,#twpc-dialog .twrv select{font-size:16px}}
`; }

if(typeof module!=='undefined'&&module.exports)module.exports={createWarReportUI,warReportReviewCss};
