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
    function nowMs() { var d = Date.now(); try { if (window.Timing && Timing.getCurrentServerTime) { var t = +Timing.getCurrentServerTime(); if (t > 1e9 && t < 1e11) t *= 1000; if (Math.abs(t - d) < 864e5) return t; } } catch (e) {} return d; } /* Serverzeit, nur wenn plausibel (ms, ±1 Tag) */
    function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
    function p2(n) { return ('0' + n).slice(-2); }
    function hm(ms) { var d = new Date(ms); return p2(d.getHours()) + ':' + p2(d.getMinutes()); }
    function when(ms) {
        var d = new Date(ms), t = new Date(nowMs()), y = new Date(t.getTime() - 864e5), m = new Date(t.getTime() + 864e5);
        var day = d.toDateString() === t.toDateString() ? '' : d.toDateString() === m.toDateString() ? 'morgen ' :
            d.toDateString() === y.toDateString() ? 'gestern ' : p2(d.getDate()) + '.' + p2(d.getMonth() + 1) + '. ';
        return day + hm(ms);
    }
    function whenLong(ms) {
        var w = when(ms), i = w.lastIndexOf(' '), d = new Date(ms);
        return (i < 0 ? 'heute' : w.slice(0, i)) + ' um ' + (i < 0 ? w : w.slice(i + 1)) + ':' + p2(d.getSeconds());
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

    /* ---------- Aussehen: wie die Kopfleiste des Spiels (Dorfname/Rohstoffe) – ein Kasten pro Dorf ---------- */
    function gfx(path) { return ((typeof image_base !== 'undefined' && image_base) ? image_base : '/graphic/') + path; }
    function icon(path, t, size) {
        return '<img src="' + gfx(path) + '" alt="" title="' + esc(t || '') + '" style="width:' + (size || 14) + 'px;height:' + (size || 14) + 'px;vertical-align:-3px" onerror="this.style.display=\'none\'">';
    }
    var CSS =
        '#rzLeiste{font:bold 12px Verdana,Arial,sans-serif;color:#603000;margin:4px 0 2px;' +
        'background:linear-gradient(#f8edcf,#ecd9a8);border:1px solid #7d510f;border-radius:4px;box-shadow:inset 0 1px 0 #fff8e4,0 1px 2px rgba(0,0,0,.25)}' +
        '#rzLeiste .rz-row{display:flex;flex-wrap:wrap;align-items:center;gap:2px 0;padding:2px 4px}' +
        '#rzLeiste .rz-lbl{display:flex;align-items:center;gap:4px;cursor:pointer;white-space:nowrap;padding:1px 8px 1px 2px;margin-right:4px;border-right:1px solid #c1a264;user-select:none}' +
        '#rzLeiste .rz-lbl .rz-ar{font-size:9px;color:#8a6a3a}' +
        '#rzLeiste a.rz-v,#rzLeiste a.rz-v:hover{text-decoration:none;color:inherit}' +
        '#rzLeiste .rz-v{display:inline-flex;align-items:center;gap:5px;cursor:pointer;white-space:nowrap;padding:2px 8px;border-right:1px solid #d8c08a;border-radius:3px}' +
        '#rzLeiste .rz-v:hover{background:rgba(255,255,255,.45)}' +
        '#rzLeiste .rz-v .rz-n{font-weight:normal;color:#3e2610}' +
        '#rzLeiste .rz-v .rz-t{font-weight:bold;color:#603000;font-variant-numeric:tabular-nums}' +
        '#rzLeiste .rz-v.cur{background:rgba(255,255,255,.55);box-shadow:inset 0 0 0 1px #b28a4a}' +
        '#rzLeiste .rz-v.free .rz-t{color:#0a7a0a}' +
        '#rzLeiste .rz-v.unsure .rz-t{color:#c06000}' +
        '#rzLeiste .rz-v.soon .rz-t{color:#0a7a0a}' +
        '#rzLeiste .rz-dot{display:inline-block;width:9px;height:9px;border-radius:50%;box-shadow:inset 0 -1px 1px rgba(0,0,0,.35),0 0 0 1px rgba(0,0,0,.25)}' +
        '#rzLeiste .rz-dot.g{background:radial-gradient(circle at 35% 35%,#9be27a,#2f8a12)}' +
        '#rzLeiste .rz-dot.o{background:radial-gradient(circle at 35% 35%,#ffd27a,#d07000)}' +
        '#rzLeiste .rz-dot.b{background:radial-gradient(circle at 35% 35%,#e0c79a,#8a6a3a)}' +
        '#rzLeiste .rz-sp{flex:1}' +
        '#rzLeiste .rz-info{font-weight:normal;font-size:11px;color:#7a5a2a;white-space:nowrap;margin:0 6px}' +
        '#rzLeiste .rz-load.btn{padding:1px 6px;margin:0;font-size:11px;line-height:15px}' +
        '#rzLeiste .rz-tab{padding:0 4px 4px;overflow-x:auto}' +
        /* Tabelle: Schrift, Farben und Kopfzeilen kommen vom Spiel (class="vis", row_a/row_b, Links) */
        /* Tabelle wie die Spieltabellen (Farm-Assistent): die Spiel-Stile gelten im Kopf nicht, darum hier nachgebaut */
        '#rzLeiste table.vis{width:100%;border-collapse:separate;border-spacing:0;border:1px solid #7d510f;font:normal 12px Verdana,Arial,sans-serif;color:#000;background:#f4e4bc}' +
        '#rzLeiste table.vis th{white-space:nowrap;text-align:left;font-weight:bold;padding:4px 6px;color:#000;' +
        'background:linear-gradient(#e0c890,#c1a264 60%,#b3955a)!important;border-right:1px solid #9c7b45;border-bottom:1px solid #7d510f}' +
        '#rzLeiste table.vis th:last-child,#rzLeiste table.vis td:last-child{border-right:0}' +
        '#rzLeiste table.vis td{white-space:nowrap;padding:4px 6px;border-right:1px solid #d6bf8e;border-bottom:1px solid #d6bf8e}' +
        '#rzLeiste table.vis tr:last-child td{border-bottom:0}' +
        '#rzLeiste table.vis tr.row_a td{background:#f4e4bc}#rzLeiste table.vis tr.row_b td{background:#fff5da}' +
        '#rzLeiste table.vis tr:hover td{background:#fbeccc}' +
        '#rzLeiste table.vis td a{color:#603000;text-decoration:none}#rzLeiste table.vis td a:hover{text-decoration:underline}' +
        '#rzLeiste table.vis th.c,#rzLeiste table.vis td.c{text-align:center}' +
        '#rzLeiste table.vis td.rz-d{width:14px;text-align:center;padding:4px 3px}' +
        '#rzLeiste table.vis td.free{color:#0a7a0a;font-weight:bold}' +
        '#rzLeiste table.vis td.unsure{color:#c06000;font-weight:bold}' +
        '#rzLeiste table.vis td.soon{color:#0a7a0a}' +
        '#rzLeiste table.vis td.lock{color:#a4884d;font-weight:normal}' +
        '#rzLeiste table.vis td.t{font-weight:bold}' +
        '#rzLeiste table.vis tr.cur td{background:#fff9e8!important}';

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
            else if (t.closest('.rz-lbl')) { ui.open = !ui.open; saveUi(); render(); }
        });
        return el;
    }

    function vLink(vid) { return (game_data.link_base_pure || 'game.php?screen=').replace(/village=\d+/, 'village=' + vid) + 'overview'; }
    /* je Dorf: frei erst, wenn ALLE Stufen zurück sind (alle Truppen zu Hause) – sonst zählt die letzte Rückkehr */
    function villages(p) {
        return Object.keys(p.vil).map(function (vid) {
            var v = p.vil[vid], last = 0, run = 0, free = 0, unsure = 0;
            [1, 2, 3, 4].forEach(function (k) {
                var x = v.st[k]; if (!x) return;
                if (x.state === 'run') { run++; last = Math.max(last, x.ret); }
                else if (x.state === 'free') free++;
                else unsure++;
            });
            var state = run ? 'run' : unsure ? 'unsure' : free ? 'free' : 'none';
            return { vid: vid, v: v, last: last, state: state, free: free, unsure: unsure, key: { free: 0, unsure: 1, run: 2, none: 3 }[state] };
        }).sort(function (a, b) { return a.key - b.key || a.last - b.last || String(a.v.n).localeCompare(String(b.v.n)); });
    }

    function render() {
        var el = host(), o = load();
        var btn = '<button type="button" class="btn rz-load" title="Massen-Raubzug-Seiten einmal neu lesen (z. B. nach Abschicken an einem anderen Gerät)">' + (loading ? 'lädt …' : '↻') + '</button>';
        if (!o || !Object.keys(o.s).length) {
            el.innerHTML = '<div class="rz-row"><span class="rz-lbl">' + icon('buildings/place.png', 'Raubzug', 18) + 'Raubzug</span><span class="rz-info">in diesem Browser noch unbekannt – einmal prüfen</span><span class="rz-sp"></span>' + btn + '</div>';
            return;
        }
        var p = plan(o), cur = String((game_data.village && game_data.village.id) || ''), list = villages(p);
        var boxes = list.map(function (r) {
            var cls = 'rz-v' + (r.vid === cur ? ' cur' : ''), txt, tip, dot;
            if (r.state === 'unsure') { cls += ' unsure'; dot = 'o'; txt = 'frei?'; tip = 'Alle Stufen zurück, aber ungeprüft – evtl. an einem anderen Gerät schon abgeschickt. ↻ prüft neu.'; }
            else if (r.state === 'free') { cls += ' free'; dot = 'g'; txt = 'frei'; tip = 'Alle Truppen zu Hause (geprüft ' + ago(p.lastChk) + ')'; }
            else if (r.state === 'run') { dot = 'b'; txt = left(r.last - p.now); tip = 'alle zurück ' + whenLong(r.last); if (r.last - p.now < 15 * 60000) cls += ' soon'; }
            else { dot = 'b'; txt = '–'; tip = 'keine Daten'; }
            return '<a href="' + esc(vLink(r.vid)) + '" class="' + cls + '" title="' + esc(short(r.v.n) + ': ' + tip + ' – Klick: Dorfübersicht') + '"><span class="rz-dot ' + dot + '"></span><span class="rz-n">' + esc(short(r.v.n)) + '</span><span class="rz-t">' + txt + '</span></a>';
        }).join('');
        var table = '';
        if (ui.open) {
            var NAMES = { 1: 'Faule Sammler', 2: 'Bescheidene Sammler', 3: 'Kluge Sammler', 4: 'Großartige Sammler' };
            var link = vLink;
            /* Aufbau wie die Tabellen im Spiel (z. B. Farm-Assistent): Punkt, Dorf, Zeit, dann je Stufe die Restzeit */
            table = '<div class="rz-tab"><table class="vis"><tr><th></th><th>Dorf</th><th>Letzte Rückkehr</th>' +
                [1, 2, 3, 4].map(function (k) { return '<th class="c" title="' + NAMES[k] + '">Stufe ' + k + '</th>'; }).join('') + '</tr>' +
                list.map(function (r, i) {
                    var dot = r.state === 'unsure' ? 'o' : r.state === 'free' ? 'g' : 'b';
                    var zeit = r.state === 'unsure' ? '<span style="color:#c06000">frei? – ungeprüft</span>' : r.state === 'free' ? '<span style="color:#0a7a0a">alle zu Hause</span>' :
                        r.state === 'run' ? whenLong(r.last) : '–';
                    return '<tr class="' + (i & 1 ? 'row_b' : 'row_a') + (r.vid === cur ? ' cur' : '') + '">' +
                        '<td class="rz-d"><span class="rz-dot ' + dot + '"></span></td>' +
                        '<td><a href="' + esc(link(r.vid)) + '" title="Dorfübersicht öffnen"><b>' + esc(short(r.v.n)) + '</b></a></td>' +
                        '<td>' + zeit + '</td>' + [1, 2, 3, 4].map(function (k) {
                        var x = r.v.st[k];
                        if (!x) return '<td class="c lock" title="gesperrt">?</td>';
                        if (x.state === 'free') return '<td class="c free">frei</td>';
                        if (x.state === 'unsure') return '<td class="c unsure" title="seit ' + when(x.since) + ' nicht geprüft – evtl. woanders schon abgeschickt">frei?</td>';
                        return '<td class="c t' + (x.ret - p.now < 15 * 60000 ? ' soon' : '') + '" title="zurück ' + whenLong(x.ret) + '">' + left(x.ret - p.now) + '</td>';
                    }).join('') + '</tr>';
                }).join('') + '</table></div>';
        }
        el.innerHTML = '<div class="rz-row"><span class="rz-lbl" title="Raubzüge – Tabelle auf-/zuklappen">' + icon('buildings/place.png', 'Raubzug', 18) + 'Raubzug <span class="rz-ar">' + (ui.open ? '▲' : '▼') + '</span></span>' + boxes +
            '<span class="rz-sp"></span><span class="rz-info" title="Zeitpunkt der letzten Prüfung">geprüft ' + esc(ago(p.lastChk)) + '</span>' + btn + '</div>' + table;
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
