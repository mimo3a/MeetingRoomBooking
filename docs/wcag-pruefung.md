# WCAG-Prüfprotokoll (INT-46)

Prüfung der Web-App gegen **WCAG 2.2, Stufen A und AA** (Vorgabe in `CLAUDE.md`). Jeder gefundene
Mangel ist ein eigenes Bug-Issue in Linear (Projekt „09 Qualität, WCAG & Stabilisierung“) mit
eigenem Commit „Fixes INT-…“. Ergänzend: [Checkliste für die Screenreader](wcag-screenreader-checkliste.md),
[Demo „Bedienung ohne Maus“](demo-ohne-maus.md).

## Umfang

| | |
|---|---|
| Datum | 16.10.2026 |
| Prüfer | Julian, mit Claude Code (Opus 5.5) für Skripte, Messung und Behebung |
| Stand | Branch `aj8725/int-46-manueller-wcag-durchgang-tastatur-screenreader-zoom-mit`, Commits bis „Fixes INT-73“; Gegenprüfung am selben Tag mit Nacharbeit zu INT-58 und INT-62 und den Bugs INT-74 und INT-75 (siehe „Gegenprüfung“) |
| Seiten | Anmelden (mit Fehlern und abgelaufener Sitzung), Räume (Liste, Filter am Desktop, Filter-Sheet am Handy, Belegung als Zeitplan und Liste), Raumseite (mit „Jetzt buchen“, „Zeit wählen“, Buchungsdialog), Meine Buchungen, Statistik, Verwaltung (Gebäude & Räume mit Gebäude-, Stockwerk- und Raumformular, Rückfrage „Änderungen verwerfen?“; Tags mit Anlegen, Umbenennen, Löschdialog), Kein Zugriff, Seite nicht gefunden, Türanzeige `/display/:id` (frei, reserviert, belegt, geschlossen, ohne Verbindung, unbekannt, unbekannter Raum) |
| Nicht im Umfang | Buchen, Check-in, Meine Buchungen und Statistik mit Inhalt: gibt es noch nicht (INT-24 ff.). Sie brauchen eine eigene Prüfung, sobald sie da sind. |

### Werkzeuge und Versionen

Windows 11, Google Chrome 155.0.8059.40 (installiert), gesteuert mit Playwright 1.64.1;
axe-core 4.14.0 über `@axe-core/playwright` (E2E-Tests `a11y.spec.ts`); Node 22.23.2; Frontend im
Vite-Entwicklungsserver 7.3.7 (React 18.3.1). Statt des Backends lief ein lokaler Ersatz der API
mit den Daten von `DemoDataSeeder` und der öffentlichen Türanzeige (Docker war auf dem Rechner
nicht verfügbar). Für Zustände, die der Seed nicht hat (belegt, reserviert, eigene Buchung an der
Türanzeige und im Zeitplan, keine Verbindung), ergänzten die Skripte die Antworten der API im
Browser.

### Was manuell, was gemessen, was emuliert war

| Prüfung | Vorgehen | Art |
|---|---|---|
| Tastatur | Echte Tastendrücke im Chrome (Tab, Umschalt+Tab, Enter, Leertaste, Pfeiltasten, Pos1/Ende, Strg, Escape, Alt+T), gesteuert per Skript. Je Seite ein Tab-Lauf vorwärts und rückwärts; je Schritt: Element und Name, Fokusrahmen (berechnet aus `outline`/`box-shadow`, auch an Beschriftung und `::after`), Verdeckung (welches Element an neun Punkten oben liegt), ein Ausschnitt als Bild. Die Bilder und eine Gesamtansicht mit nummerierter Reihenfolge hat Claude Code angesehen und mit der Lage auf der Seite verglichen. Dazu die Abläufe (Filter, Raster, Sheets, Dialoge, Formulare, Tags, Anmeldung). Breiten 1280 × 800, 960 × 475 (200 % in einem Full-HD-Fenster) und 390 × 844 (Chrome-Fenster in Handybreite mit Tastatur; kein echtes Handy). | wie von Hand, aber per Skript; keine Hilfstechnik |
| Zoom und Umfließen | 200 % = 640 × 512 CSS-Pixel bei Faktor 2, 400 % = 320 × 512 bei Faktor 4; dazu 960 × 475 (Faktor 2), 853 × 533 (150 %), 780 × 439 (175 % auf 1366 × 768). Gemessen: seitliches Scrollen der Seite, Elemente über dem Rand, abgeschnittener Text, eigene Scrollbereiche; Bilder angesehen. | gemessen im Browser |
| Textabstände (1.4.12) | Stilregel eingespielt: Zeilenhöhe 1,5, Buchstabenabstand 0,12 em, Wortabstand 0,16 em, Absatzabstand 2 em; bei 1280, 640 und 320 px gemessen und angesehen. | gemessen |
| Kontrastmodus | Chrome mit `forced-colors: active`, Farbschema hell und dunkel; Bilder angesehen. **Nur Emulation**, kein echtes Windows-Kontrastdesign. | emuliert |
| Reduzierte Bewegung | `prefers-reduced-motion: reduce`; Transform und Deckkraft von Sheet und gedrückter Schaltfläche gemessen. | emuliert |
| Namen, Rollen, Zustände, Live-Regionen | Barrierefreiheitsbaum von Chrome (DevTools-Protokoll) je Zustand ausgelesen; Überschriften, Landmarken, Beschriftung im Namen, Zielgrößen je Seite; Live-Regionen 35 s lang beobachtet (Raumliste, Belegung, Raumseite, Türanzeige). axe-core in den E2E-Tests. | gemessen |
| Screenreader | NVDA und VoiceOver liefen nicht. Offen, Prüfung durch Julian mit der [Checkliste](wcag-screenreader-checkliste.md). | offen |
| Sprache von Chrome | Datums- und Zeitfelder nehmen ihr Format von der Sprache des Browsers, nicht von der Seite. Gegenprüfung mit Chrome per `--lang=de-AT` („tt.mm.jjjj“, „--:--“) und `--lang=en-US` („mm/dd/yyyy“, „--:-- --“). **Nur die Sprache von Chrome umgestellt**, kein deutsches Windows. | gemessen |
| Nicht geprüft | Echte Handys und Tablets, Safari/iOS, Firefox, Sprachsteuerung, Bildschirmlupe, echtes Backend. | – |

„Angesehen“ heißt in diesem Protokoll: Bilder, Barrierefreiheitsbaum und Messwerte hat Claude Code
ausgewertet. Julian prüft die Screenreader-Zeilen selbst mit der Checkliste; die übrigen Zeilen hat
bisher nur die KI gesehen, sie sollten beim Review stichprobenartig nachgesehen werden.

### Gegenprüfung (16.10.2026)

Eine zweite Sitzung hat die Behebungen und dieses Protokoll gegengeprüft, mit der Annahme, dass
Fehler drin sind:

- **Zeitzone (INT-58):** Vitest mit Geräten in Los Angeles, Tokio, Wien, Kolkata (+5:30),
  Kiritimati (+14) und St. John’s (−3:30, im Sommer −2:30); E2E komplett mit Browser in Los Angeles
  und in Honolulu (dort ist um 09:50 in Wien noch der Vortag), Raster und Türanzeige mit echter Uhr
  in Honolulu, Tokio und Los Angeles; Gegenprobe: in Gerätezeit gerechnet scheitern 156 Tests.
  Gefunden: Die ESLint-Sperre ließ `` new Date(`${datum}T${uhrzeit}`) ``, `Date.parse('…')` ohne
  Zone, `Intl.DateTimeFormat(…)` ohne `new`, `toDateString`, `toTimeString` und `toLocaleString`
  durch, also genau das Muster des alten Fehlers. Nachgearbeitet (INT-58).
- **Demo „Bedienung ohne Maus“:** zweimal nur mit Tastendrücken nachgespielt (Chrome 155,
  1536 × 730 bei Faktor 1,25, wie 125 % auf Full HD). Alle Schritte und Zahlen stimmen; dabei
  gefunden: Ein Tab direkt nach Escape ging verloren (INT-75).
- **Barrierefreiheitsbaum mit offenem Sheet (CDP):** Jedes Sheet legte „banner“ und „contentinfo“
  an; axe meldete das nicht. Nachgearbeitet (INT-62).
- **Sprache von Chrome:** Mit englischer Oberfläche schnitten Zeitfelder „AM“/„PM“ ab (INT-74).
- **Tab-Reihenfolge** je Seite nachgezählt (deutsch und englisch), Türanzeige 100 s ohne Netz und
  wieder mit Netz (Hinweis „keine Verbindung“, danach wieder aktuell), Checkliste gegen den
  Barrierefreiheitsbaum abgeglichen (zwei Ansagen korrigiert).

### Große Schrift am Handy (08.11.2026)

Viele Android-Handys stehen auf 115 bis 130 % Schrift. Geprüft auf Stand a80279c (INT-97) und
danach mit den Behebungen, Google Chrome 156.0.8078.80 ohne Fenster (Playwright 1.64.1), Ersatz der
API mit Uhr ab Montag 09.11.2026, 09:50 (`FAKE_API_NOW`):

- **Breiten und Größen:** 320, 360, 375, 390 und 414 px; Schrift 100, 110, 115, 120, 125, 130, 140,
  150, 175 und 200 %, auf zwei Wegen: Schrift der Seite (`html { font-size: …% }`) und Schrift des
  Browsers (DevTools-Protokoll `Page.setFontSizes`, wie die Einstellung „Schriftgröße“). Beide
  ergeben bis auf wenige Pixel dieselben Zahlen; deutlich anders ist nur der Titel im Header
  (siehe unten).
- **Ansichten:** Räume (Liste und Belegung), Raumseite, Meine Buchungen (Kommend, Vergangen, Aktuell
  mit einer Buchung im offenen Check-in-Fenster und einer eingecheckten), Verwaltung, Tags (mit
  eigenem Tag), Alle Buchungen, Statistik, Dialog „Buchung bestätigt“, die Raumliste auch nach
  Schluss (22:30). Nachher zusammen rund 1.700 Messungen; vorher dieselben Ansichten, die
  Zusatzzustände (laufende Buchungen, eigener Tag, nach Schluss) nur bei 100, 150 und 200 %.
- **Gemessen:** seitliches Scrollen der Seite (und im Dialog), Elemente über dem rechten Rand,
  Inhalte breiter als ihr Rahmen, und für jedes Wort, in welcher Zeile jedes Zeichen steht: Bricht
  ein Wort ohne Trennstrich (weicher Trennstrich, Bindestrich) um, zählt es als „mitten im Wort“.
  Bilder angesehen bei 320 px.

Vorher (a80279c), jeweils bei 320 px, sofern nicht anders genannt:

| Ansicht | Befund |
|---|---|
| Tab-Leiste (Admin, vier Tabs) | Namen brechen mitten im Wort um: ab 110 % („Buchunge\|n“, „Verwaltun\|g“), bei 360 px ab 120 bis 125 %, bei 414 px ab 140 bis 150 %; bei 200 % auch „Räu\|me“, „Statis\|tik“. Chrome unter Windows trennt Deutsch nicht, `hyphens-auto` half nicht |
| Räume | 175 %: 49 px seitlich, 200 %: 102 px (Umschalter „Ansicht“; 414 px: 8 px); „MC\|I I“ und „Besprechun\|g“ ab 150 %, bei 200 % Buchstabe für Buchstabe; nach Schluss brach „Besprechun\|g“ schon bei 100 % (die Zeit „öffnet morgen um 07:00“ nahm dem Namen den Platz) |
| Belegung | ab 120 % seitlich (Umschalter „Darstellung“), 150 %: 93 px, 200 %: 229 px; 414 px ab 175 % |
| Raumseite | 175 %: 42 px, 200 %: 93 px; „Haupteingang“ ab 110 % mitten im Wort (zwei Spalten), „Buche\|n“, „Jetzt buch\|en“, „Öffnungszeit\|en“ bei 200 % |
| Meine Buchungen | Status neben „Stornieren“: 51 px breit bei 150 %, 19 px bei 200 %, „Reserviert“ ab 125 % mitten im Wort, bei 200 % Buchstabe für Buchstabe. Aktuell: 200 %: 51 px seitlich („Stornieren“), „Auschecken“ und „Zum Raum“ abgeschnitten, „Einchecken“ 16 px über seinem Rahmen, „zugänglich.“ mitten im Wort |
| Verwaltung | 150 %: 1 px, 175 %: 54 px, 200 %: 107 px („Gebäude anlegen“; 414 px: 13 px); bei 200 % ragt „Gebäude & Räume“ der Unternavigation 7 px hinaus |
| Tags | 200 %: 4 px (Unternavigation); mit einem eigenen Tag 150 %: 80 px („Löschen“ neben „Umbenennen“); Hinweis „Vordefinierte …“ ab 175 % mitten im Wort |
| Alle Buchungen | 200 %: 37 px (Raumauswahl gab der Spalte die Breite), „Reserviert“ wie in Meine Buchungen |
| Buchung bestätigt | 175 %: 42 px, 200 %: 93 px (Raumseite dahinter, „Zu meinen Buchungen“ abgeschnitten), Titel „Buch\|ung bestä\|tigt“; bei 320 × 640 px und 200 % war „Buchen“ im Sheet „Raum buchen“ nicht erreichbar (Titel und Beschreibung neben „Schließen“ füllten die Höhe) |

Nachher (Stand 1ec23a5; berichtigt nach der Gegenprüfung): In den oben genannten Ansichten
scrollte keine Seite seitlich, nichts ragte über den rechten Rand, und Wörter der App brachen nur
zwischen Wörtern oder an einer Silbe mit Trennstrich („Bu-chun-gen“). Hier stand vorher „in allen
Messungen … kein Dialog … keine Schaltfläche ist breiter als ihr Rahmen“. Das stimmte nicht: Im
Sheet „Raum buchen“ waren die Umschalter „Dauer“ ab 125 % schmaler als ihre Beschriftung, und nicht
gemessen waren Filter, die zweite Seite von „Alle Buchungen“, die 404-Seite und „Kein Zugriff“
(siehe „Nacharbeit nach der Gegenprüfung“). Was sich geändert hat, steht in
[design/README.md](design/README.md) unter „Große Schrift am Handy“. Tab-Leiste bei 320 px: 64, 96
und 145 px hoch bei 100, 150 und 200 % (bei 200 % wie vorher). Bei 100 % sind alle Ansichten bei 320, 375,
768, 1024 und 1280 px (neun Seiten und das Sheet „Raum buchen“) Pixel für Pixel gleich wie vorher,
bis auf die zufälligen Tür-PINs.

#### Nacharbeit nach der Gegenprüfung (08.11.2026)

Eine unabhängige Gegenprüfung des Stands 1ec23a5 fand vier Lücken. Alle sind hier nachgestellt
(Chrome 156, Ersatz der API mit Uhr ab Montag 09.11.2026, 09:50), beim Nachmessen kamen weitere
dazu. Vorher (1ec23a5), Schrift der Seite und des Browsers mit denselben Zahlen:

| Ansicht | Befund vorher | Behebung |
|---|---|---|
| „Raum buchen“, Umschalter „Dauer“ | immer vier nebeneinander, schmaler als ihre Beschriftung: 320 px „120 Min“ +6 px bei 125 %, +15 px bei 150 %, +33 px bei 200 %; 360 px +10 und +28 px; 414 px +3 und +21 px; bei 200 % liefen die Wörter ineinander | Raster mit vier, im Sheet unter 20 rem zwei Spalten |
| „Raum buchen“, Beginn und Ende | zwei Spalten, schmaler als das Zeitfeld (Minuten abgeschnitten): mit deutscher Oberfläche von Chrome bei 150 % (320 und 360 px) und bei 200 % auf allen Breiten (108 bis 155 px, nötig 184 px), mit englischer schon ab 110 % bei 320 px | im Sheet unter 20 rem untereinander |
| Sheets, Inhalt | Innenabstand 25, 30 und 40 px bei 125, 150 und 200 % (320 px), Titel und Fußzeile 20 px | Inhalt wie Kopf und Fußzeile höchstens 6,25 % der Breite |
| „Alle Buchungen“ mit zwei Seiten | 320 px, 200 %: „Vorherige Seite“ 18 px über dem Rand | `wrap` an beiden Schaltflächen |
| „Alle Buchungen“ mit Raumfilter | 320 px, 200 %: „Filter zurücksetzen“ 31 px über dem Rand (Text 64 px breiter als die Schaltfläche), 360 und 375 px Text 24 und 9 px breiter | `wrap` |
| 404-Seite und „Kein Zugriff“ | 320 px, 200 %: „Zu den Räumen“ 23 px über dem Rand | `wrap` |
| Räume ohne Treffer | „Filter zurücksetzen“ bei 200 %: 72 px (320 px), 32 px (360), 17 px (375), 2 px (390) über dem Rand | `wrap` |
| Filter-Sheet mit aktivem Filter | 320 px, 200 %: „6 Räume anzeigen“ 30 px und „Filter zurücksetzen“ 3 px breiter als ihr Rahmen; das Datumsfeld ragte bei 320 und 360 px über das Sheet (englische Oberfläche; deutsche bei 320 px 16 px) | `wrap`; fieldset mit `min-w-0` |
| „Buchung bestätigt“, solange der Zugang lädt | 320 px, 200 %: Platzhalter (`Skeleton`, 10 rem) 20 px über dem Sheet; im E2E-Lauf nur in manchen Läufen zu sehen | `Skeleton` mit `max-w-full` |

„Nicht gefunden“ und „Kein Zugriff“, die mitten im Wort umbrachen (404 ab 125 % mit Schrift der
Seite, ab 150 % mit Schrift des Browsers), sind der Titel im Header; der kommt mit INT-14 (siehe
„Offen“).

Gemessen nachher (Stand der Nacharbeit, gebaut mit `vite build`, Chrome 156 ohne Fenster mit seiner
Standardsprache Englisch): 320, 360, 375, 390 und 414 px, Schrift 100, 125, 150 und 200 % auf beiden
Wegen, je Kombination 19 Ansichten, zusammen 760 Messungen: Räume (Liste, ohne Treffer, Belegung),
Raumseite, Meine Buchungen (Kommend, Aktuell mit laufender und eingecheckter Buchung, Vergangen),
Verwaltung, Tags (mit eigenem Tag), Alle Buchungen (Seite 1 und 2 von 2, mit Raumfilter), Statistik,
404, „Kein Zugriff“ (als Studentin), Filter-Sheet mit aktivem Filter, Sheet „Raum buchen“ bei 640
und 900 px Höhe, „Buchung bestätigt“. Gemessen: seitliches Scrollen der Seite, Elemente über dem
rechten Rand, Schaltflächen, Links und Überschriften breiter als ihr Rahmen, in Dialogen jedes
Element und jeder Text, der über den Dialog hinausragt, und Bereiche, die seitlich scrollen,
Datums- und Zeitfelder schmaler als ihr Inhalt, Auswahlfelder, deren gewählter Text nicht
hineinpasst, Wörter mitten im Wort umgebrochen. Ergebnis: Keine Seite scrollt seitlich, nichts ragt
über den rechten Rand, keine Schaltfläche, kein Link und keine Überschrift ist breiter als ihr
Rahmen, in den drei Sheets ragt nichts über den Dialog, Titel, Inhalt und Fußzeile des Sheets
beginnen bei 320 px bei allen Größen 20 px vom Rand, Beginn und Ende sind nie schmaler als ihr
Inhalt. Beginn und Ende zusätzlich mit deutscher Oberfläche (`--lang=de-AT`) bei 200 % und 320, 360
und 375 px: 280 bis 328 px breit, nötig 184 px. Bei 100 % sind 85 Bilder (17 Ansichten bei 320, 375,
768, 1024 und 1280 px, Daten frisch, Uhr fest) Pixel für Pixel gleich wie auf 1ec23a5, bis auf die
zufälligen Tür-PINs in „Aktuell“.

#### Zweite Gegenprüfung (08.11.2026)

Eine zweite unabhängige Gegenprüfung (Stand 88128c7) und die Notizen aus Probe-Merge 3 aller
Branches (Tips vor der Nacharbeit), nachgestellt wie oben:

| Befund | Nachgestellt | Ergebnis |
|---|---|---|
| Raumseite eines Raums mit Schlüsselbox, „Zugang“ | 320 px, 200 %, beide Wege: Der Text der App stand neben dem Zeichen in 192 px (6 em), „Schlüsselbo\|x.“; bei 360 bis 414 px und unter 200 % nicht | behoben: Text unter dem Zeichen, wenn daneben keine 8 em bleiben (wie `Notice`); nachher 60 Messungen (320 bis 414 px, 100 bis 200 %, beide Wege) ohne Umbruch im Zugang |
| `large-text.spec.ts` „Räume mit Filter“ unzuverlässig | Mit fester Uhr (`page.clock`) laufen die Animationen des Sheets auf der Ersatzuhr von Playwright: Schließen 1,4 bis 2,9 s statt 0,85 bis 0,9 s, im vollen Lauf der Gegenprüfung nach 10 s noch offen | behoben: Test ohne feste Uhr (er hängt an keinem Wochentag) |
| Kopf mit Schrift der Seite, dieser Branch allein | 200 %: 680 px hoch bei 320 px auf „Alle Buchungen“ und der 404-Seite (360 px: 628 px), 524 px auf der Verwaltung; zwischen Kopf und Tab-Leiste −185 px bei 320 × 640 px, −25 px bei 320 × 800 px; auf a80279c dieselben Höhen | nicht hier: Den Kopf baut INT-14 um; im Probe-Merge 184 bis 236 px (siehe „Offen“) |
| „Raum buchen“ bei 640 px Höhe und 200 % | „Abbrechen“ auf allen Breiten unter dem Rand, nicht nur „Buchen“ bei 320 und 360 px | Doku berichtigt (siehe „Offen“) |
| Überschrift „Buchungen“ +9 px (Probe-Merge 3) | nur ohne Webschrift: 297 statt 267 px, die Seite scrollt 9 px; Probe-Merge 3 lud die Schrift nicht | keine Änderung (siehe „Offen“) |
| „Aktuell“ in `large-text.spec.ts` mit INT-38 | Das Gerätepanel hat eigene Listeneinträge; gezählt wurden 2 oder 5 | behoben: gezählt werden die Karten mit „Zum Raum“ |
| „Alle Buchungen mit zwei Seiten“ gegen bleibende Daten | Die Liste zeigt auch stornierte Buchungen; Ersatz der API ohne Neustart im dritten Lauf „Seite 1 von 4“ | behoben: mindestens zwei Seiten |

