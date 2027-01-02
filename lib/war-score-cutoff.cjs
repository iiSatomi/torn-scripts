// Draft-only faction score threshold; never changes cache, raffle, or ledger.
const WarScoreCutoff = (() => {
  const categories=['hits','losses','assists','stalemates','defends'];
  const scopeFields=['warId','factionId','opponentId','start','end'];
  const wins=new Set(['Attacked','Mugged','Hospitalized']);
  const nonWins=new Set(['Lost','Assist','Stalemate','Escape','Timeout','None','Interrupted','Bounty','Arrested','Looted','Special']);
  const uint=n=>Number.isSafeInteger(n)&&n>=0;
  const id=n=>uint(n)&&n>0;
  const scopeEquals=(a,b)=>!!a&&!!b&&scopeFields.every(k=>uint(a[k])&&a[k]===b[k]);
  const fail=reason=>{throw new Error('Score cutoff needs review: '+reason);};
  // Parse exact decimal text rather than adding floating-point respect amounts.
  // Nine decimal places intentionally permit more precision than normal Torn
  // scores while rejecting malformed or unbounded values.
  const scale=1000000000n;
  function units(value,label){
    if(typeof value!=='number'&&typeof value!=='string')fail(label+' is missing.');
    const text=String(value);
    if(!/^(?:0|[1-9]\d{0,15})(?:\.\d{1,9})?$/.test(text))fail(label+' is not an exact nonnegative decimal.');
    const [whole,fraction='']=text.split('.');
    const n=BigInt(whole)*scale+BigInt(fraction.padEnd(9,'0'));
    if(n>BigInt(Number.MAX_SAFE_INTEGER)*scale)fail(label+' exceeds safe limits.');
    return n;
  }
  function decimal(n){
    return String(n/scale)+(n%scale?'.'+String(n%scale).padStart(9,'0').replace(/0+$/,''):'');
  }
  function supportedTemplate(template){
    return template && (template.mode===null||template.mode==='Tug of War')&&Array.isArray(template.rules)&&
      template.rules.every(rule=>['Day War','50% Reduced score requirement'].includes(rule));
  }
  function countsEqual(a,b){return !!a&&!!b&&categories.every(k=>uint(a[k])&&a[k]===b[k]);}
  function apply({snapshot,evidence,target,official,aggregate,isConfirmedBoundary}={}){
    official=official??evidence?.official;
    const threshold=units(target,'Target score');
    if(threshold===0n||threshold%scale!==0n)fail('Enter a positive whole-number faction score target.');
    const scope=snapshot?.scope;
    if(!scope||!id(scope.warId)||!id(scope.factionId)||!id(scope.opponentId)||scope.factionId===scope.opponentId||
      !id(scope.start)||!id(scope.end)||scope.end<scope.start||snapshot.live!==false||
      evidence?.live!==false||!scopeEquals(scope,evidence.scope)||!scopeEquals(scope,official?.scope)||
      !Array.isArray(evidence.attacks)||!uint(evidence.baseAttackCount)||evidence.baseAttackCount>evidence.attacks.length||
      typeof aggregate!=='function')fail('Load the same completed war, full attack evidence and official report.');
    if(!(official.mode==='standard'||supportedTemplate(official.template)))fail('The war template does not establish supported respect-based scoring.');
    const faction=official.faction;
    if(faction?.id!==scope.factionId||!uint(faction.attacks)||!Array.isArray(faction.members))fail('Official faction totals are unavailable.');
    const base=evidence.attacks.slice(0,evidence.baseAttackCount);
    const replay=aggregate(base,scope);
    const snapRows=snapshot.rows;
    if(!Array.isArray(snapRows)||!Array.isArray(replay.rows)||!countsEqual(snapshot.totals,replay.totals)||
      snapshot.scanned!==evidence.scanned)fail('Payout counts do not match the attack evidence.');
    const snapById=new Map(snapRows.map(r=>[r.id,r]));
    if(snapById.size!==snapRows.length||replay.rows.length!==snapRows.length||
      replay.rows.some(r=>!id(r.id)||!countsEqual(snapById.get(r.id),r)))fail('Payout member rows do not match the attack evidence.');
    const deduped=new Map(),hits=[];
    let hasLateBoundary=false;
    const token=a=>JSON.stringify([a.started,a.ended,a.attacker?.id,a.attacker?.faction?.id,a.defender?.id,a.defender?.faction?.id,
      a.result,a.is_ranked_war,a.is_interrupted,a.respect_gain]);
    for(const a of base){
      if(!id(a?.id)||!uint(a.ended))fail('Malformed attack evidence.');
      if(deduped.has(a.id)){
        if(token(deduped.get(a.id))!==token(a))fail('Conflicting duplicate attack evidence.');
        continue;
      }
      deduped.set(a.id,a);
      if(a.attacker?.faction?.id!==scope.factionId||a.defender?.faction?.id!==scope.opponentId)continue;
      if(!wins.has(a.result)){
        if(!nonWins.has(a.result)&&a.is_ranked_war===true)fail('Unrecognized ranked outcome.');
        continue;
      }
      if(a.is_ranked_war===false)continue;
      if(a.is_ranked_war!==true||!id(a.attacker?.id)||!id(a.defender?.id)||
        !uint(a.started)||a.started<scope.start||a.ended<a.started)fail('Unverified ranked hit or war boundary.');
      if(a.is_interrupted===true)continue;
      if(a.is_interrupted!==false)fail('Interrupted status is unavailable for a ranked hit.');
      const score=units(a.respect_gain,'Attack respect score');
      if(score===0n)continue; // no scoring hit; main domain independently excludes it
      if(a.ended>scope.end){
        if(a.ended-scope.end>5||a.started>scope.end||typeof isConfirmedBoundary!=='function'||
          isConfirmedBoundary(a)!==true)fail('Unverified ranked hit or war boundary.');
        hasLateBoundary=true;
      }
      hits.push({id:a.id,memberId:a.attacker.id,ended:a.ended,score});
    }
    if(!uint(snapshot.scanned)||deduped.size!==snapshot.scanned)fail('Attack count is incomplete.');
    const byScore=new Map(),byHits=new Map();
    let total=0n;
    for(const h of hits){
      total+=h.score;
      byScore.set(h.memberId,(byScore.get(h.memberId)||0n)+h.score);
      byHits.set(h.memberId,(byHits.get(h.memberId)||0)+1);
    }
    const factionScore=units(faction.score,'Official faction score');
    // Official faction score uses integer precision, while member scores and
    // attack respect use decimals. Require the official integer to differ by
    // LESS than one point, but also require exact member checks below; never
    // infer a rounded threshold or add display-rounding points.
    const delta=total>=factionScore?total-factionScore:factionScore-total;
    if(factionScore%scale!==0n||hits.length!==faction.attacks||hits.length!==snapshot.totals.hits||
      delta>=scale)fail('Calculated score/hit count differs from the official faction report.');
    const reportIds=new Set();
    for(const member of faction.members){
      if(!id(member?.id)||reportIds.has(member.id)||!uint(member.attacks))fail('Official member report is invalid.');
      reportIds.add(member.id);
      if(member.attacks!==(byHits.get(member.id)||0)||
        units(member.score,'Official member score')!==(byScore.get(member.id)||0n))fail('Calculated score/hits differ from an official member total.');
    }
    if([...byHits.keys()].some(k=>!reportIds.has(k)||!snapById.has(k))||
      snapRows.some(r=>r.hits!==(byHits.get(r.id)||0)))fail('A scoring member is missing or has mismatched hits.');
    // Never infer ordering from attack IDs or start times. A whole-second
    // group crossing ABOVE the threshold can obscure which hits were later.
    // An exact-target group is entirely payable: all contributions positive.
    hits.sort((a,b)=>a.ended-b.ended);
    const excluded=new Set(),byMember=new Map(),memberScores=new Map(),excludedHits=[];
    const ambiguous=[];
    let running=0n,crossing=null,excludedScore=0n;
    for(let i=0;i<hits.length;){
      let j=i+1;while(j<hits.length&&hits[j].ended===hits[i].ended)j++;
      const group=hits.slice(i,j),gain=group.reduce((n,h)=>n+h.score,0n);
      if(running>=threshold){
        for(const h of group){
          excluded.add(h.id);excludedScore+=h.score;
          byMember.set(h.memberId,(byMember.get(h.memberId)||0)+1);
          memberScores.set(h.memberId,(memberScores.get(h.memberId)||0n)+h.score);
          excludedHits.push({id:h.id,memberId:h.memberId,ended:h.ended,score:decimal(h.score)});
        }
      }else if(running+gain>=threshold){
        if(group.length>1&&running+gain>threshold){
          // Keep this whole ambiguous second payable; all subsequent seconds
          // are still definitely past the threshold. Do not accuse anyone in
          // the tied group or infer which hit was the crossing hit.
          for(const h of group)ambiguous.push({id:h.id,memberId:h.memberId,ended:h.ended,score:decimal(h.score)});
        }
        crossing={ended:group[0].ended,attackId:group.length===1?group[0].id:null,
          scoreBefore:decimal(running),scoreAfter:decimal(running+gain)};
      }
      running+=gain;i=j;
    }
    if(hasLateBoundary&&crossing&&crossing.ended>=scope.end-5)fail('The threshold falls near an authenticated post-war boundary hit; its scoring order needs manual review.');
    const rows=snapRows.map(r=>({...r,hits:r.hits-(byMember.get(r.id)||0)}));
    const without=aggregate(base.filter(a=>!excluded.has(a.id)),scope),filtered=new Map(without.rows.map(r=>[r.id,r]));
    const zero=Object.fromEntries(categories.map(k=>[k,0]));
    if(!countsEqual({...snapshot.totals,hits:snapshot.totals.hits-excluded.size},without.totals)||
      rows.some(r=>!countsEqual(r,filtered.get(r.id)||zero)))fail('Exact deductions did not reconcile with payout totals.');
    return {rows,totals:{...snapshot.totals,hits:snapshot.totals.hits-excluded.size},excluded,byMember,
      excludedScoreByMember:new Map([...memberScores].map(([k,v])=>[k,decimal(v)])),excludedHits,
      target:decimal(threshold),officialScore:decimal(factionScore),exactScore:decimal(total),excludedScore:decimal(excludedScore),crossing,ambiguous};
  }
  return {apply,supportedTemplate};
})();

if (typeof module !== 'undefined' && module.exports) module.exports=WarScoreCutoff;
