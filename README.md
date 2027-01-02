# ds-scripts

## Merchant by Maltox

Gleicht Rohstoffe zwischen den eigenen Dörfern aus. Komplett selbst gebaut, **ohne Einstellungen**: antippen, Plan ansehen, abschicken.

- **Zielstand je Rohstoff:** Merchant sucht den Wert, bei dem Überschuss und Bedarf genau aufgehen. Kein Dorf wird über 90 % seines
  Speichers geplant; was in kleine Speicher nicht passt, verteilt sich auf die anderen Dörfer.
- **Auf einen Blick:** je Rohstoff Gesamtmenge (vor Ort + unterwegs), Durchschnitt je Dorf jetzt und Zielstand.
- **Unterwegs zählt mit:** Eingehende Transporte zählen bei Gesamtmenge, Zielstand und Dorf voll mit; verschickt wird nur, was wirklich im Dorf liegt.
- **Wenige Klicks:** Das Dorf mit dem größten Mangel ist zuerst dran, bevorzugt mit großen Ladungen aus der Nähe und vollen Händlern.
  Holz, Lehm und Eisen gehen zusammen in einem Transport, Kleinstmengen fallen weg.
- **Abschicken:** ein Klick (oder **Enter**) = ein Transport. Zeile antippen = auslassen. Fehlgeschlagene Transporte werden markiert.
- **Dörfer danach:** zeigt je Dorf, wie es nach dem Ausgleich dasteht.
- Es gilt die im Spiel gerade gewählte Dorfgruppe. Nichts läuft automatisch; beim Öffnen werden genau zwei Übersichten gelesen.

**Schnellleiste (PC und Handy):**

```
javascript:$.getScript('https://maltox-ds.github.io/ds-scripts/merchant.js');void 0;
```

**Voraussetzung:** Premium-Account (Produktions- und Transportübersicht).

## Raider by Maltox

Neues Massen-Raubzug-Skript, komplett selbst gebaut und an **Sentinel** gebunden: Profile, Rückkehrzeiten, Einheiten
und Ausnahmen für einzelne Dörfer stellt man in Sentinel ein (Seite `/raider`) – sie gelten sofort für alle Mitspieler,
offene Raider-Fenster übernehmen Änderungen live.

- **Zwei Knöpfe:** „… berechnen“ nimmt nur das gewählte Profil mit seiner ganzen Dorfgruppe. „Alle Profile berechnen“ ordnet jedes Dorf
  einem Profil zu (oben = Vorrang) und zeigt eine gemeinsame Vorschau. Abschicken: ein Klick (oder **Enter**) je Paket mit höchstens 50 Dörfern.
- **Rückkehr:** Laufzeit, Täglich um oder Mehrere Zeiten (eigene Zeiten je Profil oder der Wochenplan aus Sentinel).
- **Ziel je Profil:** „Meiste Beute“ füllt die oberen Stufen bis zur Rückkehrzeit (Standard), „Beute pro Stunde“ hält die Trupps kürzer.
  Jeder Trupp hat mindestens 10 Einheiten und ist nie später als die Rückkehrzeit zurück.
- **Nachtmodus:** ein Tipp rechnet alle Profile mit der meisten Beute bis zur eingestellten Uhrzeit am Morgen.
- **Dorf auf einmal frei:** Läuft in einem Dorf schon eine Stufe, kommen neue Trupps spätestens mit ihr zurück (nicht im Nachtmodus).
- **Mit Sentinel-Wissen:** LKav in Farm-Dörfern bleiben
  für FarmGod/Reaper zu Hause, Dörfer mit gleich anstehenden Befehlen aus Angriffsplänen bleiben zu Hause.
- **Rückmeldung:** Fehlgeschlagene Dörfer werden markiert („nochmal“). Abgeschickte Rückkehrzeiten gehen an Sentinel
  (Erinnerung „Raubzug zurück“, Leerlauf-Warnung, Übersichtstafel) und in die Raubzug-Leiste.
