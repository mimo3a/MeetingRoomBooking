# Screenreader-Checkliste (INT-46)

Für Julian: die Screenreader-Zeilen des [Prüfprotokolls](wcag-pruefung.md) abhaken, in rund 30
Minuten. Die erwarteten Ansagen stammen aus dem Code und dem Barrierefreiheitsbaum von Chrome
(16.10.2026); die genaue Wortwahl hängt von Screenreader und Version ab, es zählt der Inhalt.
Zahlen und Uhrzeiten unten sind Beispiele aus den Demo-Daten.

**Abhaken:** `[x]` = wie erwartet. Weicht etwas ab: Zeile stehen lassen, darunter kurz notieren,
was zu hören war, und ein Bug-Issue in Linear anlegen (Label „Bug“, Projekt 09, verknüpft mit
INT-46). Danach im Prüfprotokoll die Zeilen „Screenreader NVDA“ und „Screenreader VoiceOver“ von
„offen“ auf das Ergebnis setzen.

## Vorbereitung (5 Minuten)

- Stack starten (`docker compose up -d`), Demo-Nutzer aus dem README: `admin@demo.mci.local`
  (Verwaltung), `lena@demo.mci.local` (Räume), `sara@demo.mci.local` (Kein Zugriff).
- **NVDA** (Windows): NVDA 2024 oder neuer, Sprache Deutsch, Chrome (danach kurz Firefox). Tasten:
  Tab/Umschalt+Tab; im Lesemodus H (Überschrift), D (Landmarke), F (Formularfeld), B (Schalter),
  K (Link); NVDA+F7 Elementliste; NVDA+Leertaste wechselt Lese-/Fokusmodus; NVDA+T liest den
  Fenstertitel.
- **VoiceOver** (iPhone, Safari): Einstellungen → Bedienungshilfen → VoiceOver (Kurzbefehl:
  dreimal Seitentaste). Nach rechts/links wischen = nächstes/voriges Element, Doppeltippen =
  aktivieren, Rotor (zwei Finger drehen) auf „Überschriften“, „Landmarken“, „Formularelemente“,
  dann nach unten wischen. Zwei-Finger-Z = Zurück/Schließen. Die App am iPhone über die IP des
  Rechners öffnen (Port 5173, gleiches WLAN).

## NVDA (Windows, Chrome; Stichprobe in Firefox)

### Anmelden (3 Minuten)
- [ ] NVDA+T: „Anmelden – MCI Raumbuchung“. H: „Anmelden, Überschrift Ebene 1“.
- [ ] Tab: „E-Mail, Eingabefeld, erforderlich“. Tab: „Passwort, Passwort-Eingabefeld, erforderlich“. Tab: „Passwort anzeigen, Schalter“; Leertaste, dann heißt er „Passwort verbergen“.
- [ ] Beide Felder leer, „Anmelden“: Fokus auf E-Mail, „ungültig“, dazu „Gib deine E-Mail-Adresse ein.“; danach einmal höflich „2 Fehler im Formular, der Fokus steht auf dem ersten.“ (keine zweite, laute Warnung).
- [ ] Falsches Passwort: Fokus auf „Passwort … ungültig“ mit „E-Mail oder Passwort ist falsch. Prüfe beides und versuche es erneut.“; während des Sendens „Anmeldung läuft“, der Fokus bleibt auf „Anmelden“.
- [ ] Abgelaufene Sitzung (angemeldet, in den DevTools unter Application → Session Storage `mrb.token` auf `x` setzen, neu laden): „Deine Sitzung ist abgelaufen. Melde dich erneut an.“ wird angesagt; nach der Anmeldung geht es zur vorigen Seite.

