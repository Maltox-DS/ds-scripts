/*
 * Ranger by Maltox – v3 (früher „Barbarenfinder Extended“)
 * ------------------------------------------------------------
 * Findet Barbarendörfer, die noch NICHT im Farm-Assistenten (FA) stehen,
 * und schickt den ersten Angriff direkt aus der Liste:
 * ein Klick (oder Enter) = ein Angriff mit FA-Vorlage A oder B.
 * Danach steht das Dorf im FA und Reaper / FarmGod übernimmt.
 *
 * Läuft auf der Farm-Assistent-Seite (wird sonst dorthin weitergeleitet).
 * Der Dateiname ist geblieben, damit bestehende Schnellleisten-Links weiterlaufen.
 *
 * Schnellleiste:
 * javascript:$.getScript('https://maltox-ds.github.io/ds-scripts/barbFinderExtended.js');
 */
/* [Maltox] Gemeinsame Bot-Schutz-Erkennung (gleicher Block in Reaper, FarmGod, Ranger, Raubzug).
   Am PC zeigt das Spiel „Bot-Schutz“ in der Questleiste (#botprotection_quest) und nimmt es nach dem Lösen
   selbst wieder weg. Reste wie der unsichtbare Captcha-Rahmen zählen dort nicht.
   Ist das Rätsel offen, bleibt alles angehalten. */
window.dsBot = window.dsBot || (function () {
  const SEL = '#botprotection_quest, .bot-protection-row';
  const FRAMES = 'iframe[src*="hcaptcha"], iframe[src*="recaptcha"]';
  let old = new WeakSet();   // Reste eines bestätigt gelösten Rätsels (Handy)
  let libOk = false;
  let after = null;
  const lib = () => !!(window.hcaptcha || window.grecaptcha);
  const desktop = () => !!document.querySelector('#questlog_new') && !document.querySelector('#mobileHeader');
  const shown = (el) => {
    const r = el.getBoundingClientRect();
    if (r.width < 100 || r.height < 100 || r.bottom <= 0 || r.right <= 0) return false;
    for (let e = el; e && e.nodeType === 1; e = e.parentElement) {
      const c = getComputedStyle(e);
      if (c.display === 'none' || c.visibility === 'hidden' || c.opacity === '0') return false;
    }
    return true;
  };
  // Rätsel offen? libNew: Captcha-Bibliothek wurde erst nach dem Skriptstart geladen
  const now = (libNew) => {
    const frames = [...document.querySelectorAll(FRAMES)];
    if (frames.some(shown)) return true;
    const marks = [...document.querySelectorAll(SEL)];
    if (desktop()) return marks.length > 0;
    return marks.concat(frames).some((el) => !old.has(el)) || (!!libNew && lib() && !libOk);
  };
  // Am Handy fehlt das Zeichen auf der Seite: einmal beim Spiel nachsehen, ob der Schutz weg ist
  const check = () =>
    fetch(location.href.split('#')[0], { credentials: 'same-origin', cache: 'no-store' })
      .then((r) => (r.ok ? r.text() : ''))
      .then((html) => /game_data/.test(html) &&
        !new DOMParser().parseFromString(html, 'text/html').querySelector(SEL + ', ' + FRAMES))
      .catch(() => false);
  const close = () => { const b = document.getElementById('dsBotBox'); if (b) b.remove(); };
  // Hinweis mit Knopf. Weiter geht es nur nach einem echten Klick/Tipp, nie per Taste oder Skript.
  const ask = (name, cb) => {
    after = cb;
    if (document.getElementById('dsBotBox')) return;
    const box = document.createElement('div');
    box.id = 'dsBotBox';
    box.style.cssText = 'position:fixed;left:50%;bottom:calc(env(safe-area-inset-bottom) + 96px);transform:translateX(-50%);z-index:2147483000;width:min(380px,92vw);box-sizing:border-box;' +
      'background:#1B1A20;color:#F7F1E7;border:1px solid #D9A441;border-radius:14px;padding:13px 14px;font:14px/1.4 Inter,system-ui,sans-serif;text-align:left;box-shadow:0 12px 34px rgba(0,0,0,.6)';
    const text = document.createElement('div');
    text.textContent = name + ' ist angehalten. Bitte erst das Bot-Rätsel im Spiel lösen, dann hier weitermachen.';
    const row = document.createElement('div');
    row.style.cssText = 'display:flex;gap:8px;margin-top:10px';
    const mk = (label, gold) => {
      const b = document.createElement('button');
      b.type = 'button'; b.tabIndex = -1; b.textContent = label;
      b.style.cssText = 'font:600 14px Inter,system-ui,sans-serif;min-height:42px;padding:8px 14px;border-radius:10px;cursor:pointer;border:1px solid #D9A441;' +
        (gold ? 'flex:1;background:#D9A441;color:#1A1206' : 'background:transparent;color:#F7F1E7');
      row.appendChild(b);
      return b;
    };
    const go = mk('Gelöst – weiter', true);
    const no = mk('Schließen', false);
    no.addEventListener('click', close);
    go.addEventListener('click', (e) => {
      if (!e.isTrusted || e.detail === 0 || go.disabled) return;
      const open = () => { text.textContent = 'Der Bot-Schutz ist noch aktiv. Bitte das Rätsel im Spiel lösen.'; };
      const done = () => { const f = after; after = null; close(); if (f) f(); };
      if (desktop()) return now() ? open() : done();
      if ([...document.querySelectorAll(FRAMES)].some(shown)) return open();
      go.disabled = true;
      text.textContent = 'Prüfe …';
      check().then((ok) => {
        setTimeout(() => { go.disabled = false; }, 3000);
        if (!ok) return open();
        document.querySelectorAll(SEL + ', ' + FRAMES).forEach((el) => old.add(el));
        libOk = true;
        done();
      });
    });
    box.append(text, row);
    document.body.appendChild(box);
  };
  // Neuer Alarm: frühere Bestätigung gilt nicht mehr
  const reset = () => { old = new WeakSet(); libOk = false; };
  return { now, ask, reset, lib };
})();

