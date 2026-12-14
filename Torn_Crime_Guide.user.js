// ==UserScript==
// @name         Torn Crime Guide
// @namespace    torn-crime-guide-private
// @version      0.13.0-beta.90
// @description  Crimes 2.0 advice and an optional one-input, one-native-action shortcut. No timers, requests, or retries for actions.
// @match        https://www.torn.com/page.php?sid=crimes*
// @match        https://www.torn.com/loader.php?sid=crimes*
// @updateURL    https://raw.githubusercontent.com/iiSatomi/torn-scripts/test/auto-crimes/Torn_Crime_Guide.user.js
// @downloadURL  https://raw.githubusercontent.com/iiSatomi/torn-scripts/test/auto-crimes/Torn_Crime_Guide.user.js
// @grant        none
// @run-at       document-end
// ==/UserScript==
(function () {
  'use strict';
  const BUILD_VERSION='0.13.0-beta.90';
  // Sources are the corresponding pages at wiki.torn.com. Advice is not calibrated odds.
  const profiles = {
    searchforcash:['Search For Cash','Search_For_Cash',
      'Start with unlocked locations showing the most favorable current conditions.',
      'Compare conditions across every unlocked location and watch for eligible uniques.',
      'Consider an eligible unique at a less favorable location. Do not assume more XP.'],
    bootlegging:['Bootlegging','Bootlegging',
      'Copy with a computer and blanks if stock is low. Sell only when finished stock exists.',
      'Build a broad DVD stock before selling. Queued discs are not finished stock.',
      'Treat online store setup as a separate project: skill 50, required education, computer and cash.'],
    graffiti:['Graffiti','Graffiti',
      'Use the same unlocked district and usable paint to build local reputation.',
      'Keep building your chosen district or deliberately advance a separate district goal.',
      'Pursue a district unlock or unique only when its reputation, skill and gear requirements are met.'],
    shoplifting:['Shoplifting','Shoplifting',
      'Rotate to shops with lower notoriety. Avoid Jewelry and Big Al\u2019s for routine progression.',
      'Compare current notoriety and security together; good conditions can change between attempts.',
      'Consider a harder shop for a specific reward when notoriety is low. Disabled security is not a guarantee.'],
    pickpocketing:['Pickpocketing','Pickpocketing',
      'Prefer a documented easier target that is still present.',
      'Prefer guide-backed moderate targets and favorable status; fall back to a safer mark.',
      'Harder marks require known skill and a favorable status. Cyclists and officers are not routine training targets.'],
    cardskimming:['Card Skimming','Card_Skimming',
      'Review active devices before installing more. Recover only a live device that Torn allows you to recover.',
      'Compare recoverable stock with a new install. Tools, live deployment count and location unlocks matter.',
      'Sell only intentionally: a critical failure can cost the entire stored card-details balance.'],
    burglary:['Burglary','Burglary',
      'Start with a property marked All Clear. Otherwise case a target, or scout if there are none.',
      'Case promising properties and check the confidence still shown. Targets and confidence can expire.',
      'Review a direct attempt at less-than-full confidence only deliberately; higher risk has no proven XP edge.'],
    hustling:['Hustling','Hustling',
      'Check whether you have an audience. Consider setup for an empty crowd, not a blind cash wager.',
      'Read crowd interest and suspicion before choosing a setup or wager.',
      'Treat a larger wager as money at risk, not an XP strategy. Review the actual stake before choosing.'],
    disposal:['Disposal','Disposal',
      'Selecting an in-game option is separate from committing the job.',
      'Check the exact job and cost in Torn before committing.',
      'There is only one in-game attempt per job.'],
    cracking:['Cracking','Cracking',
      'Check the current password stage and any rig limits. Finishing a revealed password still carries risk.',
      'Review already-started jobs before opening more. Compare remaining steps and nerve.',
      'Review potential final-attempt losses before choosing. This guide never guesses a password.'],
    forgery:['Forgery','Forgery',
      'Continue one ready project you chose, after verifying materials and cooldown.',
      'Compare the next ready step, not just the recipe unlock level.',
      'Choose higher-cost projects only with chosen supplies and goal; critical failures can undo progress.'],
    scamming:['Scamming','Scamming',
      'Consider Capitalize when a target is in its green payout zone and Torn offers it.',
      'The projected landing range and the current marker are different.',
      'This guide never picks a reply or moves your marker.'],
    arson:['Arson','Arson',
      'Consider a ready Collect action. For other stages, read the current in-game job objective.',
      'Plan around the live job requirements, not skill alone.',
      'Review special or incomplete job objectives manually. No general ignition or follow-up recommendation.']
  };
  const names = ['Safe','Medium','Risky'];
  // Relative tiers and mark-specific observations from Emforus's field guide.
  // These are not success rates or Torn unlock thresholds.
  const targetGroups = [
    ['drunk man','drunk woman','elderly man','elderly woman','homeless person','junkie'],
    ['classy lady','laborer','postal worker','student','young man','young woman'],
    ['rich kid','sex worker','thug'],
    ['businessman','businesswoman','jogger','gang member','mobster'],
    ['cyclist'],['police officer']
  ];
  const markCue=new Set(['walking','on phone','on the phone','listening to music','distracted','running','loitering','begging','stumbling','soliciting']);
  const markBuild=new Set(['skinny','average','athletic','muscular','heavyset']);
  // PDA title may include the same mark's display timer. Do not treat
  // arbitrary suffixes or other extension annotations as game evidence.
  function pocketTitleWithTimer(raw){
    const name=String(raw||'').trim().replace(/\s+/g,' ');
    const parts=/^([a-z]+(?: [a-z]+)*?)\s*((?:[1-9]\d?m(?: ?(?:0|[1-5]?\d)s)?|(?:0|[1-5]?\d)s))$/i.exec(name);
    return parts&&targetGroups.some(group=>group.includes(normalize(parts[1])))?parts[1]:'';
  }
  function pocketPhysicalBuild(raw){
    const parts=/^(skinny|average|athletic|muscular|heavyset) [1-8]'(?:[0-9]|1[01])" [1-9]\d{1,2} lbs$/i.exec(String(raw||'').trim().replace(/\s+/g,' '));
    return parts?normalize(parts[1]):'';
  }
  function pocketEvidence(raw){
    const cues=(raw||[]).map(c=>normalize(c).replace(/[.!]$/,''));
    const state=new Set(cues.map(s=>s.replace(/^(?:target )?status: /,'').replace(/^on the phone$/,'on phone')).filter(s=>markCue.has(s)));
    const looks=cues.map(s=>s.replace(/^(?:(?:target )?build: |target is )/,''));
    const build=new Set(cues.map(s=>s.replace(/^(?:target )?build: /,'')).filter(s=>markBuild.has(s)));
    const contradicts=looks.some(s=>s.startsWith('not ')&&build.has(s.slice(4)));
    return {state,build,contradicts};
  }
  function choosePocket(rows,mode,skill){
    const groups=mode===2?[3,2,1,0]:mode===1?[1,0]:[0];
    const score=row=>{
      const name=normalize(row.label),tier=targetGroups.findIndex(g=>g.includes(name));
      const order=groups.indexOf(tier);
      if(order<0||row.action!=='pickpocket')return null;
      const cues=(row.cues||[]).map(normalize);
      if(cues.some(s=>/^(?:status: )?(?:locked|expired|unavailable|busy|not enough nerve|action pending)(?:[.!]|: .+)?$/.test(s)))return null;
      const {state,build,contradicts}=pocketEvidence(row.cues);
      if(state.size>1||build.size>1||contradicts)return null;
      const is=s=>state.has(s),body=s=>build.has(s);
      if((['drunk man','drunk woman'].includes(name)&&is('distracted'))||
        (name==='drunk man'&&body('muscular'))||
        (['homeless person','junkie'].includes(name)&&is('loitering'))||
        (['junkie','thug','gang member'].includes(name)&&body('muscular'))||
        name==='laborer'&&is('distracted')||name==='student'&&body('athletic')||
        ['businessman','businesswoman'].includes(name)&&is('walking')||
        name==='businessman'&&body('skinny'))return null;
      const favored=(['young man','young woman','student','sex worker','businessman','businesswoman'].includes(name)&&is('on phone'))||
        (name==='thug'&&is('running')&&!body('muscular'))||
        (name==='gang member'&&is('loitering')&&build.size===1&&!body('muscular'))||
        (name==='homeless person'&&is('begging'))||(name==='junkie'&&is('stumbling'));
      // Gate the harder tiers on known skill and a guide-backed favorable state.
      if(tier>=2&&(!(Number.isFinite(skill)&&skill>=(tier===2?35:65))||!favored))return null;
      const caution=name==='classy lady'&&!body('heavyset')?1:0;
      return {row,order,favored:Number(favored),caution};
    };
    return rows.map(score).filter(Boolean).sort((a,b)=>a.order-b.order||a.caution-b.caution||
      b.favored-a.favored)[0]?.row||null;
  }
  const cashNames = new Set(['trash','junkyard','subway','beach','cemetery','fountain','search the trash','search the junkyard','search the subway','search the beach','search the cemetery','search the fountain']);
  const normalize = s => String(s || '').trim().replace(/\s+/g,' ').toLowerCase();
  const shopHigh = new Set(['jewelry store',"big al's gun shop"]);
  const skillNotes={
    searchforcash:[[75,'Fountain requires Search for Cash skill 75.']],
    bootlegging:[[50,'Online store setup unlocks at skill 50; the course and supplies still matter.']],
    cardskimming:[[25,'Gas Station unlocks at 25.'],[50,'Airport unlocks at 50.'],[75,'Casino unlocks at 75.'],[100,'Bank unlocks at 100.']],
    cracking:[[25,'Rig chassis unlocks at 25.']],
    hustling:[[60,'Shill unlocks at 60.'],[80,'Pickpocket Affiliate unlocks at 80.']],
    scamming:[[20,'The next campaign unlocks at 20.'],[40,'The next campaign unlocks at 40.'],[60,'The next campaign unlocks at 60.'],[80,'The next campaign unlocks at 80.']]
  };
  function parseSkill(value){
    const text=String(value??'').trim();
    if(!/^\d{1,3}(?:\.\d+)?$/.test(text))return null;
    const skill=Number(text);
    return skill>=1&&skill<=100?skill:null;
  }
  function checkSkillInput(input){
    const raw=String(input?.value??'').trim(),level=parseSkill(raw);
    return {level,invalid:input?.validity?.badInput===true || (raw!=='' && level===null)};
  }
  // Each verb denotes only the current visible native control. Navigation, shop
  // purchases, setup switches, and generic Confirm/Continue are not action verbs.
  const actionVerbs={
    searchforcash:'search',bootlegging:'copy dvds|sell counterfeit dvds|set up online store|collect funds',graffiti:'spray|spray paint|tag',
    shoplifting:'shoplift',pickpocketing:'pickpocket',cardskimming:'install skimmer|recover skimmer|sell card details',
    burglary:'burglarize|case|scout|focused scout',hustling:'gather audience|demonstrate|hype',
    disposal:'dispose',
    cracking:'reveal|brute force|crack',forgery:'begin forgery|continue forgery|work on forgery',
    scamming:'capitalize|respond',arson:'collect|inquire|breach|place|ignite|stoke|dampen'
  };
  const verbs=Object.fromEntries(Object.entries(actionVerbs).map(([k,v])=>[k,new RegExp('^('+v+')(?: \\(\\d{1,2}(?: (?:n|nerve))?\\))?$')]));
  // Keep these recommendations separate from PIN mode; most multi-step states
  // are not safely derivable from skill or even from an enabled button alone.
  const eligibleStage={
    bootlegging:c=>c.action==='copy dvds'&&c.cues.includes('blanks ready'),
    graffiti:c=>['spray','spray paint','tag'].includes(c.action)&&c.cues.includes('selected district'),
    cardskimming:c=>c.action==='recover skimmer'&&c.cues.includes('ready to recover'),
    hustling:c=>c.action==='gather audience'&&c.cues.includes('audience: 0'),
    cracking:c=>['reveal','brute force'].includes(c.action)&&c.cues.includes('in progress')&&c.cues.includes('unrevealed characters'),
    forgery:c=>['continue forgery','work on forgery'].includes(c.action)&&c.cues.includes('supplies ready')&&c.cues.includes('in progress'),
  };
  function liveSearchControl(label,nativeCommit) {
    if(!nativeCommit)return null;
    const normalized=normalize(label);
    const match=normalized.match(/^search(?:, ([1-9]\d?) unique outcomes?)?, 2 nerve$/);
    return match ? {action:'search',unique:!!match[1]} : null;
  }
  const observedCommit={
    searchforcash:{search:[2,'search']},bootlegging:{copy:[2,'copy dvds'],sell:[5,'sell counterfeit dvds'],'sell counterfeit dvds':[5,'sell counterfeit dvds']},
    graffiti:{spray:[3,'spray']},shoplifting:{shoplift:[4,'shoplift']},
    pickpocketing:{pickpocket:[5,'pickpocket']},cardskimming:{install:[6,'install skimmer'],recover:[4,'recover skimmer']},
    burglary:{scout:[3,'scout'],case:[2,'case'],burglarize:[6,'burglarize'],'focused scout':[9,'focused scout']},hustling:{gather:[4,'gather audience'],demo:[2,'demonstrate'],demonstrate:[2,'demonstrate'],hype:[2,'hype']},
    forgery:{'begin project':[0,'begin forgery'],'continue forgery':[5,'continue forgery'],'work on forgery':[5,'work on forgery']},
    cracking:{'brute force':[7,'brute force'],crack:[5,'crack']},scamming:{capitalize:[3,'capitalize']},arson:{inquire:[0,'inquire'],breach:[3,'breach'],collect:[2,'collect']}
  };
  function observedCrimeControl(label,key,nativeCommit){
    if(key==='disposal')return disposalControl(label,nativeCommit);
    if(!nativeCommit || !Object.prototype.hasOwnProperty.call(observedCommit,key))return null;
    const match=normalize(label).match(/^([a-z]+(?: [a-z]+)*)(?:, ([1-9]\d?) unique outcomes?)?, (\d{1,2}) nerve$/);
    if(!match||!Object.prototype.hasOwnProperty.call(observedCommit[key],match[1]))return null;
    const [cost,action]=observedCommit[key][match[1]];
    return Number(match[3])===cost?{action,unique:!!match[2]}:null;
  }
  const shortcutFingerprint = choice => choice && JSON.stringify([
    choice.action,choice.label,choice.condition,choice.notoriety,choice.unique,choice.cues,choice.nerve,choice.nativeCommit,choice.method,choice.methodSelected,choice.beachTide,choice.nativeUnique]);
  // Bind deliberate input to the recommendation shown when the user started
  // the gesture, not whatever a later DOM redraw happens to recommend.
  function beginGesture(expected,kind,id){
    if(!expected?.choice?.button||(kind!=='pointer'&&kind!=='keyboard'))return null;
    return {kind,id,released:false,expected:{
      key:expected.key,rawRoute:expected.rawRoute,slot:expected.slot??'do',choice:{...expected.choice,cues:[...(expected.choice.cues||[])]}
    }};
  }
  function releaseGesture(intent,id,inside){
    return intent?.kind==='pointer'&&intent.id===id&&inside?{...intent,released:true}:null;
  }
  function gestureExpected(intent,detail){
    if(!intent?.expected)return null;
    if(detail===0&&intent.kind==='keyboard')return intent.expected;
    if(detail===1&&intent.kind==='pointer'&&intent.released)return intent.expected;
    return null;
  }
  function canDispatch({trusted,detail=0,focused,modal,pending,recent,expected,current,routeKey,rawRoute,slot='do'}) {
    return trusted===true && detail<=1 && focused===true && !modal && !pending && !recent &&
      !!expected && !!current && !!routeKey && expected.key===routeKey && expected.rawRoute===rawRoute && (expected.slot??'do')===slot &&
      !!current.button && expected.choice.button===current.button &&
      shortcutFingerprint(expected.choice)===shortcutFingerprint(current);
  }
  function recommend(members, mode, kind, skill=null) {
    if (kind==='searchforcash') {
      // Torn's % is a displayed location condition, not individual success odds.
      return [...members].filter(c=>Number.isFinite(c.condition) && c.condition>=0 && c.condition<=100 &&
        (skill===null||skill>=75||!['fountain','search the fountain'].includes(normalize(c.label))))
        .sort((a,b)=>b.condition-a.condition)[0] || null;
    }
    if(kind==='pickpocketing')return choosePocket(members,mode,skill);
    if(kind==='burglary'){
      const clear=members.filter(c=>c.allClear);
      return clear.length===1?clear[0]:null;
    }
    if(kind==='shoplifting'){
      const eligible=members.filter(c=>Number.isFinite(c.notoriety)&&c.notoriety>=0&&c.notoriety<=100&&
        (mode!==0||!shopHigh.has(normalize(c.label))));
      eligible.sort((a,b)=>a.notoriety-b.notoriety ||
        (mode===2? Number(shopHigh.has(normalize(b.label)))-Number(shopHigh.has(normalize(a.label))) : 0));
      return eligible[0]||null;
    }
    if (eligibleStage[kind]) {
      const eligible=members.filter(c=>eligibleStage[kind]({...c,cues:c.cues||[]}));
      return eligible.length===1?eligible[0]:null;
    }
    return null;
  }
  // Per-crime choices, not global options. Named modes use only the current
  // visible page. Missing or ambiguous evidence disables the shortcut.
  const strategies={
    searchforcash:[['progress','Best shown opportunity'],['components','Junkyard components'],['unique','Visible unique only']],
    bootlegging:[['progress','Copy or sell finished stock'],['sell','Sell ready stock']],
    graffiti:[['progress','Build one district'],['reputation','Reach five stars'],['unique','Visible unique only']],
    shoplifting:[['progress','Low-notoriety shops'],['security','Inactive security first'],['unique','Visible unique only'],['crown-jewel','Crown Jewel checklist (guide only)']],
    pickpocketing:[['progress','Level at the selected risk'],['unique','Visible unique only']],
    cardskimming:[['progress','Recover ready skimmers'],['install','Install in a preferred location']],
    burglary:[['progress','Burglarize, Case, or Scout'],['case','Case eligible properties']],
    hustling:[['progress','Gather an audience'],['demo','Demonstrate to the current crowd'],['hype','Hype the current game'],['manual','Review in Torn']],
    disposal:[['progress','Choose a proven method'],['manual','Review in Torn']],
    cracking:[['progress','Finish ready jobs first'],['reveal','Reveal remaining characters only'],['manual','Guide only; choose in Torn']],
    forgery:[['progress','Continue or start a project'],['low-cost','Low-cost progression'],['manual','Guide only; choose in Torn']],
    scamming:[['progress','Capitalize in payout zone'],['manual','Review reply choices manually']],
    arson:[['progress','Collect completed jobs'],['manual','Review job setup manually'],['preserve','Preserve a job (manual)']]
  };
  const community={
    searchforcash:'16343473',bootlegging:'16341811',graffiti:'16344567',shoplifting:'16346491',
    pickpocketing:'16358739',cardskimming:'16350490',burglary:'16353303',hustling:'16363421',disposal:'16367936',cracking:'16373016',forgery:'16388086',scamming:'16418415',arson:'16510947'
  };
  const normalShop=label=>normalize(label).replace(/[\u2018\u2019]/g,"'").replace(/[.]/g,'').replace(/\s+/g,' ').trim();
  const shopKey=label=>normalShop(label).replace(/^bits 'n' bobs$/,'bits n bobs');
  function shopNotoriety(cues,nativeLabels=[]){
    // The game's No notoriety label means zero only on the native meter.
    const parse=label=>{
      const m=normalize(label).match(/^notoriety(?::| is)? (\d{1,3}(?:\.\d+)?)%$/);
      return m&&Number(m[1])<=100?Number(m[1]):null;
    };
    // A displayed but unreadable measurement cannot corroborate a lower
    // reading. Ignore generic labels such as "Notoriety meter", not bad values.
    const readings=cues.map(normalize).filter(label=>/^notoriety(?:\s*:|\s+is\b|\s+[-+.\d])/.test(label)).map(parse);
    if(readings.includes(null))return null;
    const values=[...new Set(readings)];
    if(nativeLabels.length===0)return values.length===1?values[0]:null;
    if(nativeLabels.length!==1)return null;
    const native=normalize(nativeLabels[0])==='no notoriety'?0:parse(nativeLabels[0]);
    return native!==null&&values.every(n=>n===native)?native:null;
  }
  const districtOptions=['East Side','West Side','North Side','Residential District','Red-Light District','Financial District','City Centre'];
  const dvdWeights={action:10,fantasy:7,comedy:7,drama:5.5,thriller:4,horror:3,romance:3,'sci-fi':2};
  // In-game honors only. The catalog documents goals; it never grants access
  // to additional native controls. Named honor rules are keyed to one crime.
  const crimeHonors=Object.freeze({
    // https://wiki.torn.com/wiki/Awards#Crimes ; Arson: Torn forum thread 16510947.
    searchforcash:{"skill":"Pay Dirt","extras":[["spoiled-rotten","Spoiled Rotten","Merit only searches the Trash. Check your finds in Torn: Festering Chicken, Moldy Pizza, Rotten Apple, Smelly Cheese, Sour Milk, Spoiled Fish, and Stale Bread. Trash searches are usually most successful Sunday night into Monday morning (Torn time).","progress"],["shore-thing","Shore Thing","Find Sand by searching the Beach at low tide. Merit needs an enabled two-nerve Beach Search and a displayed reading of at least 70% low tide. A Metal Detector unlocks the Beach, a Bucket helps, and no unique star is needed.","progress"]]},
    bootlegging:{"skill":"Box Office","extras":[["online-entrepreneur","Online Entrepreneur","Reach 10,000 online store customers in Torn. Setup requires Bootlegging skill 50, CMT2230 Web Design and Development, and a computer. Once open, keep it on and stocked with finished DVDs across genres. Direct sales and Collect funds do not add customers. Check the store's customer count in Torn.",null,"10,000 online customers. Store setup needs skill 50, CMT2230, and a computer."],["cinephile","Cinephile","Sell 10,000 DVDs of each genre. Direct and online store sales both count; copied or queued DVDs do not count. Tap the Bootlegging banner and look for DVD sales in the third stats panel.",null,"10,000 sold per genre. Check DVD sales in the Bootlegging banner."]]},
    graffiti:{"skill":"Let Us Spray","extras":[["fresh-blud","Fresh Blud","Reach Graffiti skill 70 and five stars (500 current tags) in one unlocked district. The wiki lists East Side, North Side and Red-Light District. The player guide also documents West Side and Residential District. Check Torn for the specific crew-joining unique; a generic star is not enough."],["urban-legend","Urban Legend","Reach five reputation stars in all seven districts. Merit considers all visible districts below five stars with verified paint and tag counts. Your preferred district still applies to Do.","reputation"]]},
    shoplifting:{"skill":"Retail Therapy","extras":[["notorious","Notorious","Get every store to 100% notoriety at the same time. The ordinary safety settings are not a plan for this honor."],["crown-jewel","Crown Jewel","Obtain the Cluster Ring from the Jewelry Store at skill 100 and 0% notoriety with cameras disabled and the guard off duty. Other uniques share those conditions. Try it manually in Torn and verify the honor there."]]},
    pickpocketing:{"skill":"Pocketeer","extras":[["pig-rustler","Pig Rustler","Try for the badge only on a running Police Officer with a unique outcome listed on the button. Allow this risky Merit attempt separately; it can fail or send you to jail. Do keeps its own risk setting.","unique"],["slim-pickings","Slim Pickings","For this honor, wait for an explicitly Skinny target and avoid ordinary Do on other marks. The guide does not count attempts as successes or infer your honor progress.","progress"]]},
    cardskimming:{"skill":"King PIN","extras":[["zero-liability","Zero Liability","Successfully recover one skimmer with at least 250 card details on that device. Merit ignores the account's stored balance.","progress"],["line-of-credit","Line of Credit","Successfully sell at least 10,000 stored details in one sale. Check the Sell card details row in Torn, not the counts on installed skimmers. The manual sale costs 6 nerve and risks your entire stored balance."]]},
    burglary:{"skill":"Breaking and Entering","extras":[["key-to-the-city","Key to the City","In Torn, successfully burgle all 34 distinct property types. Repeats do not count. Tap the art above the Burglary skill bar and scroll through the per-property success stats. Scouting alone does not count. Use ordinary Scout in the missing type's district; Focused Scout only lists types you have already completed. The last three types unlock at skill 100.",null,"Complete 34 different property types in Torn. Check the Burglary banner; Scouting does not count."],["homing","Homing","In Torn's scouting dropdown, pick a specific property type you have already burgled successfully, then manually press Locate (9 nerve). Ordinary Scout (3 nerve) does not count. The first Focused Scout is the trigger; you don\u2019t need to burglarize the new target.",null,"Pick a previously burgled property type and use Locate (9 nerve). Ordinary Scout does not count."]]},
    hustling:{"skill":"Crowd Teaser","extras":[["tekkers","Tekkers","Max out each Torn game separately: Cornhole 7, Snail Racing 9, Find the Lady 11, Shell Game 12. Compare each Technique readout with its cap, not the cash amount, audience size or Hustling skill. Demo and Hype build interest, not Technique. Check the honor in Torn when all four are maxed."],["snake-oil","Snake Oil","Win $100,000 on a single in-game bet. This mode never places a bet."]]},
    disposal:{"skill":"Trash Bandit","extras":[["dissolving-agent","Dissolving Agent","Complete the exact Dead Body job with Dissolve in Torn. Selecting the method is free; committing costs 14 nerve and consumes Hydrochloric Acid. Success is not guaranteed.","progress"],["clean-slate","Clean Slate","Check the Disposal banner first: a hidden-jobs notice means clearing the visible jobs will not count. Finish every job before 00:00 Torn time. Any regular or critical fail rules out that day; check your Torn log, even if the job list is empty.",null,"Clear every job before 00:00 Torn time with no failures. Check the banner for hidden jobs."]]},
    cracking:{"skill":"Cryptographer","extras":[["overclocked","Overclocked","Check that your in-game rig is online and currently showing at least 2,500,000 MIPS. Use it for one manual Brute Force attempt (7 nerve), then check your Torn honors. A previous peak alone does not verify the award.",null,"Check for 2,500,000 MIPS on your online rig before one manual Brute Force."],["character-assassination","Character Assassination","Open the Cracking banner to check successful character guesses. The honor unlocks on your 250th correct guess. Brute Force reveals and the final 5-nerve Crack do not count.",null,"250 correct manual guesses. Check the counter in the Cracking banner."]]},
    forgery:{"skill":"Documented Success","extras":[["assembly-line","Assembly Line","At Forgery skill 25, prepare ten License Plate projects through Pressing. Then do Background Painting on each so all ten one-hour cooldowns overlap. Printing timers do not count. Budget 100 nerve from scratch or 50 after Pressing all ten, assuming no failures. Stop and check the honor in Torn; no need to finish the plates.",null,"Skill 25: overlap Background Painting cooldowns on 10 License Plates. Printing timers do not count."],["papers-please","Papers Please","Finish a Passport in Torn. Merit uses only verified Passport steps. To start a new one, enter Forgery skill 75 or higher. Starting or partially finishing a Passport does not grant the honor.","progress"]]},
    scamming:{"skill":"Alpha Mail","extras":[["decepticon","Decepticon","In Torn, look at targets unlocked at Scamming skill 60 or 80 for a board showing all four cues. Respond to Temptation, Sensitivity, Concern and Hesitation within one successful scam attempt; don't combine progress from different targets. Seeing a cue or failing the attempt does not count. Check the award in Torn.",null,"Respond to Temptation, Sensitivity, Concern and Hesitation in one successful attempt in Torn."],["grift-horse","Grift Horse","Earn at least $1 million from a single in-game payout. At Scamming skill 80, look for affluent Romance or Investment targets in Torn. A reward-zone label does not guarantee $1 million. Open the Scamming banner to check your highest payout and verify the honor in Torn.",null,"$1 million from a single payout. Check your highest payout in the Scamming banner."]]},
    arson:{"skill":"Hotshot","extras":[["arsonal","Arsonal","Use all 15 in-game igniters, accelerants and dampeners at least once. Keep track of the tools you've already used."],["cooking-with-gas","Cooking With Gas","Complete the in-game challenge to destroy a size-five target within 30 seconds. The script does not make timing or outcome claims."]]}
  });
  function meritPlan(key,id,skill=null){
    if(!Object.hasOwn(crimeHonors,key))return null;
    if(id==='skill-100'){
      const title=crimeHonors[key].skill;
      if(skill===100)return {title,reason:'Entered skill is 100. Verify the honor in Torn.',goal:null,blockedStatus:'Check honor in Torn'};
      if(!Number.isFinite(skill)||skill<1||skill>=100)return {title,reason:'Enter your current crime skill to use the existing progression rules for this honor.',goal:null,blockedStatus:'Enter current skill'};
      return {title,reason:'Reach skill 100. Merit uses the normal progression rules at your chosen risk. Keep the skill field current.',goal:'progress'};
    }
    const honor=crimeHonors[key].extras.find(([slug])=>slug===id);
    return honor?{title:honor[1],reason:honor[2],goal:honor[3]||null,...(honor[4]?{glance:honor[4]}:{})}:null;
  }
  function meritConfig(key,config,skill){
    const merit=meritPlan(key,config.merit,skill);
    const detailsMin=key==='cardskimming'&&config.merit==='zero-liability'?Math.max(250,config.detailsMin):config.detailsMin;
    const district=key==='graffiti'&&config.merit==='urban-legend'?'':config.district;
    if(merit&&key==='graffiti'&&config.merit==='fresh-blud'&&Number.isFinite(skill)&&skill<70)
      merit.reason='Your entered skill is below 70. '+merit.reason;
    if(merit&&key==='bootlegging'&&config.merit==='online-entrepreneur'&&Number.isFinite(skill)&&skill<50)
      merit.reason='Your entered skill is below 50. '+merit.reason;
    if(merit&&key==='scamming'&&config.merit==='decepticon'&&Number.isFinite(skill)&&skill<60)
      merit.reason='Your entered skill is below 60. '+merit.reason;
    if(merit&&config.merit==='zero-liability')merit.reason+=' Current recovery threshold: '+detailsMin+' details on one device.';
    return {merit,config:merit?.goal?{...config,detailsMin,district,goal:merit.goal}:config};
  }
  const searchDefault='progress';
  const configKey=key=>'torn-crime-guide-v3-'+key;
  function settingsFor(key,raw={}) {
    const mode=[0,1,2].includes(raw?.mode)?raw.mode:0;
    const goal=strategies[key]?.some(([value])=>value===raw?.goal)?raw.goal:searchDefault;
    const district=districtOptions.includes(raw?.district)?raw.district:'';
    const preferredSkimmer=skimmerSites.some(([site])=>site===raw?.preferredSkimmer)?raw.preferredSkimmer:'';
    const stockMin=Number.isSafeInteger(raw?.stockMin)&&raw.stockMin>0&&raw.stockMin<=100000?raw.stockMin:100;
    const detailsMin=Number.isSafeInteger(raw?.detailsMin)&&raw.detailsMin>=0&&raw.detailsMin<=10000?raw.detailsMin:7;
    const maxNotoriety=Number.isFinite(raw?.maxNotoriety)&&raw.maxNotoriety>=0&&raw.maxNotoriety<100?raw.maxNotoriety:null;
    const merit=['', 'skill-100',...(crimeHonors[key]?.extras||[]).map(([id])=>id)].includes(raw?.merit)&&
      Object.hasOwn(crimeHonors,key)?raw.merit:'';
    return {mode,goal,district,preferredSkimmer,stockMin,detailsMin,maxNotoriety,merit};
  }
  const uniqueReady=c=>c.unique===true||c.cues?.includes('unique outcome available');
  const has=(c,cue)=>c.cues?.includes(cue)===true;
  function numberCue(c,label) {
    const rx=new RegExp('^'+label+':? ([0-9,]+)$');
    const matching=(c.cues||[]).map(t=>rx.exec(t)?.[1]).filter(Boolean);
    const values=[...new Set(matching.filter(t=>/^\d+$|^\d{1,3}(?:,\d{3})+$/.test(t)).map(t=>Number(t.replaceAll(',',''))))];
    return values.length===1&&Number.isSafeInteger(values[0])?values[0]:null;
  }
  const one=list=>list.length===1?list[0]:null;
  // Current Torn Wiki describes the systems per shop. An absent cue is unknown,
  // not an offline camera, zero notoriety, or a safe store.
  const shopSystems={
    "sally's sweet shop":['camera'],"bits 'n' bobs":['camera'],"bits n bobs":['camera'],
    'tc clothing':['camera','checkpoint'],'super store':['camera','checkpoint'],
    pharmacy:['camera','checkpoint'],'cyber force':['camera','guard'],
    'jewelry store':['camera','guard'],"big al's gun shop":['camera','guard']
  };
  // Only summarize currently displayed readings. Torn awards the honor, not the guide.
  const notoriousStores=["Sally's Sweet Shop","Bits 'n' Bobs","TC Clothing","Super Store",
    "Pharmacy","Cyber Force","Jewelry Store","Big Al's Gun Shop"];
  function notoriousStatus(rows,compact=false){
    const below=[],unknown=[];
    for(const store of notoriousStores){
      const matches=rows.filter(c=>c.action==='shoplift'&&shopKey(c.label)===shopKey(store));
      const reading=matches.length===1?matches[0].notoriety:null;
      if(!Number.isFinite(reading)||reading<0||reading>100)unknown.push(store);
      else if(reading<100)below.push(store+' '+reading+'%');
    }
    const capped=notoriousStores.length-below.length-unknown.length;
    if(compact)return capped+'/8 at 100%. '+(capped===notoriousStores.length?
      'Check your award in Torn.':below.length+' below 100%, '+unknown.length+' unverified.');
    const parts=[capped+'/8 stores currently show 100%.'];
    if(below.length)parts.push('Below 100%: '+below.join(', ')+'.');
    if(unknown.length)parts.push('Unverified: '+unknown.join(', ')+'.');
    if(capped===8)parts.push('Check whether Torn awarded the honor.');
    return parts.join(' ');
  }
  function shopSignals(cues,label){
    const required=shopSystems[normalShop(label)];
    if(!required)return {complete:false,contradictory:false,allOff:false,off:0};
    const observed={camera:new Set(),guard:new Set(),checkpoint:new Set()};
    for(const cue of cues||[]){
      const m=normalize(cue).match(/^(?:security: )?((?:(?:one|two|three) )?cameras?|(?:security )?guards?|checkpoints?)(?::| is| are)? (disabled|enabled|offline|online|off|on|off duty|on duty|absent|present|broken|operational|active|inactive)$/);
      if(!m)continue;
      const kind=m[1].includes('camera')?'camera':m[1].includes('guard')?'guard':'checkpoint';
      observed[kind].add(['disabled','offline','off','off duty','absent','broken','inactive'].includes(m[2])?'off':'on');
    }
    const contradictory=required.some(k=>observed[k].size>1);
    const complete=required.every(k=>observed[k].size===1);
    const off=required.filter(k=>observed[k].size===1&&observed[k].has('off')).length;
    return {complete,contradictory,allOff:complete&&off===required.length,off};
  }
  const paintHoldCue=s=>/^(?:no paint selected|no spray paint selected|no spray paint|no paint|(?:selected )?(?:spray )?paint (?:empty|unavailable|depleted|not selected|out of stock))$/.test(s);
  function paintSignals(cues){
    const visibleCounts=new Set();
    let yes=false,no=false;
    for(const cue of cues||[]){
      const s=normalize(cue);
      if(/^(?:selected )?(?:spray )?paint (?:ready|loaded|equipped)$/.test(s))yes=true;
      if(paintHoldCue(s))no=true;
      const m=s.match(/^(?:selected (?:spray )?paint(?:: [a-z][a-z -]{0,22})? \(|(?:loaded|selected) (?:spray )?paint(?: remaining)?: )(\d{1,3}(?:\.\d+)?)%(?:\))?$/);
      if(m&&Number(m[1])<=100)visibleCounts.add(Number(m[1]));
    }
    if(no||visibleCounts.size>1||visibleCounts.has(0))return false;
    return yes||visibleCounts.size===1;
  }
  const districtKey=value=>normalize(value).replace(/\u2010|\u2011|\u2013/g,'-')
    .replace(/^spray paint (?:the )?/,'').replace(/^spray (?:the )?/,'')
    .replace(/^red light district$/,'red-light district');
  function reputationTagCount(row){
    // The same strict evidence drives both the progress readout and Merit.
    // One valid count does not rescue a malformed or conflicting same-row count.
    const count=stageCount([...bootSkimCues(row)],['reputation tags']);
    return count.known?count.value:null;
  }
  function urbanLegendStatus(rows,compact=false,ready=false){
    let full=0, below=0, unknown=0;
    for(const district of districtOptions){
      const matches=rows.filter(c=>['spray','spray paint','tag'].includes(c.action)&&districtKey(c.label)===districtKey(district));
      const tags=matches.length===1?reputationTagCount(matches[0]):null;
      if(tags===null)unknown++;
      else if(tags>=500)full++;
      else below++;
    }
    if(compact)return full+'/'+districtOptions.length+' maxed, '+below+' below five stars, '+unknown+' unverified.'+
      (full===districtOptions.length?' Check your award in Torn.':!ready&&below?' No verified spray is ready.':'');
    return full+' of '+districtOptions.length+' districts confirmed at five stars; '+below+' below five stars; '+unknown+' unverified.'+
      (full===districtOptions.length?' Check the award in Torn.':'');
  }
  function crownJewelBlocker(rows,skill){
    if(!Number.isFinite(skill))return 'Enter your current Shoplifting skill. Crown Jewel requires 100.';
    if(skill!==100)return 'Your entered skill is '+skill+'. Crown Jewel requires 100.';
    const shops=rows.filter(c=>c.action==='shoplift'&&normalShop(c.label)==='jewelry store');
    if(shops.length!==1)return 'Torn must show one clearly identified Jewelry Store action.';
    const c=shops[0];
    if(!Number.isFinite(c.notoriety)||c.notoriety<0||c.notoriety>100)
      return 'The Jewelry Store does not show a verified notoriety reading.';
    if(c.notoriety!==0)return 'Jewelry Store notoriety is '+c.notoriety+'%. Wait for 0%.';
    const security=shopSignals(c.cues,c.label);
    if(!security.complete||security.contradictory)
      return 'Could not verify both the cameras and the guard on the Jewelry Store row.';
    if(!security.allOff)return 'Wait until the cameras are disabled and the guard is off duty.';
    if(!uniqueReady(c))return 'Wait for a visible unique on the Jewelry Store action.';
    if(!shortcutAllowed('shoplifting',c,c))return 'The Jewelry Store action must be enabled and clearly cost 4 nerve.';
    // A generic star does not tell us which unique is still available.
    // https://wiki.torn.com/wiki/Shoplifting#Jewelry_Store
    return 'The conditions match, but the star does not identify the Cluster Ring. A manual attempt can yield a different reward.';
  }
  function shopPick(rows,{mode,goal,maxNotoriety},skill){
    const cap=Math.min(maxNotoriety??99,[29,59,99][mode]);
    const candidates=rows.filter(c=>c.action==='shoplift'&&Number.isFinite(c.notoriety)&&c.notoriety>=0&&c.notoriety<=cap)
      .map(c=>({c,security:shopSignals(c.cues,c.label)}))
      .filter(x=>x.security.complete&&!x.security.contradictory);
    if(goal==='crown-jewel')return null; // No verified prospective ring-specific cue.
    const starters=new Set(["sally's sweet shop","bits 'n' bobs","bits n bobs"]);
    const eligible=candidates.filter(({c,security})=>mode===0?security.allOff&&
       (goal==='unique'||goal==='security'||starters.has(normalShop(c.label))):true)
      .filter(({security})=>goal!=='security'||security.off>0)
      .filter(({c})=>mode!==0||!shopHigh.has(normalShop(c.label)));
    const ranking=[...eligible].sort((a,b)=>{
      if(goal==='security'&&a.security.off!==b.security.off)return b.security.off-a.security.off;
      return a.c.notoriety-b.c.notoriety||Number(b.security.allOff)-Number(a.security.allOff)||
        Number(starters.has(normalShop(b.c.label)))-Number(starters.has(normalShop(a.c.label)));
    });
    return ranking[0]?.c??null;
  }

  // Stage checks used by advice and the exact action allowlist.
  // Rules: https://wiki.torn.com/wiki/Bootlegging
  //        https://wiki.torn.com/wiki/Card_Skimming
  const dvdGenres = new Set(['action','fantasy','comedy','drama','thriller','horror','romance','sci-fi']);
  const skimmerSites = [
    ['Bus Station',1],['Subway Station',1],['College Campus',1],['Post Office',1],
    ['Gas Station',25],['Airport Terminal',50],['Casino Lobby',75],['Bank Branch',100]
  ];
  const skimmerUnlock = new Map(skimmerSites.map(([site,gate])=>[normalize(site),gate]));
  const skimmerInstallShortcuts = new Set(['bus station','post office','gas station']);
  const affectedSkimmerSites = new Set(['bus station','subway station','post office','airport terminal']);
  const bootSkimCues = row => new Set(Array.isArray(row.cues)?row.cues.map(normalize):[]);
  const hasAnyStageCue = (cues, labels) => labels.some(label=>cues.has(label));
  const bootSkimStageHolds = ['locked','unavailable','cooldown','on cooldown','closed',
    'slot closed','location closed','action unavailable','not enough nerve','busy','temporarily unavailable'];
  const bootCopyComputerHolds = ['computer missing','no computer','no computer available'];
  const bootCopyBlankHolds = ['no loaded blank dvds','loaded blank dvds empty','blank dvd slot empty'];
  const skimmerInstallHolds = ['no free slots','capacity full','maximum skimmers reached'];
  const skimmerRecoveryHolds = ['disabled','skimmer disabled','found','skimmer found','damaged','skimmer damaged',
    'unrecoverable','not recoverable','cannot recover','not ready to recover','recovery unavailable'];
  // Interpret a short status label only when it blocks. This never supplies
  // device readiness, items, a location unlock, or a card-details count.
  const statusCueLabel = cue => cue.replace(/^status:\s*/, '').replace(/[.!]$/, '').trim();
  const hasSkimmerHold = (cues, labels) => [...cues].some(cue => labels.includes(statusCueLabel(cue)));
  const skimmerSiteBlocked = (place,cues) =>
    affectedSkimmerSites.has(place)&&hasSkimmerHold(cues,['dirty bomb active']);
  const skimmerStageHold = (action,place,cue) =>
    hasSkimmerHold([cue],bootSkimStageHolds)||
    hasSkimmerHold([cue],action==='install skimmer'?skimmerInstallHolds:skimmerRecoveryHolds)||
    skimmerSiteBlocked(place,[cue]);
  // Report conflict/invalid separately from missing or from explicitly zero.
  // Anchored keys never count inventory-only stock, pending production, or other rows.
  function stageCount(cues, labels){
    const values=new Set(); let invalid=false;
    for(const cue of cues){
      for(const label of labels){
        if(cue!==label&&!cue.startsWith(label+':')&&!cue.startsWith(label+' '))continue;
        const raw=cue.slice(label.length).replace(/^:/,'').trim();
        // Allow overlapping cue names such as "loaded blanks" vs. "loaded
        // blanks remaining", but do not pick values out of prose.
        if(labels.some(l=>l.length>label.length&&(cue===l||cue.startsWith(l+':')||cue.startsWith(l+' '))))continue;
        if(!/^(?:[0-9]+|[0-9]{1,3}(?:,[0-9]{3})+)$/.test(raw)){invalid=true;continue;}
        const value=Number(raw.replaceAll(',',''));
        if(!Number.isSafeInteger(value)){invalid=true;continue;}
        values.add(value);
      }
    }
    return invalid||values.size>1 ? {known:false,invalid:true} :
      values.size===1 ? {known:true,value:values.values().next().value} : {known:false,invalid:false};
  }
  function loadedStockCues(cues,labels){
    if(!labels.length)return cues;
    const stockLabels=['loaded blank dvds','loaded blanks','blank dvds loaded','blank dvds in crime stock'];
    const emptyLabels=bootCopyBlankHolds;
    const isStock=cue=>emptyLabels.includes(cue)||stockLabels.some(label=>
      cue===label||cue.startsWith(label+':')||cue.startsWith(label+' '));
    const filtered=cues.filter(cue=>!isStock(cue));
    const match=labels.length===1?normalize(labels[0]).match(/^((?:0|[1-9]\d*|[1-9]\d{0,2}(?:,\d{3})+)) dvds? unpacked$/):null;
    if(!match)return filtered;
    const count=Number(match[1].replaceAll(',',''));
    if(!Number.isSafeInteger(count))return filtered;
    const generic=cues.filter(isStock);
    const reading=stageCount(generic.filter(cue=>!emptyLabels.includes(cue)),stockLabels);
    if(reading.invalid||(reading.known&&reading.value!==count)||
       (count>0&&generic.some(cue=>emptyLabels.includes(cue))))return filtered;
    return [...filtered,'loaded blank dvds: '+count];
  }
  function knownSupply(cues,positive,negative,labels){
    const statuses=new Set([...positive,...negative]);
    const count=stageCount([...cues].filter(cue=>!statuses.has(cue)),labels);
    const yes=hasAnyStageCue(cues,positive)||(count.known&&count.value>0);
    const no=hasAnyStageCue(cues,negative)||(count.known&&count.value===0);
    return count.invalid||yes&&no?'unknown':yes?'yes':no?'no':'unknown';
  }
  const phaseMessage=(state,title,reason,choice=null)=>({state,title,reason,choice});
  function lineOfCreditStatus(rows){
    // A balance readout is guidance only. No sale is forwarded.
    const sales=rows.filter(row=>row.action==='sell card details');
    if(sales.length!==1 || sales[0].nerve!==6)
      return 'Stored balance not verified. Check the Sell card details row in Torn.';
    const cues=bootSkimCues(sales[0]);
    const count=stageCount([...cues],['stored balance','stored card details','card details balance']);
    if(!count.known)return 'Stored balance not verified. Do not count details still on devices.';
    const formatted=n=>n.toLocaleString('en-US');
    const display=formatted(count.value)+' stored details shown. ';
    if(count.value<10000)return display+formatted(10000-count.value)+' more needed before the honor threshold.';
    return display+'This meets the quantity requirement, not proof of a successful sale.';
  }
  const normalizedStageTarget=row=>normalize(row.label).replace(/^sci[\u2010\u2011\u2013]fi$/,'sci-fi');
  function bootSkimGuidance(key,members,settings={},skill=null,forwardOnly=false){
    if(key!=='bootlegging'&&key!=='cardskimming')return null;
    const {goal,preferredSkimmer,stockMin,detailsMin}=settingsFor(key,settings);
    const relevant=Array.isArray(members)?members:[];
    const byAction=action=>relevant.filter(row=>row.action===action);
    function lookup(rows,validate){
      const evaluated=rows.map(row=>[row,validate(row,bootSkimCues(row))]);
      // Duplicate actions with the same target are not distinguishable in the
      // foreground. A single "ready" row does not make the duplicate safe.
      const ambiguous = row => rows.filter(other=>normalizedStageTarget(other)===normalizedStageTarget(row)).length!==1;
      const matches=evaluated.filter(([row,result])=>result?.choice && !ambiguous(row));
      const ready=forwardOnly&&key==='cardskimming'&&['progress','install'].includes(goal)?
        matches.filter(([row])=>shortcutAllowed(key,row,row)):matches;
      if(ready.length===1)return ready[0][1];
      if(ready.length>1)return phaseMessage('manual','Choose in Torn','More than one action meets this goal. Choose the exact row yourself.');
      if(evaluated.some(([row,result])=>result?.choice&&ambiguous(row)))return phaseMessage('manual','Choose in Torn','Multiple rows use the same label, so their targets cannot be distinguished.');
      if(matches.length&&!ready.length)
        return goal==='install'&&key==='cardskimming'?
          phaseMessage('manual','Verify Install in Torn','An enabled 6-Nerve Install control for this location is not verified.'):
          phaseMessage('manual','Verify Recover in Torn','Recoverable device evidence is visible, but the enabled 4-nerve Recover control is not verified.');
      return evaluated.find(([,result])=>result?.state==='unknown')?.[1]||
        evaluated.find(([,result])=>result?.state==='not-ready')?.[1]||null;
    }
    const unknown=(title,reason)=>phaseMessage('unknown',title,reason);
    const no=(title,reason)=>phaseMessage('not-ready',title,reason);
    const blocked=cues=>hasAnyStageCue(cues,bootSkimStageHolds);
    if(key==='bootlegging'){
      const hits=byAction('sell counterfeit dvds');
      const stockLabels=['finished stock','finished dvds','dvds in stock'];
      const exactSales=hits.filter(row=>normalizedStageTarget(row)==='sell counterfeit dvds');
      const saleConflict=exactSales.length>1 && (goal==='sell'||exactSales.some(row=>{
        const stock=stageCount(bootSkimCues(row),stockLabels);
        return !stock.known||stock.value>=stockMin;
      }));
      if(saleConflict)return {...phaseMessage('manual','Multiple Sell controls',
        'No verified sale control can be isolated. Review Sell in Torn before copying more DVDs.'),
        compactReason:'Multiple Sell controls are visible. No verified sale control can be isolated. Review Sell in Torn.'};
      if(goal==='progress'){
        const stocked=bootSkimGuidance(key,relevant,{...settings,goal:'sell'},skill);
        if(stocked.choice)return stocked;
        if(exactSales.length===1){
          const stock=stageCount(bootSkimCues(exactSales[0]),stockLabels);
          if(stock.invalid||stock.known&&stock.value>=stockMin){
            const why=stock.invalid?'Finished stock cannot be verified. Review Sell in Torn before copying.':
              'Finished stock meets your minimum. Review Sell before copying more DVDs.';
            return {...phaseMessage('manual','Verify Sell in Torn',why),compactReason:why};
          }
        }
      }
      if(goal==='sell'){
        return lookup(hits,(row,cues)=>{
          const title='Sell counterfeit DVDs · 5 Nerve';
          if(blocked(cues))return no(title,'Torn shows a restriction on this sale.');
          const finished=stageCount(cues,stockLabels);
          if(normalizedStageTarget(row)!=='sell counterfeit dvds'||row.nerve!==5||!finished.known)
            return unknown(title,'Check the exact sale control and visible finished stock. Queued production does not count.');
          if(finished.value<stockMin)return no(title,'Finished stock is below your '+stockMin+'-DVD sale minimum. Queued DVDs do not count.');
          return phaseMessage('ready',title,finished.value+' finished DVDs meet your sale minimum. Queued copies do not count.',row);
        })||unknown('Sell counterfeit DVDs','No verified sale control with finished stock is visible. Queued production does not count.');
      }
      const copy=lookup(byAction('copy dvds'),(row,cues)=>{
        const title='Copy DVDs · 2 Nerve';
        if(blocked(cues))return no(title,'Torn shows a restriction on copying.');
        const genre=normalizedStageTarget(row);
        const selected=hasAnyStageCue(cues,['selected genre','selected genre: '+genre,'genre selected: '+genre]);
        const contradictory=[...cues].some(cue=>/^(?:selected genre|genre selected): /.test(cue)&&
          normalizedStageTarget({label:cue.slice(cue.indexOf(':')+1)})!==genre)||
          hasAnyStageCue(cues,['no genre selected','genre not selected']);
        if(!dvdGenres.has(genre)||!selected||contradictory||row.nerve!==2)
          return unknown(title,'Verify the selected DVD genre and its 2-Nerve Copy control in Torn.');
        if(row.bootSupplyHold==='computer')return no(title,'A computer is required. The speed enhancer is optional.');
        if(row.bootSupplyHold==='blanks')return no(title,'No blank DVDs are loaded. Add them in Torn first; inventory stock is separate.');
        const computer=knownSupply(cues,['computer available','computer ready','computer owned'],
          bootCopyComputerHolds,['computers owned']);
        const blanks=knownSupply(cues,[],bootCopyBlankHolds,
          ['loaded blank dvds','loaded blanks','blank dvds loaded','blank dvds in crime stock']);
        if(computer==='no')return no(title,'A computer is required. The speed enhancer is optional.');
        if(blanks==='no')return no(title,'No blank DVDs are loaded. Add them in Torn first; inventory stock is separate.');
        if(computer!=='yes'||blanks!=='yes')
          return unknown(title,'Check for a computer and a positive loaded blank count. Blank DVDs in inventory are not loaded.');
        return phaseMessage('ready','Copy '+row.label+' DVDs · 2 Nerve',
          'Your selected genre, computer, and loaded blanks are shown.',row);
      });
      if(copy)return copy;
      if(byAction('set up online store').length)
        return phaseMessage('manual','Online-store setup · 10 Nerve',
          'Review skill 50, the required course, computer and cash in Torn. Setup spends cash and is separate from copying.');
      if(byAction('collect funds').length)
        return phaseMessage('manual','Collect online-store funds · 1 Nerve',
          'Confirm a completed online store and funds to collect in Torn. Passive sales, not collecting funds, grant skill.');
      return unknown('Copy DVDs','Check for the selected genre, a computer and a positive loaded blank count in Torn.');
    }
    if(goal==='install'){
      const selected=normalize(preferredSkimmer);
      const at=place=>{
        const rows=byAction('install skimmer').filter(row=>normalizedStageTarget(row)===place);
        const gate=skimmerUnlock.get(place);
        if(!rows.length&&preferredSkimmer&&Number.isFinite(skill)&&skill<gate)
          return no('Install at '+preferredSkimmer,'This location requires Card Skimming skill '+gate+'.');
        if(rows.length>1&&!skimmerInstallShortcuts.has(place))
          return phaseMessage('manual','Choose in Torn','Multiple rows use the same location label. Check the exact location in Torn.');
        const review=(row,cues)=>{
          const title='Install at '+row.label+' · 6 Nerve';
          if([...cues].some(cue=>skimmerStageHold('install skimmer',place,cue)))
            return no(title,'The location or a skimmer slot is unavailable.');
          if(gate===undefined||row.nerve!==6)return unknown(title,'An exact location and its 6-Nerve install control are required.');
          if(Number.isFinite(skill)&&skill<gate)return no(title,'This location requires Card Skimming skill '+gate+'.');
          const open=hasAnyStageCue(cues,['slot open','location open','installation available','install available','location unlocked']);
          if(!open||(!Number.isFinite(skill)&&gate>1&&!cues.has('location unlocked')))
            return unknown(title,'Check that this location is unlocked and open in Torn.');
          const slots=stageCount(cues,['free slots','free skimmer slots']);
          if(slots.invalid)return unknown(title,'The free-slot count could not be verified.');
          if(slots.known&&slots.value===0)return no(title,'Torn shows no free skimmer slots.');
          const skimmer=knownSupply(cues,['card skimmer available','card skimmer owned'],
            ['no card skimmer','card skimmer missing'],['card skimmers available','card skimmer quantity','card skimmer']);
          const camera=knownSupply(cues,['spy camera available','spy camera owned'],
            ['no spy camera','spy camera missing'],['spy cameras available','spy camera quantity','spy camera']);
          if(skimmer==='no'||camera==='no')return no(title,'You need both a Card Skimmer and a Spy Camera.');
          if(skimmer!=='yes'||camera!=='yes')return unknown(title,'Torn must show both a Card Skimmer and a Spy Camera available.');
          if(!skimmerInstallShortcuts.has(place))return phaseMessage('manual',title,'This location is manual-only. Review its exact Install control in Torn.');
          return phaseMessage('ready',title,'Torn shows an open slot, a Card Skimmer and a Spy Camera.',row);
        };
        return rows.length===1&&!skimmerInstallShortcuts.has(place)?review(rows[0],bootSkimCues(rows[0])):lookup(rows,review);
      };
      const missing=()=>unknown(preferredSkimmer?'Check '+preferredSkimmer:'Install a skimmer',
        'Check the preferred location, open slot and both required items in Torn.');
      if(selected)return at(selected)||missing();
      // A different location does not fix explicitly unavailable inventory or
      // exhausted overall capacity. Missing row evidence alone is not a veto.
      const installRows=byAction('install skimmer');
      const moreThanOneLocation=new Set(installRows.map(normalizedStageTarget)).size>1;
      const inventoryBlocked=moreThanOneLocation&&installRows.some(row=>{
        const cues=bootSkimCues(row);
        if(hasSkimmerHold(cues,['no card skimmer','card skimmer missing','no spy camera','spy camera missing',
          'capacity full','maximum skimmers reached']))return true;
        return [['card skimmers available','card skimmer quantity','card skimmer'],
          ['spy cameras available','spy camera quantity','spy camera'],['free skimmer slots']].some(labels=>{
          const supply=stageCount([...cues].filter(c=>!['card skimmer available','card skimmer owned',
            'spy camera available','spy camera owned'].includes(c)),labels);
          return supply.invalid||(supply.known&&supply.value===0);
        });
      });
      if(inventoryBlocked)return no('Install a skimmer','Torn shows unavailable or conflicting supplies or overall capacity.');
      // Automatic is ranked only among previously supported locations. The
      // guide's Gas/Post/Bus preferences concern long holds, not install odds.
      const order=Number.isFinite(skill)&&skill>=25?
        ['gas station','post office','bus station']:['post office','bus station'];
      let firstBlocker=null;
      for(const place of order){
        const result=at(place);
        if(result?.choice)return result;
        if(!firstBlocker&&result)firstBlocker=result;
      }
      return firstBlocker||missing();
    }
    // Recovery is independent of the stored balance used by the all-balance sale.
    const recover=lookup(byAction('recover skimmer'),(row,cues)=>{
      const place=normalizedStageTarget(row);
      const title='Recover '+row.label+' skimmer · 4 Nerve';
      if([...cues].some(cue=>skimmerStageHold('recover skimmer',place,cue)))
        return no(title,'The device or location is unavailable. A displayed count does not make it recoverable.');
      const available=hasAnyStageCue(cues,['ready to recover','recoverable','active skimmer','skimmer active','device active']);
      const details=stageCount([...cues].filter(cue=>!/^card details (?:balance|stored)(?:\b|:)/.test(cue)),
        ['card details','device card details','details on skimmer','collected by this skimmer']);
      if(!skimmerUnlock.has(place)||row.nerve!==4||!available||!details.known)
        return unknown(title,'Verify that this device is recoverable and its own card count is visible.');
      if(details.value<Math.max(1,detailsMin))
        return no(title,'This device has '+details.value+' details, below the '+Math.max(1,detailsMin)+'-detail recommendation minimum.');
      return phaseMessage('ready',title,details.value+' details on this device. Recovery can still fail.',row);
    });
    if(recover)return recover;
    if(byAction('sell card details').length)return phaseMessage('manual','Sell stored card details · 6 Nerve',
      'Review the stored balance and computer in Torn. Selling risks your entire stored balance, not the details on an installed device.');
    return unknown('Recover a skimmer','No exact recoverable device with a visible card count was verified. A stored balance is not a device count.');
  }

  // Fallback text describes Torn's game UI, not a detected phase or a queued action.
  // Mechanics: https://wiki.torn.com/wiki/{Burglary,Cracking,Hustling,Disposal,Forgery,Scamming,Arson}
  // Re-verified 2026-12-07; observed detail snapshots do not establish final-action parity.
  const laterGuidance = Object.freeze({
    burglary: Object.freeze({
      progress:'In Torn, look for All Clear before using Burglarize (6 nerve). If you have a target but no All Clear, check Case (2 nerve). If you have no target, check Scout (3 nerve).',
      case:'In Torn, check for Case (2 nerve) on the exact property. Skip rows marked Too Dangerous, on cooldown, or already All Clear.'
    }),
    cracking: Object.freeze({
      progress:'Check Torn for Crack (5 nerve) on a fully revealed target. If characters or layers remain, review Brute Force (7 nerve) and rig status separately.',
      reveal:'Review Brute Force (7 nerve) only where Torn shows an unrevealed character or encryption layer. Check rig status and remaining nerve before choosing.',
      manual:'Review the selected target in Torn. Crack is the 5-nerve final step; Brute Force costs 7 nerve and is separate.'
    }),
    hustling: Object.freeze({
      progress:'Check your crowd in Torn. If nobody is there, review Gather (4 nerve). If there is a crowd, check interest and suspicion; no wager is recommended.',
      demo:'Check that the selected game has an audience before demonstrating. A heart marks a favorite game. Check any shown stake yourself; no wager is recommended.'
    }),
    disposal: Object.freeze({
      progress:'Check the exact job and required supplies against the guide. Choose the method in Torn, then review its separate commit control. Each job allows one attempt.',
      unique:'Check the guide for the exact job and unique method. Verify eligibility and supplies in Torn before selecting it. Selecting a method does not commit the job.'
    }),
    forgery: Object.freeze({
      progress:'Open an existing project in Torn and check its next step, supplies, and cooldown. Each paid step costs 5 nerve; choosing a project is not a paid step.',
      manual:'Review the current project stage, required items, and cooldown in Torn. Project selection is separate from its 5-nerve steps.'
    }),
    scamming: Object.freeze({
      progress:'Check whether the selected target is in a reward zone and Capitalize is available in Torn. Otherwise review the current board; there is no verified payout recommendation.',
      manual:'Review the full range of possible landing cells before choosing a reply in Torn. If the range is missing or the board shows Concern, choose manually from the current options.'
    }),
    arson: Object.freeze({
      progress:'Check for an enabled Collect (2 nerve) on the exact job. A finished-looking job may still be awaiting review. No starting or follow-up action is recommended.',
      manual:'Open the job in Torn and review its listed objective and current phase. Do not infer a next action from the timer or job title alone.',
      preserve:'Manual only: check your chosen job in Torn. Zero-nerve Inquire can carry an unopened job past the daily reset. A preserved job can block another copy from spawning.'
    })
  });
  function laterHelp(key, goal) {
    if (!Object.prototype.hasOwnProperty.call(laterGuidance,key)) return '';
    const page=laterGuidance[key];
    return Object.prototype.hasOwnProperty.call(page,goal)?page[goal]:page.progress;
  }

  // Exact native verbs only. A staged shortcut is available exclusively for
  // the choice calculated from the current, unambiguous foreground evidence.
  const shortcutActions=Object.freeze({
    searchforcash:{search:2},pickpocketing:{pickpocket:5},
    bootlegging:{'copy dvds':2,'sell counterfeit dvds':5},graffiti:{spray:3},shoplifting:{shoplift:4},
    cardskimming:{'install skimmer':6,'recover skimmer':4},
    burglary:{scout:3,case:2,burglarize:6},cracking:{'brute force':7,crack:5},
    hustling:{'gather audience':4,demonstrate:2,hype:2},
    disposal:{dispose:[6,8,10,12,14],'select abandon':0,'select bury':0,'select burn':0,'select sink':0,'select dissolve':0},
    forgery:{'begin forgery':0,'continue forgery':5,'work on forgery':5},
    scamming:{capitalize:3},arson:{collect:2}
  });
  const genericActionHold=cue=>
    /^(?:status: )?(?:locked|unavailable|expired|closed|cooldown|on cooldown|busy|action pending|not enough nerve)(?:[.!]|: .+)?$/.test(normalize(cue));
  const blockedShortcut=row=>(row?.cues||[]).some(genericActionHold);
  const venueAttempts={searchforcash:'search',pickpocketing:'pickpocket',graffiti:'spray',shoplifting:'shoplift'};
  const venueHoldCue=cue=>genericActionHold(cue)&&!statusCueLabel(cue).includes(':');
  function allVenueActionsHeld(key,rows){
    if(!Object.hasOwn(venueAttempts,key))return false;
    const attempts=rows.filter(c=>c.nativeCommit&&c.action===venueAttempts[key]);
    return attempts.length>0&&attempts.every(blockedShortcut);
  }
  const rewardActionHold=(key,cue)=>key==='arson'?
    /^(?:status: )?(?:awaiting review|pending review|under review|review pending|reward pending|pending reward|pending|in progress|failed|job failed|requirements not met|job requirements not met|reward not ready|reward unavailable|not eligible|not owned|job belongs to another player|not yours|already collected|reward collected|blocked)(?:[.!]|: .+)?$/.test(cue):
    key==='scamming'&&/^(?:status: )?(?:concern|concern raised|hesitation|hesitation active|hesitating|target hesitating|pending|target closed|target gone|blocked)(?:[.!]|: .+)?$/.test(cue);
  // Search for Cash Wiki: these are access items, not generic enhancers.
  // Only an explicit missing/unavailable cue on the matching venue is a veto.
  const searchAccessItems=new Map([['beach','Metal Detector'],['cemetery','Cemetery Key']]);
  const searchVenue=s=>normalize(s).replace(/^search the /,'');
  const searchAccessCue=(cue,item)=>{
    const m=normalize(cue).match(/^(?:status: )?(?:(?:missing (?:the )?|no |not available: )(metal detector|cemetery key)|(metal detector|cemetery key)(?: missing| unavailable))[.!]?$/);
    return !!m&&(m[1]||m[2])===normalize(item);
  };
  const missingSearchItem=row=>{
    const item=searchAccessItems.get(searchVenue(row?.label));
    return item&&row.cues?.some(cue=>searchAccessCue(cue,item))?item:null;
  };
  const pinCrime=key=>key==='searchforcash'||key==='pickpocketing';
  const shortcutSupported=key=>Object.hasOwn(shortcutActions,key);
  function shortcutAllowed(key,c,recommended){
    if(!shortcutSupported(key)||c?.nativeCommit!==true||!c.button||!Object.hasOwn(shortcutActions[key],c.action)||
      ![shortcutActions[key][c.action]].flat().includes(c.nerve))return false;
    if(blockedShortcut(c)||key==='searchforcash'&&missingSearchItem(c))return false;
    if(key==='cardskimming'&&c.action==='install skimmer'&&!skimmerInstallShortcuts.has(normalizedStageTarget(c)))return false;
    return pinCrime(key)||c===recommended;
  }
  // Torn Wiki: https://wiki.torn.com/wiki/Burglary. Foreground advice only.
  const burglaryNeedsCase=cue=>/^(?:status: )?(?:needs casing|not yet cased|not all clear)[.!]?$/.test(cue);
  const burglaryHold=cue=>/^(?:status: )?(?:too dangerous|expired|target expired|unavailable|not available|cooldown|on cooldown|locked|busy|not enough nerve)(?:[.!]|: .+)?$/.test(cue);
  function burglaryStage(rows,settings={},skill=null,forwardOnly=false){
    const aim=settingsFor('burglary',settings).goal;
    const make=(state,title,reason,choice=null)=>({state,title,reason,choice});
    const props=rows.map(row=>{
      const cues=(row.cues||[]).map(normalize);
      const matches=rx=>cues.some(c=>rx.test(c));
      const holds=cues.filter(burglaryHold);
      return {row,label:normalize(row.label),
        clear:matches(/^(?:status: )?all clear[.!]?$/),
        case:cues.some(burglaryNeedsCase),
        holds,blocked:holds.length>0};
    });
    const casing=aim==='case', verb=casing?'case':'burglarize';
    const properties=props.filter(r=>['case','burglarize'].includes(r.row.action));
    const targets=properties.filter(r=>r.row.action===verb);
    const allHeld=options=>options.length>0&&options.every(option=>option.blocked);
    const holdLabels={
      'too dangerous':'is too dangerous',expired:'has expired','target expired':'has expired',
      unavailable:'is unavailable','not available':'is unavailable',cooldown:'is on cooldown',
      'on cooldown':'is on cooldown',locked:'is locked',busy:'is busy','not enough nerve':'needs more Nerve'
    };
    const heldStage=(options,subject)=>{
      // Use a closed set of explanations. Do not repeat private row text.
      const labels=new Set(options.flatMap(option=>option.holds.map(cue=>
        holdLabels[cue.replace(/^status: /,'').replace(/(?:[.!]|: .+)$/,'')])));
      const detail=labels.size===1?[...labels][0]:null;
      return make('not-ready','Torn shows a restriction',detail?
        'Torn shows '+subject+' '+detail+'.':'Torn shows restrictions on '+subject+'.');
    };
    const allowed=targets.filter(r=>r.label&&!/^(?:case|burglarize|scout|focused scout|target|unknown|sample target(?: \d+)?)$/.test(r.label)
      &&r.row.nerve===(casing?2:6)&&(casing?r.case&&!r.clear:r.clear&&!r.case)
      &&!properties.some(other=>other.label===r.label&&(other.blocked||(casing?other.clear:other.case))));
    const single=allowed.filter(r=>targets.filter(other=>other.label===r.label).length===1);
    const verified=forwardOnly?single.filter(r=>shortcutAllowed('burglary',r.row,r.row)):single;
    if(verified.length===1&&(forwardOnly||allowed.length===1)){
      const pick=verified[0].row;
      return make('ready',(casing?'Case':'Burglarize')+' · '+pick.label,
        casing?'This exact property needs casing. Casing builds confidence but can fail.':
          'Torn shows All Clear for this exact property. The badge can expire; check that it is still shown before tapping.',pick);
    }
    if(forwardOnly&&single.length&&!verified.length)
      return make('manual','Verify the property in Torn','The game shows a matching property stage, but its enabled '+(casing?'2-nerve Case':'6-nerve Burglarize')+' control is not verified.');
    if(allowed.length)return make('manual','Choose a property in Torn','Multiple or conflicting property controls match. Choose the target yourself.');
    if(casing)return allHeld(targets)?heldStage(targets,'the matching Case option'):
      make('unknown','Check the Case stage','Look for a current property that needs casing and its own enabled 2-nerve Case button.');
    if(properties.length){
      const prepared=burglaryStage(rows,{...settings,goal:'case'},skill,forwardOnly);
      if(prepared.choice||prepared.state==='manual')return prepared;
    }
    if(!properties.length){
      const scouts=props.filter(p=>p.row.action==='scout'&&p.row.nerve===3&&!p.blocked);
      if(scouts.length===1){
        const c=scouts[0].row, cues=(c.cues||[]).map(normalize);
        const districtCues=[...new Set(cues.filter(s=>/^selected district(?::| |$)/.test(s)))];
        const zone=districtCues.length===1?/^selected district: (residential|commercial|industrial)$/.exec(districtCues[0])?.[1]:null;
        const gate={residential:1,commercial:25,industrial:50}[zone];
        const targets=stageCount(cues,['active targets']);
        const empty=!targets.invalid&&(targets.known?targets.value===0:cues.includes('no active targets'));
        if(districtCues.length>1)return make('unknown','Conflicting Scout district',
          'Scout district readings disagree. Check the selected district in Torn.');
        if(targets.known&&targets.value>0)return make('not-ready','Active properties remain',
          'Torn still shows active properties. Review those before scouting again.');
        if(zone&&!empty)return make('unknown','Verify the Scout board',
          'Scout needs Torn to show no active properties. Check the current board.');
        if(empty&&zone&&gate>1&&(!Number.isFinite(skill)||skill<gate)){
          const district=zone[0].toUpperCase()+zone.slice(1);
          return make('not-ready','Check Burglary skill',
            Number.isFinite(skill)?district+' Scout requires Burglary skill '+gate+'.':
              'Enter your current Burglary skill; '+district+' Scout requires '+gate+'.');
        }
        if(empty&&zone&&(gate===1||(Number.isFinite(skill)&&skill>=gate))){
          if(forwardOnly&&!shortcutAllowed('burglary',c,c))
            return make('manual','Verify Scout in Torn','No active property is shown, but the enabled 3-nerve Scout control is not verified.');
          return make('ready','Scout · '+zone,'No active property is shown. This forwards only the selected district\u2019s ordinary 3-nerve Scout.',c);
        }
      }
    }
    if(allHeld(targets))return heldStage(targets,'the matching property');
    if(properties.some(p=>p.clear&&p.case))return make('unknown','Property status conflicts',
      'The same property shows conflicting All Clear and casing status.');
    if(properties.length)return make('unknown','Look for a current All Clear badge','Even 100% confidence is not the All Clear badge. Check the exact property in Torn.');
    const scoutControls=props.filter(r=>r.row.action==='scout'&&r.row.nerve===3);
    if(allHeld(scoutControls))return heldStage(scoutControls,'Scout');
    if(scoutControls.some(r=>!r.blocked))return make('manual','Scout one district in Torn','Check the selected district before tapping Scout for 3 nerve. Focused Scout is a different 9-nerve action.');
    return make('unknown','Check the Scouting stage','No ordinary Scout button or current property could be verified. Check your district and property list in Torn.');
  }

  // Torn Wiki: https://wiki.torn.com/wiki/Cracking. Foreground advice only.
  const crackingStatusLabel=cue=>normalize(cue).replace(/^status:\s*/, '').replace(/[.!]$/, '').trim();
  const crackingTerminal=new Set(['expired','job expired','job abandoned']);
  const crackingRigHold=new Set(['rig overheated','overheated rig','rig power unavailable']);
  const crackingActionHold=new Map([
    ['locked','This job is locked.'],['job locked','This job is locked.'],
    ['unavailable','This job is unavailable.'],['job unavailable','This job is unavailable.'],
    ['not enough nerve','Torn shows not enough Nerve for this job.'],
    ['action pending','An action is pending on this job.'],['action in progress','An action is in progress on this job.']
  ]);
  const crackingHoldCue=cue=>{
    const label=crackingStatusLabel(cue);
    return crackingTerminal.has(label)||crackingActionHold.has(label)||crackingRigHold.has(label);
  };
  function crackingStage(rows,settings={},skill=null,forwardOnly=false){
    const {goal}=settingsFor('cracking',settings);
    const make=(state,title,reason,choice=null)=>({state,title,reason,choice});
    if(goal==='manual')return make('manual','Review the job in Torn','Brute Force costs 7 nerve. The final Crack costs 5 and requires all characters revealed.');
    const jobs=rows.filter(r=>['crack','brute force'].includes(r.action));
    const evaluated=jobs.map(row=>{
      const final=row.action==='crack',title=final?'Crack · 5 Nerve':'Brute Force · 7 Nerve';
      const label=normalize(row.label), cues=new Set((row.cues||[]).map(normalize));
      const has=(...labels)=>labels.some(s=>cues.has(s));
      // A short status wrapper can confirm an existing hold, never readiness.
      const statusLabels=new Set([...cues].map(crackingStatusLabel));
      const held=labels=>[...statusLabels].find(label=>labels.has(label));
      if(!label||/^(?:crack|brute force|cracking|job|target|sample target(?: \d+)?)$/.test(label))
        return make('unknown',title,'Check the exact job and nerve cost on its own Torn control.');
      const duplicate=jobs.filter(r=>r.action===row.action&&normalize(r.label)===label).length!==1;
      if(held(crackingTerminal))
        return make('not-ready',title,'Torn shows a blocker on this particular job.');
      const evidenceCount=keys=>stageCount([...cues].filter(c=>!keys.includes(c)),keys);
      const chars=evidenceCount(['unrevealed characters','characters remaining','remaining characters']);
      const layers=evidenceCount(['encryption layers remaining','remaining encryption layers']);
      const shown=has('all characters revealed','password fully revealed');
      const masked=has('unrevealed characters','password not fully revealed')||(chars.known&&chars.value>0);
      const encrypted=has('encryption layers remaining','encryption remains')||(layers.known&&layers.value>0);
      if(chars.invalid||layers.invalid||shown&&(masked||encrypted)||masked&&chars.known&&chars.value===0||encrypted&&layers.known&&layers.value===0)
        return make('unknown',title,'The job has conflicting or unreadable stage cues. Check this row in Torn.');
      const done=shown||chars.known&&chars.value===0&&layers.known&&layers.value===0;
      const currentHold=crackingActionHold.get(held(crackingActionHold));
      if(currentHold)return {...make('not-ready',title,currentHold),finalReview:done};
      const needsFinalReview=()=>({...make('manual','Verify final Crack in Torn','A fully revealed job is visible, but its enabled 5-nerve final Crack control is not verified.'),finalReview:true});
      if(row.nerve!==(final?5:7))
        return final&&done?needsFinalReview():make('unknown',title,'Check the exact job and nerve cost on its own Torn control.');
      if(final){
        if(masked||encrypted)return make('not-ready',title,'Characters or encryption still remain on this job.');
        if(!done)return make('unknown',title,'Verify that all characters on this job are revealed.');
        if(duplicate)return {...make('manual',title,'Several controls use this job label. Check the exact final row in Torn.'),finalReview:true};
        if(forwardOnly&&!shortcutAllowed('cracking',row,row))
          return needsFinalReview();
        return make('ready','Crack · '+row.label+' · 5 Nerve','All characters are revealed. The final attempt can still fail and cost the job.',row);
      }
      if(done)return needsFinalReview();
      if(!(masked||encrypted))return make('unknown',title,'Verify unrevealed characters or remaining encryption on this exact job.');
      if(held(crackingRigHold)&&!has('base computer available','base laptop available'))
        return make('manual',title,'Check the rig and any base computer fallback before spending 7 nerve.');
      if(duplicate)return make('manual',title,'Several controls use this job label. Check the exact row in Torn.');
      if(forwardOnly&&!shortcutAllowed('cracking',row,row))
        return make('manual','Verify Brute Force in Torn','Work remains, but its enabled 7-nerve Brute Force control is not verified.');
      const note=has('rig offline')?' An offline custom rig does not necessarily rule out the base computer.':'';
      return make('ready','Brute Force · '+row.label+' · 7 Nerve',
        (encrypted?'Encryption work is still shown.':'Unrevealed characters are still shown.')+note,row);
    });
    const match=action=>evaluated.filter(r=>r.choice?.action===action);
    const final=goal==='reveal'?[]:match('crack');
    if(forwardOnly&&goal!=='reveal'&&!final.length){
      const unresolved=evaluated.find(r=>r.finalReview);
      if(unresolved)return unresolved;
    }
    const picks=final.length?final:match('brute force');
    if(picks.length===1)return picks[0];
    if(picks.length>1)return make('manual','Choose the job in Torn','More than one job matches. Pick the exact row yourself.');
    const relevant=goal==='reveal'?evaluated.filter((_,i)=>jobs[i].action==='brute force'):evaluated;
    return relevant.find(r=>r.state==='manual')||relevant.find(r=>r.state==='unknown')||relevant.find(r=>r.state==='not-ready')||
      make('unknown','No verified Cracking step','Look for a 5-nerve final Crack with all characters revealed, or 7-nerve Brute Force with work remaining.');
  }

  // Foreground advice only: https://wiki.torn.com/wiki/Hustling
  const hustlingWagerHold=cue=>/^(?:status: )?(?:betting phase|wager required|win\/lose stage|active wager|bet in progress|visible wagering choice)[.!]?$/.test(cue);
  function hustlingStage(rows,settings={}){
    const {goal}=settingsFor('hustling',settings);
    const out=(state,title,reason,choice=null)=>({state,title,reason,choice});
    const manual='The guide does not suggest wagers. Review any stake and choice directly in Torn.';
    if(goal==='manual')return out('manual','Review Hustling in Torn',manual);
    const games=new Set(['cornhole','snail racing','find the lady','shell game']);
    const action=goal==='demo'?'demonstrate':goal==='hype'?'hype':'gather audience';
    const gather=action==='gather audience',cost=gather?4:2;
    const title=gather?'Gather an audience':action==='hype'?'Hype the game':'Demonstrate a game';
    const options=rows.filter(r=>r.action===action&&r.nerve===cost&&(gather||games.has(normalize(r.label))));
    if(!options.length)return out('unknown',title,'Look for the exact '+cost+'-nerve '+(gather?'Gather':'non-wager '+(action==='hype'?'Hype':'Demo'))+' control in Torn.');
    const choices=options.map(row=>{
      const cues=(row.cues||[]).map(normalize);
      if(cues.some(s=>/^(?:status: )?(?:locked|expired|unavailable|cooldown|on cooldown|not enough nerve|audience full|at audience capacity)(?:[.!]|: .+)?$/.test(s)))
        return out('not-ready',title,'Torn shows a restriction on this phase.');
      if(cues.some(hustlingWagerHold))
        return out('manual','Betting is manual',manual);
      const empty=cues.filter(s=>/^(?:no audience(?: members)?|audience(?: members)?: none|no spectators)$/.test(s));
      const counts=stageCount(cues.filter(s=>!empty.includes(s)),['audience','audience members','spectators']);
      if(counts.invalid||empty.length&&counts.known&&counts.value>0||!counts.known&&!empty.length)
        return out('unknown',title,'Check the live audience. A missing or conflicting count is not zero.');
      const crowd=empty.length?0:counts.value;
      if(gather?crowd!==0:crowd===0)
        return out('not-ready',title,gather?'A crowd is already shown. This guide highlights Gather only when the audience is empty.':'The audience is empty. Check Gather in Torn before choosing a game.');
      return out('ready',title+(gather?'':' · '+row.label),gather?'The audience is empty. Tap Torn\u2019s Gather if you want to attract a crowd.':'The current audience is shown. This exact control does not place a wager.',row);
    });
    const ready=choices.filter(r=>r.choice);
    if(ready.length===1&&options.filter(row=>normalize(row.label)===normalize(ready[0].choice.label)).length===1)return ready[0];
    if(ready.length)return out('manual','Choose the exact action in Torn','Several buttons match this phase. Check the exact control yourself.');
    return choices.find(r=>r.state==='manual')||choices.find(r=>r.state==='unknown')||choices[0];
  }

  // Foreground advice only: https://wiki.torn.com/wiki/Forgery
  const forgeryProjects=new Set(["driver's license",'parking permit','concert ticket','collection bucket','diploma',
    'birth certificate','license plate','ordination certificate','court order','skeleton key','prescription','travel visa',
    'id badge','medical license','bank check','police badge','atm key','passport','government contract']);
  const projectName=s=>normalize(s).replace(/[\u2019\u2018]/g,"'").replace(/^drivers? licen[cs]e$/,"driver's license")
    .replace(/^driver's licence$/,"driver's license").replace(/^bank cheque$/,'bank check');
  const isForgeryWork=action=>action==='continue forgery'||action==='work on forgery';
  const forgeryActiveProof=cues=>cues.some(cue=>['in progress','active project','project in progress'].includes(cue));
  const forgeryStepHold=s=>/^(?:status: )?(?:cooldown|cooldown:.*|on cooldown|wait(?:ing)? for .+|action pending|step pending|blocked|busy|unavailable|not enough nerve|locked|finished|complete|completed|project complete|project completed|abandoned|project abandoned|missing (?:required )?.+|(?:.+ )?(?:tool|printer|supplies|materials) (?:missing|in use|busy|unavailable|assigned to another project)|(?:supplies|materials) not ready)[.!]?$/.test(s);
  const forgeryStartHold=x=>/^(?:status: )?(?:step pending|wait(?:ing)? for .+|blocked|(?:.+ )?(?:tool|printer|supplies|materials) (?:missing|not ready|in use|busy|unavailable|assigned to another project))[.!]?$/.test(x);
  function forgeryStage(rows,settings={},skill=null){
    const {goal,mode,merit}=settingsFor('forgery',settings);
    const passportOnly=merit==='papers-please';
    const make=(state,title,reason,choice=null)=>({state,title,reason,choice});
    if(goal==='manual')return make('manual','Review the project in Torn','Starting a project and completing its next work step are separate controls.');
    if(passportOnly){
      rows=rows.filter(c=>projectName(c.label)==='passport');
      if(!rows.length)return make('unknown','No verified Passport row','No Passport row was verified. Open the Passport project in Torn and check its current step and supplies.');
    }
    const stepRows=rows.filter(c=>isForgeryWork(c.action));
    if(passportOnly&&rows.some(r=>r.ambiguousPassport))
      return make('manual','Choose the exact Passport in Torn','More than one Passport control could match. No shortcut is available.');
    const results=stepRows.map(row=>{
      const project=projectName(row.label),cues=(row.cues||[]).map(normalize);
      const has=(...ss)=>ss.some(s=>cues.includes(s));
      const title=forgeryProjects.has(project)?'Review '+row.label:'Verify the current project';
      if(!forgeryProjects.has(project)||row.nerve!==5)return make('unknown',title,'Check the project name and its own 5-nerve work button.');
      if(stepRows.filter(r=>projectName(r.label)===project).length!==1)return make('manual',title,'Several work controls use this project name. Choose the exact project yourself.');
      if(passportOnly&&(!shortcutAllowed('forgery',row,row)||row.workUnavailable))
        return make('not-ready',title,'No enabled, verified Passport work control is available. Merit will not start a separate Passport.');
      if(row.workUnavailable)return make('not-ready',title,
        'An active project is visible, but its work button is not available. Do will not start a new project instead.');
      if(blockedShortcut(row)||cues.some(forgeryStepHold))
        return make('not-ready',title,'Torn still shows a hold, missing supplies, an unavailable tool, or a closed project.');
      if(has('risky step','dangerous step','warning: risky step','uncertain step'))
        return make('manual',title,'Review this step\u2019s risk directly in Torn. The guide will not highlight it.');
      const final=has('final step','final step ready'), early=has('not final step','more steps after next');
      if(final&&early)return make('unknown',title,'Stage cues conflict about whether this is the final step.');
      const active=forgeryActiveProof(cues);
      const readyStep=has('next step ready','step ready','final step ready');
      const supplies=has('supplies ready','required items available','required supplies available');
      if(!supplies||(!active&&!readyStep))return make('unknown',title,'Verify this active project\u2019s current step and required supplies in the same Torn row.');
      return {...make('ready',(final?'Final step':'Continue')+' · '+row.label,
        'This 5-nerve work step and its supplies are shown. An attempt can still fail or undo earlier work.',row),final};
    });
    const finishes=results.filter(o=>o.final&&o.choice);
    const ready=finishes.length?finishes:results.filter(o=>o.choice);
    if(ready.length===1)return ready[0];
    if(ready.length>1)return make('manual','Choose a project in Torn','More than one work step matches. Pick the exact project yourself.');
    if(results.length)return results.find(r=>r.state==='manual')||results.find(r=>r.state==='unknown')||results[0];
    // Torn Wiki Forgery: Passport unlocks at skill 75. Normal progression
    // keeps its separate skill-efficiency preference.
    if(passportOnly&&!rows.some(r=>r.action==='begin forgery'&&r.nerve===0))
      return make('manual','No verified Passport action','No Passport work or setup control was verified. Check the project stage and supplies in Torn.');
    if(passportOnly&&(!Number.isFinite(skill)||skill<75||skill>100))
      return make('not-ready','Passport starts at skill 75','Enter the current Forgery skill (75–100) to start a verified Passport. Existing verified work does not need a skill entry.');
    const priorities=[];
    if(passportOnly)priorities.push('passport');
    else if(goal==='low-cost'&&Number.isFinite(skill)){
      if(skill>=80)priorities.push('license plate');
      if(skill>=60)priorities.push('birth certificate');
    }else if(mode!==0&&Number.isFinite(skill)){
      if(skill>=90&&mode===2)priorities.push('passport');
      if(skill>=50)priorities.push('travel visa');
    }
    if(!passportOnly)priorities.push("driver's license",'parking permit');
    let startOnHold=false;
    for(const project of priorities){
      const starts=rows.filter(r=>r.action==='begin forgery'&&r.nerve===0&&projectName(r.label)===project);
      if(starts.length!==1)continue;
      const c=starts[0], cues=(c.cues||[]).map(normalize);
      // A ready badge can linger while Torn reports a tool or materials hold.
      // Apply the same veto to normal progression and the Passport honor.
      if(blockedShortcut(c)||cues.some(forgeryStartHold)){
        startOnHold=true;continue;
      }
      if(cues.includes('no active project')&&
         (!passportOnly||(shortcutAllowed('forgery',c,c)&&
           !cues.some(x=>/^(?:status: )?(?:risky step|dangerous step|warning: risky step|uncertain step|project complete|finished|abandoned|supplies not ready|materials not ready)[.!]?$/.test(x))))&&
         cues.some(x=>['supplies ready','required items available','required supplies available'].includes(x))&&
         !cues.some(x=>/^(?:status: )?(?:in progress|active project|project in progress|busy|locked|limit reached|project limit reached|supplies missing|missing (?:required )?.+|cooldown)(?:[.!]|: .+)?$/.test(x)))
        return make('ready','Begin · '+c.label,'This project matches the selected approach and has visible supplies. The paid work needs a fresh press.',c);
    }
    if(startOnHold)return make('not-ready','Project start is on hold','Torn shows a hold or unavailable supplies or tools. Check the current project before starting.');
    if(passportOnly)return make('manual','No verified Passport action','Check the exact Passport slot and its required supplies in Torn. No other project will be started.');
    if(rows.some(r=>r.action==='begin forgery'&&r.nerve===0))
      return make('manual','Start a project in Torn','No empty slot with verified supplies matched your strategy. Work on an existing project or start one in Torn.');
    return make('unknown','Verify an active project','No exact active work step with current supplies was verified. Check Torn for the current phase.');
  }

  // Guide-only game stages: https://wiki.torn.com/wiki/Disposal,
  // https://wiki.torn.com/wiki/Scamming and https://wiki.torn.com/wiki/Arson.
  const decision=(state,title,reason,choice=null)=>({state,title,reason,choice});
  const stageLabel=c=>normalize(c.label);
  const exactStageLabel=c=>Boolean(stageLabel(c))&&!/^(?:sample target(?: \d+)?|unknown|job|target|collect|capitalize|dispose)$/.test(stageLabel(c));
  // Torn's in-game method choices and costs; no fallback to an undocumented option.
  const disposalCost={abandon:6,bury:8,burn:10,sink:12,dissolve:14};
  const disposalPreference={
    // Torn's Disposal wiki lists Sink for Building Debris; the player guide prefers it.
    'building debris':'sink','broken appliance':'sink','biological waste':'sink','body part':'dissolve',
    'dead body':'dissolve',documents:'burn',firearm:'sink',firearms:'sink',
    'general waste':'bury','industrial waste':'sink','murder weapon':'sink',
    'old furniture':'burn',vehicle:'sink'
  };
  function disposalControl(label,nativeCommit){
    if(!nativeCommit)return null;
    const m=normalize(label).match(/^(dispose|abandon|bury|burn|sink|dissolve), (6|8|10|12|14) nerve$/);
    if(!m)return null;
    const method=m[1];
    return (method==='dispose'||disposalCost[method]===Number(m[2]))?
      {action:'dispose',method:method==='dispose'?null:method,unique:false}:null;
  }
  const disposalJobHold=cue=>/^(?:status: )?(?:job )?(?:completed|complete|finished|already attempted|expired|locked|unavailable|supplies missing|missing supplies|not enough nerve|pending|busy)(?:[.!]|: .+)?$/.test(normalize(cue));
  const disposalAcidHold=cue=>/^(?:status: )?(?:(?:missing|no|not enough) (?:hydrochloric )?acid|(?:hydrochloric )?acid(?::)? (?:missing|unavailable|required but unavailable))[.!]?$/.test(normalize(cue));
  // The Torn Disposal wiki lists a Disposable Mask as a per-attempt
  // requirement for Biological Waste. Only an exact same-row hold vetoes it.
  const disposalMaskHold=cue=>/^(?:status: )?(?:(?:missing|no|not enough) disposable masks?|disposable masks?(?::)? (?:missing|unavailable|required but unavailable))[.!]?$/.test(normalize(cue));
  function disposalStage(rows=[],settings={}){
    const {goal,merit}=settingsFor('disposal',settings);
    if(goal==='manual')return decision('manual','Review Disposal in Torn','Manual mode does not send any action.');
    const honor=merit==='dissolving-agent';
    const order=new Map();
    for(const c of rows){
      const job=stageLabel(c),method=disposalPreference[job];
      if(honor&&job!=='dead body')continue;
      if(!Object.hasOwn(disposalPreference,job)||!(c.action==='dispose'||c.action==='select '+method))continue;
      if(!order.has(job))order.set(job,[]);
      order.get(job).push(c);
    }
    // Prefer a verified paid commit before selecting a method on a different job.
    const setup=[];
    let debrisNeedsTool=false,selectionConflict=false,methodConflict=false,jobConflict=false,jobHeld=false,acidBlocked=false,maskBlocked=false;
    for(const [job,options] of order){
      const method=disposalPreference[job], cost=disposalCost[method];
      if(options.some(c=>c.ambiguousDisposalJob)){jobConflict=true;continue;}
      if(options.some(c=>c.methodConflict)){methodConflict=true;continue;}
      if(honor&&options.some(c=>c.ambiguousJob))continue;
      const debris=job==='building debris';
      if(debris&&options.some(c=>c.ambiguousDebrisJob))continue;
      const candidates=options.filter(c=>c.nativeCommit===true&&(!honor||c.button));
      const commits=candidates.filter(c=>c.action==='dispose');
      const selectors=candidates.filter(c=>c.action==='select '+method);
      if(commits.length>1||selectors.length>1)continue;
      const blocked=c=>c.cues?.some(disposalJobHold);
      if(method==='dissolve'&&options.some(c=>c.cues?.some(disposalAcidHold))){
        acidBlocked=true;continue;
      }
      if(job==='biological waste'&&options.some(c=>c.cues?.some(disposalMaskHold))){
        maskBlocked=true;continue;
      }
      if(options.some(blocked)){jobHeld=true;continue;}
      if(honor&&options.some(blockedShortcut))continue;
      const commit=commits[0],selector=selectors[0];
      const wheelbarrow=c=>knownSupply(bootSkimCues(c),
        ['wheelbarrow available','wheelbarrow owned','wheelbarrow: available','wheelbarrow: owned'],
        ['wheelbarrow missing','missing wheelbarrow','no wheelbarrow','wheelbarrow unavailable','wheelbarrow: missing','wheelbarrow: unavailable'],
        ['wheelbarrow','wheelbarrows owned'])==='yes';
      if(debris&&(commit||selector)&&options.some(c=>blockedShortcut(c)||!wheelbarrow(c))){
        debrisNeedsTool=true;continue;
      }
      if(commit&&commit.nerve===cost){
        const methods=new Set((commit.cues||[]).map(s=>/^selected method: (abandon|bury|burn|sink|dissolve)$/.exec(normalize(s))?.[1]).filter(Boolean));
        const exact=(methods.size===1&&methods.has(method)&&(!commit.method||commit.method===method))||
           (methods.size===0&&commit.method===method);
        if(exact&&selector?.methodSelected===false){selectionConflict=true;continue;}
        if(exact)return honor?
          decision('ready','Dissolve · '+commit.label,'This attempt costs 14 nerve and consumes Hydrochloric Acid. Torn determines the outcome.',commit):
          decision('ready','Dispose · '+commit.label,'The active game button matches the selected method and nerve cost.',commit);
      }
      if(selector&&selector.nerve===0&&selector.methodSelected===false)setup.push(selector);
    }
    if(setup.length){
      const c=setup[0];
      return decision('ready','Select method · '+c.label,'This press only selects the method in Torn. Check the updated button before spending nerve.',c);
    }
    if(acidBlocked)return decision('not-ready','Hydrochloric Acid missing',
      'Torn shows missing or unavailable acid on this job. Check supplies before using Dissolve.');
    if(maskBlocked)return decision('not-ready','Disposable Mask missing',
      'Torn shows the Disposable Mask is missing or unavailable for this job.');
    if(methodConflict)return decision('unknown','Check the selected method',
      'Disposal method selection disagrees. Check the method in Torn before spending nerve.');
    if(honor)return decision('unknown','No verified Dead Body action',
      'Only the exact Dead Body job and its Dissolve method qualify. Check the job and supplies in Torn; no other job will be chosen.');
    if(jobConflict)return decision('manual','Choose the exact job in Torn',
      'Multiple visible jobs share the same name. Choose the correct job directly in Torn.');
    if(selectionConflict)return decision('unknown','Check the selected method',
      'The method is not selected, but a matching paid button is showing. Review this job in Torn.');
    if(jobHeld)return decision('not-ready','Disposal job blocked',
      'Torn shows a blocked status on this job. Review the job in Torn.');
    if(debrisNeedsTool)return decision('unknown','Check the Building Debris job',
      'Confirm the Wheelbarrow and current availability on this same job in Torn.');
    return decision('manual','Choose and review in Torn','No matching method selection or separate enabled commit could be verified on this screen.');
  }
  // Read-only decision helpers. Deliberately not used by the native action allowlist.
  const preview=(state,title,reason,extra={})=>({state,title,reason,choice:null,...extra});
  const cleanId=x=>typeof x==='string'&&x.trim()===x&&x.length>0&&x.length<=120;
  const optionSet=new Set(['strong-forward','soft-forward','backward']);
  const cellSet=new Set(['neutral','temptation','low','medium','high','failure','concern','hesitation','sensitivity']);
  const isReward=x=>x==='low'||x==='medium'||x==='high';
  // https://wiki.torn.com/wiki/Scamming#Responding_to_a_Target
  const replyRangeHelp='No range showing? Select one reply without submitting it. The PSY2132 Interpersonal Dynamics course unlocks range indicators.';
  // Historical Torn screen-reader description uses a 1-based interval and
  // consecutive named runs. Treat it as descriptive, never as a button target.
  function scamAnnouncement(raw){
    if(typeof raw!=='string'||raw.length>1400)return null;
    const text=normalize(raw);
    const pattern=/^[a-z][a-z -]{0,31} lands between ([1-9]|[1-4]\d|50) and ([1-9]|[1-4]\d|50) with states (.+)$/;
    const match=pattern.exec(text);
    if(!match)return null;
    const start=Number(match[1]),end=Number(match[2]);
    if(start>end||start===1&&end===50)return null;
    const counts={cells:0,rewards:0,failures:0,hazards:0,temptations:0,sensitivities:0};
    let rest=match[3];
    while(rest){
      const token=/^(neutral|low reward|medium reward|high reward|failure|concern|hesitation|sensitivity|temptation)(?: ([1-9]\d?) times?)?(?: |$)/.exec(rest);
      if(!token)return null;
      const n=Number(token[2]||1);
      counts.cells+=n;
      if(counts.cells>end-start+1)return null;
      if(token[1].endsWith('reward'))counts.rewards+=n;
      if(token[1]==='failure')counts.failures+=n;
      if(['concern','hesitation','sensitivity'].includes(token[1]))counts.hazards+=n;
      if(token[1]==='temptation')counts.temptations+=n;
      if(token[1]==='sensitivity')counts.sensitivities+=n;
      rest=rest.slice(token[0].length);
    }
    return counts.cells===end-start+1?{start,end,...counts}:null;
  }
  function assessScammingReply(o){
    const unknown=why=>preview('unknown','Reply range not verified',why);
    if(!o||!cleanId(o.target)||o.target!==o.boardTarget||!cleanId(o.snapshot)||
      o.active!==true||o.modal!==false||o.complete!==true)
      return unknown('The selected reply needs a complete current board for this exact target.');
    if(o.status==='concern')return preview('not-ready','Review Resolve in Torn','Concern is already active. The reply preview does not clear it.');
    if(o.status==='hesitation')return preview('not-ready','Wait and reread the board','Hesitation is already active; check Torn when it clears.');
    if(o.status!=='ready')return unknown('The current reply status is not verified.');
    if(!optionSet.has(o.selectedReply))return unknown('Only one currently selected reply can be assessed.');
    if(o.start==null&&o.end==null)return unknown(replyRangeHelp);
    if(o.target!==o.rangeTarget||o.snapshot!==o.rangeSnapshot)
      return unknown('The shown range is not confirmed for this target and current board. Reread it in Torn.');
    if(o.selectedReply!==o.rangeReply)
      return unknown('The shown range does not match the currently selected reply. Wait for that reply\u2019s range before deciding.');
    const {cells,start,end,current}=o;
    if(!Array.isArray(cells)||cells.length>200||cells.length<1||
      ![start,end,current].every(x=>Number.isInteger(x)&&x>=0&&x<cells.length)||start>end||
      Array.from(cells).some(x=>!cellSet.has(x)))
      return unknown('The marker, range or cell labels are missing or contradict the board.');
    // Historical screen reader fallback before PSY2132: https://www.torn.com/forums.php?p=threads&t=16418382
    // Matching IDs alone cannot prove that a 1-50 announcement is an actual preview.
    if(cells.length===50&&start===0&&end===49)
      return unknown('This interval covers the whole board; the actual reply range is not confirmed. Check for a separate range indicator in Torn.');
    const landing=cells.slice(start,end+1);
    const rewards=landing.filter(isReward).length;
    const failures=landing.filter(x=>x==='failure').length;
    const hazards=landing.filter(x=>['concern','hesitation','sensitivity'].includes(x)).length;
    // Torn Wiki /Scamming: Temptation can move the marker again. Count
    // only initial landings; never infer an ultimate position or payout here.
    const temptations=landing.filter(x=>x==='temptation').length;
    const sensitivities=landing.filter(x=>x==='sensitivity').length;
    const counts={cells:landing.length,rewards,failures,hazards,temptations,sensitivities,currentReward:isReward(cells[current])?cells[current]:null};
    const summary=rewards+'/'+landing.length+' initial landing cells are reward cells; '+failures+' fail; '+hazards+' show other hazards. These are cell counts, not odds.'+
      (temptations?' Temptation cells: '+temptations+'. Landing there can move the marker again, beyond the shown range.':'')+
      (sensitivities?' Sensitivity can move the marker backward.':'')+
      (temptations||sensitivities?' Final landing not predicted.':'');
    if(failures||hazards)return preview('manual','Review risky landing cells',summary,counts);
    if(temptations)return preview('manual','Temptation can extend this move',summary,counts);
    return preview('manual',rewards?'Review the selected reply':'No reward cells within the shown range',summary,counts);
  }
  function previewArsonPreserve(o){
    const unknown=why=>preview('unknown','Preserve not verified',why);
    if(!o||o.goal!=='preserve')return unknown('Only show preservation when requested.');
    if(!cleanId(o.job)||o.job!==o.controlJob||!cleanId(o.snapshot)||o.snapshot!==o.controlSnapshot||
      o.modal!==false||o.selected!==true||o.owned!==true||o.complete!==true||
      o.enabled!==true||o.duplicates!==0||o.nerve!==0||o.control!=='inquire')
      return unknown('An exact selected job and its current zero-nerve Inquire control are required.');
    if(o.status==='preserved')return preview('not-ready','This job is already preserved','No second action is needed.');
    if(o.status!=='unopened')return unknown('Only an explicitly unopened job qualifies.');
    return preview('manual','Preserve this job in Torn','Inquire can carry this job into tomorrow, but may prevent another copy from spawning.');
  }

  // https://wiki.torn.com/wiki/Graffiti — a reputation star is not crew membership.
  function previewGraffitiCrew(o){
    const unknown=why=>preview('unknown','Crew progress not verified',why);
    if(!o||!cleanId(o.district)||o.district!==o.evidenceDistrict||!cleanId(o.snapshot)||o.snapshot!==o.evidenceSnapshot||
       o.complete!==true||o.modal!==false||(o.member!==true&&o.member!==false)||
       !Number.isInteger(o.stars)||o.stars<0||o.stars>5||!Number.isInteger(o.tags)||o.tags<0||
       !Number.isFinite(o.skill)||o.skill<1||o.skill>100)
      return unknown('The district, its current reputation, skill and crew status must be visible together.');
    const stars=[25,50,100,250,500].filter(n=>o.tags>=n).length;
    if(o.stars!==stars)return unknown('The shown stars and current district tag count disagree.');
    if(o.member)return preview('manual','Crew membership confirmed','Check the district lock separately; membership does not prove every district is open.');
    // Emforus's player guide documents all five pre-crew districts, including
    // West Side and Residential District. The wiki lists three examples.
    const playerRoute=['west side','residential district'].includes(o.district);
    if(!playerRoute&&!['east side','north side','red-light district'].includes(o.district))
      return preview('manual','Check the crew district','This district is not a documented source of the crew-joining unique.');
    const sourceNote=playerRoute?' The player guide documents this district; verify the actual outcome in Torn.':'';
    if(o.stars<5)return preview('not-ready','Build this district\u2019s reputation',(500-o.tags)+' more current district tags to reach five stars.');
    if(o.skill<70)return preview('not-ready','Reach Graffiti skill 70','Five stars alone do not grant crew membership.');
    if(o.crewUnique!==true)return preview('manual','Look for the crew-joining unique','Five stars and skill 70 meet the documented threshold, but no crew-joining outcome is confirmed.'+sourceNote);
    return preview('manual','Crew-joining unique visible','Review this specific unique in Torn; crew membership and district unlocks are confirmed separately.'+sourceNote);
  }

  function scammingStage(rows,settings={}){
    const replyManual=(title,reason)=>({...decision('manual',title,reason),
      compactReason:'Replies are manual. Select a reply in Torn and check its landing range before submitting.'});
    if(settingsFor('scamming',settings).goal==='manual')return replyManual('Review the current board in Torn',
      replyRangeHelp+' The guide does not pick or submit replies.');
    const sameAction=rows.filter(c=>c.action==='capitalize'&&exactStageLabel(c));
    const candidates=sameAction.filter(c=>c.nerve===3);
    if(!candidates.length)return replyManual('Review reply choices in Torn',
      'Handle replies and other steps manually in Torn. Compare where a reply can land, not cells it only crosses. '+replyRangeHelp);
    let unavailable=0, known=[], unknown=0;
    for(const c of candidates){
      const cues=(c.cues||[]).map(normalize);
      const has=rx=>cues.some(s=>rx.test(s));
      if(blockedShortcut(c)||cues.some(cue=>rewardActionHold('scamming',cue))){
        unavailable++;continue;
      }
      const reward=has(/^(?:current (?:pip|marker|position): (?:in )?(?:(?:green |low |medium |high )?(?:reward|payout) (?:cell|zone))|(?:current )?(?:pip|marker) (?:is )?in (?:a |the )?(?:(?:green |low |medium |high )?(?:reward|payout) (?:cell|zone)))$/);
      const outside=has(/^(?:current (?:pip|marker|position): (?:outside (?:the )?reward zone|not in (?:the )?reward zone|non-reward cell|neutral cell|red cell|failure cell|concern cell|hesitation cell|temptation cell|sensitivity cell)|(?:current )?(?:pip|marker) (?:is )?(?:outside (?:the )?reward zone|not in (?:the )?reward zone))$/);
      const tiers=new Set(cues.map(s=>/^current (?:pip|marker|position): (?:in )?(low|medium|high) (?:reward|payout) (?:cell|zone)$/.exec(s)?.[1]).filter(Boolean));
      if(reward&&outside||tiers.size>1){unknown++;continue;}
      if(outside){unavailable++;continue;}
      if(!reward||!shortcutAllowed('scamming',c,c)){unknown++;continue;}
      known.push(c);
    }
    if(known.length>1||known.length===1&&sameAction.filter(c=>stageLabel(c)===stageLabel(known[0])).length!==1)
      return decision('manual','Choose the exact target in Torn','Multiple controls match. Review the current board yourself.');
    if(known.length===1)return decision('ready','Capitalize · '+known[0].label,
      'The marker is currently in a reward cell. This 3-nerve choice ends this round.',known[0]);
    if(unavailable&&!unknown)return decision('not-ready','No confirmed eligible payout','The current target is outside a reward cell or Torn shows a restriction.');
    return decision('unknown','Check the current reward cell','The guide needs an exact 3-nerve Capitalize and the current marker in a reward cell. A projected landing range does not count.');
  }
  // Emforus's in-game Arson guide, Torn forum 16510947: Inquire can keep a
  // job past reset, but a preserved job can prevent its duplicate appearing.
  const preservationCue=cue=>['unopened job','unopened','already preserved','job preserved','preserved',
    'in progress','job started','already opened'].includes(statusCueLabel(cue));
  function arsonPreservation(rows){
    const manual=(title,reason,compactReason)=>({...decision('manual',title,reason),compactReason});
    const generic=manual('Check the exact job in Torn',
      'A manual zero-nerve Inquire can keep an unopened in-game job past the daily reset. A preserved job can prevent its duplicate spawning. This mode never forwards any action.',
      'Check the exact job in Torn. Preserve mode is manual; no action is sent.');
    const offers=rows.filter(c=>c.action==='inquire'&&exactStageLabel(c));
    if(offers.length!==1)return generic;
    const row=offers[0],cues=(row.cues||[]).map(c=>statusCueLabel(normalize(c)));
    const open=cues.some(c=>['unopened job','unopened'].includes(c));
    const saved=cues.some(c=>['already preserved','job preserved','preserved'].includes(c));
    if(row.nerve!==0||open===saved||cues.some(c=>['in progress','job started','already opened'].includes(c)))return generic;
    if(saved)return {...decision('not-ready','Already preserved','No action needed for this in-game job.'),compactReason:'Already preserved. No action needed.'};
    if(row.nativeCommit!==true||blockedShortcut(row))return generic;
    return manual('Unopened job shown',
      'Inquire manually in Torn (0 nerve) only if you want to keep this job into tomorrow. Keeping it can prevent a duplicate from spawning.',
      'Unopened job shown. Use Inquire manually in Torn (0 nerve) if you want to keep it past the reset.');
  }
  function arsonStage(rows,settings={}){
    const goal=settingsFor('arson',settings).goal;
    if(goal==='preserve')return arsonPreservation(rows);
    if(goal==='manual')return decision('manual','Review the current job in Torn',
      'This guide only checks clearly available rewards. It does not suggest or perform setup actions.');
    const sameAction=rows.filter(c=>c.action==='collect'&&exactStageLabel(c));
    const candidates=sameAction.filter(c=>c.nerve===2);
    let unavailable=0, unknown=0, known=[];
    for(const c of candidates){
      const cues=(c.cues||[]).map(normalize);
      const has=rx=>cues.some(s=>rx.test(s));
      if(blockedShortcut(c)||cues.some(cue=>rewardActionHold('arson',cue))){
        unavailable++;continue;
      }
      if(!has(/^(?:status: )?(?:reward ready|reward ready to collect|reward available to collect|reward is ready to collect)[.!]?$/)||!shortcutAllowed('arson',c,c)){
        unknown++;continue;
      }
      known.push(c);
    }
    if(known.length>1||known.length===1&&sameAction.filter(c=>stageLabel(c)===stageLabel(known[0])).length!==1)
      return decision('manual','Choose the exact job in Torn','More than one Collect could match. Review the job yourself.');
    if(known.length===1)return decision('ready','Collect reward · '+known[0].label,
      'Torn explicitly shows this reward can be collected for 2 nerve.',known[0]);
    if(unavailable&&!unknown){
      // Only give a specific payout state for one exact job. A different row,
      // conflicting states, or another kind of hold should not pick the story.
      if(candidates.length===1&&sameAction.length===1){
        const cues=(candidates[0].cues||[]).map(c=>statusCueLabel(normalize(c)));
        const labels=[
          ['awaiting review','pending review','under review','review pending','reward pending','pending reward'],
          ['already collected','reward collected'],
          ['failed','job failed']
        ];
        const groups=labels.map(group=>cues.some(c=>group.includes(c)));
        if(groups.filter(Boolean).length===1){
          const explanations=[
            ['Awaiting review','The reward is awaiting review and is not available yet.'],
            ['Already collected','Reward already collected. No action needed.'],
            ['Job failed','This job failed. No reward is ready to collect.']
          ];
          const [title,reason]=explanations[groups.indexOf(true)];
          return {...decision('not-ready',title,reason),compactReason:reason};
        }
      }
      return decision('not-ready','Reward is not ready','Torn shows a hold or an ineligible reward. Check the job\u2019s current status.');
    }
    // Inquire/Breach identify the in-game job offer, not a reward or a
    // verified setup stage. Give read-only guidance without selecting it.
    const offers=rows.filter(c=>['inquire','breach'].includes(c.action)&&exactStageLabel(c));
    if(!sameAction.length&&offers.length){
      const jobs=new Set(offers.map(stageLabel));
      const available=offers.filter(c=>!blockedShortcut(c)&&!/^sample target/i.test(c.label));
      if(jobs.size!==1||!available.length)
        return decision('manual','Review job offers in Torn','No exact job offer is selected. Review the current job and availability in Torn.');
      return decision('manual','Review job offer in Torn',
        'An Inquire or Breach control is shown, not a reward. Review the in-game job and its requirements yourself. Do only forwards a verified Collect.');
    }
    return decision('unknown','Check whether the reward is ready','A finished-looking job, elapsed timer or star does not establish that its reward is available.');
  }

  function stageDecision(key,rows,config,skill,forwardOnly=false){
    if(key==='disposal')return disposalStage(rows,config);
    if(key==='scamming')return scammingStage(rows,config,skill);
    if(key==='arson')return arsonStage(rows,config,skill);
    if(key==='hustling')return hustlingStage(rows,config,skill);
    if(key==='forgery')return forgeryStage(rows,config,skill);
    if(key==='burglary')return burglaryStage(rows,config,skill,forwardOnly);
    if(key==='cracking')return crackingStage(rows,config,skill,forwardOnly);
    return bootSkimGuidance(key,rows,config,skill,forwardOnly);
  }
  function venueResult(key,rows,picked,config,pinned=false,skill=null){
    if(pinned&&picked)return {state:'ready',title:picked.action+' - '+picked.label,choice:picked,
      reason:'Do is pinned to this exact option. Choose Automatic recommendations to use your strategy again.'};
    if(picked)return {state:'ready',title:picked.action+' · '+picked.label,choice:picked,
      reason:'Current page evidence matches the selected strategy. This is not a success prediction.'};
    if(key==='searchforcash'&&['progress','unique'].includes(config.goal)&&rows.length&&rows.every(missingSearchItem)){
      const names=[...new Set(rows.map(missingSearchItem))].join(' or ');
      return {state:'not-ready',title:'Required Search item missing',choice:null,
        reason:'Torn shows a missing '+names+' for '+(rows.length===1?'this '+searchVenue(rows[0].label)+' search.':'the visible searches.')};
    }
    if(key==='searchforcash'&&config.goal==='progress'&&rows.length&&rows.every(c=>
      c.action==='search'&&c.nativeCommit===true&&c.nerve===2&&blockedShortcut(c)))return {
      state:'not-ready',title:'Visible Searches are unavailable',choice:null,
      reason:'Each recognized Search shows a restriction. Check Torn for a pending action, cooldown, or missing nerve before trying again.'
    };
    if(key==='searchforcash'&&config.goal==='progress'){
      const exact=rows.filter(c=>shortcutAllowed(key,c,c));
      const allowed=exact.filter(c=>skill===null||skill>=75||searchVenue(c.label)!=='fountain');
      if(exact.length&&!allowed.length)return {
        state:'not-ready',title:'Fountain needs skill 75',choice:null,check:'search skill below unlock',
        reason:'The only verified Search is Fountain, which needs skill 75. Check the entered skill or wait for another option.'
      };
      if(allowed.length&&allowed.every(c=>!Number.isFinite(c.condition)||c.condition<0||c.condition>100))return {
        state:'unknown',title:'Search opportunity not verified',choice:null,check:'search opportunity unreadable',
        reason:'The guide found a Search button but could not verify its opportunity percentage. Check the percentage on that same row.'
      };
    }
    if(key==='pickpocketing'&&config.goal==='progress'&&rows.length&&rows.every(c=>
      c.action==='pickpocket'&&c.nativeCommit===true&&c.nerve===5&&blockedShortcut(c)))return {
      state:'not-ready',title:'Visible marks are unavailable',choice:null,
      reason:'Each recognized Pickpocket shows a restriction. Check Torn for a pending action, cooldown, or missing nerve.'
    };
    if(key==='pickpocketing'&&config.goal==='progress'){
      const {mode}=settingsFor(key,config);
      const verified=rows.filter(c=>shortcutAllowed(key,c,c));
      const higher=[1,2].find(m=>m>mode&&choosePocket(verified,m,skill));
      if(higher!==undefined&&!choosePocket(verified,mode,skill))return {
        state:'not-ready',title:'No marks match '+names[mode],choice:null,
        reason:'A visible mark matches '+names[higher]+' instead. Do keeps your current risk setting. Wait for another mark or adjust Risk in Settings yourself.'
      };
    }
    if(key==='searchforcash'&&config.goal==='components')return {
      state:'unknown',title:'Check the Junkyard',choice:null,
      reason:'This strategy only searches the Junkyard. Check that its Search is enabled and its current activity is readable, or choose Best shown opportunity to consider other locations.'
    };
    if(key==='searchforcash'&&config.goal==='unique')return {
      state:'unknown',title:'No verified unique Search',choice:null,
      reason:'This strategy needs a visible unique indicator on the same enabled Search row. It does not fall back to ordinary searches.'
    };
    if(key==='graffiti'&&config.district)return {
      state:'unknown',title:'Check '+config.district,choice:null,
      reason:'Do stays in your preferred district. Check usable paint and an enabled Spray there'+
        (config.goal==='unique'?' with a visible unique on that same row':'')+
        ', or clear Preferred district to consider others.'
    };
    if(config.goal==='unique'&&['graffiti','shoplifting','pickpocketing'].includes(key)){
      const action={graffiti:'Spray',shoplifting:'Shoplift',pickpocketing:'Pickpocket'}[key];
      return {state:'unknown',title:'No verified unique option',choice:null,
        reason:'Visible unique only needs a unique indicator on the same enabled '+action+
          ' option. Your other settings still apply. It does not fall back to ordinary attempts.'};
    }
    if(!rows.length){
      const help=laterHelp(key,config.goal);
      return {state:'unknown',title:'No verified option',choice:null,
        reason:help||'No matching enabled control is readable. Check the native crime options.',
        diagnoseEmpty:!help};
    }
    return {state:config.goal==='manual'?'manual':'unknown',title:'Check the current stage',choice:null,
      reason:key==='shoplifting'?'Check the shop\u2019s displayed notoriety and security. The guide needs a match for both.':
      key==='graffiti'?'Select a district and make sure Torn shows usable paint.':laterHelp(key,config.goal)||
      'No readable target matches this strategy. Check Torn or change this crime\u2019s settings.'};
  }
  function guide(key,members,settings={},skill=null){
    const {mode,goal,district,preferredSkimmer,detailsMin,maxNotoriety,stockMin}=settingsFor(key,settings);
    let m=members;
    if(goal==='manual')return null;
    if(goal==='unique')m=m.filter(uniqueReady);
    if(key==='searchforcash'&&goal==='components')m=m.filter(c=>['junkyard','search the junkyard'].includes(normalize(c.label)));
    if(key==='bootlegging'){
      if(goal==='sell')return one(m.filter(c=>c.action==='sell counterfeit dvds'&&has(c,'stock ready')&&
        (numberCue(c,'finished stock')??-1)>=stockMin));
      const copy=m.filter(c=>c.action==='copy dvds'&&(has(c,'blanks ready')||(numberCue(c,'blank dvds')??0)>0));
      if(copy.length===1)return copy[0];
      const scored=copy.map(c=>{
        const weight=dvdWeights[normalize(c.label)],done=numberCue(c,'finished stock'),queued=numberCue(c,'queued');
        return weight&&done!==null&&queued!==null?{c,score:(done+queued)/weight}:null;
      });
      return scored.length&&scored.every(Boolean)?[...scored].sort((a,b)=>a.score-b.score)[0].c:null;
    }
    if(key==='graffiti'){
      const known=new Set(districtOptions.map(districtKey));
      const eligible=m.filter(c=>['spray','spray paint','tag'].includes(c.action)&&
        known.has(districtKey(c.label))&&paintSignals(c.cues));
      let wanted=district?eligible.filter(c=>districtKey(c.label)===districtKey(district)):eligible;
      if(goal==='reputation'){
        const near=wanted.map(c=>({c,tags:reputationTagCount(c)}))
          .filter(x=>Number.isSafeInteger(x.tags)&&x.tags>=0&&x.tags<500)
          .sort((a,b)=>b.tags-a.tags);
        return near[0]?.c??null;
      }
      if(district)return one(wanted);
      return one(wanted.filter(c=>has(c,'selected district')));
    }
    if(key==='shoplifting')return shopPick(m,{mode,goal,maxNotoriety},skill);
    if(key==='cardskimming'){
      if(goal==='install'){
        const defaultLocation=skill!==null&&skill>=25?'gas station':'post office';
        return one(m.filter(c=>c.action==='install skimmer'&&has(c,'supplies ready')&&
          normalize(c.label)===(preferredSkimmer?normalize(preferredSkimmer):defaultLocation)));
      }
      const ready=m.filter(c=>c.action==='recover skimmer'&&has(c,'ready to recover')&&
        (numberCue(c,'card details')??-1)>=detailsMin);
      return ready.length===1?ready[0]:ready.length&&ready.every(c=>numberCue(c,'card details')!==null)?
        [...ready].sort((a,b)=>numberCue(b,'card details')-numberCue(a,'card details'))[0]:null;
    }
    if(key==='burglary'){
      const available=m.filter(c=>!has(c,'too dangerous')&&!has(c,'expired'));
      if(goal==='case')return one(available.filter(c=>c.action==='case'&&has(c,'needs casing')&&!c.allClear));
      const ready=available.filter(c=>c.action==='burglarize'&&c.allClear);
      const home=ready.filter(c=>has(c,'residential'));
      return one(home)||one(ready);
    }
    if(key==='hustling'&&goal==='demo')return one(m.filter(c=>c.action==='demonstrate'&&(numberCue(c,'audience')??0)>0));
    if(key==='cracking'){
      if(goal==='progress'){
        const ready=m.filter(c=>c.action==='crack'&&has(c,'all characters revealed')&&!has(c,'rig overheated'));
        if(ready.length)return one(ready);
      }
      return recommend(m.filter(c=>!has(c,'rig overheated')),mode,key,skill);
    }
    if(key==='forgery'){
      const ready=m.filter(c=>eligibleStage.forgery(c)&&!has(c,'cooldown'));
      return one(ready.filter(c=>has(c,'final step')))||one(ready);
    }
    if(['disposal','scamming','arson'].includes(key))return stageDecision(key,m,settings,skill).choice;
    return recommend(m,mode,key,skill);
  }

  // Torn Wiki /Pickpocketing: the badge is a unique on a RUNNING Police
  // Officer. Match explicit visible motion, never icons alone or another mark.
  function pigRustlerEvidence(list,allowed=false){
    const wait=reason=>({choice:null,reason});
    if(allowed!==true)return wait('Allow risky Pig Rustler attempts on this page to use Merit. Do keeps its current risk setting.');
    const officers=list.filter(c=>normalize(c.label)==='police officer'&&c.action==='pickpocket');
    if(officers.length!==1)return wait('Torn must show one clearly identified Police Officer with a Pickpocket action.');
    const c=officers[0];
    const statuses=new Set((c.cues||[]).map(normalize).map(s=>
      /^(?:(?:target )?status: |(?:police officer|target) (?:is )?)?(running|walking|jogging|standing|sitting|loitering|distracted|on (?:the )?phone|listening to music|begging|stumbling|soliciting)[.!]?$/.exec(s)?.[1]).filter(Boolean));
    const contrary=(c.cues||[]).map(normalize).some(s=>/^(?:(?:target )?status: |(?:police officer|target) (?:is )?)?not running[.!]?$/.test(s)||
      /^(?:unique outcome unavailable|no unique outcomes?)[.!]?$/.test(s));
    if(contrary||statuses.size!==1||!statuses.has('running'))
      return wait('Wait for an unambiguous Running status and no conflicting availability clues on the Police Officer.');
    if(c.nativeUnique!==true)return wait('Wait for a verified unique outcome on the officer\u2019s Pickpocket button.');
    if(!shortcutAllowed('pickpocketing',c,c))return wait('The officer\u2019s Pickpocket button must be enabled and clearly cost 5 nerve.');
    return {choice:c,reason:''};
  }
  // Torn Wiki /Honors: use only skinny marks for Slim Pickings.
  // No inferred progress and no body-size guessing from icons or target names.
  function slimPickingsEvidence(list,config,skill){
    const wait=reason=>({choice:null,reason});
    const typed=list.filter(c=>{
      if(c.action!=='pickpocket')return false;
      const {build,contradicts}=pocketEvidence(c.cues);
      return !contradicts&&build.size===1&&build.has('skinny');
    });
    if(!typed.length)return wait('No target has a single, explicit Skinny build. An icon or conflicting build does not count.');
    const enabled=typed.filter(c=>shortcutAllowed('pickpocketing',c,c));
    if(!enabled.length)return wait('The Skinny target needs an enabled, verified 5-nerve Pickpocket control.');
    // Count lookalikes even when they fail the build or native control checks.
    const exact=enabled.filter(c=>list.filter(x=>x.action===c.action&&normalize(x.label)===normalize(c.label)).length===1);
    if(!exact.length)return wait('Torn shows more than one row with the same target label. Merit cannot choose between them.');
    const choice=choosePocket(exact,config.mode,skill);
    return choice?{choice,reason:''}:wait('No verified Skinny target meets your current risk rules.');
  }
  function shortcutChoice(key,list,settings,skill,slot,pigRisk=false){
    if(slot!=='do'&&slot!=='merit')return null;
    const config=settingsFor(key,settings);
    if(slot==='merit'&&!config.merit)return null;
    return recommendedChoice(key,list,slot==='do'?{...config,merit:''}:config,skill,true,slot==='merit'&&pigRisk);
  }
  function spoiledRottenEvidence(list){
    const trash=list.filter(c=>['trash','search the trash'].includes(normalize(c.label)));
    if(trash.length!==1)return {choice:null,reason:'Torn must show one clearly identified Trash Search.'};
    const c=trash[0];
    if(c.action!=='search'||!shortcutAllowed('searchforcash',c,c))
      return {choice:null,reason:'The Trash Search must be enabled and clearly cost 2 nerve.'};
    return {choice:c,reason:''};
  }
  function shoreThingEvidence(list){
    // Torn Wiki Sand and player guide 16343473: this is a displayed reading,
    // not the probability of finding Sand.
    const beach=list.filter(c=>['beach','search the beach'].includes(normalize(c.label)));
    const wait=reason=>({choice:null,reason});
    if(beach.length!==1)
      return wait('Torn must show one clearly identified, enabled Beach Search. Check Beach access and the Metal Detector.');
    const c=beach[0];
    if((c.cues||[]).map(normalize).some(x=>
      /\b(?:required item: metal detector|missing (?:the )?metal detector|no metal detector|metal detector (?:required|missing|unavailable))\b/.test(x)))
      return wait('Torn shows that a Metal Detector is required for this Beach search.');
    if(c.action!=='search'||!shortcutAllowed('searchforcash',c,c))
      return wait('The Beach Search must be enabled and clearly cost 2 nerve.');
    if(!Number.isFinite(c.beachTide)||c.beachTide<0||c.beachTide>100||hasContraryTide(c.cues))
      return wait('No verified low-tide reading on the Beach row. A generic location percentage does not count.');
    if(c.beachTide<70)
      return wait('The Beach shows '+c.beachTide+'% low tide. Wait for at least 70%.');
    return {choice:c,reason:''};
  }
  function zeroLiabilityEvidence(list,config,skill){
    const rows=list.filter(c=>c.action==='recover skimmer');
    if(!rows.length)return {choice:null,reason:'No recoverable device with a verified on-device count is shown.'};
    const stage=c=>bootSkimGuidance('cardskimming',[c],config,skill);
    const verified=rows.filter(c=>stage(c)?.choice===c&&shortcutAllowed('cardskimming',c,c));
    const distinct=verified.filter(c=>rows.filter(r=>normalizedStageTarget(r)===normalizedStageTarget(c)).length===1);
    if(distinct.length===1)return {choice:distinct[0],reason:''};
    if(distinct.length>1)return {choice:null,reason:'More than one verified device meets the threshold. Choose one in Torn.'};
    if(verified.length)return {choice:null,reason:'Multiple rows share a device location. Verify the exact row in Torn.'};
    const fallback=bootSkimGuidance('cardskimming',rows,config,skill);
    if(rows.some(c=>stage(c)?.choice))return {choice:null,reason:'The exact 4-nerve Recover control is not verified.'};
    return {choice:null,reason:fallback?.reason||'No verified recovery is ready.'};
  }
  function recommendedChoice(key,list,settings,skill,verifiedVenueOnly=false,pigRisk=false){
    const {merit,config}=meritConfig(key,settingsFor(key,settings),skill);
    if((merit&&!merit.goal)||config.goal==='manual')return null;
    if(key==='pickpocketing'&&config.merit==='pig-rustler')return pigRustlerEvidence(list,pigRisk).choice;
    if(key==='pickpocketing'&&config.merit==='slim-pickings')return slimPickingsEvidence(list,config,skill).choice;
    if(key==='searchforcash'&&config.merit==='shore-thing')return shoreThingEvidence(list).choice;
    if(key==='searchforcash'&&config.merit==='spoiled-rotten')return spoiledRottenEvidence(list).choice;
    if(key==='cardskimming'&&config.merit==='zero-liability')return zeroLiabilityEvidence(list,config,skill).choice;
    const automaticGraffiti=key==='graffiti'&&!merit&&!config.district&&config.goal==='progress';
    const explicitGraffitiSelection=automaticGraffiti&&list.some(c=>
      ['spray','spray paint','tag'].includes(c.action)&&has(c,'selected district'));
    // Preserve aliases and non-native lookalikes until identity is checked.
    if(key==='graffiti'||key==='shoplifting'){
      const counts=new Map();
      const relevant=c=>key==='graffiti'?['spray','spray paint','tag'].includes(c.action):c.action==='shoplift';
      const venue=key==='graffiti'?districtKey:shopKey;
      for(const c of list)if(relevant(c)){
        const id=venue(c.label);
        counts.set(id,(counts.get(id)||0)+1);
      }
      list=list.filter(c=>!relevant(c)||counts.get(venue(c.label))===1);
    }
    if(automaticGraffiti){
      // A fallback must not replace a selected district, even if its control is stale or blocked.
      if(!explicitGraffitiSelection){
        const known=new Set(districtOptions.map(districtKey));
        return one(list.filter(c=>shortcutAllowed('graffiti',c,c)&&
          known.has(districtKey(c.label))&&paintSignals(c.cues)));
      }
      if(list.filter(c=>has(c,'selected district')&&['spray','spray paint','tag'].includes(c.action)).length!==1)
        return null;
    }
    const candidates=key==='graffiti'&&config.merit==='urban-legend'?list.filter(c=>shortcutAllowed(key,c,c)):list;
    const staged=stageDecision(key,candidates,config,skill,verifiedVenueOnly);
    const ready=candidates.filter(c=>!blockedShortcut(c)&&(key!=='searchforcash'||!missingSearchItem(c))&&
      (!verifiedVenueOnly||shortcutAllowed(key,c,c)));
    // Do not let an unavailable high-ranked venue mask a ready alternative.
    // Keep the full list for staged crimes, where rows also carry phase evidence.
    return staged?staged.choice:guide(key,ready,config,skill);
  }
  const hasContraryTide=cues=>(cues||[]).some(c=>
    /\b(?:high tide|tide is high|not (?:at )?low tide|tide is not low)\b/.test(normalize(c)));
  function beachTideReading(labels,cues){
    if(hasContraryTide([...labels,...cues]))return null;
    const readings=labels.map(normalize).map(label=>{
      const m=label.match(/^(?:low tide|tide is low)\s*\((\d{1,3}(?:\.\d+)?)%\)$/);
      return m?Number(m[1]):null;
    });
    return readings.length===1&&readings[0]!==null&&readings[0]<=100?readings[0]:null;
  }
  function percentCondition(text, tooltip=false){
    const raw=normalize(text);
    const parsed=raw.match(tooltip?/\((\d{1,3}(?:\.\d+)?)%\)$/:/^(\d{1,3}(?:\.\d+)?)%$/);
    if(!parsed)return null;
    const value=Number(parsed[1]);return value>=0&&value<=100?value:null;
  }
  function route(url) {
    if (!['/page.php','/loader.php'].includes(url.pathname)) return '';
    const sids=url.searchParams.getAll('sid');
    if (sids.length!==1 || sids[0]!=='crimes') return '';
    const key=url.hash.match(/^#\/([a-z]+)(?:[/?&]|$)/i)?.[1]?.toLowerCase();
    return key && Object.prototype.hasOwnProperty.call(profiles,key) ? key : '';
  }
  if (typeof module !== 'undefined' && module.exports && typeof document === 'undefined') {
    module.exports={cinephileReadout,characterGuessReadout,tekkersReadout,allVenueActionsHeld,compactDoStatus,scamAnnouncement,pocketTitleWithTimer,pocketPhysicalBuild,loadedStockCues,crimeHonors,slimPickingsEvidence,shoreThingEvidence,spoiledRottenEvidence,pigRustlerEvidence,notoriousStatus,zeroLiabilityEvidence,lineOfCreditStatus,crownJewelBlocker,urbanLegendStatus,meritPlan,meritConfig,previewGraffitiCrew,assessScammingReply,previewArsonPreserve,beginGesture,releaseGesture,gestureExpected,stageDecision,profiles,skillNotes,parseSkill,checkSkillInput,recommend,route,verbs,canDispatch,strategies,settingsFor,guide,bootSkimGuidance,venueResult,laterHelp,shortcutAllowed,shortcutSupported,recommendedChoice,shortcutChoice,configKey,percentCondition,beachTideReading,liveSearchControl,observedCrimeControl,shopSignals,paintSignals,districtKey,shopNotoriety}; return;
  }
  const transparent=style=>style.opacity==='0'&&style.display!=='contents';
  // One synchronous read pass can reuse style handles shared by many rows.
  // A later refresh or final commit recheck always starts from fresh styles.
  let readStyles=null;
  function computedStyle(n){
    if(!readStyles)return getComputedStyle(n);
    let style=readStyles.get(n);
    if(!style){style=getComputedStyle(n);readStyles.set(n,style);}
    return style;
  }
  function visible(n){
    if(!n?.isConnected||!n.getClientRects().length||n.closest('[hidden],[inert],[aria-hidden="true"]'))return false;
    const own=computedStyle(n);
    if(own.visibility!=='visible'||transparent(own))return false;
    // Computed opacity is not inherited, but a zero-opacity ancestor hides
    // this control. Distance outside the viewport is not a visibility veto.
    for(let parent=n.parentElement;parent;parent=parent.parentElement)
      if(transparent(computedStyle(parent)))return false;
    return true;
  }
  const enabled=n=>visible(n) && !n.matches(':disabled') && !n.closest('[aria-disabled="true"],[data-state="disabled"],[data-disabled="true"],.disabled')&&
    computedStyle(n).pointerEvents!=='none';
  const routeNow=()=>location.pathname+location.search+location.hash;
  const isCommit=button=>button.matches('button.commit-button, button[class^="commitButton___"], button[class*=" commitButton___"]');
  // A collapsed tablet methods section can mirror the real picker controls.
  // Only the real picker can establish a disposable method or selected state.
  const methodChip=button=>button.matches('button[class*="methodButton___"]')&&
    !button.matches('[class*="methodButtonDummy"]')&&
    !button.closest('[class^="tabletMethodsSection"],[class*=" tabletMethodsSection"]')&&!isCommit(button);
  const nativeCommitOf=(button,key)=>observedCrimeControl(button.getAttribute('aria-label'),key,isCommit(button));
  function disposalOption(button){
    if(!methodChip(button))return null;
    const method=normalize(button.getAttribute('aria-label')||button.textContent);
    if(!Object.hasOwn(disposalCost,method))return null;
    const states=[button.getAttribute('aria-pressed'),button.getAttribute('aria-selected')].filter(s=>s!==null);
    const visual=button.matches('.selected,[class*="selected___"]');
    const conflict=states.some(s=>!['true','false'].includes(s))||new Set(states).size>1||
      (visual&&states.includes('false'));
    return {action:'select '+method,method,methodSelected:!conflict&&(visual||states.includes('true')),
      methodConflict:conflict,setup:true};
  }
  const actionOf=(button,key)=>{
    // Selectors are not commit controls, even if their label and CSS look close.
    if(key==='disposal')return disposalOption(button)?.action||nativeCommitOf(button,key)?.action||null;
    if(key==='scamming'&&button.matches('[class*=responseTypeButton],.response-type-button'))return null;
    const observed=nativeCommitOf(button,key);
    if(observed)return observed.action;
    // If an accessible name exists, it must agree; generic icon titles do not
    // get to override an unrelated visible or accessible label.
    const aria=normalize(button.getAttribute('aria-label'));
    const text=normalize(button.textContent);
    // Preserve an exact wrong-cost label as conflict evidence, never as a native commit.
    if(isCommit(button)&&((key==='arson'&&/^collect, [0-9]{1,2} nerve$/.test(aria))||
      (key==='scamming'&&/^capitalize, [0-9]{1,2} nerve$/.test(aria))||
      (key==='cracking'&&/^crack, [0-9]{1,2} nerve$/.test(aria))))return aria.split(',')[0];
    if(key==='bootlegging'&&isCommit(button)&&/^sell(?: counterfeit dvds)?, [0-9]{1,2} nerve$/.test(aria))
      return 'sell counterfeit dvds';
    const matches=(aria?[aria]:text?[text]:[normalize(button.getAttribute('title'))])
      .map(s=>s.match(verbs[key])?.[1]).filter(Boolean);
    return matches[0]||null;
  };
  function anchor(){
    const roots=[...document.querySelectorAll('.crime-root, #crimes-root')];
    if(roots.length){
      // Responsive and transitional layouts can leave a previous root in
      // the document. Only one visible explicit crime root can own a press.
      const live=roots.filter(visible);
      return live.length===1?live[0]:null;
    }
    const fallback=[...document.querySelectorAll('#mainContainer #main, #mainContainer [role="main"], main')];
    if(!fallback.length)return document.getElementById('mainContainer');
    const visibleFallback=fallback.filter(visible);
    // Ignore hidden copies. Nested wrappers are one branch, but unrelated
    // visible branches cannot safely identify the active crime panel.
    const owners=visibleFallback.filter(root=>!visibleFallback.some(other=>other!==root&&root.contains(other)));
    return owners.length===1?owners[0]:null;
  }
  let currentSettings=settingsFor('');
  const readSettings=key=>{
    try{return settingsFor(key,JSON.parse(localStorage.getItem(configKey(key))||'{}'));}
    catch(_){return settingsFor(key);}
  };
  function saveSettings(key,patch){
    if(!key||rendered!==key||trimSettings()!==key)return;
    if(Object.keys(patch).some(k=>k!=='merit'))pinned=null;
    if(Object.hasOwn(patch,'merit')&&patch.merit!==currentSettings.merit)pigRisk=false;
    gesture=null;currentSettings=settingsFor(key,{...currentSettings,...patch});
    try {localStorage.setItem(configKey(key),JSON.stringify(currentSettings));}catch(_){}
    handoff='';update();
  }
  const trimSettings=()=>route(new URL(location.href));
  const levels=new Map();
  let pigRisk=false;
  let clearDiagnostics=()=>{};
  let lastMark=null, lastMeritMark=null, findDo, findMerit, shownDoTarget=null, panel, status, advice, selector, riskWrap, riskCaption, riskHint, riskHelp, docs, title, skillInput,
    go, meritGo, meritSummary, compactDo, compactMerit, enable, pinList, enableLabel, pinHelp, nextHeadline, nextMeta, settings, scheme, strategyControl, extraWrap, meritControl, meritHelp, pigRiskLabel, pigRiskInput, guideLink, armed=false, timer=null, rendered='', pinned=null, displayed=Object.create(null), pinnedChoices=[],
    gesture=null, authorized=true, inClick=false, lastAction=-Infinity, handoff='', handoffSlot='do', observedRoute=null;
  // Torn PDA tab state supplements browser focus; it never arms a shortcut.
  // Use the initial snapshot plus events, without an asynchronous bridge call
  // whose reply could arrive after a newer inactive state.
  const pdaTab=window.__tornpda?.tab;
  const pdaUid=typeof pdaTab?.uid==='string'?pdaTab.uid:null;
  let pdaVeto=false;
  function readPdaState(state){
    if(!state || (pdaUid!==null && state.uid!==pdaUid) ||
      typeof state.isActiveTab!=='boolean' || typeof state.isWebViewVisible!=='boolean')return false;
    pdaVeto=!state.isActiveTab || !state.isWebViewVisible || state.isOnScreen===false;
    return true;
  }
  const active=()=>!pdaVeto&&!document.hidden&&document.hasFocus();

  function clearMark(){
    lastMark?.removeAttribute('data-tcg-highlight'); lastMark=null;
    lastMeritMark?.removeAttribute('data-tcg-merit-highlight'); lastMeritMark=null;
  }
  function clear(){
    clearMark(); clearDiagnostics(); shownDoTarget=null; panel?.remove(); rendered=''; displayed=Object.create(null);gesture=null;pigRisk=false;
  }
  function make(tag, text) {
    const node=document.createElement(tag); if(text)node.textContent=text; return node;
  }
  function setText(node,value){if(node.textContent!==value)node.textContent=value;}
  function compactDoStatus({forward,authorized,choiceName,stage,advisory=false,handoff=''}) {
    const prefix=handoff?handoff+' ':'';
    if(forward)return prefix+'Do: '+choiceName+(authorized?'':' \u00b7 Turn on one-click in Settings.');
    if(stage.state==='ready'&&stage.choice?.action==='sell counterfeit dvds')
      return prefix+'Do: Finished stock meets your minimum, but the Sell button isn\u2019t verified. Review Sell in Torn.';
    if(advisory||stage.state==='ready')
      return prefix+'Do: Use the matching control in Torn. The shortcut isn\u2019t verified.';
    const brief=String(stage.compactReason||'').trim();
    if(brief&&brief.length<=148)return prefix+'Do: '+brief;
    const reason=String(stage.reason||'').trim();
    // Keep the reason glanceable on a narrow screen. Full guidance stays in Settings.
    const first=reason.match(/^.{1,148}?[.!?](?=\s|$)/)?.[0]||
      (reason.length<=148?reason:'');
    return prefix+'Do: '+(first||stage.title||'Nothing verified yet.')+
      (first?'':' \u00b7 See Settings.');
  }

  let handoffTimer=null;
  function showHandoff(slot,message){
    handoffSlot=slot;handoff=message;
    if(handoffTimer!==null)clearTimeout(handoffTimer);
    // This dismisses display feedback only. It never repeats a game action.
    handoffTimer=setTimeout(()=>{
      handoffTimer=null;
      if(!handoff)return;
      handoff='';
      if(armed&&active()&&panel?.isConnected)update();
    },8000);
  }

  function init(){
    panel=make('section'); panel.id='tcg-panel';
    panel.setAttribute('aria-label','Torn Crime Guide');
    const style=make('style');
    style.textContent=`
      #tcg-panel{box-sizing:border-box;width:100%;padding:7px 8px;margin:5px 0;background:#121f2d;color:#f0f7ff;border:1px solid #4f6c83;border-radius:10px;font:14px/1.5 system-ui,sans-serif;overflow-wrap:anywhere}
      #tcg-panel strong{display:block;font-size:14px} #tcg-panel p{margin:6px 0}
      #tcg-panel label{display:flex;align-items:center;flex-wrap:wrap;gap:8px}
      #tcg-panel select,#tcg-panel button,#tcg-panel input{min-height:44px;max-width:100%;font:inherit;background:#223c52;color:#f0f7ff;border:1px solid #6e8ea5;border-radius:6px;padding:5px 9px}
      #tcg-panel .tcg-actions{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:5px;margin-top:4px}
      #tcg-panel .tcg-actions button{box-sizing:border-box;display:block!important;visibility:visible!important;min-width:0;width:100%;margin:0;padding:4px;text-align:center;white-space:normal;font-weight:700}
      #tcg-panel .tcg-merit-status{color:#c2d8e7;font-size:13px}
      #tcg-panel [data-tcg-action="do"]:enabled{background:#245c72;border-color:#87cce0}
      #tcg-panel [data-tcg-action="merit"]{border-color:#cea968;background:#3a342f}
      #tcg-panel .tcg-actions button:disabled{opacity:.72;color:#d3dfeb}
      #tcg-panel .tcg-compact{font-size:12px;color:#d1e8f7;margin:3px 0}
      #tcg-panel .tcg-opt{min-height:44px;font-size:13px}
      #tcg-panel details{padding:5px 0} #tcg-panel summary{cursor:pointer;min-height:44px;align-content:center}
      #tcg-panel .tcg-settings :is(select,input,button){box-sizing:border-box;min-width:0}
      #tcg-panel .tcg-settings .tcg-session-toggle{min-height:44px}
      @media(max-width:420px){
        #tcg-panel .tcg-settings label:has(>select){display:grid;grid-template-columns:minmax(0,1fr);gap:3px;margin:7px 0}
        #tcg-panel .tcg-settings select{width:100%}
      }
      #tcg-panel [hidden]{display:none!important}
      #tcg-panel .tcg-next{margin:8px 0;padding:9px 11px;background:#192c3c;border-radius:8px;border-inline-start:3px solid #8eb0c9}
      #tcg-panel .tcg-next-meta{font-size:12px;font-weight:700;letter-spacing:.045em;color:#b9e7ff}
      #tcg-panel button:focus-visible,#tcg-panel a:focus-visible,#tcg-panel select:focus-visible,#tcg-panel summary:focus-visible{outline:2px solid #b9e7ff;outline-offset:2px}
      #tcg-panel label, #tcg-panel button:not([data-tcg-action]){margin:3px 0}
      #tcg-panel a{color:#b9e7ff} [data-tcg-highlight]{outline:3px solid #7ce5ad!important;outline-offset:-3px!important}
      [data-tcg-merit-highlight]{outline:3px dashed #ffcb76!important;outline-offset:-3px!important}
    `;
    document.head.append(style);
    title=make('strong');
    riskWrap=make('div'); riskCaption=make('span'); riskHint=make('p');
    riskHint.id='tcg-risk-hint'; riskCaption.id='tcg-risk-caption';
    const label=make('label'); label.append(riskCaption);
    selector=make('select'); selector.setAttribute('aria-labelledby',riskCaption.id);
    selector.setAttribute('aria-describedby',riskHint.id); names.forEach((name,i)=>{ const option=make('option',name);option.value=String(i);selector.append(option); });
    selector.addEventListener('change',event=>{
      if(!event.isTrusted || document.hidden)return;
      const selected=Number(selector.value); if(!names[selected])return;
      saveSettings(trimSettings(),{mode:selected});
    });
    label.append(selector); riskWrap.append(label,riskHint);
    findDo=make('button','Find recommended action'); findDo.type='button';findDo.hidden=true;
    function bindFindTarget(button,read){
      let pressed=null;
      const discard=()=>{pressed=null;};
      button.addEventListener('pointerdown',e=>{
        pressed=e.isTrusted&&e.isPrimary&&e.button===0&&active()?
          beginGesture(read(),'pointer',e.pointerId)?.expected:null;
      });
      button.addEventListener('pointercancel',discard);
      button.addEventListener('blur',discard);
      button.addEventListener('click',e=>{
        if(!e.isTrusted||!active()){discard();return;}
        // Keep a held pointer tied to the recommendation it started on.
        // Keyboard and assistive clicks use the currently displayed reading.
        const expected=e.detail===0?read():pressed;
        discard();gesture=null;
        update();
        const current=read();
        if(!modalOpen()&&expected&&current&&expected.rawRoute===current.rawRoute&&
           expected.choice.button===current.choice.button&&
           shortcutFingerprint(expected.choice)===shortcutFingerprint(current.choice)){
          current.choice.button.scrollIntoView({block:'center'});
        }
      });
    }
    bindFindTarget(findDo,()=>shownDoTarget);
    settings=make('details'); settings.className='tcg-settings'; scheme=make('summary','Settings'); settings.append(scheme);
    enableLabel=make('label','Enable one-click for this session');
    enable=make('input'); enable.type='checkbox'; enable.style.minHeight='auto';
    enableLabel.prepend(enable);
    enable.addEventListener('change',event=>{
      if(!event.isTrusted||document.hidden)return;
      authorized=enable.checked;gesture=null;if(!authorized)pigRisk=false;
      update();
    });
    pinList=make('select'); pinList.setAttribute('aria-label','Choose a specific visible action');
    pinList.addEventListener('change',event=>{
      if(!event.isTrusted||document.hidden)return;
      const key=trimSettings();if(!key||key!==rendered||routeNow()!==observedRoute)return;
      // The expired entry is a status. Only an explicit Automatic selection
      // clears the pin; an unavailable option cannot silently pick a new row.
      const value=pinList.value;
      const choice=/^[1-9]\d*$/.test(value)?pinnedChoices[Number(value)-1]:null;
      if(value!=='0'&&!choice)return;
      gesture=null;
      pinned=choice?{key,rawRoute:routeNow(),choice}:null;
      update();
    });
    const strategyLabel=make('label','Strategy');strategyControl=make('select');strategyLabel.append(strategyControl);
    strategyControl.addEventListener('change',e=>{
      if(!e.isTrusted||document.hidden)return;
      saveSettings(trimSettings(),{goal:strategyControl.value});
    });
    meritControl=make('select'); meritControl.setAttribute('aria-label','Merit hunting');
    const meritLabel=make('label','Merit hunting'); meritLabel.append(meritControl);
    meritControl.addEventListener('change',e=>{
      if(e.isTrusted&&!document.hidden)saveSettings(trimSettings(),{merit:meritControl.value});
    });
    meritHelp=make('p');meritHelp.hidden=true;
    extraWrap=make('div');
    pinHelp=make('p','Override the suggestion with a verified native action on this page.');
    settings.append(enableLabel,riskWrap,strategyLabel,meritLabel,meritHelp,extraWrap,pinHelp,pinList);
    const layout=make('div');layout.style.cssText='display:flex;gap:8px;flex-wrap:wrap;align-items:center';
    findMerit=make('button','Show Merit target'); findMerit.type='button'; findMerit.hidden=true;
    bindFindTarget(findMerit,()=>displayed.merit);
    layout.append(findDo,findMerit);
    go=make('button','Do');
    meritGo=make('button','Merit');
    compactDo=make('p');compactDo.id='tcg-compact-do';compactDo.className='tcg-compact';compactDo.setAttribute('role','status');
    compactMerit=make('p');compactMerit.id='tcg-compact-merit';compactMerit.className='tcg-compact';compactMerit.setAttribute('role','status');
    go.setAttribute('aria-describedby',compactDo.id);
    meritGo.setAttribute('aria-describedby',compactMerit.id);
    const pickHonor=make('button','Pick honor');pickHonor.type='button';
    pickHonor.addEventListener('click',e=>{
      const key=trimSettings();
      if(!e.isTrusted||!active()||!key||key!==rendered||routeNow()!==observedRoute)return;
      gesture=null;settings.open=true;meritControl.focus();
    });
    meritSummary=make('p'); meritSummary.className='tcg-merit-status';
    meritSummary.id='tcg-merit-status';
    const actions=make('div'); actions.className='tcg-actions';
    enableLabel.className='tcg-opt tcg-session-toggle';
    pigRiskLabel=make('label','Allow risky Pig Rustler attempts on this page');
    pigRiskLabel.hidden=true;
    pigRiskInput=make('input');pigRiskInput.type='checkbox';pigRiskInput.style.minHeight='auto';
    pigRiskLabel.prepend(pigRiskInput);
    pigRiskInput.addEventListener('change',e=>{
      if(!e.isTrusted||!active()||trimSettings()!=='pickpocketing'||rendered!=='pickpocketing'||
        routeNow()!==observedRoute||currentSettings.merit!=='pig-rustler'||modalOpen())return;
      pigRisk=pigRiskInput.checked;gesture=null;handoff='';update();
    });
    actions.append(go,meritGo,pickHonor);
    function bindShortcut(button,slot){
      button.type='button';button.setAttribute('data-tcg-action',slot);
      button.addEventListener('pointerdown',e=>{
        gesture=e.isTrusted&&e.isPrimary&&e.button===0&&authorized&&active()&&!button.disabled?
          beginGesture(displayed[slot],'pointer',e.pointerId):null;
      });
      button.addEventListener('keydown',e=>{
        if(e.key!=='Enter'&&e.key!==' ')return;
        if(e.repeat){e.preventDefault();return;}
        gesture=e.isTrusted&&authorized&&active()&&!button.disabled?beginGesture(displayed[slot],'keyboard',e.key):null;
      });
      button.addEventListener('keyup',e=>{
        if(e.isTrusted&&e.key===gesture?.id&&gesture.kind==='keyboard'){
          const current=gesture;
          // Browsers dispatch Space activation as a default action of keyup.
          setTimeout(()=>{if(gesture===current)gesture=null;},0);
        }
      });
      // Moving focus from the other shortcut must not cancel this press.
      button.addEventListener('blur',()=>{if(gesture?.expected.slot===slot)gesture=null;});
      button.addEventListener('click',e=>{
        const key=route(new URL(location.href)), host=anchor();
        if(!e.isTrusted)return;
        const expected=gestureExpected(gesture,e.detail);gesture=null;
        const pending=inClick, recent=performance.now()-lastAction<650;
        const fresh=key&&visible(host)&&active()?choose(host,key,slot):null;
        if(!authorized||!shortcutAllowed(key,fresh,fresh)||!canDispatch({trusted:e.isTrusted,detail:e.detail,focused:active(),modal:modalOpen(),pending,
            recent,expected,current:fresh,routeKey:key,rawRoute:routeNow(),slot})){
          if(e.isTrusted&&active()){
            showHandoff(slot,pending||recent?'No action sent. Wait a moment and check the last result before tapping again.':
              'No action sent. The option changed, is busy, or needs review.');
            update();
          }
          return;
        }
        inClick=true; lastAction=performance.now(); displayed=Object.create(null);
        go.disabled=meritGo.disabled=true;
        try {
          fresh.button.click(); // One exact native control, synchronously inside one trusted press.
          showHandoff(slot,'Passed one press to Torn. Check Torn\u2019s result before tapping again.');
        } finally {
          inClick=false; update();
        }
      });
    }
    bindShortcut(go,'do'); bindShortcut(meritGo,'merit');
    const skillField=make('label','Crime skill (optional)');
    skillInput=make('input'); skillInput.type='number'; skillInput.min='1';skillInput.max='100';
    skillInput.step='any'; skillInput.inputMode='decimal'; skillInput.placeholder='1–100';
    skillInput.style.width='7rem';
    skillInput.addEventListener('input',e=>{
      if(!e.isTrusted||!active())return;
      const key=route(new URL(location.href));
      if(!key||rendered!==key||routeNow()!==observedRoute)return;
      gesture=null;levels.set(key,skillInput.value);update();
    });
    skillField.append(skillInput);
    status=make('p'); status.setAttribute('role','status');
    advice=make('p');
    docs=make('a','Official crime guide'); docs.target='_blank'; docs.rel='noopener noreferrer';
    settings.insertBefore(skillField,pinHelp);
    settings.insertBefore(make('p','Enter the current skill level, not the progress percentage. Leave it blank if unknown.'),pinHelp);
    settings.append(make('p','Active build: '+BUILD_VERSION));
    guideLink=make('a','Player guide'); guideLink.rel='noopener noreferrer'; guideLink.target='_blank';
    const sources=make('p');sources.append(docs,document.createTextNode(' · '),guideLink);
    const card=make('div');card.className='tcg-next';
    nextMeta=make('span');nextMeta.className='tcg-next-meta';
    nextHeadline=make('strong');card.append(nextMeta,nextHeadline,status);
    const diagnostics=make('details');diagnostics.append(make('summary','Troubleshoot a gray button'));
    const copyReport=make('button','Copy diagnostics');copyReport.type='button';
    const report=make('textarea');report.readOnly=true;report.hidden=true;report.rows=6;
    report.setAttribute('aria-label','Sanitized diagnostics');
    report.style.cssText='box-sizing:border-box;width:100%;max-width:100%;margin-top:.5rem';
    const reportStatus=make('p');reportStatus.setAttribute('role','status');
    diagnostics.append(make('p','Shares only the build, crime, and button checks. Nothing is sent automatically.'),copyReport,report,reportStatus);
    let copyAttempt=0;
    const resetDiagnostics=()=>{copyAttempt++;report.hidden=true;report.value='';setText(reportStatus,'');};
    const invalidateOnEdit=e=>{
      if(!e.isTrusted||!active()||report.hidden||!e.target.matches('input,select'))return;
      // Leave Help open but do not offer a stale report after a settings edit.
      // A pending clipboard reply is also no longer allowed to change the UI.
      resetDiagnostics();
      setText(reportStatus,'Settings changed. Copy again for a fresh report.');
    };
    settings.addEventListener('input',invalidateOnEdit,true);
    settings.addEventListener('change',invalidateOnEdit,true);
    clearDiagnostics=()=>{diagnostics.open=false;resetDiagnostics();};
    diagnostics.addEventListener('toggle',()=>{if(!diagnostics.open)resetDiagnostics();});
    settings.addEventListener('toggle',()=>{if(!settings.open)clearDiagnostics();});
    copyReport.addEventListener('click',async e=>{
      if(!e.isTrusted||!active()||!diagnostics.open||!riskHelp.open||!settings.open||!panel?.contains(copyReport))return;
      const key=trimSettings(),snapshotRoute=routeNow(),host=anchor();
      if(!key||key!==rendered||snapshotRoute!==observedRoute||!visible(host)||modalOpen())return;
      // A recent Torn mutation may still be waiting for the observer debounce.
      // Refresh the displayed decision before pairing it with fresh rows.
      const doCheck=update();
      if(!doCheck||!active()||snapshotRoute!==routeNow()||!diagnostics.open||!riskHelp.open||!settings.open)return;
      const {invalid:invalidSkill}=checkSkillInput(skillInput);
      const rows=visibleActions(host,key);
      const nativeState=nativeAttemptState(host,key);
      // The user can share a single line without losing the distinction
      // between a missing control, an unverified action, and an unknown target.
      const checkLine=doCheck==='missing evidence'?doCheck+' | native: '+nativeState:doCheck;
      const reportLines=[
        'Torn Crime Guide '+BUILD_VERSION,
        'Crime: '+key,
        'Guide one-click: '+(authorized?'on':'off'),
        'Skill entry: '+(invalidSkill?'invalid':skillInput.value?'entered':'blank'),
        'Recognized rows: '+Math.min(100,rows.length)+(rows.length>100?'+':''),
        'Exact native rows: '+Math.min(100,rows.filter(row=>row.nativeCommit===true).length),
        'Native attempt buttons: '+nativeState,
        'Do: '+(go.disabled?'blocked':'ready'),
        ...(go.disabled?['Do check: '+checkLine]:[]),
        'Merit: '+(!currentSettings.merit?'off':meritGo.disabled?'blocked':'ready')
      ];
      const attempt=++copyAttempt;
      const payload=reportLines.join('\n');
      report.value=payload;report.hidden=false;
      setText(reportStatus,'Select the text to copy it manually.');
      try{
        // Torn PDA v4.0.1 webview_handlers.dart: this handler requests a
        // native clipboard write but does not report the OS write result.
        // Use only the known, ready bridge, and make at most one write attempt.
        const bridge=pdaUid?window.flutter_inappwebview:null;
        const native=bridge?._platformReady===true&&typeof bridge.callHandler==='function';
        const reply=native?await bridge.callHandler('copyToClipboard',payload):await navigator.clipboard.writeText(payload);
        if(attempt!==copyAttempt||!active()||routeNow()!==snapshotRoute||!settings.open||!riskHelp.open||!diagnostics.open||
            report.value!==payload||report.hidden)return;
        if(!native)setText(reportStatus,'Copied. Share it only if you want help finding the issue.');
        else if(reply===null)setText(reportStatus,'Copy requested in Torn PDA. If paste is empty, select the report text.');
      }catch(_){/* Keep the selectable text available; do not retry a clipboard write. */}
    });
    riskHelp=make('details');riskHelp.append(make('summary','Recommendations & help'),card,meritSummary,layout,advice,sources,diagnostics);
    riskHelp.addEventListener('toggle',()=>{if(!riskHelp.open)clearDiagnostics();});
    settings.append(pigRiskLabel,riskHelp);
    panel.append(title,actions,compactDo,compactMerit,settings);
  }
  const actionOverlay='#tcg-panel,dialog,[role="dialog"],[aria-modal="true"]';
  const actionControl='button,[role="button"]';
  function visibleActionRow(row,control,key){
    if(visible(row))return true;
    // display:contents removes only the row's own CSS box. Accept it as
    // ownership evidence only for an exact, visible descendant commit.
    if(!control.matches('button')||!row.contains(control)||!nativeCommitOf(control,key)||!visible(control))return false;
    const style=computedStyle(row);
    return style.display==='contents'&&style.visibility==='visible'&&!transparent(style);
  }
  const buttons=root=>[...root.querySelectorAll(actionControl)]
    .filter(b=>enabled(b)&&!b.closest(actionOverlay));
  const rowSelector='.crime-option,li,[role="listitem"],article';
  function foregroundText(root,row=null,scope=rowSelector){
    if(!visible(root))return '';
    const read=node=>{
      if(node.nodeType===3)return node.nodeValue||'';
      if(node.nodeType!==1||!visible(node)||
        (node!==root&&(node.matches('button,[role="button"],script,style,template')||
         (row&&node.matches(scope))||node.matches(actionOverlay))))return '';
      return [...node.childNodes].map(read).join('');
    };
    return read(root);
  }
  const nativeModalSelector='[role="dialog"],[aria-modal="true"], dialog[open]';
  const modalOpen=()=>[...document.querySelectorAll(nativeModalSelector)].some(visible);
  const searchVirtualRow='[class^="virtualItem__"],[class*=" virtualItem__"]';
  const searchVirtualList='[class^="virtualList__"],[class*=" virtualList__"]';
  const searchCurrentCrime='[class^="currentCrime__"],[class*=" currentCrime__"]';
  const searchDensitySelector='[class^="densityTooltipTrigger"],[class*=" densityTooltipTrigger"]';
  function mobileSearchParts(control,root){
    const row=control.closest(searchVirtualRow);
    const list=row?.closest(searchVirtualList);
    const crime=list?.closest(searchCurrentCrime);
    if(!row||!list||!crime||!root.contains(row)||!visibleActionRow(row,control,'searchforcash'))return undefined;
    const owns=el=>el.closest(searchVirtualRow)===row&&visible(el)&&!el.closest(actionOverlay);
    const cards=[...row.querySelectorAll('.crime-option')].filter(owns);
    const card=cards.length===1?cards[0]:null;
    const titleSel='[class^="titleAndIcon__"],[class*=" titleAndIcon__"]';
    const titles=[...row.querySelectorAll(titleSel)].filter(owns);
    if(!titles.length)return undefined; // Use existing path for desktop.
    const commits=[...row.querySelectorAll('button')].filter(el=>owns(el)&&isCommit(el));
    const densities=[...row.querySelectorAll(searchDensitySelector)]
      .filter(el=>owns(el)&&!el.closest(actionControl));
    if(!card||titles.length!==1||!card.contains(titles[0])||
       commits.length!==1||commits[0]!==control||!nativeCommitOf(control,'searchforcash')||
       densities.length!==1)return null;
    const density=densities[0];
    // A loose badge may corroborate only this card, never a nested/neighbor card.
    if(!card.contains(density)&&
       (density.parentElement!==card.parentElement||
        card.parentElement!==row||
        percentCondition(density.getAttribute('aria-label'),true)===null))return null;
    return {row,card,density};
  }
  // Read-only troubleshooting. These signals never loosen eligibility, and
  // only a fixed message is displayed, never DOM labels or account details.
  function nativeAttemptState(root,key){
    const commits=[...root.querySelectorAll('button')].filter(n=>
      isCommit(n)&&visible(n)&&!n.closest(actionOverlay));
    if(!commits.length)return 'none-visible';
    const ready=commits.filter(n=>enabled(n)&&!n.closest('[aria-busy="true"]'));
    // The TornTools Search for Cash Filter v1.0.4 marks its own holds
    // with both attributes. Do not infer it from color, a tooltip, or a
    // mixed set of native holds; this changes diagnostic text only.
    if(!ready.length&&key==='searchforcash'&&commits.every(n=>
      n.getAttribute('data-tt-chance-disabled')==='true'&&n.getAttribute('aria-disabled')==='true'&&
      nativeCommitOf(n,key)?.action==='search'))return 'filter-blocked';
    if(!ready.length)return 'disabled-or-busy';
    if(!ready.some(n=>nativeCommitOf(n,key)))return 'action-or-cost-unknown';
    return 'exact-enabled';
  }
  function emptyActionHint(root,key){
    return ({
      'none-visible':'No visible Torn attempt button was recognized on this page.',
      'disabled-or-busy':'Torn shows attempt buttons, but none are enabled yet.',
      'filter-blocked':'The TornTools Search for Cash Filter is blocking the visible Search buttons. Check its minimum setting.',
      'action-or-cost-unknown':'A Torn attempt button is visible, but its action or Nerve cost could not be verified.',
      'exact-enabled':'A Torn attempt button was recognized, but its target could not be verified.'
    })[nativeAttemptState(root,key)];
  }
  // Public Torn Wiki /Burglary illustration: Locate (9 nerve) sits next
  // to Scout (3 nerve), with a "Select a property..." placeholder.
  // Read-only: never register Locate as a shortcut.
  function homingReadout(host){
    const controls=[...host.querySelectorAll('button')].filter(n=>visible(n)&&!n.closest(actionOverlay));
    const exactLocate=n=>{
      if(!isCommit(n))return false;
      const name=normalize(n.getAttribute('aria-label'));
      const text=normalize(foregroundText(n));
      const named=/^locate,? 9 nerve$/.test(name);
      const shown=/^locate ?9(?: nerve)?$/.test(text);
      return (named||shown&&(!name||name==='locate'))&&
        !(/^locate ?[0-9]/.test(text)&&!shown);
    };
    const located=controls.filter(exactLocate);
    if(located.length!==1)return '';
    const [locate]=located,row=locate.closest(rowSelector);
    if(!row||!host.contains(row)||controls.filter(n=>n.closest(rowSelector)===row&&nativeCommitOf(n,'burglary')?.action==='scout').length!==1)return '';
    const placeholders=controls.filter(n=>n.closest(rowSelector)===row&&!isCommit(n)&&
      /^select a property(?:\.\.\.|\u2026)?$/.test(normalize(n.getAttribute('aria-label')||foregroundText(n))));
    const ready=enabled(locate)&&!locate.closest('[aria-busy="true"]');
    if(placeholders.length===1&&!ready)return 'Choose a previously burgled property in Torn to enable Locate. Ordinary Scout does not count.';
    if(!placeholders.length&&ready)return 'Locate is enabled for Focused Scouting (9 nerve). Press it in Torn yourself.';
    return '';
  }
  // Torn Wiki /Hustling: Technique is individual to each game. Use only
  // explicit same-row readings; an absent value is not zero or an award.
  function tekkersReadout(host) {
    const caps=[['Cornhole',7],['Snail Racing',9],['Find the Lady',11],['Shell Game',12]];
    const rows=[...(host?.querySelectorAll?.('.crime-option')||[])].filter(row=>visible(row)&&!row.closest(actionOverlay));
    const owned=(node,row)=>node.closest(rowSelector)===row&&visible(node)&&!node.closest(actionOverlay);
    const byGame=new Map();
    for(const row of rows){
      const titles=[...row.querySelectorAll('h3')].filter(n=>owned(n,row));
      if(titles.length!==1)continue;
      const name=normalize(foregroundText(titles[0],row));
      if(!caps.some(([game])=>normalize(game)===name))continue;
      if(!byGame.has(name))byGame.set(name,[]);
      byGame.get(name).push(row);
    }
    const known=[];
    for(const [name,cap] of caps){
      const matches=byGame.get(normalize(name))||[];
      if(matches.length!==1)continue;
      const [row]=matches;
      const cues=[...row.querySelectorAll('span,[aria-label],[title]')].filter(n=>owned(n,row))
        .flatMap(n=>[n.getAttribute('aria-label'),n.getAttribute('title'),foregroundText(n,row)])
        .map(normalize).filter(s=>/^technique\s*:/.test(s));
      const values=[...new Set(cues.map(s=>{
        const m=/^technique\s*:\s*((?:0|[1-9]\d?)(?:\.\d{1,2})?)(?:\s*\/\s*([1-9]\d?))?$/.exec(s);
        return m&&(!m[2]||Number(m[2])===cap)?Number(m[1]):undefined;
      }))];
      if(values.length!==1||values[0]===undefined||values[0]>cap)continue;
      known.push({name,cap,level:values[0]});
    }
    if(!known.length)return {short:'No verified Technique readings. Check the four games in Torn.',full:''};
    const maxed=known.filter(game=>game.level===game.cap).length,missing=caps.length-known.length;
    const statuses=known.map(game=>game.name+' '+game.level+'/'+game.cap).join('; ');
    const state=maxed+'/4 games maxed.'+(missing?' '+missing+' unverified.':'');
    return {short:maxed===4?state+' Check the honor in Torn.':(known.length===1?statuses+'. ':'')+state,
      full:statuses+'. '+state};
  }
  // The Torn Wiki distinguishes 10-nerve setup from the 1-nerve
  // collection control after setup. This is guidance, never a shortcut.
  function onlineStoreGlance(host){
    const phases=[...host.querySelectorAll('button[aria-label]')]
      .filter(n=>isCommit(n)&&visible(n)&&!n.closest(actionOverlay))
      .map(n=>normalize(n.getAttribute('aria-label')))
      .filter(label=>/^(?:set up online store|collect funds)(?:[, ]|$)/.test(label));
    if(phases.length!==1)return '';
    if(phases[0]==='set up online store, 10 nerve')
      return 'Store setup is still shown. Check skill 50, CMT2230 and a computer in Torn.';
    if(phases[0]==='collect funds, 1 nerve')
      return 'Collect funds is shown. Track online customers, not cash collected, toward 10,000.';
    return '';
  }
  const visibleCounterInt=raw=>{
    const s=raw.trim();
    if(!/^(?:0|[1-9]\d{0,11}|[1-9]\d{0,2}(?:,\d{3}){1,3})$/.test(s))return null;
    return Number(s.replaceAll(',',''));
  };
  // Torn Wiki /Bootlegging: each genre has a separate 10,000-sold goal.
  // Only a DVD sales table inside the visible Bootlegging statistics counts.
  function cinephileReadout(host){
    const fallback={short:'10,000 sold per genre. Check DVD sales in the Bootlegging banner.',full:''};
    const scope='section[aria-label],[role="region"][aria-label]';
    const panels=[...(host?.querySelectorAll?.(scope)||[])].filter(n=>visible(n)&&!n.closest(actionOverlay)&&
      ['bootlegging statistics','bootlegging stats'].includes(normalize(n.getAttribute('aria-label'))));
    if(panels.length!==1)return fallback;
    const [panel]=panels;
    const tables=[...panel.querySelectorAll('table[aria-label]')].filter(n=>visible(n)&&!n.closest(actionOverlay)&&
      n.closest(scope)===panel&&normalize(n.getAttribute('aria-label'))==='dvd sales');
    if(tables.length!==1)return fallback;
    const [table]=tables,owned=n=>n.closest('table')===table&&n.closest(scope)===panel&&visible(n)&&!n.closest(actionOverlay);
    const genres=new Map([['action','Action'],['comedy','Comedy'],['drama','Drama'],['fantasy','Fantasy'],['horror','Horror'],
      ['romance','Romance'],['sci-fi','Sci-Fi'],['thriller','Thriller']]);
    const counters=new Map();
    for(const row of table.querySelectorAll('tr')){
      if(!owned(row))continue;
      const headings=[...row.querySelectorAll(':scope > th')].filter(owned);
      if(headings.length!==1)continue;
      const genre=normalizedStageTarget({label:foregroundText(headings[0])});
      if(!genres.has(genre))continue;
      const values=[...row.querySelectorAll(':scope > td')].filter(owned);
      const value=values.length===1?visibleCounterInt(foregroundText(values[0])):null;
      if(!counters.has(genre))counters.set(genre,[]);
      counters.get(genre).push(value);
    }
    const known=[...genres].flatMap(([genre,name])=>{
      const values=counters.get(genre)||[];
      return values.length===1&&values[0]!==null?[{name,sold:values[0]}]:[];
    });
    if(!known.length)return fallback;
    const complete=known.filter(c=>c.sold>=10000).length,missing=genres.size-known.length;
    const state=complete+'/8 genres reach 10,000.'+(missing?' '+missing+' unverified.':'');
    const format=c=>c.name+' '+c.sold.toLocaleString('en-US')+'/10,000';
    return {short:complete===8?state+' Check the honor in Torn.':(known.length===1?format(known[0])+'. ':'')+state,
      full:known.map(format).join('; ')+'. '+state};
  }
  // Torn patch #321 awards Character Assassination on the successful guess.
  // The historical in-game 'Characters guessed: successful / total' format
  // uses the first number; unrelated completed jobs are not progress.
  function characterGuessReadout(host) {
    const fallback='Goal: 250 correct manual guesses. Open the Cracking banner to check successful guesses.';
    const label='section[aria-label],[role="region"][aria-label]';
    const panels=[...(host?.querySelectorAll?.(label)||[])].filter(n=>visible(n)&&!n.closest(actionOverlay)&&
      ['cracking statistics','cracking stats'].includes(normalize(n.getAttribute('aria-label'))));
    if(panels.length!==1)return fallback;
    const [panel]=panels,owned=n=>n.closest(label)===panel&&visible(n)&&!n.closest(actionOverlay);
    const ratio=raw=>{
      const pieces=raw.split('/');
      if(pieces.length!==2)return null;
      const [success,total]=pieces.map(visibleCounterInt);
      return success!==null&&total!==null&&success<=total?success:null;
    };
    const count=(heading,value)=>['successful character guesses','correct character guesses'].includes(heading)?visibleCounterInt(value):
      heading==='characters guessed'?ratio(value):undefined;
    const values=[];
    for(const row of panel.querySelectorAll('tr')){
      if(!owned(row))continue;
      const header=row.querySelector(':scope > th');
      if(!header||!owned(header))continue;
      const heading=normalize(foregroundText(header));
      const cells=[...row.querySelectorAll(':scope > td')].filter(owned);
      const proof=count(heading,cells.length===1?foregroundText(cells[0]):'');
      if(proof!==undefined)values.push(proof);
    }
    for(const node of panel.querySelectorAll('[aria-label]')){
      if(!owned(node))continue;
      const raw=normalize(node.getAttribute('aria-label')),colon=raw.indexOf(':');
      if(colon<0)continue;
      const proof=count(raw.slice(0,colon).trim(),raw.slice(colon+1));
      if(proof!==undefined)values.push(proof);
    }
    if(!values.length||values.includes(null)||new Set(values).size!==1)return fallback;
    const [success]=values,format=n=>n.toLocaleString('en-US');
    return success>=250?format(success)+' correct guesses shown. Check the honor in Torn.':
      format(success)+'/250 correct guesses shown. '+format(250-success)+' more needed.';
  }
  function selectedScamHint(host){
    const scope='.scamming-root';
    const selected=[...host.querySelectorAll('button.response-type-button[aria-pressed="true"]')].filter(button=>
      visible(button)&&button.closest(scope)&&!button.closest(actionOverlay));
    if(selected.length!==1)return '';
    const button=selected[0],row=button.closest('.crime-option');
    if(!row?.closest(scope)||!host.contains(row)||isCommit(button)||
       button.closest('[aria-busy="true"]'))return '';
    // Scope to a visible game-card target; do not read or store its address.
    const ids=[...row.querySelectorAll('span[class^="email__"],span[class*=" email__"]')].filter(n=>
      n.closest('.crime-option')===row&&visible(n)&&!n.closest(actionOverlay));
    if(ids.length!==1)return '';
    // Torn Wiki describes Concern and Hesitation as phases that interrupt
    // replies. Only exact, visible same-target status messages override a
    // displayed reply range; names of cells in the range do not.
    const statuses=[...row.querySelectorAll('[role="status"],[role="alert"]')]
      .filter(n=>n.closest(rowSelector)===row&&visible(n)&&!n.closest(actionOverlay))
      .map(n=>statusCueLabel(normalize(foregroundText(n,row,rowSelector))));
    const concern=statuses.some(s=>['concern raised','concern active'].includes(s));
    const hesitation=statuses.some(s=>['hesitation active','target hesitating'].includes(s));
    if(concern&&hesitation)return 'Torn statuses disagree. Verify the current target before replying.';
    if(concern)return 'Concern is active. Review Resolve manually in Torn; the reply preview no longer applies.';
    if(hesitation)return 'Hesitation is active. Wait for Torn to clear it before reviewing a reply.';
    if(!enabled(button))return '';
    const info=scamAnnouncement(button.getAttribute('aria-label'));
    if(!info)return '';
    // Keep the established initial-landing warnings when no Sensitivity is visible.
    if(!info.sensitivities){
      const notes=[];
      if(info.failures)notes.push('failure');
      if(info.hazards)notes.push('hazard');
      if(info.temptations)notes.push('Temptation');
      const consequence=info.failures?'A failure landing loses this target.':
        info.temptations?'Landing on Temptation can move the marker again.':
        !info.rewards&&!info.hazards?'No payout cells in this range.':'Review the reply in Torn.';
      return 'Torn shows cells '+info.start+' to '+info.end+'. '+
        (notes.length?'Includes: '+notes.join(', ')+'. ':'')+consequence;
    }
    // Initial landing cells only. Emforus's guide describes Sensitivity
    // moving the marker back; neither shifting cell predicts a final position.
    const effects=[];
    const otherHazard=info.hazards>info.sensitivities;
    const fourWarnings=otherHazard&&info.failures&&info.temptations;
    if(info.failures)effects.push(fourWarnings?'Failure loses the target.':'A failure landing loses this target.');
    if(info.temptations)effects.push(fourWarnings?'Temptation can shift again.':'Temptation can move the marker again.');
    effects.push('Sensitivity can move the marker backward.');
    if(otherHazard)effects.push('Other hazard cells.');
    const range='cells '+info.start+' to '+info.end;
    return (otherHazard?'Initial '+range:'Torn shows '+range)+'. '+effects.join(' ');
  }
  function visibleActions(root,key,slot='do'){
    const previous=readStyles;
    readStyles=new WeakMap();
    try{return scanVisibleActions(root,key,slot);}
    finally{readStyles=previous;}
  }
  function scanVisibleActions(root,key,slot){
    const all=[];
    const disposalRows=new Map();
    const preserveVenueConflicts=key==='graffiti'||key==='shoplifting';
    const passportOnly=slot==='merit'&&key==='forgery'&&currentSettings.merit==='papers-please';
    const preserveRewardConflicts=key==='arson'||key==='scamming';
    const pocketMerit=slot==='merit'&&key==='pickpocketing'&&['slim-pickings','pig-rustler'].includes(currentSettings.merit);
    // Keep visible aliases as conflict evidence for exact Search honors.
    const searchMerit=slot==='merit'&&key==='searchforcash'&&['shore-thing','spoiled-rotten'].includes(currentSettings.merit);
    const notoriousMerit=slot==='merit'&&key==='shoplifting'&&currentSettings.merit==='notorious';
    const crownMerit=slot==='merit'&&key==='shoplifting'&&currentSettings.merit==='crown-jewel';
    const zeroLiabilityMerit=slot==='merit'&&key==='cardskimming'&&currentSettings.merit==='zero-liability';
    const lineOfCreditMerit=slot==='merit'&&key==='cardskimming'&&currentSettings.merit==='line-of-credit';
    // Same-target disabled/ambiguous rows remain evidence; they cannot be
    // forwarded or treated as distinct verified choices.
    const stageConflicts=['cardskimming','burglary','cracking'].includes(key);
    const preserveDisabled=preserveRewardConflicts||pocketMerit||searchMerit||notoriousMerit||crownMerit||zeroLiabilityMerit||lineOfCreditMerit||stageConflicts||key==='graffiti'||key==='pickpocketing';
    // Ordinary Search needs visible disabled duplicates as identity evidence,
    // without making a disabled control itself a selectable option.
    const searchConflictScan=key==='searchforcash'&&!searchMerit;
    const inspectForgeryWork=key==='forgery';
    const inspected=inspectForgeryWork||preserveDisabled||searchConflictScan||key==='disposal'||key==='bootlegging'?[...root.querySelectorAll(actionControl)].filter(b=>visible(b)&&
      !b.closest(actionOverlay)):buttons(root);
    for(const n of inspected){
      const action=actionOf(n,key);if(!action)continue;
      const bootSale=key==='bootlegging'&&action==='sell counterfeit dvds';
      if(key==='bootlegging'&&!bootSale&&!enabled(n))continue;
      // Community-documented Torn DOM contract; generated CSS suffixes vary.
      // Search buttons and density belong to the SAME section. Never borrow a
      // neighboring tile's label or % when the current markup is ambiguous.
      const mobileParts=key==='searchforcash'?mobileSearchParts(n,root):undefined;
      if(mobileParts===null)continue;
      const scope=mobileParts?searchVirtualRow:key==='searchforcash'?'[class^="sections___"],[class*=" sections___"],'+rowSelector:rowSelector;
      const row=mobileParts?.row||n.closest(scope);
      if(row && (!root.contains(row)||!visibleActionRow(row,n,key)))continue;
      // Some layouts split the title and native button into adjacent groups.
      // Evidence may come only from the one title card within this virtual row.
      const owned=e=>visible(e)&&e.closest(scope)===row&&
        (!mobileParts||mobileParts.card.contains(e))&&!e.closest(actionOverlay+','+actionControl);
      const evidence=query=>row?[...row.querySelectorAll(query)].filter(owned):[];
      const primary=evidence('[class^="crimeOptionSection___"],[class*=" crimeOptionSection___"]');
      const legacy=evidence('[class^="titleAndProps"],[class*=" titleAndProps"],h3,h4,[role="heading"]');
      const usePrimary=primary.length>0&&(key==='searchforcash'||key==='disposal'||legacy.length===0);
      const scopes=usePrimary?primary:legacy;
      const heading=scopes.length===1?scopes[0]:null;
      const first=heading?.firstElementChild;
      const head=heading && (usePrimary||heading.matches('h3,h4,[role="heading"]')?heading:(first&&owned(first)?first:null));
      let label=foregroundText(head,row,scope).trim();
      if(key==='disposal'&&usePrimary&&heading?.firstChild?.nodeType===3){
        // Disposal's desktop/PDA type section can put the job in a leading
        // text node before nested item widgets. Verify the same-row title only.
        const ownTitle=heading.firstChild.nodeValue.trim();
        if(normalize(ownTitle)==='building debris'){
          const competing=[...heading.childNodes].slice(1).some(node=>{
            const text=node.nodeType===3?node.nodeValue:
              node.nodeType===1&&owned(node)?foregroundText(node,row,scope):'';
            const name=normalize(text);
            return name!=='building debris'&&Object.hasOwn(disposalPreference,name);
          });
          if(competing)continue;
          label=ownTitle;
        }
      }
      const pocketHeader=key==='pickpocketing'&&!usePrimary&&heading?.matches('[class^="titleAndProps"],[class*=" titleAndProps"]')&&head===first;
      if(pocketHeader){
        const mark=pocketTitleWithTimer(label);
        if(mark)label=mark;
      }
      if((key==='graffiti'||key==='shoplifting')&&usePrimary&&first&&owned(first)){
        // Ignore extra native heading text only when the first cell names a
        // known district or store and no second cell names a different one.
        const districtTitle=foregroundText(first,row,scope).trim();
        const titleKey=key==='graffiti'?districtKey:shopKey;
        const knownTitle=value=>key==='graffiti'?districtOptions.some(name=>districtKey(name)===districtKey(value)):
          Object.hasOwn(shopSystems,normalShop(value));
        if(knownTitle(districtTitle)){
          const competing=[...heading.children].slice(1).filter(owned)
            .map(node=>foregroundText(node,row,scope).trim())
            .some(name=>knownTitle(name)&&titleKey(name)!==titleKey(districtTitle));
          if(competing)continue;
          label=districtTitle;
        }
      }
      if(key==='searchforcash'){
        // Mobile layout documented by Lazy Crimes. Read only the title in this
        // same row. Competing or duplicate titles never establish identity.
        const mobileTitles=evidence('[class^="titleAndIcon__"],[class*=" titleAndIcon__"]');
        if(mobileTitles.length){
          const mobile=mobileTitles.length===1?mobileTitles[0]:null;
          const normalizeVenue=value=>normalize(value).replace(/^search the /,'');
          // PDA may put the title in a text node before its icon. Do not read
          // firstElementChild in that case or use another tile as evidence.
          const names=mobile?[...mobile.childNodes].map(node=>
            node.nodeType===3?(node.nodeValue||'').trim():
            node.nodeType===1&&owned(node)?foregroundText(node,row,scope).trim():''
          ).filter(Boolean):[];
          const mobileName=names[0]||'';
          if(!cashNames.has(normalize(mobileName))||scopes.length>1||
              names.slice(1).some(value=>cashNames.has(normalize(value)))||
              (cashNames.has(normalize(label))&&normalizeVenue(label)!==normalizeVenue(mobileName)))continue;
          label=mobileName;
        }
      }
      const simple=normalize(label).replace(/\u2019/g,"'");
      const conditions=heading?[...heading.querySelectorAll('span,div')].filter(owned)
        .map(el=>percentCondition(foregroundText(el,row,scope))).filter(n=>n!==null):[];
      const densityNodes=key==='searchforcash'?(mobileParts?[mobileParts.density]:evidence(searchDensitySelector)):[];
      const density=densityNodes.map(el=>percentCondition(el.getAttribute('aria-label'),true)).filter(n=>n!==null);
      const rates=[...new Set([...conditions,...density])];
      let cues=[...new Set(evidence('span,[aria-label],[title],[role="progressbar"]')
        .flatMap(e=>[normalize(e.getAttribute('aria-label')),normalize(e.getAttribute('title')),normalize(foregroundText(e,row,scope)),
          normalize(e.getAttribute('aria-label'))==='notoriety'&&e.getAttribute('role')==='progressbar'&&
          /^(?:100|\d{1,2})(?:\.\d+)?$/.test(e.getAttribute('aria-valuenow')||'')
            ?'notoriety: '+e.getAttribute('aria-valuenow')+'%':'']).filter(Boolean))].sort();
      const hustlePhase=key==='hustling'&&['gather audience','demonstrate','hype'].includes(action);
      const burglaryPhase=key==='burglary'&&['case','burglarize','scout'].includes(action);
      if(key==='burglary'&&action==='scout'){
        // Redacted native capture, Dec. 7: three category buttons, one
        // selected class. This proves the district only, never a free slot
        // or an empty board. That evidence is checked separately.
        const selector='button[class^="targetCategoryButton__"],button[class*=" targetCategoryButton__"]';
        const districtButtons=row?[...row.querySelectorAll(selector)].filter(button=>
          button.closest(scope)===row&&visible(button)&&!button.closest(actionOverlay)&&!isCommit(button)):[];
        if(districtButtons.length){
          const names=['residential','commercial','industrial'];
          const parsed=districtButtons.map(button=>{
            const tokens=[...button.classList];
            const zones=names.filter(zone=>tokens.some(token=>token.startsWith(zone+'__')));
            const selected=tokens.some(token=>token.startsWith('selected__'));
            const press=button.getAttribute('aria-pressed');
            return {zone:zones.length===1?zones[0]:null,selected,
              conflict:press!==null&&press!==String(selected)};
          });
          const selected=parsed.filter(p=>p.selected);
          const unique=parsed.length===3&&parsed.every(p=>p.zone&&!p.conflict)&&new Set(parsed.map(p=>p.zone)).size===3&&selected.length===1;
          cues.push('selected district: '+(unique?selected[0].zone:'unavailable'));
        }
      }
      const crackingPhase=key==='cracking'&&['crack','brute force'].includes(action);
      const disposalPhase=key==='disposal'&&(action==='dispose'||action.startsWith('select '));
      const searchItem=key==='searchforcash'&&action==='search'?searchAccessItems.get(searchVenue(label)):null;
      const skimmerPhase=key==='cardskimming'&&['install skimmer','recover skimmer'].includes(action);
      if(key==='cardskimming'&&action==='recover skimmer'&&row){
        // The Dec. 7 capture shows a separate device status button next to
        // Recover. It may veto recovery, but cannot establish readiness.
        const statusButton='button[class^="statusButton__"],button[class*=" statusButton__"]';
        const holds=[...row.querySelectorAll(statusButton)].filter(b=>
          b.closest(scope)===row&&visible(b)&&!b.closest(actionOverlay)&&!isCommit(b))
          .flatMap(b=>[b.getAttribute('aria-label'),b.getAttribute('title')])
          .map(normalize).filter(cue=>skimmerStageHold(action,normalizedStageTarget({label}),cue));
        if(holds.length)cues=[...new Set([...cues,...holds])].sort();
      }
      const venuePhase=venueAttempts[key]===action;
      const preserveOffer=key==='arson'&&currentSettings.goal==='preserve'&&action==='inquire';
      const forgeryPhase=key==='forgery'&&(action==='begin forgery'||isForgeryWork(action));
      if(forgeryPhase||preserveOffer||venuePhase||searchItem||skimmerPhase||(key==='arson'&&action==='collect')||(key==='scamming'&&action==='capitalize')||hustlePhase||burglaryPhase||crackingPhase||disposalPhase){
        // Semantic status containers can carry a hold without a nested span.
        // Only import exact negative signals, scoped to the same visible row.
        const holds=evidence('[role="status"],[role="alert"]')
          .map(el=>normalize(foregroundText(el,row,scope)))
          .filter(cue=>forgeryPhase?(genericActionHold(cue)||(isForgeryWork(action)?forgeryStepHold(cue):forgeryStartHold(cue))):
            preserveOffer?(preservationCue(cue)||genericActionHold(cue)):
            venuePhase?(venueHoldCue(cue)||!!searchItem&&searchAccessCue(cue,searchItem)):
            skimmerPhase?skimmerStageHold(action,normalizedStageTarget({label}),cue):disposalPhase?(disposalJobHold(cue)||disposalAcidHold(cue)||normalize(label)==='biological waste'&&disposalMaskHold(cue)):
            crackingPhase?crackingHoldCue(cue):hustlePhase?hustlingWagerHold(cue):
            burglaryPhase?(burglaryHold(cue)||action==='burglarize'&&burglaryNeedsCase(cue)):
            genericActionHold(cue)||rewardActionHold(key,cue));
        if(holds.length)cues=[...new Set([...cues,...holds])].sort();
      }
      if(pocketHeader){
        // Pickpocketing Sorter documents a physical-props tooltip button.
        // Read it only in this title group; never treat it as an attempt.
        const propButton='button[class^="physicalPropsButton__"],button[class*=" physicalPropsButton__"]';
        const physical=heading.children[1];
        const widgets=[...heading.querySelectorAll(propButton)].filter(el=>
          el.closest(scope)===row&&visible(el)&&!el.closest(actionOverlay)&&!isCommit(el));
        if(widgets.length>1||widgets.length===1&&!(physical?.contains(widgets[0])))continue;
        const readings=[];
        if(physical&&owned(physical))readings.push(foregroundText(physical,row,scope));
        if(widgets.length){
          readings.push(foregroundText(widgets[0],row,scope),widgets[0].getAttribute('aria-label'));
        }
        const builds=new Set(readings.map(pocketPhysicalBuild).filter(Boolean));
        if(builds.size>1)continue;
        const build=builds.values().next().value;
        if(build)cues.push('build: '+build);
      }
      if(key==='bootlegging'&&action==='copy dvds'){
        // Lazy Crimes documents the unpacked-blank widget, not inventory stock.
        // Only the current Copy row can supply it. Never click the stock widget.
        const cells=evidence('[class^="dvdsItemCell__"],[class*=" dvdsItemCell__"]');
        const stockControls=cells.length===1?[...cells[0].querySelectorAll('button')].filter(b=>
          b.closest(scope)===row&&visible(b)&&!b.closest(actionOverlay)):[];
        if(cells.length)cues=loadedStockCues(cues,[stockControls.length===1?stockControls[0].getAttribute('aria-label'):null]);
      }
      let bootSupplyHold;
      if(key==='bootlegging'&&['copy dvds','sell counterfeit dvds'].includes(action)){
        // Only hold an already-recognized control. Never pull positive supplies
        // or counts from semantic messages, or treat the wrapper as a button.
        const statuses=evidence('[role="status"],[role="alert"]')
          .map(el=>statusCueLabel(normalize(foregroundText(el,row,scope))));
        const stageHolds=statuses.filter(cue=>bootSkimStageHolds.includes(cue));
        if(stageHolds.length)cues=[...new Set([...cues,...stageHolds])].sort();
        if(action==='copy dvds')bootSupplyHold=statuses.some(cue=>bootCopyComputerHolds.includes(cue))?'computer':
          statuses.some(cue=>bootCopyBlankHolds.includes(cue))?'blanks':undefined;
      }
      if(key==='graffiti'){
        // Redacted Dec. 7 capture identifies this as a paint selector, not
        // a Spray control. Accept only explicit negative labels as vetoes.
        const paintSelector='button[class^="sprayCanButton__"],button[class*=" sprayCanButton__"]';
        const paintWarnings=row?[...row.querySelectorAll(paintSelector)].filter(b=>
          b.closest(scope)===row&&visible(b)&&!b.closest(actionOverlay)&&!isCommit(b))
          .flatMap(b=>[b.getAttribute('aria-label'),b.getAttribute('title')])
          .map(s=>statusCueLabel(normalize(s))).filter(paintHoldCue):[];
        if(paintWarnings.length)cues=[...new Set([...cues,...paintWarnings])].sort();
        // A visible count on this exact district row is useful for reputation.
        // Source: Lazy Crimes 2.1.6 public Graffiti layout. It is not paint readiness.
        const meters=evidence('[class^="tagsCount__"],[class*=" tagsCount__"]');
        const official=meters.length===1?foregroundText(meters[0],row,scope).trim():'';
        if(meters.length){
          const generic=cues.filter(c=>/^reputation tags(?::| )/.test(c));
          if(meters.length===1&&/^(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(official)){
            const parsed=Number(official.replaceAll(',',''));
            if(Number.isSafeInteger(parsed)&&(!generic.length||stageCount(generic,['reputation tags']).value===parsed))
              cues.push('reputation tags: '+parsed);
            else for(const cue of generic)cues.splice(cues.indexOf(cue),1);
          }else for(const cue of generic)cues.splice(cues.indexOf(cue),1);
        }
      }
      if(key==='hustling'&&row&&[...row.querySelectorAll('button,[role="button"]')]
        .some(b=>b.closest(scope)===row&&enabled(b)&&!b.closest(actionOverlay)&&
          /^(?:win|lose|bet|place bet)(?:[, ]|$)/.test(normalize(b.getAttribute('aria-label')||foregroundText(b,row)))))
        cues.push('visible wagering choice');
      const notoriety=key==='shoplifting'?shopNotoriety(cues,
        evidence('[class^="notorietyBar__"],[class*=" notorietyBar__"]').map(node=>{
          const label=node.getAttribute('aria-label'), value=node.getAttribute('aria-valuenow');
          return normalize(label)==='notoriety'&&node.getAttribute('role')==='progressbar'&&
            /^(?:100|\d{1,2})(?:\.\d+)?$/.test(value||'')?'notoriety: '+value+'%':label;
        })):null;
      // Dynamic rows without a readable target never become shortcuts.
      if (['searchforcash','graffiti','pickpocketing','shoplifting','burglary','disposal','cracking','forgery','scamming'].includes(key) && !label) continue;
      if (key==='searchforcash'&&!cashNames.has(simple))continue;
      if (key==='shoplifting'&&!Object.prototype.hasOwnProperty.call(shopSystems,normalShop(label)))continue;
      if(key==='disposal'){
        if(!row)continue;
        // Record visible job rows before filtering disabled controls. Do not
        // let a method from one same-name job corroborate a different job.
        if(Object.hasOwn(disposalPreference,simple)){
          if(!disposalRows.has(simple))disposalRows.set(simple,new Set());
          disposalRows.get(simple).add(row);
        }
        if(!enabled(n))continue;
      }
      const busy=!!n.closest('[aria-busy="true"]');
      const passportControl=passportOnly&&normalize(label)==='passport'&&
        ['begin forgery','continue forgery','work on forgery'].includes(action);
      // An explicitly active project survives a disabled/busy render as
      // conflict evidence only, so an old Begin card cannot replace its work.
      const exactUnavailableWork=inspectForgeryWork&&isForgeryWork(action)&&forgeryProjects.has(projectName(label))&&
        (busy||!enabled(n))&&nativeCommitOf(n,key)?.action===action;
      const activeStatus=cue=>/^(?:status: )?(?:in progress|active project|project in progress)[.!]?$/.test(cue);
      const activeWorkHold=exactUnavailableWork&&(forgeryActiveProof(cues)||cues.some(activeStatus)||
        evidence('[role="status"],[role="alert"]').some(el=>activeStatus(normalize(foregroundText(el,row,scope)))));
      if(inspectForgeryWork&&!passportOnly&&(busy||!enabled(n))&&!activeWorkHold)continue;
      const workUnavailable=activeWorkHold||passportControl&&(busy||!enabled(n));
      if(busy&&(preserveVenueConflicts||preserveRewardConflicts||bootSale))cues.push('status: busy');
      const unavailableControl=(preserveDisabled||bootSale)&&(busy||!enabled(n));
      if((busy||passportOnly&&!enabled(n))&&!passportControl&&!activeWorkHold&&!preserveVenueConflicts&&!preserveDisabled&&!searchConflictScan&&!bootSale)continue;
      const publicUnique=evidence('[aria-label],[title]')
        .some(e=>[e.getAttribute('aria-label'),e.getAttribute('title')].map(normalize).includes('unique outcome available'));
      const tide=slot==='merit'&&key==='searchforcash'&&currentSettings.merit==='shore-thing'&&['beach','search the beach'].includes(normalize(label))?
        beachTideReading(densityNodes.map(el=>el.getAttribute('aria-label')),cues):null;
      const native=nativeCommitOf(n,key)||(key==='disposal'?disposalOption(n):null);
      const searchUnavailable=searchConflictScan&&(busy||!enabled(n));
      if(searchUnavailable&&!native)continue;

      const candidate={action,...(tide!==null?{beachTide:tide}:{}),unique:Boolean(publicUnique || native?.unique),
        ...(key==='pickpocketing'?{nativeUnique:native?.unique===true}:{}),label:label||action,condition:rates.length===1?rates[0]:null,
        notoriety,cues,allClear:cues.includes('all clear'),button:n};
      if(key==='disposal'&&row&&native){
        const methods=[...row.querySelectorAll('button')].filter(b=>b.closest(scope)===row&&visible(b)&&!b.closest(actionOverlay))
          .map(disposalOption).filter(Boolean);
        const selected=methods.filter(m=>m.methodSelected);
        // One visible real chip must own selection. Two selected chips are
        // ambiguous even if they name the same method or one is disabled.
        if(methods.some(m=>m.methodConflict)||selected.length>1)candidate.methodConflict=true;
        if(!native.setup&&selected.length===1)cues.push('selected method: '+selected[0].method);
      }
      const labelText=normalize(n.getAttribute('aria-label')||n.textContent||n.getAttribute('title'));
      const cost=(native?/, (\d{1,2}) nerve$/:/ \((\d{1,2}) (?:nerve|n)\)$/).exec(labelText)?.[1];
      if(key==='disposal'&&!row)continue;
      all.push({...candidate,...(key==='disposal'&&native?{method:native.method,methodSelected:native.methodSelected}:{}),
        ...(workUnavailable?{workUnavailable:true}:{}),...(bootSupplyHold?{bootSupplyHold}:{}),
        ...(searchUnavailable?{searchUnavailable:true}:{}),
        nerve:native?.setup?0:cost===undefined?null:Number(cost),nativeCommit:Boolean(native)&&!workUnavailable&&!unavailableControl&&!searchUnavailable&&!busy});
    }
    const signature=c=>c.action+'|'+(key==='searchforcash'?normalize(c.label).replace(/^search the /,''):normalize(c.label));
    const counts=new Map();
    for(const c of all){const k=signature(c);counts.set(k,(counts.get(k)||0)+1);}
    const passportWork=passportOnly?all.filter(c=>normalize(c.label)==='passport'&&
      ['continue forgery','work on forgery'].includes(c.action)):[];
    const ambiguousPassport=passportWork.length>1;
    // Ordinary Pickpocketing and its pins must not see ambiguous same-name controls.
    // Named Merit routes need the full list to explain why a target is ambiguous.
    if(key==='pickpocketing'&&!pocketMerit)return all.filter(c=>counts.get(signature(c))===1);
    if(key==='disposal')return all.map(c=>disposalRows.get(normalize(c.label))?.size>1?{...c,ambiguousDisposalJob:true}:c);
    if(searchConflictScan)return all.filter(c=>!c.searchUnavailable&&counts.get(signature(c))===1);
    if(preserveVenueConflicts||preserveDisabled)return all; // let exact-target ranking see conflicts
    // Keep duplicate sale evidence for the explicit sale/copy conflict check.
    return all.filter(c=>counts.get(signature(c))===1||
      (inspectForgeryWork&&isForgeryWork(c.action))||
      (key==='bootlegging'&&c.action==='sell counterfeit dvds'&&normalizedStageTarget(c)==='sell counterfeit dvds')).map(c=>
      ambiguousPassport&&normalize(c.label)==='passport'?{...c,ambiguousPassport:true}:c);
  }
  function choose(host,key,slot,list=visibleActions(host,key,slot)) {
    const {level,invalid}=checkSkillInput(skillInput);
    if(invalid)return null;
    if (slot==='do' && pinned && pinCrime(key) && pinned.key===key && pinned.rawRoute===routeNow()){
      // An expired pin must never silently redirect the button to a different target.
      return list.find(c=>shortcutAllowed(key,c)&&c.button===pinned.choice.button&&shortcutFingerprint(c)===shortcutFingerprint(pinned.choice))||null;
    }
    return shortcutChoice(key,list,currentSettings,level,slot,pigRisk);
  }
  function updatePins(list,key){
    pinnedChoices=list;
    const labels=list.map(c=>c.label===c.action?c.action:c.action+' · '+c.label);
    const panelSignature=JSON.stringify([key,labels]);
    if(pinList.dataset.options!==panelSignature){
      pinList.dataset.options=panelSignature;
      pinList.replaceChildren();
      const auto=make('option','Automatic recommendations');auto.value='0';pinList.append(auto);
      labels.forEach((label,i)=>{ const option=make('option',label);option.value=String(i+1);pinList.append(option); });
    }
    let index=pinned?list.findIndex(c=>c.button===pinned.choice.button&&shortcutFingerprint(c)===shortcutFingerprint(pinned.choice)):-1;
    if(pinned&&index<0){
      if(!pinList.querySelector('[value="expired"]')){
        const expired=make('option','Chosen action unavailable');expired.value='expired';expired.disabled=true;pinList.append(expired);
      }
      pinList.value='expired';
      return;
    }
    pinList.querySelector('[value="expired"]')?.remove();
    pinList.value=String(index+1);
  }
  function placeRiskControl(key) {
    const ranksDo=['pickpocketing','shoplifting','forgery'].includes(key);
    setText(riskCaption,ranksDo?'Risk preference':'Advice preference');
    setText(riskHint,key==='forgery'?'May change new projects with entered skill, not active work or Low-cost.':
      ranksDo?'Do ranks eligible actions by this preference.':'Changes tips only; it does not change Do.');
    riskHelp.open=false;
    if(ranksDo)settings.insertBefore(riskWrap,strategyControl.parentElement);
    else riskHelp.insertBefore(riskWrap,advice);
  }
  function drawPerCrimeSettings(key) {
    setText(scheme,profiles[key][0]+' settings');
    settings.open=false;
    currentSettings=readSettings(key);
    selector.value=String(currentSettings.mode);
    strategyControl.replaceChildren();
    strategies[key].forEach(([id,text])=>{
      const o=make('option',text);o.value=id;strategyControl.append(o);
    });
    strategyControl.value=currentSettings.goal;
    meritControl.replaceChildren();
    const catalog=crimeHonors[key];
    for(const [id,label,tip,goal] of [['','Off'],['skill-100',catalog.skill+' (skill 100)'],...catalog.extras]){
      const o=make('option',tip&&!goal?label+' (guide only)':label);
      o.value=id;meritControl.append(o);
    }
    meritControl.value=currentSettings.merit;
    extraWrap.replaceChildren();
    const field=(caption,input)=>{
      const label=make('label',caption);label.append(input);extraWrap.append(label);
    };
    const choice=(name,k,options,display=value=>value)=>{
      const select=make('select');
      for(const value of ['',...options]){
        const o=make('option',value?display(value):'Automatic');o.value=value;select.append(o);
      }
      select.dataset.setting=k;select.value=currentSettings[k];
      select.addEventListener('change',e=>{if(e.isTrusted&&!document.hidden)saveSettings(key,{[k]:select.value});});
      field(name,select);
    };
    const amount=(caption,k,min,max,placeholder)=>{
      const input=make('input');input.type='number';input.min=String(min);input.max=String(max);
      input.inputMode='numeric';input.style.width='7rem';input.value=String(currentSettings[k]??'');
      input.placeholder=placeholder;
      input.addEventListener('change',e=>{
        if(!e.isTrusted||document.hidden)return;
        const value=input.value===''?null:Number(input.value);
        // A partially typed number can expose an empty value while invalid.
        // Only a valid, deliberately cleared field should reset to automatic.
        if(input.validity.valid&&(value===null||Number.isInteger(value)&&value>=min&&value<=max))
          saveSettings(key,{[k]:value});
        input.value=String(currentSettings[k]??'');
      });
      field(caption,input);
    };
    if(key==='graffiti')choice('Preferred district','district',districtOptions);
    if(key==='cardskimming'){
      choice('Install location','preferredSkimmer',skimmerSites.map(([site])=>site),site=>
        site+' (skill '+skimmerUnlock.get(normalize(site))+(skimmerInstallShortcuts.has(normalize(site))?'':', manual')+')');
      amount('Minimum card details to recover','detailsMin',0,10000,'7');
    }
    if(key==='bootlegging')amount('Minimum finished DVDs to sell','stockMin',1,100000,'100');
    if(key==='shoplifting')amount('Maximum shown notoriety %','maxNotoriety',0,99,'Auto');
    guideLink.href='https://www.torn.com/forums.php?p=threads&t='+(community[key]||'16385729');
  }
  function update(){
    const currentRoute=routeNow();
    // A SPA can change history without emitting popstate or hashchange.
    if(observedRoute!==currentRoute){
      observedRoute=currentRoute;pinned=null;handoff='';gesture=null;pigRisk=false;
      if(typeof clearDiagnostics==='function')clearDiagnostics();
    }
    const key=route(new URL(location.href));
    if(!key||!active()||!armed){clear(); return;}
    const host=anchor();
    if(!visible(host)){clear();return;}
    if(!panel)init();
    if(panel.parentElement!==host)host.prepend(panel);
    const p=profiles[key];
    if(rendered!==key){
      settings.open=false;
      rendered=key;setText(title,'Crime Guide · '+p[0]);docs.href='https://wiki.torn.com/wiki/'+p[1];
      skillInput.value=levels.get(key)||'';
      drawPerCrimeSettings(key);
      placeRiskControl(key);
    }
    const {level:skill,invalid:invalidSkill}=checkSkillInput(skillInput);
    skillInput.setAttribute?.('aria-invalid',String(invalidSkill));
    const skillCorrection='Enter a skill from 1 to 100, or clear the field if unknown.';
    const note=skill===null?'':(skillNotes[key]||[]).find(([gate])=>gate>skill)?.[1];
    setText(advice,p[currentSettings.mode+2]+(note?' '+note:''));
    const covered=modalOpen();
    const list=covered?[]:visibleActions(host,key);
    const config={...currentSettings,merit:''};
    const {merit,config:meritSettings}=meritConfig(key,currentSettings,skill);
    const meritStatus=merit?.blockedStatus??(merit?.goal?'Not ready':'Manual only');
    meritControl.value=currentSettings.merit;
    meritHelp.hidden=!merit;
    setText(meritHelp,merit?merit.reason+(meritStatus==='Manual only'?' This honor is manual-only.':''):'');
    const supported=shortcutSupported(key), canPin=pinCrime(key);
    updatePins(canPin?list.filter(c=>shortcutAllowed(key,c)):[],key);
    enableLabel.hidden=!supported;
    pinList.hidden=pinHelp.hidden=!canPin;
    const picked=covered||invalidSkill?null:choose(host,key,'do',list);
    const shoreMerit=!covered&&currentSettings.merit==='shore-thing'&&key==='searchforcash';
    const pigMerit=!covered&&currentSettings.merit==='pig-rustler'&&key==='pickpocketing';
    pigRiskLabel.hidden=!pigMerit;pigRiskInput.checked=pigRisk;
    const passportMerit=!covered&&key==='forgery'&&currentSettings.merit==='papers-please';
    const slimMerit=!covered&&key==='pickpocketing'&&currentSettings.merit==='slim-pickings';
    const spoiledMerit=!covered&&key==='searchforcash'&&currentSettings.merit==='spoiled-rotten';
    const notoriousMerit=!covered&&key==='shoplifting'&&currentSettings.merit==='notorious';
    const crownMerit=!covered&&key==='shoplifting'&&currentSettings.merit==='crown-jewel';
    const zeroLiabilityMerit=!covered&&key==='cardskimming'&&currentSettings.merit==='zero-liability';
    const lineOfCreditMerit=!covered&&key==='cardskimming'&&currentSettings.merit==='line-of-credit';
    const meritList=shoreMerit||spoiledMerit||passportMerit||slimMerit||pigMerit||notoriousMerit||crownMerit||zeroLiabilityMerit||lineOfCreditMerit?visibleActions(host,key,'merit'):undefined;
    const meritPick=covered||invalidSkill||!merit?.goal?null:choose(host,key,'merit',meritList);
    const venueAdvice=!covered&&!invalidSkill&&!picked&&!pinned&&['searchforcash','pickpocketing','graffiti','shoplifting'].includes(key)?
      recommendedChoice(key,list,config,skill):null;
    const venueHeld=!picked&&allVenueActionsHeld(key,list);
    const stage=covered?{state:'manual',title:'Close Torn\u2019s dialog first',reason:'No recommendation while a native dialog is open.'}:
      invalidSkill?{state:'unknown',title:'Check the crime skill',reason:skillCorrection}:
      key==='shoplifting'&&config.goal==='crown-jewel'?{state:'manual',title:'Review Crown Jewel in Torn',reason:crownJewelBlocker(list,skill)}:
      pinned&&!picked?{state:'unknown',title:'Selected option changed',reason:'Choose again or switch to automatic recommendations.'}:
      pinned&&picked?venueResult(key,list,picked,config,true):
      venueHeld?{state:'not-ready',title:'No recognized action is available',
        reason:'Torn marks every recognized action unavailable. Check the status on the crime page.'}:
      venueAdvice?{state:'manual',title:'Review '+venueAdvice.label,
        reason:'This option matches your strategy, but its exact Torn action is not verified. Check it in the game.'}:
      stageDecision(key,list,config,skill,true)||venueResult(key,list,picked,config,false,skill);
    if(!list.length&&supported&&stage.diagnoseEmpty)
      stage.compactReason=emptyActionHint(host,key);
    if(key==='scamming'&&!covered&&!invalidSkill&&stage.state==='manual'&&stage.compactReason){
      const hint=selectedScamHint(host);
      if(hint)stage.compactReason=hint;
    }
    const forward=shortcutAllowed(key,picked,picked);
    const meritForward=shortcutAllowed(key,meritPick,meritPick);
    const arm=(slot,choice)=>({key,rawRoute:routeNow(),slot,choice});
    displayed.do=forward?arm('do',picked):null;
    displayed.merit=meritForward?arm('merit',meritPick):null;
    const nameOf=c=>c.action+' · '+c.label+' · '+(c.nerve===0?'setup':c.nerve+' N');
    go.disabled=!authorized||!forward;
    meritGo.disabled=!authorized||!meritForward;
    const meritLabel=meritForward?merit.title+': '+nameOf(meritPick):merit?merit.title+' · '+meritStatus:'Choose an honor';
    setText(compactDo,compactDoStatus({forward,authorized,choiceName:forward?nameOf(picked):'',
      stage,advisory:!!venueAdvice,handoff:handoffSlot==='do'?handoff:''}));
    compactMerit.hidden=!merit;
    const creditStatus=lineOfCreditMerit?lineOfCreditStatus(meritList):'';
    const homing=key==='burglary'&&currentSettings.merit==='homing'&&!covered&&!invalidSkill?homingReadout(host):'';
    const tekkers=key==='hustling'&&currentSettings.merit==='tekkers'&&!covered&&!invalidSkill?tekkersReadout(host):null;
    const guessProgress=key==='cracking'&&currentSettings.merit==='character-assassination'&&!covered&&!invalidSkill?
      characterGuessReadout(host):'';
    const onlineStore=key==='bootlegging'&&currentSettings.merit==='online-entrepreneur'&&!covered&&!invalidSkill?
      onlineStoreGlance(host):'';
    const cinephile=key==='bootlegging'&&currentSettings.merit==='cinephile'&&!covered&&!invalidSkill?cinephileReadout(host):null;
    const meritContext=!merit?'Use Pick honor to choose a target. It won\u2019t change Do.':
      meritForward?merit.title+' · '+(authorized?'Only this honor\u2019s target.':'Turn on \u201cEnable one-click for this session\u201d to use Merit.'):
      covered?'Close Torn\u2019s dialog first.':invalidSkill?skillCorrection:shoreMerit?(shoreThingEvidence(meritList).reason||merit.reason):
      pigMerit?(pigRustlerEvidence(meritList,pigRisk).reason||merit.reason):
      slimMerit?slimPickingsEvidence(meritList,currentSettings,skill).reason||merit.reason:
      spoiledMerit?spoiledRottenEvidence(meritList).reason||merit.reason:
      crownMerit?crownJewelBlocker(meritList,skill):
      lineOfCreditMerit?creditStatus+' '+merit.reason:
      zeroLiabilityMerit?zeroLiabilityEvidence(meritList,meritSettings,skill).reason+' '+merit.reason:
      passportMerit?(stageDecision(key,meritList,currentSettings,skill)?.reason||merit.reason):merit.reason;
    // Explain a gray Merit button where the player sees it. Keep longer
    // walkthroughs in Settings, and leave the normal Do decision alone.
    const targetedMerit=shoreMerit||pigMerit||slimMerit||spoiledMerit||zeroLiabilityMerit||passportMerit||crownMerit;
    const urbanMode=key==='graffiti'&&currentSettings.merit==='urban-legend';
    const skillHonorGlance=currentSettings.merit==='skill-100'&&!covered&&!invalidSkill&&skill!==null?
      'Entered skill: '+skill+' / 100. '+(skill===100?'Verify the honor in Torn.':
        !meritForward?'No verified progression action.':!authorized?'One-click is off.':''):'';
    const glance=skillHonorGlance||(
      urbanMode&&!covered&&!invalidSkill?
      urbanLegendStatus(list,true,meritForward)+(meritForward&&!authorized?' One-click is off.':''):
      notoriousMerit&&!invalidSkill?notoriousStatus(meritList,true):
      tekkers?tekkers.short:
      homing?homing:
      guessProgress?guessProgress:
      cinephile?cinephile.short:
      onlineStore?onlineStore:
      merit?.glance&&!merit.goal&&!covered&&!invalidSkill?merit.glance:
      covered||invalidSkill||(!meritForward&&targetedMerit)?
      meritContext.match(/^.{1,115}?[.!?](?=\s|$)/)?.[0]||
        (meritContext.length<=115?meritContext:'See Settings for the current requirement.'):
      meritForward&&!authorized?'One-click is off.':creditStatus);
    setText(compactMerit,merit?(handoffSlot==='merit'&&handoff?handoff+' ':'')+'Merit: '+meritLabel+
      (glance?' \u00b7 '+glance:''):'');
    const urban=!covered&&urbanMode?urbanLegendStatus(list):'';
    const slimCaution=slimMerit?(forward&&picked.button!==meritPick?.button?
      'Do follows your normal strategy. Wait for Merit rather than risking your Skinny streak on another target.':
      !meritForward?'Wait for a clearly identified Skinny target.':''):'';
    setText(meritSummary,[handoffSlot==='merit'?handoff:'',meritContext,slimCaution,urban,homing,tekkers?.full,guessProgress,cinephile?.full,onlineStore,notoriousMerit?notoriousStatus(meritList):''].filter(Boolean).join(' '));
    const doTarget=forward?picked:stage.choice;
    const mark=doTarget?.button||null;
    shownDoTarget=mark?arm('do',doTarget):null;
    findDo.hidden=!mark;
    const meritMark=meritForward?meritPick.button:null;
    const distinctMeritMark=meritMark===mark?null:meritMark;
    if(lastMark!==mark){
      lastMark?.removeAttribute('data-tcg-highlight'); lastMark=mark;
      lastMark?.setAttribute('data-tcg-highlight','');
    }
    if(lastMeritMark!==distinctMeritMark){
      lastMeritMark?.removeAttribute('data-tcg-merit-highlight'); lastMeritMark=distinctMeritMark;
      lastMeritMark?.setAttribute('data-tcg-merit-highlight','');
    }
    findMerit.hidden=!meritMark;
    enable.checked=authorized;
    setText(nextMeta,stage.state==='ready'?'Next move':stage.state==='manual'?'Manual step':
      stage.state==='not-ready'?'Nothing ready':'Needs evidence');
    setText(nextHeadline,stage.title);
    const n=stage.choice?.nerve;
    const reason=stage.reason;
    const bits=[handoffSlot==='do'?handoff:'',reason,Number.isInteger(n)&&!/(?:nerve| N)\b/i.test(stage.title)?n+' nerve.':'',
      mark?(forward?(authorized?'One press forwards only this Torn control.':
        'Tap the highlighted Torn control yourself, or turn on \u201cEnable one-click for this session\u201d to use Do.'):
        'Tap the highlighted control in Torn yourself.'):''];
    setText(status,bits.filter(Boolean).join(' '));
    // Diagnostics use fixed categories, never the displayed advice, target,
    // account data, or raw Torn text. Return the same render's decision.
    return covered?'Torn dialog open':invalidSkill?'invalid skill':
      forward?(authorized?'ready':'one-click off'):pinned?'selected action changed':
      stage.check||(stage.state==='not-ready'?'stage not ready':stage.state==='manual'?'manual review':'missing evidence');
  }
  function schedule(){
    if(!armed||!active()||timer!==null)return;
    timer=setTimeout(()=>{timer=null;update();},75);
  }
  if (!['/page.php','/loader.php'].includes(location.pathname) || new URLSearchParams(location.search).get('sid')!=='crimes')return;
  // Share one registration per document across isolated userscript worlds.
  const initMarker='data-tcg-guide-initialized';
  const root=document.documentElement;
  if(!root||root.hasAttribute(initMarker))return;
  root.setAttribute(initMarker,'');
  readPdaState(pdaTab?.state);
  window.addEventListener('tornpda:tabState',e=>{
    if(!readPdaState(e.detail))return;
    if(pdaVeto){
      pinned=null;handoff='';
      if(timer!==null){clearTimeout(timer);timer=null;}
      clear();
    }else schedule();
  });
  // Start on an actual interaction in the page, not in a background tab.
  // Do not bank input while PDA or the browser says the page is hidden.
  // A first pointer press can focus a visible frame; schedule still checks focus.
  const engage=e=>{if(e.isTrusted&&!pdaVeto&&!document.hidden){armed=true;schedule();}};
  document.addEventListener('pointerdown',e=>{if(e.isTrusted)gesture=null;engage(e);},{passive:true,capture:true});
  document.addEventListener('pointerup',e=>{
    if(!e.isTrusted||gesture?.kind!=='pointer')return;
    const button=gesture.expected.slot==='merit'?meritGo:go;
    gesture=releaseGesture(gesture,e.pointerId,
      !!button?.contains(e.target)&&active()&&!button.disabled&&
      // Pointer capture can retarget an outside release to the shortcut.
      Number.isFinite(e.clientX)&&Number.isFinite(e.clientY)&&
      !!button.contains(document.elementFromPoint?.(e.clientX,e.clientY)??null));
  },true);
  document.addEventListener('pointercancel',e=>{if(e.isTrusted)gesture=null;},true);
  document.addEventListener('keydown',engage,true);
  window.addEventListener('hashchange',()=>{pinned=null;handoff='';clear();schedule();});
  window.addEventListener('popstate',()=>{pinned=null;handoff='';clear();schedule();});
  // In modern WebViews, same-document pushState/replaceState can be
  // observed without patching page APIs or polling. Keep the legacy
  // hash/popstate signals and fresh checks for older WebViews.
  window.navigation?.addEventListener('currententrychange',e=>{
    if(!e.isTrusted||!armed||observedRoute===routeNow())return;
    pinned=null;handoff='';clear();schedule();
  });
  window.addEventListener('pagehide',()=>{
    armed=false;pinned=null;handoff='';
    // A cached document still needs fresh interaction. Keep any manual opt-out.
    if(enable)enable.checked=authorized;
    if(go)go.disabled=true;
    if(meritGo)meritGo.disabled=true;
    if(timer!==null){clearTimeout(timer);timer=null;}
    clear();
  });
  window.addEventListener('blur',()=>{gesture=null;clearMark();});
  window.addEventListener('focus',schedule);
  // Rotation and responsive styles can change native availability without a DOM mutation.
  // This only refreshes the recommendation; a tap still checks the exact control independently.
  window.addEventListener('resize',schedule,{passive:true});
  // CSS can finish showing or hiding part of the crime panel without any
  // DOM mutation. Refresh the recommendation, not the armed action.
  const refreshAfterVisualEffect=e=>{
    if(!e.isTrusted||e.pseudoElement||!armed||!active()||panel?.contains(e.target))return;
    // Native dialogs can be rendered in a portal outside the crime root.
    const region='.crime-root,#crimes-root,main,#mainContainer,'+nativeModalSelector;
    if(e.target.closest?.(region)||e.target.querySelector?.(region))schedule();
  };
  document.addEventListener('animationend',refreshAfterVisualEffect,true);
  document.addEventListener('transitionend',e=>{
    if(/^(opacity|visibility|display|content-visibility|pointer-events)$/.test(e.propertyName))
      refreshAfterVisualEffect(e);
  },true);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)clear();else schedule();});
  // PDA can override document-end. Defer only observation, not the trusted-input gate.
  function observeCrimePage(){
    const body=document.body;
    if(!body)return;
    const observer=new MutationObserver(records=>{
      if(records.some(r=>!panel?.contains(r.target)))schedule();
    });
    observer.observe(body,{subtree:true,childList:true,characterData:true,attributes:true,
      // The existing root selectors also depend on id (e.g. #crimes-root).
      attributeFilter:['id','disabled','hidden','inert','aria-hidden','aria-modal','aria-disabled','aria-busy','data-state','aria-label','title','role','class','open','aria-valuenow','style','data-disabled','data-tt-chance-disabled','aria-pressed','aria-selected']});
    // A page-wide class or visibility change can restyle the crime panel
    // without mutating the body. Keep this watch on the root node only.
    observer.observe(document.documentElement,{attributes:true,
      attributeFilter:['id','class','style','hidden','inert','aria-hidden']});
  }
  if(document.body)observeCrimePage();
  else document.addEventListener('DOMContentLoaded',observeCrimePage,{once:true});
})();