### Räume, Filter und Liste (6 Minuten, als Lena)
- [ ] Nach der Anmeldung: Titel „Räume – MCI Raumbuchung“, Fokus am Anfang des Inhalts.
- [ ] Erster Tab: „Zum Inhalt springen, Link“; Enter, dann Tab: „Gebäude, Kombinationsfeld, Alle Gebäude“.
- [ ] D (Landmarken): Banner, „Hauptnavigation“, Hauptbereich, „Räume“, „Filter“ (ergänzend), „Hinweise alt+T“. Keine Landmarke je Gebäude oder Stockwerk.
- [ ] Gebäude „MCI I“ wählen: einmal höflich die Kennzahl („… von 5 Räumen sind jetzt frei“). „Von“ auf 10:00 („Bis“ füllt sich mit 11:00): „5 Räume frei am Fr., 16.10. von 10:00 bis 11:00“.
- [ ] „Bis“ vor „Von“ setzen: einmal „Bis: Das Ende muss nach dem Beginn liegen. Die Zeit filtert deshalb nicht.“
- [ ] „Ausstattung, Gruppierung“, „Whiteboard, Kontrollkästchen, nicht aktiviert“; Leertaste: „aktiviert“. „Sitzplätze mindestens“ als Eingabefeld (Drehfeld), „12“ tippen bleibt „12“.
- [ ] Umschalt+Tab auf „Filter zurücksetzen, Schalter“, Enter: Fokus steht danach auf „Gebäude, Kombinationsfeld, Alle Gebäude“ (nicht am Seitenanfang), Trefferzahl wird angesagt.
- [ ] „Räume, Umschalter, gedrückt“ und „Belegung, Umschalter, nicht gedrückt“ in der Gruppe „Ansicht“.
- [ ] „Alle zuklappen, Schalter“, Enter: dieselbe Schaltfläche heißt jetzt „Alle aufklappen“, der Fokus bleibt darauf (seit INT-76 eine Schaltfläche statt zwei).
- [ ] H: „MCI I 5 Räume, 3 frei, Schalter, erweitert, Überschrift Ebene 2“ (zu Beginn offen, keine Stockwerksebene); Räume Ebene 3 „I-0.12 Besprechung, Link“, danach „Frei bis 11:00“ (bzw. „Geschlossen öffnet …“), die Angaben als Text, die Gruppe „Belegung“ mit den Blöcken als Bilder („Belegt 09:00 bis 11:30“). Darüber die Liste „Legende der Tagesleisten“.
- [ ] 30 Sekunden still warten: Das Nachladen alle 15 s sagt nichts an.

### Räume, Belegung (3 Minuten)
- [ ] „Belegung“ drücken: „Gebäude der Belegung, Gruppierung“, „MCI I, Umschalter, gedrückt“, Überschrift „MCI I“; der Filter „Gebäude“ zeigt jetzt ebenfalls „MCI I“ (nicht „Alle Gebäude“).
- [ ] Tab ins Raster: „Zeitplan MCI I, Freitag, 16. Oktober“, Raster/Tabelle, mit der Beschreibung „Mit den Pfeiltasten wechselst du Zeit und Zeile …“; Zelle „10:00 bis 10:15, frei“ mit Zeilenkopf (Raum) und Spaltenkopf („10 Uhr“). NVDA wechselt dafür selbst in den Fokusmodus.
- [ ] Pfeil nach unten: neuer Zeilenkopf („I-0.15 Projektraum“) wird angesagt; Pfeil nach rechts nur die neue Zeit. Belegte Zellen nennen die ganze Buchung („belegt von 09:00 bis 11:30“) und sind „nicht verfügbar“.
- [ ] Enter auf einer freien Zelle: „Raum buchen, Dialog“ (der Titel nur **einmal**), Fokus „Schließen, Schalter“. Escape: zurück auf derselben Zelle.
- [ ] „Liste“: je Raum eine Überschrift Ebene 3, „Buchen ab 09:00, I-0.12 Besprechung, Schalter“.