- Nichts läuft automatisch; Anfragen ans Spiel nur nach dem Öffnen und mit Abstand (höchstens 5 pro Sekunde). Gespräche mit Sentinel gehen nur an den eigenen Server.

**Schnellleiste:**

```
javascript:$.getScript('https://maltox-ds.github.io/ds-scripts/raider.js');void 0;
```

**Voraussetzung:** Sentinel muss auf dem Gerät einmal gelaufen sein (Tampermonkey am PC oder Sentinel-Schnellleiste am Handy),
damit Raider weiß, wo die Einstellungen liegen. Alte Profile aus Mass Scavenge Extended übernimmt Raider beim ersten Öffnen
von selbst (ohne Duplikate). Änderungen ohne Verbindung werden gemerkt und nachgeschickt.

## Ranger by Maltox

*(früher „Barbarenfinder Extended“ – die Datei heißt weiter `barbFinderExtended.js`, damit bestehende Schnellleisten-Links weiterlaufen.)*

Findet Barbarendörfer, die noch nicht im Farm-Assistenten stehen, und schickt den ersten Angriff. Danach übernimmt Reaper bzw. FarmGod.

- **Suchbereich:** Entfernung, Punkte, maximale Laufzeit (aus der langsamsten Einheit der Vorlage), Ziele je Dorf; Herkunft nächstes eigenes oder aktuelles Dorf.
- **Ein Klick oder Enter = ein Angriff** mit FA-Vorlage A oder B.
- **Ausweichen bei Truppenmangel:** Hat ein Dorf keine Truppen mehr, übernimmt das nächste Dorf in Reichweite seine übrigen Ziele.
- **Keine Doppelten:** Angegriffene Ziele bleiben bis 30 Minuten nach der Ankunft ausgeblendet (auf diesem Gerät).
- **Wenig Anfragen:** Weltdaten 1 Stunde, Farm-Assistent 10 Minuten zwischengespeichert; „Neu einlesen“ holt den FA frisch.
- Warnt, wenn die FA-Filter Dörfer ausblenden, und hält bei einem Bot-Rätsel an.

**Schnellleiste:**

```
javascript:$.getScript('https://maltox-ds.github.io/ds-scripts/barbFinderExtended.js');void 0;
```

## Warden by Maltox

<img src="warden-logo.png" width="96" alt="Warden">

*(früher „SD-Helfer“ – die Dateien heißen weiter `sdHelfer.js` / `sdHelfer.user.js`, damit bestehende Installationen und Schnellleisten-Links weiterlaufen.)*

Stammesdeff aus dem Stammesforum verschicken (SD-Thread mit Tabelle „ID · Dorf · Spieler · offen“, z. B. von MoleBot).

- **Im Forum** erscheint über der Tabelle der Warden-Kasten:
  - **Pakete:** Dual (100 Speer · 100 Schwert · 5 Späher), Flex (100 Speer · 25 SKav · 5 Späher) oder beides – dann erst Dual, Rest als Flex.
  - **Stamm:** stehen mehrere Stämme im Beitrag (z. B. „END“ und „END.“), wählst du hier deinen. Die Wahl bleibt gespeichert.
  - **Anzahl:** leer = Max; in Klammern steht, wie viele Pakete mit deinen Truppen (Gruppen, Reserve, Paketart) möglich sind.
  - **Reserve je Dorf:** Speer, Schwert, SKav, Späher, die in jedem Dorf stehen bleiben.
  - **Gruppen:** keine gewählt = alle Dörfer, eine oder mehrere wählbar.
- **Anteilig verteilt:** Wer doppelt so viel offen hat, bekommt doppelt so viele Pakete. Jedes Dorf schickt anteilig in jedes Ziel.
  Ein Paket kommt immer aus einem Dorf; Späher sind optional.
