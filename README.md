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

## Konfiguration

```bash
cp .env.example .env
```

Danach die Werte in `.env` anpassen (Passwörter, Schlüssel). `.env` wird nie eingecheckt.

## Arbeitsweise

- Hauptbranch ist `main`; Änderungen nur über Pull Request in Gitea mit Review durch eine zweite Person.
- Pro Story ein Branch, z. B. `vorname/int-7-spring-boot-skeleton`.
- Commit-Nachrichten: `Part of INT-xx: …`, im letzten Commit `Fixes INT-xx: …`.
