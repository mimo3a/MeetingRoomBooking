# MeetingRoomBooking

Buchungssystem für Meetingräume am MCI (Integratives Gesamtprojekt, WS 2026/27).
Scope, Entscheidungen und Technik stehen in [CLAUDE.md](CLAUDE.md).

## Projektstruktur

| Ordner / Datei | Inhalt |
|---|---|
| `backend/` | Spring Boot (Java 21, Maven), REST-API unter `/api/v1` |
| `frontend/` | React + TypeScript + Vite, PWA |
| `docs/` | Analyse, Architekturentscheidungen ([`docs/adr/`](docs/adr/README.md)), [Diagramme für Präsentation und Bericht](docs/diagrams/README.md) (`docs/diagrams/`: Anwendungsfälle, Abläufe, Datenfluss, Sonderfälle, Entscheidungen kurz erklärt), Bericht und [Benutzer-Manual](docs/manual/README.md) (`docs/manual/`); WCAG-Prüfprotokoll (`docs/wcag-pruefung.md`), Checkliste für Screenreader und Demo „Bedienung ohne Maus“; [Abschlusspräsentation](docs/praesentation/README.md) (`docs/praesentation/`: Folien, Sprechtext mit Demo-Skript) |
| `.github/workflows/` | Spiegel Gitea → GitHub (für die Linear-Anbindung), E2E-Tests gegen Docker Compose (von Hand, vorerst auch bei Push auf Branches von INT-45) |
| `.env.example` | alle Umgebungsvariablen mit Erklärung |
| `CLAUDE.md` | Projektkontext, einzige Quelle der Wahrheit |
| `TASKS.md` / `SESSIONS.md` | Stand pro Story / Protokoll der Arbeitssitzungen |

## Schnellstart (Docker)

Voraussetzung: Docker Desktop. Ein Befehl startet Datenbank, Backend, Frontend und Mailhog:

```bash
docker compose up --build
```

| Dienst | Adresse |
|---|---|
| Frontend (PWA) | http://localhost:5173 |
| Backend-API | http://localhost:8080/api/v1 |
| Swagger-UI | http://localhost:8080/swagger-ui |
| Health | http://localhost:8080/actuator/health |
| Mailhog (E-Mails ansehen) | http://localhost:8025 |
| PostgreSQL | localhost:5432 (Daten im Volume `pgdata`) |

Ohne `.env` gelten Entwicklungs-Defaults. Datenbank zurücksetzen: `docker compose down -v`.

### Testnutzer und Demo-Daten

Mit dem Profil `dev` (Standard in Docker Compose) legt das Backend beim ersten Start Demo-Daten an:
Gebäude MCI I–IV mit Stockwerken und Öffnungszeiten, 15 Räume (Zugangsarten DIGITAL, KEYBOX, OPEN),
die Tags Beamer, Whiteboard, Videokonferenz und Buchungen der letzten und nächsten Tage.
Ist schon ein Gebäude vorhanden, passiert nichts (kein Duplikat bei erneutem Start).

Die vier Räume mit Schlüsselbox haben Beispiel-Boxcodes (II-1.07 `2580`, III-1.11 `1357`, IV-0.01
`4711`, IV-1.02 `8642`); Buchungen in DIGITAL-Räumen bekommen einen zufälligen 6-stelligen Tür-PIN.
Beide sieht nur die buchende Person unter „Meine Buchungen“ (INT-35). Eine Datenbank von vor INT-35
bekommt die Beispielcodes nicht (der Seed läuft nur in eine leere Datenbank): entweder
`docker compose down -v` oder die Codes in der Verwaltung eintragen. Gespeichert sind Boxcode und
Tür-PIN AES-verschlüsselt mit `APP_ENCRYPTION_KEY` (siehe `.env.example`; leer = Entwicklungsschlüssel,
nur mit den Profilen `dev` und `demo`).

Alle Testnutzer haben das Passwort `demo1234` (**nur für die Entwicklung**):

| Rolle | E-Mail |
|---|---|
| Admin | `admin@demo.mci.local` |
| User | `lena@demo.mci.local`, `max@demo.mci.local` |
| Student | `sara@demo.mci.local`, `tom@demo.mci.local` |

**Mehr Testdaten (INT-103):** Mit `DEMO_TEST_DATA=true` in `.env` ergänzt das Backend beim nächsten Start
einmalig 12 weitere Testpersonen (zum Beispiel `anna.berger@demo.mci.local`, `lukas.moser@demo.mci.local`,
Passwort ebenfalls `demo1234`), die letzten 4 Wochen mit genutzten, nicht genutzten, stornierten und vorzeitig
beendeten Buchungen samt Status-Events (die Statistik zeigt damit Auslastung, Stoßzeiten, Ghost-Rate und
Top/Flop), die nächsten 2 Wochen mit Reservierungen (mehrere für jedes Demo-Konto), gerade belegte Räume und
drei Serien (Lena wöchentlich in I-2.01, Max 14-tägig in II-1.07, eine Serie von Max nach zwei verpassten
Check-ins automatisch storniert). Bestehende Buchungen bleiben, es entstehen keine Überschneidungen.
Lokal ist es aus, weil die E2E-Tests mit den Demo-Daten oben rechnen; auf der Testinstanz ist es an.

## Raumliste und Filter-Links

Die Startseite nach dem Login zeigt alle Räume, die die angemeldete Rolle buchen darf, als Zeilen je
Gebäude (zu Beginn alles offen): Code und Name, Stockwerk, Sitzplätze, Ausstattung, Gehzeit, Status mit
Zeit (frei, reserviert, belegt, außerhalb der Öffnungszeit geschlossen) und der Tag als Leiste. Oben
steht, wie viele Räume jetzt frei sind. Die Liste lädt alle 15 Sekunden und beim Zurückkehren ins
Fenster neu, dazu je Gebäude die Belegung des Tages. Unter 1024 px (Handy, Tablet) öffnet die
Schaltfläche „Filter“ die Filter.