### Raumseite und Buchungsdialog (4 Minuten)
- [ ] Raumzeile öffnen: Titel „I-2.01 Konferenz – MCI Raumbuchung“; H: „I-2.01 Konferenz, Überschrift Ebene 1“ als Ganzes (nicht „I-2.01“ und „Konferenz“ getrennt).
- [ ] D: der Bereich der Seite („I-2.01 Konferenz“), darin die Abschnitte „Buchen“, „Woche“ und „Über den Raum“; in diesem die Gruppen „Zugang“, „Öffnungszeiten“, „Weitere Angaben“ (Überschriften Ebene 3).
- [ ] „Jetzt buchen, Schalter“ mit der Beschreibung „Jetzt frei bis 22:00. Vorschlag: 11:00 bis 12:00. Außerhalb des MCI-Netzes gilt ein Vorlauf von 60 Minuten. Im nächsten Schritt kannst du die Zeit und den Standort ändern.“ (ohne Wahl des MCI-Netzes, Uhr 09:50; nach „Im MCI-Netz von MCI I“ im Standort-Dialog „Vorschlag: 10:00 bis 11:00. Im Netz von MCI I (Simulation) reicht die Gehzeit als Vorlauf. Die Zeit kannst du im nächsten Schritt ändern.“; außerhalb der Öffnungszeit „nicht verfügbar“ mit Grund).
- [ ] Im Buchungsdialog „Standort ändern, Schalter“ mit der Beschreibung „Nicht im MCI-Netz Außerhalb des MCI-Netzes gilt ein Vorlauf von 60 Minuten. Frühester Beginn: … Im Betrieb erkennt das MCI-Intranet den Standort selbst.“ (INT-29). Enter: „Standort, Dialog“ mit der Beschreibung zur Simulation; Tab: „Wo bist du gerade?, Gruppe“, „Nicht im MCI-Netz, Optionsfeld, ausgewählt, 1 von …“ mit „Buchungen frühestens 60 Minuten im Voraus.“; Pfeil nach unten wählt „Im MCI-Netz von MCI I“; „Übernehmen“: Fokus zurück auf „Standort ändern“, höflich „Standort übernommen: Im MCI-Netz von MCI I. …“, beim Beginn verschwindet der Fehler zum Vorlauf.
- [ ] Nach dem Anmelden (neuer Tab): „Standort, Dialog“ öffnet von selbst; Escape schließt, danach fragt die App in diesem Tab nicht mehr. Im Header „Standort (Simulation): Nicht im MCI-Netz, ändern, Schalter“; nach einer Wahl höflich „Standort übernommen: … (Simulation).“
- [ ] Im Wochenplan heute: „10:15 bis 10:30, frei, erst ab 11:00 buchbar, nicht verfügbar“; Enter dort sagt höflich „10:15 ist frei, aber erst ab 11:00 buchbar. Wähle eine Zeit ab 11:00.“; in der Liste die Zeile „Erst ab 11:00 buchbar“ ohne „Buchen“.
- [ ] Enter: „Raum buchen, Dialog“, „Schließen, Schalter“. Tab: „Von“, „Bis“ (Beschreibung „Frei bis 22:00“), dann „Abbrechen“; „Buchen“ ist nicht erreichbar. Im Lesemodus: „Deine Auswahl 10:00 bis 11:00“ und „Buchen ist noch nicht freigeschaltet. Sobald es geht, bestätigst du hier Raum und Zeit.“
- [ ] „Bis“ vor „Von“: einmal höflich die Fehlermeldung. Escape: Fokus auf „Jetzt buchen“.
- [ ] Noch einmal öffnen, im Dialog D drücken: keine Landmarke „Banner“ oder „Inhaltsinformation“ (Nacharbeit zu INT-62). Escape und **sofort** Tab: „Zeit wählen, Schalter“ (der Tab geht nicht verloren, INT-75).
- [ ] „Zeit wählen“: Fokus auf „Woche, Überschrift Ebene 2“. Raster „Wochenplan I-2.01 Konferenz, 12. bis 18. Oktober“, Zeilenkopf „Freitag, 16. Oktober, heute“. „Heute, Schalter, nicht verfügbar“ in der Woche von heute.
- [ ] „Zurück zur Raumliste, Link“ führt zur Liste mit den Filtern von vorher.

