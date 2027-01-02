
javascript:(function(){
    var running = true;
    var timer = null;
    var startModal = null;
    var observer = null;
    var emptyChecks = 0;
    var xhrOriginal = null;
    var startRows = 0;

    var BOT_SELECTOR = "#botprotection_quest, .bot-protection-row";

    var COLORS = {
        running: "#c0392b",
        stopped: "#27ae60",
        error: "#e67e22"
    };

    function randomDelay(){
        return Math.floor(210 + Math.random() * 16);
    }

    function remainingRows(){
        return $(".farmGodContent tr.farmRow").length;
    }

    function botschutz(doc){
    if(!doc || !doc.querySelector) return false;

    return !!doc.querySelector(
        '#botprotection_quest, .bot-protection-row'
    ) || (
        doc === document &&
        !!(window.hcaptcha || window.grecaptcha)
    );
}

    function botProtectionActive(){
        return botschutz(document);
    }

    function botStop(source){
        if(!running) return;
        stop();
        showModal(
            'Bot-Schutz erkannt!<br>Auto-Enter sofort beendet.' +
            '<div style="margin-top:8px;font-size:0.8em;opacity:0.85;">Ausgelöst durch: ' +
            source + '</div>',
            'error'
        );
    }

    function safeStop(source){
        if(!running) return;
        stop();
        showModal(
            'Prüfung nicht möglich!<br>Auto-Enter wurde vorsichtshalber beendet.' +
            '<div style="margin-top:8px;font-size:0.8em;opacity:0.85;">' +
            source + '</div>',
            'error'
        );
    }

    function manualStop(){
        if(!running) return;
        stop();
        showModal('Auto-Enter gestoppt.', 'stopped');
        // Wurde schon mindestens ein Farmzug geschickt, Sentinel ebenfalls Bescheid geben
        if(remainingRows() < startRows){
            setTimeout(sentinelNachFarmen, 300);
        }
    }

    function checkResponse(xhr){
        if(!running || !xhr) return;

        try {
            var doc = xhr.responseXML;

            if(!doc && xhr.responseText){
                doc = new DOMParser().parseFromString(
                    xhr.responseText,
                    "text/html"
                );
            }

            if(botschutz(doc)){
                botStop('Serverantwort');
            }
        } catch(e) {
            safeStop('Serverantwort konnte nicht geprüft werden');
        }
    }

    function pressEnter(){
        if(!running) return;

        if(botProtectionActive()){
            botStop('Prüfung vor Enter');
            return;
        }

        if(remainingRows() === 0){
            emptyChecks++;

            if(emptyChecks >= 2){
                stop();
                showModal(
                    'Keine Farm-Einträge mehr.<br>Auto-Enter automatisch beendet.',
                    'stopped'
                );
                setTimeout(sentinelNachFarmen, 300);
                return;
            }

            // kurz gegenprüfen, ob wirklich nichts mehr kommt – dann sofort Schluss
            timer = setTimeout(pressEnter, 150);
            return;
        }

        emptyChecks = 0;

        var e = $.Event("keydown");
        e.which = 13;
        e.keyCode = 13;
        $(document).trigger(e);

        timer = setTimeout(pressEnter, randomDelay());
    }

    /* Sentinel (falls vorhanden) nach dem Farmen Bescheid geben.
       Ohne Sentinel passiert hier nichts. Am PC (Tampermonkey) nur ein Ereignis; in der App wird Sentinels
       Schnellleisten-Skript geladen, dessen Adresse Sentinel selbst im Browser hinterlegt hat. */
    function sentinelNachFarmen(){
        try {
            if(botProtectionActive()) return;
            if(window.__sentinelPc){ document.dispatchEvent(new CustomEvent('sentinel:aktualisieren')); return; }
            var url = localStorage.getItem('dsn_qb_url');
            if(url && /^https:\/\//.test(url)){ window.__sentinelAuto = true; $.getScript(url); }
        } catch(e) { /* Sentinel ist optional */ }
    }

    function stop(){
        running = false;
        clearTimeout(timer);

        $(document).off("keydown.autoEnterStop");
        $(document).off("ajaxComplete.autoEnterBot");

        if(observer){
            observer.disconnect();
            observer = null;
        }

        if(xhrOriginal){
            XMLHttpRequest.prototype.send = xhrOriginal;
            xhrOriginal = null;
        }

        if(startModal){
            startModal.remove();
            startModal = null;
        }
    }

    function showModal(text, type, buttonText, onButton){
        var bg = COLORS[type] || COLORS.stopped;
        var m = document.createElement("div");

        m.style =
            "position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);" +
            "background:" + bg + ";color:white;padding:20px;border-radius:8px;" +
            "box-shadow:0 0 10px rgba(0,0,0,0.5);z-index:999999;" +
            "font-family:sans-serif;max-width:300px;text-align:center;";

        m.innerHTML =
            '<div style="margin-bottom:10px;font-weight:bold;">' +
            location.hostname + '</div>' +
            '<div>' + text + '</div>' +
            '<div style="margin-top:10px;font-size:0.9em;opacity:0.85;">Yuumi by Maltox</div>' +
            '<button style="margin-top:15px;padding:8px 16px;border:none;' +
            'background:white;color:' + bg + ';font-weight:bold;border-radius:5px;">' +
            (buttonText || 'OK') + '</button>';

        document.body.appendChild(m);
        m.querySelector("button").onclick =
            onButton || function(){ m.remove(); };

        // Grüne Hinweise (fertig / gestoppt) verschwinden nach kurzer Zeit von selbst
        if(type === 'stopped' && !onButton){
            setTimeout(function(){ if(m.parentNode) m.remove(); }, 500);
        }

        return m;
    }

    // 1. Startprüfung
    if(botProtectionActive()){
        showModal('Bot-Schutz aktiv!<br>Skript wird nicht gestartet.', 'error');
        return;
    }

    if(remainingRows() === 0){
        showModal(
            'FarmGod-Tabelle nicht gefunden oder leer.<br>Bitte zuerst FarmGod starten.',
            'error'
        );
        return;
    }

    startRows = remainingRows();

    // 2. jQuery-AJAX-Antworten prüfen
    $(document).on("ajaxComplete.autoEnterBot", function(event, xhr){
        checkResponse(xhr);
    });

    // 3. Direkte XMLHttpRequest-Antworten beobachten
    xhrOriginal = XMLHttpRequest.prototype.send;

    XMLHttpRequest.prototype.send = function(){
        if(running){
            this.addEventListener("load", function(){
                checkResponse(this);
            });
        }

        return xhrOriginal.apply(this, arguments);
    };

    // 4. DOM-Änderungen überwachen
    observer = new MutationObserver(function(){
        if(botProtectionActive()){
            botStop('Seite / DOM-Änderung');
        }
    });

    observer.observe(document.documentElement, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ["id", "class", "style", "hidden"]
    });

    // 5. Manuelles Stoppen
    startModal = showModal(
        'aktiviert!<br>ESC oder Stopp-Knopf zum Beenden.',
        'running',
        'Stopp',
        manualStop
    );

    $(document).on("keydown.autoEnterStop", function(e){
        if(e.keyCode === 27){
            manualStop();
        }
    });

    window.addEventListener('beforeunload', stop);

    // 6. Enter-Schleife
    pressEnter();

})();
