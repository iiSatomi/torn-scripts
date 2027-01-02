'use strict';

// Draft-only adjustment. Never rewrites cached counts, raffle inputs, or a ledger.
const WarPastGoal = (() => {
  const keys=['warId','factionId','opponentId','start','end'];
  const categories=['hits','losses','assists','stalemates','defends'];
  const sameScope=(a,b)=>Boolean(a&&b&&keys.every(k=>Number.isSafeInteger(a[k])&&a[k]===b[k]));
  const sameCounts=(a,b)=>a&&b&&categories.every(k=>a[k]===b[k]);
  function apply({snapshot,evidence,chainModel,audit,goal,aggregate}={}) {
    if (!Number.isSafeInteger(goal)||goal<1) throw new Error('Set and apply a positive chain goal in War review first.');
    if (!snapshot||snapshot.live) throw new Error('Load a finished war in Payouts before applying the chain goal rule.');
    if (!evidence||evidence.live||!sameScope(snapshot.scope,evidence.scope)||
        !chainModel||!audit||!Array.isArray(evidence.attacks)||
        !Number.isSafeInteger(evidence.baseAttackCount)||evidence.baseAttackCount<1||evidence.baseAttackCount>evidence.attacks.length) {
      throw new Error('Load evidence for the same finished war in War review, or turn off the chain goal rule.');
    }
    // Only compare against the paid calculation's original query window.
    // Boundary rows fetched for Review can never become payable.
    const base=evidence.attacks.slice(0,evidence.baseAttackCount);
    const replay=aggregate(base,evidence.scope);
    const expected=new Map(snapshot.rows.map(r=>[r.id,r]));
    if (!sameCounts(snapshot.totals,replay.totals)||replay.rows.length!==expected.size||
        replay.rows.some(r=>!sameCounts(expected.get(r.id),r))||
        (Number.isSafeInteger(snapshot.scanned)&&Number.isSafeInteger(evidence.scanned)&&snapshot.scanned!==evidence.scanned)) {
      throw new Error('War evidence and payout counts differ. Reload war data, then reload its evidence.');
    }
    const trusted=new Set(chainModel.chains.filter(c=>c.status==='ended'&&c.reportStatus==='available').map(c=>c.id));
    if (!trusted.size) throw new Error('No verified completed chain report is available. Keep these hits under review or turn off the rule.');
    const links=new Map(chainModel.attackLinks.filter(l=>l.warWindow==='in-war'&&!l.boundary&&trusted.has(l.chainId)).map(l=>[l.attackId,l]));
    const excluded=new Set(), byMember=new Map();
    for(const r of audit.rows) {
      const link=links.get(r.id);
      if (r.classification!=='war'||r.isRanked!==true||r.pastGoal!==true||r.goal!==goal||
          r.chainStatus!=='matched'||r.ordinal<=goal||!Number.isSafeInteger(r.attackerId)||
          link?.chainId!==r.chainId||link?.chain!==r.ordinal||link?.started!==r.started||link?.ended!==r.ended) continue;
      excluded.add(r.id);
      byMember.set(r.attackerId,(byMember.get(r.attackerId)||0)+1);
    }
    const rows=snapshot.rows.map(row=>{
      const removal=byMember.get(row.id)||0;
      if (!Number.isSafeInteger(row.hits)||removal>row.hits) throw new Error('Could not reconcile the excluded hits with payout counts.');
      return {...row,hits:row.hits-removal};
    });
    // Confirm the exact deductions against the base attack IDs, not merely
    // the displayed labels or aggregate count.
    if (excluded.size) {
      const filtered=aggregate(base.filter(a=>!excluded.has(a.id)),evidence.scope);
      const actual=new Map(filtered.rows.map(r=>[r.id,r]));
      const zero=Object.fromEntries(categories.map(k=>[k,0]));
      if (filtered.totals.hits!==snapshot.totals.hits-excluded.size||
          rows.some(r=>!sameCounts(r,actual.get(r.id)||zero))||
          [...byMember.keys()].some(id=>!expected.has(id))) {
        throw new Error('Could not reconcile the excluded hits with payout counts.');
      }
    }
    return {rows, totals:{...snapshot.totals,hits:snapshot.totals.hits-excluded.size},excluded,byMember};
  }
  return {apply,sameScope};
})();
if (typeof module === 'object' && module.exports) module.exports=WarPastGoal;