Probe-Merges dieses Stands (gebaut mit `vite build`, Ersatz der API aus demselben Baum): mit INT-14
(41649fd, enthält INT-29 und INT-34) `large-text.spec.ts` 8 von 8 grün, die Titel im Header auf
zehn Seiten bei 320 bis 414 px und 100 bis 200 % (600 Messungen, beide Wege) ohne Umbruch im Wort,
im Sheet „Raum buchen“ mit englischer und deutscher Oberfläche (80 Messungen) kein Zeitfeld
schmaler als sein Inhalt und keine Schaltfläche breiter als ihr Rahmen; mit INT-36 und INT-38
sowie mit INT-40 die Zahlen unter „Offen“.

#### Dritte Gegenprüfung (08.11.2026)

Eine dritte unabhängige Gegenprüfung (Stand 2359095) und die Notizen aus Probe-Merge 4 aller
Branches, nachgestellt wie oben; geändert ist nur die Doku. Neu gemessen wird ein Element nicht nur
gegen das Fenster, sondern auch gegen jeden Vorfahren, der seinen Inhalt abschneidet (der scrollende
Inhalt eines Sheets).

| Befund | Nachgestellt | Ergebnis |
|---|---|---|
| „Raum buchen“ bei 175 und 200 % zu mild beschrieben | 200 %: Inhalt bei 640 und 568 px Höhe auf allen Breiten 32 px hoch, Felder je 64 von 96 px verdeckt, Umschalter „Dauer“ 56 von 88 px; 175 % bei 640 px Höhe Felder 41 bis 56 px (320 bis 390 px) | Doku berichtigt (siehe „Offen“); im Probe-Merge mit INT-14 (enthält INT-29) mit Schrift des Browsers nichts verdeckt |
| Titel im Header auf der Raumseite fehlte in einer Aussage („nur noch Wörter aus Daten“) | 320 px, 200 %: „Rau\|m“ (Schrift des Browsers), „R\|a\|u\|m“ (Schrift der Seite) | Doku berichtigt (TASKS.md); der Titel im Header ist unten unter „Offen“ (INT-14) |
| Hinweis auf das Auto-Storno in „Kommend“ (Probe-Merge 4, INT-94) | Probe-Merge mit INT-94: „hintereinande\|r“ bei 320 px und 200 %, beide Wege (Wort 211 px, Text 200 px); mit weichem Trennstrich kein Umbruch im Wort | nicht in diesem Branch: Merge-Notiz in TASKS.md (INT-46) |

#### Fokus beim Umlauf und Rest der Zoom-Prüfung (08.11.2026)

Gemessen im Merge aller 13 offenen Branches (Probe-Merge ihrer Tips in der geplanten Reihenfolge
mit den Commits dieser Runde, nur lokal) und auf diesem Branch allein, Chrome 156, Schrift des Browsers (wo
genannt auch der Seite), Ersatz der API mit Uhr ab Montag 09.11.2026, 09:50, vor jeder Messung
Noto Sans geprüft. Gemessen wurde nach jedem Tab, ob das fokussierte Element im Fenster und im
sichtbaren Teil jedes Vorfahren liegt, der seinen Inhalt abschneidet, und ob in seiner Mitte etwas
anderes darüber liegt.

| Befund | Vorher | Behebung | Nachher |
|---|---|---|---|
| Umlauf der Fokusfalle in Sheets (WCAG 2.4.7, 2.4.11): Radix setzt den Fokus beim Umlauf mit `preventScroll`; im Merge scrollt bei großer Schrift das ganze Sheet (`low:`, INT-29) | 320 × 640 und 320 × 568 px, 150 und 200 %, sieben Sheets (Raum buchen, Filter, Gebäude anlegen, Raum bearbeiten, Konto bearbeiten, Standort, Benachrichtigungen nur bei 200 %): nach Umschalt+Tab von „Schließen“ das letzte Bedienelement 200 bis 4 309 px unter dem Bild, nach Tab vom letzten „Schließen“ 336 bis 4 344 px darüber; „Raum buchen“ mit „Jede Woche“ bis 5 707 und 5 768 px. Auf diesem Branch allein zu sehen (Kopf und Fußzeile liegen dort außerhalb des Scrollbereichs) | `ui/useRevealFocus` in `Sheet` und `Dialog`: Kommt der Fokus per Tastatur von einem anderen Element im Fenster und ist er nicht ganz zu sehen, scrollt er im nächsten Frame in jeden Scrollbereich im Fenster (wie `block: 'nearest'`, mit Fokusrahmen, abzüglich `scroll-padding`); die Seite dahinter scrollt nicht | 56 Messungen (14 Fenster × 2 Höhen × 2 Größen): jeder Tab-Stopp ganz im Bild; „Raum buchen“ mit „Jede Woche“ 27 von 27. Berichtigt nach der vierten Gegenprüfung: nicht „Raum deaktivieren“ in „Raum bearbeiten“ bei 200 % (58 px rechts abgeschnitten, inzwischen behoben) und nicht „Erinnerungen aktivieren“ in „Benachrichtigungen“ (INT-34, siehe „Offen“) |
| Umlauf in Rückfragen (Dialog höher als der Bildschirm) | 21 von 28 Fällen (7 Rückfragen, Größen wie oben) ganz oder teils außerhalb, bis 1 232 px darunter („Deaktivieren“, 320 × 568 px, 200 %); bei 100 % und 320 × 568 px „Aktiv lassen“ 34 px verdeckt. Auf diesem Branch allein „Stornieren“ 436 px darunter (vor den Rändern aus INT-14) | wie oben | alle Tab-Stopps im Bild; offen nur der Autofokus beim Öffnen (siehe unten) |
| Beschriftungen in Rückfragen | „Jetzt auschecken?“, 320 px: „Weiter nutzen“ 40 px und „Auschecken“ 9 px im rechten Innenabstand bei 200 %, 4 px bei 175 %; 360 px, 200 %: 9 px. Auf diesem Branch allein (ohne die Ränder des Dialogs aus INT-14) dazu „Stornieren“ 21 px über der Schaltfläche, „Behalten“ und „Löschen“ in „Tag löschen?“ 37 und 27 px im Innenabstand | Aktionen mit `wrap`, in `BookingActionDialog` Innenabstand höchstens 6,25 % der Breite wie `UserStatusDialog` (INT-14); Ränder des Dialogs zeilengleich aus INT-14 | 7 Rückfragen × 320 bis 414 px × 175 und 200 %, bei 320 px auch mit Schrift der Seite (84): nichts im Innenabstand, nichts breiter als der Rahmen |
| Verwaltung mit aufgeklapptem Gebäude (bisher nicht gemessen) | 320 px: 47 px seitlich bei 150 % („Stockwerk anlegen“), 169 px bei 200 % („Raum anlegen“, Plätze und Zugangsart der Raumzeilen), „Besprechun\|g“ in der mitwachsenden Einrückung; 360 px 7, 68, 129 px (150, 175, 200 %), 414 px 14 und 75 px (175, 200 %) | Einrückungen höchstens 8,75 bzw. 6,25 % der Breite, `wrap` an „Stockwerk anlegen“ (mit weichem Trennstrich) und „Raum anlegen“, Plätze und Zugangsart umbrechend | 0 px bei 320 bis 414 px und 125 bis 200 %, nur noch Adressen (Daten) umgebrochen |
| Tags mit eigenem und langem Tag, Konto, Ereignislog (bisher nicht gemessen) | Tag-Namen und E-Mail (ab 175 %) brechen als Wörter aus Daten; im Ereignislog scrollt nur die Tabelle in sich, das Auswahlfeld „Raum“ ist ab 150 % schmaler als sein Text (siehe unten). Berichtigt nach der vierten Gegenprüfung: Hier stand „ohne Befund der App“ und die E-Mail erst bei 200 % | – | – |

Bei 100 % (im Merge mit und ohne `useRevealFocus`, 14 Fenster bei 320 × 568, 375 × 667 und
1280 × 800 px): Scrollposition nach jedem Tab-Stopp in 41 von 42 Läufen gleich; anders nur
„Konto deaktivieren?“ bei 320 × 568 px, wo „Aktiv lassen“ nach dem Umlauf jetzt ganz zu sehen ist.
Ein Klick auf ein halb verdecktes Feld scrollt mit und ohne Hook nicht; der Autofokus beim Öffnen ist
überall gleich. 25 Bilder (fünf Ansichten bei 320, 375, 768, 1024 und 1280 px) Pixel für Pixel wie
vorher, bis auf eine Ecke, die auch zwischen zwei Läufen des alten Stands abweicht. Berichtigt nach
der vierten Gegenprüfung: Mit Umschalt+Tab in Datums- und Zeitfelder holt Chrome nur das Segment
(Stunde, Tag) ins Bild, das Feld blieb laut Gegenprüfung 6 bis 14 px angeschnitten; der Hook scrollt
dort auch bei 100 % den Rest nach (nachgemessen: „Ende“ in „Raum buchen“ bei 320 × 568 px, 10 px).
Das hilft 2.4.11, war aber als „unverändert“ beschrieben.

#### Vierte Gegenprüfung (08.11.2026)

Eine Gegenprüfung des Schritts „Fokus beim Umlauf“ (Stand 4dda9e9); jeder Befund nachgestellt auf
diesem Branch und im Merge wie oben, Schrift des Browsers und der Seite (beide Wege gleich).