### Verwaltung (6 Minuten, als Admin)
- [ ] H: „Verwaltung, Überschrift Ebene 1“; „Bereiche der Verwaltung“ (Navigation) mit „Gebäude & Räume, Link, aktuelle Seite“ und „Tags“.
- [ ] Gebäude: „MCI I, Universitätsstraße 15, 6020 Innsbruck, 5 Räume, Schalter, reduziert, Überschrift Ebene 2“; Enter: „erweitert“. „MCI I bearbeiten, Schalter“.
- [ ] Stockwerk: Überschrift Ebene 3 „Erdgeschoss · Ebene 0 · 2 Räume“. **Prüfen:** Liest NVDA „·“ als „Mittelpunkt“ vor? Wenn ja: Mangel (Kommas statt „·“).
- [ ] „Raum anlegen in MCI I, Erdgeschoss, Schalter“; Raumzeile „I-0.12 Besprechung, 6 Plätze, Digital, bearbeiten, Schalter“.
- [ ] Enter auf der Raumzeile: „Raum bearbeiten, Dialog, I-0.12 Besprechung“, Fokus „Schließen“. Mit Tab durch alle Felder: „Name … Raumcode und Name, z. B. „I-0.12 Besprechung“.“, „Stockwerk, Kombinationsfeld“, „Plätze“, „Türen“, „Anzeige“, „Gehzeit in Minuten … ab Haupteingang“, „Fensterseite“, „Zugangsart, Gruppierung, Digital, Auswahlschalter, aktiviert, 1 von 3, PIN am Türsystem …“, „Eigenschaften, Gruppierung, Für Studierende buchbar, Kontrollkästchen, aktiviert“, „Ausstattung, Gruppierung“, „Öffnungszeiten, Kombinationsfeld, Wie das Gebäude, MCI I: Mo bis Fr 07:00 bis 22:00, Sa 08:00 bis 18:00“, „Raum deaktivieren“ mit Erklärung, „Abbrechen“, „Speichern“.
- [ ] Name leeren, „Speichern“: Fokus auf „Name … ungültig … Gib einen Namen ein.“ (bei zwei Fehlern zusätzlich „2 Fehler im Formular …“).
- [ ] Etwas ändern, Escape: „Änderungen verwerfen?, Dialog“ (Warndialog) mit „Deine Eingaben in diesem Formular sind noch nicht gespeichert und gehen verloren.“, Fokus „Weiter bearbeiten, Schalter“. Escape: zurück ins Feld.
- [ ] „Plätze“ ändern, Enter: Sheet zu, einmal „Raum „I-0.12 Besprechung“ gespeichert“, Fokus auf der Raumzeile.
- [ ] „Gebäude anlegen“: „Gebäude anlegen, Dialog“ (Titel nur einmal). „Öffnungszeiten, Gruppierung“ mit „Geschlossen am Montag, Kontrollkästchen“ und „Montag von“, „Montag bis“.

### Tags (3 Minuten)
- [ ] „Neuer Tag, Eingabefeld, Höchstens 50 Zeichen, z. B. „Flipchart““. „Flipchart“, Enter: einmal „Tag „Flipchart“ angelegt“, der Fokus bleibt im Feld.
- [ ] Tab bis ans Ende der Seite und weiter: Der Hinweis wird **nicht** angesprungen. Alt+T: die Hinweise werden vorgelesen; Tab führt zurück.
- [ ] „Flipchart umbenennen, Schalter“, Enter: „Neuer Name für „Flipchart“, Eingabefeld“, Text markiert. Escape: zurück auf „Flipchart umbenennen“.
- [ ] „Flipchart löschen“: „Tag „Flipchart“ löschen?, Dialog, Kein Raum hat diesen Tag. Das lässt sich nicht rückgängig machen.“, Fokus „Behalten“. Tab, Enter auf „Löschen“: „Tag „Flipchart“ gelöscht“, Fokus „Alle Tags, Überschrift Ebene 2“.

