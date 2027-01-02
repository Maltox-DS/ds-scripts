// ==UserScript==
// @name         SD-Helfer by Maltox
// @namespace    https://github.com/Maltox-DS/ds-scripts
// @version      2.0.1
// @icon         https://raw.githubusercontent.com/Maltox-DS/ds-scripts/main/warden-logo.png
// @description  Stammesdeff aus dem Forum: Pakete anteilig verteilen, Massen-Unterstützungen öffnen und Truppen vorauswählen. Lädt sich selbst immer im neuesten Stand.
// @author       Maltox
// @match        https://*.die-staemme.de/game.php*
// @match        https://*.die-staemme.de/forum.php*
// @grant        GM_xmlhttpRequest
// @connect      api.github.com
// @run-at       document-end
// @downloadURL  https://raw.githubusercontent.com/Maltox-DS/ds-scripts/main/sdHelfer.user.js
// @updateURL    https://raw.githubusercontent.com/Maltox-DS/ds-scripts/main/sdHelfer.user.js
// ==/UserScript==

/*
 * Nur ein Lader: Der eigentliche Code liegt in sdHelfer.js im Repo. Der Lader fragt (höchstens alle 5 Minuten) bei GitHub
 * nach dem neuesten Stand und lädt genau diesen – Tampermonkey muss für neue Versionen nicht mehr aktualisiert werden.
 * Läuft nur im Forum und auf der Massen-Unterstützung.
 */
(function () {
  'use strict';
  var REPO = 'Maltox-DS/ds-scripts', FILE = 'sdHelfer.js', KEY = 'sdh_sha';
  var q = location.search;
  var forum = /forum\.php/.test(location.pathname) || /[?&]screen=forum\b/.test(q);
  var call = /[?&]screen=place\b/.test(q) && /[?&]mode=call\b/.test(q) && /[?&]sdh=/.test(q);
  if (!forum && !call) return;

  function inject(ref) {
    var s = document.createElement('script');
    s.src = 'https://cdn.jsdelivr.net/gh/' + REPO + '@' + ref + '/' + FILE;
    s.async = true;
    (document.head || document.documentElement).appendChild(s);
  }
  var cached = null;
  try { cached = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { /* egal */ }
  if (cached && cached.sha && Date.now() - cached.t < 5 * 60 * 1000) { inject(cached.sha); return; }
  function fallback() { inject(cached && cached.sha ? cached.sha : 'main'); }
  GM_xmlhttpRequest({
    method: 'GET',
    url: 'https://api.github.com/repos/' + REPO + '/commits/main',
    headers: { Accept: 'application/vnd.github.sha' },
    timeout: 4000,
    onload: function (r) {
      var sha = r.status === 200 ? String(r.responseText).trim() : '';
      if (!/^[0-9a-f]{40}$/.test(sha)) { fallback(); return; }
      try { localStorage.setItem(KEY, JSON.stringify({ sha: sha, t: Date.now() })); } catch (e) { /* egal */ }
      inject(sha);
    },
    onerror: fallback,
    ontimeout: fallback
  });
})();
