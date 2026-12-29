/* Frostbite war charts · Torn API v2. No storage, third-party calls or key in URLs. */
(function () {
  'use strict';

  const origin = 'https://api.torn.com/v2/faction/';
  const results = new Set(['Attacked', 'Hospitalized', 'Mugged']);
  const seconds = () => Math.floor(Date.now() / 1000);
  const number = value => Number.isFinite(Number(value)) ? Number(value) : 0;
  const idOf = value => Number.isSafeInteger(+value) && +value > 0 ? +value : 0;
  const label = (value, fallback) => typeof value === 'string' && value.trim() || fallback;

  function warInfo(raw) {
    const id = idOf(raw?.id ?? raw?.war_id);
    const start = idOf(raw?.start);
    const end = idOf(raw?.end);
    if (!id || !start || (raw.end && +raw.end !== 0 && end < start)) {
      throw new Error('Missing or invalid ranked war ID or dates.');
    }
    return { ...raw, id, start, end };
  }

  function sides(war) {
    if (!Array.isArray(war.factions) || war.factions.length !== 2 ||
        war.factions.some(f => !idOf(f?.id)) || +war.factions[0].id === +war.factions[1].id) {
      throw new Error('The war needs two distinct factions.');
    }
    return war.factions;
  }

  function validReport(report) {
    const war = warInfo(report);
    for (const f of sides(war)) {
      if (!Array.isArray(f.members) || f.members.some(m => !idOf(m?.id) ||
          !Number.isInteger(+m.attacks) || +m.attacks < 0 || !Number.isFinite(+m.score))) {
        throw new Error('Torn returned an incomplete member report.');
      }
    }
    return war;
  }

  function attackRows(data) {
    const rows = Array.isArray(data) ? data : data?.attacks;
    if (!Array.isArray(rows) || rows.some(a => !idOf(a?.id) || !idOf(a.ended) ||
        typeof a.is_ranked_war !== 'boolean' || !idOf(a.defender?.id) || !a.result)) {
      throw new Error('Expected detailed faction attacks, including ranked war flags.');
    }
    return rows;
  }

  function normalize({ report, attacks, factionId, war }) {
    const official = report != null;
    const detail = attacks != null;
    const match = official ? validReport(report.rankedwarreport ?? report) : warInfo(war);
    if (war && idOf(war.id ?? war.war_id) !== match.id) throw new Error('War IDs do not match.');
    const teams = sides(match);
    const home = teams.find(f => +f.id === +factionId);
    if (!home) throw new Error('The chosen faction did not participate in this war.');
    const away = teams.find(f => f !== home);
    const faction = f => ({ id: +f.id, name: label(f.name, 'Faction ' + f.id), score: number(f.score) });

    const members = new Map();
    for (const m of home.members || []) {
      members.set(+m.id, {
        id: +m.id, name: label(m.name, 'Player ' + m.id),
        hits: official ? +m.attacks : 0, score: official ? +m.score : 0
      });
    }
    const seen = new Set();
    const events = [];
    const cutoff = match.end || seconds();
    for (const row of detail ? attackRows(attacks) : []) {
      const { attacker, defender, result } = row;
      const id = +row.id;
      const time = +row.ended;
      if (!row.is_ranked_war || time < match.start || time > cutoff || seen.has(id)) continue;
      const from = idOf(attacker?.faction?.id);
      const to = idOf(defender.faction?.id);
      const out = from === +home.id && to === +away.id;
      // A stealthed inbound attacker can be null. The ranked flag and home
      // defender identify that event without inventing an attacker identity.
      if (!out && !(to === +home.id && (from === +away.id || attacker === null))) continue;
      const player = out ? attacker : defender;
      const other = out ? defender : attacker;
      const playerId = idOf(player?.id);
      if (!playerId) continue;
      seen.add(id);
      const name = label(player.name, members.get(playerId)?.name || 'Player ' + playerId);
      const win = !row.is_interrupted && results.has(result);
      const assist = !row.is_interrupted && result === 'Assist';
      const respect = number(row.respect_gain);
      events.push({
        id, time, playerId, name, result, win, assist, respect,
        direction: out ? 'out' : 'in', opponent: label(other?.name, 'Someone')
      });
      // For a live war this is outgoing respect, not Torn's final official score.
      if (!official) {
        if (!members.has(playerId)) members.set(playerId, { id: playerId, name, hits: 0, score: 0 });
        const member = members.get(playerId);
        if (out && win) {
          member.hits++;
          member.score = Math.round((member.score + respect) * 100) / 100;
        }
      }
    }
    events.sort((a, b) => a.time - b.time || a.id - b.id);
    return {
      id: match.id, start: match.start, end: match.end, faction: faction(home), opponent: faction(away),
      members: [...members.values()], events, official, detail
    };
  }

  function failure(code, status) {
    const err = new Error('Torn could not complete the request. Try again later.');
    if ([1, 2, 10, 13, 18].includes(code) || status === 401) {
      err.invalidKey = true;
      err.message = 'The Torn key is invalid, disabled or paused. Check your API settings.';
    } else if (code === 5 || code === 8 || status === 429) {
      err.message = 'Torn rate limit reached. Wait a minute before trying again.';
    } else if (code === 16 || code === 7 || status === 403) {
      err.message = 'Torn denied access. Detailed hits need a Limited key and faction API access.';
    } else if (code === 6 || status === 404) {
      err.message = 'Torn could not find the requested faction or war.';
    } else if (code) {
      err.message = 'Torn returned API error ' + code + '.';
    }
    return err;
  }

  function api(key, { signal, onProgress } = {}) {
    key = typeof key === 'string' ? key.trim() : '';
    const progress = text => onProgress?.(text);
    function checkAbort() {
      if (signal?.aborted) throw new DOMException('Request cancelled.', 'AbortError');
    }

    async function get(path, query = {}) {
      checkAbort();
      if (!key || /\s/.test(key)) throw failure(1);
      const url = new URL(origin + path);
      url.search = new URLSearchParams({ ...query, comment: 'FrostbiteWars' });
      let response, data;
      try {
        response = await fetch(url.href, {
          signal, headers: { Authorization: 'ApiKey ' + key }, redirect: 'error',
          credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer'
        });
        if (response.ok) data = await response.json();
      } catch (err) {
        checkAbort();
        if (err.name === 'AbortError') throw err;
        throw new Error('Could not read a response from Torn. Check your connection and try again.');
      }
      checkAbort();
      // Torn normally sends API errors as HTTP 200. Never echo remote strings.
      if (!response.ok || !data || data.error) {
        const err = failure(idOf(data?.error?.code), response.status);
        if (err.invalidKey) key = '';
        throw err;
      }
      return data;
    }

    async function list() {
      progress('Finding your faction…');
      const { basic } = await get('basic');
      if (!idOf(basic?.id)) throw new Error('No faction found for this key.');
      progress('Loading ranked wars…');
      const { rankedwars } = await get('rankedwars', { limit: 100, offset: 0 });
      if (!Array.isArray(rankedwars)) throw new Error('Torn returned an invalid war list.');
      const wars = new Map();
      function add(raw) {
        const war = warInfo(raw);
        if (sides(war).some(f => +f.id === +basic.id)) wars.set(war.id, war);
      }
      rankedwars.forEach(add);
      const live = await get('wars');
      if (live.wars?.ranked) add(live.wars.ranked);
      return {
        faction: { id: +basic.id, name: label(basic.name, 'Faction ' + basic.id) },
        wars: [...wars.values()].sort((a, b) => b.start - a.start)
      };
    }

    async function load(input, { details = false } = {}) {
      checkAbort();
      const war = warInfo(input);
      if (war.start > seconds()) throw new Error('This ranked war has not started yet.');
      let report = null;
      if (war.end) {
        progress('Loading official war report…');
        const data = await get(war.id + '/rankedwarreport');
        report = validReport(data.rankedwarreport);
        if (report.id !== war.id) throw new Error('Torn returned a different war report.');
      }
      if (!details) return {
        report, attacks: null, partial: !report,
        warnings: report ? [] : ['Enable detailed hits to see live member activity.']
      };

      const { start, end } = report || war;
      const to = end || seconds();
      let from = start - 1;
      const log = new Map(), warnings = [];
      let pages = 0;
      while (from < to) {
        progress('Loading attack page ' + (pages + 1) + ' · ' + log.size + ' records…');
        try {
          // Timestamp filters use ended, with an exclusive from and inclusive to.
          // Request both sides, overlapping at page boundaries to include ties.
          const payload = await get('attacks', { from, to, sort: 'ASC', limit: 100 });
          const rows = attackRows(payload);
          let last = from;
          for (const row of rows) {
            if (row.ended >= start && row.ended <= to) {
              log.set(+row.id, row);
              last = Math.max(last, +row.ended);
            }
          }
          pages++;
          if (rows.length < 100 && !payload._metadata?.links?.next) break;
          if (!rows.length || last - 1 <= from) {
            warnings.push('Torn stopped advancing through the log. Some hits may be missing.');
            break;
          }
          from = last - 1;
          // Space out pages below Torn's rolling 100 calls per minute limit.
          await new Promise((resolve, reject) => {
            const cancel = () => {
              clearTimeout(timer);
              reject(new DOMException('Request cancelled.', 'AbortError'));
            };
            const timer = setTimeout(() => {
              signal?.removeEventListener('abort', cancel);
              resolve();
            }, 720);
            signal?.addEventListener('abort', cancel, { once: true });
          });
        } catch (err) {
          if (err.name === 'AbortError' || err.invalidKey || (!report && !pages)) throw err;
          warnings.push(err.message);
          break;
        }
      }
      checkAbort();
      return { report, attacks: pages ? [...log.values()] : null, partial: !!warnings.length, warnings };
    }

    return { list, load };
  }

  const data = Object.freeze({ api, normalize });
  if (typeof module !== 'undefined' && module.exports) module.exports = data;
  if (typeof window !== 'undefined') window.WarData = data;
})();
