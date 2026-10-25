# SESSIONS.md – Protokoll aller Arbeitssitzungen

Jede Arbeitssitzung am Projekt bekommt hier einen Eintrag, egal ob mit oder ohne KI. Das Protokoll
dient drei Zwecken: Die nächste Person (oder KI) weiß sofort, wo es weitergeht; Entscheidungen
bleiben nachvollziehbar; und für das Portfolio ist belegt, wer was mit welcher Unterstützung
gemacht hat.

## Regeln

- **Neue Einträge immer ganz unten anhängen**, ältere nie ändern oder löschen.
- Ein Eintrag pro Sitzung und Person. Arbeiten zwei Personen gemeinsam, schreibt eine den Eintrag
  und nennt beide.
- Konkret bleiben: Dateien, Endpoints, Befehle, Fehlermeldungen. Keine Passwörter, Tokens oder
  persönlichen Daten.
- **KI-Nutzung ehrlich angeben**: welches Werkzeug, wofür, was übernommen und was selbst geändert
  wurde. „Keine“ ist eine gültige Angabe.
- Eine KI schreibt den Eintrag am Ende der Sitzung selbst, die Person liest ihn vor dem Commit
  gegen und korrigiert ihn bei Bedarf.
- Was nicht ausgeführt oder getestet wurde, steht ausdrücklich als „nicht getestet“ da.
- Die Datei ist in `.gitattributes` mit `merge=union` markiert. Hängen zwei Personen gleichzeitig
  Einträge an, behält Git beim Zusammenführen beide, ohne Konflikt.

## Vorlage (kopieren und unten anhängen)

```
---

## JJJJ-MM-TT · Name · INT-xx (Kurztitel)

**Dauer:** ca. x h · **Branch:** name/int-xx-titel · **Commits/PR:** abc1234, PR #n
**KI:** Werkzeug (z. B. Claude Code, Cursor, Copilot, ChatGPT) oder „keine“

**Ziel:** Was sollte in dieser Sitzung erreicht werden?

**Gemacht:**
- …

**Entscheidungen:**
- … (wenn relevant auch in CLAUDE.md eingetragen: ja/nein)

**Probleme / Erkenntnisse:**
- …

**KI-Einsatz:**
- Wofür: … (z. B. Gerüst der Klasse X generiert, Fehlermeldung erklärt, Tests vorgeschlagen)
- Selbst geprüft/angepasst: …

**Getestet:** was wie geprüft wurde, oder „nicht getestet: …“

**Nächste Schritte:**
- …
```

---

# Einträge

---

## 2026-10-03 · Maksym · Projektvorbereitung (keine Story)

**Dauer:** ca. 4 h · **Branch:** – · **Commits/PR:** –
**KI:** Claude (Chat, claude.ai)

**Ziel:** Marktanalyse, Funktionsumfang und Tech-Stack-Vorschlag für die Abstimmung im Team.

**Gemacht:**
- Marktanalyse von Raumbuchungssystemen (Skedda, Robin, Joan, LibCal, MRBS, Outlook u. a.) inkl.
  Nutzerfeedback, als PDF `docs/MCI_Raumbuchung_Analyse_und_Vorschlag.pdf`.
- Review von Josefs CLAUDE.md und Aktivitätsdiagramm, Diskussion im Discord.

**Entscheidungen:**
- Team einigt sich auf: Spring Boot + JPA/Hibernate (Vorschlag Alex), React/TypeScript, PostgreSQL,
  drei Zugangsarten DIGITAL/KEYBOX/OPEN, Check-in per App bzw. Türsystem, keine neue Hardware,
  Netzwerk-Regel als Pop-up-Simulation, Timeline als grafische Ansicht, echte Web-Push-Nachrichten.
  In CLAUDE.md eingetragen: ja.

**KI-Einsatz:**
- Wofür: Recherche und Zusammenfassung der Mitbewerber, Strukturierung des PDFs, Formulierung von
  Nachrichten an das Team, Kostenabschätzung Türhardware.
- Selbst geprüft/angepasst: Stakeholder-Sicht (MCI, Rentabilität) und Raumtyp-Idee eingebracht,
  Netzwerk-Regel mit Josef abgestimmt.

**Getestet:** nicht zutreffend (keine Codeänderung).

**Nächste Schritte:**
- CLAUDE.md mit allen Entscheidungen aktualisieren, Projektorganisation in Linear aufsetzen.

---

## 2026-10-04 · Maksym · INT-5 (Repo und Infrastruktur), Projektorganisation