(function () {
  'use strict';

  if (typeof game_data === 'undefined' || typeof $ === 'undefined') {
    alert('Bitte im Spiel (Die Stämme) ausführen.');
    return;
  }

  const VERSION = '3.0.0';
  const SITTER = game_data.player.sitter && game_data.player.sitter !== '0';
  const linkBase = (vid) => `/game.php?${SITTER ? `t=${game_data.player.id}&` : ''}village=${vid}`;

  // Nicht auf dem Farm-Assistenten? Dorthin wechseln.
  if (game_data.screen !== 'am_farm') {
    UI.InfoMessage('Wechsle zum Farm-Assistenten … danach Ranger erneut starten.');
    location.href = `${linkBase(game_data.village.id)}&screen=am_farm`;
    return;
  }

  const MIN = 60 * 1000;
  const VILLAGE_TTL = 60 * MIN; // Weltdaten erneuert das Spiel nur stündlich
  const FA_TTL = 10 * MIN;      // so lange wird der gelesene FA wiederverwendet
  const MAX_CANDS = 6;          // Ausweichdörfer je Ziel

  // ---------- Speicher (Präfix wie in v2, Einstellungen bleiben erhalten) ----------
  const NS = `bfx2_${game_data.world}_${game_data.player.id}_`;
  const store = {
    get(k, d) { try { const v = localStorage.getItem(NS + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(NS + k, JSON.stringify(v)); } catch (e) { /* voll oder gesperrt */ } },
    del(k) { try { localStorage.removeItem(NS + k); } catch (e) { /* egal */ } },
  };

  const DEFAULTS = {
    origin: 'nearest', // nearest | current
    rMin: 0, rMax: 15,
    pMin: 0, pMax: 12000,
    maxRun: 0,
    perVillage: 0,
    template: 'a',
    fallback: true,
  };
  const settings = () => Object.assign({}, DEFAULTS, store.get('settings', {}));

  const UNIT_NAMES = {
    spear: 'Speer', sword: 'Schwert', axe: 'Axt', archer: 'Bogen', spy: 'Späher', light: 'LK',
    marcher: 'BB', heavy: 'SK', ram: 'Ramme', catapult: 'Kata', knight: 'Paladin',
  };
  const imgBase = window.image_base || '/graphic/';
  const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
  const num = (v, d) => { const n = parseFloat(String(v).replace(',', '.')); return isNaN(n) ? d : n; };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const pad = (n) => String(n).padStart(2, '0');
  const fmtTime = (min) => {
    const s = Math.round(min * 60);
    return `${Math.floor(s / 3600)}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;
  };
  const fmtClock = (ts) => { const d = new Date(ts); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
  const fmtNum = (n) => Number(n).toLocaleString('de-DE');

  // ---------- Bot-Schutz: steht das Rätsel auf der Seite, hält Ranger an ----------
  const BOT_SEL = '#botprotection_quest, .bot-protection-row';
  const BOT_TEXT = 'Das Spiel stellt gerade ein Bot-Rätsel. Bitte erst lösen und Ranger danach neu starten.';
  const botIn = ($root) => $root.find(BOT_SEL).length > 0 || $root.filter(BOT_SEL).length > 0;
  const botNow = () => window.dsBot.now();
  const botAsk = (cb) => { window.dsBot.reset(); window.dsBot.ask('Ranger', cb); };

  // ---------- Schon angegriffene Ziele: gemerkt bis 30 min nach Ankunft ----------
  const getSent = () => {
    const now = Date.now(), out = {};
    const old = store.get('sent', null); // v2: Abschickzeit, galt 3 Stunden
    const raw = store.get('sentUntil', {});
    if (old) {
      Object.keys(old).forEach((k) => { if (!raw[k]) raw[k] = old[k] + 180 * MIN; });
      store.del('sent');
      store.set('sentUntil', raw);
    }
    Object.keys(raw).forEach((k) => { if (raw[k] > now) out[k] = raw[k]; });
    return out;
  };
  const markSent = (id, runMin) => {
    const s = getSent();
    s[id] = Date.now() + (runMin > 0 ? runMin + 30 : 180) * MIN;
    store.set('sentUntil', s);
  };

  // ---------- FA-Vorlagen und Filter von der aktuellen Seite ----------
  function readTemplates() {
    const tpl = {};
    $('form[action*="action=edit_all"]').find('input[type="hidden"][name*="template"]').closest('tr').each((i, row) => {
      const $row = $(row);
      const m = ($row.prev('tr').find('a.farm_icon').first().attr('class') || '').match(/farm_icon_([ab])\b/);
      if (!m) return;
      const id = parseInt($row.find('input[type="hidden"][name*="template"][name*="[id]"]').first().val(), 10);
      const units = {};
      $row.find('input[type="text"], input[type="number"]').each((j, inp) => {
        const n = parseInt($(inp).val(), 10) || 0;
        const u = ($(inp).attr('name') || '').trim().split('[')[0];
        if (n > 0 && u) units[u] = n;
      });
      tpl[m[1]] = { id, units };
    });
    return tpl;
  }

  // Blendet der FA Dörfer aus, hielte Ranger sie fälschlich für neu.
  function wrongFilters() {
    const want = [false, true, true, true, false];
    const $c = $('#plunder_list_filters').find('input[type="checkbox"]');
    if ($c.length !== want.length) return [];
    return $c.map((i, el) => {
      if ($(el).prop('checked') === want[i]) return null;
      const label = $(el).closest('td, label, div').text().trim().replace(/\s+/g, ' ') || `Filter ${i + 1}`;
      return `${label} → ${want[i] ? 'an' : 'aus'}`;
    }).get();
  }

  const unitsHtml = (units) => {
    const keys = Object.keys(units);
    if (!keys.length) return '<span class="rgr-muted">leer – im FA Truppen eintragen</span>';
    return keys.map((u) => `<span class="rgr-u" title="${esc(UNIT_NAMES[u] || u)}"><img src="${imgBase}unit/unit_${esc(u)}.png" alt="${esc(UNIT_NAMES[u] || u)}">${units[u]}</span>`).join('');
  };

  // Die langsamste Einheit der Vorlage bestimmt die Laufzeit (min pro Feld)
  const templateSpeed = (units, speeds) => Object.keys(units).reduce((m, u) => Math.max(m, speeds[u] || 0), 0);

  // ---------- Daten ----------
  const mem = { villages: null, speeds: null, fa: null };

  const cachedVillages = () => {
    const c = mem.villages || store.get('villages', null);
    if (!c || Date.now() - c.t >= VILLAGE_TTL) return null;
    mem.villages = c;
    return c.d;
  };
  function loadVillages() {
    const c = cachedVillages();
    if (c) return Promise.resolve(c);
    return $.get('/map/village.txt').then((txt) => {
      const me = +game_data.player.id, list = [];
      txt.split('\n').forEach((line) => {
        const f = line.split(',');
        if (f.length < 6) return;
        const owner = +f[4];
        if (owner === 0 || owner === me) list.push([+f[0], +f[2], +f[3], owner, +f[5]]);
      });
      mem.villages = { t: Date.now(), d: list };
      store.set('villages', mem.villages);
      return list;
    });
  }

  const cachedSpeeds = () => {
    const c = mem.speeds || store.get('units', null);
    return c && Object.keys(c).length ? (mem.speeds = c) : null;
  };
  function loadUnitSpeeds() {
    const c = cachedSpeeds();
    if (c) return Promise.resolve(c);
    return Promise.resolve($.get('/interface.php?func=get_unit_info')).then((xml) => {
      const speeds = {};
      $(xml).find('config').children().each(function () { speeds[this.nodeName] = parseFloat($(this).find('speed').text()); });
      if (Object.keys(speeds).length) { mem.speeds = speeds; store.set('units', speeds); }
      return speeds;
    }, () => ({}));
  }

  function parseFA($root, coords) {
    const txt = $root.find('#plunder_list').text();
    const re = /\((\d{1,3})\|(\d{1,3})\)/g; let m;
    while ((m = re.exec(txt))) coords.add(`${m[1]}|${m[2]}`);
    let pages = 1, active = 1;
    $root.find('#plunder_list_nav').first().find('a.paged-nav-item, strong').each(function () {
      const n = parseInt($(this).text().replace(/[^\d]/g, ''), 10);
      if (!n) return;
      if (n > pages) pages = n;
      if (this.tagName === 'STRONG') active = n;
    });
    return { pages, active };
  }

  const cachedFA = () => {
    const c = mem.fa || store.get('fa', null);
    if (!c || Date.now() - c.t >= FA_TTL) return null;
    if (!c.set) c.set = new Set(c.d);
    mem.fa = c;
    parseFA($(document), c.set); // was gerade auf der Seite steht, zählt immer mit
    return c;
  };

  // Alle Koordinaten aus dem FA (alle Seiten), 10 Minuten zwischengespeichert
  async function loadFA(progress) {
    const c = cachedFA();
    if (c) return c;
    const coords = new Set();
    const { pages, active } = parseFA($(document), coords);
    // Die offene Seite zählt nur als Seite 1, wenn sie es ist und nicht umsortiert wurde
    const firstDone = active === 1 && !/[?&](order|dir)=/.test(location.search);
    const todo = [];
    for (let p = firstDone ? 1 : 0; p < pages; p++) todo.push(p);
    for (let i = 0; i < todo.length; i++) {
      if (botNow()) throw new Error(BOT_TEXT);
      progress(`Lese Farm-Assistent ${i + 1}/${todo.length} …`, (i + 1) / todo.length);
      if (i) await sleep(300 + Math.random() * 300);
      const html = await $.get(`${linkBase(game_data.village.id)}&screen=am_farm&Farm_page=${todo[i]}`);
      // DOMParser statt $(html): lädt keine Bilder nach, am Handy deutlich schneller
      const $page = $(new DOMParser().parseFromString(html, 'text/html').body);
      if (botIn($page)) throw new Error(BOT_TEXT);
      if (!$page.find('#plunder_list').length) throw new Error('Eine Seite des Farm-Assistenten kam unvollständig an. Bitte nochmal versuchen.');
      parseFA($page, coords);
    }
    mem.fa = { t: Date.now(), set: coords };
    store.set('fa', { t: mem.fa.t, d: Array.from(coords) });
    return mem.fa;
  }

  // ---------- Planung ----------
  function plan(villages, fa, speed, s) {
    const me = +game_data.player.id;
    const sent = getSent();
    const own = villages.filter((v) => v[3] === me);
    const origins = s.origin === 'current' || !own.length
      ? [[+game_data.village.id, +game_data.village.x, +game_data.village.y]]
      : own;
    // Reichweite: Entfernung und Laufzeit zusammen
    const reach = s.maxRun > 0 && speed ? Math.min(s.rMax, s.maxRun / speed) : s.rMax;
    const keep = s.fallback ? MAX_CANDS : 1;
    let inFA = 0, recent = 0;
    let rows = [];
    for (const b of villages) {
      if (b[3] !== 0 || b[4] < s.pMin || b[4] > s.pMax) continue;
      const near = [];
      for (const o of origins) {
        if (Math.abs(b[1] - o[1]) > reach || Math.abs(b[2] - o[2]) > reach) continue;
        const d = dist(b[1], b[2], o[1], o[2]);
        if (d <= reach) near.push({ o, d });
      }
      if (!near.length) continue;
      near.sort((x, y) => x.d - y.d);
      if (near[0].d < s.rMin) continue;
      if (fa.has(`${b[1]}|${b[2]}`)) { inFA++; continue; }
      if (sent[b[0]]) { recent++; continue; }
      rows.push({ id: b[0], x: b[1], y: b[2], pts: b[4], cands: near.slice(0, keep), o: near[0].o, d: near[0].d, run: near[0].d * speed, state: 'open', msg: '' });
    }
    sortRows(rows);
    if (s.perVillage > 0) {
      const cnt = {};
      rows = rows.filter((r) => (cnt[r.o[0]] = (cnt[r.o[0]] || 0) + 1) <= s.perVillage);
    }
    return { rows, inFA, recent, origins: origins.length };
  }
  // nach Herkunftsdorf gruppieren, darin nach Entfernung
  const sortRows = (rows) => rows.sort((a, b) => a.o[0] - b.o[0] || a.d - b.d);

  // ---------- Optik wie Sentinel (Royal Fantasy) ----------
  const TITLE = 'font:700 22px/1.1 Cinzel,"Times New Roman",serif!important;letter-spacing:.06em;background:linear-gradient(180deg,var(--gold-hi),var(--gold) 55%,var(--bronze))!important;-webkit-background-clip:text!important;background-clip:text!important;color:transparent!important;';
  const CSS = `
    .rgr{--paper:#1B1A20;--paper-2:#232129;--gold:#D9A441;--gold-hi:#FFD47A;--bronze:#A87537;--ink:#F7F1E7;--muted:#B8AA96;
      --line-2:rgba(217,164,65,.32);--rule:rgba(247,241,231,.07);--ok:#27C879;--bad:#D94B45;--bad-text:#F07B74;
      --frame:linear-gradient(145deg,#FFD47A,rgba(168,117,55,.3) 38%,rgba(73,50,31,.35) 62%,#D9A441);
      font:14px/1.4 Inter,system-ui,-apple-system,"Segoe UI",sans-serif;font-variant-numeric:tabular-nums;color:var(--ink);text-align:left;}
    .rgr *{box-sizing:border-box;}
    .rgr a{color:var(--gold)!important;text-decoration:none;}
    #popup_box_ranger{width:520px!important;max-width:96vw!important;box-sizing:border-box;
      background:radial-gradient(520px 260px at 80% -10%,rgba(217,164,65,.16),transparent 60%),linear-gradient(180deg,#120E12,#0B0B10 55%)!important;
      border:1px solid rgba(217,164,65,.32)!important;border-radius:16px!important;box-shadow:0 0 0 1px rgba(217,164,65,.12),0 20px 50px rgba(0,0,0,.7)!important;}
    #popup_box_ranger .popup_box_content{padding:14px!important;background:transparent!important;}
    #popup_box_ranger .popup_box_close{filter:invert(1) brightness(1.6);}
    .rgr-list{position:relative;margin:0 0 12px;padding:14px;border-radius:16px;
      background:radial-gradient(600px 240px at 85% -20%,rgba(217,164,65,.16),transparent 60%),linear-gradient(180deg,#120E12,#0B0B10 60%);
      box-shadow:0 0 0 1px rgba(217,164,65,.32),0 16px 40px -18px rgba(0,0,0,.8);}
    .rgr-brand{display:flex;align-items:center;gap:10px;margin-bottom:12px;}
    .rgr-ic{width:38px;height:38px;border-radius:12px;display:grid;place-items:center;font-size:19px;flex:none;border:1px solid var(--line-2);
      background:radial-gradient(circle at 35% 30%,rgba(217,164,65,.3),rgba(73,50,31,.35) 70%);}
    .rgr-title{${TITLE}}
    .rgr-stamp{margin-left:auto;font-size:12px;color:var(--muted);text-align:right;line-height:1.35;}
    .rgr-popup .rgr-stamp{padding-right:22px;}
    .rgr-h{font:600 16px Cinzel,"Times New Roman",serif;letter-spacing:.03em;color:var(--ink);margin:16px 2px 9px;}
    .rgr-card,.rgr-tile,.rgr-table{position:relative;isolation:isolate;background:linear-gradient(170deg,var(--paper-2),var(--paper));border-radius:14px;box-shadow:0 10px 22px -16px rgba(0,0,0,.9);}
    .rgr-card::before,.rgr-tile::before,.rgr-table::before{content:"";position:absolute;inset:0;border-radius:inherit;padding:1px;background:var(--frame);pointer-events:none;z-index:3;opacity:.75;
      -webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask-composite:exclude;}
    .rgr-card{padding:4px 14px;}
    .rgr-card.pad{padding:12px;}
    .rgr-line{display:flex;align-items:center;justify-content:space-between;gap:8px 12px;padding:9px 0;border-top:1px solid var(--rule);flex-wrap:wrap;}
    .rgr-line:first-child{border-top:0;}
    .rgr-lbl{flex:1 1 130px;font-size:14px;}
    .rgr-lbl small{display:block;font-size:12px;color:var(--muted);}
    .rgr-rng{display:flex;align-items:center;gap:7px;color:var(--muted);font-size:12.5px;}
    .rgr input.rgr-n{font:15px Inter,sans-serif;width:72px;min-height:36px;margin:0;padding:6px 9px;text-align:right;background:rgba(0,0,0,.35)!important;color:var(--ink)!important;
      border:1px solid var(--line-2);border-radius:9px;}
    .rgr input.rgr-n:focus{outline:none;border-color:var(--gold);box-shadow:0 0 0 3px rgba(217,164,65,.15);}
    .rgr-chips{display:flex;flex-wrap:wrap;gap:8px;}
    .rgr-chip{display:block;flex:1 1 180px;cursor:pointer;user-select:none;border:1px solid rgba(247,241,231,.16);background:rgba(0,0,0,.28);color:var(--muted);
      border-radius:10px;padding:8px 11px;font-size:12px;line-height:1.35;}
    .rgr-chip:hover{border-color:var(--gold);}
    .rgr-chip:focus-within{box-shadow:0 0 0 3px rgba(217,164,65,.25);}
    .rgr-chip b{display:block;font-size:14px;font-weight:600;color:var(--ink);margin-bottom:3px;}
    .rgr-chip.on{color:var(--ink);border-color:var(--gold);background:linear-gradient(90deg,rgba(217,164,65,.26),rgba(217,164,65,.07));}
    .rgr-chip.on b{color:var(--gold-hi);}
    .rgr-chip input{position:absolute;opacity:0;pointer-events:none;width:0;height:0;}
    .rgr-u{display:inline-flex;align-items:center;gap:4px;margin:2px 8px 0 0;font-size:13px;color:var(--ink);}
    .rgr-u img{width:16px;height:16px;}
    .rgr-muted{color:var(--muted);font-size:12.5px;}
    .rgr-warn{margin-bottom:10px;padding:10px 13px;border-radius:12px;border:1px solid rgba(217,75,69,.55);font-size:12.5px;color:var(--ink);background:linear-gradient(160deg,rgba(217,75,69,.3),#2A1416 60%);}
    .rgr-warn b{color:#fff;}
    .rgr-go{display:block;width:100%;min-height:48px;margin:14px 0 0;padding:8px 14px;cursor:pointer;border-radius:11px;border:1px solid var(--gold);color:#1A1206;text-shadow:none;
      font:700 15px Inter,sans-serif;background:linear-gradient(180deg,var(--gold-hi),var(--gold) 60%,var(--bronze));box-shadow:inset 0 1px 0 rgba(255,255,255,.25);touch-action:manipulation;}
    .rgr-go small{display:block;font:500 12px Inter,sans-serif;}
    .rgr-go:hover{filter:brightness(1.07);}
    .rgr-go:disabled{opacity:.5;cursor:default;filter:none;}
    .rgr-go:focus-visible,.rgr-btn:focus-visible{outline:2px solid var(--gold-hi);outline-offset:2px;}
    .rgr-btn{cursor:pointer;min-height:34px;padding:6px 12px;border-radius:9px;border:1px solid var(--line-2);background:rgba(0,0,0,.3);color:var(--ink);font:500 13px Inter,sans-serif;}
    .rgr-btn:hover{border-color:var(--gold);color:var(--gold-hi);}
    .rgr-status{min-height:20px;margin-top:9px;text-align:center;font-size:13px;color:var(--muted);}
    .rgr-status b{color:var(--gold-hi);}
    .rgr-status.err{color:var(--bad-text);}
    .rgr-tiles{display:grid;grid-template-columns:repeat(4,1fr);gap:9px;}
    .rgr-tile{padding:10px 13px;line-height:1.25;font-size:12.5px;color:var(--muted);}
    .rgr-tile b{display:block;margin-top:3px;font:700 19px Inter,sans-serif;color:var(--ink);}
    .rgr-tile.hi{background:linear-gradient(165deg,rgba(217,164,65,.3),rgba(217,164,65,.1) 55%,var(--paper));}
    .rgr-tile.hi b{color:var(--gold-hi);}
    .rgr-bar{height:8px;margin:12px 0;border-radius:99px;overflow:hidden;background:rgba(0,0,0,.45);border:1px solid var(--line-2);}
    .rgr-bar i{display:block;height:100%;width:0;background:linear-gradient(180deg,var(--gold-hi),var(--gold) 60%,var(--bronze));transition:width .15s;}
    .rgr-tools{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:10px 0;}
    .rgr-tools .rgr-muted{flex:1 1 180px;}
    .rgr-table{overflow:hidden;}
    .rgr-table table{width:100%;border-collapse:collapse;background:none!important;margin:0;}
    .rgr-table th{font:600 11px Inter,sans-serif!important;text-transform:uppercase;letter-spacing:.07em;color:var(--gold)!important;text-align:left;padding:10px 12px;background:none!important;border:0;}
    .rgr-table td{padding:7px 12px;border:0;border-top:1px solid var(--rule);background:none!important;color:var(--ink);white-space:nowrap;vertical-align:middle;}
    .rgr-table .r{text-align:right;}
    .rgr-table .f{text-align:center;width:52px;}
    .rgr-table .rgr-send{display:inline-block;cursor:pointer;margin:auto;}
    .rgr-table tr.rgr-o td{background:rgba(217,164,65,.1)!important;color:var(--gold-hi);font-weight:600;font-size:13px;}
    .rgr-table tr.rgr-next td{background:rgba(217,164,65,.17)!important;}
    .rgr-table tr.rgr-off td{opacity:.65;}
    .rgr-table tr.rgr-off td.rgr-why{opacity:1;color:var(--bad-text);white-space:normal;font-size:12.5px;}
    .rgr-empty{padding:18px;text-align:center;color:var(--muted);}
    @media (max-width:560px){
      .rgr-tiles{grid-template-columns:1fr 1fr;}
      .rgr-list{padding:11px;}
      .rgr-table td{padding:9px 8px;} .rgr-table th{padding:9px 8px;letter-spacing:.03em;}
      .rgr input.rgr-n{font-size:16px;}
    }`;

  function addStyle() {
    $('#bfx-css, #rgr-css').remove();
    $('<style id="rgr-css">').text(CSS).appendTo('head');
    if (!document.getElementById('rgr-font')) {
      $('<link id="rgr-font" rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Cinzel:wght@600;700&family=Inter:wght@400;500;600;700&display=swap">').appendTo('head');
    }
  }
  const brand = (right) => `<div class="rgr-brand"><span class="rgr-ic">🏹</span><span class="rgr-title">Ranger</span><span class="rgr-stamp">${right}</span></div>`;

  // ---------- Einstellungsfenster ----------
  const dialogOpen = () => $('#popup_box_ranger').length > 0;

  function openDialog() {
    const s = settings();
    const tpl = readTemplates();
    if (!tpl[s.template]) s.template = tpl.a ? 'a' : 'b';
    const n = (id, val) => `<input id="${id}" class="rgr-n" type="text" inputmode="decimal" autocomplete="off" value="${esc(val)}">`;
    const chip = (type, name, val, on, title, hint) => `<label class="rgr-chip${on ? ' on' : ''}"><input type="${type}" name="${name}" value="${val}"${on ? ' checked' : ''}><b>${title}</b>${hint}</label>`;
    const tplChips = ['a', 'b'].filter((k) => tpl[k])
      .map((k) => chip('radio', 'rgr_tpl', k, s.template === k, `Vorlage ${k.toUpperCase()}`, unitsHtml(tpl[k].units))).join('');
    const bad = wrongFilters();

    const html = `<div class="rgr rgr-popup">
      ${brand(`v${VERSION}<br>by Maltox`)}
      ${bad.length ? `<div class="rgr-warn"><b>FA-Filter prüfen:</b> Der Farm-Assistent blendet gerade Dörfer aus, Ranger hält sie dann für neu. Bitte umstellen: ${bad.map(esc).join(' · ')}</div>` : ''}
      <div class="rgr-h">Herkunft</div>
      <div class="rgr-card pad"><div class="rgr-chips">
        ${chip('radio', 'rgr_origin', 'nearest', s.origin !== 'current', 'Nächstes eigenes Dorf', 'Jedes Ziel vom nächstgelegenen Dorf')}
        ${chip('radio', 'rgr_origin', 'current', s.origin === 'current', 'Nur aktuelles Dorf', `${game_data.village.x}|${game_data.village.y}`)}
        ${chip('checkbox', 'rgr_fallback', '1', s.fallback, 'Ausweichen bei Truppenmangel', 'Hat ein Dorf keine Truppen mehr, übernimmt das nächste in Reichweite')}
      </div></div>
      <div class="rgr-h">Suchbereich</div>
      <div class="rgr-card">
        <div class="rgr-line"><span class="rgr-lbl">Entfernung<small>Felder</small></span><span class="rgr-rng">${n('rgr_rmin', s.rMin)}bis${n('rgr_rmax', s.rMax)}</span></div>
        <div class="rgr-line"><span class="rgr-lbl">Punkte</span><span class="rgr-rng">${n('rgr_pmin', s.pMin)}bis${n('rgr_pmax', s.pMax)}</span></div>
        <div class="rgr-line"><span class="rgr-lbl">Max. Laufzeit<small>Minuten, 0 = egal</small></span><span class="rgr-rng">${n('rgr_maxrun', s.maxRun)}</span></div>
        <div class="rgr-line"><span class="rgr-lbl">Max. Ziele je Dorf<small>0 = unbegrenzt</small></span><span class="rgr-rng">${n('rgr_per', s.perVillage)}</span></div>
      </div>
      <div class="rgr-h">Vorlage</div>
      <div class="rgr-card pad"><div class="rgr-chips">${tplChips || '<span class="rgr-muted">Keine FA-Vorlagen gefunden.</span>'}</div></div>
      <button type="button" class="rgr-go" id="rgr_go">Barbaren suchen</button>
      <div class="rgr-status" id="rgr_status"></div>
    </div>`;

    addStyle();
    Dialog.show('ranger', html);
    const $box = $('.rgr-popup');
    let timer = null;
    const later = () => { clearTimeout(timer); timer = setTimeout(() => preview(tpl), 150); };
    $box.on('change', 'input[type="radio"], input[type="checkbox"]', () => {
      $box.find('.rgr-chip').each(function () { $(this).toggleClass('on', $(this).find('input').prop('checked')); });
      later();
    });
    $box.on('input', '.rgr-n', later);
    $box.on('keydown', '.rgr-n', (e) => { if ((e.keyCode || e.which) === 13) { e.preventDefault(); $('#rgr_go').trigger('click'); } });
    $('#rgr_go').on('click', () => run(tpl));
    preview(tpl);
  }

  function readForm() {
    const s = settings();
    const pair = (a, b, dMax) => {
      const x = num($(a).val(), 0), y = num($(b).val(), dMax);
      return x > y ? [y, x] : [x, y];
    };
    s.origin = $('input[name="rgr_origin"]:checked').val() || 'nearest';
    s.fallback = $('input[name="rgr_fallback"]').prop('checked');
    [s.rMin, s.rMax] = pair('#rgr_rmin', '#rgr_rmax', DEFAULTS.rMax);
    [s.pMin, s.pMax] = pair('#rgr_pmin', '#rgr_pmax', 99999);
    s.maxRun = Math.max(0, num($('#rgr_maxrun').val(), 0));
    s.perVillage = Math.max(0, Math.floor(num($('#rgr_per').val(), 0)));
    s.template = $('input[name="rgr_tpl"]:checked').val() || 'a';
    delete s.unit; // v2: Einheit für die Laufzeit, kommt jetzt aus der Vorlage
    return s;
  }

  // Trefferzahl beim Einstellen – nur aus schon geladenen Daten, nie mit einer Anfrage
  let running = false;
  function preview(tpl) {
    if (running || !dialogOpen()) return;
    const villages = cachedVillages(), speeds = cachedSpeeds(), fa = cachedFA();
    if (!villages || !speeds || !fa) return;
    const s = readForm();
    const t = tpl[s.template];
    const res = plan(villages, fa.set, t ? templateSpeed(t.units, speeds) : 0, s);
    $('#rgr_status').removeClass('err').html(`<b>${fmtNum(res.rows.length)}</b> neue Barbaren mit diesen Einstellungen`);
  }

  async function run(tpl) {
    if (running) return;
    const s = readForm();
    const t = tpl[s.template];
    const status = (txt, err) => $('#rgr_status').toggleClass('err', !!err).text(txt);
    if (!t) { status('Keine FA-Vorlage gefunden.', true); return; }
    if (!Object.keys(t.units).length) { status(`Vorlage ${s.template.toUpperCase()} ist leer – bitte im FA Truppen eintragen.`, true); return; }
    if (botNow()) { status(BOT_TEXT, true); botAsk(() => status('Weiter geht’s – bitte nochmal suchen.')); return; }
    store.set('settings', s);
    running = true;
    $('#rgr_go').prop('disabled', true);
    try {
      status('Lade Dorfdaten …');
      const [villages, speeds] = await Promise.all([loadVillages(), loadUnitSpeeds()]);
      const fa = await loadFA((txt) => status(txt));
      const speed = templateSpeed(t.units, speeds);
      if (!speed && s.maxRun > 0) UI.InfoMessage('Laufzeiten konnten nicht geladen werden – die maximale Laufzeit wird ignoriert.');
      const res = plan(villages, fa.set, speed, s);
      Dialog.close();
      startList(res, s, t, speed, fa.t);
    } catch (e) {
      status(e && e.message ? e.message : 'Daten konnten nicht geladen werden. Bitte nochmal versuchen.', true);
    } finally {
      running = false;
      $('#rgr_go').prop('disabled', false);
    }
  }

  // ---------- Sendeliste ----------
  let L = null; // aktuelle Liste
  let busy = false;
  let lastClick = 0;

  const nextRow = () => (L && !L.stopped ? L.rows.find((r) => r.state === 'open') : null);

  function closeList() {
    L = null;
    $('.rgr-list, .bfx-list').remove();
    $(document).off('keydown.bfx keydown.ranger');
  }

  function startList(res, s, t, speed, faTime) {
    closeList();
    L = { rows: res.rows, s, t, speed, total: res.rows.length, sent: 0, errors: 0, empty: {}, stopped: false };
    const K = s.template.toUpperCase();
    const tile = (k, v, hi, id) => `<div class="rgr-tile${hi ? ' hi' : ''}">${k}<b${id ? ` id="${id}"` : ''}>${v}</b></div>`;
    addStyle();
    $('#content_value').prepend(`<div class="rgr rgr-list">
      ${brand(`Vorlage ${K}<br>${unitsHtml(t.units)}`)}
      <div class="rgr-tiles">
        ${tile('Offen', fmtNum(L.total), true, 'rgr_open')}
        ${tile('Geschickt', 0, false, 'rgr_sent')}
        ${tile('Schon im FA', fmtNum(res.inFA))}
        ${tile('Unterwegs', fmtNum(res.recent))}
      </div>
      ${L.total ? '<button type="button" class="rgr-go" id="rgr_next"></button><div class="rgr-bar"><i></i></div>' : ''}
      <div class="rgr-tools">
        <span class="rgr-muted">FA-Stand ${fmtClock(faTime)}${L.total ? ' · Klick oder Enter = ein Angriff' : ''}</span>
        <button type="button" class="rgr-btn" id="rgr_set">Einstellungen</button>
        <button type="button" class="rgr-btn" id="rgr_reload" title="Farm-Assistent neu einlesen">Neu einlesen</button>
        ${L.total ? '<button type="button" class="rgr-btn" id="rgr_copy">Koordinaten</button>' : ''}
        <button type="button" class="rgr-btn" id="rgr_close">Schließen</button>
      </div>
      <div class="rgr-table" id="rgr_table"></div>
    </div>`);

    $('#rgr_next').on('click', () => send(nextRow()));
    $('#rgr_table').on('click', '.rgr-send', function (e) {
      e.preventDefault();
      const id = +$(this).closest('tr').attr('data-t');
      send(L && L.rows.find((r) => r.id === id));
    });
    $(document).on('keydown.ranger', (e) => {
      if ((e.keyCode || e.which) !== 13 || dialogOpen()) return;
      if ($(e.target).is('input, textarea, select, a, button') && e.target.id !== 'rgr_next') return;
      const r = nextRow();
      if (r) { e.preventDefault(); send(r); }
    });
    $('#rgr_close').on('click', closeList);
    $('#rgr_set').on('click', openDialog);
    $('#rgr_reload').on('click', () => {
      mem.fa = null; store.del('fa');
      openDialog();
      $('#rgr_go').trigger('click');
    });
    $('#rgr_copy').on('click', () => {
      const coords = L.rows.map((r) => `${r.x}|${r.y}`).join(' ');
      const ask = () => prompt('Koordinaten:', coords);
      if (navigator.clipboard) navigator.clipboard.writeText(coords).then(() => UI.SuccessMessage('Koordinaten kopiert'), ask);
      else ask();
    });
    drawTable();
    drawHead();
  }

  function drawTable() {
    const link = `${linkBase(game_data.village.id)}&screen=info_village&id=`;
    const cls = `farm_icon farm_icon_${L.s.template}`;
    let lastO = null;
    const line = (r) => {
      let head = '';
      if (r.state === 'open' && r.o[0] !== lastO) {
        lastO = r.o[0];
        head = `<tr class="rgr-o" data-o="${r.o[0]}"><td colspan="5">von ${r.o[1]}|${r.o[2]}</td></tr>`;
      }
      const target = `<td><a href="${link}${r.id}">${r.x}|${r.y}</a></td><td class="r">${fmtNum(r.pts)}</td>`;
      if (r.state !== 'open') return `<tr class="rgr-off" data-t="${r.id}">${target}<td colspan="3" class="rgr-why">${esc(r.msg)}</td></tr>`;
      return `${head}<tr data-t="${r.id}" data-from="${r.o[0]}">${target}<td class="r">${r.d.toFixed(1)}</td><td class="r">${r.run ? fmtTime(r.run) : '–'}</td>
        <td class="f"><a href="#" class="rgr-send ${cls}" title="Mit Vorlage ${L.s.template.toUpperCase()} angreifen"></a></td></tr>`;
    };
    const open = L.rows.filter((r) => r.state === 'open'), off = L.rows.filter((r) => r.state !== 'open');
    $('#rgr_table').html(L.rows.length
      ? `<table><thead><tr><th>Ziel</th><th class="r">Punkte</th><th class="r">Felder</th><th class="r">Laufzeit</th><th class="f">${L.s.template.toUpperCase()}</th></tr></thead><tbody>${open.map(line).join('')}${off.map(line).join('')}</tbody></table>`
      : `<div class="rgr-empty">${L.total ? 'Alle Barbaren angegriffen. Nach der Ankunft stehen sie im Farm-Assistenten.' : 'Keine neuen Barbaren im Suchbereich. Größere Entfernung oder andere Punkte versuchen.'}</div>`);
  }

  function drawHead() {
    const open = L.rows.filter((r) => r.state === 'open').length;
    const r = nextRow();
    $('#rgr_open').text(fmtNum(open));
    $('#rgr_sent').text(fmtNum(L.sent));
    $('.rgr-bar i').css('width', `${L.total ? (100 * (L.total - open)) / L.total : 0}%`);
    $('#rgr_next').prop('disabled', !r).html(r
      ? `Nächster Angriff<small>${r.o[1]}|${r.o[2]} → ${r.x}|${r.y}</small>`
      : L.stopped ? 'Angehalten<small>Bitte Seite prüfen und Ranger neu starten</small>'
        : L.rows.length ? 'Fertig<small>Übrige Ziele stehen unten mit Grund</small>' : 'Fertig<small>Alles angegriffen</small>');
    $('#rgr_table tr.rgr-next').removeClass('rgr-next');
    if (r) $(`#rgr_table tr[data-t="${r.id}"]`).addClass('rgr-next');
  }

  // Dorf leer: seine übrigen Ziele an das nächste Dorf in Reichweite geben, statt lauter Fehler zu schicken
  function originEmpty(id) {
    const s = L.s;
    L.empty[id] = true;
    const count = {};
    if (s.perVillage > 0) L.rows.forEach((r) => { if (r.state === 'open') count[r.o[0]] = (count[r.o[0]] || 0) + 1; });
    L.rows.forEach((r) => {
      if (r.state !== 'open' || r.o[0] !== id) return;
      const c = r.cands.find((x) => !L.empty[x.o[0]] && !(s.perVillage > 0 && (count[x.o[0]] || 0) >= s.perVillage));
      if (c) {
        r.o = c.o; r.d = c.d; r.run = c.d * L.speed;
        count[c.o[0]] = (count[c.o[0]] || 0) + 1;
      } else {
        r.state = 'off'; r.msg = 'Keine Truppen in Reichweite';
      }
    });
    sortRows(L.rows);
  }

  function stopList(msg) {
    L.stopped = true;
    UI.ErrorMessage(msg, 8000);
    drawHead();
  }

  // Nach gelöstem Rätsel mit derselben Liste weitermachen
  function resumeList() {
    if (!L) return;
    L.stopped = false; L.errors = 0;
    drawTable(); drawHead();
  }

  function send(r) {
    const now = Date.now();
    if (!L || L.stopped || !r || r.state !== 'open' || busy || now - lastClick < 200) return;
    if (botNow()) { stopList(BOT_TEXT); botAsk(resumeList); return; }
    busy = true; lastClick = now;
    const list = L, origin = r.o[0];
    let done = false;
    const finish = (fn) => {
      if (done) return;
      done = true; busy = false;
      clearTimeout(timer);
      if (L === list) fn();
    };
    // Keine Antwort: nicht ewig blockieren, das Ziel aber auch nicht doppelt schicken
    const timer = setTimeout(() => finish(() => {
      r.state = 'off'; r.msg = 'Keine Antwort – bitte prüfen, ob der Angriff läuft';
      drawTable(); drawHead();
    }), 15000);

    const base = (window.Accountmanager && Accountmanager.send_units_link)
      || `${linkBase(game_data.village.id)}&screen=am_farm&mode=farm&ajaxaction=farm&json=1&h=${game_data.csrf}`;
    TribalWars.post(
      base.replace(/village=(\d+)/, `village=${origin}`),
      null,
      { target: r.id, template_id: list.t.id, source: origin },
      (res) => {
        markSent(r.id, r.run);
        finish(() => {
          UI.SuccessMessage((res && typeof res.success === 'string' && res.success) || `Angriff auf ${r.x}|${r.y} geschickt`);
          L.sent++; L.errors = 0;
          L.rows.splice(L.rows.indexOf(r), 1);
          // Meldet das Spiel die übrigen Truppen mit, leere Dörfer gleich auslassen
          const left = res && res.current_units;
          const short = left && typeof left === 'object'
            && Object.keys(L.t.units).some((u) => left[u] !== undefined && +left[u] < L.t.units[u]);
          if (short) { originEmpty(origin); drawTable(); } else {
            $(`#rgr_table tr[data-t="${r.id}"]`).remove();
            if (!$(`#rgr_table tr[data-from="${origin}"]`).length) $(`#rgr_table tr.rgr-o[data-o="${origin}"]`).remove();
            if (!L.rows.length) drawTable();
          }
          drawHead();
        });
      },
      (err) => finish(() => {
        const msg = typeof err === 'string' ? err.trim() : '';
        if (!msg || botNow()) { stopList('Ranger hat angehalten: Der Server hat unerwartet geantwortet. Bitte prüfen, ob ein Bot-Rätsel offen ist, und danach neu starten.'); botAsk(resumeList); return; }
        if (/einheiten|truppen/i.test(msg)) {
          originEmpty(origin);
          UI.InfoMessage(`${msg} – ${r.state === 'open' ? `${r.x}|${r.y} übernimmt jetzt ${r.o[1]}|${r.o[2]}` : 'kein anderes Dorf in Reichweite'}`);
        } else {
          r.state = 'off'; r.msg = msg;
          UI.ErrorMessage(msg);
          if (++L.errors >= 3) { drawTable(); stopList('Ranger hat angehalten: Der Server hat dreimal hintereinander abgelehnt. Bitte Meldungen prüfen und neu starten.'); return; }
        }
        drawTable(); drawHead();
      })
    );
  }

  openDialog();
})();