| Befund | Gemessen | Ergebnis |
|---|---|---|
| Gefahr-Schaltflächen in den Sheets der Verwaltung ohne `wrap` (alter Code aus INT-17) | 320 px: „Gebäude deaktivieren“ 4, 54 und 105 px über dem Sheet (150, 175, 200 %), „Raum deaktivieren“ 14 und 58 px (175, 200 %), „Stockwerk löschen“ 11 und 55 px, „Wieder aktivieren“ 41 px (200 %); 360 bis 414 px bei 200 % bis 67 px. Beschriftung und Fokusrahmen rechts abgeschnitten | behoben (`wrap`); nachher 0 px in 20 Messungen (320 bis 414 px, 100 bis 200 %, beide Wege) × 7 Sheets, auf dem Branch und im Merge |
| Öffnungszeiten: Tag unter dem Haken (alter Code) | Gebäude („Geschlossen“): 320 px ab 150 % („Donnerstag“ 51 px, bei 200 % 149 px), 375 px ab 150 %, 414 px ab 175 %; Raum mit eigenen Zeiten („Wie das Gebäude“): 320 px ab 125 % (42 px) | behoben: Zeile mit `flex-wrap`, der Haken rutscht unter den Tag, ab `sm:` das Raster wie bisher; bei 100 % 74 Bilder Pixel für Pixel wie vorher |
| `large-text.spec.ts`, „Raum buchen“ unzuverlässig | zwei Größen in einer Seite: Das Sheet blieb unter der Uhr von Playwright nach Escape offen (12 von 60 Läufen); im Merge kam die Belegung nach dem Umlauf und schob „Buchen“ 100 bis 155 px unter das Bild (3 von 60) | ein Test je Größe, kein Escape am Ende, Warten auf die Belegung: im Merge 120 von 120 grün |
| „Jeder Tab-Stopp ganz im Bild“ (56 Messungen) | im Merge nicht für „Raum bearbeiten“ bei 200 % (58 px) und „Benachrichtigungen“ (INT-34, 29 und 138 px) | Doku berichtigt; „Raum bearbeiten“ behoben, INT-34 siehe „Offen“ |
| „Bei 100 % unverändert“ | Umschalt+Tab in Datums- und Zeitfelder: Der Hook scrollt nach | Doku und Kommentar im Hook berichtigt |
| Gerätepanel, Konto, Ereignislog unvollständig beschrieben | „Keine Gerätesteuerung.“ ab 150 %, „T\|ü\|r“ ab 175 %, E-Mail ab 175 %, Auswahlfeld „Raum“ im Ereignislog | Doku berichtigt (siehe „Offen“) |
| Rückfrage „Neuen Link erstellen?“ (INT-41) ab `sm:` | „Alten Link behalten“ (Autofokus) 22, 31 und 40 px links über dem Dialog bei 1280 × 800 px (100, 150, 200 %), 22 px bei 768 × 1024 px und 100 %; schon im Merge 313d283 | nicht hier (die Zeile ist zeilengleich mit INT-14); behoben in INT-41 selbst (08.11. abends: Aktion „Behalten“ statt „Alten Link behalten“, beide Schaltflächen im Dialog) |

Nachher im Merge (Prüfskript der Gegenprüfung: 19 Fenster, 320 × 640 und 320 × 568 px, 150 und
200 %, 152 Läufe, 1 564 Tab-Stopps): jeder Tab-Stopp ganz im Bild außer „Erinnerungen aktivieren“
(INT-34); „Behalten“ in „Tag löschen?“ bei 320 × 568 px und 150 % 1 px (Toleranz des Hooks).

Offen (bewusst, oder nicht in diesem Branch):

- Wörter aus Daten, die länger als ihre ganze Zeile sind: Adressen in der Verwaltung („Universitätsstraße“
  ab 175 % bei 320 px), E-Mail in „Alle Buchungen“ (200 %), auf der Raumseite bei 320 px und 200 %
  die Adresse („Universitätsstraß|e“) und der Raumname im Titel („Besprechun|g“), „Besprechung“ in
  der Fläche „Aktuell“ (200 %), ein langer Tag („Dokumentenkamera“ ab 175 %). Sie brechen mit
  `wrap-anywhere` um, statt die Seite zu verbreitern; ein Trennstrich erscheint nur, wo der Browser
  Deutsch trennt (nicht in Chrome unter Windows). Der Abholhinweis des Seeds bricht seit der zweiten
  Gegenprüfung nicht mehr um (er steht mit dem Zugang unter dem Zeichen). Der Raumcode im Titel
  bricht bei 200 % (320 bis 390 px) am Bindestrich um („IV-|1.02“); das ist erlaubt.
- Titel im Header am Handy: bricht mit Schrift der Seite ab 110 % mitten im Wort um („Verwaltun|g“,
  bei 200 % Buchstabe für Buchstabe), mit Schrift des Browsers ab 140 % (dort blendet die Media
  Query in rem die Uhr aus); ebenso „Nicht gefunden“ (404) und „Kein Zugriff“. Mit Schrift der
  Seite verdeckt der Kopf bei 200 % den Inhalt: 680 px hoch bei 320 px auf „Alle Buchungen“ und
  der 404-Seite (360 px: 628 px), 524 px auf der Verwaltung; zwischen Kopf und Tab-Leiste bleiben
  bei 320 × 640 px −185 px, bei 320 × 800 px −25 px (in der Gegenprüfung konnte Playwright dort
  „Nächste Seite“ nicht klicken). Auf a80279c sind die Höhen dieselben. Mit Schrift des Browsers ist
  der Kopf höchstens 264 px hoch, dazwischen bleiben mindestens 231 px. Den Header baut INT-14 um
  (eigene Zeile für den Titel unter 19,25 rem); hier nicht angefasst, um den Merge nicht zu stören.
  Im Probe-Merge mit INT-14 (41649fd, gebaut; vorher 18bad9b) ist der Kopf bei 200 % 236 px hoch
  auf „Alle Buchungen“ und der 404-Seite und 184 px auf Räume und Verwaltung, bei 150 % 139 px
  (320 bis 414 px, beide Wege), bei 640 px Höhe bleiben mindestens 259 px; die Titel von zehn Seiten
  (Räume, Raumseite, Meine Buchungen, Verwaltung, Tags, Alle Buchungen, Statistik, 404, Konto, „Kein
  Zugriff“) brachen bei 320 bis 414 px und 100 bis 200 % nicht mitten im Wort um. Nach dem Merge
  von INT-14 am gemergten Stand neu messen.
- Höhe von Sheets bei 175 und 200 % auf kleinen Handys (dieser Stand allein, Schrift der Seite und
  des Browsers gleich): Bei 320 × 640 px und 200 % sind Kopf (408 px) und Fußzeile (257 px) von
  „Raum buchen“ zusammen höher als das Sheet (576 px). Der scrollende Inhalt dazwischen ist bei
  200 % bei 640 und 568 px Höhe auf allen Breiten (320 bis 414 px) nur 32 px hoch: Datum, Beginn,
  Ende und „MCI-Netz“ bleiben je 64 von 96 px verdeckt, die vier Umschalter „Dauer“ je 56 von 88 px,
  auch so weit wie möglich hineingescrollt; die Beschriftung über dem Feld ist nicht zu sehen. Bei
  640 px Höhe ragt dazu „Buchen“ bei 320 und 360 px 21 und 23 px unter den Rand, „Abbrechen“ auf
  allen Breiten (320: 125 px, 360: 127, 375: 72, 390: 33, 414: 34); bei 568 px Höhe ist „Abbrechen“
  auf allen Breiten nicht zu sehen, „Buchen“ bei 320 und 360 px nicht und bei 375 px 33 px. Bei 175 %
  und 640 px Höhe bleiben die Felder 56 px (320), 41 px (360) und 44 px (375, 390) verdeckt,
  „Abbrechen“ 40 px bei 320 px, bei 414 px nichts; bei 568 px Höhe die Felder auf allen Breiten
  56 px. Bei 150 % nur bei 320 × 568 px die Felder 21 px. „Schließen“ bleibt sichtbar, X und Escape
  schließen das Sheet (gemessen bei 320 bis 414 px × 640 und 568 px). Berichtigt nach der zweiten
  Gegenprüfung: Hier stand „bei 375 bis 414 px × 640 px ganz zu sehen“ und „bei 568 px Höhe fast
  ganz“; das galt nur für „Buchen“ bei 640 px. Vorher war es nicht besser (Playwright konnte
  „Buchen“ nicht klicken). Berichtigt nach der dritten Gegenprüfung: Hier stand, bei 640 px Höhe
  ragten nur „Buchen“ und „Abbrechen“ hinaus und die Felder erst bei 568 px auf 320 und 360 px;
  gemessen war nur, ob ein Element im Fenster liegt, nicht, ob der scrollende Inhalt es abschneidet,
  und 175 % fehlte. INT-29 lässt bei wenig Höhe das ganze Sheet scrollen (`low:`, Media Query, greift
  also nur, wenn der Browser die Schrift vergrößert). Im Probe-Merge mit INT-14 (enthält INT-29)
  lassen sich mit Schrift des Browsers alle 11 Bedienelemente des Sheets bei 320 bis 414 px × 640
  und 568 px ganz ins Bild scrollen (bei 150, 175 und 200 %, auch mit dem Ausschnitt des Inhalts
  gemessen); mit Schrift der Seite bleiben dieselben Lücken.
- Auswahlfelder (`select`) können nicht umbrechen; bei großer Schrift ist der gewählte Text
  abgeschnitten (gemessen nach der Nacharbeit): „Nicht im MCI-Netz“ im Sheet „Raum buchen“ bei
  320 px ab 150 % und bei 200 % auf allen Breiten (Platz 174 bis 256 px, nötig 273 px), „Alle
  Gebäude“ im Filter-Sheet (320 px, 200 %), „Alle Räume“ und Raumnamen in „Alle Buchungen“ (bis
  390 px bei 200 %). Die Liste beim Öffnen zeigt den ganzen Text. Das Feld „MCI-Netz“ ersetzt INT-29
  durch den Standort-Dialog; für die übrigen bräuchte es ein eigenes Auswahlfeld (Entscheidung
  Julian).
- Datumsfelder sind bei 200 % schmaler als ihr Inhalt, wenn die Spalte nicht reicht: „Von“ und „Bis“
  in „Alle Buchungen“ (320 px: 256 px breit, nötig mit deutscher Oberfläche von Chrome 316 px, mit
  englischer 325 px; 360 und 375 px: 296 und 311 px). Mit deutscher Oberfläche ist das Datum ganz zu
  sehen (das Kalender-Zeichen stößt an), mit englischer wird die Jahreszahl angeschnitten, ebenso im
  Filter-Sheet (320 und 360 px) und knapp im Sheet „Raum buchen“ (320 px: 280 von 289 px).
- Überschrift „Buchungen“ in „Alle Buchungen“: bei 320 px und 200 % 267 px breit, die Spalte 256 px;
  sie ragt 11 px in den Seitenrand, ohne dass die Seite seitlich scrollt (gemessen im Ersatz-Lauf
  mit Vite). Ohne die Webschrift (Ersatzschrift des Systems) ist sie 297 px breit, dann scrollt die
  Seite 9 px; so war `large-text.spec.ts` in Probe-Merge 3 rot, dessen Vite die Schrift nicht lud.
- Seiten offener Branches (Probe-Merges dieses Stands, gebaut): Statistik (INT-40, a2f5d70) scrollt
  bei 320 px 76, 160 und 320 px seitlich bei 125, 150 und 200 % (360 px: 36, 120, 280; 375 px: 21,
  105, 265; 390 px: 6, 90, 250; 414 px: 0, 66, 226; beide Wege gleich), vor allem durch die
  Umschalter „Diagramm“/„Tabelle“, bei 200 % auch „CSV herunterladen“ und die Datumsfelder.
  Türsystem-Simulator (INT-36 4e32d5e mit INT-38 d893477) bei leerem Log: 0 px bei 320 bis 414 px und
  100 bis 200 %; nach einem Check-in laut INT-36 4, 166 und 328 px bei 100, 150 und 200 % durch
  `DeviceEventTable` aus INT-38 (hier nicht nachgemessen). Hier stand vorher „Statistik 160 px,
  Simulator 32 px“ bei 150 %. Den Eintrag „Türsystem-Simulator“ der Unternavigation (+34 px bei
  200 %) behebt schon dieser Stand: nachgestellt mit dem Eintrag in `AdminSection`, scrollte die
  Verwaltung bei 200 % mit `whitespace-nowrap` 34 px, jetzt 0 px. Nach den Merges beheben.