- **Auf jeder Massen-Unterstützung** sind Einheiten-Haken, Dorf-Haken und Anzahlen gesetzt – nur noch abschicken.
- Warden liest beim Klick einmal die Truppen, verteilt sie und öffnet nur die Ziele, für die es auch Pakete gibt.
- Tabs gehen nacheinander auf (höchstens 4 pro Sekunde). Danach stellt Warden die vorher gewählte Gruppe wieder ein.
- Beim Öffnen des Threads fragt Warden nichts beim Spiel ab und ändert keine Gruppe: Gruppen und Truppen kommen von Sentinel. Ohne Sentinel liest ↻ sie einmal.
- Gebucht wird wie bisher über MoleBot. Warden schickt nichts selbst ab.

**Einbinden (Tampermonkey):** <https://raw.githubusercontent.com/Maltox-DS/ds-scripts/main/sdHelfer.user.js?v=200> öffnen → Installieren.
Ab Version 2.0 ist das nur ein Lader: Neue Stände kommen von selbst (spätestens nach 5 Minuten), Tampermonkey muss nicht mehr aktualisiert werden.
Beim ersten Mal im Browser **Pop-ups für die-staemme.de erlauben**, sonst geht nur der erste Tab auf.

**Handy / Stämme-App (Schnellleiste):** Ziele werden nacheinander abgearbeitet statt in Tabs.

```
javascript:window.sdhSeq=1;$.getScript('https://maltox-ds.github.io/ds-scripts/sdHelfer.js');void 0;
```

1. Im SD-Thread die Schnellleiste antippen → Anzahl eingeben → **Los – Ziele nacheinander**.
2. Auf der Massen-Unterstützung die Schnellleiste antippen → Truppen sind vorausgewählt → abschicken.
3. Nach dem Neuladen wieder antippen → **Nächstes Ziel** (Ziele ohne Pakete werden übersprungen). Die Gruppe stellt Warden nach jedem Ziel selbst zurück.
   Wechselt das Skript die Gruppe, lädt die Seite neu – dann einfach nochmal antippen.

## Mass Scavenge Extended by Maltox

Massen-Raubzug für Die Stämme mit **eigener Berechnung**. Entstanden als Erweiterung für das Massenraubzug-Skript
von Shinko to Kuma, seit Dezember 2026 aber unabhängig davon: Es wird kein fremdes Skript mehr geladen,
nur die Massen-Raubzug-Seiten des Spiels.

## Einbinden (Schnellleiste → Ziel-URL)

```
javascript:$.getScript('https://cdn.jsdelivr.net/gh/Maltox-DS/ds-scripts@main/massScavengeExtended.js');void 0;
```

Nur die Übersicht bzw. nur die Statistik als eigener Schnellleisten-Eintrag:

```
javascript:window.msMode='overview';$.getScript('https://cdn.jsdelivr.net/gh/Maltox-DS/ds-scripts@main/massScavengeExtended.js');void 0;
javascript:window.msMode='stats';$.getScript('https://cdn.jsdelivr.net/gh/Maltox-DS/ds-scripts@main/massScavengeExtended.js');void 0;
```

Nach einem Update kann es etwas dauern, bis jsDelivr die neue Version unter `@main` ausliefert.
Zum sofortigen Testen statt `@main` den Commit-Hash verwenden (z. B. `@abc1234`).

## Funktionen

- **Einstellungsfenster** – kompaktes Fenster im Stämme-Stil (Einheiten mit Reserve/Max, Stufen, Rückkehr, Verteilung).
- **Eigene Berechnung** – *Ausgewogen*: alle freien Stufen laufen gleich lange (so lange wie die Truppen reichen,
  höchstens bis zur eingestellten Rückkehr). *Höhere zuerst*: obere Stufen werden bis zur Rückkehrzeit gefüllt,
  der Rest geht in die unteren. Truppen werden in der eingestellten Reihenfolge verwendet.
  Eine Rückkehrzeit für alle Dörfer (keine getrennten Zeiten mehr für Off- und Deff-Dörfer).
