// Reaper by Maltox – eigenes Farm-Skript für Die Stämme (vormals Arbeitstitel FarmPilot)
// Planung vom Ziel aus (nächstes Dorf mit Truppen), Beute-Priorität, Abstände, B bei Verlusten.
// Hinweis für Entwickler: Teile des Ladens/Sendens stammen ursprünglich aus FarmGod (Warre).
// Jeder Farm wird einzeln per Klick/Taste abgeschickt – kein automatisches Senden.

ScriptAPI.register('Reaper', true, 'Warre', 'nl.tribalwars@coma.innogames.de');

window.Reaper = {};
// Logo; lädt es nicht, erscheinen die Schwerter
window.Reaper.logo = `<span class="rp-ic"><img src="https://maltox-ds.github.io/ds-scripts/reaper-logo.png" alt="" onerror="this.parentNode.classList.add('rp-noimg');this.replaceWith('⚔')"></span>`;

/* [Maltox] Gemeinsame Bot-Schutz-Erkennung (gleicher Block in Reaper, FarmGod, Ranger, Raubzug).
   Am PC zeigt das Spiel „Bot-Schutz“ in der Questleiste (#botprotection_quest) und nimmt es nach dem Lösen
   selbst wieder weg. Reste wie der unsichtbare Captcha-Rahmen zählen dort nicht.
   Ist das Rätsel offen, bleibt alles angehalten. */
window.dsBot = window.dsBot || (function () {
  const SEL = '#botprotection_quest, .bot-protection-row';
  const FRAMES = 'iframe[src*="hcaptcha"], iframe[src*="recaptcha"]';
  let old = new WeakSet();   // Reste eines bestätigt gelösten Rätsels (Handy)
  let libOk = false;
  let after = null;
  const lib = () => !!(window.hcaptcha || window.grecaptcha);
  const desktop = () => !!document.querySelector('#questlog_new') && !document.querySelector('#mobileHeader');
  const shown = (el) => {
    const r = el.getBoundingClientRect();
    if (r.width < 100 || r.height < 100 || r.bottom <= 0 || r.right <= 0) return false;
    for (let e = el; e && e.nodeType === 1; e = e.parentElement) {
      const c = getComputedStyle(e);
      if (c.display === 'none' || c.visibility === 'hidden' || c.opacity === '0') return false;
    }
    return true;
  };
  // Rätsel offen? libNew: Captcha-Bibliothek wurde erst nach dem Skriptstart geladen
  const now = (libNew) => {
    const frames = [...document.querySelectorAll(FRAMES)];
    if (frames.some(shown)) return true;
    const marks = [...document.querySelectorAll(SEL)];
    if (desktop()) return marks.length > 0;
    return marks.concat(frames).some((el) => !old.has(el)) || (!!libNew && lib() && !libOk);
  };
  // Am Handy fehlt das Zeichen auf der Seite: einmal beim Spiel nachsehen, ob der Schutz weg ist
  const check = () =>
    fetch(location.href.split('#')[0], { credentials: 'same-origin', cache: 'no-store' })
      .then((r) => (r.ok ? r.text() : ''))
      .then((html) => /game_data/.test(html) &&
        !new DOMParser().parseFromString(html, 'text/html').querySelector(SEL + ', ' + FRAMES))
      .catch(() => false);
  const close = () => { const b = document.getElementById('dsBotBox'); if (b) b.remove(); };
  // Hinweis mit Knopf. Weiter geht es nur nach einem echten Klick/Tipp, nie per Taste oder Skript.
  const ask = (name, cb) => {
    after = cb;
    if (document.getElementById('dsBotBox')) return;
    const box = document.createElement('div');
    box.id = 'dsBotBox';
    box.style.cssText = 'position:fixed;left:50%;bottom:calc(env(safe-area-inset-bottom) + 96px);transform:translateX(-50%);z-index:2147483000;width:min(380px,92vw);box-sizing:border-box;' +
      'background:#1B1A20;color:#F7F1E7;border:1px solid #D9A441;border-radius:14px;padding:13px 14px;font:14px/1.4 Inter,system-ui,sans-serif;text-align:left;box-shadow:0 12px 34px rgba(0,0,0,.6)';
    const text = document.createElement('div');
    text.textContent = name + ' ist angehalten. Bitte erst das Bot-Rätsel im Spiel lösen, dann hier weitermachen.';
    const row = document.createElement('div');
    row.style.cssText = 'display:flex;gap:8px;margin-top:10px';
    const mk = (label, gold) => {
      const b = document.createElement('button');
      b.type = 'button'; b.tabIndex = -1; b.textContent = label;
      b.style.cssText = 'font:600 14px Inter,system-ui,sans-serif;min-height:42px;padding:8px 14px;border-radius:10px;cursor:pointer;border:1px solid #D9A441;' +
        (gold ? 'flex:1;background:#D9A441;color:#1A1206' : 'background:transparent;color:#F7F1E7');
      row.appendChild(b);
      return b;
    };
    const go = mk('Gelöst – weiter', true);
    const no = mk('Schließen', false);
    no.addEventListener('click', close);
    go.addEventListener('click', (e) => {
      if (!e.isTrusted || e.detail === 0 || go.disabled) return;
      const open = () => { text.textContent = 'Der Bot-Schutz ist noch aktiv. Bitte das Rätsel im Spiel lösen.'; };
      const done = () => { const f = after; after = null; close(); if (f) f(); };
      if (desktop()) return now() ? open() : done();
      if ([...document.querySelectorAll(FRAMES)].some(shown)) return open();
      go.disabled = true;
      text.textContent = 'Prüfe …';
      check().then((ok) => {
        setTimeout(() => { go.disabled = false; }, 3000);
        if (!ok) return open();
        document.querySelectorAll(SEL + ', ' + FRAMES).forEach((el) => old.add(el));
        libOk = true;
        done();
      });
    });
    box.append(text, row);
    document.body.appendChild(box);
  };
  // Neuer Alarm: frühere Bestätigung gilt nicht mehr
  const reset = () => { old = new WeakSet(); libOk = false; };
  return { now, ask, reset, lib };
})();

/* [Maltox] Bot-Schutz des Spiels: steht das Rätsel auf der Seite oder kommt es in einer geladenen Seite,
   hält Reaper sofort an – nichts wird weiter geladen oder geschickt. */
window.Reaper.botSel = '#botprotection_quest, .bot-protection-row';
window.Reaper.botStop = false;
/* Am Handy zeichnet die App nur einen „B“-Knopf. Erkennbar ist der Bot-Schutz dort daran,
   dass das Spiel das Rätsel (hCaptcha / reCAPTCHA) nachgeladen hat. */
/* [Maltox] Nur werten, wenn das Rätsel NACH dem Start von Reaper nachgeladen wurde oder ein
   Rätsel-Fenster auf der Seite steht. War hCaptcha schon beim Start geladen (z. B. von einem
   bereits gelösten Rätsel, die Bibliothek bleibt bis zum Neuladen), blockiert das nicht mehr. */
