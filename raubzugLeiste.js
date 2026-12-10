/*
 * Raubzug-Leiste by Maltox – zeigt auf jeder Spielseite, wann die nächsten Raubzüge zurückkommen.
 *
 * Die Zeiten speichert "Mass Scavenge Extended" im Browser (Berechnen, Abschicken, Übersicht/Statistik).
 * Jede Stufe trägt ihren Prüf-Zeitpunkt: laufende Raubzüge sind sicher (kein Gerät kann sie vorher neu belegen),
 * freie Stufen sind nur sicher, wenn sie gerade erst geprüft wurden – sonst "frei?" (evtl. woanders belegt).
 *
 * Die Leiste fragt den Server von selbst NICHTS:
 *  - Countdown läuft nur im Browser.
 *  - Auf der Massen-Raubzug-Seite liest sie die Daten aus der ohnehin geladenen Seite mit.
 *  - Nur ein Klick auf "↻" liest die Massen-Raubzug-Seiten einmal (wie die Übersicht, mind. 210 ms Abstand).
 */
(function () {
    'use strict';
    if (window.__rzLeiste) return;
    window.__rzLeiste = true;
    if (typeof game_data === 'undefined' || !game_data.player) return;

    var KEY = 'msReturns', UIKEY = 'rzLeisteUi', WINDOW = 10 * 60, SHOW = 3, FRESH = 10 * 60 * 1000;
    var loading = false, ui = {};
    try { ui = JSON.parse(localStorage.getItem(UIKEY)) || {}; } catch (e) { ui = {}; }

    function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
    function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
    function saveUi() { lsSet(UIKEY, JSON.stringify(ui)); }
    function nowMs() { try { if (window.Timing && Timing.getCurrentServerTime) return Timing.getCurrentServerTime(); } catch (e) {} return Date.now(); }
    function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
    function p2(n) { return ('0' + n).slice(-2); }
    function hm(ms) { var d = new Date(ms); return p2(d.getHours()) + ':' + p2(d.getMinutes()); }
    function when(ms) {
        var d = new Date(ms), t = new Date(nowMs()), y = new Date(t.getTime() - 864e5), m = new Date(t.getTime() + 864e5);
        var day = d.toDateString() === t.toDateString() ? '' : d.toDateString() === m.toDateString() ? 'morgen ' :
            d.toDateString() === y.toDateString() ? 'gestern ' : p2(d.getDate()) + '.' + p2(d.getMonth() + 1) + '. ';
        return day + hm(ms);
    }
    function left(ms) {
        var s = Math.max(0, Math.round(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60);
        return h ? h + ':' + p2(m) + ':' + p2(s % 60) : m + ':' + p2(s % 60);
    }
    function ago(ms) {
        var m = Math.round(Math.max(0, nowMs() - ms) / 60000);
        return m < 1 ? 'gerade eben' : m < 60 ? 'vor ' + m + ' Min.' : m < 1440 ? 'vor ' + Math.floor(m / 60) + ' Std.' : 'am ' + when(ms);
    }
    function short(name) { return String(name).replace(/\s*\(.*$/, ''); }

    function load() {
        try { var o = JSON.parse(lsGet(KEY)); if (o && o.s && o.p === String(game_data.player.id)) return o; } catch (e) {}
        return null;
    }
    /* Daten aus der Spielseite (Liste der Dörfer) einmischen – je Dorf, mit Prüf-Zeitpunkt jetzt */
    function merge(list) {
        if (!list || !list.length) return false;
        var o = load() || { p: String(game_data.player.id), s: {} }, now = nowMs();
        list.forEach(function (v) {
            if (!v || v.village_id == null || !v.options) return;
            [1, 2, 3, 4].forEach(function (k) {
                var op = v.options[k], key = v.village_id + '_' + k;
                if (!op || op.is_locked) { delete o.s[key]; return; }
                var sq = op.scavenging_squad;
                o.s[key] = [String(v.village_name || v.village_id).replace(/\s*K\d+\s*$/, ''), sq ? +(sq.return_time || 0) : 0, now];
            });
        });
        o.at = now;
        lsSet(KEY, JSON.stringify(o));
        return true;
    }

    /* ---------- Auswertung ---------- */
    function plan(o) {
        var now = nowMs(), free = [], unsure = [], fut = [], vil = {}, lastChk = o.at || 0;
        Object.keys(o.s).forEach(function (k) {
            var e = o.s[k], vid = k.split('_')[0], st = +k.split('_')[1], ret = (+e[1] || 0) * 1000, chk = +e[2] || +o.at || 0;
            var x = { vid: vid, n: e[0], st: st, ret: ret, chk: chk };
            lastChk = Math.max(lastChk, chk);
            if (ret > now) { x.state = 'run'; fut.push(x); }
            else if (chk >= ret && now - chk < FRESH) { x.state = 'free'; free.push(x); }
            else { x.state = 'unsure'; x.since = Math.max(ret, chk); unsure.push(x); }
            (vil[vid] || (vil[vid] = { n: e[0], st: {} })).st[st] = x;
        });
        fut.sort(function (a, b) { return a.ret - b.ret; });
        var groups = [];
        fut.forEach(function (x) {
            var g = groups[groups.length - 1];
            if (g && x.ret - g.t0 <= WINDOW * 1000) { g.items.push(x); g.t1 = x.ret; }
            else groups.push({ t0: x.ret, t1: x.ret, items: [x] });
        });
        return { now: now, free: free, unsure: unsure, groups: groups, vil: vil, lastChk: lastChk };
    }

    /* ---------- Aussehen: kompakt im Kopf – ein Kasten pro Dorf, aufklappbar zur Tabelle ---------- */
    var CSS =
        '#rzLeiste{font:11px Verdana,Arial,sans-serif;color:#000;background:#f4e4bc;border:1px solid #804000;border-radius:3px;margin:3px 0;padding:3px 4px;box-shadow:0 1px 3px rgba(0,0,0,.2)}' +
        '#rzLeiste .rz-row{display:flex;flex-wrap:wrap;align-items:center;gap:3px}' +
        '#rzLeiste .rz-lbl{font-weight:bold;cursor:pointer;white-space:nowrap;padding:0 4px;user-select:none}' +
        '#rzLeiste .rz-v{cursor:pointer;white-space:nowrap;background:#fff5da;border:1px solid #c1a264;border-radius:3px;padding:1px 5px;line-height:15px}' +
        '#rzLeiste .rz-v b{font-weight:bold}' +
        '#rzLeiste .rz-v .rz-n{color:#5a3c10;margin-right:4px}' +
        '#rzLeiste .rz-v.cur{border-color:#804000;box-shadow:inset 0 0 0 1px #804000}' +
        '#rzLeiste .rz-v.free{background:#2e7d32;border-color:#1b5e20;color:#fff}#rzLeiste .rz-v.free .rz-n{color:#e8f5e9}' +
        '#rzLeiste .rz-v.unsure{background:#ef8f00;border-color:#a35f00;color:#fff}#rzLeiste .rz-v.unsure .rz-n{color:#fff3e0}' +
        '#rzLeiste .rz-v.soon b{color:#1b5e20}' +
        '#rzLeiste .rz-sp{flex:1}' +
        '#rzLeiste .rz-btn{font:bold 11px Verdana,Arial,sans-serif;cursor:pointer;color:#fff;background:linear-gradient(#947a62,#7b5c3d 45%,#6c4824);border:1px solid #3e2610;border-radius:3px;padding:0 6px;line-height:16px;white-space:nowrap}' +
        '#rzLeiste .rz-info{color:#7a5a2a;white-space:nowrap}' +
        '#rzLeiste table{border-collapse:collapse;width:100%;margin-top:4px;font-size:11px}' +
        '#rzLeiste th{background:#c1a264!important;background-image:none!important;color:#000!important;padding:2px 6px;border:1px solid #a4884d;text-align:center;white-space:nowrap}' +
        '#rzLeiste th:first-child{text-align:left}' +
        '#rzLeiste td{padding:1px 6px;border:1px solid #dcc79a;text-align:center;white-space:nowrap}' +
        '#rzLeiste td:first-child{text-align:left;font-weight:bold}' +
        '#rzLeiste tr.v0 td{background:#fff5da}#rzLeiste tr.v1 td{background:#f0e2be}' +
        '#rzLeiste td.free{background:#c8e6c9!important;color:#1b5e20;font-weight:bold}' +
        '#rzLeiste td.unsure{background:#ffe0b2!important;color:#8a4b00;font-weight:bold}' +
        '#rzLeiste td.soon{color:#1b5e20;font-weight:bold}' +
        '#rzLeiste .rz-st{display:inline-block;width:16px;height:16px;line-height:16px;text-align:center;border-radius:50%;background:#804000;color:#fff;font-weight:bold;font-size:10px}' +
        '#rzLeiste .rz-tab{overflow-x:auto}';

    /* Platz im Kopf: direkt unter der Leiste mit Dorfname und Rohstoffen; sonst oben im Inhalt */
    function place(el) {
        var row = document.getElementById('menu_row2'), box = document.getElementById('header_info');
        var after = box || (row && row.closest('table'));
        if (after && after.parentNode) { after.parentNode.insertBefore(el, after.nextSibling); return; }
        var anchor = document.getElementById('content_value') || document.getElementById('contentContainer');
        if (anchor) anchor.insertBefore(el, anchor.firstChild);
        else { el.style.cssText = 'position:fixed;top:0;left:0;right:0;z-index:12000'; document.body.appendChild(el); }
    }
    function host() {
        var el = document.getElementById('rzLeiste');
        if (el) return el;
        if (!document.getElementById('rzLeisteCss')) {
            var st = document.createElement('style'); st.id = 'rzLeisteCss'; st.textContent = CSS; document.head.appendChild(st);
        }
        el = document.createElement('div'); el.id = 'rzLeiste';
        place(el);
        el.addEventListener('click', function (e) {
            var t = e.target;
            if (t.closest('.rz-load')) { e.preventDefault(); reload(); }
            else if (t.closest('.rz-v, .rz-lbl')) { ui.open = !ui.open; saveUi(); render(); }
        });
        return el;
    }

    /* je Dorf: kürzeste Rückkehr bzw. frei / frei? */
    function villages(p) {
        return Object.keys(p.vil).map(function (vid) {
            var v = p.vil[vid], next = Infinity, free = 0, unsure = 0;
            [1, 2, 3, 4].forEach(function (k) {
                var x = v.st[k]; if (!x) return;
                if (x.state === 'run') next = Math.min(next, x.ret);
                else if (x.state === 'free') free++;
                else unsure++;
            });
            return { vid: vid, v: v, next: next, free: free, unsure: unsure, key: unsure ? 1 : free ? 0 : 2 };
        }).sort(function (a, b) { return a.key - b.key || a.next - b.next || String(a.v.n).localeCompare(String(b.v.n)); });
    }

    function render() {
        var el = host(), o = load();
        var btn = '<button type="button" class="rz-btn rz-load" title="Massen-Raubzug-Seiten einmal neu lesen (z. B. nach Abschicken an einem anderen Gerät)">' + (loading ? 'lädt …' : '↻') + '</button>';
        if (!o || !Object.keys(o.s).length) {
            el.innerHTML = '<div class="rz-row"><span class="rz-lbl">⛏ Raubzug</span><span class="rz-info">in diesem Browser noch unbekannt</span><span class="rz-sp"></span>' + btn + '</div>';
            return;
        }
        var p = plan(o), cur = String((game_data.village && game_data.village.id) || '');
        var boxes = villages(p).map(function (r) {
            var cls = 'rz-v' + (r.vid === cur ? ' cur' : ''), txt, tip;
            if (r.unsure) { cls += ' unsure'; txt = 'frei?'; tip = r.unsure + ' Stufe(n) frei, aber ungeprüft – evtl. an einem anderen Gerät schon abgeschickt. ↻ prüft neu.'; }
            else if (r.free) { cls += ' free'; txt = 'frei'; tip = r.free + ' Stufe(n) frei (geprüft ' + ago(p.lastChk) + ')'; }
            else if (r.next < Infinity) { txt = left(r.next - p.now); tip = 'nächste Rückkehr ' + when(r.next); if (r.next - p.now < 15 * 60000) cls += ' soon'; }
            else { txt = '–'; tip = 'keine Daten'; }
            return '<span class="' + cls + '" title="' + esc(tip) + '"><span class="rz-n">' + esc(short(r.v.n)) + '</span><b>' + txt + '</b></span>';
        }).join('');
        var table = '';
        if (ui.open) {
            table = '<div class="rz-tab"><table><tr><th>Dorf</th>' + [1, 2, 3, 4].map(function (k) { return '<th><span class="rz-st">' + k + '</span></th>'; }).join('') + '</tr>' +
                villages(p).map(function (r, i) {
                    return '<tr class="v' + (i & 1) + '"><td>' + esc(short(r.v.n)) + '</td>' + [1, 2, 3, 4].map(function (k) {
                        var x = r.v.st[k];
                        if (!x) return '<td style="color:#a4884d">–</td>';
                        if (x.state === 'free') return '<td class="free">frei</td>';
                        if (x.state === 'unsure') return '<td class="unsure" title="seit ' + when(x.since) + ' nicht geprüft">frei?</td>';
                        return '<td class="' + (x.ret - p.now < 15 * 60000 ? 'soon' : '') + '" title="zurück ' + when(x.ret) + '">' + left(x.ret - p.now) + '</td>';
                    }).join('') + '</tr>';
                }).join('') + '</table></div>';
        }
        el.innerHTML = '<div class="rz-row"><span class="rz-lbl" title="Tabelle auf-/zuklappen">⛏ ' + (ui.open ? '▾' : '▸') + '</span>' + boxes +
            '<span class="rz-sp"></span><span class="rz-info" title="Zeitpunkt der letzten Prüfung">' + esc(ago(p.lastChk)) + '</span>' + btn + '</div>' + table;
    }

    /* ---------- Massen-Raubzug-Seiten lesen ---------- */
    function extractVillages(html) {
        var i = html.indexOf('[{"village_id"');
        if (i < 0) return [];
        var depth = 0, inStr = false, bs = false;
        for (var j = i; j < html.length; j++) {
            var c = html[j];
            if (inStr) { if (bs) bs = false; else if (c === '\\') bs = true; else if (c === '"') inStr = false; continue; }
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
    /* ↻ prüfen: nur auf Klick, Seiten nacheinander mit mind. 210 ms Abstand */
    function reload() {
        if (loading) return;
        loading = true; render();
        var base = 'game.php?' + (game_data.player.sitter > 0 ? 't=' + game_data.player.id + '&' : '') + 'screen=place&mode=scavenge_mass';
        var grp = lsGet('msDefaultGroup');
        if (grp != null) base += '&group=' + encodeURIComponent(grp);
        var all = [], pages = 1, p = 0, last = 0;
        (function next() {
            if (p >= pages) { merge(all); loading = false; render(); return; }
            setTimeout(function () {
                last = Date.now();
                $.get(base + '&page=' + p).done(function (html) {
                    if (p === 0) pages = Math.min(pageCount(html), 50);
                    all = all.concat(extractVillages(html));
                    p++; next();
                }).fail(function () { loading = false; render(); });
            }, Math.max(0, last + 210 - Date.now()));
        })();
    }

    /* Auf der Massen-Raubzug-Seite: Daten aus der schon geladenen Seite mitlesen (keine Anfrage) */
    if (/[?&]screen=place\b/.test(location.search) && /[?&]mode=scavenge_mass\b/.test(location.search)) {
        try {
            var sc = document.querySelectorAll('script:not([src])');
            for (var i = 0; i < sc.length; i++) { var l = extractVillages(sc[i].textContent || ''); if (l.length && l[0].options) { merge(l); break; } }
        } catch (e) {}
    }

    render();
    /* nur Anzeige: Countdown jede Sekunde, keine Anfragen. Nicht neu zeichnen, solange die Maus auf der Leiste ist (Klicks) */
    setInterval(function () { var el = document.getElementById('rzLeiste'); if (!(el && el.matches(':hover'))) render(); }, 1000);
    window.addEventListener('storage', function (e) { if (e.key === KEY) render(); });  /* anderer Tab hat etwas gespeichert */
})();