### Meine Buchungen und Alle Buchungen (5 Minuten, seit INT-28, noch nicht abgehakt)
- [ ] Als Lena `/buchungen` (vorher im Ersatz-Backend eine kommende und eine laufende Buchung anlegen, README „Ohne Docker ausprobieren“): Tab auf die Reiter: „Buchungen, Registerkartenliste“, „Aktuell 1, Registerkarte, ausgewählt, 1 von 3“. Pfeil rechts: „Kommend 2 … 2 von 3“, der Inhalt wechselt; Tab führt von dort in den Inhalt, nicht über die anderen Reiter.
- [ ] H: „Kommende Buchungen“ (Ebene 2, nur für Screenreader), je Buchung der Raum als Ebene 3 und Link. Danach Tag und Zeit, „Reserviert Check-in 13:00 bis 13:05“ (mit Pause), der Zutritt („Code der Schlüsselbox 4711“ bzw. „Tür mit PIN, noch kein PIN vergeben“).
- [ ] „Buchung I-1.04 Meeting heute von 13:00 bis 14:00 stornieren, Schalter“ (nicht nur „Stornieren“). Enter: „Buchung stornieren?, Dialog“ mit Raum, Tag und Zeit, Fokus „Behalten“. Escape: zurück auf derselben Schaltfläche. Noch einmal, Tab, Enter auf „Stornieren“: einmal „Buchung storniert“, Fokus „Kommend 1, Registerkarte“.
- [ ] Reiter „Aktuell“ mit einer Buchung im Check-in-Fenster: „Einchecken, Schalter, nicht verfügbar“ mit der Beschreibung „Einchecken ist noch nicht freigeschaltet. Ohne Check-in gilt der Raum ab … wieder als frei.“
- [ ] Als Admin `/verwaltung/buchungen`: „Bereiche der Verwaltung“ mit „Alle Buchungen, Link, aktuelle Seite“; „Buchungen filtern, Suche“ (Landmarke) mit „Raum, Kombinationsfeld, Alle Räume“ (Gebäude als Gruppen), „Von“, „Bis“. „Bis“ vor „Von“: das Feld ist ungültig und nennt den Grund. Name in einer Zeile: „Nur Buchungen von Sara Studentin zeigen, Schalter“; danach Fokus auf „Buchungen, Überschrift Ebene 2“ und höflich „1 Buchung“; „Alle Personen zeigen“ landet ebenso auf der Überschrift (nicht still auf der Seite).
- [ ] Reiter „Aktuell“ mit einer eingecheckten Buchung: „Aus I-2.01 Konferenz auschecken, Schalter“; die Rückfrage einer fremden, eingecheckten Buchung in „Alle Buchungen“ sagt „… ist gerade eingecheckt.“
- [ ] Kalender (INT-41), Reiter „Kommend“: „Zum Kalender hinzufügen: IV-0.01 Altbau Salon morgen von 08:00 bis 09:30, Schalter“. Enter: höflich „Kalenderdatei wird geladen …“, dann „Kalenderdatei geladen. Öffne sie aus deinen Downloads, …“, der Fokus bleibt auf der Schaltfläche. Ebenso in der Bestätigung nach dem Buchen (Dialog „Buchung bestätigt“): „Zum Kalender hinzufügen: I-1.04 Meeting heute von 11:00 bis 12:00, Schalter“, die Meldungen kommen, obwohl der Dialog den Rest der Seite ausblendet.
- [ ] Unter der Liste „Kalender-Abo, Überschrift Ebene 2“ (Region). „Link erstellen“, Enter: Fokus im Feld „Dein Kalender-Link, nur lesbar“ mit dem Hinweis „Nur jetzt sichtbar …“, der Link ist markiert; höflich „Neuer Kalender-Link erstellt …“. „Link kopieren“: „Link kopiert …“, ein zweites Mal wieder „Link kopiert …“. „Neuen Link erstellen“: „Neuen Link erstellen?, Dialog“, Fokus „Behalten“; Tab, Enter: Fokus im Feld mit dem neuen Link, danach höflich „Neuer Kalender-Link erstellt …“. „Abo beenden“: „Kalender-Abo beenden?, Dialog“, Fokus „Behalten“; Tab, Enter: Fokus auf „Link erstellen“, danach höflich „Kalender-Abo beendet …“ (nicht schon, solange der Dialog ausblendet).