window.Reaper.captchaAtStart = !!(window.hcaptcha || window.grecaptcha);
window.Reaper.botNow = function () {
  return window.dsBot.now(!window.Reaper.captchaAtStart);
};
window.Reaper.botIn = function ($html) {
  try {
    return !!($html && ($html.find(window.Reaper.botSel).length || $html.filter(window.Reaper.botSel).length));
  } catch (e) {
    return false;
  }
};
window.Reaper.botAlarm = function (cb) {
  if (!window.Reaper.botStop) window.dsBot.reset();
  window.Reaper.botStop = true;
  window.dsBot.ask('Reaper', () => {
    window.Reaper.botStop = false;
    if (window.Reaper.botResume) window.Reaper.botResume();
    if (typeof cb === 'function') cb();
  });
};
window.Reaper.Library = (function () {
  /**** TribalWarsLibrary.js ****/
  if (typeof window.twLib === 'undefined') {
    window.twLib = {
      queues: null,
      init: function () {
        if (this.queues === null) {
          this.queues = this.queueLib.createQueues(5);
        }
      },
      queueLib: {
        maxAttempts: 3,
        Item: function (action, arg, promise = null) {
          this.action = action;
          this.arguments = arg;
          this.promise = promise;
          this.attempts = 0;
        },
        Queue: function () {
          this.list = [];
          this.working = false;
          this.length = 0;

          this.doNext = function () {
            let item = this.dequeue();
            let self = this;

            if (item.action == 'openWindow') {
              window
                .open(...item.arguments)
                .addEventListener(
                  'DOMContentLoaded',
                  function () {
                    self.start();
                  }
                );
            } else {
              $[item.action](...item.arguments)
                .done(function () {
                  item.promise.resolve.apply(null, arguments);
                  self.start();
                })
                .fail(function () {
                  item.attempts += 1;
                  if (
                    item.attempts <
                    twLib.queueLib.maxAttempts
                  ) {
                    self.enqueue(item, true);
                  } else {
                    item.promise.reject.apply(
                      null,
                      arguments
                    );
                  }

                  self.start();
                });
            }
          };

          this.start = function () {
            if (this.length) {
              this.working = true;
              this.doNext();
            } else {
              this.working = false;
            }
          };

          this.dequeue = function () {
            this.length -= 1;
            return this.list.shift();
          };

          this.enqueue = function (item, front = false) {
            front ? this.list.unshift(item) : this.list.push(item);
            this.length += 1;

            if (!this.working) {
              this.start();
            }
          };
        },
        createQueues: function (amount) {
          let arr = [];

          for (let i = 0; i < amount; i++) {
            arr[i] = new twLib.queueLib.Queue();
          }

          return arr;
        },
        addItem: function (item) {
          let leastBusyQueue = twLib.queues
            .map((q) => q.length)
            .reduce((next, curr) => (curr < next ? curr : next), 0);
          twLib.queues[leastBusyQueue].enqueue(item);
        },
        orchestrator: function (type, arg) {
          let promise = $.Deferred();
          let item = new twLib.queueLib.Item(type, arg, promise);

          twLib.queueLib.addItem(item);

          return promise;
        },
      },
      ajax: function () {
        return twLib.queueLib.orchestrator('ajax', arguments);
      },
      get: function () {
        return twLib.queueLib.orchestrator('get', arguments);
      },
      post: function () {
        return twLib.queueLib.orchestrator('post', arguments);
      },
      openWindow: function () {
        let item = new twLib.queueLib.Item('openWindow', arguments);

        twLib.queueLib.addItem(item);
      },
    };

    twLib.init();
  }

  /**** Script Library ****/
  const setUnitSpeeds = function () {
    let unitSpeeds = {};
    let unitCarry = {};

    $.when($.get('/interface.php?func=get_unit_info')).then((xml) => {
      $(xml)
        .find('config')
        .children()
        .map((i, el) => {
          unitSpeeds[$(el).prop('nodeName')] = $(el)
            .find('speed')
            .text()
            .toNumber();
          unitCarry[$(el).prop('nodeName')] = $(el).find('carry').text().toNumber() || 0;
        });
      localStorage.setItem('Reaper_unitCarry', JSON.stringify(unitCarry));

      localStorage.setItem(
        'Reaper_unitSpeeds',
        JSON.stringify(unitSpeeds)
      );
    });
  };

  const getUnitSpeeds = function () {
    return JSON.parse(localStorage.getItem('Reaper_unitSpeeds')) || false;
  };

  const getUnitCarry = function () {
    try { return JSON.parse(localStorage.getItem('Reaper_unitCarry')) || false; } catch (e) { return false; }
  };

  if (!getUnitSpeeds() || !getUnitCarry()) setUnitSpeeds();

  const determineNextPage = function (page, $html) {
    let villageLength =
      $html.find('#scavenge_mass_screen').length > 0
        ? $html.find('tr[id*="scavenge_village"]').length
        : $html.find('tr.row_a, tr.row_ax, tr.row_b, tr.row_bx').length;
    let navSelect = $html
      .find('.paged-nav-item')
      .first()
      .closest('td')
      .find('select')
      .first();
    // Commented out the old version of the code, updated in April 2024
    // The old version did not count the number of pages in the loot assistant properly when there were more than 15 or so due to the way the UI changes to not show all pages
    // let navLength = ($html.find('#am_widget_Farm').length > 0) ? $html.find('#plunder_list_nav').first().find('a.paged-nav-item').length : ((navSelect.length > 0) ? navSelect.find('option').length - 1 : $html.find('.paged-nav-item').not('[href*="page=-1"]').length);
    let navLength =
      $html.find('#am_widget_Farm').length > 0
        ? parseInt(
          $('#plunder_list_nav')
            .first()
            .find('a.paged-nav-item, strong.paged-nav-item')
          [
            $('#plunder_list_nav')
              .first()
              .find(
                'a.paged-nav-item, strong.paged-nav-item'
              ).length - 1
          ].textContent.replace(/\D/g, '')
        ) - 1
        : navSelect.length > 0
          ? navSelect.find('option').length - 1
          : $html.find('.paged-nav-item').not('[href*="page=-1"]').length;
    let pageSize =
      $('#mobileHeader').length > 0
        ? 10
        : parseInt($html.find('input[name="page_size"]').val());

    // [Maltox] "Alle" (page=-1) liefert höchstens 1000 Zeilen. Bei mehr Einträgen
    // auf der passenden normalen Seite weiterlesen. Ist die Seitengröße nicht
    // lesbar, ab Seite 1 weiterlesen – doppelte Einträge schaden nicht, fehlende schon.
    // [Maltox] Letzte Seite merken: die übrigen Seiten lassen sich dann nebeneinander laden (siehe processAllPages)
    determineNextPage.last = navLength;
    if (page == -1 && villageLength >= 1000) {
      let ps = parseInt(pageSize);
      if (!(ps > 0)) ps = 1000;
      let next = Math.floor(1000 / ps);
      return next > 0 ? next : 1;
    } else if (page >= 0 && page < navLength) {
      return page + 1;
    }

    return false;
  };

  const processPage = function (url, page, wrapFn) {
    let pageText = url.match('am_farm')
      ? `&Farm_page=${page}`
      : `&page=${page}`;

    if (window.Reaper.botStop || window.Reaper.botNow()) {
      window.Reaper.botAlarm();
      return Promise.reject(new Error('Bot-Schutz'));
    }

    return twLib
      .ajax({
        url: url + pageText,
      })
      .then((html) => {
        let $html = $(html);
        // [Maltox] Jede geladene Seite auf das Bot-Rätsel prüfen
        if (window.Reaper.botIn($html) || window.Reaper.botNow()) {
          window.Reaper.botAlarm();
          return Promise.reject(new Error('Bot-Schutz'));
        }
        return wrapFn(page, $html);
      });
  };

  // [Maltox] Erst die erste Seite, dann alle übrigen nebeneinander: höchstens 5 gleichzeitig und mindestens
  // 260 ms zwischen zwei Anfragen (also nie mehr als 4 pro Sekunde – unter der Grenze des Spiels).
  // Vorher kam eine Seite nach der anderen: am Handy zeigt die Befehlsübersicht nur 10 Zeilen pro Seite,
  // bei 1.400 Befehlen waren das ~40 Abrufe hintereinander (über eine Minute).
  const POOL = 5, GAP = 260;
  let lastStart = 0;
  const spaced = function () {
    const wait = Math.max(0, lastStart + GAP - Date.now());
    lastStart = Date.now() + wait;
    return new Promise((res) => setTimeout(res, wait));
  };
  const fetchPage = function (url, page) {
    let pageText = url.match('am_farm') ? `&Farm_page=${page}` : `&page=${page}`;
    if (window.Reaper.botStop || window.Reaper.botNow()) {
      window.Reaper.botAlarm();
      return Promise.reject(new Error('Bot-Schutz'));
    }
    const st = stat(url);
    let t0;
    return spaced()
      .then(() => { t0 = Date.now(); return twLib.ajax({ url: url + pageText }); })
      .then((html) => {
        const t1 = Date.now();
        st.pages++; st.fetch += t1 - t0;
        if (typeof html === 'string') st.kb += Math.round(html.length / 1024);
        // [Maltox] Ohne Einfügen ins Dokument zerlegen: $(html) legt jedes Bild an und lädt es –
        // bei über 1.000 Befehlszeilen am Handy sehr langsam. DOMParser lädt nichts und führt nichts aus.
        let $html = typeof html === 'string' && typeof DOMParser === 'function'
          ? $(new DOMParser().parseFromString(html, 'text/html').body)
          : $(html);
        st.parse += Date.now() - t1;
        if (window.Reaper.botIn($html) || window.Reaper.botNow()) {
          window.Reaper.botAlarm();
          return Promise.reject(new Error('Bot-Schutz'));
        }
        return $html;
      });
  };

  // [Maltox] Wo die Zeit hingeht (geht in den Zeitbericht an Sentinel): je Übersicht Seiten, KB, Laden, Zerlegen, Auswerten
  const loadStats = {};
  const stat = function (url) {
    const k = /am_farm/.test(url) ? 'Farm' : /mode=commands/.test(url) ? 'Befehle' : /mode=combined/.test(url) ? 'Dörfer' : 'Sonst';
    return loadStats[k] || (loadStats[k] = { pages: 0, kb: 0, fetch: 0, parse: 0, proc: 0, rows: 0, stopped: null });
  };
  const statText = function () {
    return Object.entries(loadStats).map(([k, v]) =>
      `${k}: ${v.pages} S., ${v.rows ? v.rows + ' Zeilen nach S. 1, ' : ''}${v.kb} KB, laden ${(v.fetch / 1000).toFixed(1)} s, zerlegen ${(v.parse / 1000).toFixed(1)} s, auswerten ${(v.proc / 1000).toFixed(1)} s${v.stopped === null ? '' : typeof v.stopped === 'string' ? ', ' + v.stopped : ', Ende bei S. ' + v.stopped}`).join(' · ');
  };
  const timed = function (url, fn, $h) {
    const t = Date.now();
    const r = fn($h);
    stat(url).proc += Date.now() - t;
    return r;
  };

  const processAllPages = function (url, processorFn, opts) {
    let first = url.match('am_farm') || url.match('scavenge_mass') ? 0 : -1;
    return fetchPage(url, first).then(($html) => {
      let next = determineNextPage(first, $html);
      let last = determineNextPage.last;
      let out0 = timed(url, processorFn, $html);
      if (next !== false && opts && opts.firstOnly) {
        stat(url).stopped = 'nur S. 1';
        return out0;
      }
      if (next === false) return out0;
      let pages = [];
      for (let p = next; p <= last; p++) pages.push(p);
      if (!pages.length) pages.push(next);
      let results = new Array(pages.length);
      let idx = 0, stop = false, firstRows = {};
      // [Maltox] Am Handy stimmt die gelesene Seitenzahl nicht (es kamen 467 Seiten / 68 MB statt ~40):
      // aufhören, sobald eine Seite leer ist oder dieselben Zeilen wie eine andere zeigt (Seite hinter dem Ende)
      const rowsOf = ($h) => $h.find('#scavenge_mass_screen').length > 0
        ? $h.find('tr[id*="scavenge_village"]')
        : $h.find('tr.row_a, tr.row_ax, tr.row_b, tr.row_bx');
      const worker = function () {
        if (stop || idx >= pages.length || window.Reaper.botStop) return Promise.resolve();
        let k = idx++;
        return fetchPage(url, pages[k]).then(($h) => {
          const rows = rowsOf($h);
          const sig = rows.length ? (rows.first().text() + '|' + rows.last().text()).replace(/\s+/g, ' ') : '';
          if (!rows.length || firstRows[sig] !== undefined) {
            stop = true;
            stat(url).stopped = pages[k];
          } else {
            firstRows[sig] = k;
            results[k] = $h;
            stat(url).rows += rows.length;
          }
          return worker();
        });
      };
      let workers = [];
      for (let w = 0; w < Math.min(POOL, pages.length); w++) workers.push(worker());
      // (höchstens POOL-1 Seiten werden nach dem Ende noch abgerufen – sie laufen schon, wenn die leere Seite ankommt)
      return Promise.all(workers).then(() => {
        // in Seitenreihenfolge verarbeiten, wie vorher
        let out = out0;
        results.forEach(($h) => { if ($h) out = timed(url, processorFn, $h); });
        return out;
      });
    });
  };

  const getDistance = function (origin, target) {
    let a = origin.toCoord(true).x - target.toCoord(true).x;
    let b = origin.toCoord(true).y - target.toCoord(true).y;

    return Math.hypot(a, b);
  };

  const subtractArrays = function (array1, array2) {
    let result = array1.map((val, i) => {
      return val - array2[i];
    });

    return result.some((v) => v < 0) ? false : result;
  };

  const getCurrentServerTime = function () {
    let [hour, min, sec, day, month, year] = $('#serverTime')
      .closest('p')
      .text()
      .match(/\d+/g);
    return new Date(year, month - 1, day, hour, min, sec).getTime();
  };

  const timestampFromString = function (timestr) {
    let d = $('#serverDate')
      .text()
      .split('/')
      .map((x) => +x);
    let todayPattern = new RegExp(
      window.lang['aea2b0aa9ae1534226518faaefffdaad'].replace(
        '%s',
        '([\\d+|:]+)'
      )
    ).exec(timestr);
    let tomorrowPattern = new RegExp(
      window.lang['57d28d1b211fddbb7a499ead5bf23079'].replace(
        '%s',
        '([\\d+|:]+)'
      )
    ).exec(timestr);
    let laterDatePattern = new RegExp(
      window.lang['0cb274c906d622fa8ce524bcfbb7552d']
        .replace('%1', '([\\d+|\\.]+)')
        .replace('%2', '([\\d+|:]+)')
    ).exec(timestr);
    let t, date;

    if (todayPattern !== null) {
      t = todayPattern[1].split(':');
      date = new Date(d[2], d[1] - 1, d[0], t[0], t[1], t[2], t[3] || 0);
    } else if (tomorrowPattern !== null) {
      t = tomorrowPattern[1].split(':');
      date = new Date(
        d[2],
        d[1] - 1,
        d[0] + 1,
        t[0],
        t[1],
        t[2],
        t[3] || 0
      );
    } else {
      d = (laterDatePattern[1] + d[2]).split('.').map((x) => +x);
      t = laterDatePattern[2].split(':');
      date = new Date(d[2], d[1] - 1, d[0], t[0], t[1], t[2], t[3] || 0);
    }

    return date.getTime();
  };

  String.prototype.toCoord = function (objectified) {
    let c = (this.match(/\d{1,3}\|\d{1,3}/g) || [false]).pop();
    return c && objectified
      ? { x: c.split('|')[0], y: c.split('|')[1] }
      : c;
  };

  String.prototype.toNumber = function () {
    return parseFloat(this);
  };

  Number.prototype.toNumber = function () {
    return parseFloat(this);
  };

  return {
    getUnitSpeeds,
    getUnitCarry,
    processPage,
    statText,
    loadStats,
    processAllPages,
    getDistance,
    subtractArrays,
    getCurrentServerTime,
    timestampFromString,
  };
})();

window.Reaper.Translation = (function () {
  const msg = {
    nl_NL: {
      missingFeatures:
        'Script vereist een premium account en farm assistent!',
      options: {
        title: 'Reaper Opties',
        warning:
          '<b>Waarschuwingen:</b><br>- Zorg dat A is ingesteld als je standaard microfarm en B als een grotere microfarm<br>- Zorg dat de farm filters correct zijn ingesteld voor je het script gebruikt',
        filterImage:
          'https://maltox-ds.github.io/ds-scripts/reaperFilters.png',
        group: 'Uit welke groep moet er gefarmd worden:',
        distance: 'Maximaal aantal velden dat farms mogen lopen:',
        time: 'Hoe veel tijd in minuten moet er tussen farms zitten:',
        losses: 'Verstuur farm naar dorpen met gedeeltelijke verliezen:',
        maxloot: 'Verstuur een B farm als de buit vorige keer vol was:',
        newbarbs: 'Voeg nieuwe barbarendorpen toe om te farmen:',
        button: 'Plan farms',
      },
      table: {
        noFarmsPlanned:
          'Er kunnen met de opgegeven instellingen geen farms verstuurd worden.',
        origin: 'Oorsprong',
        target: 'Doel',
        fields: 'Velden',
        farm: 'Farm',
        goTo: 'Ga naar',
      },
      messages: {
        villageChanged: 'Succesvol van dorp veranderd!',
        villageError:
          'Alle farms voor het huidige dorp zijn reeds verstuurd!',
        sendError: 'Error: farm niet verstuurd!',
      },
    },
    hu_HU: {
      missingFeatures:
        'A scriptnek szÃ¼ksÃ©ge van PrÃ©mium fiÃ³kra Ã©s FarmkezelÅ‘re!',
      options: {
        title: 'Reaper opciÃ³k',
        warning:
          '<b>Figyelem:</b><br>- Bizonyosodj meg rÃ³la, hogy az "A" sablon az alapÃ©rtelmezett Ã©s a "B" egy nagyobb mennyisÃ©gÅ± mikrÃ³-farm<br>- Bizonyosodj meg rÃ³la, hogy a farm-filterek megfelelÅ‘en vannak beÃ¡llÃ­tva mielÅ‘tt hasznÃ¡lod a sctiptet',
        filterImage:
          'https://maltox-ds.github.io/ds-scripts/reaperFilters.png',
        group: 'EbbÅ‘l a csoportbÃ³l kÃ¼ldje:',
        distance: 'MaximÃ¡lis mezÅ‘ tÃ¡volsÃ¡g:',
        time: 'Mekkora idÅ‘intervallumban kÃ¼ldje a tÃ¡madÃ¡sokat percben:',
        losses: 'KÃ¼ldjÃ¶n tÃ¡madÃ¡st olyan falvakba ahol rÃ©szleges vesztesÃ©ggel jÃ¡rhat a tÃ¡madÃ¡s:',
        maxloot:
          'A "B" sablont kÃ¼ldje abban az esetben, ha az elÅ‘zÅ‘ tÃ¡madÃ¡s maximÃ¡lis fosztogatÃ¡ssal jÃ¡rt:',
        newbarbs: 'Adj hozzÃ¡ Ãºj barbÃ¡r falukat:',
        button: 'Farm megtervezÃ©se',
      },
      table: {
        noFarmsPlanned:
          'A jelenlegi beÃ¡llÃ­tÃ¡sokkal nem lehet Ãºj tÃ¡madÃ¡st kikÃ¼ldeni.',
        origin: 'Origin',
        target: 'CÃ©lpont',
        fields: 'TÃ¡volsÃ¡g',
        farm: 'Farm',
        goTo: 'Go to',
      },
      messages: {
        villageChanged: 'Falu sikeresen megvÃ¡ltoztatva!',
        villageError: 'Minden farm kiment a jelenlegi falubÃ³l!',
        sendError: 'Hiba: Farm nemvolt elkÃ¼ldve!',
      },
    },
    int: {
      missingFeatures:
        'Script requires a premium account and loot assistent!',
      options: {
        title: 'Reaper Options',
        warning:
          '<b>Warning:</b><br>- Make sure A is set as your default microfarm and B as a larger microfarm<br>- Make sure the farm filters are set correctly before using the script',
        filterImage:
          'https://maltox-ds.github.io/ds-scripts/reaperFilters.png',
        group: 'Send farms from group:',
        distance: 'Maximum fields for farms:',
        time: 'How much time in minutes should there be between farms:',
        losses: 'Send farm to villages with partial losses:',
        maxloot: 'Send a B farm if the last loot was full:',
        newbarbs: 'Add new barbs te farm:',
        button: 'Plan farms',
      },
      table: {
        noFarmsPlanned:
          'No farms can be sent with the specified settings.',
        origin: 'Origin',
        target: 'Target',
        fields: 'fields',
        farm: 'Farm',
        goTo: 'Go to',
      },
      messages: {
        villageChanged: 'Successfully changed village!',
        villageError:
          'All farms for the current village have been sent!',
        sendError: 'Error: farm not send!',
      },
    },
  };

  const get = function () {
    let lang = msg.hasOwnProperty(game_data.locale)
      ? game_data.locale
      : 'int';
    return msg[lang];
  };

  return {
    get,
  };
})();

