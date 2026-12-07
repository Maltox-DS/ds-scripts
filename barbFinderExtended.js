/*
 * Barbarenfinder Extended by Maltox – v2
 * ------------------------------------------------------------
 * Findet Barbarendörfer, die noch NICHT im Farm-Assistenten (FA) stehen,
 * und schickt den ersten Angriff im FarmGod-Stil direkt aus der Liste:
 * ein Klick (oder Enter) = ein Angriff mit FA-Vorlage A oder B.
 * Danach steht das Dorf im FA und FarmGod übernimmt.
 *
 * Läuft auf der Farm-Assistent-Seite (wird sonst dorthin weitergeleitet).
 *
 * Schnellleiste:
 * javascript:$.getScript('https://maltox-ds.github.io/ds-scripts/barbFinderExtended.js');
 */
(function () {
  'use strict';

  if (typeof game_data === 'undefined' || typeof $ === 'undefined') {
    alert('Bitte im Spiel (Die Stämme) ausführen.');
    return;
  }

  const VERSION = '2.0.0';
  const SITTER = game_data.player.sitter && game_data.player.sitter !== '0';
  const linkBase = (vid) => `/game.php?${SITTER ? `t=${game_data.player.id}&` : ''}village=${vid}`;

  // Nicht auf dem Farm-Assistenten? Dorthin wechseln.
  if (game_data.screen !== 'am_farm') {
    UI.InfoMessage('Wechsle zum Farm-Assistenten … danach das Skript erneut starten.');
    location.href = `${linkBase(game_data.village.id)}&screen=am_farm`;
    return;
  }

  // ---------- Speicher ----------
  const NS = `bfx2_${game_data.world}_${game_data.player.id}_`;
  const store = {
    get(k, d) { try { const v = localStorage.getItem(NS + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(NS + k, JSON.stringify(v)); } catch (e) { /* egal */ } },
    del(k) { try { localStorage.removeItem(NS + k); } catch (e) { /* egal */ } },
  };

  const DEFAULTS = {
    origin: 'nearest', // nearest | current
    rMin: 0, rMax: 15,
    pMin: 0, pMax: 12000,
    unit: 'light', maxRun: 0,
    perVillage: 0,
    template: 'a',
  };
  // flach mischen – gespeicherte Werte gewinnen immer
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
  const fmtTime = (min) => {
    const s = Math.round(min * 60);
    return `${Math.floor(s / 3600)}:${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  };

  // Kürzlich angefarmte Ziele merken (bis der Bericht im FA auftaucht)
  const SENT_TTL = 3 * 60 * 60 * 1000;
  const getSent = () => {
    const now = Date.now(), raw = store.get('sent', {}), out = {};
    Object.keys(raw).forEach((k) => { if (now - raw[k] < SENT_TTL) out[k] = raw[k]; });
    return out;
  };
  const markSent = (id) => { const s = getSent(); s[id] = Date.now(); store.set('sent', s); };

  // ---------- FA-Vorlagen von der aktuellen Seite ----------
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

  const unitsHtml = (units) => {
    const keys = Object.keys(units);
    if (!keys.length) return '<span class="bfx-empty">leer – im FA Truppen eintragen</span>';
    return keys.map((u) => `<span class="bfx-unit"><img src="${imgBase}unit/unit_${u}.png" alt="">${units[u]}</span>`).join('');
  };

  // ---------- Daten ----------
  function loadVillages() {
    const cache = store.get('villages', null);
    if (cache && Date.now() - cache.t < 60 * 60 * 1000) return Promise.resolve(cache.d);
    return $.get('/map/village.txt').then((txt) => {
      const me = +game_data.player.id, list = [];
      txt.split('\n').forEach((line) => {
        const c = line.split(',');
        if (c.length < 6) return;
        const owner = +c[4];
        if (owner === 0 || owner === me) list.push([+c[0], +c[2], +c[3], owner, +c[5]]);
      });
      store.set('villages', { t: Date.now(), d: list });
      return list;
    });
  }

  function loadUnitSpeeds() {
    const cache = store.get('units', null);
    if (cache) return Promise.resolve(cache);
    return $.get('/interface.php?func=get_unit_info').then((xml) => {
      const speeds = {};
      $(xml).find('config').children().each(function () { speeds[this.nodeName] = parseFloat($(this).find('speed').text()); });
      store.set('units', speeds);
      return speeds;
    }, () => ({}));
  }

  // Alle Koordinaten aus dem FA (alle Seiten). Seite 1 ist schon geladen.
  async function loadFarmAssistant(progress) {
    const coords = new Set();
    const parse = ($root) => {
      const txt = $root.find('#plunder_list').text();
      const re = /\((\d{1,3})\|(\d{1,3})\)/g; let m;
      while ((m = re.exec(txt))) coords.add(`${m[1]}|${m[2]}`);
      let pages = 1;
      $root.find('#plunder_list_nav').first().find('a.paged-nav-item, strong').each(function () {
        const n = parseInt($(this).text().replace(/[^\d]/g, ''), 10);
        if (n > pages) pages = n;
      });
      return pages;
    };
    const pages = parse($(document));
    for (let p = 1; p < pages; p++) {
      progress(`Lese Farm-Assistent ${p + 1}/${pages} …`);
      await sleep(300 + Math.random() * 300);
      const html = await $.get(`${linkBase(game_data.village.id)}&screen=am_farm&Farm_page=${p}`);
      parse($('<div>').html(html));
    }
    return coords;
  }

  // ---------- Planung ----------
  function plan(villages, fa, speeds, s) {
    const me = +game_data.player.id;
    const sent = getSent();
    const own = villages.filter((v) => v[3] === me);
    const origins = s.origin === 'current' || !own.length
      ? [[+game_data.village.id, +game_data.village.x, +game_data.village.y]]
      : own;
    const unitSpeed = speeds[s.unit] || 0;
    let inFA = 0, recent = 0;
    let rows = [];
    villages.forEach((b) => {
      if (b[3] !== 0) return;
      if (b[4] < s.pMin || b[4] > s.pMax) return;
      let best = null, bd = Infinity;
      for (const o of origins) { const d = dist(b[1], b[2], o[1], o[2]); if (d < bd) { bd = d; best = o; } }
      if (bd < s.rMin || bd > s.rMax) return;
      const run = unitSpeed ? bd * unitSpeed : 0;
      if (s.maxRun > 0 && run > s.maxRun) return;
      if (fa.has(`${b[1]}|${b[2]}`)) { inFA++; return; }
      if (sent[b[0]]) { recent++; return; }
      rows.push({ id: b[0], x: b[1], y: b[2], pts: b[4], d: bd, run, o: best });
    });
    // nach Herkunftsdorf gruppieren, darin nach Entfernung
    rows.sort((a, b) => a.o[0] - b.o[0] || a.d - b.d);
    if (s.perVillage > 0) {
      const cnt = {};
      rows = rows.filter((r) => (cnt[r.o[0]] = (cnt[r.o[0]] || 0) + 1) <= s.perVillage);
    }
    return { rows, inFA, recent, origins: origins.length };
  }

  // ---------- Styles (FarmGod-Extended-Optik, kompakter) ----------
  const CSS = `<style id="bfx-css">
    #popup_box_bfx{width:500px!important;max-width:96vw!important;box-sizing:border-box;}
    #popup_box_bfx .popup_box_content{padding:10px!important;}
    .bfx{font-size:12px;text-align:left;color:#3e2a0c;}
    .bfx h3{margin:0 0 2px;text-align:center;font-size:16px;}
    .bfx-sub{text-align:center;font-size:11px;color:#7d510f;margin-bottom:8px;}
    .bfx-card{background:#f4e4bc;border:1px solid #c1a264;border-radius:6px;margin-bottom:8px;overflow:hidden;}
    .bfx-head{background:linear-gradient(#e3c485,#c9a45c);padding:6px 10px;font-weight:bold;border-bottom:1px solid #c1a264;}
    .bfx-row{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 10px;border-top:1px solid #e6d2a4;flex-wrap:wrap;}
    .bfx-head + .bfx-row{border-top:0;}
    .bfx-label{flex:1 1 130px;}
    .bfx-hint{display:block;font-size:10px;color:#7d510f;}
    .bfx-range{display:flex;align-items:center;gap:6px;}
    .bfx-range em{font-style:normal;color:#7d510f;}
    .bfx-num{width:56px;padding:4px 6px;font-size:13px;text-align:center;border:1px solid #a88445;border-radius:4px;background:#fff9ea;box-sizing:border-box;}
    .bfx select{padding:3px;font-size:12px;max-width:100%;}
    .bfx-tpl{display:flex;align-items:center;gap:8px;padding:6px 10px;border-top:1px solid #e6d2a4;cursor:pointer;flex-wrap:wrap;}
    .bfx-head + .bfx-tpl{border-top:0;}
    .bfx-tpl input{margin:0;}
    .bfx-badge{display:inline-block;width:18px;height:18px;line-height:18px;text-align:center;border-radius:3px;background:#7d510f;color:#fff;font-weight:bold;font-size:11px;}
    .bfx-unit{display:inline-flex;align-items:center;gap:3px;margin-right:6px;}
    .bfx-unit img{width:16px;height:16px;}
    .bfx-empty{color:#a0804a;font-style:italic;}
    .bfx .bfx-go{display:block;width:100%;padding:8px;font-size:14px;margin-top:2px;}
    .bfx-status{text-align:center;color:#7d510f;min-height:15px;margin-top:6px;}
    .bfx-list{margin-bottom:10px;}
    .bfx-list .bfx-bar{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:6px 8px;background:#e7d098;border:1px solid #c1a264;border-bottom:0;}
    .bfx-list .bfx-bar b{flex:1 1 auto;}
    .bfx-list .bfx-bar a{cursor:pointer;}
    .bfx-list table{width:100%;}
    .bfx-list td,.bfx-list th{white-space:nowrap;}
    .bfx-list .bfx-o td{background:#e7d098!important;font-weight:bold;}
    .bfx-list .bfx-send{cursor:pointer;}
    .bfx-list tr.bfx-err td{background:#f0c3bd!important;}
    @media (max-width:480px){ .bfx{font-size:13px;} .bfx-num{width:62px;font-size:16px;} }
  </style>`;

  // ---------- Einstellungsfenster ----------
  function openDialog() {
    const s = settings();
    const tpl = readTemplates();
    const n = (id, val, w) => `<input id="${id}" class="bfx-num" type="text" inputmode="decimal" value="${esc(val)}"${w ? ` style="width:${w}px"` : ''}>`;
    const unitOpts = game_data.units.filter((u) => !['militia', 'snob'].includes(u))
      .map((u) => `<option value="${u}"${s.unit === u ? ' selected' : ''}>${UNIT_NAMES[u] || u}</option>`).join('');
    const tplRows = ['a', 'b'].filter((k) => tpl[k]).map((k) => `
      <label class="bfx-tpl"><input type="radio" name="bfx_tpl" value="${k}"${s.template === k ? ' checked' : ''}>
        <span class="bfx-badge">${k.toUpperCase()}</span>${unitsHtml(tpl[k].units)}</label>`).join('');

    const html = `${CSS}
    <div class="bfx">
      <h3>Barbarenfinder Extended</h3>
      <div class="bfx-sub">v${VERSION} by Maltox · neue Barbaren für FarmGod anfarmen</div>
      <div class="bfx-card">
        <div class="bfx-head">Suchbereich</div>
        <div class="bfx-row"><span class="bfx-label">Herkunft</span>
          <select id="bfx_origin">
            <option value="nearest"${s.origin === 'nearest' ? ' selected' : ''}>Nächstes eigenes Dorf</option>
            <option value="current"${s.origin === 'current' ? ' selected' : ''}>Nur aktuelles Dorf (${game_data.village.x}|${game_data.village.y})</option>
          </select></div>
        <div class="bfx-row"><span class="bfx-label">Entfernung (Felder)</span><span class="bfx-range">${n('bfx_rmin', s.rMin)}<em>bis</em>${n('bfx_rmax', s.rMax)}</span></div>
        <div class="bfx-row"><span class="bfx-label">Punkte</span><span class="bfx-range">${n('bfx_pmin', s.pMin, 64)}<em>bis</em>${n('bfx_pmax', s.pMax, 64)}</span></div>
        <div class="bfx-row"><span class="bfx-label">Max. Laufzeit<small class="bfx-hint">0 = egal</small></span><span class="bfx-range"><select id="bfx_unit">${unitOpts}</select>${n('bfx_maxrun', s.maxRun)}<em>min</em></span></div>
        <div class="bfx-row"><span class="bfx-label">Max. Ziele je Dorf<small class="bfx-hint">0 = unbegrenzt</small></span><span class="bfx-range">${n('bfx_per', s.perVillage)}</span></div>
      </div>
      <div class="bfx-card">
        <div class="bfx-head">FA-Vorlage zum Anfarmen</div>
        ${tplRows || '<div class="bfx-row"><span class="bfx-empty">Keine FA-Vorlagen gefunden.</span></div>'}
      </div>
      <input type="button" class="btn bfx-go" id="bfx_go" value="Liste erstellen">
      <div class="bfx-status" id="bfx_status"></div>
    </div>`;

    Dialog.show('bfx', html);
    $('#bfx_go').on('click', () => run(tpl));
  }

  function readForm() {
    const s = settings();
    s.origin = $('#bfx_origin').val();
    s.rMin = num($('#bfx_rmin').val(), 0); s.rMax = num($('#bfx_rmax').val(), 15);
    s.pMin = num($('#bfx_pmin').val(), 0); s.pMax = num($('#bfx_pmax').val(), 99999);
    s.unit = $('#bfx_unit').val(); s.maxRun = num($('#bfx_maxrun').val(), 0);
    s.perVillage = num($('#bfx_per').val(), 0);
    s.template = $('input[name="bfx_tpl"]:checked').val() || 'a';
    store.set('settings', s);
    return s;
  }

  async function run(tpl) {
    const s = readForm();
    const t = tpl[s.template];
    const status = (txt) => $('#bfx_status').text(txt);
    if (!t) { status('Vorlage nicht gefunden.'); return; }
    if (!Object.keys(t.units).length) { status(`Vorlage ${s.template.toUpperCase()} ist leer – bitte im FA Truppen eintragen.`); return; }
    $('#bfx_go').prop('disabled', true);
    try {
      status('Lade Dorfdaten …');
      const [villages, speeds] = await Promise.all([loadVillages(), loadUnitSpeeds()]);
      const fa = await loadFarmAssistant(status);
      const res = plan(villages, fa, speeds, s);
      Dialog.close();
      renderList(res, s, t);
    } catch (e) {
      status(`Fehler: ${e && e.message ? e.message : 'Daten konnten nicht geladen werden'}`);
      $('#bfx_go').prop('disabled', false);
    }
  }

  // ---------- Sendeliste (über dem FA, wie FarmGod) ----------
  let busy = false;
  let lastClick = 0;

  function renderList(res, s, t) {
    $('.bfx-list').remove();
    if (!$('#bfx-css').length) $('head').append(CSS);
    const { rows } = res;
    const showOrigin = s.origin === 'nearest';
    let lastO = null;
    const body = rows.map((r, i) => {
      let head = '';
      if (showOrigin && r.o[0] !== lastO) {
        lastO = r.o[0];
        head = `<tr class="bfx-o"><td colspan="6">von ${r.o[1]}|${r.o[2]}</td></tr>`;
      }
      return `${head}<tr class="bfx-row-t ${i % 2 ? 'row_b' : 'row_a'}" data-o="${r.o[0]}" data-t="${r.id}" data-c="${r.x}|${r.y}">
        <td><a href="${linkBase(game_data.village.id)}&screen=info_village&id=${r.id}">${r.x}|${r.y}</a></td>
        <td style="text-align:right">${r.pts}</td>
        <td style="text-align:right">${r.d.toFixed(1)}</td>
        <td>${r.run ? fmtTime(r.run) : '–'}</td>
        <td class="bfx-msg"></td>
        <td style="text-align:center"><a class="bfx-send farm_icon farm_icon_${s.template}" title="Mit Vorlage ${s.template.toUpperCase()} angreifen"></a></td>
      </tr>`;
    }).join('');

    const coords = rows.map((r) => `${r.x}|${r.y}`).join(' ');
    const html = `<div class="vis bfx-list">
      <div class="bfx-bar">
        <b>Barbarenfinder · ${rows.length} neue Barbaren</b>
        <span>${res.inFA} schon im FA${res.recent ? ` · ${res.recent} kürzlich angefarmt` : ''}</span>
        <a id="bfx_copy">Koordinaten kopieren</a> · <a id="bfx_settings">Einstellungen</a> · <a id="bfx_close">Schließen</a>
      </div>
      <div id="bfx_progress" class="progress-bar live-progress-bar progress-bar-alive" style="width:98%;margin:5px auto;" data-current="0" data-max="${rows.length}">
        <div style="background: rgb(146, 194, 0);"></div><span class="label" style="margin-top:0px;"></span>
      </div>
      ${rows.length ? `<table class="vis"><thead><tr><th>Ziel</th><th>Punkte</th><th>Felder</th><th>${UNIT_NAMES[s.unit] || s.unit}</th><th></th><th>${s.template.toUpperCase()}</th></tr></thead>
      <tbody>${body}</tbody></table>
      <div style="padding:4px 8px;font-size:11px;color:#7d510f">Enter oder Klick auf das Symbol = nächster Angriff · Vorlage ${s.template.toUpperCase()}: ${unitsHtml(t.units)}</div>`
        : '<div style="padding:8px">Keine neuen Barbaren im Suchbereich.</div>'}
    </div>`;

    $('#content_value').prepend(html);
    UI.InitProgressBars();
    UI.updateProgressBar($('#bfx_progress'), 0, rows.length);

    $('.bfx-send').on('click', function () { send($(this).closest('tr')); });
    $(document).off('keydown.bfx').on('keydown.bfx', (e) => {
      if ((e.keyCode || e.which) !== 13) return;
      if ($(e.target).is('input, textarea, select')) return;
      const $first = $('.bfx-row-t').not('.bfx-err').first();
      if ($first.length) { e.preventDefault(); send($first); }
    });
    $('#bfx_close').on('click', () => { $('.bfx-list').remove(); $(document).off('keydown.bfx'); });
    $('#bfx_settings').on('click', openDialog);
    $('#bfx_copy').on('click', () => {
      const done = () => UI.SuccessMessage('Koordinaten kopiert');
      if (navigator.clipboard) navigator.clipboard.writeText(coords).then(done, () => prompt('Koordinaten:', coords));
      else prompt('Koordinaten:', coords);
    });
  }

  function cleanupOrigin($row) {
    // Ursprungs-Kopfzeile entfernen, wenn darunter nichts mehr kommt
    const $prev = $row.prev('.bfx-o');
    const $next = $row.next();
    if ($prev.length && (!$next.length || $next.hasClass('bfx-o'))) $prev.remove();
  }

  function send($row) {
    const now = Date.now();
    if (busy || now - lastClick < 200) return;
    busy = true; lastClick = now;
    const tpl = readTemplates()[settings().template];
    const $pb = $('#bfx_progress');
    const step = () => {
      $pb.data('current', $pb.data('current') + 1);
      UI.updateProgressBar($pb, $pb.data('current'), $pb.data('max'));
    };
    const origin = $row.data('o'), target = $row.data('t');
    const base = (window.Accountmanager && Accountmanager.send_units_link)
      || `${linkBase(game_data.village.id)}&screen=am_farm&mode=farm&ajaxaction=farm&json=1&h=${game_data.csrf}`;
    TribalWars.post(
      base.replace(/village=(\d+)/, `village=${origin}`),
      null,
      { target, template_id: tpl.id, source: origin },
      (r) => {
        UI.SuccessMessage((r && r.success) || `Angriff auf ${$row.data('c')} geschickt`);
        markSent(target);
        step(); cleanupOrigin($row); $row.remove();
        busy = false;
      },
      (err) => {
        // Fehler (z. B. zu wenig Truppen): Zeile markieren, Enter springt zur nächsten
        $row.addClass('bfx-err').find('.bfx-msg').text(typeof err === 'string' ? err : 'Fehler');
        step();
        busy = false;
      }
    );
  }

  openDialog();
})();