- Gerätepanel in „Aktuell“ (INT-38, Probe-Merge mit INT-36 und INT-38, beide Wege gleich, ohne
  seitliches Scrollen): „Lüftung“ bricht mitten im Wort um, bei 320 px ab 125 %, bei 360 und 375 px
  ab 150 %, bei 390 und 414 px ab 175 %, bei 200 % Buchstabe für Buchstabe; „Tür“ bei 320 px ab
  175 %, bei 360 bis 390 px bei 200 %. Bei Räumen ohne Steuerung bricht bei 320 px „Keine
  Gerätesteuerung.“ ab 150 % um („Gerätesteuerung|.“, bei 200 % „Geräteste|uerung.“), bei 200 % auch
  der Text zur Schlüsselbox („Schlüsselb|ox,“; beides ergänzt nach der vierten Gegenprüfung). In
  INT-38 oder nach dem Merge beheben.
- „Erinnerungen aktivieren“ (INT-34, `PushOffer` in „Buchung bestätigt“; INT-14 enthält INT-34): Im
  Probe-Merge mit INT-14 ragt die Schaltfläche bei 320 px und 200 % 138 px über das Sheet,
  `e2e/large-text.spec.ts` wird dort rot. Beim Merge `wrap` geben (im Probe-Merge mit 41649fd so
  gesetzt: `large-text.spec.ts` 8 von 8 grün). Ebenso `PushSettings` oben im Sheet
  „Benachrichtigungen“ (ergänzt nach der vierten Gegenprüfung): bei 320 px 29 px (150 %) und
  138 px (200 %) über dem Sheet, auch als erster Tab-Stopp und als Ziel des Umlaufs; beim Merge
  ebenfalls `wrap`.
- Rückfrage „Neuen Link erstellen?“ (INT-41, im Merge, vierte Gegenprüfung): Ab `sm:` stehen beide
  Aktionen nebeneinander und passen nicht in den 384 px breiten Dialog; „Alten Link behalten“, wo
  der Autofokus steht, ragt samt Fokusrahmen links hinaus (1280 × 800 px: 22, 31 und 40 px bei 100,
  150 und 200 %; 768 × 1024 px: 22 px bei 100 %). Die Zeile der Aktionen in `ui/Dialog.tsx` ist
  zeilengleich mit INT-14 und hier deshalb nicht geändert. Behoben in INT-41 selbst (08.11. abends):
  Die Aktion heißt dort „Behalten“ wie in „Kalender-Abo beenden?“; beide Schaltflächen liegen im
  Dialog (E2E `calendar.spec.ts`).
- axe `scrollable-region-focusable` (serious, aus der Gegenprüfung „Tastatur und Fokus“, hier nicht
  nachgemessen): Im Inhaltsbereich von Sheets ohne eigenes Bedienelement („Buchung bestätigt“, im
  Merge auch „Serie gebucht“) macht Chrome den scrollenden Bereich selbst zum Tab-Stopp; sein
  Fokusrahmen ist seitlich abgeschnitten (rund 45 % zu sehen). Safari tut das nicht. Nicht aus
  dieser Runde; Vorschlag in TASKS.md INT-46, „Offen (08.11., vierte Gegenprüfung, für später)“ (5).
- Autofokus in Rückfragen bei großer Schrift (08.11., Fokus beim Umlauf): Beim Öffnen steht der
  Fokus wie bisher auf der harmlosen Aktion, und die liegt in einer Rückfrage, die höher als der
  Bildschirm ist, unter dem Bild (im Merge bei 200 % in allen sieben, bei 150 % in vier, z. B.
  „Behalten“ 200 px bei 320 × 640 px, „Aktiv lassen“ 1 264 px; bei 100 % und 320 × 568 px „Aktiv
  lassen“ 34 px). Der erste Tab holt den Fokus ins Bild. Entscheidung Julian: auch beim Öffnen
  scrollen (die Frage rückt dann aus dem Bild) oder die Aktionen am unteren Rand kleben lassen.
- Ereignislog (`DeviceEventTable`, INT-38, im Merge): Die Seite scrollt bei 320 px nicht seitlich,
  die Tabelle in sich 192, 448 und 704 px bei 100, 150 und 200 % (erlaubt für Tabellen); das
  Auswahlfeld „Raum“ ist ab 150 % schmaler als sein Text (272 statt 315 px, bei 200 % 256 statt
  358 px), wie die Auswahlfelder oben. Gerätepanel
  im Merge wie oben („Lü|ft|un|g“ bei 150 %); Statistik wie oben, dazu Wörter der App mitten im
  Wort („Öffnungszei|t“ ab 150 %, bei 200 % „Auslastun|g“, „Buchunge|n“).
- Fokus und nachwachsender Inhalt (vierte Gegenprüfung): `useRevealFocus` scrollt nur beim
  Fokuswechsel. Kommt danach Inhalt darüber hinzu, rutscht das fokussierte Element wieder aus dem
  Bild; im Merge, wenn „Deine Auswahl … Frei“ erst nach dem Umlauf kam („Buchen“ 100 bis 155 px
  darunter). Von Hand braucht es dafür einen Umlauf, bevor die Belegung da ist.
- Kontrastmodus (aus der vierten Gegenprüfung, nur emuliert): Der Fokusrahmen gedrückter
  Umschalter („60 Min“, „Einmal“, „Jede Woche“) bleibt im Blau der App statt einer Systemfarbe
  (`forced-color-adjust-none` in `ui/ToggleButton.tsx`); auf weißem Grund zu sehen, auf einem
  dunklen Kontrastdesign schwach. `Checkbox` nimmt dafür schon `Highlight`.

Regressionstest: `frontend/e2e/large-text.spec.ts` (320 px, Schrift des Browsers 150 und 200 %;
seit der Nacharbeit 8 Tests, dazu Alle Buchungen mit zwei Seiten und Raumfilter, 404 und „Kein
Zugriff“, Räume mit Filter, das Sheet „Raum buchen“ und eine Prüfung am Dialog selbst; seit der
zweiten Gegenprüfung prüft „Buchung bestätigt“ auch den Zugang auf der Raumseite der Schlüsselbox;
seit dem Fokus beim Umlauf 10 Tests: Tab rundherum in „Raum buchen“ (320 × 640 px bei 150 %,
320 × 900 px bei 200 %) und in „Buchung stornieren?“ (320 × 640 px, 200 %), dazu „Jetzt
auschecken?“ und die Verwaltung mit aufgeklapptem Gebäude; seit der vierten Gegenprüfung 12 Tests:
„Raum buchen“ je Größe ein eigener Test, neu „Gebäude bearbeiten“ und „Raum bearbeiten“ bei 125 und
200 %). Der Hook selbst hat Vitest-Tests in `frontend/src/components/ui/useRevealFocus.test.tsx`.

## Ergebnis in Kürze

