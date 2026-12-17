/* Handy-Botcheck by Maltox – nur zum Auslesen der Seite.
   Schickt nichts ab und macht keine Anfrage an den Spielserver.
   Zeigt Elemente, die nach Bot-Rätsel aussehen, eingebettete Fenster (iframes)
   und fest positionierte Knöpfe (z. B. ein schwebender „B“-Knopf). */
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
    if (cs.display === 'none' || cs.visibility === 'hidden') s += '  (versteckt)';
    return s;
  }

  var seen = new Set();
  var lines = [];
  function add(title, list) {
    var out = [];
    list.forEach(function (el) {
      if (seen.has(el) || el.closest('#maltoxBotcheck')) return;
      seen.add(el);
      out.push(describe(el));
    });
    if (out.length) lines.push('— ' + title + ' —', ...out.slice(0, 20), '');
  }

  var all = Array.prototype.slice.call(document.querySelectorAll('body *'));

  add('Name enthält bot / captcha / quest', all.filter(function (el) {
    var n = (el.id + ' ' + (typeof el.className === 'string' ? el.className : '')).toLowerCase();
    return /bot(?!tom)|captcha|quest/.test(n);
  }));

  add('Eingebettete Fenster (iframe)', all.filter(function (el) {
    return el.tagName === 'IFRAME';
  }));

  add('Schwebende Elemente (position: fixed)', all.filter(function (el) {
    var cs = window.getComputedStyle(el);
    if (cs.position !== 'fixed' || cs.display === 'none') return false;
    var r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && r.width < 200 && r.height < 200;
  }));

  var text = lines.length ? lines.join('\n') : 'Nichts gefunden';

  var old = document.getElementById('maltoxBotcheck');
  if (old) old.remove();
  var box = document.createElement('div');
  box.id = 'maltoxBotcheck';
  box.style.cssText =
    'position:fixed;left:4%;right:4%;top:8%;max-height:80%;overflow:auto;z-index:2147483647;' +
    'background:#f4e4bc;border:2px solid #7d510f;border-radius:6px;padding:10px;' +
    'font:12px/1.4 monospace;color:#3e2a0c;box-shadow:0 0 12px rgba(0,0,0,.5);white-space:pre-wrap;word-break:break-all;';
  var head = document.createElement('div');
  head.style.cssText = 'font:bold 14px sans-serif;margin-bottom:6px;display:flex;justify-content:space-between;gap:8px;';
  head.innerHTML = '<span>Handy-Botcheck</span>';
  var close = document.createElement('button');
  close.textContent = 'Schließen';
  close.style.cssText = 'font:bold 13px sans-serif;padding:4px 10px;';
  close.onclick = function () { box.remove(); };
  head.appendChild(close);
  var body = document.createElement('div');
  body.textContent = text;
  box.appendChild(head);
  box.appendChild(body);
  document.body.appendChild(box);
})();
