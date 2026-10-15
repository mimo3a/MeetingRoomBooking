# MeetingRoomBooking

Buchungssystem für Meetingräume am MCI (Integratives Gesamtprojekt, WS 2026/27).
Scope, Entscheidungen und Technik stehen in [CLAUDE.md](CLAUDE.md).

## Projektstruktur

| Ordner / Datei | Inhalt |
|---|---|
| `backend/` | Spring Boot (Java 21, Maven), REST-API unter `/api/v1` |
| `frontend/` | React + TypeScript + Vite, PWA |
| `docs/` | Analyse, ADRs (`docs/adr/`), Bericht und Manual |
| `.github/workflows/` | Spiegel Gitea → GitHub (für die Linear-Anbindung) |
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
| `datum` | Tag für das Zeitfenster (`JJJJ-MM-TT`); ohne Angabe heute |
| `von`, `bis` | Zeitfenster in Ortszeit (`HH:MM`), nur gemeinsam; es bleiben Räume, die in dieser Zeit frei sind |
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

## Lokale Entwicklung

Voraussetzungen: Java 21 (oder neuer), Node 22, Docker Desktop (für die Datenbank und die Tests).

```bash
docker compose up -d postgres mailhog   # nur Datenbank und Mail starten
cd backend && ./mvnw spring-boot:run -Dspring-boot.run.profiles=dev  # Backend auf :8080 mit Demo-Daten
cd frontend && npm install && npm run dev # Frontend auf :5173, /api wird an :8080 weitergeleitet
```

Tests: `cd backend && ./mvnw verify` (Testcontainers, Docker muss laufen) und
`cd frontend && npm run lint && npm test`.

## Konfiguration

```bash
cp .env.example .env
```

Danach die Werte in `.env` anpassen (Passwörter, Schlüssel). `.env` wird nie eingecheckt.

## Arbeitsweise

- Hauptbranch ist `main`; Änderungen nur über Pull Request in Gitea mit Review durch eine zweite Person.
- Pro Story ein Branch, z. B. `vorname/int-7-spring-boot-skeleton`.
- Commit-Nachrichten: `Part of INT-xx: …`, im letzten Commit `Fixes INT-xx: …`.