- **Max pro Einheit** – zusätzlich zur Reserve (Backup): höchstens so viele Truppen pro Dorf losschicken.
- **Reserve zählt auch Truppen unterwegs** – optionaler Schalter (Standard: aus). Truppen, die gerade angreifen,
  unterstützen oder zurückkehren, werden auf die Reserve angerechnet (Truppen auf Raubzug nicht). Dafür wird beim
  Berechnen einmal die Truppenübersicht gelesen.
- **Profile** – komplette Einstellungen speichern und umschalten (Neu / Umbenennen / Löschen).
- **Dorfgruppe pro Profil** – jedes Profil rechnet nur mit den Dörfern seiner Gruppe
  (Standard ist die spielinterne Gruppe „alle“).
- **Nur aktuelles Dorf** – Checkbox, berechnet nur das Dorf, in dem man gerade ist.
- **Alle Profile** – Schritt für Schritt: jedes Profil wird mit einem eigenen Klick berechnet
  („Weiter: … berechnen“), danach gemeinsame Vorschau (auch vorzeitig möglich, oder Abbrechen).
  Profile mit der Gruppe „alle“ laufen immer zuletzt, Profile mit gleicher Gruppe werden übersprungen,
  und ein Dorf in mehreren Gruppen wird nur vom ersten Profil verplant.
- **Laufende Raubzüge** – läuft in einem Dorf schon ein Raubzug (nur freigeschaltete Stufen),
  wird die Laufzeit so gekürzt, dass die neuen Züge spätestens mit dem laufenden zurück sind.
  Ist die Rückkehrzeit unklar oder zu kurz, wird das Dorf übersprungen.
- **Vorschau** – öffnet sich nach „Calculate runtimes“ automatisch: Truppen je Stufe, Dauer,
  Rückkehr, geschätzte Beute, mit Stämme-Icons. Abschicken direkt aus der Vorschau,
  jede Gruppe per eigenem Klick. Nach dem letzten Senden schließen sich alle Fenster.
- **Übersicht** – immer alle Dörfer: pro Dorf und Stufe frei / gesperrt / Restzeit (live), letzte Rückkehr
  (früheste grün, späteste rot) und Beute unterwegs je Rohstoff. Funktioniert auch auf dem Handy.
- **Rückkehr „Täglich um“** – dritte Zeit-Option: nur Uhrzeit eingeben (z. B. 08:00); ist sie schon vorbei,
  wird automatisch der nächste Tag genommen.
- **Rückkehr „Mehrere Zeiten“** – vierte Zeit-Option: feste Zeiten eintragen (z. B. 08:00, 12:00, 16:00, 20:00, 00:00),
  berechnet wird immer bis zur nächsten. Liegt die nächste Zeit näher als die Mindest-Laufzeit (Standard 30 Min.),
  wird die übernächste genommen. Wird pro Profil gespeichert.
- **🌙 Nachtmodus** – Haken oben in der Kopfzeile des Fensters, dahinter die Uhrzeit (z. B. 07:30). Solange der Haken
  gesetzt ist, kehren alle Raubzüge zu dieser Uhrzeit zurück (heute oder morgen) – egal welches Profil und auch bei
  „Alle Profile berechnen“. Die übrigen Zeiten bleiben gespeichert und gelten wieder, sobald der Haken raus ist.
- **Gruppe wiederherstellen** – nach dem Berechnen bzw. nach Übersicht/Statistik wechselt das Spiel automatisch
  wieder auf die vorher ausgewählte Dorfgruppe (eine zusätzliche Seitenabfrage).
- **Statistik** – Effizienz auf einen Blick: Beute pro Stunde (mit 24-h-Hochrechnung), Beute unterwegs,
  Auslastung der Stufen, Truppen unterwegs vs. zu Hause, Leerlauf-Warnung (freie Stufe + Truppen zu Hause),
  nächste freie Stufe, erste/letzte Rückkehr, Beute je Stufe und eine Rangliste der Dörfer nach Beute/h.
- **Mindestens 10 Einheiten** – Züge mit weniger als 10 Einheiten werden entfernt.

## Raubzug-Leiste by Maltox