Die Filter stehen in der Adresse, eine Suche lässt sich also als Link weitergeben, z. B.
`http://localhost:5173/?gebaeude=1&datum=2026-10-14&von=09:00&bis=10:00&plaetze=8&tags=1,3&barrierefrei=1`.

| Parameter | Bedeutung |
|---|---|
| `gebaeude` | ID des Gebäudes |
| `datum` | Tag für das Zeitfenster (`JJJJ-MM-TT`, Kalendertag in Wien); ohne Angabe heute |
| `von`, `bis` | Zeitfenster in Wiener Zeit (`HH:MM`), nur gemeinsam; es bleiben Räume, die in dieser Zeit frei sind |
| `plaetze` | Mindestzahl an Sitzplätzen |
| `tags` | IDs der Ausstattungs-Tags, durch Komma getrennt; der Raum muss alle haben |
| `barrierefrei` | `1` = nur barrierefreie Räume |

Ein Klick auf einen Raum öffnet `/raeume/{id}`: Status jetzt mit Zeiten, Angaben, Zugangsart mit
Erklärung, Öffnungszeiten, „Jetzt buchen“ (Buchungsdialog ab jetzt plus Vorlauf, auf die
Viertelstunde aufgerundet, 30 bis 60 Minuten), „Zeit wählen“ und die Woche als Zeitplan. Der Vorlauf
folgt der Netzwerk-Regel: Nach dem Anmelden fragt der Dialog „Standort“ (als Simulation
gekennzeichnet, über den Header und im Buchungsdialog mit „Ändern“ jederzeit offen), ob das Gerät im
MCI-Netz eines Gebäudes ist. Ohne Wahl ist die App „nicht im MCI-Netz“ (60 Minuten,
`BOOKING_MIN_LEAD_MINUTES_REMOTE`); im Netz des Gebäudes reicht für dessen Räume die Gehzeit. Jede
Anfrage schickt die Wahl als Header `X-Simulated-Location: building:<id>` bzw. `remote`, die Zeitpläne
kennzeichnen freie Zeit vor dem frühesten Beginn als „erst ab … buchbar“. Im Betrieb erkennt das
MCI-Intranet den Standort selbst (Ausblick, ADR-006).
„Zurück zur Raumliste“ und Zurück im Browser führen zur Liste mit denselben Filtern; wer den Link
eines Raums geteilt bekommt, landet über „Zurück“ in der Liste ohne Filter.

## Türanzeige am Tablet

