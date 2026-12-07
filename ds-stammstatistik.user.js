// ==UserScript==
// @name         DS Stammstatistik
// @namespace    malte.ds
// @version      1.2.1
// @description  Statistik-Panel für Die Stämme: Spielerrangliste, Stammesrangliste, Stammesmitglieder, Stammesprofil, Spielerprofil – BGA/BGV/BGU, Eroberungen, Tagesrekorde, Verlauf, Export. Spalten frei wählbar.
// @match        https://*.die-staemme.de/game.php*
// @match        https://*.staemme.ch/game.php*
// @downloadURL  https://raw.githubusercontent.com/Maltox-DS/ds-scripts/main/ds-stammstatistik.user.js
// @updateURL    https://raw.githubusercontent.com/Maltox-DS/ds-scripts/main/ds-stammstatistik.user.js
// @grant        none
// @run-at       document-idle
// ==/UserScript==

(function () {
  'use strict';

  // ===========================================================================
  // Seiten-Erkennung
  // ===========================================================================
  const params = new URLSearchParams(location.search);
  const screen = params.get('screen');
  const mode = params.get('mode');
  const gd = window.game_data || {};
  const HOST = location.host;
  const ALLY_RANK_MODES = ['ally', 'con_ally', 'kill_ally'];
  const pageNo = params.get('from') || params.get('offset') || params.get('page') || '0';

  function detectPage() {
    // Stamm → Mitglieder (inkl. Unterreiter wie Truppen/Verteidigung/Gebäude)
    if (screen === 'ally' && mode && mode.startsWith('members'))
      return { kind: 'list', entity: 'player', key: 'ally:' + String((gd.player && gd.player.ally) || 'own'), title: 'Stammstatistik' };
    // Profil eines (beliebigen) Stamms
    if (screen === 'info_ally')
      return { kind: 'list', entity: 'player', key: 'ally:' + (params.get('id') || '?'), title: 'Stammstatistik' };
    // Ranglisten
    if (screen === 'ranking') {
      const m = mode || 'player';
      const type = params.get('type') || '';
      const isAlly = ALLY_RANK_MODES.includes(m);
      return {
        kind: 'list',
        entity: isAlly ? 'ally' : 'player',
        key: 'rank:' + m + ':' + type + ':' + pageNo,
        title: isAlly ? 'Stammesvergleich' : 'Spielerstatistik',
      };
    }
    // Spielerprofil (ohne id = eigenes Profil)
    if (screen === 'info_player') {
      const id = params.get('id') || (gd.player && gd.player.id);
      if (!id) return null;
      return { kind: 'single', entity: 'player', id: String(id), key: 'player:' + id, title: 'Spielerstatistik' };
    }
    return null;
  }

  // Läuft es über Tampermonkey oder wurde es per Schnellleiste nachgeladen?
  const VIA_QUICKBAR = typeof GM_info === 'undefined';
  const notify = (msg) => {
    if (!VIA_QUICKBAR) return;
    if (window.UI && typeof window.UI.InfoMessage === 'function') window.UI.InfoMessage(msg);
    else window.alert(msg);
  };

  // Schnellleiste zweimal geklickt → kein zweites Panel, sondern ein-/ausklappen
  const existing = document.getElementById('dsst-panel');
  if (existing) {
    const head = existing.querySelector('#dsst-head');
    if (head) head.click();
    existing.scrollIntoView({ behavior: 'smooth', block: 'start' });
    return;
  }

  const PAGE = detectPage();
  if (!PAGE) {
    notify('Stammstatistik: Bitte auf einer Rangliste, der Mitgliederliste, einem Stammes- oder Spielerprofil starten.');
    return;
  }
  const SINGLE = PAGE.kind === 'single';

  const villageId = (gd.village && gd.village.id) || params.get('village') || '';
  const sitterT = params.get('t');
  const baseQuery = 'village=' + encodeURIComponent(villageId) + (sitterT ? '&t=' + encodeURIComponent(sitterT) : '');

  const STORE_PREFIX = 'dsStammStats:' + HOST + ':';
  const STORE_KEY = STORE_PREFIX + PAGE.key;
  const SETTINGS_KEY = 'dsStammStats:settings';
  const MAX_SNAPSHOTS = 20;
  const REQUEST_DELAY = 300; // ms zwischen zwei Serverabfragen
  const WORLD_CACHE_TTL = 60 * 60 * 1000; // Weltdaten werden stündlich aktualisiert
  const RECENT_DAYS = 7;

  // ===========================================================================
  // Spalten
  //   src: player | ally | kill | conquer | daily   (woher der Wert kommt)
  //   def: standardmäßig sichtbar · derived: berechnet aus deps · listOnly: nur in Listen sinnvoll
  // ===========================================================================
  const G_GEN = 'Allgemein';
  const G_KILL = 'Besiegte Gegner gesamt';
  const G_KPI = 'Kennzahlen';
  const G_CONQ = 'Eroberungen';
  const G_DAY = 'Tagesrekorde (je 1 Abfrage pro Spieler)';

  const conquerCols = (who) => [
    { key: 'c_won', label: 'Erobert', title: 'Eroberte Dörfer gesamt' + (who === 'ally' ? ' (inkl. interner)' : ''), group: G_CONQ, src: 'conquer', def: true },
    { key: 'c_lost', label: 'Verloren', title: 'Verlorene Dörfer gesamt' + (who === 'ally' ? ' (inkl. interner)' : ''), group: G_CONQ, src: 'conquer', def: true },
    { key: 'c_won7', label: 'Erobert ' + RECENT_DAYS + 'T', title: 'Eroberte Dörfer der letzten ' + RECENT_DAYS + ' Tage', group: G_CONQ, src: 'conquer', def: false },
    { key: 'c_lost7', label: 'Verloren ' + RECENT_DAYS + 'T', title: 'Verlorene Dörfer der letzten ' + RECENT_DAYS + ' Tage', group: G_CONQ, src: 'conquer', def: false },
    { key: 'c_barb', label: 'davon Barb.', title: 'Davon Barbarendörfer', group: G_CONQ, src: 'conquer', def: false },
    { key: 'c_intern', label: 'davon intern', title: 'Davon innerhalb des eigenen Stamms (nach heutiger Stammeszugehörigkeit)', group: G_CONQ, src: 'conquer', def: false },
  ];

  const shareAtt = { key: 'share_att', label: 'Anteil BGA %', title: 'Anteil am BGA aller angezeigten Einträge', group: G_KPI, derived: true, deps: ['t_att'], dec: 1, def: true, listOnly: true, calc: (r, ctx) => (ctx.totalAtt ? ((r.t_att || 0) / ctx.totalAtt) * 100 : null) };

  const PLAYER_COLS = [
    { key: 'name', label: 'Spieler', text: true, fixed: true },
    { key: 'points', label: 'Punkte', group: G_GEN, src: 'player', def: true },
    { key: 'villages', label: 'Dörfer', group: G_GEN, src: 'player', def: true },
    { key: 't_att', label: 'BGA', title: 'Besiegte Gegner als Angreifer', group: G_KILL, src: 'kill', file: '/map/kill_att.txt', def: true },
    { key: 't_def', label: 'BGV', title: 'Besiegte Gegner als Verteidiger', group: G_KILL, src: 'kill', file: '/map/kill_def.txt', def: true },
    { key: 't_sup', label: 'BGU', title: 'Besiegte Gegner als Unterstützer', group: G_KILL, src: 'kill', file: '/map/kill_sup.txt', def: true },
    { key: 't_all', label: 'BG ges.', title: 'Besiegte Gegner insgesamt', group: G_KILL, src: 'kill', file: '/map/kill_all.txt', def: false },
    { key: 'bga_pp', label: 'BGA/Punkt', title: 'BGA pro Punkt', group: G_KPI, derived: true, deps: ['t_att', 'points'], dec: 2, def: true, calc: (r) => (r.points ? (r.t_att || 0) / r.points : null) },
    shareAtt,
    ...conquerCols('player'),
    { key: 'd_att', label: 'BGA/Tag', title: 'BGA Tagesrekord', group: G_DAY, src: 'daily', type: 'kill_att', def: true },
    { key: 'd_def', label: 'BGV/Tag', title: 'BGV Tagesrekord', group: G_DAY, src: 'daily', type: 'kill_def', def: true },
    { key: 'd_sup', label: 'BGU/Tag', title: 'BGU Tagesrekord', group: G_DAY, src: 'daily', type: 'kill_sup', def: true },
    { key: 'd_loot', label: 'Beute/Tag', title: 'Geplünderte Rohstoffe – Tagesrekord', group: G_DAY, src: 'daily', type: 'loot_res', def: false },
    { key: 'd_lootvil', label: 'Geplündert/Tag', title: 'Geplünderte Dörfer – Tagesrekord', group: G_DAY, src: 'daily', type: 'loot_vil', def: false },
    { key: 'd_scav', label: 'Sammeln/Tag', title: 'Gesammelte Rohstoffe – Tagesrekord', group: G_DAY, src: 'daily', type: 'scavenge', def: false },
    { key: 'd_conq', label: 'Erobert/Tag', title: 'Eroberte Dörfer – Tagesrekord', group: G_DAY, src: 'daily', type: 'conquer', def: false },
  ];

  const ALLY_COLS = [
    { key: 'name', label: 'Stamm', text: true, fixed: true },
    { key: 'a_members', label: 'Mitglieder', group: G_GEN, src: 'ally', def: true },
    { key: 'a_villages', label: 'Dörfer', group: G_GEN, src: 'ally', def: true },
    { key: 'a_points', label: 'Punkte', group: G_GEN, src: 'ally', def: true },
    { key: 't_att', label: 'BGA', title: 'Besiegte Gegner als Angreifer', group: G_KILL, src: 'kill', file: '/map/kill_att_tribe.txt', def: true },
    { key: 't_def', label: 'BGV', title: 'Besiegte Gegner als Verteidiger', group: G_KILL, src: 'kill', file: '/map/kill_def_tribe.txt', def: true },
    { key: 't_sup', label: 'BGU', title: 'Besiegte Gegner als Unterstützer', group: G_KILL, src: 'kill', file: '/map/kill_sup_tribe.txt', def: false },
    { key: 't_all', label: 'BG ges.', title: 'Besiegte Gegner insgesamt', group: G_KILL, src: 'kill', file: '/map/kill_all_tribe.txt', def: false },
    { key: 'pts_pm', label: 'Punkte/Mitgl.', group: G_KPI, derived: true, deps: ['a_points', 'a_members'], def: true, calc: (r) => (r.a_members ? r.a_points / r.a_members : null) },
    { key: 'bga_pm', label: 'BGA/Mitgl.', group: G_KPI, derived: true, deps: ['t_att', 'a_members'], def: true, calc: (r) => (r.a_members ? (r.t_att || 0) / r.a_members : null) },
    shareAtt,
    ...conquerCols('ally'),
  ];

  const COLS = PAGE.entity === 'ally' ? ALLY_COLS : PLAYER_COLS;
  const SETTINGS_FIELD = PAGE.entity === 'ally' ? 'allyCols' : 'cols';
  const usable = (c) => !(SINGLE && c.listOnly);

  // ===========================================================================
  // Hilfsfunktionen
  // ===========================================================================
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = (n, dec = 0) => (n == null || Number.isNaN(n) ? '–' : n.toLocaleString('de-DE', { minimumFractionDigits: dec, maximumFractionDigits: dec }));
  const norm = (s) => String(s).replace(/\s+/g, ' ').trim().toLowerCase();
  const decodeName = (s) => {
    try {
      return decodeURIComponent(String(s).replace(/\+/g, ' '));
    } catch (e) {
      return s;
    }
  };

  function parseNum(text) {
    if (text == null) return null;
    const t = String(text).trim();
    if (!t) return null;
    if (/mio|mil/i.test(t)) {
      let s = t.replace(/[^\d.,]/g, '');
      if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
      const f = parseFloat(s);
      return Number.isNaN(f) ? null : Math.round(f * 1e6);
    }
    const digits = t.replace(/[^\d-]/g, '');
    return digits ? parseInt(digits, 10) : null;
  }

  function loadJSON(key, fallback) {
    try {
      const v = JSON.parse(localStorage.getItem(key));
      return v == null ? fallback : v;
    } catch (e) {
      return fallback;
    }
  }
  function saveJSON(key, val) {
    try {
      localStorage.setItem(key, JSON.stringify(val));
      return true;
    } catch (e) {
      return false;
    }
  }

  let aborted = false;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  async function fetchText(url) {
    const r = await fetch(url, { credentials: 'same-origin' });
    if (!r.ok) throw new Error('HTTP ' + r.status + ' bei ' + url);
    const text = await r.text();
    if (/bot_check|botprotection_quest/i.test(text)) {
      const err = new Error('Bot-Schutz ausgelöst – bitte im Spiel lösen und danach erneut starten.');
      err.botCheck = true;
      throw err;
    }
    return text;
  }

  // Weltdaten eine Stunde im Browser-Cache halten → mehrere Seiten/Profile hintereinander
  // kosten keine weiteren Serverabfragen.
  async function fetchWorldFile(path) {
    let cache = null;
    try {
      cache = await caches.open('dsst-world-' + HOST);
      const hit = await cache.match(path);
      if (hit && Date.now() - Number(hit.headers.get('x-dsst-time') || 0) < WORLD_CACHE_TTL) {
        return { text: await hit.text(), cached: true };
      }
    } catch (e) {
      cache = null;
    }
    const text = await fetchText(path);
    if (cache) {
      try {
        await cache.put(path, new Response(text, { headers: { 'x-dsst-time': String(Date.now()) } }));
      } catch (e) {
        /* Cache voll o. ä. – egal */
      }
    }
    return { text, cached: false };
  }

  // ===========================================================================
  // Einstellungen
  // ===========================================================================
  function loadSettings() {
    const s = loadJSON(SETTINGS_KEY, {});
    const out = { cols: s.cols || {}, allyCols: s.allyCols || {} };
    if (!s.cols && s.daily) Object.entries(s.daily).forEach(([k, v]) => (out.cols[k] = !!v)); // v1.0
    PLAYER_COLS.forEach((c) => !c.fixed && out.cols[c.key] == null && (out.cols[c.key] = !!c.def));
    ALLY_COLS.forEach((c) => !c.fixed && out.allyCols[c.key] == null && (out.allyCols[c.key] = !!c.def));
    return out;
  }
  const colSettings = () => loadSettings()[SETTINGS_FIELD];
  function saveColSettings(cols) {
    const s = loadSettings();
    s[SETTINGS_FIELD] = cols;
    saveJSON(SETTINGS_KEY, s);
  }
  const visibleCols = () => {
    const cs = colSettings();
    return COLS.filter((c) => usable(c) && (c.fixed || cs[c.key]));
  };

  function neededFields() {
    const need = new Set();
    visibleCols().forEach((c) => {
      if (c.fixed) return;
      if (c.derived) c.deps.forEach((d) => need.add(d));
      else need.add(c.key);
    });
    return need;
  }

  function requestPlan(count) {
    const need = neededFields();
    const col = (k) => COLS.find((c) => c.key === k);
    const needConquer = [...need].some((k) => col(k) && col(k).src === 'conquer');
    const files = [];
    if (PAGE.entity === 'player') {
      if (need.has('points') || need.has('villages') || need.has('c_intern') || SINGLE) files.push('/map/player.txt');
    } else {
      if (needConquer) files.push('/map/player.txt'); // Spieler → Stamm-Zuordnung
      if ([...need].some((k) => col(k) && col(k).src === 'ally')) files.push('/map/ally.txt');
    }
    COLS.filter((c) => c.src === 'kill' && need.has(c.key)).forEach((c) => files.push(c.file));
    if (needConquer) files.push('/map/conquer.txt');
    const daily = COLS.filter((c) => c.src === 'daily' && need.has(c.key));
    return { need, files, daily, total: files.length + daily.length * count };
  }

  // ===========================================================================
  // Einträge (Spieler / Stämme) von der aktuellen Seite lesen
  // ===========================================================================
  function collectEntities() {
    if (SINGLE) {
      const h = document.querySelector('#content_value h2');
      return [{ id: PAGE.id, name: h ? h.textContent.trim() : '' }];
    }
    const sel = PAGE.entity === 'ally' ? 'a[href*="screen=info_ally"]' : 'a[href*="screen=info_player"]';
    const param = 'id';
    const root = document.getElementById('content_value') || document.body;
    let best = null;
    let bestCount = 0;
    for (const t of root.querySelectorAll('table')) {
      if (t.closest('#dsst-panel')) continue;
      const own = [...t.querySelectorAll(sel)].filter((a) => a.closest('table') === t);
      if (own.length > bestCount) {
        best = t;
        bestCount = own.length;
      }
    }
    if (!best) return [];
    const seen = new Map();
    for (const a of best.querySelectorAll(sel)) {
      if (a.closest('table') !== best) continue;
      const id = new URL(a.href, location.href).searchParams.get(param);
      const name = a.textContent.trim();
      if (id && name && !seen.has(id)) seen.set(id, { id, name });
    }
    return [...seen.values()];
  }

  // ===========================================================================
  // Parser für Weltdaten & Ranglisten
  // ===========================================================================
  // kill_*.txt: rank,id,score
  function parseKillFile(text, ids) {
    const out = {};
    for (const line of text.split('\n')) {
      const p = line.split(',');
      if (p.length >= 3 && ids.has(p[1])) out[p[1]] = parseInt(p[2], 10) || 0;
    }
    return out;
  }

  // player.txt: id,name,ally,villages,points,rank
  function parsePlayerFile(text) {
    const out = {};
    for (const line of text.split('\n')) {
      const p = line.split(',');
      if (p.length < 6) continue;
      out[p[0]] = { name: decodeName(p[1]), ally: p[2], villages: parseInt(p[3], 10) || 0, points: parseInt(p[4], 10) || 0 };
    }
    return out;
  }

  // ally.txt: id,name,tag,members,villages,points,all_points,rank
  function parseAllyFile(text, ids) {
    const out = {};
    for (const line of text.split('\n')) {
      const p = line.split(',');
      if (p.length < 8 || !ids.has(p[0])) continue;
      out[p[0]] = { a_members: parseInt(p[3], 10) || 0, a_villages: parseInt(p[4], 10) || 0, a_points: parseInt(p[6], 10) || 0 };
    }
    return out;
  }

  // conquer.txt: village_id,timestamp,new_owner,old_owner
  //   ownerKey: Spieler-ID → Schlüssel der Zeile (Spieler selbst oder dessen Stamm)
  function parseConquerFile(text, ids, ownerKey, allyOf) {
    const out = {};
    ids.forEach((id) => (out[id] = { c_won: 0, c_lost: 0, c_won7: 0, c_lost7: 0, c_barb: 0, c_intern: 0 }));
    const recent = Date.now() / 1000 - RECENT_DAYS * 86400;
    for (const line of text.split('\n')) {
      const p = line.split(',');
      if (p.length < 4) continue;
      const ts = parseInt(p[1], 10);
      const nw = p[2].trim();
      const old = p[3].trim();
      if (nw === old) continue;
      const kn = ownerKey(nw);
      const ko = old === '0' ? null : ownerKey(old);
      if (kn && ids.has(kn)) {
        const o = out[kn];
        o.c_won++;
        if (ts >= recent) o.c_won7++;
        if (old === '0') o.c_barb++;
        else if (allyOf) {
          const a = allyOf(nw);
          if (a && a !== '0' && a === allyOf(old)) o.c_intern++;
        }
      }
      if (ko && ids.has(ko)) {
        out[ko].c_lost++;
        if (ts >= recent) out[ko].c_lost7++;
      }
    }
    return out;
  }

  function parseDaily(html, name) {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const target = norm(name);
    for (const a of doc.querySelectorAll('a[href*="screen=info_player"]')) {
      if (norm(a.textContent) !== target) continue;
      const row = a.closest('tr');
      if (!row) continue;
      const tds = row.querySelectorAll('td');
      if (tds.length < 4) continue;
      return { value: parseNum(tds[3].textContent), date: tds[4] ? tds[4].textContent.trim() : '' };
    }
    return { value: 0, date: 'nie' };
  }

  // ===========================================================================
  // Abruf
  // ===========================================================================
  async function run(ui) {
    const entities = collectEntities();
    if (!entities.length) return ui.status('Keine Einträge auf dieser Seite gefunden.');

    const plan = requestPlan(entities.length);
    if (!plan.total) return ui.status('Keine Spalte ausgewählt, für die Daten abgerufen werden müssen.');

    const ids = new Set(entities.map((e) => e.id));
    const fields = new Set();
    const failed = new Set();
    const data = {};
    entities.forEach((e) => (data[e.id] = { name: e.name }));
    let done = 0;
    let lastWasNetwork = false;
    const tick = (label) => ui.progress(++done, plan.total, label);
    const colsOfFile = (file) => {
      if (file === '/map/player.txt') return ['points', 'villages'];
      if (file === '/map/ally.txt') return ['a_members', 'a_villages', 'a_points'];
      if (file === '/map/conquer.txt') return COLS.filter((c) => c.src === 'conquer').map((c) => c.key);
      return COLS.filter((c) => c.file === file).map((c) => c.key);
    };

    aborted = false;
    ui.setRunning(true);
    try {
      let playerMap = null;
      for (const file of plan.files) {
        if (aborted) break;
        if (lastWasNetwork) await sleep(REQUEST_DELAY);
        try {
          const res = await fetchWorldFile(file);
          lastWasNetwork = !res.cached;
          const text = res.text;
          if (file === '/map/player.txt') {
            playerMap = parsePlayerFile(text);
            if (PAGE.entity === 'player') {
              ids.forEach((id) => {
                const p = playerMap[id];
                data[id].points = p ? p.points : null;
                data[id].villages = p ? p.villages : null;
                if (!data[id].name && p) data[id].name = p.name;
              });
              ['points', 'villages'].forEach((k) => plan.need.has(k) && fields.add(k));
            }
          } else if (file === '/map/ally.txt') {
            const af = parseAllyFile(text, ids);
            ids.forEach((id) => Object.assign(data[id], af[id] || { a_members: null, a_villages: null, a_points: null }));
            ['a_members', 'a_villages', 'a_points'].forEach((k) => plan.need.has(k) && fields.add(k));
          } else if (file === '/map/conquer.txt') {
            const allyOf = playerMap ? (pid) => (playerMap[pid] ? playerMap[pid].ally : '0') : null;
            const ownerKey = PAGE.entity === 'ally' ? (pid) => (allyOf ? allyOf(pid) : null) : (pid) => pid;
            const cq = parseConquerFile(text, ids, ownerKey, allyOf);
            ids.forEach((id) => Object.assign(data[id], cq[id]));
            COLS.filter((c) => c.src === 'conquer' && plan.need.has(c.key)).forEach((c) => {
              if (c.key === 'c_intern' && !allyOf) failed.add(c.key);
              else fields.add(c.key);
            });
          } else {
            const kf = parseKillFile(text, ids);
            colsOfFile(file).forEach((k) => {
              ids.forEach((id) => (data[id][k] = kf[id] || 0));
              fields.add(k);
            });
          }
        } catch (e) {
          if (e.botCheck) throw e;
          console.warn('[Stammstatistik] ' + file + ':', e);
          colsOfFile(file).forEach((k) => plan.need.has(k) && failed.add(k));
          lastWasNetwork = true;
        }
        tick(file.replace('/map/', ''));
      }

      for (const e of entities) {
        const name = data[e.id].name;
        for (const d of plan.daily) {
          if (aborted) break;
          if (!name) {
            failed.add(d.key);
            tick();
            continue;
          }
          if (lastWasNetwork) await sleep(REQUEST_DELAY);
          lastWasNetwork = true;
          const url = 'game.php?' + baseQuery + '&screen=ranking&mode=in_a_day&type=' + d.type + '&name=' + encodeURIComponent(name);
          const res = parseDaily(await fetchText(url), name);
          data[e.id][d.key] = res.value;
          data[e.id][d.key + '_date'] = res.date;
          fields.add(d.key);
          tick(name + ' · ' + d.label);
        }
        if (aborted) break;
      }
    } catch (e) {
      ui.setRunning(false);
      return ui.status('Fehler: ' + e.message);
    }

    ui.setRunning(false);
    const snap = { t: Date.now(), entity: PAGE.entity, fields: [...fields], failed: [...failed], data };
    if (aborted) {
      ui.status('Abgebrochen – Teilergebnis wird angezeigt, aber nicht gespeichert.');
      return ui.render(snap, null);
    }
    const snaps = loadJSON(STORE_KEY, []);
    snaps.push(snap);
    while (snaps.length > MAX_SNAPSHOTS) snaps.shift();
    const saved = saveJSON(STORE_KEY, snaps);
    ui.status('Fertig' + (SINGLE ? '' : ': ' + entities.length + ' Einträge') + (saved ? '' : ' (Speichern fehlgeschlagen – Speicher voll?)'));
    ui.reloadSnapshots();
  }

  // ===========================================================================
  // Gespeicherte Abrufe
  // ===========================================================================
  function snapFields(snap) {
    if (snap.fields) return new Set(snap.fields);
    return new Set(['points', 'villages', 't_att', 't_def', 't_sup', 't_all'].concat(snap.daily || [])); // v1.0
  }

  // Liste: Abrufe dieser Seite. Spielerprofil: alle gespeicherten Abrufe dieser Welt,
  // in denen der Spieler vorkommt (z. B. aus Stammesmitglieder-Abrufen).
  function getSnaps() {
    if (!SINGLE) return loadJSON(STORE_KEY, []).filter((s) => (s.entity || 'player') === PAGE.entity);
    const out = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k || !k.startsWith(STORE_PREFIX)) continue;
      const arr = loadJSON(k, []);
      if (!Array.isArray(arr)) continue;
      arr.forEach((s) => {
        if ((s.entity || 'player') !== 'player' || !s.data || !s.data[PAGE.id]) return;
        out.push({ t: s.t, entity: 'player', fields: [...snapFields(s)], failed: s.failed || [], data: { [PAGE.id]: s.data[PAGE.id] }, own: k === STORE_KEY });
      });
    }
    out.sort((a, b) => a.t - b.t);
    return out.filter((s, i) => i === 0 || s.t !== out[i - 1].t);
  }

  // ===========================================================================
  // Oberfläche
  // ===========================================================================
  function buildUI() {
    const style = document.createElement('style');
    style.textContent = `
      #dsst-panel { margin: 0 0 10px; padding: 6px; }
      #dsst-panel .dsst-row { margin: 4px 0; display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
      #dsst-panel label { white-space: nowrap; }
      #dsst-panel h4 { margin: 0 0 4px; cursor: pointer; user-select: none; }
      #dsst-bar { width: 200px; height: 12px; background: #e0d3b0; border: 1px solid #804000; display: inline-block; vertical-align: middle; }
      #dsst-bar > div { height: 100%; width: 0; background: #c1a264; }
      #dsst-cols { display: none; margin: 6px 0; padding: 6px; border: 1px solid #c1a264; background: #f4e4bc; }
      #dsst-cols fieldset { display: inline-block; vertical-align: top; margin: 0 8px 6px 0; padding: 4px 8px; border: 1px solid #c1a264; }
      #dsst-cols legend { font-weight: bold; font-size: 90%; }
      #dsst-cols fieldset label { display: block; }
      #dsst-plan { font-size: 85%; color: #603000; }
      #dsst-table th { white-space: nowrap; }
      #dsst-table.dsst-list th { cursor: pointer; }
      #dsst-table td { text-align: right; white-space: nowrap; }
      #dsst-table td.dsst-name { text-align: left; }
      #dsst-table tr.dsst-sum td { font-weight: bold; border-top: 2px solid #804000; }
      #dsst-table .dsst-up { color: #090; font-size: 85%; }
      #dsst-table.dsst-list .dsst-up, #dsst-table.dsst-list .dsst-down { display: block; }
      #dsst-table .dsst-down { color: #c00; font-size: 85%; }
      #dsst-table .dsst-date { color: #777; font-size: 85%; }
      #dsst-panel textarea { width: 100%; height: 90px; font-size: 11px; }
      #dsst-wrap { overflow-x: auto; }
      .dsst-hint { font-size: 85%; margin: 4px 0; }
      #dsst-panel.dsst-single { max-width: 520px; }
    `;
    document.head.appendChild(style);

    const cs = colSettings();
    const groups = [];
    COLS.forEach((c) => {
      if (c.fixed || !usable(c)) return;
      let g = groups.find((x) => x.name === c.group);
      if (!g) groups.push((g = { name: c.group, cols: [] }));
      g.cols.push(c);
    });

    const collapsedKey = 'dsStammStats:collapsed:' + PAGE.kind + ':' + PAGE.entity;
    const panel = document.createElement('div');
    panel.id = 'dsst-panel';
    panel.className = 'vis' + (SINGLE ? ' dsst-single' : '');
    panel.innerHTML = `
      <h4 id="dsst-head" title="Ein-/ausklappen">▾ ${esc(PAGE.title)}</h4>
      <div id="dsst-body">
        <div class="dsst-row">
          <button class="btn" id="dsst-run">Daten holen</button>
          <button class="btn" id="dsst-abort" style="display:none">Abbrechen</button>
          <button class="btn" id="dsst-toggle-cols">${SINGLE ? 'Werte' : 'Spalten'} ⚙</button>
          <span id="dsst-bar"><div></div></span>
          <span id="dsst-status"></span>
        </div>
        <div id="dsst-cols">
          ${groups
            .map(
              (g) => `<fieldset><legend>${esc(g.name)}</legend>${g.cols
                .map((c) => `<label title="${esc(c.title || c.label)}"><input type="checkbox" data-col="${c.key}" ${cs[c.key] ? 'checked' : ''}> ${esc(c.label)}</label>`)
                .join('')}</fieldset>`
            )
            .join('')}
          <div class="dsst-row">
            <button class="btn" id="dsst-cols-default">Standard</button>
            <button class="btn" id="dsst-cols-all">Alle</button>
            <button class="btn" id="dsst-cols-none">Keine</button>
            <span id="dsst-plan"></span>
          </div>
        </div>
        <div class="dsst-row">
          <label>Stand: <select id="dsst-current"></select></label>
          <label>Vergleich mit: <select id="dsst-baseline"></select></label>
          ${SINGLE ? '' : '<label>Filter: <input type="text" id="dsst-filter" size="14" placeholder="Name"></label>'}
          <button class="btn" id="dsst-clear" title="Gespeicherte Abrufe dieser Seite löschen">Verlauf löschen</button>
        </div>
        <div id="dsst-wrap"></div>
        <div class="dsst-row" id="dsst-export" style="display:none">
          <div style="flex:1;min-width:240px">BBCode <button class="btn" data-copy="dsst-bb">Kopieren</button><textarea id="dsst-bb" readonly></textarea></div>
          <div style="flex:1;min-width:240px">CSV (Excel) <button class="btn" data-copy="dsst-csv">Kopieren</button> <button class="btn" id="dsst-dl">Herunterladen</button><textarea id="dsst-csv" readonly></textarea></div>
        </div>
      </div>
    `;
    const content = document.getElementById('content_value') || document.body;
    content.insertBefore(panel, content.firstChild);

    const $ = (sel) => panel.querySelector(sel);
    let current = null;
    let baseline = null;
    let snaps = [];
    let sort = { key: 't_att', dir: -1 };

    // ---- Ein-/Ausklappen ---------------------------------------------------
    const setCollapsed = (c) => {
      $('#dsst-body').style.display = c ? 'none' : '';
      $('#dsst-head').textContent = (c ? '▸ ' : '▾ ') + PAGE.title;
      saveJSON(collapsedKey, c);
    };
    $('#dsst-head').addEventListener('click', () => setCollapsed($('#dsst-body').style.display !== 'none'));
    if (loadJSON(collapsedKey, false)) setCollapsed(true);

    const ui = {
      status: (msg) => ($('#dsst-status').textContent = msg),
      progress: (n, total, label) => {
        $('#dsst-bar > div').style.width = Math.round((n / total) * 100) + '%';
        ui.status(n + ' / ' + total + (label ? ' – ' + label : ''));
      },
      setRunning: (on) => {
        $('#dsst-run').style.display = on ? 'none' : '';
        $('#dsst-abort').style.display = on ? '' : 'none';
        panel.querySelectorAll('input[data-col]').forEach((c) => (c.disabled = on));
      },
      render: (cur, base) => {
        current = cur;
        baseline = base;
        renderTable();
      },
      reloadSnapshots,
    };

    // ---- Spaltenauswahl ----------------------------------------------------
    function updatePlan() {
      const n = collectEntities().length;
      const p = requestPlan(n);
      $('#dsst-plan').textContent =
        'Abruf: ' + p.files.length + ' Weltdaten-Datei(en), 1 Std. zwischengespeichert' +
        (p.daily.length ? ' + ' + p.daily.length * n + ' Einzelabfragen' : '') +
        ' (max. ≈ ' + Math.max(1, Math.ceil((p.total * REQUEST_DELAY) / 1000)) + ' s)';
    }
    function applyCols(cols) {
      saveColSettings(cols);
      panel.querySelectorAll('input[data-col]').forEach((cb) => (cb.checked = !!cols[cb.dataset.col]));
      updatePlan();
      renderTable();
    }
    panel.querySelectorAll('input[data-col]').forEach((cb) =>
      cb.addEventListener('change', () => {
        const cols = colSettings();
        cols[cb.dataset.col] = cb.checked;
        applyCols(cols);
      })
    );
    $('#dsst-toggle-cols').addEventListener('click', (e) => {
      e.preventDefault();
      const box = $('#dsst-cols');
      box.style.display = box.style.display === 'block' ? 'none' : 'block';
      updatePlan();
    });
    const setAll = (fn) => {
      const cols = colSettings();
      COLS.forEach((c) => !c.fixed && usable(c) && (cols[c.key] = fn(c)));
      applyCols(cols);
    };
    $('#dsst-cols-default').addEventListener('click', (e) => (e.preventDefault(), setAll((c) => !!c.def)));
    $('#dsst-cols-all').addEventListener('click', (e) => (e.preventDefault(), setAll(() => true)));
    $('#dsst-cols-none').addEventListener('click', (e) => (e.preventDefault(), setAll(() => false)));

    // ---- Abrufe / Verlauf --------------------------------------------------
    const snapLabel = (s) => new Date(s.t).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' });

    function reloadSnapshots() {
      snaps = getSnaps();
      $('#dsst-current').innerHTML = snaps.map((s, i) => `<option value="${i}">${esc(snapLabel(s))}</option>`).reverse().join('');
      if (!snaps.length) {
        $('#dsst-baseline').innerHTML = '<option value="">–</option>';
        $('#dsst-wrap').innerHTML = `<p><i>Noch keine Daten. Unter „${SINGLE ? 'Werte' : 'Spalten'} ⚙“ auswählen, was du sehen willst, dann „Daten holen“.</i></p>`;
        $('#dsst-export').style.display = 'none';
        current = null;
        return;
      }
      const last = snaps.length - 1;
      $('#dsst-current').value = String(last);
      fillBaseline(last, last - 1);
      ui.render(snaps[last], last > 0 ? snaps[last - 1] : null);
    }

    function fillBaseline(curIdx, preferIdx) {
      const opts = ['<option value="">kein Vergleich</option>'];
      for (let i = curIdx - 1; i >= 0; i--) opts.push(`<option value="${i}">${esc(snapLabel(snaps[i]))}</option>`);
      $('#dsst-baseline').innerHTML = opts.join('');
      $('#dsst-baseline').value = preferIdx >= 0 ? String(preferIdx) : '';
    }

    // ---- Tabelle -----------------------------------------------------------
    function columns() {
      const f = snapFields(current);
      const failed = new Set(current.failed || []);
      const shown = [];
      const missing = [];
      const broken = [];
      visibleCols().forEach((c) => {
        if (c.fixed) return shown.push(c);
        const keys = c.derived ? c.deps : [c.key];
        if (keys.every((k) => f.has(k))) shown.push(c);
        else if (keys.some((k) => failed.has(k))) broken.push(c);
        else missing.push(c);
      });
      return { shown, missing, broken };
    }

    function computeRows(cols) {
      const rows = Object.entries(current.data).map(([id, d]) => ({ id, ...d }));
      const ctx = { totalAtt: rows.reduce((s, r) => s + (r.t_att || 0), 0) };
      cols.filter((c) => c.derived).forEach((c) => rows.forEach((r) => (r[c.key] = c.calc(r, ctx))));
      return rows;
    }

    function delta(row, col) {
      if (!baseline || col.text || col.derived) return null;
      const b = baseline.data[row.id];
      if (!b || b[col.key] == null || row[col.key] == null) return null;
      return row[col.key] - b[col.key];
    }
    const deltaHtml = (d) => (d ? `<span class="${d > 0 ? 'dsst-up' : 'dsst-down'}">${d > 0 ? '+' : ''}${fmt(d)}</span>` : '');

    function sortedFilteredRows(cols) {
      const fEl = $('#dsst-filter');
      const filter = norm((fEl && fEl.value) || '');
      const rows = computeRows(cols).filter((r) => !filter || norm(r.name).includes(filter));
      const col = cols.find((c) => c.key === sort.key) || cols.find((c) => !c.text) || cols[0];
      rows.sort((a, b) => {
        const va = a[col.key];
        const vb = b[col.key];
        if (va == null && vb == null) return 0;
        if (va == null) return 1;
        if (vb == null) return -1;
        if (col.text) return String(va).localeCompare(String(vb), 'de') * sort.dir;
        return (va - vb) * sort.dir;
      });
      return rows;
    }

    const entityLink = (r) =>
      `<a href="game.php?${baseQuery}&screen=${PAGE.entity === 'ally' ? 'info_ally' : 'info_player'}&id=${encodeURIComponent(r.id)}">${esc(r.name)}</a>`;

    function renderTable() {
      if (!current) return;
      const { shown: cols, missing, broken } = columns();
      const rows = SINGLE ? computeRows(cols) : sortedFilteredRows(cols);
      let html = '';

      if (SINGLE) {
        // Kennzahl | Wert | Veränderung
        const r = rows[0] || {};
        html += '<table class="vis" id="dsst-table" width="100%"><tr><th>Wert</th><th>Stand</th>' + (baseline ? '<th>Veränderung</th>' : '') + '</tr>';
        cols.filter((c) => !c.text).forEach((c, i) => {
          const date = c.src === 'daily' && r[c.key + '_date'] ? ` <span class="dsst-date">(${esc(r[c.key + '_date'])})</span>` : '';
          html += `<tr class="${i % 2 ? 'row_b' : 'row_a'}"><td class="dsst-name" title="${esc(c.title || c.label)}">${esc(c.title || c.label)}</td><td>${fmt(r[c.key], c.dec || 0)}${date}</td>` +
            (baseline ? `<td>${deltaHtml(delta(r, c))}</td>` : '') + '</tr>';
        });
        html += '</table>';
      } else {
        const arrow = (k) => (sort.key === k ? (sort.dir < 0 ? ' ▼' : ' ▲') : '');
        html += '<table class="vis dsst-list" id="dsst-table" width="100%"><tr><th>#</th>';
        cols.forEach((c) => (html += `<th data-sort="${c.key}" title="${esc(c.title || c.label)}">${esc(c.label)}${arrow(c.key)}</th>`));
        html += '</tr>';
        rows.forEach((r, i) => {
          html += `<tr class="${i % 2 ? 'row_b' : 'row_a'}"><td>${i + 1}</td>`;
          cols.forEach((c) => {
            if (c.text) return (html += `<td class="dsst-name">${entityLink(r)}</td>`);
            const title = c.src === 'daily' && r[c.key + '_date'] ? ` title="Rekord vom ${esc(r[c.key + '_date'])}"` : '';
            html += `<td${title}>${fmt(r[c.key], c.dec || 0)}${deltaHtml(delta(r, c))}</td>`;
          });
          html += '</tr>';
        });
        html += '<tr class="dsst-sum"><td></td>';
        cols.forEach((c) => {
          if (c.text) return (html += `<td class="dsst-name">Summe (${rows.length})</td>`);
          if (c.derived || c.src === 'daily') return (html += '<td></td>');
          const sum = rows.reduce((s, r) => s + (r[c.key] || 0), 0);
          const dsum = baseline ? rows.reduce((s, r) => s + (delta(r, c) || 0), 0) : 0;
          html += `<td>${fmt(sum)}${deltaHtml(dsum)}</td>`;
        });
        html += '</tr></table>';
      }

      html += `<p class="dsst-hint">Stand ${esc(snapLabel(current))}` +
        (baseline ? ` · grün/rot = Veränderung seit ${esc(snapLabel(baseline))}` : '') +
        (SINGLE ? '' : ' · Spaltenkopf anklicken zum Sortieren · Tagesrekord-Datum im Tooltip') + '</p>';
      if (missing.length)
        html += `<p class="dsst-hint">Ausgewählt, aber in diesem Stand nicht enthalten: <b>${missing.map((c) => esc(c.label)).join(', ')}</b> – dafür „Daten holen“.</p>`;
      if (broken.length)
        html += `<p class="dsst-hint">Konnte nicht geladen werden: <b>${broken.map((c) => esc(c.label)).join(', ')}</b> (auf dieser Welt evtl. nicht verfügbar).</p>`;

      $('#dsst-wrap').innerHTML = html;
      $('#dsst-wrap').querySelectorAll('th[data-sort]').forEach((th) =>
        th.addEventListener('click', () => {
          const k = th.dataset.sort;
          sort = sort.key === k ? { key: k, dir: -sort.dir } : { key: k, dir: k === 'name' ? 1 : -1 };
          renderTable();
        })
      );
      renderExports(cols, rows);
    }

    function renderExports(cols, rows) {
      const num = (v, dec) => (v == null ? '' : dec ? v.toFixed(dec).replace('.', ',') : String(v));
      const csvEsc = (s) => (/[;"\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s);
      const tag = PAGE.entity === 'ally' ? 'ally' : 'player';
      let bb;
      const lines = [];

      if (SINGLE) {
        const r = rows[0] || {};
        bb = `[b][player]${r.name || ''}[/player][/b]\n[table][**]Wert[||]Stand` + (baseline ? '[||]Veränderung' : '') + '[/**]\n';
        lines.push(['Wert', 'Stand'].concat(baseline ? ['Veränderung'] : []).join(';'));
        cols.filter((c) => !c.text).forEach((c) => {
          const d = delta(r, c);
          bb += '[*]' + (c.title || c.label) + '[|]' + fmt(r[c.key], c.dec || 0) + (baseline ? '[|]' + (d ? (d > 0 ? '+' : '') + fmt(d) : '') : '') + '\n';
          lines.push([csvEsc(c.title || c.label), num(r[c.key], c.dec)].concat(baseline ? [d == null ? '' : String(d)] : []).join(';'));
        });
        bb += '[/table]';
      } else {
        bb = '[table][**]#';
        cols.forEach((c) => (bb += '[||]' + c.label));
        bb += '[/**]\n';
        rows.forEach((r, i) => {
          bb += '[*]' + (i + 1);
          cols.forEach((c) => {
            if (c.text) bb += `[|][${tag}]${r.name}[/${tag}]`;
            else {
              const d = delta(r, c);
              bb += '[|]' + fmt(r[c.key], c.dec || 0) + (d ? ' (' + (d > 0 ? '+' : '') + fmt(d) + ')' : '');
            }
          });
          bb += '\n';
        });
        bb += '[/table]';

        const head = [];
        cols.forEach((c) => {
          head.push(c.label);
          if (baseline && !c.text && !c.derived) head.push(c.label + ' Δ');
          if (c.src === 'daily') head.push(c.label + ' Datum');
        });
        lines.push(head.map(csvEsc).join(';'));
        rows.forEach((r) => {
          const cells = [];
          cols.forEach((c) => {
            cells.push(c.text ? csvEsc(r.name) : num(r[c.key], c.dec));
            if (baseline && !c.text && !c.derived) {
              const d = delta(r, c);
              cells.push(d == null ? '' : String(d));
            }
            if (c.src === 'daily') cells.push(csvEsc(r[c.key + '_date'] || ''));
          });
          lines.push(cells.join(';'));
        });
      }
      $('#dsst-bb').value = bb;
      $('#dsst-csv').value = lines.join('\r\n');
      $('#dsst-export').style.display = '';
    }

    // ---- Events ------------------------------------------------------------
    $('#dsst-run').addEventListener('click', (e) => {
      e.preventDefault();
      run(ui);
    });
    $('#dsst-abort').addEventListener('click', (e) => {
      e.preventDefault();
      aborted = true;
    });
    if ($('#dsst-filter')) $('#dsst-filter').addEventListener('input', renderTable);
    $('#dsst-current').addEventListener('change', () => {
      const i = parseInt($('#dsst-current').value, 10);
      fillBaseline(i, i - 1);
      ui.render(snaps[i], i > 0 ? snaps[i - 1] : null);
    });
    $('#dsst-baseline').addEventListener('change', () => {
      const v = $('#dsst-baseline').value;
      baseline = v === '' ? null : snaps[parseInt(v, 10)];
      renderTable();
    });
    $('#dsst-clear').addEventListener('click', (e) => {
      e.preventDefault();
      const msg = SINGLE
        ? 'Abrufe löschen, die auf diesem Profil gemacht wurden? (Werte aus Stammes-/Ranglisten-Abrufen bleiben erhalten.)'
        : 'Alle gespeicherten Abrufe für diese Seite löschen?';
      if (!window.confirm(msg)) return;
      localStorage.removeItem(STORE_KEY);
      baseline = null;
      reloadSnapshots();
      ui.status('Verlauf gelöscht.');
    });
    panel.querySelectorAll('button[data-copy]').forEach((b) =>
      b.addEventListener('click', async (e) => {
        e.preventDefault();
        const ta = $('#' + b.dataset.copy);
        try {
          await navigator.clipboard.writeText(ta.value);
        } catch (err) {
          ta.select();
          document.execCommand('copy');
        }
        b.textContent = 'Kopiert ✓';
        setTimeout(() => (b.textContent = 'Kopieren'), 1500);
      })
    );
    $('#dsst-dl').addEventListener('click', (e) => {
      e.preventDefault();
      const blob = new Blob(['﻿' + $('#dsst-csv').value], { type: 'text/csv;charset=utf-8' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'ds_statistik_' + PAGE.key.replace(/[^\w-]/g, '_') + '_' + new Date().toISOString().slice(0, 10) + '.csv';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    });

    reloadSnapshots();
  }

  // Auf Listen-Seiten nur anzeigen, wenn dort auch Spieler/Stämme stehen
  if (!SINGLE && !collectEntities().length) {
    notify('Stammstatistik: Auf dieser Seite wurden keine Spieler oder Stämme gefunden.');
    return;
  }
  buildUI();
})();