Zeigt auf **jeder Spielseite** im Kopf (unter Dorfname und Rohstoffen) einen kleinen Kasten pro Dorf:

- **Restzeit** bis zur kürzesten Rückkehr (live), **frei** (grün) oder **frei?** (orange, siehe unten).
  Das aktuelle Dorf ist umrandet.
- Ein Klick auf einen Kasten oder auf **⛏** klappt die Tabelle auf: je Dorf und Stufe Restzeit, „frei“ oder „frei?“.

### Tampermonkey

Einmal installieren: in Tampermonkey „Aus URL installieren“:

```
https://raw.githubusercontent.com/Maltox-DS/ds-scripts/main/raubzugLeiste.user.js
```

Wie bei Collector ist das nur ein Loader; der Code steht in `raubzugLeiste.js`.

### Woher die Zeiten kommen – und wann sie unsicher sind

- **Mass Scavenge Extended** speichert die Zeiten im Browser: beim Berechnen, beim Abschicken aus der Vorschau
  und beim Öffnen von Übersicht/Statistik. Öffnest du die Massen-Raubzug-Seite im Spiel, liest die Leiste sie dort mit.
- Jede Stufe trägt ihren **Prüf-Zeitpunkt**. **Laufende Raubzüge sind immer sicher** – auch ein anderes Gerät kann
  sie nicht vorher neu belegen. Unsicher sind nur **freie Stufen**: Ist eine Stufe nach der letzten Prüfung frei geworden
  oder wurde sie länger als 10 Minuten nicht geprüft, steht dort **„frei?“** – sie könnte schon an einem anderen
  Gerät abgeschickt worden sein.
- **↻ prüfen** (nur per Klick) liest die Massen-Raubzug-Seiten einmal neu. Von selbst fragt die Leiste den Server nichts.
- In einem neuen Browser steht zuerst „noch unbekannt“ – einmal ↻ prüfen.

## Collector by Maltox

<img src="collector-logo.png" width="96" alt="Collector">

(vormals „Rohstoffe anfordern“ – Dateinamen und Schnellleisten-Eintrag bleiben gleich.)

Fordert Rohstoffe für einen Ausbau, Münzen oder AGs aus mehreren eigenen Dörfern an –
im Stil von „Request resources to HQ“ (Shinko to Kuma), aber mit mehreren Lieferdörfern. Benötigt Premium.

### Tampermonkey (empfohlen)

Einmal installieren: in Tampermonkey „Aus URL installieren“:

```
https://raw.githubusercontent.com/Maltox-DS/ds-scripts/main/rohstoffeAnfordern.user.js
```

Das ist nur ein kleiner Loader. Der eigentliche Code steht in `rohstoffeAnfordernButtons.js`. Der Loader fragt bei GitHub
den neuesten Commit auf `main` ab (höchstens alle 5 Minuten) und lädt genau diesen Stand über jsDelivr – Updates im Repo
kommen also ohne Neuinstallation und ohne Cache-Probleme an. Zum Testen eines bestimmten Stands im Loader `REF` auf einen Commit-Hash setzen.

Danach gibt es dauerhaft Buttons:

- **Hauptgebäude** – eigene Spalte „Anfordern“: Button nur, wenn Rohstoffe fehlen (Tooltip zeigt, was fehlt),
  ✓ bei genug Rohstoffen, „zu klein“ wenn der Speicher die Stufe nicht fasst. Oben „Rohstoffe anfordern“ für freie Mengen.