`/display/{id}` (z. B. http://localhost:5173/display/1) zeigt einen Raum als Türschild für ein Tablet
an der Tür: Raum, Status als Ampel über den ganzen Bildschirm, bis wann er gilt, die nächste Buchung
und den Tag. Die Seite braucht **keine Anmeldung** und zeigt keine Personendaten; sie fragt alle
15 Sekunden `GET /api/v1/display/rooms/{id}` ab, den einzigen öffentlichen Endpunkt der API neben
Login, Health und API-Doku. Admins finden den Link unten auf der Raumseite („Türanzeige öffnen“).
Einrichtung eines Tablets im Kiosk-Modus (Android, iPad), Datenschutz und Netz:
[docs/manual/tuerranzeige.md](docs/manual/tuerranzeige.md).

## Serienbuchungen

Lehrende und Mitarbeitende (Rolle User und Admin, nicht Students) buchen einen Raum jede Woche oder alle 2 Wochen,
höchstens 16 Wochen ab dem ersten Termin (`BOOKING_SERIES_MAX_WEEKS`), auch über die 30 Tage Vorlauf hinaus
(INT-93). Jeder gebuchte Termin ist eine normale Buchung unter „Meine Buchungen“ mit eigenem Check-in und Tür-PIN.
Termine, die nicht gehen (belegt, Limit, Öffnungszeit, Vorlauf), überspringt das Anlegen und nennt sie. Wer an zwei
Terminen hintereinander nicht eincheckt, verliert die übrigen: Der Freigabe-Job storniert sie und schickt einen
Hinweis. Vertrag, Regeln und Beispiele: [docs/serienbuchungen.md](docs/serienbuchungen.md), lebende Doku in Swagger
(Tag „Serien“). Die Oberfläche dazu kommt mit INT-94.

| Methode und Pfad | Zweck |
|---|---|
| `POST /api/v1/booking-series/preview` | Vorschau: jeder Termin mit Status `FREE`, `TAKEN` oder `NOT_POSSIBLE`, Grund und je Gruppe höchstens einem Vorschlag; bucht nichts |
| `POST /api/v1/booking-series` | Anlegen: bucht die Termine, die jetzt frei sind, und nennt die übrigen in `skipped`; ist keiner frei, 409 `SERIES_NOTHING_FREE` |
| `GET /api/v1/booking-series/{id}` | Serie mit jedem Termin (für die Person und die Verwaltung) |
| `DELETE /api/v1/booking-series/{id}?from=…` | Termine ab `from` stornieren, ohne `from` alle aktiven; einen einzelnen storniert weiter `DELETE /api/v1/bookings/{id}` |

## Benutzer-Manual

Das Manual für Nutzerinnen und Nutzer, Studierende und Admins steht in
[docs/manual/README.md](docs/manual/README.md), mit Kapiteln je Zielgruppe, der Türanzeige und
einer technischen Kurzspezifikation (Systemvoraussetzungen, Browser, Ports). Was es vor dem
Feature-Freeze noch nicht gibt (Buchen, Einchecken, Stornieren, Push, Statistik,
Türsystem-Simulator), steht dort als Platzhalter mit dem geplanten Ablauf.

```bash
cd frontend
npm run manual:screenshots   # Bilder nach docs/manual/bilder/ (Playwright, gegen E2E_BASE_URL)
npm run manual:pdf           # docs/manual/MCI-Raumbuchung-Manual.pdf, höchstens 20 Seiten
```

Die Bilder entstehen mit angehaltener Uhr (nächster Werktag, 09:50 Wiener Zeit) bei 1280 × 800
(Desktop) und 390 × 844 (Handy); vorher die Demo-Daten frisch anlegen (`docker compose down -v`).
Das Skript `e2e/manual/screenshots.spec.ts` hat eine eigene Konfiguration
(`playwright.manual.config.ts`) und läuft nicht mit `npm run e2e`. Einzelheiten und die Liste der
Platzhalter: Abschnitt „Für das Team“ in [docs/manual/README.md](docs/manual/README.md).

## Diagramme für Präsentation und Bericht

Anwendungsfälle je Rolle, Abläufe von der Buchung bis zur Freigabe je Zugangsart, Datenfluss,
Sonderfälle und die Entscheidungen in einfacher Sprache stehen in
[docs/diagrams/README.md](docs/diagrams/README.md) (INT-91). Quellen sind Mermaid-Dateien
(`*.mmd`), daraus entstehen SVG und PNG (16:9, je eine ganze Folie mit Titel). Mermaid ist keine
Abhängigkeit des Projekts; man installiert es einmal außerhalb des Repos. Playwright und die Schrift
kommen aus `frontend/node_modules`, also vorher einmal `npm ci` wie unter „Lokale Entwicklung“:

```bash
npm install --prefix <ordner-außerhalb> mermaid@11.17.2
cd frontend
npm ci
node scripts/render-diagrams.mjs --mermaid <ordner-außerhalb>/node_modules/mermaid/dist/mermaid.min.js
```

`npm test` prüft mit `scripts/diagrams.test.mjs`, dass jedes Bild zu seiner Quelle passt.

## Öffentliche Testinstanz

Für Tests von außen (Team, Testpersonen, Auftraggeber) läuft derselbe Stack unter
**https://mci-book.mg-srv-tst.de** (Demo-Konten wie oben). Er läuft auf einem eigenen Server hinter dessen
nginx: `deploy/nginx/compose.nginx.yml` (nur das Frontend auf `127.0.0.1`) und
`deploy/nginx/site.conf.example`, Anleitung [docs/deployment-eigener-server.md](docs/deployment-eigener-server.md).
Für eine leere VM ohne nginx (zum Beispiel Oracle Cloud „Always Free“) gibt es die Variante mit Caddy:
`deploy/oracle/`, Anleitung [docs/deployment-oracle.md](docs/deployment-oracle.md) (INT-100).
Lokal ändert sich nichts: `docker compose up` nutzt die Zusatzdateien nicht.

## Lokale Entwicklung

Voraussetzungen: Java 21 (oder neuer), Node 22, Docker Desktop (für die Datenbank und die Tests).

```bash
docker compose up -d postgres mailhog   # nur Datenbank und Mail starten
cd backend && ./mvnw spring-boot:run -Dspring-boot.run.profiles=dev  # Backend auf :8080 mit Demo-Daten
cd frontend && npm install && npm run dev # Frontend auf :5173, /api wird an :8080 weitergeleitet
```

Tests: `cd backend && ./mvnw verify` (Testcontainers, Docker muss laufen) und
`cd frontend && npm run lint && npm test`. Die E2E-Tests im Browser stehen im nächsten Abschnitt.
`npm test` lässt jede Testdatei zweimal laufen, als Gerät in Los Angeles und als Gerät in Tokio:
Die App rechnet Tage und Uhrzeiten fest in Wiener Zeit (`frontend/src/lib/zone.ts`), wie das
Backend, egal in welcher Zeitzone das Gerät läuft.

## Ohne Docker ausprobieren

Wer kein Docker hat (oder nur am Frontend arbeitet), startet die App mit einem Ersatz-Backend aus
dem Repo: `frontend/e2e/fake-api/`, ein Node-Server ohne zusätzliche Pakete. Er hat die Demo-Daten
des Seeds (dieselben Gebäude, Räume, Testnutzer und Buchungen rund um heute) und bildet die API mit
denselben Antworten, Regeln und Fehlermeldungen nach wie das Backend. Nur Node 22 und
`npm install` sind nötig.

```bash
cd frontend
npm run dev:fake         # Ersatz auf :8090, Vite wie gewohnt auf :5173; Strg+C beendet beides
npm run e2e:fake         # alle E2E-Tests gegen Ersatz und Vite auf freien Ports, danach beides beenden
npm run e2e:fake -- e2e/a11y.spec.ts --headed   # Argumente gehen an Playwright
```

Anmelden mit den Testnutzern oben. Alles liegt im Speicher: Ein Neustart gibt frische Demo-Daten.

| Variable | Standard | Bedeutung |
|---|---|---|
| `FAKE_API_APP_URL` | Adresse von Vite (aus `--port`/`--host`, sonst `http://localhost:5173`) | Wie `APP_PUBLIC_URL` im Backend: Adresse im Kalender-Abo-Link und in den Terminen. Für einen Test am iPhone die Adresse des Rechners im WLAN, etwa `http://192.168.0.10:5173`, und Vite mit `-- --host` starten. Bei `e2e:fake` immer das Vite des Laufs |
| `FAKE_API_PORT` | `8090` | Port des Ersatzes bei `dev:fake` (bei `e2e:fake` ein freier Port) |
| `FAKE_API_NOW` | echte Zeit | Uhr des Ersatzes ab diesem Zeitpunkt, z. B. `2026-10-26T09:50` (Wiener Zeit) oder mit Zone; sie läuft von dort weiter. Hilft abends und am Wochenende, wenn alle Räume geschlossen sind |
| `FAKE_API_PUSH` | an | `off`: wie ein Backend ohne VAPID-Schlüssel (`enabled = false`, keine Erinnerungen auf dem Gerät, nur die Glocke) |

Was er kann: Anmeldung, Raumsuche mit Status, Raumseite, Timelines, Türanzeige, Verwaltung
(Gebäude, Stockwerke, Räume, Tags) und die Buchungs-API von INT-24 und INT-26 (anlegen mit allen
Regeln, Standort aus dem Header `X-Simulated-Location` wie das Backend (INT-29), Meine Buchungen mit
Zutritt, Stornieren, Auschecken, Admin-Liste). Neue Buchungen stehen
sofort in Status, Timelines und Türanzeige; Tür-PIN, Beispiel-Boxcodes und `GET /bookings/{id}` wie
seit INT-35; der Türsystem-Simulator (INT-36, `e2e/fake-api/door.cjs`); Geräte mit
Lüftungsschalter und Ereignislog (INT-38, `e2e/fake-api/devices.cjs`; die Simulation bestätigt
jeden Befehl sofort, abgeglichen wird bei jeder Anfrage an Geräte oder Log statt im Takt eines
Jobs). Die Statistik (`GET /admin/stats` und CSV, INT-39) steht in `stats.cjs`, mit denselben
Parametern, Prüfungen und Regeln, aber mit erfundenen Zahlen: eine feste, gewürfelte Vergangenheit
je Raum und Tag (gleicher Zeitraum, gleiche Zahlen), nicht die Buchungen im Speicher.
Alternativvorschläge in den 409 und `GET /bookings/alternatives` wie seit INT-25
(`e2e/fake-api/alternatives.cjs`; die Regeln von `POST /bookings` stehen einmal in
`booking-rules.cjs`, Anlegen und Vorschläge nutzen dieselben); Serienbuchungen unter
`/api/v1/booking-series` (Vorschau, Anlegen, Lesen, Stornieren ab einem Termin) nach dem Vertrag
von INT-93 (`e2e/fake-api/series.cjs`, `docs/serienbuchungen.md`), ohne Auto-Storno. Vom
Freigabe-Job (INT-30) nur die Freigabe abgelaufener Reservierungen beim Buchen, keinen Lauf im
Takt. Für Tests gibt
es außerhalb von `/api` eine Steuerung, die die App nie erreicht: `POST /__fake/reset` (frische
Daten), `GET /__fake/clock` (Uhr des Ersatzes) und `POST /__fake/bookings` (Buchung ohne
Regelprüfung, etwa eine laufende eingecheckte); `e2e:fake` gibt die Adresse als `E2E_FAKE_API_URL`
an die Tests.

Benachrichtigungen (INT-34, `push.cjs`): öffentlicher VAPID-Schlüssel (ohne privaten Teil, verschickt
wird nichts), Subscriptions speichern und löschen, In-App-Liste mit Gelesen-Status. Erinnerungen vor
Beginn und vor Ablauf der Frist, „Buchung freigegeben“ und „Buchung beendet“ entstehen wie beim Job
des Backends, nur bei jeder Abfrage der Liste statt im Takt: Wer mit „Jetzt buchen“ in wenigen
Minuten bucht, sieht die Erinnerung in der Glocke. Steuerung: `POST /__fake/notifications` (Eintrag
anlegen) und `GET /__fake/push/subscriptions`. Im Entwicklungsserver gibt es keinen Service Worker;
Push selbst prüft `npm run e2e:pwa` gegen den Build (Abschnitt „E2E-Tests“).

Nutzerverwaltung und Passwort (INT-14, `users.cjs`): Konten unter `/api/v1/admin/users` mit Suche,
Filtern und Seiten, Anlegen, Ändern, Deaktivieren (storniert die aktiven Buchungen der Person) und
Aktivieren, dazu `POST /api/v1/me/password`, mit denselben Prüfungen, Schutzregeln und Meldungen wie
das Backend. Jedes Konto hat sein eigenes Passwort; ein Token trägt Rolle, Passwortstand (`pwv`) und
Sitzungsstand (`sv`) und gilt wie im Backend nicht mehr, sobald das Konto deaktiviert ist oder sich
Rolle, Passwort oder Sitzungsstand geändert haben.

Der Ersatz ersetzt das Backend nicht. Quelle der Wahrheit bleibt `backend/`: Wer dort eine Regel,
ein DTO oder eine Meldung ändert, zieht sie in `frontend/e2e/fake-api/server.cjs` bzw. im Modul dazu
nach (`push.cjs`, `users.cjs`; Demo-Daten in `seed.cjs`). Vor dem Merge laufen die E2E-Tests weiterhin auch gegen Docker Compose (`npm run e2e`).

## E2E-Tests (Playwright mit axe-core)

Die Tests in `frontend/e2e/` steuern einen echten Browser durch die Hauptflüsse und prüfen jede
Hauptseite mit [axe-core](https://github.com/dequelabs/axe-core) auf WCAG 2.2 AA (Regeln für 2.0,
2.1 und 2.2, Stufe A und AA). Jeder Verstoß lässt den Test scheitern; die Meldung nennt Regel,
Gewichtung, betroffenes Element und den Link zur Erklärung. Die Tests laufen gegen die laufende App
mit den Demo-Daten aus dem Seed (Profil `dev`, siehe „Testnutzer und Demo-Daten“).

```bash
docker compose up -d --build   # Stack mit Demo-Daten starten
cd frontend
npm run e2e                    # alle Tests gegen http://localhost:5173
npx playwright show-report     # HTML-Report ansehen (liegt in frontend/playwright-report/)
npx playwright test e2e/a11y.spec.ts --headed   # einzelne Datei, Browser sichtbar
```

Ohne Docker: `npm run e2e:fake` startet Ersatz-Backend und Vite selbst (siehe „Ohne Docker
ausprobieren“).

PWA gegen den Build (INT-34): `npm run e2e:pwa` baut die App, startet `vite preview` auf Port 5211
(`E2E_PWA_PORT`) und prüft mit Chrome und dem DevTools-Protokoll, was früher die Kategorie „PWA“ von
Lighthouse prüfte (die gibt es in aktuellen Versionen nicht mehr): Manifest ohne Fehler,
installierbar (`Page.getInstallabilityErrors` leer, eigenes Chrome-Profil statt Inkognito), Service
Worker übernimmt sofort, App-Hülle im Cache und keine API-Antworten, eine neue Version übernimmt den
offenen Tab ohne Warten (der Test ändert dafür kurz `dist/sw.js`), ohne Netz App-Hülle bzw.
Ersatzseite `offline.html`, Push mit Titel, Text und Ziel (zugestellt über das DevTools-Protokoll),
Tipp auf die Mitteilung öffnet die Buchung. Ohne Backend; Anfragen an `/api` beantwortet der Test.

Lokal nutzt Playwright das installierte Google Chrome; ein eigener Browser-Download ist nicht nötig.
Wer kein Chrome hat: einmal `npx playwright install chromium`, dann mit `E2E_BROWSER_CHANNEL=chromium`.

| Variable | Standard | Bedeutung |
|---|---|---|
| `E2E_BASE_URL` | `http://localhost:5173` | Adresse des Frontends (Compose; `npm run dev` nutzt denselben Port) |
| `E2E_BROWSER_CHANNEL` | lokal `chrome`, in der CI `chromium` | `chrome` = installiertes Chrome, `msedge` = Edge, `chromium` = Chromium von Playwright |
| `E2E_PASSWORD` | Passwort der Testnutzer | Zugangsdaten, falls die Umgebung andere hat |
| `E2E_ADMIN_EMAIL`, `E2E_USER_EMAIL`, `E2E_STUDENT_EMAIL` | `admin@…`, `lena@…`, `sara@demo.mci.local` | Testnutzer je Rolle |
| `E2E_FAKE_API_URL` | nur bei `npm run e2e:fake` gesetzt | Adresse des Ersatz-Backends, für dessen Steuerung unter `/__fake` |

| Datei | Was geprüft wird |
|---|---|
| `login.spec.ts` | Anmelden über das Formular für Admin, Mitarbeitende und Studierende, Bereiche je Rolle, Abmelden über die Seite „Konto“ („Zurück“ führt nicht wieder hinein), falsches Passwort |
| `users.spec.ts` | Nutzerverwaltung und Passwort ändern (INT-14): Admin legt ein Konto an, die Person meldet sich an und ändert ihr Passwort; Deaktivieren beendet die Sitzung sofort, ein beendetes Token gilt auch nach dem Wiederaktivieren nicht; nur den Status ändern; Filter und E-Mail-Regel wie im Backend; Konto mit der Tastatur; Konto-Link mit Akzentbalken (auch im Kontrastmodus); axe auf Liste, Formular, Rückfrage und Konto; 320 px ohne seitliches Scrollen |
| `header.spec.ts` | Gemeinsamer Header (INT-14 mit INT-29 und INT-34): für Admin und Mitarbeitende bei 320, 375, 768, 1024 und 1280 px auf Räume, Meine Buchungen, Verwaltung und Konto kein seitliches Scrollen, Titel am Handy in einer Zeile, jedes Bedienelement im Bild und im Seitenrahmen, rechts Standort (ab 768 px), Glocke, Konto, kein „Abmelden“, Name ab 1024 px ungekürzt; am Handy der Titel neben Glocke und Konto und die Uhr genau ab 360 px (320 bis 767 px); 320 px mit 150 und 200 % Schrift (Titel in eigener Zeile), dabei kein Fokus beim Rückwärtsgehen (Konto, Meine Buchungen, Alle Buchungen), nicht die Überschrift nach „Zeit wählen“ und kein Toast unter dem höheren Header; Tab-Reihenfolge mit Fokusrahmen (Desktop und Handy); Seite „Konto“: „Abmelden“ (Sitzung und Standort weg, „Zurück“), „Standort ändern“ ändert Header, Seite und `X-Simulated-Location` der nächsten Anfrage; axe bei 1280 und 320 px |
| `room-booking.spec.ts` | Raum mit Filtern suchen, Raumseite, „Jetzt buchen“ und „Zeit wählen“ öffnen den Buchungsdialog vorausgefüllt; ohne Wahl schlägt „Jetzt buchen“ ab jetzt plus 60 Minuten vor (nicht im MCI-Netz), nach „Ändern“ und „Im MCI-Netz von MCI I“ im Standort-Dialog rückt der Vorschlag auf die Gehzeit nach. Buchen mit „Jetzt buchen“ bis zur Bestätigung mit Zugang und Check-in-Frist (mit axe), danach steht die Buchung im Plan und unter „Meine Buchungen“, Reiter „Kommend“, mit Zeit, Raum, Zutritt und Check-in-Fenster; ein Konflikt (jemand bucht dieselbe Zeit über die API, die Seite weiß es noch nicht) zeigt die Alternativen des Servers in drei Gruppen (mit axe), ein Tipp übernimmt die Zeit; ein Tipp auf einen größeren Raum wechselt den Dialog dorthin, gebucht wird dort mit Tür-PIN in der Bestätigung, derselbe PIN steht unter „Meine Buchungen“ (mit axe, INT-25, INT-27). Die Tests buchen am nächsten Werktag und stornieren ihre Buchungen am Ende wieder. Einchecken und Auschecken stehen als `test.fixme` bereit, bis es den Check-in gibt (INT-31, INT-32) |
| `location.spec.ts` | Standort beim Start (INT-29): Pop-up nach dem Anmelden mit dem Schild „Simulation“ (axe), Wahl „Im MCI-Netz von MCI I“, danach kein Pop-up mehr im Tab, „Jetzt buchen“ ab der Gehzeit bucht mit `X-Simulated-Location: building:<id>` (als Sara in I-1.10 Fokus, storniert am Ende); „Nicht im MCI-Netz“: Vorschlag und Satz zum Plan mit 60 Minuten, freie Zeit davor „erst ab 11:00 buchbar“ öffnet nichts (Enter und Klick), Neuladen fragt nicht, Ändern über den Header mit Fokus zurück; am Handy (375 px) axe auf dem offenen Dialog, danach Fokus auf dem Inhalt und die Ansage im Header (dort keine Schaltfläche, INT-14), Ändern über die Seite „Konto“ mit Fokus zurück auf „Standort ändern“ |
| `my-bookings.spec.ts` | „Meine Buchungen“ (INT-28): Lena bucht über die API einen Raum an einem Werktag ab übermorgen, storniert ihn auf der Seite nur mit der Tastatur (Escape bricht ab und gibt den Fokus zurück, Enter, Tab, Enter), danach steht er unter „Vergangen“ als storniert und ist auf dem Server CANCELLED. Auschecken mit Rückfrage läuft nur gegen das Ersatz-Backend (`npm run e2e:fake`), weil es eine eingecheckte Buchung nur über dessen Steuerung gibt (Check-in fehlt, INT-31); gegen Compose wird der Test übersprungen |
| `series.spec.ts` | Serienbuchungen (INT-94): Lena bucht vier Wochen in IV-1.02 Besprechung, den dritten Termin hat vorher die Verwaltung über die API gebucht; „Jede Woche“ und „Bis“ mit der Tastatur, die Terminliste zeigt 3 × „Frei“ und 1 × „Belegt“ mit Grund und Vorschlag (axe), die Live-Region sagt die Zahlen, „3 Termine buchen“ mit Enter, das Ergebnis nennt den übersprungenen Termin in der Live-Region (axe), „Meine Buchungen“ zeigt das Schild „Serie“ mit „Termin 1 von 4“ und den Hinweis zum Auto-Storno (axe). Sara (Studentin) sieht „Wiederholen“ nicht, die API antwortet ihr 403. „Diesen und alle folgenden“ im Stornodialog (axe) storniert zwei von drei Terminen, nur mit der Tastatur. Terminliste bei 320 px mit 100, 150 und 200 % Schrift ohne seitliches Scrollen. Die Tests stornieren ihre Serien am Ende über die API |
| `admin-room.spec.ts` | Admin legt in der Verwaltung einen Raum an, er steht in der Raumliste, danach deaktiviert er ihn |
| `long-names.spec.ts` | Ein Tag mit 50 Zeichen ohne Leerzeichen: Löschdialog und Umbenennen bei 320 px ohne seitliches Scrollen, „Speichern“ ab 768 px neben dem Feld, Chip in Filterspalte und Filter-Sheet; ein Raum mit langem Code ohne Leerzeichen (Raumseite, Zeitplan als Raster und Liste bei 320 und 390 px) und mit 99 Zeichen auf der Türanzeige (quer und hoch kein Scrollen, „Heute“ sichtbar); Raumseite bei 1024 und 1280 px mit langer Ausstattung (die Angabe bricht um, nichts scrollt seitlich); ein Gebäudename mit 99 Zeichen im Standort-Dialog, im Buchungsdialog und nach einer 409 ohne Vorschläge im Link „Größere Räume im …“ bei 320 px (INT-25). Legt zwei Tags und einen Raum an; die Tags werden gelöscht, der Raum deaktiviert |
| `time-fields.spec.ts` | Zeitfelder in Chrome mit englischer Oberfläche (`--lang=en-US`, Format „07:00 AM“): Von/Bis in der Filterspalte und die Öffnungszeiten im Gebäudeformular (1280 und 320 px) sind mindestens so breit wie ihr Inhalt, „AM“/„PM“ wird nicht abgeschnitten |
| `timeline-phone.spec.ts` | Belegung am Handy (375 px, Touch): Die Beschriftung eines Blocks, der unter den Zeilenköpfen beginnt, bleibt daneben sichtbar (die Buchung ergänzt der Test in der Antwort des Servers) |
| `keyboard.spec.ts` | Bedienung nur mit der Tastatur (INT-46): der ganze Weg ohne Maus (Skip-Link, Filter, „Filter zurücksetzen“ lässt den Fokus im ersten Feld, Raumzeile, „Jetzt buchen“ und Escape zurück auf die Schaltfläche, „Zeit wählen“, Viertelstunde im Raster mit Enter (vor dem frühesten Beginn sagt Enter nur, ab wann es geht, INT-29), Escape zurück in die Zelle); „12“ ohne Pause in „Sitzplätze mindestens“ tippen, Feld und Adresse behalten beide Ziffern; Raumformular der Verwaltung mit Tab durchlaufen, jedes Feld bleibt mit Fokus sichtbar, Escape führt zurück zur Zeile; Filterspalte bei 150 % Zoom (1280 × 560, Faktor 1,5): die unteren Filter bleiben mit Fokus sichtbar; Tags anlegen, umbenennen und löschen mit Rückfrage, Tab nach der letzten Schaltfläche landet nicht im Hinweis (Toast). Legt einen Tag `E2E…` an und löscht ihn wieder |
| `forced-colors.spec.ts` | Kontrastmodus, im Browser emuliert (`forced-colors: active`): Raster der Raumseite ohne Strichellinien, Buchungsdialog mit Rahmen, gewählter Tag-Chip lesbar (keine Fläche des Browsers hinter dem Text), gewählter Reiter in „Meine Buchungen“ mit Balken |
| `notifications.spec.ts` | Benachrichtigungen (INT-34) als Max: Glocke mit „2 ungelesen“, Liste (mit axe), beim Öffnen auf dem Server gelesen, ein Eintrag führt zu „Meine Buchungen“, Reiter „Aktuell“, Fokus auf dem Inhalt (nur gegen das Ersatz-Backend, weil Einträge über dessen Steuerung entstehen). Erinnerungen: beim Laden keine Abfrage des Browsers, nach der Erklärung auf Klick, Subscription beim Backend gespeichert (204) und beim Abmelden mit dem alten Token gelöscht (204); Service Worker und PushManager sind im Test ersetzt. iPhone in Safari (390 px): Hinweis „Zum Home-Bildschirm hinzufügen …“, schließen bleibt nach dem Neuladen, in der installierten App kein Hinweis. Ohne VAPID-Schlüssel auf dem Server werden die Tests mit Erinnerungen übersprungen |
| `student-rooms.spec.ts` | Studierende sehen nur Räume mit Student-Flag: Liste, Belegung, direkter Link; die Verwaltung ist für sie gesperrt (Oberfläche und API) |
| `statistics.spec.ts` | Statistik (INT-40) als Admin: Kennzahlen, Balken und Linie gezeichnet, Raster der Stoßzeiten, Top/Flop; jedes Diagramm auf „Tabelle“ umgeschaltet; „CSV herunterladen“ liefert `statistik_<von>_<bis>.csv` mit BOM; Schnellwahl, Zeiteinheit und Gebäude stehen in der Adresse und gelten nach Neu laden; bei 375 und 320 px Abschnitte untereinander, die Zeitreihe je Tag scrollt in ihrem Kasten, die Seite nicht seitlich; axe mit Diagrammen und mit Tabellen |
| `a11y.spec.ts` | axe auf Anmeldung, Räume (Liste und Belegung), Raumseite mit Buchungsdialog, Meine Buchungen (Reiter Aktuell, Kommend mit einer eigenen Buchung, Rückfrage zum Stornieren offen, Vergangen), Verwaltung (Gebäude & Räume mit offenem Raumformular, Tags, Alle Buchungen mit offener Rückfrage), Statistik, „Seite nicht gefunden“, „Kein Zugriff“ (Studierende in der Verwaltung); Räume zusätzlich bei 768 px (eine Spalte, Filter im Sheet), Anmeldung, Räume, Raumseite, Meine Buchungen und Verwaltung (Raumformular, Alle Buchungen) zusätzlich bei 375 px |

Gut zu wissen:

- Die Tests verlassen sich auf die Namen aus dem Seed (`frontend/e2e/support/seed.ts`). Ändert sich
  `DemoDataSeeder`, dort nachziehen.
- `signIn` und `signInWithForm` legen vorher „nicht im MCI-Netz“ in den sessionStorage, damit der
  Standort-Dialog nach dem Anmelden (INT-29) die Seiten nicht verdeckt; mit `{ location: 'ask' }`
  fragt er (nur `location.spec.ts`). `simulateMciNetwork` setzt stattdessen ein Gebäude.
- Der Admin-Test legt je Lauf einen Raum `E2E-… Testraum` im MCI I an und deaktiviert ihn am Ende
  (gelöscht wird nie). Deaktivierte Räume sieht nur die Verwaltung; `docker compose down -v` setzt
  die Datenbank zurück. `long-names.spec.ts` und `keyboard.spec.ts` legen je einen Tag `E2E…` an und
  löschen ihn am Ende wieder.
- `my-bookings.spec.ts` und `a11y.spec.ts` buchen für Lena über die API je einen Raum an einem
  Werktag in den nächsten Tagen (IV-0.04, abends bzw. nachmittags) und stornieren ihn am Ende; gegen
  eine bleibende Datenbank bleiben diese Buchungen als storniert stehen. Reste eines abgebrochenen
  Laufs (aktive Buchung im selben Zeitraum) storniert der nächste Lauf vorher.
- `series.spec.ts` legt für Lena Serien in IV-1.02 Besprechung an (ab dem nächsten Werktag, 20:00
  und 21:00) und storniert sie am Ende über `DELETE /api/v1/booking-series/{id}`. Gegen Compose läuft
  die Datei erst mit dem Backend von INT-93; bis dahin nur gegen das Ersatz-Backend.
- Einige Tests halten die Uhr im Browser auf dem nächsten Werktag um 09:50 an, damit die
  Öffnungszeiten passen und „Jetzt buchen“ zu jeder Tageszeit geht (`e2e/support/clock.ts`).
- Alle Tests laufen im Projekt `wien` (Browser in Europe/Vienna wie am MCI), der Suchablauf aus
  `room-booking.spec.ts` zusätzlich im Projekt `los-angeles`: Rechnet die App in der Zeitzone des
  Geräts statt in Wiener Zeit, schlägt er dort fehl.
- In der CI: Die Vorlage `docs/ci/e2e.yml` startet den Stack mit Docker Compose, lässt die Tests
  mit Chromium laufen und legt den HTML-Report als Artefakt `playwright-report` ab. Sie ist noch nicht
  aktiv: Wo und wann sie läuft, entscheidet das Team mit INT-9 (siehe Kopf der Datei).

## Konfiguration

```bash
cp .env.example .env
```

Danach die Werte in `.env` anpassen (Passwörter, Schlüssel). `.env` wird nie eingecheckt.

### Buchungsregeln

Alle optional; ohne Angabe gelten die Standardwerte (`backend/src/main/resources/application.yml`, Bedeutung in
CLAUDE.md „Konfigurationsparameter“). Die Regeln des Buchens spiegelt das Frontend in `frontend/src/booking/rules.ts`;
`rules.backend.test.mjs` vergleicht sie mit `application.yml`.

| Variable | Parameter | Standard | Bedeutung |
|---|---|---|---|
| `BOOKING_CHECKIN_WINDOW_MINUTES` | `booking.checkin-window-minutes` | 5 | Frist für den Check-in ab Beginn |
| `BOOKING_REMINDER_BEFORE_START_MINUTES` | `booking.reminder-before-start-minutes` | 5 | Erinnerung vor Beginn |
| `BOOKING_REMINDER_BEFORE_DEADLINE_MINUTES` | `booking.reminder-before-deadline-minutes` | 2 | Erinnerung vor Ablauf des Check-ins |
| `BOOKING_MAX_PARALLEL_PER_USER` | `booking.max-parallel-per-user` | 2 | gleichzeitig aktive Buchungen pro Konto und Zeitpunkt |
| `BOOKING_MAX_DURATION_MINUTES` | `booking.max-duration-minutes` | 240 | längste Buchung |
| `BOOKING_MAX_ADVANCE_DAYS` | `booking.max-advance-days` | 30 | wie weit voraus gebucht werden kann (bei Serien der erste Termin) |
| `BOOKING_SERIES_MAX_WEEKS` | `booking.series-max-weeks` | 16 | längste Serie ab dem ersten Termin (16 Wochen: höchstens 16 bzw. 8 Termine, INT-93) |
| `BOOKING_MIN_LEAD_MINUTES_REMOTE` | `booking.min-lead-minutes-remote` | 60 | Vorlauf, wenn das Gerät nicht im MCI-Netz ist |
| `BOOKING_RELEASE_JOB_INTERVAL_SECONDS` | `booking.release-job-interval-seconds` | 30 | Takt des Freigabe-Jobs (auch Auto-Storno der Serien) |

### KNX-Demo: Licht über den Raspberry Pi

Ohne weitere Einstellung sind alle Geräte (Tür, Licht, Lüftung) simuliert. Für die Hardware-Demo schaltet
das Backend das Licht **eines** Raums über den Raspberry Pi und KNX (INT-89); Tür, Lüftung und alle anderen
Räume bleiben Simulation.

- **Demoraum:** `I-0.12 Besprechung` (MCI I, Erdgeschoss, Zugangsart DIGITAL, für Studierende buchbar) aus
  den Demo-Daten. Bei frischer Datenbank hat er die ID `1`; prüfen mit `GET /api/v1/rooms` in Swagger.
- **Netz:** Laptop `10.0.0.11` und Pi `10.0.0.12` direkt per LAN-Kabel (Details in `TASKS.md` unter INT-89).
- **Einschalten** in `.env`, danach `docker compose up -d --build backend`:

  ```bash
  DEVICES_KNX_ENABLED=true
  DEVICES_KNX_ROOM_ID=1
  # DEVICES_KNX_BASE_URL=http://10.0.0.12:8080
  ```

- **Ablauf:** In diesem Raum buchen und einchecken → Licht an; auschecken → Licht aus (Tür und Lüftung
  simuliert, Lüftung mit 10 Minuten Nachlauf). Zustand: `GET /api/v1/rooms/{id}/devices` (`reported` ist die
  Rückmeldung des Aktors auf 1/1/2), Verlauf: `GET /api/v1/admin/devices/events`.
- Gibt es den Raum nicht oder ist er nicht DIGITAL, startet das Backend nicht und nennt den Grund im Log.
  Ist der Pi nicht erreichbar, klappen Buchen und Einchecken trotzdem; der Befehl wird alle 30 s wiederholt.
- Mit dem echten Pi noch nicht getestet (INT-92).

### Kalenderexport (ICS)

Unter „Meine Buchungen“ gibt es je kommende Buchung „Zum Kalender hinzufügen“ (`GET /api/v1/bookings/{id}.ics`)
und unten das Kalender-Abo: einen persönlichen Link (`GET /api/v1/bookings/me.ics?token=…`), den Outlook, Google
und Apple Kalender ohne Anmeldung abholen (INT-41). Der Link entsteht aus der öffentlichen Adresse der App:

```bash
APP_PUBLIC_URL=https://raumbuchung.example.org   # Standard http://localhost:5173
```

- Die Adresse muss von dort erreichbar sein, wo der Kalender abholt. Google Kalender und Outlook im Web holen das
  Abo von ihren Servern ab: nur mit einer Adresse aus dem Internet (HTTPS, etwa per Tunnel; mit dem Ersatz-Backend
  `npm run dev:fake` zeigt der Tunnel auf den Port des Ersatzes, nicht auf Vite, das fremde Hostnamen mit 403
  ablehnt, siehe Checkliste in TASKS.md INT-41). Apple Kalender und
  Outlook holen es vom Gerät: `localhost` geht nur am selben Rechner; für ein iPhone oder iPad die Adresse des
  Rechners im WLAN (z. B. `http://192.168.0.10:5173`). Die UID der Termine hängt nicht an dieser Adresse.
- Gespeichert ist nur ein Hash des Schlüssels im Link (`calendar_feed`, V7). Der Schlüssel steht in der Adresse:
  Das nginx des Frontends schreibt sie nicht ins Zugriffslog (`frontend/nginx.conf`); ein weiterer Proxy davor
  (TLS) muss das genauso halten.
- `CALENDAR_FEED_PAST_DAYS` (Standard 30): so viele Tage zurück enthält das Abo noch vergangene Buchungen.

### Web Push (Erinnerungen und Hinweise)

Ohne Einstellung stehen Erinnerungen und Hinweise nur in der App (`GET /api/v1/notifications`). Für Web Push
einmalig ein VAPID-Schlüsselpaar erzeugen und in `.env` eintragen, danach `docker compose up -d --build backend`:

```bash
npx web-push generate-vapid-keys
```

```bash
VAPID_PUBLIC_KEY=<Public Key>
VAPID_PRIVATE_KEY=<Private Key>
VAPID_SUBJECT=mailto:<Kontaktadresse>
```

- Das Paar danach nicht mehr wechseln: Geräte, die mit dem alten Schlüssel abonniert haben, bekommen sonst nichts.
- Verschickt werden: Erinnerung 5 Minuten vor Beginn, Erinnerung 2 Minuten vor Ablauf des Check-ins (nur ohne
  Check-in), Hinweis bei Freigabe (No-Show), Hinweis bei Ende (Schlüsselbox: „Schlüssel zurücklegen“), Hinweis,
  wenn die Verwaltung eine Buchung storniert. Jede Nachricht pro Buchung höchstens einmal.
- iOS stellt Push nur zu, wenn die App zum Home-Bildschirm hinzugefügt ist (installierte PWA).
- In der App (INT-34): Glocke im Header → „Erinnerungen aktivieren“ (auch nach dem Buchen angeboten); der
  Browser fragt erst nach diesem Klick. Abmelden entfernt die Subscription des Geräts. Push braucht HTTPS (oder
  `localhost`) und den gebauten Service Worker; im Entwicklungsserver (`npm run dev`) gibt es keinen.

## Architekturentscheidungen (ADRs)

Warum das System so gebaut ist, steht in [docs/adr/](docs/adr/README.md): ein Architecture Decision
Record pro Entscheidung, je eine Seite mit Kontext, Entscheidung, Alternativen, Konsequenzen und
Quellen, im Index mit Status (Vorgeschlagen, Angenommen, Ersetzt). Neue Entscheidung → neues ADR
im selben Pull Request; Vorlage: [docs/adr/vorlage.md](docs/adr/vorlage.md).

## Arbeitsweise

- Hauptbranch ist `main`; Änderungen nur über Pull Request in Gitea mit Review durch eine zweite Person.
- Pro Story ein Branch, z. B. `vorname/int-7-spring-boot-skeleton`.
- Commit-Nachrichten: `Part of INT-xx: …`, im letzten Commit `Fixes INT-xx: …`.
