/*
 * Merchant by Maltox – gleicht Rohstoffe zwischen den eigenen Dörfern aus. Komplett eigenständig, keine Einstellungen.
 *
 * Ablauf: Schnellleiste → Merchant liest zwei Übersichten (eingehende Transporte, Produktion), rechnet und zeigt den Plan.
 * Abgeschickt wird nur per Klick (oder Enter): ein Klick = ein Transport. Nichts läuft automatisch.
 *
 * So wird gerechnet (je Rohstoff):
 *   - Gesucht wird der Zielstand, bei dem Überschuss und Bedarf genau aufgehen.
 *   - Kein Dorf bekommt mehr als 90 % seines Speichers; was dort nicht hineinpasst, verteilt sich auf die anderen.
 *   - Unterwegs befindliche Rohstoffe zählen voll mit, bei Gesamtmenge, Zielstand und Dorf. Verschickt wird nur, was wirklich da ist.
 *   - Das Dorf mit dem größten Mangel ist zuerst dran; bevorzugt werden große Ladungen aus der Nähe (wenige Klicks).
 */
(function () {
    'use strict';
    var VERSION = '1.3.1';
    if (window.__merchant) { window.__merchant.open(); return; }
    if (typeof game_data === 'undefined' || typeof $ === 'undefined') { alert('Merchant bitte im Spiel starten.'); return; }

    /* ================= Grundwerte ================= */
    var RES = ['wood', 'stone', 'iron'], RES_DE = { wood: 'Holz', stone: 'Lehm', iron: 'Eisen' };
    var CARRY = 1000;       /* Rohstoffe je Händler */
    var FILL = 0.9;         /* höchstens so voll wird ein Speicher geplant */
    var SMALL = 0.02;       /* Transporte unter 2 % des durchschnittlichen Zielstands lohnen den Klick nicht */
    var GAP = 210;          /* ms zwischen zwei Anfragen (höchstens 5 pro Sekunde) */
    var WAIT = 12000;       /* so lange wird auf die Antwort des Spiels gewartet */
    var OLD = 10 * 60000;   /* danach gilt der Plan als veraltet */

    /* ================= Hilfen ================= */
    function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
    function fmt(n) { return Math.round(n).toLocaleString('de-DE'); }
    function num(t) { var n = parseInt(String(t == null ? '' : t).replace(/[^\d]/g, ''), 10); return isNaN(n) ? 0 : n; }
    function first(t) { var m = String(t || '').replace(/[.\s]/g, '').match(/\d+/); return m ? +m[0] : 0; }
    function zero() { return { wood: 0, stone: 0, iron: 0 }; }
    function sum(o) { return o.wood + o.stone + o.iron; }
    function icon(r) { return '<span class="icon header ' + r + '" title="' + RES_DE[r] + '"></span>'; }
    var base = 'game.php?' + (game_data.player && game_data.player.sitter > 0 ? 't=' + game_data.player.id + '&' : '');

    var lastReq = 0;
    function gameGet(url) {
        return new Promise(function (res, rej) {
            setTimeout(function () {
                lastReq = Date.now();
                $.ajax({ url: url, dataType: 'text' }).done(res).fail(function () { rej(new Error('Übersicht nicht ladbar')); });
            }, Math.max(0, lastReq + GAP - Date.now()));
        });
    }

    /* ================= Spieldaten lesen ================= */
    function parse(html) { return new DOMParser().parseFromString(String(html), 'text/html'); }
    function all(el, sel) { return [].slice.call(el.querySelectorAll(sel)); }
    function idOf(a) { var m = String(a.getAttribute('href') || '').match(/[?&]id=(\d+)/); return m ? m[1] : null; }

    /* Produktionsübersicht → Dörfer. PC: Spalten hinter Eisen = Speicher, Händler. Handy: eigene Klassen (mwood …) */
    function readVillages(html) {
        var doc = parse(html), names = all(doc, '.quickedit-vn');
        if (!names.length) throw new Error('Produktionsübersicht nicht erkannt');
        var mobile = !!doc.querySelector('.mwood'), p = mobile ? 'm' : '', col = {}, store, trader;
        RES.forEach(function (r) { col[r] = all(doc, ['.res', '.warn_90', '.warn'].map(function (c) { return c + '.' + p + r; }).join(',')); });
        if (mobile) { store = all(doc, '.mheader.ressources'); trader = all(doc, '.trader_img'); }
        var bad = RES.some(function (r) { return col[r].length !== names.length; }) ||
            (mobile && (store.length !== names.length || trader.length !== names.length));
        if (bad) throw new Error('Produktionsübersicht hat einen unbekannten Aufbau');
        var out = [];
        names.forEach(function (el, i) {
            var txt = el.textContent.replace(/\s+/g, ' ').trim(), cs = txt.match(/\d{1,3}\|\d{1,3}/g);
            var tr = el.closest('tr');
            if (!cs || !el.getAttribute('data-id') || (tr && tr.querySelector('.bonus_icon_33'))) return;   /* Universitätsdorf handelt nicht mit */
            var c = cs[cs.length - 1], cap, mer;
            if (mobile) { cap = num(store[i].parentElement.textContent); mer = first(trader[i].parentElement.textContent); }
            else {
                var td = col.iron[i].closest('td').nextElementSibling;
                cap = num(td && td.textContent);
                var m = td && td.nextElementSibling ? td.nextElementSibling.textContent.match(/(\d+)\s*\/\s*\d+/) : null;
                mer = m ? +m[1] : 0;
            }
            var v = { id: String(el.getAttribute('data-id')), coord: c, x: +c.split('|')[0], y: +c.split('|')[1], cap: cap, mer: mer, res: zero(), inc: zero() };
            var lb = el.querySelector('.quickedit-label');
            v.name = ((lb ? lb.textContent.replace(/\s+/g, ' ').trim() : '') || txt).replace(/\s*\(\d{1,3}\|\d{1,3}\)\s*[KC]\d+.*$/, '') || c;
            RES.forEach(function (r) { v.res[r] = num(col[r][i].textContent); });
            if (!cap) throw new Error('Speichergröße nicht erkannt (' + v.name + ')');
            out.push(v);
        });
        return out;
    }

    /* Eingehende Transporte → { Dorf-ID: {wood, stone, iron} }. 
       Es gilt die Ziel-Spalte; nur wenn sie fehlt, der letzte Link auf ein angezeigtes Dorf (own).
       Ziele außerhalb der angezeigten Dörfer (Dorfgruppe) zählen nicht mit. */
    function readIncoming(html, own) {
        var tab = parse(html).querySelector('#trades_table'), inc = {}, rows = 0, unread = 0;
        if (tab) all(tab, 'tr').forEach(function (tr) {
            var links = all(tr, 'a[href*="info_village"]').filter(idOf);
            if (!links.length) return;
            rows++;
            var mine = links.map(idOf).filter(function (x, i, a) { return own[x] && a.indexOf(x) === i; }), td = tr.children;
            var cell = td[tr.querySelector('.mheader') ? 3 : 4], goal = cell ? all(cell, 'a[href*="id="]').filter(idOf).pop() : null;
            var id = goal ? idOf(goal) : mine[mine.length - 1], got = zero();
            if (!id || !own[id]) return;   /* Ziel gehört nicht zu den angezeigten Dörfern */
            RES.forEach(function (r) {
                all(tr, '.' + r).forEach(function (el) {
                    if (got[r]) return;
                    got[r] = num(el.textContent) || num(el.parentElement !== tr && el.parentElement.nodeName !== 'TD' ? el.parentElement.textContent : (el.nextSibling && el.nextSibling.textContent));
                });
            });
            if (!sum(got)) { unread++; return; }
            inc[id] = inc[id] || zero();
            RES.forEach(function (r) { inc[id][r] += got[r]; });
        });
        return { inc: inc, rows: rows, unread: unread };
    }

    /* ================= Rechnen ================= */
    /* Zielstand je Rohstoff: der Wert T, bei dem Überschuss = Bedarf, jeweils gerechnet mit Bestand + unterwegs */
    function level(vs, r) {
        var lo = 0, hi = 0;
        vs.forEach(function (v) { hi = Math.max(hi, v.cap * FILL); });
        for (var k = 0; k < 50; k++) {
            var T = (lo + hi) / 2, give = 0, need = 0;
            vs.forEach(function (v) { var t = Math.min(T, v.cap * FILL); var d = v.res[r] + v.inc[r] - t; if (d > 0) give += d; else need -= d; });
            if (give > need) lo = T; else hi = T;
        }
        return Math.floor(lo);
    }
    /* Ladung von s nach d: höchstens Überschuss, Bedarf und freie Händler; volle Händler */
    function load(s, d) {
        var q = zero(), room = s.free * CARRY;
        RES.forEach(function (r) { q[r] = Math.min(s.give[r], d.need[r]); });
        var tot = sum(q);
        if (tot > room) RES.forEach(function (r) { q[r] = q[r] * room / tot; });
        RES.forEach(function (r) { q[r] = Math.floor(q[r] / 100) * 100; });
        var over = sum(q) % CARRY;
        RES.slice().sort(function (a, b) { return q[b] - q[a]; }).forEach(function (r) { var c = Math.min(over, q[r]); q[r] -= c; over -= c; });
        return q;
    }
    function plan(vs) {
        var T = {}, list = [], n = vs.length;
        RES.forEach(function (r) { T[r] = level(vs, r); });
        var small = Math.max(CARRY, sum(T) * SMALL);
        var w = vs.map(function (v) {
            var o = { v: v, free: v.mer, give: zero(), need: zero(), goal: zero(), out: zero(), in: zero(), done: false };
            RES.forEach(function (r) {
                o.goal[r] = Math.floor(Math.min(T[r], v.cap * FILL));
                o.give[r] = Math.min(v.res[r], Math.max(0, v.res[r] + v.inc[r] - o.goal[r]));
                o.need[r] = Math.max(0, o.goal[r] - v.res[r] - v.inc[r]);
            });
            o.min = Math.max(CARRY, Math.min(small, sum(o.goal) * 0.25));
            return o;
        });
        /* Bedarf, für den der Überschuss selbst noch unterwegs ist – den kann im Moment niemand liefern */
        var later = 0;
        RES.forEach(function (r) { var g = 0, k = 0; w.forEach(function (o) { g += o.give[r]; k += o.need[r]; }); later += Math.max(0, k - g); });
        function lack(o) { var m = 0; RES.forEach(function (r) { if (o.goal[r]) m = Math.max(m, o.need[r] / o.goal[r]); }); return m; }
        for (;;) {
            var d = null, dl = 0;
            w.forEach(function (o) { if (o.done || sum(o.need) < o.min) return; var l = lack(o); if (l > dl) { dl = l; d = o; } });
            if (!d) break;
            var best = null, bs = 0, bq = null;
            for (var i = 0; i < n; i++) {
                var s = w[i];
                if (s === d || s.free < 1) continue;
                var q = load(s, d), t = sum(q);
                if (t < d.min) continue;
                var score = t / (Math.hypot(s.v.x - d.v.x, s.v.y - d.v.y) + 3);
                if (score > bs) { bs = score; best = s; bq = q; }
            }
            if (!best) { d.done = true; continue; }
            var mer = Math.ceil(sum(bq) / CARRY);
            best.free -= mer;
            RES.forEach(function (r) { best.give[r] -= bq[r]; best.out[r] += bq[r]; d.need[r] -= bq[r]; d.in[r] += bq[r]; });
            list.push({ from: best.v, to: d.v, res: bq, mer: mer, dist: Math.hypot(best.v.x - d.v.x, best.v.y - d.v.y), st: '' });
        }
        return { T: T, list: list, w: w, later: later };
    }

    /* ================= Laden ================= */
    var P = null, V = null, view = 'plan', busyLoad = false, sending = false, loadedAt = 0, warn = [], loadErr = '';
    function groupName(html) {
        if (!game_data.group_id || String(game_data.group_id) === '0') return '';
        var el = parse(html).querySelector('strong.group-menu-item');
        var t = el ? el.textContent.replace(/[\[\]><]/g, '').trim() : '';
        return /^(alle|all)$/i.test(t) ? '' : (t || 'gewählte Dorfgruppe');
    }
    var group = '';
    function reload() {
        if (busyLoad || sending) return;
        busyLoad = true; P = null; loadErr = ''; warn = []; view = 'plan'; render();
        var ov = base + 'screen=overview_villages&page=-1&mode=';
        var incHtml;
        gameGet(ov + 'trader&type=inc').then(function (h) {
            if (!/overview_menu|trades_table|overview_villages/.test(h)) throw new Error('Transportübersicht nicht erkannt');
            incHtml = h;
            return gameGet(ov + 'prod');
        }).then(function (h) {
            V = readVillages(h); group = groupName(h);
            var own = {}; V.forEach(function (v) { own[v.id] = 1; });
            var incoming = readIncoming(incHtml, own);
            if (incoming.unread) warn.push(incoming.unread + ' eingehende Transporte waren nicht lesbar und fehlen in der Rechnung.');
            if (incoming.rows >= 1000) warn.push('Sehr viele Transporte unterwegs – womöglich zeigt das Spiel nicht alle auf einer Seite.');
            V.forEach(function (v) { if (incoming.inc[v.id]) v.inc = incoming.inc[v.id]; });
            P = plan(V); loadedAt = Date.now();
        }).catch(function (e) { loadErr = (e && e.message) || 'Unbekannter Fehler'; }).then(function () { busyLoad = false; render(); });
    }

    /* ================= Meldung an Sentinel ================= */
    /* Nur wenn Sentinel auf diesem Gerät eingerichtet ist; geht an den eigenen Server, nie ans Spiel. Was nicht ankommt, wird nachgeholt. */
    var TRQ = 'merchant_sentq', trBusy = false;
    function trLoad() { try { return JSON.parse(localStorage.getItem(TRQ) || '[]') || []; } catch (e) { return []; } }
    function trSave(a) { try { localStorage.setItem(TRQ, JSON.stringify(a.slice(-200))); } catch (e) {} }
    function trFlush() {
        var u = null, list = trLoad();
        try { u = localStorage.getItem('sentinel_fg_url'); } catch (e) {}
        if (!u) { if (list.length) trSave([]); return; }
        if (!list.length || trBusy || typeof fetch !== 'function') return;
        trBusy = true;
        var ids = list.map(function (x) { return x.uid; });
        fetch(u.replace('/api/fg_cmds', '/api/tr_sent'), { method: 'POST', headers: { 'Content-Type': 'text/plain' }, keepalive: true,
            body: JSON.stringify({ world: game_data.world, t: list }) })
            .then(function (r) { if (!r.ok) throw new Error(r.status); trSave(trLoad().filter(function (x) { return ids.indexOf(x.uid) < 0; })); trBusy = false; if (trLoad().length) trFlush(); })
            .catch(function () { trBusy = false; });
    }
    function trReport(t) {
        var a = trLoad();
        a.push({ uid: Date.now().toString(36) + Math.random().toString(36).slice(2, 7), at: Math.round(Date.now() / 1000), src: t.from.coord, dst: t.to.coord,
            src_name: t.from.name, dst_name: t.to.name, merchants: t.mer, res: { wood: t.res.wood, stone: t.res.stone, iron: t.res.iron } });
        trSave(a); trFlush();
    }
    trFlush();

    /* ================= Abschicken ================= */
    function nextIdx() { for (var i = 0; i < P.list.length; i++) if (!P.list[i].st) return i; return -1; }
    function send(i) {
        if (!P || sending || busyLoad || i < 0) return;
        var t = P.list[i], over = false;
        if (!t || t.st) return;
        sending = true; t.st = 'run'; render();
        function end(st, msg) {
            if (over) return;
            over = true; clearTimeout(timer); sending = false; t.st = st; t.msg = msg || '';
            if (st === 'ok') { loadedAt = Date.now(); try { trReport(t); } catch (e) {} } else toast(msg);
            render();
        }
        var timer = setTimeout(function () { end('fail', 'Keine Antwort vom Spiel – bitte im Marktplatz prüfen'); }, WAIT);
        setTimeout(function () {   /* zu schnell geklickt: kurz warten statt den Klick zu verschlucken */
        lastReq = Date.now();
        TribalWars.post('market', { ajaxaction: 'map_send', village: t.from.id },
            { target_id: t.to.id, wood: t.res.wood, stone: t.res.stone, iron: t.res.iron },
            function (r) { if (r && r.error) end('fail', String(r.error)); else end('ok'); },
            function (e) { end('fail', typeof e === 'string' && e ? e : 'Vom Spiel abgelehnt'); });
        }, Math.max(0, lastReq + GAP - Date.now()));
    }

    /* ================= Oberfläche (Sentinel-Optik) ================= */
    var CSS = '#sw{--gold:#D9A441;--goldhi:#FFD47A;--bronze:#A87537;--ink:#F7F1E7;--muted:#B8AA96;--line:rgba(217,164,65,.16);--line2:rgba(217,164,65,.30);--rule:rgba(247,241,231,.07);--ok:#27C879;--bad:#D94B45;--badt:#F07B74;' +
        'position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,.62);display:flex;align-items:flex-start;justify-content:center;overflow:auto;padding:24px 10px 0;color:var(--ink);font:14px/1.45 Inter,system-ui,-apple-system,"Segoe UI",sans-serif;font-variant-numeric:tabular-nums;text-align:left}' +
        '#sw *{box-sizing:border-box}#sw :where(div,b,i,small,em,button){margin:0;font-style:normal;text-shadow:none;min-width:0}' +
        '#sw .w{position:relative;isolation:isolate;width:100%;max-width:800px;border-radius:18px;box-shadow:0 0 0 1px rgba(217,164,65,.10),0 24px 60px -18px rgba(0,0,0,.9);background:radial-gradient(900px 300px at 75% -12%,rgba(217,164,65,.16),transparent 60%),linear-gradient(180deg,#1A1410 0%,#0B0B10 42%)}' +
        '#sw .w::before{content:"";position:absolute;inset:0;border-radius:inherit;padding:1px;background:linear-gradient(145deg,rgba(255,212,122,.55),rgba(168,117,55,.25) 35%,rgba(73,50,31,.35) 65%,rgba(217,164,65,.45));pointer-events:none;-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask-composite:exclude}' +
        '#sw .top{display:flex;align-items:center;gap:10px;padding:16px 18px 12px}' +
        '#sw .crest{width:30px;height:30px;flex:none;border-radius:9px;display:grid;place-items:center;color:var(--goldhi);font-size:16px;border:1px solid var(--line2);background:radial-gradient(circle at 35% 30%,rgba(255,212,122,.28),rgba(73,50,31,.35) 70%)}' +
        '#sw .ttl{font:700 22px/1.1 Cinzel,"Times New Roman",serif;letter-spacing:.06em;background:linear-gradient(180deg,var(--goldhi),var(--gold) 55%,var(--bronze));-webkit-background-clip:text;background-clip:text;color:transparent}' +
        '#sw .sub{color:var(--muted);font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
        '#sw .ico{margin-left:auto;display:flex;gap:6px;flex:none}#sw .ico button{width:36px;height:36px;padding:0;border-radius:50%;color:var(--ink);cursor:pointer;font-size:15px;border:1px solid var(--rule);background:rgba(0,0,0,.25)}#sw .ico button:hover{border-color:var(--gold);color:var(--goldhi)}' +
        '#sw .body{padding:0 18px 16px}' +
        '#sw .cards{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}' +
        '#sw .card,#sw .list{border-radius:14px;background:linear-gradient(160deg,#232129,#1B1A20 60%,#15151B);box-shadow:0 0 0 1px var(--line)}' +
        '#sw .card{padding:11px 13px}#sw .card small{display:block;color:var(--muted);font-size:12px}#sw .card b{display:block;font-size:22px;line-height:1.3;font-weight:700;color:var(--goldhi)}' +
        '#sw .k{display:flex;justify-content:space-between;gap:4px;font-size:12.5px;line-height:1.6;color:var(--muted);white-space:nowrap}#sw .k span{overflow:hidden;text-overflow:ellipsis}#sw .k em{color:var(--ink);font-weight:600}#sw .k.goal{margin-top:5px;padding-top:5px;border-top:1px solid var(--line)}#sw .k.goal em{color:var(--goldhi)}' +
        '#sw .info{display:flex;align-items:center;gap:6px 16px;flex-wrap:wrap;margin:14px 0 10px;color:var(--muted);font-size:13px}#sw .info b{color:var(--ink);font-weight:600}' +
        '#sw .tabs{margin-left:auto;display:inline-flex;border:1px solid var(--line2);border-radius:10px;overflow:hidden}#sw .tabs button{border:0;margin:0;padding:7px 13px;background:rgba(0,0,0,.25);color:var(--ink);font:13px Inter,sans-serif;cursor:pointer}#sw .tabs button.on{background:linear-gradient(180deg,var(--goldhi),var(--gold));color:#1A1206;font-weight:600}' +
        '#sw .list{overflow:hidden}' +
        '#sw .r{display:grid;grid-template-columns:minmax(0,1fr) 14px minmax(0,1fr) 226px 48px;gap:8px;align-items:center;padding:9px 14px;border-bottom:1px solid var(--rule);cursor:pointer}#sw .r:last-child{border-bottom:0}#sw .r:hover{background:rgba(217,164,65,.05)}' +
        '#sw .n{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#sw .n i{color:var(--muted);font-size:11.5px;margin-left:6px}#sw .ar{color:var(--gold)}' +
        '#sw .q{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;font-size:12.5px;white-space:nowrap}#sw .q .z{opacity:.28}#sw .q .up{color:var(--ok)}#sw .q .dn{color:var(--goldhi)}#sw .q small{display:block;font-size:11px;color:var(--muted)}' +
        '#sw .icon.header{vertical-align:-3px;margin-right:3px;transform:scale(.85)}#sw .d{text-align:right;color:var(--muted);font-size:12px}' +
        '#sw .r.next{background:rgba(217,164,65,.09);box-shadow:inset 3px 0 0 var(--gold)}#sw .r.ok{opacity:.5;cursor:default}#sw .r.ok .a::before{content:"✓ ";color:var(--ok)}#sw .r.skip{opacity:.4}#sw .r.skip .n{text-decoration:line-through}#sw .r.run{opacity:.7}' +
        '#sw .r.fail{background:rgba(217,75,69,.10);box-shadow:inset 3px 0 0 var(--bad)}#sw .r .err{grid-column:1/-1;color:var(--badt);font-size:12px}' +
        '#sw .r.v{grid-template-columns:minmax(0,1fr) 270px;cursor:default}' +
        '#sw .foot{display:flex;align-items:center;gap:12px;position:sticky;bottom:0;background:linear-gradient(180deg,rgba(11,11,16,0),#0B0B10 30%);padding:18px 0 4px}#sw .foot span{color:var(--muted);font-size:12.5px}' +
        '#sw .go{flex:none;font:600 15px Inter,sans-serif;padding:11px 0;width:210px;border-radius:11px;border:1px solid var(--gold);color:#1A1206;background:linear-gradient(180deg,var(--goldhi),var(--gold) 60%,var(--bronze));box-shadow:inset 0 1px 0 rgba(255,255,255,.25);cursor:pointer}#sw .go:hover{filter:brightness(1.08)}#sw .go.dim{opacity:.75}' +
        '#sw button:focus-visible{outline:2px solid var(--goldhi);outline-offset:2px}' +
        '#sw .msg{padding:26px 4px;color:var(--muted)}#sw .msg b{display:block;color:var(--ink);font-size:16px;margin-bottom:4px}#sw .note{color:var(--muted);font-size:12.5px;margin:0 0 10px}#sw .warn{color:var(--badt);font-size:12.5px;margin:0 0 10px}' +
        '#sw-toast{position:fixed;left:50%;top:18px;transform:translateX(-50%);max-width:90vw;background:#232129;border:1px solid rgba(217,164,65,.30);color:#F7F1E7;padding:10px 16px;border-radius:12px;font:13px Inter,sans-serif;z-index:100000}' +
        '@media(max-width:640px){#sw{padding:0}#sw .foot{bottom:100px}#sw .foot::after{content:"";position:absolute;left:0;right:0;top:100%;height:100px;background:#0B0B10}#sw .w{border-radius:0;min-height:100%;padding-bottom:100px}#sw .top,#sw .body{padding-left:12px;padding-right:12px}#sw .cards{gap:6px}#sw .card{padding:9px 8px}#sw .card b{font-size:16px}#sw .card small{font-size:11px}#sw .k{font-size:11px;gap:2px;letter-spacing:-.01em}' +
        '#sw .r{grid-template-columns:minmax(0,1fr) 14px minmax(0,1fr);padding:10px 12px}#sw .r .q{grid-column:1/-1}#sw .r .d,#sw .n i{display:none}#sw .r.v{grid-template-columns:minmax(0,1fr)}#sw .foot{padding-bottom:calc(8px + env(safe-area-inset-bottom))}#sw .foot span{display:none}#sw .go{width:100%}}';

    function toast(t) { $('#sw-toast').remove(); var el = $('<div id="sw-toast">').text(t).appendTo('body'); clearTimeout(toast.t); toast.t = setTimeout(function () { el.remove(); }, 4500); }
    function nm(v, c) { return '<div class="n ' + (c || '') + '" title="' + esc(v.name + ' (' + v.coord + ')') + '">' + esc(v.name) + '<i>' + v.coord + '</i></div>'; }

    function planHtml() {
        var nx = nextIdx();
        return P.list.map(function (t, i) {
            return '<div class="r ' + (t.st || (i === nx ? 'next' : '')) + '" data-i="' + i + '">' + nm(t.from, 'a') + '<div class="ar">→</div>' + nm(t.to) +
                '<div class="q">' + RES.map(function (r) { return '<div class="' + (t.res[r] ? '' : 'z') + '">' + icon(r) + fmt(t.res[r]) + '</div>'; }).join('') + '</div>' +
                '<div class="d" title="Entfernung in Feldern">' + t.dist.toFixed(1).replace('.', ',') + '</div>' +
                (t.st === 'fail' ? '<div class="err">' + esc(t.msg) + ' – antippen, um es nochmal zu versuchen</div>' : '') + '</div>';
        }).join('');
    }
    function villHtml() {
        var delta = {};   /* nur, was wirklich verschickt wird oder wurde */
        P.list.forEach(function (t) {
            if (t.st === 'skip' || t.st === 'fail') return;
            [[t.from.id, -1], [t.to.id, 1]].forEach(function (x) { var d = delta[x[0]] = delta[x[0]] || zero(); RES.forEach(function (r) { d[r] += x[1] * t.res[r]; }); });
        });
        return P.w.slice().sort(function (a, b) { return a.v.name.localeCompare(b.v.name, 'de', { numeric: true }); }).map(function (o) {
            return '<div class="r v">' + nm(o.v) + '<div class="q">' + RES.map(function (r) {
                var df = (delta[o.v.id] || zero())[r];
                return '<div>' + icon(r) + fmt(o.v.res[r] + o.v.inc[r] + df) + '<small class="' + (df > 0 ? 'up' : df < 0 ? 'dn' : '') + '">' + (df > 0 ? '+' : '') + (df ? fmt(df) : '–') + '</small></div>';
            }).join('') + '</div></div>';
        }).join('');
    }
    function bodyHtml() {
        if (busyLoad) return '<div class="msg">Lese Transporte und Dörfer …</div>';
        if (loadErr) return '<div class="msg"><b>' + esc(loadErr) + '</b>Mit ↻ oben nochmal versuchen. Es wurde nichts verschickt.</div>';
        if (!P) return '';
        var L = P.list, act = L.filter(function (t) { return t.st !== 'skip'; }), ok = L.filter(function (t) { return t.st === 'ok'; }).length, nx = nextIdx();
        var fail = L.filter(function (t) { return t.st === 'fail'; }).length;
        var h = '<div class="cards">' + RES.map(function (r) {
            var have = 0, inc = 0; V.forEach(function (v) { have += v.res[r]; inc += v.inc[r]; });
            function row(l, n, c, t) { return '<div class="k ' + (c || '') + '" title="' + t + '"><span>' + l + '</span><em>' + n + '</em></div>'; }
            return '<div class="card"><small>' + icon(r) + RES_DE[r] + ' gesamt</small><b>' + fmt(have + inc) + '</b>' +
                row('vor Ort', fmt(have), '', 'Liegt gerade in den Speichern') +
                row('unterwegs', '+' + fmt(inc), '', 'Transporte, die noch in diesen Dörfern ankommen') +
                row('Ø jetzt', fmt((have + inc) / V.length), '', 'Durchschnitt je Dorf, mit Transporten unterwegs') +
                row('Ø Ziel', fmt(P.T[r]), 'goal', 'Auf diesen Stand wird jedes Dorf gebracht; kleine Speicher höchstens bis 90 %') + '</div>';
        }).join('') + '</div>';
        /* Bedarf, der offen bleibt, weil Händler fehlen */
        var open = 0; P.w.forEach(function (o) { if (o.done) open += sum(o.need); });
        var w = warn.slice();
        var later = Math.min(open, P.later), stuck = open - later;
        if (stuck >= CARRY) w.push(fmt(stuck) + ' Rohstoffe Bedarf bleiben offen: nicht genug freie Händler oder nur Kleinstmengen.');
        var note = later >= CARRY ? fmt(later) + ' Rohstoffe lassen sich erst verteilen, wenn die Transporte unterwegs angekommen sind.' : '';
        h += '<div class="info"><div><b>' + L.length + '</b> ' + (L.length === 1 ? 'Transport' : 'Transporte') + '</div><div><b>' + fmt(act.reduce(function (a, t) { return a + sum(t.res); }, 0)) + '</b> Rohstoffe</div><div><b>' +
            fmt(act.reduce(function (a, t) { return a + t.mer; }, 0)) + '</b> Händler</div>' +
            '<div class="tabs"><button type="button" data-t="plan" class="' + (view === 'plan' ? 'on' : '') + '">Transporte</button><button type="button" data-t="vill" class="' + (view === 'vill' ? 'on' : '') + '">Dörfer danach</button></div></div>';
        h += w.map(function (t) { return '<div class="warn">' + esc(t) + '</div>'; }).join('');
        if (note) h += '<div class="note">' + note + '</div>';
        if (view === 'vill') h += '<div class="list">' + villHtml() + '</div>';
        else if (!L.length) h += '<div class="msg"><b>' + (open ? 'Gerade geht nichts' : 'Alles ausgeglichen') + '</b>' + (open ? 'Später nochmal öffnen, wenn Transporte angekommen oder Händler zurück sind.' : 'Kein Transport lohnt sich im Moment.') + '</div>';
        else h += '<div class="list">' + planHtml() + '</div>';
        if (L.length) h += '<div class="foot">' + (nx >= 0 || sending
            ? '<button type="button" class="go' + (sending ? ' dim' : '') + '" id="sw-go">Abschicken (' + (ok + fail + 1) + '/' + act.length + ')</button><span>oder Enter – je Klick ein Transport. Zeile antippen = auslassen.</span>'
            : '<button type="button" class="go" id="sw-done">Fertig</button><span>' + ok + ' abgeschickt' + (fail ? ', ' + fail + ' fehlgeschlagen' : '') + '</span>') + '</div>';
        return h;
    }
    function render() {
        var el = $('#sw'); if (!el.length) return;
        var keep = el.scrollTop();
        el.find('.sub').text(V && P ? V.length + ' Dörfer' + (group ? ' · Gruppe ' + group : '') : 'by Maltox');
        el.find('.body').html(bodyHtml());
        el.scrollTop(keep);
    }
    function go() {
        if (!P || sending) return;
        var i = nextIdx(); if (i < 0) return;
        if (Date.now() - loadedAt > OLD) { toast('Plan war älter als 10 Minuten – neu berechnet'); reload(); return; }
        send(i);
    }
    function close() { $('#sw').remove(); $(document).off('.merchant'); }
    function open() {
        if (!$('#sw-css').length) $('<style id="sw-css">').text(CSS).appendTo('head');
        if (!$('#sw-font').length) $('<link id="sw-font" rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Cinzel:wght@600;700&family=Inter:wght@400;500;600;700&display=swap">').appendTo('head');
        if ($('#sw').length) return;
        var $w = $('<div id="sw"><div class="w" role="dialog" aria-label="Merchant"><div class="top"><div class="crest">⚖</div><div class="ttl">Merchant</div><div class="sub"></div>' +
            '<div class="ico"><button type="button" id="sw-re" title="Neu berechnen" aria-label="Neu berechnen">↻</button><button type="button" id="sw-x" title="Schließen" aria-label="Schließen">✕</button></div></div><div class="body"></div></div></div>').appendTo('body');
        $w.on('click', function (e) { if (e.target === this) close(); });
        $w.on('click', '#sw-x,#sw-done', close);
        $w.on('click', '#sw-re', reload);
        $w.on('click', '#sw-go', go);
        $w.on('click', '[data-t]', function () { view = $(this).attr('data-t'); render(); });
        $w.on('click', '.r[data-i]', function () {
            var t = P && P.list[+$(this).attr('data-i')];
            if (!t || t.st === 'ok' || t.st === 'run') return;
            t.st = t.st ? '' : 'skip'; render();
        });
        $(document).off('.merchant').on('keydown.merchant', function (e) {
            if (e.key === 'Escape') { close(); return; }
            if (e.key !== 'Enter') return;
            var a = document.activeElement;
            if (a && (/INPUT|TEXTAREA|SELECT/.test(a.tagName) || (a.id !== 'sw-go' && $(a).closest('#sw button').length))) return;
            e.preventDefault();
            if (!(e.originalEvent || e).repeat) go();   /* gedrückt halten zählt nur einmal */
        });
        reload();
    }

    window.__merchant = { open: open, version: VERSION, _t: { plan: plan, readVillages: readVillages, readIncoming: readIncoming, level: level } };
    open();
})();
