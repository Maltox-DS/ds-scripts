javascript:(function(){
    var running = true;
    var timer = null;
    var startModal = null;
    var observer = null;
    var emptyChecks = 0;

    var BOT_SELECTOR = "#botprotection_quest, .bot-protection-row";
    // Nur echte HTML-Elemente erkennen, keine bloßen Erwähnungen im JavaScript
    var BOT_HTML = /id\s*=\s*["']botprotection_quest["']|class\s*=\s*["'][^"']*\bbot-protection-row\b/;

    var COLORS = {
        running: "#c0392b",  // rot
        stopped: "#27ae60",  // grün
        error:   "#e67e22"   // orange
    };

    // Zufällige Wartezeit: 250–333 ms  →  ca. 3–4 Enter pro Sekunde
    function randomDelay(){
        return Math.floor(250 + Math.random() * 84);
    }

    // Anzahl verbleibender Farm-Einträge in der FarmGod-Tabelle
    function remainingRows(){
        return $(".farmGodContent tr.farmRow").length;
    }

    // Bot-Schutz sichtbar auf der aktuellen Seite?
    function botProtectionActive(){
        var els = document.querySelectorAll(BOT_SELECTOR);
        for(var i = 0; i < els.length; i++){
            if(els[i].getClientRects().length > 0) return true;
        }
        return false;
    }

    // Bot-Schutz als echtes Element in einer Antwort des Spiels?
    function botProtectionInText(text){
        return typeof text === "string" && BOT_HTML.test(text);
    }

    function botStop(source){
        if(!running) return;
        stop();
        showModal('Bot-Schutz erkannt!<br>Auto-Enter sofort beendet.' +
                  '<div style="margin-top:8px;font-size:0.8em;opacity:0.85;">Ausgelöst durch: ' + source + '</div>', 'error');
    }

    function manualStop(){
        if(!running) return;
        stop();
        showModal('Auto-Enter gestoppt.', 'stopped');
    }

    function pressEnter(){
        if(!running) return;

        if(botProtectionActive()){
            botStop('Prüfung vor Enter');
            return;
        }

        // Erst stoppen, wenn die Tabelle 3x hintereinander leer ist
        if(remainingRows() === 0){
            emptyChecks++;
            if(emptyChecks >= 3){
                stop();
                showModal('Keine Farm-Einträge mehr.<br>Auto-Enter automatisch beendet.', 'stopped');
                return;
            }
            timer = setTimeout(pressEnter, randomDelay());
            return;
        }
        emptyChecks = 0;

        var e = $.Event("keydown");
        e.which = 13;
        e.keyCode = 13;
        $(document).trigger(e);
        timer = setTimeout(pressEnter, randomDelay());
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
        if(startModal){
            startModal.remove();
            startModal = null;
        }
    }

    // buttonText / onButton optional – Standard ist "OK" und Box schließen
    function showModal(text, type, buttonText, onButton){
        var bg = COLORS[type] || COLORS.stopped;
        var m = document.createElement("div");
        m.style = "position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);background:" + bg + ";color:white;padding:20px;border-radius:8px;box-shadow:0 0 10px rgba(0,0,0,0.5);z-index:9999;font-family:sans-serif;max-width:300px;text-align:center;";
        m.innerHTML =
            '<div style="margin-bottom:10px;font-weight:bold;">' + location.hostname + '</div>' +
            '<div>' + text + '</div>' +
            '<div style="margin-top:10px;font-size:0.9em;opacity:0.85;">Yuumi by Maltox</div>' +
            '<button style="margin-top:15px;padding:8px 16px;border:none;background:white;color:' + bg + ';font-weight:bold;border-radius:5px;cursor:pointer;">' + (buttonText || 'OK') + '</button>';
        document.body.appendChild(m);
        m.querySelector("button").onclick = onButton || function(){ m.remove(); };
        return m;
    }

    // 1) Beim Start
    if(botProtectionActive()){
        showModal('Bot-Schutz aktiv!<br>Skript wird nicht gestartet.', 'error');
        return;
    }

    if(remainingRows() === 0){
        showModal('FarmGod-Tabelle nicht gefunden oder leer.<br>Bitte zuerst FarmGod starten.', 'error');
        return;
    }

    // 2) Jede Antwort des Spiels prüfen (FarmGod-Anfragen)
    $(document).on("ajaxComplete.autoEnterBot", function(event, xhr, settings){
        if(xhr && botProtectionInText(xhr.responseText)){
            var url = (settings && settings.url) ? settings.url.split("?")[1] || settings.url : "unbekannt";
            botStop('Spiel-Antwort (' + url.substring(0, 60) + ')');
        }
    });

    // 3) Sofort reagieren, sobald der Bot-Schutz sichtbar in die Seite kommt
    observer = new MutationObserver(function(){
        if(botProtectionActive()) botStop('Seite (neues Element)');
    });
    observer.observe(document.body, { childList: true, subtree: true });

    startModal = showModal('aktiviert!<br>ESC oder Stopp-Knopf zum Beenden.', 'running', 'Stopp', manualStop);

    $(document).on("keydown.autoEnterStop", function(e){
        if(e.keyCode === 27){
            manualStop();
        }
    });

    window.addEventListener('beforeunload', stop);

    // 4) Vor jedem Enter
    pressEnter();
})();
