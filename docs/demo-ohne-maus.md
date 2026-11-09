# Demo „Bedienung ohne Maus“ (2–3 Minuten)

Für die Präsentation (INT-51): Die Hände bleiben auf der Tastatur, die Maus liegt sichtbar zur
Seite. Gezeigt wird der Hauptweg der App nur mit Tab, Enter, Leertaste, Pfeiltasten und Escape.
Die Spalte „Screenreader“ sagt, was NVDA an der Stelle sinngemäß vorliest; wer will, lässt NVDA mit
dem Sprachbetrachter (NVDA-Menü → Werkzeuge → Sprachbetrachter) mitlaufen, dann sieht das
Publikum den Text.

## Vorbereitung

- Stack frisch starten (`docker compose down -v && docker compose up -d`), damit Plätze und Tags
  dem Seed entsprechen. Chrome, Zoom 125 % (Strg + +), DevTools zu, Lesezeichenleiste aus.
- Zeit: werktags 07:00 bis 22:00 (Öffnungszeit im Seed), sonst geht „Jetzt buchen“ nicht (siehe
  Notfall).
- Einmal durchspielen. Per Skript nachgespielt am 16.10., nur mit Tastendrücken (Chrome 155,
  1536 × 730 bei Faktor 1,25 wie 125 % auf Full HD, frischer Seed): Alle Schritte und Zahlen unten
  stimmten. Von „Gebäude“ bis „Sitzplätze mindestens“ sind es mit deutscher Oberfläche von Chrome
  11 Tabs, mit englischer 13 (Datum und Uhrzeiten haben je Teilfeld und Kalender- bzw. Uhr-Knopf
  einen Stopp). Mit englischer Oberfläche stehen „Von“ und „Bis“ untereinander.
- Abgemeldet auf http://localhost:5173/login, Konto `admin@demo.mci.local` (Passwort im README):
  Admins sehen Räume und Verwaltung.
- Nach der Demo die Plätze von „I-0.12 Besprechung“ wieder auf 6 setzen (oder den Stack neu
  aufsetzen).

## Ablauf