- **Adelshof** – Leiste mit „Münzen“, „AG“ und „Freie Menge“. Die fürs nächste AG fehlenden Münzen werden
  aus dem Adelshof gelesen und vorausgefüllt (falls erkannt). Bei Münzen und AGs darf mehr angefordert werden,
  als in den Speicher passt (für die automatische Prägung). **Gleichmäßig:** Der Rohstoff, der am weitesten
  zurückliegt, wird zuerst aufgefüllt – keiner wird über die anderen hinaus angefordert, so bleibt nichts dauerhaft
  im Lager liegen. Reicht es nicht für ganze Stück, wird trotzdem so weit aufgefüllt, wie es geht (Teillieferung).
  Nach dem Prägen behält das Zieldorf dieselbe Reserve je Rohstoff wie die Lieferdörfer (Einstellung „Reserve“).
  Die Verteilung auf die Dörfer ist exakt (Max-Flow, schnelle Dörfer zuerst). Lager und Unterwegs werden eingerechnet;
  die Lieferungen werden in ihrer Ankunftsreihenfolge durchgerechnet (dazwischen prägt das Spiel automatisch) und
  so gemischt, dass der Speicher nicht überläuft – er begrenzt deshalb praktisch nicht.

Ein Klick öffnet das Anforderungsfenster:

1. **Bedarf** – Kosten minus vorhandene Rohstoffe (abschaltbar) minus eingehende Rohstoffe
   (werden automatisch von der Seite „Anfordern“ gelesen, von Hand änderbar). Bei Gebäuden lässt sich
   „bis Stufe“ erhöhen, dann werden die Kosten aller Stufen exakt aus den Spieldaten berechnet.
2. **Lieferdörfer** – nach Laufzeit sortiert (von der Seite „Anfordern“, sonst geschätzt) mit Ankunftszeit,
   Rohstoffen und freien Händlern. „Automatisch“ hakt die schnellsten Dörfer mit freien Händlern an,
   bis der Bedarf gedeckt ist; von Hand änderbar.
3. **Verteilung** – schnellste Dörfer zuerst, mit Reserve je Rohstoff und begrenzt durch die freien Händler.
   Was nicht gedeckt werden kann, steht rot darunter. Nach dem Bau eines
   Gebäudes bleibt die Reserve auch im Zieldorf liegen (abschaltbar unter „Einstellungen“). Unten steht, wann alles da ist.
4. **Anfordern** – pro Lieferdorf ein Klick („Anfordern“ in der Zeile oder „Nächstes anfordern“).
   Nach der ersten Anforderung ist der Plan gesperrt, damit nichts doppelt angefordert wird.

Funktioniert auch in der Handy-Ansicht (Dörfer kommen dann von der Seite Marktplatz → Anfordern). Reserve und Händlerkapazität werden gespeichert. Für Diagnose-Ausgaben in der Konsole in `rohstoffeAnfordernButtons.js` `DEBUG = true` setzen.

### Schnellleiste (auch am Handy)

Dasselbe Skript wie oben, nur über die Schnellleiste gestartet. Das Skript lädt sich dabei selbst in der neuesten
Version nach (jsDelivr merkt sich `@main` sonst bis zu 12 Stunden), Updates kommen also sofort an:

```
javascript:$.getScript('https://cdn.jsdelivr.net/gh/Maltox-DS/ds-scripts@main/rohstoffeAnfordernButtons.js');void 0;
```

- Im **Adelshof**: die Leiste mit Münzen, AG und freier Menge erscheint – die Seite bleibt, wo sie ist.
- Im **Hauptgebäude**: die Spalte „Anfordern“ erscheint.
- Auf **jeder anderen Seite** (z. B. Dorfübersicht – am Handy ist die Schnellleiste im Hauptgebäude nicht erreichbar):
  ein Auswahlfenster für das aktuelle Dorf – Gebäude mit Stufe (aus den Spieldaten, bei laufendem Ausbau anpassen),
  Adelsgeschlechter, Münzen oder freie Menge. Danach geht es im gewohnten Anforderungsfenster weiter.
- Wer **Sentinel** nutzt: Jede Anforderung wird dort zum To-do, auch am Handy. Dafür auf dem Handy
  einmal den Sentinel-Eintrag der Schnellleiste angetippt haben – danach meldet das Skript ihn selbst nach.

### Schnellleisten-Version (alt)

Rechnet im Hauptgebäude und trägt die Mengen auf der Seite „Anfordern“ nur ein – abgeschickt wird mit dem Spiel-Button.
Springt von anderen Seiten ins Hauptgebäude. Besser die Zeile oben nehmen.

