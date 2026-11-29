# Benutzer-Manual MCI Raumbuchung

Mit der MCI Raumbuchung findest du einen freien Meetingraum, buchst ihn und checkst vor Ort ein.
Dieses Manual erklärt die App in einfachen Schritten.

**Stand:** 26.11.2026, nach dem Feature-Freeze. Alle Funktionen sind beschrieben; die Bilder im
Kapitel „Für alle“ zeigen die installierte App auf einem iPhone. Wie die App im Hintergrund
funktioniert und warum, steht in einfachen Worten in `docs/so-funktioniert-es.md`.

## Welches Kapitel ist für dich?

| Kapitel | Für wen |
|---|---|
| [Für alle: Räume finden und buchen](nutzer.md) | Alle: Mitarbeitende, Lehrende und Studierende. Anmelden, Passwort ändern, Räume suchen, buchen, einchecken, stornieren, Buchungen im Kalender, Erinnerungen, App installieren. |
| [Für Studierende: was anders ist](studierende.md) | Studierende, zusätzlich zum ersten Kapitel. |
| [Für Admins](admin.md) | Admins: Gebäude, Stockwerke, Räume und Tags anlegen, Zugangsart wählen, Nutzerkonten verwalten, Statistik, Türsystem-Simulator, Türanzeige. |
| [Türanzeige am Tablet](tuerranzeige.md) | Admins, die ein Tablet an einer Tür einrichten. |
| [Technische Spezifikation](technik.md) | Betrieb: Voraussetzungen, Browser, Ports, Start. |

So sind die Anleitungen aufgebaut: Jeder Schritt ist eine Handlung. Was du danach siehst, steht
in der Zeile darunter. Wörter in **fett** stehen genau so in der App.

<!-- pdf:aus -->

## Für das Team: Bilder und PDF erzeugen

**Handybilder (`bilder/handy-*.png`, Kapitel „Für alle“), seit 26.11.:** aufgenommen im
iOS-Simulator (iPhone 18 Pro Max, iOS 27) gegen Docker Compose mit frischen Demo-Daten, App über
Safari → Teilen → Zum Home-Bildschirm installiert, angemeldet als Lena, Standort MCI I. Aufnahme
mit `xcrun simctl io booted screenshot`, danach auf 400 px Breite verkleinert
(`sips --resampleWidth 400`), damit im PDF drei Bilder nebeneinander passen (je 48 mm). Für den
Status auf der Raumliste vorher per API: Max bucht I-0.15 und checkt ein (Belegt), ein Admin bucht
I-0.12 ohne Check-in (Reserviert); für den Konflikt bucht Max I-1.04 am nächsten Tag. Die Bilder
macht kein Skript; wer sie erneuert, geht die Schritte des Kapitels selbst durch.

**Übrige Bilder** (Admin, Studierende, Türanzeige) macht weiter ein Skript mit Playwright
(`frontend/e2e/manual/screenshots.spec.ts`).
Es meldet sich je Rolle an, geht die Schritte durch und speichert die Bilder (Desktop 1280 × 800,
Handy 390 × 844, Faktor 1). Die Uhr im Browser steht dabei auf dem nächsten Werktag um 09:50
Wiener Zeit. Status und nächste Buchung rechnet das Skript zur selben Zeit aus der Belegung nach,
weil der Server mit seiner echten Uhr rechnet; das Bild der Türanzeige ebenso.

Ein Bild kommt nicht von diesem Skript, sondern aus `docs/diagrams/` (INT-91):
`status-buchung.png` in „Für alle“. Es entsteht aus einer Mermaid-Quelle; wie man es neu erzeugt,
steht in [docs/diagrams/README.md](../diagrams/README.md). Ins Manual kommen nur Diagramme mit
mindestens 42 px Schrift (im PDF rund 8 pt); `frontend/scripts/diagrams.test.mjs` prüft das. Den
Satz mit dem Link auf die Abläufe lässt das PDF weg (`pdf:aus`), weil Lesende des PDFs das
Repository nicht öffnen können.

