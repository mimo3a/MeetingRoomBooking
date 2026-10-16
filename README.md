# MeetingRoomBooking

Buchungssystem für Meetingräume am MCI (Integratives Gesamtprojekt, WS 2026/27).
Scope, Entscheidungen und Technik stehen in [CLAUDE.md](CLAUDE.md).

## Projektstruktur

| Ordner / Datei | Inhalt |
|---|---|
| `backend/` | Spring Boot (Java 21, Maven), REST-API unter `/api/v1` |
| `frontend/` | React + TypeScript + Vite, PWA |
| `docs/` | Analyse, ADRs (`docs/adr/`), Bericht und [Benutzer-Manual](docs/manual/README.md) (`docs/manual/`); WCAG-Prüfprotokoll (`docs/wcag-pruefung.md`), Checkliste für Screenreader und Demo „Bedienung ohne Maus“ |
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

Alle Testnutzer haben das Passwort `demo1234` (**nur für die Entwicklung**):

| Rolle | E-Mail |
|---|---|
| Admin | `admin@demo.mci.local` |
| User | `lena@demo.mci.local`, `max@demo.mci.local` |
| Student | `sara@demo.mci.local`, `tom@demo.mci.local` |

## Raumliste und Filter-Links

Die Startseite nach dem Login zeigt alle Räume, die die angemeldete Rolle buchen darf, mit Status
(frei, reserviert, belegt), Sitzplätzen, Ausstattung und Gehzeit, geordnet in aufklappbaren Bereichen
nach Gebäude und Stockwerk (ohne Filter zugeklappt, mit Filter aufgeklappt; „Alle aufklappen“ und „Alle zuklappen“ schalten alles um). Die Liste lädt alle 15 Sekunden
und beim Zurückkehren ins Fenster neu. Am Handy öffnet die Schaltfläche „Filter“ die Filter.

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
Erklärung, Öffnungszeiten, „Jetzt buchen“ (Buchungsdialog ab der nächsten Viertelstunde, 30 bis
60 Minuten; Absenden geht erst mit der Buchungs-API), „Zeit wählen“ und die Woche als Zeitplan.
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

Lokal nutzt Playwright das installierte Google Chrome; ein eigener Browser-Download ist nicht nötig.
Wer kein Chrome hat: einmal `npx playwright install chromium`, dann mit `E2E_BROWSER_CHANNEL=chromium`.

| Variable | Standard | Bedeutung |
|---|---|---|
| `E2E_BASE_URL` | `http://localhost:5173` | Adresse des Frontends (Compose; `npm run dev` nutzt denselben Port) |
| `E2E_BROWSER_CHANNEL` | lokal `chrome`, in der CI `chromium` | `chrome` = installiertes Chrome, `msedge` = Edge, `chromium` = Chromium von Playwright |
| `E2E_PASSWORD` | Passwort der Testnutzer | Zugangsdaten, falls die Umgebung andere hat |
| `E2E_ADMIN_EMAIL`, `E2E_USER_EMAIL`, `E2E_STUDENT_EMAIL` | `admin@…`, `lena@…`, `sara@demo.mci.local` | Testnutzer je Rolle |

| Datei | Was geprüft wird |
|---|---|
| `login.spec.ts` | Anmelden über das Formular für Admin, Mitarbeitende und Studierende, Bereiche je Rolle, Abmelden, falsches Passwort |
| `room-booking.spec.ts` | Raum mit Filtern suchen, Raumseite, „Jetzt buchen“ und „Zeit wählen“ öffnen den Buchungsdialog vorausgefüllt. Buchen, Einchecken und Auschecken stehen als `test.fixme` bereit (in einem eigenen Raum), bis es die Buchungs-API gibt (INT-24, INT-26, INT-27, INT-31, INT-32) |
| `admin-room.spec.ts` | Admin legt in der Verwaltung einen Raum an, er steht in der Raumliste, danach deaktiviert er ihn |
| `long-names.spec.ts` | Ein Tag mit 50 Zeichen ohne Leerzeichen: Löschdialog und Umbenennen bei 320 px ohne seitliches Scrollen, „Speichern“ ab 768 px neben dem Feld |
| `time-fields.spec.ts` | Zeitfelder in Chrome mit englischer Oberfläche (`--lang=en-US`, Format „07:00 AM“): Von/Bis in der Filterspalte und die Öffnungszeiten im Gebäudeformular (1280 und 320 px) sind mindestens so breit wie ihr Inhalt, „AM“/„PM“ wird nicht abgeschnitten |
| `timeline-phone.spec.ts` | Belegung am Handy (375 px, Touch): Die Beschriftung eines Blocks, der unter den Zeilenköpfen beginnt, bleibt daneben sichtbar (die Buchung ergänzt der Test in der Antwort des Servers) |
| `keyboard.spec.ts` | Bedienung nur mit der Tastatur (INT-46): der ganze Weg ohne Maus (Skip-Link, Filter, „Filter zurücksetzen“ lässt den Fokus im ersten Feld, Raumkarte, „Jetzt buchen“ und Escape zurück auf die Schaltfläche, „Zeit wählen“, Viertelstunde im Raster mit Enter, Escape zurück in die Zelle); „12“ ohne Pause in „Sitzplätze mindestens“ tippen, Feld und Adresse behalten beide Ziffern; Raumformular der Verwaltung mit Tab durchlaufen, jedes Feld bleibt mit Fokus sichtbar, Escape führt zurück zur Zeile; Filterspalte bei 200 % Zoom (960 × 475, Faktor 2): die unteren Filter bleiben mit Fokus sichtbar; Tags anlegen, umbenennen und löschen mit Rückfrage, Tab nach der letzten Schaltfläche landet nicht im Hinweis (Toast). Legt einen Tag `E2E…` an und löscht ihn wieder |
| `forced-colors.spec.ts` | Kontrastmodus, im Browser emuliert (`forced-colors: active`): Raster der Raumseite ohne Strichellinien, Buchungsdialog mit Rahmen |
| `student-rooms.spec.ts` | Studierende sehen nur Räume mit Student-Flag: Liste, Belegung, direkter Link; die Verwaltung ist für sie gesperrt (Oberfläche und API) |
| `a11y.spec.ts` | axe auf Anmeldung, Räume (Liste und Belegung), Raumseite mit Buchungsdialog, Meine Buchungen, Verwaltung (Gebäude & Räume mit offenem Raumformular, Tags), Statistik, „Seite nicht gefunden“, „Kein Zugriff“ (Studierende in der Verwaltung); Räume zusätzlich bei 768 px, Anmeldung, Räume, Raumseite, Meine Buchungen und Verwaltung zusätzlich bei 375 px |

Gut zu wissen:

- Die Tests verlassen sich auf die Namen aus dem Seed (`frontend/e2e/support/seed.ts`). Ändert sich
  `DemoDataSeeder`, dort nachziehen.
- Der Admin-Test legt je Lauf einen Raum `E2E-… Testraum` im MCI I an und deaktiviert ihn am Ende
  (gelöscht wird nie). Deaktivierte Räume sieht nur die Verwaltung; `docker compose down -v` setzt
  die Datenbank zurück. `long-names.spec.ts` und `keyboard.spec.ts` legen je einen Tag `E2E…` an und
  löschen ihn am Ende wieder.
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

## Arbeitsweise

- Hauptbranch ist `main`; Änderungen nur über Pull Request in Gitea mit Review durch eine zweite Person.
- Pro Story ein Branch, z. B. `vorname/int-7-spring-boot-skeleton`.
- Commit-Nachrichten: `Part of INT-xx: …`, im letzten Commit `Fixes INT-xx: …`.