| Zeit | Tasten | Was das Publikum sieht | Screenreader (NVDA) | Sagen |
|---|---|---|---|---|
| 0:00 | Tab, Adresse tippen, Tab, Passwort tippen, Enter | Blauer Fokusrahmen wandert von „E-Mail“ zu „Passwort“, dann die Raumliste | „E-Mail, Eingabefeld, erforderlich“ … „Räume – MCI Raumbuchung“ | „Alles, was ihr jetzt seht, geht nur mit der Tastatur.“ |
| 0:08 | Escape | Gleich nach der Anmeldung der Dialog „Standort“ mit dem Schild „Simulation“ und „Wo bist du gerade?“; Escape schließt, oben rechts steht „Nicht im MCI-Netz“ (INT-29) | „Standort, Dialog, Im Betrieb erkennt das MCI-Intranet den Standort selbst …“ | „Die App fragt einmal, wo man ist. Das ist eine Simulation, im Betrieb kommt es aus dem MCI-Netz; ohne Wahl gilt die Stunde Vorlauf.“ |
| 0:15 | F5, Tab, Enter, Tab | Nach dem Neuladen erscheint beim ersten Tab oben links „Zum Inhalt springen“; danach steht der Rahmen im Filter „Gebäude“ | „Zum Inhalt springen, Link“ … „Gebäude, Kombinationsfeld, Alle Gebäude“ | „Der erste Tab-Stopp überspringt Kopf und Navigation.“ (Nach der Anmeldung selbst steht der Fokus schon am Inhalt; deshalb F5, um den Skip-Link zu zeigen.) |
| 0:25 | ↓ (einmal) | Gebäude „MCI I“, die Liste zeigt nur noch dessen Räume | „MCI I“, danach höflich „… von 5 Räumen sind jetzt frei“ | „Filter gelten sofort, die Trefferzahl wird angesagt.“ |
| 0:35 | Tab, bis „Sitzplätze mindestens“ den Rahmen trägt (Datum und Uhrzeiten haben je Teil und Knopf einen Stopp; deutsches Chrome 11-mal), `12` tippen; Tab bis „Whiteboard“, Leertaste | Feld „12“, das Kästchen „Whiteboard“ wird dunkel mit Haken, ein Raum bleibt übrig | „Sitzplätze mindestens …“, „Whiteboard, Kontrollkästchen, aktiviert“, „… von 1 Raum ist jetzt frei“ | „Mindestens 12 Plätze und ein Whiteboard: bleibt die I-2.01.“ |
| 0:55 | Tab, bis die Zeile „I-2.01 Konferenz“ umrandet ist (über die Ansicht, „Alle zuklappen“ und das Gebäude; achtmal), Enter | Rahmen um die ganze Zeile, dann die Raumseite mit großem „I-2.01“ | „I-2.01 Konferenz, Link“ … „I-2.01 Konferenz – MCI Raumbuchung“ | „Die ganze Zeile ist ein Ziel, mit dem Tag als Leiste.“ |
| 1:05 | Tab, Tab (über „Zurück zur Raumliste“ auf „Jetzt buchen“), Enter | Sheet „Raum buchen“, Beginn/Ende mit dem Vorschlag (ohne Wahl nicht im MCI-Netz: ab jetzt plus 60 Minuten, auf die Viertelstunde, eine Stunde) | „Jetzt buchen, Schalter, Jetzt frei bis 22:00. Vorschlag: 11:00 bis 12:00. Außerhalb des MCI-Netzes …“ → „Raum buchen, Dialog“ | „Spontan buchen ist ein Tastendruck. Wer nicht im MCI-Netz ist, bucht mit einer Stunde Vorlauf; den Standort simuliert der Dialog „Standort“ (nach dem Anmelden, im Header und im Buchungsdialog mit „Ändern“).“ |
| 1:15 | (nur zeigen) | „Buchen“ ist grau, darüber der Hinweis | „Buchen ist noch nicht freigeschaltet …“ | **„Buchen selbst kommt mit dem Backend der Buchung, das ist der nächste Sprint.“** |
| 1:20 | Escape | Sheet schließt, der Rahmen steht wieder auf „Jetzt buchen“ | „Jetzt buchen, Schalter“ | „Escape schließt, und man landet dort, wo man war.“ |
| 1:25 | Tab, Enter („Zeit wählen“); Tab, bis eine Viertelstunde im Plan gestrichelt umrandet ist (achtmal) | Fokus auf der Überschrift „Woche“ (ab 1024 px steht der Plan neben „Buchen“, die Woche beginnt heute); der Plan ist ein einziger Tab-Stopp | „Woche, Überschrift Ebene 2“ … „Wochenplan I-2.01 Konferenz …“, „10:00 bis 10:15, frei“ | „Im Plan wandern die Pfeiltasten.“ |
| 1:35 | → → ↓ ↑, Enter | Rahmen springt Viertelstunde für Viertelstunde und Tag für Tag; Enter öffnet „Raum buchen“ mit dieser Zeit | Zeit und Zustand jeder Zelle, beim Zeilenwechsel der Tag | „Belegte Zeiten werden mit der ganzen Buchung vorgelesen.“ |
| 1:45 | Escape | zurück auf derselben Viertelstunde | Zeit dieser Viertelstunde, „frei“ | – |
| 1:50 | Umschalt+Tab mehrmals (13-mal), bis „Verwaltung“ oben umrandet ist, Enter | Rahmen läuft rückwärts nach oben, dann die Verwaltung | „Verwaltung, Link“ … „Verwaltung – MCI Raumbuchung“ | „Rückwärts geht es genau umgekehrt.“ |
| 2:00 | Tab (viermal) bis „MCI I …“, Enter; Tab, bis „I-0.12 Besprechung …“ umrandet ist (im frischen Seed viermal), Enter | Gebäude klappt auf; Sheet „Raum bearbeiten“ | „MCI I, … Schalter, erweitert“, „Raum bearbeiten, Dialog, I-0.12 Besprechung“ | – |
| 2:10 | Tab, Tab, Tab („Plätze“), Strg+A, `8`, Enter | Sheet schließt, Hinweis „Raum „I-0.12 Besprechung“ gespeichert“, Rahmen auf der Zeile mit „8 Plätze“ | „Raum „I-0.12 Besprechung“ gespeichert“ | „Enter speichert, der Fokus geht auf die geänderte Zeile.“ |
| 2:20 | Umschalt+Tab bis „Tags“ (im frischen Seed fünfmal), Enter; Tab bis „Neuer Tag“, `Flipchart`, Enter | Tag-Seite, neuer Tag in der Liste, Hinweis oben | „Tag „Flipchart“ angelegt“ | – |
| 2:30 | Tab bis „Löschen“ bei Flipchart, Enter; Tab, Enter | Rückfrage „Tag „Flipchart“ löschen?“, Rahmen zuerst auf „Behalten“, dann „Löschen“; danach steht der Rahmen auf „Alle Tags“ | „Tag „Flipchart“ löschen?, Dialog …“, „Behalten, Schalter“ … „Tag „Flipchart“ gelöscht“ | „Die harmlose Wahl ist vorausgewählt.“ |
| 2:40 | – | – | – | „Geprüft mit axe in jedem Testlauf und von Hand nach WCAG 2.2 AA; das Protokoll liegt im Repo.“ |

## Wenn etwas hängt

- **„Jetzt buchen“ ist grau** (abends, Sonntag, Raum belegt): Den Satz darüber vorlesen lassen
  („Geschlossen, öffnet …“), dann „Zeit wählen“ und mit ↓ einen offenen Tag wählen.
- **Fokus scheint weg:** einmal Tab; steht er oben auf der Seite, mit Umschalt+Tab zurück. Notfalls
  F5: der Fokus beginnt wieder beim Skip-Link.
- **Sheet geht nicht zu:** Escape; sonst Tab bis „Schließen“, Enter. Fragt es „Änderungen
  verwerfen?“: Tab auf „Verwerfen“, Enter.
- **Server antwortet nicht** („Der Server antwortet gerade nicht“): Tab auf „Erneut versuchen“,
  Enter; geht es nicht, zur Aufzeichnung wechseln.
- **Aufzeichnung als Ersatz:** `cd frontend && npx playwright test e2e/keyboard.spec.ts --headed`
  spielt denselben Weg (Skip-Link, Filter, Raumseite, Buchungsdialog, Raster, Tags) in einem
  sichtbaren Chrome nur mit Tastendrücken ab. Vorher einmal als Video aufnehmen (INT-51,
  Fallback-Video).