window.Reaper.Main = (function (Library, Translation) {
  const lib = Library;
  const t = Translation.get();
  let curVillage = null;
  let farmBusy = false;
  let liveArrivals = {}; // [Maltox] tatsächliche Ankunftszeiten je Ziel (Sekunden)
  let liveUnits = {}; // [Reaper] zuletzt vom Server gemeldete Truppen je Herkunftsdorf
  const num = (x) => parseInt(String(x).replace(/\./g, '')) || 0;
  // Reichen die Truppen laut letzter Serverantwort? Ohne (frische) Angabe: ja
  const liveEnough = function (origin, units) {
    const l = liveUnits[origin];
    if (!l || Date.now() - l.ts > 300000) return true;
    return Object.keys(units || {}).every((u) => !(u in l.units) || num(l.units[u]) >= units[u]);
  };
  let sendErrors = 0; // [Maltox] Fehler beim Abschicken in Folge

  // [Reaper] Gemeinsame Einstellungen über Sentinel: wer Sentinel eingerichtet hat, holt beim Öffnen die
  // Einstellungen von dort und schickt sie beim Planen zurück – ändert einer etwas, haben es alle.
  // Ohne Sentinel (oder wenn Sentinel nicht antwortet) wie bisher nur im eigenen Browser.
  const settingsSync = {
    status: '',
    url: function () {
      let base = null;
      try { base = localStorage.getItem('sentinel_fg_url'); } catch (e) {}
      if (!base || typeof fetch !== 'function') return null;
      try {
        const u = new URL(base);
        const k = u.searchParams.get('k');
        if (!k) return null;
        return u.origin + '/api/reaper_settings?k=' + encodeURIComponent(k) + '&world=' + encodeURIComponent(game_data.world);
      } catch (e) {
        return null;
      }
    },
    load: function () {
      const url = this.url();
      this.ok = false;
      this.stamp = '';
      if (!url) { this.status = ''; return Promise.resolve(); }
      const timeout = new Promise((res) => setTimeout(() => res(null), 3000));
      const ask = fetch(url, { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : { _status: r.status }))
        .catch(() => null);
      return Promise.race([ask, timeout]).then((j) => {
        if (j && j._status === 404) {
          this.stamp = 'Sentinel ohne Reaper-Abgleich · lokal';
          this.status = 'Einstellungen: lokal (Sentinel kennt die Reaper-Einstellungen noch nicht)';
          return;
        }
        if (j && j._status === 403) {
          this.stamp = 'Sentinel-Schlüssel veraltet · lokal';
          this.status = 'Einstellungen: lokal (Sentinel-Schlüssel veraltet)';
          return;
        }
        if (!j) {
          // Antwort blockiert oder keine: prüfen, ob Sentinel selbst erreichbar ist (die Angriffs-Adresse, die Reaper ohnehin nutzt)
          let base = null;
          try { base = localStorage.getItem('sentinel_fg_url'); } catch (e) {}
          const probe = base
            ? Promise.race([
                fetch(base, { cache: 'no-store' }).then((r) => r.status).catch(() => 0),
                new Promise((res) => setTimeout(() => res(0), 3000)),
              ])
            : Promise.resolve(0);
          return probe.then((st) => {
            if (st >= 200 && st < 500) {
              this.stamp = 'Sentinel ohne Reaper-Abgleich · lokal';
              this.status = 'Einstellungen: lokal (Sentinel erreichbar, kennt die Reaper-Einstellungen aber noch nicht)';
            } else {
              this.stamp = 'keine Verbindung · lokal';
              this.status = 'Einstellungen: lokal (Sentinel nicht erreichbar)';
            }
          });
        }
        if (!j.ok) {
          this.stamp = 'keine Verbindung · lokal';
          this.status = 'Einstellungen: lokal (Sentinel nicht erreichbar)';
          return;
        }
        if (j.settings && typeof j.settings === 'object') {
          let cur = {};
          try { cur = JSON.parse(localStorage.getItem('reaper_options')) || {}; } catch (e) {}
          // Ältere gespeicherte Form (ohne Bereichsliste): dann aus deren Feldern neu bilden
          if (!Array.isArray(j.settings.zones)) delete cur.zones;
          let partial = false;
          if (Array.isArray(j.settings.zones)) {
            const mine = Array.isArray(cur.zones) ? cur.zones : [];
            j.settings.zones.forEach((z) => {
              if (!z || typeof z.c === 'boolean') return;
              const m = mine.find((x) => x.min === z.min && x.max === z.max && typeof x.c === 'boolean');
              if (!m) return;
              partial = true;
              Object.assign(z, { c: m.c, b: m.b, yellow: m.yellow, red: m.red });
            });
          }
          localStorage.setItem('reaper_options', JSON.stringify(Object.assign(cur, j.settings)));
          this.ok = true;
          const when = j.ts ? new Date(j.ts * 1000).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '';
          this.stamp = 'live' + (j.by || when ? ' · zuletzt ' + (j.by ? $('<div>').text(j.by).html() + ' ' : '') + when : '');
          if (partial) this.stamp += '<br>Vorlagen je Bereich: nur auf diesem Gerät';
          this.status = 'Einstellungen von Sentinel' + (j.by || when ? ' · zuletzt geändert' + (j.by ? ' von ' + $('<div>').text(j.by).html() : '') + (when ? ' am ' + when : '') : '');
        } else {
          this.ok = true;
          this.stamp = 'live · noch nichts gespeichert';
          this.status = 'Einstellungen von Sentinel · noch keine gespeichert – werden beim Planen übernommen';
        }
      });
    },
    save: function () {
      const url = this.url();
      if (!url) return;
      let s = null;
      try { s = JSON.parse(localStorage.getItem('reaper_options')); } catch (e) {}
      if (!s) return;
      let by = '';
      try { by = (game_data.player && game_data.player.name) || ''; } catch (e) {}
      fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ settings: s, by: by }),
      }).then((r) => {
        if (!r.ok) console.warn('Reaper: Einstellungen nicht an Sentinel übertragen (' + r.status + ')');
      }).catch(() => console.warn('Reaper: Sentinel nicht erreichbar – Einstellungen nur lokal gespeichert'));
    },
  };

  const init = function () {
    // [Maltox] Beim Start: steht das Rätsel schon da, gar nicht erst loslegen
    window.Reaper.botResume = () => { sendErrors = 0; };
    if (window.Reaper.botNow()) {
      window.Reaper.botAlarm(init);
      return;
    }
    window.Reaper.botStop = false;
    if (
      game_data.features.Premium.active &&
      game_data.features.FarmAssistent.active
    ) {
      if (game_data.screen == 'am_farm') {
        settingsSync.load().then(() => buildOptions()).then((html) => {
          Dialog.show('Reaper', html);
          initCollapsibles();

          $('.optionButton')
            .off('click')
            .on('click', () => {
              let optionGroup = parseInt($('.optionGroup').val());
              // [Maltox] Zahlen auch mit Komma akzeptieren
              let num = (sel) =>
                parseFloat(String($(sel).val()).replace(',', '.'));
              let keep = (v, d) => (isNaN(v) ? d : v);
              // [Maltox] Beliebig viele Bereiche: von–bis Felder, Abstand, Abstand bei voller Beute
              let zones = $('.rp-zone')
                .map((k, el) => {
                  let $z = $(el);
                  let g = (c) => parseFloat(String($z.find(c).val()).replace(',', '.'));
                  let full = g('.zFull');
                  return { min: keep(g('.zMin'), 0), max: g('.zMax'), time: keep(g('.zTime'), 0), timeFull: isNaN(full) ? null : full,
                    c: $z.find('.zC').prop('checked') || false, b: $z.find('.zB').prop('checked') || false,
                    yellow: $z.find('.zYellow').val(), red: $z.find('.zRed').val() };
                })
                .get()
                .filter((z) => !isNaN(z.max) && z.max > z.min)
                .sort((a, b) => a.min - b.min);
              // Gemeinsame Felder nur noch als Rückfall für Geräte, die die Angaben je Bereich nicht bekommen:
              // an nur, wenn es in ALLEN Bereichen an ist
              let optionLossesYellowB = zones.every((z) => z.yellow === 'b');
              let optionLossesRedB = zones.every((z) => z.red === 'b');
              let optionLosses = zones.every((z) => z.yellow !== 'skip');
              let optionMaxloot = zones.every((z) => z.b);
              let optionBigLoot = false; // [Maltox] entfernt: Späherdaten nutzt Vorlage C genauer
              let optionUseC = zones.every((z) => z.c);
              let optionNewbarbs = $('.optionNewbarbs').prop('checked') || false;

              if (!zones.length) {
                UI.ErrorMessage('Bitte mindestens einen Bereich mit „bis“ größer als „von“ angeben.');
                return;
              }

              localStorage.setItem(
                'reaper_options',
                JSON.stringify({
                  optionGroup,
                  zones,
                  optionLosses,
                  optionLossesYellowB,
                  optionLossesRedB,
                  optionMaxloot,
                  optionBigLoot,
                  optionUseC,
                  optionNewbarbs,
                })
              );
              settingsSync.save();

              $('.optionsContent').html(
                UI.Throbber[0].outerHTML + '<br><br>'
              );
              getData(
                optionGroup,
                optionNewbarbs,
                { yellow: zones.some((z) => z.yellow !== 'skip'), red: zones.some((z) => z.red !== 'skip') }
              ).then((data) => {
                Dialog.close();

                let plan = createPlanning(
                  zones,
                  data
                );
                $('.reaperContent').remove();
                $('#am_widget_Farm')
                  .first()
                  .before(buildTable(plan));

                bindEventHandlers();
                UI.InitProgressBars();
                UI.updateProgressBar(
                  $('#ReaperProgressbar'),
                  0,
                  plan.counter
                );
                $('#ReaperProgressbar')
                  .data('current', 0)
                  .data('max', plan.counter);
              }).catch((err) => {
                // [Maltox] Nicht mehr endlos laden: Grund anzeigen
                console.error('Reaper:', err);
                let why = (err && err.message) || String(err || 'unbekannt');
                if (/Bot-Schutz/.test(why)) why = 'Bot-Schutz erkannt. Bitte das Rätsel lösen und Reaper danach einfach neu starten.';
                $('.optionsContent').html(
                  '<div class="info_box" style="text-align:left;"><b>Reaper konnte nicht laden:</b><br>' +
                    $('<div>').text(why).html() +
                    '</div>'
                );
                UI.ErrorMessage('Reaper konnte nicht laden: ' + why, 8000);
              });
            });

          document.querySelector('.optionButton').focus();
        });
      } else {
        // [Maltox] Markierung fgx=1 anhängen: Mit dem Autostart-Userscript öffnet
        // sich Reaper nach dem Seitenwechsel automatisch (ein Klick statt zwei)
        location.href = game_data.link_base_pure + 'am_farm&rpx=1';
      }
    } else {
      UI.ErrorMessage(t.missingFeatures);
    }

  };

  // [Maltox] Am Handy: Kästen einklappbar (standardmäßig zu), Kurzinfo im Kopf
  const initCollapsibles = function () {
    let $root = $('.fgx');
    if (!$root.length) return;

    // [Maltox] Bereiche: nummerieren, hinzufügen, entfernen
    let renumber = () => {
      let $z = $root.find('.rp-zone');
      $z.each((i, el) => $(el).find('.rp-zn').text(i + 1));
      $z.find('.rp-x').prop('disabled', $z.length <= 1).css('visibility', $z.length <= 1 ? 'hidden' : '');
    };
    $root.on('click', '.rp-add', () => {
      let $last = $root.find('.rp-zone').last();
      let from = parseFloat(String($last.find('.zMax').val()).replace(',', '.'));
      let $row = $(window.Reaper._zoneRow({
        min: isNaN(from) ? 0 : from, max: '', time: '', timeFull: '',
        // Vorlagen wie im vorigen Bereich
        c: $last.find('.zC').prop('checked'), b: $last.find('.zB').prop('checked'),
        yellow: $last.find('.zYellow').val(), red: $last.find('.zRed').val(),
      }));
      $root.find('.rp-zones').append($row);
      renumber();
      $row.find('.zMax').trigger('focus');
    });
    $root.on('click', '.rp-x', function () {
      if ($root.find('.rp-zone').length > 1) $(this).closest('.rp-zone').remove();
      renumber();
    });
    $root.on('change', '.wd-chip input', function () {
      $(this).closest('.wd-chip').toggleClass('on', this.checked);
      sums();
    });

    // [Maltox] Abschnitte einklappen – Zustand je Gerät merken, eingeklappt zeigt der Kopf eine Kurzinfo
    let closed = {};
    try { closed = JSON.parse(localStorage.getItem('reaper_closed')) || {}; } catch (e) {}
    let sums = () => {
      let zones = $root.find('.rp-zone').map((i, el) => {
        let v = (c) => String($(el).find(c).val() ?? '').trim();
        return v('.zMax') === '' ? null : `${v('.zMin') || 0}–${v('.zMax')}${$(el).find('.zC').prop('checked') ? ' mit C' : ''}`;
      }).get();
      let t = {
        general: $root.find('.optionGroup option:selected').text(),
        zones: zones.length ? zones.join(' · ') : 'keine',
      };
      $root.find('section[data-sec]').each((i, el) => $(el).find('.rp-sum').text(t[$(el).data('sec')] || ''));
    };
    $root.find('section[data-sec]').each((i, el) => $(el).toggleClass('closed', !!closed[$(el).data('sec')]));
    $root.on('click', 'section[data-sec] > h2', function () {
      let $s = $(this).closest('section').toggleClass('closed');
      closed[$s.data('sec')] = $s.hasClass('closed');
      try { localStorage.setItem('reaper_closed', JSON.stringify(closed)); } catch (e) {}
    });
    $root.on('input change', 'input, select', sums);
    $root.on('click', '.rp-add, .rp-x', () => setTimeout(sums, 0));

    renumber();
    sums();
  };

  const bindEventHandlers = function () {
    $('.reaper_icon')
      .off('click')
      .on('click', function () {
        if (
          game_data.market != 'nl' ||
          $(this).data('origin') == curVillage
        ) {
          sendFarm($(this));
        } else {
          UI.ErrorMessage(t.messages.villageError);
        }
      });

    $(document)
      .off('keydown')
      .on('keydown', (event) => {
        if ((event.keyCode || event.which) == 13) {
          $('.reaper_icon').first().trigger('click');
        }
      });

    $('.switchVillage')
      .off('click')
      .on('click', function () {
        curVillage = $(this).data('id');
        UI.SuccessMessage(t.messages.villageChanged);
        $(this).closest('tr').remove();
      });
  };

  // [Maltox] Einstellungen in die neue Form bringen: beliebig viele Bereiche,
  // Vorlage B getrennt für gelbe und rote Berichte. Alte Einstellungen werden übernommen.
  const normalizeOptions = function (o) {
    o = Object.assign({}, o || {});
    let n = (v) => (v === '' || v == null || isNaN(parseFloat(v)) ? null : parseFloat(v));
    if (!Array.isArray(o.zones)) {
      let z = [];
      let add = (min, max, time, full) => {
        if (n(max) !== null && n(max) > (n(min) || 0))
          z.push({ min: n(min) || 0, max: n(max), time: n(time) ?? 0, timeFull: n(full) });
      };
      add(o.optionMin1, o.optionDistance ?? 25, o.optionTime ?? 10, o.optionTimeFull1);
      add(o.optionMin2, o.optionDistance2, o.optionTime2 ?? 30, o.optionTimeFull2);
      o.zones = z.length ? z : [{ min: 0, max: 25, time: 10, timeFull: null }];
    }
    o.zones = o.zones
      .map((z) => Object.assign({}, z, { min: n(z.min) || 0, max: n(z.max), time: n(z.time) ?? 0, timeFull: n(z.timeFull) }))
      .filter((z) => z.max !== null && z.max > z.min)
      .sort((a, b) => a.min - b.min);
    if (o.optionLossesYellowB === undefined) o.optionLossesYellowB = !!o.optionLossesB;
    if (o.optionLossesRedB === undefined) o.optionLossesRedB = !!o.optionLossesB;
    // [Reaper] Vorlagen und Verluste je Bereich; fehlt die Angabe, gilt die frühere gemeinsame Einstellung
    o.zones.forEach((z) => {
      if (typeof z.c !== 'boolean') z.c = !!o.optionUseC;
      if (typeof z.b !== 'boolean') z.b = !!o.optionMaxloot;
      if (!['skip', 'normal', 'b'].includes(z.yellow)) z.yellow = o.optionLossesYellowB ? 'b' : o.optionLosses ? 'normal' : 'skip';
      if (!['skip', 'b'].includes(z.red)) z.red = o.optionLossesRedB ? 'b' : 'skip';
    });
    ['optionMin1','optionDistance','optionTime','optionMin2','optionDistance2','optionTime2','optionTimeFull1','optionTimeFull2','optionLossesB']
      .forEach((k) => delete o[k]);
    return o;
  };

  const loadRoyalFont = function () {
    try {
      if (document.getElementById('reaperFont')) return;
      let l = document.createElement('link');
      l.id = 'reaperFont';
      l.rel = 'stylesheet';
      l.href = 'https://fonts.googleapis.com/css2?family=Cinzel:wght@600;700&family=Inter:wght@400;500;600;700&display=swap';
      document.head.appendChild(l);
    } catch (e) {}
  };

  const buildOptions = function () {
    loadRoyalFont();
    let options = normalizeOptions(JSON.parse(localStorage.getItem('reaper_options')) || {
      optionGroup: 0,
      optionMin1: 0,
      optionDistance: 25,
      optionTime: 10,
      optionMin2: '',
      optionDistance2: '',
      optionTime2: 30,
      optionTimeFull1: '',
      optionTimeFull2: '',
      optionLosses: false,
      optionLossesB: false,
      optionMaxloot: true,
      optionNewbarbs: true,
    });
    let checkboxSettings = [false, true, true, true, false];
    let checkboxError = $('#plunder_list_filters')
      .find('input[type="checkbox"]')
      .map((i, el) => {
        return $(el).prop('checked') != checkboxSettings[i];
      })
      .get()
      .includes(true);
    let $templateRows = $('form[action*="action=edit_all"]')
      .find('input[type="hidden"][name*="template"]')
      .closest('tr');
    let templateError =
      $templateRows.first().find('td').last().text().toNumber() >=
      $templateRows.last().find('td').last().text().toNumber();

    return $.when(buildGroupSelect(options.optionGroup)).then(
      (groupSelect) => {
        // [Maltox] Farmvorlagen A/B kompakt anzeigen (aus der aktuellen Seite gelesen)
        let imgBase = window.image_base || '/graphic/';
        let templatesHtml = '';
        try {
          $templateRows.each((i, row) => {
            let $row = $(row);
            let m = ($row.prev('tr').find('a.farm_icon').first().attr('class') || '')
              .match(/farm_icon_([ab])\b/);
            if (!m) return;
            let units = $row
              .find('input[type="text"], input[type="number"]')
              .map((j, inp) => {
                let n = parseInt($(inp).val()) || 0;
                let unit = ($(inp).attr('name') || '').trim().split('[')[0];
                return n > 0 && unit
                  ? `<span class="rp-u"><img src="${imgBase}unit/unit_${unit}.png" alt="${unit}">${n}</span>`
                  : null;
              })
              .get()
              .join('');
            templatesHtml += `<div class="rp-row rp-tpl"><span class="rp-prio">${m[1].toUpperCase()}</span>${units || '<span class="rp-muted">leer</span>'}</div>`;
          });
        } catch (e) {
          templatesHtml = '';
        }

        // [Maltox] Einstellungsfenster im Aufbau der Sentinel-Seiten (wie Raider)
        let opt = (cls, on, label, hint = '', dot = '') => `
          <label class="wd-chip${on ? ' on' : ''}">
            <input type="checkbox" class="${cls}" ${on ? 'checked' : ''}>
            <b>${dot ? `<i class="rp-cdot rp-cdot-${dot}"></i>` : ''}${label}</b>${hint ? `<span>${hint}</span>` : ''}
          </label>`;
        let num = (cls, val, ph = '') =>
          `<input type="text" inputmode="decimal" autocomplete="off" class="rp-n ${cls}" value="${val ?? ''}" placeholder="${ph}">`;
        let pick = (cls, val, list) =>
          `<select class="${cls}">${list.map(([v, l]) => `<option value="${v}"${v === val ? ' selected' : ''}>${l}</option>`).join('')}</select>`;
        let zoneRow = (z) => `
          <div class="rp-card rp-zone">
            <div class="rp-row">
              <span class="rp-prio rp-zn"></span>
              <span class="rp-zt">Felder</span>
              ${num('zMin', z.min ?? 0, '0')}<span class="rp-muted">–</span>${num('zMax', z.max ?? '', 'bis')}
              <button type="button" class="rp-icon rp-x" title="Bereich löschen">✕</button>
            </div>
            <div class="rp-zg">
              <label><span class="rp-lbl">Abstand</span><span class="rp-row">${num('zTime', z.time ?? '', '0')}<span class="rp-muted">min</span></span></label>
              <label><span class="rp-lbl">bei voller Beute</span><span class="rp-row">${num('zFull', z.timeFull ?? '', '–')}<span class="rp-muted">min</span></span></label>
            </div>
            <span class="rp-lbl">Vorlagen</span>
            <div class="wd-chips rp-small">
              ${opt('zC', z.c, 'C nach Späherbericht')}
              ${opt('zB', z.b, 'B bei voller Beute')}
            </div>
            <div class="rp-zg rp-zl">
              <label><span class="rp-lbl"><i class="rp-cdot rp-cdot-yellow"></i>Gelber Bericht</span>${pick('zYellow', z.yellow, [['skip', 'auslassen'], ['normal', 'normal farmen'], ['b', 'mit B angreifen']])}</label>
              <label><span class="rp-lbl"><i class="rp-cdot rp-cdot-red"></i>Roter Bericht</span>${pick('zRed', z.red, [['skip', 'auslassen'], ['b', 'mit B angreifen']])}</label>
            </div>
          </div>`;
        window.Reaper._zoneRow = zoneRow;

        return `<style>
          /* Reaper – Aufbau und Farben wie die Sentinel-Seiten */
          #popup_box_Reaper{width:540px!important;max-width:96vw!important;box-sizing:border-box;
            background:radial-gradient(520px 260px at 80% -10%,rgba(217,164,65,.16),transparent 60%),linear-gradient(180deg,#120E12,#0B0B10 55%)!important;
            border:1px solid rgba(217,164,65,.32)!important;border-radius:16px!important;box-shadow:0 0 0 1px rgba(217,164,65,.12),0 20px 50px rgba(0,0,0,.7)!important;}
          #popup_box_Reaper .popup_box_content{padding:14px 14px 16px!important;background:transparent!important;}
          #popup_box_Reaper .popup_box_close{filter:invert(1) brightness(1.6);}
          .fgx{--bg:#0B0B10;--bg-2:#15151B;--paper:#1B1A20;--paper-2:#232129;--bronze-dark:#49321F;
            --gold:#D9A441;--gold-hi:#FFD47A;--bronze:#A87537;--gold-rgb:217,164,65;
            --ink:#F7F1E7;--muted:#B8AA96;--sub:#F7F1E7;--line:rgba(217,164,65,.16);--line-2:rgba(217,164,65,.32);--rule:rgba(247,241,231,.07);
            --brass:var(--gold);--brass-ink:#1A1206;--brass-soft:rgba(217,164,65,.14);
            --ok:#27C879;--bad:#D94B45;--bad-text:#F07B74;--bad-soft:rgba(217,75,69,.15);
            --frame:linear-gradient(145deg,#FFD47A,rgba(168,117,55,.3) 38%,rgba(73,50,31,.35) 62%,#D9A441);
            font:15px/1.4 Inter,system-ui,-apple-system,"Segoe UI",sans-serif;font-variant-numeric:tabular-nums;color:var(--ink);text-align:left;}
          .fgx *{box-sizing:border-box;}
          .fgx div,.fgx span,.fgx label,.fgx section{opacity:1;}
          .fgx .rp-row,.fgx .rp-zg,.fgx .rp-zg label{background:none!important;border:0;}
          .fgx a{color:var(--brass);text-decoration:none;}
          .fgx .rp-brand{display:flex;align-items:center;gap:10px;padding:0 2px 4px;}
          .fgx .rp-brand h1{margin:0;font:700 22px/1.1 Cinzel,"Times New Roman",serif;letter-spacing:.06em;
            background:linear-gradient(180deg,var(--gold-hi),var(--gold) 55%,var(--bronze));-webkit-background-clip:text;background-clip:text;color:transparent;}
          .fgx .rp-brand .rp-ic{flex:none;line-height:0;} .fgx .rp-brand .rp-ic img{width:46px;height:46px;display:block;border:0;margin:0;max-width:none;filter:drop-shadow(0 0 8px rgba(217,164,65,.35));}
          .fgx .rp-brand .rp-ic.rp-noimg{width:38px;height:38px;border-radius:12px;display:grid;place-items:center;font-size:19px;color:var(--gold-hi);flex:none;
            border:1px solid var(--line-2);background:radial-gradient(circle at 35% 30%,rgba(217,164,65,.3),rgba(73,50,31,.35) 70%);}
          .fgx .rp-stamp{margin-left:auto;font-size:12.5px;color:var(--muted);text-align:right;line-height:1.35;}
          .fgx .rp-live{display:inline-block;width:8px;height:8px;border-radius:50%;background:var(--ok);margin-right:6px;vertical-align:middle;box-shadow:0 0 8px var(--ok);}
          .fgx .rp-live.off{background:var(--bad);box-shadow:0 0 8px var(--bad);}
          .fgx .rp-live.warn{background:var(--gold);box-shadow:0 0 8px var(--gold);}
          .fgx section{margin-top:18px;}
          .fgx section > h2{font:600 17px Cinzel,"Times New Roman",serif;letter-spacing:.03em;color:var(--ink);margin:0 2px 10px;display:flex;align-items:center;gap:9px;flex-wrap:wrap;
            background:none;border:0;padding:0;}
          .fgx section > h2 small{font:500 13px Inter,sans-serif;color:var(--muted);letter-spacing:0;}
          .fgx .rp-card{position:relative;isolation:isolate;background:linear-gradient(170deg,var(--paper-2),var(--paper));border:0;border-radius:14px;padding:13px 14px;margin-bottom:10px;
            box-shadow:0 10px 22px -16px rgba(0,0,0,.9);}
          .fgx .rp-card::before{content:"";position:absolute;inset:0;border-radius:inherit;padding:1px;background:var(--frame);pointer-events:none;z-index:3;opacity:.75;
            -webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask-composite:exclude;}
          .fgx .rp-row{display:flex;align-items:center;gap:8px;flex-wrap:wrap;}
          .fgx .rp-lbl{display:block;font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:.08em;color:var(--gold);margin:12px 0 6px;}
          .fgx .rp-card > .rp-lbl:first-child{margin-top:0;}
          .fgx .rp-muted{color:var(--muted);font-size:12px;}
          .fgx input.rp-n,.fgx select{font:15px Inter,sans-serif;background:rgba(0,0,0,.35);color:var(--ink);border:1px solid var(--line-2);
            border-radius:9px;padding:6px 9px;min-height:36px;margin:0;}
          .fgx input.rp-n{width:64px;text-align:right;}
          .fgx input.rp-n::placeholder{color:rgba(184,170,150,.45);}
          .fgx select{width:100%!important;height:44px!important;min-height:44px!important;line-height:normal!important;padding:0 34px 0 12px!important;
            appearance:none!important;-webkit-appearance:none!important;box-shadow:none;
            background:rgba(0,0,0,.35) url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='8'%3E%3Cpath d='M1 1l5 5 5-5' fill='none' stroke='%23D9A441' stroke-width='2'/%3E%3C/svg%3E") no-repeat right 12px center!important;}
          .fgx select option{background:#1B1A20;color:#F7F1E7;}
          .fgx input.rp-n{height:auto!important;line-height:normal!important;box-shadow:none;-webkit-appearance:none;appearance:none;}
          .fgx input.rp-n:focus,.fgx select:focus{outline:none;border-color:var(--gold);box-shadow:0 0 0 3px rgba(217,164,65,.15);}
          .fgx .rp-prio{font:700 12px Cinzel,serif;color:var(--gold-hi);border-radius:9px;min-width:26px;height:26px;padding:0 7px;display:inline-grid;place-items:center;
            border:1px solid var(--line-2);background:radial-gradient(circle at 35% 30%,rgba(217,164,65,.25),rgba(73,50,31,.3) 70%);}
          .fgx .rp-icon{background:none;border:0;color:var(--muted);cursor:pointer;font-size:16px;padding:4px 6px;border-radius:6px;margin-left:auto;}
          .fgx .rp-icon:hover{background:var(--paper-2);color:var(--ink);}
          .fgx .btn{font:600 14px Inter,sans-serif;padding:10px 16px;min-height:40px;border-radius:11px;border:1px solid var(--gold);color:var(--brass-ink);cursor:pointer;
            background:linear-gradient(180deg,var(--gold-hi),var(--gold) 60%,var(--bronze));box-shadow:inset 0 1px 0 rgba(255,255,255,.25);text-shadow:none;}
          .fgx .btn.ghost{background:rgba(0,0,0,.3);color:var(--ink);border:1px solid var(--line-2);box-shadow:none;}
          .fgx .btn.sm{padding:5px 10px;min-height:30px;font-size:13px;}
          .fgx .optionButton{display:block;width:100%;min-height:46px;font-size:15px;margin-top:16px;letter-spacing:.02em;}
          .fgx section > h2{cursor:pointer;user-select:none;-webkit-tap-highlight-color:transparent;}
          .fgx section > h2::after{content:"▾";margin-left:auto;font:14px Inter,sans-serif;color:var(--gold);transition:transform .15s;}
          .fgx section.closed > h2::after{transform:rotate(-90deg);}
          .fgx section.closed > .rp-sec{display:none;}
          .fgx section.closed{margin-bottom:-4px;}
          .fgx .rp-sum{display:none;font:500 12.5px Inter,sans-serif;font-style:normal;color:var(--gold-hi);letter-spacing:0;margin-left:auto;}
          .fgx section.closed .rp-sum{display:inline;}
          .fgx section.closed > h2 small{display:none;}
          .fgx section.closed > h2::after{margin-left:8px;}
          .fgx .wd-chips{display:flex;flex-wrap:wrap;gap:8px;}
          .fgx .wd-chip{flex:1 1 210px;cursor:pointer;user-select:none;border:1px solid rgba(247,241,231,.16);background:rgba(0,0,0,.28);color:var(--muted);
            border-radius:10px;padding:8px 11px;font-size:12px;line-height:1.35;transition:border-color .15s,background .15s,color .15s,box-shadow .15s;}
          .fgx .wd-chip:hover{border-color:var(--gold);color:var(--ink);}
          .fgx .wd-chip b{display:block;font-size:14px;font-weight:600;color:var(--ink);margin-bottom:2px;}
          .fgx .wd-chip.on{color:var(--ink);border-color:var(--gold);background:linear-gradient(90deg,rgba(217,164,65,.26),rgba(217,164,65,.07));
            box-shadow:inset 0 0 0 1px rgba(255,212,122,.1),0 0 14px -6px rgba(217,164,65,.6);}
          .fgx .wd-chip.on b{color:var(--gold-hi);}
          .fgx .wd-chip input{position:absolute;opacity:0;pointer-events:none;width:0;height:0;}
          .fgx .wd-chip.off{opacity:.4;cursor:default;border-color:rgba(247,241,231,.1);}
          .fgx .wd-chip.off:hover{color:var(--muted);}
          .fgx .opt{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:11px 0;border-bottom:1px solid var(--rule);cursor:pointer;}
          .fgx .opt:first-child{padding-top:0;} .fgx .opt:last-child{border-bottom:0;padding-bottom:0;}
          .fgx .opt .t{font-size:14px;} .fgx .opt .t div{font-size:12px;color:var(--muted);margin-top:2px;}
          .fgx input.sw{appearance:none;-webkit-appearance:none;width:40px;height:23px;border-radius:999px;background:rgba(0,0,0,.4);box-shadow:inset 0 0 0 1px var(--line-2);position:relative;
            cursor:pointer;flex:none;margin:0;border:0;transition:background .15s;}
          .fgx input.sw::after{content:"";position:absolute;top:3px;left:3px;width:17px;height:17px;border-radius:50%;background:var(--muted);transition:.15s;}
          .fgx input.sw:checked{background:linear-gradient(180deg,var(--gold-hi),var(--gold) 60%,var(--bronze));box-shadow:none;} .fgx input.sw:checked::after{left:20px;background:var(--brass-ink);}
          .fgx .opt.off{opacity:.45;cursor:default;} .fgx .opt.off input.sw{cursor:default;}
          .fgx .rp-cdot{display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:7px;vertical-align:1px;}
          .fgx .rp-cdot-yellow{background:#F0A63A;box-shadow:0 0 6px #F0A63A;} .fgx .rp-cdot-red{background:var(--bad);box-shadow:0 0 6px var(--bad);}
          .fgx .rp-tpl + .rp-tpl{margin-top:8px;}
          .fgx .rp-u{display:inline-flex;align-items:center;gap:4px;background:rgba(0,0,0,.35);border:1px solid var(--line-2);border-radius:9px;padding:3px 9px 3px 6px;font-size:13px;}
          .fgx .rp-u img{width:16px;height:16px;}
          .fgx .rp-zt{font-size:14px;margin-left:2px;}
          .fgx .rp-zg{display:grid;grid-template-columns:1fr 1fr;gap:4px 14px;}
          .fgx .rp-zg .rp-lbl{margin-top:10px;}
          .fgx .rp-zg input.rp-n{width:84px;}
          .fgx .rp-small .wd-chip{flex:1 1 130px;padding:9px 8px;text-align:center;display:grid;place-items:center;}
          .fgx .rp-small .wd-chip b{margin:0;font-size:13.5px;}
          .fgx .rp-zl{grid-template-columns:minmax(0,1fr) minmax(0,1fr);}
          .fgx .rp-zl select{font-size:14px;}
          .fgx .info_box{background:linear-gradient(160deg,rgba(217,75,69,.38),#2A1416 55%,#170C0E)!important;border:1px solid rgba(217,75,69,.55)!important;color:#fff!important;border-radius:14px;}
        </style>
        <div class="fgx">
          <div class="rp-brand">
            ${window.Reaper.logo}<h1>Reaper</h1>
            <div class="rp-stamp">${settingsSync.stamp ? `<span class="rp-live${settingsSync.ok ? '' : /lokal/.test(settingsSync.stamp) && !/keine Verbindung/.test(settingsSync.stamp) ? ' warn' : ' off'}"></span>${settingsSync.stamp}<br>` : ''}by Maltox</div>
          </div>
          <div class="optionsContent">
            ${checkboxError || templateError
              ? `<div class="info_box" style="line-height:15px;font-size:10px;text-align:left;margin-top:12px;"><p style="margin:0 5px;">${t.options.warning}<br><img src="${t.options.filterImage}" style="width:100%;"></p></div>`
              : ``}
            <section data-sec="general">
              <h2>Allgemein<em class="rp-sum"></em></h2>
              <div class="rp-sec">
              <div class="rp-card">
                <span class="rp-lbl">Dorfgruppe</span>
                ${groupSelect}
                ${templatesHtml ? `<span class="rp-lbl">Farmvorlagen</span>${templatesHtml}` : ''}
                ${game_data.market == 'nl' ? `<div class="wd-chips" style="margin-top:10px;">${opt('optionNewbarbs', options.optionNewbarbs, t.options.newbarbs)}</div>` : ''}
              </div>
              </div>
            </section>
            <section data-sec="zones">
              <h2>Bereiche<em class="rp-sum"></em></h2>
              <div class="rp-sec">
              <div class="rp-muted" style="margin:-4px 2px 10px;">Jeder Bereich hat eigene Abstände und Vorlagen. Abstand = Minuten zwischen zwei Angriffen aufs selbe Dorf.</div>
              <div class="rp-zones">${options.zones.map(zoneRow).join('')}</div>
              <button type="button" class="btn sm ghost rp-add">+ Bereich</button>
              </div>
            </section>
            <input type="button" class="btn optionButton" value="Farms planen">
          </div>
        </div>`;
      }
    );
  };

  const buildGroupSelect = function (id) {
    return $.get(
      TribalWars.buildURL('GET', 'groups', { ajax: 'load_group_menu' })
    ).then((groups) => {
      let html = `<select class="optionGroup">`;

      groups.result.forEach((val) => {
        if (val.type == 'separator') {
          html += `<option disabled=""/>`;
        } else {
          html += `<option value="${val.group_id}" ${val.group_id == id ? 'selected' : ''
            }>${val.name}</option>`;
        }
      });

      html += `</select>`;

      return html;
    });
  };

  const buildTable = function (plan) {
    const st = plan.stats || {};
    const fmt = (n) => Math.round(n).toLocaleString('de-DE');
    const w = st.why || {};
    const css = `<style>
      .reaperContent{--bg:#0B0B10;--bg-2:#15151B;--paper:#1B1A20;--paper-2:#232129;--bronze-dark:#49321F;--gold:#D9A441;--gold-hi:#FFD47A;--bronze:#A87537;--gold-rgb:217,164,65;--ink:#F7F1E7;--muted:#B8AA96;--sub:#F7F1E7;--line:rgba(217,164,65,.16);--line-2:rgba(217,164,65,.32);--rule:rgba(247,241,231,.07);--brass:var(--gold);--brass-ink:#1A1206;--brass-soft:rgba(217,164,65,.14);--ok:#27C879;--bad:#D94B45;--bad-text:#F07B74;--bad-soft:rgba(217,75,69,.15);--frame:linear-gradient(145deg,#FFD47A,rgba(168,117,55,.3) 38%,rgba(73,50,31,.35) 62%,#D9A441);
        position:relative;isolation:isolate;color:var(--ink);border-radius:16px;padding:14px;margin:0 0 12px;
        background:radial-gradient(600px 240px at 85% -20%,rgba(217,164,65,.16),transparent 60%),linear-gradient(180deg,#120E12,#0B0B10 60%);
        box-shadow:0 0 0 1px rgba(217,164,65,.32),0 16px 40px -18px rgba(0,0,0,.8);
        font:14px/1.4 Inter,system-ui,-apple-system,"Segoe UI",sans-serif;font-variant-numeric:tabular-nums;}
      .reaperContent h4{margin:0 0 12px;display:flex;align-items:center;gap:10px;background:none;border:0;padding:0;}
      .reaperContent h4 .rp-ic{flex:none;line-height:0;} .reaperContent h4 .rp-ic img{width:40px;height:40px;display:block;border:0;margin:0;max-width:none;filter:drop-shadow(0 0 8px rgba(217,164,65,.35));}
          .reaperContent h4 .rp-ic.rp-noimg{width:34px;height:34px;border-radius:11px;display:grid;place-items:center;font-size:17px;color:var(--gold-hi);
        border:1px solid var(--line-2);background:radial-gradient(circle at 35% 30%,rgba(217,164,65,.3),rgba(73,50,31,.35) 70%);}
      .reaperContent h4 b{font:700 21px/1.1 Cinzel,"Times New Roman",serif;letter-spacing:.06em;
        background:linear-gradient(180deg,var(--gold-hi),var(--gold) 55%,var(--bronze));-webkit-background-clip:text;background-clip:text;color:transparent;}
      .reaperContent h4 small{font:400 12.5px Inter,sans-serif;color:var(--muted);margin-left:auto;}
      .rp-tiles{display:grid;grid-template-columns:repeat(4,1fr);gap:9px;margin-bottom:10px;}
      @media (max-width:520px){.rp-tiles{grid-template-columns:1fr 1fr;}}
      .rp-tile,.rp-list{position:relative;isolation:isolate;}
      .rp-tile::before,.rp-list::before{content:"";position:absolute;inset:0;border-radius:inherit;padding:1px;background:var(--frame);pointer-events:none;z-index:3;opacity:.75;
        -webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask-composite:exclude;}
      .rp-tile{border-radius:13px;padding:11px 12px 11px 14px;line-height:1.25;background:linear-gradient(165deg,var(--paper-2),var(--paper) 70%);box-shadow:0 10px 22px -16px rgba(0,0,0,.9);}
      .rp-tile.go{background:linear-gradient(165deg,rgba(217,164,65,.30),rgba(217,164,65,.1) 55%,var(--paper));box-shadow:0 0 22px -8px rgba(217,164,65,.55);}
      .rp-tile .k{font-size:12.5px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
      .rp-tile b{display:block;font:700 19px Inter,sans-serif;margin-top:3px;letter-spacing:.01em;color:var(--ink);}
      .rp-tile.go b{color:var(--gold-hi);text-shadow:0 0 14px rgba(217,164,65,.45);}
      .rp-skip{font-size:12.5px;color:var(--muted);margin:0 2px 10px;}
      .reaperContent .progress-bar{background:rgba(0,0,0,.4)!important;border:1px solid var(--line-2)!important;border-radius:999px!important;overflow:hidden;margin:0 0 12px!important;width:100%!important;}
      .reaperContent .progress-bar > div{background:linear-gradient(180deg,var(--gold-hi),var(--gold) 60%,var(--bronze))!important;}
      .reaperContent .progress-bar .label{color:var(--ink)!important;font-weight:600;text-shadow:0 1px 2px #000;}
      .rp-list{background:linear-gradient(170deg,var(--paper-2),var(--paper));border-radius:14px;overflow:hidden;}
      .rp-list table{width:100%;border-collapse:collapse;background:none;}
      .rp-list th{font:600 11px Inter,sans-serif;text-transform:uppercase;letter-spacing:.08em;color:var(--gold);text-align:left;padding:10px 13px;border-bottom:1px solid var(--rule);background:none;}
      .rp-list td{padding:10px 13px;border-bottom:1px solid var(--rule);background:none!important;color:var(--ink);vertical-align:middle;}
      .rp-list tr:last-child td{border-bottom:0;}
      .rp-list a{color:var(--gold);text-decoration:none;}
      .rp-list small{color:var(--muted);}
      .rp-list td.f{text-align:center;width:52px;}
      .rp-list td.d{color:var(--muted);white-space:nowrap;}
    </style>`;
    const UNIT_DE = { spear: 'Speer', sword: 'Schwert', axe: 'Axt', archer: 'Bogen', heavy: 'Schwere Kav.', ram: 'Rammen', catapult: 'Katapulte', knight: 'Paladin', snob: 'AG' };
    const cb = st.cBlock || { villages: 0 };
    const cHint = cb.villages
      ? `<div class="rp-skip" style="color:var(--gold-hi);">Vorlage C in ${cb.villages} ${cb.villages === 1 ? 'Dorf' : 'Dörfern'} gesperrt: Dort ginge auch ${cb.units.map((u) => UNIT_DE[u] || u).join(', ')} mit. ${
          cb.known ? 'Häkchen bei diesen Einheiten im Farm-Assistenten entfernen.' : 'Die Häkchen für C konnte Reaper im Farm-Assistenten nicht lesen.'}</div>`
      : '';
    let html = `<div class="reaperContent">${css}<h4>${window.Reaper.logo}<b>Reaper</b><small>by Maltox</small></h4>
      <div class="rp-tiles">
        <div class="rp-tile go"><div class="k">Farms</div><b>${plan.counter}</b></div>
        <div class="rp-tile"><div class="k">Dörfer</div><b>${st.targets || 0}</b></div>
        <div class="rp-tile"><div class="k">davon B / C</div><b>${st.bCount || 0} / ${st.cCount || 0}</b></div>
        <div class="rp-tile"><div class="k">Tragkraft</div><b>${fmt(st.carrySum || 0)}</b></div>
      </div>
      <div class="rp-skip">Nicht eingeplant: ${w.spacing || 0}× Abstand · ${w.troops || 0}× keine Truppen · ${w.range || 0}× außer Reichweite${w.loss ? ` · ${w.loss}× wegen Verlusten ausgelassen` : ''}${w.bRunning ? ` · ${w.bRunning}× B unterwegs` : ''}</div>
      ${cHint}
      <div id="ReaperProgressbar" class="progress-bar live-progress-bar progress-bar-alive"><div></div><span class="label" style="margin-top:0px;"></span></div>
      <div class="rp-list"><table>
        <tr><th>${t.table.origin}</th><th>${t.table.target}</th><th>Felder</th><th style="text-align:center;">${t.table.farm}</th></tr>`;

    if (plan.list && plan.list.length) {
      plan.list.forEach((val) => {
        html += `<tr class="farmRow">
            <td><a href="${game_data.link_base_pure}info_village&id=${val.origin.id}">${val.origin.name}</a> <small>${val.origin.coord}</small></td>
            <td><a href="${game_data.link_base_pure}info_village&id=${val.target.id}">${val.target.coord}</a>${val.why ? ` <small>· ${val.why}</small>` : ''}</td>
            <td class="d">${val.fields.toFixed(1)}</td>
            <td class="f"><a href="#" data-origin="${val.origin.id}" data-target="${val.target.id}" data-template="${val.template.id}" data-coord="${val.target.coord}" data-travel="${val.travel || 0}" data-gap="${val.gap || 0}" data-lossb="${val.lossB ? 1 : 0}" data-report="${val.template.report || ''}" data-units='${JSON.stringify(val.template.units || {})}'${val.diag ? ` data-diag='${JSON.stringify(Object.assign({ from: val.origin.coord }, val.diag))}'` : ''} class="reaper_icon farm_icon farm_icon_${val.template.name}" style="margin:auto;"></a></td>
          </tr>`;
      });
    } else {
      html += `<tr><td colspan="4" style="text-align:center;color:#93A3B8;">${t.table.noFarmsPlanned}</td></tr>`;
    }
    html += `</table></div></div>`;
    return html;
  };

  const getData = function (group, newbarbs, keepLoss) {
    let data = {
      villages: {},
      commands: {},
      commandUnits: {}, // [Maltox] Truppen der laufenden Angriffe je Ziel
      commandUnitsParsed: false,
      farms: { templates: {}, farms: {} },
    };

    let villagesProcessor = ($html) => {
      let skipUnits = ['ram', 'catapult', 'knight', 'snob', 'militia'];
      const mobileCheck = $('#mobileHeader').length > 0;

      if (mobileCheck) {
        let table = jQuery($html).find('.overview-container > div');
        table.each((i, el) => {
          try {
            const villageId = jQuery(el)
              .find('.quickedit-vn')
              .data('id');
            const name = jQuery(el)
              .find('.quickedit-label')
              .attr('data-text');
            const coord = jQuery(el)
              .find('.quickedit-label')
              .text()
              .toCoord();

            const units = new Array(game_data.units.length).fill(0);
            const unitsElements = jQuery(el).find(
              '.overview-units-row > div.unit-row-item'
            );

            unitsElements.each((_, unitElement) => {
              const img = jQuery(unitElement).find('img');
              const span =
                jQuery(unitElement).find('span.unit-row-name');
              if (img.length && span.length) {
                let unitType = img
                  .attr('src')
                  .split('unit_')[1]
                  .replace('@2x.webp', '')
                  .replace('.webp', '')
                  .replace('.png', '');
                const value = parseInt(span.text().replace(/\.(?=\d{3})/g, '')) || 0;
                const unitIndex =
                  game_data.units.indexOf(unitType);
                if (unitIndex !== -1) {
                  units[unitIndex] = value;
                }
              }
            });

            const filteredUnits = units.filter(
              (_, index) =>
                skipUnits.indexOf(game_data.units[index]) === -1
            );

            // [Maltox] Alle Einheiten nach Namen (inkl. Rammen/Katas/Paladin)
            const unitMap = {};
            game_data.units.forEach((u, i) => (unitMap[u] = units[i] || 0));

            data.villages[coord] = {
              name: name,
              id: villageId,
              units: filteredUnits,
              unitMap: unitMap,
            };
          } catch (e) {
            console.error('Error processing village data:', e);
          }
        });
      } else {
        $html
          .find('#combined_table')
          .find('.row_a, .row_b')
          .filter((i, el) => {
            return $(el).find('.bonus_icon_33').length == 0;
          })
          .map((i, el) => {
            let $el = $(el);
            let $qel = $el.find('.quickedit-label').first();
            let units = [];

            units = $el
              .find('.unit-item')
              .filter((index, element) => {
                return (
                  skipUnits.indexOf(game_data.units[index]) ==
                  -1
                );
              })
              .map((index, element) => {
                return $(element).text().toNumber();
              })
              .get();

            // [Maltox] Alle Einheiten nach Namen (inkl. Rammen/Katas/Paladin)
            let unitMap = {};
            $el.find('.unit-item').each((index, element) => {
              if (game_data.units[index])
                unitMap[game_data.units[index]] = $(element).text().toNumber() || 0;
            });

            return (data.villages[$qel.text().toCoord()] = {
              name: $qel.data('text'),
              id: parseInt(
                $el.find('.quickedit-vn').first().data('id')
              ),
              units: units,
              unitMap: unitMap,
            });
          });
      }

      console.log('villages', data.villages);
      return data;
    };

    let commandsProcessor = ($html) => {
      // [Maltox] Einheiten-Spalten aus der Kopfzeile der Befehlsübersicht bestimmen
      let $table = $html.find('#commands_table');
      let unitCols = {};
      let col = 0;
      $table
        .find('tr')
        .first()
        .children('th, td')
        .each((i, th) => {
          let span = parseInt($(th).attr('colspan')) || 1;
          let src = $(th).find('img').attr('src') || '';
          let m = src.match(/unit_([a-z]+)(?:@2x)?\.(?:png|webp|gif)/);
          if (m && span === 1) unitCols[col] = m[1];
          col += span;
        });
      if (Object.keys(unitCols).length > 0) data.commandUnitsParsed = true;

      $table
        .find('.row_a, .row_ax, .row_b, .row_bx')
        .map((i, el) => {
          let $el = $(el);
          let coord = $el
            .find('.quickedit-label')
            .first()
            .text()
            .toCoord();

          if (coord) {
            if (!data.commands.hasOwnProperty(coord))
              data.commands[coord] = [];
            // [Maltox] Truppen dieses Befehls merken
            if (data.commandUnitsParsed) {
              let units = {};
              let c = 0;
              $el.children('td').each((j, td) => {
                let span = parseInt($(td).attr('colspan')) || 1;
                if (unitCols.hasOwnProperty(c)) {
                  let n = parseInt($(td).text().replace(/\D/g, '')) || 0;
                  if (n > 0) units[unitCols[c]] = n;
                }
                c += span;
              });
              if (!data.commandUnits.hasOwnProperty(coord))
                data.commandUnits[coord] = [];
              data.commandUnits[coord].push(units);
            }
            return data.commands[coord].push(
              Math.round(
                lib.timestampFromString(
                  $el.find('td').eq(2).text().trim()
                ) / 1000
              )
            );
          }
        });

      return data;
    };

    let farmProcessor = ($html) => {
      if ($.isEmptyObject(data.farms.templates)) {
        let unitSpeeds = lib.getUnitSpeeds();

        $html
          .find('form[action*="action=edit_all"]')
          .find('input[type="hidden"][name*="template"]')
          .closest('tr')
          .map((i, el) => {
            let $el = $(el);

            return (data.farms.templates[
              (($el
                .prev('tr')
                .find('a.farm_icon')
                .first()
                .attr('class') || '')
                .match(/farm_icon_([a-z])\b/) || [0, 'x'])[1]
            ] = {
              id: $el
                .find(
                  'input[type="hidden"][name*="template"][name*="[id]"]'
                )
                .first()
                .val()
                .toNumber(),
              units: $el
                .find(
                  'input[type="text"], input[type="number"]'
                )
                .map((index, element) => {
                  return $(element).val().toNumber();
                })
                .get(),
              // [Maltox] Einheiten der Vorlage als {name: anzahl}, um laufende B-Angriffe zu erkennen
              unitMap: (() => {
                let m = {};
                $el
                  .find('input[type="text"], input[type="number"]')
                  .each((index, element) => {
                    let name = ($(element).attr('name') || '').trim().split('[')[0];
                    let n = parseInt($(element).val()) || 0;
                    if (name && n > 0) m[name] = n;
                  });
                return m;
              })(),
              speed: Math.max(
                ...$el
                  .find(
                    'input[type="text"], input[type="number"]'
                  )
                  .map((index, element) => {
                    return $(element).val().toNumber() > 0
                      ? unitSpeeds[
                      $(element)
                        .attr('name')
                        .trim()
                        .split('[')[0]
                      ]
                      : 0;
                  })
                  .get()
              ),
            });
          });
      }

      // [Reaper] Für C angehakte Einheiten (Häkchen neben den Einheiten-Bildern im Farm-Assistenten)
      if (!data.farms.cUnits) {
        let seen = {};
        $html.find('input[type="checkbox"]').each((i, el) => {
          let $box = $(el).parent();
          for (let k = 0; k < 3 && $box.length; k++, $box = $box.parent()) {
            let $img = $box.find('img[src*="unit_"]');
            if (!$img.length) continue;
            let m = $img.length === 1 && ($img.attr('src') || '').match(/unit_([a-z]+)/);
            if (m && game_data.units.includes(m[1])) seen[m[1]] = $(el).is(':checked');
            break;
          }
        });
        if (Object.keys(seen).length >= 3) data.farms.cUnits = seen;
      }

      $html
        .find('#plunder_list')
        .find('tr[id^="village_"]')
        .map((i, el) => {
          let $el = $(el);

          // [Maltox] Zeilen ohne Bericht-Link oder ohne farbigen Punkt (z. B. Bericht gelöscht)
          // nicht mehr abstürzen lassen: Koordinate notfalls aus der Zeile, Farbe dann unbekannt
          let coord =
            $el.find('a[href*="screen=report&mode=all&view="]').first().text().toCoord() ||
            $el.text().toCoord();
          if (!coord) return;
          let dot = ($el.find('img[src*="graphic/dots/"]').attr('src') || '').match(
            /dots\/(green|yellow|red|blue|red_blue)/
          );

          let entry = (data.farms.farms[coord] = {
            id: $el.attr('id').split('_')[1].toNumber(),
            max_loot: $el.find('img[src*="max_loot/1"]').length > 0,
            // [Malte] Zeitpunkt des letzten Berichts (= letzte Ankunft) in Sekunden
            last_report: getLastReportTime($el),
          });
          if (dot) entry.color = dot[1];
          // [Reaper] Gespähte Rohstoffe aus der Zeile (Holz/Lehm/Eisen), falls vorhanden
          let res = null;
          ['wood', 'stone', 'iron'].forEach((r) => {
            let ic = $el.find('.icon.header.' + r + ', span.' + r).get(0);
            if (!ic || !ic.nextSibling) return;
            let n = parseInt(String(ic.nextSibling.textContent || '').replace(/[.\s]/g, ''));
            if (!isNaN(n)) res = (res || 0) + n;
          });
          if (res !== null) entry.res = res;
          // [Reaper] Vorlage C: Bericht-ID + Truppen, die das Spiel aus dem Späherbericht berechnet
          let $c = $el.find('a.farm_icon_c').first();
          if ($c.length && !$c.hasClass('farm_icon_disabled')) {
            let m = String($c.attr('onclick') || '').match(/sendUnitsFromReport\(\s*this\s*,\s*\d+\s*,\s*(\d+)/);
            let fc = null;
            try { fc = JSON.parse($c.attr('data-units-forecast') || 'null'); } catch (e) { fc = null; }
            if (m && fc) {
              let units = {};
              Object.keys(fc).forEach((u) => { let n = parseInt(fc[u]) || 0; if (n > 0) units[u] = n; });
              if (Object.keys(units).length) entry.c = { report: parseInt(m[1]), units: units };
            }
            let rm = String($c.attr('data-title') || '').match(/ressources[\s\S]*?<\/span>\s*([\d.]+)/);
            if (rm) entry.res = parseInt(rm[1].replace(/\./g, '')) || entry.res;
          }
          return entry;
        });

      return data;
    };

    // [Malte] Liest aus einer Zeile des Farm-Assistenten die Zeit des letzten
    // Berichts aus (Spalte mit "heute um 22:31:05", "28.11. um ..." usw.).
    // Gibt Sekunden zurück oder null, wenn nichts Lesbares gefunden wurde.
    function getLastReportTime($row) {
      let text = null;
      let findIn = ($r) => {
        $r.children('td').each((i, td) => {
          let t = $(td).text().trim();
          if (/\d{1,2}:\d{2}:\d{2}/.test(t)) {
            text = t;
            return false;
          }
        });
      };
      findIn($row);
      // [Maltox] Am Handy steht die Zeit in einer eigenen Zeile unter dem Dorf:
      // die folgenden Zeilen bis zum nächsten Dorf mit durchsuchen
      let $next = $row.next('tr');
      while (!text && $next.length && !String($next.attr('id') || '').startsWith('village_')) {
        findIn($next);
        $next = $next.next('tr');
      }
      if (!text) return null;

      let ts = null;
      try {
        ts = lib.timestampFromString(text);
      } catch (e) {
        ts = null;
      }

      // Fallback für "gestern um ..." (kennt timestampFromString nicht)
      if ((ts === null || isNaN(ts)) && /gestern|yesterday|gisteren/i.test(text)) {
        let d = $('#serverDate').text().split('/').map((x) => +x);
        let t = text.match(/(\d{1,2}):(\d{2}):(\d{2})/);
        ts = new Date(d[2], d[1] - 1, d[0] - 1, t[1], t[2], t[3]).getTime();
      }

      if (ts === null || isNaN(ts)) return null;
      return Math.round(ts / 1000);
    }

    let findNewbarbs = () => {
      if (newbarbs) {
        return twLib.get('/map/village.txt').then((allVillages) => {
          allVillages.match(/[^\r\n]+/g).forEach((villageData) => {
            let [id, name, x, y, player_id] =
              villageData.split(',');
            let coord = `${x}|${y}`;

            if (
              player_id == 0 &&
              !data.farms.farms.hasOwnProperty(coord)
            ) {
              data.farms.farms[coord] = {
                id: id.toNumber(),
              };
            }
          });

          return data;
        });
      } else {
        return data;
      }
    };

    let filterFarms = () => {
      data.farms.farms = Object.fromEntries(
        Object.entries(data.farms.farms).filter(([key, val]) => {
          return (
            !val.hasOwnProperty('color') ||
            // [Maltox] Gelb und Rot getrennt: drin bleibt, was mit A/C oder B gefarmt werden soll
            (val.color == 'yellow'
              ? keepLoss.yellow
              : val.color == 'red' || val.color == 'red_blue'
              ? keepLoss.red
              : true)
          );
        })
      );

      return data;
    };

    // [Maltox] Befehle zuerst und immer für ALLE Dörfer laden (group 0), damit auch
    // Angriffe aus Dörfern außerhalb der Farmgruppe zählen. Danach erst die Truppen
    // der gewählten Gruppe – so bleibt die zuletzt gesetzte Gruppe die Farmgruppe
    // und das Zurücksetzen braucht keine zusätzliche Anfrage.
    // [Maltox] Wer Sentinel nutzt, bekommt die laufenden Angriffe von dort (eigener Server, nicht das Spiel) –
    // aber nur, wenn Sentinel sie NACH dem letzten Farmen gelesen hat. Sonst, und ohne Sentinel, wie immer
    // die Befehlsübersicht laden.
    const tStart = Date.now();
    const timing = { cmds: null };
    Object.keys(lib.loadStats).forEach((k) => delete lib.loadStats[k]);
    let cmdSrc = 'spiel';
    let cmdWhy = '';
    let commandsLoaded = sentinelCommands(data)
      .then((res) => {
        if (res.ok) {
          cmdSrc = 'sentinel';
          return data;
        }
        cmdWhy = res.why;
        // [Maltox] Am Handy zeigt das Spiel nur 10 Befehle pro Seite: bei Tausenden laufenden Angriffen wären das
        // Hunderte Abrufe (über eine Minute). Dort nur die ersten 1.000 (eine Seite) laden und die Farmzüge
        // ergänzen, die Reaper auf diesem Gerät selbst geschickt hat und die nach dem letzten davon ankommen.
        const mobile = $('#mobileHeader').length > 0;
        return lib.processAllPages(
          TribalWars.buildURL('GET', 'overview_villages', {
            mode: 'commands',
            type: 'attack',
            group: 0,
          }),
          commandsProcessor,
          { firstOnly: mobile }
        ).then((d) => {
          const st = lib.loadStats['Befehle'];
          if (mobile && st && st.stopped === 'nur S. 1') {
            let lastArr = 0;
            for (let c in data.commands) data.commands[c].forEach((t) => { if (t > lastArr) lastArr = t; });
            const own = ownSent();
            let n = 0;
            own.forEach(([coord, t, units]) => {
              if (t <= lastArr) return;
              if (!data.commands.hasOwnProperty(coord)) data.commands[coord] = [];
              data.commands[coord].push(t);
              if (data.commandUnitsParsed) {
                if (!data.commandUnits.hasOwnProperty(coord)) data.commandUnits[coord] = [];
                data.commandUnits[coord].push(units || {});
              }
              n++;
            });
            cmdWhy = (cmdWhy ? cmdWhy + '; ' : '') + 'Handy: erste 1.000 Befehle + ' + n + ' eigene Farmzüge';
          }
          return d;
        });
      })
      .then((d) => {
        timing.cmds = ((Date.now() - tStart) / 1000).toFixed(1);
        return d;
      });
    return Promise.all([
      commandsLoaded.then(() =>
        lib.processAllPages(
          TribalWars.buildURL('GET', 'overview_villages', {
            mode: 'combined',
            group: group,
          }),
          villagesProcessor
        )
      ),
      lib.processAllPages(
        TribalWars.buildURL('GET', 'am_farm'),
        farmProcessor
      ),
      findNewbarbs(),
    ])
      .then(() => {
        // [Maltox] Echte laufende Angriffe merken (vor dem Planen), für die Prüfung beim Klick
        liveArrivals = {};
        liveUnits = {};
        for (let c in data.commands) liveArrivals[c] = data.commands[c].slice();
      })
      .then(filterFarms)
      .then(() => restorePreviousGroup(group))
      .then(() => {
        // [Maltox] Wie lange das Laden gedauert hat – Sentinel nimmt es in seinen Zeitbericht auf
        try {
          localStorage.setItem('fg_timing', JSON.stringify({
            ts: Date.now(), src: cmdSrc, why: cmdWhy, cmds: timing.cmds,
            total: ((Date.now() - tStart) / 1000).toFixed(1), detail: lib.statText(),
          }));
        } catch (e) {}
        console.log('Reaper: Befehle ' + (cmdSrc === 'sentinel' ? 'von Sentinel' : 'vom Spiel' + (cmdWhy ? ' (' + cmdWhy + ')' : '')) +
          ' in ' + timing.cmds + ' s, Daten gesamt ' + ((Date.now() - tStart) / 1000).toFixed(1) + ' s');
        return data;
      });
  };

  // [Maltox] Laufende Angriffe von Sentinel holen (nur wenn Sentinel auf diesem Gerät eingerichtet ist).
  // Antwort: { ok: true } wenn übernommen, sonst { ok: false, why } – dann lädt Reaper selbst.
  const sentinelCommands = function (data) {
    let url = null;
    try {
      url = localStorage.getItem('sentinel_fg_url');
    } catch (e) {}
    if (!url || typeof fetch !== 'function') return Promise.resolve({ ok: false, why: '' });
    const timeout = new Promise((res) => setTimeout(() => res({ _why: 'Sentinel antwortet nicht (5 s)' }), 5000));
    const ask = fetch(url, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : {
        _why: r.status === 403 ? 'Sentinel: Schlüssel veraltet – einmal Sentinel antippen/Seite neu laden' : 'Sentinel antwortet ' + r.status,
      }))
      .catch(() => ({ _why: 'Sentinel nicht erreichbar' }));
    return Promise.race([ask, timeout]).then((j) => {
      if (!j || j._why) return { ok: false, why: (j && j._why) || 'Sentinel nicht erreichbar' };
      if (!j.ok) return { ok: false, why: 'Sentinel: keine Antwort' };
      // Erst „noch nicht aktuell“ prüfen: diese Antwort hatte früher keine Welt und wurde als „andere Welt“ gemeldet
      if (!j.fresh) return { ok: false, why: 'Sentinel: ' + (j.reason || 'Liste veraltet') };
      if (j.world !== game_data.world) return { ok: false, why: 'Sentinel: andere Welt' };
      (j.a || []).forEach((x) => {
        const coord = x[0];
        if (!data.commands.hasOwnProperty(coord)) data.commands[coord] = [];
        data.commands[coord].push(x[1]);
        if (j.units) {
          if (!data.commandUnits.hasOwnProperty(coord)) data.commandUnits[coord] = [];
          data.commandUnits[coord].push(x[2] || {});
        }
      });
      data.commandUnitsParsed = !!j.units;
      return { ok: true };
    });
  };

  // [Maltox] Das Laden der Truppenübersicht mit einer Gruppe stellt im Spiel die
  // ausgewählte Gruppe um. Danach wieder auf die Gruppe zurückschalten, die beim
  // Laden der Seite aktiv war – nur wenn sie sich tatsächlich unterscheidet.
  const restorePreviousGroup = function (usedGroup) {
    // [Maltox] Vorherige Gruppe: aus game_data, sonst aus der Adresse der aktuellen Seite
    let prev = null;
    try {
      if (typeof game_data !== 'undefined' && game_data.group_id !== undefined && game_data.group_id !== null && game_data.group_id !== '')
        prev = String(game_data.group_id);
    } catch (e) {}
    if (prev === null) {
      let g = new URLSearchParams(window.location.search).get('group');
      if (g !== null && g !== '') prev = String(g);
    }
    const mobile = $('#mobileHeader').length > 0;
    const notify = (ok, text) => {
      console[ok ? 'log' : 'warn']('Reaper: ' + text);
      // Am Handy gibt es keine Konsole – dort nur Probleme kurz anzeigen (Erfolg bleibt still)
      if (mobile && !ok) UI.ErrorMessage(text, 3000);
    };

    if (prev === null) {
      notify(false, 'Vorherige Gruppe unbekannt – Gruppe nicht zurückgesetzt');
      return Promise.resolve();
    }
    if (prev === String(usedGroup)) return Promise.resolve();

    // Genau wie beim Laden der Truppen (inkl. page-Parameter), nur mit der alten Gruppe
    return $.get(
      TribalWars.buildURL('GET', 'overview_villages', {
        mode: 'combined',
        group: prev,
        page: -1,
      })
    ).then(
      () => notify(true, 'Gruppe zurückgesetzt (' + usedGroup + ' → ' + prev + ')'),
      () => notify(false, 'Gruppe konnte nicht zurückgesetzt werden')
    );
  };

  // [Reaper] Planung vom Ziel aus:
  //  - Farms nach Wichtigkeit sortiert (Verlust-B zuerst, dann nach Beute-Wert)
  //  - jede Farm bekommt das NÄCHSTE eigene Dorf, das die Vorlage stellen kann
  //  - in Runden: erst jede Farm einmal, dann zweite Angriffe usw. (faire Verteilung der Truppen)
  //  - Abstände zu laufenden Angriffen und zum letzten Bericht wie gehabt, B bei Verlusten mit B-Sperre
  // Vorlagen und Verlust-Regeln gelten je Bereich. Maßgeblich ist der Bereich des nächsten eigenen Dorfs;
  // angegriffen wird nur aus Bereichen, in denen die Vorlage auch erlaubt ist.
  const createPlanning = function (zones, data) {
    const now = Math.round(lib.getCurrentServerTime() / 1000);
    const carry = lib.getUnitCarry() || {};
    const cap = (tpl) =>
      tpl && tpl.unitMap
        ? Object.keys(tpl.unitMap).reduce((n, u) => n + (carry[u] || 0) * tpl.unitMap[u], 0)
        : 0;
    const findZone = (d) => zones.find((z) => d >= z.min && d < z.max);
    const timeOf = (zone, f) =>
      f.max_loot && zone.timeFull !== '' && zone.timeFull != null && !isNaN(zone.timeFull)
        ? zone.timeFull
        : zone.time;

    const vill = Object.keys(data.villages).map((c) => ({ coord: c, v: data.villages[c] }));
    const lossRule = (zone, color) =>
      color == 'yellow' ? zone.yellow : color == 'red' || color == 'red_blue' ? zone.red : 'normal';

    // Farms mit erreichbaren Dörfern (nächstes zuerst), Regeln und Beute-Wert
    const farms = Object.keys(data.farms.farms)
      .map((coord) => {
        const f = data.farms.farms[coord];
        const cands = vill
          .map((o) => ({ o, d: lib.getDistance(o.coord, coord) }))
          .map((x) => Object.assign(x, { zone: findZone(x.d) }))
          .filter((x) => x.zone)
          .sort((a, b) => a.d - b.d);
        const near = cands.length ? cands[0].zone : null;
        const rule = near ? lossRule(near, f.color) : 'normal';
        const lossB = rule === 'b';
        const hours = f.last_report ? Math.max(0, (now - f.last_report) / 3600) : 24;
        const res = f.res != null ? f.res : null;
        // Wert: gespähte Rohstoffe + Zeit seit dem letzten Bericht (volle Beute zählt doppelt)
        const score = (res !== null ? res / 1000 : 0) + hours * (f.max_loot ? 2 : 1);
        return { coord, f, near, rule, lossB, score, cDone: false, cands: cands.filter((x) => lossRule(x.zone, f.color) === rule) };
      })
      .sort((x, y) => (y.lossB - x.lossB) || (y.score - x.score));

    const enough = (v, tpl) => {
      if (!tpl) return false;
      if (v.unitMap && tpl.unitMap) {
        for (let u in tpl.unitMap) if ((v.unitMap[u] || 0) < tpl.unitMap[u]) return false;
        return true;
      }
      return !!lib.subtractArrays(v.units, tpl.units);
    };
    const take = (v, tpl) => {
      if (v.unitMap && tpl.unitMap) for (let u in tpl.unitMap) v.unitMap[u] = (v.unitMap[u] || 0) - tpl.unitMap[u];
      if (!tpl.units) return;
      let left = lib.subtractArrays(v.units, tpl.units);
      if (left) v.units = left;
    };
    const sameUnits = (u, m) => {
      // Truppen unbekannt (nur Ziel/Ankunft gemeldet): könnte B sein -> kein weiteres B schicken
      if (!Object.keys(u || {}).some((k) => u[k] > 0)) return true;
      // Rammen/Katas unterwegs zählen als B, auch wenn die Vorlage seitdem geändert wurde
      if (['ram', 'catapult'].some((k) => m[k] > 0 && u[k] > 0)) return true;
      if (!Object.keys(m).length) return false;
      const keys = new Set([...Object.keys(m), ...Object.keys(u)]);
      for (let k of keys) if ((u[k] || 0) !== (m[k] || 0)) return false;
      return true;
    };
    const bRunning = (coord, m) =>
      data.commandUnitsParsed
        ? (data.commandUnits[coord] || []).some((u) => sameUnits(u, m))
        : (data.commands[coord] || []).length > 0;

    const list = [];
    const why = { range: 0, troops: 0, spacing: 0, bRunning: 0, loss: 0 };

    const speeds = lib.getUnitSpeeds() || {};
    // [Reaper] Welche Truppen C schickt, entscheidet der Server aus dem HERKUNFTSDORF: er nimmt jede Einheit,
    // die für C angehakt ist und dort steht. data-units-forecast gilt nur für das gerade geöffnete Dorf.
    // Deshalb C nur aus Dörfern, in denen außer leichter Reiterei (und Spähern) nichts mitgehen kann.
    const C_OK = ['light', 'marcher'];
    const cTicked = data.farms.cUnits || null;
    const cMay = (u) => !cTicked || cTicked[u] !== false;
    const cBlock = { villages: new Set(), units: new Set() };
    const cNeed = (f) =>
      f.res > 0 ? f.res : Object.keys(f.c.units).reduce((n, u) => n + (carry[u] || 0) * f.c.units[u], 0);
    const cTemplate = (f, o) => {
      const have = o.v.unitMap || {};
      const bad = Object.keys(have).filter((u) => have[u] > 0 && u !== 'spy' && !C_OK.includes(u) && (carry[u] || 0) > 0 && cMay(u));
      if (bad.length) {
        cBlock.villages.add(o.coord);
        bad.forEach((u) => cBlock.units.add(u));
        return null;
      }
      let need = cNeed(f);
      const m = {};
      C_OK.forEach((u) => {
        if (need <= 0 || !(carry[u] > 0) || !(have[u] > 0) || !cMay(u)) return;
        const n = Math.min(have[u], Math.ceil(need / carry[u]));
        m[u] = n;
        need -= n * carry[u];
      });
      if (need > 0 || !Object.keys(m).length) return null;
      // Das Spiel rechnet bei C immer einen Späher mit ein – ohne Späher im Dorf lehnt es vermutlich ab
      if (f.c.units.spy > 0 && cMay('spy')) {
        if (!(have.spy > 0)) return null;
        m.spy = 1;
      }
      return { id: null, report: f.c.report, unitMap: m, units: null, speed: Math.max(...Object.keys(m).map((u) => speeds[u] || 0)) };
    };
    // Gespähte Beute wird schon von laufenden Angriffen geholt? Dann lohnt C auf denselben Bericht nicht noch einmal
    const lootTaken = (fm) =>
      (data.commandUnits[fm.coord] || []).reduce(
        (n, u) => n + Object.keys(u || {}).reduce((k, x) => k + (carry[x] || 0) * u[x], 0), 0) >= cNeed(fm.f);
    // Ein Angriff mit dieser Vorlage aus dem nächsten passenden Dorf
    const tryTpl = (fm, name, reason, cands) => {
      const isC = name === 'c';
      const fixed = isC ? null : data.farms.templates[name];
      if (!isC && !fixed) return 'troops';
      if (!data.commands[fm.coord]) data.commands[fm.coord] = [];
      if (fm.lossB && bRunning(fm.coord, fixed.unitMap || {})) return 'bRunning';
      let sawTroops = false;
      for (const { o, d, zone } of cands) {
        const tpl = isC ? cTemplate(fm.f, o) : fixed;
        if (!enough(o.v, tpl)) continue;
        sawTroops = true;
        const travel = Math.round(d * tpl.speed * 60);
        const arrival = now + travel + Math.round(list.length / 5);
        let gap = 0;
        if (!fm.lossB) {
          gap = Math.round(timeOf(zone, fm.f) * 60);
          if (!fm.f.hasOwnProperty('color') && data.commands[fm.coord].length > 0) return 'spacing';
          // anderes Dorf (andere Laufzeit) kann trotzdem passen -> weiter probieren
          if (data.commands[fm.coord].some((ts) => Math.abs(ts - arrival) < gap)) continue;
          if (fm.f.last_report && arrival - fm.f.last_report < gap) continue;
        }
        const before = isC ? Object.assign({}, o.v.unitMap || {}) : null;
        take(o.v, tpl);
        data.commands[fm.coord].push(arrival);
        if (fm.lossB) {
          if (!data.commandUnits[fm.coord]) data.commandUnits[fm.coord] = [];
          data.commandUnits[fm.coord].push(Object.assign({}, tpl.unitMap || {}));
        }
        list.push({
          origin: { coord: o.coord, name: o.v.name, id: o.v.id },
          target: { coord: fm.coord, id: fm.f.id },
          fields: d,
          template: { name, id: tpl.id, report: tpl.report || null, units: Object.assign({}, tpl.unitMap || {}) },
          diag: isC ? { have: before, res: fm.f.res || 0, fc: fm.f.c.units, ticks: cTicked } : null,
          travel,
          gap,
          lossB: fm.lossB,
          why: reason,
          carry: cap(tpl),
        });
        return true;
      }
      return sawTroops ? 'spacing' : 'troops';
    };

    // Reihenfolge je Farm: C (Späherbericht) -> B (volle Beute) -> A; bei Verlusten nur B
    const tryPlan = (fm) => {
      if (!fm.near) return 'range';
      if (fm.rule === 'skip') return 'loss';
      if (fm.lossB) return tryTpl(fm, 'b', 'Verluste', fm.cands);
      const steps = [];
      if (fm.near.c && fm.f.c && !fm.cDone && !lootTaken(fm)) steps.push(['c', 'Späherbericht', (z) => z.c]);
      if (fm.near.b && fm.f.max_loot) steps.push(['b', 'volle Beute', (z) => z.b]);
      steps.push(['a', '', () => true]);
      let cands = fm.cands;
      let result = 'troops';
      for (const [name, reason, allowed] of steps) {
        const use = cands.filter((x) => allowed(x.zone));
        if (!use.length) continue;
        const r = tryTpl(fm, name, reason, use);
        if (r === true) {
          // C höchstens einmal je Bericht: die gespähte Beute ist danach weg
          if (name === 'c') fm.cDone = true;
          return true;
        }
        // Am Abstand gescheitert: aus diesen Bereichen nicht mit einer anderen Vorlage nachlegen
        if (r === 'spacing') {
          result = 'spacing';
          cands = cands.filter((x) => !allowed(x.zone));
        }
      }
      return result;
    };

    // Runden: jede Farm höchstens einen Angriff pro Runde
    let active = farms;
    for (let round = 0; round < 6 && active.length; round++) {
      const next = [];
      active.forEach((fm) => {
        const r = tryPlan(fm);
        if (r === true) next.push(fm);
        else if (round === 0) why[r] = (why[r] || 0) + 1;
      });
      active = next;
    }

    const targets = new Set(list.map((x) => x.target.coord)).size;
    const carrySum = list.reduce((n, x) => n + x.carry, 0);
    return {
      counter: list.length,
      list,
      stats: {
        farms: farms.length, targets, carrySum, why,
        bCount: list.filter((x) => x.template.name === 'b').length,
        cCount: list.filter((x) => x.template.name === 'c').length,
        cBlock: { villages: cBlock.villages.size, units: [...cBlock.units], known: !!cTicked },
      },
    };
  };

  // [Maltox] Eigene Farmzüge auf diesem Gerät merken (Ziel, Ankunft) – am Handy ergänzen sie die ersten 1.000 Befehle
  const OWN_KEY = 'fg_own_sent';
  function ownSent() {
    try {
      const now = Math.round(Date.now() / 1000);
      return (JSON.parse(localStorage.getItem(OWN_KEY) || '[]') || []).filter((x) => x && x[1] > now - 60);
    } catch (e) {
      return [];
    }
  }
  function rememberSent(coord, arrival, units) {
    try {
      const list = ownSent();
      list.push(units ? [coord, arrival, units] : [coord, arrival]);
      localStorage.setItem(OWN_KEY, JSON.stringify(list.slice(-6000)));
    } catch (e) {}
  }

  // [Maltox] Abgeschickte Farmzüge an Sentinel melden – nur wenn Sentinel auf diesem Gerät eingerichtet ist.
  // Das Spiel zeigt höchstens 1.000 Befehle auf einmal; mit diesen Meldungen kennt Sentinel auch den Rest.
  // Geht nur an den eigenen Sentinel-Server, nie ans Spiel. Gesammelt und alle paar Sekunden gebündelt.
  let sentQueue = [];
  let sentTimer = null;
  const sentUrl = function () {
    try {
      const u = localStorage.getItem('sentinel_fg_url');
      return u ? u.replace('/api/fg_cmds', '/api/fg_sent') : null;
    } catch (e) {
      return null;
    }
  };
  const flushSent = function () {
    clearTimeout(sentTimer);
    const url = sentUrl();
    if (!url || !sentQueue.length || typeof fetch !== 'function') return;
    const batch = sentQueue.splice(0, 400);      // keepalive erlaubt nur kleine Pakete (64 KB)
    if (sentQueue.length) sentTimer = setTimeout(flushSent, 1000);
    // text/plain: ohne Vorab-Anfrage (CORS), keepalive: kommt auch an, wenn die Seite gerade wechselt
    fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain' },
      // pc: Sentinels Skript liest die Farmzüge auf dieser Seite schon selbst mit
      body: JSON.stringify({ world: game_data.world, a: batch, pc: !!window.__dsnReads, by: localStorage.getItem('dsn_player') || '' }),
      keepalive: true,
    })
      .then((r) => {
        if (!r.ok) throw new Error(r.status);
      })
      .catch(() => {
        sentQueue = batch.concat(sentQueue).slice(-5000);
        clearTimeout(sentTimer);
        sentTimer = setTimeout(flushSent, 15000);
      });
  };
  // Eintrag: [Ziel, Ankunft, Truppen, Herkunftsdorf-ID, Vorlage C] – ein älteres Sentinel liest nur die ersten beiden
  const reportSent = function (coord, arrival, units, origin, isC) {
    if (!units || typeof units !== 'object' || !Object.keys(units).length) units = null;
    rememberSent(coord, arrival, units);
    if (!sentUrl()) return;
    sentQueue.push(units ? [coord, arrival, units, parseInt(origin) || 0, isC ? 1 : 0] : [coord, arrival]);
    clearTimeout(sentTimer);
    sentTimer = setTimeout(flushSent, sentQueue.length >= 50 ? 0 : 3000);
  };
  window.addEventListener('pagehide', flushSent);

  // [Reaper] Lehnt der Server C ab: anzeigen, womit gerechnet wurde (bleibt über der Liste stehen)
  const showCDiag = function ($this, msg) {
    const d = $this.data('diag');
    if (!d) return;
    const N = { spear: 'Speer', sword: 'Schwert', axe: 'Axt', archer: 'Bogen', spy: 'Späher', light: 'LKav', marcher: 'BBogen', heavy: 'SKav', ram: 'Rammen', catapult: 'Katas', knight: 'Paladin', snob: 'AG' };
    const list = (u) => Object.keys(u || {}).filter((k) => u[k] > 0).map((k) => u[k] + ' ' + (N[k] || k)).join(', ') || 'nichts';
    const ticks = d.ticks ? Object.keys(d.ticks).filter((k) => d.ticks[k]).map((k) => N[k] || k).join(', ') || 'keine' : 'nicht lesbar';
    const live = liveUnits[$this.data('origin')];
    $('.rp-cdiag').remove();
    const $box = $('<div class="rp-skip rp-cdiag" style="color:var(--bad-text);border:1px solid rgba(217,75,69,.55);border-radius:10px;padding:8px 11px;"></div>');
    [
      'Vorlage C abgelehnt: ' + msg,
      'Von ' + d.from + ' nach ' + $this.data('coord') + (String($this.data('origin')) === String(game_data.village.id) ? ' (geöffnetes Dorf)' : ' (anderes Dorf als geöffnet)'),
      'Geplant: ' + list($this.data('units')) + ' für ' + d.res + ' Rohstoffe',
      'Im Dorf laut Übersicht: ' + list(d.have),
      live ? 'Zuletzt vom Server gemeldet: ' + list(Object.fromEntries(Object.entries(live.units).map(([k, v]) => [k, num(v)]))) : '',
      'Vorhersage des Spiels: ' + list(d.fc),
      'Für C angehakt: ' + ticks,
    ].filter(Boolean).forEach((x) => $('<div></div>').text(x).appendTo($box));
    $('#ReaperProgressbar').before($box);
  };

  const sendFarm = function ($this) {
    // [Maltox] Vor jedem einzelnen Abschicken prüfen
    if (window.Reaper.botStop || window.Reaper.botNow()) {
      window.Reaper.botAlarm();
      return;
    }
    // [Maltox] Beim Klick neu prüfen: Ankunft JETZT abschicken vs. alle bekannten
    // Ankünfte (laufende + schon geschickte). Plan-Zeiten veralten, während man klickt.
    let coord = String($this.data('coord') || '');
    let travel = parseInt($this.data('travel')) || 0;
    let gap = parseInt($this.data('gap')) || 0;
    let arriveNow = Math.round(lib.getCurrentServerTime() / 1000) + travel;
    if (!farmBusy && coord && gap > 0 && String($this.data('lossb')) !== '1') {
      let clash = (liveArrivals[coord] || []).some((ts) => Math.abs(ts - arriveNow) < gap);
      if (clash) {
        let $pbS = $('#ReaperProgressbar');
        $pbS.data('current', $pbS.data('current') + 1);
        UI.updateProgressBar($pbS, $pbS.data('current'), $pbS.data('max'));
        $this.closest('.farmRow').remove();
        UI.InfoMessage('Übersprungen: ' + coord + ' – käme zu dicht an einem anderen Angriff an', 1500);
        return;
      }
    }
    if (!farmBusy && !liveEnough($this.data('origin'), $this.data('units'))) {
      let $pbT = $('#ReaperProgressbar');
      $pbT.data('current', $pbT.data('current') + 1);
      UI.updateProgressBar($pbT, $pbT.data('current'), $pbT.data('max'));
      $this.closest('.farmRow').remove();
      UI.InfoMessage('Übersprungen: ' + coord + ' – im Herkunftsdorf sind nicht mehr genug Truppen', 1500);
      return;
    }
    let n = Timing.getElapsedTimeSinceLoad();
    if (
      !farmBusy &&
      !(
        Accountmanager.farm.last_click &&
        n - Accountmanager.farm.last_click < 200
      )
    ) {
      farmBusy = true;
      Accountmanager.farm.last_click = n;
      let $pb = $('#ReaperProgressbar');

      // [Reaper] Vorlage C: das Spiel berechnet die Truppen selbst aus dem Bericht
      let report = parseInt($this.data('report')) || 0;
      TribalWars.post(
        (report ? Accountmanager.send_units_link_from_report : Accountmanager.send_units_link).replace(
          /village=(\d+)/,
          'village=' + $this.data('origin')
        ),
        null,
        report
          ? { report_id: report }
          : {
            target: $this.data('target'),
            template_id: $this.data('template'),
            source: $this.data('origin'),
          },
        function (r) {
          sendErrors = 0;
          if (r && r.current_units && typeof r.current_units === 'object')
            liveUnits[$this.data('origin')] = { ts: Date.now(), units: r.current_units };
          // [Maltox] Tatsächliche Ankunft merken
          if (coord) {
            if (!liveArrivals[coord]) liveArrivals[coord] = [];
            liveArrivals[coord].push(arriveNow);
            reportSent(coord, arriveNow, $this.data('units'), $this.data('origin'), report);
          }
          UI.SuccessMessage(r.success);
          $pb.data('current', $pb.data('current') + 1);
          UI.updateProgressBar(
            $pb,
            $pb.data('current'),
            $pb.data('max')
          );
          $this.closest('.farmRow').remove();
          farmBusy = false;
        },
        function (r) {
          // [Maltox] Unklare Antwort (z. B. Bot-Rätsel nur in der Serverantwort) oder
          // mehrere Fehler hintereinander: anhalten, Zeile bleibt stehen
          let msg = typeof r === 'string' ? r.trim() : '';
          // Klare Meldung „zu wenig Truppen/Einheiten“ ist kein Grund zum Anhalten
          if (!/einheiten|truppen/i.test(msg)) sendErrors++;
          if (!msg || sendErrors >= 3 || window.Reaper.botNow()) {
            farmBusy = false;
            window.Reaper.botStop = true;
            UI.ErrorMessage(
              'Reaper hat angehalten: Der Server hat das Abschicken ' +
                (msg ? 'mehrmals abgelehnt' : 'unerwartet abgelehnt') +
                '. Bitte prüfen, ob ein Bot-Rätsel offen ist, und Reaper danach neu starten.',
              8000
            );
            return;
          }
          UI.ErrorMessage(msg || t.messages.sendError);
          if (report) showCDiag($this, msg);
          $pb.data('current', $pb.data('current') + 1);
          UI.updateProgressBar(
            $pb,
            $pb.data('current'),
            $pb.data('max')
          );
          $this.closest('.farmRow').remove();
          farmBusy = false;
        }
      );
    }
  };

  return {
    init,
  };
})(window.Reaper.Library, window.Reaper.Translation);

(() => {
  window.Reaper.Main.init();
})();