**Dauer:** ca. 5 h · **Branch:** maksymgulenko/claude-md-entscheidungen, main · **Commits/PR:** 3e62eb8 (PR #1), d6d16aa
**KI:** Claude (Chat, claude.ai), Claude Code (Workflow-Datei)

**Ziel:** Planung und Werkzeuge einrichten, damit ab Sprint 1 alle arbeiten können.

**Gemacht:**
- Linear-Workspace „Integratives Gesamtprojekt“: 10 Projekte, 50 Stories (INT-5 bis INT-54) mit
  Akzeptanzkriterien, Labels Bereich/Priorität, 11 Wochen-Cycles ab 05.10.
- CLAUDE.md mit allen Team-Entscheidungen überarbeitet, per PR #1 auf main gemergt.
- Gitea: Issues-Tab auf Linear umgeleitet.
- GitHub-Organisation `mci-meetingroombooking` mit Spiegel-Repo, Linear-GitHub-Integration und
  Webhook für „Link commits to issues“; Test-Commit „Part of INT-50“ erscheint in Linear.
- Automatischer Spiegel Gitea → GitHub per GitHub Action (alle 15 Minuten), Secrets angelegt.
- TASKS.md, SESSIONS.md, AGENTS.md und Sitzungsregeln in CLAUDE.md eingeführt.
- Anleitung für das Team als PDF (Git, GitHub, Linear).

**Entscheidungen:**
- Gitea bleibt Hauptrepo, GitHub nur Spiegel; Team braucht keinen GitHub-Account.
- Commit-Konvention „Part of INT-xx“ / „Fixes INT-xx“, Merge in Gitea als Merge-Commit (kein Squash).
- In CLAUDE.md eingetragen: ja.

**Probleme / Erkenntnisse:**
- git.mci4me.at ist Gitea, nicht GitLab; Linear unterstützt Gitea nicht direkt, Push-Spiegel ist auf
  der Instanz deaktiviert. Lösung: GitHub Action holt von Gitea.
- GitHub-Import brach mit Fehler 500 ab, Repo wurde trotzdem korrekt angelegt.
- Linear-GitHub-App war bereits an einen anderen Workspace gebunden; Lösung: eigene Organisation.
- Linear verknüpft Commits nur mit Schlüsselwort („Part of“, „Fixes“), nicht mit „INT-xx:“ allein.

**KI-Einsatz:**
- Wofür: Story-Schnitt und Akzeptanzkriterien, Anlegen der Linear-Issues über die Linear-Anbindung,
  Schritt-für-Schritt-Hilfe bei Gitea/GitHub/Linear, Workflow-Datei, Dokumentationsdateien.
- Selbst geprüft/angepasst: alle Einstellungen in Gitea, GitHub und Linear selbst vorgenommen und
  per Screenshot kontrolliert; Commit-Verknüpfung in Linear geprüft.

**Getestet:** Doppel-Push Gitea/GitHub erfolgreich; Webhook-Zustellung grün; Commit d6d16aa in
Linear bei INT-50 sichtbar. Spiegel-Workflow: erster Lauf grün (Run 37200488316, 15 s), danach GitHub-Push-URL lokal entfernt.

**Nächste Schritte:**
- Team in Linear einladen, Anleitung verschicken, Branch-Schutz für main aktivieren (Josef).
- Sprint 1 am Montag starten: INT-5 bis INT-8 parallel, danach INT-10 und INT-12.

---

## 2026-10-08 · Maksym · INT-7 (Spring-Boot-Skeleton)

**Dauer:** ca. 1 h · **Branch:** maksymgulenko/int-7-spring-boot-skeleton-mit-modulstruktur-flyway-openapi · **Commits/PR:** siehe Branch
**KI:** Claude Code

**Ziel:** Lauffähiges Backend-Grundgerüst, auf dem Schema (INT-10), Login (INT-12) und Raum-CRUD (INT-15) aufbauen.

**Gemacht:**
- Maven-Projekt mit Spring Boot 3.5.16, Java 21, Maven-Wrapper; Packages nach CLAUDE.md-Architektur.
- `application.yml` mit allen Konfigurationsparametern, typisiert als `BookingProperties`/`DevicesProperties`.
- Security-Grundkonfiguration, OpenAPI-Info, Scheduling mit ShedLock, `V1__init.sql` (btree_gist, shedlock).
- Smoke-Test mit Testcontainers.

**Entscheidungen:**
- Spring Boot 3.5.x (letzte 3er-Linie) statt 4.x, weil CLAUDE.md 3.x festlegt. Basis-Package `at.mci.meetingroombooking`.
- ShedLock-Tabelle schon in V1, damit Scheduling ab sofort funktioniert. In CLAUDE.md eingetragen: nein (kein Architekturwechsel).

**Probleme / Erkenntnisse:**
- Ohne eigene Entry-Point-Konfiguration liefert Spring Security 403 statt 401; per `HttpStatusEntryPoint` auf 401 gesetzt.

**KI-Einsatz:**
- Wofür: Grundgerüst, Konfiguration und Smoke-Test erstellt, Versionen recherchiert.
- Selbst geprüft/angepasst: Code durchgesehen, Build lokal ausgeführt.

**Getestet:** `./mvnw verify` lokal grün (5 Tests, Testcontainers mit PostgreSQL 16). Nicht getestet: Start
gegen eine dauerhaft laufende lokale PostgreSQL, Build mit JDK 21.

**Nächste Schritte:**
- INT-10 (Schema und Entities) auf diesem Branch-Stand aufbauen; INT-6 (Compose), INT-8 (Frontend).

---

## 2026-10-08 · Maksym · INT-10 (Datenbankschema und Entities)

**Dauer:** ca. 1 h · **Branch:** maksymgulenko/int-10-datenbankschema-flyway-und-jpa-entities-inkl-exclusion · **Commits/PR:** siehe Branch
**KI:** Claude Code

**Ziel:** Vollständiges Schema mit Doppelbuchungsschutz, damit Seed-Daten (INT-11), Login (INT-12) und Raum-CRUD (INT-15) starten können.

**Gemacht:**
- Flyway `V2__schema.sql` mit allen Tabellen aus CLAUDE.md plus `opening_hours`.
- JPA-Entities, Enums und Repositories in den Fach-Packages.
- Integrationstest gegen PostgreSQL 16 (Testcontainers) für Mapping und Constraints.

**Entscheidungen:**
- BIGINT-Identity-IDs, Enums als VARCHAR mit CHECK, eigene Tabelle für Öffnungszeiten, deaktivieren statt löschen,
  `booking.user_id` nullable für Anonymisierung. In CLAUDE.md eingetragen: ja.

**Probleme / Erkenntnisse:**
- Unklarheit in CLAUDE.md: `key_pickup_info` „KEYBOX/OFFICE“, OFFICE ist keine Zugangsart (in TASKS.md notiert).

**KI-Einsatz:**
- Wofür: Schema, Entities und Tests erstellt; Optionen für Datenmodell-Fragen vorgeschlagen.
- Selbst geprüft/angepasst: Datenmodell-Entscheidungen selbst getroffen (Öffnungszeiten, Löschregeln, Enums, IDs).

**Getestet:** `./mvnw verify` grün (13 Tests: 5 Smoke, 8 Schema). Nicht getestet: Migration gegen eine bestehende
Datenbank mit Daten (es gibt noch keine).

**Nächste Schritte:**
- PRs für INT-5, INT-7, INT-8, INT-10 in Gitea anlegen und reviewen lassen; danach INT-6 (Compose mit Dockerfiles).
## 2026-10-08 · Maksym · INT-8 (Frontend-Skeleton)

**Dauer:** ca. 1 h · **Branch:** maksymgulenko/int-8-vitereacttypescript-skeleton-mit-tailwind-radix-pwa · **Commits/PR:** siehe Branch
**KI:** Claude Code

**Ziel:** Frontend-Grundgerüst, auf dem Login (INT-13), Raumliste (INT-21) und Admin-Bereich (INT-17) aufbauen.

**Gemacht:**
- Vite + React 18 + TypeScript strict, React Router, TanStack Query, Tailwind 4 mit Design-Tokens, Radix Dialog.
- ESLint mit jsx-a11y, Prettier, Vitest mit Testing Library.
- API-Client, Vite-Proxy, Grundlayout mobile-first, StatusBadge.
- PWA-Plugin mit Manifest, Icons und Service Worker.

**Entscheidungen:**
- React 18 (nicht 19), weil CLAUDE.md React 18 festlegt. Vite 7, TypeScript 5.9 und ESLint 9 statt der
  neuesten Major-Versionen, weil `typescript-eslint` und `eslint-plugin-jsx-a11y` diese noch nicht unterstützen.
- Statusfarben als dunkler Text auf hellem Hintergrund (Kontrast ≥ 7:1). In CLAUDE.md eingetragen: nein.

**Probleme / Erkenntnisse:**
- npm 10.9 stürzt bei Vitest 4 mit „Cannot read properties of null (reading 'edgesOut')“ ab; Vitest 5 installiert ohne Fehler.

**KI-Einsatz:**
- Wofür: Grundgerüst, Konfiguration, Layout und Tests erstellt, Versionskompatibilität geprüft.
- Selbst geprüft/angepasst: Ansicht im Browser (360 px, Desktop, mobiles Menü) kontrolliert.

**Getestet:** `npm run lint`, `npm test` (3 Tests), `npm run build` grün. Nicht getestet: Service-Worker-Registrierung
und Installation als PWA in einem echten Browser.

**Nächste Schritte:**
- PWA-Installation in Chrome prüfen; INT-6 (Compose) und INT-10 (Schema).
## 2026-10-08 · Maksym · INT-5 (Repo-Struktur, .env.example)

**Dauer:** ca. 0,5 h · **Branch:** maksymgulenko/int-5-repo-struktur-branch-regeln-und-envexample-anlegen · **Commits/PR:** siehe Branch
**KI:** Claude Code

**Ziel:** INT-5 bis auf den Branch-Schutz abschließen, damit Sprint 1 auf einer sauberen Basis startet.

**Gemacht:**
- `master` in Gitea gelöscht, Standardbranch auf `main` umgestellt.
- `.env.example` mit allen Variablen (DB, JWT, AES, VAPID, Mail, Buchungsparameter, Frontend).
- README: Projektstruktur, Konfiguration, Arbeitsweise.
- Linear: INT-9-Titel und -Kriterium von GitLab auf Gitea/GitHub Actions korrigiert, INT-5-Kriterien
  angepasst, INT-50 auf Todo zurückgesetzt.

**Entscheidungen:**
- Login-Token per JWT (wie in INT-12 vorgesehen), Secret über `JWT_SECRET`. In CLAUDE.md eingetragen: nein (steht in Linear).

**Probleme / Erkenntnisse:**
- Analyse-PDF aus CLAUDE.md liegt nicht im Repo.

**KI-Einsatz:**
- Wofür: Projekt- und Linear-Stand analysiert, `.env.example` und README entworfen, Linear-Issues angepasst.
- Selbst geprüft/angepasst: Gitea-Einstellungen (Standardbranch) selbst vorgenommen.

**Getestet:** nicht zutreffend (keine ausführbare Codeänderung).

**Nächste Schritte:**
- Branch-Schutz für main setzen, Analyse-PDF ablegen; danach INT-7 (Spring-Boot-Skeleton).

---

## 2026-10-08 · Maksym · INT-6 (Docker Compose), PRs für INT-5/7/8/10

**Dauer:** ca. 1 h · **Branch:** maksymgulenko/int-6-docker-compose-postgresql-backend-frontend-mailhog · **Commits/PR:** PRs #3–#6 angelegt, INT-6 siehe Branch
**KI:** Claude Code

**Ziel:** `docker compose up` startet die ganze Anwendung; PRs für die erledigten Stories anlegen.

**Gemacht:**
- PRs in Gitea: #3 (INT-5), #4 (INT-7), #5 (INT-10, basiert auf #4), #6 (INT-8). Noch nicht gemergt (Review durch zweite Person ausstehend).
- Dockerfiles für Backend und Frontend, nginx-Konfiguration, `docker-compose.yml` mit vier Diensten und Healthchecks.
- README um Schnellstart und lokale Entwicklung ergänzt.

**Entscheidungen:**
- Frontend im Container als statischer Build über nginx (nicht Vite-Dev-Server), damit Service Worker und Caching wie im Betrieb funktionieren. In CLAUDE.md eingetragen: nein (kein Architekturwechsel).

**Probleme / Erkenntnisse:**
- Temurin-JRE-Image hat kein curl/wget; Healthcheck per bash `/dev/tcp`.
- Mailhog nur amd64; läuft auf Apple Silicon per Emulation.

**KI-Einsatz:**
- Wofür: Docker-Dateien und README erstellt, Stack gestartet und geprüft, PRs über die Gitea-Weboberfläche angelegt.
- Selbst geprüft/angepasst: in Gitea angemeldet; Merge der PRs bleibt bei Maksym bzw. nach Review.

**Getestet:** `docker compose up --build` mit allen Endpunkten (siehe TASKS.md INT-6). Nicht getestet: Service Worker in echtem Browser, Start auf Windows.

**Nächste Schritte:**
- PRs #3–#6 reviewen und mergen (Reihenfolge #3, #4, #5, #6), danach PR für INT-6.
- Branch-Schutz main, Analyse-PDF (INT-5).

---

## 2026-10-08 · Maksym · Sprint 1 abgeschlossen (Merge INT-5/6/7/8/10)

**Dauer:** ca. 0,5 h · **Branch:** maksymgulenko/sprint-1-status · **Commits/PR:** PR #3 und #7 gemergt (#4–#6 dadurch geschlossen)
**KI:** Claude Code

**Ziel:** Alle PRs von heute mergen und `main` prüfen.

**Gemacht:**
- PR #3 (INT-5) und PR #7 (INT-6, enthielt INT-7, INT-8, INT-10) in Gitea gemergt (Maksym).
- Gitea meldete Konflikte in SESSIONS.md/TASKS.md, weil es `merge=union` aus `.gitattributes` serverseitig nicht anwendet und mit veralteter Merge-Basis rechnet; gelöst durch Merge von `main` in den Branch.
- TASKS.md: INT-6, INT-7, INT-10 auf ✅; Linear ebenso auf Done.

**Entscheidungen:**
- Keine.

**Probleme / Erkenntnisse:**
- Gitea-Konfliktprüfung ignoriert `merge=union`: bei Konflikten in SESSIONS.md vorher `main` in den eigenen Branch mergen (lokal löst Git das automatisch) und pushen.

**KI-Einsatz:**
- Wofür: Konfliktursache gefunden, Branches angeglichen, `main` geprüft, Status in TASKS.md und Linear nachgezogen.
- Selbst geprüft/angepasst: Merges in Gitea selbst durchgeführt.

**Getestet:** auf `main`: `./mvnw verify` (13 Tests grün), `npm run lint`, `npm test` (3 grün), `npm run build`, `docker compose up --build` (alle Dienste gesund, Health UP, Frontend 200).

**Nächste Schritte:**
- INT-5: Branch-Schutz main, Analyse-PDF. INT-8: Service Worker in Chrome prüfen.
- Team: Stories für den Zwischenstand verteilen (INT-11, 12, 13, 15, 19, 21).

---

## 2026-10-08 · Maksym · INT-12 (Login mit JWT)

**Dauer:** ca. 0,5 h · **Branch:** maksymgulenko/int-12-backend-login-mit-jwt-rollen-adminuserstudent-me-endpoint · **Commits/PR:** siehe Branch
**KI:** Claude Code

**Ziel:** Anmeldung mit Rollen, damit Frontend-Login (INT-13) und geschützte Admin-Bereiche gebaut werden können.

**Gemacht:**
- Login- und `/me`-Endpunkt, JWT-Ausstellung und -Prüfung, Rollen als Authorities, Admin-Pfad geschützt.
- Einheitliche Fehlermeldung ohne Hinweis auf existierende E-Mails, Problem Details aktiviert.
- Integrationstests für alle Akzeptanzkriterien.

**Entscheidungen:**
- JWT über den Spring-Security-Resource-Server (Nimbus) statt einer Zusatzbibliothek; Token-Gültigkeit 12 h, kein Refresh-Token im MVP. In CLAUDE.md eingetragen: nein (Story-Detail).
## 2026-10-08 · Maksym · INT-11 (Seed-Daten)

**Dauer:** ca. 0,5 h · **Branch:** maksymgulenko/int-11-seed-daten-mci-gebaude-raume-tags-testnutzer · **Commits/PR:** siehe Branch
**KI:** Claude Code

**Ziel:** Demo-Daten, damit Login, Raumliste und Timeline für den Zwischenstand etwas zeigen.

**Gemacht:**
- `DemoDataSeeder` für Profile dev/demo: Gebäude, Stockwerke, Öffnungszeiten, 15 Räume, Tags, 5 Testnutzer, 13 Buchungen.
- Compose startet mit Profil `dev`; README und `.env.example` ergänzt.
- Test für Inhalt und Idempotenz.

**Entscheidungen:**
- Java-Seeder statt Flyway-Migration, weil Passwörter gehasht und Buchungszeiten relativ zu „heute“ berechnet werden. In CLAUDE.md eingetragen: nein (Story-Detail).
- Ein gemeinsames Dev-Passwort `demo1234` für alle Testnutzer.

**Probleme / Erkenntnisse:**
- Keine.

**KI-Einsatz:**
- Wofür: Implementierung und Tests erstellt.
- Selbst geprüft/angepasst: Story übernommen, Ergebnis im PR zu prüfen.

**Getestet:** `./mvnw verify` grün (Smoke 5, Schema 8, Auth 8, Seed 2). Nach Merge von INT-11 im Docker-Stack: Login mit `admin@demo.mci.local` liefert Token, `/me` liefert Admin, falsches Passwort 401.

**Nächste Schritte:**
- INT-13 (Login-Seite im Frontend).
- Wofür: Seeder, Test und Doku erstellt, Start in Docker zweimal geprüft.
- Selbst geprüft/angepasst: Story übernommen; Adressen/Raumnamen noch mit echten MCI-Daten abzugleichen.

**Getestet:** `./mvnw verify` (15 Tests grün); `docker compose up --build` mit Neustart (Seed einmal angelegt, danach übersprungen).

**Nächste Schritte:**
- INT-12 (Login mit JWT), damit die Testnutzer sich anmelden können.

---

## 2026-10-08 · Maksym · Sitzungsende (Stand nach Merge INT-11, INT-12)

**Dauer:** ca. 0,25 h · **Branch:** maksymgulenko/sitzungsende-2026-10-08 · **Commits/PR:** PR #9 und #10 gemergt
**KI:** Claude Code

**Ziel:** Stand festhalten, Status nachziehen.

**Gemacht:**
- PR #9 (INT-11) und #10 (INT-12) gemergt; INT-12 in TASKS.md auf ✅, Linear INT-11 und INT-12 auf Done.
- Login lokal mit `docker compose up --build` und Swagger getestet (Maksym): funktioniert.

**Entscheidungen:**
- Keine.

**Probleme / Erkenntnisse:**
- Keine neuen.

**KI-Einsatz:**
- Wofür: Status in TASKS.md, SESSIONS.md und Linear nachgezogen, Anleitung zum lokalen Testen.
- Selbst geprüft/angepasst: Login selbst getestet.

**Getestet:** Login über Swagger (Maksym). Keine Codeänderung in dieser Sitzung.

**Nächste Schritte:**
- INT-13 Login-Seite im Frontend (für Zwischenstand 14.10.).
- INT-5: Branch-Schutz main, Analyse-PDF. INT-8: Service Worker in Chrome prüfen.
- Seed-Daten: Adressen MCI II–IV und Raumnamen mit echten Daten abgleichen.
- Team: offene Stories für Sprint 2 verteilen (INT-15 bis INT-21).

---

## 2026-10-08 · Maksym · INT-5 abschließen (Analyse-PDF, Branch-Schutz)

**Dauer:** ca. 0,25 h · **Branch:** maksymgulenko/int-5-analyse-pdf-und-branch-schutz · **Commits/PR:** siehe Branch
**KI:** Claude Code

**Ziel:** Letzte offene Punkte von INT-5 erledigen.

**Gemacht:**
- Analyse-PDF in `docs/` abgelegt (Quelle: Maksyms lokale Kopie, Stand 03.10.2026).
- Branch-Schutz für `main` nach Merge dieses PRs: Merge nur per PR, mindestens 1 Genehmigung.

**Entscheidungen:**
- 1 Pflicht-Genehmigung pro PR, wie in CLAUDE.md vorgesehen (Maksym). In CLAUDE.md eingetragen: bereits vorhanden.

**Probleme / Erkenntnisse:**
- Keine.

**KI-Einsatz:**
- Wofür: PDF gefunden und abgelegt, Branch-Schutz in Gitea eingerichtet, Status nachgezogen.
- Selbst geprüft/angepasst: Strenge des Branch-Schutzes selbst festgelegt.

**Getestet:** nicht zutreffend (keine Codeänderung); Branch-Schutz wird nach dem Einrichten in Gitea kontrolliert.

**Nächste Schritte:**
- INT-13 Login-Seite im Frontend; Teammitglieder für Reviews einplanen.

---

## 2026-10-08 · Maksym · Sitzungsende (Branch-Schutz, Aufräumen)

**Dauer:** ca. 0,25 h · **Branch:** maksymgulenko/sitzungsende-2-2026-10-08 · **Commits/PR:** PR #12 gemergt
**KI:** Claude Code

**Ziel:** INT-5 abschließen, Repo aufräumen, Stand für das Team zusammenfassen.

**Gemacht:**
- Branch-Schutz für `main` in Gitea eingerichtet und Einstellungen kontrolliert: kein direkter Push, Merge nur per PR mit 1 Genehmigung.
- Alle gemergten Feature-Branches auf Gitea gelöscht (vorher geprüft, dass sie in `main` enthalten sind); offen bleibt nur der Branch zu PR #13 (INT-55).
- Linear geprüft: INT-5 bis INT-8 und INT-10 bis INT-12 auf Done, Akzeptanzkriterien angehakt.
- Statusnachricht für die Gruppe formuliert (inkl. Design-Grundlage INT-55 und offener Stories).

**Entscheidungen:**
- Nach dem Merge wird der Feature-Branch gelöscht (Vorschlag fürs Team). In CLAUDE.md eingetragen: nein.

**Probleme / Erkenntnisse:**
- Parallel lief eine zweite Sitzung im selben Arbeitsordner (INT-55); dieser Eintrag wurde deshalb in einem separaten Git-Worktree erstellt.

**KI-Einsatz:**
- Wofür: Branch-Schutz eingestellt, Branches geprüft und gelöscht, Linear kontrolliert, Gruppennachricht entworfen.
- Selbst geprüft/angepasst: Strenge des Branch-Schutzes entschieden, Nachricht an die Gruppe selbst verschickt.

**Getestet:** Einstellungen des Branch-Schutzes im Formular kontrolliert. Nicht getestet: direkter Push auf `main` wird abgelehnt.

**Nächste Schritte:**
- PR #13 (INT-55) reviewen lassen und mergen, danach INT-13 Login-Seite, INT-21 Raumliste, INT-23 Timeline.
- Team: INT-9, INT-15/16/17/18/19/20, INT-49 in Linear übernehmen.
## 2026-10-08 · Maksym · INT-55 (UI-Grundlage: Tokens, Typografie, Basiskomponenten, Motion)

**Dauer:** ca. 2 h · **Branch:** maksymgulenko/int-55-frontend-ui-grundlage-design-tokens-helldunkel-typografie · **Commits/PR:** siehe Branch, PR in Gitea
**KI:** Claude Code (Fable 5.1) mit den Skills apple-design, frontend-design, emil-design-eng

**Ziel:** Gestalterisches Fundament für alle Frontend-Stories legen, bevor Login (INT-13), Raumliste (INT-21) und Timeline (INT-23) gebaut werden.

**Gemacht:**
- Story INT-55 in Linear angelegt (blockiert INT-13), Branch erstellt.
- Design-Tokens hell/dunkel, Typo-Skala, Radien, Motion-Kurven in `frontend/src/index.css`; Schrift Instrument Sans selbst gehostet.
- Basiskomponenten `Button`, `TextField`, `Surface`, `Sheet`, `Dialog`, `Toaster`, `StatusBadge`, `Skeleton`, `EmptyState`, `Spinner`; Layout mit Header und Tab-Leiste.
- Schaufenster `/ui` (nur Dev), `docs/design/README.md` und `tokens.md`, Skript `npm run check:contrast`.
- INT-8: Service Worker im Produktionsbuild geprüft, Story auf ✅ gesetzt (Linear: Done).

**Entscheidungen:**
- Design als eigene Story INT-55 statt Teil von INT-13 (Maksym).
- Eigenständige, moderne Richtung, nicht MCI-CI-nah; Dark Mode folgt dem System (Maksym).
- INT-21 und INT-23 dürfen nach INT-13 mit Mock-Daten vorgezogen werden, Status bleibt 🟡 bis Backend da ist (Maksym).
- Schrift: Instrument Sans Variable, weil tabellarische Ziffern vorhanden (per fontTools und im Browser geprüft) und eigenständig genug; Google-Fonts-CDN wegen DSGVO/Offline nicht genutzt (Claude, von Maksym nicht gesondert bestätigt).

**Probleme / Erkenntnisse:**
- Tailwind 4 hat keinen Theme-Namespace für Dauern; Lösung über `@utility duration-*`.
- Erster Palettenentwurf fiel bei drei Paaren durch (gedämpfter Text auf getönter Fläche, Reserviert-Gelb als Balken, Feldrahmen); Werte angepasst, danach alle 27 Paare ≥ Mindestwert.
- Radix `Slot` verträgt nur ein Kind: `Button asChild` rendert deshalb ohne Spinner.
- GNU sed statt BSD sed im PATH (`sed -i ''` schlägt fehl); Shell-cwd wechselt zwischen Aufrufen, deshalb absolute Pfade.

**KI-Einsatz:**
- Wofür: Design-Konzept und Palette, Kontrastrechnung, alle Komponenten, Tests, Doku, Browser-Prüfung (Screenshots hell/dunkel/mobil/desktop), TASKS/SESSIONS.
- Selbst geprüft/angepasst: Richtung, Dark Mode, Story-Zuschnitt und Reihenfolge von Maksym entschieden; Code-Review im PR steht aus.

**Getestet:** Lint, 9 Vitest-Tests, Build, Kontrastskript grün; `/ui` im eingebetteten Browser bei 375 px und Desktop, hell und dunkel; Sheet/Dialog/Toast; Produktionsbuild mit Service Worker. **Nicht getestet:** echtes Handy (Wisch-Geste, Safari), Reduced Motion/Transparency, Screenreader.

**Nächste Schritte:**
- PR zu INT-55 reviewen und mergen (zweite Person).
- INT-13 Login-Seite auf der Grundlage bauen; danach INT-21 und INT-23 mit Mock-Daten für den 14.10.
- Skills review-animations, prototype, pick-ui-library installieren, falls gewünscht.
## 2026-10-10 · Oleksandr · INT-20 (Timeline-Endpoint pro Raum und pro Gebäude)

**Dauer:** ca. 0,5 h · **Branch:** oleksandrdemianov/int-20-backend-timeline-endpoint-pro-raum-und-pro-gebaude · **Commits/PR:** ebf6abc, PR #15
**KI:** Claude Code

**Ziel:** Backend-Endpunkte für die Timeline (Raum: Tag/Woche, Gebäude: Tagesübersicht) laut Akzeptanzkriterien.

**Gemacht:**
- `GET /api/v1/rooms/{id}/timeline?date=&days=1|7` und `GET /api/v1/buildings/{id}/timeline?date=` (`TimelineController`, `TimelineService`, Antwort-Records im Package `booking`).
- Abfragen: `BookingRepository.findTimelineRows` (Projektion, eine Abfrage für alle Räume), `RoomRepository.findActiveById`/`findActiveByBuilding`, `OpeningHoursRepository.findForBuildingAndRooms`.
- `TimelineIntegrationTest` mit 9 Tests.

**Entscheidungen:**
- `date` = Kalendertag in Europe/Vienna, alle Zeitpunkte in der Antwort UTC. In CLAUDE.md eingetragen: nein.
- Fremde Buchungen: nur Zeitraum, `status` und `mine=false`, keine `id`, keine Personendaten. Sichtbar: RESERVED mit laufender Frist, CHECKED_IN, COMPLETED. In CLAUDE.md eingetragen: nein – Annahmen stehen in TASKS.md und sind im Review zu bestätigen.
- Students: nicht freigegebene Räume liefern 404 bzw. fehlen in der Gebäudeübersicht (CLAUDE.md „ausgeblendet“).

**Probleme / Erkenntnisse:**
- Das Kriterium „50 Räume und 500 Buchungen (Seed)“ passt nicht zum Demo-Seed (15 Räume, 13 Buchungen); der Test legt die Menge selbst an, der Seed blieb unverändert.

**KI-Einsatz:**
- Wofür: Implementierung, Tests und diesen Eintrag erstellt.
- Selbst geprüft/angepasst: noch offen – Code vor dem Commit lesen und Annahmen prüfen.

**Getestet:** `./mvnw verify` grün (32 Tests: Smoke 5, Schema 8, Auth 8, Seed 2, Timeline 9). Der Lasttest im `TimelineIntegrationTest` (50 Räume, 500 Buchungen) prüft 4 SQL-Statements und < 200 ms. Nicht getestet: laufender Docker-Stack, Swagger-UI.

**Nächste Schritte:**
- PR #15: Code gegenlesen, Review und Genehmigung durch zweite Person.
- INT-23 (Frontend-Timeline) kann auf diesen Endpunkten aufbauen.

---

## 2026-10-11 · Oleksandr · INT-20 abschließen (Merge, Status)

**Dauer:** ca. 0,5 h · **Branch:** oleksandrdemianov/int-20-status-nach-merge · **Commits/PR:** PR #15 gemergt (daaf2d0); Status-PR siehe Branch
**KI:** Claude Code

**Ziel:** PR #15 mergen und den Status von INT-20 nachziehen.

**Gemacht:**
- PR #15 von wj5336 genehmigt und auf main gemergt; INT-20 in TASKS.md auf ✅.
- Branch-Schutz von `main` in Gitea korrigiert: „Whitelisted reviewers“ war leer, deshalb zählte keine Genehmigung. Alle fünf Teammitglieder eingetragen.
- Offene PRs gegen das neue main geprüft: #13 und #14 ohne Konflikte, #16 und #17 mit Konflikten in `RoomRepository.java` und `OpeningHoursRepository.java`.

**Entscheidungen:**
- Whitelist für Genehmigungen = ganzes Team; „Required approvals = 1“ und Push-Verbot bleiben. In CLAUDE.md eingetragen: nein (Notiz bei INT-5 in TASKS.md, Maksym prüft gegen).

**Probleme / Erkenntnisse:**
- Diese Gitea-Version zählt nur Genehmigungen von Personen auf der Whitelist; ohne Einträge ist kein PR mergebar.

**KI-Einsatz:**
- Wofür: Ursache der nicht gezählten Genehmigung eingegrenzt, Konfliktprüfung der offenen Branches, Status in TASKS.md und diesen Eintrag.
- Selbst geprüft/angepasst: Einstellungen in Gitea selbst geändert, PR selbst gemergt.

**Getestet:** keine Codeänderung in dieser Sitzung. Konfliktprüfung mit `git merge-tree` gegen origin/main. Docker-Stack/Swagger für INT-20 laut Review-Kommentar von wj5336 getestet, von mir nicht.

**Nächste Schritte:**
- lp4650: main in die Branches von #16 und #17 mergen, Konflikte lösen.
- #13 und #14 brauchen eine Genehmigung.
- Linear: INT-20 auf Done prüfen.

---

## 2026-10-10 · Patrick · INT-15 (CRUD-API Gebäude, Stockwerke, Räume)

**Dauer:** ca. 3 h · **Branch:** lp4650/int-15-backend-crud-api-fur-gebaude-stockwerke-raume-inkl · **Commits/PR:** noch nicht gepusht
**KI:** Claude Code

**Ziel:** Admin-CRUD für Gebäude, Stockwerke und Räume inkl. Zugangsart und Student-Flag sowie Lese-Endpunkte für alle Rollen, für den Zwischenstand am 14.10.

**Gemacht:**
- Repo geklont, Branch angelegt, INT-15 und INT-16 in Linear auf In Progress.
- Endpunkte `GET /api/v1/buildings`, `/rooms`, `/rooms/{id}` und Admin-CRUD unter `/api/v1/admin/buildings`, `/floors`, `/rooms` mit Services, DTOs und OpenAPI-Beispielen (Package `facility`).
- Validierung mit 400 und `errors` pro Feld; dafür `config/ApiExceptionHandler` erweitert und `InvalidFieldException` angelegt.
- Löschregeln: Raum/Gebäude mit aktiven Buchungen 409, sonst `active=false`; Stockwerk nur ohne Räume.
- Platzhalter für andere Stories: `SecretCipher`/`PlaceholderSecretCipher` (INT-35), `TODO(INT-16)` für die Tag-Zuordnung, `TODO(INT-19)` für die Raumsuche.
- `FacilityIntegrationTest` mit 14 Tests inkl. N+1-Prüfung.

**Entscheidungen:**
- Boxcode vorläufig genau 4 Ziffern, Länge im Team klären. In CLAUDE.md eingetragen: ja (Offene Fragen).
- DELETE deaktiviert immer (auch ohne Buchungshistorie), entsprechend „deaktivieren statt löschen“ aus INT-10. In CLAUDE.md eingetragen: nein (steht in TASKS.md).
- Fehlerformat: `ApiExceptionHandler` erweitert `ResponseEntityExceptionHandler`, Feldfehler als `errors`, DB-Konflikte als 409. Gilt für das ganze Backend. In CLAUDE.md eingetragen: nein (steht in TASKS.md, im Review bestätigen).
- Commit als `Part of INT-15`, bis die Verschlüsselung mit INT-35 kommt.

**Probleme / Erkenntnisse:**
- VS Code zeigt falsche Fehler („text blocks are not supported in -source 8“), Maven baut fehlerfrei; Java-Erweiterung hat das Projekt nicht richtig importiert.
- Die Änderung an `ApiExceptionHandler.java` wurde einmal direkt nach dem Speichern auf den alten Stand zurückgesetzt (Ursache unklar, evtl. Editor/Auto-Save); nach erneutem Schreiben blieb sie.
- Erster Build lokal dauert mehrere Minuten (Maven-Abhängigkeiten im Container, ohne Ausgabe wegen `-q`).

**KI-Einsatz:**
- Wofür: Projektdateien und Linear-Stories gelesen, Endpunkte, Services, DTOs und Tests erstellt, Tests ausgeführt und Fehler behoben, Stack per curl geprüft, TASKS.md und SESSIONS.md geschrieben.
- Selbst geprüft/angepasst: Umfang auf INT-15 begrenzt und Platzhalter für andere Stories festgelegt, Boxcode-Länge vorläufig auf 4 Ziffern gesetzt, Build lokal ausgeführt, Testergebnis (37 Tests grün) und Prüfung gegen den laufenden Stack kontrolliert.

**Getestet:** `./mvnw verify` 37 Tests grün (davon 14 neu). Build lokal getestet, mit Demo-Daten: Login als Admin/User/Student, Gebäude- und Raumlisten, Student-Filter, Boxcode nur für Admin, 403 im Admin-Bereich für User, 400 mit `errors`, Swagger. Endpunkte zusammen mit INT-16 in der Swagger-UI geprüft.

**Nächste Schritte:**
- Commit, Push, Pull Request in Gitea, Review durch eine zweite Person.
- Boxcode-Länge im Team klären; INT-35 ersetzt den Platzhalter, danach INT-15 abschließen.
- INT-16 (Tag-Verwaltung).

---

## 2026-10-10 · Patrick · INT-16 (Tag-Verwaltung)

**Dauer:** ca. 1,5 h · **Branch:** lp4650/int-16-backend-tag-verwaltung-kernset-admin-tags · **Commits/PR:** noch nicht gepusht
**KI:** Claude Code

**Ziel:** Tags (Kernset und Admin-Tags) verwalten und Räumen über das Raum-Update zuordnen, damit INT-15 und INT-16 gemeinsam in einen Pull Request gehen.

**Gemacht:**
- Branch von INT-15 aus angelegt (INT-16 baut auf dem Raum-CRUD auf).
- `GET /api/v1/tags` für alle, Admin-CRUD unter `/api/v1/admin/tags`; Kernset nicht löschbar, Namen eindeutig ohne Groß-/Kleinschreibung.
- `tagIds` im Raum-Request: ersetzt die Zuordnung beim Anlegen und Ändern, unbekannte IDs ergeben 400. Platzhalter `TODO(INT-16)` entfernt.
- `TagIntegrationTest` mit 9 Tests.

**Entscheidungen:**
- Vordefinierte Tags dürfen umbenannt, aber nicht gelöscht werden (Story regelt nur das Löschen). In CLAUDE.md eingetragen: nein (steht in TASKS.md).
- PUT ersetzt die Tags eines Raums vollständig, passend zum übrigen PUT-Verhalten aus INT-15. In CLAUDE.md eingetragen: nein (steht in TASKS.md).

**Probleme / Erkenntnisse:**
- Keine; Schema aus INT-10 hatte `ON DELETE CASCADE` auf `room_tag` bereits, keine Migration nötig.

**KI-Einsatz:**
- Wofür: Endpunkte, Service und Tests erstellt, Tests ausgeführt, TASKS.md und SESSIONS.md geschrieben.
- Selbst geprüft/angepasst: Entscheidung, INT-15 und INT-16 in einem Pull Request abzugeben; Code durchgelesen, Testergebnis (46 Tests grün) kontrolliert, Tag-Endpunkte im Docker-Stack über die Swagger-UI selbst getestet.

**Getestet:** `./mvnw verify` 46 Tests grün (davon 9 neu). Build lokal getestet, Tag-Endpunkte (Liste, Anlegen, Kernset nicht löschbar, Löschen, Zuordnung über Raum-Update) mit Demo-Daten in der Swagger-UI geprüft.

**Nächste Schritte:**
- Commit, Push, ein Pull Request für INT-15 und INT-16, Review durch eine zweite Person.
- Im Meeting klären: Verschlüsselung Boxcode (INT-15 oder INT-35), Boxcode-Länge, Fehlerformat, Löschregel, Umbenennen des Kernsets.

---

## 2026-10-12 · Oleksandr · INT-19 (Raumsuche mit Filtern und berechnetem Status)

**Dauer:** ca. 1 h · **Branch:** oleksandrdemianov/int-19-backend-raumsuche-mit-filtern-und-berechnetem-status · **Commits/PR:** aab4aab, c356ef5, PR #19
**KI:** Claude Code

**Ziel:** `GET /api/v1/rooms` aus INT-15 um Filter, Status, nächste Buchung, Pagination und Sortierung erweitern.

**Gemacht:**
- Branch von INT-16 (enthält INT-15) in den eigenen Branch gemergt, Konflikte mit INT-20 in `RoomRepository` und `OpeningHoursRepository` gelöst.
- Raumsuche: `RoomSearchCriteria` (Prüfung der Parameter), `RoomSearchRepository` (native SQL), `RoomPageResponse`, `NextBooking`; `RoomResponse` um `status` und `nextBooking` erweitert; `RoomService.search`, `FacilityController`.
- `RoomSearchIntegrationTest` (13 Tests); `FacilityIntegrationTest` an das Seitenformat angepasst.

**Entscheidungen:**
- Auf dem offenen Branch von Patrick aufbauen statt auf main, weil `GET /api/v1/rooms` dort schon existiert (Patrick im Chat: „von 16 aus“). In CLAUDE.md eingetragen: nein.
- Antwort als Seitenobjekt statt Liste; `tags` als IDs; Default-Sortierung Gehzeit; Zeitfilter ohne Öffnungszeiten. In CLAUDE.md eingetragen: nein – stehen als Annahmen in TASKS.md, im Review zu bestätigen.

**Probleme / Erkenntnisse:**
- Gitea wendet `merge=union` für SESSIONS.md nicht an: Nach jedem Merge zeigen alle offenen PRs dort einen Konflikt, lokal löst `git merge origin/main` ihn von selbst.
- Hibernate-Statistik zählt Abfragen über `JdbcTemplate` nicht mit; der N+1-Test aus INT-15 sieht die Suchabfrage deshalb nicht.

**KI-Einsatz:**
- Wofür: Merge und Konfliktlösung, Implementierung, Tests, TASKS/SESSIONS.
- Selbst geprüft/angepasst: Vorgehen (Basis-Branch) entschieden; Code vor dem PR noch gegenzulesen.

**Getestet:** `./mvnw verify` grün (68 Tests: Smoke 5, Auth 8, Seed 2, Facility 14, RoomSearch 13, Schema 8, Tag 9, Timeline 9). Nicht getestet: laufender Docker-Stack, Swagger-UI.

**Nächste Schritte:**
- PR #16 und #17 müssen zuerst nach main; danach main in diesen Branch holen und PR für INT-19 anlegen.
- INT-21 (Frontend-Raumliste) kann auf `content`, `status` und `nextBooking` aufbauen.

---

## 2026-10-13 · Maksym · INT-13 (Login-Seite im Frontend), PR-Stand vor dem Zwischenstand

**Dauer:** ca. 1,5 h · **Branch:** maksymgulenko/int-13-frontend-login-seite-auth-context-geschutzte-routen · **Commits/PR:** siehe Branch
**KI:** Claude Code

**Ziel:** Anmeldung im Frontend, damit die Demo am 14.10. mit echten Testnutzern läuft.

**Gemacht:**
- PRs #13 (INT-55), #14 und #19 (INT-15/16/19) zum Mergen vorbereitet: Gitea-Konflikte in SESSIONS.md/TASKS.md durch Merge von `main` behoben, #19 lokal getestet (68 Backend-Tests grün).
- Login-Seite, Auth-Context mit Token in sessionStorage und Prüfung über `/me`, geschützte Routen, rollenabhängige Navigation, Abmelden.
- Testzugänge auf der Login-Seite für Demo und Entwicklung.

**Entscheidungen:**
- Token in sessionStorage (überlebt Reload, weg beim Schließen) – Maksym. In CLAUDE.md eingetragen: nein (Story-Detail).
- Testzugänge per Build-Flag `VITE_SHOW_DEMO_USERS`, in Docker Compose standardmäßig an.

**Probleme / Erkenntnisse:**
- Testcontainers-Tests scheitern, wenn Docker Desktop nicht läuft („Could not find a valid Docker environment“) – vor `./mvnw verify` Docker starten.

**KI-Einsatz:**
- Wofür: Auth-Schicht, Login-Seite, Tests, Browserprüfung; PR-Konflikte behoben, PR #19 getestet.
- Selbst geprüft/angepasst: Speicherort des Tokens entschieden, PRs in Gitea gemergt.

**Getestet:** Frontend lint/tsc/test (20)/build grün; im Browser mit echtem Backend (siehe TASKS.md INT-13). Nicht getestet: Safari/iOS, Screenreader.

**Nächste Schritte:**
- INT-21 Raumliste mit `/api/v1/rooms` (Seitenobjekt `content`).

---

## 2026-10-13 · Josef · INT-21 (Raumliste mit Filterleiste und Statusbadges)

**Dauer:** ca. 2 h · **Branch:** wj5336/int-21-frontend-raumliste-mit-filterleiste-und-statusbadges · **Commits/PR:** ein Commit auf dem Branch, noch nicht gepusht, kein PR
**KI:** Claude Code (Opus 5.5), lokaler Skill `frontend-design`

**Ziel:** Startseite nach dem Login für den Zwischenstand am 14.10.: Raumliste mit Filtern, Statusbadges, Lade- und Leerzustand, Polling.

**Gemacht:**
- `pages/RoomsPage.tsx` neu: Raumliste über `GET /api/v1/rooms`, Filter in der URL, Polling alle 15 s plus Refetch bei Fenster-Fokus (TanStack Query), Lade-, Leer- und Fehlerzustand, Trefferzahl als Live-Region.
- `rooms/`: `roomFilters.ts` (URL lesen/schreiben, API-Parameter, Zeitfenster), `RoomFilterForm.tsx`, `RoomCard.tsx` (mit Skeleton), `roomTime.ts`; `api/rooms.ts` (Typen, Abrufe für Räume, Gebäude, Tags).
- Handy: Filter im `Sheet` hinter der Schaltfläche „Filter“; Desktop: Seitenspalte, Karten ab 1024 px zweispaltig.
- Auf Wunsch von Josef nachgezogen: Liste als aufklappbare Bereiche Gebäude → Stockwerke → Räume (`rooms/RoomGroups.tsx`), zu Beginn alles zugeklappt, dazu die Schaltflächen „Alle aufklappen“ und „Alle zuklappen“.
- Neue Basiskomponenten `ui/SelectField.tsx` und `ui/Checkbox.tsx`; Platzhalterseite `pages/RoomDetailPage.tsx` unter `/raeume/:roomId` als Ziel der Karten.
- Tests: `roomFilters.test.ts` (8), `roomTime.test.ts` (3), `RoomsPage.test.tsx` (16); `test/fakeApi.ts` um Gebäude, Tags und Raumsuche erweitert.
- Doku: TASKS.md (INT-21, Hinweise bei INT-22 und INT-55), README (Abschnitt „Raumliste und Filter-Links“), `docs/design/README.md` (zwei neue Komponenten).

**Entscheidungen:**
- Gestaltung nach dem vorhandenen Design-System (`docs/design/README.md`), keine neuen Farben oder Schriften. In CLAUDE.md eingetragen: nein.
- Gruppierung Gebäude → Stockwerke → Räume als aufklappbare Bereiche, zu Beginn zugeklappt, mit „Alle aufklappen“/„Alle zuklappen“ – Josef. Zustand nicht gespeichert: Annahme der KI. In CLAUDE.md eingetragen: nein.
- Annahmen der KI, noch **nicht** im Team bestätigt (stehen in TASKS.md bei INT-21): Filter am Handy im Sheet; deutsche URL-Parameter; `size=100` ohne Seitennavigation; keine Sortierauswahl; Platzhalter-Route `/raeume/:roomId`. In CLAUDE.md eingetragen: nein.

**Probleme / Erkenntnisse:**
- `git pull` in der KI-Shell nicht möglich (Gitea fragt nach Zugangsdaten); gearbeitet auf lokalem `main`-Stand ccc0a09.
- `frontend/node_modules` fehlte, `npm ci` nötig.
- Die API liefert nur die nächste Buchung nach jetzt; „Belegt bis …“ ist damit nicht darstellbar (Hinweis in TASKS.md).
- `<output>` hat die ARIA-Rolle `status`; in Tests deshalb nicht als Hilfselement neben der Live-Region verwenden.
- Bestehende Warnung in der Konsole beim Öffnen des `Sheet` (Ref an `Scrim`), bei INT-55 notiert, nicht geändert.
- Prettier meldet auf Windows viele bestehende Dateien (Zeilenenden CRLF); nur die eigenen Dateien formatiert.

**KI-Einsatz:**
- Wofür: gesamte Umsetzung (Komponenten, Filterlogik, Tests), Prüfung im eingebetteten Browser gegen das Backend im Docker-Stack, TASKS/SESSIONS/README.
- Selbst geprüft/angepasst: noch offen – Josef liest Code und diesen Eintrag vor dem Commit gegen.

**Getestet:** `tsc -b`, `npm run lint`, `npm test` (47 Tests grün, 27 neu), `npm run build`, `npm run check:contrast` grün. Im eingebetteten Browser mit Demo-Daten (Nutzerin Lena): Liste, Filter-Link mit allen Parametern, leerer Zustand, Handy 375 px mit Sheet, hell/dunkel, Bereiche zu- und aufklappen, Tastatur bis zur ersten Karte (vor der Gruppierung geprüft), Polling nach 15–16 s. Nicht getestet: echtes Handy, Safari/iOS, Screenreader, reduzierte Bewegung, Rolle Student im Browser, Status Reserviert/Belegt gegen das echte Backend (nur Vitest mit Testdaten), Fenster-Fokus im Browser (nur Vitest), mehr als 100 Räume.

**Nächste Schritte:**
- Josef: Code gegenlesen, `git pull`, committen (`Part of INT-21: …`), pushen, PR anlegen; Annahmen im Review bestätigen.
- INT-22 füllt die Platzhalterseite `/raeume/:roomId`.

---

## 2026-10-14 · Josef · INT-21 (Nacharbeit: Aufklappen beim Filtern, Review-Antworten)

**Dauer:** ca. 0,5 h · **Branch:** wj5336/int-21-frontend-raumliste-mit-filterleiste-und-statusbadges · **Commits/PR:** Folge-Commit zu c0662f1, PR offen
**KI:** Claude Code (Opus 5.5)

**Ziel:** Treffer nach dem Filtern sofort sichtbar machen und die Antworten aus dem Review im Repo festhalten.

**Gemacht:**
- Beim Filtern ist alles aufgeklappt, ohne Filter alles zu (`isFiltering` in `rooms/roomFilters.ts`, `defaultExpanded` in `rooms/RoomGroups.tsx`, `key={apiQuery}` in `pages/RoomsPage.tsx`); 4 neue Tests.
- Ein Versuch, den Badge bei Zeitfilter auf den Status im Zeitfenster umzustellen, wurde verworfen und der Branch auf c0662f1 zurückgesetzt: Mit Zeitfilter liefert die API ohnehin nur freie Räume.
- Antworten von Maksym aus dem PR in TASKS.md eingetragen (INT-21), Folgepunkte bei INT-19 (Limit 100) und INT-30 („Belegt bis …“) notiert; INT-21 auf 🔵 Review.

**Entscheidungen:**
- Von Maksym im PR: Filter am Handy im Sheet; bei aktivem Filter aufklappen; Aufklapp-Zustand nicht speichern; Limit 100 vorerst; „Belegt bis …“ mit INT-30; Pfad `/raeume/:roomId` für INT-22. In CLAUDE.md eingetragen: nein (Story-Details, stehen in TASKS.md).
- Status bleibt 🔵 Review, bis der PR gemergt ist (CLAUDE.md, Regeln für den Status) – Josef.

**Probleme / Erkenntnisse:**
- Mit Zeitfilter ist jeder Treffer im Zeitfenster frei; ein eigener Badge für das Zeitfenster bringt deshalb nichts.

**KI-Einsatz:**
- Wofür: Aufklappen beim Filtern samt Tests, Pflege von TASKS.md, SESSIONS.md, README.
- Selbst geprüft/angepasst: Badge-Änderung selbst verworfen und Branch zurückgesetzt; Review durch Maksym.

**Getestet:** `tsc -b`, `npm run lint`, `npm test` (51 Tests grün, 4 neu), `npm run build`. Nicht getestet: Aufklappen beim Filtern im Browser (Stack war gestoppt); Maksyms Prüfung bezog sich auf c0662f1 ohne diese Änderung.

**Nächste Schritte:**
- Folge-Commit pushen, PR mergen, danach INT-21 auf ✅ (TASKS.md und Linear).
## 2026-10-13 · Maksym · Review PR #21 (INT-21), Vorbereitung Zwischenstand

**Dauer:** ca. 1,5 h · **Branch:** maksymgulenko/sitzungsende-2026-10-13 · **Commits/PR:** keine Codeänderung; Review von PR #21
**KI:** Claude Code

**Ziel:** Neue PRs prüfen und den Zwischenstand am 14.10. vorbereiten.

**Gemacht:**
- INT-13 nach Merge von PR #20 (durch Josef) in TASKS.md und Linear auf fertig gesetzt, gemergte Branches gelöscht.
- PR #21 (INT-21 Raumliste, Josef) geprüft: lint, tsc, 47 Tests, build, check:contrast grün; lokal mit Docker die 12 Prüfpunkte aus dem PR durchgeklickt (Mitarbeiterin, Studentin, Testbuchungen für „reserviert“ und „belegt“). Review mit Antworten auf die offenen Fragen formuliert.
- Neue Stories von Julian gesichtet: INT-56 (Nacharbeiten Login/UI-Grundlage) und INT-57 (Redesign „Leitsystem“, ändert die Entscheidungen aus INT-55 und braucht Teamentscheid).
- Sprechtext pro Folie für die Zwischenpräsentation geschrieben (Word-Datei, nicht im Repo), mit Demo-Ablauf und Befehl für Testbuchungen.

**Entscheidungen:**
- Empfehlung: INT-57 erst nach dem Zwischenstand mergen. In CLAUDE.md eingetragen: nein (Teamentscheid offen).

**Probleme / Erkenntnisse:**
- Nach dem Login gehen Filter-Parameter aus einem Link verloren (nur der Pfad wird gemerkt); an Julian für INT-56 weitergegeben.

**KI-Einsatz:**
- Wofür: PR-Prüfung, Testumgebung mit Testbuchungen, Sprechtext und Rückfragen für die Präsentation.
- Selbst geprüft/angepasst: PR #21 selbst im Browser durchgeklickt und freigegeben.

**Getestet:** PR #21 lokal (siehe oben). Keine eigene Codeänderung.

**Nächste Schritte:**
- 14.10.: Stack frisch starten (`docker compose down -v`, `docker compose up --build`), Testbuchungen anlegen, Demo einmal durchspielen.
- Nach dem Zwischenstand: Teamentscheid zu INT-57, danach Buchungslogik (INT-24/25).

---

## 2026-10-19 · Josef · INT-24 (Buchung anlegen mit Regelprüfung, Limits, Doppelbuchungsschutz)

**Dauer:** ca. 1 h · **Branch:** wj5336/int-24-backend-buchung-anlegen-mit-regelprüfung-limits-und-doppelbuchungsschutz · **Commits/PR:** ein Commit auf dem Branch, kein PR
**KI:** Claude Code (Opus 5.5)

**Ziel:** `POST /api/v1/bookings` mit allen fachlichen Regeln, parallelem Limit unter Sperre und 409 bei Doppelbuchung, inklusive Race-Tests gegen PostgreSQL.

**Gemacht:**
- `booking/BookingService`, `BookingController`, `CreateBookingRequest`, `BookingResponse`, `BookingCreated`, `BookingConflictException`, `BookingExceptionHandler`; `BookingRepository.countActiveByUser`, `UserRepository.findByIdForUpdate`; `config/ClockConfig`.
- `BookingIntegrationTest` mit 13 Tests (Happy Path, jede Regel einzeln, zwei Race-Tests mit 6 Threads).
- TASKS.md: INT-24 eingetragen, Hinweise bei INT-25 und INT-29.

**Entscheidungen:**
- Netzwerk-Regel: Pop-up liefert das Gebäude (`networkBuildingId`); Gehzeit als Vorlauf nur im Gebäude des Raums, sonst `min-lead-minutes-remote` – Josef. In CLAUDE.md eingetragen: nein (Detail der Netzwerk-Regel, steht in TASKS.md; ggf. im Review entscheiden).
- Annahmen der KI, noch **nicht** bestätigt (Fragen in der Sitzung unbeantwortet): Statuscodes 400/404/409 mit `code`, Raster nur für den Beginn, gleiche Limits für Admins. Stehen in TASKS.md bei INT-24.

**Probleme / Erkenntnisse:**
- `git pull` in der KI-Shell wieder nicht möglich (Gitea fragt nach Zugangsdaten); gearbeitet auf lokalem `main`-Stand 3e5a291.
- PostgreSQL meldet die Überschneidung als SQLState 23P01; Hibernate liefert den Constraint-Namen, der Service prüft zusätzlich die Meldung.
- Gegenprobe: Ohne `FOR UPDATE` kommen 6 von 6 parallelen Buchungen derselben Person durch; der Race-Test erkennt das.

**KI-Einsatz:**
- Wofür: gesamte Umsetzung, Tests, Gegenprobe, TASKS/SESSIONS.
- Selbst geprüft/angepasst: Netzwerk-Regel vorgegeben; Code und diesen Eintrag liest Josef vor dem Commit gegen.

**Getestet:** `./mvnw verify` grün (81 Tests, 13 neu). Nicht getestet: laufender Docker-Stack, Swagger-UI.

**Nächste Schritte:**
- `git pull`, committen, pushen, PR anlegen; Annahmen (Statuscodes, Raster) im Review klären.
- INT-25 hängt die Alternativen an die 409-Antwort, INT-27 baut den Buchungsdialog darauf auf.

---

## 2026-10-19 · Josef · INT-24 (Nacharbeit: paralleles Limit pro Zeitpunkt)

**Dauer:** ca. 0,5 h · **Branch:** wj5336/int-24-backend-buchung-anlegen-mit-regelprüfung-limits-und-doppelbuchungsschutz · **Commits/PR:** Folge-Commit zu 6930856, kein PR
**KI:** Claude Code (Opus 5.5)

**Ziel:** `max-parallel-per-user` so umsetzen, wie es gemeint ist: höchstens 2 Buchungen gleichzeitig, nicht 2 künftige insgesamt.

**Gemacht:**
- `BookingRepository.findActiveSlotsOfUser` (nur überschneidende aktive Buchungen) statt `countActiveByUser`; neuer Record `booking/TimeSlot` mit `maxConcurrent`; Prüfung in `BookingService.create` umgestellt, Sperre `FOR UPDATE` unverändert.
- `BookingIntegrationTest`: alter Limit-Test ersetzt durch drei Tests (Überschneidung vs. außerhalb, direkt hintereinander, nur aktive Status).
- CLAUDE.md: Parameterbeschreibung und neue Entscheidung; TASKS.md bei INT-24.

**Entscheidungen:**
- Limit gilt pro Zeitpunkt, außerhalb des Zeitraums bestehender Buchungen darf weiter gebucht werden – Josef. In CLAUDE.md eingetragen: ja.
- Gezählt wird die höchste Zahl **gleichzeitig** laufender Buchungen im Zeitraum; zwei Buchungen direkt hintereinander zählen damit nicht doppelt – Annahme der KI (folgt aus „parallel“), im Review bestätigen.

**Probleme / Erkenntnisse:**
- Der erste Stand zählte alle aktiven künftigen Buchungen; das hat Josef beim Testen per Swagger bemerkt.

**KI-Einsatz:**
- Wofür: Umbau der Limit-Prüfung, Tests, Doku.
- Selbst geprüft/angepasst: Regel von Josef präzisiert.

**Getestet:** `./mvnw verify` grün (83 Tests). Danach von Josef manuell im Docker-Stack per Swagger-UI (Stand bebe69d, Demo-Daten): laut Josef alle Fälle erfolgreich, inkl. Limit pro Zeitpunkt, Doppelbuchung, Netzwerk-Regel und Student-Flag (Liste in TASKS.md bei INT-24). Parallele Zugriffe nur über die Race-Tests.

**Nächste Schritte:**
- Pushen, PR anlegen; Annahmen (Statuscodes, Raster nur Beginn, Zählung gleichzeitiger Buchungen) im Review klären.

---

## 2026-10-20 · Josef · INT-26 (Meine Buchungen, Stornieren, vorzeitiges Auschecken, Admin-Buchungsliste)

**Dauer:** ca. 1 h · **Branch:** wj5336/int-26-backend-meine-buchungen-stornieren-vorzeitiges-auschecken-admin-buchungsliste · **Commits/PR:** ein Commit auf dem Branch, kein PR
**KI:** Claude Code (Opus 5.5)

**Ziel:** Endpoints für eigene Buchungen, Stornieren, vorzeitiges Auschecken und die Admin-Buchungsliste inkl. Events und Rechteprüfung.

**Gemacht:**
- `booking/BookingController` um `GET /me`, `DELETE /{id}`, `POST /{id}/checkout` erweitert; neu `AdminBookingController` (`GET /api/v1/admin/bookings`).
- `BookingService.cancel`/`checkout` mit Zeilensperre (`BookingRepository.findByIdForUpdate`); neu `BookingListService`, `BookingSpecifications`, `MyBookingResponse`, `AdminBookingResponse`, `AdminBookingPageResponse`, Events `BookingCancelled`, `BookingCompleted`; `Booking.isActiveAt`; Konfliktcode `INVALID_STATUS`.
- `BookingManagementIntegrationTest` mit 12 Tests.
- TASKS.md: INT-26 eingetragen, Hinweise bei INT-28 und INT-30. CLAUDE.md: Entscheidung zu Storno und Admin-Liste.

**Entscheidungen:**
- Admin-Filter `user` ist eine Nutzer-ID; Storno auch für eingecheckte Buchungen; Admin-Liste nach Beginn aufsteigend – Josef. In CLAUDE.md eingetragen: ja.
- Annahmen der KI, noch **nicht** bestätigt: abgelaufene Reservierung nicht stornierbar (409), Boxcode/PIN nur bei aktiver Buchung, Admin darf fremde Buchungen nicht auschecken, `/me` liefert gespeicherten Status, DELETE → 204. Stehen in TASKS.md bei INT-26.

**Probleme / Erkenntnisse:**
- `git fetch` in der KI-Shell wieder nicht möglich (Gitea fragt nach Zugangsdaten); Branch basiert auf dem INT-24-Stand (24ee7cc), INT-24 ist noch nicht in `main`.
- Erster Testlauf scheiterte, weil Docker noch nicht bereit war; zweiter Lauf ohne Änderung grün.

**KI-Einsatz:**
- Wofür: Implementierung, Tests, TASKS/SESSIONS/CLAUDE.md.
- Selbst geprüft/angepasst: API-Details (user-Filter, Storno eingecheckter Buchungen, Sortierung) von Josef vorgegeben; Code und diesen Eintrag liest Josef vor dem Commit gegen.

**Getestet:** `./mvnw verify` grün (95 Tests, 12 neu). Danach von Josef manuell im Docker-Stack per Swagger-UI (Stand 851bfd7, frische Demo-Daten, Boxcode und laufende eingecheckte Buchung per SQL; Anleitung von der KI): laut Josef alle Fälle erfolgreich (Liste inkl. Zugangsinfo und Filter, Storno eigen/fremd/Admin/ungültig, Checkout eigen/fremd/ungültig mit Gegenprobe Raum frei, Admin-Liste mit Filtern, Pagination und Rechteprüfung; Liste in TASKS.md bei INT-26). Parallele Zugriffe nicht manuell getestet.

**Nächste Schritte:**
- Pushen, PR anlegen; Annahmen im Review klären.
- INT-28 baut das Frontend auf diese Endpoints; INT-30 sperrt im Freigabe-Job ebenfalls die Buchung.