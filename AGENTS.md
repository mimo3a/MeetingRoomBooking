# AGENTS.md

Anweisungen für KI-Coding-Assistenten (Cursor, GitHub Copilot, OpenAI Codex, Windsurf, Gemini CLI,
JetBrains AI und andere). Claude Code liest automatisch `CLAUDE.md`; alle anderen Werkzeuge
beginnen hier.

**Lies vor jeder Arbeit vollständig `CLAUDE.md`.** Dort stehen Scope, Tech-Stack, Datenmodell,
Architektur, Entscheidungen und die verbindlichen Regeln. Bei Widersprüchen gilt `CLAUDE.md`.

## Kurzfassung der Pflichten

1. Zu Beginn: `CLAUDE.md`, `TASKS.md` und die letzten drei Einträge in `SESSIONS.md` lesen.
   Klären, an welcher Story (INT-xx) gearbeitet wird und für wen (`git config user.name`).
2. Nur an dieser Story arbeiten. Architektur-, Datenmodell-, API- oder Scope-Entscheidungen
   nicht eigenmächtig treffen, sondern beim Menschen nachfragen.
3. Commit-Nachrichten: `Part of INT-xx: …` während der Arbeit, `Fixes INT-xx: …` im letzten
   Commit, wenn alle Akzeptanzkriterien erfüllt sind.
4. Am Ende: `TASKS.md` aktualisieren (Status, Erledigt, Offen, Achtung, KI) und einen Eintrag
   **am Ende** von `SESSIONS.md` nach der dortigen Vorlage anhängen. Beides im selben Commit.
5. Nichts als getestet oder fertig melden, was nicht tatsächlich ausgeführt wurde.
6. Keine Secrets, Tokens oder Passwörter in Code, Commits oder Protokolle schreiben.

## Technische Eckdaten

- Backend: Java 21, Spring Boot 3, Maven, Spring Data JPA, PostgreSQL 16, Flyway (`ddl-auto=validate`)
- Frontend: React 18, TypeScript, Vite, Tailwind, Radix UI, PWA
- Start lokal: `docker compose up`
- Hauptrepo Gitea, GitHub ist nur ein automatischer Spiegel: nie direkt auf GitHub pushen oder
  dort Pull Requests anlegen.
