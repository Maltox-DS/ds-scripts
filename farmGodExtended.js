// FarmGod Extended by Maltox – basiert auf FarmGod von Warre (Kopie von higamy)
// Erweiterung: Zeitabstand zwischen Farms gilt auch ab dem letzten Bericht
// Hungarian translation provided by =Krumpli=

ScriptAPI.register('FarmGod', true, 'Warre', 'nl.tribalwars@coma.innogames.de');

window.FarmGod = {};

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
   hält FarmGod sofort an – nichts wird weiter geladen oder geschickt. */
window.FarmGod.botSel = '#botprotection_quest, .bot-protection-row';
window.FarmGod.botStop = false;
/* Am Handy zeichnet die App nur einen „B“-Knopf. Erkennbar ist der Bot-Schutz dort daran,
   dass das Spiel das Rätsel (hCaptcha / reCAPTCHA) nachgeladen hat. */
/* [Maltox] Nur werten, wenn das Rätsel NACH dem Start von FarmGod nachgeladen wurde oder ein
   Rätsel-Fenster auf der Seite steht. War hCaptcha schon beim Start geladen (z. B. von einem
   bereits gelösten Rätsel, die Bibliothek bleibt bis zum Neuladen), blockiert das nicht mehr. */
window.FarmGod.captchaAtStart = !!(window.hcaptcha || window.grecaptcha);
window.FarmGod.botNow = function () {
  return window.dsBot.now(!window.FarmGod.captchaAtStart);
};
window.FarmGod.botIn = function ($html) {
  try {
    return !!($html && ($html.find(window.FarmGod.botSel).length || $html.filter(window.FarmGod.botSel).length));
  } catch (e) {
    return false;
  }
};
window.FarmGod.botAlarm = function (cb) {
  if (!window.FarmGod.botStop) window.dsBot.reset();
  window.FarmGod.botStop = true;
  window.dsBot.ask('FarmGod', () => {
    window.FarmGod.botStop = false;
    if (window.FarmGod.botResume) window.FarmGod.botResume();
    if (typeof cb === 'function') cb();
  });
};
window.FarmGod.Library = (function () {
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

    $.when($.get('/interface.php?func=get_unit_info')).then((xml) => {
      $(xml)
        .find('config')
        .children()
        .map((i, el) => {
          unitSpeeds[$(el).prop('nodeName')] = $(el)
            .find('speed')
            .text()
            .toNumber();
        });

      localStorage.setItem(
        'FarmGod_unitSpeeds',
        JSON.stringify(unitSpeeds)
      );
    });
  };

  const getUnitSpeeds = function () {
    return JSON.parse(localStorage.getItem('FarmGod_unitSpeeds')) || false;
  };

  if (!getUnitSpeeds()) setUnitSpeeds();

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

    if (window.FarmGod.botStop || window.FarmGod.botNow()) {
      window.FarmGod.botAlarm();
      return Promise.reject(new Error('Bot-Schutz'));
    }

    return twLib
      .ajax({
        url: url + pageText,
      })
      .then((html) => {
        let $html = $(html);
        // [Maltox] Jede geladene Seite auf das Bot-Rätsel prüfen
        if (window.FarmGod.botIn($html) || window.FarmGod.botNow()) {
          window.FarmGod.botAlarm();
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
    if (window.FarmGod.botStop || window.FarmGod.botNow()) {
      window.FarmGod.botAlarm();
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
        if (window.FarmGod.botIn($html) || window.FarmGod.botNow()) {
          window.FarmGod.botAlarm();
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
        if (stop || idx >= pages.length || window.FarmGod.botStop) return Promise.resolve();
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

window.FarmGod.Translation = (function () {
  const msg = {
    nl_NL: {
      missingFeatures:
        'Script vereist een premium account en farm assistent!',
      options: {
        title: 'FarmGod Opties',
        warning:
          '<b>Waarschuwingen:</b><br>- Zorg dat A is ingesteld als je standaard microfarm en B als een grotere microfarm<br>- Zorg dat de farm filters correct zijn ingesteld voor je het script gebruikt',
        filterImage:
          'https://maltox-ds.github.io/ds-scripts/farmGodFilters.png',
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
        title: 'FarmGod opciÃ³k',
        warning:
          '<b>Figyelem:</b><br>- Bizonyosodj meg rÃ³la, hogy az "A" sablon az alapÃ©rtelmezett Ã©s a "B" egy nagyobb mennyisÃ©gÅ± mikrÃ³-farm<br>- Bizonyosodj meg rÃ³la, hogy a farm-filterek megfelelÅ‘en vannak beÃ¡llÃ­tva mielÅ‘tt hasznÃ¡lod a sctiptet',
        filterImage:
          'https://maltox-ds.github.io/ds-scripts/farmGodFilters.png',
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
        title: 'FarmGod Options',
        warning:
          '<b>Warning:</b><br>- Make sure A is set as your default microfarm and B as a larger microfarm<br>- Make sure the farm filters are set correctly before using the script',
        filterImage:
          'https://maltox-ds.github.io/ds-scripts/farmGodFilters.png',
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

window.FarmGod.Main = (function (Library, Translation) {
  const lib = Library;
  const t = Translation.get();
  let curVillage = null;
  let farmBusy = false;
  let liveArrivals = {}; // [Maltox] tatsächliche Ankunftszeiten je Ziel (Sekunden)
  let sendErrors = 0; // [Maltox] Fehler beim Abschicken in Folge

  const init = function () {
    // [Maltox] Beim Start: steht das Rätsel schon da, gar nicht erst loslegen
    window.FarmGod.botResume = () => { sendErrors = 0; };
    if (window.FarmGod.botNow()) {
      window.FarmGod.botAlarm(init);
      return;
    }
    window.FarmGod.botStop = false;
    if (
      game_data.features.Premium.active &&
      game_data.features.FarmAssistent.active
    ) {
      if (game_data.screen == 'am_farm') {
        $.when(buildOptions()).then((html) => {
          Dialog.show('FarmGod', html);
          initCollapsibles();

          $('.optionButton')
            .off('click')
            .on('click', () => {
              let optionGroup = parseInt($('.optionGroup').val());
              // [Maltox] Zahlen auch mit Komma akzeptieren
              let num = (sel) =>
                parseFloat(String($(sel).val()).replace(',', '.'));
              let optionMin1 = num('.optionMin1');
              let optionDistance = num('.optionDistance');
              let optionTime = num('.optionTime');
              let optionMin2 = num('.optionMin2');
              let optionDistance2 = num('.optionDistance2');
              let optionTime2 = num('.optionTime2');
              // [Maltox] Eigene Zeit, wenn die Beute beim letzten Angriff voll war
              let optionTimeFull1 = num('.optionTimeFull1');
              let optionTimeFull2 = num('.optionTimeFull2');
              let keep = (v, d) => (isNaN(v) ? d : v);
              let optionLosses =
                $('.optionLosses').prop('checked');
              // [Maltox] Bei Verlusten (gelber Punkt) mit Vorlage B farmen
              let optionLossesB =
                $('.optionLossesB').prop('checked') || false;
              let optionMaxloot =
                $('.optionMaxloot').prop('checked');
              let optionNewbarbs =
                $('.optionNewbarbs').prop('checked') || false;

              localStorage.setItem(
                'farmGod_options',
                JSON.stringify({
                  optionGroup: optionGroup,
                  optionMin1: keep(optionMin1, 0),
                  optionDistance: optionDistance,
                  optionTime: optionTime,
                  optionMin2: keep(optionMin2, ''),
                  optionDistance2: keep(optionDistance2, ''),
                  optionTime2: keep(optionTime2, 30),
                  optionTimeFull1: keep(optionTimeFull1, ''),
                  optionTimeFull2: keep(optionTimeFull2, ''),
                  optionLosses: optionLosses,
                  optionLossesB: optionLossesB,
                  optionMaxloot: optionMaxloot,
                  optionNewbarbs: optionNewbarbs,
                })
              );

              $('.optionsContent').html(
                UI.Throbber[0].outerHTML + '<br><br>'
              );
              getData(
                optionGroup,
                optionNewbarbs,
                optionLosses,
                optionLossesB
              ).then((data) => {
                Dialog.close();

                // [Maltox] Zwei Bereiche: jeweils von–bis Felder mit eigener Zeit
                let zones = [
                  { min: keep(optionMin1, 0), max: optionDistance, time: keep(optionTime, 0), timeFull: optionTimeFull1 },
                  { min: keep(optionMin2, 0), max: optionDistance2, time: keep(optionTime2, 0), timeFull: optionTimeFull2 },
                ].filter((z) => !isNaN(z.max) && z.max > z.min);

                let plan = createPlanning(zones, optionMaxloot, data, optionLossesB);
                $('.farmGodContent').remove();
                $('#am_widget_Farm')
                  .first()
                  .before(buildTable(plan.farms));

                bindEventHandlers();
                UI.InitProgressBars();
                UI.updateProgressBar(
                  $('#FarmGodProgessbar'),
                  0,
                  plan.counter
                );
                $('#FarmGodProgessbar')
                  .data('current', 0)
                  .data('max', plan.counter);
              }).catch((err) => {
                // [Maltox] Nicht mehr endlos laden: Grund anzeigen
                console.error('FarmGod Extended:', err);
                let why = (err && err.message) || String(err || 'unbekannt');
                if (/Bot-Schutz/.test(why)) why = 'Bot-Schutz erkannt. Bitte das Rätsel lösen und FarmGod danach einfach neu starten.';
                $('.optionsContent').html(
                  '<div class="info_box" style="text-align:left;"><b>FarmGod konnte nicht laden:</b><br>' +
                    $('<div>').text(why).html() +
                    '</div>'
                );
                UI.ErrorMessage('FarmGod konnte nicht laden: ' + why, 8000);
              });
            });

          document.querySelector('.optionButton').focus();
        });
      } else {
        // [Maltox] Markierung fgx=1 anhängen: Mit dem Autostart-Userscript öffnet
        // sich FarmGod nach dem Seitenwechsel automatisch (ein Klick statt zwei)
        location.href = game_data.link_base_pure + 'am_farm&fgx=1';
      }
    } else {
      UI.ErrorMessage(t.missingFeatures);
    }

  };

  // [Maltox] Am Handy: Kästen einklappbar (standardmäßig zu), Kurzinfo im Kopf
  const initCollapsibles = function () {
    let $root = $('.fgx');
    let isMobile =
      $('#mobileHeader').length > 0 || window.innerWidth <= 600;
    if (!isMobile || !$root.length) return;
    $root.addClass('fgx-mobile');

    let v = (cls) => String($root.find(cls).val() ?? '').trim();
    let zoneSum = (min, max, time, full) =>
      max === ''
        ? 'aus'
        : `${min || 0}–${max} F · ${time || 0}${full !== '' ? '/' + full : ''} min`;
    let update = () => {
      let sums = {
        general: $root.find('.optionGroup option:selected').text(),
        tpl: '',
        zone1: zoneSum(v('.optionMin1'), v('.optionDistance'), v('.optionTime'), v('.optionTimeFull1')),
        zone2: zoneSum(v('.optionMin2'), v('.optionDistance2'), v('.optionTime2'), v('.optionTimeFull2')),
        opts: (() => {
          let n = $root.find('.fgx-check input:checked').length;
          return n ? `${n} aktiv` : 'keine';
        })(),
      };
      $root.find('.fgx-head[data-fgx]').each((i, el) => {
        $(el).find('.fgx-sum').text(sums[$(el).data('fgx')] || '');
      });
    };

    // Farmvorlagen bleiben offen (klein + nützlich), der Rest startet eingeklappt
    $root
      .find('.fgx-head[data-fgx]')
      .not('[data-fgx="tpl"]')
      .closest('.fgx-card')
      .addClass('fgx-closed');

    $root.on('click', '.fgx-head[data-fgx]', function () {
      $(this).closest('.fgx-card').toggleClass('fgx-closed');
    });
    $root.on('input change', 'input, select', update);
    update();
  };

  const bindEventHandlers = function () {
    $('.farmGod_icon')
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
          $('.farmGod_icon').first().trigger('click');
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

  const buildOptions = function () {
    let options = JSON.parse(localStorage.getItem('farmGod_options')) || {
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
    };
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
                  ? `<span class="fgx-unit"><img src="${imgBase}unit/unit_${unit}.png" alt="${unit}">${n}</span>`
                  : null;
              })
              .get()
              .join('');
            templatesHtml += `<div class="fgx-tpl"><span class="fgx-badge">${m[1].toUpperCase()}</span>${units || '<span class="fgx-empty">leer</span>'}</div>`;
          });
        } catch (e) {
          templatesHtml = '';
        }

        // [Maltox] Neues, mobilfreundliches Einstellungsfenster
        let chk = (cls, on, label, hint = '') => `
          <label class="fgx-check">
            <input type="checkbox" class="${cls}" ${on ? 'checked' : ''}>
            <span><b>${label}</b>${hint ? `<small>${hint}</small>` : ''}</span>
          </label>`;
        let num = (cls, val, ph = '') =>
          `<input type="text" inputmode="decimal" autocomplete="off" class="fgx-num ${cls}" value="${val ?? ''}" placeholder="${ph}">`;
        let zone = (nr, minCls, minVal, maxCls, maxVal, timeCls, timeVal, sub, fullCls, fullVal) => `
          <div class="fgx-card">
            <div class="fgx-head" data-fgx="zone${nr}">Bereich ${nr}<span class="fgx-sum"></span></div>
            <div class="fgx-row">
              <span class="fgx-label">Entfernung (Felder)${sub ? `<small class="fgx-hint">${sub}</small>` : ''}</span>
              <span class="fgx-range">${num(minCls, minVal, 'von')}<em>bis</em>${num(maxCls, maxVal, 'bis')}</span>
            </div>
            <div class="fgx-row">
              <span class="fgx-label">Min. zwischen Farms</span>
              <span class="fgx-range">${num(timeCls, timeVal, 'Min.')}<em>min</em></span>
            </div>
            <div class="fgx-row">
              <span class="fgx-label">… bei voller Beute<small class="fgx-hint">leer = wie oben</small></span>
              <span class="fgx-range">${num(fullCls, fullVal, '–')}<em>min</em></span>
            </div>
          </div>`;

        return `<style>
          #popup_box_FarmGod{width:520px!important;max-width:96vw!important;box-sizing:border-box;}
          #popup_box_FarmGod .popup_box_content{padding:10px!important;}
          .fgx{font-size:12px;text-align:left;color:#3e2a0c;}
          .fgx h3{margin:0 0 4px;text-align:center;font-size:16px;}
          .fgx-sub{text-align:center;font-size:11px;color:#7d510f;margin-bottom:10px;}
          .fgx-card{background:#f4e4bc;border:1px solid #c1a264;border-radius:6px;margin-bottom:8px;overflow:hidden;}
          .fgx-head{background:linear-gradient(#e3c485,#c9a45c);padding:6px 10px;font-weight:bold;border-bottom:1px solid #c1a264;display:flex;justify-content:space-between;align-items:center;gap:8px;}
          .fgx-head span{font-weight:normal;font-size:11px;color:#5a3d10;}
          .fgx-row{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:7px 10px;border-top:1px solid #e6d2a4;flex-wrap:wrap;}
          .fgx-head + .fgx-row,.fgx-head + .fgx-check{border-top:0;}
          .fgx-hint{display:block;font-size:10px;color:#7d510f;}
          .fgx-sum{display:none;margin-left:auto;}
          .fgx-mobile .fgx-sum{display:inline;}
          .fgx-mobile .fgx-head{cursor:pointer;user-select:none;-webkit-tap-highlight-color:transparent;padding:9px 10px;}
          .fgx-mobile .fgx-head::after{content:'▾';margin-left:6px;font-size:12px;color:#5a3d10;}
          .fgx-mobile .fgx-closed .fgx-head{border-bottom:0;}
          .fgx-mobile .fgx-closed .fgx-head::after{content:'▸';}
          .fgx-mobile .fgx-closed > :not(.fgx-head){display:none!important;}
          .fgx-label{flex:1 1 140px;}
          .fgx-range{display:flex;align-items:center;gap:6px;}
          .fgx-range em{font-style:normal;color:#7d510f;}
          .fgx-num{width:56px;padding:5px 6px;font-size:14px;text-align:center;border:1px solid #a88445;border-radius:4px;background:#fff9ea;box-sizing:border-box;}
          .fgx select{max-width:100%;padding:4px;font-size:13px;}
          .fgx-check{display:flex;align-items:flex-start;gap:10px;padding:8px 10px;border-top:1px solid #e6d2a4;cursor:pointer;}
          .fgx-check input{width:18px;height:18px;margin:1px 0 0;flex:0 0 auto;}
          .fgx-check b{font-weight:normal;display:block;}
          .fgx-check small{display:block;color:#7d510f;font-size:10px;margin-top:2px;}
          .fgx-tpls{padding:6px 10px;display:flex;flex-direction:column;gap:5px;}
          .fgx-tpl{display:flex;align-items:center;flex-wrap:wrap;gap:4px 10px;font-size:11px;}
          .fgx-badge{display:inline-block;width:18px;height:18px;line-height:18px;text-align:center;border-radius:3px;background:#7d510f;color:#fff;font-weight:bold;font-size:11px;}
          .fgx-unit{display:inline-flex;align-items:center;gap:3px;}
          .fgx-unit img{width:16px;height:16px;}
          .fgx-empty{color:#a0804a;font-style:italic;}
          .fgx .optionButton{display:block;width:100%;padding:9px;font-size:14px;margin-top:4px;}
          @media (max-width:480px){
            .fgx{font-size:13px;}
            .fgx-num{width:64px;font-size:16px;}
            .fgx-check input{width:22px;height:22px;}
          }
        </style>
        <div class="fgx">
          <h3>FarmGod Extended by Maltox</h3>
          <div class="fgx-sub">basiert auf FarmGod von Warre</div>
          <div class="optionsContent">
            ${checkboxError || templateError
              ? `<div class="info_box" style="line-height:15px;font-size:10px;text-align:left;margin-bottom:8px;"><p style="margin:0 5px;">${t.options.warning}<br><img src="${t.options.filterImage}" style="width:100%;"></p></div>`
              : ``}
            <div class="fgx-card">
              <div class="fgx-head" data-fgx="general">Allgemein<span class="fgx-sum"></span></div>
              <div class="fgx-row">
                <span class="fgx-label">Gruppe</span>
                <span>${groupSelect}</span>
              </div>
            </div>
            ${templatesHtml
              ? `<div class="fgx-card"><div class="fgx-head" data-fgx="tpl">Farmvorlagen<span class="fgx-sum"></span></div><div class="fgx-tpls">${templatesHtml}</div></div>`
              : ''}
            ${zone(1, 'optionMin1', options.optionMin1 ?? 0, 'optionDistance', options.optionDistance, 'optionTime', options.optionTime, '', 'optionTimeFull1', options.optionTimeFull1 ?? '')}
            ${zone(2, 'optionMin2', options.optionMin2 ?? '', 'optionDistance2', options.optionDistance2 ?? '', 'optionTime2', options.optionTime2 ?? 30, 'leer lassen = aus', 'optionTimeFull2', options.optionTimeFull2 ?? '')}
            <div class="fgx-card">
              <div class="fgx-head" data-fgx="opts">Vorlagen &amp; Verluste<span class="fgx-sum"></span></div>
              ${chk('optionMaxloot', options.optionMaxloot, 'Vorlage B bei voller Beute', 'Letzter Angriff hat alles mitgenommen')}
              ${chk('optionLossesB', options.optionLossesB, 'Vorlage B bei Verlusten', 'Gelber und roter Punkt – Dörfer werden automatisch mitgenommen')}
              ${chk('optionLosses', options.optionLosses, 'Dörfer mit Verlusten farmen', 'Gelbe Dörfer nicht aussortieren')}
              ${game_data.market == 'nl'
                ? chk('optionNewbarbs', options.optionNewbarbs, t.options.newbarbs)
                : ''}
            </div>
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
    let html = `<div class="vis farmGodContent"><h4>FarmGod Extended by Maltox</h4><table class="vis" width="100%">
                <tr><div id="FarmGodProgessbar" class="progress-bar live-progress-bar progress-bar-alive" style="width:98%;margin:5px auto;"><div style="background: rgb(146, 194, 0);"></div><span class="label" style="margin-top:0px;"></span></div></tr>
                <tr><th style="text-align:center;">${t.table.origin}</th><th style="text-align:center;">${t.table.target}</th><th style="text-align:center;">${t.table.fields}</th><th style="text-align:center;">${t.table.farm}</th></tr>`;

    if (!$.isEmptyObject(plan)) {
      for (let prop in plan) {
        if (game_data.market == 'nl') {
          html += `<tr><td colspan="4" style="background: #e7d098;"><input type="button" class="btn switchVillage" data-id="${plan[prop][0].origin.id}" value="${t.table.goTo} ${plan[prop][0].origin.name} (${plan[prop][0].origin.coord})" style="float:right;"></td></tr>`;
        }

        plan[prop].forEach((val, i) => {
          html += `<tr class="farmRow row_${i % 2 == 0 ? 'a' : 'b'}">
                    <td style="text-align:center;"><a href="${game_data.link_base_pure
            }info_village&id=${val.origin.id}">${val.origin.name} (${val.origin.coord
            })</a></td>
                    <td style="text-align:center;"><a href="${game_data.link_base_pure
            }info_village&id=${val.target.id}">${val.target.coord
            }</a></td>
                    <td style="text-align:center;">${val.fields.toFixed(2)}</td>
                    <td style="text-align:center;"><a href="#" data-origin="${val.origin.id
            }" data-target="${val.target.id}" data-template="${val.template.id
            }" data-coord="${val.target.coord}" data-travel="${val.travel || 0}" data-gap="${val.gap || 0}" data-lossb="${val.lossB ? 1 : 0}" data-units='${JSON.stringify(val.template.units || {})}' class="farmGod_icon farm_icon farm_icon_${val.template.name
            }" style="margin:auto;"></a></td>
                  </tr>`;
        });
      }
    } else {
      html += `<tr><td colspan="4" style="text-align: center;">${t.table.noFarmsPlanned}</td></tr>`;
    }

    html += `</table></div>`;

    return html;
  };

  const getData = function (group, newbarbs, losses, lossesB) {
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
                const value = parseInt(span.text()) || 0;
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
            // [Maltox] Mit "Vorlage B bei Verlusten" bleiben gelbe UND rote Dörfer drin
            lossesB ||
            (val.color != 'red' &&
              val.color != 'red_blue' &&
              (val.color != 'yellow' || losses))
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
        // ergänzen, die FarmGod auf diesem Gerät selbst geschickt hat und die nach dem letzten davon ankommen.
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
        console.log('FarmGod Extended: Befehle ' + (cmdSrc === 'sentinel' ? 'von Sentinel' : 'vom Spiel' + (cmdWhy ? ' (' + cmdWhy + ')' : '')) +
          ' in ' + timing.cmds + ' s, Daten gesamt ' + ((Date.now() - tStart) / 1000).toFixed(1) + ' s');
        return data;
      });
  };

  // [Maltox] Laufende Angriffe von Sentinel holen (nur wenn Sentinel auf diesem Gerät eingerichtet ist).
  // Antwort: { ok: true } wenn übernommen, sonst { ok: false, why } – dann lädt FarmGod selbst.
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
      console[ok ? 'log' : 'warn']('FarmGod Extended: ' + text);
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

  const createPlanning = function (zones, optionMaxloot, data, optionLossesB) {
    let plan = { counter: 0, farms: {} };
    // [Maltox] Bereich finden: von <= Entfernung < bis (erster passender gewinnt)
    let findZone = (distance) =>
      zones.find((z) => distance >= z.min && distance < z.max);
    let serverTime = Math.round(lib.getCurrentServerTime() / 1000);

    for (let prop in data.villages) {
      // [Maltox] Mit "Vorlage B bei Verlusten" kommen Verlust-Dörfer zuerst dran,
      // damit die Truppen für B nicht vorher von A-Farms verbraucht werden.
      let isLossB = (key) =>
        optionLossesB &&
        ['yellow', 'red', 'red_blue'].includes(data.farms.farms[key].color);
      let orderedFarms = Object.keys(data.farms.farms)
        .map((key) => {
          return {
            coord: key,
            dis: lib.getDistance(prop, key),
            prio: isLossB(key) ? 0 : 1,
          };
        })
        .sort((a, b) => a.prio - b.prio || a.dis - b.dis);

      orderedFarms.forEach((el) => {
        let farmIndex = data.farms.farms[el.coord];
        let template_name =
          (optionMaxloot &&
            farmIndex.hasOwnProperty('max_loot') &&
            farmIndex.max_loot) ||
          (optionLossesB &&
            ['yellow', 'red', 'red_blue'].includes(farmIndex.color))
            ? 'b'
            : 'a';
        let template = data.farms.templates[template_name];
        let unitsLeft = lib.subtractArrays(
          data.villages[prop].units,
          template.units
        );
        // [Maltox] Zusätzlich nach Einheiten-Namen prüfen – auch Rammen, Katas
        // und Paladin, die das Original nicht mitgezählt hat
        let mapLeft = null;
        if (data.villages[prop].unitMap && template.unitMap) {
          mapLeft = Object.assign({}, data.villages[prop].unitMap);
          for (let u in template.unitMap) {
            mapLeft[u] = (mapLeft[u] || 0) - template.unitMap[u];
            if (mapLeft[u] < 0) unitsLeft = false;
          }
        }

        let distance = lib.getDistance(prop, el.coord);
        let arrival = Math.round(
          serverTime +
          distance * template.speed * 60 +
          Math.round(plan.counter / 5)
        );
        let zone = findZone(distance);
        if (!zone) return; // außerhalb beider Bereiche -> nicht farmen

        // [Maltox] Nur bei "Vorlage B bei Verlusten": Verlust-Dörfer (gelb/rot)
        // bekommen B, sobald kein B mehr dorthin unterwegs ist. Laufende A-Angriffe
        // blockieren nicht, und Zeitabstände gelten hier nicht – B soll schnell los.
        let lossB =
          optionLossesB &&
          ['yellow', 'red', 'red_blue'].includes(farmIndex.color);
        if (lossB) {
          let running = data.commands[el.coord] || [];
          let runningUnits = data.commandUnits[el.coord] || [];
          let bMap = template.unitMap || {};
          let isB = (u) => {
            // Truppen unbekannt (nur Ziel/Ankunft gemeldet): könnte B sein -> kein weiteres B schicken
            if (!Object.keys(u || {}).some((k) => u[k] > 0)) return true;
            // Rammen/Katas unterwegs zählen als B, auch wenn die Vorlage seitdem geändert wurde
            if (['ram', 'catapult'].some((k) => bMap[k] > 0 && u[k] > 0)) return true;
            let keys = new Set([...Object.keys(bMap), ...Object.keys(u)]);
            if (!Object.keys(bMap).length) return false;
            for (let k of keys) if ((u[k] || 0) !== (bMap[k] || 0)) return false;
            return true;
          };
          let bRunning = data.commandUnitsParsed
            ? runningUnits.some(isB)
            : running.length > 0; // Truppen unbekannt -> sicherheitshalber alles blockiert
          if (bRunning || !unitsLeft) return;

          plan.counter++;
          if (!plan.farms.hasOwnProperty(prop)) plan.farms[prop] = [];
          plan.farms[prop].push({
            origin: {
              coord: prop,
              name: data.villages[prop].name,
              id: data.villages[prop].id,
            },
            target: { coord: el.coord, id: farmIndex.id },
            fields: distance,
            template: { name: template_name, id: template.id, units: Object.assign({}, template.unitMap || {}) },
            travel: Math.round(distance * template.speed * 60),
            gap: 0,
            lossB: true,
          });
          data.villages[prop].units = unitsLeft;
          if (mapLeft) data.villages[prop].unitMap = mapLeft;
          if (!data.commands.hasOwnProperty(el.coord)) data.commands[el.coord] = [];
          data.commands[el.coord].push(arrival);
          if (!data.commandUnits.hasOwnProperty(el.coord)) data.commandUnits[el.coord] = [];
          data.commandUnits[el.coord].push(Object.assign({}, bMap));
          return;
        }
        let zoneTime =
          farmIndex.max_loot && !isNaN(zone.timeFull) && zone.timeFull !== ''
            ? zone.timeFull
            : zone.time;
        let maxTimeDiff = Math.round(zoneTime * 60);
        let timeDiff = true;
        if (data.commands.hasOwnProperty(el.coord)) {
          if (
            !farmIndex.hasOwnProperty('color') &&
            data.commands[el.coord].length > 0
          )
            timeDiff = false;
          data.commands[el.coord].forEach((timestamp) => {
            if (Math.abs(timestamp - arrival) < maxTimeDiff)
              timeDiff = false;
          });
        } else {
          data.commands[el.coord] = [];
        }

        // [Malte] Auch den Abstand zum letzten bereits angekommenen Angriff
        // (letzter Bericht) einhalten, nicht nur zu laufenden Angriffen.
        if (
          farmIndex.last_report &&
          arrival - farmIndex.last_report < maxTimeDiff
        ) {
          timeDiff = false;
        }

        if (unitsLeft && timeDiff) {
          plan.counter++;
          if (!plan.farms.hasOwnProperty(prop)) plan.farms[prop] = [];

          plan.farms[prop].push({
            origin: {
              coord: prop,
              name: data.villages[prop].name,
              id: data.villages[prop].id,
            },
            target: { coord: el.coord, id: farmIndex.id },
            fields: distance,
            template: { name: template_name, id: template.id, units: Object.assign({}, template.unitMap || {}) },
            travel: Math.round(distance * template.speed * 60),
            gap: maxTimeDiff,
            lossB: false,
          });

          data.villages[prop].units = unitsLeft;
          if (mapLeft) data.villages[prop].unitMap = mapLeft;
          data.commands[el.coord].push(arrival);
        }
      });
    }

    return plan;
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
      // pc: Sentinels Skript liest die Farmzüge auf dieser Seite schon selbst mit (wie in Reaper)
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
  // Eintrag: [Ziel, Ankunft, Truppen, Herkunftsdorf-ID, Vorlage C] – gleiches Format wie Reaper
  const reportSent = function (coord, arrival, units, origin) {
    if (!units || typeof units !== 'object' || !Object.keys(units).length) units = null;
    rememberSent(coord, arrival, units);
    if (!sentUrl()) return;
    sentQueue.push(units ? [coord, arrival, units, parseInt(origin) || 0, 0] : [coord, arrival]);
    clearTimeout(sentTimer);
    sentTimer = setTimeout(flushSent, sentQueue.length >= 50 ? 0 : 3000);
  };
  window.addEventListener('pagehide', flushSent);

  const sendFarm = function ($this) {
    // [Maltox] Vor jedem einzelnen Abschicken prüfen
    if (window.FarmGod.botStop || window.FarmGod.botNow()) {
      window.FarmGod.botAlarm();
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
        let $pbS = $('#FarmGodProgessbar');
        $pbS.data('current', $pbS.data('current') + 1);
        UI.updateProgressBar($pbS, $pbS.data('current'), $pbS.data('max'));
        $this.closest('.farmRow').remove();
        UI.InfoMessage('Übersprungen: ' + coord + ' – käme zu dicht an einem anderen Angriff an', 1500);
        return;
      }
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
      let $pb = $('#FarmGodProgessbar');

      TribalWars.post(
        Accountmanager.send_units_link.replace(
          /village=(\d+)/,
          'village=' + $this.data('origin')
        ),
        null,
        {
          target: $this.data('target'),
          template_id: $this.data('template'),
          source: $this.data('origin'),
        },
        function (r) {
          sendErrors = 0;
          // [Maltox] Tatsächliche Ankunft merken
          if (coord) {
            if (!liveArrivals[coord]) liveArrivals[coord] = [];
            liveArrivals[coord].push(arriveNow);
            reportSent(coord, arriveNow, $this.data('units'), $this.data('origin'));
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
          sendErrors++;
          let msg = typeof r === 'string' ? r.trim() : '';
          if (!msg || sendErrors >= 3 || window.FarmGod.botNow()) {
            farmBusy = false;
            window.FarmGod.botStop = true;
            UI.ErrorMessage(
              'FarmGod hat angehalten: Der Server hat das Abschicken ' +
                (msg ? 'mehrmals abgelehnt' : 'unerwartet abgelehnt') +
                '. Bitte prüfen, ob ein Bot-Rätsel offen ist, und FarmGod danach neu starten.',
              8000
            );
            return;
          }
          UI.ErrorMessage(msg || t.messages.sendError);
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
})(window.FarmGod.Library, window.FarmGod.Translation);

(() => {
  window.FarmGod.Main.init();
})();