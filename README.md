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

## Lokale Entwicklung

Voraussetzungen: Java 21 (oder neuer), Node 22, Docker Desktop (für die Datenbank und die Tests).

```bash
docker compose up -d postgres mailhog   # nur Datenbank und Mail starten
cd backend && ./mvnw spring-boot:run      # Backend auf :8080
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
