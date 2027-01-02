/* Warden by Maltox – eigentlicher Code. Wird vom Tampermonkey-Lader sdHelfer.user.js (PC) bzw. über die Schnellleiste
 * (Handy/App, window.sdhSeq = 1) geladen. */

/*
 * Ablauf
 *  1. Im Stammesforum (SD-Thread mit Tabelle „ID · Dorf · Spieler · offen“) erscheint über der Tabelle der Warden-Kasten:
 *     Pakete wählen (Dual / Flex / beides), Anzahl (leer = so viele wie möglich), Reserve je Dorf, Gruppen (keine = alle).
 *  2. PC: Die Massen-Unterstützungen gehen nacheinander in Tabs auf (höchstens 4 pro Sekunde).
 *     Handy: Die Ziele werden nacheinander geöffnet, Weiter-Knopf nach dem Abschicken.
 *  3. Auf jeder Massen-Unterstützung sind Einheiten-Haken, Dorf-Haken und Anzahlen gesetzt. Abschicken drückt der Spieler.
 *
 * Regeln
 *  - Erst Dual-Pakete, Rest als Flex. Ein Paket kommt immer komplett aus EINEM Dorf; Späher sind optional.
 *  - Ziele bekommen anteilig zum Offen-Wert, jedes Dorf schickt anteilig in jedes Ziel.
 *  - Reserve je Einheit bleibt in jedem Dorf stehen.
 *  - Alle Tabs rechnen denselben Plan (der erste legt ihn fest) – kein Dorf wird doppelt verplant.
 *  - Anfragen ans Spiel nur nach einem Klick und mit Abstand.
 *  - Die Gruppe im Spiel bleibt, wie sie ist: Gruppen und Truppen kommen von Sentinel (eigener Server). Ohne Sentinel
 *    merkt sich Warden die Dörfer je Gruppe einen Tag lang und stellt nach jedem Abruf die vorherige Gruppe wieder ein.
 */