- Sieben Mängel gefunden. Sechs sind behoben, je mit Test, der mit dem alten Stand scheitert:
  [INT-67](https://linear.app/integratives-gesamtprojekt/issue/INT-67) Fokus verdeckt (Kästchen in Sheets, Filterspalte bei Zoom),
  [INT-68](https://linear.app/integratives-gesamtprojekt/issue/INT-68) getippte Filterwerte gingen verloren,
  [INT-69](https://linear.app/integratives-gesamtprojekt/issue/INT-69) Fokus fiel nach „Filter zurücksetzen“ und „Alle aufklappen“ weg,
  [INT-70](https://linear.app/integratives-gesamtprojekt/issue/INT-70) Tab lief nach einem Toast im Kreis,
  [INT-71](https://linear.app/integratives-gesamtprojekt/issue/INT-71) Kontrastmodus: Dialoge ohne Rand, Raster voller Strichellinien,
  [INT-73](https://linear.app/integratives-gesamtprojekt/issue/INT-73) Titel von Sheets doppelt angesagt.
- Offen und beim Team: [INT-72](https://linear.app/integratives-gesamtprojekt/issue/INT-72) Sitzung endet nach 12 Stunden ohne Vorwarnung (2.2.1; Entscheidung Sicherheit gegen Barrierefreiheit, Backend).
- In der Gegenprüfung dazu: zwei neue Mängel behoben,
  [INT-74](https://linear.app/integratives-gesamtprojekt/issue/INT-74) Zeitfelder schnitten in englischem Chrome „AM“/„PM“ ab,
  [INT-75](https://linear.app/integratives-gesamtprojekt/issue/INT-75) ein Tab direkt nach dem Schließen eines Sheets oder Dialogs ging verloren;
  nachgearbeitet: [INT-62](https://linear.app/integratives-gesamtprojekt/issue/INT-62) (Sheets legten Landmarken „banner“ und „contentinfo“ an) und
  [INT-58](https://linear.app/integratives-gesamtprojekt/issue/INT-58) (ESLint-Sperre gegen Ortszeit lückenhaft).
- Vorher in diesem Story-Zweig behoben (aus früheren Prüfungen): INT-58 bis INT-66 (Zeitzone, Filter, Fokus und Fehler in Formularen, lange Namen, Überschriften und Landmarken, Timeline am Handy, Türanzeige, Raumseite, Rückfrage beim Verwerfen).
- Regressionstests: `frontend/e2e/keyboard.spec.ts` (Weg ohne Maus bis zum Buchungsdialog, schnelles Tippen, Raumformular, Tags, Filterspalte bei 200 %), `frontend/e2e/forced-colors.spec.ts`, `frontend/e2e/time-fields.spec.ts` (Zeitfelder mit englischer Oberfläche).
- Offen: Screenreader (NVDA, VoiceOver), echte Geräte, echtes Kontrastdesign unter Windows.
- Große Schrift am Handy (08.11.2026, siehe den Abschnitt oben): seitliches Scrollen, abgeschnittene
  Schaltflächen und Umbrüche mitten im Wort bei 320 bis 414 px und 110 bis 200 % Schrift behoben,
  in drei Schritten (die erste Gegenprüfung fand Lücken: Sheet „Raum buchen“, Filter, zweite
  Seite von „Alle Buchungen“, 404 und „Kein Zugriff“; die zweite den Zugang der Schlüsselbox auf
  der Raumseite), ohne eigene Bug-Issues (Teil von INT-46); Regressionstest
  `frontend/e2e/large-text.spec.ts`. Offen: Titel im Header (INT-14; bis dahin verdeckt der Kopf
  mit Schrift der Seite bei 200 % den Inhalt), Höhe von Sheets auf kleinen Handys (INT-29, nur mit
  Schrift des Browsers), abgeschnittener Text in Auswahlfeldern, Datumsfelder mit englischer
  Oberfläche von Chrome, nach den Merges Statistik (INT-40) und Gerätepanel (INT-38).
- Fokus beim Umlauf (08.11.2026, Abschnitt „Fokus beim Umlauf und Rest der Zoom-Prüfung“): In
  Sheets und Rückfragen, die in sich scrollen, lag der Fokus nach Tab vom letzten bzw. Umschalt+Tab
  vom ersten Bedienelement außerhalb des Bildes (im Merge bis 5 768 px); behoben in `Sheet` und
  `Dialog` (`ui/useRevealFocus`), dazu Beschriftungen in Rückfragen und die Verwaltung mit
  aufgeklapptem Gebäude; in der vierten Gegenprüfung die Gefahr-Schaltflächen und die
  Öffnungszeiten in den Sheets der Verwaltung. Offen: Autofokus der Rückfragen beim Öffnen bei
  großer Schrift (Entscheidung Julian); beim Merge „Erinnerungen aktivieren“ im Sheet
  „Benachrichtigungen“ (INT-34); „Neuen Link erstellen?“ behebt INT-41 selbst. axe
  `scrollable-region-focusable` in Sheets ohne Bedienelement im Inhalt (siehe „Offen“).

## Prüfprotokoll

Ergebnis: **bestanden**, **Mangel → behoben** (mit Ticket), **offen**, **nicht anwendbar**. Wo das
Ergebnis auf allen Seiten gleich ist, steht „alle“: Anmelden, Räume (Liste, Belegung), Raumseite,
Meine Buchungen, Statistik, Verwaltung (Gebäude & Räume, Tags), Kein Zugriff, Seite nicht
gefunden, Türanzeige.

| Kriterium | Seite | Ergebnis | Ticket |
|---|---|---|---|
| 1.1.1 Nicht-Text-Inhalt (A) | alle | bestanden: Icons sind `aria-hidden`, die Bedeutung steht als Text daneben; Blöcke der Tagesleiste sind `role="img"` mit Namen („Belegt 09:00 bis 11:30“); Statuszeichen nie ohne Wort | – |
| 1.2.1–1.2.5 Zeitbasierte Medien (A/AA) | alle | nicht anwendbar (keine Audio- oder Videoinhalte) | – |
| 1.3.1 Info und Beziehungen (A) | Sheets (alle) | Mangel → behoben (Gegenprüfung): Kopf und Fußzeile jedes offenen Sheets waren die Landmarken „banner“ und „contentinfo“ (Barrierefreiheitsbaum von Chrome; axe meldete es nicht) | [INT-62](https://linear.app/integratives-gesamtprojekt/issue/INT-62) |
| 1.3.1 Info und Beziehungen (A) | alle | bestanden: h1 je Seite, Ebenen ohne Sprung; Landmarken nur für feste Bereiche; Gebäude und Stockwerke als benannte Gruppen; jedes Feld mit Beschriftung, `fieldset`/`legend`; Zeitplan als Raster mit Zeilen- und Spaltenköpfen | (INT-62) |
| 1.3.2 Bedeutungstragende Reihenfolge (A) | alle | bestanden: Reihenfolge im DOM = Lesereihenfolge. Hinweis: In Sheets steht die Hauptaktion am Handy oben, im DOM hinter „Abbrechen“ (bewusst, Entwurf) | – |
| 1.3.3 Sensorische Eigenschaften (A) | alle | bestanden (keine Anweisung nur über Form, Lage oder Farbe) | – |
| 1.3.4 Ausrichtung (AA) | alle | bestanden: keine Sperre der Ausrichtung (Manifest ohne `orientation`); die Türanzeige quer (1024 × 768) und schmal (640 und 320 px) angesehen | – |
| 1.3.5 Bestimmung des Eingabezwecks (AA) | Anmelden | bestanden (`autocomplete="username"`, `current-password`); andere Felder fragen keine Personendaten ab | – |
| 1.4.1 Benutzung von Farbe (A) | Räume, Raumseite, Belegung, Türanzeige | bestanden: Status immer Zeichen und Wort (und Zeit), reserviert zusätzlich mit Schraffur, Links unterstrichen, aktive Navigation mit Balken und fetter Schrift | – |
| 1.4.2 Audio-Steuerung (A) | alle | nicht anwendbar | – |
| 1.4.3 Kontrast (Minimum) (AA) | alle | bestanden: `npm run check:contrast` ([tokens.md](design/tokens.md)), axe ohne Befund | – |
| 1.4.4 Textgröße (AA) | Räume (Filterspalte am Desktop) | Mangel → behoben: bei 200 % im Full-HD-Fenster (960 × 475) lagen „Sitzplätze mindestens“, Ausstattung und „Nur barrierefreie Räume“ dauerhaft unter dem Fensterrand | [INT-67](https://linear.app/integratives-gesamtprojekt/issue/INT-67) |
| 1.4.4 Textgröße (AA) | übrige Seiten | bestanden bei 200 % (640 und 960 px breit) | – |
| 1.4.4 Textgröße (AA) | Handy 320 bis 414 px, Schrift 110 bis 200 %: Tab-Leiste, Räume, Raumseite, Meine Buchungen (auch „Aktuell“), Verwaltung, Tags, Alle Buchungen, „Raum buchen“ und „Buchung bestätigt“, 404, „Kein Zugriff“, Filter-Sheet | Mangel → behoben (08.11.2026, „Große Schrift am Handy“): Schaltflächen abgeschnitten („Auschecken“, „Zum Raum“, „Zu meinen Buchungen“), Wörter der App mitten im Wort umgebrochen (Tab-Leiste ab 110 %, „Reserviert“ ab 125 %, „Haupteingang“ ab 110 %, „Buchung bestätigt“). Berichtigt: „Raum buchen“ war im ersten Schritt nicht behoben (Umschalter „Dauer“ ab 125 % schmaler als ihre Beschriftung, Beginn und Ende schnitten die Minuten ab); behoben erst in der Nacharbeit, ebenso „Filter zurücksetzen“, „6 Räume anzeigen“, „Vorherige Seite“ und „Zu den Räumen“; in der zweiten Gegenprüfung der Zugang der Schlüsselbox auf der Raumseite („Schlüsselbo\|x.“, 320 px, 200 %). Im Schritt „Fokus beim Umlauf“ (08.11.): „Weiter nutzen“ und „Auschecken“ in „Jetzt auschecken?“ (bei 320 px und 200 % 40 und 9 px im Innenabstand), Raumnamen in der Verwaltung mit aufgeklapptem Gebäude („Besprechun\|g“). In der vierten Gegenprüfung: Gefahr-Schaltflächen in den Sheets der Verwaltung („Gebäude deaktivieren“ bei 320 px und 200 % 105 px über dem Sheet) und die Öffnungszeiten (Tag unter dem Haken, beim Raum ab 125 %). Offen: Titel im Header (INT-14; mit Schrift der Seite verdeckt der Kopf bei 200 % bis dahin den Inhalt), Höhe des Sheets „Raum buchen“ bei 175 und 200 % auf kleinen Handys (200 %, 640 und 568 px Höhe: Inhalt nur 32 px hoch, die Felder auf allen Breiten zum größten Teil verdeckt, „Abbrechen“ unter dem Rand, „Buchen“ bei 320 und 360 px; 175 %, 640 px Höhe: Felder bis 390 px Breite teils verdeckt; INT-29, nur mit Schrift des Browsers), Text in Auswahlfeldern abgeschnitten, Datumsfelder mit englischer Oberfläche von Chrome, Wörter aus Daten länger als die Zeile | INT-46 (kein eigenes Bug-Issue) |
| 1.4.5 Bilder von Text (AA) | alle | bestanden (keine; die Marke ist Text) | – |
| 1.4.10 Umfließen (AA) | Räume (Filterspalte), Verwaltung (Öffnungszeiten) | Mangel → behoben (Gegenprüfung): Mit englischer Oberfläche von Chrome („07:00 AM“) schnitten die Zeitfelder „AM“/„PM“ ab, bei jeder Breite (aus 22:00 wurde „10:00 P“); mit deutscher Oberfläche passten sie | [INT-74](https://linear.app/integratives-gesamtprojekt/issue/INT-74) |
| 1.4.10 Umfließen (AA) | alle | bestanden: bei 320 px scrollt keine Seite seitlich, nichts ragt über den Rand, kein Text abgeschnitten. Ausnahme: das Raster des Zeitplans scrollt in sich (zweidimensionale Darstellung, von 1.4.10 ausgenommen); die Ansicht „Liste“ daneben ist die gleichwertige Alternative | – |
| 1.4.10 Umfließen (AA) | Handy 320 bis 414 px mit vergrößerter Schrift: Räume, Belegung, Raumseite, Meine Buchungen („Aktuell“), Verwaltung, Tags, Alle Buchungen, „Buchung bestätigt“ | Mangel → behoben (08.11.2026, „Große Schrift am Handy“): bei 320 px seitliches Scrollen, Belegung ab 120 % (150 %: 93 px), Tags mit eigenem Tag 150 %: 80 px, bei 200 % Räume 102 px, Verwaltung 107 px, „Buchung bestätigt“ 93 px, Raumseite 93 px, „Aktuell“ 51 px, Alle Buchungen 37 px. Nachher in den Ansichten der ersten Messung 0 px (berichtigt: dort stand „in allen Messungen“; mit zwei Seiten scrollte „Alle Buchungen“ 18 px, mit Raumfilter 31 px, Räume ohne Treffer 72 px, 404 und „Kein Zugriff“ 23 px, alles bei 320 px und 200 %, behoben in der Nacharbeit; danach in 760 Messungen 0 px). Verwaltung mit aufgeklapptem Gebäude (nicht in der ersten Messung): 47 px bei 150 %, 169 px bei 200 %, behoben im Schritt „Fokus beim Umlauf“ (08.11.). Offen nach den Merges: Statistik (INT-40; im Probe-Merge bei 320 px 160 px bei 150 %, 320 px bei 200 %) und Türsystem-Simulator nach einem Check-in (`DeviceEventTable` aus INT-38) | INT-46 (kein eigenes Bug-Issue) |
| 1.4.11 Nicht-Text-Kontrast (AA) | alle | bestanden: Rahmen der Bedienelemente 3,13:1, Fokusrahmen ≥ 8,58:1, Statuszeichen ≥ 5,02:1 | – |
| 1.4.12 Textabstände (AA) | alle | bestanden: bei 1280, 640 und 320 px nichts abgeschnitten oder überlappend | – |
| 1.4.13 Inhalt bei Hover oder Fokus (AA) | Raster | bestanden: nur der `title` des Browsers, keine eigenen Einblendungen | – |
| 2.1.1 Tastatur (A) | Räume (Filter) | Mangel → behoben: schnell getipptes „12“ wurde zu „2“, ein Datum ließ sich nicht eintippen | [INT-68](https://linear.app/integratives-gesamtprojekt/issue/INT-68) |
| 2.1.1 Tastatur (A) | übrige Seiten | bestanden: alles mit der Tastatur bedienbar; im Raster Pfeiltasten, Pos1/Ende (mit Strg das ganze Raster), Enter oder Leertaste wählt; die Liste ist die Alternative | – |
| 2.1.2 Keine Tastaturfalle (A) | alle Seiten mit Hinweis (Toast), vor allem Verwaltung | Mangel → behoben: Tab lief am Seitenende zwischen letzter Schaltfläche und Toast im Kreis (Umschalt+Tab führte heraus, nach 4 s war es vorbei) | [INT-70](https://linear.app/integratives-gesamtprojekt/issue/INT-70) |
| 2.1.2 Keine Tastaturfalle (A) | Sheets und Dialoge | bestanden: Der Fokus bleibt im offenen Dialog (gewollt), Escape schließt und gibt den Fokus zurück | – |
| 2.1.4 Tastenkürzel (A) | alle | bestanden: nur Alt+T (Hinweise), mit Modifikator | – |
| 2.2.1 Zeitbegrenzungen anpassbar (A) | alle Seiten mit Anmeldung | **offen**: Die Anmeldung endet nach 12 Stunden ohne Warnung und ohne Verlängerung (erlaubt wären mehr als 20 Stunden oder eine Warnung mit Verlängerung). Braucht eine Entscheidung im Team. | [INT-72](https://linear.app/integratives-gesamtprojekt/issue/INT-72) |
| 2.2.1 Zeitbegrenzungen anpassbar (A) | Toasts | bestanden: Was ein Toast sagt, steht auch auf der Seite (neue Zeile, Fokus); der Toast ist nur zusätzlich, vorgelesen über `aria-live` | – |
| 2.2.2 Pausieren, Stoppen, Ausblenden (A) | Räume, Raumseite, Türanzeige | bestanden mit Begründung (Ausnahme „wesentlich“, im Review bestätigen): Der Status lädt alle 15 s still nach; nichts bewegt sich, nichts wird angesagt, der Fokus bleibt. Der aktuelle Status ist der Zweck der Seiten | – |
| 2.3.1 Grenzwert von dreimaligem Blitzen (A) | alle | bestanden | – |
| 2.4.1 Bereiche überspringen (A) | alle Seiten mit Header | bestanden: „Zum Inhalt springen“ ist der erste Tab-Stopp, Enter setzt den Fokus auf `main`, der nächste Tab steht im ersten Feld; Anmeldung und Türanzeige haben keine wiederholten Blöcke | – |
| 2.4.2 Seite mit Titel (A) | alle | bestanden: „Räume – MCI Raumbuchung“, Raumseite mit Raumname („I-2.01 Konferenz – …“), Türanzeige „Türanzeige I-0.12 Besprechung – …“, Sperr- und Fehlerseiten eigene Titel | – |
| 2.4.3 Fokusreihenfolge (A) | Räume („Filter zurücksetzen“, „Alle aufklappen“/„Alle zuklappen“) | Mangel → behoben: der Fokus fiel auf `body` (nächster Tab beim Skip-Link) bzw. im Filter-Sheet auf das Sheet | [INT-69](https://linear.app/integratives-gesamtprojekt/issue/INT-69) |
| 2.4.3 Fokusreihenfolge (A) | alle Seiten mit Toast | Mangel → behoben (siehe 2.1.2) | [INT-70](https://linear.app/integratives-gesamtprojekt/issue/INT-70) |
| 2.4.3 Fokusreihenfolge (A) | Sheets und Dialoge | Mangel → behoben (Gegenprüfung): Ein Tab in den rund 0,3 s, in denen ein Sheet oder Dialog nach Escape ausblendet, lief noch im schließenden Fenster; danach sprang der Fokus auf die auslösende Stelle zurück, der Tab war verloren. Bekannte Grenze: schließen Rückfrage und Sheet zugleich („Verwerfen“), bleibt es in den ersten 0,1 s so | [INT-75](https://linear.app/integratives-gesamtprojekt/issue/INT-75) |
| 2.4.3 Fokusreihenfolge (A) | übrige | bestanden: Reihenfolge folgt der Lage (Filterspalte vor der Liste, links vor rechts), Umschalt+Tab genau umgekehrt (auf allen 14 geprüften Ansichten), Sheets und Dialoge geben den Fokus zurück, ein Seitenwechsel setzt ihn auf `main` | – |
| 2.4.4 Linkzweck im Kontext (A) | alle | bestanden („Zurück zur Raumliste“, Raumkarten mit Raumnamen, „Zu den Räumen“, „Türanzeige öffnen (neuer Tab)“) | – |
| 2.4.5 Mehrere Wege (AA) | alle | bestanden: Navigation zu allen Bereichen auf jeder Seite; Raumseiten über die Liste, über die Filter (Suche) und per geteiltem Link | – |
| 2.4.6 Überschriften und Beschriftungen (AA) | alle | bestanden | – |
| 2.4.7 Fokus sichtbar (AA) | Raumformular, Gebäudeformular, Filter-Sheet, Filterspalte | Mangel → behoben: fokussierte Kästchen und Filter lagen unsichtbar unter Fußzeile oder Fensterrand | [INT-67](https://linear.app/integratives-gesamtprojekt/issue/INT-67) |
| 2.4.7 Fokus sichtbar (AA) | alle Seiten mit Toast | Mangel → behoben: nach dem Toast Fokus ohne Rahmen, Alt+T ohne sichtbaren Fokus | [INT-70](https://linear.app/integratives-gesamtprojekt/issue/INT-70) |
| 2.4.7 Fokus sichtbar (AA) | Sheets und Rückfragen bei großer Schrift (Handy 320 × 640 und 320 × 568 px, Schrift des Browsers 150 und 200 %), Umlauf der Fokusfalle (Tab vom letzten, Umschalt+Tab vom ersten Bedienelement) | Mangel → behoben (08.11.2026, „Fokus beim Umlauf“): Radix setzt den Fokus beim Umlauf ohne zu scrollen; mit dem Sheet, das bei großer Schrift ganz scrollt (INT-29), lag der fokussierte Rahmen im Merge 200 bis 4 344 px außerhalb des Bildes (mit „Jede Woche“ bis 5 768 px), in Rückfragen bis 1 232 px; behoben mit `ui/useRevealFocus` in `Sheet` und `Dialog`, nachher in 56 Messungen jeder Tab-Stopp ganz im Bild (berichtigt nach der vierten Gegenprüfung: außer „Raum deaktivieren“ bei 200 %, inzwischen behoben, und „Erinnerungen aktivieren“, INT-34). Offen: Autofokus der Rückfragen beim Öffnen, nach den Merges „Erinnerungen aktivieren“ (INT-34) und „Neuen Link erstellen?“ (INT-41; siehe „Offen“) | INT-46 (kein eigenes Bug-Issue) |
| 2.4.7 Fokus sichtbar (AA) | übrige | bestanden: jeder Tab-Stopp mit dem 3-px-Rahmen (Raumkarten um die ganze Karte, Kästchen um die Beschriftung, Rasterzelle, Header und Tab-Leiste nach innen) | – |
| 2.4.11 Fokus nicht verdeckt (Minimum) (AA) | Raumformular (Desktop und Handy), Filter-Sheet, Filterspalte bei Zoom | Mangel → behoben | [INT-67](https://linear.app/integratives-gesamtprojekt/issue/INT-67) |
| 2.4.11 Fokus nicht verdeckt (Minimum) (AA) | Sheets und Rückfragen bei großer Schrift, Umlauf der Fokusfalle (wie 2.4.7) | Mangel → behoben (08.11.2026, „Fokus beim Umlauf“): das Ziel des Umlaufs ganz verdeckt (Sheets im Merge, Rückfragen auch auf diesem Branch allein), bei 100 % und 320 × 568 px „Aktiv lassen“ in „Konto deaktivieren?“ 34 px. Kopf und Fußzeile der Sheets kleben nicht (ohne `low:` außerhalb des Scrollbereichs, mit `low:` scrollen sie mit), der Hook zieht nur ein `scroll-padding` des Scrollbereichs ab. Offen: Autofokus der Rückfragen beim Öffnen | INT-46 (kein eigenes Bug-Issue) |
| 2.4.11 Fokus nicht verdeckt (Minimum) (AA) | übrige | bestanden: Header und Tab-Leiste verdecken kein fokussiertes Element (`scroll-padding`), das Raster scrollt die Zelle neben die klebenden Zeilenköpfe | – |
| 2.5.1 Zeigergesten (A) | Sheets am Handy | bestanden: Wischen schließt, „Schließen“, „Abbrechen“ und Escape ebenso | – |
| 2.5.2 Zeigerabbruch (A) | alle | bestanden: ausgelöst wird beim Loslassen; das Drücken ist nur optisch | – |
| 2.5.3 Beschriftung im Namen (A) | alle | bestanden: Namen beginnen mit dem sichtbaren Text oder enthalten ihn („Bearbeiten“ → „MCI I bearbeiten“, „Raum anlegen“ → „Raum anlegen in MCI I, Erdgeschoss“) | – |
| 2.5.4 Auslösung durch Bewegung (A) | alle | nicht anwendbar | – |
| 2.5.7 Ziehbewegungen (AA) | Sheets am Handy | bestanden: Ziehen am Griff hat Schaltflächen als Alternative | – |
| 2.5.8 Zielgröße (Minimum) (AA) | alle | bestanden: alle Ziele mindestens 24 × 24 px (gemessen). Ausnahme: Viertelstunden im Raster mit Maus ab 768 px (8 bis 18 px breit); gleichwertig ist die Liste mit „Buchen“ (44 px) | – |
| 3.1.1 Sprache der Seite (A) | alle | bestanden (`lang="de"`) | – |
| 3.1.2 Sprache von Teilen (AA) | alle | bestanden (keine anderssprachigen Passagen) | – |
| 3.2.1 Bei Fokus (A) | alle | bestanden | – |
| 3.2.2 Bei Eingabe (A) | Räume (Filter) | bestanden: Filter ändern die Liste sofort, aber nicht den Kontext (Seite und Fokus bleiben); die Statuszeile meldet die Trefferzahl | – |
| 3.2.3 Konsistente Navigation (AA) | alle | bestanden | – |
| 3.2.4 Konsistente Erkennung (AA) | alle | bestanden | – |
| 3.2.6 Konsistente Hilfe (A) | alle | nicht anwendbar (keine Hilfe-Angebote) | – |
| 3.3.1 Fehlererkennung (A) | Anmelden, Formulare der Verwaltung, Filter, Buchungsdialog | bestanden: Fehler als Text am Feld, `aria-invalid`, Fokus auf das erste Feld mit Fehler | (INT-60) |
| 3.3.2 Beschriftungen oder Anweisungen (A) | alle Formulare | bestanden | – |
| 3.3.3 Fehlerempfehlung (AA) | alle Formulare | bestanden (Fehler sagen, was zu tun ist) | – |
| 3.3.4 Fehlervermeidung (AA) | Verwaltung | bestanden: Rückfrage vor dem Verwerfen, Löschen eines Tags mit Rückfrage, Deaktivieren umkehrbar. Buchen ist noch nicht freigeschaltet: mit INT-24/INT-27 erneut prüfen | (INT-66) |
| 3.3.7 Redundante Eingabe (A) | alle | nicht anwendbar (keine mehrstufigen Abläufe) | – |
| 3.3.8 Barrierefreie Authentifizierung (Minimum) (AA) | Anmelden | bestanden: Passwortmanager (`autocomplete`), Einfügen erlaubt, „Passwort anzeigen“ | – |
| 4.1.2 Name, Rolle, Wert (A) | Sheets ohne Beschreibung (Filter, Raum buchen, Gebäude anlegen) | Mangel → behoben: der Titel stand zusätzlich als Beschreibung da und wurde doppelt angesagt | [INT-73](https://linear.app/integratives-gesamtprojekt/issue/INT-73) |
| 4.1.2 Name, Rolle, Wert (A) | übrige | bestanden laut Barrierefreiheitsbaum: jedes Bedienelement mit Namen, Zustände als `aria-pressed`, `aria-expanded`, `aria-disabled`, `aria-invalid`, Dialoge mit Namen. Wie es klingt: offen (Screenreader) | – |
| 4.1.3 Statusmeldungen (AA) | Räume, Raumseite, Anmeldung, Formulare, Türanzeige | bestanden laut Baum: Trefferzahl, „2 Fehler im Formular …“, „Deine Sitzung ist abgelaufen …“, Status der Türanzeige als `status`; 35 s Beobachtung ohne Ansage durch das Nachladen. Wie es klingt: offen | – |

### Ergänzende Prüfungen (Akzeptanzkriterien von INT-46)

| Kriterium | Seite | Ergebnis | Ticket |
|---|---|---|---|
| Screenreader NVDA (Windows, Chrome/Firefox) | alle | offen – Prüfung durch Julian ([Checkliste](wcag-screenreader-checkliste.md)) | – |
| Screenreader VoiceOver (iPhone, Safari) | alle | offen – Prüfung durch Julian ([Checkliste](wcag-screenreader-checkliste.md)) | – |
| Windows-Kontrastmodus (nur emuliert) | Raumseite, Belegung, Verwaltung (Sheets, Rückfrage) | Mangel → behoben: Sheet und Rückfrage ohne Rand, Strichellinien über jeder Viertelstunde | [INT-71](https://linear.app/integratives-gesamtprojekt/issue/INT-71) |
| Windows-Kontrastmodus (nur emuliert) | übrige | bestanden: Status über Zeichen und Wort, Fokusrahmen in der Systemfarbe, gewählte Umschalter und Kästchen in den Auswahlfarben, Schraffur bleibt, Türanzeige mit Trennlinie. Ein echtes Kontrastdesign unter Windows ist nicht geprüft | – |
| 200 % Zoom | alle | siehe 1.4.4, 1.4.10, 2.4.11 | [INT-67](https://linear.app/integratives-gesamtprojekt/issue/INT-67) |
| Reduzierte Bewegung (emuliert) | Sheets, Dialoge, Schaltflächen | bestanden: Sheet blendet nur ein (kein Transform), gedrückte Schaltfläche ohne Skalierung (Deckkraft 0,85) | – |
| Tastatur in Handybreite (Chrome-Fenster 390 px; kein echtes Handy mit externer Tastatur) | Räume, Filter-Sheet, Raumseite, Buchungsdialog, Verwaltung | Mangel → behoben (Kästchen im Sheet verdeckt, Zurücksetzen im Sheet) | [INT-67](https://linear.app/integratives-gesamtprojekt/issue/INT-67), [INT-69](https://linear.app/integratives-gesamtprojekt/issue/INT-69) |
| Datums- und Zeitfelder je Sprache von Chrome (Gegenprüfung, `--lang=de-AT` und `--lang=en-US`; kein deutsches Windows) | Räume (Filter am Desktop und im Sheet), Raumseite (Buchungsdialog), Verwaltung (Öffnungszeiten) bei 1280, 390 und 320 px | Mangel → behoben: englisch „AM“/„PM“ abgeschnitten (siehe 1.4.10); deutsch passte alles | [INT-74](https://linear.app/integratives-gesamtprojekt/issue/INT-74) |

## Tab-Reihenfolge je Seite (Desktop, 1280 × 800, nach den Behebungen)

Gezählt sind Bedienelemente (Räume als Lena, Verwaltung als Admin; in der Gegenprüfung
nachgezählt). Datum, Von und Bis zählen je als eines; im Browser hat aber jedes Teilfeld und der
Kalender- bzw. Uhr-Knopf einen eigenen Tab-Stopp: mit deutscher Oberfläche von Chrome 4 + 3 + 3,
mit englischer 4 + 4 + 4. „Räume ohne Filter“ braucht deshalb 28 (deutsch) bzw. 30 (englisch)
Tabs, mit Filter 33 bzw. 35, die Belegung 30 bzw. 32.

| Seite | Bedienelemente | Reihenfolge |
|---|---|---|
| Anmelden | 4 | E-Mail, Passwort, „Passwort anzeigen“, „Anmelden“ |
| Räume ohne Filter | 21 | Skip-Link, Marke, Navigation (2), „Abmelden“; Filter (Gebäude, Datum, Von, Bis, Sitzplätze, 3 Tags, barrierefrei); Ansicht „Räume“/„Belegung“; „Alle aufklappen“; 4 Gebäude |
| Räume mit Filter (MCI I, 6 Plätze) | 26 | wie oben, dazu „Filter zurücksetzen“ vor den Filtern, aufgeklappte Stockwerke und Raumkarten |
| Räume, Belegung | 23 | wie ohne Filter, dann Gebäude der Belegung (4), „Zeitplan“/„Liste“, das Raster als ein Stopp |
| Raumseite | 16 | Kopf (5), „Zurück zur Raumliste“, „Jetzt buchen“, „Zeit wählen“, „Tag“/„Woche“, „Vorige Woche“, „Heute“ (nicht verfügbar, bleibt erreichbar), „Nächste Woche“, „Zeitplan“/„Liste“, Raster |
| Meine Buchungen, Statistik, Kein Zugriff, Seite nicht gefunden | 5 bis 7 | Kopf, dazu „Zu den Räumen“ auf den Sperr- und Fehlerseiten |
| Verwaltung, Gebäude & Räume | 18 | Kopf (7), „Gebäude anlegen“, „Gebäude & Räume“, „Tags“, je Gebäude Zeile und „Bearbeiten“; aufgeklappt je Stockwerk „Raum anlegen“, „Bearbeiten“, Räume, am Ende „Stockwerk anlegen“ |
| Verwaltung, Tags | 11 | Kopf (7), Unterseiten (2), „Neuer Tag“, „Anlegen“; eigene Tags mit „Umbenennen“, „Löschen“ |
| Türanzeige | 0 | keine Bedienelemente (Kiosk) |

Am Handy (390 px) steht die Tab-Leiste am Ende der Reihenfolge, „Filter“ öffnet das Sheet; dort:
Gebäude, Datum, Von, Bis, Sitzplätze, Tags, barrierefrei, „Filter zurücksetzen“, „n Räume
anzeigen“, „Schließen“ (Fokus beim Öffnen auf „Schließen“, wie bei allen Sheets).

### Nachtrag INT-76 (16.10.2026)

Mit dem Feinschliff nach der Gesamtprüfung hat sich die Reihenfolge auf zwei Seiten geändert; die
Zahlen oben gelten dort nicht mehr und sind bei der nächsten Prüfung neu zu zählen:

- Räume: Die Liste ist zu Beginn offen und besteht aus Zeilen. Nach der Ansicht folgen „Filter“ (nur
  unter 1024 px), „Alle zuklappen“ (eine Schaltfläche, die ihren Text wechselt; ab 768 px), je
  Gebäude die Schaltfläche der Gruppe und je Raum ein Link (die ganze Zeile, „Buchen“/„Ansehen“
  gehört dazu). Die Filterspalte gibt es erst ab 1024 px; am Tablet öffnet „Filter“ das Sheet.
- Raumseite: „Jetzt buchen“ und „Zeit wählen“ stehen vor dem Zeitplan (ab 1024 px rechts daneben),
  danach „Tag“/„Woche“, „Vorige Woche“ (heute nicht verfügbar, bleibt erreichbar), „Nächste Woche“,
  „Heute“, „Zeitplan“/„Liste“, Raster. Zugang, Öffnungszeiten und weitere Angaben stehen darunter
  unter „Über den Raum“ (Überschriften Ebene 3).
- Nachgezählt im Demo-Ablauf (`docs/demo-ohne-maus.md`): Umschalt+Tab vom Raster bis „Verwaltung“
  bleibt 13; vom Kästchen „Whiteboard“ bis zur Zeile „I-2.01 Konferenz“ sind es acht Tabs.

## Hinweise ohne Ticket

- Datums- und Zeitfelder sind die des Browsers. Ihr Format folgt der Sprache von Chrome, nicht der
  Seite (im ersten Durchgang englisch: „mm/dd/yyyy“, „AM/PM“; NVDA liest dort z. B. „Month“). In
  der Gegenprüfung mit deutscher Oberfläche (`--lang=de-AT`) angesehen: „tt.mm.jjjj“ und „--:--“,
  alles passt. Was NVDA mit deutschem Chrome vorliest, ist offen (Checkliste).
- Sheets setzen den Fokus beim Öffnen auf „Schließen“ (erstes Element). Das entspricht dem Muster
  für modale Dialoge; ob es mit Screenreader stört, prüft die Checkliste.
- Die Überschriften der Stockwerke in der Verwaltung trennen mit „·“ („Erdgeschoss · Ebene 0 ·
  2 Räume“). Ob NVDA das als „Mittelpunkt“ vorliest, prüft die Checkliste; wenn ja, Kommas nehmen.
- Bekannt aus früheren Prüfungen (Notiz bei INT-46 in `TASKS.md`): Der Header ist bei 320 px innen
  8 px zu eng (ohne seitliches Scrollen). Dass die Zeitfelder der Öffnungszeiten „07:00 AM“
  abschnitten, ist mit INT-74 behoben.
- Nach Escape kehrt der Fokus erst zurück, wenn ein Sheet ausgeblendet ist (rund 0,3 s); Tab in
  dieser Zeit wird seit INT-75 abgefangen, andere Tasten (Enter, Pfeile) nicht. Wer die Demo zeigt,
  wartet nach Escape kurz.

## Wiederholen

Die Prüfskripte lagen außerhalb des Repos (Playwright gegen `npm run dev` und den Ersatz der API).
Im Repo bleiben die Regressionstests: `npm run e2e` mit `e2e/keyboard.spec.ts`,
`e2e/forced-colors.spec.ts`, `e2e/time-fields.spec.ts`, `e2e/large-text.spec.ts` (große Schrift am
Handy) und `e2e/a11y.spec.ts` (axe). Vor der Abschlusspräsentation erneut
prüfen, sobald Buchen, Check-in, Meine Buchungen und Statistik Inhalte haben.
