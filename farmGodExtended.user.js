// ==UserScript==
// @name         FarmGod Extended – Autostart
// @namespace    https://github.com/Maltox-DS/ds-scripts
// @version      1.0.0
// @description  Öffnet FarmGod Extended automatisch, wenn der Farm-Assistent über das Skript aufgerufen wurde (ein Klick statt zwei).
// @author       Maltox
// @match        https://*.die-staemme.de/game.php*
// @grant        none
// @run-at       document-idle
// @updateURL    https://maltox-ds.github.io/ds-scripts/farmGodExtended.user.js
// @downloadURL  https://maltox-ds.github.io/ds-scripts/farmGodExtended.user.js
// ==/UserScript==

(function () {
  'use strict';

  const params = new URLSearchParams(window.location.search);

  // Nur reagieren, wenn FarmGod selbst auf den Farm-Assistenten weitergeleitet hat
  if (params.get('screen') !== 'am_farm' || params.get('fgx') !== '1') return;

  // Markierung aus der Adresse entfernen, damit ein Neuladen FarmGod nicht erneut öffnet
  params.delete('fgx');
  const cleanUrl =
    window.location.pathname + '?' + params.toString() + window.location.hash;
  window.history.replaceState(null, '', cleanUrl);

  // Kein zusätzlicher Request an den Spielserver – nur das Skript von GitHub Pages
  if (typeof window.$ === 'function' && typeof window.$.getScript === 'function') {
    window.$.getScript(
      'https://maltox-ds.github.io/ds-scripts/farmGodExtended.js'
    );
  }
})();
