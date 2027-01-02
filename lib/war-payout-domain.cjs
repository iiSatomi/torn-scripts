'use strict';

// Pure, job-local calculations; no credentials, storage, network or raw attack archive.
const WarPayoutDomain = (() => {
  const fields = ['hits', 'losses', 'assists', 'stalemates', 'defends'];
  const wins = new Set(['Attacked', 'Mugged', 'Hospitalized']);
  // Public schema 6.13.8 lists Bounty but does not establish a faction-war win.
  // Keep it explicitly nonpaying until its semantics are documented.
  const known = new Set([...wins, 'Lost', 'Assist', 'Stalemate', 'Escape', 'Timeout', 'None', 'Interrupted', 'Bounty', 'Arrested', 'Looted', 'Special']);
  const max = BigInt(Number.MAX_SAFE_INTEGER);
  const boundaryProof=Symbol('reconciled ranked-war boundary');
  const confirmBoundary=attack=>({...attack,[boundaryProof]:true});
  const isConfirmedBoundary=attack=>attack?.[boundaryProof]===true;
  // Only the report reader can mark a scoring exception. No serialized
  // field from Torn, a prior cache or a transfer can supply this symbol.
  const lossProof=Symbol('reconciled incoming win');
  const confirmLoss=a=>({...a,[lossProof]:true});
  const outcome=a=>wins.has(a.result);
  const unusual=a=>a.result==='Special'||a.result==='Arrested';
  function scoring(a,scope){
    return a.is_ranked_war===true&&a.is_interrupted===false&&Number.isFinite(a.respect_gain)&&a.respect_gain>0&&
      Number.isSafeInteger(a.started)&&a.started>=scope.start&&a.started<=scope.end&&a.started<=a.ended;
  }
  function incoming(a,scope){
    return a.defender?.faction?.id===scope.factionId&&(a.attacker===null||a.attacker?.faction?.id===scope.opponentId);
  }
  const emptyCounts = () => Object.fromEntries(fields.map(key => [key, 0]));
  function integer(value, label, positive = false) {
    if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < (positive ? 1 : 0)) {
      throw new Error(`${label} must be a ${positive ? 'positive' : 'nonnegative'} safe whole number.`);
    }
    return value;
  }
  function safe(value, label) {
    if (value < 0n || value > max) throw new Error(`${label} exceeds safe whole-number limits.`);
    return Number(value);
  }
  const add = (left, right, label) => safe(BigInt(left) + BigInt(right), label);
  const multiply = (left, right, label) => safe(BigInt(left) * BigInt(right), label);
  function ratesFor(input) {
    const raw = input.rates ?? {};
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('Rates must be an object.');
    return Object.fromEntries(fields.map(key => [key, integer(raw[key] === undefined ? 0 : raw[key], `${key} rate`)]));
  }
  function roundedPercent(profit, percent) {
    // Convert the entered Number's decimal representation to a rational before
    // multiplying; even MAX_SAFE_INTEGER profit retains exact whole-dollar rounding.
    const [coefficient, exponentText] = percent.toString().split('e');
    const decimalPlaces = (coefficient.split('.')[1] || '').length;
    const exponent = Number(exponentText || 0) - decimalPlaces;
    let numerator = BigInt(coefficient.replace('.', ''));
    let denominator = 100n;
    if (exponent >= 0) numerator *= 10n ** BigInt(exponent);
    else denominator *= 10n ** BigInt(-exponent);
    return safe((BigInt(profit) * numerator * 2n + denominator) / (denominator * 2n), 'Faction cut');
  }
  function factionCosts(input) {
    if(input===undefined)return null;
    if(!input||typeof input!=='object'||Array.isArray(input))throw new Error('Invalid faction costs.');
    const xanax=integer(input.xanax??0,'Xanax cost'),prizeEach=integer(input.prizeEach??0,'Loss lottery prize'),
      winners=integer(input.winners??0,'Loss lottery winners'),other=integer(input.other??0,'Other costs');
    if(winners>1000)throw new Error('Loss lottery supports up to 1,000 winners.');
    if(Boolean(prizeEach)!==Boolean(winners))throw new Error('Enter both a loss lottery prize and winner count, or leave both at zero.');
    const description=typeof input.description==='string'?input.description.replace(/[\u0000-\u001f\u007f]/g,' ').trim().slice(0,120):'';
    const lottery=multiply(prizeEach,winners,'Loss lottery total');
    const expenses=add(add(xanax,lottery,'Faction expenses'),other,'Faction expenses');
    return {xanax,prizeEach,winners,lottery,other,description,expenses};
  }
  const reimbursementCategories=Object.freeze(['FHC','Energy can','Points refill','Xanax','Other']);
  function supplyReimbursements(raw){
    if(raw===undefined||raw===null)return {items:[],total:0,byMember:new Map(),byCategory:new Map()};
    if(!Array.isArray(raw)||raw.length>200)throw new Error('Use at most 200 approved reimbursement lines.');
    const items=[],byMember=new Map(),byCategory=new Map(),seen=new Set();let total=0;
    for(const item of raw){
      if(!item||typeof item!=='object'||Array.isArray(item)||!reimbursementCategories.includes(item.category))throw new Error('Choose a supported supply category.');
      const memberId=integer(item.memberId,'Reimbursement member ID',true),quantity=integer(item.quantity,'Reimbursement quantity',true),unitCost=integer(item.unitCost,'Reimbursement unit cost',true);
      const reference=typeof item.reference==='string'?item.reference.replace(/[\u0000-\u001f\u007f]/g,'').trim().slice(0,80):'';
      const token=JSON.stringify(reference?[memberId,item.category,reference.toLowerCase()]:[memberId,item.category,quantity,unitCost]);
      if(seen.has(token))throw new Error('Duplicate reimbursement line. Combine quantities or use distinct receipt references.');seen.add(token);
      const amount=multiply(quantity,unitCost,'Supply reimbursement'); if(item.amount!==undefined&&item.amount!==amount)throw new Error('Reimbursement amount does not match quantity and cost.');
      total=add(total,amount,'Total reimbursements');byMember.set(memberId,add(byMember.get(memberId)||0,amount,'Member reimbursement'));byCategory.set(item.category,add(byCategory.get(item.category)||0,amount,'Category reimbursement'));
      items.push({memberId,category:item.category,quantity,unitCost,reference,amount});
    }
    return {items,total,byMember,byCategory};
  }
  function roundingMode(value){if(value===undefined||value==='off')return 'off';if(value!=='up'&&value!=='down')throw new Error('Invalid global rounding mode.');return value;}
  function roundWarPay(value,mode){mode=roundingMode(mode);integer(value,'War earnings');if(mode==='off'||!value)return value;const step=100000n,v=BigInt(value);return safe((mode==='up'?(v+step-1n)/step:v/step)*step,'Rounded war earnings');}
  function incomeDetails(input){
    if(input===undefined)return null;if(!input||typeof input!=='object'||Array.isArray(input))throw new Error('Invalid proceeds breakdown.');
    const income=Object.fromEntries(['cacheSales','opponentPayment','opponentReimbursement','otherProceeds'].map(k=>[k,integer(input[k]??0,k)]));
    return {...income,total:Object.values(income).reduce((a,b)=>add(a,b,'Total proceeds'),0)};
  }
  function budget(input, profit, preview=false) {
    integer(profit, 'Profit');
    const mode = input.cutMode === undefined ? 'amount' : input.cutMode;
    const value = input.cutValue === undefined ? 0 : input.cutValue;
    const income=incomeDetails(input.income);
    if(income&&(income.total!==profit||(input.cacheSales!==undefined&&input.cacheSales!==income.cacheSales)))throw new Error('Proceeds breakdown does not match total proceeds.');
    const cacheSales=integer(income?.cacheSales??input.cacheSales??profit,'Cache sales');
    if(cacheSales>profit)throw new Error('Cache sales cannot exceed total war proceeds.');
    let cut;
    if (mode === 'percent') {
      if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 100) {
        throw new Error('Cut percent must be between 0 and 100.');
      }
      cut = roundedPercent(cacheSales, value);
    } else if ((mode === 'amount' || mode === 'fixed')) cut = integer(value, 'Faction cut');
    else throw new Error('Cut mode must be amount or percent.');
    const costs=factionCosts(input.costs);
    const factionTotal=add(cut,costs?.expenses??0,'Total faction costs');
    if (!preview && cut > profit) throw new Error('Faction cut cannot exceed profit.');
    if (!preview && factionTotal>profit) throw new Error('Faction costs exceed war proceeds by $'+(factionTotal-profit).toLocaleString('en-US')+'.');
    return {profit, cut, pool:profit-factionTotal,...(costs?.expenses?{costs}:{}),...(cacheSales!==profit||income?{cacheSales}:{}),...(income?{income}:{} )};
  }
  function createAggregator(rawScope) {
    if (!rawScope || typeof rawScope !== 'object') throw new Error('A selected war scope is required.');
    const scope = Object.fromEntries(['warId', 'factionId', 'opponentId', 'start', 'end'].map(key =>
      [key, integer(rawScope[key], `Scope ${key}`, ['warId', 'factionId', 'opponentId'].includes(key))]));
    if (scope.factionId === scope.opponentId || scope.start > scope.end) throw new Error('Invalid war scope.');
    const seen = new Set(), members = new Map(), totals = emptyCounts();
    let excluded = 0, unattributed = 0, unknownResults = 0;
    function reject(reason) {
      excluded = add(excluded, 1, 'Excluded count');
      if (reason === 'unattributed') unattributed = add(unattributed, 1, 'Unattributed count');
      if (reason === 'unknown') unknownResults = add(unknownResults, 1, 'Unknown result count');
    }
    function credit(member, category) {
      const id = integer(member?.id, 'Participating player ID', true);
      if (!members.has(id)) members.set(id, {id, name:typeof member.name === 'string' && member.name ? member.name : `Player ${id}`, ...emptyCounts()});
      const row = members.get(id);
      row[category] = add(row[category], 1, `${category} count`);
      totals[category] = add(totals[category], 1, `Total ${category}`);
    }
    function addAttacks(attacks) {
      if (!Array.isArray(attacks)) throw new Error('Attacks must be an array.');
      for (const attack of attacks) {
        const id = integer(attack?.id, 'Attack ID', true);
        if (seen.has(id)) continue;
        const ended = integer(attack.ended, 'Attack completion timestamp');
        seen.add(id);
        // A winning attack may finish a few seconds after Torn records the war end.
        // The API layer only includes these bounded rows after final-report reconciliation.
        const late=isConfirmedBoundary(attack)&&ended>scope.end&&ended<=scope.end+5&&Number.isSafeInteger(attack.started)&&attack.started>=scope.start&&attack.started<=scope.end&&wins.has(attack.result)&&attack.is_ranked_war===true;
        const confirmed=attack[lossProof]===true&&incoming(attack,scope)&&scoring(attack,scope)&&
          (outcome(attack)||unusual(attack))&&ended<=scope.end+180;
        if (ended < scope.start || (ended > scope.end&&!late&&!confirmed)) { reject(); continue; }
        const attackerFaction = attack.attacker?.faction?.id;
        const defenderFaction = attack.defender?.faction?.id;
        const offensive = attackerFaction === scope.factionId && defenderFaction === scope.opponentId;
        const hiddenDefensive = attack.attacker === null && defenderFaction === scope.factionId && attack.is_ranked_war === true;
        const defensive = defenderFaction === scope.factionId && (attackerFaction === scope.opponentId || hiddenDefensive);
        if (!offensive && !defensive) {
          reject(attack.attacker === null && defenderFaction === scope.factionId ? 'unattributed' : undefined);
          continue;
        }
        if (!known.has(attack.result)) { reject('unknown'); continue; }
        // A matched opponent alone is not enough: require Torn's explicit ranked-war flag.
        if (attack.is_ranked_war!==true) { reject(); continue; }
        // Scoring win/loss only: zero-respect/raced/unfinished attacks earn no hit pay.
        if (outcome(attack) && !scoring(attack,scope)) { reject(); continue; }
        let category;
        if (offensive) {
          if (wins.has(attack.result)) category = 'hits';
          else if (attack.result === 'Assist') category = 'assists';
          else if (attack.result === 'Stalemate') category = 'stalemates';
        } else if (outcome(attack)||confirmed) category = 'losses';
        else if (attack.result === 'Lost') category = 'defends';
        if (category) credit(offensive ? attack.attacker : attack.defender, category);
        else reject();
      }
    }
    function snapshot() {
      return {rows:[...members.values()].map(row => ({...row})).sort((a,b) => a.id - b.id),
        totals:{...totals}, excluded, unattributed, unknownResults};
    }
    return {add:addAttacks, snapshot};
  }
  function aggregate(attacks, scope) {
    const aggregator = createAggregator(scope);
    aggregator.add(attacks);
    return aggregator.snapshot();
  }
  function calculate(input, rows) {
    if (!input || typeof input !== 'object') throw new Error('Calculation inputs are required.');
    if (!Array.isArray(rows)) throw new Error('Member rows must be an array.');
    const amounts = budget(input, input.profit), rates = ratesFor(input), ids = new Set();
    const reimburse=supplyReimbursements(input.reimbursements),rounding=roundingMode(input.rounding);let total=0,warPayTotal=0,rawWarTotal=0;
    const calculated = rows.map(raw => {
      const id = integer(raw?.id, 'Player ID', true);
      if (ids.has(id)) throw new Error('Duplicate player ID.');
      ids.add(id);
      const row = {id, name:typeof raw.name === 'string' ? raw.name : `Player ${id}`};
      let payout = 0;
      for (const key of fields) {
        row[key] = integer(raw[key] === undefined ? 0 : raw[key], `${key} count`);
        payout = add(payout, multiply(row[key], rates[key], `${key} payout`), 'Player payout');
      }
      const rawWarPay=payout,warPay=roundWarPay(rawWarPay,rounding),reimbursement=reimburse.byMember.get(id)||0;
      rawWarTotal=add(rawWarTotal,rawWarPay,'Raw war earnings');warPayTotal=add(warPayTotal,warPay,'War earnings');payout=add(warPay,reimbursement,'Member total payout');
      total = add(total, payout, 'Total payout');
      return {...row,payout,...(reimburse.items.length?{reimbursement,warPay}:{}),...(rounding!=='off'?{rawWarPay,warPay,roundingAdjustment:warPay-rawWarPay}:{})};
    }).sort((a,b) => b.payout - a.payout || a.id - b.id);
    if([...reimburse.byMember.keys()].some(id=>!ids.has(id)))throw new Error('Reimbursement member is not in the selected war report.');
    return {...amounts,total,leftover:amounts.pool-total,rows:calculated,rates,...(reimburse.items.length?{reimbursements:reimburse.items,reimbursementTotal:reimburse.total,warPayTotal}:{}),...(rounding!=='off'?{rounding,warPayTotal,roundingAdjustment:warPayTotal-rawWarTotal}:{})};
  }
  function reserveOtherPayouts(rates,counts){
    let reserved=0;
    for(const key of fields.slice(1)){
      const count=counts[key]===undefined&&rates[key]===0?0:integer(counts[key],key+' count');
      reserved=add(reserved,multiply(count,rates[key],key+' reservation'),'Reserved payouts');
    }
    return reserved;
  }
  function solveBudget(input,counts,direction,memberRows){
    if(!['rate','cut'].includes(direction))throw new Error('Choose a budget calculation.');
    const rates=ratesFor(input),hits=integer(counts?.hits,'Eligible war hits',true);
    const reimb=supplyReimbursements(input.reimbursements),rounding=roundingMode(input.rounding);
    const reserved=add(reserveOtherPayouts(rates,counts),reimb.total,'Reserved other payouts and reimbursements');
    if(rounding!=='off'){
      if(!Array.isArray(memberRows)||!memberRows.length||memberRows.reduce((sum,r)=>add(sum,integer(r.hits??0,'Member hits'),'Hits'),0)!==hits)throw new Error('Global rounding requires loaded member counts.');
      const baseline=budget(direction==='cut'?{...input,cutMode:'amount',cutValue:0}:input,input.profit,true);
      const compute=rate=>calculate({...input,cutMode:'amount',cutValue:baseline.cut,rates:{...rates,hits:rate}},memberRows).total;
      if(baseline.pool<0)return {shortfall:-baseline.pool,reserved,hitRate:null,cut:null};
      if(direction==='cut'){
        const committed=compute(rates.hits),available=baseline.pool-committed;
        if(available<0)return {shortfall:-available,reserved,hitRate:rates.hits,cut:null};
        return {shortfall:0,reserved,hitRate:rates.hits,cut:available,remainder:0,input:{...input,cutMode:'amount',cutValue:available,rates}};
      }
      const fixed=compute(0);if(fixed>baseline.pool)return {shortfall:fixed-baseline.pool,reserved,hitRate:null,cut:baseline.cut};
      // The bound allows each rounded-down member up to 99,999 forgiven dollars.
      let lo=0n,hi=(BigInt(baseline.pool)+100000n*BigInt(memberRows.length))/BigInt(hits)+1n;if(hi>max)hi=max;
      while(lo<hi){const mid=(lo+hi+1n)/2n;let fits=false;try{fits=compute(Number(mid))<=baseline.pool;}catch(_){fits=false;}if(fits)lo=mid;else hi=mid-1n;}
      const hitRate=Number(lo),spent=compute(hitRate);
      return {shortfall:0,reserved,hitRate,cut:baseline.cut,remainder:baseline.pool-spent,input:{...input,rates:{...rates,hits:hitRate}}};
    }
    if(direction==='rate'){
      const amounts=budget(input,input.profit,true),available=amounts.pool-reserved;
      if(available<0)return {shortfall:-available,reserved,hitRate:null,cut:amounts.cut};
      const hitRate=Number(BigInt(available)/BigInt(hits));
      return {shortfall:0,reserved,hitRate,cut:amounts.cut,remainder:available-multiply(hitRate,hits,'Hit payouts'),
        input:{...input,rates:{...rates,hits:hitRate}}};
    }
    const baseline=budget({...input,cutMode:'amount',cutValue:0},input.profit,true);
    const committed=add(reserved,multiply(rates.hits,hits,'Hit payouts'),'Player payouts');
    const available=baseline.pool-committed;
    if(available<0)return {shortfall:-available,reserved,hitRate:rates.hits,cut:null};
    return {shortfall:0,reserved,hitRate:rates.hits,cut:available,remainder:0,
      input:{...input,cutMode:'amount',cutValue:available,rates}};
  }
  function estimate(input, counts) {
    if (!input || typeof input !== 'object' || !counts || typeof counts !== 'object') throw new Error('Estimate inputs and counts are required.');
    let profit = 0;
    if (input.cacheTotal !== undefined) profit = integer(input.cacheTotal, 'Estimated cache total');
    else {
      if (!Array.isArray(input.caches)) throw new Error('Estimated cache total or cache rows are required.');
      for (const cache of input.caches) {
        const quantity = integer(cache?.quantity, 'Cache quantity'), price = integer(cache?.price, 'Cache price');
        profit = add(profit, multiply(quantity, price, 'Cache value'), 'Estimated cache total');
      }
    }
    const amounts = budget(input, profit), rates = ratesFor(input);
    const hits = integer(counts.hits, 'Hit count');
    if(roundingMode(input.rounding)!=='off')throw new Error('Global rounding is available with actual proceeds and loaded member counts.');
    const reserved=add(reserveOtherPayouts(rates,counts),supplyReimbursements(input.reimbursements).total,'Reserved payouts');
    const available = amounts.pool - reserved;
    const shortfall = Math.max(0, -available);
    const rate = shortfall || hits === 0 ? null : Math.floor(available / hits);
    const remainder = shortfall ? 0 : rate === null ? available : available - multiply(rate, hits, 'Estimated hit payouts');
    return {...amounts, reserved, rate, remainder, shortfall};
  }
  function csv(result, context = {}) {
    if (!result || !Array.isArray(result.rows)) throw new Error('A calculated player report is required.');
    const lines = [];
    function cell(value) {
      let text = String(value ?? '');
      if (!(typeof value==='number' && Number.isFinite(value)) && (/^[\s\u0000-\u001f]*[=+\-@]/.test(text) || /^[\t\r\n]/.test(text))) text = `'${text}`;
      return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
    }
    const line = values => lines.push(values.map(cell).join(','));
    const visited = new Set();
    let metadataCount = 0;
    function metadata(value, path, depth) {
      if (depth > 8 || metadataCount >= 500) return;
      if (value && typeof value === 'object') {
        if (visited.has(value)) return;
        visited.add(value);
        for (const [key, child] of Object.entries(value)) {
          if (/(key|secret|password|token|cookie|authorization|credential|request|url|body)/i.test(key)) continue;
          metadata(child, path ? `${path}.${key}` : key, depth + 1);
        }
        visited.delete(value);
      } else if (typeof value === 'string' || typeof value === 'boolean' || (typeof value === 'number' && Number.isFinite(value))) {
        // Unknown caller metadata must not smuggle credential-bearing URLs.
        if (typeof value === 'string' && /(?:[?&](?:key|token|secret|password|api_key)=|https?:\/\/[^\s/]+@)/i.test(value)) return;
        metadataCount++;
        line([path, typeof value === 'string' ? value.slice(0, 2048) : value]);
      }
    }
    line(['War payout calculation']);
    metadata(context, '', 0);
    for (const key of ['profit', 'cut', 'pool', 'total', 'leftover']) line([key, result[key]]);
    if(result.cacheSales!==undefined)line(['cacheSales',result.cacheSales]);
    if(result.income)for(const k of ['opponentPayment','opponentReimbursement','otherProceeds'])line(['income.'+k,result.income[k]]);
    if(result.reimbursements?.length){line(['reimbursementTotal',result.reimbursementTotal]);line(['warPayTotal',result.warPayTotal]);}
    if(result.rounding){line(['rounding',result.rounding]);line(['roundingAdjustment',result.roundingAdjustment]);}
    if(result.costs){
      for(const key of ['xanax','prizeEach','winners','lottery','other','description','expenses'])line(['costs.'+key,result.costs[key]]);
      line(['factionCostsTotal',result.cut+result.costs.expenses]);
    }
    for (const key of fields) line([`rates.${key}`, result.rates?.[key] ?? 0]);
    line([]);
    const columns = ['id','name',...fields,...(result.rounding?['rawWarPay','roundingAdjustment']:[]),...(result.reimbursements?.length||result.rounding?['warPay']:[]),...(result.reimbursements?.length?['reimbursement']:[]),'payout'];
    const cutoff=context.scoreCutoff;
    const hasCutoff=!!cutoff&&typeof cutoff.memberCounts==='object'&&cutoff.memberCounts!==null;
    line([...columns,...(hasCutoff?['pastScoreNotPaid']:[])]);
    for (const row of result.rows) line([...columns.map(key => row[key]),...(hasCutoff?[cutoff.memberCounts[row.id]??0]:[])]);
    if(result.reimbursements?.length){line([]);line(['Approved supply reimbursements (private details)']);line(['memberId','category','quantity','unitCost','amount','reference']);for(const r of supplyReimbursements(result.reimbursements).items)line([r.memberId,r.category,r.quantity,r.unitCost,r.amount,r.reference]);}
    return lines.join('\r\n');
  }
  return {supplyReimbursements,reimbursementCategories,roundWarPay,roundingMode,incomeDetails,aggregate, createAggregator, calculate, estimate, csv, factionCosts, budget, solveBudget, confirmBoundary, isConfirmedBoundary, confirmLoss, outcome, unusual, scoring, incoming};
})();

module.exports = { WarPayoutDomain };
