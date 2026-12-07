/*
 * Barbarenfinder Extended by Maltox
 * ------------------------------------------------------------
 * Eigener Nachbau der Idee "Barb finder" (Sophie / Shinko to Kuma),
 * deutlich erweitert:
 *  - Herkunft: aktuelles Dorf, eigene Koordinate oder "nächstes eigenes Dorf"
 *    (jede Barbare wird dem nächstgelegenen eigenen Dorf zugeordnet)
 *  - Filter: Radius von–bis, Punkte von–bis, max. Laufzeit einer Einheit,
 *    max. Ziele pro Herkunftsdorf
 *  - Abgleich mit dem Farm-Assistenten -> "Neu für FarmGod" (noch nicht im FA)
 *  - Ausgabe: Tabelle mit Laufzeit + Angriffs-Link, Koordinatenliste, BB-Code
 *  - Anfarm-Modus: Versammlungsplatz wird mit Ziel + Truppenvorlage befüllt,
 *    Abschicken immer per eigenem Klick
 *  - Kartenmarkierung der Treffer (auf der Karte)
 *
 * Einbinden (Schnellleiste):
 * javascript:$.getScript('https://maltox-ds.github.io/ds-scripts/barbFinderExtended.js');
 */
(function () {
  'use strict';

  if (typeof game_data === 'undefined' || typeof $ === 'undefined') {
    alert('Bitte im Spiel (Die Stämme) ausführen.');
    return;
  }

  var VERSION = '1.0.0';
  var NS = 'bfx_' + game_data.world + '_' + game_data.player.id + '_';
  var SITTER = game_data.player.sitter && game_data.player.sitter !== '0';
  var UNITS = ['spear', 'sword', 'axe', 'archer', 'spy', 'light', 'marcher', 'heavy', 'ram', 'catapult', 'knight'];
  var UNIT_NAMES = {
    spear: 'Speer', sword: 'Schwert', axe: 'Axt', archer: 'Bogen', spy: 'Späher',
    light: 'LK', marcher: 'BB', heavy: 'SK', ram: 'Ramme', catapult: 'Kata', knight: 'Paladin'
  };

  // ---------- Speicher ----------
  var store = {
    get: function (k, d) {
      try { var v = localStorage.getItem(NS + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; }
    },
    set: function (k, v) {
      try { localStorage.setItem(NS + k, JSON.stringify(v)); } catch (e) { /* Speicher voll/gesperrt */ }
    },
    del: function (k) { try { localStorage.removeItem(NS + k); } catch (e) { /* egal */ } }
  };

  var DEFAULTS = {
    origin: 'current',      // current | nearest | custom
    cx: '', cy: '',
    rMin: 0, rMax: 15,
    pMin: 0, pMax: 12000,
    unit: 'light',
    maxRun: 0,              // Minuten, 0 = aus
    perVillage: 0,          // max. Ziele je Herkunftsdorf, 0 = aus
    onlyNew: true,          // nur Barbaren, die nicht im Farm-Assistenten sind
    sort: 'dist',           // dist | points
    template: { spy: 1, light: 0 }
  };

  function settings() {
    var s = $.extend(true, {}, DEFAULTS, store.get('settings', {}));
    return s;
  }

  // ---------- Hilfen ----------
  function linkBase(villageId) {
    return '/game.php?' + (SITTER ? 't=' + game_data.player.id + '&' : '') + 'village=' + villageId;
  }
  function placeLink(originId, targetId) {
    return linkBase(originId) + '&screen=place&target=' + targetId;
  }
  function dist(ax, ay, bx, by) { return Math.hypot(ax - bx, ay - by); }
  function fmtTime(min) {
    var s = Math.round(min * 60), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
    return h + ':' + String(m).padStart(2, '0') + ':' + String(sec).padStart(2, '0');
  }
  function num(v, d) { var n = parseFloat(String(v).replace(',', '.')); return isNaN(n) ? d : n; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function status(txt) { $('#bfx_status').text(txt); }

  // ---------- Daten laden ----------
  function loadVillages() {
    var cache = store.get('villages', null);
    if (cache && Date.now() - cache.t < 60 * 60 * 1000) return Promise.resolve(cache.d);
    status('Lade Dorfdaten (village.txt) …');
    return $.get('/map/village.txt').then(function (txt) {
      // Format: id, name, x, y, spieler, punkte, rang
      var list = [];
      var lines = txt.split('\n');
      for (var i = 0; i < lines.length; i++) {
        var c = lines[i].split(',');
        if (c.length < 6) continue;
        list.push([+c[0], +c[2], +c[3], +c[4], +c[5], c[1]]);
      }
      // nur Barbaren + eigene Dörfer cachen (spart Speicher)
      var me = +game_data.player.id;
      var slim = list.filter(function (v) { return v[3] === 0 || v[3] === me; });
      store.set('villages', { t: Date.now(), d: slim });
      return slim;
    });
  }

  function loadUnitSpeeds() {
    var cache = store.get('units', null);
    if (cache) return Promise.resolve(cache);
    return $.get('/interface.php?func=get_unit_info').then(function (xml) {
      var speeds = {};
      $(xml).find('config').children().each(function () {
        speeds[this.nodeName] = parseFloat($(this).find('speed').text());
      });
      store.set('units', speeds);
      return speeds;
    }, function () { return {}; });
  }

  // Koordinaten aller Dörfer aus dem Farm-Assistenten (alle Seiten)
  async function loadFarmAssistant() {
    var cache = store.get('fa', null);
    if (cache && Date.now() - cache.t < 10 * 60 * 1000) return new Set(cache.d);
    var coords = new Set();
    var base = linkBase(game_data.village.id) + '&screen=am_farm';
    var parse = function (html) {
      var $p = $('<div>').html(html);
      var $list = $p.find('#plunder_list');
      if (!$list.length) return null;
      var m, re = /\((\d{1,3})\|(\d{1,3})\)/g, txt = $list.text();
      while ((m = re.exec(txt))) coords.add(m[1] + '|' + m[2]);
      var pages = 1;
      $p.find('#plunder_list_nav').first().find('a.paged-nav-item, strong').each(function () {
        var n = parseInt($(this).text().replace(/[^\d]/g, ''), 10);
        if (n > pages) pages = n;
      });
      return pages;
    };
    status('Lese Farm-Assistent Seite 1 …');
    var first = await $.get(base + '&Farm_page=0');
    var pages = parse(first);
    if (pages === null) throw new Error('Farm-Assistent nicht gefunden (Premium/Freigabe?)');
    for (var p = 1; p < pages; p++) {
      await sleep(250);
      status('Lese Farm-Assistent Seite ' + (p + 1) + '/' + pages + ' …');
      parse(await $.get(base + '&Farm_page=' + p));
    }
    store.set('fa', { t: Date.now(), d: Array.from(coords) });
    return coords;
  }

  // ---------- Suche ----------
  function search(villages, faSet, speeds, s) {
    var me = +game_data.player.id;
    var own = villages.filter(function (v) { return v[3] === me; });
    var barbs = villages.filter(function (v) { return v[3] === 0; });

    var origins;
    if (s.origin === 'custom') {
      origins = [[game_data.village.id, s.cx, s.cy, me, 0, 'Koordinate']];
    } else if (s.origin === 'nearest') {
      origins = own.length ? own : [[game_data.village.id, game_data.village.x, game_data.village.y, me, 0, game_data.village.name]];
    } else {
      origins = [[game_data.village.id, +game_data.village.x, +game_data.village.y, me, 0, game_data.village.name]];
    }

    var unitSpeed = speeds[s.unit] || 0;
    var res = [], inFA = 0;
    for (var i = 0; i < barbs.length; i++) {
      var b = barbs[i];
      if (b[4] < s.pMin || b[4] > s.pMax) continue;
      // nächstes Herkunftsdorf
      var best = null, bd = Infinity;
      for (var j = 0; j < origins.length; j++) {
        var d = dist(b[1], b[2], origins[j][1], origins[j][2]);
        if (d < bd) { bd = d; best = origins[j]; }
      }
      if (bd < s.rMin || bd > s.rMax) continue;
      var run = unitSpeed ? bd * unitSpeed : 0;
      if (s.maxRun > 0 && run > s.maxRun) continue;
      var key = b[1] + '|' + b[2];
      var known = faSet ? faSet.has(key) : false;
      if (known) inFA++;
      if (s.onlyNew && known) continue;
      res.push({ id: b[0], x: b[1], y: b[2], pts: b[4], d: bd, run: run, fa: known, o: best });
    }

    res.sort(s.sort === 'points'
      ? function (a, b) { return b.pts - a.pts || a.d - b.d; }
      : function (a, b) { return a.d - b.d; });

    if (s.perVillage > 0) {
      var count = {};
      res = res.filter(function (r) {
        count[r.o[0]] = (count[r.o[0]] || 0) + 1;
        return count[r.o[0]] <= s.perVillage;
      });
    }
    return { list: res, inFA: inFA, origins: origins.length };
  }

  // ---------- Kartenmarkierung ----------
  function markOnMap(list) {
    $('#bfx_mapstyle').remove();
    if (!list.length) return;
    var css = list.slice(0, 3000).map(function (r) {
      return '#map_village_' + r.id + '{outline:3px solid ' + (r.fa ? '#2b8a3e' : '#e8590c') + ';outline-offset:-3px;}';
    }).join('\n');
    $('<style id="bfx_mapstyle">').text(css).appendTo('head');
  }

  // ---------- Anfarm-Modus (Versammlungsplatz) ----------
  function startQueue(list) {
    var q = list.map(function (r) { return { o: r.o[0], t: r.id, c: r.x + '|' + r.y }; });
    store.set('queue', { i: 0, q: q });
    if (q.length) location.href = placeLink(q[0].o, q[0].t);
  }

  function placeBar() {
    var data = store.get('queue', null);
    if (!data || !data.q.length) return false;
    var s = settings();
    var cur = data.q[data.i];
    if (!cur) { store.del('queue'); return false; }

    // Truppen laut Vorlage eintragen (nur wenn vorhanden)
    var missing = [];
    Object.keys(s.template).forEach(function (u) {
      var want = +s.template[u] || 0;
      var $in = $('#unit_input_' + u);
      if (!want || !$in.length) return;
      var have = parseInt($in.attr('data-all-count'), 10);
      if (isNaN(have)) have = parseInt($('#units_entry_all_' + u).text().replace(/[^\d]/g, ''), 10) || 0;
      if (have >= want) $in.val(want).trigger('change');
      else missing.push(UNIT_NAMES[u] || u);
    });
    // Ziel eintragen, falls target-Parameter nicht gegriffen hat
    var xy = cur.c.split('|');
    if (!$('#inputx').val()) { $('#inputx').val(xy[0]); $('#inputy').val(xy[1]); }
    var $coord = $('.target-input-field');
    if ($coord.length && !$coord.val()) $coord.val(cur.c).trigger('input');

    $('#bfx_bar').remove();
    var $bar = $('<div id="bfx_bar">').css({
      position: 'fixed', left: '50%', bottom: '10px', transform: 'translateX(-50%)', zIndex: 99999,
      background: '#f4e4bc', border: '2px solid #7d510f', borderRadius: '6px', padding: '8px 12px',
      boxShadow: '0 2px 8px rgba(0,0,0,.4)', fontSize: '13px', display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap'
    }).html(
      '<b>Anfarmen ' + (data.i + 1) + '/' + data.q.length + '</b> → ' + esc(cur.c) +
      (missing.length ? ' <span style="color:#c92a2a">fehlt: ' + esc(missing.join(', ')) + '</span>' : '') +
      ' <button class="btn" id="bfx_next">Nächstes ▶</button>' +
      ' <button class="btn" id="bfx_skip">Überspringen</button>' +
      ' <button class="btn" id="bfx_stop">Beenden</button>'
    ).appendTo('body');

    var go = function () {
      data.i++;
      if (data.i >= data.q.length) { store.del('queue'); UI.SuccessMessage('Liste fertig.'); $bar.remove(); return; }
      store.set('queue', data);
      location.href = placeLink(data.q[data.i].o, data.q[data.i].t);
    };
    $('#bfx_next, #bfx_skip').on('click', go);
    $('#bfx_stop').on('click', function () { store.del('queue'); $bar.remove(); });
    return true;
  }

  // ---------- Oberfläche ----------
  function templateInputs(s) {
    return UNITS.filter(function (u) { return game_data.units.indexOf(u) !== -1; }).map(function (u) {
      return '<label style="display:inline-block;margin:2px 6px 2px 0">' +
        '<img src="' + image_base + 'unit/unit_' + u + '.png" style="vertical-align:middle"> ' +
        '<input type="number" min="0" class="bfx_tpl" data-u="' + u + '" value="' + (+s.template[u] || 0) + '" style="width:48px"></label>';
    }).join('');
  }

  function openDialog() {
    var s = settings();
    var unitOpts = game_data.units.filter(function (u) { return u !== 'militia' && u !== 'snob'; }).map(function (u) {
      return '<option value="' + u + '"' + (s.unit === u ? ' selected' : '') + '>' + (UNIT_NAMES[u] || u) + '</option>';
    }).join('');

    var html =
      '<div id="bfx" style="max-width:720px;font-size:13px">' +
      '<h3 style="margin:0 0 6px">Barbarenfinder Extended <small style="font-weight:normal">v' + VERSION + ' by Maltox</small></h3>' +
      '<table class="vis" style="width:100%"><tbody>' +
      '<tr><td>Herkunft</td><td>' +
        '<select id="bfx_origin">' +
          '<option value="current"' + (s.origin === 'current' ? ' selected' : '') + '>Aktuelles Dorf (' + game_data.village.x + '|' + game_data.village.y + ')</option>' +
          '<option value="nearest"' + (s.origin === 'nearest' ? ' selected' : '') + '>Nächstes eigenes Dorf (ganzer Account)</option>' +
          '<option value="custom"' + (s.origin === 'custom' ? ' selected' : '') + '>Eigene Koordinate</option>' +
        '</select> <span id="bfx_customwrap"><input id="bfx_cx" size="3" value="' + esc(s.cx) + '">|<input id="bfx_cy" size="3" value="' + esc(s.cy) + '"></span></td></tr>' +
      '<tr><td>Radius (Felder)</td><td>von <input id="bfx_rmin" type="number" style="width:55px" value="' + s.rMin + '"> bis <input id="bfx_rmax" type="number" style="width:55px" value="' + s.rMax + '"></td></tr>' +
      '<tr><td>Punkte</td><td>von <input id="bfx_pmin" type="number" style="width:70px" value="' + s.pMin + '"> bis <input id="bfx_pmax" type="number" style="width:70px" value="' + s.pMax + '"></td></tr>' +
      '<tr><td>Laufzeit</td><td><select id="bfx_unit">' + unitOpts + '</select> max. <input id="bfx_maxrun" type="number" style="width:55px" value="' + s.maxRun + '"> Min. <small>(0 = egal)</small></td></tr>' +
      '<tr><td>Max. Ziele je Dorf</td><td><input id="bfx_per" type="number" style="width:55px" value="' + s.perVillage + '"> <small>(0 = unbegrenzt)</small></td></tr>' +
      '<tr><td>Farm-Assistent</td><td><label><input id="bfx_onlynew" type="checkbox"' + (s.onlyNew ? ' checked' : '') + '> nur Barbaren, die noch <b>nicht</b> im FA sind (Liste für FarmGod)</label></td></tr>' +
      '<tr><td>Sortierung</td><td><select id="bfx_sort"><option value="dist"' + (s.sort === 'dist' ? ' selected' : '') + '>Entfernung</option><option value="points"' + (s.sort === 'points' ? ' selected' : '') + '>Punkte (größte zuerst)</option></select></td></tr>' +
      '<tr><td>Anfarm-Vorlage</td><td>' + templateInputs(s) + '</td></tr>' +
      '</tbody></table>' +
      '<div style="margin:8px 0;display:flex;gap:6px;flex-wrap:wrap">' +
        '<button class="btn" id="bfx_go">Suchen</button>' +
        '<button class="btn" id="bfx_refresh" title="Dorfdaten und FA neu laden">Cache leeren</button>' +
      '</div>' +
      '<div id="bfx_status" style="margin:4px 0;color:#603000"></div>' +
      '<div id="bfx_out"></div>' +
      '</div>';

    Dialog.show('bfx_dialog', html);
    var toggleCustom = function () { $('#bfx_customwrap').toggle($('#bfx_origin').val() === 'custom'); };
    $('#bfx_origin').on('change', toggleCustom); toggleCustom();
    $('#bfx_go').on('click', run);
    $('#bfx_refresh').on('click', function () {
      store.del('villages'); store.del('fa'); store.del('units');
      status('Cache geleert.');
    });
  }

  function readForm() {
    var s = settings();
    s.origin = $('#bfx_origin').val();
    s.cx = num($('#bfx_cx').val(), ''); s.cy = num($('#bfx_cy').val(), '');
    s.rMin = num($('#bfx_rmin').val(), 0); s.rMax = num($('#bfx_rmax').val(), 15);
    s.pMin = num($('#bfx_pmin').val(), 0); s.pMax = num($('#bfx_pmax').val(), 99999);
    s.unit = $('#bfx_unit').val(); s.maxRun = num($('#bfx_maxrun').val(), 0);
    s.perVillage = num($('#bfx_per').val(), 0);
    s.onlyNew = $('#bfx_onlynew').is(':checked');
    s.sort = $('#bfx_sort').val();
    s.template = {};
    $('.bfx_tpl').each(function () { var v = +$(this).val() || 0; if (v) s.template[$(this).data('u')] = v; });
    store.set('settings', s);
    return s;
  }

  var lastResult = [];

  async function run() {
    var s = readForm();
    if (s.origin === 'custom' && (s.cx === '' || s.cy === '')) { status('Bitte Koordinate eintragen.'); return; }
    $('#bfx_go').prop('disabled', true);
    try {
      var data = await Promise.all([loadVillages(), loadUnitSpeeds()]);
      var fa = null;
      try { fa = await loadFarmAssistant(); }
      catch (e) { status('FA nicht lesbar: ' + e.message + ' – suche ohne Abgleich.'); await sleep(800); }
      var r = search(data[0], fa, data[1], s);
      lastResult = r.list;
      render(r, s, !!fa);
    } catch (e) {
      status('Fehler: ' + (e && e.message ? e.message : e));
    }
    $('#bfx_go').prop('disabled', false);
  }

  function render(r, s, haveFA) {
    var list = r.list;
    status(list.length + ' Barbaren gefunden' +
      (haveFA ? ' · ' + r.inFA + ' davon schon im Farm-Assistenten' + (s.onlyNew ? ' (ausgeblendet)' : '') : '') +
      (s.origin === 'nearest' ? ' · ' + r.origins + ' eigene Dörfer als Herkunft' : ''));

    var coords = list.map(function (x) { return x.x + '|' + x.y; }).join(' ');
    var bb = list.map(function (x) {
      return '[coord]' + x.x + '|' + x.y + '[/coord] – ' + x.pts + ' P – ' + x.d.toFixed(1) + ' F' +
        (s.origin === 'nearest' ? ' – von [coord]' + x.o[1] + '|' + x.o[2] + '[/coord]' : '');
    }).join('\n');

    var showN = Math.min(list.length, 300);
    var rows = list.slice(0, showN).map(function (x, i) {
      return '<tr>' +
        '<td>' + (i + 1) + '</td>' +
        '<td><a href="' + linkBase(game_data.village.id) + '&screen=info_village&id=' + x.id + '">' + x.x + '|' + x.y + '</a></td>' +
        '<td style="text-align:right">' + x.pts + '</td>' +
        '<td style="text-align:right">' + x.d.toFixed(1) + '</td>' +
        '<td>' + (x.run ? fmtTime(x.run) : '–') + '</td>' +
        (s.origin === 'nearest' ? '<td>' + x.o[1] + '|' + x.o[2] + '</td>' : '') +
        '<td>' + (x.fa ? '<span style="color:#2b8a3e">im FA</span>' : '<b style="color:#e8590c">neu</b>') + '</td>' +
        '<td><a href="' + placeLink(x.o[0], x.id) + '">Angreifen</a></td>' +
        '</tr>';
    }).join('');

    var out =
      '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:6px">' +
        '<button class="btn" id="bfx_queue"' + (list.length ? '' : ' disabled') + '>Anfarm-Modus starten (' + list.length + ')</button>' +
        (game_data.screen === 'map' ? '<button class="btn" id="bfx_map">Auf Karte markieren</button>' : '') +
        '<button class="btn" id="bfx_copy_c">Koordinaten kopieren</button>' +
        '<button class="btn" id="bfx_copy_bb">BB-Code kopieren</button>' +
      '</div>' +
      '<div style="max-height:320px;overflow:auto"><table class="vis" style="width:100%"><thead><tr>' +
        '<th>#</th><th>Dorf</th><th>Punkte</th><th>Felder</th><th>Laufzeit ' + (UNIT_NAMES[s.unit] || s.unit) + '</th>' +
        (s.origin === 'nearest' ? '<th>von</th>' : '') + '<th>FA</th><th></th>' +
      '</tr></thead><tbody>' + rows + '</tbody></table></div>' +
      (list.length > showN ? '<div><small>Tabelle zeigt die ersten ' + showN + ' von ' + list.length + '. Kopieren/Anfarm-Modus nutzen alle.</small></div>' : '') +
      '<textarea id="bfx_ta_c" style="position:absolute;left:-9999px">' + esc(coords) + '</textarea>' +
      '<textarea id="bfx_ta_bb" style="position:absolute;left:-9999px">' + esc(bb) + '</textarea>';

    $('#bfx_out').html(out);
    var copy = function (id) {
      var ta = document.getElementById(id); ta.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { /* egal */ }
      if (navigator.clipboard) navigator.clipboard.writeText(ta.value).then(function () { UI.SuccessMessage('Kopiert'); });
      else if (ok) UI.SuccessMessage('Kopiert');
    };
    $('#bfx_copy_c').on('click', function () { copy('bfx_ta_c'); });
    $('#bfx_copy_bb').on('click', function () { copy('bfx_ta_bb'); });
    $('#bfx_map').on('click', function () { markOnMap(list); UI.SuccessMessage(list.length + ' Dörfer markiert (orange = neu, grün = im FA)'); });
    $('#bfx_queue').on('click', function () { startQueue(list); });
    if (game_data.screen === 'map') markOnMap(list);
  }

  // ---------- Start ----------
  // Auf dem Versammlungsplatz mit aktiver Liste: nur die Anfarm-Leiste zeigen.
  if (game_data.screen === 'place' && placeBar()) return;
  openDialog();
})();
