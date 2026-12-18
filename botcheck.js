/* Handy-Botcheck by Maltox – nur zum Auslesen der Seite.
   Schickt nichts ab und macht keine Anfrage an den Spielserver.
   v2: sucht zusätzlich nach Elementen an der Stelle oben rechts (dort sitzt am Handy
   der „B“-Knopf), nach kleinen Elementen mit dem Text „B“ und nach Spuren des
   Bot-Schutzes in den Spieldaten. */
(function () {
  'use strict';

  function describe(el) {
    var s = el.tagName.toLowerCase();
    if (el.id) s += '#' + el.id;
    var cls = typeof el.className === 'string' ? el.className.trim() : '';
    if (cls) s += '.' + cls.split(/\s+/).slice(0, 4).join('.');
    if (el.tagName === 'IFRAME') s += '  src=' + String(el.src || '').slice(0, 70);
    var txt = (el.innerText || el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 30);
    if (txt) s += '  „' + txt + '“';
    var cs = window.getComputedStyle(el);
    s += '  [' + cs.position + ']';
    if (cs.display === 'none' || cs.visibility === 'hidden') s += '  (versteckt)';
    return s;
  }

  var seen = new Set();
  var lines = [];
  function add(title, list) {
    var out = [];
    list.forEach(function (el) {
      if (!el || seen.has(el) || (el.closest && el.closest('#maltoxBotcheck'))) return;
      seen.add(el);
      out.push(describe(el));
    });
    lines.push('— ' + title + ' —');
    if (out.length) out.slice(0, 15).forEach(function (l) { lines.push(l); });
    else lines.push('(nichts)');
    lines.push('');
  }

  var all = Array.prototype.slice.call(document.querySelectorAll('body *'));

  add('Name enthält bot / captcha / quest / protect', all.filter(function (el) {
    var n = (el.id + ' ' + (typeof el.className === 'string' ? el.className : '')).toLowerCase();
    return /bot(?!tom)|captcha|quest|protect/.test(n);
  }));

  add('Eingebettete Fenster (iframe)', all.filter(function (el) { return el.tagName === 'IFRAME'; }));

  add('Kleine Elemente mit Text „B“', all.filter(function (el) {
    var t = (el.innerText || '').trim();
    if (t !== 'B' || el.children.length > 2) return false;
    var r = el.getBoundingClientRect();
    return r.width > 0 && r.width < 200;
  }));

  add('Schwebende Elemente (fixed / sticky)', all.filter(function (el) {
    var cs = window.getComputedStyle(el);
    if ((cs.position !== 'fixed' && cs.position !== 'sticky') || cs.display === 'none') return false;
    var r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && r.width < 250 && r.height < 250;
  }));

  // Was liegt oben rechts? (dort ist am Handy der „B“-Knopf)
  var pts = [];
  var w = window.innerWidth;
  [10, 30, 50, 80, 110].forEach(function (y) {
    [w - 15, w - 35, w - 55].forEach(function (x) {
      var el = document.elementFromPoint(x, y);
      if (el && pts.indexOf(el) < 0) pts.push(el);
    });
  });
  add('Element oben rechts (Stelle des „B“-Knopfs)', pts);

  // Spuren in den Spieldaten
  var data = [];
  try {
    if (window.game_data) {
      Object.keys(game_data).forEach(function (k) {
        if (/bot|captcha|protect/i.test(k)) data.push('game_data.' + k + ' = ' + JSON.stringify(game_data[k]).slice(0, 60));
      });
      if (game_data.features) Object.keys(game_data.features).forEach(function (k) {
        if (/bot|captcha|protect/i.test(k)) data.push('game_data.features.' + k + ' = ' + JSON.stringify(game_data.features[k]).slice(0, 60));
      });
    }
    Object.keys(window).forEach(function (k) {
      if (/bot|captcha/i.test(k) && !/^maltox/i.test(k)) data.push('window.' + k);
    });
  } catch (e) { data.push('Fehler beim Lesen: ' + e.message); }
  lines.push('— Spieldaten mit bot / captcha / protect —');
  if (data.length) data.slice(0, 15).forEach(function (l) { lines.push(l); });
  else lines.push('(nichts)');
  lines.push('', 'Fenster: ' + window.innerWidth + '×' + window.innerHeight + (document.getElementById('mobileHeader') ? ' · mobile Seite' : ''));

  var old = document.getElementById('maltoxBotcheck');
  if (old) old.remove();
  var box = document.createElement('div');
  box.id = 'maltoxBotcheck';
  box.style.cssText =
    'position:fixed;left:4%;right:4%;top:8%;max-height:80%;overflow:auto;z-index:2147483647;' +
    'background:#f4e4bc;border:2px solid #7d510f;border-radius:6px;padding:10px;' +
    'font:11px/1.35 monospace;color:#3e2a0c;box-shadow:0 0 12px rgba(0,0,0,.5);white-space:pre-wrap;word-break:break-all;';
  var head = document.createElement('div');
  head.style.cssText = 'font:bold 14px sans-serif;margin-bottom:6px;display:flex;justify-content:space-between;gap:8px;';
  head.innerHTML = '<span>Handy-Botcheck v2</span>';
  var close = document.createElement('button');
  close.textContent = 'Schließen';
  close.style.cssText = 'font:bold 13px sans-serif;padding:4px 10px;';
  close.onclick = function () { box.remove(); };
  head.appendChild(close);
  var body = document.createElement('div');
  body.textContent = lines.join('\n');
  box.appendChild(head);
  box.appendChild(body);
  document.body.appendChild(box);
})();
