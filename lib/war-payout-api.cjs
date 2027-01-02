'use strict';
const {WarPayoutDomain} = require('./war-payout-domain.cjs');

// Caller owns credentials and HTTP transport. Only fixed paths and sanitized
// cursor parameters cross that boundary; API links are never fetched directly.
const WarPayoutAPI = (() => {
  const fail = message => { throw new Error(message); };
  const publicErrors=new WeakSet();
  // Only errors deliberately constructed by the private calculator transport
  // carry user-facing text. Raw network/server exception messages stay redacted.
  function requestError(message){const error=new Error(message);publicErrors.add(error);return error;}
  const whole = (value,positive=false) => Number.isSafeInteger(value) && value >= (positive ? 1 : 0);
  const player = value => value && typeof value === 'object' && !Array.isArray(value) && whole(value.id,true) &&
    (value.faction === null || (value.faction && typeof value.faction === 'object' && whole(value.faction.id)));
  function abortError() { const error=new Error('Loading cancelled.');error.name='AbortError';return error; }
  function checkAbort(signal) { if (signal?.aborted) throw abortError(); }
  function wait(ms,signal) {
    checkAbort(signal);
    if (!ms) return Promise.resolve();
    return new Promise((resolve,reject)=>{
      let timer;
      const cleanup=()=>{clearTimeout(timer);signal?.removeEventListener('abort',abort);};
      const abort=()=>{cleanup();reject(abortError());};
      timer=setTimeout(()=>{cleanup();resolve();},ms);
      signal?.addEventListener('abort',abort,{once:true});
      if (signal?.aborted) abort();
    });
  }
  function cursor(link,scope,upper,limit,filter) {
    let url;
    try {url=new URL(link);} catch {fail('Invalid pagination link.');}
    if (url.origin !== 'https://api.torn.com' || url.pathname !== '/v2/faction/attacks' ||
        url.username || url.password || url.hash) fail('Invalid pagination link.');
    const approved=new Set(['from','to','sort','limit','key','comment','timestamp','filters','sortby']);
    const seen=new Set();
    for (const [key] of url.searchParams) {
      if (!approved.has(key) || seen.has(key)) fail('Invalid pagination parameters.');
      seen.add(key);
    }
    const integerParam=key=>{
      const raw=url.searchParams.get(key);
      if (raw === null || !/^\d+$/.test(raw)) fail('Invalid pagination parameters.');
      const value=Number(raw);
      if (!whole(value)) fail('Invalid pagination parameters.');
      return value;
    };
    // An API page may decorate its link with key/comment/timestamp. They never
    // leave this parser. Restore all filters from the original selected scope.
    if (url.searchParams.has('from') && integerParam('from') !== scope.start-1) fail('Changed pagination lower bound.');
    if (url.searchParams.has('sort') && url.searchParams.get('sort').toUpperCase() !== 'DESC') fail('Changed pagination sort.');
    if (url.searchParams.has('limit') && integerParam('limit') !== limit) fail('Changed pagination page limit.');
    if (url.searchParams.has('filters') && url.searchParams.get('filters')!==filter) fail('Changed pagination direction.');
    if (url.searchParams.has('sortby') && url.searchParams.get('sortby')!=='timestamp') fail('Changed pagination order.');
    const to=integerParam('to');
    if (to >= upper || to < scope.start-1) fail('Stalled or out-of-range pagination.');
    return to;
  }
  const D=WarPayoutDomain,scale=1000000000n;
  function exact(value){
    if(!Number.isFinite(value)||value<0||!/^(?:0|[1-9]\d{0,15})(?:\.\d{1,9})?$/.test(String(value)))return null;
    const [units,fraction='']=String(value).split('.');
    return BigInt(units)*scale+BigInt(fraction.padEnd(9,'0'));
  }
  function signature(a){
    return JSON.stringify([a.started,a.ended,a.attacker?.id,a.attacker?.faction?.id,a.attacker?.name,
      a.defender.id,a.defender.faction?.id,a.defender.name,a.result,a.is_ranked_war,a.is_interrupted,
      a.respect_gain, (a.chain===0||a.chain===null)?'no-chain':a.chain===undefined?'missing':a.chain]);
  }
  function opposition(side){
    if(side?.attacks===0&&side.score===0&&side.members===undefined)return {hits:0,units:0n};
    if(!whole(side?.attacks)||!whole(side.score)||!Array.isArray(side.members)||side.members.length>1000)return null;
    let hits=0,units=0n;
    const ids=new Set();
    for(const m of side.members){
      const amount=exact(m?.score);
      if(!whole(m?.id,true)||ids.has(m.id)||!whole(m.attacks)||amount===null)return null;
      ids.add(m.id);hits+=m.attacks;units+=amount;
    }
    const delta=units-BigInt(side.score)*scale;
    return hits===side.attacks&&delta>-scale&&delta<scale?{hits,units}:null;
  }
  function inspectPage(data,p){
    const rows=data?.attacks,links=data?._metadata?.links;
    if(!Array.isArray(rows)||rows.length>p.limit||!links||typeof links!=='object'||Array.isArray(links)||
      !['prev','next'].every(k=>Object.hasOwn(links,k)&&(links[k]===null||typeof links[k]==='string'&&links[k].length>0&&links[k].length<=4096)))
      fail('Invalid attack page response data.');
    for(const a of rows){
      if(!whole(a?.id,true)||!whole(a.started,true)||!whole(a.ended,true)||a.started>a.ended||typeof a.result!=='string'||
        typeof a.is_ranked_war!=='boolean'||typeof a.is_interrupted!=='boolean'||!Number.isFinite(a.respect_gain)||
        (a.attacker!==null&&!player(a.attacker))||!player(a.defender))fail('Invalid attack response data.');
      if(a.ended<p.from||a.ended>p.to)fail('Out-of-range attack in pagination.');
    }
    return {rows,prev:links.prev};
  }
  function createClient({request,delayMs=700,maxPages=250,incomingTo}={}) {
    if (typeof request !== 'function') fail('A private API transport is required.');
    if (!whole(delayMs) || delayMs > 60000) fail('Invalid request pacing.');
    if (!whole(maxPages,true) || maxPages > 250) fail('Page limit must be between 1 and 250.');
    let lastRequest=0;
    async function fetch(path,params,signal) {
      checkAbort(signal);
      await wait(lastRequest ? Math.max(0,delayMs-(Date.now()-lastRequest)) : 0,signal);
      checkAbort(signal);
      lastRequest=Date.now();
      let data;
      try {data=await request(path,{...params},signal);}
      catch (error) {
        if (signal?.aborted || error?.name === 'AbortError') throw abortError();
        if (publicErrors.has(error)) throw error;
        fail('API request failed. Check key permissions and try again.');
      }
      checkAbort(signal);
      if (!data || typeof data !== 'object' || Array.isArray(data) || data.error) fail('API response data is unavailable.');
      return data;
    }
    async function listWars(signal) {
      const basic=await fetch('/faction/basic',{},signal);
      const factionId=basic.basic?.id;
      if (!whole(factionId,true)) fail('Faction response data is unavailable.');
      const data=await fetch('/faction/rankedwars',{limit:100},signal);
      if (!Array.isArray(data.rankedwars)) fail('Ranked war response data is unavailable.');
      const ids=new Set();
      const wars=data.rankedwars.map(raw=>{
        if (!raw || !whole(raw.id,true) || ids.has(raw.id) || !whole(raw.start,true) || !whole(raw.end) ||
            (raw.end !== 0 && raw.end < raw.start) || !Array.isArray(raw.factions) || raw.factions.length !== 2) {
          fail('Invalid ranked war response data.');
        }
        ids.add(raw.id);
        const ours=raw.factions.find(faction=>faction?.id === factionId);
        const opponent=raw.factions.find(faction=>faction?.id !== factionId);
        if (!ours || !opponent || !whole(opponent.id,true) || typeof opponent.name !== 'string') fail('Invalid ranked war faction data.');
        return {warId:raw.id,factionId,opponentId:opponent.id,opponentName:opponent.name,start:raw.start,end:raw.end};
      });
      return {factionId,wars};
    }
    // Official completed-war report: narrow, validated facts only. No raw API data is persisted.
    async function rankedFacts(scope,signal) {
      const fallback={caches:[],official:null};
      try {
        const data=await fetch(`/faction/${scope.warId}/rankedwarreport`,{},signal);
        const raw=data.rankedwarreport,factions=raw?.factions;
        if (!Array.isArray(factions)) return fallback;
        const own=factions.find(f=>f?.id===scope.factionId), items=own?.rewards?.items;
        const caches=Array.isArray(items)&&items.length<=100&&items.every(item=>item&&whole(item.id,true)&&whole(item.quantity)&&typeof item.name==='string')?
          items.map(({id,name,quantity})=>({id,name,quantity,price:0})):[];
        if(raw.id!==scope.warId||raw.start!==scope.start||raw.end!==scope.end||factions.length!==2||
          !own||!factions.some(f=>f?.id===scope.opponentId)||!whole(own.attacks)||!whole(own.score)||
          !Array.isArray(own.members)||!own.members.length||own.members.length>1000)return {caches,official:null};
        const members=[],ids=new Set();
        for(const m of own.members){
          if(!whole(m?.id,true)||ids.has(m.id)||!whole(m.attacks)||typeof m.score!=='number'||!Number.isFinite(m.score)||m.score<0)return {caches,official:null};
          ids.add(m.id);members.push({id:m.id,attacks:m.attacks,score:m.score});
        }
        if(members.reduce((sum,m)=>sum+m.attacks,0)!==own.attacks)return {caches,official:null};
        const t=raw.template;
        const neutral=new Set(['Day War','50% Reduced score requirement','50% Reduced Score Requirement']);
        const standard=raw.forfeit===false&&!!t&&(t.mode===null||t.mode==='Tug of War')&&Array.isArray(t.rules)&&t.rules.every(rule=>neutral.has(rule));
        return {caches,rival:opposition(factions.find(f=>f.id===scope.opponentId)),official:{scope:{...scope},mode:standard?'standard':'unsupported',faction:{id:own.id,attacks:own.attacks,score:own.score,members}}};
      } catch (error) {
        if (signal?.aborted || error?.name === 'AbortError') throw abortError();
        return fallback;
      }
    }
    function matchesReport(attacks,scope,official,exactScore=false) {
      if(!official)return false;
      const rows=WarPayoutDomain.aggregate(attacks,scope);
      const reported=new Map(official.faction.members.map(m=>[m.id,m]));
      const actual=new Map(rows.rows.map(m=>[m.id,m.hits]));
      if(rows.totals.hits!==official.faction.attacks||[...reported].some(([id,m])=>(actual.get(id)||0)!==m.attacks)||
          [...actual].some(([id,hits])=>hits>0&&!reported.has(id)))return false;
      if(!exactScore)return true;
      // Boundary proof needs both independent per-member counts AND decimal scores.
      const sums=new Map(),seen=new Map();
      const cents=exact;
      for(const a of attacks){
        const signature=JSON.stringify([a.started,a.ended,a.attacker?.id,a.attacker?.faction?.id,a.defender?.id,a.defender?.faction?.id,a.result,a.is_ranked_war,a.is_interrupted,a.respect_gain]);
        if(seen.has(a.id)){if(seen.get(a.id)!==signature)return false;continue;}seen.set(a.id,signature);
        if(a.attacker?.faction?.id!==scope.factionId||a.defender?.faction?.id!==scope.opponentId||a.is_ranked_war!==true||
           !D.outcome(a)||!D.scoring(a,scope)||a.ended<scope.start||
           (a.ended>scope.end&&!WarPayoutDomain.isConfirmedBoundary(a)))continue;
        const score=cents(a.respect_gain);if(score===null)return false;
        sums.set(a.attacker.id,(sums.get(a.attacker.id)||0n)+score);
      }
      if(![...reported].every(([id,m])=>cents(m.score)!==null&&cents(m.score)===(sums.get(id)||0n)))return false;
      const actualScore=[...sums.values()].reduce((sum,value)=>sum+value,0n);
      const displayed=cents(official.faction.score);if(displayed===null)return false;
      const difference=actualScore>displayed?actualScore-displayed:displayed-actualScore;
      // Detailed member scores may contain decimals even though faction score is an integer.
      return difference<1000000000n;
    }
    async function loadWar(war,signal,onProgress,evidence) {
      checkAbort(signal);
      if (!war || !whole(war.warId,true) || !whole(war.factionId,true) || !whole(war.opponentId,true) ||
          war.factionId === war.opponentId || !whole(war.start,true) || !whole(war.end)) fail('A valid selected war is required.');
      const live=war.end === 0;
      const scope={warId:war.warId,factionId:war.factionId,opponentId:war.opponentId,start:war.start,
        end:live ? Math.floor(Date.now()/1000) : war.end};
      if (scope.end < scope.start) fail('Invalid selected war window.');
      if(!live&&scope.end>Math.floor(Date.now()/1000))fail('The selected war has not finished.');
      const primary=new Map(),known=new Map();
      let pages=0,retried=false;
      function unique(rows,into){
        const before=into.size;
        for(const a of rows){
          const sig=signature(a);
          if(known.has(a.id)&&known.get(a.id)!==sig)fail('Conflicting duplicate attack in pagination. Refresh the report.');
          known.set(a.id,sig);
          if(!into.has(a.id))into.set(a.id,a);
        }
        return into.size-before;
      }
      async function scan(into,to,filter){
        let oldest;
        for(;;){
          const params={from:scope.start-1,to,sort:'DESC',limit:100,...(filter?{filters:filter}:{})};
          const get=async()=>{
            if(pages>=maxPages)fail('Attack page limit reached. Select a smaller or more recent war.');
            pages++;
            const response=inspectPage(await fetch('/faction/attacks',params,signal),params);
            if(typeof onProgress==='function'){
              try{onProgress({pages});}catch{fail('Loading progress failed.');}
            }
            checkAbort(signal);
            return response;
          };
          let {rows,prev}=await get();
          if(!rows.length&&prev!==null&&!retried){
            // Keep the time window intact. Never move past an empty continuation.
            cursor(prev,scope,to,params.limit,filter);
            retried=true;params.limit=97;
            ({rows,prev}=await get());
          }
          const fresh=unique(rows,into);
          if(!fresh){
            const lastSecond=oldest===to&&rows.length<params.limit&&rows.every(a=>a.ended===to);
            if(prev!==null||rows.length&&!lastSecond)fail('Stalled pagination data.');
          }
          if(prev===null)break;
          oldest=Math.min(...rows.map(a=>a.ended));
          to=cursor(prev,scope,to,params.limit,filter);
        }
      }
      await scan(primary,scope.end);
      if(!primary.size)fail('No attack logs are available for this war. Use expected counts for a planning estimate.');
      const facts=live?{caches:[],official:null}:await rankedFacts(scope,signal);
      const {official,rival}=facts;
      const outgoing=a=>a.attacker?.faction?.id===scope.factionId&&a.defender.faction?.id===scope.opponentId&&D.outcome(a)&&D.scoring(a,scope);
      const incoming=a=>D.incoming(a,scope)&&D.scoring(a,scope)&&a.ended<=scope.end+180;
      const original=[...primary.values()];
      const credited=new Map(original.filter(a=>incoming(a)&&D.outcome(a)).map(a=>[a.id,a]));
      let candidates=original.filter(a=>incoming(a)&&D.unusual(a));
      let countVerification=official?(matchesReport(original,scope,official,true)?'matched':'mismatch'):'unavailable';
      let boundaryCount=0,recoveredLosses=0,lossVerification=rival?'mismatch':'unavailable';
      const additional=new Map();
      if(!live&&official&&(countVerification==='mismatch'||rival&&credited.size<rival.hits)){
        const p={from:scope.end,to:scope.end+5,sort:'DESC',limit:100};
        // Only a bounded, complete page can corroborate a late finish.
        // A transport failure leaves the main log as an unverified preview.
        let response;
        try{response=await fetch('/faction/attacks',p,signal);}catch(e){if(e?.name==='AbortError')throw e;checkAbort(signal);}
        if(response){
          const {rows,prev}=inspectPage(response,p);
          if(rows.length===p.limit||prev!==null)fail('Incomplete closing seconds. Refresh the report.');
          const window=new Map();
          unique(rows,window);
          for(const a of window.values())if(!primary.has(a.id)&&a.ended>scope.end)additional.set(a.id,a);
          const late=[...additional.values()].filter(outgoing).map(D.confirmBoundary);
          if(late.length){
            if(matchesReport([...original,...late],scope,official,true)){
              for(const a of late)primary.set(a.id,a);
              boundaryCount=late.length;countVerification='matched';
            }else countVerification='mismatch';
          }
          candidates.push(...[...additional.values()].filter(a=>incoming(a)&&(D.outcome(a)||D.unusual(a))));
        }
      }
      // A loss belongs to the home defender. Do not infer defenders from a
      // numerical gap or pick a subset of ambiguous results that happens to fit.
      const fits=extra=>{
        if(!rival||credited.size+extra.length!==rival.hits)return false;
        let sum=0n;
        for(const a of [...credited.values(),...extra]){
          const gain=exact(a.respect_gain);
          if(gain===null)return false;
          sum+=gain;
        }
        return sum===rival.units;
      };
      // The closing sample can contain ordinary scoring wins. Reconcile
      // those first, before judging an ambiguous Special or Arrested result.
      const ordinaryLate=candidates.filter(D.outcome);
      if(rival&&fits([]))lossVerification='matched';
      else if(rival&&credited.size<rival.hits){
        if(ordinaryLate.length&&fits(ordinaryLate))candidates=ordinaryLate;
        if(!fits(candidates)&&pages<maxPages){
          const second=new Map();
          // Closed replays pin the first request to the captured ceiling
          // even if the clock ticked while the original scan completed.
          const ceiling=Math.min(scope.end+180,Math.floor(Date.now()/1000));
          if(incomingTo!==undefined&&(!whole(incomingTo,true)||incomingTo<scope.end||incomingTo>ceiling))
            fail('Invalid incoming replay window.');
          await scan(second,incomingTo??ceiling,'incoming');
          const extra=[...second.values()].filter(a=>!credited.has(a.id)&&incoming(a)&&(D.outcome(a)||D.unusual(a)));
          if([...credited.keys()].every(id=>second.has(id))&&candidates.every(a=>second.has(a.id)))candidates=extra;
        }
        if(fits(candidates)){
          for(const a of candidates)primary.set(a.id,D.confirmLoss(a));
          recoveredLosses=candidates.length;lossVerification='matched';
        }
      }
      const base=[...primary.values()],summary=D.aggregate(base,scope);
      if(lossVerification==='matched'&&summary.totals.losses!==rival.hits)fail('Loss evidence does not match the member rows.');
      const pendingLosses=lossVerification==='matched'?0:candidates.length;
      if(evidence)evidence.push(...base);
      const caches=evidence?[]:facts.caches;
      checkAbort(signal);
      return {scope,...summary,pages,scanned:primary.size,live,coverageStatus:'unverified',
        coverage:live ? 'Available attack-log draft — completeness unverified; provisional counts so far' :
          'Available attack-log draft — completeness unverified',caches,countPolicy:'ranked-v2',countVerification,boundaryCount,
        lossVerification,recoveredLosses,pendingLosses,official};
    }
    async function loadWarEvidence(war,signal,onProgress) {
      checkAbort(signal);
      // Never fetch a saved war with an unrelated faction key.
      if(war?.end===0){
        const latest=await listWars(signal);
        if(!whole(war?.factionId,true)||latest.factionId!==war.factionId)fail('Use a key from the selected war\u2019s faction.');
        const refreshed=latest.wars.find(w=>w.warId===war.warId);
        if(!refreshed||refreshed.factionId!==war.factionId||refreshed.opponentId!==war.opponentId||refreshed.start!==war.start)fail('Selected war details changed. Sync wars and select it again.');
        war=refreshed;
      }else{
        const basic=await fetch('/faction/basic',{},signal);
        if(!whole(war?.factionId,true)||basic.basic?.id!==war.factionId)fail('Use a key from the selected war\u2019s faction.');
      }
      const attacks=[];
      const draft=await loadWar(war,signal,onProgress,attacks);
      const {scope,live}=draft, chains=[], reports=[], issues=[];
      const baseAttackCount=attacks.length;
      const wiggle=5;
      if (!live) {
        try {
          const boundary=await fetch('/faction/attacks',{
            from:Math.max(scope.start-1,scope.end-wiggle),to:scope.end+wiggle,sort:'DESC',limit:100
          },signal);
          if (!Array.isArray(boundary.attacks) || boundary.attacks.length>100) throw new Error();
          attacks.push(...boundary.attacks.filter(x=>whole(x?.id,true)&&whole(x.ended)&&x.ended>scope.end&&x.ended<=scope.end+wiggle&&!attacks.some(a=>a.id===x.id)));
          if (boundary.attacks.length===100 || boundary._metadata?.links?.prev) issues.push('The post-war boundary sample may be incomplete.');
        } catch (error) { checkAbort(signal); issues.push('Post-war boundary data was unavailable.'); }
      }
      // Date filters are bounded. Coverage is never reported as complete from this request.
      try {
        const limit=100, data=await fetch('/faction/'+scope.factionId+'/chains',{
          from:Math.max(0,scope.start-86400),to:Math.min(Math.floor(Date.now()/1000),scope.end+604800),sort:'DESC',limit
        },signal);
        if (!Array.isArray(data.chains) || data.chains.length>limit) throw new Error();
        if (data.chains.length===limit || data._metadata?.links?.prev) issues.push('The chain-list sample may be incomplete.');
        chains.push(...data.chains.filter(c=>whole(c?.id,true)&&whole(c.start,true)&&whole(c.end,true)&&c.end>=c.start&&c.start<=scope.end&&c.end>=scope.start));
        const ids=[...new Set(chains.map(c=>c.id))];
        if (ids.length>8) issues.push('Milestone evidence is limited to eight overlapping chain reports.');
        for (const chainId of ids.slice(0,8)) {
          try {
            const detail=await fetch('/faction/'+chainId+'/chainreport',{},signal);
            if (detail.chainreport?.id!==chainId || detail.chainreport?.faction_id!==scope.factionId) throw new Error();
            reports.push(detail.chainreport);
          } catch (error) { checkAbort(signal); issues.push('Chain #'+chainId+' milestone details were unavailable.'); }
        }
      } catch (error) { checkAbort(signal); issues.push('Completed chain history was unavailable.'); }
      if (live) issues.push('Live war sample; active chains may not appear in completed history.');
      return {scope,attacks,baseAttackCount,chains,reports,issues,scanned:draft.scanned,pages:draft.pages,live,boundarySeconds:wiggle,official:draft.official,countPolicy:draft.countPolicy,countVerification:draft.countVerification,lossVerification:draft.lossVerification,recoveredLosses:draft.recoveredLosses,pendingLosses:draft.pendingLosses,boundaryCount:draft.boundaryCount};
    }
    return {listWars,loadWar,loadWarEvidence};
  }
  return {createClient,requestError};
})();

module.exports = {WarPayoutAPI};
