/*
 * Raubzug-Leiste by Maltox – zeigt auf jeder Spielseite, wann die nächsten Raubzüge zurückkommen.
 *
 * Die Zeiten speichert "Mass Scavenge Extended" im Browser (beim Abschicken und beim Öffnen der Übersicht).
 * Die Leiste liest nur diesen Speicher und zählt im Browser herunter – sie fragt den Server von selbst NICHTS.
 * Nur ein Klick auf "↻ laden" liest die Massen-Raubzug-Seiten einmal (wie die Übersicht, mind. 210 ms Abstand).
 */
(function () {
    'use strict';
    if (window.__rzLeiste) return;
    window.__rzLeiste = true;
    if (typeof game_data === 'undefined' || !game_data.player) return;

    var KEY = 'msReturns', WINDOW = 10 * 60, SHOW = 4;
    var open = false, loading = false;

    function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
    function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
    function nowMs() { try { if (window.Timing && Timing.getCurrentServerTime) return Timing.getCurrentServerTime(); } catch (e) {} return Date.now(); }
    function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
    function p2(n) { return ('0' + n).slice(-2); }
    function hm(sec) { var d = new Date(sec * 1000); return p2(d.getHours()) + ':' + p2(d.getMinutes()); }
    function dayHm(ms) {
        var d = new Date(ms), t = new Date(nowMs());
        return (d.toDateString() === t.toDateString() ? '' : p2(d.getDate()) + '.' + p2(d.getMonth() + 1) + '. ') + p2(d.getHours()) + ':' + p2(d.getMinutes());
    }
    function left(sec) {
        var s = Math.max(0, Math.round(sec)), h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60);
        return h ? h + ':' + p2(m) + ' h' : m + ':' + p2(s % 60) + ' min';
    }
    function short(name) { return String(name).replace(/\s*\(.*$/, ''); }

    function load() {
        try { var o = JSON.parse(lsGet(KEY)); if (o && o.s && o.p === String(game_data.player.id)) return o; } catch (e) {}
        return null;
    }

    /* Einträge: frei (Rückkehr vorbei oder 0) und Gruppen (Rückkehrzeiten innerhalb von 10 Minuten zusammengefasst) */
    function plan(o) {
        var now = nowMs() / 1000, free = [], fut = [];
        Object.keys(o.s).forEach(function (k) {
            var e = o.s[k], st = k.split('_')[1], t = +e[1] || 0;
            if (t <= now) free.push({ n: e[0], st: st });
            else fut.push({ n: e[0], st: st, t: t });
        });
        fut.sort(function (a, b) { return a.t - b.t; });
        var groups = [];
        fut.forEach(function (x) {
            var g = groups[groups.length - 1];
            if (g && x.t - g.t0 <= WINDOW) { g.items.push(x); g.t1 = x.t; }
            else groups.push({ t0: x.t, t1: x.t, items: [x] });
        });
        return { free: free, groups: groups, now: now };
    }
    function list(items) {
        var by = {};
        items.forEach(function (x) { (by[x.n] || (by[x.n] = [])).push(x.st); });
        return Object.keys(by).map(function (n) { return '<b>' + esc(short(n)) + '</b> (' + by[n].sort().join(', ') + ')'; }).join(' · ');
    }

    var CSS = '#rzLeiste{font:12px Verdana,Arial,sans-serif;background:#f4e4bc;border:1px solid #804000;border-radius:3px;margin:4px 0 6px;padding:4px 8px;color:#000}' +
        '#rzLeiste .rz-row{display:flex;flex-wrap:wrap;align-items:center;gap:4px 10px}' +
        '#rzLeiste .rz-t{cursor:pointer;font-weight:bold;white-space:nowrap}' +
        '#rzLeiste .rz-c{white-space:nowrap;padding:1px 6px;border-radius:3px;background:#fff5da;border:1px solid #c1a264}' +
        '#rzLeiste .rz-free{background:#2e7d32;color:#fff;border-color:#1b5e20;font-weight:bold}' +
        '#rzLeiste .rz-sp{flex:1}#rzLeiste small{color:#7a5a2a}' +
        '#rzLeiste .rz-btn{font:bold 11px Verdana;cursor:pointer;color:#fff;background:linear-gradient(#947a62,#7b5c3d 45%,#6c4824);border:1px solid #3e2610;border-radius:3px;padding:1px 6px}' +
        '#rzLeiste .rz-det{margin-top:4px;border-top:1px solid #c1a264;padding-top:4px;line-height:1.6}';

    function host() {
        var el = document.getElementById('rzLeiste');
        if (el) return el;
        if (!document.getElementById('rzLeisteCss')) {
            var st = document.createElement('style'); st.id = 'rzLeisteCss'; st.textContent = CSS; document.head.appendChild(st);
        }
        el = document.createElement('div'); el.id = 'rzLeiste';
        var anchor = document.getElementById('content_value') || document.getElementById('contentContainer');
        if (anchor) anchor.insertBefore(el, anchor.firstChild);
        else { el.style.cssText = 'position:fixed;top:0;left:0;right:0;z-index:12000'; document.body.appendChild(el); }
        el.addEventListener('click', function (e) {
            var t = e.target;
            if (t.closest('.rz-load')) { e.preventDefault(); reload(); }
            else if (t.closest('.rz-t, .rz-c')) { open = !open; render(); }
        });
        return el;
    }

    function render() {
        var el = host(), o = load();
        if (loading) { el.innerHTML = '<div class="rz-row"><span class="rz-t">⛏ Raubzug</span><span>lädt …</span></div>'; return; }
        if (!o || !Object.keys(o.s).length) {
            el.innerHTML = '<div class="rz-row"><span class="rz-t">⛏ Raubzug</span><span>unbekannt in diesem Browser</span>' +
                '<span class="rz-sp"></span><button type="button" class="rz-btn rz-load" title="Massen-Raubzug-Seiten einmal lesen">↻ laden</button></div>';
            return;
        }
        var p = plan(o), chips = [];
        chips.push('<span class="rz-c' + (p.free.length ? ' rz-free' : '') + '">jetzt frei: ' + p.free.length + '</span>');
        p.groups.slice(0, SHOW).forEach(function (g) {
            chips.push('<span class="rz-c">' + hm(g.t0) + (g.t1 - g.t0 >= 60 ? '–' + hm(g.t1) : '') + ' (' + g.items.length + ') <small>in ' + left(g.t0 - p.now) + '</small></span>');
        });
        if (p.groups.length > SHOW) chips.push('<small>+' + (p.groups.length - SHOW) + ' später</small>');
        var stand = 'Stand ' + dayHm(o.at) + (o.full ? '' : ' (nur abgeschickte)') + (o.sent && o.sent > o.at ? ' · zuletzt gesendet ' + dayHm(o.sent) : '');
        var det = '';
        if (open) {
            det = '<div class="rz-det">' +
                (p.free.length ? '<div><span class="rz-c rz-free">jetzt frei</span> ' + list(p.free) + '</div>' : '') +
                p.groups.map(function (g) { return '<div><span class="rz-c">' + hm(g.t0) + (g.t1 - g.t0 >= 60 ? '–' + hm(g.t1) : '') + '</span> ' + list(g.items) + '</div>'; }).join('') +
                '</div>';
        }
        el.innerHTML = '<div class="rz-row"><span class="rz-t" title="Details auf-/zuklappen">⛏ Raubzug ' + (open ? '▾' : '▸') + '</span>' + chips.join('') +
            '<span class="rz-sp"></span><small>' + esc(stand) + '</small>' +
            '<button type="button" class="rz-btn rz-load" title="Massen-Raubzug-Seiten einmal neu lesen (z. B. nach Abschicken an einem anderen Gerät)">↻</button></div>' + det;
    }

    /* ---------- ↻ laden: nur auf Klick, Seiten nacheinander mit mind. 210 ms Abstand ---------- */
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
    function reload() {
        if (loading) return;
        loading = true; render();
        var base = 'game.php?' + (game_data.player.sitter > 0 ? 't=' + game_data.player.id + '&' : '') + 'screen=place&mode=scavenge_mass';
        var grp = lsGet('msDefaultGroup');
        if (grp != null) base += '&group=' + encodeURIComponent(grp);
        var all = [], pages = 1, p = 0, last = 0;
        (function next() {
            if (p >= pages) {
                var s = {};
                all.forEach(function (v) {
                    [1, 2, 3, 4].forEach(function (k) {
                        var o = v.options && v.options[k]; if (!o || o.is_locked) return;
                        var sq = o.scavenging_squad;
                        s[v.village_id + '_' + k] = [String(v.village_name || v.village_id).replace(/\s*K\d+\s*$/, ''), sq ? +(sq.return_time || 0) : 0];
                    });
                });
                if (all.length) lsSet(KEY, JSON.stringify({ p: String(game_data.player.id), at: nowMs(), full: true, s: s }));
                loading = false; render();
                return;
            }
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

    render();
    /* nur Anzeige: Countdown jede Sekunde, keine Anfragen. Nicht neu zeichnen, solange die Maus auf der Leiste ist (Klicks) */
    setInterval(function () { var el = document.getElementById('rzLeiste'); if (!loading && !(el && el.matches(':hover'))) render(); }, 1000);
    window.addEventListener('storage', function (e) { if (e.key === KEY) render(); });  /* anderer Tab hat abgeschickt */
})();