(function () {
  "use strict";
  const KEY = "sdh_plan", KCFG = "sdh_cfg", KGL = "sdh_glist", KGM = "sdh_gmem";
  const GMEM_TTL = 24 * 3600 * 1000;    // ohne Sentinel: so lange gilt die gemerkte Dorfliste einer Gruppe
  const PLAN_TTL = 30 * 60 * 1000;
  const OPEN_GAP = 260;   // ms zwischen zwei Seitenaufrufen: höchstens ~4 pro Sekunde
  const UNIT = [
    [/speer/i, "spear"], [/schwert/i, "sword"], [/axt|axtk/i, "axe"], [/bogen/i, "archer"], [/sp[äa]her/i, "spy"],
    [/leichte|lkav|\blk\b/i, "light"], [/beritten/i, "marcher"], [/schwere|skav|\bsk\b/i, "heavy"],
    [/ramm/i, "ram"], [/katapult|kata/i, "catapult"], [/paladin/i, "knight"],
  ];
  const OPTIONAL = new Set(["spy"]);
  const SEQ = !!window.sdhSeq;          // Handy/App: Ziele nacheinander statt Tabs
  const NAME = { spear: "Speer", sword: "Schwert", axe: "Axt", archer: "Bogen", spy: "Späher", light: "LKav", marcher: "BB", heavy: "SKav", ram: "Rammen", catapult: "Katas", knight: "Paladin" };
  const DEF = { dual: { spear: 100, sword: 100, spy: 5 }, flex: { spear: 100, heavy: 25, spy: 5 } };
  const TEST = { dual: { spear: 1, sword: 1, spy: 1 }, flex: { spear: 1, heavy: 1, spy: 1 } };
  const RES_UNITS = ["spear", "sword", "heavy", "spy"];

  const ls = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
  };
  const cfg = () => {
    const c = Object.assign({ dual: true, flex: false, res: {}, groups: [], test: false, tribe: "END" }, ls.get(KCFG, {}));
    const list = ls.get(KGL, []);          // früher standen hier Gruppen-IDs, jetzt Namen
    c.groups = c.groups.map((g) => (list.find((x) => x.id === String(g)) || { name: String(g) }).name);
    return c;
  };
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const fmt = (n) => Number(n || 0).toLocaleString("de-DE");

  // ------------------------------------------------------------------ Aussehen
  // Logo (Turm mit Schild) direkt eingebettet, damit kein weiterer Abruf nötig ist; groß liegt es in warden-logo.png
  const LOGO = "data:image/webp;base64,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";
  const CSS = `
  .wd{--bg:#0B0B10;--bg2:#15151B;--card:#1B1A20;--card2:#232129;--bronze-d:#49321F;--gold:#D9A441;--gold-hi:#FFD47A;--bronze:#A87537;
      --ink:#F7F1E7;--muted:#B8AA96;--ok:#27C879;--bad:#D94B45;--line:rgba(217,164,65,.22);
      font:13px/1.5 Inter,system-ui,-apple-system,"Segoe UI",Arial,sans-serif;color:var(--ink);margin:12px 0;max-width:980px;position:relative;
      border-radius:14px;overflow:hidden;background:linear-gradient(170deg,var(--card2),var(--card) 55%,var(--bg2));
      box-shadow:0 0 0 1px rgba(217,164,65,.28),0 0 26px -8px rgba(217,164,65,.45),0 14px 32px -14px rgba(0,0,0,.85)}
  .wd::before{content:"";position:absolute;inset:0;border-radius:inherit;padding:1px;pointer-events:none;
      background:linear-gradient(145deg,#FFD47A,rgba(168,117,55,.3) 38%,rgba(73,50,31,.35) 62%,#D9A441);
      -webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask-composite:exclude}
  .wd-head{display:flex;flex-wrap:wrap;align-items:center;gap:6px 12px;padding:11px 14px;
      background:radial-gradient(600px 120px at 85% -40%,rgba(217,164,65,.28),transparent 70%),linear-gradient(180deg,rgba(73,50,31,.55),rgba(27,26,32,0));
      border-bottom:1px solid var(--line)}
  .wd-title{font:700 17px/1 Cinzel,"Times New Roman",serif;letter-spacing:.06em;
      background:linear-gradient(180deg,var(--gold-hi),var(--gold) 55%,var(--bronze));-webkit-background-clip:text;background-clip:text;color:transparent}
  .wd-title i{display:inline-block;width:42px;height:42px;margin-right:9px;vertical-align:middle;background:url(${LOGO}) center/contain no-repeat}
  .wd-sub{color:var(--muted);font-size:12px}
  .wd-stat{margin-left:auto;display:flex;gap:6px;flex-wrap:wrap}
  .wd-pill{background:rgba(217,164,65,.12);border:1px solid var(--line);color:var(--gold-hi);border-radius:99px;padding:1px 10px;font-size:12px;white-space:nowrap}
  .wd-body{padding:12px 14px 14px;display:grid;gap:10px}
  .wd-row{display:grid;grid-template-columns:130px 1fr;gap:8px;align-items:center}
  .wd-lbl{font:600 12.5px/1.2 Cinzel,"Times New Roman",serif;letter-spacing:.04em;color:var(--gold)}
  .wd-chips{display:flex;flex-wrap:wrap;gap:6px;align-items:center}
  .wd-chip{cursor:pointer;user-select:none;border:1px solid rgba(247,241,231,.16);background:rgba(0,0,0,.28);color:var(--muted);
      border-radius:10px;padding:5px 10px;font-size:12px;line-height:1.35;transition:border-color .15s,background .15s,color .15s}
  .wd-chip:hover{border-color:var(--gold);color:var(--ink)}
  .wd-chip b{display:block;font-size:13px;color:var(--ink)}
  .wd-chip.on{color:var(--ink);border-color:var(--gold);background:linear-gradient(90deg,rgba(217,164,65,.26),rgba(217,164,65,.07));
      box-shadow:inset 0 0 0 1px rgba(255,212,122,.1),0 0 14px -6px rgba(217,164,65,.6)}
  .wd-chip.on b{color:var(--gold-hi)}
  .wd-chip.mini{padding:4px 10px}
  .wd input.wd-in{width:76px;padding:6px 8px;border:1px solid var(--line);border-radius:8px;background:rgba(0,0,0,.35);color:var(--ink);font:13px Inter,system-ui,sans-serif;color-scheme:dark}
  .wd input.wd-in:focus{outline:none;border-color:var(--gold);box-shadow:0 0 0 3px rgba(217,164,65,.15)}
  .wd input.wd-in::placeholder{color:var(--muted);opacity:.85}
  .wd input.wd-in.wide{width:160px}
  .wd input[type=checkbox]{accent-color:var(--gold)}
  .wd-res{display:flex;flex-wrap:wrap;gap:6px 14px}
  .wd-res label{display:flex;align-items:center;gap:6px;font-size:12px;color:var(--muted)}
  .wd-hint{font-size:11.5px;color:var(--muted)}
  .wd-foot{display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between;border-top:1px solid var(--line);padding-top:11px}
  .wd-go{cursor:pointer;border:1px solid var(--gold);border-radius:10px;padding:9px 18px;font:700 14px Inter,system-ui,sans-serif;color:#1A1206;
      background:linear-gradient(180deg,var(--gold-hi),var(--gold) 60%,var(--bronze));box-shadow:inset 0 1px 0 rgba(255,255,255,.3),0 0 16px -5px rgba(217,164,65,.7)}
  .wd-go:hover{filter:brightness(1.07)}
  .wd-go:disabled{opacity:.55;cursor:default;filter:none}
  .wd-btn{cursor:pointer;border:1px solid var(--line);border-radius:9px;padding:6px 12px;background:rgba(0,0,0,.28);color:var(--ink);font:12px Inter,system-ui,sans-serif}
  .wd-btn:hover{border-color:var(--gold);color:var(--gold-hi)}
  .wd-msg{font-size:12px;color:var(--muted)}
  .wd .err{color:#F07B74;font-weight:600}
  .wd-big{font-size:15px;color:var(--ink)}
  .wd-big b{font-size:18px;color:var(--gold-hi);text-shadow:0 0 14px rgba(217,164,65,.35)}
  .wd-big .none{color:var(--muted);font-weight:600}
  .wd-vs{display:flex;flex-wrap:wrap;gap:6px}
  .wd-v{background:rgba(0,0,0,.28);border:1px solid var(--line);border-radius:8px;padding:2px 8px;font-size:11.5px;color:var(--muted)}
  .wd-v b{color:var(--gold-hi)}
  .wd details{font-size:11.5px;color:var(--muted)}
  .wd details summary{cursor:pointer;color:var(--gold)}
  .wd-test{color:#fff;background:var(--bad);border-radius:6px;padding:0 7px;font-size:11px;font-weight:700;letter-spacing:.04em}
  @media (max-width:600px){.wd-row{grid-template-columns:1fr}.wd-stat{margin-left:0}}`;
  function style(doc) {
    if (doc.getElementById("wd-style")) return;
    const fl = doc.createElement("link"); fl.rel = "stylesheet";
    fl.href = "https://fonts.googleapis.com/css2?family=Cinzel:wght@600;700&family=Inter:wght@400;600;700&display=swap";
    (doc.head || doc.documentElement).appendChild(fl);
    const st = doc.createElement("style"); st.id = "wd-style"; st.textContent = CSS;
    (doc.head || doc.documentElement).appendChild(st);
  }
  function card(doc, head, body) {
    style(doc);
    const d = doc.createElement("div");
    d.className = "wd sdh-box";
    d.innerHTML = `<div class="wd-head"><span class="wd-title"><i></i>Warden</span>${head}</div><div class="wd-body">${body}</div>`;
    return d;
  }
  const pkgText = (t) => Object.entries(t).map(([u, n]) => `${fmt(n)} ${NAME[u] || u}`).join(" · ");

  // ------------------------------------------------------------------ Paket aus dem Beitrag lesen
  function parsePackages(text) {
    const types = [];
    const re = /1\s*Paket\s*=\s*([^\n]+)/gi;
    let m;
    while ((m = re.exec(text))) {
      // „100 Speerträger · 100 Schwertkämpfer · 5 Späher“, auch mehrere Varianten mit „oder“
      for (const variant of m[1].split(/\s+oder\s+|\s*\|\s*/i)) {
        const t = {};
        for (const part of variant.split(/[·,;+]|\sund\s/)) {
          const pm = part.match(/(\d[\d.]*)\s*([A-Za-zÄÖÜäöüß. ]+)/);
          if (!pm) continue;
          const u = UNIT.find(([rx]) => rx.test(pm[2]));
          if (u) t[u[1]] = parseInt(pm[1].replace(/\./g, ""), 10);
        }
        if (Object.keys(t).some((u) => !OPTIONAL.has(u))) types.push(t);
      }
    }
    const seen = new Set();
    return types.filter((t) => { const k = JSON.stringify(t); if (seen.has(k)) return false; seen.add(k); return true; });
  }
  const fmtPkg = (t) => Object.entries(t).map(([u, n]) => `${n} ${NAME[u] || u}${OPTIONAL.has(u) ? " (optional)" : ""}`).join(", ");


  function findSdTables(doc) {
    const out = [];
    for (const tb of doc.querySelectorAll("table")) {
      const head = tb.querySelector("tr");
      if (!head) continue;
      const hs = [...head.children].map((c) => c.textContent.trim().toLowerCase());
      const iId = hs.indexOf("id"), iOpen = hs.findIndex((h) => h.startsWith("offen"));
      if (iId < 0 || iOpen < 0) continue;
      const rows = [];
      for (const tr of [...tb.querySelectorAll("tr")].slice(1)) {
        const td = tr.children;
        if (td.length <= iOpen) continue;
        const id = (td[iId].textContent.match(/\d+/) || [""])[0];
        const a = td[iOpen].querySelector("a[href]");
        const om = td[iOpen].textContent.match(/(\d+)\s*\/\s*(\d+)/);
        if (!id || !a || !om) continue;
        const open = parseInt(om[1], 10), req = parseInt(om[2], 10);
        const dl = td[1] && td[1].querySelector("a[href]");
        const dorf = dl ? dl.textContent.trim() : (td[1] ? td[1].textContent.trim().split("\n")[0] : "");
        if (open > 0) rows.push({ id, open, req, href: callUrl(a.href, dl && dl.href), dorf });
      }
      if (rows.length) out.push({ table: tb, rows });
    }
    return out;
  }

  function callUrl(href, dorfHref) {
    // Link der Spalte „offen“; zeigt er nicht auf die Massen-Unterstützung, selbst bauen (Ziel-ID aus Link oder Dorf-Link)
    const u = new URL(href, location.href);
    if (u.searchParams.get("screen") === "place" && u.searchParams.get("mode") === "call") return u.toString();
    const tid = u.searchParams.get("target") || (dorfHref && new URL(dorfHref, location.href).searchParams.get("id"));
    let vil = "";
    try { vil = new URL(window.top.location.href).searchParams.get("village") || ""; } catch (e) {}
    if (!vil && window.game_data && window.game_data.village) vil = String(window.game_data.village.id);
    if (!tid) return u.toString();
    return `${location.origin}/game.php?${vil ? "village=" + vil + "&" : ""}screen=place&mode=call&target=${tid}`;
  }


  function forumDocs() {
    // Das Forum steckt in der App/am PC oft in einem eingebetteten Rahmen (forum.php) – dort mitsuchen
    const docs = [document];
    for (const f of document.querySelectorAll("iframe")) { try { if (f.contentDocument) docs.push(f.contentDocument); } catch (e) {} }
    return docs;
  }


  // ------------------------------------------------------------------ Gruppen
  function parseGroups(doc) {
    // Gruppenauswahl der Massen-Unterstützung: [alle] [Farm] >Dual< …  (die gewählte hat keinen Link)
    const out = [];
    for (const a of doc.querySelectorAll('a[href*="group="]')) {
      const m = (a.getAttribute("href") || "").match(/[?&]group=(\d+)/);
      const name = a.textContent.replace(/[[\]<>]/g, "").trim();
      if (m && name && name.length < 40 && !out.some((g) => g.id === m[1])) out.push({ id: m[1], name });
    }
    return out;
  }
  function learnGroups(doc) {
    const found = parseGroups(doc);
    if (!found.length) return;
    const old = ls.get(KGL, []);
    const cur = new URL(location.href).searchParams.get("group");
    const sel = doc.querySelector("strong.group-menu-item, .group-menu-item strong");
    if (cur && sel && !found.some((g) => g.id === cur)) found.push({ id: cur, name: sel.textContent.replace(/[[\]<>]/g, "").trim() });
    for (const g of old) if (!found.some((x) => x.id === g.id)) found.push(g);
    ls.set(KGL, found);
  }
  async function fetchDoc(url) {
    const r = await fetch(url, { credentials: "same-origin" });
    return new DOMParser().parseFromString(await r.text(), "text/html");
  }
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  // ------------------------------------------------------------------ Gruppen und Truppen ohne Gruppenwechsel
  const low = (s) => String(s).trim().toLowerCase();
  let SD = null;                 // { groups: [Namen], villages: { vid: { g: [Namen], u: {Truppen daheim}, t: Stand } } }
  async function loadSentinel() {
    try {
      const u = localStorage.getItem("sentinel_fg_url");
      if (!u || !u.includes("/api/fg_cmds")) return false;
      const r = await Promise.race([fetch(u.replace("/api/fg_cmds", "/api/sd_villages"), { mode: "cors", credentials: "omit" }),
        new Promise((_, no) => setTimeout(() => no(new Error("Zeit")), 5000))]);
      const j = r.ok ? await r.json() : null;
      if (!j || !j.ok || !Object.keys(j.villages || {}).length) return false;
      SD = j;
      return true;
    } catch (e) { return false; }
  }
  // Dörfer einer Gruppe: von Sentinel, sonst gemerkt, sonst null (dann muss einmal beim Spiel gelesen werden)
  function membersOf(name) {
    if (SD && SD.groups.some((g) => low(g) === low(name)))
      return Object.keys(SD.villages).filter((vid) => (SD.villages[vid].g || []).some((g) => low(g) === low(name)));
    const m = ls.get(KGM, {})[low(name)];
    return m && Date.now() - m.ts < GMEM_TTL ? m.ids : null;
  }
  function currentGroup() {
    for (const w of [() => window.top, () => window]) {
      try { const gd = w().game_data; if (gd && gd.group_id != null) return String(gd.group_id); } catch (e) {}
    }
    return null;
  }
  function currentVillage() {
    for (const w of [() => window.top, () => window]) {
      try { const gd = w().game_data; if (gd && gd.village) return String(gd.village.id); } catch (e) {}
    }
    return null;
  }

  // ------------------------------------------------------------------ Forum
  // Stamm über einer SD-Tabelle: „END · 193 Pakete offen“. Der Name wird genau verglichen – „END“ und „END.“ sind zwei Stämme.
  function tribeOf(post, table) {
    let txt = "", done = false;
    const walk = (n) => {
      if (done) return;
      if (n === table) { done = true; return; }
      if (n.nodeType === 3) { txt += n.nodeValue; return; }
      if (n.nodeType !== 1 || n.classList.contains("sdh-box")) return;
      const block = /^(BR|DIV|P|TABLE|TR|TD|UL|LI|H\d)$/.test(n.tagName);
      if (block) txt += "\n";
      n.childNodes.forEach(walk);
      if (block && !done) txt += "\n";
    };
    walk(post);
    const hits = [...txt.matchAll(/^\s*(\S[^\n]{0,30}?)\s*·\s*[\d.]+\s+Pakete?\s+offen/gm)];
    return hits.length ? hits[hits.length - 1][1].trim() : "";
  }

  function forumPage() {
    const found = forumDocs().flatMap((d) => findSdTables(d));
    if (!found.length) return false;
    // Ein Beitrag kann mehrere Stämme mit je einer eigenen Tabelle enthalten: ein Kasten je Beitrag, der Stamm ist wählbar
    const posts = [];
    for (const { table, rows } of found) {
      let post = table.parentElement;
      for (let i = 0; i < 6 && post && !/1\s*Paket\s*=/i.test(post.textContent); i++) post = post.parentElement;
      const root = post || table.parentElement;
      let e = posts.find((x) => x.root === root);
      if (!e) posts.push(e = { root, post, table, tribes: [] });
      const name = tribeOf(root, table), t = e.tribes.find((x) => x.name === name);
      if (t) t.rows.push(...rows); else e.tribes.push({ name, rows: [...rows] });
    }
    for (const { root, post, table, tribes } of posts) {
      const doc = table.ownerDocument;
      // Gewählter Stamm; hat er gerade nichts offen, wird NICHT still ein anderer genommen
      const pick = () => tribes.find((t) => t.name === cfg().tribe) || (tribes.every((t) => !t.name) ? tribes[0] : null);
      let rows = (pick() || { rows: [] }).rows;
      const parsed = parsePackages(post ? post.textContent : doc.body.textContent);
      const kinds = {
        dual: parsed.find((t) => t.sword && !t.heavy) || DEF.dual,
        flex: parsed.find((t) => t.heavy && !t.sword) || DEF.flex,
      };
      const sumOpen = () => rows.reduce((s, r) => s + r.open, 0);
      root.querySelectorAll(".sdh-box").forEach((x) => x.remove());
      const c = cfg();
      const b = card(doc,
        `<span class="wd-sub">Stammesdeff verteilen</span><span class="wd-stat"><span class="wd-pill wd-zn"></span><span class="wd-pill wd-zo"></span></span>`,
        `<div class="wd-row wd-trow"><span class="wd-lbl">Stamm</span><div class="wd-chips wd-tribes"></div></div>
         <div class="wd-row"><span class="wd-lbl">Pakete</span><div class="wd-chips">
            <span class="wd-chip" data-k="dual"><b>Dual</b>${esc(pkgText(kinds.dual))}</span>
            <span class="wd-chip" data-k="flex"><b>Flex</b>${esc(pkgText(kinds.flex))}</span>
            <span class="wd-hint">beides: erst Dual, Rest als Flex · Späher optional</span></div></div>
         <div class="wd-row"><span class="wd-lbl">Anzahl</span><div class="wd-chips">
            <input type="number" min="1" class="wd-in wide wd-n" placeholder="Max (…)"><span class="wd-hint wd-maxhint">anteilig nach „offen“ verteilt · leer = Max</span></div></div>
         <div class="wd-row"><span class="wd-lbl">Reserve je Dorf</span><div class="wd-res">
            ${RES_UNITS.map((u) => `<label>${NAME[u]} <input type="number" min="0" class="wd-in wd-r" data-u="${u}" value="${esc(c.res[u] || "")}" placeholder="0"></label>`).join("")}</div></div>
         <div class="wd-row"><span class="wd-lbl">Gruppen</span><div class="wd-chips wd-groups"></div></div>
         <div class="wd-foot">
            <label class="wd-chip mini wd-testchip"><input type="checkbox" class="wd-test-cb" style="vertical-align:-2px"> Test (Pakete à 1 Einheit)</label>
            <button type="button" class="wd-go"></button></div>
         <div class="wd-msg"></div>`);
      table.parentElement.insertBefore(b, table);
      const msg = b.querySelector(".wd-msg"), go = b.querySelector(".wd-go");
      const save = (patch) => ls.set(KCFG, Object.assign(cfg(), patch));
      // Paket-Chips
      b.querySelectorAll(".wd-chip[data-k]").forEach((ch) => {
        ch.classList.toggle("on", !!c[ch.dataset.k]);
        ch.onclick = () => {
          const k = ch.dataset.k, now = cfg();
          if (now[k] && !now[k === "dual" ? "flex" : "dual"]) return;       // mindestens eine Art bleibt an
          save({ [k]: !now[k] }); ch.classList.toggle("on", !now[k]); updMax();
        };
      });
      b.querySelectorAll(".wd-r").forEach((inp) => { inp.onchange = () => {
        const res = Object.assign({}, cfg().res); res[inp.dataset.u] = Math.max(0, parseInt(inp.value, 10) || 0); save({ res }); updMax(); }; });
      const tcb = b.querySelector(".wd-test-cb");
      tcb.checked = !!c.test;
      tcb.onchange = () => { save({ test: tcb.checked }); updMax(); };
      // Stamm-Chips
      const tbox = b.querySelector(".wd-tribes");
      const drawTribes = () => {
        const cur = pick();
        rows = cur ? cur.rows : [];
        b.querySelector(".wd-trow").style.display = tribes.some((t) => t.name) ? "" : "none";
        tbox.innerHTML = tribes.map((t, i) => `<span class="wd-chip mini${t === cur ? " on" : ""}" data-t="${i}">${esc(t.name || "ohne Namen")} · ${fmt(t.rows.reduce((s, r) => s + r.open, 0))} offen</span>`).join("")
          + (cur ? "" : `<span class="wd-hint">Für ${esc(cfg().tribe)} ist hier nichts offen.</span>`);
        tbox.querySelectorAll("[data-t]").forEach((ch) => { ch.onclick = () => { save({ tribe: tribes[+ch.dataset.t].name }); drawTribes(); updMax(); }; });
        b.querySelector(".wd-zn").textContent = `${rows.length} ${rows.length === 1 ? "Ziel" : "Ziele"}`;
        b.querySelector(".wd-zo").textContent = `${fmt(sumOpen())} Pakete offen`;
      };
      // Gruppen-Chips
      const gbox = b.querySelector(".wd-groups");
      const drawGroups = () => {
        const sel = new Set(cfg().groups.map(low)), names = [];
        for (const n of [...((SD && SD.groups) || []), ...ls.get(KGL, []).filter((g) => g.id !== "0").map((g) => g.name), ...cfg().groups])
          if (!names.some((x) => low(x) === low(n))) names.push(n);
        gbox.innerHTML = names.map((n) => `<span class="wd-chip mini${sel.has(low(n)) ? " on" : ""}" data-g="${esc(n)}">${esc(n)}</span>`).join("")
          + `<button type="button" class="wd-btn wd-gl" title="Gruppen und Truppen neu lesen">${names.length ? "↻" : "Gruppen laden"}</button>`
          + `<span class="wd-hint">${sel.size ? "nur Dörfer aus diesen Gruppen" : "keine gewählt = alle Dörfer"}</span>`;
        gbox.querySelectorAll("[data-g]").forEach((ch) => { ch.onclick = () => {
          const now = cfg().groups, has = now.some((g) => low(g) === low(ch.dataset.g));
          save({ groups: has ? now.filter((g) => low(g) !== low(ch.dataset.g)) : [...now, ch.dataset.g] }); drawGroups(); updMax(); }; });
        gbox.querySelector(".wd-gl").onclick = async (e) => {
          const bt = e.currentTarget; bt.disabled = true; msg.textContent = "Lese Gruppen und Truppen …";
          try {
            if (!await loadSentinel()) await readFromGame(cfg().groups, true);
            msg.textContent = "";
          } catch (err) { msg.innerHTML = `<span class="err">Gruppen konnten nicht geladen werden.</span>`; }
          drawGroups(); updMax();
        };
      };
      // Nur ohne Sentinel und nur nach einem Klick: Massen-Unterstützung je Gruppe lesen. Das stellt im Spiel die Gruppe um,
      // deshalb danach immer die vorherige wieder einstellen.
      let troops = null;         // Truppen aller Dörfer, zuletzt beim Spiel gelesen
      const readTroops = async () => {            // ein Abruf: alle Dörfer mit dem echten Bestand
        const u = new URL(rows[0].href, location.href); u.searchParams.set("group", "0");
        const d = await fetchDoc(u.toString());
        learnGroups(d);
        return readVillages(d).map((v) => ({ vid: String(v.vid), units: v.units }));
      };
      const readFromGame = async (names, all) => {
        const prev = currentGroup();
        const read = async (g) => {
          const u = new URL((rows[0] || tribes[0].rows[0]).href, location.href); u.searchParams.set("group", g);
          const d = await fetchDoc(u.toString());
          learnGroups(d);
          await sleep(OPEN_GAP);
          return readVillages(d).map((v) => ({ vid: String(v.vid), units: v.units }));
        };
        const idOf = (n) => (ls.get(KGL, []).find((x) => low(x.name) === low(n)) || {}).id;
        try {
          if (all || names.some((n) => !idOf(n))) troops = await read("0");
          for (const n of names) {
            const id = idOf(n);
            if (!id) throw new Error("Gruppe unbekannt: " + n);
            const ids = (await read(id)).map((v) => v.vid), mem = ls.get(KGM, {});
            mem[low(n)] = { ids, ts: Date.now() }; ls.set(KGM, mem);
          }
        } finally { if (prev != null) await resetGroup({ prevGroup: prev, village: currentVillage(), group: null }); }
      };
      // Max: nur aus Sentinel bzw. aus schon Gelesenem gerechnet – beim Öffnen des Threads geht keine Anfrage ans Spiel
      const nIn = b.querySelector(".wd-n"), mh = b.querySelector(".wd-maxhint");
      const typesOf = (now) => { const set = now.test ? TEST : kinds; return [now.dual && set.dual, now.flex && set.flex].filter(Boolean); };
      const known = () => SD ? Object.entries(SD.villages).filter(([, v]) => v.u).map(([vid, v]) => ({ vid, units: v.u, t: v.t })) : troops;
      const wanted = () => { const n = parseInt(nIn.value, 10); return n > 0 ? n : null; };
      const label = (n) => { go.textContent = (SEQ ? "Los – Ziele nacheinander" : "Massen-UT öffnen") + (n == null ? "" : ` (${n})`); };
      function updMax() {
        const now = cfg(), total = sumOpen();
        let vs = known();
        const mem = now.groups.map(membersOf);
        nIn.placeholder = "Max"; nIn.title = "";
        mh.textContent = "anteilig nach „offen“ verteilt · leer = Max";
        go.disabled = !rows.length;
        label(null);
        if (!rows.length || !vs || !vs.length || mem.some((m) => !m)) return;
        if (mem.length) { const ok = new Set(mem.flat().map(String)); vs = vs.filter((v) => ok.has(v.vid)); }
        const r = makeAlloc({ types: typesOf(now), res: now.res, want: wanted(), targets: rows }, vs);
        label(r.shares.filter((x) => x > 0).length);
        nIn.placeholder = `Max (${fmt(Math.min(r.cap, total))})`;
        nIn.title = `${fmt(r.cap)} Pakete möglich aus ${vs.length} Dörfern${r.cap > total ? `, ${fmt(total)} offen` : ""}`;
        const t = Math.min(...vs.map((v) => v.t || Infinity));
        if (isFinite(t) && t > 0) mh.textContent += ` · Truppenstand ${new Date(t * 1000).toLocaleString("de-DE", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}`;
      }
      nIn.oninput = updMax;
      drawTribes();
      drawGroups();
      updMax();
      loadSentinel().then((ok) => { if (ok) { drawGroups(); updMax(); } });

      go.onclick = async () => {
        const now = cfg();
        const n = wanted(), types = typesOf(now);
        if (!rows.length) return;
        const groups = now.groups;
        const plan = { id: Date.now().toString(36), ts: Date.now(), want: n, types, test: !!now.test,
                       res: Object.assign({}, now.res), group: "0", allowed: null,
                       prevGroup: currentGroup(), village: currentVillage(), seq: SEQ, pos: -1, alloc: null,
                       targets: rows.map((r) => ({ id: r.id, open: r.open, dorf: r.dorf, href: r.href })) };
        go.disabled = true;
        if (groups.length) {
          // Tabs zeigen immer alle Dörfer, Warden nimmt daraus nur die der gewählten Gruppen
          try {
            const miss = groups.filter((g) => !membersOf(g));
            if (miss.length) { msg.textContent = `Lese ${miss.length === 1 ? "Gruppe " + miss[0] : miss.length + " Gruppen"} …`; await readFromGame(miss, false); }
            plan.allowed = [...new Set(groups.flatMap((g) => membersOf(g) || []).map(String))];
          } catch (e) { msg.innerHTML = `<span class="err">Gruppen konnten nicht gelesen werden.</span>`; go.disabled = false; return; }
        }
        // Erst mit dem echten Bestand verteilen, dann nur Ziele öffnen, für die auch Pakete übrig sind
        msg.textContent = "Lese Truppen und verteile …";
        let vs = null;
        try { vs = await readTroops(); await sleep(OPEN_GAP); } catch (e) {}
        if (!vs || !vs.length) vs = known();          // Abruf fehlgeschlagen: letzter bekannter Stand
        if (vs && vs.length) {
          if (plan.allowed) { const ok = new Set(plan.allowed); vs = vs.filter((v) => ok.has(v.vid)); }
          const r = makeAlloc(plan, vs), keep = r.shares.map((x, i) => i).filter((i) => r.shares[i] > 0);
          if (!keep.length) {
            await resetGroup(Object.assign({}, plan, { group: null }));
            msg.innerHTML = `<span class="none">Kein Paket möglich – dafür reichen die Truppen daheim nicht${groups.length ? " (gewählte Gruppen)" : ""}.</span>`;
            go.disabled = false;
            return;
          }
          Object.assign(plan, { alloc: keep.map((i) => r.alloc[i]), shares: keep.map((i) => r.shares[i]), cap: r.cap, total: r.total,
                                targets: keep.map((i) => plan.targets[i]) });
        }
        const cnt = plan.targets.length, skipped = rows.length - cnt;
        ls.set(KEY, plan);
        if (SEQ) { goTarget(plan, 0); return; }
        let blocked = 0, i = 0;
        const next = () => {
          if (!window.open(targetUrl(plan, i), "_blank")) blocked++;
          i++;
          msg.textContent = `Öffne ${i} von ${cnt} …`;
          if (i < cnt) { setTimeout(next, OPEN_GAP); return; }
          go.disabled = false;
          // Falls nicht alle Tabs geladen haben (blockiert, geschlossen): Gruppe spätestens jetzt zurückstellen
          setTimeout(() => {
            if (localStorage.getItem(`sdh_reset_${plan.id}`)) return;
            localStorage.setItem(`sdh_reset_${plan.id}`, "1"); resetGroup(plan);
          }, 12000);
          msg.innerHTML = blocked
            ? `<span class="err">${blocked} von ${cnt} Tabs wurden vom Browser blockiert.</span> Pop-ups für diese Seite erlauben (Symbol rechts in der Adresszeile) und nochmal drücken.`
            : `✔ ${cnt} Massen-Unterstützung${cnt === 1 ? "" : "en"} geöffnet${plan.total ? ` – ${fmt(plan.total)} Pakete` : ""}.${skipped ? ` ${skipped} ${skipped === 1 ? "Ziel" : "Ziele"} ohne Pakete ausgelassen.` : ""}`;
        };
        next();
      };
    }
    return true;
  }

  // ------------------------------------------------------------------ Massen-Unterstützung lesen
  // Spalten → Einheit: aus den Einheiten-Bildern/-Links der Kopfzeile
  function unitOfHeader(th) {
    if (th.querySelector("table")) return null;          // Rahmen-Zelle mit ganzer Tabelle darin – keine Spaltenüberschrift
    const a = th.querySelector("[data-unit]");
    if (a) return a.getAttribute("data-unit");
    const img = th.querySelector("img");
    const m = img && (img.getAttribute("src") || "").match(/unit_([a-z]+)(?:@\dx)?\.(?:png|webp|gif)/);
    return m ? m[1] : null;
  }
  const num = (t) => { const m = String(t).replace(/\./g, "").match(/\d+/); return m ? parseInt(m[0], 10) : 0; };

  let HEAD_CB = {};    // Haken über den Einheiten-Spalten (welche Einheiten mitgeschickt werden)

  function readVillages(doc) {
    doc = doc || document;
    // Massen-Unterstützung: je Dorf eine Zeile mit den verfügbaren Truppen als Zahl und einem Haken am Ende.
    // Erst mit gesetztem Haken werden die Zahlen zu Eingabefeldern.
    const vill = [];
    for (const tb of doc.querySelectorAll("table")) {
      const trs = [...tb.rows];                              // nur eigene Zeilen, keine aus verschachtelten Tabellen
      const head = trs.find((tr) => [...tr.cells].filter((c) => unitOfHeader(c)).length >= 3);
      if (!head) continue;
      const order = [...head.cells].map(unitOfHeader).filter(Boolean);   // Einheiten in Spaltenreihenfolge
      for (const tr of trs) {
        if (tr === head) continue;
        const tds = [...tr.cells];
        const last = tds[tds.length - 1];
        const cb = last && last.querySelector('input[type="checkbox"]');   // Haken des Dorfs steht in der letzten Spalte
        if (!cb) continue;
        const link = tr.querySelector('a[href*="info_village"], a[href*="village="]');
        // Dorf-ID: Haken (data-village-id), Zeilen-ID (call_village_123), Feldname call[123][…], Dorf-Link (…&id=123).
        // Achtung: Im Dorf-Link steht vorn village=<aktuelles Dorf> – das ist NICHT das Dorf der Zeile.
        const fld = tr.querySelector('input[name^="call["]');
        let vid = cb.getAttribute("data-village-id") || ((tr.id || "").match(/(\d+)$/) || [])[1] ||
          (fld && (fld.name.match(/^call\[(\d+)\]/) || [])[1]) || (link && (link.href.match(/[?&]id=(\d+)/) || [])[1]) || "";
        if (!vid) vid = "r" + vill.length;
        const v = { vid: String(vid), units: {}, cells: {}, cb, row: tr, name: (link ? link.textContent : tds[0].textContent).trim().split("\n")[0].slice(0, 30) };
        // Einheiten-Spalten stehen direkt vor der Haken-Spalte (von rechts zählen – Kopf und Zeilen können vorn
        // unterschiedlich viele Zellen haben, z. B. Dorf + Entfernung)
        const ci = tds.findIndex((td) => td.contains(cb));
        if (ci < order.length) continue;
        for (let k = 0; k < order.length; k++) {
          const u = order[k], td = tds[ci - order.length + k];
          if (!td) continue;
          const inp = td.querySelector("input");
          const a = parseInt(td.getAttribute("data-count") ||
            (inp ? inp.getAttribute("data-all-count") || inp.getAttribute("data-count") || inp.getAttribute("max") : "") || "", 10);
          v.units[u] = isNaN(a) ? num(td.textContent) : a;
          v.cells[u] = td;
        }
        vill.push(v);
      }
      if (vill.length && doc === document) {
        HEAD_CB = {};
        [...head.cells].forEach((c) => { const u = unitOfHeader(c); const hc = c.querySelector('input[type="checkbox"]'); if (u && hc) HEAD_CB[u] = hc; });
        break;
      }
    }
    if (vill.length) return vill;
    // ältere Ansicht: Felder call[dorf][einheit] direkt vorhanden
    const byVid = {};
    for (const inp of doc.querySelectorAll('input[name^="call["]')) {
      const m = inp.name.match(/^call\[(\d+)\]\[([a-z_]+)\]$/);
      if (!m) continue;
      const [, vid, unit] = m;
      if (!byVid[vid]) { byVid[vid] = { vid, units: {}, cells: {}, cb: null }; vill.push(byVid[vid]); }
      const cell = inp.closest("td") || inp.parentElement;
      const a = parseInt(inp.getAttribute("data-all-count") || inp.getAttribute("data-count") || "", 10);
      byVid[vid].units[unit] = isNaN(a) ? num(cell.textContent) : a;
      byVid[vid].cells[unit] = cell;
    }
    return vill;
  }

  function setChecked(cb, on) {
    if (!cb || cb.checked === on) return;
    cb.click();                                   // wie ein echter Klick: das Spiel macht die Zahlen zu Feldern
    if (cb.checked !== on) { cb.checked = on; cb.dispatchEvent(new Event("change", { bubbles: true })); }
  }


  // Haken eines Dorfs: Das Spiel zeigt die Eingabefelder nur, wenn die Zeile die Klasse „selected“ hat. Setzt ein anderes
  // Skript den Haken ohne Klick, fehlt sie – dann stehen dort nur die Bestände, obwohl der Haken sitzt.
  function setRow(v, on) {
    setChecked(v.cb, on);
    const tr = v.row;
    if (!tr || !tr.classList.contains("call-village") || tr.classList.contains("selected") === on) return;
    v.cb.click(); v.cb.click();                   // aus und wieder an, damit das Spiel selbst umschaltet
    if (v.cb.checked !== on) v.cb.checked = on;
    tr.classList.toggle("selected", on);
  }

  function packagesOf(v, types, res) {
    // Pakete je Variante aus EINEM Dorf (erst Dual, dann Flex); Reserve bleibt stehen; Späher zählen nicht mit
    const left = {}, out = [];
    for (const [u, n] of Object.entries(v.units)) left[u] = Math.max(0, n - ((res && res[u]) || 0));
    for (const t of types) {
      const req = Object.entries(t).filter(([u]) => !OPTIONAL.has(u));
      const n = Math.max(0, Math.min(...req.map(([u, k]) => Math.floor((left[u] || 0) / k))));
      if (n > 0) { req.forEach(([u, k]) => { left[u] -= n * k; }); out.push({ t, n }); }
    }
    return { res: out, left };
  }

  function share(total, targets) {
    // anteilig zum Offen-Wert, größter Rest, nie mehr als offen
    const out = targets.map(() => 0);
    let rest = total, active = targets.map((t, i) => i);
    while (rest > 0 && active.length) {
      const sum = active.reduce((s, i) => s + (targets[i].open - out[i]), 0);
      if (sum <= 0) break;
      const exact = active.map((i) => ({ i, x: rest * (targets[i].open - out[i]) / sum }));
      let given = 0;
      exact.forEach((e) => { const g = Math.min(Math.floor(e.x), targets[e.i].open - out[e.i]); out[e.i] += g; given += g; });
      let r = rest - given;
      exact.sort((a, b) => (b.x - Math.floor(b.x)) - (a.x - Math.floor(a.x)));
      for (const e of exact) { if (r <= 0) break; if (out[e.i] < targets[e.i].open) { out[e.i]++; r--; given++; } }
      rest -= given;
      active = active.filter((i) => out[i] < targets[i].open);
      if (!given) break;
    }
    return out;
  }


  function makeAlloc(plan, vill) {
    // Jedes Dorf schickt in jedes Ziel: Die Pakete eines Ziels werden anteilig zur Stärke der Dörfer aufgeteilt
    // (stärkeres Dorf = mehr Pakete), so verteilt sich die Deff breit. Ein Paket kommt trotzdem immer aus EINEM Dorf.
    const pk = vill.map((v) => Object.assign({ vid: v.vid, spy: Math.max(0, (v.units.spy || 0) - ((plan.res && plan.res.spy) || 0)) }, packagesOf(v, plan.types, plan.res)))
      .map((p) => Object.assign(p, { n: p.res.reduce((a, r) => a + r.n, 0) })).filter((p) => p.n > 0);
    const cap = pk.reduce((s, p) => s + p.n, 0);
    const total = Math.min(plan.want == null ? cap : plan.want, cap, plan.targets.reduce((s, t) => s + t.open, 0));
    const shares = share(total, plan.targets);
    const left = {}; pk.forEach((p) => { left[p.vid] = p.n; });
    const cnt = plan.targets.map(() => ({}));      // je Ziel: vid -> Anzahl Pakete
    shares.forEach((sh, ti) => {
      if (!sh) return;
      const avail = pk.filter((p) => left[p.vid] > 0);
      const sum = avail.reduce((s, p) => s + left[p.vid], 0);
      if (!sum) return;
      // Anteil nach verbleibender Stärke, abgerundet; Rest an die größten Nachkommastellen (mit Platz)
      const ex = avail.map((p) => ({ p, x: sh * left[p.vid] / sum }));
      let given = 0;
      ex.forEach((e) => { const g = Math.min(Math.floor(e.x), left[e.p.vid]); cnt[ti][e.p.vid] = g; given += g; });
      ex.sort((a, b) => (b.x - Math.floor(b.x)) - (a.x - Math.floor(a.x)));
      let r = sh - given;
      while (r > 0) {
        let moved = false;
        for (const e of ex) {
          if (r <= 0) break;
          if (cnt[ti][e.p.vid] < left[e.p.vid]) { cnt[ti][e.p.vid]++; r--; moved = true; }
        }
        if (!moved) break;
      }
      ex.forEach((e) => { left[e.p.vid] -= cnt[ti][e.p.vid]; });
    });
    // Pakete in Truppen umrechnen (je Dorf erst Variante 1, dann 2 …); Späher je Dorf gleichmäßig über die Ziele
    const alloc = plan.targets.map(() => ({}));
    for (const p of pk) {
      const used = plan.targets.reduce((s, t, ti) => s + (cnt[ti][p.vid] || 0), 0);
      if (!used) continue;
      const res = p.res.map((r) => ({ t: r.t, n: r.n }));
      const spyNeed = {};                         // Späher, die das Paket gern hätte
      plan.targets.forEach((t, ti) => {
        let k = cnt[ti][p.vid] || 0;
        if (!k) return;
        const a = alloc[ti][p.vid] = { _p: k };
        spyNeed[ti] = 0;
        for (const r of res) {
          if (!k) break;
          const m = Math.min(r.n, k);
          for (const [u, per] of Object.entries(r.t)) {
            if (OPTIONAL.has(u)) spyNeed[ti] += m * per;
            else a[u] = (a[u] || 0) + m * per;
          }
          r.n -= m; k -= m;
        }
      });
      // Späher anteilig: reicht es nicht für alle, bekommt jedes Ziel gleich viel Prozent
      const want = Object.values(spyNeed).reduce((s, x) => s + x, 0);
      if (!want) continue;
      const f = Math.min(1, p.spy / want);
      let rest = Math.min(p.spy, want);
      const ids = Object.keys(spyNeed);
      ids.forEach((ti) => { const g = Math.floor(spyNeed[ti] * f); if (g) alloc[ti][p.vid].spy = g; rest -= g; });
      for (const ti of ids) { if (rest <= 0) break; const a = alloc[ti][p.vid]; if ((a.spy || 0) < spyNeed[ti]) { a.spy = (a.spy || 0) + 1; rest--; } }
    }
    return { alloc, shares, cap, total };
  }


  function setVal(inp, v) {
    inp.value = v ? String(v) : "";
    for (const ev of ["input", "change", "keyup"]) inp.dispatchEvent(new Event(ev, { bubbles: true }));
    if (window.jQuery) { try { window.jQuery(inp).trigger("change"); } catch (e) {} }
  }


  // ------------------------------------------------------------------ Navigation, Gruppe zurück, Handy-Modus
  function targetUrl(plan, i) {
    const u = new URL(plan.targets[i].href, location.href);
    u.searchParams.set("group", plan.group || "0");
    u.searchParams.set("sdh", plan.id);
    u.searchParams.set("sdt", String(i));
    return u.toString();
  }
  function goTarget(plan, i) {
    let w = window;
    try { w = window.top || window; } catch (e) {}
    w.location.href = targetUrl(plan, i);
  }
  function resetGroup(plan, el) {
    if (plan.prevGroup == null || String(plan.prevGroup) === String(plan.group)) return Promise.resolve();
    const v = plan.village || new URL(location.href).searchParams.get("village") || "";
    return fetch(`${location.origin}/game.php?${v ? "village=" + v + "&" : ""}screen=overview&group=${encodeURIComponent(plan.prevGroup)}`, { credentials: "same-origin" })
      .then(() => { if (el) el.textContent = "✔ Gruppe wieder auf die vorherige gestellt."; }).catch(() => {});
  }
  function seqButtons(host, plan, done) {
    const n = plan.targets.length;
    let nxt = done + 1;      // Ziele ohne Pakete überspringen
    while (nxt < n && plan.shares && !plan.shares[nxt]) nxt++;
    const d = host.ownerDocument.createElement("div");
    d.className = "wd-foot";
    d.innerHTML = nxt < n
      ? `<button type="button" class="wd-btn wd-stop">Beenden</button><button type="button" class="wd-go wd-next">Nächstes Ziel (${nxt + 1}/${n}) →</button>`
      : `<b>Alle ${n} Ziele durch.</b><button type="button" class="wd-go wd-stop">Fertig</button>`;
    host.appendChild(d);
    const nb = d.querySelector(".wd-next");
    if (nb) nb.onclick = () => { const p = ls.get(KEY, plan); p.pos = done; ls.set(KEY, p); goTarget(p, nxt); };
    d.querySelector(".wd-stop").onclick = () => { const p = ls.get(KEY, plan); p.seq = false; ls.set(KEY, p); d.remove(); };
  }
  function anchorEl() { return document.querySelector("#content_value") || document.body; }
  function seqPanel() {
    const plan = ls.get(KEY, null);
    const a = anchorEl();
    a.querySelectorAll(":scope > .sdh-box").forEach((x) => x.remove());
    if (!plan || !plan.seq || Date.now() - plan.ts > PLAN_TTL) {
      a.insertBefore(card(document, "", "Im Forum im SD-Thread antippen, dann geht es los."), a.firstChild);
      return;
    }
    const c = card(document, `${plan.test ? '<span class="wd-test">TEST</span>' : ""}<span class="wd-stat"><span class="wd-pill">Ziel ${plan.pos + 1} von ${plan.targets.length} erledigt</span></span>`, "");
    a.insertBefore(c, a.firstChild);
    seqButtons(c.querySelector(".wd-body"), plan, plan.pos);
  }
  function markLoaded(plan, ti, body) {
    // PC: Alle Tabs geladen? Dann die Gruppe wieder auf die vorherige stellen (ein Seitenaufruf im Hintergrund)
    if (plan.seq) return;
    try { localStorage.setItem(`sdh_l_${plan.id}_${ti}`, "1"); } catch (e) { return; }
    const all = plan.targets.every((t, i) => localStorage.getItem(`sdh_l_${plan.id}_${i}`));
    if (!all && !localStorage.getItem(`sdh_reset_${plan.id}`)) return;      // spät geladener Tab: nochmal zurückstellen
    localStorage.setItem(`sdh_reset_${plan.id}`, "1");
    setTimeout(() => {
      const el = document.createElement("div"); el.className = "wd-hint"; body.appendChild(el);
      resetGroup(plan, el);
      try { Object.keys(localStorage).filter((k) => /^sdh_(l|reset)_/.test(k) && !k.includes(plan.id)).forEach((k) => localStorage.removeItem(k)); } catch (e) {}
    }, OPEN_GAP);
  }

  function callPage() {
    const p = new URL(location.href).searchParams;
    const pid = p.get("sdh"), ti = parseInt(p.get("sdt") || "", 10);
    if (!pid || isNaN(ti)) return;
    learnGroups(document);
    const plan = ls.get(KEY, null);
    const a = anchorEl();
    a.querySelectorAll(":scope > .sdh-box").forEach((x) => x.remove());
    if (!plan || plan.id !== pid || Date.now() - plan.ts > PLAN_TTL || !plan.targets[ti]) {
      a.insertBefore(card(document, "", "Dieser Tab gehört zu einem alten Plan – im Forum neu öffnen."), a.firstChild);
      return;
    }
    const tgt = plan.targets[ti];
    const c = card(document,
      `${plan.test ? '<span class="wd-test">TEST</span>' : ""}<span class="wd-sub">Ziel ${ti + 1}/${plan.targets.length} · ID ${esc(tgt.id)} · ${esc(tgt.dorf)}</span>
       <span class="wd-stat"><span class="wd-pill">${fmt(tgt.open)} offen</span></span>`, `<div class="wd-big">Wird vorbereitet …</div>`);
    a.insertBefore(c, a.firstChild);
    const body = c.querySelector(".wd-body"), big = c.querySelector(".wd-big");
    markLoaded(plan, ti, body);
    let vill = readVillages();
    if (!vill.length) { big.innerHTML = `<span class="err">Keine Dörfer-Tabelle gefunden – ist das die Massen-Unterstützung?</span>`; return; }
    if (plan.allowed) { const ok = new Set(plan.allowed); vill.forEach((v) => { v.skip = !ok.has(v.vid); }); }
    const use = vill.filter((v) => !v.skip);
    // Verteilt wird schon im Forum; nur wenn das nicht ging, rechnet der erste Tab und alle anderen übernehmen ihn
    let cur = ls.get(KEY, plan);
    if (!cur.alloc) {
      const r = makeAlloc(cur, use);
      cur = Object.assign({}, cur, { alloc: r.alloc, shares: r.shares, cap: r.cap, total: r.total });
      const again = ls.get(KEY, null);
      if (again && again.id === cur.id && again.alloc) cur = again; else ls.set(KEY, cur);
    }
    const mine = cur.alloc[ti] || {};
    const used = new Set();
    Object.values(mine).forEach((x) => Object.keys(x).forEach((u) => { if (u !== "_p" && x[u] > 0) used.add(u); }));
    const tick = () => {
      for (const [u, hc] of Object.entries(HEAD_CB)) setChecked(hc, used.has(u));
      for (const v of vill) setRow(v, !!(mine[v.vid] && mine[v.vid]._p));
    };
    const apply = () => {
      let pk = 0, nv = 0, spy = 0, miss = 0;
      const list = [];
      for (const v of vill) {
        const x = mine[v.vid] || {};
        if (!x._p) continue;
        for (const [u, td] of Object.entries(v.cells)) {
          const inp = td.querySelector('input:not([type="checkbox"])');
          if (inp) setVal(inp, inp.disabled ? 0 : Math.min(x[u] || 0, v.units[u] || 0)); else if (x[u]) miss++;
        }
        pk += x._p; nv++; spy += x.spy || 0;
        list.push(`<span class="wd-v">${esc(v.name || v.vid)}: <b>${x._p}</b></span>`);
      }
      return { pk, nv, spy, miss, list };
    };
    // Ändert ein anderes Skript (z. B. MoleBot) die Auswahl später noch, wird sie wiederhergestellt –
    // aber nur, solange der Spieler selbst nichts auf der Seite angefasst hat.
    let touched = false;
    const intact = () => vill.every((v) => {
      const x = mine[v.vid] || {}, on = !!x._p;
      if (v.cb && v.cb.checked !== on) return false;
      if (v.row && v.row.classList.contains("call-village") && v.row.classList.contains("selected") !== on) return false;
      return !on || Object.entries(v.cells).every(([u, td]) => {
        const inp = td.querySelector('input:not([type="checkbox"])');
        return !inp || inp.disabled || (parseInt(inp.value, 10) || 0) === Math.min(x[u] || 0, v.units[u] || 0);
      });
    });
    const recheck = () => { if (!touched && !intact()) { tick(); apply(); } };
    for (const ev of ["pointerdown", "keydown"]) document.addEventListener(ev, (e) => {
      if (e.isTrusted && !(e.target.closest && e.target.closest(".sdh-box"))) touched = true;
    }, true);
    setTimeout(() => { tick(); setTimeout(() => { finish(); [700, 2000, 4000].forEach((ms) => setTimeout(recheck, ms)); }, 250); }, 900);     // nach anderen Skripten
    function finish() {
      const r = apply();
      const sum = cur.shares ? cur.shares.reduce((s, x) => s + x, 0) : 0;
      const units = [...new Set(vill.flatMap((v) => Object.keys(v.cells)))];
      big.innerHTML = r.pk
        ? `<b>${fmt(r.pk)} Pakete</b> aus ${r.nv} ${r.nv === 1 ? "Dorf" : "Dörfern"} vorausgewählt${r.spy ? "" : " (ohne Späher)"} – prüfen und abschicken.`
        : `<span class="none">Für dieses Ziel bleibt nichts übrig.</span>`;
      body.insertAdjacentHTML("beforeend", `${r.list.length ? `<div class="wd-vs">${r.list.join("")}</div>` : ""}
        ${r.miss ? `<div class="err">Bei ${r.miss} Einheiten fehlte das Eingabefeld – bitte Screenshot an Maltox.</div>` : ""}
        <details><summary>Details</summary>Plan: ${fmt(sum)} von ${fmt(cur.cap)} möglichen Paketen auf ${cur.targets.length} Ziele ·
          Pakete: ${esc(cur.types.map(pkgText).join(" / "))} · Reserve: ${esc(RES_UNITS.filter((u) => cur.res && cur.res[u]).map((u) => fmt(cur.res[u]) + " " + NAME[u]).join(", ") || "keine")} ·
          gelesen: ${vill.length} Dörfer${plan.allowed ? ` (${use.length} in den gewählten Gruppen)` : ""}, Einheiten: ${esc(units.join(", "))}</details>`);
      if (cur.seq) {
        const pp = ls.get(KEY, cur); pp.pos = ti; ls.set(KEY, pp);
        body.insertAdjacentHTML("beforeend", `<div class="wd-hint">Erst abschicken, dann (nach dem Neuladen) die Schnellleiste antippen und weiter.</div>`);
        seqButtons(body, pp, ti);
        resetGroup(pp);                  // Seite ist geladen – vorherige Gruppe gleich wieder einstellen
      }
    }
  }

  const q = new URL(location.href).searchParams;
  const isForum = /forum\.php/.test(location.pathname) || q.get("screen") === "forum";
  const isCall = q.get("screen") === "place" && q.get("mode") === "call";
  if (isForum) {
    if (!forumPage() && SEQ) { const m = "Warden: Keine SD-Tabelle gefunden – bitte im SD-Thread antippen."; if (window.UI && UI.ErrorMessage) UI.ErrorMessage(m); else alert(m); }
  } else if (isCall && q.get("sdh")) callPage();
  else if (SEQ) seqPanel();
})();
