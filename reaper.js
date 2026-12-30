// Reaper by Maltox – eigenes Farm-Skript für Die Stämme (vormals Arbeitstitel FarmPilot)
// Planung vom Ziel aus (nächstes Dorf mit Truppen), Beute-Priorität, Abstände, B bei Verlusten.
// Hinweis für Entwickler: Teile des Ladens/Sendens stammen ursprünglich aus FarmGod (Warre).
// Jeder Farm wird einzeln per Klick/Taste abgeschickt – kein automatisches Senden.

ScriptAPI.register('Reaper', true, 'Warre', 'nl.tribalwars@coma.innogames.de');

window.Reaper = {};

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
window.Reaper.botCaptcha = function () {
  const lib = !!(window.hcaptcha || window.grecaptcha);
  if (lib && !window.Reaper.captchaAtStart) return true;
  return !!document.querySelector('iframe[src*="hcaptcha"], iframe[src*="recaptcha"]');
};
window.Reaper.botNow = function () {
  return !!document.querySelector(window.Reaper.botSel) || window.Reaper.botCaptcha();
};
window.Reaper.botIn = function ($html) {
  try {
    return !!($html && ($html.find(window.Reaper.botSel).length || $html.filter(window.Reaper.botSel).length));
  } catch (e) {
    return false;
  }
};
window.Reaper.botAlarm = function () {
  if (!window.Reaper.botStop) {
    UI.ErrorMessage('Das Spiel stellt gerade ein Bot-Rätsel. Bitte erst lösen und Reaper danach neu starten – es hat angehalten.', 8000);
  }
  window.Reaper.botStop = true;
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
      if (!url) { this.status = ''; return Promise.resolve(); }
      const timeout = new Promise((res) => setTimeout(() => res(null), 3000));
      const ask = fetch(url, { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
      return Promise.race([ask, timeout]).then((j) => {
        if (!j || !j.ok) {
          this.status = 'Einstellungen: lokal (Sentinel nicht erreichbar)';
          return;
        }
        if (j.settings && typeof j.settings === 'object') {
          let cur = {};
          try { cur = JSON.parse(localStorage.getItem('reaper_options')) || {}; } catch (e) {}
          // Ältere gespeicherte Form (ohne Bereichsliste): dann aus deren Feldern neu bilden
          if (!Array.isArray(j.settings.zones)) delete cur.zones;
          localStorage.setItem('reaper_options', JSON.stringify(Object.assign(cur, j.settings)));
          this.ok = true;
          const when = j.ts ? new Date(j.ts * 1000).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '';
          this.status = 'Einstellungen von Sentinel' + (j.by || when ? ' · zuletzt geändert' + (j.by ? ' von ' + $('<div>').text(j.by).html() : '') + (when ? ' am ' + when : '') : '');
        } else {
          this.ok = true;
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
    if (window.Reaper.botNow()) {
      window.Reaper.botAlarm();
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
                  return { min: keep(g('.zMin'), 0), max: g('.zMax'), time: keep(g('.zTime'), 0), timeFull: isNaN(full) ? null : full };
                })
                .get()
                .filter((z) => !isNaN(z.max) && z.max > z.min)
                .sort((a, b) => a.min - b.min);
              let optionLossesYellowB = $('.optionLossesYellowB').prop('checked') || false;
              let optionLossesRedB = $('.optionLossesRedB').prop('checked') || false;
              let optionLosses = $('.optionLosses').prop('checked') || false;
              let optionMaxloot = $('.optionMaxloot').prop('checked');
              let optionBigLoot = $('.optionBigLoot').prop('checked') || false;
              let optionUseC = $('.optionUseC').prop('checked') || false;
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
                { yellow: optionLosses || optionLossesYellowB, red: optionLossesRedB }
              ).then((data) => {
                Dialog.close();

                let plan = createPlanning(
                  zones,
                  { maxloot: optionMaxloot, yellowB: optionLossesYellowB, redB: optionLossesRedB, bigLoot: optionBigLoot, useC: optionUseC },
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
                if (/Bot-Schutz/.test(why)) why = 'Bot-Schutz erkannt (Rätsel). Falls keins offen ist: Seite neu laden und Reaper neu starten.';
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
    let isMobile = $('#mobileHeader').length > 0 || window.innerWidth <= 600;

    // [Maltox] Bereiche: nummerieren, hinzufügen, entfernen
    let renumber = () => {
      let $z = $root.find('.rp-zone');
      $z.each((i, el) => $(el).find('.rp-zn').text(i + 1));
      $z.find('.rp-x').prop('disabled', $z.length <= 1).css('visibility', $z.length <= 1 ? 'hidden' : '');
    };
    $root.on('click', '.rp-add', () => {
      let $last = $root.find('.rp-zone').last();
      let from = parseFloat(String($last.find('.zMax').val()).replace(',', '.'));
      let $row = $(window.Reaper._zoneRow({ min: isNaN(from) ? 0 : from, max: '', time: '', timeFull: '' }));
      $root.find('.rp-zones').append($row);
      renumber();
      update();
      $row.find('.zMax').trigger('focus');
    });
    $root.on('click', '.rp-x', function () {
      if ($root.find('.rp-zone').length > 1) $(this).closest('.rp-zone').remove();
      renumber();
      update();
    });
    // „Gelbe sonst normal farmen“ ist egal, wenn Gelb ohnehin mit B läuft
    let syncLoss = () => {
      let y = $root.find('.optionLossesYellowB').prop('checked');
      $root.find('.optionLosses').prop('disabled', y).closest('.fgx-check').css('opacity', y ? 0.5 : '');
    };
    $root.on('change', '.optionLossesYellowB', syncLoss);

    let update = () => {
      let zones = $root.find('.rp-zone').map((i, el) => {
        let v = (c) => String($(el).find(c).val() ?? '').trim();
        return v('.zMax') === '' ? null : `${v('.zMin') || 0}–${v('.zMax')}`;
      }).get();
      let on = (sel) => $root.find(sel + ' input:checked').length;
      let sums = {
        general: $root.find('.optionGroup option:selected').text(),
        zones: zones.length ? zones.join(' · ') + ' F' : 'keine',
        opts: on('.fgx-card:has([data-fgx="opts"])') + ' aktiv',
        loss: [
          $root.find('.optionLossesYellowB').prop('checked') ? 'Gelb B' : $root.find('.optionLosses').prop('checked') ? 'Gelb A' : '',
          $root.find('.optionLossesRedB').prop('checked') ? 'Rot B' : '',
        ].filter(Boolean).join(' · ') || 'auslassen',
      };
      $root.find('.fgx-head[data-fgx]').each((i, el) => {
        $(el).find('.fgx-sum').text(sums[$(el).data('fgx')] || '');
      });
    };
    renumber();
    syncLoss();
    $root.on('input change', 'input, select', update);
    update();

    if (!isMobile) return;
    $root.addClass('fgx-mobile');
    // Farmvorlagen bleiben offen (klein + nützlich), der Rest startet eingeklappt
    $root
      .find('.fgx-head[data-fgx]')
      .not('[data-fgx="tpl"]')
      .closest('.fgx-card')
      .addClass('fgx-closed');
    $root.on('click', '.fgx-head[data-fgx]', function () {
      $(this).closest('.fgx-card').toggleClass('fgx-closed');
    });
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
      .map((z) => ({ min: n(z.min) || 0, max: n(z.max), time: n(z.time) ?? 0, timeFull: n(z.timeFull) }))
      .filter((z) => z.max !== null && z.max > z.min)
      .sort((a, b) => a.min - b.min);
    if (o.optionLossesYellowB === undefined) o.optionLossesYellowB = !!o.optionLossesB;
    if (o.optionLossesRedB === undefined) o.optionLossesRedB = !!o.optionLossesB;
    ['optionMin1','optionDistance','optionTime','optionMin2','optionDistance2','optionTime2','optionTimeFull1','optionTimeFull2','optionLossesB']
      .forEach((k) => delete o[k]);
    return o;
  };

  const buildOptions = function () {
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
        let chk = (cls, on, label, hint = '', dot = '') => `
          <label class="fgx-check">
            <span class="rp-txt">${dot ? `<i class="rp-cdot rp-cdot-${dot}"></i>` : ''}<span><b>${label}</b>${hint ? `<small>${hint}</small>` : ''}</span></span>
            <input type="checkbox" class="rp-switch ${cls}" ${on ? 'checked' : ''}>
          </label>`;
        let num = (cls, val, ph = '') =>
          `<input type="text" inputmode="decimal" autocomplete="off" class="fgx-num ${cls}" value="${val ?? ''}" placeholder="${ph}">`;
        let zoneRow = (z) => `
          <div class="rp-zone">
            <span class="rp-zn"></span>
            <span class="rp-zf"><small>Felder</small><span class="fgx-range">${num('zMin', z.min ?? 0, '0')}<em>–</em>${num('zMax', z.max ?? '', 'bis')}</span></span>
            <span class="rp-zf"><small>Abstand</small><span class="fgx-range">${num('zTime', z.time ?? '', '0')}<em>min</em></span></span>
            <span class="rp-zf"><small>volle Beute</small><span class="fgx-range">${num('zFull', z.timeFull ?? '', '–')}<em>min</em></span></span>
            <button type="button" class="rp-x" title="Bereich entfernen">×</button>
          </div>`;
        window.Reaper._zoneRow = zoneRow;

        return `<style>
          /* Reaper – Sentinel-Optik (dunkel, Messing-Akzent) */
          #popup_box_Reaper{width:520px!important;max-width:96vw!important;box-sizing:border-box;
            background:#0E1621!important;border:1px solid #2C3F56!important;border-radius:14px!important;
            box-shadow:0 12px 40px rgba(0,0,0,.55)!important;}
          #popup_box_Reaper .popup_box_content{padding:14px!important;background:transparent!important;}
          #popup_box_Reaper .popup_box_close{filter:invert(1) brightness(1.6);}
          .fgx{--bg:#0E1621;--paper:#162231;--paper-2:#1B2A3C;--ink:#E8EDF3;--muted:#93A3B8;--line:#243447;--line-2:#2C3F56;
            --brass:#F2B13C;--brass-ink:#1A1205;--brass-soft:rgba(242,177,60,.14);--ok:#5BC98A;--bad:#FF6B5E;
            font:13px/1.4 Inter,system-ui,-apple-system,"Segoe UI",sans-serif;text-align:left;color:var(--ink);font-variant-numeric:tabular-nums;}
          .fgx *{box-sizing:border-box;}
          .fgx h3{margin:0 0 12px;font:700 20px "Space Grotesk",Inter,system-ui,sans-serif;letter-spacing:-.01em;color:#fff;display:flex;align-items:center;gap:8px;}
          .fgx h3 .rp-dot{width:10px;height:10px;border-radius:50%;background:var(--brass);box-shadow:0 0 0 4px var(--brass-soft);}
          .fgx-sub{display:none;}
          .fgx-card{background:var(--paper);border:1px solid var(--line);border-radius:12px;margin-bottom:10px;overflow:hidden;}
          .fgx-head{padding:9px 12px;font:600 14px "Space Grotesk",Inter,sans-serif;color:#B7C4D4;border-bottom:1px solid var(--line);display:flex;justify-content:space-between;align-items:center;gap:8px;}
          .fgx-head span{font:400 12px Inter,sans-serif;color:var(--muted);}
          .fgx-row{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:9px 12px;border-top:1px solid var(--line);flex-wrap:wrap;}
          .fgx-head + .fgx-row,.fgx-head + .fgx-check{border-top:0;}
          .fgx-hint{display:block;font-size:11px;color:var(--muted);}
          .fgx-sum{display:none;margin-left:auto;}
          .fgx-mobile .fgx-sum{display:inline;}
          .fgx-mobile .fgx-head{cursor:pointer;user-select:none;-webkit-tap-highlight-color:transparent;padding:12px;}
          .fgx-mobile .fgx-head::after{content:'▾';margin-left:6px;font-size:13px;color:var(--muted);}
          .fgx-mobile .fgx-closed .fgx-head{border-bottom:0;}
          .fgx-mobile .fgx-closed .fgx-head::after{content:'▸';}
          .fgx-mobile .fgx-closed > :not(.fgx-head){display:none!important;}
          .fgx-label{flex:1 1 140px;}
          .fgx-range{display:flex;align-items:center;gap:6px;}
          .fgx-range em{font-style:normal;color:var(--muted);}
          .fgx-num{width:60px;padding:7px 8px;font:500 14px Inter,sans-serif;text-align:center;border:1px solid var(--line-2);border-radius:8px;background:var(--paper-2);color:var(--ink);}
          .fgx-num:focus{outline:2px solid var(--brass);outline-offset:1px;}
          .fgx select{max-width:100%;padding:7px 8px;font:14px Inter,sans-serif;border-radius:8px;background:var(--paper-2);color:var(--ink);border:1px solid var(--line-2);}
          .fgx-check{display:flex;align-items:flex-start;gap:10px;padding:10px 12px;border-top:1px solid var(--line);cursor:pointer;}
          .fgx-check input:not(.rp-switch){width:18px;height:18px;margin:1px 0 0;flex:0 0 auto;accent-color:var(--brass);}
          .fgx-check b{font-weight:500;display:block;color:var(--ink);}
          .fgx-check small{display:block;color:var(--muted);font-size:11px;margin-top:2px;}
          .fgx-tpls{padding:8px 12px;display:flex;flex-direction:column;gap:6px;}
          .fgx-tpl{display:flex;align-items:center;flex-wrap:wrap;gap:4px 10px;font-size:12px;}
          .fgx-badge{display:inline-block;width:22px;height:22px;line-height:22px;text-align:center;border-radius:6px;background:var(--brass);color:var(--brass-ink);font:700 12px "Space Grotesk",sans-serif;}
          .fgx-unit{display:inline-flex;align-items:center;gap:3px;color:var(--ink);}
          .fgx-unit img{width:16px;height:16px;}
          .fgx-empty{color:var(--muted);font-style:italic;}
          .fgx .optionButton{display:block;width:100%;min-height:44px;padding:10px 14px;margin-top:6px;border:0!important;border-radius:10px!important;
            background:var(--brass)!important;color:var(--brass-ink)!important;font:600 15px Inter,sans-serif!important;text-shadow:none!important;box-shadow:none!important;cursor:pointer;}
          .fgx .info_box{background:#2A1716!important;border:1px solid #5C2A26!important;color:#E6B3AE!important;border-radius:12px;}
          .fgx h3 .rp-by{font:400 13px Inter,sans-serif;color:var(--muted);}
          .rp-sync{display:inline-flex;align-items:center;gap:6px;margin:-4px 0 12px;padding:4px 10px;border-radius:999px;
            background:var(--paper);border:1px solid var(--line);font-size:12px;color:var(--muted);}
          .rp-sync i{width:7px;height:7px;border-radius:50%;background:var(--muted);}
          .rp-sync.on i{background:var(--ok);box-shadow:0 0 0 3px rgba(91,201,138,.18);}
          .fgx-check{justify-content:space-between;align-items:center;}
          .rp-txt{display:flex;align-items:flex-start;gap:10px;}
          .rp-cdot{flex:0 0 auto;width:10px;height:10px;border-radius:50%;margin-top:4px;}
          .rp-cdot-yellow{background:#F0A63A;} .rp-cdot-red{background:var(--bad);}
          .fgx-check input.rp-switch{appearance:none;-webkit-appearance:none;width:38px!important;height:22px!important;margin:0;flex:0 0 auto;
            border-radius:999px;background:var(--line-2);position:relative;cursor:pointer;transition:background .15s;}
          .fgx-check input.rp-switch::after{content:'';position:absolute;top:3px;left:3px;width:16px;height:16px;border-radius:50%;
            background:#C9D3DF;transition:transform .15s;}
          .fgx-check input.rp-switch:checked{background:var(--brass);}
          .fgx-check input.rp-switch:checked::after{transform:translateX(16px);background:var(--brass-ink);}
          .fgx-check input.rp-switch:disabled{opacity:.35;cursor:default;}
          .rp-sec{padding:8px 12px 2px;font-size:11px;letter-spacing:.06em;text-transform:uppercase;color:var(--muted);border-top:1px solid var(--line);}
          .fgx-head + .rp-sec{border-top:0;}
          .rp-zones{padding:4px 0;}
          .rp-zone{display:grid;grid-template-columns:24px 1.3fr 1fr 1fr 28px;align-items:end;gap:8px;padding:8px 12px;border-top:1px solid var(--line);}
          .rp-zone:first-child{border-top:0;}
          .rp-zn{align-self:center;width:22px;height:22px;line-height:22px;text-align:center;border-radius:6px;background:var(--paper-2);
            border:1px solid var(--line-2);font:600 12px "Space Grotesk",sans-serif;color:var(--brass);}
          .rp-zf small{display:block;font-size:11px;color:var(--muted);margin-bottom:3px;}
          .rp-zf .fgx-num{width:52px;}
          .rp-x{align-self:center;width:28px;height:28px;border-radius:8px;border:1px solid var(--line-2);background:transparent;color:var(--muted);
            font:16px/1 Inter,sans-serif;cursor:pointer;padding:0;}
          .rp-x:hover{color:var(--bad);border-color:var(--bad);}
          .rp-add{display:block;width:calc(100% - 24px);margin:4px 12px 12px;padding:8px;border-radius:10px;border:1px dashed var(--line-2);
            background:transparent;color:var(--brass);font:500 13px Inter,sans-serif;cursor:pointer;}
          .rp-add:hover{border-color:var(--brass);background:var(--brass-soft);}
          .rp-zhint{padding:0 12px 10px;font-size:11px;color:var(--muted);}
          @media (max-width:480px){
            .rp-zone{grid-template-columns:24px 1fr 1fr 28px;}
            .rp-zone .rp-zf:nth-child(2){grid-column:2 / 4;grid-row:1;}
            .rp-zone .rp-zf:nth-child(3){grid-column:2;grid-row:2;}
            .rp-zone .rp-zf:nth-child(4){grid-column:3;grid-row:2;}
            .rp-zone .rp-x{grid-column:4;grid-row:1;}
            .rp-zf .fgx-num{width:60px;}
            .fgx{font-size:14px;}
            .fgx-num{width:66px;font-size:16px;}
            .fgx-check input:not(.rp-switch){width:22px;height:22px;}
          }
        </style>
        <div class="fgx">
          <h3><span class="rp-dot"></span>Reaper <span class="rp-by">by Maltox</span></h3>
          ${settingsSync.status ? `<div class="rp-sync ${settingsSync.ok ? 'on' : ''}"><i></i>${settingsSync.status}</div>` : ''}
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
            <div class="fgx-card">
              <div class="fgx-head" data-fgx="zones">Bereiche<span class="fgx-sum"></span></div>
              <div class="rp-zones">${options.zones.map(zoneRow).join('')}</div>
              <button type="button" class="rp-add">+ Bereich hinzufügen</button>
              <div class="rp-zhint">Abstand = Minuten zwischen zwei Angriffen auf dasselbe Dorf. „volle Beute“ leer = wie Abstand.</div>
            </div>
            <div class="fgx-card">
              <div class="fgx-head" data-fgx="opts">Vorlagen<span class="fgx-sum"></span></div>
              ${chk('optionUseC', options.optionUseC, 'Vorlage C nutzen', 'Wo ein Späherbericht da ist: genau die Truppen für die gespähte Beute')}
              ${chk('optionMaxloot', options.optionMaxloot, 'Vorlage B bei voller Beute', 'Letzter Angriff hat alles mitgenommen')}
              ${chk('optionBigLoot', options.optionBigLoot, 'Vorlage B bei viel Beute', 'Laut Späherbericht mehr als das 1,5-Fache der Tragkraft von A')}
              ${game_data.market == 'nl'
                ? chk('optionNewbarbs', options.optionNewbarbs, t.options.newbarbs)
                : ''}
            </div>
            <div class="fgx-card">
              <div class="fgx-head" data-fgx="loss">Verluste<span class="fgx-sum"></span></div>
              ${chk('optionLossesYellowB', options.optionLossesYellowB, 'Gelber Bericht → Vorlage B', 'Teilverluste: mit B statt A/C angreifen', 'yellow')}
              ${chk('optionLosses', options.optionLosses, 'Gelbe sonst normal farmen', 'Ohne B: gelbe Dörfer nicht aussortieren, sondern mit A/C', 'yellow')}
              ${chk('optionLossesRedB', options.optionLossesRedB, 'Roter Bericht → Vorlage B', 'Alles verloren: mit B angreifen. Aus = rote Dörfer auslassen', 'red')}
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
    const st = plan.stats || {};
    const fmt = (n) => Math.round(n).toLocaleString('de-DE');
    const w = st.why || {};
    const css = `<style>
      .reaperContent{--paper:#162231;--paper-2:#1B2A3C;--ink:#E8EDF3;--muted:#93A3B8;--line:#243447;--line-2:#2C3F56;--brass:#F2B13C;--brass-ink:#1A1205;
        background:#0E1621;color:var(--ink);border:1px solid var(--line-2);border-radius:14px;padding:12px;margin:0 0 12px;
        font:13px/1.4 Inter,system-ui,-apple-system,"Segoe UI",sans-serif;font-variant-numeric:tabular-nums;}
      .reaperContent h4{margin:0 0 10px;font:700 18px "Space Grotesk",Inter,sans-serif;color:#fff;display:flex;align-items:center;gap:8px;background:none;border:0;padding:0;}
      .reaperContent h4 i{width:9px;height:9px;border-radius:50%;background:var(--brass);box-shadow:0 0 0 4px rgba(242,177,60,.14);}
      .rp-tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(72px,1fr));gap:8px;margin-bottom:10px;}
      .rp-tile{background:var(--paper);border:1px solid var(--line);border-radius:12px;padding:9px 11px;line-height:1.25;}
      .rp-tile .k{font-size:12px;color:#B7C4D4;}
      .rp-tile b{display:block;font:600 18px "Space Grotesk",sans-serif;margin-top:2px;color:#fff;}
      .rp-skip{font-size:12px;color:var(--muted);margin:0 2px 10px;}
      .reaperContent .progress-bar{background:var(--paper-2)!important;border:1px solid var(--line-2)!important;border-radius:999px!important;overflow:hidden;margin:0 0 10px!important;width:100%!important;}
      .reaperContent .progress-bar > div{background:var(--brass)!important;}
      .reaperContent .progress-bar .label{color:#fff!important;font-weight:600;}
      .rp-list{background:var(--paper);border:1px solid var(--line);border-radius:12px;overflow:hidden;}
      .rp-list table{width:100%;border-collapse:collapse;background:none;}
      .rp-list th{font:600 12px Inter,sans-serif;color:var(--muted);text-align:left;padding:8px 10px;border-bottom:1px solid var(--line);background:none;}
      .rp-list td{padding:8px 10px;border-bottom:1px solid var(--line);background:none!important;color:var(--ink);vertical-align:middle;}
      .rp-list tr:last-child td{border-bottom:0;}
      .rp-list a{color:var(--brass);text-decoration:none;}
      .rp-list small{color:var(--muted);}
      .rp-list td.f{text-align:center;width:48px;}
      .rp-list td.d{color:var(--muted);white-space:nowrap;}
    </style>`;
    let html = `<div class="reaperContent">${css}<h4><i></i>Reaper <span style="font:400 12px Inter,sans-serif;color:#93A3B8;">by Maltox</span></h4>
      <div class="rp-tiles">
        <div class="rp-tile"><div class="k">Farms</div><b>${plan.counter}</b></div>
        <div class="rp-tile"><div class="k">Dörfer</div><b>${st.targets || 0}</b></div>
        <div class="rp-tile"><div class="k">davon B / C</div><b>${st.bCount || 0} / ${st.cCount || 0}</b></div>
        <div class="rp-tile"><div class="k">Tragkraft</div><b>${fmt(st.carrySum || 0)}</b></div>
      </div>
      <div class="rp-skip">Nicht eingeplant: ${w.spacing || 0}× Abstand · ${w.troops || 0}× keine Truppen · ${w.range || 0}× außer Reichweite${w.bRunning ? ` · ${w.bRunning}× B unterwegs` : ''}</div>
      <div id="ReaperProgressbar" class="progress-bar live-progress-bar progress-bar-alive"><div style="background: rgb(242, 177, 60);"></div><span class="label" style="margin-top:0px;"></span></div>
      <div class="rp-list"><table>
        <tr><th>${t.table.origin}</th><th>${t.table.target}</th><th>Felder</th><th style="text-align:center;">${t.table.farm}</th></tr>`;

    if (plan.list && plan.list.length) {
      plan.list.forEach((val) => {
        html += `<tr class="farmRow">
            <td><a href="${game_data.link_base_pure}info_village&id=${val.origin.id}">${val.origin.name}</a> <small>${val.origin.coord}</small></td>
            <td><a href="${game_data.link_base_pure}info_village&id=${val.target.id}">${val.target.coord}</a>${val.why ? ` <small>· ${val.why}</small>` : ''}</td>
            <td class="d">${val.fields.toFixed(1)}</td>
            <td class="f"><a href="#" data-origin="${val.origin.id}" data-target="${val.target.id}" data-template="${val.template.id}" data-coord="${val.target.coord}" data-travel="${val.travel || 0}" data-gap="${val.gap || 0}" data-lossb="${val.lossB ? 1 : 0}" data-report="${val.template.report || ''}" class="reaper_icon farm_icon farm_icon_${val.template.name}" style="margin:auto;"></a></td>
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
            own.forEach(([coord, t]) => {
              if (t <= lastArr) return;
              if (!data.commands.hasOwnProperty(coord)) data.commands[coord] = [];
              data.commands[coord].push(t);
              if (data.commandUnitsParsed) {
                if (!data.commandUnits.hasOwnProperty(coord)) data.commandUnits[coord] = [];
                data.commandUnits[coord].push({});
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
  const createPlanning = function (zones, opts, data) {
    const LOSS = ['yellow', 'red', 'red_blue'];
    const now = Math.round(lib.getCurrentServerTime() / 1000);
    const carry = lib.getUnitCarry() || {};
    const cap = (tpl) =>
      tpl && tpl.unitMap
        ? Object.keys(tpl.unitMap).reduce((n, u) => n + (carry[u] || 0) * tpl.unitMap[u], 0)
        : 0;
    const tA = data.farms.templates.a;
    const tB = data.farms.templates.b;
    const capA = cap(tA);
    const capB = cap(tB);
    const findZone = (d) => zones.find((z) => d >= z.min && d < z.max);
    const timeOf = (zone, f) =>
      f.max_loot && zone.timeFull !== '' && zone.timeFull != null && !isNaN(zone.timeFull)
        ? zone.timeFull
        : zone.time;

    // Farms mit Vorlage und Beute-Wert
    const farms = Object.keys(data.farms.farms)
      .map((coord) => {
        const f = data.farms.farms[coord];
        const lossB =
          (!!opts.yellowB && f.color == 'yellow') ||
          (!!opts.redB && (f.color == 'red' || f.color == 'red_blue'));
        const hours = f.last_report ? Math.max(0, (now - f.last_report) / 3600) : 24;
        const res = f.res != null ? f.res : null;
        // Wert: gespähte Rohstoffe + Zeit seit dem letzten Bericht (volle Beute zählt doppelt)
        const score = (res !== null ? res / 1000 : 0) + hours * (f.max_loot ? 2 : 1);
        let tpl = 'a';
        let why = '';
        if (lossB) { tpl = 'b'; why = 'Verluste'; }
        else if (opts.maxloot && f.max_loot) { tpl = 'b'; why = 'volle Beute'; }
        else if (opts.bigLoot && res !== null && tB && capB > capA && res > capA * 1.5) { tpl = 'b'; why = 'viel Beute'; }
        // Vorlage C (laut Späherbericht) hat Vorrang vor A/B – außer bei Verlusten
        let fallback = null;
        if (opts.useC && !lossB && f.c) { fallback = { tpl, why }; tpl = 'c'; why = 'Späherbericht'; }
        return { coord, f, lossB, score, tpl, why, fallback };
      })
      .sort((x, y) => (y.lossB - x.lossB) || (y.score - x.score));

    const vill = Object.keys(data.villages).map((c) => ({ coord: c, v: data.villages[c] }));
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
    const why = { range: 0, troops: 0, spacing: 0, bRunning: 0 };

    const speeds = lib.getUnitSpeeds() || {};
    const cTemplate = (f) => ({
      id: null,
      report: f.c.report,
      unitMap: f.c.units,
      units: null,
      speed: Math.max(...Object.keys(f.c.units).map((u) => speeds[u] || 0)),
    });
    const tryPlan = (fm) => {
      const tpl = fm.tpl === 'c' ? cTemplate(fm.f) : data.farms.templates[fm.tpl];
      if (!tpl) return 'troops';
      const cands = vill
        .map((o) => ({ o, d: lib.getDistance(o.coord, fm.coord) }))
        .filter((x) => findZone(x.d))
        .sort((a, b) => a.d - b.d);
      if (!cands.length) return 'range';
      if (!data.commands[fm.coord]) data.commands[fm.coord] = [];
      if (fm.lossB && bRunning(fm.coord, tpl.unitMap || {})) return 'bRunning';
      let sawTroops = false;
      for (const { o, d } of cands) {
        if (!enough(o.v, tpl)) continue;
        sawTroops = true;
        const zone = findZone(d);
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
          template: { name: fm.tpl, id: tpl.id, report: tpl.report || null },
          travel,
          gap,
          lossB: fm.lossB,
          why: fm.why,
          carry: cap(tpl),
        });
        return true;
      }
      return sawTroops ? 'spacing' : 'troops';
    };

    // Runden: jede Farm höchstens einen Angriff pro Runde
    let active = farms;
    for (let round = 0; round < 6 && active.length; round++) {
      const next = [];
      active.forEach((fm) => {
        let r = tryPlan(fm);
        // C ging nicht (Truppen fehlen) -> mit der Vorlage, die es ohne C geworden wäre
        if (r === 'troops' && fm.tpl === 'c' && fm.fallback) {
          fm.tpl = fm.fallback.tpl;
          fm.why = fm.fallback.why;
          fm.fallback = null;
          r = tryPlan(fm);
        }
        // B war nur wegen (viel/voller) Beute gedacht und kein Dorf kann B stellen -> dann eben A
        if (r === 'troops' && fm.tpl === 'b' && !fm.lossB && data.farms.templates.a) {
          fm.tpl = 'a';
          fm.why = '';
          r = tryPlan(fm);
        }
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
  function rememberSent(coord, arrival) {
    try {
      const list = ownSent();
      list.push([coord, arrival]);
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
    const batch = sentQueue.splice(0, 1000);     // keepalive erlaubt nur kleine Pakete
    if (sentQueue.length) sentTimer = setTimeout(flushSent, 1000);
    // text/plain: ohne Vorab-Anfrage (CORS), keepalive: kommt auch an, wenn die Seite gerade wechselt
    fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain' },
      body: JSON.stringify({ world: game_data.world, a: batch }),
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
  const reportSent = function (coord, arrival) {
    rememberSent(coord, arrival);
    if (!sentUrl()) return;
    sentQueue.push([coord, arrival]);
    clearTimeout(sentTimer);
    sentTimer = setTimeout(flushSent, sentQueue.length >= 50 ? 0 : 3000);
  };
  window.addEventListener('pagehide', flushSent);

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
          // [Maltox] Tatsächliche Ankunft merken
          if (coord) {
            if (!liveArrivals[coord]) liveArrivals[coord] = [];
            liveArrivals[coord].push(arriveNow);
            reportSent(coord, arriveNow);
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