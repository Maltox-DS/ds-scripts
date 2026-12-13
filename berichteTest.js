/*
 * Berichte-Test (Schnellleiste) – by Maltox
 * Prüft, ob ein Skript in der Stämme-App die Berichte abrufen kann.
 * Liest NUR: höchstens 2 Seiten (Berichtsliste + optional ein einzelner Bericht).
 * Speichert und sendet nichts – das Ergebnis wird nur angezeigt (zum Kopieren).
 *
 * Schnellleiste:
 * javascript:$.getScript('https://maltox-ds.github.io/ds-scripts/berichteTest.js');void(0);
 */
(async function () {
  'use strict';
  const W = window;
  if (W.__berichteTestLaeuft) return;
  W.__berichteTestLaeuft = true;

  const gd = W.game_data || {};
  const village = (gd.village && gd.village.id) || '';
  const mobile = !!(document.getElementById('mobileHeader') || (gd.device && /app|mobile/i.test(gd.device)) || /DSApp|Tribal/i.test(navigator.userAgent));
  const out = [];
  const log = (s) => { out.push(s); render(); };

  // ---------- Anzeige ----------
  const box = document.createElement('div');
  box.style.cssText = 'position:fixed;inset:0;z-index:2147483646;background:rgba(0,0,0,.55);display:flex;align-items:flex-start;justify-content:center;padding:40px 10px;overflow:auto';
  box.innerHTML = `<div style="background:#f4e4bc;border:2px solid #7d510f;border-radius:8px;max-width:560px;width:100%;padding:12px 14px;font:14px/1.45 Verdana,Arial,sans-serif;color:#2b1d0e;box-shadow:0 6px 30px rgba(0,0,0,.5)">
    <div style="display:flex;align-items:center;gap:8px;margin-bottom:8px">
      <b style="font-size:16px">📜 Berichte-Test</b>
      <span style="margin-left:auto;font-size:12px;color:#6b5434">liest nur, speichert nichts</span>
    </div>
    <pre id="bt_out" style="white-space:pre-wrap;word-break:break-word;background:#fff8e6;border:1px solid #c9a96b;border-radius:5px;padding:8px;margin:0 0 10px;max-height:60vh;overflow:auto;font:12px/1.4 Menlo,Consolas,monospace"></pre>
    <div style="display:flex;gap:8px;flex-wrap:wrap">
      <button id="bt_detail" class="btn" style="display:none">Einen Bericht öffnen (+1 Abruf)</button>
      <button id="bt_copy" class="btn">Ergebnis kopieren</button>
      <button id="bt_close" class="btn">Schließen</button>
    </div></div>`;
  document.body.appendChild(box);
  const pre = box.querySelector('#bt_out');
  function render() { pre.textContent = out.join('\n'); }
  box.querySelector('#bt_close').onclick = () => { box.remove(); W.__berichteTestLaeuft = false; };
  box.querySelector('#bt_copy').onclick = async () => {
    const txt = out.join('\n');
    try { await navigator.clipboard.writeText(txt); box.querySelector('#bt_copy').textContent = '✓ kopiert'; }
    catch (_) {
      const ta = document.createElement('textarea'); ta.value = txt; ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
      document.body.appendChild(ta); ta.focus(); ta.select();
      try { document.execCommand('copy'); box.querySelector('#bt_copy').textContent = '✓ kopiert'; } catch (__) { box.querySelector('#bt_copy').textContent = 'Kopieren ging nicht – Text markieren'; }
      ta.remove();
    }
  };

  // ---------- Hilfen ----------
  const clean = (s) => String(s || '').replace(/\s+/g, ' ').trim();
  const file = (src) => String(src || '').split('?')[0].split('/').slice(-2).join('/');
  function botCheck(doc) {
    return !!(doc.querySelector('#botprotection_quest, #bot_check, .bot-protection-row, [data-bot-protection]') ||
      /Botschutz|bot protection|captcha/i.test((doc.getElementById('content_value') || doc.body || {}).textContent || ''));
  }
  async function get(params) {
    const url = '/game.php?' + new URLSearchParams(Object.assign(village ? { village } : {}, params)).toString();
    const t0 = Date.now();
    const r = await fetch(url, { credentials: 'include' });
    const html = await r.text();
    const doc = new DOMParser().parseFromString(html, 'text/html');
    return { r, html, doc, ms: Date.now() - t0, url };
  }

  log(`Gerät: ${mobile ? 'App / mobil' : 'Browser'} · Welt ${gd.world || '?'} · Seite ${gd.screen || '?'}`);
  log(`UA: ${navigator.userAgent.slice(0, 90)}`);
  log('');

  // ---------- 1. Berichtsliste ----------
  let list;
  try {
    log('1) Berichtsliste abrufen …');
    list = await get({ screen: 'report', mode: 'all' });
  } catch (e) {
    log('   ✗ Abruf fehlgeschlagen: ' + e); return;
  }
  const { r, doc } = list;
  log(`   HTTP ${r.status}${r.redirected ? ' (umgeleitet → ' + r.url.replace(location.origin, '') + ')' : ''} · ${Math.round(list.html.length / 1024)} KB · ${list.ms} ms`);
  if (botCheck(doc)) { log('   ⚠ Botschutz auf der Seite – Test abgebrochen. Bitte erst im Spiel lösen.'); return; }

  const title = clean((doc.querySelector('title') || {}).textContent);
  log(`   Seitentitel: ${title.slice(0, 60)}`);
  const table = doc.getElementById('report_list');
  log(`   Aufbau: ${table ? 'Tabelle #report_list (wie am PC)' : doc.getElementById('mobileHeader') ? 'mobile Seite (ohne #report_list)' : 'unbekannt (kein #report_list)'}`);

  // Berichte über ihre Links finden – klappt in beiden Aufbauten
  const links = [...doc.querySelectorAll('a[href*="screen=report"][href*="view="]')];
  const seen = new Set(), reports = [];
  for (const a of links) {
    const id = (a.getAttribute('href').match(/view=(\d+)/) || [])[1];
    if (!id || seen.has(id)) continue;
    seen.add(id);
    const row = a.closest('tr, li, .report-item, div') || a.parentElement;
    const icons = row ? [...row.querySelectorAll('img')].map(i => file(i.getAttribute('src')) + (i.getAttribute('title') ? ` (${clean(i.getAttribute('title'))})` : '')) : [];
    const when = row ? (clean(row.textContent).match(/\d{1,2}\.\d{1,2}\.\d{2,4}\s+\d{1,2}:\d{2}|(heute|gestern)[^\d]{0,10}\d{1,2}:\d{2}/i) || [''])[0] : '';
    reports.push({ id, text: clean(a.textContent || (a.querySelector('.quickedit-label') || {}).textContent), icons, when });
  }
  log(`   Gefundene Berichte auf Seite 1: ${reports.length}`);
  const pages = doc.querySelectorAll('a.paged-nav-item, .paged-nav-item, select[name="page"] option');
  if (pages.length) log(`   Weitere Seiten: ${pages.length}`);
  log('');

  if (!reports.length) {
    log('✗ Keine Berichte in der Seite selbst – die App lädt die Liste vermutlich nach.');
    log('');
    // Spurensuche: wohin lädt die Seite die Berichte nach?
    const html = list.html.replace(/&amp;/g, '&');
    const urls = [...new Set((html.match(/(?:\\?\/)?game\.php[^"'\s<>]*?report[^"'\s<>]*/g) || []).map(u => u.replace(/\\\//g, '/')))]
      .filter(u => !/mode=(attack|defense|support|trade|event|other|forwarded|public|filter|block)\b/.test(u));
    log('Adressen mit „report“ in der Seite:');
    urls.slice(0, 15).forEach(u => log('  ' + u.slice(0, 140)));
    const ajax = [...new Set((html.match(/["'](?:ajax|ajaxaction|action)["']?\s*[:=,]\s*["'][\w-]+["']/g) || []))];
    if (ajax.length) log('Ajax-Hinweise: ' + ajax.slice(0, 10).join(' · '));
    log('');
    log('Skripte, die mit Berichten zu tun haben:');
    const scripts = [...doc.querySelectorAll('script')].map(x => x.textContent).filter(t => /report/i.test(t) && !/topNav\.setMenu/.test(t));
    scripts.slice(0, 4).forEach((t, i) => log(`--- Skript ${i + 1} (${t.length} Zeichen) ---\n` + clean(t).slice(0, 900)));
    const c = doc.getElementById('content_value') || doc.querySelector('#content, .content, main') || doc.body;
    log('');
    log('Seiteninhalt ohne Skripte (Ausschnitt):');
    const cc = c.cloneNode(true); cc.querySelectorAll('script, style').forEach(x => x.remove());
    log(clean(cc.innerHTML).slice(0, 1500));
    log('');
    log('Bausteine mit Kennung: ' + [...new Set([...doc.querySelectorAll('[id]')].map(e => e.id))].filter(x => /report|list|content|mds/i.test(x)).slice(0, 20).join(', '));
    return;
  }

  log('Die ersten Berichte (Symbole = Punkt / Beute):');
  reports.slice(0, 8).forEach((x, i) => {
    log(`${i + 1}. ${x.text.slice(0, 80)}${x.when ? ' · ' + x.when : ''}`);
    if (x.icons.length) log('   ' + x.icons.slice(0, 4).join(' · '));
  });
  const haul = reports.flatMap(x => x.icons).filter(i => /max_loot|loot/i.test(i));
  log('');
  log(haul.length ? `Beute-Symbole erkannt: ${haul.length} (z. B. ${haul[0]})` : 'Beute-Symbole: keine erkannt');
  log('');
  log('✓ Berichtsliste ist für Skripte erreichbar.');

  // ---------- 2. optional: ein einzelner Bericht ----------
  const btn = box.querySelector('#bt_detail');
  btn.style.display = '';
  btn.onclick = async () => {
    btn.disabled = true;
    const id = reports[0].id;
    log('');
    log(`2) Bericht ${id} öffnen …`);
    try {
      const d = await get({ screen: 'report', mode: 'all', view: id });
      log(`   HTTP ${d.r.status} · ${Math.round(d.html.length / 1024)} KB · ${d.ms} ms`);
      if (botCheck(d.doc)) { log('   ⚠ Botschutz – abgebrochen.'); return; }
      const res = d.doc.getElementById('attack_results') || d.doc.querySelector('#attack_info_att, .report_ReportAttack, table.vis');
      const loot = d.doc.querySelector('#attack_results');
      log(`   Aufbau: ${d.doc.getElementById('attack_info_att') ? 'Kampfbericht wie am PC' : res ? 'anderer Aufbau' : 'kein Kampfbericht erkannt'}`);
      if (loot) log('   Beute-Zeile: ' + clean(loot.textContent).slice(0, 160));
      const att = d.doc.getElementById('attack_info_att_units');
      if (att) log('   Angreifer-Truppen: ' + clean(att.textContent).slice(0, 160));
      if (!loot && !att) log('   Ausschnitt: ' + clean((d.doc.getElementById('content_value') || d.doc.body).textContent).slice(0, 400));
      log('✓ Einzelner Bericht ist für Skripte erreichbar.');
    } catch (e) { log('   ✗ Abruf fehlgeschlagen: ' + e); }
  };
})();
