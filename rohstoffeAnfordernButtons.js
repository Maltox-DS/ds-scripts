/*
 * Collector by Maltox (vormals „Rohstoffe anfordern“) – Rohstoffe aus eigenen Dörfern anfordern, Buttons im Hauptgebäude und Adelshof (Version 1.27)
 * Wird vom Tampermonkey-Loader rohstoffeAnfordern.user.js geladen:
 *   https://cdn.jsdelivr.net/gh/Maltox-DS/ds-scripts@main/rohstoffeAnfordernButtons.js
 * Oder über die Schnellleiste (auch am Handy) – auf jeder Seite, öffnet dann ein Auswahlfenster:
 *   javascript:$.getScript('https://cdn.jsdelivr.net/gh/Maltox-DS/ds-scripts@main/rohstoffeAnfordernButtons.js');void 0;
 */

/*
 * Nicht von InnoGames freigegeben – Nutzung auf eigenes Risiko.
 * Das Skript fügt nur Buttons ein. Jede Anforderung wird per eigenem Klick verschickt
 * (eine Anforderung = ein Lieferdorf = ein Klick), nichts läuft automatisch.
 */
(function () {
  'use strict';

  var DEBUG = false; // auf true setzen für Diagnose-Ausgaben in der Konsole (F12)

  var w = window;
  if (!w.game_data || !w.jQuery) return;

  // Selbst-Update: Wurde das Skript über @main gestartet (Schnellleiste), kann jsDelivr bis zu 12 h einen alten
  // Stand liefern. Dann wird der neueste Commit bei GitHub erfragt und genau dieser Stand nachgeladen.
  // Über einen Commit-Hash geladen (Tampermonkey-Loader oder dieses Nachladen) läuft es direkt.
  var mySrc = (document.currentScript && document.currentScript.src) || '';
  if (!w.__rohAnfFresh && !w.__rohAnfLoaded && /ds-scripts@(?![0-9a-f]{40}\/)/.test(mySrc)) {
    w.__rohAnfFresh = true;
    var CDN = 'https://cdn.jsdelivr.net/gh/Maltox-DS/ds-scripts@', FILE = '/rohstoffeAnfordernButtons.js';
    var again = function () { w.jQuery.getScript(mySrc || CDN + 'main' + FILE); };
    var loadSha = function (sha) { w.jQuery.getScript(CDN + sha + FILE).fail(again); };
    var cached = null;
    try { cached = JSON.parse(localStorage.getItem('rohAnf_sha') || 'null'); } catch (e) { /* egal */ }
    if (cached && cached.sha && Date.now() - cached.t < 5 * 60 * 1000) { loadSha(cached.sha); return; }
    w.jQuery.ajax({ url: 'https://api.github.com/repos/Maltox-DS/ds-scripts/commits/main', dataType: 'json', timeout: 4000 })
      .done(function (c) {
        if (c && /^[0-9a-f]{40}$/.test(c.sha)) {
          try { localStorage.setItem('rohAnf_sha', JSON.stringify({ sha: c.sha, t: Date.now() })); } catch (e) { /* egal */ }
          loadSha(c.sha);
        } else again();
      })
      .fail(again);
    return;
  }
  // Schon geladen (z. B. Schnellleiste ein zweites Mal angetippt): nur das Auswahlfenster öffnen
  if (w.__rohAnfLoaded) { if (typeof w.__rohAnfStart === 'function') w.__rohAnfStart(); return; }
  w.__rohAnfLoaded = true;
  var $ = w.jQuery;
  var gd = w.game_data;
  var screen = gd.screen;

  var BNAME = { main: 'Hauptgebäude', barracks: 'Kaserne', stable: 'Stall', garage: 'Werkstatt', church: 'Kirche', church_f: 'Erste Kirche',
    watchtower: 'Wachturm', snob: 'Adelshof', smith: 'Schmiede', place: 'Versammlungsplatz', statue: 'Statue', market: 'Marktplatz',
    wood: 'Holzfäller', stone: 'Lehmgrube', iron: 'Eisenmine', farm: 'Bauernhof', storage: 'Speicher', hide: 'Versteck', wall: 'Wall' };
  var RES = ['wood', 'stone', 'iron'];
  var RES_DE = { wood: 'Holz', stone: 'Lehm', iron: 'Eisen' };
  var KEY = 'rohAnf_' + gd.world + '_' + gd.player.id;
  var SNOB_COST = { wood: 40000, stone: 50000, iron: 50000 };
  var COIN_FALLBACK = { wood: 28000, stone: 30000, iron: 25000 };

  // ---------- Hilfsfunktionen ----------
  function dbg() { if (DEBUG) try { console.log.apply(console, ['[RohAnf]'].concat([].slice.call(arguments))); } catch (e) { /* egal */ } }
  function load(k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* egal */ } }
  function num(t) { var n = parseInt(String(t == null ? '' : t).replace(/[^\d]/g, ''), 10); return isNaN(n) ? 0 : n; }
  function dez(x) { return (Math.round(x * 100) / 100).toLocaleString('de-DE', { maximumFractionDigits: 2 }); }
  function fmt(n) { return Number(n || 0).toLocaleString('de-DE'); }
  // Logo (Händlerkarren) direkt eingebettet, damit kein weiterer Abruf nötig ist; groß liegt es in collector-logo.png
  var LOGO = 'data:image/webp;base64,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';
  function icon(r) { return '<span class="icon header ' + r + '"></span>'; }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function zero() { return { wood: 0, stone: 0, iron: 0 }; }
  function total(o) { return o.wood + o.stone + o.iron; }
  function resCells(o, bold) {
    return RES.map(function (r) {
      var v = fmt(o[r]);
      return '<td style="white-space:nowrap">' + icon(r) + (bold ? '<b>' + v + '</b>' : v) + '</td>';
    }).join('');
  }
  function msg(type, text) { if (w.UI && w.UI[type]) w.UI[type](text); }
  // HTML einer Spielseite sicher parsen (ohne Skripte auszuführen)
  function dom(html) { return $('<div>').append($.parseHTML(String(html))); }

  var cfg = $.extend({ reserve: 5000, merchantCap: 1000, deductStock: true, targetReserve: true }, load(KEY + '_cfg', {}));
  function saveCfg() { save(KEY + '_cfg', cfg); }

  // ---------- Weltkonfiguration (Münzkosten) ----------
  var coinPromise = null;
  function getCoin() {
    if (coinPromise) return coinPromise;
    var cached = load(KEY + '_coin2', null);
    if (cached && cached.t && Date.now() - cached.t < 7 * 864e5) { coinPromise = $.Deferred().resolve(cached).promise(); return coinPromise; }
    coinPromise = $.get('/interface.php?func=get_config').then(function (xml) {
      var $x = $(xml), c = { cost: $.extend({}, COIN_FALLBACK), isCoin: true, t: Date.now() };
      RES.forEach(function (r) { var v = num($x.find('snob coin_' + r).text()); if (v > 0) c.cost[r] = v; });
      var gold = $x.find('snob gold').text();
      if (gold !== '') c.isCoin = gold === '1';
      c.speed = parseFloat($x.find('config > speed').first().text()) || 1;
      save(KEY + '_coin2', c);
      return c;
    }, function () { return $.Deferred().resolve({ cost: $.extend({}, COIN_FALLBACK), isCoin: true, speed: 1 }).promise(); });
    return coinPromise;
  }

  // ---------- Gebäudeinfos (Basiskosten + Faktoren) für mehrere Stufen ----------
  var binfoPromise = null;
  function getBuildingInfo() {
    if (binfoPromise) return binfoPromise;
    var cached = load(KEY + '_binfo', null);
    if (cached && cached.t && Date.now() - cached.t < 7 * 864e5) { binfoPromise = $.Deferred().resolve(cached.b).promise(); return binfoPromise; }
    binfoPromise = $.get('/interface.php?func=get_building_info').then(function (xml) {
      var b = {};
      $(xml).find('config').children().each(function () {
        var $e = $(this), o = { max: num($e.children('max_level').text()) };
        RES.forEach(function (r) {
          o[r] = parseFloat($e.children(r).text()) || 0;
          o[r + 'F'] = parseFloat($e.children(r + '_factor').text()) || 1;
        });
        b[this.nodeName] = o;
      });
      save(KEY + '_binfo', { t: Date.now(), b: b });
      return b;
    }, function () { return $.Deferred().resolve(null).promise(); });
    return binfoPromise;
  }
  function levelCost(bi, L) {
    var c = {};
    RES.forEach(function (r) { c[r] = Math.round(bi[r] * Math.pow(bi[r + 'F'], L - 1)); });
    return c;
  }
  // Kosten eines Gebäude-Postens von Stufe "from" bis "to" (erste Stufe = Kosten aus dem Spiel)
  function itemCost(it, binfo) {
    var c = $.extend({}, it.baseCost), bi = binfo && binfo[it.bid];
    if (bi) for (var L = it.from + 1; L <= it.to; L++) {
      var lc = levelCost(bi, L);
      RES.forEach(function (r) { c[r] += lc[r]; });
    }
    return c;
  }

  // =====================================================================
  // Buttons einfügen
  // =====================================================================
  function buildingCost(id, $row) {
    var bm = w.BuildingMain && w.BuildingMain.buildings;
    var b = bm && bm[id];
    var name = '', level = 0, c = null;
    if (b && b.wood != null && b.stone != null && b.iron != null) {
      c = { wood: num(b.wood), stone: num(b.stone), iron: num(b.iron) };
      name = b.name || '';
      level = num(b.level_next);
    }
    if (!c) {
      var $all = $row.find('[data-cost]');
      if ($all.length < 3) return null;
      c = {};
      RES.forEach(function (r, i) {
        var $c = $row.find('.cost_' + r + '[data-cost]');
        if (!$c.length) $c = $all.eq(i);
        var a = $c.attr('data-cost');
        c[r] = a != null && a !== '' ? num(a) : num($c.text());
      });
    }
    if (!total(c)) return null;
    if (!name) name = $.trim($row.find('td').first().find('a').filter(function () { return $.trim($(this).text()) !== ''; }).first().text()) || id;
    if (!level) {
      var mb = $row.children('td').last().prev().text().match(/Stufe\s*(\d+)/) || $row.find('a.btn, .btn-build').text().match(/Stufe\s*(\d+)/);
      if (mb) level = num(mb[1]);
      else { var ml = $row.children('td').first().text().match(/Stufe\s*(\d+)/); if (ml) level = num(ml[1]) + 1; }
    }
    return { label: name + (level ? ' Stufe ' + level : ''), name: name, bid: id, from: level, to: level, baseCost: c, cost: $.extend({}, c) };
  }

  // ---------- Styles (einmalig) ----------
  function css() {
    if (document.getElementById('ra_css')) return;
    var st = document.createElement('style');
    st.id = 'ra_css';
    // Optik wie Sentinel (Royal Fantasy): dunkel, Gold, Cinzel für Titel, Inter für Text
    var F = 'Inter,system-ui,-apple-system,"Segoe UI",sans-serif', G = 'Cinzel,"Times New Roman",serif';
    st.textContent = [
      // Hauptgebäude: Spalte "Anfordern"
      '#buildings .ra-col{text-align:center;white-space:nowrap;width:1%;padding:0 6px}',
      '#buildings a.ra-req{display:inline-block;font:600 12px ' + F + ';padding:4px 11px;border-radius:999px;background:linear-gradient(180deg,#FFD47A,#D9A441 60%,#A87537);color:#1A1206!important;text-decoration:none!important;border:1px solid #A87537;box-shadow:inset 0 1px 0 rgba(255,255,255,.3)}',
      '#buildings a.ra-req:hover{filter:brightness(1.08)}',
      '#buildings .ra-na{color:#8a7a58;font:11px ' + F + ';cursor:default}',
      '#buildings .ra-plus{display:inline-block;width:16px;height:16px;line-height:15px;margin-left:4px;border-radius:50%;background:#D9A441;color:#1A1206!important;font:700 13px ' + F + ';text-align:center;text-decoration:none!important;vertical-align:1px}',
      '.ra-link{display:inline-flex;align-items:center;gap:5px;font-weight:bold;cursor:pointer}',
      '.ra-link img{width:16px;height:16px}',
      // Adelshof: Leiste
      '#ra_snobbar{position:relative;isolation:isolate;margin:8px 0 12px;max-width:680px;background:radial-gradient(700px 220px at 80% -20%,rgba(217,164,65,.16),transparent 60%),linear-gradient(180deg,#1A1410 0%,#0B0B10 60%);border-radius:16px;box-shadow:0 0 0 1px rgba(217,164,65,.10),0 14px 34px -14px rgba(0,0,0,.8);font:13px/1.4 ' + F + ';color:#F7F1E7;font-variant-numeric:tabular-nums}',
      '#ra_snobbar .ra-sb-head{display:flex;justify-content:space-between;align-items:center;padding:13px 14px 4px;font:700 16px/1 ' + G + ';letter-spacing:.05em}',
      '#ra_snobbar .ra-sb-head > span{display:flex;align-items:center;gap:9px;color:#FFD47A}',
      '#ra_snobbar .ra-sb-head b{background:linear-gradient(180deg,#FFD47A,#D9A441 55%,#A87537);-webkit-background-clip:text;background-clip:text;color:transparent}',
      '#ra_snobbar .ra-sb-head > span::before{content:""}',
      '#ra_snobbar .ra-free{font:600 12px ' + F + ';color:#D9A441!important;text-decoration:none!important}',
      '#ra_snobbar .ra-sb-body{display:flex;gap:10px;padding:10px 14px;flex-wrap:wrap}',
      '#ra_snobbar .ra-sc{flex:1 1 260px;background:linear-gradient(160deg,#232129,#1B1A20 60%,#15151B);border:1px solid rgba(217,164,65,.16);border-radius:12px;padding:11px 12px;display:flex;flex-direction:column;gap:10px}',
      '#ra_snobbar .ra-sc-t{display:flex;align-items:center;gap:7px;font-size:14px}',
      '#ra_snobbar .ra-sc-t b{font-weight:600}',
      '#ra_snobbar .ra-sc-t img{width:18px;height:18px}',
      '#ra_snobbar .ra-badge{margin-left:auto;font-size:11px;padding:2px 8px;border-radius:999px;background:rgba(217,164,65,.14);color:#D9A441;border:1px solid rgba(217,164,65,.35)}',
      '#ra_snobbar .ra-badge.ok{background:rgba(39,200,121,.12);color:#27C879;border-color:rgba(39,200,121,.35)}',
      '#ra_snobbar .ra-sc-row{display:flex;align-items:center;gap:12px;flex-wrap:wrap}',
      '#ra_snobbar .ra-step{display:inline-flex;align-items:center;background:#232129;border:1px solid rgba(217,164,65,.30);border-radius:10px;overflow:hidden}',
      '#ra_snobbar .ra-step a{width:30px;line-height:30px;text-align:center;color:#B8AA96;font-size:16px;text-decoration:none!important}',
      '#ra_snobbar .ra-step a:hover{background:rgba(217,164,65,.16);color:#F7F1E7}',
      '#ra_snobbar .ra-step input{width:46px;border:0;background:transparent;color:#F7F1E7;text-align:center;font:700 16px ' + F + ';-moz-appearance:textfield;outline:none}',
      '#ra_snobbar .ra-step input::-webkit-inner-spin-button{-webkit-appearance:none;margin:0}',
      '#ra_snobbar .ra-sc-cost{display:flex;gap:10px;color:#B8AA96;font-size:12px;white-space:nowrap}',
      '#ra_snobbar .ra-sc-foot{text-align:right}',
      '#ra_snobbar .ra-sb-note{padding:0 14px 11px;color:#857a68;font-size:11px}',
      '#ra_snobbar a.btn,#ra-ov a.btn{display:inline-block;background:rgba(0,0,0,.25)!important;background-image:none!important;color:#F7F1E7!important;border:1px solid rgba(217,164,65,.30)!important;border-radius:9px!important;font:600 13px ' + F + '!important;padding:7px 13px;text-decoration:none!important;box-shadow:none!important;text-shadow:none!important}',
      '#ra_snobbar a.btn:hover,#ra-ov a.btn:hover{border-color:#D9A441!important;color:#FFD47A!important}',
      '#ra_snobbar a.btn.ra-go,#ra-ov a.btn.btn-confirm-yes,#ra .ra-pk a.btn.ra-pgo{background:linear-gradient(180deg,#FFD47A,#D9A441 60%,#A87537)!important;color:#1A1206!important;border-color:#D9A441!important;box-shadow:inset 0 1px 0 rgba(255,255,255,.25)!important}',
      '#ra_snobbar a.btn.ra-go:hover,#ra-ov a.btn.btn-confirm-yes:hover,#ra .ra-pk a.btn.ra-pgo:hover{filter:brightness(1.08);box-shadow:inset 0 1px 0 rgba(255,255,255,.25),0 0 18px -4px rgba(217,164,65,.7)!important}',
      // Fenster (eigenes Overlay statt Spielfenster)
      '#ra-ov{position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,.62);display:flex;align-items:flex-start;justify-content:center;overflow:auto;padding:24px 10px;font:14px/1.4 ' + F + ';font-variant-numeric:tabular-nums;color:#F7F1E7}',
      '#ra-ov *{box-sizing:border-box}',
      '#ra-ov .ra-w{position:relative;isolation:isolate;border-radius:18px;width:100%;max-width:700px;box-shadow:0 0 0 1px rgba(217,164,65,.10),0 24px 60px -18px rgba(0,0,0,.9);background:radial-gradient(900px 300px at 75% -12%,rgba(217,164,65,.16),transparent 60%),linear-gradient(180deg,#1A1410 0%,#0B0B10 42%)}',
      '#ra-ov .ra-w::before,#ra_snobbar::before{content:"";position:absolute;inset:0;border-radius:inherit;padding:1px;background:linear-gradient(145deg,rgba(255,212,122,.55),rgba(168,117,55,.25) 35%,rgba(73,50,31,.35) 65%,rgba(217,164,65,.45));pointer-events:none;-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask-composite:exclude}',
      '#ra-ov .ra-wt{display:flex;align-items:center;gap:10px;padding:16px 18px 12px}',
      '#ra-ov .ra-wt h1{margin:0;display:flex;align-items:center;gap:10px;font:700 20px/1 ' + G + ';letter-spacing:.06em;white-space:nowrap}',
      '#ra-ov .ra-wt h1 b{background:linear-gradient(180deg,#FFD47A,#D9A441 55%,#A87537);-webkit-background-clip:text;background-clip:text;color:transparent}',
      '#ra-ov .ra-wt h1 span,#ra_snobbar .ra-sb-head > span::before{width:42px;height:42px;flex:none;display:inline-block;background:url(' + LOGO + ') center/contain no-repeat}',
      '#ra-ov .ra-wsub{color:#B8AA96;font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}',
      '#ra-ov .ra-x{margin-left:auto;align-self:center;width:34px;height:34px;border-radius:50%;border:1px solid rgba(247,241,231,.07);background:rgba(0,0,0,.25);display:flex;align-items:center;justify-content:center;color:#B8AA96;cursor:pointer;font-weight:400;font-size:16px;flex:0 0 auto}',
      '#ra-ov .ra-x:hover{border-color:#D9A441;color:#FFD47A}',
      '#ra-ov .ra-wb{padding:0 18px 16px}',
      '#ra-ov a{color:#D9A441}',
      '#ra-ov input[type=number],#ra-ov select{background:#232129;border:1px solid rgba(217,164,65,.30);color:#F7F1E7;border-radius:7px;padding:5px 7px;font:14px ' + F + ';outline:none}',
      '#ra-ov input[type=number]:focus,#ra-ov select:focus{border-color:#D9A441}',
      '#ra-ov input[type=checkbox]{accent-color:#D9A441;width:16px;height:16px;margin:0}',
      '#ra-ov span.icon.header{filter:brightness(1.1)}',
      '#ra{font-size:13px;color:#F7F1E7}',
      '#ra .ra-top{display:none}',
      '#ra .ra-muted{color:#B8AA96;font-size:12px}',
      '#ra .ra-card{background:linear-gradient(160deg,#232129,#1B1A20 60%,#15151B);border:1px solid rgba(217,164,65,.16);border-radius:12px;margin:0 0 12px;overflow:hidden}',
      '#ra .ra-head{display:flex;justify-content:space-between;align-items:center;padding:10px 12px 4px;font-size:12px;letter-spacing:.02em;color:#D9A441;font-weight:600}',
      '#ra .ra-head a{font-weight:600;margin-left:12px;cursor:pointer;color:#D9A441;text-transform:none;letter-spacing:0;font-size:12px;text-decoration:none}',
      '#ra .ra-sum{display:flex;gap:20px;align-items:baseline;padding:6px 12px 8px;font:700 22px ' + F + ';color:#FFD47A;text-shadow:0 0 18px rgba(217,164,65,.35);flex-wrap:wrap}',
      '#ra .ra-sum span.icon{vertical-align:-2px;margin-right:5px}',
      '#ra .ra-sum .ra-muted{font:13px ' + F + '}',
      '#ra .ra-chips{display:flex;flex-wrap:wrap;gap:6px;padding:0 12px 10px}',
      '#ra .ra-chip{display:inline-flex;align-items:center;gap:6px;padding:4px 6px 4px 11px;border:1px solid rgba(217,164,65,.35);border-radius:999px;background:rgba(217,164,65,.14);color:#D9A441;font-size:13px;font-weight:600}',
      '#ra .ra-chip a{color:#B8AA96;font-weight:400;cursor:pointer;padding:0 5px;text-decoration:none;font-size:14px}',
      '#ra .ra-chip a:hover{color:#D94B45}',
      '#ra .ra-chip input[type=number]{width:52px;padding:2px 4px;text-align:center;font-weight:600}',
      '#ra .ra-info{margin:0 12px 10px;padding:9px 11px;background:#0B0B10;border:1px solid rgba(217,164,65,.16);border-left:3px solid #D9A441;border-radius:8px;font-size:12px;color:#D6CBBB}',
      '#ra .ra-info b{color:#F7F1E7;font-weight:600}',
      '#ra details{padding:0 12px 10px}',
      '#ra summary{cursor:pointer;color:#B8AA96;font-size:12px}',
      '#ra .ra-grid{display:grid;grid-template-columns:auto repeat(3,auto);gap:6px 12px;align-items:center;margin-top:8px;color:#D6CBBB;font-size:12px}',
      '#ra input[type=number]{width:78px}',
      '#ra .ra-list{max-height:300px;overflow:auto;border-top:1px solid rgba(217,164,65,.16)}',
      '#ra .ra-row{display:grid;grid-template-columns:20px 1fr 190px 54px 92px;gap:8px;align-items:center;padding:8px 12px;border-bottom:1px solid rgba(217,164,65,.16)}',
      '#ra .ra-row:last-child{border-bottom:0}',
      '#ra .ra-row.on{background:rgba(217,164,65,.07)}',
      '#ra .ra-row.sent{opacity:.55}',
      '#ra .ra-name{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '#ra .ra-name .ra-muted{font-size:11px;margin-left:4px}',
      '#ra .ra-res{display:flex;gap:10px;white-space:nowrap;font-size:12px}',
      '#ra .ra-res span.icon{transform:scale(.85);margin-right:1px}',
      '#ra .ra-res.stock{color:#857a68}',
      '#ra .ra-res.plan{font-weight:600;color:#F7F1E7}',
      '#ra .ra-mer{text-align:right;color:#B8AA96;font-size:12px}',
      '#ra .ra-act{height:28px;display:flex;align-items:center;justify-content:flex-end;white-space:nowrap;overflow:hidden}',
      '#ra .ra-act a.btn{padding:4px 10px!important;font-size:12px!important}',
      '#ra .ra-why{font-size:11px;line-height:1.2;display:inline-block;max-width:92px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:#857a68}',
      '#ra .ra-ok{color:#27C879;font-weight:600;white-space:nowrap}',
      '#ra .ra-act .ra-ok{display:inline-block;width:80px;text-align:center;font-size:12px}',
      '#ra .ra-warn{color:#F07B74;padding:4px 12px 10px;font-size:12px}',
      '#ra .ra-foot{display:flex;justify-content:space-between;align-items:center;gap:12px;height:56px;position:sticky;bottom:0;background:#0B0B10;border-top:1px solid rgba(217,164,65,.16);margin:4px -18px -16px;padding:0 18px;border-radius:0 0 18px 18px}',
      '#ra .ra-foot .ra-muted{flex:1 1 auto;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '#ra .ra-foot .ra-muted b{color:#F7F1E7;font-weight:600}',
      '#ra-ov #ra .ra-foot a.btn{flex:0 0 auto;width:210px;height:38px;line-height:22px;text-align:center;font-size:14px!important;padding:8px 0!important;overflow:hidden;white-space:nowrap;border-radius:11px!important}',
      '#ra-ov #ra .ra-foot a.btn.ra-done{opacity:.55;cursor:default;pointer-events:none;background:#232129!important;color:#27C879!important;border-color:rgba(217,164,65,.30)!important}',
      // Auswahlfenster (Schnellleiste)
      '#ra.ra-pick h3{display:none}',
      '#ra .ra-pk{background:linear-gradient(160deg,#232129,#1B1A20 60%,#15151B);border:1px solid rgba(217,164,65,.16);border-radius:12px;padding:10px 12px;margin:0 0 10px}',
      '#ra .ra-pk > b{display:block;font-size:12px;letter-spacing:.02em;color:#D9A441;margin-bottom:6px;font-weight:600}',
      '#ra .ra-pk-row{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-top:6px}',
      '#ra .ra-pk-row .ra-pcost{color:#B8AA96;font-size:12px;margin-right:auto}',
            '@media (max-width: 640px){',
      // Die schwebende Leiste der App verdeckt unten rund 90 px: Knopfleiste darüber halten, darunter dunkel auffüllen
      ' #ra-ov{padding:0}',
      ' #ra-ov .ra-w{border-radius:0;min-height:100%;max-width:none;padding-bottom:100px}',
      ' #ra .ra-row{grid-template-columns:22px 1fr auto;grid-template-areas:"c n a" "c r m";row-gap:3px}',
      ' #ra .ra-row > input{grid-area:c} #ra .ra-row .ra-name{grid-area:n} #ra .ra-row .ra-res{grid-area:r;flex-wrap:wrap;gap:8px}',
      ' #ra .ra-row .ra-mer{grid-area:m;align-self:end} #ra .ra-row .ra-act{grid-area:a}',
      ' #ra .ra-list{max-height:none}',
      ' #ra .ra-sum{gap:12px;font-size:18px}',
      ' #ra .ra-foot{border-radius:0;bottom:100px}',
      ' #ra .ra-foot::after{content:"";position:absolute;left:0;right:0;top:100%;height:100px;background:#0B0B10}',
      ' #ra-ov #ra .ra-foot a.btn{width:190px;font-size:13px!important}',
      '}'
    ].join('\n');
    document.head.appendChild(st);
    if (!document.getElementById('ra-font')) { var lk = document.createElement('link'); lk.id = 'ra-font'; lk.rel = 'stylesheet'; lk.href = 'https://fonts.googleapis.com/css2?family=Cinzel:wght@600;700&family=Inter:wght@400;500;600;700&display=swap'; document.head.appendChild(lk); }
  }
  // Eigenes Fenster im Sentinel-Look (statt des Spielfensters)
  function win(html) {
    css();
    var $o = $('#ra-ov');
    if (!$o.length) {
      $o = $('<div id="ra-ov"><div class="ra-w"><div class="ra-wt"><h1><span></span><b>Collector</b></h1>' +
        '<span class="ra-wsub"></span><b class="ra-x" title="Schließen">✕</b></div><div class="ra-wb"></div></div></div>').appendTo('body');
      $o.on('click', function (ev) { if (ev.target === this) closeWin(); });
      $o.on('click', '.ra-x', closeWin);
      $(document).off('keydown.raov').on('keydown.raov', function (ev) { if (ev.key === 'Escape') closeWin(); });
    }
    $o.find('.ra-wsub').text('nach ' + (gd.village.display_name || gd.village.name || ''));
    $o.find('.ra-wb').html(html);
    $o.show();
  }
  function closeWin() { $('#ra-ov').remove(); $(document).off('keydown.raov'); }
  function marketImg() {
    var base = w.image_base || '/graphic/';
    return '<img src="' + base + 'buildings/market.png" alt="" onerror="this.replaceWith(document.createTextNode(\'⇄\'))">';
  }

  // Status eines Gebäudes: was fehlt im Dorf, passt es in den Speicher?
  function buildState(cost) {
    var cap = num(gd.village.storage_max), miss = zero(), tooBig = false;
    RES.forEach(function (r) {
      miss[r] = Math.max(0, cost[r] - num(gd.village[r]));
      if (cost[r] > cap) tooBig = true;
    });
    return { miss: miss, tooBig: tooBig, enough: total(miss) === 0 };
  }

  function injectHQ() {
    css();
    var $tbl = $('#buildings');
    if (!$tbl.length) return;
    $tbl.find('tr').each(function () {
      var $r = $(this);
      if ($r.children('.ra-col').length) return;
      var $cells = $r.children('th, td');
      if (!$cells.length) return;
      // Kopfzeile
      if ($r.children('th').length && !$r.children('td').length) {
        $r.append('<th class="ra-col">Anfordern <a href="#" class="ra-plus" title="Freie Menge anfordern">+</a></th>');
        return;
      }
      // Volle Breite (colspan über alles) → nur verbreitern
      if ($cells.length === 1 && num($cells.attr('colspan')) > 1) {
        $cells.attr('colspan', num($cells.attr('colspan')) + 1);
        return;
      }
      var $td = $('<td class="ra-col"></td>');
      $r.append($td);
      if (!/^main_buildrow_/.test(this.id || '')) return;
      var id = this.id.replace('main_buildrow_', '');
      var c = buildingCost(id, $r);
      if (!c) return;
      var bs = buildState(c.cost);
      if (bs.tooBig) {
        $td.html('<span class="ra-na" title="Der Speicher ist zu klein für diese Stufe">zu klein</span>');
        return;
      }
      if (bs.enough) {
        $td.html('<span class="ra-na" title="Genug Rohstoffe im Dorf">✓</span>');
        return;
      }
      var tip = 'Fehlt: ' + RES.filter(function (r) { return bs.miss[r] > 0; }).map(function (r) { return fmt(bs.miss[r]) + ' ' + RES_DE[r]; }).join(', ');
      var $b = $('<a href="#" class="btn ra-req" title="' + esc(tip) + '">Anfordern</a>');
      $b.on('click', function (ev) {
        ev.preventDefault();
        var cc = buildingCost(id, $r);
        if (cc) openRequest([cc]);
      });
      $td.append($b);
    });
    $(document).off('click.raplus').on('click.raplus', '#buildings .ra-plus', function (ev) { ev.preventDefault(); openRequest([]); });
  }

  // Fehlende Münzen für das nächste AG aus dem Adelshof lesen (bestmöglich, Text des Spiels)
  function detectCoins() {
    var $c = $('#content_value').length ? $('#content_value') : $('body');
    var lines = [];
    $c.find('tr, li, td, th, p, div, span, b').each(function () {
      if ($(this).closest('#ra_snobbar').length) return;
      var t = $.trim($(this).clone().children('script').remove().end().text()).replace(/\s+/g, ' ');
      if (t.length < 160 && /münz/i.test(t)) lines.push(t);
    });
    // nur eindeutige, kurze Zeilen mit genau einer Münz-Angabe – kürzeste zuerst
    lines = lines.filter(function (v, i, a) { return a.indexOf(v) === i && (v.match(/münz/gi) || []).length === 1; })
      .sort(function (a, b) { return a.length - b.length; });
    dbg('Adelshof – Zeilen mit „Münz“:', lines);
    var need = null, req = null, have = null, i, m, txt = lines.join(' | ');
    // 1) direkter Satz: "… noch X (Gold)Münzen …" / "X weitere Münzen …"
    m = txt.match(/(?:noch|weitere|fehl\w*|benötig\w*\s+noch)\D{0,25}?(\d[\d.]*)\s*(?:weitere\s*)?(?:gold)?münz/i) ||
        txt.match(/(\d[\d.]*)\s*(?:weitere\s*)?(?:gold)?münz\w*\s*(?:fehl|werden noch)/i);
    if (m) need = num(m[1]);
    // 2) Tabelle: "benötigt/nötig … Münzen" und "vorhanden/gespeichert/gelagert … Münzen"
    if (need == null) {
      for (i = 0; i < lines.length; i++) {
        var n = lines[i].match(/(\d[\d.]*)/g);
        if (!n || n.length > 2) continue;
        var v = num(n[n.length - 1]);
        if (/benötig|nötig|erforderlich|nächste/i.test(lines[i]) && req == null) req = v;
        else if (/vorhanden|gespeichert|gelagert|besitz|geprägt/i.test(lines[i]) && have == null) have = v;
      }
      if (req != null) need = Math.max(0, req - (have || 0));
    }
    dbg('Adelshof – erkannt:', { need: need, req: req, have: have });
    return need;
  }

  function injectSnob() {
    css();
    if ($('#ra_snobbar').length) return;
    getCoin().always(function (c) {
      if ($('#ra_snobbar').length) return;
      c = c || { cost: COIN_FALLBACK, isCoin: true };
      var need = c.isCoin ? detectCoins() : null;
      var base = w.image_base || '/graphic/';
      function card(k, title, img, val, hint) {
        return '<div class="ra-sc" data-k="' + k + '">' +
          '<div class="ra-sc-t">' + img + '<b>' + title + '</b>' + (hint || '') + '</div>' +
          '<div class="ra-sc-row"><span class="ra-step"><a href="#" class="ra-dec">−</a><input type="number" min="1" value="' + val + '"><a href="#" class="ra-inc">+</a></span>' +
          '<span class="ra-sc-cost"></span></div>' +
          '<div class="ra-sc-foot"><a href="#" class="btn ra-go">Rohstoffe anfordern</a></div></div>';
      }
      var coinHint = need == null ? '' : need > 0
        ? '<span class="ra-badge">' + need + ' fehlen fürs nächste AG</span>'
        : '<span class="ra-badge ok">genug fürs nächste AG</span>';
      var html = '<div id="ra_snobbar">' +
        '<div class="ra-sb-head"><span><b>Collector</b></span><a href="#" class="ra-free">+ freie Menge</a></div>' +
        '<div class="ra-sb-body">' +
          (c.isCoin ? card('coin', 'Münzen', '', need != null && need > 0 ? need : 1, coinHint) : '') +
          card('snob', 'Adelsgeschlechter', '<img src="' + base + 'unit/unit_snob.png" alt="" onerror="this.remove()">', 1, '') +
        '</div>' +
        '<div class="ra-sb-note">Bei mehr als in den Speicher passt, wird gleichmäßig geliefert – passend zur automatischen Prägung.</div>' +
      '</div>';
      var $t = $('#content_value').length ? $('#content_value') : $('#contentContainer');
      $t.prepend(html);
      var unitOf = { coin: c.cost, snob: SNOB_COST };
      function refresh($card) {
        var k = $card.data('k'), n = Math.max(1, num($card.find('input').val())), tot = mul(unitOf[k], n);
        $card.find('.ra-sc-cost').html(RES.map(function (r) { return '<span>' + icon(r) + fmt(tot[r]) + '</span>'; }).join(''));
      }
      var $bar = $('#ra_snobbar');
      $bar.find('.ra-sc').each(function () { refresh($(this)); });
      $bar.on('input change', 'input', function () { refresh($(this).closest('.ra-sc')); });
      $bar.on('click', '.ra-dec, .ra-inc', function (ev) {
        ev.preventDefault();
        var $i = $(this).siblings('input'), v = Math.max(1, num($i.val()) + ($(this).hasClass('ra-inc') ? 1 : -1));
        $i.val(v); refresh($(this).closest('.ra-sc'));
      });
      $bar.on('click', '.ra-go', function (ev) {
        ev.preventDefault();
        var $card = $(this).closest('.ra-sc'), k = $card.data('k'), n = Math.max(1, num($card.find('input').val()));
        openRequest([setItem(k, unitOf[k], n)]);
      });
      $bar.on('click', '.ra-free', function (ev) { ev.preventDefault(); openRequest([]); });
    });
  }
  function mul(c, n) { return { wood: c.wood * n, stone: c.stone * n, iron: c.iron * n }; }
  var KIND = { coin: ['Münze', 'Münzen'], snob: ['AG', 'AGs'] };
  function setItem(kind, unit, n) {
    return { kind: kind, unit: $.extend({}, unit), n: n, label: n + ' ' + KIND[kind][n > 1 ? 1 : 0], cost: mul(unit, n) };
  }

  function debounce(fn, ms) { var t; return function () { clearTimeout(t); t = setTimeout(fn, ms); }; }

  w.__rohAnfStart = startPicker;
  if (screen === 'main') {
    injectHQ();
    var target = document.getElementById('buildings') || document.getElementById('content_value');
    if (target && w.MutationObserver) new MutationObserver(debounce(injectHQ, 250)).observe(target, { childList: true, subtree: true });
  } else if (screen === 'snob') {
    injectSnob();
  } else {
    setTimeout(startPicker, 0);     // über die Schnellleiste auf einer anderen Seite (z. B. am Handy): Auswahl im Fenster
  }

  // =====================================================================
  // Auswahlfenster (Schnellleiste, jede Seite): Gebäude, AG, Münzen oder freie Menge – ohne die Seite zu wechseln
  // =====================================================================
  function startPicker() {
    css();
    win('<div id="ra"><p class="ra-muted" style="padding:14px">Lade Gebäudedaten …</p></div>');
    $.when(getBuildingInfo(), getCoin()).always(function (binfo, conf) {
      binfo = binfo || {};
      conf = conf || { cost: COIN_FALLBACK, isCoin: true };
      var lv = (gd.village && gd.village.buildings) || {};
      var ids = Object.keys(BNAME).filter(function (id) { return binfo[id] && (binfo[id].max || 0) > num(lv[id]); });
      var opts = ids.map(function (id) {
        return '<option value="' + id + '">' + esc(BNAME[id]) + (lv[id] != null ? ' (jetzt ' + num(lv[id]) + ')' : '') + '</option>';
      }).join('');
      var html = '<div id="ra" class="ra-pick"><h3 style="margin:0 0 8px">' + marketImg() + ' Collector · ' + esc(gd.village.name || '') + '</h3>' +
        (ids.length ? '<div class="ra-pk"><b>Gebäude</b><div class="ra-pk-row"><select class="ra-pb">' + opts + '</select>' +
          ' Stufe <input type="number" class="ra-pfrom" min="1" style="width:46px"> bis <input type="number" class="ra-pto" min="1" style="width:46px"></div>' +
          '<div class="ra-pk-row"><span class="ra-pcost"></span><a href="#" class="btn ra-pgo" data-k="b">Anfordern</a></div></div>' : '') +
        '<div class="ra-pk"><b>Adelsgeschlechter</b><div class="ra-pk-row"><input type="number" class="ra-pn" data-k="snob" min="1" value="1" style="width:46px">' +
          ' <span class="ra-pcost" data-k="snob"></span><a href="#" class="btn ra-pgo" data-k="snob">Anfordern</a></div></div>' +
        (conf.isCoin ? '<div class="ra-pk"><b>Münzen</b><div class="ra-pk-row"><input type="number" class="ra-pn" data-k="coin" min="1" value="1" style="width:46px">' +
          ' <span class="ra-pcost" data-k="coin"></span><a href="#" class="btn ra-pgo" data-k="coin">Anfordern</a></div></div>' : '') +
        '<div class="ra-pk"><a href="#" class="btn ra-pgo" data-k="free">Freie Menge anfordern</a></div>' +
        '<p class="ra-muted" style="margin:8px 0 0">Die Stufe kommt aus den Spieldaten – läuft gerade ein Ausbau, bitte anpassen.</p></div>';
      win(html);
      var $d = $('#ra');
      var unitOf = { coin: conf.cost, snob: SNOB_COST };
      function costHtml(c) { return RES.map(function (r) { return '<span style="margin-right:6px">' + icon(r) + fmt(c[r]) + '</span>'; }).join(''); }
      function bItem() {
        var id = $d.find('.ra-pb').val(), bi = binfo[id];
        if (!bi) return null;
        var from = Math.max(1, num($d.find('.ra-pfrom').val()) || num(lv[id]) + 1);
        var to = Math.min(bi.max || 30, Math.max(from, num($d.find('.ra-pto').val()) || from));
        var it = { label: BNAME[id] + ' Stufe ' + (to !== from ? from + '–' + to : to), name: BNAME[id], bid: id, from: from, to: to, baseCost: levelCost(bi, from) };
        it.cost = itemCost(it, binfo);
        return it;
      }
      function refresh() {
        var it = bItem();
        $d.find('.ra-pk .ra-pcost').first().html(it ? costHtml(it.cost) : '');
        $d.find('.ra-pn').each(function () {
          var k = $(this).data('k'), n = Math.max(1, num($(this).val()));
          $d.find('.ra-pcost[data-k="' + k + '"]').html(costHtml(mul(unitOf[k], n)));
        });
      }
      function setLevels() {
        var id = $d.find('.ra-pb').val(), nx = num(lv[id]) + 1;
        $d.find('.ra-pfrom').val(nx); $d.find('.ra-pto').val(nx);
        refresh();
      }
      $d.on('change', '.ra-pb', setLevels);
      $d.on('input change', 'input', function () {
        if ($(this).hasClass('ra-pfrom') && num($d.find('.ra-pto').val()) < num($(this).val())) $d.find('.ra-pto').val($(this).val());
        refresh();
      });
      $d.on('click', '.ra-pgo', function (ev) {
        ev.preventDefault();
        var k = $(this).data('k');
        if (k === 'free') return openRequest([]);
        if (k === 'b') { var it = bItem(); if (it) openRequest([it]); return; }
        var n = Math.max(1, num($d.find('.ra-pn[data-k="' + k + '"]').val()));
        openRequest([setItem(k, unitOf[k], n)]);
      });
      if (ids.length) setLevels(); else refresh();
    });
  }

  // =====================================================================
  // Daten laden
  // =====================================================================
  // Immer der aktuelle Stand: Die App liefert sonst gern eine gemerkte Seite mit alten Beständen
  function fresh(url) { return $.ajax({ url: url, type: 'GET', cache: false }); }
  function loadSources() {
    return fresh(gd.link_base_pure + 'overview_villages&mode=prod&group=0&page=-1').then(function (html) {
      var out = [];
      var me = { x: num(gd.village.x), y: num(gd.village.y) };
      dom(html).find('#production_table tr').each(function () {
        var $r = $(this);
        var $vn = $r.find('span.quickedit-vn').first();
        if (!$vn.length) return;
        var id = String($vn.attr('data-id') || '');
        if (!id || id === String(gd.village.id)) return;
        var txt = $.trim($vn.text());
        var coords = txt.match(/\d{1,3}\|\d{1,3}/g);
        if (!coords) return;
        var c = coords[coords.length - 1].split('|');
        var x = num(c[0]), y = num(c[1]);
        var res = {};
        RES.forEach(function (r) {
          var $s = $r.find('span.res.' + r).first();
          if (!$s.length) $s = $r.find('span.' + r + ':not(.icon)').first();
          res[r] = num($s.text());
        });
        var $mc = $r.find('a[href*="screen=market"]').filter(function () { return /\d+\s*\/\s*\d+/.test($(this).text()); }).first();
        var mt = $mc.length ? $mc.text() : $r.children().eq(5).text();
        var mm = mt.match(/(\d+)\s*\/\s*(\d+)/);
        out.push({
          id: id,
          name: ($.trim($r.find('.quickedit-label').first().text()) || txt).replace(/\s*\(\d{1,3}\|\d{1,3}\)\s*K\d+\s*$/, ''),
          coord: x + '|' + y,
          dist: Math.hypot(x - me.x, y - me.y),
          res: res,
          merchants: mm ? num(mm[1]) : 0,
          merchantsTotal: mm ? num(mm[2]) : 0
        });
      });
      out.sort(function (a, b) { return a.dist - b.dist; });
      try { out.resMap = mobileRes(dom(html)); } catch (e) { out.resMap = {}; }
      try { out.idMap = idMapFrom(dom(html)); } catch (e) { out.idMap = {}; }
      dbg('Lieferdörfer:', out);
      return out;
    });
  }


  // ---------- Handy-Ansicht: Dörfer aus "Karten" statt Tabellen lesen ----------
  // Produktionsübersicht am Handy: eigene Klassen (mwood, mstone, miron), ein Eintrag je Dorf -> { Dorf-ID: Bestand }
  function mobileRes($d) {
    var ids = $d.find('.quickedit-vn').map(function () { return String($(this).attr('data-id') || ''); }).get(), col = {}, map = {};
    RES.forEach(function (r) { col[r] = $d.find('.res.m' + r + ', .warn_90.m' + r + ', .warn.m' + r); });
    if (!ids.length || !RES.every(function (r) { return col[r].length === ids.length; })) return map;
    ids.forEach(function (id, i) { if (id) { map[id] = {}; RES.forEach(function (r) { map[id][r] = num(col[r].eq(i).text()); }); } });
    return map;
  }
  // Text mit Leerzeichen zwischen den Feldern (sonst klebt z. B. "9.999" an "0:17:18")
  function stext(el) {
    var out = [];
    (function walk(n) {
      if (n.nodeType === 3) out.push(n.nodeValue);
      else if (n.nodeType === 1 && !/^(SCRIPT|STYLE)$/.test(n.nodeName)) for (var c = n.firstChild; c; c = c.nextSibling) walk(c);
    })(el);
    return out.join(' ').replace(/\s+/g, ' ');
  }
  var RE_C = /(\d{1,3})\|(\d{1,3})/, RE_T = /(\d+):(\d{2}):(\d{2})/, RE_M = /(\d+)\s*\/\s*(\d+)/;
  var RES_IMG = { wood: ['holz', 'wood'], stone: ['lehm', 'stone', 'clay'], iron: ['eisen', 'iron'] };
  function minimalBlocks($d, test) {
    var set = $d.find('div, li, tr, table, tbody, section, article').filter(function () { return test(stext(this)); }).get();
    return set.filter(function (el) { return !set.some(function (o) { return o !== el && el.contains(o); }); });
  }
  function headerEl($b) {
    var $h = $b.find('*').filter(function () {
      var t = $(this).text();
      return RE_C.test(t) && !$(this).children().filter(function () { return RE_C.test($(this).text()); }).length;
    }).first();
    return $h.length ? $h : $b;
  }
  function idIn($b) {
    var id = '';
    $b.find('input').each(function () {
      if (id) return;
      var nm = $(this).attr('name') || '', v = $(this).attr('value') || '';
      var m = nm.match(/\[(\d{2,})\]/) || nm.match(/(\d{3,})/);
      if (m) id = m[1]; else if (/^\d{2,}$/.test(v)) id = v;
    });
    if (!id) { var dv = $b.find('[data-id],[data-village-id],[data-village]').first(); if (dv.length) id = String(dv.attr('data-id') || dv.attr('data-village-id') || dv.attr('data-village') || ''); }
    if (!id) $b.find('a[href]').each(function () {
      if (id) return;
      var h = $(this).attr('href'), m = h.match(/[?&]id=(\d+)/) || h.match(/[?&]village=(\d+)/);
      if (m && m[1] !== String(gd.village.id)) id = m[1];
    });
    return /^\d+$/.test(id) ? id : '';
  }
  function resIn($b, $h) {
    var res = {}, found = 0;
    // Bleiben ohne Name, Laufzeit und Händler genau drei Zahlen übrig, sind es Holz, Lehm, Eisen in dieser Reihenfolge
    if ($h[0] !== $b[0]) {
      var three = stext($b[0]).replace(stext($h[0]), ' ').replace(/\(?\d{1,3}\|\d{1,3}\)?(\s*K\d+)?/g, ' ').replace(RE_T, ' ').replace(/\d+\s*\/\s*\d+/g, ' ')
        .replace(/(\d) ?\. ?(?=\d{3}(?!\d))/g, '$1.').match(/\d[\d.]*/g) || [];
      if (three.length === 3) { RES.forEach(function (r, k) { res[r] = num(three[k]); }); return res; }
    }
    RES.forEach(function (r) {
      var sel = '.' + r + ', .icon.' + r + ', [class*="res-' + r + '"]' + RES_IMG[r].map(function (k) { return ', img[src*="' + k + '"]'; }).join('');
      var $i = $b.find(sel).not($b.find('input')).first();
      if (!$i.length) return;
      // Die Zahl steht entweder im Feld selbst (Handy) oder hinter dem Symbol – nie die des nächsten Rohstoffs nehmen
      var t = /\d/.test($i.text()) ? $i.text() : '', n = $i[0].nextSibling;
      while (n && !/\d/.test(t)) { t += n.textContent || ''; n = n.nextSibling; }
      if (!/\d/.test(t)) t = $i.parent().text();
      var m = t.match(/\d[\d.]*/);
      if (m) { res[r] = num(m[0]); found++; }
    });
    if (found < 3) { // Ersatz: die ersten drei Zahlen ohne Name/Laufzeit/Händler
      var txt = stext($b[0]).replace(stext($h[0]), ' ').replace(RE_T, ' ').replace(/\d+\s*\/\s*\d+/g, ' ');
      var nums = txt.match(/\d[\d.]*/g) || [];
      if (nums.length < 3) return null;
      RES.forEach(function (r, k) { res[r] = num(nums[k]); });
    }
    return res;
  }
  function parseCallBlocks($d) {
    var me = { x: num(gd.village.x), y: num(gd.village.y) }, out = [];
    minimalBlocks($d, function (t) { var cs = t.match(/\d{1,3}\|\d{1,3}/g); return cs && cs.length === 1 && RE_T.test(t) && RE_M.test(t.replace(/\d{1,3}\|\d{1,3}/g, '')); })
      .forEach(function (el) {
        var $b = $(el), $h = headerEl($b), t = stext(el), mc = t.match(RE_C), mt = t.match(RE_T);
        var mm = t.replace(/\d{1,3}\|\d{1,3}/g, '').replace(RE_T, '').match(RE_M);
        var res = resIn($b, $h);
        if (!mc || !mt || !mm || !res) return;
        var x = num(mc[1]), y = num(mc[2]);
        if (x === me.x && y === me.y) return;
        out.push({ id: idIn($b), name: $.trim($h.text()).replace(/\s+/g, ' ').replace(/\s*\(\d{1,3}\|\d{1,3}\)\s*K\d+\s*$/, ''),
          coord: x + '|' + y, dist: Math.hypot(x - me.x, y - me.y), res: res,
          merchants: num(mm[1]), merchantsTotal: num(mm[2]), travelSec: num(mt[1]) * 3600 + num(mt[2]) * 60 + num(mt[3]) });
      });
    return out;
  }
  // Koordinaten -> Dorf-ID aus einer beliebigen Seite (für Karten ohne ID)
  function idMapFrom($d) {
    var map = {};
    minimalBlocks($d, function (t) { var cs = t.match(/\d{1,3}\|\d{1,3}/g); return cs && cs.length === 1; }).forEach(function (el) {
      var $b = $(el), m = stext(el).match(RE_C), id = idIn($b);
      if (m && id) map[num(m[1]) + '|' + num(m[2])] = id;
    });
    return map;
  }

  // Seite Marktplatz → Anfordern: "Eingehende Rohstoffe" und Laufzeit je Dorf
  function loadCallPage() {
    return fresh(gd.link_base_pure + 'market&mode=call').then(function (html) {
      var $d = dom(html), out = { inc: null, travel: {}, villages: [] };
      var $head = $d.find('th, td, h3, h4').filter(function () { return /Eingehende Rohstoffe/i.test($.trim($(this).text())) && $(this).children().length === 0; }).first();
      if ($head.length) {
        var $t = $head.closest('table'), inc = {}, found = 0;
        RES.forEach(function (r, i) {
          var $c = $t.find('td').filter(function () { return $(this).find('.' + r).length > 0; }).first();
          if (!$c.length) $c = $t.find('td').eq(i);
          if ($c.length) found++;
          inc[r] = num($c.text());
        });
        if (found) out.inc = inc;
      }
      $d.find('tr').each(function () {
        var $c = $(this).children('td');
        if ($c.length < 2) return;
        var mc = $c.eq(0).text().match(/(\d{1,3})\|(\d{1,3})/), mt = $c.eq(1).text().match(/(\d+):(\d{2}):(\d{2})/);
        if (mc && mt) out.travel[num(mc[1]) + '|' + num(mc[2])] = num(mt[1]) * 3600 + num(mt[2]) * 60 + num(mt[3]);
      });
      // Dörfer aus der Anfordern-Tabelle (Name/Koordinaten, Laufzeit, Rohstoffe, Händler)
      var me = { x: num(gd.village.x), y: num(gd.village.y) }, seen = {};
      $d.find('tr').each(function () {
        var $r = $(this), $c = $r.children('td');
        if ($c.length < 4) return;
        var txt = stext(this), mc = null, ci = -1;
        $c.each(function (k) { var m = $(this).text().match(/(\d{1,3})\|(\d{1,3})/); if (m && ci < 0) { mc = m; ci = k; } });
        var mt = txt.match(/(\d+):(\d{2}):(\d{2})/), mm = null;
        $c.each(function () { var t = $.trim($(this).text()); var m = t.match(/^(\d+)\s*\/\s*(\d+)$/); if (m) mm = m; });
        if (!mc || !mt || !mm) return;
        var id = '';
        var $in = $r.find('input[name^="resource["]').first();
        if ($in.length) id = ($in.attr('name').match(/resource\[(\d+)\]/) || [])[1] || '';
        if (!id) { var $a = $r.find('a[href*="village="], a[href*="id="]').first(); if ($a.length) id = (($a.attr('href') || '').match(/(?:village|id)=(\d+)/) || [])[1] || ''; }
        if (!id) { var dv = $r.find('[data-id]').first().attr('data-id'); if (dv) id = String(dv); }
        if (!id || seen[id] || id === String(gd.village.id)) return;
        var x = num(mc[1]), y = num(mc[2]);
        if (x === me.x && y === me.y) return;
        // Rohstoffe: Zelle mit dem jeweiligen Symbol, sonst die drei Zahlenzellen nach der Laufzeit
        var res = {}, ok = 0, ti = -1;
        $c.each(function (k) { if (/(\d+):(\d{2}):(\d{2})/.test($(this).text()) && ti < 0) ti = k; });
        RES.forEach(function (r, k) {
          var $cell = $c.filter(function () { return $(this).find('.' + r + ', .icon.' + r).length > 0; }).first();
          if (!$cell.length && ti >= 0) $cell = $c.eq(ti + 1 + k);
          var $i = $cell.find('input').first();
          var v = $i.length ? ($i.attr('data-max') || $i.attr('max') || $i.attr('placeholder') || '') : '';
          v = v !== '' ? num(v) : num($cell.clone().find('input').remove().end().text());
          if ($cell.length) ok++;
          res[r] = v;
        });
        if (ok < 3) return;
        seen[id] = true;
        var name = $.trim($c.eq(ci).text()).replace(/\s+/g, ' ').replace(/\s*\(\d{1,3}\|\d{1,3}\)\s*K\d+\s*$/, '');
        out.villages.push({ id: id, name: name, coord: x + '|' + y, dist: Math.hypot(x - me.x, y - me.y), res: res,
          merchants: num(mm[1]), merchantsTotal: num(mm[2]) });
      });
      if (!out.villages.length) {
        out.villages = parseCallBlocks($d);
        out.villages.forEach(function (v) { out.travel[v.coord] = v.travelSec; });
      }
      try { var $ex = $d.find('*').filter(function () { var t = $(this).text(); return RE_C.test(t) && RE_T.test(t); }).last();
        out.diag = ($ex.closest('div,li,tr').parent().html() || '').replace(/\s+/g, ' ').slice(0, 4000); } catch (e) { out.diag = ''; }
      dbg('Anfordern-Seite:', out);
      return out;
    }, function () { return $.Deferred().resolve({ inc: null, travel: {}, villages: [] }).promise(); });
  }

  function serverNow() {
    try { if (w.Timing && w.Timing.getCurrentServerTime) return w.Timing.getCurrentServerTime(); } catch (e) { /* egal */ }
    return Date.now();
  }
  function dur(sec) { var h = Math.floor(sec / 3600), m = Math.round((sec % 3600) / 60); if (m === 60) { h++; m = 0; } return h + ':' + (m < 10 ? '0' : '') + m + ' h'; }
  function arrival(sec) {
    var now = new Date(serverNow()), t = new Date(now.getTime() + sec * 1000);
    var hm = t.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
    return (t.getDate() !== now.getDate() ? 'morgen ' : '') + hm;
  }

  // =====================================================================
  // Berechnung
  // =====================================================================
  // Paket-Modus: nur Münzen bzw. nur AGs → gleichmäßige Lieferung in ganzen Paketen
  function setInfo(st) {
    if (!st.items.length) return null;
    var k = st.items[0].kind, n = 0;
    if (!k) return null;
    for (var i = 0; i < st.items.length; i++) { if (st.items[i].kind !== k) return null; n += st.items[i].n; }
    return { kind: k, unit: st.items[0].unit, n: n };
  }

  function computeNeed(st) {
    var sum = zero();
    st.items.forEach(function (it) { RES.forEach(function (r) { sum[r] += it.cost[r]; }); });
    var cap = num(gd.village.storage_max), need = {}, warn = [];
    var si = setInfo(st);
    if (si) {
      // Gesamtmenge darf größer als der Speicher sein – die automatische Prägung arbeitet zwischen den Ankünften weg.
      // Vorhandenes und Eingehendes wird immer mitgezählt, weil die Prägung es ohnehin verbraucht.
      var u = si.unit, have = {}, stock = {}, inc = {}, sets = 0;
      RES.forEach(function (r) {
        stock[r] = num(gd.village[r]);
        inc[r] = st.incoming[r] || 0;
        have[r] = stock[r] + inc[r];
        need[r] = Math.max(0, sum[r] + cfg.reserve - have[r]);
        if (u[r]) sets = Math.max(sets, need[r] / u[r]);
      });
      if (RES.every(function (r) { return !u[r] || cfg.reserve >= u[r]; }))
        warn.push('Die Reserve (' + fmt(cfg.reserve) + ') ist so groß wie ein ganzes Stück – die automatische Prägung würde sie mit verbrauchen. Reserve kleiner einstellen.');
      return { mode: 'sets', kind: si.kind, unit: u, n: si.n, have: have, stock: stock, inc: inc, cap: cap, sets: Math.ceil(sets * 100) / 100, sum: sum, need: need, warn: warn };
    }
    var keep = cfg.targetReserve && st.items.some(function (it) { return it.bid; }), extra = zero();
    RES.forEach(function (r) {
      var stock = num(gd.village[r]);
      need[r] = Math.max(0, sum[r] - (cfg.deductStock ? stock : 0) - st.incoming[r]);
      var free = Math.max(0, cap - stock - st.incoming[r]);
      if (need[r] > free) {
        warn.push(RES_DE[r] + ': Speicher (' + fmt(cap) + ') reicht nicht – auf ' + fmt(free) + ' gekürzt.');
        need[r] = free;
      }
      // Gebäude: nach dem Bau soll im Zieldorf noch die Reserve liegen (nur so weit, wie der Speicher reicht)
      if (keep) {
        var want = Math.max(0, sum[r] + cfg.reserve - stock - st.incoming[r]);
        extra[r] = Math.max(0, Math.min(want, free) - need[r]);
        need[r] += extra[r];
      }
      if (sum[r] > cap) warn.push(RES_DE[r] + ': Der Bedarf (' + fmt(sum[r]) + ') ist größer als dein Speicher.');
    });
    return { mode: 'normal', sum: sum, need: need, extra: extra, warn: warn };
  }

  function distribute(need, sources) {
    var rest = { wood: need.wood, stone: need.stone, iron: need.iron }, plan = [], why = {};
    sources.forEach(function (s) {
      if (total(rest) <= 0) { why[s.id] = 'nicht nötig'; return; }
      if (s.merchants <= 0) { why[s.id] = 'keine Händler frei'; return; }
      var take = {};
      RES.forEach(function (r) { take[r] = Math.min(rest[r], Math.max(0, s.res[r] - cfg.reserve)); });
      var sum = total(take), capacity = s.merchants * cfg.merchantCap;
      if (sum > capacity) {
        var f = capacity / sum;
        RES.forEach(function (r) { take[r] = Math.floor(take[r] * f); });
        sum = total(take);
      }
      if (sum <= 0) { why[s.id] = lowWhy(s, RES.filter(function (r) { return rest[r] > 0; })); return; }
      RES.forEach(function (r) { rest[r] -= take[r]; });
      plan.push({ id: s.id, name: s.name, coord: s.coord, dist: s.dist, travel: s.travel, res: take, merchants: Math.ceil(sum / cfg.merchantCap), sent: false });
    });
    return { plan: plan, rest: rest, why: why };
  }

  function lowWhy(s, rs) {
    var low = rs.filter(function (r) { return s.res[r] <= cfg.reserve; });
    return low.length ? 'zu wenig ' + low.map(function (r) { return RES_DE[r]; }).join('/') + ' (Reserve)' : 'nicht nötig';
  }

  // Münzen/AGs – zwei Regeln:
  // 1. Ganze Münzen: es wird nur so viel angefordert, wie zusammen mit Lager und Unterwegs genau k ganze Münzen
  //    ergibt. Reicht ein Rohstoff nicht (meist Eisen), werden die anderen nicht "auf Vorrat" geschickt.
  // 2. Laufende Lieferungen ("unterwegs") sind in der Ankunftszeit unbekannt. Sie zählen deshalb für den Platz
  //    im Speicher so, als wären sie schon da, für die Prägung aber erst am Ende. So läuft der Speicher bei jeder
  //    Ankunftsreihenfolge nicht über, auch wenn man nachfordert, während noch etwas unterwegs ist.
  // Lieferungen, die fast gleichzeitig ankommen (< 90 s), zählen als eine Ankunft.
  var SAME_ARRIVAL = 90;
  // Exakte Verteilung als Max-Flow. BFS besucht Dörfer in Laufzeit-Reihenfolge -> schnelle Dörfer zuerst.
  function maxFlowAlloc(sources, D, capLeft) {
    var nV = sources.length, SRC = 0, SNK = nV + 4, N = nV + 5, cap = [], adj = [];
    for (var a = 0; a < N; a++) { cap.push(new Array(N).fill(0)); adj.push([]); }
    function edge(x, y, c) { if (!cap[x][y] && !cap[y][x]) { adj[x].push(y); adj[y].push(x); } cap[x][y] += c; }
    sources.forEach(function (s, j) {
      edge(SRC, 1 + j, capLeft[s.id]);
      RES.forEach(function (r, ri) { edge(1 + j, nV + 1 + ri, Math.max(0, s.res[r] - cfg.reserve)); });
    });
    RES.forEach(function (r, ri) { edge(nV + 1 + ri, SNK, D[r]); });
    var flow = []; for (a = 0; a < N; a++) flow.push(new Array(N).fill(0));
    for (var guard = 0; guard < 200000; guard++) {
      var prev = new Array(N).fill(-1), q = [SRC]; prev[SRC] = SRC;
      while (q.length && prev[SNK] < 0) {
        var x = q.shift();
        adj[x].forEach(function (y) { if (prev[y] < 0 && cap[x][y] - flow[x][y] > 0) { prev[y] = x; q.push(y); } });
      }
      if (prev[SNK] < 0) break;
      var bott = Infinity, v;
      for (v = SNK; v !== SRC; v = prev[v]) bott = Math.min(bott, cap[prev[v]][v] - flow[prev[v]][v]);
      for (v = SNK; v !== SRC; v = prev[v]) { flow[prev[v]][v] += bott; flow[v][prev[v]] -= bott; }
    }
    var f = sources.map(function (s, j) { var o = {}; RES.forEach(function (r, ri) { o[r] = Math.max(0, flow[1 + j][nV + 1 + ri]); }); return o; });
    var miss = {}; RES.forEach(function (r, ri) { miss[r] = D[r] - flow[nV + 1 + ri][SNK]; });
    return { f: f, miss: miss };
  }

  // Münzen/AGs gleichmäßig: der Rohstoff, der am weitesten zurückliegt, wird zuerst aufgefüllt.
  // "Niveau" eines Rohstoffs = wie viele Stück er (über der Reserve) ergibt. Gesucht ist das höchste Niveau T,
  // auf das sich alle zurückliegenden Rohstoffe gleichzeitig heben lassen (exakt per Max-Flow, schnelle Dörfer zuerst).
  // Kein Rohstoff wird über T hinaus angefordert -> es entsteht nie ein neuer Überhang.
  function distributeSets(n, sources) {
    var u = n.unit, N = Math.ceil(n.n), capLeft = {};
    sources.forEach(function (s) { capLeft[s.id] = s.merchants * cfg.merchantCap; });
    function level(r, x) { return (n.have[r] + (x || 0) - cfg.reserve) / u[r]; }
    function demand(T) { var D = {}; RES.forEach(function (r) { D[r] = u[r] ? Math.max(0, Math.ceil(T * u[r] + cfg.reserve - n.have[r])) : 0; }); return D; }
    // Speicher: die Lieferungen werden in ihrer echten Ankunftsreihenfolge durchgespielt, dazwischen prägt das
    // Spiel automatisch (sobald eine ganze Münze/ein AG zusammen ist). Nur wenn dabei wirklich etwas überlaufen
    // würde, wird weniger angefordert. Lager und Unterwegs gelten wie gehabt als sofort mitverprägt.
    function overflows(f) {
      var S = {}, i = 0, order = sources.map(function (s, j) { return { t: s.travel || 0, res: f.f[j] }; })
        .filter(function (x) { return total(x.res) > 0; }).sort(function (a, b) { return a.t - b.t; });
      RES.forEach(function (r) { S[r] = n.stock[r] + n.inc[r]; });
      function mint() {
        var m = Infinity;
        RES.forEach(function (r) { if (u[r]) m = Math.min(m, Math.floor(S[r] / u[r])); });
        if (m > 0 && m < Infinity) RES.forEach(function (r) { S[r] -= u[r] * m; });
      }
      mint();
      while (i < order.length) {
        var t0 = order[i].t, add = zero();
        while (i < order.length && order[i].t - t0 < SAME_ARRIVAL) { RES.forEach(function (r) { add[r] += order[i].res[r]; }); i++; }
        for (var k = 0; k < RES.length; k++) { var r = RES[k]; if (Math.min(S[r], n.cap) + add[r] > n.cap) return true; }
        RES.forEach(function (r) { S[r] += add[r]; });
        mint();
      }
      return false;
    }
    function flowFor(T) {
      var f = maxFlowAlloc(sources, demand(T), capLeft);
      return RES.every(function (r) { return f.miss[r] <= 0; }) ? f : null;
    }
    // Zweite Verteilung: Dörfer in Ankunftsreihenfolge, jedes hebt die gerade am weitesten zurückliegenden
    // Rohstoffe an (ausgeglichene Mischung), damit zwischendurch geprägt werden kann. Nie mehr als in den Speicher passt.
    function timeAlloc(T) {
      var rem = demand(T), S = {}, f = sources.map(function () { return zero(); });
      RES.forEach(function (r) { S[r] = n.stock[r] + n.inc[r]; });
      function mint() {
        var m = Infinity;
        RES.forEach(function (r) { if (u[r]) m = Math.min(m, Math.floor(S[r] / u[r])); });
        if (m > 0 && m < Infinity) RES.forEach(function (r) { S[r] -= u[r] * m; });
      }
      mint();
      var idx = sources.map(function (s, j) { return j; }).sort(function (a, b) { return (sources[a].travel || 0) - (sources[b].travel || 0); });
      var i = 0;
      while (i < idx.length) {
        var t0 = sources[idx[i]].travel || 0, pend = zero();
        while (i < idx.length && (sources[idx[i]].travel || 0) - t0 < SAME_ARRIVAL) {
          var j = idx[i++], s = sources[j], C = capLeft[s.id];
          var lim = {};
          RES.forEach(function (r) { lim[r] = u[r] ? Math.max(0, Math.min(rem[r], Math.max(0, s.res[r] - cfg.reserve), n.cap - Math.min(S[r], n.cap) - pend[r])) : 0; });
          function amt(L, r) { return Math.min(lim[r], Math.max(0, Math.ceil(L * u[r] - S[r] - pend[r]))); }
          function sumAt(L) { var t = 0; RES.forEach(function (r) { t += amt(L, r); }); return t; }
          var lo2 = 0, hi2 = 1e3;
          if (sumAt(hi2) <= C) lo2 = hi2;
          else for (var it = 0; it < 40; it++) { var mid = (lo2 + hi2) / 2; if (sumAt(mid) <= C) lo2 = mid; else hi2 = mid; }
          RES.forEach(function (r) { var x = amt(lo2, r); f[j][r] = x; pend[r] += x; rem[r] -= x; });
        }
        RES.forEach(function (r) { S[r] += pend[r]; });
        mint();
      }
      return RES.every(function (r) { return rem[r] <= 0; }) ? { f: f, miss: zero() } : null;
    }
    function feasible(T) {
      var f = flowFor(T);
      if (!f) return null;
      if (!overflows(f)) return f;
      var g = timeAlloc(T);
      return g && !overflows(g) ? g : null;
    }
    var lo = Infinity;
    RES.forEach(function (r) { if (u[r]) lo = Math.min(lo, level(r)); });
    lo = Math.max(0, Math.min(lo, N));
    var T = N, flow = feasible(N);
    if (!flow) {
      var hi = N;
      for (var it = 0; it < 30; it++) { var mid = (lo + hi) / 2; if (feasible(mid)) lo = mid; else hi = mid; }
      T = Math.floor(lo * 1000) / 1000;
      flow = feasible(T) || { f: sources.map(function () { return zero(); }) };
    }
    var D = demand(T), plan = [], got = zero(), why = {};
    sources.forEach(function (s, j) {
      var t = flow.f[j], sum = total(t);
      if (sum <= 0) {
        var needR = RES.filter(function (r) { return D[r] > 0; });
        why[s.id] = !needR.length ? 'nicht nötig' : s.merchants <= 0 ? 'keine Händler frei'
          : needR.every(function (r) { return s.res[r] <= cfg.reserve; }) ? lowWhy(s, needR) : 'nicht nötig';
        return;
      }
      RES.forEach(function (r) { got[r] += t[r]; });
      plan.push({ id: s.id, name: s.name, coord: s.coord, dist: s.dist, travel: s.travel, res: t,
        equiv: sum / total(u), merchants: Math.ceil(sum / cfg.merchantCap), sent: false });
    });
    plan.sort(function (a, b) { return (a.travel || 0) - (b.travel || 0); });
    var k = N;
    RES.forEach(function (r) { if (u[r]) k = Math.min(k, Math.floor(level(r, got[r]) + 1e-9)); });
    k = Math.max(0, k);
    var next = Math.min(N, k + 1), rest = zero(), restSets = Math.max(0, N - k), neck = [];
    if (restSets > 0) RES.forEach(function (r) {
      rest[r] = u[r] ? Math.max(0, next * u[r] + cfg.reserve - n.have[r] - got[r]) : 0;
      if (rest[r] > 0) neck.push(r);
    });
    var fN = T < N ? flowFor(Math.min(N, T + 0.01)) : null;
    var headLimited = !!(fN && overflows(fN) && !(function () { var g = timeAlloc(Math.min(N, T + 0.01)); return g && !overflows(g); })());
    return { plan: plan, rest: rest, restSets: restSets, why: why, k: k, N: N, T: T, neck: neck, got: got, headLimited: headLimited };
  }

  function ratio(u, f) { var o = {}; RES.forEach(function (r) { o[r] = Math.floor(u[r] * f); }); return o; }
  function makePlan(n, sources) { return n.mode === 'sets' ? distributeSets(n, sources) : distribute(n.need, sources); }
  function hasNeed(n) { return n.mode === 'sets' ? n.sets > 0 : total(n.need) > 0; }

  // Schnellste Dörfer mit freien Händlern wählen, bis der Bedarf gedeckt ist
  function autoSelect(st) {
    var n = computeNeed(st), chosen = [];
    if (!hasNeed(n)) return chosen;
    for (var i = 0; i < st.sources.length; i++) {
      if (total(makePlan(n, st.sources.filter(function (s) { return chosen.indexOf(s.id) >= 0; })).rest) <= 0) break;
      var s = st.sources[i];
      if (s.merchants > 0 && RES.some(function (r) { return s.res[r] > cfg.reserve; })) chosen.push(s.id);
    }
    return chosen;
  }

  // =====================================================================
  // Fenster
  // =====================================================================
  function openRequest(items) {
    css();
    var st = { items: items.slice(), incoming: zero(), incomingAuto: false, sources: [], sel: [], plan: null, locked: false, busy: false, binfo: null };
    win('<div id="ra"><p class="ra-muted" style="padding:14px">Lade Dörfer, Laufzeiten und eingehende Rohstoffe …</p></div>');
    $.when(loadStock(st), getBuildingInfo()).done(function (ok, binfo) {
      st.binfo = binfo;
      st.sel = autoSelect(st);
      render(st);
    }).fail(function () {
      win('<div id="ra"><p class="ra-warn">Konnte die Produktionsübersicht nicht laden (Premium aktiv?).</p></div>');
    });
  }

  // Bestände, Händler, Laufzeiten und Eingehendes frisch laden
  function loadStock(st) {
    var srcP = loadSources().then(null, function () { return $.Deferred().resolve([]).promise(); });
    return $.when(srcP, loadCallPage(), getCoin()).then(function (sources, call, conf) {
      var idMap = (sources && sources.idMap) || {}, resMap = (sources && sources.resMap) || {};
      st.noId = 0;
      if ((!sources || !sources.length) && call && call.villages && call.villages.length) {
        sources = call.villages.map(function (v) { if (!v.id && idMap[v.coord]) v.id = idMap[v.coord]; return v; });
        st.noId = sources.filter(function (v) { return !v.id; }).length;
        sources = sources.filter(function (v) { return v.id; });
        sources.forEach(function (v) { if (resMap[v.id]) v.res = resMap[v.id]; });
        st.srcFallback = true;
      }
      st.diag = call && call.diag;
      var speed = (conf && conf.speed) || 1;
      st.sources = (sources || []).map(function (s) {
        var t = call && call.travel[s.coord];
        s.travel = t != null ? t : Math.round(s.dist * 360 / speed);
        s.travelEst = t == null;
        return s;
      }).sort(function (a, b) { return a.travel - b.travel; });
      if (call && call.inc) { st.incoming = call.inc; st.incomingAuto = true; }
      return !!(call && call.inc);
    });
  }

  // Das Spiel hat eine Anforderung abgelehnt: neu lesen, neu planen und sagen, was sich geändert hat. Nichts wird von selbst verschickt.
  function replan(st, p) {
    var before = st.sources, sent = st.plan.plan.filter(function (x) { return x.sent; });
    st.note = 'Abgelehnt – Bestände werden neu gelesen …';
    update(st);
    loadStock(st).done(function (incRead) {
      st.busy = false;
      if (!st.sources.length) { st.sources = before; st.note = 'Abgelehnt – neue Bestände ließen sich nicht laden. Bitte Collector neu öffnen.'; update(st); return; }
      // Schon Verschicktes zählt als eingehend (liest die Seite „Eingehend“ selbst, steckt es dort schon drin)
      if (!incRead) sent.forEach(function (x) { RES.forEach(function (r) { st.incoming[r] = num(st.incoming[r]) + x.res[r]; }); });
      var now = st.sources.filter(function (s) { return s.id === p.id; })[0];
      var low = now ? RES.filter(function (r) { return now.res[r] < p.res[r]; }) : [];
      var few = now && now.merchants < p.merchants;
      st.note = p.name + ': ' + (!now ? 'Das Dorf ist nicht mehr in der Liste.'
        : low.length ? 'Dort liegen inzwischen nur noch ' + low.map(function (r) { return fmt(now.res[r]) + ' ' + RES_DE[r] + ' (angefragt ' + fmt(p.res[r]) + ')'; }).join(', ') + '. Neu geplant.'
        : few ? 'Dort sind nur noch ' + now.merchants + ' Händler frei (gebraucht ' + p.merchants + '). Neu geplant.'
        : 'Laut Übersicht reicht der Bestand (' + RES.map(function (r) { return fmt(now.res[r]); }).join(' / ') + '), das Spiel hat trotzdem abgelehnt. Bitte Screenshot schicken.');
      st.locked = false;
      st.planId = null;            // neuer Plan, damit Sentinel eine zweite Lieferung aus demselben Dorf nicht für die erste hält
      st.sel = autoSelect(st);
      update(st);
    }).fail(function () { st.busy = false; st.note = 'Abgelehnt – neue Bestände ließen sich nicht laden. Bitte Collector neu öffnen.'; update(st); });
  }

  function resLine(o, cls) {
    return '<div class="ra-res ' + (cls || '') + '">' + RES.map(function (r) { return '<span>' + icon(r) + fmt(o[r]) + '</span>'; }).join('') + '</div>';
  }

  function render(st) {
    var inp = 'type="number" min="0"';
    var html = '<div id="ra">' +
      '<div class="ra-top"><h3>Collector</h3><span class="ra-muted">nach ' + esc(gd.village.display_name || gd.village.name) + '</span></div>' +

      '<div class="ra-card"><div class="ra-head">Anzufordern<a id="ra_addToggle">+ Menge</a></div>' +
        '<div class="ra-sum" id="ra_sum"></div>' +
        '<div class="ra-chips" id="ra_chips"></div>' +
        '<div id="ra_info"></div>' +
        '<div id="ra_add" style="display:none;padding:0 10px 8px">' +
          icon('wood') + '<input id="ra_mw" ' + inp + '> ' + icon('stone') + '<input id="ra_ms" ' + inp + '> ' +
          icon('iron') + '<input id="ra_mi" ' + inp + '> <a href="#" class="btn" id="ra_addM">Hinzufügen</a></div>' +
        '<details id="ra_det"><summary>Berechnung</summary><div class="ra-grid" id="ra_calc"></div></details>' +
        '<div id="ra_warn"></div>' +
      '</div>' +

      '<div class="ra-card"><div class="ra-head">Lieferdörfer<span><a id="ra_auto">Automatisch</a><a id="ra_none">Keine</a></span></div>' +
        '<div class="ra-list" id="ra_list"></div>' +
        '<details><summary>Einstellungen</summary><div style="margin-top:6px">' +
          'Reserve je Rohstoff <span class="ra-muted">(Liefer- und Zieldorf)</span> <input id="ra_reserve" ' + inp + ' value="' + cfg.reserve + '"> &nbsp; ' +
          '<label style="display:flex;align-items:center;gap:7px;margin:8px 0"><input type="checkbox" id="ra_tres"' + (cfg.targetReserve ? ' checked' : '') + '> Auch nach dem Bau eines Gebäudes Reserve im Zieldorf lassen</label>' +
          'Kapazität je Händler <input id="ra_mcap" ' + inp + ' value="' + cfg.merchantCap + '"></div></details>' +
      '</div>' +

      '<div class="ra-foot" id="ra_foot"></div>' +
    '</div>';
    win(html);
    bind(st);
    update(st);
  }

  function update(st) {
    var n = computeNeed(st);
    if (!st.locked) {
      var srcs = st.sources.filter(function (s) { return st.sel.indexOf(s.id) >= 0; });
      st.plan = hasNeed(n) && srcs.length ? makePlan(n, srcs) : null;
      if (st.plan) st.plan.extra = n.extra;
    }
    st.mode = n.mode;
    var shown = n.mode === 'sets' && st.plan ? st.plan.got : n.need;
    $('#ra_sum').html(RES.map(function (r) { return '<span>' + icon(r) + fmt(shown[r]) + '</span>'; }).join('') +
      (n.mode === 'sets' && st.plan ? '<span class="ra-muted" style="font-size:12px;font-weight:normal;align-self:center">→ ' + st.plan.k + ' von ' + st.plan.N + ' ' + KIND[n.kind][1] + '</span>' : ''));
    var incTot = n.mode === 'sets' ? total(n.inc) : 0;
    $('#ra_info').html(n.mode === 'sets' && n.sets > 0
      ? '<div class="ra-info"><b>Gleichmäßig:</b> Der Rohstoff, der am weitesten zurückliegt, wird zuerst aufgefüllt – keiner wird über die anderen hinaus angefordert, ' +
        'so bleibt nichts dauerhaft im Lager liegen. Nach dem Prägen bleibt im Dorf die <b>Reserve von ' + fmt(cfg.reserve) + '</b> je Rohstoff, wie bei den Lieferdörfern. ' +
        'Lager und Unterwegs werden laufend automatisch verprägt. Die Lieferungen sind in ihrer Ankunftsreihenfolge durchgerechnet – dazwischen wird geprägt, der Speicher (' + fmt(n.cap) + ') läuft nicht über.' +
        '<br><b>Unterwegs zum Dorf:</b> ' + (incTot > 0 ? RES.map(function (r) { return icon(r) + fmt(n.inc[r]); }).join(' ') + ' – wird eingerechnet.'
          : (st.incomingAuto ? 'nichts.' : '<span style="color:#a01800">nicht erkannt – falls noch etwas unterwegs ist, unter „Berechnung“ eintragen.</span>')) + '</div>'
      : '');
    $('#ra_chips').html(st.items.length
      ? st.items.map(function (it, i) {
          var bi = it.bid && st.binfo && st.binfo[it.bid];
          if (it.kind) return '<span class="ra-chip"><input type="number" class="ra_n" data-i="' + i + '" min="1" value="' + it.n + '"' + (st.locked ? ' disabled' : '') + '> ' +
            KIND[it.kind][it.n > 1 ? 1 : 0] + (st.locked ? '' : '<a class="ra_rm" data-i="' + i + '" title="Entfernen">×</a>') + '</span>';
          var lab = bi && it.from
            ? esc(it.name) + ' Stufe ' + it.from + ' <span class="ra-muted">bis</span> <input type="number" class="ra_to" data-i="' + i + '" min="' + it.from + '" max="' + (bi.max || 99) + '" value="' + it.to + '"' + (st.locked ? ' disabled' : '') + '>'
            : esc(it.label);
          return '<span class="ra-chip">' + lab + (st.locked ? '' : '<a class="ra_rm" data-i="' + i + '" title="Entfernen">×</a>') + '</span>';
        }).join('')
      : '<span class="ra-muted">Noch nichts ausgewählt – über „+ Menge“ eine Menge eintragen.</span>');
    var inp = 'type="number" min="0"' + (st.locked ? ' disabled' : '');
    $('#ra_calc').html(
      '<span>Bedarf</span>' + RES.map(function (r) { return '<span>' + icon(r) + fmt(n.sum[r]) + '</span>'; }).join('') +
      '<label><input type="checkbox" id="ra_deduct"' + (cfg.deductStock ? ' checked' : '') + (st.locked ? ' disabled' : '') + '> − im Dorf</label>' +
        RES.map(function (r) { return '<span>' + icon(r) + fmt(gd.village[r]) + '</span>'; }).join('') +
      (n.extra && total(n.extra) > 0 ? '<span>+ Reserve</span>' + RES.map(function (r) { return '<span>' + icon(r) + fmt(n.extra[r]) + '</span>'; }).join('') : '') +
      '<span>− eingehend' + (st.incomingAuto ? '' : ' <span class="ra-muted">(von Hand)</span>') + '</span>' +
        RES.map(function (r) { return '<span><input class="ra_inc" data-r="' + r + '" ' + inp + ' value="' + st.incoming[r] + '"></span>'; }).join('')
    );
    var warn = n.warn.slice();
    if (st.note) warn.unshift(st.note);
    if (st.plan && n.mode === 'sets' && st.plan.restSets > 0) {
      var nk = st.plan.neck.length ? st.plan.neck : [];
      warn.push((total(st.plan.got) > 0 && st.plan.T % 1 > 0.001 ? 'Teillieferung: ' + nk.map(function (r) { return RES_DE[r]; }).join('/') + ' wird so weit aufgefüllt, wie es geht. ' : '') +
        'Für ' + KIND[n.kind][0] + ' Nr. ' + (st.plan.k + 1) + ' fehlen danach noch ' +
        nk.map(function (r) { return fmt(st.plan.rest[r]) + ' ' + RES_DE[r]; }).join(', ') +
        (st.plan.headLimited ? ' – mehr würde bei dieser Ankunftsreihenfolge den Speicher überlaufen lassen; nach dem nächsten Prägen erneut anfordern.'
          : ' – Dörfer mit mehr ' + nk.map(function (r) { return RES_DE[r]; }).join('/') + ' oder freien Händlern anhaken oder die Reserve senken.'));
    } else if (st.plan && total(st.plan.rest) > 0) {
      // Fehlt nur an der Reserve im Zieldorf etwas, reicht es für den Bau trotzdem
      if (RES.every(function (r) { return st.plan.rest[r] <= n.extra[r]; })) warn.push('Für den Bau reicht es, die Reserve im Zieldorf wird aber nicht ganz voll.');
      else warn.push('Nicht gedeckt: ' + RES.filter(function (r) { return st.plan.rest[r] > 0; }).map(function (r) { return fmt(st.plan.rest[r]) + ' ' + RES_DE[r]; }).join(', ') + ' – weitere Dörfer anhaken oder Reserve senken.');
    }
    $('#ra_warn').html(warn.length ? '<div class="ra-warn">' + warn.map(esc).join('<br>') + '</div>' : '');
    renderList(st);
  }

  function planFor(st, id) {
    if (!st.plan) return null;
    for (var i = 0; i < st.plan.plan.length; i++) if (st.plan.plan[i].id === id) return { p: st.plan.plan[i], i: i };
    return null;
  }

  function renderList(st) {
    $('#ra_list').html(st.sources.length ? st.sources.map(function (s) {
      var on = st.sel.indexOf(s.id) >= 0, pl = planFor(st, s.id);
      var cls = 'ra-row' + (on ? ' on' : '') + (pl && pl.p.sent ? ' sent' : '');
      var act = '';
      if (pl) act = pl.p.sent ? '<span class="ra-ok" title="angefordert">✓ erledigt</span>' : '<a href="#" class="btn ra_send" data-i="' + pl.i + '">Anfordern</a>';
      else if (on) act = '<span class="ra-muted ra-why">' + esc((st.plan && st.plan.why && st.plan.why[s.id]) || 'nicht nötig') + '</span>';
      return '<div class="' + cls + '">' +
        '<input type="checkbox" class="ra_src" value="' + s.id + '"' + (on ? ' checked' : '') + (st.locked ? ' disabled' : '') + '>' +
        '<div class="ra-name" title="' + esc(s.name) + ' – ' + s.dist.toFixed(1) + ' Felder' + (s.travelEst ? ', Laufzeit geschätzt' : '') + '">' + esc(s.name) +
          ' <span class="ra-muted">' + (s.travelEst ? '≈' : '') + dur(s.travel) + (on ? ' · an ' + arrival(s.travel) : '') +
'</span></div>' +
        (pl ? resLine(pl.p.res, 'plan') : resLine(s.res, 'stock')) +
        '<div class="ra-mer" title="' + (pl ? 'benötigte Händler (von ' + s.merchants + ' freien)' + (pl.p.equiv ? ' – entspricht ' + dez(pl.p.equiv) + ' ' + KIND[st.items[0].kind][1] : '') : 'freie Händler') + '">' + (pl ? pl.p.merchants + ' H.' : s.merchants + ' frei') + '</div>' +
        '<div class="ra-act">' + act + '</div></div>';
    }).join('') : '<p class="ra-warn" style="padding:8px">Keine Lieferdörfer gefunden' + (st.noId ? ' (' + st.noId + ' Dörfer erkannt, aber ohne Dorf-ID)' : '') +
      '. <a href="#" id="ra_diag">Diagnose kopieren</a> und an Maltox schicken.</p>');
    $('#ra_diag').off('click').on('click', function (ev) {
      ev.preventDefault();
      var txt = 'RohAnf ' + (typeof VERSION !== 'undefined' ? VERSION : '') + ' | ' + navigator.userAgent + '\n' + (st.diag || '(keine Daten)');
      var done = function () { msg('SuccessMessage', 'Diagnose kopiert – bitte einfügen und schicken.'); };
      try { navigator.clipboard.writeText(txt).then(done, function () { window.prompt('Diagnose kopieren:', txt); }); }
      catch (e) { window.prompt('Diagnose kopieren:', txt); }
    });
    renderFoot(st);
  }

  function renderFoot(st) {
    var $f = $('#ra_foot');
    if (!st.plan || !st.plan.plan.length) { $f.html('<span class="ra-muted">' + (st.items.length ? 'Lieferdörfer auswählen.' : '') + '</span>'); return; }
    var all = st.plan.plan.length, done = st.plan.plan.filter(function (p) { return p.sent; }).length;
    var last = Math.max.apply(null, st.plan.plan.map(function (p) { return p.travel || 0; }));
    var info = done + ' von ' + all + ' angefordert' + (total(st.plan.rest) <= 0 ? ' · alles da um ca. <b>' + arrival(last) + '</b>' : '') +
      (st.locked ? ' · Plan gesperrt (für neuen Plan Fenster neu öffnen)' : ' · ein Klick = eine Anforderung');
    $f.html('<span class="ra-muted" title="' + esc(info.replace(/<[^>]+>/g, '')) + '">' + info + '</span>' +
      (done < all ? '<a href="#" class="btn btn-confirm-yes" id="ra_next">Nächstes anfordern (' + (done + 1) + '/' + all + ')</a>'
                  : '<a href="#" class="btn btn-confirm-yes ra-done">Alles angefordert ✓</a>'));
  }

  function send(st, i) {
    if (st.busy || !st.plan) return;
    var p = st.plan.plan[i];
    if (!p || p.sent) return;
    st.busy = true;
    st.locked = true;
    var resource = {};
    resource[p.id] = { wood: p.res.wood, stone: p.res.stone, iron: p.res.iron };
    dbg('Anforderung:', p.name, resource);
    w.TribalWars.post('market', { ajaxaction: 'call', village: gd.village.id },
      { 'select-village': p.id, target_id: 0, resource: resource },
      function () {
        p.sent = true;
        st.busy = false;
        st.note = '';
        msg('SuccessMessage', 'Angefordert aus ' + p.name + ': ' + fmt(p.res.wood) + ' / ' + fmt(p.res.stone) + ' / ' + fmt(p.res.iron));
        toSentinel(st, p);
        update(st);
      },
      function () { replan(st, p); }
    );
  }

  // Was für den Bau selbst noch fehlt (ohne die Reserve, die danach liegen bleiben soll)
  function buildRest(st) {
    var o = zero();
    RES.forEach(function (r) { o[r] = Math.max(0, st.plan.rest[r] - ((st.plan.extra || {})[r] || 0)); });
    return o;
  }

  // Sentinel (falls installiert) macht aus den Anforderungen eines Plans ein To-do und erinnert, wenn alles da ist.
  // Hier passiert nur: Eintrag in den Browser-Speicher + Ereignis auf der Seite. Keine Anfrage an DS, nichts an fremde Server.
  function toSentinel(st, p) {
    try {
      st.planId = st.planId || Date.now().toString(36);
      var t = serverNow(); if (t < 1e12) t *= 1000;
      var items = st.items.map(function (it) {
        if (it.kind) return { kind: it.kind, label: it.label };
        if (it.bid && it.name && it.to) return { b: it.bid, to: it.to, label: it.name + ' Stufe ' + (it.from && it.to !== it.from ? it.from + '–' + it.to : it.to) };
        return { label: it.bid ? it.label : 'freie Menge (' + it.label + ')' };
      });
      var sets = st.items.some(function (it) { return it.kind; });
      var q = load('sentinel_rohanf_q', []);
      if (!Array.isArray(q)) q = [];
      q.push({
        uid: st.planId + ':' + p.id, plan: st.planId, world: gd.world, sent: Math.floor(t / 1000),
        target: { id: String(gd.village.id), name: gd.village.name, coord: gd.village.x + '|' + gd.village.y },
        source: { id: String(p.id), name: p.name }, res: p.res, travel: p.travel || 0, items: items,
        missing: sets || !st.plan ? null : buildRest(st)
      });
      save('sentinel_rohanf_q', q.slice(-100));
      document.dispatchEvent(new CustomEvent('sentinel:rohstoffe'));
      // Am Handy läuft Sentinel nicht ständig mit: dann seinen Schnellleisten-Eintrag kurz nachladen, der die Anforderung meldet
      if (!w.__sentinelLive) {
        var qb = null; try { qb = localStorage.getItem('dsn_qb_url'); } catch (e) { qb = null; }
        if (qb && /^https:\/\/[^\s'"]+\/q\/[\w-]+\.js$/.test(qb) && !w.__sentinelRohLoading) {
          w.__sentinelRohLoading = true; w.__sentinelRoh = true;
          $.getScript(qb).always(function () { w.__sentinelRohLoading = false; });
        }
      }
    } catch (e) { dbg('Sentinel:', e); }
  }

  function bind(st) {
    var $d = $(document);
    $d.off('.ra');
    function guard(fn) { return function (ev) { if (ev && this.tagName === 'A') ev.preventDefault(); if (st.locked) return; fn.call(this, ev); }; }
    $d.on('click.ra', '#ra_addToggle', guard(function () { $('#ra_add').toggle(); $('#ra_mw').trigger('focus'); }));
    $d.on('click.ra', '#ra_addM', guard(function () {
      var c = { wood: num($('#ra_mw').val()), stone: num($('#ra_ms').val()), iron: num($('#ra_mi').val()) };
      if (total(c) > 0) {
        st.items.push({ label: fmt(c.wood) + ' / ' + fmt(c.stone) + ' / ' + fmt(c.iron), cost: c });
        $('#ra_add').hide().find('input').val('');
        st.sel = autoSelect(st); update(st);
      }
    }));
    $d.on('change.ra', '.ra_n', guard(function () {
      var it = st.items[num($(this).data('i'))];
      if (!it || !it.kind) return;
      var nn = Math.max(1, num(this.value));
      st.items[num($(this).data('i'))] = setItem(it.kind, it.unit, nn);
      st.sel = autoSelect(st); update(st);
    }));
    $d.on('change.ra', '.ra_to', guard(function () {
      var it = st.items[num($(this).data('i'))], bi = it && st.binfo && st.binfo[it.bid];
      if (!it || !bi) return;
      it.to = Math.min(Math.max(num(this.value), it.from), bi.max || 99);
      it.cost = itemCost(it, st.binfo);
      st.sel = autoSelect(st); update(st);
    }));
    $d.on('click.ra', '.ra_rm', guard(function () { st.items.splice(num($(this).data('i')), 1); st.sel = autoSelect(st); update(st); }));
    $d.on('change.ra', '#ra_deduct', guard(function () { cfg.deductStock = this.checked; saveCfg(); st.sel = autoSelect(st); update(st); }));
    $d.on('change.ra', '#ra_tres', guard(function () { cfg.targetReserve = this.checked; saveCfg(); st.sel = autoSelect(st); update(st); }));
    $d.on('change.ra', '.ra_inc', guard(function () { st.incoming[$(this).data('r')] = num(this.value); st.sel = autoSelect(st); update(st); }));
    $d.on('change.ra', '#ra_reserve, #ra_mcap', guard(function () {
      cfg.reserve = num($('#ra_reserve').val());
      cfg.merchantCap = Math.max(1, num($('#ra_mcap').val()) || 1000);
      saveCfg(); st.sel = autoSelect(st); update(st);
    }));
    $d.on('change.ra', '.ra_src', guard(function () {
      var id = this.value;
      if (this.checked) { if (st.sel.indexOf(id) < 0) st.sel.push(id); }
      else st.sel = st.sel.filter(function (x) { return x !== id; });
      st.sel.sort(function (a, b) { return srcIndex(st, a) - srcIndex(st, b); });
      update(st);
    }));
    $d.on('click.ra', '#ra_auto', guard(function () { st.sel = autoSelect(st); update(st); }));
    $d.on('click.ra', '#ra_none', guard(function () { st.sel = []; update(st); }));
    $d.on('click.ra', '.ra_send', function (ev) { ev.preventDefault(); send(st, num($(this).data('i'))); });
    $d.on('click.ra', '#ra_next', function (ev) {
      ev.preventDefault();
      if (!st.plan) return;
      for (var i = 0; i < st.plan.plan.length; i++) if (!st.plan.plan[i].sent) { send(st, i); return; }
    });
  }
  function srcIndex(st, id) { for (var i = 0; i < st.sources.length; i++) if (st.sources[i].id === id) return i; return 1e9; }
})();