Eine Bilddatei ändert sich nur, wenn das Bild sichtbar anders ist (Vergleich mit
`toHaveScreenshot`). Ein zweiter Lauf am selben Tag ändert also nichts in Git. Welche Bilder neu
geschrieben wurden, steht in der Ausgabe („is re-generated“ bzw. „doesn't exist“).

```bash
docker compose down -v && docker compose up -d --build   # frische Demo-Daten
cd frontend
npm run manual:screenshots    # Bilder nach docs/manual/bilder/
npm run manual:pdf            # PDF nach docs/manual/MCI-Raumbuchung-Manual.pdf
```

Ohne Docker geht es auch gegen einen anderen Server: `E2E_BASE_URL=http://localhost:5173` (wie bei
den E2E-Tests, siehe README des Projekts). Die Daten müssen genau die Demo-Daten sein. Weicht etwas
ab (Testräume und Tags der E2E-Tests, ein von Hand angelegtes Gebäude, ein deaktivierter Raum),
bricht das Skript gleich zu Beginn ab und nennt die Abweichung.

`manual:pdf` setzt die Kapitel in der Reihenfolge der Tabelle oben zu einem PDF (A4) zusammen,
ohne diesen Abschnitt. Es nimmt das installierte Chrome (wie die E2E-Tests,
`E2E_BROWSER_CHANNEL`) und bricht ab, wenn das PDF mehr als 20 Seiten hat (Vorgabe von INT-53).
Das PDF ist nicht im Repository; es wird für die Abgabe erzeugt.

**Nach dem Feature-Freeze** (Platzhalter ersetzen):

| Abschnitt | Story | Bild (geplant) |
|---|---|---|
| Für alle: Einen Raum buchen, Schritt 5 | INT-24, INT-27 | `nutzer-buchung-bestaetigt.png` |
| Für alle: Wenn die Zeit schon gebucht ist (Text steht seit 07.11., INT-25; das Bild fehlt noch) | INT-25, INT-27 | `nutzer-andere-moeglichkeiten.png` |
| ~~Für alle: Standort beim Start~~ (Text steht seit 05.11., INT-29; ein Bild ist nicht geplant) | INT-29 | – |
| Für alle: PIN und Code bei der Buchung | INT-35, INT-27, INT-36 | – |
| Für alle: Einchecken | INT-31, INT-32 | `nutzer-meine-buchungen.png` |
| Für alle: Meine Buchungen und Stornieren | INT-26, INT-28 | `nutzer-stornieren.png` |
| Für alle: Erinnerungen aktivieren (Text steht seit INT-34, Bild fehlt; Compose braucht VAPID-Schlüssel) | INT-33, INT-34 | `nutzer-push.png` |
| Für alle: Hinweis zur Installation auf dem iPhone | INT-34 | – |
| Admins: Statistik lesen (Text seit 01.11. fertig, nur das Bild fehlt) | INT-39, INT-40 | `admin-statistik.png` |
| Admins: Türsystem-Simulator | INT-35, INT-36 | `admin-simulator.png` |
| Admins: Alle Buchungen | INT-26, INT-28 | – |

**Header seit INT-14 (07.11., zusammen mit INT-29 und INT-34):** Rechts im Header stehen jetzt
Standort, Glocke und Konto; „Abmelden“ steht auf der Seite „Konto“, und am Handy hat der Standort
im Header keine Schaltfläche mehr. Diese Bilder zeigen den Header noch ohne Standort und Glocke
bzw. mit „Abmelden“ und entstehen beim Freeze (23.11.) mit allen anderen neu:
`nutzer-raeume-filter.png`, `nutzer-belegung.png`, `nutzer-raum.png`, `nutzer-raeume-handy.png`,
`nutzer-filter-handy.png`, `nutzer-raum-handy.png`, `nutzer-buchen-handy.png`,
`studierende-raeume-handy.png`, `admin-verwaltung.png`, `admin-tags.png`. Ohne Header und damit
nicht betroffen: `nutzer-anmelden.png`, `nutzer-raum-woche.png`, `nutzer-konto.png` (seit 08.11. nur
das Formular), `admin-nutzer.png` (seit 08.11. nur Filter und drei Konten), `admin-gebaeude-anlegen.png`,
`admin-raum-anlegen.png`, `admin-zugangsart.png`, `admin-tueranzeige.png`. Ein Bild der Seite „Konto“
mit „Abmelden“ und „Standort“ gibt es nicht.

1. In `screenshots.spec.ts` beim passenden Test `test.fixme` zu `test` machen und Beschriftungen
   an die echte Oberfläche anpassen.
2. Den Platzhalter im Kapitel durch Schritte nach dem Muster der anderen ersetzen, das Bild
   einbinden (Alternativtext: was auf dem Bild wichtig ist).
3. Alle Bilder neu erzeugen und jedes ansehen. Die Alternativtexte beschreiben, was auf dem Bild
   zu sehen ist (etwa „eine Reservierung um 10 Uhr“); welche Buchungen im Bild stehen, hängt aber
   vom Tag der Aufnahme ab. Die Texte deshalb mit den neuen Bildern abgleichen.
4. PDF erzeugen, Seitenzahl prüfen (die neuen Bilder brauchen Platz; Stand 08.11.: 20 von 20
   Seiten mit INT-14, 22 im dritten Probe-Merge aller offenen Branches (mit INT-94), Zahlen und
   Möglichkeiten in `TASKS.md` bei INT-53).

<!-- pdf:an -->
