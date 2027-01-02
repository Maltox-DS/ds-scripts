/* Mass Scavenge Extended by Maltox
   Massen-Raubzug mit eigener Berechnung – ursprünglich als Erweiterung für "Mass scavenging" von Shinko to Kuma entstanden,
   seit 12/2026 unabhängig davon (lädt kein fremdes Skript mehr)
   Laden per Schnellleiste:  javascript:$.getScript('https://cdn.jsdelivr.net/gh/Maltox-DS/ds-scripts@main/massScavengeExtended.js');void 0;
   Nur Übersicht:            javascript:window.msMode='overview';$.getScript('https://cdn.jsdelivr.net/gh/Maltox-DS/ds-scripts@main/massScavengeExtended.js');void 0;
   Nur Statistik:            javascript:window.msMode='stats';$.getScript('https://cdn.jsdelivr.net/gh/Maltox-DS/ds-scripts@main/massScavengeExtended.js');void 0; */
var premiumBtnEnabled = false;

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
    var MAX_KEY = 'maxSend';
    var PROFILE_KEY = 'msProfiles';
    /* Alle Einstellungen des Originals + Max, die pro Profil gespeichert werden */
    var runInfo = {};
    function onlyCurrent() { return lsGet('msOnlyCurrent') === '1'; }
    /* Rückkehrzeit (Unix-Sekunden) des spätesten laufenden Raubzugs im Dorf, sonst null */
    function freeStages(data) {
        var o = data && data.options, n = 0;
        if (!o) return null;
        Object.keys(o).forEach(function (k) { if (o[k] && !o[k].is_locked && !o[k].scavenging_squad) n++; });
        return n;
    }
    function runningUntil(data) {
        var o = data && data.options, until = null;
        if (!o) return null;
        Object.keys(o).forEach(function (k) {
            if (!o[k] || o[k].is_locked) return; /* nur freigeschaltete Stufen prüfen */
            var sq = o[k].scavenging_squad;
            if (sq) { var t = +(sq.return_time || sq.finish_time || 0); until = Math.max(until || 0, t); }
        });
        return until;
    }
    var batching = false, batchGroup = null, vilMap = {}, sendList = [];
    var SETTING_KEYS = ['troopTypeEnabled', 'keepHome', 'categoryEnabled', 'prioritiseHighCat',
                        'timeElement', 'sendOrder', 'runTimes', MAX_KEY, 'msTimeMode', 'msDaily', 'msSlots', 'msKeepAway'];

    /* ---------- Hilfsfunktionen ---------- */
    function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
    function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
    function lsDel(k) { try { localStorage.removeItem(k); } catch (e) {} }
    /* Eigener Dialog statt prompt()/confirm(): die Stämme-App auf dem Handy blockiert die Browser-Dialoge */
    function msDialog(msg, opt, cb) {
        $('#msDlg').remove();
        var d = $('<div id="msDlg" style="position:fixed;inset:0;z-index:2147483647;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;padding:16px">' +
            '<div style="background:#f4e4bc;border:2px solid #804000;border-radius:4px;padding:12px;max-width:340px;width:100%;box-shadow:0 6px 24px rgba(0,0,0,.45);font:13px Verdana,Arial,sans-serif;color:#000">' +
            '<div style="font-weight:bold;margin-bottom:8px">' + esc(msg) + '</div>' +
            (opt.input ? '<input type="text" class="ms-dlg-in" style="width:100%;box-sizing:border-box;font-size:16px;padding:4px;margin-bottom:10px" value="' + esc(opt.value || '') + '">' : '') +
            '<div style="display:flex;gap:6px;justify-content:flex-end"><button type="button" class="btn ms-dlg-no">Abbrechen</button><button type="button" class="btn btn-confirm-yes ms-dlg-ok">' + esc(opt.ok || 'OK') + '</button></div></div></div>');
        $('body').append(d);
        var inp = d.find('.ms-dlg-in');
        function close(ok) { var v = inp.length ? String(inp.val() || '').trim() : true; d.remove(); if (ok) cb(v); }
        d.find('.ms-dlg-ok').on('click', function () { close(true); });
        d.find('.ms-dlg-no').on('click', function () { close(false); });
        d.on('click', function (e) { if (e.target === d[0]) close(false); });
        d.on('keydown', function (e) { if (e.key === 'Enter') close(true); else if (e.key === 'Escape') close(false); });
        setTimeout(function () { (inp.length ? inp : d.find('.ms-dlg-ok')).trigger('focus'); if (inp.length) inp[0].select(); }, 50);
    }
    function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }

    /* ---------- Profile ---------- */
    function loadProfiles() {
        var p;
        try { p = JSON.parse(lsGet(PROFILE_KEY)); } catch (e) { p = null; }
        if (!p || !p.list || !Object.keys(p.list).length) {
            p = { active: 'Standard', list: { 'Standard': { group: '0', settings: snapshot() } } };
            saveProfiles(p);
        }
        if (!p.list[p.active]) p.active = Object.keys(p.list)[0];
        return p;
    }
    function saveProfiles(p) { lsSet(PROFILE_KEY, JSON.stringify(p)); }
    function snapshot() {
        var s = {};
        SETTING_KEYS.forEach(function (k) { var v = lsGet(k); if (v != null) s[k] = v; });
        return s;
    }
    function applySettings(s) {
        SETTING_KEYS.forEach(function (k) { if (s && s[k] != null) lsSet(k, s[k]); else if (k === MAX_KEY || k === 'msTimeMode' || k === 'msKeepAway') lsDel(k); });
    }
    function storeActive() {
        if (batching) return;
        var p = loadProfiles();
        p.list[p.active].settings = snapshot();
        saveProfiles(p);
    }
    /* '0'/leer = Standardgruppe -> die spielinterne Gruppe "alle" */
    function resolveGroup(g) { return (!g || g === '0') ? (lsGet('msDefaultGroup') || '0') : String(g); }
    function activeGroup() { if (batching) return batchGroup; var p = loadProfiles(); return resolveGroup(p.list[p.active].group); }

    /* ---------- Dorfgruppe: an alle Massen-Raubzug-Abfragen anhängen ---------- */
    if (!window.__msGroupHook) {
        window.__msGroupHook = true;
        $.ajaxPrefilter(function (opt) {
            if (opt.url && /mode=scavenge_mass/.test(opt.url)) {
                if (!/[?&]group=/.test(opt.url)) opt.url += '&group=' + encodeURIComponent(activeGroup());
                var m = opt.url.match(/[?&]group=([^&]*)/);
                if (m) window.__msLastGroup = decodeURIComponent(m[1]);
            }
        });
    }
    /* Gruppe, die im Spiel vor dem Skript ausgewählt war – danach wird dorthin zurückgewechselt */
    if (window.__msOrigGroup == null && typeof game_data !== 'undefined' && game_data.group_id != null) window.__msOrigGroup = String(game_data.group_id);
    function restoreOn() { return true; } /* immer: danach wieder die vorher im Spiel gewählte Gruppe */
    function restoreGroup() {
        if (!restoreOn()) return;
        var orig = window.__msOrigGroup != null ? window.__msOrigGroup : lsGet('msDefaultGroup');
        if (orig == null || window.__msLastGroup == null || String(window.__msLastGroup) === String(orig)) return;
        setTimeout(function () {
            var base = 'game.php?screen=place&mode=scavenge_mass';
            if (game_data.player && game_data.player.sitter > 0) base = 'game.php?t=' + game_data.player.id + '&screen=place&mode=scavenge_mass';
            $.get(base + '&group=' + encodeURIComponent(orig) + '&page=0');
        }, 250);
    }

    var groupCache = null;
    var groupWaiters = null; /* läuft die Abfrage schon, warten weitere Aufrufer auf dasselbe Ergebnis */
    function loadGroups(cb) {
        if (groupCache) return cb(groupCache);
        if (groupWaiters) { groupWaiters.push(cb); return; }
        groupWaiters = [cb];
        function finish(r) { var w = groupWaiters || []; groupWaiters = null; w.forEach(function (f) { f(r); }); }
        $.get(game_data.link_base_pure + 'groups&mode=overview&ajax=load_group_menu')
            .done(function (d) {
                try {
                    if (typeof d === 'string') d = JSON.parse(d);
                    groupCache = [];
                    var def = null;
                    (d.result || []).forEach(function (g) {
                        if (g.group_id == null || g.type === 'separator') return;
                        groupCache.push({ id: String(g.group_id), name: g.name });
                        if (!def && (g.type === 'all' || String(g.name).trim().toLowerCase() === 'alle')) def = String(g.group_id);
                    });
                    if (!groupCache.length) groupCache = null;
                    else lsSet('msDefaultGroup', def || groupCache[0].id);
                } catch (e) { groupCache = null; }
                finish(groupCache);
            })
            .fail(function () { finish(null); });
    }

    /* ---------- Max pro Einheit ---------- */
    function loadMax() { try { return JSON.parse(lsGet(MAX_KEY)) || {}; } catch (e) { return {}; } }
    function getKeep(unit) {
        var k = (typeof keepHome !== 'undefined' && keepHome) ? keepHome : null;
        if (!k) { try { k = JSON.parse(lsGet('keepHome')) || {}; } catch (e) { k = {}; } }
        return parseInt(k[unit], 10) || 0;
    }

    /* ---------- Reserve zählt auch Truppen unterwegs (Angriff, Unterstützung, Rückweg) ----------
       Die Raubzug-Seite kennt nur die Truppen zu Hause. Ist der Schalter an, wird vor dem Berechnen einmal die
       Truppenübersicht (nur lesen) geladen; Truppen "auswärts" und "unterwegs" werden auf die Reserve angerechnet. */
    function keepAwayOn() { return lsGet('msKeepAway') === '1'; }
    var awayData = null, awayStatus = null, awayCredit = {}, awayReady = false;
    function parseAway(html) {
        var doc = $('<div>').append($.parseHTML(String(html || '')));
        var tbl = doc.find('#units_table');
        if (!tbl.length) return null;
        var units = [];
        tbl.find('tr').first().find('img').each(function () {
            var m = /unit_(\w+?)(?:_\w+)?\.(?:png|webp|gif)/.exec($(this).attr('src') || ''); if (m) units.push(m[1]);
        });
        if (!units.length) return null;
        var res = {}, vid = null, found = 0;
        tbl.find('tr').each(function () {
            var tr = $(this), q = tr.find('.quickedit-vn[data-id]').first(), a;
            if (q.length) vid = String(q.attr('data-id'));
            else if ((a = tr.find('a[href*="village="]').first()).length && tr.find('td[rowspan]').length) { var m = /village=(\d+)/.exec(a.attr('href')); if (m) vid = m[1]; }
            if (!vid) return;
            var label = '';
            tr.children('td').each(function () { var t = String($(this).text()).replace(/\s+/g, ' ').trim().toLowerCase(); if (/^(eigene|im dorf|auswärts|unterwegs|insgesamt)$/.test(t)) label = t; });
            if (label !== 'auswärts' && label !== 'unterwegs') return;
            found++;
            var r = res[vid] || (res[vid] = {});
            tr.find('td.unit-item').each(function (i) {
                if (i >= units.length) return;
                var n = parseInt(String($(this).text()).replace(/\D/g, ''), 10) || 0;
                r[units[i]] = (r[units[i]] || 0) + n;
            });
        });
        return found ? res : (tbl.find('td.unit-item').length ? {} : null);
    }
    function loadAway(cb) {
        var base = 'game.php?';
        if (game_data.player && game_data.player.sitter > 0) base += 't=' + game_data.player.id + '&';
        var g = activeGroup();
        $.get(base + 'screen=overview_villages&mode=units&type=complete&group=' + encodeURIComponent(g) + '&page=-1')
            .done(function (html) { var r = parseAway(html); cb(r); })
            .fail(function () { cb(null); });
    }
    /* Anrechnung je Dorf und Einheit: höchstens die Reserve, höchstens was unterwegs ist */
    function creditFor(vid, unit) {
        if (!keepAwayOn() || !awayData || !awayData[vid]) return 0;
        return Math.max(0, Math.min(getKeep(unit), awayData[vid][unit] || 0));
    }
    function awayNote() {
        if (!keepAwayOn()) return '';
        if (awayStatus === 'fail') return '<div>⚠ Truppenübersicht konnte nicht gelesen werden – Reserve wurde normal angewendet (nur Truppen zu Hause).</div>';
        var vs = Object.keys(awayCredit);
        if (!vs.length) return '<div>Reserve: keine Truppen unterwegs, die angerechnet werden.</div>';
        var parts = vs.slice(0, 6).map(function (v) {
            var c = awayCredit[v];
            return esc(String(villageInfo(v).name).replace(/\s*\(.*$/, '')) + ' (' + Object.keys(c).map(function (u) { return fmt(c[u]) + ' ' + (UNIT_DE[u] || u); }).join(', ') + ')';
        });
        return '<div>Reserve: Truppen unterwegs angerechnet in ' + vs.length + ' Dorf/Dörfern: ' + parts.join(' · ') + (vs.length > 6 ? ' …' : '') + '</div>';
    }

    /* ---------- Hooks ins Original (nach jedem Laden neu setzen) ---------- */
    /* ---------- Rückkehr "täglich um": nächste Uhrzeit (heute oder morgen) ---------- */
    function loadDaily() { try { return JSON.parse(lsGet('msDaily')) || { off: '08:00', def: '08:00' }; } catch (e) { return { off: '08:00', def: '08:00' }; } }
    function nextOccurrence(hhmm) {
        var m = /^(\d{1,2}):(\d{2})/.exec(hhmm || ''); if (!m) return null;
        var now = new Date(nowMs()), d = new Date(now.getTime());
        d.setHours(+m[1], +m[2], 0, 0);
        if (d.getTime() <= now.getTime() + 60000) d.setDate(d.getDate() + 1); /* schon vorbei -> morgen */
        return d;
    }
    /* ---------- Rückkehr "mehrere Zeiten": immer bis zur nächsten Zeit aus der Liste ---------- */
    var SLOT_DEFAULT = { times: '08:00, 12:00, 16:00, 20:00, 00:00', min: 30 };
    function loadSlots() {
        try { var o = JSON.parse(lsGet('msSlots')); if (o && typeof o.times === 'string') return { times: o.times, min: o.min != null ? o.min : 30 }; } catch (e) {}
        return { times: SLOT_DEFAULT.times, min: SLOT_DEFAULT.min };
    }
    /* "8, 12:30 16 24" -> ['08:00','12:30','16:00','00:00'] */
    function parseSlots(str) {
        var out = [];
        String(str || '').split(/[\s,;]+/).forEach(function (t) {
            var m = /^(\d{1,2})(?:[:.](\d{2}))?$/.exec(t); if (!m) return;
            var h = +m[1], mi = +(m[2] || 0);
            if (h === 24 && mi === 0) h = 0;
            if (h > 23 || mi > 59) return;
            var v = ('0' + h).slice(-2) + ':' + ('0' + mi).slice(-2);
            if (out.indexOf(v) < 0) out.push(v);
        });
        return out.sort();
    }
    /* nächste Zeit, die mindestens "min" Minuten entfernt ist (heute oder morgen) */
    function nextSlot(cfg) {
        cfg = cfg || loadSlots();
        var list = parseSlots(cfg.times); if (!list.length) return null;
        var now = nowMs(), lead = Math.max(0, parseInt(cfg.min, 10) || 0) * 60000, best = null;
        [0, 1, 2].forEach(function (day) {
            list.forEach(function (t) {
                var d = new Date(now); d.setDate(d.getDate() + day);
                d.setHours(+t.slice(0, 2), +t.slice(3), 0, 0);
                if (d.getTime() - now >= Math.max(lead, 60000) && (!best || d < best)) best = d;
            });
        });
        return best;
    }
    /* ---------- Nachtmodus: gilt für alle Profile, solange der Haken gesetzt ist (nicht im Profil gespeichert) ---------- */
    function loadNight() { try { var o = JSON.parse(lsGet('msNight')); if (o && typeof o.time === 'string') return { on: !!o.on, time: o.time }; } catch (e) {} return { on: false, time: '08:00' }; }
    function saveNight(n) { lsSet('msNight', JSON.stringify({ on: !!n.on, time: n.time || '08:00' })); }
    /* Stunden bis zur Nacht-Rückkehr, oder null wenn der Nachtmodus aus ist */
    function nightHours() {
        var n = loadNight(); if (!n.on) return null;
        var d = nextOccurrence(n.time); return d ? (d.getTime() - nowMs()) / 3600000 : null;
    }
    function ymd(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
    function hm(d) { return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); }
    /* Vor jeder Berechnung: im Modus "täglich" Datum/Uhrzeit im Original auf den nächsten Termin setzen */
    function applyDaily() {
        var mode = lsGet('msTimeMode');
        if (mode !== 'daily' && mode !== 'slots') return;
        var o, d;
        if (mode === 'slots') { o = d = nextSlot(); }
        else { var dl = loadDaily(); o = d = nextOccurrence(dl.off); }
        if (!o || !d) return;
        var set = function (id, v) { var e = document.getElementById(id); if (e) { e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); } };
        var r = document.getElementById('timeSelectorDate');
        if (r) { r.checked = true; r.dispatchEvent(new Event('input', { bubbles: true })); r.dispatchEvent(new Event('change', { bubbles: true })); }
        set('offDay', ymd(o)); set('offTime', hm(o)); set('defDay', ymd(d)); set('defTime', hm(d));
    }
    function installHooks() {
        if (typeof window.calculateHaulCategories !== 'function' || typeof window.readyToSend !== 'function') {
            UI.ErrorMessage('Erweiterung: Original geändert, deaktiviert.');
            return false;
        }
        var origCalc = window.calculateHaulCategories;
        window.calculateHaulCategories = function (data) {
            var max = loadMax();
            if (data && data.unit_counts_home) {
                /* Das Original rechnet: erlaubt = zu Hause - Reserve (mind. 0).
                   Max: erlaubt höchstens Max -> zu Hause auf Reserve + Max begrenzen.
                   Truppen unterwegs (c) senken die wirksame Reserve -> zu Hause rechnerisch um c erhöhen. */
                var capped = Object.assign({}, data.unit_counts_home), vid0 = String(data.village_id);
                Object.keys(capped).forEach(function (unit) {
                    var m = parseInt(max[unit], 10), keep = getKeep(unit), c = creditFor(vid0, unit), home = capped[unit];
                    if (home == null) return;
                    var base = m > 0 ? Math.min(home, keep - c + m) : home;
                    capped[unit] = base + c;
                    if (c > 0 && home > keep - c) { (awayCredit[vid0] || (awayCredit[vid0] = {}))[unit] = c; }
                });
                data = Object.assign({}, data, { unit_counts_home: capped });
            }
            /* Checkbox "nur aktuelles Dorf" */
            if (onlyCurrent() && data && String(data.village_id) !== String(game_data.village && game_data.village.id)) return;
            /* Laufender Raubzug im Dorf: neue Züge dürfen nicht länger laufen als der späteste laufende */
            var run = runningUntil(data);
            if (run === null || freeStages(data) === 0) return origCalc.call(this, data); /* kein Lauf oder keine freie Stufe: nichts zu kürzen */
            var remain = run - nowMs() / 1000, vid = data.village_id;
            var minDur = ((typeof duration_initial_seconds !== 'undefined' ? duration_initial_seconds : 0) + 60) *
                         (typeof duration_factor !== 'undefined' && duration_factor ? duration_factor : 1);
            if (!(remain > minDur) || typeof time === 'undefined' || !time) { runInfo[vid] = { skip: true, until: run }; return; }
            var hrs = remain / 3600, oldOff = time.off, oldDef = time.def;
            runInfo[vid] = { until: run, capped: (hrs < oldOff || hrs < oldDef) };
            time.off = Math.min(oldOff, hrs); time.def = Math.min(oldDef, hrs);
            try { return origCalc.call(this, data); } finally { time.off = oldOff; time.def = oldDef; }
        };
        /* Nach "Laufzeiten berechnen" speichert das Original seine Einstellungen -> ins aktive Profil übernehmen */
        var origReady = window.readyToSend;
        window.readyToSend = function () {
            /* Reserve inkl. Truppen unterwegs: zuerst die Truppenübersicht lesen, dann normal berechnen */
            if (keepAwayOn() && !awayReady) {
                var self = this, args = arguments;
                if (!batching) box('Lese Truppenübersicht …');
                loadAway(function (r) {
                    awayData = r; awayStatus = r ? 'ok' : 'fail';
                    if (!batching) awayCredit = {};
                    setTimeout(function () {
                        awayReady = true;
                        try { window.readyToSend.apply(self, args); } finally { awayReady = false; }
                    }, 250);
                });
                return;
            }
            if (!keepAwayOn()) { awayData = null; awayStatus = null; if (!batching) awayCredit = {}; }
            if (!batching) runInfo = {};
            applyDaily();
            /* Das Original entfernt beim Berechnen sein Einstellungsfenster (getData). Damit "Berechnen"
               mehrfach funktioniert, wird es kurz umbenannt und danach zurückbenannt. Altes Launch-Fenster weg. */
            $('#massScavengeFinal').remove();
            /* Ergebnisse der vorigen Berechnung löschen – das Original sammelt sonst weiter an (doppelte Züge) */
            if (typeof squad_requests !== 'undefined') squad_requests = [];
            if (typeof squad_requests_premium !== 'undefined') squad_requests_premium = [];
            if (typeof squads !== 'undefined') squads = {};
            if (typeof squads_premium !== 'undefined') squads_premium = {};
            var so = document.getElementById('massScavengeSophie');
            if (so) so.id = 'msSophieKeep';
            var r;
            try { r = origReady.apply(this, arguments); }
            finally { var k = document.getElementById('msSophieKeep'); if (k) k.id = 'massScavengeSophie'; }
            storeActive();
            return r;
        };
        return true;
    }

    /* ================= Eigene Berechnung – unabhängig von Shinkos Skript =================
       Stellt dieselbe Schnittstelle bereit, die das Original hatte (unsichtbares Einstellungs-Formular,
       readyToSend(), calculateHaulCategories(), squads), damit Oberfläche, Vorschau und Erweiterungen
       unverändert weiterlaufen. Gerechnet wird mit eigenem Code; geladen werden nur die Massen-Raubzug-Seiten. */
    var SCAV_UNITS = ['spear', 'sword', 'axe', 'archer', 'light', 'marcher', 'heavy', 'knight'];
    var ENG_KEYS = ['troopTypeEnabled', 'keepHome', 'categoryEnabled', 'prioritiseHighCat', 'timeElement', 'sendOrder', 'runTimes'];
    var engCur = null;
    function jget(k, d) { var v = lsGet(k); if (v == null) return d; try { v = JSON.parse(v); } catch (e) {} return v == null ? d : v; }
    function truthy(v) { return v === true || v === 'true' || v === 1 || v === '1'; }
    function engUnits() {
        var u = (game_data.units || SCAV_UNITS).filter(function (x) { return SCAV_UNITS.indexOf(x) >= 0; });
        return u.length ? u : ['spear', 'sword', 'axe', 'light', 'heavy'];
    }
    /* Einstellungen lesen – auch im alten Format des Originals (Objekt oder Liste, Zahl oder Text) */
    function engLoad() {
        var units = engUnits(), te = jget('troopTypeEnabled', {}), kh = jget('keepHome', {}), ce = jget('categoryEnabled', null);
        var so = jget('sendOrder', []), rt = jget('runTimes', {}), tm = String(jget('timeElement', 'Hours'));
        var order = (Array.isArray(so) ? so : []).filter(function (u) { return units.indexOf(u) >= 0; });
        units.forEach(function (u) { if (order.indexOf(u) < 0) order.push(u); });
        var enabled = {}, keep = {}, cats = [];
        units.forEach(function (u) { enabled[u] = te && te[u] != null ? truthy(te[u]) : u !== 'knight'; keep[u] = parseInt(kh && kh[u], 10) || 0; }); /* Paladin standardmäßig aus */
        for (var k = 1; k <= 4; k++) {
            var v = Array.isArray(ce) ? ce[k - 1] : ce && typeof ce === 'object' ? (ce[k] != null ? ce[k] : ce[k - 1]) : true;
            cats.push(v == null ? true : truthy(v));
        }
        /* Laufzeit in Stunden: Schlüssel "off"/"def" (eigenes Format) oder ähnlich benannte Schlüssel des Originals */
        var num = function (re) {
            if (!rt || typeof rt !== 'object') return null;
            var keys = Object.keys(rt).filter(function (k) { return re.test(k) && !/(Day|Time)$/.test(k); }), r = null;
            keys.sort(function (a, b) { return a.length - b.length; }).forEach(function (k) { var n = parseFloat(String(rt[k]).replace(',', '.')); if (r == null && !isNaN(n)) r = n; });
            return r;
        };
        var d1 = new Date(nowMs() + 3600000), dd = ymd(d1), tt = hm(d1);
        return {
            order: order, enabled: enabled, keep: keep, cats: cats, prio: truthy(jget('prioritiseHighCat', false)),
            time: /date/i.test(tm) ? 'Date' : 'Hours',
            offH: num(/off/i) != null ? num(/off/i) : 4, defH: num(/def/i) != null ? num(/def/i) : 4,
            offDay: (rt && rt.offDay) || dd, offTime: (rt && rt.offTime) || tt, defDay: (rt && rt.defDay) || dd, defTime: (rt && rt.defTime) || tt
        };
    }
    function engSave(c) {
        var te = {}, kh = {};
        c.order.forEach(function (u) { te[u] = !!c.enabled[u]; kh[u] = c.keep[u] || 0; });
        lsSet('troopTypeEnabled', JSON.stringify(te));
        lsSet('keepHome', JSON.stringify(kh));
        lsSet('categoryEnabled', JSON.stringify(c.cats));
        lsSet('prioritiseHighCat', JSON.stringify(!!c.prio));
        lsSet('timeElement', JSON.stringify(c.time));
        lsSet('sendOrder', JSON.stringify(c.order));
        lsSet('runTimes', JSON.stringify({ off: c.offH, def: c.defH, offDay: c.offDay, offTime: c.offTime, defDay: c.defDay, defTime: c.defTime }));
    }
    /* Unsichtbares Formular mit denselben Feldern wie im Original – die Oberfläche schreibt hier hinein */
    function engShadow(c) {
        $('#massScavengeSophie, #msSophieKeep').remove();
        var cols = c.order.map(function (u) {
            return '<td><table><tr><td>' + unitIcon(u) + '</td></tr>' +
                '<tr><td><input type="checkbox" id="' + u + '" name="' + u + '"' + (c.enabled[u] ? ' checked' : '') + '></td></tr>' +
                '<tr><td>Backup</td></tr><tr><td><input type="text" id="' + u + 'Backup" name="' + u + '" size="5" value="' + (c.keep[u] || 0) + '"></td></tr></table></td>';
        }).join('');
        $('body').append('<div id="massScavengeSophie" style="display:none"><table><tr id="imgRow">' + cols + '</tr></table>' +
            [1, 2, 3, 4].map(function (k) { return '<input type="checkbox" id="category' + k + '"' + (c.cats[k - 1] ? ' checked' : '') + '>'; }).join('') +
            '<input type="radio" name="msEngTime" id="timeSelectorDate"' + (c.time === 'Date' ? ' checked' : '') + '><input type="radio" name="msEngTime" id="timeSelectorHours"' + (c.time === 'Date' ? '' : ' checked') + '>' +
            '<input class="runTime_off" value="' + c.offH + '"><input class="runTime_def" value="' + c.defH + '">' +
            '<input type="date" id="offDay" value="' + c.offDay + '"><input type="time" id="offTime" value="' + c.offTime + '">' +
            '<input type="date" id="defDay" value="' + c.defDay + '"><input type="time" id="defTime" value="' + c.defTime + '">' +
            '<input type="radio" name="msEngPrio" id="settingPriorityBalanced"' + (c.prio ? '' : ' checked') + '><input type="radio" name="msEngPrio" id="settingPriorityPriority"' + (c.prio ? ' checked' : '') + '></div>');
    }
    function engRead() {
        var c = engLoad(), order = [];
        $('#imgRow :checkbox').each(function () { order.push(this.name); c.enabled[this.name] = this.checked; c.keep[this.name] = parseInt($('#' + this.name + 'Backup').val(), 10) || 0; });
        if (order.length) c.order = order;
        for (var k = 1; k <= 4; k++) if ($('#category' + k).length) c.cats[k - 1] = $('#category' + k).is(':checked');
        c.time = $('#timeSelectorDate').is(':checked') ? 'Date' : 'Hours';
        c.offH = parseFloat(String($('.runTime_off').val()).replace(',', '.')) || 0;
        c.defH = parseFloat(String($('.runTime_def').val()).replace(',', '.')) || 0;
        ['offDay', 'offTime', 'defDay', 'defTime'].forEach(function (id) { var v = $('#' + id).val(); if (v) c[id] = v; });
        c.prio = $('#settingPriorityPriority').is(':checked');
        return c;
    }
    function engHours(c, which) {
        if (c.time !== 'Date') return which === 'off' ? c.offH : c.defH;
        var d = new Date((which === 'off' ? c.offDay : c.defDay) + 'T' + (which === 'off' ? c.offTime : c.defTime));
        return (d.getTime() - nowMs()) / 3600000;
    }
    /* Ein Dorf: Truppen auf die freien Stufen verteilen
       Ausgewogen: alle Stufen gleich lange (Beute je Stufe gleich) · Höhere zuerst: obere Stufen bis zur Laufzeit füllen */
    function engCalc(data) {
        var c = engCur;
        if (!c || !data || data.has_rally_point === false || !data.options) return;
        var home = data.unit_counts_home || {}, cf = data.unit_carry_factor || 1, allowed = {}, C = 0;
        c.order.forEach(function (u) {
            if (!c.enabled[u]) return;
            var n = (parseInt(home[u], 10) || 0) - (c.keep[u] || 0);
            if (n > 0 && CARRY[u]) { allowed[u] = n; C += n * CARRY[u] * cf; }
        });
        if (C <= 0) return;
        var offPop = (home.axe || 0) + (home.light || 0) * 4 + (home.marcher || 0) * 5;
        var defPop = (home.spear || 0) + (home.sword || 0) + (home.archer || 0) + (home.heavy || 0) * 6;
        var T = (offPop > defPop ? time.off : time.def) * 3600;
        if (!(T > 0)) return;
        var opts = [4, 3, 2, 1].filter(function (k) { var o = data.options[k]; return c.cats[k - 1] && o && !o.is_locked && !o.scavenging_squad; });
        if (!opts.length) return;
        var capMax = {};
        opts.forEach(function (k) {
            var p = optParams(k), base = T / p.fac - (p.init || 0);
            capMax[k] = base > 0 && p.lf ? Math.sqrt(Math.pow(base, 1 / p.exp) / 100) / p.lf : 0;
        });
        /* Verteilung für eine Auswahl an Stufen; Einheiten werden ganzzahlig verteilt (größter Rest), nichts geht verloren */
        function plan(list) {
            var cap = {}, total = 0;
            if (c.prio) {
                var rest = C;
                list.forEach(function (k) { cap[k] = Math.min(capMax[k], rest); rest -= cap[k]; });
            } else {
                var wsum = 0;
                list.forEach(function (k) { wsum += 1 / optParams(k).lf; });
                list.forEach(function (k) { cap[k] = Math.min(C * (1 / optParams(k).lf) / wsum, capMax[k]); });
            }
            list.forEach(function (k) { total += cap[k]; });
            if (total <= 0) return null;
            /* benötigte Truppen in der eingestellten Reihenfolge */
            var used = {}, rem = total;
            c.order.forEach(function (u) {
                if (rem <= 0 || !allowed[u]) return;
                var per = CARRY[u] * cf, take = Math.min(allowed[u], Math.ceil(rem / per));
                used[u] = take; rem -= take * per;
            });
            var sq = {};
            list.forEach(function (k) { sq[k] = {}; });
            Object.keys(used).forEach(function (u) {
                var parts = list.map(function (k) { var x = used[u] * cap[k] / total; return { k: k, n: Math.floor(x), f: x - Math.floor(x) }; });
                var left = used[u] - parts.reduce(function (s2, q) { return s2 + q.n; }, 0);
                parts.sort(function (x, y) { return y.f - x.f; }).forEach(function (q) { if (left > 0) { q.n++; left--; } if (q.n > 0) sq[q.k][u] = q.n; });
            });
            return sq;
        }
        function units(sqk) { var n = 0; Object.keys(sqk).forEach(function (u) { n += sqk[u]; }); return n; }
        var list, sq = null;
        if (!c.prio) {
            /* Ausgewogen = höchste Beute pro Stunde bei gleicher Laufzeit aller Stufen:
               alle Stufen-Kombinationen durchrechnen (gleiche Dauer je Stufe, höchstens bis zur Rückkehrzeit, jeder Zug
               mind. 10 Einheiten) und die mit der meisten Beute pro Stunde nehmen. Wenige Truppen -> wenige obere Stufen,
               viele Truppen -> alle Stufen (die feste Grundzeit je Zug macht kleine Züge ineffizient). */
            var best = null;
            for (var mask = 1; mask < (1 << opts.length); mask++) {
                var cand = opts.filter(function (k, i) { return mask & (1 << i); });
                var cs = plan(cand);
                if (!cs || cand.some(function (k) { return units(cs[k]) < MIN_UNITS; })) continue;
                var loot = 0, dur = 0;
                cand.forEach(function (k) {
                    var p = optParams(k), capK = 0;
                    Object.keys(cs[k]).forEach(function (u) { capK += cs[k][u] * CARRY[u] * cf; });
                    var L = capK * p.lf;
                    loot += L;
                    dur = Math.max(dur, (Math.pow(L * L * 100, p.exp) + (p.init || 0)) * p.fac);
                });
                var rate = dur > 0 ? loot / dur : 0;
                if (!best || rate > best.rate + 1e-9) best = { rate: rate, list: cand, sq: cs };
            }
            if (!best) return;
            list = best.list; sq = best.sq;
        } else {
            /* Höhere zuerst = möglichst viel Beute bis zur Rückkehrzeit: obere Stufen bis zur Laufzeit füllen.
               Reicht es nicht für alle (Zug unter 10 Einheiten), fällt die niedrigste Stufe weg. */
            list = opts.slice();
            while (list.length) {
                sq = plan(list);
                if (!sq) return;
                var small = list.filter(function (k) { return units(sq[k]) < MIN_UNITS; });
                if (!small.length || list.length === 1) break;
                var worst = Math.min.apply(null, list);
                list = list.filter(function (k) { return k !== worst; });
            }
        }
        if (!sq) return;
        list.forEach(function (k) {
            if (Object.keys(sq[k]).length) squad_requests.push({ village_id: data.village_id, candidate_squad: { unit_counts: sq[k], carry_max: 9999999999 }, option_id: k, use_premium: false });
        });
    }
    function engReady() {
        var c = engRead();
        engSave(c);
        var off = engHours(c, 'off'), def = off;   /* eine Rückkehrzeit für Off- und Deff-Dörfer */
        var nh = nightHours();
        if (nh != null) { off = def = nh; c.prio = true; }   /* Nachtmodus: eigene Zeit und immer „Höhere zuerst“ (nach engSave, das Profil bleibt unverändert) */
        if (!(off > 0) || !(def > 0)) { UI.ErrorMessage('Rückkehrzeit liegt in der Vergangenheit oder ist leer.'); return; }
        window.time = { off: off, def: def };
        window.keepHome = c.keep;
        engCur = c;
        var base = 'game.php?screen=place&mode=scavenge_mass', all = [], pages = 1, p = 0, last = 0, page0 = '';
        if (game_data.player && game_data.player.sitter > 0) base = 'game.php?t=' + game_data.player.id + '&screen=place&mode=scavenge_mass';
        (function next() {
            if (p >= pages) return finish();
            setTimeout(function () {
                last = Date.now();
                $.get(base + '&page=' + p).done(function (html) {
                    if (p === 0) { pages = Math.min(pageCount(html), 50); extractParams(html); page0 = html; }
                    all = all.concat(extractVillages(html));
                    p++; next();
                }).fail(function () { UI.ErrorMessage('Raubzug-Seiten konnten nicht geladen werden.'); });
            }, Math.max(0, last + 210 - Date.now()));
        })();
        function finish(retried) {
            if (!massParams[1] || massParams[1].duration_exponent == null) {
                window.__msPage0 = page0;
                /* nicht auf der Massen-Seite? einmal die normale Raubzug-Seite lesen (dort stehen die Stufen-Werte sicher) */
                if (!retried) return setTimeout(function () {
                    $.get(base.replace('mode=scavenge_mass', 'mode=scavenge')).done(function (h) { window.__msPage1 = h; extractParams(h); finish(true); })
                        .fail(function () { finish(true); });
                }, 250);
                UI.ErrorMessage('Raubzug-Werte (Dauer/Beute) wurden auf der Seite nicht gefunden. Bitte Maltox Bescheid geben.');
                return;
            }
            window.tempData = massParams;
            var p1 = massParams[1] || {};
            window.duration_exponent = p1.duration_exponent; window.duration_initial_seconds = p1.duration_initial_seconds; window.duration_factor = p1.duration_factor;
            window.scavengeInfo = all;
            window.squad_requests = []; window.squads = {};
            all.forEach(function (v) { window.calculateHaulCategories(v); }); /* über die Erweiterungs-Hooks (Max, Reserve unterwegs, laufende Raubzüge …) */
            var vils = [], g = {};
            squad_requests.forEach(function (r) {
                var i = vils.indexOf(r.village_id);
                if (i < 0) { vils.push(r.village_id); i = vils.length - 1; }
                var gi = Math.floor(i / 50);
                (g[gi] || (g[gi] = [])).push(r);
            });
            window.squads = g;
            $('#massScavengeFinal').remove();
            $('body').append('<div id="massScavengeFinal" style="display:none"></div>');
        }
    }
    function installEngine() {
        window.squad_requests = []; window.squad_requests_premium = []; window.squads = {}; window.squads_premium = {};
        if (typeof window.time === 'undefined') window.time = { off: 0, def: 0 };
        window.calculateHaulCategories = engCalc;
        window.readyToSend = engReady;
        window.resetSettings = function () { ENG_KEYS.forEach(function (k) { lsDel(k); }); $('#msNewUI').remove(); startOriginal(); };
        engShadow(engLoad());
    }

    function startOriginal() {
        installEngine();
        if (installHooks()) addUi();
    }

    /* ---------- Oberfläche ---------- */
    var MAX_TIP = 'Maximal pro Dorf losschicken (leer/0 = kein Limit)';
    function bindMax(inp, unit) {
        $(inp).on('input change', function () {
            var m = loadMax(), v = parseInt($(this).val(), 10);
            if (v > 0) m[unit] = v; else delete m[unit];
            lsSet(MAX_KEY, JSON.stringify(m));
            storeActive();
        });
    }
    /* Max-Zeilen als Kopie der Backup-Zeilen einfügen, damit sie genauso aussehen */
    function addMaxInputs() {
        var max = loadMax();
        $('input[id$="Backup"]').each(function () {
            var unit = this.id.replace(/Backup$/, '');
            if (document.getElementById(unit + 'Max')) return;
            var inRow = $(this).closest('tr'), lblRow = inRow.prev('tr');
            if (inRow.length && lblRow.length && /Backup/.test(lblRow.text()) && !inRow.attr('data-ms-max')) {
                inRow.attr('data-ms-max', '1');
                var newLbl = lblRow.clone(), newIn = inRow.clone();
                newLbl.find('*').addBack().contents().each(function () {
                    if (this.nodeType === 3 && /Backup/.test(this.nodeValue)) this.nodeValue = this.nodeValue.replace('Backup', 'Max');
                });
                newLbl.attr('title', MAX_TIP);
                newIn.removeAttr('data-ms-max').find('input').each(function () {
                    var u = this.id.replace(/Backup$/, '');
                    ['onchange', 'oninput', 'onkeyup', 'name'].forEach(function (at) { this.removeAttribute(at); }, this);
                    this.id = u + 'Max'; this.value = max[u] || ''; this.placeholder = '∞'; this.title = MAX_TIP;
                });
                inRow.after(newIn).after(newLbl);
                newIn.find('input').each(function () { bindMax(this, this.id.replace(/Max$/, '')); });
                return;
            }
            /* Fallback: einfach unter das Backup-Feld setzen */
            $(this).after('<br><span title="' + MAX_TIP + '" style="color:#fff;font-weight:bold">Max</span><br>' +
                '<input type="text" id="' + unit + 'Max" size="5" placeholder="∞" value="' + (max[unit] || '') + '">');
            bindMax(document.getElementById(unit + 'Max'), unit);
        });
    }

    function addProfileBar() {
        var slot = $('#msNewUI .ms-barslot'), newUi = slot.length > 0;
        var box = newUi ? slot : $('#massScavengeSophie');
        if (!box.length || $('#msProfileBar').length) return;
        if (!newUi) {
            /* Fallback (altes Fenster): an die Bildschirmhöhe anpassen und scrollbar machen */
            var top = Math.max(0, box[0].getBoundingClientRect().top);
            box.css({ 'max-height': 'calc(100vh - ' + (Math.round(top) + 10) + 'px)', 'overflow-y': 'auto' });
        }
        var p = loadProfiles();
        var opts = Object.keys(p.list).map(function (n) {
            return '<option value="' + esc(n) + '"' + (n === p.active ? ' selected' : '') + '>' + esc(n) + '</option>';
        }).join('');
        var actions = newUi ? '' :
            '<button type="button" class="btn btn-confirm-yes" id="msCalc" title="Laufzeiten berechnen (wie der Button unten im Fenster)">Berechnen</button> ' +
            '<button type="button" class="btn" id="msRunAll" title="Alle Profile nacheinander berechnen, gemeinsame Vorschau">Alle Profile</button> ' +
            '<button type="button" class="btn" id="msOverview" title="Laufende Raubzüge und Restzeiten aller Dörfer anzeigen">Übersicht</button> ' +
            '<button type="button" class="btn" id="msStats" title="Rückkehrzeiten und Beute unterwegs">Statistik</button> ';
        box.prepend(
            '<div id="msProfileBar" style="' + (newUi ? '' : 'padding:6px 90px 6px 6px;background:#f4e4bc;color:#000;line-height:26px;position:sticky;top:0') + '">' +
            /* Gruppen, die nie mitten drin umbrechen (ms-pg); die Leiste bricht nur zwischen den Gruppen um */
            '<span class="ms-pg"><b>Profil:</b> <select id="msProfileSel">' + opts + '</select> ' +
            '<button type="button" class="btn" id="msProfileNew">Neu</button> ' +
            '<button type="button" class="btn" id="msProfileRen">Umbenennen</button> ' +
            '<button type="button" class="btn" id="msProfileDel">Löschen</button></span> ' + (actions ? '<span class="ms-pg">' + actions + '</span>' : '') +
            (newUi ? ' ' : '<br>') + '<span class="ms-pg"><b>Dorfgruppe:</b> <span id="msGroupWrap">lädt…</span></span>' +
            ' <span class="ms-pg ms-opts"><label title="Nur das Dorf berechnen, in dem du gerade bist"><input type="checkbox" id="msOnlyCur"' + (onlyCurrent() ? ' checked' : '') + '> nur aktuelles Dorf</label></span>' +
            '</div>'
        );

        $('#msRunAll').off('click').on('click', runAll);
        $('#msOverview').off('click').on('click', showOverview);
        $('#msStats').off('click').on('click', showStats);
        $('#msCalc').off('click').on('click', function () { if (typeof window.readyToSend === 'function') window.readyToSend(); });
        $('#msOnlyCur').on('change', function () { lsSet('msOnlyCurrent', this.checked ? '1' : '0'); });
        $('#msProfileSel').on('change', function () { switchProfile($(this).val()); });
        $('#msProfileNew').on('click', function () {
            msDialog('Name des neuen Profils:', { input: true, ok: 'Anlegen' }, function (name) {
                if (!name) return;
                var pr = loadProfiles();
                if (pr.list[name]) return UI.ErrorMessage('Profil existiert schon.');
                storeActive(); pr = loadProfiles();
                pr.list[name] = { group: pr.list[pr.active].group, settings: snapshot() };
                pr.active = name; saveProfiles(pr); refreshBar();
            });
        });
        $('#msProfileRen').on('click', function () {
            msDialog('Neuer Name:', { input: true, value: loadProfiles().active, ok: 'Umbenennen' }, function (name) {
                var pr = loadProfiles();
                if (!name || name === pr.active) return;
                if (pr.list[name]) return UI.ErrorMessage('Profil existiert schon.');
                pr.list[name] = pr.list[pr.active]; delete pr.list[pr.active];
                pr.active = name; saveProfiles(pr); refreshBar();
            });
        });
        $('#msProfileDel').on('click', function () {
            var pr = loadProfiles();
            if (Object.keys(pr.list).length < 2) return UI.ErrorMessage('Letztes Profil bleibt.');
            msDialog('Profil „' + pr.active + '“ löschen?', { ok: 'Löschen' }, function () {
                var pr = loadProfiles();
                if (Object.keys(pr.list).length < 2) return;
                delete pr.list[pr.active];
                var next = Object.keys(pr.list)[0];
                pr.active = next; saveProfiles(pr);
                applySettings(pr.list[next].settings); startOriginal();
            });
        });

        loadGroups(function (groups) {
            var cur = activeGroup(), html;
            if (groups && !groups.some(function (g) { return g.id === cur; })) cur = lsGet('msDefaultGroup');
            if (groups) {
                html = '<select id="msGroupSel">' + groups.map(function (g) {
                    return '<option value="' + esc(g.id) + '"' + (g.id === cur ? ' selected' : '') + '>' + esc(g.name) + '</option>';
                }).join('') + '</select>';
            } else {
                html = '<input id="msGroupSel" size="6" value="' + esc(cur) + '" title="Gruppen-ID (0 = alle)">';
            }
            $('#msGroupWrap').html(html);
            $('#msGroupSel').on('change', function () {
                var pr = loadProfiles();
                pr.list[pr.active].group = String($(this).val() || '0');
                saveProfiles(pr);
                UI.SuccessMessage('Dorfgruppe für Profil "' + pr.active + '" gespeichert.');
            });
        });
    }

    function refreshBar() { $('#msProfileBar').remove(); addProfileBar(); }

    function switchProfile(name) {
        storeActive();
        var p = loadProfiles();
        if (!p.list[name]) return;
        p.active = name; saveProfiles(p);
        applySettings(p.list[name].settings);
        startOriginal(); /* Original neu laden, damit es die Einstellungen des Profils übernimmt */
    }

    /* ---------- Vorschau vor dem Abschicken ---------- */
    var CARRY = { spear: 25, sword: 15, axe: 10, archer: 10, light: 80, marcher: 50, heavy: 50, knight: 100 };
    var UNIT_DE = { spear: 'Speer', sword: 'Schwert', axe: 'Axt', archer: 'Bogen', light: 'LKav', marcher: 'bBogen', heavy: 'SKav', knight: 'Pala' };
    var LOOT_FACTOR = [0, 0.10, 0.25, 0.50, 0.75];

    function fmt(n) { return Math.round(n).toLocaleString('de-DE'); }
    function nowMs() { var d = Date.now(); try { if (window.Timing && Timing.getCurrentServerTime) { var t = +Timing.getCurrentServerTime(); if (t > 1e9 && t < 1e11) t *= 1000; if (Math.abs(t - d) < 864e5) return t; } } catch (e) {} return d; } /* Serverzeit, nur wenn plausibel (ms, ±1 Tag) */
    function fmtTime(ms) {
        var d = new Date(ms), today = new Date(nowMs());
        var t = ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2);
        return d.getDate() === today.getDate() ? 'heute ' + t : (d.getDate() + '.' + (d.getMonth() + 1) + '. ' + t);
    }
    function fmtDur(s) { var h = Math.floor(s / 3600), m = Math.round((s - h * 3600) / 60); return h + ':' + ('0' + m).slice(-2); }
    function optParams(opt) {
        var td = typeof tempData !== 'undefined' && tempData ? tempData : null,
            o = (td && td[opt]) || (massParams[opt]) || (td && td[1]) || massParams[1] || {};
        return {
            lf: o.loot_factor || LOOT_FACTOR[opt],
            exp: o.duration_exponent != null ? o.duration_exponent : (typeof duration_exponent !== 'undefined' ? duration_exponent : null),
            init: o.duration_initial_seconds != null ? o.duration_initial_seconds : (typeof duration_initial_seconds !== 'undefined' ? duration_initial_seconds : 0),
            fac: o.duration_factor != null ? o.duration_factor : (typeof duration_factor !== 'undefined' ? duration_factor : null)
        };
    }
    function captureVillages() {
        var list = (typeof scavengeInfo !== 'undefined' && scavengeInfo) || [];
        try { if (list.length) retSaveSnapshot(list); } catch (e) {}
        list.forEach(function (v) {
            if (!v || v.village_id == null) return;
            var free = null;
            if (v.options) { free = 0; Object.keys(v.options).forEach(function (k) { var o = v.options[k]; if (o && !o.is_locked && !o.scavenging_squad) free++; }); }
            vilMap[v.village_id] = { name: v.village_name || v.name || v.village_id, cf: v.unit_carry_factor || 1, free: free };
        });
    }
    function villageInfo(id) {
        if (vilMap[id]) return vilMap[id];
        var list = (typeof scavengeInfo !== 'undefined' && scavengeInfo) || [], v = null;
        for (var i = 0; i < list.length; i++) if (list[i] && String(list[i].village_id) === String(id)) { v = list[i]; break; }
        return {
            name: v ? (v.village_name || v.name || id) : id,
            cf: v && v.unit_carry_factor ? v.unit_carry_factor : 1
        };
    }

    var MIN_UNITS = 10; /* Spielregel: ein Raubzug braucht mindestens 10 Einheiten */
    function squadSize(r) {
        var uc = (r.candidate_squad && r.candidate_squad.unit_counts) || {}, n = 0;
        Object.keys(uc).forEach(function (u) { n += Math.max(0, parseInt(uc[u], 10) || 0); });
        return n;
    }
    function hasUnits(r) { return squadSize(r) >= MIN_UNITS; }
    function smallNote(n) { return n ? n + ' Züge mit weniger als ' + MIN_UNITS + ' Einheiten entfernt (Truppen bleiben zu Hause).' : ''; }
    function showPreview() {
        try {
            var sq = typeof squads !== 'undefined' ? squads : null, groups = [], empty = {}, small = 0, valid = {};
            captureVillages();
            Object.keys(sq).forEach(function (g) {
                var all = sq[g] || [], reqs = all.filter(hasUnits);
                all.forEach(function (r) { var n = squadSize(r); empty[r.village_id] = 1; if (n > 0 && n < MIN_UNITS) small++; });
                reqs.forEach(function (r) { valid[r.village_id] = 1; });
                sq[g] = reqs; /* auch die Buttons des Originals schicken dann nur gültige Züge */
                if (reqs.length) groups.push({ label: 'Gruppe ' + (+g + 1), reqs: reqs, orig: +g });
            });
            Object.keys(valid).forEach(function (v) { delete empty[v]; });
            buildPreview(groups, empty, smallNote(small));
        } catch (e) { box('<b>Vorschau-Fehler:</b> ' + esc(e.message) + '<br><small>' + esc(dbg()) + '</small>'); }
    }
    function dbg() {
        try { return 'squads=' + JSON.stringify(typeof squads !== 'undefined' ? squads : 'undefiniert').slice(0, 300); } catch (e) { return 'squads: ' + e.message; }
    }
    function img(path, t) {
        var base = (typeof image_base !== 'undefined' && image_base) ? image_base : '/graphic/';
        return '<img src="' + base + path + '" title="' + (t || '') + '" style="width:16px;height:16px;vertical-align:-3px">';
    }
    function unitIcon(u) { return img('unit/unit_' + u + '.png', UNIT_DE[u] || u); }
    var RES_ICONS = function () { return img('holz.png', 'Holz') + img('lehm.png', 'Lehm') + img('eisen.png', 'Eisen'); };

    function injectStyle() {
        if (document.getElementById('msPreviewStyle')) return;
        var st = document.createElement('style');
        st.id = 'msPreviewStyle';
        st.textContent =
            '#msPreviewBox{position:fixed;top:40px;left:0;right:0;margin:auto;width:fit-content;max-width:95vw;z-index:2147483647;' +
            'background:#f4e4bc;color:#000;border:2px solid #804000;border-radius:4px;box-shadow:0 6px 24px rgba(0,0,0,.5);font:12px Verdana,Arial,sans-serif}' +
            '#msPreviewBox .ms-head{background:linear-gradient(#c1a264,#a4884d);color:#000;padding:6px 10px;font-weight:bold;font-size:14px;border-bottom:1px solid #804000;display:flex;justify-content:space-between;align-items:center;gap:12px}' +
            '#msPreviewBox .ms-body{padding:10px;max-height:70vh;overflow:auto}' +
            '#msPreviewBox .ms-tiles{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:8px}' +
            '#msPreviewBox .ms-tile{background:#fff5da;border:1px solid #c1a264;border-radius:3px;padding:6px 10px;min-width:110px}' +
            '#msPreviewBox .ms-tile small{display:block;color:#6b4a1a;font-size:10px;text-transform:uppercase;letter-spacing:.5px}' +
            '#msPreviewBox .ms-tile b{font-size:14px}' +
            '#msPreviewBox .ms-note{background:#fff5da;border-left:3px solid #804000;padding:4px 8px;margin-bottom:8px}' +
            '#msPreviewBox table.ms-tab{border-collapse:collapse;width:100%;font-size:12px}' +
            '#msPreviewBox table.ms-tab th{background:#c1a264;padding:4px 6px;text-align:left;border:1px solid #a4884d;white-space:nowrap}' +
            '#msPreviewBox table.ms-tab td{padding:3px 6px;border:1px solid #dcc79a;vertical-align:middle}' +
            '#msPreviewBox table.ms-tab tr.v0 td{background:#fff5da}#msPreviewBox table.ms-tab tr.v1 td{background:#f0e2be}' +
            '#msPreviewBox .ms-st{display:inline-block;width:18px;height:18px;line-height:18px;text-align:center;border-radius:50%;background:#804000;color:#fff;font-weight:bold;font-size:11px}' +
            '#msPreviewBox .ms-u{white-space:nowrap;margin-right:8px}' +
            '#msPreviewBox .ms-run{color:#a05000;font-size:10px}' +
            '#msPreviewBox .ms-foot{padding:8px 10px;border-top:1px solid #c1a264;background:#ecd9a8;display:flex;flex-wrap:wrap;gap:6px;align-items:center}' +
            '#msPreviewBox .r{text-align:right;white-space:nowrap}' +
            '#msPreviewBox table.ms-tab th{background:#c1a264!important;color:#000!important;background-image:none!important}' +
            '@media (max-width:760px){' +
            '#msPreviewBox{top:0;width:100vw;max-width:100vw;border-radius:0;border-left:0;border-right:0}' +
            '#msPreviewBox .ms-body{overflow-x:auto;padding:8px}' +
            '#msPreviewBox .ms-tile{min-width:0;flex:1 1 28%}' +
            '#msPreviewBox .ms-foot{flex-wrap:wrap}' +
            '}';
        document.head.appendChild(st);
    }
    function box(html, title, foot) {
        injectStyle();
        var old = document.getElementById('msPreviewBox');
        if (old) old.parentNode.removeChild(old);
        var d = document.createElement('div');
        d.id = 'msPreviewBox';
        d.innerHTML = '<div class="ms-head"><span>' + (title || 'Raubzug-Vorschau') + '</span><button type="button" class="btn ms-close">✕</button></div>' +
            '<div class="ms-body">' + html + '</div>' + (foot ? '<div class="ms-foot">' + foot + '</div>' : '');
        d.querySelector('.ms-close').onclick = function () { d.parentNode.removeChild(d); };
        document.body.appendChild(d);
        if (boxPos && !isSmall()) { d.style.margin = '0'; d.style.right = 'auto'; d.style.left = boxPos.left + 'px'; d.style.top = boxPos.top + 'px'; }
        d.style.overflowY = 'auto'; fitHeight(d);
        /* Fenster an der Titelleiste verschiebbar (Position bleibt für die nächsten Fenster erhalten) */
        d.querySelector('.ms-head').style.cursor = 'move';
        $(d.querySelector('.ms-head')).on('mousedown', function (e) {
            if ($(e.target).closest('button').length || isSmall()) return;
            var r = d.getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - r.top;
            d.style.margin = '0'; d.style.right = 'auto'; d.style.left = r.left + 'px'; d.style.top = r.top + 'px';
            function mv(ev) {
                var l = Math.min(Math.max(0, ev.clientX - dx), window.innerWidth - 60), t = Math.min(Math.max(0, ev.clientY - dy), window.innerHeight - 40);
                d.style.left = l + 'px'; d.style.top = t + 'px'; boxPos = { left: l, top: t };
            }
            function up() { $(document).off('mousemove', mv).off('mouseup', up); fitHeight(d); }
            $(document).on('mousemove', mv).on('mouseup', up);
            e.preventDefault();
        });
    }
    var boxPos = null;
    function closeAll() {
        ['msPreviewBox', 'massScavengeFinal', 'massScavengeSophie', 'msNewUI'].forEach(function (id) {
            var e = document.getElementById(id); if (e) e.parentNode.removeChild(e);
        });
    }
    function vNames(ids) {
        var n = ids.map(function (v) { return esc(String(villageInfo(v).name).replace(/\s*\(.*$/, '')); });
        return n.length > 8 ? n.slice(0, 8).join(', ') + ' … (+' + (n.length - 8) + ')' : n.join(', ');
    }
    /* Hinweise: warum Dörfer gekürzt, übersprungen oder ohne Züge sind */
    function runNotes(inPlan, idle) {
        var cap = [], skip = [], busy = [], noTroops = [];
        Object.keys(runInfo).forEach(function (v) {
            if (runInfo[v].skip) skip.push(v);
            else if (runInfo[v].capped && inPlan[v]) cap.push(v);
        });
        Object.keys(idle || {}).forEach(function (v) {
            if (runInfo[v] && runInfo[v].skip) return;
            (villageInfo(v).free === 0 ? busy : noTroops).push(v);
        });
        return (cap.length ? '<div>⏱ Laufzeit gekürzt, damit die neuen Züge mit dem laufenden Raubzug zurückkommen: ' + vNames(cap) + '</div>' : '') +
               (skip.length ? '<div>⏱ Übersprungen, laufender Raubzug kommt zu bald zurück: ' + vNames(skip) + '</div>' : '') +
               (busy.length ? '<div>Nichts zu senden, alle Stufen laufen noch: ' + vNames(busy) + '</div>' : '') +
               (noTroops.length ? '<div>Nichts zu senden, zu wenig Truppen (Reserve/Max, mind. ' + MIN_UNITS + ' Einheiten): ' + vNames(noTroops) + '</div>' : '');
    }
    function buildPreview(groups, empty, note) {
        var byVillage = {}, order = [], prof = {};
        groups.forEach(function (gr) {
            gr.reqs.forEach(function (r) {
                if (!byVillage[r.village_id]) { byVillage[r.village_id] = []; order.push(r.village_id); prof[r.village_id] = gr.profile; }
                byVillage[r.village_id].push(r);
            });
        });
        var notes = (note ? '<div>' + note + '</div>' : '') +
            (onlyCurrent() ? '<div>📍 Nur aktuelles Dorf: ' + esc((game_data.village && game_data.village.name) || '') + '</div>' : '') +
            runNotes(byVillage, empty) + awayNote();
        if (!order.length) return box((notes ? '<div class="ms-note">' + notes + '</div>' : '') +
            '<b>Nichts zu verschicken.</b> Reserve/Max prüfen oder alle Stufen belegt.<br><small>' + esc(dbg()) + '</small>');
        lastPreview = [groups, empty, note];
        sendList = groups; sentCount = groups.filter(function (g) { return g.sent; }).length;
        var now = nowMs(), totLoot = 0, lastRet = 0, stageLoot = [0, 0, 0, 0, 0], units = {}, rows = '';
        order.forEach(function (vid, vi_idx) {
            var vi = villageInfo(vid), reqs = byVillage[vid], ri = runInfo[vid];
            reqs.sort(function (a, b) { return a.option_id - b.option_id; });
            reqs.forEach(function (r, idx) {
                var uc = (r.candidate_squad && r.candidate_squad.unit_counts) || {}, cap = 0, txt = [];
                Object.keys(uc).forEach(function (u) {
                    var n = parseInt(uc[u], 10) || 0;
                    if (n > 0) {
                        cap += n * (CARRY[u] || 0);
                        txt.push('<span class="ms-u">' + unitIcon(u) + ' ' + fmt(n) + '</span>');
                        units[u] = (units[u] || 0) + n;
                    }
                });
                cap *= vi.cf;
                var p = optParams(r.option_id), loot = cap * p.lf, dur = null, ret = '?';
                if (p.exp != null && p.fac != null) {
                    dur = (Math.pow(Math.pow(loot, 2) * 100, p.exp) + (p.init || 0)) * p.fac;
                    ret = fmtTime(now + dur * 1000);
                    lastRet = Math.max(lastRet, now + dur * 1000);
                    retEst[r.village_id + '_' + r.option_id] = now + dur * 1000;
                }
                totLoot += loot; stageLoot[r.option_id] += loot;
                rows += '<tr class="v' + (vi_idx & 1) + '">' +
                    (idx === 0 ? '<td rowspan="' + reqs.length + '"><a href="' + game_data.link_base_pure + 'info_village&id=' + vid + '" target="_blank"><b>' + esc(vi.name) + '</b></a>' +
                        (prof[vid] ? '<br><small>' + esc(prof[vid]) + '</small>' : '') +
                        (ri && ri.capped ? '<br><span class="ms-run">⏱ läuft bis ' + fmtTime(ri.until * 1000) + '</span>' : '') + '</td>' : '') +
                    '<td style="text-align:center"><span class="ms-st">' + r.option_id + '</span></td>' +
                    '<td>' + (txt.join('') || '–') + '</td>' +
                    '<td class="r">' + (dur != null ? fmtDur(dur) : '?') + '</td>' +
                    '<td class="r">' + ret + '</td>' +
                    '<td class="r">' + fmt(loot) + '</td></tr>';
            });
        });
        var unitSum = Object.keys(units).map(function (u) { return '<span class="ms-u">' + unitIcon(u) + ' ' + fmt(units[u]) + '</span>'; }).join('');
        var stageSum = [1, 2, 3, 4].filter(function (k) { return stageLoot[k] > 0; })
            .map(function (k) { return '<span class="ms-u"><span class="ms-st">' + k + '</span> ' + fmt(stageLoot[k]) + '</span>'; }).join('');
        var html =
            (notes ? '<div class="ms-note">' + notes + '</div>' : '') +
            '<div class="ms-tiles">' +
            '<div class="ms-tile"><small>Dörfer</small><b>' + order.length + '</b></div>' +
            '<div class="ms-tile"><small>Beute gesamt (ca.)</small><b>' + fmt(totLoot) + '</b><br>' + RES_ICONS() + ' je ~' + fmt(totLoot / 3) + '</div>' +
            '<div class="ms-tile"><small>Letzte Rückkehr</small><b>' + (lastRet ? fmtTime(lastRet) : '?') + '</b></div>' +
            '<div class="ms-tile"><small>Beute je Stufe</small>' + stageSum + '</div>' +
            '<div class="ms-tile"><small>Truppen</small>' + unitSum + '</div>' +
            '</div>' +
            '<table class="ms-tab"><tr><th>Dorf</th><th>Stufe</th><th>Truppen</th><th class="r">Dauer</th><th class="r">Zurück</th><th class="r">Beute</th></tr>' +
            rows + '</table>';
        var foot = groups.map(function (gr, i) {
            return gr.sent ? '<input type="button" class="btn" disabled value="' + esc(gr.label) + ': Gesendet ✓">'
                : '<input type="button" class="btn btn-confirm-yes" value="' + esc(gr.label) + ' abschicken" onclick="msSend(' + i + ',this)">';
        }).join('') + '<small style="margin-left:auto">Schätzwerte · Zeiten ab jetzt</small>';
        box(html, 'Raubzug-Vorschau', foot);
    }

    /* ---------- Rückkehrzeiten für die Raubzug-Leiste (Tampermonkey) im Browser speichern ----------
       Format: { p: Spieler-ID, at: letzte Prüfung (ms), s: { "dorf_stufe": [Name, Rückkehr in s (0 = frei), geprüft am (ms)] } }
       Neue Daten werden je Dorf eingemischt; jede Stufe trägt ihren eigenen Prüf-Zeitpunkt. */
    var RET_KEY = 'msReturns', retEst = {};
    function retPlayer() { return String((game_data.player && game_data.player.id) || ''); }
    function retLoad() { try { var o = JSON.parse(lsGet(RET_KEY)); if (o && o.s && o.p === retPlayer()) return o; } catch (e) {} return null; }
    function retSaveSnapshot(list) {
        var o = retLoad() || { p: retPlayer(), s: {} }, now = nowMs();
        list.forEach(function (v) {
            if (!v || v.village_id == null || !v.options) return;
            [1, 2, 3, 4].forEach(function (k) {
                var op = v.options[k], key = v.village_id + '_' + k;
                if (!op || op.is_locked) { delete o.s[key]; return; }
                var sq = op.scavenging_squad;
                o.s[key] = [vName(v, true), sq ? +(sq.return_time || 0) : 0, now];
            });
        });
        o.at = now;
        lsSet(RET_KEY, JSON.stringify(o));
    }
    function retMarkSent(reqs) {
        var o = retLoad() || { p: retPlayer(), at: 0, s: {} }, now = nowMs();
        reqs.forEach(function (r) {
            var key = r.village_id + '_' + r.option_id, t = retEst[key];
            if (t) o.s[key] = [String(villageInfo(r.village_id).name).replace(/\s*K\d+\s*$/, ''), Math.round(t / 1000), now];
        });
        o.sent = now;
        lsSet(RET_KEY, JSON.stringify(o));
    }

    var sentCount = 0, lastPreview = null;
    function groupDone(gr, btn, ok) {
        btn.value = ok ? 'Gesendet ✓' : 'Fehler';
        if (!ok) return;
        try { retMarkSent(gr.reqs); } catch (e) {}
        gr.sent = true;
        sentCount++;
        if (sentCount >= sendList.length) {
            lastPreview = null;
            setTimeout(function () { closeAll(); UI.SuccessMessage('Raubzüge abgeschickt.'); }, 700);
            setTimeout(sentinelNachRaubzug, 1000);
        }
    }
    /* Sentinel (falls vorhanden) nach dem Abschicken Bescheid geben.
       Ohne Sentinel passiert hier nichts. Mit Sentinel am PC (Tampermonkey) wird nur ein Ereignis ausgelöst;
       in der App wird Sentinels Schnellleisten-Skript geladen, dessen Adresse Sentinel selbst im Browser hinterlegt hat. */
    function sentinelNachRaubzug() {
        try {
            if (window.__sentinelPc) { document.dispatchEvent(new CustomEvent('sentinel:aktualisieren')); return; }
            var url = localStorage.getItem('dsn_qb_url');
            if (url && /^https:\/\//.test(url)) { window.__sentinelAuto = true; $.getScript(url); }
        } catch (e) { /* Sentinel ist optional */ }
    }
    /* Mindestens 200 ms zwischen zwei Sende-Anfragen (höchstens 5 pro Sekunde, wie im Original) */
    var SEND_GAP = 210, lastSend = 0, sendQueue = Promise.resolve();
    function throttled(fn) {
        sendQueue = sendQueue.then(function () {
            return new Promise(function (res) {
                var wait = Math.max(0, lastSend + SEND_GAP - Date.now());
                setTimeout(function () { lastSend = Date.now(); try { fn(); } finally { res(); } }, wait);
            });
        });
    }
    /* Bot-Schutz des Spiels: steht das Rätsel auf der Seite, wird nichts mehr geschickt */
    var botStop = false;
    var captchaAtStart = window.dsBot.lib();
    var sendErrors = 0; /* Fehler beim Senden in Folge */
    function botschutz() {   /* am Handy: Spiel hat das Rätsel (hCaptcha / reCAPTCHA) nachgeladen = „B“-Knopf */
        return window.dsBot.now(!captchaAtStart);
    }
    function botHinweis() { window.dsBot.reset(); window.dsBot.ask('Raubzug', function () { botStop = false; sendErrors = 0; }); }
    window.msSend = function (i, btn) {
        var gr = sendList[i];
        if (!gr || btn.disabled) return;
        if (botStop || botschutz()) { botStop = true; botHinweis(); return; }
        btn.disabled = true;
        btn.value = 'Sende…';
        throttled(function () { doSend(gr, btn); });
    };
    function doSend(gr, btn) {
        if (botStop || botschutz()) {           /* vor jedem einzelnen Senden erneut prüfen */
            botHinweis();
            botStop = true; btn.disabled = false; btn.value = 'Bot-Schutz'; return;
        }
        if (gr.orig != null && typeof sendGroup === 'function') { sendGroup(gr.orig, false); return groupDone(gr, btn, true); }
        btn.value = 'Sende…';
        TribalWars.post('scavenge_api', { ajaxaction: 'send_squads' }, { squad_requests: gr.reqs },
            function () { sendErrors = 0; groupDone(gr, btn, true); },
            function (r) {
                /* Unklare Antwort (z. B. Bot-Rätsel nur in der Serverantwort) oder 2 Fehler in Folge: anhalten */
                sendErrors++;
                var msg = typeof r === 'string' ? r.trim() : '';
                if (!msg || sendErrors >= 2 || botschutz()) {
                    botStop = true;
                    UI.ErrorMessage('Der Server hat das Abschicken ' + (msg ? 'mehrmals' : 'unerwartet') + ' abgelehnt – es wird nichts weiter geschickt. Bitte prüfen, ob ein Bot-Rätsel offen ist.', 8000);
                    botHinweis();
                }
                groupDone(gr, btn, false);
            });
    }

    /* ---------- Alle Profile nacheinander berechnen ---------- */
    function waitFinal(cb) {
        var t0 = Date.now();
        (function poll() {
            if ($('#massScavengeFinal').length) return setTimeout(function () { cb(true); }, 400);
            if (Date.now() - t0 > 30000) return cb(false);
            setTimeout(poll, 250);
        })();
    }
    /* Schrittweise: jeder Klick berechnet genau EIN Profil. Nach jedem Profil wartet das Skript auf den
       nächsten Klick ("Weiter: … berechnen"). Nach dem letzten Profil kommt die gemeinsame Vorschau. */
    var batchState = null;
    function runAll() {
        if (batching) return;
        storeActive();
        var p = loadProfiles(), names = Object.keys(p.list);
        /* Profile mit der Standardgruppe "alle" immer zuletzt, damit die spezielleren Gruppen zuerst ihre Dörfer bekommen */
        var defG = lsGet('msDefaultGroup') || '0';
        names = names.filter(function (n) { return resolveGroup(p.list[n].group) !== defG; })
            .concat(names.filter(function (n) { return resolveGroup(p.list[n].group) === defG; }));
        /* Profile mit gleicher Dorfgruppe wie ein früheres gleich aussortieren (alle Dörfer wären schon verplant) */
        var usedGroups = {}, sameGroup = [], todo = [];
        names.forEach(function (n) {
            var g = resolveGroup(p.list[n].group);
            if (usedGroups[g]) sameGroup.push(n + ' (wie ' + usedGroups[g] + ')');
            else { usedGroups[g] = n; todo.push(n); }
        });
        runInfo = {};
        batchState = { list: p.list, todo: todo, i: 0, groups: [], seen: {}, dup: 0, empty: {}, small: 0, failed: [], done: [], sameGroup: sameGroup };
        stepBox();
    }
    function abortAll() {
        if (!batchState) return;
        batchState = null; batching = false; batchGroup = null;
        var a = loadProfiles();
        applySettings(a.list[a.active].settings);
        $('#massScavengeFinal').remove();
        startOriginal();
        restoreGroup();
    }
    function stepBox(busy) {
        var st = batchState; if (!st) return;
        var n = st.todo.length, nextName = st.todo[st.i];
        var rows = st.todo.map(function (name, k) {
            var d = st.done.filter(function (x) { return x.name === name; })[0], state;
            if (d) state = d.failed ? '<span style="color:#c00">fehlgeschlagen</span>' : '✔ ' + d.villages + ' Dörfer, ' + d.squads + ' Züge';
            else if (busy && k === st.i) state = 'wird berechnet …';
            else state = '<span style="color:#7a5a2a">offen</span>';
            return '<tr><td>' + (k + 1) + '.</td><td><b>' + esc(name) + '</b></td><td>' + state + '</td></tr>';
        }).join('');
        var html = '<table class="vis" style="width:100%">' + rows + '</table>' +
            (st.sameGroup.length ? '<p style="margin:6px 0 0">Übersprungen, gleiche Dorfgruppe: ' + esc(st.sameGroup.join(', ')) + '</p>' : '') +
            '<p style="margin:6px 0 0;font-size:11px;color:#7a5a2a">Jedes Profil wird mit einem eigenen Klick berechnet. Abgeschickt wird erst aus der Vorschau.</p>';
        var foot = busy ? '' :
            (nextName != null ? '<button type="button" class="btn btn-confirm-yes" id="msStepNext">Weiter: „' + esc(nextName) + '“ berechnen</button> ' : '') +
            (st.done.length ? '<button type="button" class="btn" id="msStepPrev">' + (nextName != null ? 'Vorschau jetzt zeigen' : 'Vorschau zeigen') + '</button> ' : '') +
            '<button type="button" class="btn" id="msStepAbort">Abbrechen</button>';
        box(html, 'Alle Profile – ' + st.done.length + ' von ' + n + ' berechnet', foot);
        var d = document.getElementById('msPreviewBox');
        d.querySelector('.ms-close').onclick = function () { d.parentNode.removeChild(d); if (!batching) abortAll(); };
        $('#msStepNext').on('click', stepNext);
        $('#msStepPrev').on('click', finishAll);
        $('#msStepAbort').on('click', function () { d.parentNode.removeChild(d); abortAll(); });
    }
    function stepNext() {
        var st = batchState; if (!st || batching || st.i >= st.todo.length) return;
        var name = st.todo[st.i], pr = st.list[name];
        batching = true; batchGroup = resolveGroup(pr.group);
        stepBox(true);
        applySettings(pr.settings);
        $('#massScavengeFinal').remove();
        function done(res) {
            batching = false;
            if (batchState !== st) return;
            res.name = name; st.done.push(res); st.i++;
            if (res.failed) st.failed.push(name);
            if (st.i >= st.todo.length) return finishAll();
            stepBox();
        }
        (function (fn) { installEngine(); fn(); })(function () {
            if (!installHooks()) return done({ failed: true });
            try { readyToSend(); } catch (e) { return done({ failed: true }); }
            waitFinal(function (ok) {
                if (!ok) return done({ failed: true });
                captureVillages();
                var sq = JSON.parse(JSON.stringify(typeof squads !== 'undefined' && squads ? squads : {})), reqs = [];
                Object.keys(sq).forEach(function (g) {
                    (sq[g] || []).forEach(function (r) {
                        var n = squadSize(r);
                        if (!(r.village_id in st.seen)) st.empty[r.village_id] = 1;
                        if (n === 0) return;
                        if (n < MIN_UNITS) { st.small++; return; }
                        if (st.seen[r.village_id] && st.seen[r.village_id] !== name) { st.dup++; return; }
                        st.seen[r.village_id] = name;
                        r.use_premium = false;
                        reqs.push(r);
                    });
                });
                /* in Pakete zu je 50 Dörfern aufteilen */
                var chunks = [], cur = [], vils = {}, allV = {};
                reqs.forEach(function (r) {
                    if (!vils[r.village_id] && Object.keys(vils).length >= 50) { chunks.push(cur); cur = []; vils = {}; }
                    vils[r.village_id] = 1; allV[r.village_id] = 1; cur.push(r);
                });
                if (cur.length) chunks.push(cur);
                chunks.forEach(function (c, k) {
                    st.groups.push({ label: name + (chunks.length > 1 ? ' (Teil ' + (k + 1) + ')' : ''), reqs: c, profile: name });
                });
                done({ villages: Object.keys(allV).length, squads: reqs.length });
            });
        });
    }
    function finishAll() {
        var st = batchState; if (!st || batching) return;
        batchState = null; batchGroup = null;
        restoreGroup();
        var a = loadProfiles();
        applySettings(a.list[a.active].settings);
        $('#massScavengeFinal').remove();
        startOriginal();
        var ok = st.done.filter(function (x) { return !x.failed; }).length, open = st.todo.length - st.i;
        var note = '<b>Alle Profile:</b> ' + ok + ' berechnet' +
            (open ? ' · ' + open + ' nicht berechnet: ' + esc(st.todo.slice(st.i).join(', ')) : '') +
            (st.dup ? ' · ' + st.dup + ' Züge übersprungen (Dorf schon in früherem Profil)' : '') +
            (st.sameGroup.length ? '<br>Übersprungen, gleiche Dorfgruppe: ' + esc(st.sameGroup.join(', ')) : '') +
            (st.failed.length ? ' · <span style="color:#a00">fehlgeschlagen: ' + esc(st.failed.join(', ')) + '</span>' : '') +
            (st.small ? '<br>' + smallNote(st.small) : '');
        Object.keys(st.seen).forEach(function (v) { delete st.empty[v]; });
        try { buildPreview(st.groups, st.empty, note); } catch (e) { box('<b>Vorschau-Fehler:</b> ' + esc(e.message)); }
    }

    /* ================= Übersicht & Statistik =================
       Beide laden die Massen-Raubzug-Seiten (nacheinander, mind. 200 ms Abstand) und zeigen nur an.
       Es wird nichts verändert oder gesendet. */
    function extractVillages(html) {
        var i = html.indexOf('[{"village_id"');
        if (i < 0) return [];
        var depth = 0, inStr = false, esc2 = false;
        for (var j = i; j < html.length; j++) {
            var c = html[j];
            if (inStr) { if (esc2) esc2 = false; else if (c === '\\') esc2 = true; else if (c === '"') inStr = false; continue; }
            if (c === '"') inStr = true;
            else if (c === '[' || c === '{') depth++;
            else if (c === ']' || c === '}') { depth--; if (depth === 0) { try { return JSON.parse(html.slice(i, j + 1)); } catch (e) { return []; } } }
        }
        return [];
    }
    function pageCount(html) {
        var max = 0, re = /mode=scavenge_mass[^"']*?[?&]page=(\d+)/g, m;
        while ((m = re.exec(html))) max = Math.max(max, +m[1]);
        return max + 1;
    }
    /* Stufen-Parameter (Beutefaktor, Dauer-Formel) direkt aus der Seite lesen – vor dem ersten Berechnen fehlen sie sonst */
    var massParams = {};
    /* Stufen-Parameter suchen: jedes Objekt, das "duration_exponent" enthält – egal wie tief verschachtelt
       (das umgebende Objekt wird per Klammerzählung herausgeschnitten). Auch als escapter JSON-Text. */
    function objAround(txt, at) {
        var depth = 0, start = -1;
        for (var i = at; i >= 0; i--) {
            var ch = txt[i];
            if (ch === '}') depth++;
            else if (ch === '{') { if (depth === 0) { start = i; break; } depth--; }
        }
        if (start < 0) return null;
        var d = 0, inStr = false, bs = false;
        for (var j = start; j < txt.length && j < start + 20000; j++) {
            var c = txt[j];
            if (inStr) { if (bs) bs = false; else if (c === '\\') bs = true; else if (c === '"') inStr = false; continue; }
            if (c === '"') inStr = true;
            else if (c === '{') d++;
            else if (c === '}') { d--; if (d === 0) { try { return JSON.parse(txt.slice(start, j + 1)); } catch (e) { return null; } } }
        }
        return null;
    }
    function extractParams(html) {
        var found = [], seen = {};
        [String(html), String(html).replace(/\\"/g, '"').replace(/\\\\/g, '\\')].forEach(function (txt, pass) {
            if (found.length >= 4) return;
            var re = /"duration_exponent"/g, m;
            while ((m = re.exec(txt)) && found.length < 8) {
                var o = objAround(txt, m.index);
                if (!o || o.duration_exponent == null) continue;
                var key = (o.id || o.option_id || '') + '|' + o.loot_factor + '|' + o.duration_factor;
                if (seen[key]) continue;
                seen[key] = 1; found.push(o);
            }
        });
        var n = 0;
        found.forEach(function (o) {
            var k = +(o.id || o.option_id || 0);
            if (!(k >= 1 && k <= 4)) k = ++n; else n = Math.max(n, k);
            if (k >= 1 && k <= 4 && !massParams[k]) massParams[k] = o;
        });
        /* nur ein gemeinsamer Satz gefunden? für alle Stufen nutzen, Beutefaktor je Stufe ergänzen */
        if (massParams[1]) [2, 3, 4].forEach(function (k) {
            if (!massParams[k]) massParams[k] = Object.assign({}, massParams[1], { loot_factor: LOOT_FACTOR[k], id: k });
        });
    }
    function loadMassData(title, render) {
        box('Lade Raubzüge …', title);
        var base = 'game.php?screen=place&mode=scavenge_mass', all = [], pages = 1, p = 0, last = 0;
        if (game_data.player && game_data.player.sitter > 0) base = 'game.php?t=' + game_data.player.id + '&screen=place&mode=scavenge_mass';
        /* Übersicht/Statistik zeigen immer alle Dörfer (Gruppe "alle"), unabhängig von der Profil-Gruppe */
        base += '&group=' + encodeURIComponent(lsGet('msDefaultGroup') || '0');
        window.__msLastGroup = lsGet('msDefaultGroup') || '0';
        (function next() {
            if (p >= pages) {
                try { if (all.length) retSaveSnapshot(all); } catch (e) {}
                if (onlyCurrent()) all = all.filter(function (v) { return String(v.village_id) === String(game_data.village && game_data.village.id); });
                restoreGroup();
                if (!all.length) return box('Keine Dörfer gefunden.', title);
                return render(all);
            }
            var wait = Math.max(0, last + 210 - Date.now());
            setTimeout(function () {
                last = Date.now();
                $.get(base + '&page=' + p).done(function (html) {
                    if (p === 0) { pages = Math.min(pageCount(html), 50); extractParams(html); }
                    all = all.concat(extractVillages(html));
                    p++; next();
                }).fail(function () { box('<b>Daten konnten nicht geladen werden.</b>', title); });
            }, wait);
        })();
    }
    function isSmall() { return window.innerWidth <= 760; }
    function fmtDate(ms, short) {
        var d = new Date(ms), p2 = function (n) { return ('0' + n).slice(-2); };
        return short ? p2(d.getDate()) + '.' + p2(d.getMonth() + 1) + '. ' + p2(d.getHours()) + ':' + p2(d.getMinutes())
                     : p2(d.getDate()) + '.' + p2(d.getMonth() + 1) + '.' + d.getFullYear() + ' ' + p2(d.getHours()) + ':' + p2(d.getMinutes()) + ':' + p2(d.getSeconds());
    }
    function vName(v, short) {
        var n = String(v.village_name || v.village_id);
        return short ? n.replace(/\s*K\d+\s*$/, '') : n;
    }
    function vLink(v, short) {
        return '<a href="' + game_data.link_base_pure + 'info_village&id=' + v.village_id + '" target="_blank"><b>' + esc(vName(v, short)) + '</b></a>';
    }
    function lastReturn(v) {
        var t = 0;
        [1, 2, 3, 4].forEach(function (k) { var o = v.options && v.options[k]; if (o && !o.is_locked && o.scavenging_squad) t = Math.max(t, +(o.scavenging_squad.return_time || 0)); });
        return t;
    }
    var RED = 'background:#d32f2f;color:#fff;font-weight:bold', GREEN = 'background:#2e7d32;color:#fff;font-weight:bold';
    function markFirstLast(sel) {
        var cells = $(sel), ts = cells.map(function () { return +this.getAttribute('data-last'); }).get().filter(function (t) { return t > 0; });
        if (ts.length < 2) return;
        var mn = Math.min.apply(null, ts), mx = Math.max.apply(null, ts);
        cells.each(function () {
            var t = +this.getAttribute('data-last');
            var pad = this.tagName === 'TD' ? '' : ';padding:1px 6px;border-radius:3px;white-space:nowrap';
            if (t === mn) this.setAttribute('style', GREEN + pad); else if (t === mx) this.setAttribute('style', RED + pad);
        });
    }
    function injectOvStyle() {
        if (document.getElementById('msOvStyle')) return;
        var st = document.createElement('style');
        st.id = 'msOvStyle';
        st.textContent =
            '#msPreviewBox td.ms-last{white-space:nowrap}' +
            '#msPreviewBox,#msNewUI{-webkit-text-size-adjust:100%;text-size-adjust:100%}' +
            '#msPreviewBox .ms-vc{background:#fff5da;border:1px solid #dcc79a;border-radius:4px;padding:6px 8px;margin-bottom:6px}' +
            '#msPreviewBox .ms-vc-h{display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:5px}' +
            '#msPreviewBox .ms-vc-h a b{max-width:none}' +
            '#msPreviewBox .ms-badge{padding:1px 6px;border-radius:3px;white-space:nowrap;font-size:12px;background:#ecd9a8}' +
            '#msPreviewBox .ms-vc-g{display:grid;grid-template-columns:repeat(4,1fr);gap:4px}' +
            '#msPreviewBox .ms-vc-g div{background:#fbf0d0;border:1px solid #eadbb3;border-radius:3px;text-align:center;padding:2px 0;font-size:12px;white-space:nowrap}' +
            '#msPreviewBox .ms-vc-g .ms-st{width:15px;height:15px;line-height:15px;font-size:10px;margin-right:2px}' +
            '#msPreviewBox .ms-vc-s{display:flex;justify-content:space-between;font-size:12px;gap:6px}' +
            '@media (max-width:760px){' +
            '#msPreviewBox table.ms-tab{font-size:11px}' +
            '#msPreviewBox table.ms-tab th,#msPreviewBox table.ms-tab td{padding:3px 4px}' +
            '#msPreviewBox .ms-sn{display:none}' +
            '#msPreviewBox .ms-tile{padding:4px 8px}#msPreviewBox .ms-tile b{font-size:13px}' +
            '#msPreviewBox td a b{display:inline-block;max-width:92px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;vertical-align:bottom}' +
            '}';
        document.head.appendChild(st);
    }

    /* ---------- Übersicht: schlicht ---------- */
    var ovTimer = null;
    function showOverview() { loadMassData('Raubzug-Übersicht', renderOverview); }
    function renderOverview(list) {
        injectOvStyle();
        var sm = isSmall(), free = 0, running = 0;
        if (sm) { var cards = ''; }
        function vLoot(v) {
            var t = { wood: 0, stone: 0, iron: 0, est: false };
            [1, 2, 3, 4].forEach(function (k) {
                var o = v.options && v.options[k];
                if (!o || o.is_locked || !o.scavenging_squad) return;
                var l = squadLoot(o.scavenging_squad, k, v.unit_carry_factor);
                if (l) { t.wood += l.wood; t.stone += l.stone; t.iron += l.iron; if (l.est) t.est = true; }
            });
            return t;
        }
        var anyEst = false;
        var rows = list.map(function (v, idx) {
            var lr = lastReturn(v), lt = vLoot(v);
            if (lt.est) anyEst = true;
            var lootTxt = (lt.wood + lt.stone + lt.iron) ? img('holz.png', 'Holz') + ' ' + fmt(lt.wood) + ' ' + img('lehm.png', 'Lehm') + ' ' + fmt(lt.stone) + ' ' + img('eisen.png', 'Eisen') + ' ' + fmt(lt.iron) : '';
            if (sm) {
                cards += '<div class="ms-vc"><div class="ms-vc-h">' + vLink(v, true) +
                    '<span class="ms-badge ms-last" data-last="' + lr + '">' + (lr ? '⏎ ' + fmtDate(lr * 1000, true) : '–') + '</span></div><div class="ms-vc-g">' +
                    [1, 2, 3, 4].map(function (k) {
                        var o = v.options && v.options[k], st = '<span class="ms-st">' + k + '</span>';
                        if (!o || o.is_locked) return '<div style="color:#8a7550">' + st + '🔒</div>';
                        var sq = o.scavenging_squad;
                        if (!sq) { free++; return '<div style="color:#2e7d32;font-weight:bold">' + st + 'frei</div>'; }
                        running++;
                        var rt = +(sq.return_time || 0);
                        return '<div>' + st + (rt ? '<span class="ms-cd" data-rt="' + rt + '"></span>' : 'läuft') + '</div>';
                    }).join('') + '</div>' + (lootTxt ? '<div style="margin-top:4px;font-size:12px">Beute: ' + lootTxt + '</div>' : '') + '</div>';
                return '';
            }
            var cells = [1, 2, 3, 4].map(function (k) {
                var o = v.options && v.options[k];
                if (!o || o.is_locked) return '<td class="r" style="color:#8a7550">🔒</td>';
                var sq = o.scavenging_squad;
                if (!sq) { free++; return '<td class="r" style="color:#2e7d32;font-weight:bold">frei</td>'; }
                running++;
                var rt = +(sq.return_time || 0);
                return rt ? '<td class="r ms-cd" data-rt="' + rt + '" title="zurück ' + fmtDate(rt * 1000) + '"></td>' : '<td class="r">läuft</td>';
            }).join('');
            return '<tr class="v' + (idx & 1) + '"><td>' + vLink(v, sm) + '</td>' +
                '<td class="r ms-last" data-last="' + lr + '">' + (lr ? fmtDate(lr * 1000, sm) : '–') + '</td>' + cells +
                '<td class="r">' + (lt.wood ? fmt(lt.wood) : '–') + '</td><td class="r">' + (lt.stone ? fmt(lt.stone) : '–') + '</td><td class="r">' + (lt.iron ? fmt(lt.iron) : '–') + '</td></tr>';
        }).join('');
        var html =
            (sm ? cards :
            '<table class="ms-tab"><tr><th>Dorf</th><th class="r">Letzte Rückkehr</th>' +
            [1, 2, 3, 4].map(function (k) { return '<th class="r"><span class="ms-st">' + k + '</span><span class="ms-sn"> ' + STAGE_NAMES[k] + '</span></th>'; }).join('') +
            '<th class="r">' + img('holz.png', 'Holz') + '</th><th class="r">' + img('lehm.png', 'Lehm') + '</th><th class="r">' + img('eisen.png', 'Eisen') + '</th>' +
            '</tr>' + rows + '</table>');
        box(html, 'Raubzug-Übersicht', '<small>' + (sm ? '⏎ = letzte Rückkehr · ' : 'Restzeit läuft live mit · ') + (anyEst ? 'Beute geschätzt · ' : '') + '🔒 nicht freigeschaltet · <span style="' + GREEN + ';padding:0 4px">zuerst</span> <span style="' + RED + ';padding:0 4px">zuletzt</span></small>');
        markFirstLast('#msPreviewBox .ms-last');
        function tick() {
            var cds = document.querySelectorAll('#msPreviewBox .ms-cd');
            if (!cds.length) { clearInterval(ovTimer); ovTimer = null; return; }
            var now = nowMs() / 1000;
            for (var i = 0; i < cds.length; i++) {
                var left = +cds[i].getAttribute('data-rt') - now;
                if (left <= 0) { cds[i].textContent = 'zurück'; cds[i].style.color = '#2e7d32'; cds[i].style.fontWeight = 'bold'; }
                else { var h = Math.floor(left / 3600), m = Math.floor((left - h * 3600) / 60), sec = Math.floor(left - h * 3600 - m * 60);
                       cds[i].textContent = h + ':' + ('0' + m).slice(-2) + ':' + ('0' + sec).slice(-2); }
            }
        }
        if (ovTimer) clearInterval(ovTimer);
        tick(); ovTimer = setInterval(tick, 1000);
    }

    /* ---------- Statistik: Rückkehr & Beute ---------- */
    function showStats() { loadMassData('Raubzug-Statistik', renderStats); }
    function squadLoot(sq, k, cf) {
        var lr = sq.loot_res || sq.loot;
        if (lr && typeof lr === 'object') return { wood: +lr.wood || 0, stone: +lr.stone || 0, iron: +lr.iron || 0, est: false };
        var cap = +sq.carry_max && +sq.carry_max < 1e9 ? +sq.carry_max : 0;
        if (!cap && sq.unit_counts) Object.keys(sq.unit_counts).forEach(function (u) { cap += (+sq.unit_counts[u] || 0) * (CARRY[u] || 0); });
        if (!cap) return null;
        var t = cap * (cf || 1) * optParams(k).lf / 3;
        return { wood: t, stone: t, iron: t, est: true };
    }
    function squadDur(L, k, sq) {
        var st = sq && +(sq.created_at || sq.start_time || 0), rt = sq && +(sq.return_time || 0);
        if (st && rt > st) return rt - st;
        var pr = optParams(k);
        if (pr.exp == null || pr.fac == null || !L) return 0;
        return (Math.pow(Math.pow(L, 2) * 100, pr.exp) + (pr.init || 0)) * pr.fac;
    }
    function unitSum(obj) { var n = 0; Object.keys(obj || {}).forEach(function (u) { if (u !== 'militia') n += +obj[u] || 0; }); return n; }
    function renderStats(list) {
        injectOvStyle();
        var sm = isSmall(), now = nowMs() / 1000;
        var T = { wood: 0, stone: 0, iron: 0, rate: 0, running: 0, unlocked: 0, out: 0, home: 0, outKnown: true, est: false },
            stageTot = [0, 0, 0, 0, 0], first = null, lastV = null, next = null, idle = [];
        var data = list.map(function (v) {
            var d = { v: v, lr: lastReturn(v), n: 0, unl: 0, wood: 0, stone: 0, iron: 0, rate: 0, out: 0, home: unitSum(v.unit_counts_home), free: 0 };
            [1, 2, 3, 4].forEach(function (k) {
                var o = v.options && v.options[k];
                if (!o || o.is_locked) return;
                d.unl++;
                var sq = o.scavenging_squad;
                if (!sq) { d.free++; return; }
                d.n++;
                var rt = +(sq.return_time || 0);
                if (rt && (!next || rt < next.t)) next = { t: rt, v: v, k: k };
                var uc = sq.unit_counts || (sq.candidate_squad && sq.candidate_squad.unit_counts);
                if (uc) d.out += unitSum(uc); else T.outKnown = false;
                var l = squadLoot(sq, k, v.unit_carry_factor);
                if (!l) return;
                if (l.est) T.est = true;
                var L = l.wood + l.stone + l.iron, dur = squadDur(L, k, sq);
                d.wood += l.wood; d.stone += l.stone; d.iron += l.iron;
                if (dur > 0) d.rate += L / dur * 3600;
                stageTot[k] += L;
            });
            d.sum = d.wood + d.stone + d.iron;
            d.util = d.unl ? d.n / d.unl : 0;
            d.perUnit = d.out ? d.rate / d.out : 0;
            d.idle = d.free > 0 && d.home >= MIN_UNITS;
            if (d.idle) idle.push(d);
            T.wood += d.wood; T.stone += d.stone; T.iron += d.iron; T.rate += d.rate;
            T.running += d.n; T.unlocked += d.unl; T.out += d.out; T.home += d.home;
            if (d.lr) {
                if (!first || d.lr < first.t) first = { t: d.lr, v: v };
                if (!lastV || d.lr > lastV.t) lastV = { t: d.lr, v: v };
            }
            return d;
        });
        data.sort(function (a, b) { return b.rate - a.rate; }); /* Rangliste nach Beute pro Stunde */
        var pct = function (x) { return Math.round(x * 100) + ' ' + '%'; };
        var ca = T.est ? ' (ca.)' : '';
        var rows = data.map(function (d, idx) {
            if (sm) {
                var uc2 = d.util >= 1 ? '#2e7d32' : d.util >= 0.5 ? '#9a6b00' : '#d32f2f';
                return '<div class="ms-vc"' + (d.idle ? ' style="border:2px solid #e6a100"' : '') + '><div class="ms-vc-h"><span>' + (idx + 1) + '. ' + vLink(d.v, true) + (d.idle ? ' ⚠️' : '') + '</span>' +
                    '<span class="ms-badge ms-last" data-last="' + d.lr + '">' + (d.lr ? '⏎ ' + fmtDate(d.lr * 1000, true) : '–') + '</span></div>' +
                    '<div class="ms-vc-s"><span>Auslastung <b style="color:' + uc2 + '">' + pct(d.util) + '</b></span><span>Beute/h <b>' + (d.rate ? fmt(d.rate) : '–') + '</b></span><span>Zu Hause <b>' + fmt(d.home) + '</b></span></div></div>';
            }
            var utilCol = d.util >= 1 ? '#2e7d32' : d.util >= 0.5 ? '#9a6b00' : '#d32f2f';
            return '<tr class="v' + (idx & 1) + '"' + (d.idle ? ' style="outline:2px solid #e6a100;outline-offset:-2px"' : '') + '>' +
                '<td class="r">' + (idx + 1) + '</td>' +
                '<td>' + vLink(d.v, sm) + (d.idle ? ' <span title="Freie Stufe und Truppen zu Hause">⚠️</span>' : '') + '</td>' +
                (sm ? '' : '<td class="r">' + d.n + '/' + d.unl + '</td>') +
                '<td class="r" style="color:' + utilCol + ';font-weight:bold">' + pct(d.util) + '</td>' +
                '<td class="r ms-last" data-last="' + d.lr + '">' + (d.lr ? fmtDate(d.lr * 1000, sm) : '–') + '</td>' +
                (sm ? '' : '<td class="r">' + fmt(d.sum) + '</td>') +
                '<td class="r"><b>' + (d.rate ? fmt(d.rate) : '–') + '</b></td>' +
                (sm ? '' : '<td class="r">' + (d.perUnit ? d.perUnit.toFixed(1).replace('.', ',') : '–') + '</td>' +
                           '<td class="r">' + fmt(d.home) + '</td>') +
                '</tr>';
        }).join('');
        var totAll = T.wood + T.stone + T.iron;
        var outPct = T.outKnown && (T.out + T.home) ? pct(T.out / (T.out + T.home)) : '–';
        var tile = function (label, val, sub, style) {
            return '<div class="ms-tile"' + (style ? ' style="' + style + '"' : '') + '><small>' + label + '</small><b>' + val + '</b>' + (sub ? '<br>' + sub : '') + '</div>';
        };
        var html =
            '<div class="ms-tiles">' +
            tile('Beute pro Stunde' + ca, fmt(T.rate), 'Hochrechnung 24 h: ' + fmt(T.rate * 24)) +
            tile('Beute unterwegs' + ca, fmt(totAll), img('holz.png', 'Holz') + ' ' + fmt(T.wood) + ' ' + img('lehm.png', 'Lehm') + ' ' + fmt(T.stone) + ' ' + img('eisen.png', 'Eisen') + ' ' + fmt(T.iron)) +
            tile('Auslastung Stufen', T.unlocked ? pct(T.running / T.unlocked) : '–', T.running + ' von ' + T.unlocked + ' belegt') +
            tile('Truppen unterwegs', outPct, T.outKnown ? fmt(T.out) + ' unterwegs · ' + fmt(T.home) + ' zu Hause' : fmt(T.home) + ' zu Hause') +
            tile('Leerlauf', idle.length ? idle.length + (idle.length === 1 ? ' Dorf' : ' Dörfer') : 'keiner', idle.length ? 'freie Stufe + Truppen zu Hause' : 'alles ausgelastet',
                 idle.length ? 'border-color:#e6a100;background:#fff3cd' : 'border-color:#2e7d32') +
            (next ? tile('Nächste freie Stufe', fmtDate(next.t * 1000, true), esc(vName(next.v, true)) + ' · Stufe ' + next.k) : '') +
            (first ? tile('Erste Rückkehr', '<span style="color:#2e7d32">' + fmtDate(first.t * 1000, sm) + '</span>', esc(vName(first.v, sm)), 'border-color:#2e7d32') : '') +
            (lastV ? tile('Letzte Rückkehr', '<span style="color:#d32f2f">' + fmtDate(lastV.t * 1000, sm) + '</span>', esc(vName(lastV.v, sm)), 'border-color:#d32f2f') : '') +
            tile('Beute je Stufe' + ca, '', [1, 2, 3, 4].map(function (k) { return '<span class="ms-u"><span class="ms-st">' + k + '</span> ' + fmt(stageTot[k]) + '</span>'; }).join('')) +
            '</div>' +
            (sm ? rows : '<table class="ms-tab"><tr><th class="r">#</th><th>Dorf</th>' + (sm ? '' : '<th class="r">Züge</th>') +
            '<th class="r">Auslastung</th><th class="r">Letzte Rückkehr</th>' + (sm ? '' : '<th class="r">Beute' + ca + '</th>') +
            '<th class="r">Beute/h</th>' + (sm ? '' : '<th class="r" title="Beute pro Stunde je Einheit unterwegs">pro Einheit/h</th><th class="r">Truppen zu Hause</th>') +
            '</tr>' + rows + '</table>');
        box(html, 'Raubzug-Statistik',
            '<small>Sortiert nach Beute/h · ⚠️ = freie Stufe und Truppen zu Hause · ' +
            '<span style="' + GREEN + ';padding:0 4px">zuerst zurück</span> <span style="' + RED + ';padding:0 4px">zuletzt zurück</span>' +
            (T.est ? ' · Beute geschätzt aus Tragkapazität' : '') + '</small>');
        markFirstLast('#msPreviewBox .ms-last');
    }

    function addPreviewButton() {
        var fin = $('#massScavengeFinal');
        if (!fin.length || fin.attr('data-ms')) return;
        /* Das Launch-Fenster des Originals wird nicht mehr gebraucht - die Vorschau ersetzt es */
        fin.attr('data-ms', '1').css('display', 'none');
        if (!batching) { setTimeout(showPreview, 0); restoreGroup(); }
    }

    /* ================= Neues Einstellungsfenster =================
       Das Original bleibt unsichtbar im Hintergrund. Alle Eingaben werden in dessen
       Felder geschrieben, gerechnet wird weiter mit readyToSend() des Originals. */
    var STAGE_NAMES = ['', 'Faule Sammler', 'Bescheidene', 'Kluge Sammler', 'Großartige'];
    function origOk() {
        return $('#imgRow').length && $('#category1').length && $('#timeSelectorHours').length &&
               $('.runTime_off').length && $('.runTime_def').length && $('#settingPriorityBalanced').length &&
               typeof window.readyToSend === 'function';
    }
    function fire(el, ev) { if (el) el.dispatchEvent(new Event(ev || 'input', { bubbles: true })); }
    function origUnits() { return $('#imgRow :checkbox').map(function () { return this.name; }).get(); }
    function unitCol(u) { var cb = $('#imgRow :checkbox[name="' + u + '"]'); var c = cb.closest('#imgRow > *'); return c.length ? c : cb.parent(); }

    function injectUiStyle() {
        if (document.getElementById('msUiStyle')) return;
        var st = document.createElement('style');
        st.id = 'msUiStyle';
        st.textContent =
            '#msNewUI{position:fixed;top:30px;left:0;right:0;margin:auto;width:820px;max-width:96vw;max-height:calc(100vh - 40px);overflow:auto;z-index:12000;' +
            'background:#f4e4bc;color:#000;border:2px solid #804000;border-radius:4px;box-shadow:0 6px 24px rgba(0,0,0,.45);font:12px Verdana,Arial,sans-serif}' +
            '#msNewUI .ms-h{background:linear-gradient(#c1a264,#a4884d);padding:7px 10px;font-weight:bold;font-size:14px;border-bottom:1px solid #804000;display:flex;align-items:center;gap:8px;cursor:move;position:sticky;top:0;z-index:2}' +
            '#msNewUI .ms-h .sp{flex:1}#msNewUI .ms-h small{font-weight:normal;font-size:11px;color:#5a3c10}' +
            '#msNewUI .ms-night{display:inline-flex;align-items:center;gap:4px;font-weight:bold;font-size:12px;padding:2px 6px;border-radius:4px;background:rgba(255,255,255,.25);cursor:pointer}' +
            '#msNewUI .ms-night.on{background:#1f2a52;color:#fff}#msNewUI .ms-night input[type=time]{width:78px;font-size:12px}' +
            '#msNewUI .ms-nightnote{font-size:11px;color:#1f2a52;font-weight:bold}' +
            '#msNewUI .ms-barslot{padding:8px 10px;background:#ecd9a8;border-bottom:1px solid #c1a264;line-height:26px}' +
            '#msNewUI #msProfileBar{display:flex;flex-wrap:wrap;align-items:center;gap:6px 16px}' +
            '#msProfileBar .ms-pg{display:inline-flex;align-items:center;gap:4px;white-space:nowrap}' +
            '#msProfileBar .ms-pg label{display:inline-flex;align-items:center;gap:3px;white-space:nowrap;margin:0}' +
            '#msProfileBar .ms-opts{gap:12px}' +
            '#msNewUI .ms-grid{display:grid;grid-template-columns:1.15fr 1fr;gap:10px;padding:10px}' +
            '#msNewUI .ms-col{display:flex;flex-direction:column;gap:10px}' +
            '#msNewUI .ms-card{background:#fff5da;border:1px solid #c1a264;border-radius:3px}' +
            '#msNewUI .ms-card h4{margin:0;padding:5px 8px;background:#e3cf9b;border-bottom:1px solid #c1a264;font-size:11px;text-transform:uppercase;letter-spacing:.5px;color:#5a3c10;display:flex;justify-content:space-between}' +
            '#msNewUI .ms-card h4 small{text-transform:none;letter-spacing:0;font-weight:normal;color:#7a5a2a}' +
            '#msNewUI .ms-in{padding:8px}' +
            '#msNewUI table.ms-u{border-collapse:collapse;width:100%;font-size:12px}' +
            '#msNewUI table.ms-u th{font-size:10px;color:#6b4a1a;text-align:left;padding:4px 6px;border-bottom:1px solid #dcc79a}' +
            '#msNewUI table.ms-u td{padding:4px 6px;border-bottom:1px solid #eadbb3}' +
            '#msNewUI table.ms-u tr:nth-child(even) td{background:#fbf0d0}' +
            '#msNewUI table.ms-u tr.off td{opacity:.45}#msNewUI table.ms-u tr.drag td{background:#f7e2b0}' +
            '#msNewUI .ms-grip{color:#a4884d;cursor:grab;font-size:14px;user-select:none}' +
            '#msNewUI input.ms-num{width:58px;text-align:right}' +
            '#msNewUI .ms-stages{display:grid;grid-template-columns:1fr 1fr;gap:6px}' +
            '#msNewUI .ms-stage{display:flex;align-items:center;gap:6px;border:1px solid #c1a264;border-radius:3px;padding:5px 7px;background:#fbf0d0;cursor:pointer}' +
            '#msNewUI .ms-stage.on{background:#e8f0d0;border-color:#6f8f3a}' +
            '#msNewUI .ms-st{display:inline-block;width:18px;height:18px;line-height:18px;text-align:center;border-radius:50%;background:#804000;color:#fff;font-weight:bold;font-size:11px}' +
            '#msNewUI .ms-seg{display:inline-flex;border:1px solid #a4884d;border-radius:3px;overflow:hidden;margin-bottom:8px}' +
            '#msNewUI .ms-seg{flex-wrap:wrap}#msNewUI .ms-seg span{padding:3px 10px;background:#fbf0d0;cursor:pointer}#msNewUI .ms-seg span.a{background:#804000;color:#fff}' +
            '#msNewUI .ms-rt{display:grid;grid-template-columns:auto 1fr auto;gap:6px 8px;align-items:center}' +
            '#msNewUI .ms-hint{font-size:10px;color:#7a5a2a}' +
            '#msNewUI .ms-radio{display:flex;gap:6px}' +
            '#msNewUI .ms-radio label{flex:1;border:1px solid #c1a264;border-radius:3px;padding:6px;background:#fbf0d0;cursor:pointer}' +
            '#msNewUI .ms-radio label.a{border-color:#804000;background:#f7e2b0;box-shadow:inset 0 0 0 1px #804000}' +
            '#msNewUI .ms-f{display:flex;gap:6px;align-items:center;padding:8px 10px;border-top:1px solid #c1a264;background:#ecd9a8;position:sticky;bottom:0}' +
            '#msNewUI .ms-f .sp{flex:1}' +
            '#msNewUI table.ms-u th{background:#e3cf9b!important;color:#5a3c10!important;background-image:none!important}' +
            '#msNewUI .ms-mv{display:none;white-space:nowrap}#msNewUI .ms-mv button{padding:2px 6px;margin:0 1px;font-size:11px}' +
            /* Handy / schmale Bildschirme */
            '@media (max-width:760px){' +
            '#msNewUI{top:0;width:100vw;max-width:100vw;border-radius:0;border-left:0;border-right:0;font-size:13px}' +
            '#msNewUI .ms-h{flex-wrap:wrap;font-size:13px;padding:6px 8px}#msNewUI .ms-h small{display:none}' +
            '#msNewUI .ms-barslot{padding:6px 8px}' +
            '#msNewUI .ms-grid{grid-template-columns:1fr;padding:8px;gap:8px}' +
            '#msNewUI table.ms-u td,#msNewUI table.ms-u th{padding:4px 3px}' +
            '#msNewUI input.ms-num{width:52px}' +
            '#msNewUI .ms-grip{display:none}#msNewUI .ms-mv{display:inline}#msNewUI .ms-card h4 small{display:none}' +
            '#msNewUI .ms-rt{grid-template-columns:auto 1fr}#msNewUI .ms-rt .ms-hint{grid-column:1/-1}' +
            '#msNewUI .ms-f{flex-wrap:wrap}#msNewUI .ms-f .sp,#msNewUI .ms-f .ms-hint{display:none}' +
            '}';
        document.head.appendChild(st);
    }

    function hoursHint(h) {
        var n = parseFloat(String(h).replace(',', '.'));
        return n > 0 ? 'zurück ca. ' + fmtTime(nowMs() + n * 3600000) : '';
    }

    /* Höhe an den sichtbaren Bereich anpassen; auf dem Handy Platz für die untere App-Leiste lassen */
    function fitHeight(el) {
        function fit() {
            if (!document.body.contains(el)) return window.removeEventListener('resize', fit);
            var small = window.innerWidth <= 760, top = Math.max(0, el.getBoundingClientRect().top);
            el.style.maxHeight = Math.max(200, window.innerHeight - top - (small ? 100 : 10)) + 'px';
        }
        fit(); window.addEventListener('resize', fit);
    }
    function buildNewUi() {
        injectUiStyle();
        $('#msNewUI').remove();
        var max = loadMax(), units = origUnits();
        var rows = units.map(function (u) {
            var on = $('#imgRow :checkbox[name="' + u + '"]').is(':checked');
            return '<tr data-u="' + u + '" class="' + (on ? '' : 'off') + '" draggable="true">' +
                '<td><span class="ms-grip" title="Ziehen zum Sortieren">≡</span><span class="ms-mv"><button type="button" class="btn ms-up" title="nach oben">▲</button><button type="button" class="btn ms-dn" title="nach unten">▼</button></span></td>' +
                '<td>' + unitIcon(u) + ' ' + (UNIT_DE[u] || u) + '</td>' +
                '<td style="text-align:center"><input type="checkbox" class="ms-use"' + (on ? ' checked' : '') + '></td>' +
                '<td style="text-align:right"><input type="text" class="ms-num ms-keep" value="' + esc($('#' + u + 'Backup').val() || 0) + '"></td>' +
                '<td style="text-align:right"><input type="text" class="ms-num ms-max" placeholder="∞" title="' + MAX_TIP + '" value="' + (max[u] || '') + '"></td></tr>';
        }).join('');
        var stages = [1, 2, 3, 4].map(function (k) {
            var on = $('#category' + k).is(':checked');
            return '<label class="ms-stage' + (on ? ' on' : '') + '"><input type="checkbox" class="ms-cat" data-k="' + k + '"' + (on ? ' checked' : '') + '><span class="ms-st">' + k + '</span> ' + STAGE_NAMES[k] + '</label>';
        }).join('');
        var tm0 = lsGet('msTimeMode'), tMode = (tm0 === 'daily' || tm0 === 'slots') ? tm0 : ($('#timeSelectorDate').is(':checked') ? 'd' : 'h'), dly = loadDaily(), slt = loadSlots();
        var dateMode = tMode === 'd', ngt = loadNight();
        var bal = !$('#settingPriorityPriority').is(':checked');
        var p = loadProfiles();
        var html =
            '<div class="ms-h"><span>⚔ Mass Scavenge Extended</span><small>by Maltox</small><small>· Profil „' + esc(p.active) + '“</small><span class="sp"></span>' +
            '<label class="ms-night' + (ngt.on ? ' on' : '') + '" title="Solange der Haken gesetzt ist, kehren alle Raubzüge zu dieser Uhrzeit zurück – für jedes Profil und auch bei „Alle Profile berechnen“. Die anderen Zeiten bleiben gespeichert.">' +
            '<input type="checkbox" id="msNightOn"' + (ngt.on ? ' checked' : '') + '> 🌙 Nachtmodus <input type="time" id="msNightTime" value="' + esc(ngt.time) + '"></label>' +
            '<button type="button" class="btn" id="msReset" title="Einstellungen des Originals zurücksetzen">↺ Reset</button>' +
            '<button type="button" class="btn" id="msUiClose" title="Schließen">✕</button></div>' +
            '<div class="ms-barslot"></div>' +
            '<div class="ms-grid"><div class="ms-card"><h4>Einheiten <small>Reihenfolge per ≡ ziehen</small></h4>' +
            '<table class="ms-u"><tr><th></th><th>Einheit</th><th style="text-align:center">nutzen</th><th style="text-align:right">Reserve</th><th style="text-align:right">Max</th></tr>' + rows + '</table>' +
            '<div class="ms-in ms-hint">Reserve bleibt immer zu Hause · Max = höchstens so viele pro Dorf · leer = kein Limit</div>' +
            '<div class="ms-in" style="padding-top:0"><label title="Truppen, die gerade angreifen, unterstützen oder zurückkehren, zählen zur Reserve. Truppen auf Raubzug zählen nicht. Lädt dafür beim Berechnen einmal die Truppenübersicht."><input type="checkbox" id="msKeepAway"' + (keepAwayOn() ? ' checked' : '') + '> Reserve zählt auch Truppen unterwegs</label></div></div>' +
            '<div class="ms-col">' +
            '<div class="ms-card"><h4>Stufen</h4><div class="ms-in ms-stages">' + stages + '</div></div>' +
            '<div class="ms-card"><h4>Rückkehr</h4><div class="ms-in">' +
            '<div class="ms-seg"><span data-m="h" class="' + (tMode === 'h' ? 'a' : '') + '" title="Laufzeit in Stunden">Laufzeit</span><span data-m="d" class="' + (tMode === 'd' ? 'a' : '') + '" title="Datum + Uhrzeit">Datum</span><span data-m="daily" class="' + (tMode === 'daily' ? 'a' : '') + '" title="Immer zur nächsten Uhrzeit – ist sie vorbei, zählt der nächste Tag">Täglich um</span><span data-m="slots" class="' + (tMode === 'slots' ? 'a' : '') + '" title="Mehrere feste Zeiten – es wird immer bis zur nächsten gerechnet">Mehrere Zeiten</span></div>' +
            '<div class="ms-rt ms-rt-h"' + (tMode === 'h' ? '' : ' style="display:none"') + '>' +
            '<b>Stunden</b><input type="text" class="ms-h-off" style="width:70px" value="' + esc($('.runTime_off').val() || '') + '"><span class="ms-hint ms-hh-off"></span></div>' +
            '<div class="ms-rt ms-rt-t"' + (tMode === 'daily' ? '' : ' style="display:none"') + '>' +
            '<b>Uhrzeit</b><input type="time" class="ms-t-off" value="' + esc(dly.off) + '"><span class="ms-hint ms-th-off"></span></div>' +
            '<div class="ms-rt ms-rt-s"' + (tMode === 'slots' ? '' : ' style="display:none"') + '>' +
            '<b>Zeiten</b><input type="text" class="ms-s-times" style="width:100%;box-sizing:border-box" placeholder="z. B. 08:00, 12:00, 16:00, 20:00, 00:00" value="' + esc(slt.times) + '"><span></span>' +
            '<b>Mindestens</b><span><input type="number" class="ms-s-min" min="0" max="600" step="5" style="width:55px" value="' + esc(String(slt.min)) + '"> Min. Laufzeit</span><span></span>' +
            '<span></span><span class="ms-hint ms-sh" style="grid-column:2/4"></span></div>' +
            '<div class="ms-rt ms-rt-d"' + (tMode === 'd' ? '' : ' style="display:none"') + '>' +
            '<b>Rückkehr</b><span><input type="date" class="ms-d-offDay" value="' + esc($('#offDay').val() || '') + '"> <input type="time" class="ms-d-offTime" value="' + esc($('#offTime').val() || '') + '"></span><span></span></div>' +
            '<div class="ms-in ms-nightnote"' + (ngt.on ? '' : ' style="display:none"') + '>🌙 Nachtmodus aktiv – diese Zeiten ruhen, alle kehren zur Nacht-Uhrzeit zurück.</div>' +
            '</div></div>' +
            '<div class="ms-card"><h4>Verteilung</h4><div class="ms-in ms-radio">' +
            '<label class="' + (bal ? 'a' : '') + '"><input type="radio" name="msPrio" value="b"' + (bal ? ' checked' : '') + '> <b>Ausgewogen</b><br><span class="ms-hint">gleichmäßig über alle Stufen</span></label>' +
            '<label class="' + (bal ? '' : 'a') + '"><input type="radio" name="msPrio" value="p"' + (bal ? '' : ' checked') + '> <b>Höhere zuerst</b><br><span class="ms-hint">obere Stufen zuerst füllen</span></label>' +
            '</div><div class="ms-in ms-nightnote"' + (ngt.on ? '' : ' style="display:none"') + '>🌙 Nachtmodus aktiv – es wird immer „Höhere zuerst“ verteilt.</div></div></div></div>' +
            '<div class="ms-f"><button type="button" class="btn btn-confirm-yes" id="msCalc">▶ Berechnen</button>' +
            '<button type="button" class="btn" id="msRunAll" title="Alle Profile nacheinander berechnen, gemeinsame Vorschau">Alle Profile berechnen</button>' +
            '<button type="button" class="btn" id="msOverview" title="Laufende Raubzüge und Restzeiten aller Dörfer anzeigen">Übersicht</button>' +
            '<button type="button" class="btn" id="msStats" title="Rückkehrzeiten und Beute unterwegs">Statistik</button>' +
            '<span class="sp"></span><span class="ms-hint">Eigene Berechnung · Idee: Mass scavenging (Shinko to Kuma)</span></div>';
        var ui = $('<div id="msNewUI"></div>').html(html).appendTo('body');
        fitHeight(ui[0]);

        /* --- Einheiten --- */
        ui.find('.ms-use').on('change', function () {
            var u = $(this).closest('tr').attr('data-u');
            $('#imgRow :checkbox[name="' + u + '"]').prop('checked', this.checked);
            $(this).closest('tr').toggleClass('off', !this.checked);
        });
        ui.find('.ms-keep').on('input change', function () {
            var u = $(this).closest('tr').attr('data-u');
            $('#' + u + 'Backup').val(this.value);
        });
        ui.find('.ms-max').each(function () {
            var u = $(this).closest('tr').attr('data-u');
            bindMax(this, u);
            $(this).on('input change', function () { $('#' + u + 'Max').val(this.value); });
        });
        /* Reihenfolge per Drag & Drop -> Spalten im Original umsortieren (bestimmt sendOrder) */
        var dragRow = null;
        ui.find('tr[data-u]').on('dragstart', function (e) { dragRow = this; $(this).addClass('drag'); e.originalEvent.dataTransfer.effectAllowed = 'move'; try { e.originalEvent.dataTransfer.setData('text', 'x'); } catch (x) {} })
            .on('dragend', function () { $(this).removeClass('drag'); dragRow = null; })
            .on('dragover', function (e) {
                if (!dragRow || dragRow === this) return;
                e.preventDefault();
                var r = this.getBoundingClientRect(), after = e.originalEvent.clientY > r.top + r.height / 2;
                if (after) $(this).after(dragRow); else $(this).before(dragRow);
            })
            .on('drop', function (e) { e.preventDefault(); applyOrder(); });
        function applyOrder() {
            ui.find('tr[data-u]').each(function () { var c = unitCol($(this).attr('data-u')); c.parent().append(c); });
        }
        /* Handy: Pfeile statt Ziehen */
        ui.find('.ms-up').on('click', function () { var r = $(this).closest('tr'), p = r.prev('tr[data-u]'); if (p.length) { p.before(r); applyOrder(); } });
        ui.find('.ms-dn').on('click', function () { var r = $(this).closest('tr'), n = r.next('tr[data-u]'); if (n.length) { n.after(r); applyOrder(); } });
        /* --- Stufen --- */
        ui.find('#msKeepAway').on('change', function () { lsSet('msKeepAway', this.checked ? '1' : '0'); storeActive(); });
        ui.find('.ms-cat').on('change', function () {
            $('#category' + $(this).attr('data-k')).prop('checked', this.checked);
            $(this).closest('.ms-stage').toggleClass('on', this.checked);
        });
        /* --- Rückkehr --- */
        function hh() { ui.find('.ms-hh-off').text(hoursHint(ui.find('.ms-h-off').val())); }
        hh();
        function th() {
            var n = nextOccurrence(ui.find('.ms-t-off').val()); ui.find('.ms-th-off').text(n ? 'nächste: ' + fmtDate(n.getTime(), true) : '');
        }
        th();
        function sh() {
            var cfg = { times: ui.find('.ms-s-times').val(), min: ui.find('.ms-s-min').val() }, n = nextSlot(cfg), l = parseSlots(cfg.times);
            ui.find('.ms-sh').text(!l.length ? 'Keine gültige Zeit – Format z. B. 08:00, 12:00' : 'nächste Rückkehr: ' + fmtDate(n.getTime(), true) + ' · erkannt: ' + l.join(', '));
        }
        sh();
        ui.find('.ms-s-times, .ms-s-min').on('input change', function () {
            lsSet('msSlots', JSON.stringify({ times: ui.find('.ms-s-times').val(), min: parseInt(ui.find('.ms-s-min').val(), 10) || 0 })); storeActive(); sh();
        });
        ui.find('.ms-seg span').on('click', function () {
            var m = $(this).attr('data-m'), d = m !== 'h';
            ui.find('.ms-seg span').removeClass('a'); $(this).addClass('a');
            ui.find('.ms-rt-h').toggle(m === 'h'); ui.find('.ms-rt-d').toggle(m === 'd'); ui.find('.ms-rt-t').toggle(m === 'daily'); ui.find('.ms-rt-s').toggle(m === 'slots');
            lsSet('msTimeMode', (m === 'daily' || m === 'slots') ? m : ''); storeActive();
            var r = document.getElementById(d ? 'timeSelectorDate' : 'timeSelectorHours');
            if (r) { r.checked = true; fire(r); fire(r, 'change'); }
            th(); sh();
        });
        /* Eine Zeit für alle Dörfer: jede Eingabe gilt für Off- und Deff-Dörfer zugleich */
        ui.find('.ms-t-off').on('input change', function () {
            lsSet('msDaily', JSON.stringify({ off: this.value, def: this.value })); storeActive(); th();
        });
        ui.find('.ms-h-off').on('input', function () {
            var v = this.value; ['.runTime_off', '.runTime_def'].forEach(function (sel) { var o = $(sel)[0]; if (o) { o.value = v; fire(o); } }); hh();
        });
        [['offDay', 'defDay'], ['offTime', 'defTime']].forEach(function (ids) {
            ui.find('.ms-d-' + ids[0]).on('input change', function () {
                var v = this.value; ids.forEach(function (id) { var o = document.getElementById(id); if (o) { o.value = v; fire(o); } });
            });
        });
        /* Nachtmodus: Haken + Uhrzeit, für alle Profile */
        function nightUi() {
            var n = loadNight(), nx = nextOccurrence(n.time);
            ui.find('.ms-night').toggleClass('on', n.on).attr('title', n.on && nx ? 'Alle Raubzüge kehren zurück: ' + fmtDate(nx.getTime(), true) : ui.find('.ms-night').attr('title'));
            ui.find('.ms-nightnote').toggle(n.on);
            ui.find('.ms-rt, .ms-radio').css('opacity', n.on ? 0.45 : 1);
        }
        ui.find('#msNightOn, #msNightTime').on('input change', function () {
            saveNight({ on: ui.find('#msNightOn').is(':checked'), time: ui.find('#msNightTime').val() || '08:00' }); nightUi();
        });
        nightUi();
        /* --- Verteilung --- */
        ui.find('input[name=msPrio]').on('change', function () {
            var r = document.getElementById(this.value === 'b' ? 'settingPriorityBalanced' : 'settingPriorityPriority');
            if (r) { r.checked = true; fire(r, 'change'); }
            ui.find('.ms-radio label').removeClass('a'); $(this).closest('label').addClass('a');
        });
        /* --- Kopfzeile --- */
        ui.find('#msUiClose').on('click', function () { $('#msNewUI').remove(); $('#massScavengeSophie').remove(); });
        ui.find('#msReset').on('click', function () {
            if (typeof window.resetSettings === 'function') msDialog('Einstellungen des Originals zurücksetzen?', { ok: 'Zurücksetzen' }, function () { window.resetSettings(); });
        });
        /* Fenster verschiebbar */
        ui.find('.ms-h').on('mousedown', function (e) {
            if ($(e.target).is('button, input') || $(e.target).closest('.ms-night').length) return;
            var el = ui[0], r = el.getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - r.top;
            el.style.margin = '0'; el.style.right = 'auto';
            function mv(ev) { el.style.left = (ev.clientX - dx) + 'px'; el.style.top = Math.max(0, ev.clientY - dy) + 'px'; }
            function up() { $(document).off('mousemove', mv).off('mouseup', up); }
            $(document).on('mousemove', mv).on('mouseup', up);
            e.preventDefault();
        });
    }

    function addUi() {
        var so = $('#massScavengeSophie');
        addMaxInputs();
        if (batching) { $('[id=massScavengeSophie]').css('display', 'none'); return; }
        if (so.length && !so.attr('data-ms-ui') && origOk()) {
            so.attr('data-ms-ui', '1').css('display', 'none');
            buildNewUi();
            addProfileBar();
            return;
        }
        if (!$('#msNewUI').length) addProfileBar(); /* Fallback: Original sichtbar lassen, Leiste darin */
    }

    if (window.__msObserver) window.__msObserver.disconnect();
    {
        window.__msObserver = new MutationObserver(function () {
            if ($('#massScavengeSophie').length) addUi();
            addPreviewButton();
        });
        window.__msObserver.observe(document.body, { childList: true, subtree: true });
    }

    /* Direktstart aus der Schnellleiste: window.msMode = 'overview' oder 'stats'
       -> nur Übersicht bzw. Statistik öffnen, ohne das Einstellungsfenster und ohne Shinkos Skript */
    var directMode = window.msMode;
    window.msMode = null;
    if (directMode === 'overview' || directMode === 'stats') {
        loadGroups(function () { if (directMode === 'stats') showStats(); else showOverview(); });
        return;
    }

    loadGroups(function () {}); /* Standardgruppe "alle" früh ermitteln */
    /* Beim Start: Einstellungen des aktiven Profils laden, dann Original starten */
    var start = loadProfiles();
    applySettings(start.list[start.active].settings);
    startOriginal();
})();
