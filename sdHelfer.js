/* SD-Helfer by Maltox – eigentlicher Code. Wird vom Tampermonkey-Lader sdHelfer.user.js immer im neuesten Stand geladen. */

/*
 * Ablauf
 *  1. Im Stammesforum (SD-Thread mit Tabelle „ID · Dorf · Spieler · offen“) erscheint über der Tabelle ein Kasten:
 *     Anzahl Pakete eingeben (leer = so viele wie möglich) → „Massen-UT öffnen“.
 *     Die Links der Spalte „offen“ gehen nacheinander auf, höchstens 4 pro Sekunde (Pop-ups für die Seite erlauben!).
 *  2. Auf jeder Massen-Unterstützung wählt das Skript die Truppen vor. Abschicken drückt der Spieler selbst.
 *
 * Regeln
 *  - Nur Dörfer der Gruppe „SD“ (Name einstellbar). Die Tabs öffnen gleich mit dieser Gruppe; ist doch eine andere offen,
 *    wechselt der Tab einmal selbst dorthin. Die Gruppen-ID lernt das Skript beim ersten Mal aus dem ersten Tab.
 *  - Ein Paket kommt immer komplett aus EINEM Dorf. Späher sind gern gesehen, aber optional: Pakete gehen auch ohne.
 *  - Verteilung anteilig zum Offen-Wert der Zeilen (doppelt so viel offen → doppelt so viele Pakete), nie mehr als offen.
 *  - Alle Tabs rechnen denselben Plan: Der erste geöffnete Tab legt fest, welches Dorf welchem Ziel wie viel schickt,
 *    die anderen übernehmen das. So schickt kein Dorf dieselben Truppen doppelt.
 *  - Keine eigenen Anfragen ans Spiel: Das Skript liest nur die Seiten, die du öffnest; Tabs gehen mit Abstand auf.
 */