### Kein Zugriff, Seite nicht gefunden, Türanzeige (3 Minuten)
- [ ] Als Sara `/verwaltung`: Titel „Kein Zugriff – MCI Raumbuchung“, „Kein Zugriff“ (Ebene 1), „Dieser Bereich ist für Admins“ (Ebene 2), Link „Zu den Räumen“.
- [ ] `/gibt-es-nicht`: „Seite nicht gefunden“ (Ebene 1), „Unter dieser Adresse gibt es nichts“ (Ebene 2).
- [ ] `/display/1`: Titel „Türanzeige I-0.12 Besprechung – MCI Raumbuchung“, Überschrift „I-0.12 Besprechung“, Status „Frei bis 22:00“ (mit Pause zwischen „Frei“ und „bis“, nicht „Freibis“), „Heute“, „Nächste Buchung …“, „Belegung heute“. Die Uhr wird nicht vorgelesen.
- [ ] Netz aus (DevTools → Network → Offline), 15 s warten: einmal „Stand 10:42, keine Verbindung“, nicht bei jedem Abruf erneut.
- [ ] `/display/9999`: sofort „Diesen Raum gibt es nicht“ mit Erklärung (Warnung).

### Firefox (Stichprobe, 2 Minuten)
- [ ] Raster der Raumseite mit Pfeiltasten und Enter wie in Chrome; Buchungsdialog mit Escape.
- [ ] Raumformular: Kästchen und Zugangsart werden wie in Chrome angesagt.

## VoiceOver (iPhone, Safari)

- [ ] Anmelden: Rotor „Formularelemente“ findet „E-Mail“, „Passwort“, „Passwort anzeigen“, „Anmelden“. Leer abschicken: VoiceOver springt auf „E-Mail“ und liest den Fehler.
- [ ] Räume: Rotor „Überschriften“ → „Räume“ (Ebene 1, im Header steht der Titel nur sichtbar), Gebäude Ebene 2. Die Tab-Leiste unten: „Räume, ausgewählt“ (bzw. aktuelle Seite), „Buchungen“.
- [ ] „Filter, 1 aktiv, Taste“ (mit aktivem Filter), Doppeltippen: „Filter, Dialog“ (Titel nur einmal), Fokus „Schließen“. Wischen durch alle Felder bis „5 Räume anzeigen“; „Filter zurücksetzen“ doppeltippen: der Fokus steht danach auf „Gebäude“, das Sheet bleibt offen.
- [ ] Zwei-Finger-Z im Filter-Sheet: Sheet zu, Fokus auf „Filter“. (Schließt es nicht: notieren; „Schließen“ geht immer.)
- [ ] Raumzeile doppeltippen: Raumseite, Überschrift „I-2.01 Konferenz“ als Ganzes; „Jetzt buchen“ mit Vorschlag als Hinweis; Doppeltippen öffnet „Raum buchen“.
- [ ] Zeitplan: Mit „Liste“ je Tag „Buchen ab …“-Tasten; im Raster (Zeitplan) liest VoiceOver beim Wischen die Zellen („10:00 bis 10:15, frei“). Hinweis: Im Raster ist die Liste für VoiceOver der bequemere Weg, beide müssen funktionieren.
- [ ] Verwaltung (als Admin): Raumformular öffnen, durch die Felder wischen; Kästchen „Für Studierende buchbar, Taste/Kontrollkästchen, aktiviert“; die Zugangsart als Auswahl mit Beschreibung.
- [ ] Türanzeige `/display/1` am iPhone: Raum, Status und „Heute“ werden der Reihe nach gelesen, nichts doppelt.

## Ergebnis eintragen

| Screenreader | Datum | Ergebnis | Notizen / Tickets |
|---|---|---|---|
| NVDA … mit Chrome … | | | |
| NVDA … mit Firefox … | | | |
| VoiceOver, iOS … | | | |
