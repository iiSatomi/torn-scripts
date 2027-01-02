'use strict';

// Pure report-only classification. Do not share counters with payout or raffle.
const WarReportAudit = (() => {
  const success = new Set(['Attacked', 'Mugged', 'Hospitalized']);
  const knownNonWin = new Set(['Lost', 'Assist', 'Stalemate', 'Escape', 'Timeout', 'None', 'Interrupted']);
  const uint = n => typeof n === 'number' && Number.isSafeInteger(n) && n >= 0;
  const id = n => uint(n) && n > 0 ? n : null;
  const time = n => uint(n) ? n : null;
  const obj = o => o !== null && typeof o === 'object' && !Array.isArray(o);
  const side = p => id(p?.faction?.id);
  // Torn v2 requires the faction property. An explicit null is not a
  // missing or malformed affiliation, and must remain distinct in dedupe.
  const noFaction = p => obj(p) && Object.prototype.hasOwnProperty.call(p, 'faction') && p.faction === null;
  const identified = p => id(p?.id);
  const name = p => typeof p?.name === 'string' && p.name.trim() ? p.name.trim().slice(0,80) : null;

  function classifyWarHits(attacks, options) {
    if (!Array.isArray(attacks) || !obj(options)) throw new Error('Attack array and war scope required.');
    const {start,end,factionId,opponentId,chainGoal=null,stopAt=null,boundarySeconds=3,chains=[]} = options;
    if (time(start)===null || time(end)===null || end<start || !id(factionId) || !id(opponentId) || factionId===opponentId ||
        !uint(boundarySeconds) || boundarySeconds>60 || !Array.isArray(chains) ||
        (chainGoal!==null && !id(chainGoal)) || (stopAt!==null && (time(stopAt)===null || stopAt<start || stopAt>end))) {
      throw new Error('Invalid hit-audit scope.');
    }
    const chainIds = new Map();
    for (const c of chains) {
      if (!obj(c) || !id(c.id) || time(c.start)===null || time(c.end)===null || c.end<c.start ||
          (c.goal!=null && !id(c.goal)) || ((c.factionId??c.faction_id)!=null && (c.factionId??c.faction_id)!==factionId)) continue;
      if (chainIds.has(c.id)) { chainIds.set(c.id,null); continue; }
      chainIds.set(c.id,c);
    }
    const validChains = [...chainIds.values()].filter(Boolean);
    const rows = [], deduped = new Map(), conflicts = new Set();
    let invalid = 0, duplicates = 0;
    const token = a => JSON.stringify([
      a?.started,a?.ended,identified(a?.attacker),side(a?.attacker),identified(a?.defender),side(a?.defender),
      noFaction(a?.defender),a?.result,(a?.chain===0||a?.chain===null)?['none']:a?.chain===undefined?['missing']:['value',a.chain],a?.is_ranked_war,a?.is_interrupted,a?.respect_gain
    ]);
    for (const a of attacks) {
      const ai = id(a?.id);
      if (!ai) { invalid++; continue; }
      if (deduped.has(ai)) {
        duplicates++;
        if (token(deduped.get(ai))!==token(a)) conflicts.add(ai);
      } else deduped.set(ai,a);
    }
    function matchChain(row, a) {
      if (!row.ordinal) return;
      const within = c => row.ended>=c.start && row.ended<=c.end;
      const candidates=validChains.filter(c=>within(c) && (!id(c.length??c.chain) || row.ordinal<=(c.length??c.chain)));
      const confirms=(c,b,attack) => {
        const t=time(attack?.ended), from=time(attack?.started);
        return t!==null && t>=c.start && from!==null && from<=t && from<=c.end &&
          (t<=c.end || t-c.end<=boundarySeconds) && side(attack.attacker)===factionId &&
          success.has(attack.result) && id(b?.attacker_id)!==null && id(b?.defender_id)!==null &&
          identified(attack.attacker)===b.attacker_id && identified(attack.defender)===b.defender_id &&
          id(b?.chain)===attack.chain && typeof b.respect==='number' && Number.isFinite(b.respect) &&
          typeof attack.respect_gain==='number' && Number.isFinite(attack.respect_gain) &&
          Math.abs(b.respect-attack.respect_gain)<1e-6;
      };
      const evidence=[];
      let conflicting=false;
      for (const c of validChains) {
        if (row.ended<c.start || (row.ended>c.end && row.ended-c.end>boundarySeconds) || !Array.isArray(c.bonuses)) continue;
        const matches=c.bonuses.filter(b=>confirms(c,b,a));
        if (matches.length>1) { conflicting=true;continue; }
        if (matches.length===1) {
          let seen=0;
          for (const [attackId,attack] of deduped) if (!conflicts.has(attackId) && confirms(c,matches[0],attack) && ++seen>1) break;
          if(seen===1) evidence.push(c);
          else conflicting=true;
        }
      }
      if (conflicting || evidence.length>1) { row.chainStatus='ambiguous';return; }
      const chain=evidence[0]??(candidates.length===1?candidates[0]:null);
      if(!chain) { if(candidates.length>1)row.chainStatus='ambiguous';return; }
      row.chainStatus=within(chain)?'matched':'boundary-confirmed';
      row.chainId=chain.id;row.goal=chain.goal??chainGoal;
    }

    const counts = {war:0,outside:0,opponentUnranked:0,review:0,postWar:0,nonWin:0,pastGoal:0,
      goalReached:0,afterStop:0,chainSupport:0,unattributedOutside:0,invalid,duplicates};
    for (const [ai,a] of deduped) {
      const started=time(a.started),ended=time(a.ended),af=side(a.attacker),df=side(a.defender);
      const ordinal = id(a.chain); // both 0 and null: no chain; malformed values never make flags.
      const isRanked = typeof a.is_ranked_war==='boolean' ? a.is_ranked_war : null;
      if (!conflicts.has(ai) && (af!==factionId && (af!==null || df===factionId || (df===null && isRanked!==true)))) continue;
      if (!conflicts.has(ai) && ended!==null && (ended < Math.max(0,start-boundarySeconds) || (ended>end && ended-end>boundarySeconds))) continue;
      const row = {id:ai,started,ended,attackerId:identified(a.attacker),attackerName:name(a.attacker),
        attackerFactionId:af,defenderId:identified(a.defender),defenderName:name(a.defender),defenderFactionId:df,
        result:typeof a.result==='string' ? a.result : null,ordinal,isRanked,
        classification:'review',reason:null,chainId:null,chainStatus:ordinal?'unmatched':a.chain===null||a.chain===0?'none':'unknown',goal:null,
        pastGoal:false,goalReached:false,afterStop:false,chainSupport:false,stopStatus:null};
      rows.push(row);
      const review = reason => { row.reason=reason;counts.review++; };
      if (conflicts.has(ai)) { row.attackerId=null;row.attackerName=null;review('duplicate-conflict');continue; }
      if (af===null) { row.attackerId=null;row.attackerName=null;review('outgoing-faction-unverified');continue; }
      if (started===null || ended===null || ended<started) { review('timing-unverified');continue; }
      if (started>end && ended>end) {
        if (isRanked===true) { review('ranked-post-war-conflict');continue; }
        row.classification='post-war';row.reason='started-after-war';counts.postWar++;continue;
      }
      if (started<start || ended>end) {
        review(isRanked===true && df===opponentId ? 'ranked-war-boundary' : 'war-boundary');continue;
      }
      if (!success.has(row.result)) {
        if (!knownNonWin.has(row.result)) { review('outcome-unverified');continue; }
        row.classification='non-win';counts.nonWin++;continue;
      }
      if (df===opponentId) {
        if (isRanked===true) {
          if(a.is_interrupted===true||a.respect_gain===0){row.classification='non-win';row.reason='ranked-non-scoring';counts.nonWin++;continue;}
          if(a.is_interrupted!==false||typeof a.respect_gain!=='number'||!Number.isFinite(a.respect_gain)||a.respect_gain<0){review('ranked-score-unverified');continue;}
          row.classification='war';counts.war++;
        }
        else if (isRanked===false) {
          row.classification='opponent-unranked';row.reason=ended===end?'same-second-unranked':'ranked-credit-absent';counts.opponentUnranked++;
        } else { review('ranked-credit-unverified');continue; }
      } else if ((df!==null && df!==factionId && isRanked!==true) ||
                 (noFaction(a.defender) && identified(a.defender) && isRanked===false)) {
        row.classification='outside';counts.outside++;
        if (!row.attackerId) counts.unattributedOutside++;
      } else { review('defending-faction-unverified-or-conflict');continue; }

      // Same-second nonranked hits should not be accused of violating
      // the stop or cap based only on a report's rounded boundary.
      if (row.reason==='same-second-unranked') continue;
      if (stopAt!==null) {
        row.stopStatus=started>stopAt?'after':ended<stopAt?'before':started===stopAt||ended===stopAt?'cutoff':'in-flight';
        if (row.stopStatus==='after') { row.afterStop=true;counts.afterStop++; }
      }
      if (!ordinal) continue;
      matchChain(row,a);
      if (!row.chainId) continue;
      if (row.classification==='outside') { row.chainSupport=true;counts.chainSupport++; }
      if (row.goal!==null && ordinal===row.goal) { row.goalReached=true;counts.goalReached++; }
      if (row.goal!==null && ordinal>row.goal) { row.pastGoal=true;counts.pastGoal++; }
    }
    rows.sort((a,b)=>(a.ended??Infinity)-(b.ended??Infinity)||a.id-b.id);
    return {rows,counts};
  }
  return {classifyWarHits};
})();
if (typeof module === 'object' && module.exports) module.exports=WarReportAudit;
