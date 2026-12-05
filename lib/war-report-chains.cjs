'use strict';

// Report-only evidence. The input chain list must have been requested for
// scope.factionId; Torn's FactionChain rows do not include a faction id.
// See https://www.torn.com/swagger/openapi.json (FactionChainReportBonus).
const WarReportChains = (() => {
const safeInt = x => Number.isSafeInteger(x);
const pos = x => safeInt(x) && x > 0;
const epoch = x => safeInt(x) && x >= 0;
const recognizedWin = new Set(['Attacked','Mugged','Hospitalized']);
const overlap = (a, b, c, d) => a <= d && c <= b;
const equal = (a, b) => JSON.stringify(a) === JSON.stringify(b);

function normalizeChain(c, factionId, report) {
  const id = c?.id, start = c?.start, end = c?.end;
  const wholeHits = report ? c?.details?.chain : c?.chain;
  const faction = c?.faction_id ?? c?.faction?.id;
  if (!pos(id) || !epoch(start) || !pos(wholeHits) ||
      (report ? faction !== factionId : faction !== undefined && faction !== factionId)) return null;
  if (report && (end === 0 || end === null)) return {id,start,end:null,wholeHits};
  if (!epoch(end) || end < start) return null;
  return {id,start,end,wholeHits};
}

function normalizeAttack(a, factionId) {
  if (!pos(a?.id) || !pos(a?.chain) || !epoch(a?.ended) ||
      a?.attacker?.faction?.id !== factionId || !recognizedWin.has(a?.result)) return null;
  return {
    id:a.id, ordinal:a.chain, ended:a.ended,
    started:epoch(a.started) && a.started <= a.ended ? a.started : null,
    attackerId:pos(a.attacker.id) ? a.attacker.id : null,
    defenderId:pos(a.defender?.id) ? a.defender.id : null,
    respect:Number.isFinite(a.respect_gain) && a.respect_gain >= 0 ? a.respect_gain : null,
    ranked:a.is_ranked_war === true
  };
}

function normalizeBonuses(input, max) {
  const list = new Map(), conflicts = new Set();
  for (const b of Array.isArray(input) ? input : []) {
    if (!pos(b?.chain) || b.chain > max || !pos(b.attacker_id) ||
        !pos(b.defender_id) || !Number.isFinite(b.respect) || b.respect <= 0) continue;
    const m = {ordinal:b.chain, attackerId:b.attacker_id, defenderId:b.defender_id, respect:b.respect};
    const old = list.get(m.ordinal);
    if (old && !equal(old,m)) conflicts.add(m.ordinal);
    else list.set(m.ordinal,m);
  }
  for (const x of conflicts) list.delete(x);
  return {list,conflicts};
}
const matchBonus = (a,b) => !!b && a.attackerId === b.attackerId &&
   a.defenderId === b.defenderId && a.respect === b.respect;

function buildChainEvidence({scope,chains,reports,attacks,coverage,boundarySeconds=5} = {}) {
  if (!pos(scope?.factionId) || !epoch(scope?.start) || !epoch(scope?.end) ||
      scope.end < scope.start) throw new TypeError('Invalid war chain scope.');
  if (!safeInt(boundarySeconds) || boundarySeconds < 0 || boundarySeconds > 30)
    throw new TypeError('Invalid chain boundary reviews window.');
  const {factionId,start,end} = scope, issues = [];
  const rows = Array.isArray(chains) ? chains : chains?.chains;
  const source = new Map(), denied = new Set();
  for (const raw of Array.isArray(rows) ? rows : []) {
    const c = normalizeChain(raw,factionId,false);
    if (!c) { issues.push({type:'invalid-chain',chainId:pos(raw?.id)?raw.id:null}); continue; }
    if (source.has(c.id) && !equal(source.get(c.id),c)) {
      denied.add(c.id); issues.push({type:'conflicting-chain',chainId:c.id});
    } else source.set(c.id,c);
  }
  for (const id of denied) source.delete(id);

  const fetched = new Map(), rejectedReports = new Set();
  const input = Array.isArray(reports) ? reports : reports instanceof Map ? reports.values() :
    reports?.chainreport || reports?.id ? [reports] : Object.values(reports ?? {});
  for (const item of input) {
    const raw = item?.chainreport ?? item;
    const c = normalizeChain(raw,factionId,true);
    if (!c) { issues.push({type:'invalid-report',chainId:pos(raw?.id)?raw.id:null}); continue; }
    // Finished rows must come from the selected faction's chain list. An
    // explicit own-faction open report can supply an active row on its own.
    const known = source.get(c.id);
    if ((!known && (c.end !== null || denied.has(c.id))) || (known && !equal(known,c))) {
      issues.push({type:'report-scope-mismatch',chainId:c.id}); continue;
    }
    const bonuses = normalizeBonuses(raw.bonuses,c.wholeHits);
    const signatures = [...bonuses.list.values(), ...bonuses.conflicts].sort((a,b)=>
      (a.ordinal ?? a) - (b.ordinal ?? b));
    const existing = fetched.get(c.id);
    if (existing && (!equal(existing.chain,c) || !equal(existing.signatures,signatures))) {
      rejectedReports.add(c.id); issues.push({type:'conflicting-report',chainId:c.id});
    } else fetched.set(c.id,{chain:c,bonuses,signatures});
  }
  for (const id of rejectedReports) fetched.delete(id);
  for (const [id,x] of fetched) if (!source.has(id)) source.set(id,x.chain);

  const considered = [...source.values()].filter(c => overlap(c.start,c.end??Infinity,start,end))
    .sort((a,b)=>a.start-b.start || a.id-b.id);
  const map = new Map(), badAttackIds = new Set();
  const rawAttacks = Array.isArray(attacks) ? attacks : attacks?.attacks;
  for (const raw of Array.isArray(rawAttacks) ? rawAttacks : []) {
    if (!pos(raw?.id)) continue;
    const a = normalizeAttack(raw,factionId);
    const old = map.get(raw.id);
    if (map.has(raw.id) && !equal(old,a)) badAttackIds.add(raw.id);
    else map.set(raw.id,a);
  }
  for (const id of badAttackIds) {
    map.delete(id); issues.push({type:'conflicting-attack',attackId:id});
  }

  const byChain = new Map(considered.map(c=>[c.id,new Map()]));
  const unresolved = new Map(considered.map(c=>[c.id,0]));
  // Include neighboring scoped chains in the uniqueness check, not just
  // displayed chains: a new chain can begin at the prior chain's end.
  const all = [...source.values()];
  for (const a of map.values()) {
    if (!a) continue;
    const candidates = all.filter(c => {
      if (a.ordinal > c.wholeHits || a.ended < c.start) return false;
      if (c.end === null || a.ended <= c.end) return true;
      const bonus = fetched.get(c.id)?.bonuses.list.get(a.ordinal);
      return a.ended-c.end <= boundarySeconds && matchBonus(a,bonus);
    });
    if (candidates.length !== 1) {
      for (const c of candidates) if (unresolved.has(c.id)) unresolved.set(c.id,unresolved.get(c.id)+1);
      continue;
    }
    const c = candidates[0], ordinals = byChain.get(c.id);
    if (!ordinals) continue;
    const matching = ordinals.get(a.ordinal) ?? [];
    matching.push(a); ordinals.set(a.ordinal,matching);
  }

  const attackLinks = [], output = [];
  for (const c of considered) {
    const details = fetched.get(c.id)?.bonuses;
    const ordinals = byChain.get(c.id);
    const milestones = [];
    let count = 0, ambiguity = unresolved.get(c.id);
    const windowStart = Math.max(start,c.start);
    const windowEnd = Math.min(end,c.end??end);
    const covered = coverage?.status === 'complete' && epoch(coverage.from) && epoch(coverage.to) &&
       coverage.from <= windowStart && coverage.to >= windowEnd;
    const resolvedOrdinals = new Map();
    for (const [ordinal, group] of ordinals) {
      const bonus = details?.list.get(ordinal);
      const exact = group.filter(x=>matchBonus(x,bonus));
      // Milestone report metadata can disambiguate repeated ordinal only
      // when exactly one row matches both identities and respect.
      const a = bonus ? (exact.length===1?exact[0]:null) : group.length===1?group[0]:null;
      if (!a) { ambiguity++; continue; }
      if (group.length > 1) ambiguity++;
      const warWindow = a.ended < start ? 'before-war' : a.ended > end ?
        (a.ended-end <= boundarySeconds && (a.started===null || a.started<=end) ? 'boundary-review' : 'after-war') :
        (a.started===null || a.started<start) ? 'boundary-review' : 'in-war';
      if (warWindow === 'in-war') count++;
      const link = {attackId:a.id,chainId:c.id,chain:ordinal,started:a.started,ended:a.ended,warWindow,
        boundary:a.ended>(c.end??Infinity),ranked:a.ranked};
      attackLinks.push(link);
      resolvedOrdinals.set(ordinal,link);
    }
    if (details) {
      for (const [ordinal, b] of details.list) {
        const link = resolvedOrdinals.get(ordinal);
        milestones.push({...b,attackId:link?.attackId??null,ended:link?.ended??null,
          warWindow:link?.warWindow??'unknown',status:link ? (link.boundary || link.warWindow==='boundary-review' ?
            'matched-boundary' : 'matched') : ordinals.has(ordinal) ? 'ambiguous' : 'report-only'});
      }
      for (const ordinal of details.conflicts) milestones.push({ordinal,attackerId:null,
        defenderId:null,respect:null,attackId:null,ended:null,warWindow:'unknown',status:'ambiguous'});
    }
    // Do not equate a complete page walk with proven chain attribution.
    // A fully in-war closed chain is exact only when all its unique positions
    // were observed (then the official size reconciles). For an overlapping
    // boundary never claim there cannot be missing events.
    const entireVerified = covered && c.start >= start && c.end !== null && c.end <= end &&
       count===c.wholeHits && ambiguity===0 && badAttackIds.size===0;
    const evidenceAvailable = Array.isArray(rawAttacks);
    output.push({...c, observedInWarHits:count,
      inWarHits:evidenceAvailable && (count>0||entireVerified) ? count : null,
      inWarHitsStatus:entireVerified?'complete':count>0?'partial':'unavailable',
      startsBeforeWar:c.start<start, endsAfterWar:c.end!==null && c.end>end,
      status:c.end===null?'ongoing':'ended',
      reportStatus:fetched.has(c.id)?'available':'unavailable',
      milestones:milestones.sort((a,b)=>a.ordinal-b.ordinal),unresolved:ambiguity});
  }
  return {chains:output,attackLinks:attackLinks.sort((a,b)=>a.ended-b.ended||a.attackId-b.attackId),issues};
}

return Object.freeze({buildChainEvidence});
})();

if (typeof module !== 'undefined' && module.exports) module.exports = WarReportChains;