(function () {
  "use strict";
  const KEY = "sdh_plan", KG = "sdh_group", KGN = "sdh_group_name";
  const PLAN_TTL = 30 * 60 * 1000;
  const OPEN_GAP = 260;   // ms zwischen zwei Tabs: höchstens ~4 Seitenaufrufe pro Sekunde
  const UNIT = [
    [/speer/i, "spear"], [/schwert/i, "sword"], [/axt|axtk/i, "axe"], [/bogen/i, "archer"], [/sp[äa]her/i, "spy"],
    [/leichte|lkav|\blk\b/i, "light"], [/beritten/i, "marcher"], [/schwere|skav|\bsk\b/i, "heavy"],
    [/ramm/i, "ram"], [/katapult|kata/i, "catapult"], [/paladin/i, "knight"],
  ];
  const OPTIONAL = new Set(["spy"]);
  // Handy/App: Aufruf über die Schnellleiste (window.sdhSeq = 1) → Ziele nacheinander statt Tabs
  const SEQ = !!window.sdhSeq;
  const NAME = { spear: "Speer", sword: "Schwert", axe: "Axt", archer: "Bogen", spy: "Späher", light: "LKav", marcher: "BB", heavy: "SKav", ram: "Rammen", catapult: "Katas", knight: "Paladin" };

  const ls = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
  };
  const groupName = () => String(ls.get(KGN, "SD") || "SD");
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const css = (el, s) => { el.style.cssText = s; return el; };

  function box(html, doc) {
    const d = (doc || document).createElement("div");
    d.className = "sdh-box";
    css(d, "border:2px solid #7d510f;background:#f4e4bc;padding:8px 10px;margin:8px 0;font:13px Verdana,Arial,sans-serif;color:#3a2a0a;border-radius:4px");
    d.innerHTML = html;
    return d;
  }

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

  // ------------------------------------------------------------------ Forum: SD-Tabelle erkennen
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

  function forumPage() {
    const found = forumDocs().flatMap((d) => findSdTables(d));
    if (!found.length) return false;
    for (const { table, rows } of found) {
      // Paketdefinition aus dem Beitrag, in dem die Tabelle steht
      let post = table.parentElement;
      for (let i = 0; i < 6 && post && !/1\s*Paket\s*=/i.test(post.textContent); i++) post = post.parentElement;
      const types = parsePackages(post ? post.textContent : document.body.textContent);
      const total = rows.reduce((s, r) => s + r.open, 0);
      const gid = ls.get(KG, null);
      const old = table.parentElement.querySelector(":scope > .sdh-box");
      if (old) old.remove();
      const b = box(`<b>SD-Helfer</b> · ${rows.length} Zeilen mit zusammen <b>${total}</b> offenen Paketen<br>
        ${types.length ? "Paket: " + types.map(fmtPkg).map(esc).join(" <i>oder</i> ") : "<span style='color:#b00'>Paketgröße nicht gefunden („1 Paket = …“)</span>"}<br>
        <label>Pakete schicken: <input type="number" min="1" class="sdh-n" placeholder="so viele wie möglich" style="width:150px"></label>
        <button type="button" class="btn sdh-go">${SEQ ? `Los – Ziele nacheinander (${rows.length})` : `Massen-UT öffnen (${rows.length})`}</button>
        <label style="margin-left:8px" title="Zum Ausprobieren: jedes Paket ist nur 1 Speer, 1 Schwert, 1 Späher"><input type="checkbox" class="sdh-test"> Test (1 Speer · 1 Schwert · 1 Späher)</label>
        <span style="margin-left:8px">Gruppe <input class="sdh-g" value="${esc(groupName())}" style="width:60px">
        ${gid ? "" : "<small>(Gruppe wird auf der ersten Massen-UT erkannt)</small>"}</span>
        <div class="sdh-msg" style="margin-top:4px;font-size:12px"></div>`, table.ownerDocument);
      table.parentElement.insertBefore(b, table);
      b.querySelector(".sdh-g").onchange = (e) => { ls.set(KGN, e.target.value.trim() || "SD"); ls.set(KG, null); };
      b.querySelector(".sdh-go").onclick = () => {
        const test = b.querySelector(".sdh-test").checked;
        if (!types.length && !test) { b.querySelector(".sdh-msg").textContent = "Ohne Paketgröße kann ich nichts verteilen."; return; }
        const n = parseInt(b.querySelector(".sdh-n").value, 10);
        let prev = null, vil = null;
        try { const gd = window.top.game_data || window.game_data; prev = gd && gd.group_id != null ? String(gd.group_id) : null; vil = gd && gd.village ? String(gd.village.id) : null; } catch (e) {}
        const plan = { id: Date.now().toString(36), ts: Date.now(), want: n > 0 ? n : null, types: test ? [{ spear: 1, sword: 1, spy: 1 }] : types, test, prevGroup: prev, village: vil,
                       targets: rows.map((r) => ({ id: r.id, open: r.open, dorf: r.dorf, href: r.href })), alloc: null, seq: SEQ, pos: -1 };
        ls.set(KEY, plan);
        if (SEQ) { goTarget(plan, 0); return; }
        let g = ls.get(KG, null);
        const msg = b.querySelector(".sdh-msg"), btn = b.querySelector(".sdh-go");
        let blocked = 0, i = 0;
        btn.disabled = true;
        // Nacheinander öffnen, höchstens 4 pro Sekunde (Spielregel: nicht mehr als 5 Anfragen pro Sekunde)
        const next = () => {
          const r = rows[i];
          const u = new URL(r.href, location.href);
          if (g) u.searchParams.set("group", g);
          u.searchParams.set("sdh", plan.id);
          u.searchParams.set("sdt", String(i));
          if (!window.open(u.toString(), "_blank")) blocked++;
          i++;
          msg.textContent = `Öffne ${i} von ${rows.length} …`;
          if (i < rows.length) {
            if (!g) {
              // Gruppen-ID noch unbekannt: Der erste Tab liest sie aus und wechselt selbst zur Gruppe.
              // Erst dann die übrigen öffnen – gleich mit der richtigen Gruppe, ohne zweites Laden.
              msg.textContent = `Suche Gruppe „${groupName()}“ im ersten Tab …`;
              let waited = 0;
              const poll = () => {
                g = ls.get(KG, null);
                if (g || waited >= 10000) { setTimeout(next, OPEN_GAP); return; }
                waited += 250; setTimeout(poll, 250);
              };
              poll();
              return;
            }
            setTimeout(next, OPEN_GAP); return;
          }
          btn.disabled = false;
          msg.innerHTML = blocked
            ? `<b style="color:#b00">${blocked} von ${rows.length} Tabs wurden vom Browser blockiert.</b> Pop-ups für diese Seite erlauben (Symbol rechts in der Adresszeile) und nochmal drücken.`
            : `${rows.length} Massen-Unterstützungen geöffnet${n > 0 ? ` – ${n} Pakete` : " – so viele Pakete wie möglich"}.`;
        };
        next();
      };
    }
    return true;
  }

  // ------------------------------------------------------------------ Massen-Unterstützung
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

  function readVillages() {
    // Massen-Unterstützung: je Dorf eine Zeile mit den verfügbaren Truppen als Zahl und einem Haken am Ende.
    // Erst mit gesetztem Haken werden die Zahlen zu Eingabefeldern.
    const vill = [];
    for (const tb of document.querySelectorAll("table")) {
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
      if (vill.length) {
        HEAD_CB = {};
        [...head.cells].forEach((c) => { const u = unitOfHeader(c); const hc = c.querySelector('input[type="checkbox"]'); if (u && hc) HEAD_CB[u] = hc; });
        break;
      }
    }
    if (vill.length) return vill;
    // ältere Ansicht: Felder call[dorf][einheit] direkt vorhanden
    const byVid = {};
    for (const inp of document.querySelectorAll('input[name^="call["]')) {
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

  function packagesOf(v, types) {
    // Pakete je Variante aus EINEM Dorf, optionale Einheiten (Späher) zählen nicht mit
    const left = Object.assign({}, v.units), res = [];
    for (const t of types) {
      const req = Object.entries(t).filter(([u]) => !OPTIONAL.has(u));
      const n = Math.max(0, Math.min(...req.map(([u, k]) => Math.floor((left[u] || 0) / k))));
      if (n > 0) { req.forEach(([u, k]) => { left[u] -= n * k; }); res.push({ t, n }); }
    }
    return { res, left };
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
    const pk = vill.map((v) => Object.assign({ vid: v.vid, spy: v.units.spy || 0 }, packagesOf(v, plan.types)))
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

  function groupCheck(banner) {
    // Gruppe „SD“ finden (Gruppenmenü der Seite), ID merken; andere Gruppe offen -> Knopf zum Wechseln
    const want = groupName().toLowerCase();
    const clean = (s) => s.replace(/[[\]<>]/g, "").trim().toLowerCase();
    let gid = null, current = null;
    for (const a of document.querySelectorAll('a[href*="group="]')) {
      const m = a.href.match(/[?&]group=(\d+)/);
      if (m && clean(a.textContent) === want) gid = m[1];
    }
    for (const s of document.querySelectorAll(".group-menu-item, .vis_item strong, #group_table strong, strong.group-menu-item")) {
      if (s.tagName === "STRONG" || s.classList.contains("selected")) current = clean(s.textContent);
    }
    const urlG = new URL(location.href).searchParams.get("group");
    if (gid) ls.set(KG, gid);
    const onSd = current === want || (gid && urlG === gid);
    if (!onSd && gid) {
      const u = new URL(location.href); u.searchParams.set("group", gid);
      if (!u.searchParams.get("sdg")) {
        // einmal selbst zur Gruppe wechseln (Merker sdg verhindert eine Schleife)
        u.searchParams.set("sdg", "1");
        banner.insertAdjacentHTML("beforeend", `<div style="margin-top:6px">Wechsle zur Gruppe „${esc(groupName())}“ …</div>`);
        if (SEQ) {
          banner.insertAdjacentHTML("beforeend", `<div style="margin-top:6px"><b>Gruppe gewechselt – bitte die Schnellleiste gleich nochmal antippen.</b></div>`);
        }
        location.replace(u.toString());
        return "redirect";
      }
      banner.insertAdjacentHTML("beforeend", `<div style="margin-top:6px"><b style="color:#b00">Gruppe „${esc(groupName())}“ ließ sich nicht öffnen.</b>
        <a class="btn" href="${esc(u.toString())}">Nochmal versuchen</a></div>`);
      return false;
    }
    if (!onSd && !gid) {
      banner.insertAdjacentHTML("beforeend", `<div style="margin-top:6px;color:#b00">Gruppe „${esc(groupName())}“ nicht gefunden – bitte oben in der Gruppenauswahl wählen.</div>`);
      return false;
    }
    return true;
  }

  function targetUrl(plan, i) {
    const u = new URL(plan.targets[i].href, location.href);
    const g = ls.get(KG, null);
    if (g) u.searchParams.set("group", g);
    u.searchParams.set("sdh", plan.id);
    u.searchParams.set("sdt", String(i));
    return u.toString();
  }
  function goTarget(plan, i) {
    const w = (() => { try { return window.top; } catch (e) { return window; } })() || window;
    w.location.href = targetUrl(plan, i);
  }
  function resetGroup(plan, el) {
    const gid = ls.get(KG, null);
    if (plan.prevGroup == null || !gid || String(plan.prevGroup) === String(gid)) { if (el) el.textContent = "Gruppe war schon richtig."; return; }
    const v = plan.village || new URL(location.href).searchParams.get("village") || "";
    fetch(`${location.origin}/game.php?${v ? "village=" + v + "&" : ""}screen=overview&group=${encodeURIComponent(plan.prevGroup)}`, { credentials: "same-origin" })
      .then(() => { if (el) el.textContent = "Gruppe wieder auf die vorherige gestellt."; }).catch(() => {});
  }
  function seqButtons(host, plan, done) {
    // Weiter-Knöpfe für den Handy-Modus: nächstes Ziel bzw. Abschluss
    const n = plan.targets.length;
    let nxt = done + 1;      // Ziele ohne Pakete überspringen
    while (nxt < n && plan.shares && !plan.shares[nxt]) nxt++;
    const d = (host.ownerDocument || document).createElement("div");
    d.style.cssText = "margin-top:8px;display:flex;flex-wrap:wrap;gap:6px;align-items:center";
    d.innerHTML = nxt < n
      ? `<button type="button" class="btn sdh-next" style="font-size:15px;padding:8px 12px">Nächstes Ziel (${nxt + 1}/${n}) →</button>
         <button type="button" class="btn sdh-stop">Beenden</button>`
      : `<b>Alle ${n} Ziele durch.</b> <button type="button" class="btn sdh-stop">Fertig – Gruppe zurückstellen</button>`;
    host.appendChild(d);
    const info = (host.ownerDocument || document).createElement("div");
    info.style.cssText = "font-size:11px;color:#6b5420;margin-top:4px";
    host.appendChild(info);
    const nb = d.querySelector(".sdh-next");
    if (nb) nb.onclick = () => { const p = ls.get(KEY, plan); p.pos = done; ls.set(KEY, p); goTarget(p, nxt); };
    d.querySelector(".sdh-stop").onclick = () => { const p = ls.get(KEY, plan); p.seq = false; ls.set(KEY, p); resetGroup(p, info); d.remove(); };
  }
  function seqPanel() {
    // Handy-Modus ohne Ziel in der Adresse (z. B. nach dem Abschicken): Wo geht es weiter?
    const plan = ls.get(KEY, null);
    const anchor = document.querySelector("#content_value") || document.body;
    if (!plan || !plan.seq || Date.now() - plan.ts > PLAN_TTL) {
      anchor.insertBefore(box("<b>SD-Helfer</b> · Im Forum im SD-Thread antippen, dann geht es los."), anchor.firstChild);
      return;
    }
    const b = box(`<b>SD-Helfer</b>${plan.test ? ' <b style="color:#b00">TEST</b>' : ""} · Ziel ${plan.pos + 1} von ${plan.targets.length} erledigt.`);
    anchor.insertBefore(b, anchor.firstChild);
    seqButtons(b, plan, plan.pos);
  }

  function markLoaded(plan, ti, banner) {
    // Alle Tabs geladen? Dann die Gruppe wieder auf die vorherige stellen (ein einziger Seitenaufruf im Hintergrund)
    if (plan.seq) return;          // Handy-Modus: erst am Ende per Knopf
    try { localStorage.setItem(`sdh_l_${plan.id}_${ti}`, "1"); } catch (e) { return; }
    const all = plan.targets.every((t, i) => localStorage.getItem(`sdh_l_${plan.id}_${i}`));
    const gid = ls.get(KG, null);
    if (!all || plan.prevGroup == null || !gid || String(plan.prevGroup) === String(gid)) return;
    if (localStorage.getItem(`sdh_reset_${plan.id}`)) return;
    localStorage.setItem(`sdh_reset_${plan.id}`, "1");
    const v = plan.village || new URL(location.href).searchParams.get("village") || "";
    setTimeout(() => {
      fetch(`${location.origin}/game.php?${v ? "village=" + v + "&" : ""}screen=overview&group=${encodeURIComponent(plan.prevGroup)}`,
            { credentials: "same-origin" })
        .then(() => banner.insertAdjacentHTML("beforeend", `<div style="font-size:11px;color:#6b5420">Alle Tabs geladen – Gruppe wieder auf die vorherige gestellt.</div>`))
        .catch(() => {});
      // alte Merker aufräumen
      try { Object.keys(localStorage).filter((k) => /^sdh_(l|reset)_/.test(k) && !k.includes(plan.id)).forEach((k) => localStorage.removeItem(k)); } catch (e) {}
    }, OPEN_GAP);
  }

  function callPage() {
    const p = new URL(location.href).searchParams;
    const pid = p.get("sdh"), ti = parseInt(p.get("sdt") || "", 10);
    if (!pid || isNaN(ti)) return;
    const plan = ls.get(KEY, null);
    const anchor = document.querySelector("#content_value") || document.body;
    anchor.querySelectorAll(":scope > .sdh-box").forEach((x) => x.remove());
    const banner = box("<b>SD-Helfer</b> ");
    anchor.insertBefore(banner, anchor.firstChild);
    if (!plan || plan.id !== pid || Date.now() - plan.ts > PLAN_TTL || !plan.targets[ti]) {
      banner.insertAdjacentHTML("beforeend", "Dieser Tab gehört zu einem alten Plan – im Forum neu öffnen.");
      return;
    }
    const tgt = plan.targets[ti];
    banner.insertAdjacentHTML("beforeend", `${plan.test ? '<b style="color:#b00">TEST</b> ' : ""}· Ziel <b>ID ${esc(tgt.id)}</b> ${esc(tgt.dorf)} (${tgt.open} offen)`);
    const gc = groupCheck(banner);
    if (gc !== "redirect") markLoaded(plan, ti, banner);
    if (gc !== true) return;
    const vill = readVillages();
    if (!vill.length) {
      banner.insertAdjacentHTML("beforeend", "<div style='color:#b00'>Keine Truppenfelder gefunden – ist das die Massen-Unterstützung? Bitte Screenshot an Maltox.</div>");
      return;
    }
    // Den Plan rechnet nur der erste Tab; alle anderen übernehmen ihn (gleiche Truppen nie doppelt verplanen)
    let cur = ls.get(KEY, plan);
    if (!cur.alloc) {
      const r = makeAlloc(cur, vill);
      cur = Object.assign({}, cur, { alloc: r.alloc, shares: r.shares, cap: r.cap, total: r.total });
      const again = ls.get(KEY, null);
      if (again && again.id === cur.id && again.alloc) cur = again; else ls.set(KEY, cur);
    }
    const mine = cur.alloc[ti] || {};
    const used = new Set();
    Object.values(mine).forEach((a) => Object.keys(a).forEach((u) => { if (u !== "_p" && a[u] > 0) used.add(u); }));
    const tick = () => {
      // 1) Oben genau die Einheiten anhaken, die verschickt werden; 2) Haken je Dorf setzen bzw. entfernen
      for (const [u, hc] of Object.entries(HEAD_CB)) setChecked(hc, used.has(u));
      for (const v of vill) setChecked(v.cb, !!(mine[v.vid] && mine[v.vid]._p));
    };
    const apply = () => {
      // 2) Felder füllen (erscheinen erst nach dem Haken)
      let pk = 0, nv = 0, spy = 0, miss = 0;
      for (const v of vill) {
        const a = mine[v.vid] || {};
        if (!a._p) continue;
        for (const [u, td] of Object.entries(v.cells)) {
          const inp = td.querySelector('input:not([type="checkbox"])');
          // nie mehr eintragen, als das Dorf hat (gesperrte Felder = keine Truppen dieser Art)
          if (inp) setVal(inp, inp.disabled ? 0 : Math.min(a[u] || 0, v.units[u] || 0)); else if (a[u]) miss++;
        }
        pk += a._p; nv++; spy += a.spy || 0;
      }
      return { pk, nv, spy, miss };
    };
    // kurz warten, damit andere Skripte (z. B. MoleBot) nicht hinterher überschreiben
    setTimeout(() => {
      tick();
      setTimeout(finish, 250);
    }, 900);
    function finish() {
      const r = apply();
      // Diagnose: was wurde gelesen?
      const units = [...new Set(vill.flatMap((v) => Object.keys(v.cells)))];
      const mineV = Object.keys(mine).filter((k) => mine[k]._p);
      banner.insertAdjacentHTML("beforeend", `<div style="font-size:11px;color:#6b5420">Gelesen: ${vill.length} Dörfer, ${vill.filter((v) => v.cb).length} Haken, Einheiten: ${esc(units.join(", ") || "keine")} · für dieses Ziel: ${mineV.length} Dörfer${mineV.length ? " (" + esc(mineV.map((k) => (vill.find((v) => v.vid === k) || {}).name || k).join(", ")) + ")" : ""} · Paket: ${esc(cur.types.map(fmtPkg).join(" oder "))}</div>`);
      if (r.miss) banner.insertAdjacentHTML("beforeend", `<div style="color:#b00">Bei ${r.miss} Einheiten fehlte das Eingabefeld nach dem Haken – bitte Screenshot an Maltox.</div>`);
      const sum = cur.shares ? cur.shares.reduce((s, x) => s + x, 0) : 0;
      banner.insertAdjacentHTML("beforeend", r.pk
        ? `<div style="margin-top:4px;font-size:14px"><b>${r.pk} Pakete</b> aus ${r.nv} ${r.nv === 1 ? "Dorf" : "Dörfern"} vorausgewählt${r.spy ? "" : " (ohne Späher)"} – prüfen und abschicken.</div>
           <div style="font-size:11px;color:#6b5420">Plan: ${sum} von ${cur.cap} möglichen Paketen auf ${cur.targets.length} Ziele verteilt.</div>`
        : `<div style="margin-top:4px"><b>Für dieses Ziel bleibt nichts übrig</b> (insgesamt ${cur.cap} Pakete möglich, ${sum} verteilt).</div>`);
      if (cur.seq) {
        const p = ls.get(KEY, cur); p.pos = ti; ls.set(KEY, p);
        banner.insertAdjacentHTML("beforeend", `<div style="font-size:12px;margin-top:4px">Erst abschicken, dann (nach dem Neuladen) die Schnellleiste antippen und weiter.</div>`);
        seqButtons(banner, p, ti);
      }
    };
  }

  const q = new URL(location.href).searchParams;
  const isForum = /forum\.php/.test(location.pathname) || q.get("screen") === "forum";
  const isCall = q.get("screen") === "place" && q.get("mode") === "call";
  if (isForum) { if (!forumPage() && SEQ) { const m = "SD-Helfer: Keine SD-Tabelle gefunden – bitte im SD-Thread antippen."; if (window.UI && UI.ErrorMessage) UI.ErrorMessage(m); else alert(m); } }
  else if (isCall && q.get("sdh")) callPage();
  else if (SEQ) seqPanel();
})();