```
javascript:$.getScript('https://cdn.jsdelivr.net/gh/Maltox-DS/ds-scripts@main/rohstoffeAnfordern.js');void 0;
javascript:$.getScript('https://cdn.jsdelivr.net/gh/Maltox-DS/ds-scripts@main/rohstoffeAnfordernTest.js');void 0;
```

Die zweite Zeile ist die Testversion mit Diagnose-Ausgaben in der Konsole (F12).

### Bekannte Grenzen

- AG: nur die Einheitenkosten (40.000 / 50.000 / 50.000) – Münzen separat anfordern.
- Tampermonkey-Skripte können nicht in die Skriptbibliothek aufgenommen werden.

## Stammstatistik by Maltox

Statistik-Panel für Spieler und Stämme – Nachbau und Erweiterung von „Tribe Stats“ (Shinko to Kuma).
Zeigt BGA/BGV/BGU, Punkte, Dörfer, Eroberungen/Verluste und Tagesrekorde (Beute, geplünderte Dörfer, Sammeln, Eroberungen)
mit Verlauf, Sortierung, Filter und Export als BBCode/CSV.

### Einbinden (Schnellleiste → Ziel-URL)

```
javascript:$.getScript('https://cdn.jsdelivr.net/gh/Maltox-DS/ds-scripts@main/ds-stammstatistik.user.js');void 0;
```

Alternativ in Tampermonkey „Aus URL installieren“ (Updates kommen dann automatisch):

```
https://raw.githubusercontent.com/Maltox-DS/ds-scripts/main/ds-stammstatistik.user.js
```

Nur eine der beiden Varianten verwenden.

### Wo es läuft

- **Spielerrangliste** (auch Kontinent, besiegte Gegner, Tagesbeste) – Tabelle aller Spieler der Seite
- **Stammesrangliste** (auch Kontinent, besiegte Gegner) – Vergleich der Stämme inkl. Punkte und BGA pro Mitglied
- **Stamm → Mitglieder** (auch Truppen/Verteidigung/Gebäude) und **Stammesprofil** – Tabelle aller Mitglieder
- **Spielerprofil** (auch das eigene) – kompakte Übersicht mit Veränderung; nutzt auch Werte aus früheren Stammes-Abrufen

### Funktionen

- **Spalten ⚙ / Werte ⚙** – frei wählbar, was angezeigt wird (getrennt für Spieler und Stämme). Abgefragt wird nur, was angehakt ist;
vorher wird angezeigt, wie viele Abfragen das ergibt.
- **Daten holen** – Abfragen gibt es nur nach diesem Klick, beim Öffnen einer Seite wird nichts geladen. Abbrechen jederzeit möglich.
- **Verlauf** – die letzten 20 Abrufe je Seite werden im Browser gespeichert, Veränderung grün/rot („+X seit …“), Vergleichsstand wählbar.
- **Kennzahlen** – BGA pro Punkt, Anteil am BGA, Summenzeile; bei Stämmen Punkte und BGA pro Mitglied.
- **Eroberungen** – erobert/verloren gesamt und der letzten 7 Tage, davon Barbaren und stammesintern.
- **Export** – BBCode (Forum/Nachrichten) und CSV für deutsches Excel (auch als Download).
- Gesamtwerte, Punkte und Eroberungen kommen aus den Weltdaten und werden 1 Stunde zwischengespeichert;
Tagesrekorde kosten eine Abfrage pro Spieler und Spalte (300 ms Pause dazwischen).
- Ein Klick auf die Überschrift klappt das Panel ein; ein zweiter Klick auf den Schnellleisten-Link ebenso.

## Alte Datei

`massScavenge_AlleProfile.js` ist der frühere Name und wird nicht mehr aktualisiert.

## Hinweis

Nicht von InnoGames freigegeben. Es wird nichts automatisch abgeschickt oder wiederholt –
jede Gruppe bzw. Anforderung wird per Klick gesendet. Nutzung auf eigenes Risiko.
