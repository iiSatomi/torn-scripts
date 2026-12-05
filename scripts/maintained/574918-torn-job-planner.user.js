// ==UserScript==
// @name         Torn Job Planner
// @namespace    iSatomi
// @version      3.12.4
// @description  Job rank calculator, switch planner, and interview answer helper for Torn City
// @author       iSatomi [3580191]
// @license      GPL-3.0
// @match        https://www.torn.com/jobs.php*
// @match        https://www.torn.com/joblist.php*
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_setClipboard
// @run-at       document-idle
// ==/UserScript==

/*
 * Torn Job Planner, original author and copyright holder iSatomi [3580191].
 * Based on the MIT-licensed Greasy Fork #574918 v3.11 source.
 * This maintained version and its modifications are distributed under GPL-3.0:
 * https://github.com/iiSatomi/torn-scripts/blob/main/LICENSE
 * Corresponding source: https://github.com/iiSatomi/torn-scripts/blob/main/scripts/maintained/574918-torn-job-planner.user.js
 *
 * Original MIT permission notice:
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 */

(function () {
    'use strict';

    // ── Shared persistence (TornPDA-safe) ──
    // On TornPDA GM_getValue/GM_setValue are often undefined and localStorage
    // access can be denied. Fall back gracefully so the script still runs.
    const _mem = Object.create(null);
    const _hasGM = (typeof GM_getValue === 'function' && typeof GM_setValue === 'function');
    let _storageSeq = 0;
    const _storageId = Date.now().toString(36) + '-' + Math.random().toString(36).slice(2);
    function _gmRead(k) {
        try { return _hasGM ? GM_getValue(k, null) : null; } catch (_) { return null; }
    }
    function _gmStamp(value) {
        return typeof value?.jtpRevision === 'string' && Object.hasOwn(value,'data')
            ? value.jtpRevision : null;
    }
    function _rawGet(k) {
        if (Object.hasOwn(_mem,k)) return _mem[k];
        const gm = _gmRead(k);
        const stamp = _gmStamp(gm);
        let fallback = null;
        try {
            fallback = localStorage.getItem('jtp_'+k);
            const marker = localStorage.getItem('jtp_fallback_'+k);
            if (fallback !== null && marker &&
                (gm == null || (marker === '1' ? stamp === null : marker === 'rev:' + (stamp ?? 'legacy')))) {
                return fallback;
            }
        } catch (_) {}
        if (gm != null) return stamp === null ? gm : gm.data;
        return fallback;
    }
    function _rawSet(k, v) {
        if (_hasGM) {
            try {
                GM_setValue(k, {jtpRevision:_storageId+'-'+(++_storageSeq),data:v});
                delete _mem[k];
                // The revision also supersedes any stale marker if browser writes are denied.
                try { localStorage.setItem('jtp_'+k,v); localStorage.removeItem('jtp_fallback_'+k); } catch (_) {}
                return;
            } catch (_) {}
        }
        try {
            const stamp = _gmStamp(_gmRead(k));
            localStorage.setItem('jtp_'+k, v);
            localStorage.setItem('jtp_fallback_'+k, 'rev:' + (stamp ?? 'legacy'));
            delete _mem[k];
            return;
        } catch (_) {}
        _mem[k] = v;
    }
    const _load = (k, d) => { const v = _rawGet(k); return v !== null && v !== undefined ? v : d; };
    const _save = (k, v) => _rawSet(k, v);

    const cache = {
        get: (k) => { try { const v = _rawGet('aio_'+k); return v ? JSON.parse(v) : null; } catch(_){ return null; }},
        set: (k, v) => { try { _rawSet('aio_'+k, JSON.stringify(v)); } catch(_){} },
    };

    // ─────────────────────────────────────────────────────────────────────────
    // JOB DATA
    // ─────────────────────────────────────────────────────────────────────────
    const JOBS = {
        army: {
            label:"Army", topRankPerk:"Spy battle stats (10 pts + $5,000)",
            benefits:[],
            ranks:[
                {name:"Private",         req:{man:2,    int:2,    end:2    },gain:{man:3, int:1, end:2 },jpPerDay:1, jpNeeded:5,   perks:[]},
                {name:"Corporal",        req:{man:50,   int:15,   end:20   },gain:{man:5, int:2, end:3 },jpPerDay:2, jpNeeded:10,  perks:[]},
                {name:"Sergeant",        req:{man:120,  int:35,   end:50   },gain:{man:8, int:3, end:5 },jpPerDay:3, jpNeeded:15,  perks:[]},
                {name:"Master Sergeant", req:{man:325,  int:60,   end:115  },gain:{man:12,int:4, end:7 },jpPerDay:4, jpNeeded:20,  perks:[]},
                {name:"Warrant Officer", req:{man:700,  int:160,  end:300  },gain:{man:17,int:7, end:10},jpPerDay:5, jpNeeded:25,  perks:[]},
                {name:"Lieutenant",      req:{man:1300, int:360,  end:595  },gain:{man:20,int:9, end:11},jpPerDay:6, jpNeeded:30,  perks:[]},
                {name:"Major",           req:{man:2550, int:490,  end:900  },gain:{man:24,int:10,end:13},jpPerDay:7, jpNeeded:35,  perks:[]},
                {name:"Colonel",         req:{man:4150, int:600,  end:1100 },gain:{man:28,int:12,end:15},jpPerDay:8, jpNeeded:40,  perks:[]},
                {name:"Brigadier",       req:{man:7500, int:1350, end:2530 },gain:{man:33,int:18,end:15},jpPerDay:9, jpNeeded:45,  perks:[]},
                {name:"General",         req:{man:10000,int:2000, end:4000 },gain:{man:40,int:25,end:20},jpPerDay:10,jpNeeded:null,perks:["⭐ Spy battle stats — active while in Army"]},
            ]
        },
        grocer: {
            label:"Grocer", topRankPerk:"Steal Energy Drink (25 pts; value depends on market)",
            benefits:[],
            ranks:[
                {name:"Bag Boy",       req:{man:2,  int:2,  end:2  },gain:{man:2, int:1, end:3 },jpPerDay:1,jpNeeded:5,  perks:[]},
                {name:"Price Labeler",req:{man:30, int:15, end:50 },gain:{man:3, int:2, end:5 },jpPerDay:2,jpNeeded:10, perks:[]},
                {name:"Cashier",       req:{man:50, int:35, end:120},gain:{man:5, int:3, end:8 },jpPerDay:3,jpNeeded:15, perks:[]},
                {name:"Food Delivery", req:{man:120,int:60, end:225},gain:{man:10,int:5, end:15},jpPerDay:4,jpNeeded:20, perks:[]},
                {name:"Manager",       req:{man:250,int:200,end:500},gain:{man:15,int:10,end:20},jpPerDay:5,jpNeeded:null,perks:["⭐ Steal Energy Drink (25 pts; value depends on market) — active while in Grocer"]},
            ]
        },
        casino: {
            label:"Casino", topRankPerk:"Count Cards: ~$120–160k payout (cost: 10 pts + $100k)",
            benefits:[],
            ranks:[
                {name:"Dealer",           req:{man:2,  int:2,   end:2   },gain:{man:1, int:2, end:3 },jpPerDay:1,jpNeeded:5,  perks:[]},
                {name:"Gaming Consultant",req:{man:35, int:50,  end:120 },gain:{man:2, int:3, end:5 },jpPerDay:2,jpNeeded:10, perks:[]},
                {name:"Marketing Manager",req:{man:60, int:115, end:325 },gain:{man:4, int:7, end:12},jpPerDay:3,jpNeeded:15, perks:[]},
                {name:"Revenue Manager",  req:{man:360,int:595, end:1300},gain:{man:9, int:11,end:20},jpPerDay:4,jpNeeded:20, perks:[]},
                {name:"Casino Manager",   req:{man:490,int:900, end:2550},gain:{man:10,int:13,end:24},jpPerDay:5,jpNeeded:25, perks:[]},
                {name:"Casino President", req:{man:755,int:1100,end:4150},gain:{man:12,int:15,end:28},jpPerDay:6,jpNeeded:null,perks:["⭐ Count Cards ~$120–160k payout — active while in Casino"]},
            ]
        },
        medical: {
            label:"Medical", topRankPerk:"Unlock reviving players (base 75 energy); ability lasts after leaving the job",
            benefits:[],
            ranks:[
                {name:"Medical Student",req:{man:0,   int:300,  end:0   },gain:{man:4, int:12,end:7 },jpPerDay:1,jpNeeded:5,  perks:[]},
                {name:"Houseman",       req:{man:100, int:600,  end:150 },gain:{man:7, int:17,end:10},jpPerDay:2,jpNeeded:10, perks:[]},
                {name:"Senior Houseman",req:{man:175, int:1000, end:275 },gain:{man:9, int:20,end:11},jpPerDay:3,jpNeeded:15, perks:[]},
                {name:"GP",             req:{man:300, int:1500, end:500 },gain:{man:10,int:24,end:13},jpPerDay:4,jpNeeded:20, perks:[]},
                {name:"Consultant",     req:{man:600, int:2500, end:1000},gain:{man:12,int:28,end:15},jpPerDay:5,jpNeeded:25, perks:[]},
                {name:"Surgeon",        req:{man:1300,int:5000, end:2000},gain:{man:18,int:33,end:15},jpPerDay:6,jpNeeded:30, perks:[]},
                {name:"Brain Surgeon",  req:{man:2600,int:10000,end:4000},gain:{man:20,int:40,end:25},jpPerDay:7,jpNeeded:null,perks:["⭐ Revive players (base 75 energy; ability lasts after leaving the job)"]},
            ]
        },
        education: {
            label:"Education", topRankPerk:"10% reduction in all education course completion times — permanent passive",
            benefits:[
                {statKey:"man",unlockedAtRank:0},
                {statKey:"end",unlockedAtRank:2},
                {statKey:"int",unlockedAtRank:4},
            ],
            ranks:[
                {name:"Recess Supervisor", req:{man:0,   int:500, end:0   },gain:{man:8, int:10,end:9 },jpPerDay:1,jpNeeded:5,  perks:[]},
                {name:"Substitute Teacher",req:{man:300, int:750, end:500 },gain:{man:13,int:15,end:14},jpPerDay:2,jpNeeded:10, perks:[]},
                {name:"Elementary Teacher",req:{man:600, int:1000,end:700 },gain:{man:15,int:20,end:17},jpPerDay:3,jpNeeded:15, perks:[]},
                {name:"Secondary Teacher", req:{man:1000,int:1300,end:1000},gain:{man:20,int:25,end:20},jpPerDay:4,jpNeeded:20, perks:[]},
                {name:"Professor",         req:{man:1500,int:2000,end:1500},gain:{man:25,int:30,end:25},jpPerDay:5,jpNeeded:25, perks:[]},
                {name:"Vice Principal",    req:{man:1500,int:3000,end:1500},gain:{man:30,int:35,end:30},jpPerDay:6,jpNeeded:30, perks:[]},
                {name:"Principal",         req:{man:1500,int:5000,end:1500},gain:{man:30,int:40,end:30},jpPerDay:7,jpNeeded:null,perks:["⭐ 10% reduction in all education course times — permanent passive"]},
            ]
        },
        law: {
            label:"Law", topRankPerk:"+5% crime experience & skill progression — permanent passive",
            benefits:[],
            ranks:[
                {name:"Law Student",        req:{man:0,   int:0,   end:1500 },gain:{man:15,int:15,end:20},jpPerDay:1,jpNeeded:5,  perks:[]},
                {name:"Paralegal",          req:{man:1750,int:2500,end:5000 },gain:{man:17,int:20,end:23},jpPerDay:2,jpNeeded:10, perks:[]},
                {name:"Probate Lawyer",     req:{man:2500,int:5000,end:7500 },gain:{man:19,int:23,end:30},jpPerDay:3,jpNeeded:15, perks:[]},
                {name:"Trial Lawyer",       req:{man:3500,int:6500,end:7750 },gain:{man:25,int:27,end:35},jpPerDay:4,jpNeeded:20, perks:[]},
                {name:"Circuit Court Judge",req:{man:4000,int:7250,end:10000},gain:{man:27,int:30,end:38},jpPerDay:5,jpNeeded:25, perks:[]},
                {name:"Federal Judge",      req:{man:6000,int:9000,end:15000},gain:{man:30,int:33,end:45},jpPerDay:6,jpNeeded:null,perks:["⭐ +5% crime experience & skill progression — permanent passive"]},
            ]
        }
    };

    // ─────────────────────────────────────────────────────────────────────────
    // JOB DETECTION
    // ─────────────────────────────────────────────────────────────────────────
    const JOB_KEYWORDS = {
        education:"education",educational:"education","education system":"education",
        army:"army",grocer:"grocer",grocery:"grocer","grocery store":"grocer",
        casino:"casino",medical:"medical","medical system":"medical",law:"law",
    };

    function visibleJobTexts(selector) {
        const list = Array.from(document.querySelectorAll(selector));
        const elements = list.length ? list : [document.querySelector(selector)].filter(Boolean);
        return [...new Set(elements.filter(el => {
            if (el.closest?.('[hidden], [aria-hidden="true"], [inert]')) return false;
            if (typeof getComputedStyle === 'function' && getComputedStyle(el).visibility !== 'visible') return false;
            return !el.getClientRects || el.getClientRects().length > 0;
        }).map(el => (el.textContent || '').trim()).filter(Boolean))];
    }

    const rankKey = s => s.toLowerCase().replace(/[-–—]/g,' ').replace(/\s+/g,' ').replace(/ll(er|or)\b/g,'l$1').trim();

    function detectJob() {
        const lookup = key => Object.hasOwn(JOB_KEYWORDS, key) ? JOB_KEYWORDS[key] : null;
        const signals = new Set();
        const add = key => { const job = key && lookup(key); if (job) signals.add(job); };
        for (const label of visibleJobTexts('.points-text')) {
            add(label.toLowerCase().match(/^([a-z ]+?) (?:job )?points[.:]?$/)?.[1]);
        }
        for (const message of visibleJobTexts('.info-msg-cont:not(.red) .msg')) {
            const text = message.toLowerCase().replace(/\s+/g,' ');
            add(text.match(/\byou (?:currently )?work in (?:the )?([a-z ]+?)(?: system)?(?=[.!,:;]|$)/)?.[1]);
            // The explicit current-employer form is accepted; an unrelated mention is not.
            add(text.match(/\byou (?:are|re) (?:currently )?employed (?:in|by) (?:the )?([a-z ]+?)(?: system)?(?=[.!,:;]|$)/)?.[1]);
        }
        if (signals.size !== 1) return null;
        const job = [...signals][0];
        // A recognized rank in a different starter career conflicts with the label.
        for (const label of visibleJobTexts('.jrank')) {
            const known = Object.keys(JOBS).filter(k=>JOBS[k].ranks.some(r=>rankKey(r.name)===rankKey(label)));
            if (known.length && !known.includes(job)) return null;
        }
        return job;
    }

    // ─────────────────────────────────────────────────────────────────────────
    // PERSISTENCE
    // ─────────────────────────────────────────────────────────────────────────
    const JT_DEFAULTS = {selectedJob:"education",currentRank:"0",currentJP:"5",manStat:"0",intStat:"0",endStat:"0",collapsed:"no"};
    const jt_load = k => _load(k, JT_DEFAULTS[k]);
    const jt_save = (k, v) => _save(k, v);

    // ─────────────────────────────────────────────────────────────────────────
    // CSS
    // ─────────────────────────────────────────────────────────────────────────
    const STYLES = `
.jt-wrap{margin:8px 0 12px;background:#181818;border:1px solid #333;border-radius:6px;font-family:Arial,sans-serif;font-size:14px;color:#ccc;overflow:hidden}
.jt-header{display:flex;align-items:center;justify-content:space-between;padding:10px 14px;background:linear-gradient(135deg,#242424,#1c1c1c);border-bottom:1px solid #2a2a2a;cursor:pointer;user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent}
.jt-header:hover{background:linear-gradient(135deg,#2c2c2c,#222)}
.jt-title{font-size:15px;font-weight:bold;color:#e0e0e0}
.jt-toggle{font-size:16px;color:#555;transition:transform .2s}
.jt-wrap.open .jt-toggle{transform:rotate(180deg)}
.jt-body{display:none;padding:12px}
.jt-wrap.open .jt-body{display:block}
.jt-sec{font-size:10px;font-weight:bold;color:#555;letter-spacing:.08em;text-transform:uppercase;margin:14px 0 6px;padding-bottom:4px;border-bottom:1px solid #252525}
.jt-sec:first-child{margin-top:0}
.jt-field{margin-bottom:8px}
.jt-field label{display:block;font-size:12px;color:#888;margin-bottom:3px}
.jt-field select,.jt-field input[type=number]{width:100%;padding:8px 10px;background:#222;border:1px solid #383838;border-radius:4px;color:#e0e0e0;font-size:14px;box-sizing:border-box;-webkit-appearance:none;appearance:none}
.jt-field select:focus,.jt-field input:focus{outline:none;border-color:#555;background:#282828}
.jt-sg{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
.jt-sg .jt-field{margin-bottom:0}
.jt-sg .jt-field label{font-size:11px}
.jt-btn-row{display:flex;gap:8px;margin-top:12px}
.jt-btn{flex:1;padding:10px 8px;border-radius:4px;border:1px solid #383838;background:#222;color:#ddd;font-size:13px;font-weight:bold;cursor:pointer;text-align:center;-webkit-tap-highlight-color:transparent;transition:background .15s}
.jt-btn:hover,.jt-btn:active{background:#2a2a2a}
.jt-btn-fill{background:#1a2518;border-color:#3a5030;color:#7abf7a}
.jt-btn-fill:hover,.jt-btn-fill:active{background:#20301e}
.jt-btn-calc{background:#18182a;border-color:#303058;color:#7a7acc}
.jt-btn-calc:hover,.jt-btn-calc:active{background:#20203a}
.jt-status{display:none;margin-top:8px;padding:8px 10px;border-radius:4px;font-size:12px;line-height:1.5;word-break:break-word}
.jt-status.ok{display:block;background:#182018;border:1px solid #2a4a2a;color:#7abf7a}
.jt-status.err{display:block;background:#201818;border:1px solid #4a2828;color:#bf7a7a}
.jt-status.warn{display:block;background:#201e10;border:1px solid #4a3a18;color:#bf9f5a}
.jt-row{display:flex;justify-content:space-between;align-items:baseline;gap:8px;padding:6px 10px;margin-top:3px;border-radius:4px;background:#1e1e1e}
.jt-row .jt-rl{color:#888;font-size:13px;flex-shrink:0}
.jt-row .jt-rv{color:#ddd;font-size:13px;text-align:right;word-break:break-word}
.jt-row.g{background:#18201a}.jt-row.g .jt-rv{color:#7abf7a}
.jt-row.r{background:#201818}.jt-row.r .jt-rv{color:#bf7a7a}
.jt-row.a{background:#201e10}.jt-row.a .jt-rv{color:#bf9f5a}
.jt-row.b{background:#181828}.jt-row.b .jt-rv{color:#7a7acc}
.jt-perk{margin-top:8px;padding:10px 12px;background:#182018;border:1px solid #2a4a2a;border-radius:4px;font-size:13px;color:#7abf7a;line-height:1.5}
.jt-perk.locked{background:#201818;border-color:#4a2828;color:#bf7a7a}
/* Action cards */
.jt-action{display:flex;flex-direction:column;gap:3px;padding:10px 12px;margin-top:5px;border-radius:5px;border-left:3px solid transparent}
.jt-action.now{background:#211208;border:1px solid #5a2a10;border-left:3px solid #cc5500}
.jt-action.soon{background:#1e1a08;border:1px solid #4a3a10;border-left:3px solid #c09030}
.jt-action.info{background:#141420;border:1px solid #2a2a40;border-left:3px solid #4a4a70}
.jt-action.good{background:#0e1e10;border:1px solid #2a4a2a;border-left:3px solid #3a8a3a}
.jt-action-badge{font-size:10px;font-weight:bold;letter-spacing:.06em;text-transform:uppercase;margin-bottom:1px}
.jt-action.now  .jt-action-badge{color:#e06020}
.jt-action.soon .jt-action-badge{color:#c0a030}
.jt-action.info .jt-action-badge{color:#6666aa}
.jt-action.good .jt-action-badge{color:#4aaa4a}
.jt-action-head{font-size:13px;font-weight:bold;line-height:1.4}
.jt-action.now  .jt-action-head{color:#f08040}
.jt-action.soon .jt-action-head{color:#d4b050}
.jt-action.info .jt-action-head{color:#8888cc}
.jt-action.good .jt-action-head{color:#6acc6a}
.jt-action-detail{font-size:12px;color:#889;line-height:1.5;margin-top:1px}
.jt-action-when{font-size:11px;font-weight:bold;margin-top:4px;padding:3px 8px;border-radius:3px;display:inline-block;width:fit-content}
.jt-action.now  .jt-action-when{background:#301808;color:#e07030}
.jt-action.soon .jt-action-when{background:#282010;color:#c0a030}
.jt-action.info .jt-action-when{background:#1a1a2a;color:#7878aa}
.jt-action.good .jt-action-when{background:#102010;color:#4aaa4a}
/* Switch planner */
.jt-switch-hero{padding:12px 14px;border-radius:6px;margin-bottom:8px;border:1px solid #2a4a6a;background:linear-gradient(135deg,#0d1a28,#111820)}
.jt-switch-hero.now{border-color:#2a5a2a;background:linear-gradient(135deg,#0d200f,#0f1a12)}
.jt-switch-hero-label{font-size:10px;font-weight:bold;letter-spacing:.08em;text-transform:uppercase;color:#5588aa;margin-bottom:4px}
.jt-switch-hero.now .jt-switch-hero-label{color:#4a8a4a}
.jt-switch-hero-date{font-size:20px;font-weight:bold;color:#aad4ff;line-height:1.2}
.jt-switch-hero.now .jt-switch-hero-date{color:#6acc6a}
.jt-switch-hero-sub{font-size:12px;color:#88a;margin-top:4px;line-height:1.5}
.jt-switch-hero-save{font-size:12px;color:#5aaa5a;margin-top:6px;font-weight:bold}
.jt-step{display:flex;gap:10px;padding:8px 0;border-bottom:1px solid #1f1f28;align-items:flex-start}
.jt-step:last-child{border-bottom:none}
.jt-step-num{flex-shrink:0;width:22px;height:22px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:bold;background:#1a3050;color:#6aaada;margin-top:1px}
.jt-step-body{flex:1;font-size:13px;line-height:1.5}
.jt-step-title{font-weight:bold;color:#cce;margin-bottom:2px}
.jt-step-detail{font-size:12px;color:#889}
.pk{display:inline-block;border-radius:3px;padding:1px 5px;font-size:10px;margin-left:3px}
.pk.ok{background:#1a3a1a;color:#7abf7a}
.pk.no{background:#3a1a1a;color:#bf6060}
.jt-summary{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 10px;background:#1e1e1e;border:1px solid #2e2e2e;border-radius:4px;margin-bottom:8px}
.jt-summary-text{font-size:12px;color:#aaa;line-height:1.5;flex:1}
.jt-summary-text strong{color:#ddd}
.jt-edit-btn{flex-shrink:0;padding:4px 10px;border-radius:3px;border:1px solid #383838;background:#252525;color:#888;font-size:11px;cursor:pointer;-webkit-tap-highlight-color:transparent}
.jt-edit-btn:hover,.jt-edit-btn:active{background:#2e2e2e;color:#bbb}
.jt-inputs{display:none}
.jt-inputs.expanded{display:block}
.jt-planner{margin-top:14px;padding:10px 12px;background:#14181e;border:1px solid #2a3040;border-radius:4px}
.jt-planner-header{display:flex;align-items:center;justify-content:space-between;cursor:pointer;-webkit-tap-highlight-color:transparent}
.jt-planner-title{font-size:12px;font-weight:bold;color:#6a8aaa;letter-spacing:.04em;text-transform:uppercase}
.jt-planner-toggle{font-size:13px;color:#445;transition:transform .2s}
.jt-planner.open .jt-planner-toggle{transform:rotate(180deg)}
.jt-planner-body{display:none;margin-top:10px}
.jt-planner.open .jt-planner-body{display:block}`;

    // ─────────────────────────────────────────────────────────────────────────
    // HTML
    // ─────────────────────────────────────────────────────────────────────────
    function buildHTML() {
        const opts = (filter=null) => Object.entries(JOBS)
            .filter(([k]) => !filter || k !== filter)
            .map(([k,v]) => `<option value="${k}">${v.label}</option>`).join('');
        return `
<div class="jt-header"><span class="jt-title">📋 Job Planner</span><span class="jt-toggle">▼</span></div>
<div class="jt-body">
<div class="jt-summary" id="jt-summary" style="display:none">
  <span class="jt-summary-text" id="jt-summary-text">—</span>
  <button class="jt-edit-btn" id="jt-edit-btn">✏ Edit</button>
</div>
<div class="jt-inputs expanded" id="jt-inputs">
  <div class="jt-sec">Job &amp; Rank</div>
  <div class="jt-field"><label>Job</label><select id="jt-job">${opts()}</select></div>
  <div class="jt-field"><label>Current Rank</label><select id="jt-rank"></select></div>
  <div class="jt-field"><label>Job Points (accumulated, not spent)</label><input type="number" id="jt-jp" min="0"></div>
  <div class="jt-sec">Working Stats</div>
  <div class="jt-sg">
    <div class="jt-field"><label>Manual</label><input type="number" id="jt-man" min="0"></div>
    <div class="jt-field"><label>Intelligence</label><input type="number" id="jt-int" min="0"></div>
    <div class="jt-field"><label>Endurance</label><input type="number" id="jt-end" min="0"></div>
  </div>
</div>
<div class="jt-field" id="jt-goal-field" hidden><label for="jt-goal">Education goal</label><select id="jt-goal"></select></div>
<div class="jt-field"><label for="jt-one-promo"><input type="checkbox" id="jt-one-promo"> Limit to one promotion per career per day</label></div>
<div class="jt-btn-row">
  <button class="jt-btn jt-btn-fill" id="jt-autofill">⟳ Auto-fill</button>
  <button class="jt-btn jt-btn-calc" id="jt-calc">Calculate →</button>
</div>
<div class="jt-status" id="jt-status"></div>
<div id="jt-results"></div>
<div class="jt-planner" id="jt-planner">
  <div class="jt-planner-header" id="jt-planner-header">
    <span class="jt-planner-title">🎯 Switch Job Planner</span>
    <span class="jt-planner-toggle">▼</span>
  </div>
  <div class="jt-planner-body">
    <div class="jt-field"><label>Target Job</label><select id="jt-plan-job">${opts("education")}</select></div>
    <div class="jt-field"><label for="jt-plan-rank">Starting rank in target job</label><select id="jt-plan-rank" aria-describedby="jt-plan-assumptions"></select></div>
    <div class="jt-field"><label for="jt-plan-goal">Goal rank in target job</label><select id="jt-plan-goal"></select></div>
    <div class="jt-field"><label for="jt-plan-jp">Target job points</label><input type="number" id="jt-plan-jp" min="0" step="1" value="5" inputmode="numeric" aria-describedby="jt-plan-assumptions"></div>
    <div id="jt-plan-assumptions" class="jt-step-detail">New to this job? Leave first rank and 5 points. If returning, enter your saved rank and points for this job. Education points do not transfer.</div>
    <div class="jt-step-detail">Compares switching now or later, including using Education boosts just before leaving. The plan assumes one daily work payout, and uses your promotion timing setting above.</div>
    <button class="jt-btn jt-btn-calc" id="jt-plan-calc" style="margin-top:8px">Calculate Plan →</button>
    <div id="jt-plan-results"></div>
  </div>
</div>
</div>`;
    }

    // ─────────────────────────────────────────────────────────────────────────
    // MOUNT
    // ─────────────────────────────────────────────────────────────────────────
    const styleEl = document.createElement("style");
    styleEl.textContent = STYLES;
    document.head.appendChild(styleEl);

    const wrap = document.createElement("div");
    wrap.className = "jt-wrap";
    wrap.innerHTML = buildHTML();
    const mountTarget = document.querySelector('.content-wrapper') || document.body;
    mountTarget.insertBefore(wrap, mountTarget.firstChild);

    const q = sel => wrap.querySelector(sel);
    const el = {
        header:     q(".jt-header"),   summary:    q("#jt-summary"),
        sumText:    q("#jt-summary-text"), editBtn: q("#jt-edit-btn"),
        inputs:     q("#jt-inputs"),   job:        q("#jt-job"),
        rank:       q("#jt-rank"),     jp:         q("#jt-jp"),
        man:        q("#jt-man"),      int:        q("#jt-int"),
        end:        q("#jt-end"),      calcBtn:    q("#jt-calc"),
        fillBtn:    q("#jt-autofill"), status:     q("#jt-status"),
        results:    q("#jt-results"),  planner:    q("#jt-planner"),
        planHdr:    q("#jt-planner-header"), planJob: q("#jt-plan-job"),
        planRank:   q("#jt-plan-rank"), planJP: q("#jt-plan-jp"), planCalc:  q("#jt-plan-calc"),
        planOut:    q("#jt-plan-results"), planGoal: q("#jt-plan-goal"),
        goal: q("#jt-goal"), goalField: q("#jt-goal-field"), onePromo: q("#jt-one-promo"),
    };

    // ─────────────────────────────────────────────────────────────────────────
    // HELPERS
    // ─────────────────────────────────────────────────────────────────────────
    // Accept decimal digits only; never truncate decimals, exponent notation, or unsafe integers.
    function whole(value) {
        if (typeof value !== 'string' && typeof value !== 'number') return null;
        const raw = String(value).trim();
        if (!/^\d+$/.test(raw)) return null;
        const n = Number(raw);
        return Number.isSafeInteger(n) ? n : null;
    }
    const iV = e => whole(e.value);
    const fmt     = n => Math.round(n).toLocaleString();
    const met     = (req,m,i,e) => m>=req.man && i>=req.int && e>=req.end;
    const dateIn  = n => { const d=new Date(); d.setDate(d.getDate()+n); return d.toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'}); };
    const row     = (l,v,c="") => `<div class="jt-row ${c}"><span class="jt-rl">${l}</span><span class="jt-rv">${v}</span></div>`;
    const sec     = l => `<div class="jt-sec" style="margin-top:14px">${l}</div>`;
    const actionCard = (type, badge, head, detail='', when='') =>
        `<div class="jt-action ${type}">` +
        (badge ? `<div class="jt-action-badge">${badge}</div>` : '') +
        `<div class="jt-action-head">${head}</div>` +
        (detail ? `<div class="jt-action-detail">${detail}</div>` : '') +
        (when   ? `<div class="jt-action-when">${when}</div>` : '') +
        `</div>`;
    const stepEl  = (n, title, detail='') =>
        `<div class="jt-step"><div class="jt-step-num">${n}</div><div class="jt-step-body"><div class="jt-step-title">${title}</div>${detail?`<div class="jt-step-detail">${detail}</div>`:''}</div></div>`;
    const pill    = (h,n) => h>=n ? `<span class="pk ok">${fmt(h)}</span>` : `${fmt(h)}<span class="pk no">-${fmt(n-h)}</span>`;
    const rq      = v => v > 0 ? fmt(v) : "—";

    // ─────────────────────────────────────────────────────────────────────────
    // RANK DROPDOWNS
    // ─────────────────────────────────────────────────────────────────────────
    function populateRanks(jobKey, idx) {
        el.rank.innerHTML = '';
        JOBS[jobKey].ranks.forEach((r,i) => {
            const o = document.createElement("option");
            o.value = i; o.textContent = `${i+1}. ${r.name}`;
            el.rank.appendChild(o);
        });
        el.rank.value = String(idx ?? 0);
        updateEducationGoal(jobKey);
    }

    function populateGoalRanks(select, jobKey, from) {
        const ranks = JOBS[jobKey].ranks;
        const old = select.dataset.job === jobKey ? iV(select) : null;
        select.dataset.job = jobKey;
        select.textContent = "";
        ranks.forEach((rank, i) => {
            if (i < from) return;
            const option = document.createElement("option");
            option.value = String(i);
            option.textContent = rank.name + (i === ranks.length - 1 ? " (top rank)" : "");
            select.appendChild(option);
        });
        select.value = String(old !== null && old >= from && old < ranks.length ? old : ranks.length - 1);
    }

    function updateEducationGoal(jobKey) {
        el.goalField.hidden = jobKey !== "education";
        if (jobKey === "education") populateGoalRanks(el.goal, jobKey, iV(el.rank) ?? 0);
        else delete el.goal.dataset.job;
    }

    function populatePlanRanks(jobKey) {
        el.planRank.innerHTML = '';
        JOBS[jobKey].ranks.forEach((r,i) => {
            const o = document.createElement("option");
            o.value = i; o.textContent = `${i+1}. ${r.name}`;
            el.planRank.appendChild(o);
        });
        el.planRank.value = "0";
        populateGoalRanks(el.planGoal, jobKey, 0);
    }

    // ─────────────────────────────────────────────────────────────────────────
    // SUMMARY BAR & PLANNER VISIBILITY
    // ─────────────────────────────────────────────────────────────────────────
    function showSummary(jobKey, ri, jp, man, int_, end) {
        refreshSummaryText(jobKey, ri, jp, man, int_, end);
        el.summary.style.display = "";
        el.inputs.classList.remove("expanded");
    }
    // Update only the summary text (does NOT collapse the input fields).
    function refreshSummaryText(jobKey, ri, jp, man, int_, end) {
        const rank = JOBS[jobKey].ranks[ri];
        if (!rank) return;
        el.sumText.innerHTML = `<strong>${JOBS[jobKey].label}</strong> · ${rank.name} · <strong>${jp} JP</strong><br>MAN <strong>${fmt(man)}</strong> · INT <strong>${fmt(int_)}</strong> · END <strong>${fmt(end)}</strong>`;
    }
    const hideSummary = () => { el.summary.style.display="none"; el.inputs.classList.add("expanded"); };
    const updatePlanner = () => { el.planner.style.display = el.job.value==="education" ? "" : "none"; };

    // ─────────────────────────────────────────────────────────────────────────
    // RESTORE & WIRE
    // Wire the buttons FIRST so they always work even if restore throws.
    //
    // TornPDA's webview sometimes fails to synthesise a 'click' from a tap on
    // dynamically-created buttons. bindTap also listens for touchend/pointerup
    // and de-dupes so the handler fires exactly once per tap on every platform.
    // ─────────────────────────────────────────────────────────────────────────
    function bindTap(elm, fn) {
        if (!elm) return;
        let lastFire = 0;
        const run = (ev) => {
            const now = Date.now();
            if (now - lastFire < 350) return;   // de-dupe click+touch double-fire
            lastFire = now;
            if (ev && ev.preventDefault) ev.preventDefault();
            try { fn(ev); } catch (err) { console.error('[Job Planner] handler error:', err); }
        };
        elm.addEventListener("click", run);
        elm.addEventListener("touchend", run, { passive: false });
    }

    bindTap(el.editBtn, hideSummary);
    bindTap(el.header, () => { const o=wrap.classList.toggle("open"); jt_save("collapsed", o?"no":"yes"); });
    el.job.addEventListener("change", () => {
        jt_save("selectedJob", el.job.value);
        populateRanks(el.job.value, 0); jt_save("currentRank","0");
        updatePlanner(); hideSummary(); clearRoutes();
    });
    let planGeneration = 0;
    const clearPlan = () => { planGeneration++; el.planOut.textContent = ""; };
    const clearCurrentRoute = () => { el.results.textContent = ""; };
    const clearRoutes = () => { clearPlan(); clearCurrentRoute(); };
    el.rank.addEventListener("change", () => {
        jt_save("currentRank", el.rank.value);
        updateEducationGoal(el.job.value);
        clearRoutes();
    });
    el.goal.addEventListener("change", clearCurrentRoute);
    el.onePromo.addEventListener("change", clearRoutes);
    for (const [field, key] of [[el.jp,"currentJP"], [el.man,"manStat"], [el.int,"intStat"], [el.end,"endStat"]]) {
        field.addEventListener("input", () => { jt_save(key, field.value); clearRoutes(); });
    }
    el.planJob.addEventListener("change", () => {
        populatePlanRanks(el.planJob.value);
        el.planJP.value = "5";
        clearPlan();
    });
    el.planRank.addEventListener("change", () => {
        populateGoalRanks(el.planGoal, el.planJob.value, iV(el.planRank) ?? 0);
        clearPlan();
    });
    el.planGoal.addEventListener("change", clearPlan);
    el.planJP.addEventListener("input", clearPlan);
    bindTap(el.planHdr, () => el.planner.classList.toggle("open"));
    bindTap(el.fillBtn, autofill);
    bindTap(el.calcBtn, calculate);
    bindTap(el.planCalc, calculatePlan);


    // Use cached stats only for genuinely absent values, never replace a saved zero.
    const cachedStats = cache.get('workstats');
    if (cachedStats) {
        for (const [field, key] of [['man','manStat'], ['int','intStat'], ['end','endStat']]) {
            const cached = whole(cachedStats[field]);
            if (cached !== null && _rawGet(key) == null) jt_save(key, String(cached));
        }
    }

    // Restore saved values — guarded so a storage failure can't break wiring.
    try {
        el.job.value = jt_load("selectedJob");
        populateRanks(el.job.value, jt_load("currentRank"));
        el.jp.value  = jt_load("currentJP");
        el.man.value = jt_load("manStat");
        el.int.value = jt_load("intStat");
        el.end.value = jt_load("endStat");
        populatePlanRanks(el.planJob.value || "army");
        updatePlanner();
        if (jt_load("collapsed") !== "yes") wrap.classList.add("open");
    } catch (err) {
        console.error('[Job Planner] restore failed (non-fatal):', err);
        // Sensible defaults so the UI is usable
        try { populateRanks(el.job.value || "education", 0); } catch(_){}
        try { populatePlanRanks(el.planJob.value || "army"); } catch(_){}
        wrap.classList.add("open");
    }


    // ─────────────────────────────────────────────────────────────────────────
    // AUTO-FILL
    // ─────────────────────────────────────────────────────────────────────────
    function autofill() {
        clearRoutes();
        const num = raw => {
            if (!raw || !/^(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(raw)) return null;
            const n = Number(raw.replace(/,/g, ""));
            return Number.isSafeInteger(n) ? n : null;
        };
        const text = sel => { const values=visibleJobTexts(sel); return values.length === 1 ? values[0] : null; };
        const errs=[], filled=[];

        const currentJob = el.job.value;
        const job = detectJob();
        if (job) { el.job.value=job; jt_save("selectedJob",job); filled.push(JOBS[job].label); }
        else errs.push("Career unclear or conflicting; kept your saved job, rank and points");

        let ri = 0;
        const rankName = text('.jrank');
        if (rankName && job) {
            ri = JOBS[job].ranks.findIndex(r => rankKey(r.name) === rankKey(rankName));
            if (ri >= 0) { populateRanks(job,ri); jt_save("currentRank",String(ri)); filled.push(rankName); }
            else { errs.push(`Rank "${rankName}" not recognised`); }
        } else if (!rankName) { errs.push("Rank not found"); }
        if (job && job !== currentJob && (!rankName || ri < 0)) {
            populateRanks(job, 0);
            el.rank.value = "";
            jt_save("currentRank", "");
            errs.push("Select the rank for the newly detected career.");
        }

        const jp = job ? num(text(".jpoints")) : null;
        if (jp !== null) { el.jp.value=jp; jt_save("currentJP",String(jp)); filled.push(jp + " JP"); }
        else if (job) {
            if (job !== currentJob) { el.jp.value = ""; jt_save("currentJP", ""); }
            errs.push("JP missing or unreadable");
        }

        [['.jmanLabor',el.man,"manStat","MAN"],['.jintelligence',el.int,"intStat","INT"],['.jendurance',el.end,"endStat","END"]]
        .forEach(([sel,inp,key,lbl]) => {
            const value = num(text(sel));
            if (value !== null) { inp.value=value; jt_save(key,String(value)); filled.push(lbl + " " + fmt(value)); }
            else errs.push(lbl + " missing or unreadable");
        });

        updatePlanner();
        if (!errs.length) {
            cache.set('workstats', {
                man: parseInt(jt_load('manStat')) || 0,
                int: parseInt(jt_load('intStat')) || 0,
                end: parseInt(jt_load('endStat')) || 0,
            });
            el.status.className = "jt-status ok";
            el.status.textContent = "✓ " + filled.join(" · ");
            showSummary(el.job.value, parseInt(el.rank.value)||0, iV(el.jp), iV(el.man), iV(el.int), iV(el.end));
        } else if (filled.length) {
            el.status.className="jt-status warn"; el.status.textContent="⚠ Partial: "+filled.join(", ")+" — "+errs.join("; ");
        } else {
            el.status.className="jt-status err"; el.status.textContent="✗ "+errs.join(" | ");
        }
    }

    // ─────────────────────────────────────────────────────────────────────────
    // SIMULATION
    // ─────────────────────────────────────────────────────────────────────────
    // Spend available Education points against the current bottleneck while
    // protecting the points needed for the next promotion.
    // Find an earliest route in the entered city-job model. One paid work
    // tick per day; promotions are immediate when qualified; at most one switch.
    function* searchJobRoute(jobs, opts) {
        const keys = ['man', 'int', 'end'];
        const edu = jobs.education.ranks;
        const targetJob = opts.targetJob;
        const stay = targetJob === 'education';
        const dest = jobs[targetJob].ranks;
        const goal = opts.goalRank ?? dest.length - 1;
        const horizon = opts.maxDays ?? 3650;
        const workLimit = opts.maxWork ?? 6000000;
        const paced = opts.onePromotionPerPayout === true;
        const destLimits=keys.map(k=>Math.max(...dest.slice(0,goal+1).map(r=>r.req[k])));
        const limits = keys.map(k => Math.max(
            ...edu.slice(0, stay ? goal+1 : edu.length).map(r => r.req[k]),
            ...dest.slice(0, goal+1).map(r => r.req[k])));
        const unlock = keys.map(k => jobs.education.benefits.find(b => b.statKey === k)?.unlockedAtRank ?? Infinity);
        const vec = a => Object.fromEntries(keys.map((k,i) => [k, a[i]]));
        const sum = a => a[0]+a[1]+a[2];
        const tick = (a, r, d=1) => [Math.min(limits[0],a[0]+r.gain.man*d),
            Math.min(limits[1],a[1]+r.gain.int*d),Math.min(limits[2],a[2]+r.gain.end*d)];
        const costs = (a, r) => a.map((v,i) => Math.max(0,Math.ceil((r.req[keys[i]]-v)/100)));
        const add = (a, b) => a.map((v,i) => Math.min(limits[i], v+b[i]*100));
        const meets = (a, r) => a.every((v,i) => v>=r.req[keys[i]]);
        const jpPlus = (jp, delta) => Math.min(Number.MAX_SAFE_INTEGER,jp+delta);
        const needDays = (gap, gain) => gap <= 0 ? 0 : gain > 0 ? Math.ceil(gap/gain) : Infinity;
        const state0 = {ri:opts.educationRank,jp:opts.educationJP,a:keys.map((k,i)=>Math.min(opts.stats[k],limits[i])),spent:0,prev:null};
        const destRank = stay ? opts.educationRank : opts.targetRank;
        let best = null, work = 0, exhausted = false;
        const spendWork = () => {
            if (++work > workLimit) exhausted = true;
            return !exhausted;
        };

        // Fixed switch stats: earlier destination promotion cannot hurt;
        // assert the property used by this greedy subproblem against the data.
        if (!stay && dest.slice(destRank+1,goal+1).some((r,i) => {
            const prior = dest[destRank+i];
            return r.jpPerDay < prior.jpPerDay || keys.some(k => r.gain[k] < prior.gain[k]);
        })) throw new Error('Non-monotonic destination ranks need a different route model');

        function target(a, dayCap, track) {
            if (!meets(a,dest[destRank])) return null;
            let jp = opts.targetJP, d = 0;
            const steps = track ? [] : null;
            for (let r=destRank;r<goal;r++) {
                const cur=dest[r], next=dest[r+1];
                const elapsed=Math.max(paced&&r!==destRank?1:0,
                    needDays(cur.jpNeeded-jp,cur.jpPerDay),
                    needDays(next.req.man-a[0],cur.gain.man),
                    needDays(next.req.int-a[1],cur.gain.int),
                    needDays(next.req.end-a[2],cur.gain.end));
                d+=elapsed;
                if (d>dayCap || !Number.isFinite(d)) return null;
                a=tick(a,cur,elapsed);
                jp=jpPlus(jp,elapsed*cur.jpPerDay)-cur.jpNeeded;
                if (track) steps.push({d,rank:r+1});
            }
            return {d,steps};
        }

        const minTargetDays=stay?0:(target(destLimits,horizon,false)?.d??Infinity);
        function better(day, spent, switchDay) {
            return !best || day<best.day || (day===best.day &&
                (spent<best.spent || (spent===best.spent && switchDay<best.switchDay)));
        }
        function lineage(prev) {
            const out=[];
            for (;prev;prev=prev.back) out.push(prev.action);
            return out.reverse();
        }
        function considerSwitch(s, day) {
            const budget=Math.floor(s.jp/10);
            const high=keys.map((k,i) => s.ri>=unlock[i]
                ? Math.min(budget, Math.max(0,Math.ceil((destLimits[i]-s.a[i])/100))) : 0);
            const low=costs(s.a,dest[destRank]);
            if (sum(low)>budget || low.some((v,i)=>v>high[i])) return;
            const boxes=[[low,high]];
            while (boxes.length && spendWork()) {
                const [lo, rawHi]=boxes.pop(), base=sum(lo);
                const hi=rawHi.map((v,i)=>Math.min(v,budget-(base-lo[i])));
                if (base>budget || hi.some((v,i)=>v<lo[i])) continue;
                const cap=Math.min(horizon,best?.day??horizon)-day;
                if (cap<0) continue;
                const spent=s.spent+base*10;
                const optimistic=target(add(s.a,hi),cap,false);
                if (!optimistic || !better(day+optimistic.d,spent,day)) continue;
                const feasible=target(add(s.a,lo),cap,false);
                if (feasible && better(day+feasible.d,spent,day)) {
                    const details=target(add(s.a,lo),feasible.d,true);
                    const actions=lineage(s.prev);
                    actions.push({day,type:'switch',job:targetJob,rank:destRank,boosts:vec(lo)});
                    for (const x of details.steps) actions.push({day:day+x.d,type:'promote',job:targetJob,rank:x.rank,boosts:vec([0,0,0])});
                    best={day:day+feasible.d,spent,switchDay:day,actions};
                }
                if (!better(day+optimistic.d,spent,day)) continue;
                let axis=0;
                for(let i=1;i<3;i++) if(hi[i]-lo[i]>hi[axis]-lo[axis]) axis=i;
                if (hi[axis]===lo[axis]) continue;
                const m=Math.floor((hi[axis]+lo[axis])/2);
                const lower=hi.slice(), upper=lo.slice();
                lower[axis]=m; upper[axis]=m+1;
                boxes.push([upper,hi],[lo,lower]);
            }
        }

        // At the same date and Education rank, no worse stats, points, and
        // spending history can mimic every action from a dominated state.
        const dominates=(a,b)=>{
            if (a.jp<b.jp || a.spent>b.spent) return false;
            let cost=0;
            for (let i=0;i<3;i++) {
                if (a.a[i]>=b.a[i]) continue;
                if (a.ri<unlock[i]) return false;
                cost+=Math.ceil((b.a[i]-a.a[i])/100)*10;
            }
            return a.jp-b.jp>=cost && b.spent-a.spent>=cost;
        };
        function keep(list,s) {
            for (const x of list) {
                if (!spendWork()) return;
                if (dominates(x,s)) return;
            }
            for (let i=list.length-1;i>=0;i--) {
                if (!spendWork()) return;
                if(dominates(s,list[i])) list.splice(i,1);
            }
            list.push(s);
        }
        let layer=Array.from(edu,()=>[]);
        layer[state0.ri].push(state0);
        for (let day=0;day+minTargetDays<=Math.min(horizon,best?.day??horizon) && !exhausted;day++) {
            const next=Array.from(edu,()=>[]);
            const advance=(s)=> {
                if (day+minTargetDays>=Math.min(horizon,best?.day??horizon)) return;
                const r=edu[s.ri];
                keep(next[s.ri], {...s,jp:jpPlus(s.jp,r.jpPerDay),a:tick(s.a,r)});
            };
            // A boost that isn't needed for a promotion or exit can be
            // postponed until that action: unlocked bonuses never disappear
            // while staying in Education; extra stat points have no passive
            // effect. Therefore only the minimal per-stat boost can matter
            // when promoting, and exit allocations are handled separately.
            for (let ri=state0.ri;ri<edu.length&&!exhausted;ri++) {
                for (const s of layer[ri]) {
                    if (!spendWork()) break;
                    if (best && (day>best.day || (day===best.day && s.spent>best.spent))) continue;
                    if (stay && s.ri>=goal) {
                        if (better(day,s.spent,0)) best={day,spent:s.spent,switchDay:null,actions:lineage(s.prev)};
                        continue;
                    }
                    if (!stay) considerSwitch(s,day);
                    if (exhausted) break;
                    advance(s);
                    const r=edu[ri], nr=edu[ri+1];
                    if (!nr || s.jp<r.jpNeeded || (stay && ri>=goal) ||
                        (paced && best && day===best.day && stay && ri+1<goal)) continue;
                    const boosts=costs(s.a,nr), used=sum(boosts)*10;
                    if (s.jp-r.jpNeeded<used || boosts.some((v,i)=>v>0 && ri<unlock[i])) continue;
                    const promoted={ri:ri+1,jp:s.jp-r.jpNeeded-used,a:add(s.a,boosts),spent:s.spent+used,
                        prev:{back:s.prev,action:{day,type:'promote',job:'education',rank:ri+1,boosts:vec(boosts)}}};
                    if (stay && promoted.ri===goal) {
                        if (better(day,promoted.spent,0)) best={day,spent:promoted.spent,switchDay:null,actions:lineage(promoted.prev)};
                    } else if (!paced) {
                        keep(layer[ri+1],promoted);
                    } else {
                        if (!stay) considerSwitch(promoted,day);
                        advance(promoted);
                    }
                }
            }
            if (best?.day<=day || exhausted) break;
            layer=next;
            yield {day,work};
        }
        return {day:null,spent:null,switchDay:null,actions:[],...best,exact:!!best&&!exhausted,
            reason:exhausted?'work-limit':best?null:'horizon',work};
    }

    function optimizeJobRoute(jobs, opts) {
        const search=searchJobRoute(jobs, opts);
        let step;
        do { step=search.next(); } while (!step.done);
        return step.value;
    }

    function eduBoost(state, rank, needed) {
        const r = JOBS.education.ranks[rank];
        const allowed = JOBS.education.benefits.filter(b=>rank>=b.unlockedAtRank).map(b=>b.statKey);
        const reserved = r.jpNeeded ?? 0;
        while (state.jp - reserved >= 10) {
            let chosen = null, bestScore = 0;
            for (const stat of allowed) {
                const gap = Math.max(0,needed[stat] - state[stat]);
                const score = r.gain[stat] > 0 ? gap / r.gain[stat] : (gap > 0 ? 9999 : 0);
                if (score > bestScore) { bestScore = score; chosen = stat; }
            }
            if (!chosen) break;
            state.jp -= 10;
            state[chosen] += 100;
        }
    }

    function earnDay(state, rank) {
        state.jp = Math.min(Number.MAX_SAFE_INTEGER, state.jp + rank.jpPerDay);
        ['man','int','end'].forEach(stat => {
            state[stat] = Math.min(Number.MAX_SAFE_INTEGER, state[stat] + rank.gain[stat]);
        });
    }

    function takePromotion(ranks, state, ri) {
        const cost = ranks[ri].jpNeeded;
        if (cost !== null && state.jp >= cost && met(ranks[ri+1].req,state.man,state.int,state.end)) {
            state.jp -= cost;
            return ri+1;
        }
        return ri;
    }

    function simulate(jobKey, startRi, startJP, startMan, startInt, startEnd, onePromotionPerPayout = true) {
        const ranks = JOBS[jobKey].ranks;
        const state = {man:startMan,int:startInt,end:startEnd,jp:startJP};
        let ri = startRi;
        const results = [{rankIdx:ri,rankName:ranks[ri].name,dayReached:0}];
        for (let day=0; ri < ranks.length-1 && day<=3650; day++) {
            if (day > 0) earnDay(state, ranks[ri]);
            do {
                if (jobKey === "education") eduBoost(state, ri, ranks[ri+1].req);
                const next = takePromotion(ranks, state, ri);
                if (next === ri) break;
                ri = next;
                results.push({rankIdx:ri,rankName:ranks[ri].name,dayReached:day});
            } while (!onePromotionPerPayout && ri < ranks.length - 1);
        }
        return results;
    }

    // ─────────────────────────────────────────────────────────────────────────
    // CALCULATE
    // ─────────────────────────────────────────────────────────────────────────
    function calculate() {
      try {
        const jobKey=el.job.value;
        const job=JOBS[jobKey];
        if (!job) { el.results.innerHTML='<div class="jt-status err" style="display:block">Pick a job first.</div>'; return; }
        const ranks=job.ranks, total=ranks.length;
        const ri = iV(el.rank);
        if (ri === null || !Object.hasOwn(ranks,ri)) {
            el.results.textContent = "Select a valid current rank.";
            return;
        }
        const cur=ranks[ri];
        const jp=iV(el.jp), man=iV(el.man), int_=iV(el.int), end=iV(el.end);
        if ([jp,man,int_,end].some(n => n === null)) {
            el.results.textContent = "Enter nonnegative whole numbers for job points and all working stats.";
            return;
        }
        const onePromotionPerPayout = el.onePromo.checked;
        if (jobKey === 'education') {
            const goal = iV(el.goal);
            if (goal === null || !Object.hasOwn(ranks, goal) || goal < ri) {
                el.results.textContent = 'Choose an Education goal at or above your current rank.';
                return;
            }
            el.results.innerHTML = routeResult(optimizeJobRoute(JOBS, {
                educationRank:ri, educationJP:jp, stats:{man,int:int_,end},
                targetJob:jobKey, targetRank:ri, targetJP:jp, goalRank:goal, onePromotionPerPayout,
            }), jobKey, goal, noBoostRouteDay(ranks, ri, jp, {man,int:int_,end}, goal, onePromotionPerPayout), onePromotionPerPayout);
            refreshSummaryText(jobKey, ri, jp, man, int_, end);
            return;
        }
        const sim=simulate(jobKey,ri,jp,man,int_,end,onePromotionPerPayout);
        let html="";

        if (ri<total-1) {
            const nx=ranks[ri+1];
            const jpNote=cur.jpNeeded!==null
                ?` <span style="font-size:10px;color:#556;font-weight:normal">· ${fmt(jp)} / ${cur.jpNeeded} JP</span>`
                :'';
            html+=sec(`Stats vs ${nx.name}${jpNote}`);
            html+=row("Manual",      pill(man,nx.req.man)+` / ${rq(nx.req.man)}`);
            html+=row("Intelligence",pill(int_,nx.req.int)+` / ${rq(nx.req.int)}`);
            html+=row("Endurance",   pill(end,nx.req.end)+` / ${rq(nx.req.end)}`);
        } else {
            html+=sec(`${cur.name} — Top Rank`);
            html+=`<div class="jt-perk">${job.topRankPerk}</div>`;
        }

        if (sim.length>1) {
            html+=sec("Estimated timeline");
            html+=`<div class="jt-step-detail">The projection uses one work payout per day. ${promotionTiming(onePromotionPerPayout)}</div>`;
            sim.forEach((r,i)=>{
                if(!i)return;
                html+=row(`→ ${r.rankName}`,r.dayReached===0?"✓ Now":`Day ${r.dayReached} (${dateIn(r.dayReached)})`,r.rankIdx===total-1?"g":"");
            });
        }

        html+=sec("What To Do");
        html+=buildRecs(jobKey,ri,jp,man,int_,end,sim).join('');
        el.results.innerHTML=html;
        // Keep the green summary line in sync with what was just calculated,
        // so it never shows stale page-load values.
        try { refreshSummaryText(jobKey, ri, jp, man, int_, end); } catch(_){}
      } catch (err) {
        el.results.innerHTML='<div class="jt-status err" style="display:block">Couldn\'t calculate — please re-check the stat/JP fields are numbers, then try again.</div>';
        console.error('[Job Planner] calculate() failed:', err);
      }
    }

    // ─────────────────────────────────────────────────────────────────────────
    // WHAT TO DO — action cards
    // ─────────────────────────────────────────────────────────────────────────
    function buildRecs(jobKey,ri,jp,man,int_,end,sim) {
        const job=JOBS[jobKey], ranks=job.ranks, cur=ranks[ri], total=ranks.length;
        const cards=[];

        if (ri===total-1) {
            cards.push(actionCard('good','✓ Done',
                job.topRankPerk,
                jobKey==='medical'?'Revive passive is permanent — you can leave now if you want.'
                :jobKey==='law'?'Crime exp passive is permanent — consider switching for better stat gains.'
                :''));
            return cards;
        }

        const nx=ranks[ri+1];
        const simNext = sim.find(r => r.rankIdx === ri + 1);
        const promotionDay = simNext ? simNext.dayReached : null;
        const gaps={man:Math.max(0,nx.req.man-man),int:Math.max(0,nx.req.int-int_),end:Math.max(0,nx.req.end-end)};
        const hasStatGap = gaps.man > 0 || gaps.int > 0 || gaps.end > 0;
        const jpLeft=Math.max(0,(cur.jpNeeded??0)-jp);

        if (promotionDay === 0) {
            cards.push(actionCard('now',hasStatGap ? '⚡ Boost and Promote Today' : '⚡ Promote Now',
                hasStatGap ? `Use Education boosts before promoting to ${nx.name}` : `All requirements met for ${nx.name}`,
                hasStatGap ? 'Keep the points needed for the promotion.' : '',
                '→ Make the changes yourself on the Jobs page'));
        } else if (promotionDay !== null) {
            const lines = [];
            if (gaps.man > 0) lines.push(`MAN: need ${fmt(gaps.man)} more (+${cur.gain.man}/day${jobKey==='education'?' + JP boosts':''})`);
            if (gaps.int > 0) lines.push(`INT: need ${fmt(gaps.int)} more (+${cur.gain.int}/day${jobKey==='education'?' + JP boosts':''})`);
            if (gaps.end > 0) lines.push(`END: need ${fmt(gaps.end)} more (+${cur.gain.end}/day${jobKey==='education'?' + JP boosts':''})`);
            if (jpLeft > 0) lines.push(`JP: need ${fmt(jpLeft)} more at ${cur.jpPerDay}/day`);
            const badge = (hasStatGap && jpLeft <= 0) ? '⏳ Waiting on Stats'
                        : (!hasStatGap && jpLeft > 0)  ? '⏳ Waiting on JP'
                        : '⏳ Waiting on Stats + JP';
            cards.push(actionCard('now', badge,
                `Promote to ${nx.name} on ~${dateIn(promotionDay)}`,
                lines.join('<br>'),
                `in ${promotionDay}d · ${dateIn(promotionDay)}`));
        } else {
            cards.push(actionCard('info','⏳ Long Wait',
                `${nx.name} is far away`,
                'Stat and JP requirements are very high for your current gains.', ''));
        }

        let secondaryDone = false;
        if (jobKey==='education' && !secondaryDone) {
            const boostable=JOBS.education.benefits.filter(b=>ri>=b.unlockedAtRank);
            if (boostable.length) {
                const statLabel={man:'MAN',int:'INT',end:'END'};
                const surplusNow=Math.max(0,jp-(cur.jpNeeded??0));
                const boostsNow=Math.floor(surplusNow/10);
                const needBoost=boostable
                    .map(b=>b.statKey).filter((s,i,a)=>a.indexOf(s)===i)
                    .map(sk=>{
                        const gap=sk==='man'?gaps.man:sk==='int'?gaps.int:gaps.end;
                        if (!gap) return null;
                        return {gap,label:statLabel[sk]};
                    }).filter(Boolean);

                const accrualDays = (gap, daily) => gap <= 0 ? 0 : daily > 0 ? Math.ceil(gap/daily) : Infinity;
                const noBoostDay = Math.max(accrualDays(jpLeft, cur.jpPerDay),
                    ...Object.keys(gaps).map(stat => accrualDays(gaps[stat], cur.gain[stat])));
                // Don't tell players to spend points if daily gains already get
                // them to the next promotion at or before the modeled date.
                const boostAccelerates = promotionDay !== null && promotionDay < noBoostDay;

                if (boostAccelerates && boostsNow>0 && needBoost.length>0) {
                    cards.push(actionCard('soon','📈 Education Boosts Available',
                        `Up to ${boostsNow} boost${boostsNow!==1?'s':''} available after reserving promotion points`,
                        needBoost.map(x=>`${x.label}: ${fmt(x.gap)} current gap to the next rank`).join('<br>'),
                        'The estimated timeline uses boosts to reach this promotion sooner.'));
                    secondaryDone=true;
                } else if (boostsNow>0 && needBoost.length===0) {
                    const nextNextRank=ranks[Math.min(ri+2,total-1)];
                    let bestStat=null,bestScore=-1;
                    for (const b of boostable) {
                        const sk=b.statKey;
                        const have=sk==='man'?man:sk==='int'?int_:end;
                        const need=sk==='man'?nextNextRank.req.man:sk==='int'?nextNextRank.req.int:nextNextRank.req.end;
                        const gain=sk==='man'?cur.gain.man:sk==='int'?cur.gain.int:cur.gain.end;
                        const score=gain>0?Math.max(0,need-have)/gain:0;
                        if(score>bestScore){bestScore=score;bestStat=sk;}
                    }
                    if (bestStat && bestScore>0) {
                        cards.push(actionCard('info','📈 JP Boosts',
                            `${boostsNow} boost${boostsNow!==1?'s':''} available · spend on ${statLabel[bestStat]}`,
                            `Passive gains + boosts already cover ${nx.name} stats — put surplus into ${statLabel[bestStat]} for ${nextNextRank.name}`,
                            '→ Education → Job Specials'));
                        secondaryDone=true;
                    }
                } else if (boostAccelerates && needBoost.length>0) {
                    const daysToFirstBoost=Math.ceil(Math.max(0,(cur.jpNeeded??0)+10-jp)/cur.jpPerDay);
                    cards.push(actionCard('info','📈 Education Boosts May Help',
                        `The model uses boosts to reach this promotion sooner`,
                        needBoost.map(x=>`${x.label}: ${fmt(x.gap)} current gap to the next rank`).join('<br>'),
                        `First boost available in ~${daysToFirstBoost}d after reserving promotion points`));
                    secondaryDone=true;
                }
            }
        }

        if (!secondaryDone && ri<total-1) {
            const topR=sim.find(r=>r.rankIdx===total-1);
            if (topR?.dayReached>0) {
                cards.push(actionCard('info','🏁 Top Rank',
                    `${ranks[total-1].name} on ${dateIn(topR.dayReached)}`,
                    job.topRankPerk,
                    `in ~${topR.dayReached} days`));
            }
        }

        return cards;
    }

    // ─────────────────────────────────────────────────────────────────────────
    // CALCULATE PLAN — Switch Job Planner
    //
    // Once in a non-Education job (or when choosing never to buy boosts),
    // promote as soon as possible: all rank gains and point payouts are nondecreasing.
    function noBoostRouteDay(ranks, first, points, stats, goal, onePromotionPerPayout) {
        let day = 0;
        const state = {...stats};
        const keys = ['man','int','end'];
        const ticksNeeded = (have, need, gain) => have >= need ? 0 : gain > 0 ? Math.ceil((need-have)/gain) : Infinity;
        for (let rank = first; rank < goal; rank++) {
            const cur = ranks[rank], req = ranks[rank + 1].req;
            const wait = Math.max(onePromotionPerPayout && rank !== first ? 1 : 0,
                ticksNeeded(points, cur.jpNeeded, cur.jpPerDay),
                ...keys.map(key => ticksNeeded(state[key], req[key], cur.gain[key])));
            if (!Number.isFinite(wait)) return null;
            day += wait;
            points = Math.min(Number.MAX_SAFE_INTEGER, points + wait * cur.jpPerDay) - cur.jpNeeded;
            keys.forEach(key => { state[key] = Math.min(Number.MAX_SAFE_INTEGER, state[key] + wait * cur.gain[key]); });
        }
        return day;
    }

    const promotionTiming = limited => limited ? 'At most one promotion per career per day.'
        : 'This assumes you can promote again on the same day if you already have the stats and points.';

    function routeResult(result, targetKey, goal, baselineDay, onePromotionPerPayout) {
        const target = JOBS[targetKey];
        const goalName = target.ranks[goal].name;
        const isSwitch = targetKey !== 'education';
        const scope = 'Day 0 is now; each later day adds one work payout. ' + promotionTiming(onePromotionPerPayout) + ' Assumes no missed payouts or outside stat gains' +
            (isSwitch ? ', and at most one switch out of Education, with no return.' : ', while staying in Education.') + ' Make the listed changes yourself in Torn.';
        let html = sec(result.exact ? 'Fastest route under these assumptions' : 'Route estimate; fastest not verified') +
            `<div class="jt-step-detail">${scope}</div>`;

        if (!result.exact) {
            const why = result.reason === 'work-limit'
                ? 'The search reached its device-work limit.'
                : 'The search reached its forecast limit.';
            const available = result.day === null
                ? 'No route was found within that limit.'
                : 'This is a route the model found, not a guarantee that none is faster.';
            html += actionCard('info', '', 'Search stopped early', why + ' ' + available);
        }
        if (result.day === null) return html;
        if (!result.actions.length) return html + actionCard('good', '', 'Already at ' + goalName, goal === target.ranks.length - 1 ? target.topRankPerk : '');

        const dayLabel = day => day === 0 ? 'Now' : 'Day ' + day;
        const units = (n, singular) => n + ' ' + singular + (n === 1 ? '' : 's');
        const first = result.actions[0];
        const firstStep = first.day === 0 ? 'Start now with the first step below.'
            : 'Wait for ' + units(first.day, 'work payout') + '. Save your job points until the first step below.';
        const expense = result.spent ? fmt(result.spent) + ' Education points on boosts; promotion points are separate.'
            : 'No Education points spent on stat boosts.';
        const baselineName = isSwitch ? 'Switch now without boosts' : 'Stay without using boosts';
        const baseline = baselineDay === null
            ? (isSwitch ? 'You do not yet qualify for an immediate switch at the selected starting rank.' : '')
            : baselineName + ': ' + dayLabel(baselineDay) + (baselineDay > result.day
                ? ' (' + units(baselineDay - result.day, 'day') + ' later)' : '') + '.';
        html += actionCard('good', dayLabel(result.day), goalName, firstStep + '<br>' + expense +
            (baseline ? '<br>' + baseline : ''));
        html += sec('Step by step');
        let previousDay = first.day;
        result.actions.forEach(({day,type,job,rank,boosts}, index) => {
            const career = JOBS[job];
            const wait = day - previousDay;
            const detail = [];
            if (wait > 0) detail.push('Wait for ' + units(wait, 'more work payout') + ' before this step.');
            const boostTips = [['man','MAN'], ['int','INT'], ['end','END']]
                .filter(([key]) => (boosts?.[key] ?? 0) > 0)
                .map(([key,label]) => units(boosts[key], label + ' boost') + ' (+' + fmt(boosts[key] * 100) + ' ' + label + ')');
            if (boostTips.length) detail.push('First, in Education, use ' + boostTips.join(', ') + '.');
            if (type === 'promote') detail.push('Keep ' + fmt(career.ranks[rank - 1].jpNeeded) + ' ' + career.label + ' points for this promotion.');
            else detail.push('Apply at your selected starting rank. Education points do not transfer.');
            const title = type === 'switch'
                ? 'Switch to ' + career.label + ' as ' + career.ranks[rank].name
                : 'Promote to ' + career.ranks[rank].name;
            html += stepEl(index + 1, dayLabel(day) + ': ' + title, detail.join(' '));
            previousDay = day;
        });
        if (goal === target.ranks.length - 1) html += actionCard('info', '', 'Top-rank perk', target.topRankPerk);
        return html;
    }

    function calculatePlan() {
        if (el.job.value !== 'education') return;
        const generation = ++planGeneration;
        const targetJob = el.planJob.value;
        if (!Object.hasOwn(JOBS, targetJob) || targetJob === 'education') {
            el.planOut.textContent = 'Choose a target job outside Education.';
            return;
        }

        const educationRank = iV(el.rank), educationJP = iV(el.jp);
        const stats = {man:iV(el.man), int:iV(el.int), end:iV(el.end)};
        if (educationRank === null || educationJP === null || Object.values(stats).some(n => n === null)
            || !Object.hasOwn(JOBS.education.ranks, educationRank)) {
            el.planOut.textContent = 'Select a current Education rank and enter nonnegative whole numbers for points and all working stats.';
            return;
        }
        const targetRank = iV(el.planRank), targetJP = iV(el.planJP), goalRank = iV(el.planGoal);
        if (targetRank === null || targetJP === null || goalRank === null || goalRank < targetRank
            || !Object.hasOwn(JOBS[targetJob].ranks, targetRank) || !Object.hasOwn(JOBS[targetJob].ranks, goalRank)) {
            el.planOut.textContent = 'Choose a starting rank and a goal at or above it, and enter nonnegative whole target job points.';
            return;
        }
        const onePromotionPerPayout = el.onePromo.checked;
        const ranks = JOBS[targetJob].ranks;
        const qualifiesNow = met(ranks[targetRank].req, stats.man, stats.int, stats.end);
        const baselineDay = qualifiesNow ? noBoostRouteDay(ranks, targetRank, targetJP, stats, goalRank, onePromotionPerPayout) : null;
        const work = searchJobRoute(JOBS, {educationRank,educationJP,stats,targetJob,targetRank,targetJP,goalRank,onePromotionPerPayout});
        el.planOut.textContent = 'Checking switch dates and Education boost combinations…';

        // Yield to the UI between chunks. Input changes invalidate this run:
        // a later result never replaces an edited or newly calculated plan.
        const run = () => {
            if (generation !== planGeneration) return;
            try {
                const started = performance.now();
                for (let i = 0; i < 12; i++) {
                    const step = work.next();
                    if (step.done) {
                        el.planOut.innerHTML = routeResult(step.value, targetJob, goalRank, baselineDay, onePromotionPerPayout);
                        return;
                    }
                    if (performance.now() - started >= 20) break;
                }
                setTimeout(run, 0);
            } catch (err) {
                el.planOut.textContent = 'Could not calculate this route. Recheck the rank, points and working stats.';
                console.error('[Job Planner] switch route failed:', err);
            }
        };
        setTimeout(run, 16);
    }


    function tryInit() {
        if(document.querySelector('.jrank')&&document.querySelector('.jmanLabor')){
            try { autofill(); calculate(); } catch(err){ console.error('[Job Planner] auto-init failed (non-fatal):', err); }
            updatePlanner(); return true;
        }
        return false;
    }


    if(!tryInit()){
        const obs=new MutationObserver(()=>{if(tryInit())obs.disconnect();});
        obs.observe(document.body,{childList:true,subtree:true});
        setTimeout(()=>obs.disconnect(),10000);
    }

    // =========================================================================
    // INTERVIEW ANSWER HELPER
    // =========================================================================
    // Public starter-career prompts have varied slightly between reports.
    // Match full normalized choice text, never a substring or a guessed answer.
    const INTERVIEW_QA = {
        army: [
            { q: "soldier.*brain bucket.*(?:refer|mean)|^what is a brain bucket$", a: "A helmet" },
            { q: "when did world war (?:2|ii) start", a: "1939" },
            { q: "this is my rifle.*this is my gun", a: "Fighting, Fun" },
            { q: "\\bjar\\s?head\\b", a: "United States Marine", aliases: ["US Marine","U.S. Marine"] },
            { q: "usmc.*stand for", a: "United States Marine Corps", aliases: ["US Marine Corps","U.S. Marine Corps"] },
            { q: "higher rank in the army|highest (?:rank|ranking) in the (?:us )?army", a: "General" },
            { q: "acronym.*rpg|rpg.*stand", a: "Rocket propelled grenade" },
            { q: "not a rank in the us army", a: "Admiral" },
            { q: "(?:america|the united states|the u s(?: a)?|the usa|us|usa) (?:has |have )?never been at war with", a: "France" },
        ],
        grocer: [
            { q: "(?:does|do) not grow on (?:a )?tree", a: "Strawberries" },
            { q: "not a stone fruit", a: "Pear" },
            { q: "cannot find what they(?:'re| are) looking", a: "Leave their name and number", aliases: ["Tell them to leave their name and number, and we'll order it in for them.","Tell them to leave their name and number, and we’ll order it in for them."] },
            { q: "cannot be rhymed", a: "Orange" },
            { q: "when is the customer right", a: "The customer is always right" },
            { q: "stolen some produce", a: "Call the police", aliases: ["Call the police immediately."] },
            { q: "hands you the money", a: "Place money in the till and give change", aliases: ["Place the money in the till, and give the customer their change."] },
            { q: "produce is starting to go\\b.*\\brotten", a: "Immediately dispose of the rotting produce", aliases: ["Dispose of the rotting produce"] },
            { q: "mistaken as a vegetable", a: "Tomato" },
        ],
        casino: [
            { q: "common currency used in casinos", a: "Chips" },
            { q: "overhead camera", a: "Eye in the Sky" },
            { q: "type of poker game", a: "Texas Hold'em" },
            { q: "blackjack.*lowest number.*does not hit", a: "17" },
            { q: "poker.*better hand", a: "Royal Flush" },
            { q: "would not beat a pair of fives", a: "A Pair of twos", aliases: ["Pair of twos"] },
            { q: "not usually found in a casino", a: "A clock", aliases: ["Clock"] },
            { q: "(?:bookies|odds).*bigger payout", a: "50 / 1", aliases: ["50:1","50 to 1"] },
            { q: "customer.*cash out.*(?:mean|do)", a: "Exchange their credit back to cash", aliases: ["Exchange their credit back to cash and leave"] },
        ],
        medical: [
            { q: "embedded object.*arm.*artery", a: "Apply a dressing around the object", aliases: ["Apply a dressing around the object and get them to a hospital."] },
            { q: "^how much blood (?:is in|does) (?:an? |the )?(?:average |typical )?(?:adult|human)", a: "5 liters", aliases: ["5 litres"] },
            { q: "^(?:tachycardia refers to what|what (?:is|does) tachycardia(?: mean)?)$", a: "An accelerated heart rate", aliases: ["Accelerated heart rate"] },
            { q: "^(?:what is (?:the |a )?femur|what bone is (?:the |a )?femur)$", a: "Thigh bone", aliases: ["Thighbone"] },
            { q: "clutching (?:their|the) throat.*choking|clutching (?:their|the) throat.*chok(?:e[sd]?|ing)", a: "Perform the Heimlich Maneuver", aliases: ["Perform the abdominal thrust","Perform abdominal thrusts","Perform the Heimlich Manoeuvre","Heimlich maneuver","Abdominal thrust"] },
            { q: "^(?:how many bones does (?:an? |the )?(?:(?:average )?adult(?: human)?|human) have|how many bones (?:are )?in (?:an? |the )?(?:(?:adult )?human )?body)$", a: "206" },
            { q: "dre is an examination", a: "Rectum" },
            { q: "normal core body temperature", a: "37.0 degrees celsius", aliases: ["37 degrees Celsius","37.0°C","37°C","37.0 C","37 C"] },
            { q: "soldier'?s disease", a: "Morphine addiction" },
        ],
        education: [
            { q: "(?:deemed|considered|called).*illiterate.*(?:mean|what)|^what does illiterate mean$|^what does it mean to be illiterate$", a: "They cannot read or write" },
            { q: "fill the gap.*loud noise", a: "There" },
            { q: "bullying another pupil", a: "Put bully in detention and send letter home", aliases: ["Put the bully in detention and send a letter home."] },
            { q: "\\ban adverb is what\\b|\\bwhat is an adverb\\b", a: "A word describing an action", aliases: ["A word describing an action such as 'beautifully'."] },
            { q: "^(?:if )?(?:x plus 15 equals 27|15 plus x equals 27|27 equals 15 plus x|27 equals x plus 15)(?: what is x)?$", a: "12" },
            { q: "quoth the raven", a: "Never more", aliases: ["Nevermore"] },
            { q: "^(?:choose|select|which is) the correct spelling$", a: "Miscellaneous" },
            { q: "fallen over.*cut her knee", a: "Send her to the school nurse" },
            { q: "sat.*college admissions", a: "Scholastic Aptitude Test" },
        ],
        law: [
            { q: "^(?:in court )?what is the purpose of (?:the |a )?jury$", a: "To give a true verdict based on evidence", aliases: ["To give a true verdict based on evidence presented","To give a true verdict based on the evidence","To give a true verdict based on the evidence presented"] },
            { q: "\\bhighest court\\b.*\\b(?:u s|us|usa|united states)\\b|\\b(?:u s|us|usa|united states)\\b.*\\bhighest court\\b", a: "Supreme Court", aliases: ["The Supreme Court","U.S. Supreme Court","United States Supreme Court"] },
            { q: "intentionally cause damage to property", a: "Vandalism" },
            { q: "how do you start a civil action", a: "File a complaint with the court", aliases: ["File a complaint with the court."] },
            { q: "^(?:what is (?:a |an )?'?plea bargain'?|what does (?:a |an )?'?plea bargain'? mean)$", a: "Incentive for defendant to plead guilty", aliases: ["An incentive for a defendant to plead guilty"] },
            { q: "hiding from the law", a: "Fugitive from Justice", aliases: ["A fugitive from justice"] },
            { q: "civil wrong (?:against you )?(?:is |would be )?(?:called|known)|^what (?:is|do you call) a civil wrong$", a: "Tort" },
            { q: "usual basis for filing a civil lawsuit", a: "Negligence, intentional acts or breach of contract" },
            { q: "\\bonly crime that (?:doesn'?t|does not) (?:increase|occur) during (?:a |the )?full moon\\b", a: "Murder" },
        ],
    };

    document.head.insertAdjacentHTML('beforeend', `<style>
[data-jtp-interview-match] > .speech-wrap {
    outline: 2px solid #72d58a !important;
    outline-offset: 2px;
    border-radius: 4px;
}
#ih-panel {
    display: block; flex: 0 1 100%; align-self: flex-start;
    width: 100%; max-width: 420px; margin: 8px 0 10px;
    background: #141414; border: 1px solid #2a5a2a; border-radius: 7px;
    box-shadow: 0 4px 18px #0009;
    box-sizing: border-box;
    font-family: Arial, sans-serif; font-size: 13px; color: #eee;
}
#ih-panel-hdr {
    display: flex; align-items: center; justify-content: space-between;
    min-height: 42px; width: 100%; padding: 8px 12px;
    background: #1b241b; border: 0; border-bottom: 1px solid #2a5a2a;
    border-radius: 7px 7px 0 0;
    cursor: pointer; user-select: none;
}
#ih-panel-title { font-size: 14px; font-weight: bold; color: #a1e8a9; }
#ih-panel-tog { font-size: 14px; color: #a1e8a9; }
#ih-panel.ih-collapsed #ih-panel-tog { transform: rotate(180deg); }
#ih-panel-body { padding: 8px 12px; max-height: 35vh; overflow: auto; }
#ih-panel.ih-collapsed #ih-panel-body { display: none; }
.ih-qa-q { font-size: 12px; color: #c6c8ce; line-height: 1.4; margin-bottom: 6px; overflow-wrap: anywhere; }
.ih-qa-a { font-size: 13px; font-weight: bold; color: #a1e8a9; line-height: 1.45; overflow-wrap: anywhere; }
.ih-qa-a.ih-unknown { color: #f1ce82; }
.ih-empty { margin-top: 4px; font-size: 12px; color: #c6c8ce; }
.ih-copy { min-height: 40px; padding: 4px 8px; margin-top: 6px; border: 1px solid #666; border-radius: 4px; color: #eee; background: #242424; cursor: pointer; }
.ih-copy-text { box-sizing: border-box; width: 100%; resize: vertical; margin-top: 6px; color: #eee; background: #242424; font-size: 16px; }
#ih-panel button:focus-visible { outline: 2px solid #a1e8a9; outline-offset: -3px; }
</style>`);

    const ihNorm = value => String(value ?? '')
        .toLowerCase()
        .replace(/[\u2018\u2019\u201b\u02bc]/g, "'")
        .replace(/([0-9x])\s*([+=−–-])\s*(?=[0-9x]\b|[0-9]{2,}\b)/g, (_, atom, symbol) =>
            atom + (symbol === '+' ? ' plus ' : symbol === '=' ? ' equals ' : ' minus '))
        .replace(/[^a-z0-9 ']/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();

    function ihAnswerKey(value) {
        const normalized = String(value ?? '')
            .replace(/^\s*(\d+)\s*(?:[:/⁄]|\bto\b)\s*(\d+)\s*[.!]?\s*$/i, '$1 ratio $2')
            .replace(/(\d)\.(?=\d)/g, '$1 decimal ')
            .replace(/(^|\s)([-−+])\s*(?=\d)/g, (_, before, sign) => before + (sign === '+' ? 'plus ' : 'minus '));
        return ihNorm(normalized).replace(/'/g, '');
    }
    const ihQuestions = Object.fromEntries(Object.entries(INTERVIEW_QA).map(([job, entries]) => [
        job, entries.map(entry => ({
            ...entry,
            pattern: new RegExp(entry.q, 'i'),
            answers: new Set([entry.a, ...(entry.aliases || [])].map(ihAnswerKey)),
        })),
    ]));

    function ihMatchEntry(jobKey, normQ) {
        const matches = (ihQuestions[jobKey] || []).filter(entry => entry.pattern.test(normQ));
        return matches.length === 1 ? matches[0] : null;
    }

    function ihFindOpt(options, entry) {
        const matches = options.filter(option => entry.answers.has(ihAnswerKey(option.text)));
        return matches.length === 1 ? matches[0] : null;
    }

    function ihRoute() {
        const url = new URL(location.href);
        if (url.pathname !== '/joblist.php') return null;
        const fragment = new URLSearchParams(url.hash.replace(/^[#!/?]+/, ''));
        const params = fragment.has('p') ? fragment : url.searchParams;
        if (params.getAll('p').length !== 1 || params.get('p') !== 'interview') return null;
        const jobParams = fragment.has('job') ? fragment : url.searchParams;
        if (jobParams.getAll('job').length > 1) return null;
        const rawJob = (jobParams.get('job') || '').toLowerCase();
        const jobKey = rawJob === 'grocery' ? 'grocer' : rawJob;
        return Object.hasOwn(ihQuestions, jobKey) ? jobKey : '';
    }

    const ihDialogSelector = '.interviewer-wrap.dialog';
    const ihAnswerSelector = '.interviewer-wrap.answer';
    const ihMark = 'data-jtp-interview-match';
    let ihPanel = null;
    let ihMarked = null;
    let ihPanelKey = '';

    function ihVisible(el) {
        if (!el || el.closest('[hidden], [aria-hidden="true"], [inert]')) return false;
        if (getComputedStyle(el).visibility !== 'visible') return false;
        return el.getClientRects().length > 0;
    }

    function ihMarkAnswer(row) {
        if (ihMarked && ihMarked !== row) ihMarked.removeAttribute(ihMark);
        if (row && !row.hasAttribute(ihMark)) row.setAttribute(ihMark, '');
        ihMarked = row;
    }

    function ihEnsurePanel() {
        if (ihPanel && ihPanel.isConnected) return;
        ihPanelKey = '';
        ihPanel = document.createElement('aside');
        ihPanel.id = 'ih-panel';
        ihPanel.setAttribute('aria-label', 'Interview Helper');
        ihPanel.innerHTML = '<button type="button" id="ih-panel-hdr" aria-controls="ih-panel-body"><span id="ih-panel-title">Interview Helper</span><span id="ih-panel-tog" aria-hidden="true">▾</span></button><div id="ih-panel-body"></div>';
        const toggle = ihPanel.querySelector('#ih-panel-hdr');
        const applyCollapsed = collapsed => {
            ihPanel.classList.toggle('ih-collapsed', collapsed);
            toggle.setAttribute('aria-expanded', String(!collapsed));
        };
        applyCollapsed(_load('ih_collapsed', 'no') === 'yes');
        toggle.addEventListener('click', () => {
            const collapsed = !ihPanel.classList.contains('ih-collapsed');
            applyCollapsed(collapsed);
            _save('ih_collapsed', collapsed ? 'yes' : 'no');
        });
        document.body.appendChild(ihPanel);
    }

    // Keep advice in document flow so the panel never covers native answer controls.
    function ihPlacePanel(dialog) {
        if (dialog?.parentElement) {
            if (dialog.previousElementSibling !== ihPanel) dialog.parentElement.insertBefore(ihPanel, dialog);
        } else {
            const fallback = document.querySelector('.content-wrapper') || document.body;
            if (ihPanel.parentElement !== fallback) fallback.appendChild(ihPanel);
        }
    }

    const ihUiText = (tag, className, value) => {
        const element = document.createElement(tag);
        element.className = className;
        element.textContent = value;
        return element;
    };

    function ihSetPanel(question, status, extra = {}) {
        if (!ihPanel) return;
        const body = ihPanel.querySelector('#ih-panel-body');
        const key = JSON.stringify([question, status, extra]);
        if (key === ihPanelKey) return;
        ihPanelKey = key;
        body.replaceChildren();
        if (question) body.appendChild(ihUiText('div', 'ih-qa-q', question));
        const description = ihUiText('div', extra.match ? 'ih-qa-a' : 'ih-qa-a ih-unknown', status);
        description.setAttribute('role', 'status');
        body.appendChild(description);
        if (extra.match) {
            body.appendChild(ihUiText('div', 'ih-empty', 'Review the suggestion and tap your answer. Nothing is selected for you.'));
        }
        if (extra.copy) {
            const copy = ihUiText('button', 'ih-copy', 'Copy question and choices');
            copy.type = 'button';
            body.appendChild(copy);
            copy.addEventListener('click', async () => {
                if (!copy.isConnected) return;
                try {
                    // Torn PDA's GM shim discards the clipboard write promise.
                    const isPda = typeof GM_info !== 'undefined' && /^GMforPDA version\b/.test(GM_info?.scriptHandler || '');
                    if (!isPda && typeof GM_setClipboard === 'function') await GM_setClipboard(extra.copy, 'text');
                    else if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(extra.copy);
                    else throw new Error('Clipboard is unavailable');
                    if (copy.isConnected) copy.textContent = 'Copied';
                } catch (_) {
                    if (!copy.isConnected) return;
                    const field = document.createElement('textarea');
                    field.className = 'ih-copy-text';
                    field.readOnly = true;
                    field.setAttribute('aria-label', 'Question and choices to copy manually');
                    field.value = extra.copy;
                    copy.replaceWith(field);
                    field.focus();
                    field.select();
                }
            });
        }
    }

    function ihProcess() {
        const jobKey = ihRoute();
        if (jobKey === null) {
            ihMarkAnswer(null);
            if (ihPanel) ihPanel.remove();
            ihPanel = null;
            return;
        }
        ihEnsurePanel();
        if (!jobKey) {
            ihPlacePanel(null);
            ihMarkAnswer(null);
            ihSetPanel('', 'This interview is not supported.');
            return;
        }

        const dialogs = Array.from(document.querySelectorAll(ihDialogSelector)).filter(ihVisible);
        const dialog = dialogs[dialogs.length - 1];
        ihPlacePanel(dialog);
        const speech = dialog?.querySelector('.speech-wrap');
        if (!ihVisible(speech)) {
            ihMarkAnswer(null);
            ihSetPanel('', 'Waiting for a question.');
            return;
        }
        const speechCopy = speech.cloneNode(true);
        speechCopy.querySelectorAll('.author, [hidden], [aria-hidden="true"]').forEach(el => el.remove());
        const question = (speechCopy.textContent || '').replace(/^\s*:\s*/, '').replace(/\s+/g, ' ').trim();
        if (!question) {
            ihMarkAnswer(null);
            ihSetPanel('', 'Waiting for a question.');
            return;
        }

        const rows = Array.from(document.querySelectorAll(ihAnswerSelector)).filter(row =>
            (dialog.compareDocumentPosition(row) & Node.DOCUMENT_POSITION_FOLLOWING) && ihVisible(row)
        );
        const options = rows.map(row => {
            const choices = Array.from(row.querySelectorAll('a, button, [role="button"], [role="link"]'))
                .filter(choice => ihVisible(choice) && !choice.closest('[disabled], [aria-disabled="true"]'));
            const text = choices[0]?.innerText?.trim();
            return choices.length === 1 && text ? { row, text } : null;
        });
        if (options.length < 3 || options.some(option => option === null)) {
            ihMarkAnswer(null);
            ihSetPanel(question, 'Waiting for all answer choices.');
            return;
        }

        const entry = ihMatchEntry(jobKey, ihNorm(question));
        const match = entry && ihFindOpt(options, entry);
        ihMarkAnswer(match ? match.row : null);
        if (match) {
            ihSetPanel(question, 'Suggested answer: ' + match.text, { match: true });
            return;
        }
        const copy = [JOBS[jobKey].label + ' interview', question, ...options.map((option, i) => (i + 1) + '. ' + option.text)].join('\n');
        ihSetPanel(question, entry ? 'No unique choice matches the known answer.' : 'Question not in the verified question bank.', { copy });
    }

    (function ihInit() {
        if (location.pathname !== '/joblist.php') return;
        ihProcess();
        let frame = null;
        const refresh = () => {
            if (frame !== null) return;
            frame = requestAnimationFrame(() => { frame = null; ihProcess(); });
        };
        const observer = new MutationObserver(mutations => {
            if (mutations.some(mutation => !ihPanel || !ihPanel.contains(mutation.target))) refresh();
        });
        observer.observe(document.body, {
            childList: true, subtree: true, characterData: true, attributes: true,
            attributeFilter: ['class', 'style', 'hidden', 'aria-hidden', 'inert', 'disabled', 'aria-disabled'],
        });
        window.addEventListener('hashchange', refresh);
        window.addEventListener('popstate', refresh);
        window.addEventListener('resize', refresh);
        if (window.navigation?.addEventListener) {
            window.navigation.addEventListener('currententrychange', refresh);
        } else {
            // Older WebViews do not expose Navigation API events for page pushState.
            // Observe URL changes only; never wrap or replace the site's History API.
            let previousUrl = location.href;
            const checkUrl = () => {
                if (document.hidden || location.href === previousUrl) return;
                previousUrl = location.href;
                refresh();
            };
            let routeTimer = setInterval(checkUrl, 300);
            document.addEventListener('visibilitychange', checkUrl);
            window.addEventListener('pagehide', () => { clearInterval(routeTimer); routeTimer = null; });
            window.addEventListener('pageshow', () => {
                if (routeTimer === null) routeTimer = setInterval(checkUrl, 300);
                checkUrl();
            });
        }
    })();

})();
