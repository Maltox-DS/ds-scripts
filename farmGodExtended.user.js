// ==UserScript==
// @name         FarmGod Extended / FarmPilot – Autostart
// @namespace    https://github.com/Maltox-DS/ds-scripts
// @version      1.1.0
// @description  Öffnet FarmGod Extended bzw. FarmPilot automatisch, wenn der Farm-Assistent über das Skript aufgerufen wurde (ein Klick statt zwei).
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
  if (params.get('screen') !== 'am_farm') return;

  // fgx=1: von FarmGod Extended weitergeleitet, fpx=1: von FarmPilot
  const scripts = {
    fgx: 'https://maltox-ds.github.io/ds-scripts/farmGodExtended.js',
    fpx: 'https://maltox-ds.github.io/ds-scripts/farmPilot.js',
  };
  const key = Object.keys(scripts).find((k) => params.get(k) === '1');
  if (!key) return;

  // Markierung aus der Adresse entfernen, damit ein Neuladen das Skript nicht erneut öffnet
  params.delete(key);
  const cleanUrl =
    window.location.pathname + '?' + params.toString() + window.location.hash;
  window.history.replaceState(null, '', cleanUrl);

  // Kein zusätzlicher Request an den Spielserver – nur das Skript von GitHub Pages
  if (typeof window.$ === 'function' && typeof window.$.getScript === 'function') {
    window.$.getScript(scripts[key]);
  }
})();
