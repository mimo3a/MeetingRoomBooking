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

## 2026-10-13 · Julian · INT-56 (Login-Nacharbeiten und UI-Grundlage härten)

**Dauer:** KI-Läufe ca. 5 h über den 12. und 13.10. · **Branch:** aj8725/int-56-frontend-login-nacharbeiten-und-ui-grundlage-harten · **Commits/PR:** PR #23
**KI:** Claude Code

**Ziel:** Einstieg ins Frontend: Design-Grundlage (PR #13) und Login (PR #20) prüfen und die bestätigten Mängel beheben, bevor weitere Seiten darauf aufbauen.

**Gemacht:**
- Projekt lokal eingerichtet (Node 22, Abhängigkeiten, Lint/Tests/Build auf main geprüft).
- UI-Grundlage aus PR #13 durch drei unabhängige Prüfungen mit Gegenprüfung am Code untersucht, Login aus PR #20 durch vier. Beide PRs wurden währenddessen gemergt, deshalb Folge-Story INT-56 in Linear angelegt.
- INT-56 umgesetzt: Login-Nacharbeiten, Härtung der Grundlage, Seitentitel und Fokus bei Seitenwechsel, neuer Baustein `Notice`. Einzelheiten in TASKS.md.
- `docs/design/README.md` und `docs/design/tokens.md` an den Code angepasst.

**Entscheidungen:**
- Token-Ablage sessionStorage (Julian, deckt sich mit Maksyms Entscheidung vom 13.10.). In CLAUDE.md eingetragen: nein (Story-Detail).
- Aktiver Bereich in Tab-Leiste und Header mit Akzentbalken statt getönter Pille, weil ein Farbton allein gegen „Farbe ist nie das einzige Merkmal“ verstößt. In CLAUDE.md eingetragen: nein, steht in docs/design/README.md.
- Ladezustand der Schaltfläche ohne Beschriftung: Ohne Unschärfe lag der Spinner über lesbarem Text. In docs/design/README.md geändert.
- Neue Gestaltungsrichtung (Schrift, Statusdarstellung, Radien, Palette) bewusst nicht in dieser Story; braucht einen Teamentscheid.

**Probleme / Erkenntnisse:**
- Regeln für reduzierte Bewegung in `@layer base` verlieren gegen Utilities; sie müssen außerhalb der Layer stehen.
- `check:contrast` prüft nur Token-Paare. Rohe Tailwind-Farben auf Seiten sieht es nicht (der Text der drei Platzhalterseiten war im Dunkelmodus kaum lesbar).
- Windows mit `core.autocrlf=true`: `prettier --check .` meldet unveränderte Dateien wegen CRLF.
- INT-13 war in Linear niemandem zugewiesen, Maksym und Julian wollten es am selben Abend angehen. Stories vor dem Start in Linear zuweisen.

**KI-Einsatz:**
- Wofür: Prüfung beider PRs, Umsetzung mit mehreren Agenten auf getrennten Dateien, unabhängige Gegenprüfung mit Wegwerf-Tests, Browserprüfung, diese Einträge.
- Selbst geprüft/angepasst: Story-Zuschnitt, Token-Ablage und Reihenfolge entschieden. Der Code ist von Julian noch nicht Zeile für Zeile gelesen; das steht vor dem Pull Request an.

**Getestet:** lint, tsc, 163 Tests, check:contrast, build grün; im eingebetteten Browser gegen einen lokalen API-Ersatz (siehe TASKS.md INT-56). Nicht getestet: echtes Backend, echte Handys, Safari/iOS/Firefox, Screenreader.

**Nächste Schritte:**
- Julian liest den Diff, dann Commit und Pull Request.
- Einmal gegen das echte Backend prüfen (`docker compose up --build`).
- Gestaltungsrichtung als eigene Story mit dem Team klären.

---

## 2026-10-13 · Julian · INT-57 (Neue Gestaltung „Leitsystem“)

**Dauer:** KI-Läufe ca. 4 h · **Branch:** aj8725/int-57-frontend-neue-gestaltung-leitsystem-hell-mci-bezug-fur · **Commits/PR:** PR #24
**KI:** Claude Code, Claude Design

**Ziel:** Die Oberfläche soll wie ein hochwertiges Buchungssystem aussehen: weiß, modern, mit Bezug zum MCI.

**Gemacht:**
- Entwurf auf einer Design-Leinwand: 16 Zeichenflächen für Desktop, Tablet und Handy, dazu Grundlagen, Breakpoints und drei Logo-Kandidaten.
- Umsetzung für Grundlage, Rahmen und Login (Einzelheiten in TASKS.md, INT-57): Tokens, Noto Sans in zwei Stimmen, Bausteine, Header und Tab-Leiste, neue Marke, Login.
- Testzugänge von der Login-Seite entfernt, samt Schalter in Compose, Dockerfile und `.env.example`.

**Entscheidungen:**
- Bezug zum MCI (Blau, Orange, Noto Sans) statt eigenständiger Gestaltung, und Hell als Standard – beides weicht von den Entscheidungen vom 08.10. ab und braucht die Zustimmung des Teams. In CLAUDE.md eingetragen: nein, erst nach dem Teamentscheid.
- Logo: ein M als Linie mit orangem Punkt (Julian). Das MCI-Logo selbst wird nicht verwendet.
- Keine Testzugänge auf dem Anmeldebildschirm (Julian).

**Probleme / Erkenntnisse:**
- Drei Farbpaare erreichen mit den Entwurfsfarben den Mindestkontrast nicht; sie werden nicht verwendet und stehen dokumentiert im Kontrast-Skript.
- Die Raumliste (INT-21) entsteht parallel auf einem anderen Branch und nutzt dieselben Bausteine. Hinweise zum Mergen stehen in TASKS.md bei INT-57.

**KI-Einsatz:**
- Wofür: Entwurf, Umsetzung mit mehreren Agenten auf getrennten Dateien, unabhängige Prüfung gegen den Entwurf (Abmessungen, Kontrast, Regressionen), Browserprüfung, diese Einträge.
- Selbst geprüft/angepasst: Richtung, Logo und Login-Entscheidung vorgegeben, Entwurf auf der Leinwand angesehen. Der Code ist von Julian noch nicht Zeile für Zeile gelesen.

**Getestet:** lint, tsc, 243 Tests, check:contrast, build grün; im Browser gegen einen lokalen API-Ersatz (siehe TASKS.md INT-57). Nicht getestet: echtes Backend, Docker-Build, echte Handys, Safari/Firefox, Screenreader.

**Nächste Schritte:**
- Pull Requests für INT-56 und INT-57 öffnen, das Team stimmt über die neue Gestaltung ab.
- Einmal gegen das echte Backend prüfen (`docker compose up --build`).
- Fachseiten nach dem Entwurf: Raumdetail und Timeline (INT-22, INT-23), Verwaltung (INT-17, INT-18).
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

## 2026-10-14 · Julian · INT-56 (main mit INT-21 gemergt)

**Dauer:** ca. 0,5 h · **Branch:** aj8725/int-56-frontend-login-nacharbeiten-und-ui-grundlage-harten · **Commits/PR:** Merge-Commit, PR #23
**KI:** Claude Code (Opus 5.5)

**Ziel:** PR #23 wieder mergebar machen, nachdem Josefs Raumliste (INT-21) auf main ist.

**Gemacht:**
- `origin/main` in den Branch gemergt. Konflikte gelöst: `App.tsx` (Route `/raeume/:roomId` übernommen), `RoomsPage.tsx` (Josefs Raumliste), `test/fakeApi.ts` (Raumdaten und Raumsuche von main, Overrides für Fehlerfälle aus INT-56; Handler bekommen jetzt ein `URL`-Objekt), `docs/design/README.md` (Zeilen für `SelectField` und `Checkbox` ergänzt).
- Seitentitel für die Raumdetails: `navigation.ts` kennt Unterseiten (`pages`), `/raeume/:roomId` heißt „Raumdetails“ und gehört zum Bereich Räume; vorher stand dort „Seite nicht gefunden“. 2 Testfälle dazu.

**Entscheidungen:**
- Override `other` greift vor Gebäuden, Tags und Raumsuche, damit Fehlerfall-Tests weiter für alle übrigen Pfade gelten – Julian.

**Probleme / Erkenntnisse:**
- Lokaler Build schlug fehl, weil `node_modules` noch die Schrift aus dem INT-57-Branch hatte; `npm install` nach dem Branchwechsel behebt das.

**KI-Einsatz:**
- Wofür: Konflikte lösen, Seitentitel, Tests.
- Selbst geprüft/angepasst: Ergebnis jedes Konflikts gegen beide Seiten gelesen.

**Getestet:** `tsc -b`, `npm run lint`, `npm test` (196 grün), `npm run build`, `npm run check:contrast`. Nicht getestet: Raumliste gegen das echte Backend (Docker fehlt noch).

**Nächste Schritte:**
- PR #23 reviewen und mergen; danach INT-57 (PR #24) mit main abgleichen und Josefs Raumliste an die neuen Bausteine anpassen.
---

## 2026-10-14 · Julian · INT-57 (INT-56 und INT-21 gemergt, Raumliste im neuen Look)

**Dauer:** ca. 1 h · **Branch:** aj8725/int-57-frontend-neue-gestaltung-leitsystem-hell-mci-bezug-fur · **Commits/PR:** Merge-Commit, PR #24
**KI:** Claude Code (Opus 5.5)

**Ziel:** PR #24 wieder mergebar machen und Josefs Raumliste (INT-21) an die Bausteine aus INT-57 anpassen.

**Gemacht:**
- INT-56-Branch (enthält main mit INT-21) gemergt. Konflikte: `navigation.ts` (Unterseiten aus INT-56 mit Header-Titeln aus INT-57 verbunden), `RoomsPage.tsx` (Josefs Liste mit `PageTitle`), `docs/design/README.md` (Zeilen für `SelectField` und `Checkbox` im Ton von INT-57).
- Raumliste im Leitsystem-Look: Datum und Uhrzeit im Titelblock, am Handy „Filter“ daneben; Raum- und Gebäudenamen in der Schildstimme; Ausstattung als eckige Marken; `SelectField` und `Checkbox` wie `TextField` (44/48 px, `line-strong`, gemeinsamer Fokusrahmen, Radius 4 px).
- Raumdetails: Titel „Raumdetails“ im Header, „Räume“ bleibt in Header und Tab-Leiste markiert.
- `Scrim` mit `forwardRef`: die Warnung beim Öffnen des Sheets (von Josef am 13.10. notiert) ist weg; neuer Test `ui/Sheet.test.tsx`, der mit dem alten `Scrim` fehlschlägt.

**Entscheidungen:**
- Karten bleiben vorerst; Zeilen mit Tagesspur aus dem Entwurf kommen mit INT-22/INT-23, sobald die API die Buchungen des Tages liefert – Julian.

**Probleme / Erkenntnisse:**
- Die Uhr im Titelblock muss per CSS (`hidden md:block`) ausgeblendet werden, nicht per `useMediaQuery`, sonst fehlt sie beim ersten Rendern und der Test für den Tageswechsel schlägt fehl.

**KI-Einsatz:**
- Wofür: Konflikte, Anpassung der Raumliste, Scrim-Fix, Tests, Sichtprüfung im Browser.
- Selbst geprüft/angepasst: Schriftgrößen nach der Sichtprüfung verkleinert (lange Raumnamen brachen in zwei Spalten um).

**Getestet:** `tsc -b`, `npm run lint`, `npm test` (279 grün), `npm run build`, `npm run check:contrast`; Raumliste, Filter-Sheet und Raumdetails im Browser bei 1024 px und 375 px gegen einen lokalen API-Ersatz. Nicht getestet: echtes Backend, Safari, echte Handys.

**Nächste Schritte:**
- PR #23 mergen, danach PR #24 (Teamentscheid zum Look nötig).

---

## 2026-10-14 · Julian · INT-23 (Timeline-Komponente mit Listen-Alternative)

**Dauer:** ca. 3 h (inkl. Prüfung) · **Branch:** aj8725/int-23-frontend-timeline-komponente-tagwoche-mit-ampelstatus-und · **Commits/PR:** Commits „Fixes INT-23“ und „Part of INT-23: Nacharbeit aus der Prüfung“, noch kein PR
**KI:** Claude Code (Opus 5.5)

**Ziel:** Die Kernansicht „Wann ist der Raum frei?“: Timeline für Tag und Woche, bedienbar mit Tastatur, mit gleichwertiger Liste, eingebaut in Raumliste und Raumdetails.

**Gemacht:**
- `timeline/slots.ts`: Viertelstunden in der Öffnungszeit, Blöcke, freie Lücken, Jetzt-Linie, Vorauswahl; Tagesgrenzen nach der Wanduhr, auch über die Zeitumstellung. `timeline/fromApi.ts` und `api/timeline.ts` für die beiden Timeline-Endpunkte aus INT-20.
- `timeline/Timeline` mit `TimelineGrid` (CSS-Grid, `role="grid"`, roving tabindex, Pfeiltasten, Pos1/Ende, Eingabe) und `TimelineList` (gleichwertige Liste mit „Buchen“), Legende, Zeichen in den Blöcken.
- `timeline/BuildingSchedule` auf der Raumliste (Umschalter „Ansicht: Liste | Zeitplan“, ein Gebäude auf einmal, Filter gelten mit), `timeline/RoomSchedule` (Woche oder Tag) auf `/raeume/:id`; beide per `lazy`.
- `booking/BookingSheet` „Raum buchen“ mit vorausgefüllter Zeit, ohne Absenden (Buchungs-API fehlt noch).
- `test/fakeApi.ts` um `GET /rooms/{id}` und die Timelines erweitert, `vite.config.ts`: Tests laufen in Europe/Vienna. Schaufenster `/ui` mit Abschnitt „Zeitplan“, `docs/design/README.md` um `Timeline` und `BookingSheet` ergänzt.
- Tests: 58 neu (`slots.test.ts` 31, `Timeline.test.tsx` 12, `RoomSchedule.test.tsx` 4, `BookingSheet.test.tsx` 4, `RoomsPageSchedule.test.tsx` 7).
- Nacharbeit nach einer kritischen Prüfung des eigenen Stands (zweiter Commit): Spaltenköpfe im Raster (`columnheader` je Stunde mit `aria-colspan`), Leertaste wählt beim Loslassen, gehaltene Eingabetaste nur einmal; Darstellung Raster/Liste bleibt bei Gebäude-, Filter- und Wochenwechsel; „Heute“ mit `aria-disabled` statt `disabled` (Fokusverlust); „Vorbei“ an vergangenen Tagen; Liste ohne eine Landmarke je Zeile und mit „Keine freie Zeit mehr …“/„Dieser Tag ist vorbei.“; Legende mit den Zeichen der Blöcke; Blockname als `title` an den Zellen; Überschneidungen in `blocksFor` abschnittsweise; Beginn hinter der freien Lücke wird am Feld „Von“ gemeldet; Raumdetails nennen den Raum in der Kontextzeile (`fetchRoom`), 404 ohne „stehen bald hier“. 13 Tests dazu (`slots.test.ts` 4, `Timeline.test.tsx` 3, `RoomSchedule.test.tsx` 1, `BookingSheet.test.tsx` 1, `RoomsPageSchedule.test.tsx` 1, neu `RoomDetailPage.test.tsx` 3).

**Entscheidungen:**
- Annahmen der KI, im Review bestätigen: Ansicht in der URL (`?ansicht=zeitplan`); im Zeitplan gelten die übrigen Filter mit; Vorauswahl eine Stunde; abgeschlossene Buchungen zählen nur bis jetzt; „Deine Buchung“ statt „meine Buchung“; Viertelstunden mit Maus ab 768 px schmaler als 24 px, die Liste ist die Alternative; Raumdetails zeigen die Woche schon vor INT-22. In CLAUDE.md eingetragen: nein (Story-Details, stehen in TASKS.md).

**Probleme / Erkenntnisse:**
- Der Rechner läuft in America/Los_Angeles; ohne feste Zeitzone wären Tests mit Tagesgrenzen von Ort zu Ort verschieden. Deshalb `TZ=Europe/Vienna` für alle Vitest-Tests.
- Zwei Umschalter mit „Liste“ auf der Raumliste im Zeitplan: beide bekommen einen sichtbaren Namen („Ansicht“, „Darstellung“).
- Der Zeitplan ließ das Hauptbundle über 500 kB wachsen; per `lazy` jetzt 479 kB.
- Die Prüfung fand Fehler, die die Tests nicht sahen, weil die Timeline beim Laden kurz verschwindet (Darstellung zurück auf Raster) und weil `pointer-events: none` an der Spur den `title` der Blöcke schluckte. Offen geblieben (klein, in TASKS.md): Am Handy liegt der Anfang eines Blocks und die erste Stundenzahl beim Scrollen unter dem stehenden Zeilenkopf.

**KI-Einsatz:**
- Wofür: Umsetzung, Tests, Sichtprüfung mit Playwright gegen einen lokalen API-Ersatz, Doku; danach eine Prüfung als kritischer Reviewer (Akzeptanzkriterien, Rechnung an den Rändern, Tastatur und Screenreader, Entwurf) mit Nacharbeit.
- Selbst geprüft/angepasst: nach der Sichtprüfung Fokusfläche für freie Viertelstunden, sichtbare Namen der Umschalter, Startposition beim Scrollen („jetzt“ statt erste freie Zeit) und Laden ohne Ende bei gescheiterter Suche korrigiert; Funde der Prüfung siehe „Gemacht“.

**Getestet:** `npm run lint`, `npx tsc -b`, `npm test` (nach der Nacharbeit 350 grün in 24 Dateien), `npm run build`, `npm run check:contrast`; im Browser (Chromium) bei 1280, 1024, 768, 375 und 320 px gegen einen lokalen API-Ersatz; nach der Nacharbeit nur das Schaufenster `/ui` (headless Chromium) bei 375, 768 und 1280 px. Nicht getestet: echtes Backend, echte Handys, Safari/iOS, Firefox, Screenreader (auch nicht die neuen Spaltenköpfe), Kontrastmodus, Geräte außerhalb von Europe/Vienna; die Nacharbeit auf Raumliste und Raumseite nur in Vitest.

**Nächste Schritte:**
- Julian: Code und diesen Eintrag gegenlesen, pushen, PR anlegen (nach INT-57).
- INT-27 baut das Absenden in `BookingSheet` ein, INT-22 die übrige Raumseite um `RoomSchedule`.
---

## 2026-10-14 · Julian · INT-23 und INT-22 (Sichtprüfung nach der Umsetzung)

**Dauer:** ca. 0,5 h · **Branch:** aj8725/int-23-frontend-timeline-komponente-tagwoche-mit-ampelstatus-und, danach INT-22 neu darauf gesetzt · **Commits/PR:** Folge-Commit zu INT-23, noch kein PR
**KI:** Claude Code (Opus 5.5)

**Ziel:** Timeline und Raumseite im Browser prüfen, bevor sie ins Review gehen.

**Gemacht:**
- Raumseite, Woche, Belegung der Raumliste bei 1280 und 375 px gegen einen lokalen API-Ersatz angesehen (Playwright, keine Konsolenfehler, kein seitliches Scrollen der Seite).
- Stundenzahlen am Handy: rutschten beim Scrollen halb unter die Zeilenköpfe („4“ statt „14“); jetzt je Stunde ein Spaltenkopf mit klebender Zahl.
- Umschalter der Raumliste heißt „Räume | Belegung“ (`?ansicht=belegung`), damit er sich vom „Zeitplan | Liste“ der Timeline unterscheidet.
- INT-22 per Rebase auf den neuen Stand von INT-23 gesetzt (nichts war gepusht).

**Entscheidungen:**
- „Räume | Belegung“ statt „Liste | Zeitplan“ – Julian.

**Probleme / Erkenntnisse:**
- Der PC läuft in der Zeitzone Pacific; die App rechnet in Gerätezeit, das Backend in Europe/Vienna. Siehe Achtung bei INT-23.

**KI-Einsatz:**
- Wofür: Sichtprüfung, beide Korrekturen, Tests angepasst.
- Selbst geprüft/angepasst: Screenshots vor und nach der Korrektur verglichen.

**Getestet:** `npm run lint`, `npx tsc -b`, `npm test` (391 grün auf INT-22), `npm run build`, `npm run check:contrast`. Nicht getestet: echtes Backend, Safari/iOS, Screenreader.

**Nächste Schritte:**
- Nach PR #23 und #24 pushen und PRs für INT-23 und INT-22 öffnen.

---

## 2026-10-14 · Julian · INT-22 (Raumdetailseite mit Status, Ausstattung, Gehzeit, Zugangsart)

**Dauer:** ca. 3,5 h (inkl. Prüfung) · **Branch:** aj8725/int-22-frontend-raumdetailseite-mit-status-ausstattung-gehzeit · **Commits/PR:** Commits „Fixes INT-22: Raumseite mit Status, Angaben, Zugang und Jetzt buchen“ und „Part of INT-22: Nacharbeit aus der Prüfung“, noch kein PR
**KI:** Claude Code (Opus 5.5)

**Ziel:** Den Platzhalter unter `/raeume/:id` durch die Raumseite ersetzen: alle Angaben des Raums, Zugangsart verständlich erklärt, Öffnungszeiten, Status groß mit nächster freier Zeit, „Jetzt buchen“ und „Zeit wählen“, Rückweg mit Filtern.

**Gemacht:**
- `pages/RoomDetailPage.tsx` nach den Zeichenflächen „Raum“, „Tablet-Raum“ und „Phone-Raum“: Rückweg, Kontextzeile mit Adresse, Raumcode als großes Schild (auch am Handy), Status groß (`rooms/RoomStatusNow`, inkl. „Geschlossen, öffnet …“), Angaben als Zeilen (`rooms/RoomInfo`), Abschnitte Zugang, Öffnungszeiten, Weitere Angaben, darunter die Woche aus INT-23.
- `rooms/RoomBookPanel`: „Jetzt buchen“ (nächste Viertelstunde, 30 bis 60 Minuten, sonst `aria-disabled` mit Begründung) öffnet den `BookingSheet` aus INT-23; „Zeit wählen“ scrollt zum Wochenplan und setzt den Fokus auf dessen Überschrift (`headingRef` an `RoomSchedule`).
- Rechnen ohne React: `timeline/roomNow.ts`, `rooms/openingHours.ts`, `rooms/roomFacts.ts`; Typen `RoomDetails` und `Building.openingHours` in `api/rooms.ts`.
- Rückweg: `RoomCard` gibt den Suchteil der Liste als Router-State mit, `roomsListPath` in `rooms/roomFilters.ts`; ohne State zur ganzen Liste.
- Titel: `<h1>` und Dokumenttitel nennen den Raum, der Header am Handy „Raum“ (`shortTitle` in `navigation.ts`, `withAppName`); `PageTitle` mit den optionalen Eigenschaften `back`, `heading`, `showOnPhone`. Raumseite per `lazy` (Hauptbundle wieder unter 500 kB).
- `test/fakeApi.ts` mit allen Raumfeldern und Öffnungszeiten der Gebäude; Tests: `RoomDetailPage.test.tsx` neu geschrieben (20), `roomNow.test.ts` (9), `openingHours.test.ts` (4), `PageTitle.test.tsx` (+3), `roomFilters.test.ts` (+1), `App.test.tsx` an den neuen Titel angepasst. `docs/design/README.md` (Zeile `PageTitle`) und README (Absatz zur Raumseite) ergänzt.
- Nacharbeit nach einer kritischen Prüfung des Stands (zweiter Commit): „Jetzt buchen“ war zu jeder vollen Viertelstunde eine Minute lang aus und nannte einen falschen Grund (Rundung in `roomNow` passte nicht zum Raster); nächste freie Zeit auch an den Folgetagen („Frei ab morgen um 07:00“, Belegung jetzt sieben Tage ab heute) und „öffnet …“ aus der Timeline-Antwort; Fokus nach dem Buchungsdialog zurück auf „Jetzt buchen“ (`components/ui/Sheet.tsx` gibt den Fokus jetzt allgemein zurück); Schlüsselbox-Text nennt den Check-in; „Frei bis“ nur bei Status frei; Schluss als Grund kurz vor Schluss; GrayText im Kontrastmodus; Belegung lädt neben dem Raum, `RoomSchedule` ohne zweites `lazy`; senkrechte Haarlinien ab dem Tablet; „Lehrende und Mitarbeitende“. 7 Tests dazu (`roomNow.test.ts` 3, `RoomDetailPage.test.tsx` 3, `Sheet.test.tsx` 1), `docs/design/README.md` (Zeile `Sheet`) ergänzt.

**Entscheidungen:**
- Annahmen der KI, im Review bestätigen: Header am Handy „Raum“ wie auf der Zeichenfläche, der Raum selbst steht als großes Schild darunter und im Dokumenttitel; „Jetzt buchen“ bleibt fokussierbar (`aria-disabled`) statt `disabled`; Status „Geschlossen“ auf der Raumseite, wenn der Server „frei“ meldet, aber außerhalb der Öffnungszeit; Kommas statt „·“ in der Kontextzeile; Öffnungszeiten je Wochentag wie im Backend (`TimelineService`). In CLAUDE.md eingetragen: nein (Story-Details, stehen in TASKS.md).

**Probleme / Erkenntnisse:**
- `roomFacts.ts` und eine Komponente `RoomFacts.tsx` vertragen sich unter Windows nicht (Groß-/Kleinschreibung); die Komponente heißt jetzt `RoomInfo.tsx`.
- Die Raumseite zog Rechnen und Buchungsdialog der Timeline ins Hauptbundle (503 kB); per `lazy` wieder 479,65 kB.
- Prettier über den ganzen Ordner `src/rooms` hatte vier fremde Dateien nur in den Zeilenenden geändert; zurückgesetzt.
- Die Uhr der App (`useMinuteClock`) tickt Millisekunden nach dem Minutenwechsel; wer „jetzt“ in Minuten rundet, muss dieselbe Regel wie das Raster (Millisekunden) nehmen, sonst widersprechen sich Raumseite und Zeitplan genau zur Viertelstunde.
- Radix gibt den Fokus nach einem Dialog nur an einen `Dialog.Trigger` zurück; ohne Trigger (unsere Sheets) fiel er auf die Seite. Behoben im `Sheet` selbst, weil es alle Sheets betrifft.
- Vitest: Mit falschen Timern zeichnet jsdom Frames über diese Timer; ein beim Zurückschalten ausstehender Frame ließ in späteren Tests das Schließen eines Sheets hängen. Abhilfe in `afterEach` von `RoomDetailPage.test.tsx`.

**KI-Einsatz:**
- Wofür: Umsetzung, Tests, Sichtprüfung mit Playwright gegen einen lokalen API-Ersatz (auch in einer anderen Zeitzone für „geschlossen“), Doku; danach eigene Prüfung des Stands als Kritiker.
- Selbst geprüft/angepasst: nach der Prüfung zwei fehlende Tests ergänzt („zu kurz für 30 Minuten“, Belegung von heute lädt nicht), README-Satz so geändert, dass er kein Buchen verspricht. Danach eine zweite, strengere Prüfung (Akzeptanzkriterien, Zeitrechnung, Tastatur und Fokus, Entwurf, Texte) mit der Nacharbeit oben; der Fehler zur vollen Viertelstunde und der Fokusverlust wurden vor der Behebung mit einem Test nachgestellt.

**Getestet:** `npm run lint`, `npx tsc -b`, `npm test` (384 grün in 26 Dateien, nach der Nacharbeit 391), `npm run build`, `npm run check:contrast`; im Browser (Chromium) bei 1280, 1024, 768, 375 und 320 px gegen einen lokalen API-Ersatz (siehe TASKS.md); die Nacharbeit im Browser-Bereich der Desktop-App bei 375, 768 und 1024 px (Haarlinien, kein seitliches Scrollen, „Frei ab morgen“, Fokus nach Escape, Rückweg mit Filter). Nicht getestet: echtes Backend, echte Handys, Safari/iOS, Firefox, Screenreader, Kontrastmodus (auch nicht das neue GrayText), Geräte außerhalb von Europe/Vienna, die Nacharbeit bei 320 px.

**Nächste Schritte:**
- Julian: Code und diesen Eintrag gegenlesen, pushen, PR anlegen (nach INT-23).
- INT-27 baut das Absenden in den `BookingSheet` ein (gilt dann auch für „Jetzt buchen“), INT-29 den Mindestvorlauf; der Status „frei“ nach Schluss gehört zu INT-30.
- INT-27/INT-24: entscheiden, ob eine Spontanbuchung „ab jetzt“ beginnen darf; bisher beginnt sie zur nächsten Viertelstunde (um 10:46 erst um 11:00).
---

## 2026-10-14 · Julian · INT-18 (Tag-Verwaltung im Admin-Bereich)

**Dauer:** ca. 1,5 h · **Branch:** aj8725/int-18-frontend-tag-verwaltung-im-admin-bereich · **Commits/PR:** Commit „Fixes INT-18“, kein PR (nicht gepusht)
**KI:** Claude Code (Opus 5.5)

**Ziel:** Admin-Seite „Tags“ mit Liste, Anlegen, Umbenennen und Löschen (vordefinierte nur lesbar), Rückfrage vor dem Löschen mit der Zahl der betroffenen Räume; dazu die Verwaltung als Rahmen mit Unterseiten.

**Gemacht:**
- Verwaltung mit Unterseiten: Routen in `pages/AdminPage.tsx` (`/verwaltung` = Gebäude & Räume als Platzhalter für INT-17, `/verwaltung/tags`, sonst „Seite nicht gefunden“), Rahmen `admin/AdminSection.tsx` mit neuem Baustein `components/SubNav.tsx`, Titel „Tags“ in `navigation.ts`.
- Seite „Tags“: `admin/TagsPage.tsx`, `TagCreateForm.tsx`, `TagRow.tsx` (Zeile und Umbenennen in der Zeile), `DeleteTagDialog.tsx`, Hilfen in `admin/tags.ts` (Prüfung des Namens, Zählung, Fehlertexte, Abfrageschlüssel), API in `api/admin.ts`.
- Raumzahl aus `GET /admin/rooms` (alle Räume inkl. deaktivierter), weil das Löschen den Tag aus genau diesen Räumen entfernt; ohne diese Liste sagt die Seite, dass die Zahl fehlt.
- `ui/Dialog.tsx`: Prop `onCloseAutoFocus`, damit der Fokus nach dem Dialog nicht auf `body` fällt.
- Tests: `admin/tags.test.ts`, `admin/TagsPage.test.tsx`, `pages/AdminPage.test.tsx`, Titel in `App.test.tsx`; Testbackend `test/fakeAdminApi.ts` (Speicher je Test).
- Doku: TASKS.md (INT-18, Notizen bei INT-16, INT-17, INT-56, INT-57), `docs/design/README.md` (Zeile `SubNav`, Satz bei `Dialog`).

**Entscheidungen:**
- Vordefinierte Tags nur lesbar im Frontend, wie das Kriterium sagt; das Backend erlaubt das Umbenennen weiter (Notiz bei INT-16) – Annahme der KI aus dem Kriterium. In CLAUDE.md eingetragen: nein.
- Anlegen über ein Feld über der Liste, Umbenennen in der Zeile statt im Sheet; Löschen mit „Behalten“ als harmloser Aktion – Annahme der KI. In CLAUDE.md eingetragen: nein.
- Unbekannte Adressen unter `/verwaltung` zeigen „Seite nicht gefunden“ (vorher die Verwaltung); die Titel in `navigation.ts` folgen dem – Annahme der KI, offene Notiz aus INT-56. In CLAUDE.md eingetragen: nein.

**Probleme / Erkenntnisse:**
- Radix gibt den Fokus nach `Dialog` und `Sheet` nur an einen Radix-Auslöser zurück; ohne ihn landet er auf `body`. Für den Dialog gelöst, für das Filter-Sheet notiert (INT-57).
- Im Browser fiel auf, was jsdom nicht zeigt: `setQueryData` rendert die Seite vor dem Ende des Bearbeitens, der Fokus nach dem Umbenennen ging verloren. Jetzt wartet er, bis die Schaltfläche wieder da ist.
- Sonner hält Toasts modulweit und spielt sie einem neuen Toaster vor; in Tests nach jedem Fall `toast.dismiss()`.
- Die Standardantwort in `test/fakeApi.ts` beantwortet auch `/admin/rooms` mit der Raumsuche (Seitenobjekt); `fetchAdminRooms` weist das zurück.

**KI-Einsatz:**
- Wofür: Umsetzung, Tests, Prüfung im Browser (Playwright, Chromium headless, lokaler API-Ersatz), TASKS/SESSIONS/Design-Doku.
- Selbst geprüft/angepasst: noch offen – Julian liest Code und Eintrag vor dem Push gegen.

**Getestet:** `npm run lint`, `npx tsc -b`, `npm test` (332 grün, 53 neu), `npm run build`, `npm run check:contrast`, `prettier --check` der geänderten Dateien. Im Browser bei 1280, 768, 375 und 320 px gegen einen lokalen API-Ersatz: Liste, Anlegen, Umbenennen, Löschen mit Toasts, Fehler am Feld, Fokus nach jeder Aktion, kein seitliches Scrollen. Nicht getestet: echtes Backend (Docker), echte Handys, Safari/iOS, Firefox, Screenreader, reduzierte Bewegung über die Systemeinstellung, Windows-Kontrastmodus.

**Nächste Schritte:**
- Julian: Code gegenlesen, pushen, PR nach PR #24 anlegen; im Team klären, ob das Kernset auch über die API fest sein soll (INT-16).
- INT-17 füllt `admin/FacilitiesPage.tsx` und weist Räumen Tags zu.
---

## 2026-10-14 · Julian · INT-18 (Nacharbeit aus der Prüfung)

**Dauer:** ca. 1 h · **Branch:** aj8725/int-18-frontend-tag-verwaltung-im-admin-bereich · **Commits/PR:** Folge-Commit „Part of INT-18“ zu fcb7cb4, kein PR (nicht gepusht)
**KI:** Claude Code (Opus 5.5)

**Ziel:** Den Stand von INT-18 kritisch gegen die Kriterien, das Backend und den Leitsystem-Look prüfen und gefundene Fehler beheben.

**Gemacht:**
- Kriterien geprüft: Liste, Anlegen, Umbenennen, Löschen erfüllt; vordefinierte Tags lassen sich über keinen Weg der Oberfläche ändern (keine Schaltflächen, Bearbeiten nur für eigene Tags, keine Adresse je Tag); die Raumzahl kommt aus `GET /admin/rooms` und passt zum Löschen per ON DELETE CASCADE.
- Behoben: späte Antwort aufs Umbenennen schloss ein anderes Bearbeiten und zog den Fokus weg (`endEdit` prüft den Tag); Dialog ließ sich während des Löschens schließen, obwohl der Tag trotzdem gelöscht wurde; Überschrift „Alle Tags“ ohne Fokusrahmen; Raumzahl beim Öffnen des Dialogs neu laden; Escape auch auf den Schaltflächen beim Umbenennen, kein Abbrechen während des Speicherns; 404 nimmt den Tag sofort aus der Liste; neu getippter Name beim Anlegen bleibt; Hinweis „Räume neu zählen“ am Handy untereinander; ungenutzte Felder aus `AdminRoom` entfernt.
- 12 neue Tests in `admin/TagsPage.test.tsx`; TASKS.md (INT-18) nachgezogen.

**Entscheidungen:**
- Läuft das Löschen, bleibt der Dialog offen und „Behalten“ ist deaktiviert: ein Abbrechen würde den Tag nicht retten – Annahme der KI. In CLAUDE.md eingetragen: nein.
- Lange Namen ohne Leerzeichen im Dialogtitel nicht behoben, weil dafür `ui/Dialog.tsx` geändert werden müsste; als Notiz in TASKS.md – Annahme der KI.

**Probleme / Erkenntnisse:**
- Rückrufe von TanStack-Mutationen laufen auch, wenn die Zeile schon geschlossen ist; wer danach Zustand oder Fokus ändert, muss prüfen, ob die Lage noch dieselbe ist.

**KI-Einsatz:**
- Wofür: Prüfung, Fehlerbehebung, Tests, Doku.
- Selbst geprüft/angepasst: noch offen – Julian liest vor dem Push gegen. Die fünf Tests zu Umbenennen-Antwort, Dialog beim Löschen, Neuzählen und Escape schlagen mit dem alten Stand fehl (geprüft).

**Getestet:** `npm run lint`, `npx tsc -b`, `npm test` (344 grün, 12 neu), `npm run build`, `npm run check:contrast`, `prettier --check` der geänderten Dateien. Nicht getestet: die Nacharbeit im Browser (nur jsdom), echtes Backend (Docker), echte Handys, Safari/iOS, Firefox, Screenreader, Windows-Kontrastmodus.

**Nächste Schritte:**
- Julian: gegenlesen, kurz im Browser prüfen (Fokusrahmen auf „Alle Tags“ nach dem Löschen per Tastatur), pushen, PR nach PR #24.

---

## 2026-10-14 · Julian · INT-17 (Admin-Bereich Gebäude/Stockwerke/Räume)

**Dauer:** ca. 3 h · **Branch:** aj8725/int-17-frontend-admin-bereich-gebaudestockwerkeraume-mit-formularen (von INT-18) · **Commits/PR:** „Fixes INT-17“, kein PR (nicht gepusht)
**KI:** Claude Code (Opus 5.5)

**Ziel:** Seite „Gebäude & Räume“ in der Verwaltung: Baum Gebäude → Stockwerk → Raum, Formulare für alle drei mit Prüfung am Feld und Toast, Räume deaktivieren statt löschen, am Handy einspaltig.

**Gemacht:**
- Baum `admin/FacilityTree.tsx` (Gebäude aufklappbar per Schaltfläche mit `aria-expanded`, Stockwerke von unten nach oben, Räume als Schaltflächen), Seite `admin/FacilitiesPage.tsx` mit Sheet-Steuerung und Fokus nach dem Schließen, „Gebäude anlegen“ im Titelblock (`aside` an `AdminSection`).
- Formulare im `Sheet`: `admin/BuildingSheet.tsx`, `admin/FloorSheet.tsx` (Löschen mit Rückfrage nur ohne Räume), `admin/RoomSheet.tsx` (alle Felder aus `RoomRequest`, Zugangsart mit Erklärsatz, Boxcode/Abholhinweis nur bei Schlüsselbox, Tags als Chips, eigene Öffnungszeiten), gemeinsamer Rahmen `admin/FormSheet.tsx`, Baustein `admin/OpeningHoursField.tsx`.
- Logik ohne Oberfläche: `admin/facilityForms.ts` (Werte, Prüfung wie das Backend, Anfragen, Fehler des Servers am Feld), `admin/openingHours.ts`, `admin/facilities.ts` (Baum, Beschriftungen, Cache); API in `api/admin.ts`.
- Bausteine: `ui/Sheet.tsx` mit `onCloseAutoFocus` (minimal, durchgereicht), neu `ui/TextAreaField.tsx`; `docs/design/README.md` nachgezogen.
- Tests: `admin/facilityForms.test.ts` (25), `admin/FacilitiesPage.test.tsx` (31); Testbackend `test/fakeAdminApi.ts` um Gebäude, Stockwerke und Räume erweitert. TASKS.md: INT-17, Notizen bei INT-15, INT-18 und INT-57.

**Entscheidungen:**
- Alle Formulare im Sheet statt Raumformular neben dem Baum wie im Entwurf – so beauftragt; in TASKS.md als Abweichung notiert. In CLAUDE.md eingetragen: nein.
- Deaktivieren nur über `DELETE` (Backend prüft dort die Buchungen); Speichern schickt immer den bisherigen `active`-Wert, „Wieder aktivieren“ speichert mit `active: true`. Die Lücke, dass PUT mit `active: false` die Prüfung umgeht, steht bei INT-15 – Annahme der KI aus dem Backend-Code. In CLAUDE.md eingetragen: nein.
- Zugangsart ohne Vorauswahl beim Anlegen, Boxcode optional wie im Backend, neue Gebäude mit Vorschlag Mo–Fr 07:00–22:00, Sa 08:00–18:00 – Annahmen der KI. In CLAUDE.md eingetragen: nein.

**Probleme / Erkenntnisse:**
- Chrome fügt beim Namen für Screenreader zwischen Flex-Elementen eigene Leerzeichen ein („MCI I , Adresse“), jsdom schneidet dagegen Leerzeichen am Rand von Kindelementen ab. Zeilen mit mehreren Teilen haben deshalb ein `aria-label`, das mit dem sichtbaren Namen beginnt; Leerzeichen vor versteckten Teilen stehen im Elternelement.
- Am Handy schob ein langer Straßenname die Zahl der Räume zur Seite; Adresse und Zahl stehen dort jetzt unter dem Namen.
- Ein Raum-Eintrag bei den Öffnungszeiten überschreibt das Gebäude je Wochentag; „geschlossen“ für einen einzelnen Raum gibt das Datenmodell nicht her.
- Docker lief nicht; geprüft wurde im Browser gegen den Vite-Entwicklungsserver mit dem Testbackend als Middleware (nur lokal, nicht im Repo).

**KI-Einsatz:**
- Wofür: Umsetzung, Tests, Prüfung im Browser (Playwright, Chromium headless), Doku; danach eigene Prüfung mit Nacharbeit (Namen für Screenreader, Handy-Layout, Hinweistexte).
- Selbst geprüft/angepasst: noch offen – Julian liest Code und Eintrag vor dem Push gegen.

**Getestet:** `npm run lint`, `npx tsc -b`, `npm test` (400 grün, 56 neu), `npm run build`, `npm run check:contrast`, `prettier --check` der geänderten Dateien. Im Browser bei 1280, 768, 375 und 320 px: Baum ohne seitliches Scrollen, Formulare, Speichern und Anlegen mit Fokus auf der Zeile, 409 beim Deaktivieren, Stockwerk löschen mit Rückfrage, Escape. Nicht getestet: echtes Backend (Docker), echte Handys, Safari/iOS, Firefox, Screenreader, Wischen am Sheet, reduzierte Bewegung über die Systemeinstellung, Windows-Kontrastmodus.

**Nächste Schritte:**
- Julian: gegenlesen, im Docker-Stack gegen das echte Backend prüfen, pushen, PR nach PR #24 und INT-18.
- Im Team (INT-15, Patrick): Buchungsprüfung auch bei PUT mit `active: false`; Text der 409 beim Stockwerk.

---

## 2026-10-14 · Julian · INT-17 (Nacharbeit aus der Prüfung)

**Dauer:** ca. 1,5 h · **Branch:** aj8725/int-17-frontend-admin-bereich-gebaudestockwerkeraume-mit-formularen · **Commits/PR:** Folge-Commit „Part of INT-17“ zu 7f1a1b9, kein PR (nicht gepusht)
**KI:** Claude Code (Opus 5.5)

**Ziel:** Den Stand von INT-17 kritisch gegen die Kriterien aus Linear, die DTOs und Services im Backend, die Entwürfe `Verwaltung.dc.html`/`Phone-Verwaltung.dc.html` und die Barrierefreiheit prüfen und gefundene Fehler beheben.

**Gemacht:**
- Kriterien geprüft: Baum (aufklappbar, per Tab/Enter/Leertaste bedienbar, jede Schaltfläche mit dem Objekt im Namen), Formulare für Gebäude, Stockwerk und Raum, Fehler am Feld, Erfolgs-Toast, Deaktivieren statt Löschen mit Hinweis, einspaltig unter 768 px: erfüllt. Anfragen gegen `BuildingRequest`, `FloorRequest`, `RoomRequest` und die Services verglichen (Feldnamen, Enums, Zeiten als „HH:MM“, `null` statt leerer Texte, Boxcode nur bei KEYBOX, PUT ersetzt Tags und Öffnungszeiten): passt.
- Behoben: Meldungen des Servers zu Feldern ohne Fehlerzeile gingen verloren (jetzt im Hinweis); Fokus nach Fehlern übersprang keine ausgeblendeten Felder; Meldung zu allen Öffnungszeiten des Gebäudes ohne Fokusziel; Fehler der Zugangsart nur an der Gruppe, jetzt auch an jeder Option; Hinweis zum Wegfall von Boxcode/Abholhinweis auch für eingetippte Werte; gelöschter Tag beim Speichern mit verständlichem Text, neu geladener Liste und Weglassen beim nächsten Speichern; lange Namen ohne Leerzeichen im Baum (`min-w-0`); liegengebliebenes Fokusziel; Text unter „Wieder aktivieren“ beim Gebäude; ungenutztes `treeIds.heading`.
- 8 neue Tests (`admin/facilityForms.test.ts` 2, `admin/FacilitiesPage.test.tsx` 6), zwei bestehende erweitert bzw. angepasst; TASKS.md (INT-17) nachgezogen.

**Entscheidungen:**
- Eine 400 zu `tagIds` heißt im Formular immer „Tag inzwischen gelöscht“, weil es nur Tags aus der geladenen Liste schickt – Annahme der KI. In CLAUDE.md eingetragen: nein.
- Fehler zu Anzeige und Fensterseite stehen im Hinweis statt am Feld, weil `SelectField` keine Fehlerzeile hat und der Baustein dafür nicht geändert werden sollte – Annahme der KI. In CLAUDE.md eingetragen: nein.
- Nicht geändert, als Notiz in TASKS.md: Rückfrage bei ungespeicherten Eingaben, Fokus beim Öffnen des Sheets, Ladezustand von `Button` (Fokus fällt heraus), ein `role="alert"` je Feldfehler, doppeltes `roomCountLabel` (Datei von INT-21), Auswahlfeld statt zwei Zeilen bei den Öffnungszeiten des Raums.

**Probleme / Erkenntnisse:**
- `aria-invalid` ist an `role="radio"` nicht erlaubt (jsx-a11y meldet es zu Recht); `role="radiogroup"` an einem `fieldset` lehnt die Regel `no-noninteractive-element-to-interactive-role` ab. Der Fehler hängt deshalb über `aria-describedby` an Gruppe und Optionen.
- `overflow-wrap: break-word` verkleinert die Mindestbreite eines Flex-Elements nicht; ohne `min-w-0` bricht ein langes Wort nicht um, sondern schiebt die Zeile über den Rand.

**KI-Einsatz:**
- Wofür: Prüfung, Fehlerbehebung, Tests, Doku.
- Selbst geprüft/angepasst: noch offen – Julian liest vor dem Push gegen. Die neuen Tests zu den Fehlern (alle außer dem zum Wechsel des Stockwerks) schlagen mit dem alten Stand fehl (geprüft).

**Getestet:** `npm run lint`, `npx tsc -b`, `npm test` (408 grün, 8 neu), `npm run build`, `npm run check:contrast`, `prettier --check` der geänderten Dateien. Nicht getestet: die Nacharbeit im Browser (nur jsdom; das Umbrechen langer Namen ist aus den Klassen abgeleitet), echtes Backend (Docker), echte Handys, Safari/iOS, Firefox, Screenreader, Windows-Kontrastmodus.

**Nächste Schritte:**
- Julian: gegenlesen, im Docker-Stack gegen das echte Backend prüfen (auch einen sehr langen Raumnamen bei 320 px), pushen, PR nach PR #24 und INT-18.
- Im Team: ob Formulare bei ungespeicherten Eingaben nachfragen sollen und ob `ui/Button.tsx` im Ladezustand fokussierbar bleiben soll (betrifft die ganze App).
---

## 2026-10-14 · Julian · INT-18 und INT-17 (Sichtprüfung nach der Umsetzung)

**Dauer:** ca. 0,5 h · **Branch:** aj8725/int-17-frontend-admin-bereich-gebaudestockwerkeraume-mit-formularen · **Commits/PR:** Folge-Commit zu INT-17, noch kein PR
**KI:** Claude Code (Opus 5.5)

**Ziel:** Verwaltung (Tags, Gebäude & Räume) im Browser prüfen, bevor sie ins Review geht.

**Gemacht:**
- Tags und Gebäudebaum bei 1280 und 375 px angesehen; Raumformular durchgespielt (Zugangsart wechseln blendet Boxcode und Abholhinweis aus, leerer Name zeigt den Fehler am Feld); Tag per Tastatur angelegt und gelöscht (Fokus erst auf „Behalten“, danach sichtbar auf „Alle Tags“, Toast).
- Fehlerfokus im Sheet: Das Feld landete am Handy am oberen Rand, die Beschriftung war abgeschnitten; `focusFirstError` scrollt es jetzt in die Mitte.

**Entscheidungen:**
- Trennpunkte „·“ in der Verwaltung bleiben, weil die Zeichenfläche „Verwaltung“ sie so zeigt (die Raumseite nutzt Kommas) – im Review klären – Julian.

**Probleme / Erkenntnisse:**
- Keine neuen; offene Backend-Lücken stehen bei INT-15 und INT-16.

**KI-Einsatz:**
- Wofür: Sichtprüfung per Playwright, eine Korrektur.
- Selbst geprüft/angepasst: Screenshot vor und nach der Korrektur verglichen.

**Getestet:** `npm run lint`, `npx tsc -b`, `npm test` (408 grün), `npm run build`, `npm run check:contrast`. Nicht getestet: echtes Backend, Safari/iOS, Screenreader.

**Nächste Schritte:**
- Nach PR #23 und #24 pushen und PRs für INT-18 und INT-17 öffnen.

---

## 2026-10-15 · Julian · INT-45 (Playwright-E2E-Tests mit axe-core)

**Dauer:** ca. 1,5 h · **Branch:** aj8725/int-45-playwright-e2e-tests-mit-axe-core-fur-die-hauptflusse · **Commits/PR:** „Part of INT-45“ (vor dem Push von „Fixes“ umbenannt), kein PR
**KI:** Claude Code (Opus 5.5)

**Ziel:** Playwright mit axe-core einrichten; Hauptflüsse (Anmelden, Raum suchen, buchen, einchecken, auschecken; Admin legt Raum an; Studierende sehen nur freigegebene Räume) und axe auf allen Hauptseiten, Testdaten aus dem Seed, Lauf in der CI gegen Docker Compose.

**Gemacht:**
- `@playwright/test` 1.64.1 und `@axe-core/playwright` 4.14.0 (exakt), `frontend/playwright.config.ts`, Skript `npm run e2e`, `tsconfig.e2e.json` (läuft mit `tsc -b`), ESLint für `e2e/`, Vitest lässt `e2e/**` aus.
- Hilfen in `frontend/e2e/support/`: `seed.ts` (Testnutzer und Räume aus `DemoDataSeeder`, Zugangsdaten aus der Umgebung), `auth.ts` (Anmeldung über die API plus Token per `addInitScript`, Anmeldung über das Formular), `api.ts`, `names.ts` (Namen der Zeilen in der Verwaltung), `axe.ts` (WCAG-Tags, lesbare Fehlerliste, Bericht als Anhang, Warten auf ruhige Sheets), `clock.ts` (Uhr im Browser auf dem nächsten Werktag 09:50).
- Tests: `login.spec.ts` (Formular je Rolle, falsches Passwort), `room-booking.spec.ts` (Filter, Raumseite, „Jetzt buchen“ und „Zeit wählen“ öffnen den Dialog vorausgefüllt; Buchen, Einchecken, Auschecken als `test.fixme` mit Story-Nummern), `admin-room.spec.ts` (Raum anlegen, in der Raumliste sehen, deaktivieren), `student-rooms.spec.ts` (Liste, Belegung, direkter Link), `a11y.spec.ts` (axe auf allen Hauptseiten, Räume und Raumseite auch bei 375 px).
- axe-Befund behoben: `label-content-name-mismatch` an den Zeilen der Verwaltung (`admin/FacilityTree.tsx`: Leerzeichen zwischen den Flex-Teilen, Reihenfolge im Namen eines deaktivierten Gebäudes wie sichtbar), dazu ein Vitest-Test.
- `.github/workflows/e2e.yml` (nur von Hand): Compose hoch, warten, `npm ci`, Chromium installieren, `npm run e2e`, Report als Artefakt, Compose runter.
- README-Abschnitt „E2E-Tests (Playwright mit axe-core)“; TASKS.md: INT-45, Notizen bei INT-9, INT-11, INT-17, INT-19, INT-21, INT-24, INT-26, INT-27, INT-31, INT-32.

**Entscheidungen:**
- Anmeldung in den Tests über die API und ein Init-Skript, weil `storageState` den sessionStorage nicht speichert; das Formular prüft je Rolle ein eigener Test – Annahme der KI. In CLAUDE.md eingetragen: nein.
- Uhr im Browser angehalten (nächster Werktag 09:50), damit „Jetzt buchen“ unabhängig von Tageszeit und Wochentag geht; der Server behält die echte Zeit – Annahme der KI. In CLAUDE.md eingetragen: nein.
- Workflow nur mit `workflow_dispatch` auf dem GitHub-Spiegel; automatischer Start und Gitea oder GitHub bleiben Teamentscheidung (INT-9). In CLAUDE.md eingetragen: nein.
- Der Admin-Test deaktiviert seinen Raum am Ende (löschen kann man Räume nicht); je Lauf bleibt ein deaktivierter Raum in der Datenbank. In CLAUDE.md eingetragen: nein.

**Probleme / Erkenntnisse:**
- Docker lief nicht (Neustart ausstehend). Geprüft wurde gegen den Vite-Entwicklungsserver mit einem lokalen Ersatz für die API, der Seed-Daten und die Regeln der Services nachbildet (nicht im Repo).
- axe vergleicht den sichtbaren Text eines Elements mit seinem Namen; Flex-Elemente ohne Leerzeichen dazwischen ergeben für axe ein Wort („MCI IUniversitätsstraße“). Chrome fügt beim Namen eigene Leerzeichen ein, axe nicht.
- Unter Last (zehn parallele Browser) gingen in der Raumliste Filter verloren, wenn zwei Änderungen kurz hintereinander kamen: `BrowserRouter` rendert Adressänderungen als Transition, die Filterform rechnet mit dem Stand des letzten Renders. Nur notiert (INT-21), der Test wartet nach jedem Filter auf die Liste.
- Das Hauptbundle ist seit dem Zusammenführen 537 kB (Vite warnt ab 500 kB); nicht von INT-45, Notiz bei INT-17.

**KI-Einsatz:**
- Wofür: Einrichtung, Tests, lokaler API-Ersatz, Fehlersuche, Behebung des axe-Befunds, Doku.
- Selbst geprüft/angepasst: noch offen – Julian liest Code und Eintrag vor dem Push gegen und lässt die Tests nach dem Neustart gegen Docker Compose laufen.

**Getestet:** `npm run lint`, `npx tsc -b`, `npm test` (521 grün, 1 neu), `npm run build`, `npm run check:contrast`, Prettier der geänderten Dateien. E2E mit Chrome 155 gegen den Vite-Server und den API-Ersatz: 20 grün, 3 `fixme` übersprungen, mit `--repeat-each=4` 80 von 80 grün. Nicht getestet: Lauf gegen Docker Compose mit echtem Backend, der GitHub-Workflow, das Chromium von Playwright (`CI=true`), Firefox, WebKit, echte Handys, die `fixme`-Schritte.

**Nächste Schritte:**
- Julian: nach dem Neustart `docker compose up -d --build` und `npm run e2e`; danach den Workflow auf dem Spiegel einmal von Hand starten; pushen und PR.
- Im Team (INT-9): automatischer Start der E2E-Tests, Gitea Actions oder GitHub-Spiegel.
- Später: `fixme` entfernen, wenn INT-24/INT-27 und INT-31/INT-32/INT-26 fertig sind.

---

## 2026-10-15 · Julian · INT-45 (Prüfung und Nacharbeit)

**Dauer:** ca. 1 h · **Branch:** aj8725/int-45-playwright-e2e-tests-mit-axe-core-fur-die-hauptflusse · **Commits/PR:** „Part of INT-45: Nacharbeit aus der Prüfung“, kein PR (nicht gepusht)
**KI:** Claude Code (Opus 5.5)

**Ziel:** INT-45 kritisch gegen die Akzeptanzkriterien, das Backend (Seed, Endpunkte, Rechte) und die Teamregeln prüfen und Befunde beheben.

**Gemacht:**
- Kriterien geprüft: Playwright mit axe eingerichtet (erfüllt); Abläufe teilweise (Suchen und Buchungsdialog laufen, Buchen/Einchecken/Auschecken nur als `fixme`, Backend fehlt); axe ohne Verstöße, scheitert bei Verstoß (erfüllt, mit einer Probe nachgewiesen); CI gegen Compose eingerichtet, nie gelaufen; Testdaten aus dem Seed (erfüllt).
- Abgeglichen mit dem Backend: Antworten von Login, Raumsuche (`size` ≤ 100), `GET /admin/rooms` (Liste), `DELETE /admin/rooms/{id}` (204), 404 für gesperrte Räume, eindeutiger Raumname je Stockwerk auch für deaktivierte Räume, kein Login-Limit, Seed-Buchungen relativ zu „heute“ in Wien. Versionen `actions/checkout@v7`, `setup-node@v7`, `upload-artifact@v7` gibt es; `e2e.yml` ist gültiges YAML.
- Behoben: Ablauf Buchen/Einchecken/Auschecken in eigenem Raum (II-1.09 Teamraum) statt I-2.01, sonst hätte er nach dem Einschalten die parallelen Tests gestört; toter Parameter `pinClock` entfernt; Rolle im Header genau geprüft (für den Admin war die Prüfung durch den Namen „Admin Demo“ immer wahr); neuer Raum im Admin-Test ausdrücklich nicht für Studierende; Studierende: Verwaltung in Oberfläche und API gesperrt (403); axe zusätzlich auf „Kein Zugriff“, Räume bei 768 px, Anmeldung, Meine Buchungen und Verwaltung bei 375 px; Kommentar zu den Öffnungszeiten des Seeds korrigiert. `e2e.yml` startet vorerst auch bei Push auf Branches mit `int-45` im Namen: `workflow_dispatch` bietet GitHub erst an, wenn die Datei auf `main` liegt, sonst ginge der erste Lauf, den die bisherige Doku vor dem Merge vorsah, gar nicht.
- README-Tabelle, TASKS.md (INT-45, Notizen bei INT-5 und INT-11) nachgezogen.

**Entscheidungen:**
- Raum für den späteren Buchungsablauf: II-1.09 Teamraum (offen, im Seed ohne Buchungen) – Annahme der KI. In CLAUDE.md eingetragen: nein.
- Zusätzlicher `push`-Auslöser in `e2e.yml`, eng auf Branches von INT-45 begrenzt, bis INT-9 entscheidet – Annahme der KI. In CLAUDE.md eingetragen: nein.
- Commit 677cb4a („Fixes INT-45“) vor dem Push in „Part of INT-45“ umbenannt (Julian, 15.10.).

**Probleme / Erkenntnisse:**
- „Fixes INT-45“ widerspricht CLAUDE.md, solange zwei Kriterien offen sind; Linear würde die Story beim Merge schließen.
- Der Spiegel braucht für Workflow-Dateien ein Token mit Scope `workflow`; ob `GH_PUSH_TOKEN` ihn hat, ist unbekannt (Notiz bei INT-5).
- Lena hat im Seed schon zwei künftige Buchungen bei einem Limit von zwei; der Buchungsablauf braucht beim Einschalten eventuell ein anderes Konto (je nachdem, wie INT-24 „parallel“ zählt).
- Ein erster Versuch mit `vite preview` auf Port 5194 traf einen fremden, schon laufenden Server einer anderen Arbeitskopie (andere App-Version, 10 Fehler); verworfen und auf Port 5197 wiederholt. Die Tests haben dort nichts angelegt (der Admin-Test scheiterte vor dem Anlegen).

**KI-Einsatz:**
- Wofür: Prüfung von Code, Workflow und Doku gegen Backend und Kriterien, Nacharbeit, Testläufe.
- Selbst geprüft/angepasst: noch offen – Julian liest die Änderungen vor dem Push gegen.

**Getestet:** `npm run lint`, `npx tsc -b`, `npm test` (521 grün), `npm run build`, `npm run check:contrast`, Prettier der geänderten Dateien. E2E mit Chrome gegen den API-Ersatz (Port 8193): Vite-Server 26 grün, 3 `fixme`; `--repeat-each=3` 78 von 78; `CI=true` (ein Worker) 26 grün; Produktionsbuild über `vite preview` 26 grün. Nicht getestet: Docker Compose mit echtem Backend und PostgreSQL, der GitHub-Workflow, das Chromium von Playwright, Firefox, WebKit, echte Handys, die `fixme`-Schritte.

**Nächste Schritte:**
- Julian: Commit-Schlüsselwort von 677cb4a klären, Token-Scope des Spiegels prüfen lassen (Maksym), nach dem Neustart gegen Docker Compose laufen lassen, dann pushen und PR.

---

## 2026-10-15 · Julian · INT-43 (Kiosk-Seite „Türanzeige“ pro Raum)

**Dauer:** ca. 1,5 h · **Branch:** aj8725/int-43-kiosk-seite-turanzeige-pro-raum · **Commits/PR:** Commit „Fixes INT-43: Türanzeige für ein Tablet an der Tür, ohne Login“, noch kein PR
**KI:** Claude Code (Opus 5.5)

**Ziel:** `/display/{roomId}` als Türschild für ein beliebiges Tablet: ohne Login, nur Raum, Status, Zeiten und nächste Buchung, Ampel als Fläche, aktualisiert sich selbst; dazu ein öffentlicher Endpunkt ohne Personendaten und ein Hinweis fürs Manual.

**Gemacht:**
- Backend: `GET /api/v1/display/rooms/{id}` (`booking/DisplayController`, `DisplayService`, `DisplayRoomResponse`), in `SecurityConfig` nur GET unter `/api/v1/display/**` ohne Login. Status und nächste Buchung aus `RoomService.getVisible` (Statusberechnung der Raumsuche), Öffnungszeiten und Buchungen aus `TimelineService.roomTimeline` (sieben Tage ab heute, ohne Nutzer), neu nur `BookingRepository.findRunningCheckinDeadlines`. Antwort ohne Nutzer, IDs, `mine`, PIN, Boxcode, Schlüsselhinweis; 404 als Problem Details für unbekannte und deaktivierte Räume.
- Backend-Tests: `booking/DisplayServiceTest` (7, ohne Datenbank), `DisplaySecurityTest` (4, Web-Schicht mit echter Sicherheitskonfiguration), `DisplayIntegrationTest` (7, Testcontainers).
- Frontend: Route `display/*` außerhalb von `RequireAuth` und `Layout` (lazy), `api/display.ts` ohne Token, `pages/DisplayPage.tsx` (Ampel über die ganze Breite, Raumcode und Uhr, Status groß mit Zeit und Check-in-Frist, „Heute“ mit nächster Buchung, `DayTrack`, Legende, Marke; Vollbild-Meldungen für Laden, unbekannten Raum und fehlende Verbindung), `display/displayNow.ts` (Rechnen ohne React), `display/useWakeLock.ts`. Polling 15 s plus `visibilitychange`/`online`, Hinweis „Stand 10:42, keine Verbindung“ bei gescheiterter Aktualisierung. Titel „Türanzeige“ in `navigation.ts`. Admin-Link „Türanzeige öffnen (neuer Tab)“ auf der Raumseite; `StatusGlyph` exportiert.
- Frontend-Tests: `display/displayNow.test.ts` (16), `pages/DisplayPage.test.tsx` (20: alle Zustände, falsche Adressen, Polling, veralteter Stand, Fokus und Netz, kein Login in der App, 401 meldet niemanden ab, Titel, Wake Lock), `pages/RoomDetailPage.test.tsx` (+3, Link nur für Admins). `test/fakeApi.ts` kennt die Türanzeige (`displayRoom`).
- Doku: `docs/manual/tuerranzeige.md` (was sie zeigt, Datenschutz, Adresse, Tablet im Kiosk-Modus für Android und iPad, Bildschirm wach, Netz), README-Abschnitt, `docs/design/README.md` (Farbregel „Ausnahme Türanzeige“, Zeile `DisplayPage`), vier Kontrastpaare in `scripts/contrast.mjs` und `docs/design/tokens.md`. TASKS.md: INT-43 und Notizen bei INT-12, INT-15, INT-22, INT-30, INT-42, INT-53, INT-57.

**Entscheidungen:**
- Annahmen der KI, im Review bestätigen: öffentlicher Endpunkt unter `/api/v1/display/**` (nur GET) statt eines Tokens pro Tablet; Antwort mit `currentStart`/`currentEnd`, `checkinDeadline`, `openToday`, `nextOpening` und `todayBookings` (`status` statt eines eigenen `kind`, damit das Frontend die Blöcke der Timeline wiederverwendet); „Geschlossen“ auf dunkler Fläche (`ink`), Gelb mit Schraffur-Band; der Status steht in der Mitte der farbigen Fläche; keine Zeile „reserviert ab …“, weil der Server „reserviert“ erst ab Beginn meldet; Link auf der Raumseite nur für Admins, in einem neuen Tab. In CLAUDE.md eingetragen: nein (der öffentliche Endpunkt ist eine API-Entscheidung und wartet aufs Backend-Review, siehe TASKS.md bei INT-43, INT-15, INT-30).

**Probleme / Erkenntnisse:**
- Alle Raum-Endpunkte verlangen ein Token; ohne eigenen öffentlichen Endpunkt ginge die Türanzeige nicht. Ein ungültiges Token lehnt der Resource Server auch auf dem öffentlichen Pfad ab, deshalb fragt das Frontend ausdrücklich ohne Token.
- „Geschlossen“ in Schildgröße passte am Tablet hoch und am Handy nicht in die Breite; das Statuswort ist jetzt zusätzlich auf 14 vw begrenzt. In der ersten Fassung scrollte „Reserviert“ mit Check-in-Satz bei 1024 × 768 um 28 px; Legende und Marke teilen sich seitdem eine Zeile.
- Im Ersatz-Backend endet der Pfad der Türanzeige wie `/rooms/{id}`; die Route muss davor stehen.
- TanStack Query pausiert Abfragen ohne Netz still; mit `networkMode: 'always'` scheitern sie und der Hinweis erscheint. Ein `online`-Ereignis löst nur nach einem `offline` einen Abruf aus.

**KI-Einsatz:**
- Wofür: Umsetzung Backend und Frontend, Tests, Sichtprüfung mit Playwright (installiertes Chrome, lokaler Ersatz für den Endpunkt, feste Uhr) bei sieben Bildschirmgrößen, Doku und Manual-Entwurf.
- Selbst geprüft/angepasst: Gegenproben, dass die Tests etwas prüfen (ohne `permitAll` scheitern 2 von 4 Sicherheitstests, ohne `auth: false` 2 Seitentests); nach der Sichtprüfung Größen und Abstände für 1024 × 768 und 768 × 1024 nachgezogen, Status mittig gesetzt, Meldung für „Server antwortet nicht“ von „keine Verbindung“ getrennt.

**Getestet:** Frontend `npm run lint`, `npx tsc -b`, `npm test` (430 grün in 28 Dateien), `npm run build`, `npm run check:contrast`; im Browser (Chrome, Playwright, gegen einen lokalen Ersatz) bei 1024 × 768, 768 × 1024, 1366 × 1024, 1280 × 800, 1024 × 600, 375 × 667 und 320 × 568 alle Zustände ohne Scrollen, veralteter Stand, Anfragen ohne Token, Kontrastmodus und reduzierte Bewegung per Emulation. Backend mit JDK 21: Kompilieren von Code und Tests, `DisplayServiceTest` und `DisplaySecurityTest` grün. Nicht getestet: `DisplayIntegrationTest` und das übrige `./mvnw verify` (Testcontainers, Docker auf dem Rechner nicht verfügbar), echtes Backend und Docker-Stack, Swagger, echte Tablets (Bildschirmfixierung, Kiosk-Browser, Geführter Zugriff, Wake Lock über HTTPS), Safari/iOS, Firefox, Screenreader, Geräte außerhalb von Europe/Vienna, Lesbarkeit aus drei Metern an einem echten Gerät.

**Nächste Schritte:**
- Julian: Code und diesen Eintrag gegenlesen; `./mvnw verify` mit Docker laufen lassen (`DisplayIntegrationTest`); die Seite an einem echten Tablet einrichten und die Anleitung im Manual danach anpassen; pushen und PR anlegen (nach INT-22).
- Backend-Review (Patrick, Oleksandr): öffentlichen Endpunkt bestätigen oder ändern, danach in CLAUDE.md unter „Getroffene Entscheidungen“ eintragen.
- INT-53 übernimmt `docs/manual/tuerranzeige.md` mit Screenshots.

---

## 2026-10-15 · Julian · INT-43 (Prüfung der Türanzeige und Nacharbeit)

**Dauer:** ca. 1,5 h · **Branch:** aj8725/int-43-kiosk-seite-turanzeige-pro-raum · **Commits/PR:** Commit „Part of INT-43: Nacharbeit aus der Prüfung“, noch kein PR
**KI:** Claude Code (Opus 5.5)

**Ziel:** Die frisch umgesetzte Türanzeige kritisch prüfen (Kriterien aus Linear, API gegen Backend, Polling, Barrierefreiheit, Gestaltung, Datenschutz, Tests) und alles Wesentliche gleich beheben.

**Gemacht:**
- Prüfung von `git diff aj8725/int-22-…..HEAD` (Backend, Frontend, Doku) und Sichtprüfung im Browser gegen einen lokalen Ersatz mit dem Endpunkt (Chrome per Playwright, feste Uhr Montag 10:42, Europe/Vienna, sieben Bildschirmgrößen, Kontrastmodus, Token im Tab, Hintergrund, hängende Antwort, 503 über Minuten).
- Behoben: Ohne Verbindung stand der letzte Stand beliebig lange da („Frei bis 13:00“ auch um 15:00). Neu `validUntil` je Anzeige und `withoutConnection` in `display/displayNow.ts`: Ist die angezeigte Zeit vorbei oder der Stand älter als fünf Minuten, steht „Unbekannt seit 10:42“ (durchgestrichene Wolke, `ink` auf `surface-2`), ohne nächste Buchung und ohne Tagesleiste.
- Behoben: Ein hängender Abruf hielt alle weiteren auf (im Browser 2 Abrufe in 96 s); `api/display.ts` bricht nach 10 s ab (`AbortSignal.timeout`), danach 7 Abrufe in derselben Zeit.
- Behoben: `SecurityConfig` erlaubt ohne Login nur noch `GET /api/v1/display/rooms/*` statt `/api/v1/display/**`; neuer Test in `DisplaySecurityTest`.
- Behoben: Gegen Einbrennen rückt der Inhalt der beiden Flächen jede Minute um 2 px (`screenShift`, CSS-Variable `--display-shift`); die Flächen selbst stehen still, kein seitliches Scrollen.
- Behoben: Der Titel mit dem Raum wird nach jedem Abruf neu gesetzt (vorher überschrieb `RouteAnnouncer` ihn, wenn `/me` erst nach den Daten antwortete). `laterDay` nutzt vorhandene Helfer statt eigener `Intl`-Formate.
- Tests: `displayNow.test.ts` +11, `DisplayPage.test.tsx` +4 (Unbekannt, Zeitlimit, Pause im Hintergrund, Titel), `DisplaySecurityTest` +1. Manual (`docs/manual/tuerranzeige.md`: „Unbekannt“, Zeitlimit, Einbrennen/OLED), `docs/design/README.md`, TASKS.md (INT-43, Notiz bei INT-12) nachgezogen.

**Entscheidungen:**
- Annahmen der KI, im Review bestätigen: „Unbekannt“ nach fünf Minuten ohne Verbindung oder sobald die angezeigte Zeit abgelaufen ist; Zeitlimit 10 s pro Abruf; Pixelverschiebung 2 px pro Minute. In CLAUDE.md eingetragen: nein (keine Architektur- oder API-Entscheidung; der Matcher ist nur enger).
- Nicht geändert, sondern als „Achtung“ in TASKS.md: Das Kriterium nennt „nur Raumname, Status, nächste Buchung“, die Seite zeigt zusätzlich Gebäude, Stockwerk und die Tagesleiste (ohne Personen). Bei der Abnahme bestätigen oder Tagesleiste und `todayBookings` entfernen.

**Probleme / Erkenntnisse:**
- TanStack Query startet keinen neuen Abruf, solange einer läuft; ohne Zeitlimit blockiert eine tote Verbindung die Anzeige, bis der Browser selbst aufgibt.
- „Unbekannt“ kommt erst mit dem nächsten Minutentakt der Uhr, also nach fünf bis sechs Minuten.
- Die Node-Prozesse dieses Rechners laufen in America/Los_Angeles; der Ersatz für den Endpunkt setzt `process.env.TZ` deshalb selbst auf Europe/Vienna (die Umgebungsvariable von außen greift unter Windows hier nicht).

**KI-Einsatz:**
- Wofür: Prüfung von Code und Doku, Ersatz-Endpunkt und Playwright-Skripte (außerhalb des Repos), Nacharbeit in Backend und Frontend, Tests, Doku.
- Selbst geprüft/angepasst: Jede neue Prüfung mit einer Gegenprobe (Fehler absichtlich wieder eingebaut, Test scheitert): Titel, „Unbekannt“, Zeitlimit, Pause im Hintergrund, Matcher (404 statt 401). Den Hänger und die Pause im Hintergrund vor und nach der Änderung im Browser gezählt.

**Getestet:** Frontend `npm run lint`, `npx tsc -b`, `npm test` (445 grün in 28 Dateien), `npm run build`, `npm run check:contrast`, Prettier auf den geänderten Dateien. Backend mit JDK 21: `DisplaySecurityTest` (5) und `DisplayServiceTest` (7) grün. Browser (Chrome, Playwright, lokaler Ersatz): alle Zustände bei 768×1024, 1280×800, 1024×768, 1024×600, 800×1280, 375×667, 320×568 ohne seitliches Scrollen (auch in allen Ecken der Pixelverschiebung), Kontrast aller Texte auf den Flächen ≥ 5,02:1, Statuswort 108 px hoch bzw. 128 px quer, keine Anfrage mit `Authorization`, keine Weiterleitung zum Login, keine Abrufe im Hintergrund, „Unbekannt“ auch im Kontrastmodus. Nicht getestet: `DisplayIntegrationTest` und das übrige `./mvnw verify` (Testcontainers, Docker hier nicht verfügbar), echtes Backend, echte Tablets (Kiosk-Modus, Wake Lock, OLED-Einbrennen), Safari/iOS und Firefox, Browser ohne `AbortSignal.timeout`, Screenreader (Ansage von „Unbekannt“ in der Live-Region).

**Nächste Schritte:**
- Julian: Änderungen gegenlesen; mit Docker `./mvnw verify` laufen lassen (`DisplayIntegrationTest`); an einem echten Tablet einrichten.
- Bei der Abnahme klären, ob die Tagesleiste über das Kriterium „nur Raumname, Status, nächste Buchung“ hinaus bleiben darf; Backend-Review zum öffentlichen Endpunkt (Ratenbegrenzung, fortlaufende IDs).

---

## 2026-10-16 · Julian · INT-46 (Bug INT-58: Zeiten fest in Wiener Zeit)

**Dauer:** ca. 1,5 h · **Branch:** aj8725/int-46-manueller-wcag-durchgang-tastatur-screenreader-zoom-mit · **Commits/PR:** Commit „Fixes INT-58: Zeiten fest in Europe/Vienna“, noch kein PR
**KI:** Claude Code (Opus 5.5)

**Ziel:** Erster Mangel aus dem WCAG-Durchgang: Die App rechnete Tage und Uhrzeiten in der Zeitzone des Geräts, das Backend in Europe/Vienna. Auf diesem Rechner (America/Los_Angeles) zeigte sie deshalb US-Zeit und fragte falsche Tage ab. Als eigenes Bug-Issue (INT-58) anlegen und beheben, so dass Tests beweisen, dass die Zone des Geräts keine Rolle spielt.

**Gemacht:**
- Lokaler Ersatz für die API ohne Docker (Port 8195, außerhalb des Repos): Daten wie `DemoDataSeeder` aus dem Ersatz von INT-45, dazu die öffentliche Türanzeige wie `DisplayService`. Vorher-Lauf der E2E-Tests dagegen: 26 grün, 3 `fixme`.
- Linear: Bug INT-58 „Bug: App rechnet in Gerätezeit statt in Wiener Zeit“ (Bug, Frontend, Qualität; Projekt 09; verknüpft mit INT-46, INT-21, INT-22, INT-23, INT-43). Vorher geprüft: noch kein Issue mit „Bug:“ im Team.
- Neu `frontend/src/lib/zone.ts`: Zeitpunkt ↔ Wiener Wanduhr über `Intl.DateTimeFormat` mit `timeZone: 'Europe/Vienna'` (Abstand je UTC-Stunde zwischengespeichert), `viennaTime`, `wallClock`, Kalendertage (`startOfDay`, `addDays`, `startOfWeek`, `isSameDay`, `isoDate`, `parseIsoDate`, `weekIndex`), Minuten nach der Wanduhr (`minutesInDay`, `atMinutes`) und Zeitfelder (`atClockTime`). `lib/time.ts` bekommt `zonedFormat`; jedes Format läuft darüber.
- Umgestellt: Raumliste und Filter (`roomTime.ts`, `roomFilters.ts`, `RoomFilterForm`, `RoomsPage`), Timeline (`slots.ts`, `fromApi.ts`, `labels.ts`, `RoomSchedule`, `BuildingSchedule`, Schaufenster), Raumseite (`openingHours.ts`, `RoomInfo`, `RoomDetailPage`), Buchungsdialog (Zeitfelder), Türanzeige (`displayNow.ts`), Anmeldung (Tageslinie), `test/fakeApi.ts`. Doppelte Helfer zusammengelegt (`slots.isoDate` und `roomFilters.todayIso`, `isSameDay`, eigene Formate).
- ESLint sperrt in `src/` Getter, Setter und Konstruktoren in Ortszeit und `new Intl.DateTimeFormat` außerhalb von `lib/`. Vitest läuft jede Testdatei als Gerät in America/Los_Angeles und in Asia/Tokyo (Projekte in `vite.config.ts`, vorher fest Europe/Vienna); Tests auf `viennaTime` umgestellt. Neu `lib/zone.test.ts` (12) sowie je 2 Tests in `roomFilters.test.ts` und `displayNow.test.ts`. Playwright: Projekt `los-angeles` für den Suchablauf neben `wien`.
- Doku: README (Filter-Parameter in Wiener Zeit, Tests in zwei Zonen, E2E-Projekte), `docs/design/README.md` (Zeile `Clock`), Manual der Türanzeige (das Tablet muss nicht mehr auf Wien stehen). TASKS.md: INT-46 mit Bug INT-58, Notizen bei INT-21, INT-22, INT-23, INT-43, INT-45, INT-57.

**Entscheidungen:**
- Annahmen der KI, im Review bestätigen: Die App zeigt und rechnet immer Wiener Zeit, auch für Nutzende im Ausland (wie das Backend; keine Anzeige der Gerätezeit). Doppelte Uhrzeiten bei der Umstellung gelten als die frühere, fehlende rücken vor (wie `new Date`). Die ESLint-Sperre gilt für das ganze Team. In CLAUDE.md eingetragen: nein (CLAUDE.md sagt schon „Umrechnung in lokale Zeit erst im Frontend“; gemeint ist die Zeit des MCI, die Entscheidung des Backends für Europe/Vienna steht bei INT-20).

**Probleme / Erkenntnisse:**
- Die Tests liefen fest in Europe/Vienna und konnten den Fehler deshalb nie zeigen; erst eine fremde Zone im Test macht ihn sichtbar.
- `import.meta.env.TZ` liefert in Vitest die Zone des Projekts; `process` ist im App-Tsconfig nicht typisiert.
- Wien stellt die Uhr zur vollen UTC-Stunde um; der Abstand lässt sich deshalb je UTC-Stunde zwischenspeichern, sonst bräuchte eine Woche im Raster Tausende `formatToParts`.

**KI-Einsatz:**
- Wofür: Ersatz-API, Umsetzung, Umstellung der Tests, Gegenproben, Sichtprüfung per Playwright in zwei Zonen, Doku, Bug-Issue in Linear.
- Selbst geprüft/angepasst: Gegenproben, dass die Tests den Fehler finden: Rechnet `lib/zone.ts` in Gerätezeit, scheitern 144 Vitest-Tests und der E2E-Ablauf im Projekt `los-angeles`; ohne `timeZone` in den Formaten scheitern 119 Tests.

**Getestet:** `npm run lint`, `npx tsc -b`, `npm test` (1182 grün in 68 Dateien, 591 je Zone), `npm run build`, `npm run check:contrast`, Prettier auf den geänderten Frontend-Dateien. E2E gegen den Ersatz (Port 8195) und Vite (Port 5195) mit dem installierten Chrome: 27 grün, 3 `fixme` übersprungen. Im Browser (Chrome per Playwright) mit Zone Los Angeles und Tokio: Raumseite und Türanzeige zeigen Wiener Zeit, Anfragen mit dem Wiener Tag. Nicht getestet: echtes Backend und Docker-Stack, echte Geräte mit anderer Zone, Safari/iOS und Firefox, die Zeitumstellung live (nur gerechnet), die Vitest-Projekte außerhalb von Windows, die CI-Vorlage `docs/ci/e2e.yml` mit zwei Playwright-Projekten.

**Nächste Schritte:**
- Julian: Änderungen gegenlesen, besonders die ESLint-Sperre (gilt für alle im Team) und die Vitest-Laufzeit (rund 65 s statt 40 s).
- INT-46 weiter: Tastatur, Screenreader, 200 % Zoom, Kontrastmodus; Prüfprotokoll `docs/wcag-pruefung.md`.

---

## 2026-10-16 · Julian · INT-46 (offene Mängel aus den Prüfungen)

**Dauer:** ca. 1,75 h · **Branch:** aj8725/int-46-manueller-wcag-durchgang-tastatur-screenreader-zoom-mit · **Commits/PR:** ein Commit je Bug („Fixes INT-59: …“ usw.), noch kein PR
**KI:** Claude Code (Opus 5.5)

**Ziel:** Die Mängel, die frühere Prüfungen (INT-17, INT-18, INT-21, INT-22, INT-23, INT-43, INT-45, INT-56, INT-57) gefunden und offen gelassen hatten, im Gesamtstand nachprüfen und beheben; jeder als eigenes Bug-Issue in Linear mit eigenem Commit.

**Gemacht:**
- Vorher: E2E gegen den lokalen Ersatz der API (Port 8195) und Vite (Port 5195) mit dem installierten Chrome: 27 grün, 3 `fixme`. Linear: außer INT-58 kein Issue mit „Bug:“ im Team.
- Bug INT-59 (schnelle Filteränderungen überschreiben sich): neu `lib/useLatestSearchParams.ts`, `RoomsPage` und `RoomFilterForm` melden Änderungen als Funktion des aktuellen Stands; 2 neue Tests in `RoomsPage.test.tsx`.
- Bug INT-60 (Formulare verlieren Fokus und melden Fehler unruhig): `Button` beim Laden mit `aria-disabled` statt `disabled`; Feldfehler ohne `role="alert"`; neuer Baustein `ErrorSummary` in Anmeldung, Gebäude-, Stockwerk- und Raumformular; höfliche Live-Regionen für Fehler beim Tippen (Raumfilter, Buchungsdialog); Notbehelf in der Anmeldung entfernt.
- Bug INT-61 (lange Namen sprengen Dialog und Zeilen): Playwright-Skript außerhalb des Repos legt einen Tag (50 Zeichen), ein Gebäude (100) und einen Raum mit langen Namen an und misst bei 320, 375 und 768 px, was hinausragt; `wrap-anywhere` an allen gefundenen Stellen, `ToggleButton` mit `wrap`, Umbenennen mit dem Namen über dem Feld; neu `e2e/long-names.spec.ts`.
- Bug INT-62 (Überschriften und Landmarken): `EmptyState` mit `headingLevel`; Stockwerke der Verwaltung sowie Gebäude und Stockwerke der Raumliste als Gruppe statt Landmarke; Landmarke der Toasts deutsch. Landmarken und Überschriften je Seite per Playwright aus dem Barrierefreiheitsbaum gezählt (Skript außerhalb des Repos). Vitest-Zeitlimit 15 s.
- Bug INT-63 (Timeline am Handy, Fehlertext der Belegung): Blöcke mit `overflow-clip` und klebender Beschriftung; 404 der Gebäude-Timeline mit eigenem Text und neu geladenen Gebäuden; neu `e2e/timeline-phone.spec.ts`.
- Bug INT-64 (Türanzeige mit zu frühem Ende): `chainEnd` in `displayNow.ts`; im Backend ein Zeitpunkt für Status, Timeline und Frist (`Clock` in `DisplayService`, Überladungen mit `Instant now`), Mockito-Test ohne Docker.
- Bug INT-65 (Raumseite): Rückweg im Verlauf, eigener Dokumenttitel über `useOwnDocumentTitle` (auch Türanzeige), „Jetzt buchen“ mit dem angezeigten Vorschlag, Gehzeit 0 als „Direkt am Haupteingang“; im Browser mit BrowserRouter nachgeprüft.
- Bug INT-66 (Verwaltung verwirft Eingaben): Rückfrage „Änderungen verwerfen?“ in `FormSheet` bei geänderten Werten; 409 nur dann „Name vergeben“, wenn die Meldung des Servers den Namen nennt; `roomCountLabel` an einer Stelle.

**Entscheidungen:**
- Annahmen der KI, im Review bestätigen: Statt `<BrowserRouter useTransitions={false}>` (gilt für die ganze App, ändert das Laden der nachgeladenen Seiten) ein eigener Hook nur für die Raumliste. In CLAUDE.md eingetragen: nein.
- Annahme der KI (INT-64): Die Kette rechnet das Frontend aus `todayBookings`, statt `currentEnd` im Backend umzudeuten (keine API-Änderung ohne Team). Eine Kette über Mitternacht sieht die Anzeige deshalb nicht; bei den Öffnungszeiten am MCI kommt das nicht vor. In CLAUDE.md eingetragen: nein.
- Annahme der KI (INT-60): Feldfehler werden nicht mehr als Warnung vorgelesen, sondern mit dem Fokus; mehrere Fehler fasst ein höflicher, unsichtbarer Satz zusammen. Ein sichtbarer Fehlerkasten über dem Formular (wie bei GOV.UK) wäre die Alternative; bewusst nicht, weil Sheets am Handy wenig Platz haben.

**Probleme / Erkenntnisse:**
- `wrap-break-word` hilft in Flex- und Grid-Zellen nicht: die Mindestbreite bleibt das ganze Wort. Erst `wrap-anywhere` lässt die Zelle schmaler werden.
- Seit jede Testdatei in zwei Zonen läuft, scheiterten lange userEvent-Abläufe in der Verwaltung unter voller Last zeitweise an den 5 s von Vitest (allein rund 2 s); daher 15 s.
- Der Ersatz der API hält Daten im Speicher; nach Sichtprüfungen, die Daten anlegen, vor dem E2E-Lauf neu starten (sonst zählt der Student-Test einen Raum zu viel).
- `setSearchParams((prev) => …)` ist in react-router 7.18 keine echte Funktionsform wie bei `useState`: `prev` ist der Stand des letzten Renders. Darum hilft sie gegen den Fehler nicht.
- `toHaveTextContent('…')` vergleicht nur Teilstrings; für die Adresse im Test braucht es einen genauen Vergleich, sonst ist die Gegenprobe wirkungslos.

**KI-Einsatz:**
- Wofür: Nachprüfung der Mängel im Code, Umsetzung, Tests, Gegenproben, Doku, Bug-Issues in Linear.
- Selbst geprüft/angepasst: Jeder neue Test zuerst gegen den alten Stand (scheitert), dann gegen den neuen (grün). Zwei Gegenproben deckten schwache Tests auf und wurden nachgeschärft (Teilstring-Vergleich der Adresse; Zurück erst nach dem Rendern geprüft). Die Linear-Issues INT-59 bis INT-66 beschreiben Fundort, WCAG-Kriterium, Schritte, Ursache und Behebung.

**Getestet:** Vor jedem Commit `npm run lint`, `npx tsc -b`, `npm test` (zuletzt 1244 grün in 78 Dateien, 622 je Zone), `npm run build`, `npm run check:contrast`, Prettier auf den geänderten Dateien und E2E gegen den Ersatz der API mit Chrome (zuletzt 30 grün, 3 `fixme`; neu `long-names.spec.ts` und `timeline-phone.spec.ts`). Jeder neue Test gegen den alten Stand (scheitert) und den neuen (grün). Backend mit JDK 21: `DisplayServiceTest` (8) und `DisplaySecurityTest` (5) grün. Sichtprüfungen per Playwright (Chrome): Fokus beim Anmelden mit verzögerter Antwort, lange Namen bei 320/375/768 px, Landmarken je Seite, Rückweg im Verlauf mit BrowserRouter, Rückfrage beim Verwerfen. Nicht getestet: echtes Backend und Docker-Stack (auch nicht die Testcontainers-Tests nach der Änderung an `RoomService`, `TimelineService`, `DisplayService`), Screenreader (Fehleransagen, `ErrorSummary`, Rückfrage), echte Handys (Wischen mit Rückfrage, Touch-Scrollen im Raster), Safari/iOS und Firefox, eine echte Kette von Buchungen an der Türanzeige im Browser.

**Nächste Schritte:**
- Julian: die acht Commits gegenlesen, besonders die Annahmen oben (Hook statt `useTransitions={false}`, ruhige Fehleransagen, Kette an der Türanzeige im Frontend) und die neue Rückfrage in der Verwaltung; mit Docker `./mvnw verify` laufen lassen.
- Beobachtet, nicht behoben (Notiz bei INT-46): zeitweises Zeitlimit im E2E-Test „Raumseite mit Buchungsdialog“ (2 von rund 8 vollen Läufen), abgeschnittene Zeitfelder der Öffnungszeiten bei 12-Stunden-Format, Header bei 320 px innen 8 px zu eng.
- INT-46 weiter: der eigentliche Durchgang mit Tastatur, NVDA/VoiceOver, 200 % Zoom und Kontrastmodus; Prüfprotokoll `docs/wcag-pruefung.md`.

---

## 2026-10-16 · Julian · INT-46 (WCAG-Durchgang mit Prüfprotokoll)

**Dauer:** ca. 3,5 h · **Branch:** aj8725/int-46-manueller-wcag-durchgang-tastatur-screenreader-zoom-mit · **Commits/PR:** acbea8e (INT-67), a652637 (INT-68), a3717cc (INT-69), 140c3a5 (INT-70), e4ef407 (INT-71), 7444268 (INT-73), Abschluss „Part of INT-46: …“, noch kein PR
**KI:** Claude Code (Opus 5.5)

**Ziel:** Der eigentliche Durchgang von INT-46: alle Seiten nur mit der Tastatur, bei 200 % und 400 % Zoom, mit Textabständen, im Kontrastmodus und mit reduzierter Bewegung prüfen, so nah an „von Hand“ wie möglich; jeden Mangel als Bug-Issue mit eigenem Commit beheben; Prüfprotokoll, Checkliste für die Screenreader und Demo-Skript „Bedienung ohne Maus“ schreiben.

**Gemacht:**
- Prüfskripte (Playwright, installiertes Chrome, außerhalb des Repos) gegen den Ersatz der API (Port 8195) und Vite (Port 5195): Tab-Lauf vorwärts und rückwärts je Seite bei 1280 × 800, 960 × 475 (Faktor 2) und 390 × 844 mit Fokusrahmen, Verdeckung und Bildausschnitt je Schritt, Übersichtsbild mit nummerierter Reihenfolge; Abläufe (Skip-Link, Filter, Zurücksetzen, Auf-/Zuklappen, Raster mit Pfeiltasten, Sheets und Dialoge mit Escape, Formulare der Verwaltung, Tags, Anmeldung mit Fehlern, abgelaufene Sitzung, Server weg); Zoom 640/320 px und 150/175 %; Textabstände; `forced-colors` hell und dunkel; reduzierte Bewegung; Barrierefreiheitsbaum per CDP, Live-Regionen 35 s, Beschriftung im Namen, Zielgrößen; Türanzeige in allen Zuständen (Antworten der API im Browser ergänzt). Bilder selbst angesehen.
- Bug INT-67 (Fokus verdeckt): `ui/Checkbox` legt das unsichtbare Kästchen über die ganze Beschriftung statt `sr-only` (in Sheets scrollte nichts mit); Filterspalte der Raumliste scrollt in sich, wenn sie höher als das Fenster ist (200 % in Full HD).
- Bug INT-68 (getippte Filterwerte gingen verloren, Datum nicht eintippbar): `useLatestSearchParams` gibt die zuletzt gesetzte Adresse sofort zurück, bis der Router auf einem anderen Verlaufseintrag steht.
- Bug INT-69 (Fokus nach „Filter zurücksetzen“ und „Alle aufklappen“ weg): Fokus auf das erste Filterfeld bzw. „Filter“, auf die Gegen-Schaltfläche.
- Bug INT-70 (Tab lief nach einem Toast im Kreis): Toasts aus der Tab-Reihenfolge, Fokusrahmen für Alt+T.
- Bug INT-71 (Kontrastmodus): Rahmen um Sheet und Dialog, keine Strichellinien im Raster.
- Bug INT-73 (Titel von Sheets doppelt angesagt): ohne `description` keine Beschreibung.
- Bug INT-72 (Sitzung endet nach 12 h ohne Warnung, 2.2.1) nur angelegt: Todo, ohne Zuständigen, Entscheidung im Team.
- Neu `e2e/keyboard.spec.ts` (5 Tests: Weg ohne Maus bis zum Buchungsdialog, schnelles Tippen, Raumformular, Tags mit Toast, Filterspalte bei 200 %), `e2e/support/focus.ts`, `e2e/forced-colors.spec.ts`; Unit-Tests zu jedem Bug.
- Doku: `docs/wcag-pruefung.md`, `docs/wcag-screenreader-checkliste.md`, `docs/demo-ohne-maus.md` (per Skript nachgespielt); README, `docs/design/README.md` (Checkbox, Toaster, Sheet, Dialog, Timeline); TASKS.md bei INT-46 und Notizen bei INT-55, INT-17, INT-21, INT-23, INT-12.
- Linear: vorher geprüft, dass es kein passendes „Bug:“-Issue gab; INT-67 bis INT-73 angelegt (Bug, Frontend bzw. Backend, Qualität; Projekt 09; verknüpft mit INT-46 und der Story).

**Entscheidungen:**
- Annahmen der KI, im Review bestätigen: 2.2.2 (Polling alle 15 s) als bestanden mit der Ausnahme „wesentlich“ gewertet. Toasts nicht mehr per Tab erreichbar (nur Alt+T), Toasts deshalb ohne Schaltflächen. Nach „Filter zurücksetzen“ geht der Fokus ins erste Filterfeld. In CLAUDE.md eingetragen: nein.

**Probleme / Erkenntnisse:**
- Ein `sr-only`-Feld ohne `relative` Elternteil hängt am nächsten positionierten Vorfahren; liegt der außerhalb eines scrollenden Bereichs, scrollt der Browser beim Fokus nichts ins Bild.
- Felder, deren Wert aus der Adresse kommt, verlieren mit Router-Transitionen Tastendrücke: React setzt das Feld sofort auf den alten Wert zurück. Nachstellen im Test geht nur ohne `act` (zwischen zwei Tasten nur Microtasks).
- Sonner gibt Toasts `tabIndex={0}` und holt den Fokus beim Verlassen zurück; ohne Gegenmittel entsteht am Seitenende eine Schleife.
- Im Kontrastmodus werden auch durchsichtige Rahmen sichtbar; Schatten fallen weg.
- Ein voller E2E-Lauf hing einmal nach Test 35 von 36 über 20 Minuten (Ursache offen); seitdem mit `--global-timeout`.

**KI-Einsatz:**
- Wofür: Prüfskripte, Messung und Auswertung, Umsetzung der Bugs, Tests und Gegenproben, Prüfprotokoll, Checkliste, Demo-Skript, Bug-Issues in Linear.
- Selbst geprüft/angepasst: Jeder neue Test gegen den alten Stand (scheitert) und den neuen (grün); zwei Tests waren zunächst wirkungslos (Toast-Test lief durch eigene Testdaten nie bis ans Seitenende; Rasterzelle mehrdeutig) und wurden nachgeschärft. Bilder der Fokusschritte, Zoomstufen und des Kontrastmodus angesehen.

**Getestet:** Vor jedem Commit Prettier, `npm run lint`, `npx tsc -b`, `npm test` (zuletzt 1270 grün in 80 Dateien), `npm run build`, `npm run check:contrast` und E2E gegen den Ersatz der API mit Chrome (zuletzt 36 grün, 3 `fixme`). Nach allen Behebungen alle Tab-Läufe und Abläufe erneut ohne Befund. Nicht getestet: Screenreader (NVDA, VoiceOver), echte Geräte, Safari/iOS und Firefox, echtes Windows-Kontrastdesign (nur emuliert), Chrome mit deutscher Oberfläche, Sprachsteuerung, echtes Backend und Docker-Stack.

**Nächste Schritte:**
- Julian: Screenreader-Checkliste abarbeiten (rund 30 Minuten) und das Prüfprotokoll nachtragen; die sechs Commits gegenlesen, besonders den Hook (INT-68) und den Toaster (INT-70).
- Team: INT-72 entscheiden (Lebensdauer des Tokens oder Warnung mit Verlängerung).
- Demo-Skript vor der Präsentation einmal am Präsentationsrechner durchspielen; Fallback-Video mit `npx playwright test e2e/keyboard.spec.ts --headed` aufnehmen (INT-51).

---

## 2026-10-16 · Julian · INT-46 (Gegenprüfung der Bugs INT-58 bis INT-73 und des Prüfprotokolls)

**Dauer:** ca. 1,5 h · **Branch:** aj8725/int-46-manueller-wcag-durchgang-tastatur-screenreader-zoom-mit · **Commits/PR:** 25ccfac (Part of INT-58), 90a6257 (Part of INT-62), 99e61bc (Fixes INT-74), 1fdb363 (Fixes INT-75), Abschluss „Part of INT-46: Nacharbeit aus der Prüfung“, noch kein PR
**KI:** Claude Code (Opus 5.5)

**Ziel:** Die Arbeit dieses Zweigs seit 3341a35 (Zeitzone, Bugs INT-59 bis INT-73, Prüfprotokoll, Checkliste, Demo-Skript) mit der Annahme gegenprüfen, dass Fehler drin sind; Gefundenes beheben, Doku ehrlich machen.

**Gemacht:**
- Zeitzone (INT-58): Vitest zusätzlich in Europe/Vienna, Asia/Kolkata, Pacific/Kiritimati, America/St_Johns; E2E komplett mit Browser in America/Los_Angeles und Pacific/Honolulu; Raster und Türanzeige mit echter Uhr in fremden Zonen; Gegenprobe (Rechnen in Gerätezeit: 156 Tests rot); grep über alle `new Date`, Getter und Formate. Gefunden: Die ESLint-Sperre ließ `` new Date(`${datum}T${uhrzeit}`) `` (das Muster des alten Fehlers), `Date.parse` mit Text ohne Zone, `Intl.DateTimeFormat()` ohne `new`, `toDateString`, `toTimeString`, `toLocaleString` durch. Nachgearbeitet in `eslint.config.js`. Die INT-58-Notiz zu `lib/time.ts` stand in TASKS.md unter „02 Auth & Rollen“, jetzt bei INT-57.
- Barrierefreiheitsbaum mit offenem Sheet (CDP): jedes Sheet legte „banner“ und „contentinfo“ an (`header`/`footer` in `ui/Sheet`), axe meldete es nicht. Nachgearbeitet unter INT-62 (`div`, Test, Regel in `docs/design/README.md`).
- Neuer Bug INT-74 (behoben): Mit englischer Oberfläche von Chrome schnitten Zeitfelder „AM“/„PM“ ab (Öffnungszeiten 112 px, Von/Bis in der Filterspalte 122 px, nötig 133 px). `min-w-fit`, Von/Bis umbrechend; neu `e2e/time-fields.spec.ts` (Chrome mit `--lang=en-US`).
- Neuer Bug INT-75 (behoben): Ein Tab in den rund 0,3 s, in denen Sheet oder Dialog nach Escape ausblenden, ging verloren (Fokus sprang danach auf die auslösende Stelle). Neu `ui/useFocusReturn.ts`, genutzt von `Sheet` und `Dialog`; Tests in `Sheet.test.tsx` und `Dialog.test.tsx`.
- Bugs INT-59 bis INT-73 im Code gegengelesen (Hook `useLatestSearchParams`, `Button` beim Laden, `FormSheet` mit Rückfrage, `Toaster`, `Checkbox`, `chainEnd`, Rückweg im Verlauf, Dokumenttitel) und, wo möglich, im Browser nachgestellt: Demo-Skript zweimal nur mit Tastendrücken, Tab-Reihenfolge aller Seiten (deutsch und englisch), Türanzeige 100 s ohne Netz, Pfeiltasten im Wochenraster.
- Linear: INT-58 bis INT-73 je einmal vorhanden, Beschreibungen passen zu den Commits; INT-74 und INT-75 neu (vorher geprüft, dass es kein passendes „Bug:“-Issue gab); Kommentare zur Nacharbeit an INT-58 und INT-62.
- Doku: `docs/wcag-pruefung.md` (Abschnitt „Gegenprüfung“, neue Zeilen 1.3.1, 1.4.10, 2.4.3 und Sprache von Chrome, „angesehen“ heißt „von der KI ausgewertet“, Handy-Tastatur als Chrome-Fenster gekennzeichnet, Tab-Zahlen mit Teilfeldern der Datums- und Zeitfelder), `docs/wcag-screenreader-checkliste.md` (Trefferzahl im echten Format, Bereich der Raumseite, Prüfpunkte zu INT-62 und INT-75), `docs/demo-ohne-maus.md` (Tab-Zahl deutsch/englisch), Kommentare in `e2e/support/seed.ts` und `playwright.config.ts` sowie README (welche Tests Tags anlegen), TASKS.md bei INT-46, INT-17, INT-21, INT-55, INT-57.

**Entscheidungen:**
- Annahmen der KI, im Review bestätigen: Von/Bis stehen in englischem Chrome in der Filterspalte untereinander statt abgeschnitten nebeneinander (deutsch unverändert). Bei INT-75 wird nur Tab abgefangen, nicht jede Taste. `toLocaleString` ist in `src/` gesperrt, auch für Zahlen (dafür `Intl.NumberFormat`). In CLAUDE.md eingetragen: nein.

**Probleme / Erkenntnisse:**
- Die E2E-Projekte mit fixer Uhr (09:50 in Wien) liegen in Los Angeles noch auf demselben Kalendertag; ein Fehler nur beim Datum fiele dort nicht auf. Abgedeckt ist das in Vitest (00:30 und 23:30 in Wien in Los Angeles bzw. Tokio); zusätzlich lief die Suite einmal in Honolulu (Vortag).
- Das Format von Datums- und Zeitfeldern kommt von der Sprache des Browsers (`--lang`), nicht vom `locale` der Seite; Tab-Zahlen und Breiten hängen davon ab.
- Chrome macht `header`/`footer` innerhalb eines Dialogs zu Landmarken der Seite; axe meldet das nicht.
- Node nennt Asia/Kolkata „Asia/Calcutta“; die Zonenprüfung in `zone.test.ts` schlägt deshalb dort fehl (nur in der Prüfung benutzt).
- Einmal stürzte das von Playwright gestartete Chrome beim Offline-Test der Türanzeige ab; nicht wiederholbar.

**KI-Einsatz:**
- Wofür: Gegenprüfung (Code lesen, Prüfskripte mit Playwright außerhalb des Repos, Barrierefreiheitsbaum per CDP, Vitest- und Playwright-Läufe in fremden Zonen), Umsetzung der Nacharbeit und von INT-74 und INT-75, Tests mit Gegenprobe, Doku, Linear.
- Selbst geprüft/angepasst: Jeder neue Test gegen den alten Stand (scheitert) und den neuen (grün); ein E2E-Test maß zunächst während der Einblend-Animation (110 statt 112 px) und wartet jetzt, bis das Sheet still steht. Die ESLint-Regel gegen eine Probedatei mit neun Stellen in Ortszeit und drei unbedenklichen geprüft. Prettier formatierte `docs/design/README.md` komplett um; zurückgenommen, nur die zwei geänderten Zeilen behalten.

**Getestet:** Vor jedem Commit Prettier auf den geänderten Code-Dateien, `npm run lint`, `npx tsc -b`, `npm test` (zuletzt 1276 grün in 80 Dateien, 638 je Zone), `npm run build`, `npm run check:contrast` und E2E gegen den Ersatz der API (Port 8195) und Vite (Port 5195) mit dem installierten Chrome (zuletzt 41 Tests: 38 grün, 3 `fixme`); zum Abschluss zusätzlich die ganze E2E-Suite mit `timezoneId` America/Los_Angeles. Nicht getestet: Screenreader (auch nicht die Fokusrückgabe von INT-75, während die Seite noch `aria-hidden` ist), echtes deutsches Windows (nur `--lang`), Firefox und Safari, echte Geräte, echtes Backend und Docker-Stack (Backend in dieser Sitzung nicht geändert), die Zeitumstellung live.

**Nächste Schritte:**
- Julian: die fünf Commits gegenlesen, besonders `useFocusReturn` (INT-75) und das Umbrechen von Von/Bis (INT-74); die Screenreader-Checkliste abarbeiten (neue Prüfpunkte zu INT-62 und INT-75); ein paar Zeilen des Prüfprotokolls stichprobenartig selbst ansehen.
- Team: INT-72 entscheiden; 2.2.2 (Polling) im Review bestätigen.

---

## 2026-10-16 · Julian · INT-76 (Feinschliff nach der Gesamtprüfung)

**Dauer:** ca. 4 h · **Branch:** aj8725/int-76-frontend-feinschliff-nach-gesamtprufung-gestaltung · **Commits/PR:** a9d2b8d (INT-77), 566a35f (INT-78), e412df2 (INT-79), a10855d (INT-80), 55059f1 (INT-81), cb4d265 (INT-82), d965160 (INT-83), 9332f01 (INT-84), 8261d15, 1c2f210 (INT-85), dbfc68e (INT-86), 8a43644 (INT-87), e0f4731, 71eb08d, b677cea, a2d786e (INT-88), 036e9f5, d42eac5, 7eb5e7d (Doku), 4a200d0 (Nachprüfung: „Heute“ nach Mitternacht); noch kein PR
**KI:** Claude Code (Opus 5.5)

**Ziel:** Die Funde dreier unabhängiger Prüfungen (Gestaltung gegen die Zeichenflächen, Grenzfälle mit Extremdaten, Code-Durchsicht) nachprüfen und entscheiden: echte Fehler als Bug-Issues mit eigenem Commit beheben, Feinschliff und Aufräumen unter INT-76, den Rest begründet ablehnen oder als Folgearbeit notieren.

**Gemacht:**
- Jeden Fund nachgeprüft: im Browser (Playwright, installiertes Chrome) gegen den Ersatz der API (Seed auf 8196, Uhr 10:42 mit Buchungen auf 8201, Grenzfälle `worst`/`huge` auf 8199), im Code oder mit einem Test, der vorher scheitert. Vorher gemessen: Raumseite mit langem Code 2064 px seitlich bei 390 px, Filterspalte 145 px, Türanzeige 266 bis 304 px zu hoch.
- Zwölf Bugs (INT-77 bis INT-88) angelegt und behoben: lange Codes und Tags, Türanzeige mit langen Namen, nächste Buchung nach der Kette, Zeitlimit für Anfragen, Fehlergrenze, alle Seiten der Suche, Stockwerk ohne Namen, „geschlossen“ und „bis …“ in der Raumliste, eindeutige Gebäudewahl der Belegung, Bidi, fehlende Gebäude/Tags im Filter, Text der Ladefehler.
- Raumliste wie die Zeichenfläche: Zeilen mit Tagesleiste, alles offen, Kennzahl, Legende, Stundenkopf, Filterspalte erst ab 1024 px. Raumseite mit Plan neben „Buchen“ und Woche ab heute.
- Feinschliff: Ghost deaktiviert ohne Fläche, Chip gewählt in `ink`, Sheet-Titel in der Schildstimme, Toasts unter dem Header, Titel springt nicht, 404 ohne Doppelung, Verwaltung mit einer Form für „Bearbeiten“, `optgroup` im Raumformular, kyrillische Schrift.
- Code: eine `splitRoomName`, Neuladen nach Änderungen in der Verwaltung, kein `window` als Name (ESLint), Kommentare berichtigt, Test der ESLint-Sperre gegen Ortszeit.
- Eigene Änderungen danach wie ein Kritiker nachgeprüft: Über Mitternacht blieb „Heute“ im Zeitplan aus (die Woche ab heute begann dann gestern, dieselbe Bedingung sperrte Zurückblättern und „Heute“); getrennt, mit Test.
- Doku: `docs/design/README.md`, README, Demo-Skript, Screenreader-Checkliste, Nachtrag im Prüfprotokoll; TASKS.md bei INT-76 und Notizen bei INT-13, INT-17, INT-18, INT-21, INT-22, INT-23, INT-43, INT-57.
- Linear: vorher geprüft, dass es keine passenden „Bug:“-Issues gab; INT-77 bis INT-88 (Bug, Frontend, Qualität; Projekt 09; verknüpft mit INT-76 und der Story).

**Entscheidungen:**
- Annahmen der KI, im Review bestätigen: „Buchen“ in der Raumzeile sekundär statt blau wie auf der Zeichenfläche (Teil des Zeilenlinks, führt zur Raumseite; README: eine primäre je Ansicht). Raumliste lädt je Gebäude die Tagesbelegung alle 15 s (für Tagesleiste und „bis …“, `GET /rooms` liefert das Ende der laufenden Buchung nicht). Suche mit Zeitfenster filtert geschlossene Räume im Frontend, bis INT-24 das im Backend tut. Die Woche der Raumseite beginnt heute und blättert nicht zurück. „Alle zuklappen“ am Handy ausgeblendet. In CLAUDE.md eingetragen: nein.
- Abgelehnt bzw. ins Team gegeben (Begründung in TASKS.md bei INT-76): senkrechter Tagesplan mit Buchungsformular (INT-27), „Meine Buchungen“ und Statistik ohne API, zufälliger Schlüssel für die Türanzeige (API-Entscheidung), Ordnerumbau, Kommentar-Konvention.

**Probleme / Erkenntnisse:**
- Ein Ersatz der API mit verschobener Uhr läuft weiter; die Browser-Uhr der Sichtprüfung stand fest. Nach einer Stunde widersprachen sich Server und Browser („Frei“ ohne Zeit). Vor jeder Sichtprüfung den Ersatz neu starten.
- Ein Text in einem `<span>` innerhalb eines Kästchens, das als unsichtbares Feld darüber liegt, ist für Playwright nicht klickbar („intercepts pointer events“); `wrap-anywhere` am `label` reicht, weil es die Mindestbreite des anonymen Flex-Elements ändert.
- `cn` ist `clsx`, nicht `tailwind-merge`: `block` und `line-clamp-2` zugleich heben sich nicht auf, `display: block` gewann.
- Der erste `lintText` von ESLint lädt Konfiguration und Parser und braucht unter voller Last über 15 s; Aufwärmen in `beforeAll`.

**KI-Einsatz:**
- Wofür: Nachprüfung der Funde, Umsetzung, Tests mit Gegenprobe, Sichtprüfung per Playwright mit Auswertung der Bilder, Doku, Bug-Issues in Linear.
- Selbst geprüft/angepasst: Jeder Bug-Test gegen den alten Stand (scheitert) und den neuen (grün); zwei Tests nachgeschärft (Türanzeige am geschlossenen Tag lief zuerst auch gegen den alten Stand durch; die Kennzahl im Filter-Sheet brauchte eine verzögerte Antwort). Bilder vor und nach jeder sichtbaren Änderung angesehen.

**Getestet:** Vor jedem Commit Prettier, `npm run lint`, `npx tsc -b`, `npm test` (zuletzt 1360 grün in 88 Dateien), `npm run build`, `npm run check:contrast` und E2E gegen den Ersatz der API (8196) und Vite (5196) mit Chrome (zuletzt 41 grün, 3 `fixme`). Abschließend alle 11 Routen bei 320, 375, 768, 1024 und 1280 px mit Seed und Grenzfalldaten: kein seitliches Scrollen, keine Fehler in der Konsole (ein Fund dabei: `div` in `p` beim Laden der Kennzahl, behoben). Nicht getestet: echtes Backend und Docker-Stack (auch nicht die zusätzliche Last durch die Gebäude-Timelines der Liste), Screenreader, echte Geräte, Safari/iOS und Firefox, Silbentrennung, die Fehlergrenze nach einem echten Deployment.

**Nächste Schritte:**
- Julian: die Commits gegenlesen, besonders die Annahmen oben; Raumliste und Raumseite am echten Handy ansehen; Screenreader-Checkliste mit den neuen Zeilen abarbeiten.
- Team: „Meine Buchungen“ und Statistik bis zu ihren APIs (Platzhalter zeigen oder aus der Navigation nehmen); Schlüssel der Türanzeige; Ersatz der API ins Repo für alle ohne Docker; Folgearbeiten aus TASKS.md bei INT-76 als Storys.

---

## 2026-10-16 · Julian · INT-76 (Gegenprüfung des Feinschliffs)

**Dauer:** ca. 2 h · **Branch:** aj8725/int-76-frontend-feinschliff-nach-gesamtprufung-gestaltung · **Commits/PR:** af35c79 (Nacharbeit Bug INT-84), 8bd5c7f (Nacharbeit INT-76), 923d222 (Nacharbeit Bug INT-80), „Part of INT-76: Nacharbeit aus der Prüfung (Türanzeige, Doku)“; noch kein PR
**KI:** Claude Code (Opus 5.5)

**Ziel:** Die Behebungen von INT-76 (Diff `ce31ae3..HEAD`, Bugs INT-77 bis INT-88 und der Feinschliff) wie ein Kritiker nachprüfen: Ist jeder Fund wirklich behoben, hat die Änderung Nachbarn beschädigt (andere Seiten, Tastatur, Kontrastmodus, 320 px, Wiener Zeit), prüfen die Tests das Richtige, tragen die Ablehnungen; Gefundenes beheben.

**Gemacht:**
- Ausgangsstand geprüft: Lint, tsc, 1360 Tests, Build, Kontrast, E2E 41 grün und 3 `fixme` gegen den Ersatz der API (8196) und Vite (5196).
- Durchlauf mit Grenzfalldaten über alle 26 Raumseiten und Türanzeigen bei fünf Breiten: Die Angaben der Raumseite sprengten ab 1024 px die Seite, wenn „Ausstattung“ lang ist (bis 644 px seitlich). Der Durchlauf der Behebung hatte nur `/raeume/1` und `/raeume/3` angesehen. Behoben (drei Spalten bis 1279 px, ab 1280 px ein Raster, das umbricht), E2E neu.
- Kontrastmodus emuliert: Der gewählte Tag-Chip war unlesbar (Fläche des Browsers hinter `HighlightText`), Folge des Wechsels auf `ink`. Behoben wie beim `ToggleButton`, E2E neu. „Vorige Woche“ und „Heute“ zeigen dort jetzt `GrayText`, wenn sie nicht gehen.
- Raumliste ohne Belegung von heute (Timeline 500 oder noch beim Laden): „frei“ nannte die Buchung von morgen als Ende; jetzt höchstens der Schluss heute (Nacharbeit Bug INT-84, eigener Commit). Nach Schluss nennt die Legende kein „Jetzt“ mehr ohne Linie; ein umbrochener Raumname am Handy steht nicht mehr eingerückt.
- Hängende Anfrage im Browser nachgemessen: Die Fehlermeldung kam nach 41 s, nicht nach 20 s, weil TanStack Query einmal wiederholt (zwei Anfragen). Nach dem Zeitlimit wird jetzt nicht wiederholt (Nacharbeit Bug INT-80, eigener Commit): 21 s, eine Anfrage.
- Türanzeige: Nach Schluss stand „Jetzt“ in der Legende ohne Linie (wie in der Liste); jetzt nur, solange die Linie zu sehen ist.
- Gegenprobe der Bug-Tests durch Rückbau im Code (INT-79 bis INT-88, „Heute“ nach Mitternacht): alle rot. Fehlerfälle mit Ersatz der API (500, hängende Anfrage), Nachladefehler der Raumseite, 135 Räume, Textabstände, Raumliste um 10:42 und nach Schluss angesehen.
- Linear: INT-77 bis INT-88 je einmal, passend zu ihren Commits; die abgelehnten Funde nachgelesen.
- TASKS.md bei INT-76 (Gegenprüfung) und Notizen bei INT-13, INT-21, INT-22, INT-23, INT-43, INT-57; `docs/design/README.md` (Angaben der Raumseite, Chip im Kontrastmodus, Legende).

**Entscheidungen:**
- Annahmen der KI, im Review bestätigen: Die Angaben der Raumseite stehen von 1024 bis 1279 px in drei Spalten wie am Tablet (wie die Raumzeilen), erst ab 1280 px in einer Zeile. Abfragen werden nach dem Zeitlimit nicht wiederholt (ein zweiter Versuch hätte den Fehler um weitere 20 s verzögert; „Erneut laden“ und das Polling versuchen es wieder). Die neuen Fehler stammen alle aus Commits dieses Branches und sind deshalb Nacharbeit unter INT-76 bzw. INT-84, keine eigenen Bug-Issues. In CLAUDE.md eingetragen: nein.

**Probleme / Erkenntnisse:**
- Ein Durchlauf „alle Routen“ ist nur so gut wie die Daten der gewählten Räume: Der Grenzfallraum mit zehn Tags lag nicht unter den geprüften Adressen.
- Im Kontrastmodus behält Chrome Systemfarben des Autors, legt aber hinter Text eine Fläche in `Canvas`, solange `forced-color-adjust` nicht `none` ist: `HighlightText` auf `Highlight` reicht allein nicht.
- Eine halbe Mutation kann grün bleiben, ohne dass der Test schwach ist: Bei INT-85 zeigt die Auswahl ohne passende Option die erste, hier zufällig dasselbe Gebäude.
- Ersatz der API mit verschobener Uhr und eine fest gestellte Uhr im Browser laufen nach einiger Zeit auseinander (Status und Leiste widersprechen sich); für Sichtprüfungen neu starten.

**KI-Einsatz:**
- Wofür: Code lesen, Prüfskripte mit Playwright außerhalb des Repos (Durchlauf, Kontrastmodus, Fehlerfälle, Textabstände), Gegenproben durch Rückbau, Umsetzung, Tests, Doku.
- Selbst geprüft/angepasst: Jeder neue Test gegen den alten Stand (scheitert) und den neuen (grün). Die erste Fassung der Angaben (sechs `auto`-Spalten schon ab 1024 px) ließ bei 1024 px jede Angabe umbrechen; nach dem Bild auf drei Spalten bis 1279 px umgestellt.

**Getestet:** Vor jedem Commit Prettier, `npm run lint`, `npx tsc -b`, `npm test` (zuletzt 1370 grün), `npm run build`, `npm run check:contrast` und E2E gegen den Ersatz der API (8196) und Vite (5196) mit Chrome (zuletzt 43 grün, 3 `fixme`). Nicht getestet: echtes Backend und Docker-Stack, Screenreader, echte Geräte, Safari/iOS und Firefox, ein echtes Windows-Kontrastdesign (nur in Chrome emuliert), die Aufteilung der Angaben zwischen 1024 und 1279 px außerhalb von Chrome.

**Nächste Schritte:**
- Julian: die beiden Commits der Gegenprüfung mitlesen, besonders die Angaben der Raumseite ab 1024 px; danach weiter wie im Eintrag davor (Commits gegenlesen, Handy, Screenreader-Checkliste).
- Team: wie im Eintrag davor (Meine Buchungen, Statistik, Schlüssel der Türanzeige, Ersatz der API ins Repo).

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

---

## 2026-10-21 · Julian · INT-27 (Grundlage: Ersatz-Backend im Repo und Buchungs-Client)

**Dauer:** ca. 3 h · **Branch:** aj8725/int-27-frontend-buchungsdialog-mit-vorschau-alternativen-und · **Commits/PR:** „Part of INT-27: Ersatz-Backend im Repo, Buchungs-Client und Ersatz für Vitest“ auf d5aa6e3 (Zusammenführung des Frontends aus INT-76 mit Josefs INT-26/INT-24); kein PR
**KI:** Claude Code (Opus 5.5)

**Ziel:** Gemeinsame Grundlage für INT-27 und INT-28, ohne Docker: den API-Ersatz aus den Prüfskripten ins Repo holen und um Josefs Buchungs-API erweitern (gleiche DTOs, Regeln und Fehler), Startskripte für Entwicklung und E2E, einen typisierten Buchungs-Client mit Ersatz für Vitest und Tests.

**Gemacht:**
- Backend als Quelle der Wahrheit gelesen: `BookingController`, `AdminBookingController`, die DTOs, `BookingService`, `BookingListService`, `BookingRepository`, `BookingSpecifications`, `TimeSlot`, `BookingExceptionHandler`, `ApiExceptionHandler`, `BookingProperties` und `application.yml`, `DemoDataSeeder`, die Facility-Services und Josefs Integrationstests; TASKS.md zu INT-24 und INT-26.
- `frontend/e2e/fake-api/`: `server.cjs` (alle Routen, Regeln, Problem Details, Steuerung `/__fake`), `seed.cjs` (Demo-Daten wie der Seeder, 13 Buchungen rund um heute), `time.cjs` (Wiener Zeit ohne `process.env.TZ`), `launch.cjs` (`npm run dev:fake`, `npm run e2e:fake`). Abweichungen des alten Prüfskripts vom Backend berichtigt (Liste in TASKS.md bei INT-27).
- `frontend/src/api/bookings.ts` (Typen, Aufrufe, `bookingConflictCode`, `bookingKeys`, `refreshAfterBookingChange`) und `bookings.test.ts`; `src/test/fakeApi.ts` mit `createFakeBookingApi`, `seedFakeBookings`, `fakeBooking` und Override `bookings`; `/me` antwortet nur noch auf genau `/api/v1/me`.
- ESLint prüft `e2e/fake-api/*.cjs`; README „Ohne Docker ausprobieren“ und Variable `E2E_FAKE_API_URL`; `docs/design/README.md`; TASKS.md bei INT-27 und Notizen bei INT-24, INT-25, INT-26, INT-28, INT-29, INT-30, INT-31, INT-35, INT-45.
- Nach diesem Commit: Worktree für INT-28 (`C:\Users\amort\Dev\Projects\mrb-j`, Branch `aj8725/int-28-frontend-meine-buchungen-und-admin-buchungsubersicht`) von hier abzweigen, dort `npm ci`.

**Entscheidungen:**
- Annahmen der KI, im Review bestätigen: Der Ersatz liegt als CommonJS ohne Pakete unter `frontend/e2e/fake-api/` und läuft im Prozess des Startskripts; `E2E_BASE_URL` bleibt Compose, nur `e2e:fake` setzt es. Die Steuerung `/__fake` (reset, clock, Buchung ohne Regelprüfung) gibt es nur im Ersatz und außerhalb von `/api`. Abfrage-Schlüssel `['bookings', 'me', von, bis]` und `['admin', 'bookings', {Filter}]`; nach jeder Buchungsänderung laden Raumsuche, Raumseiten, Timelines, Türanzeigen, eigene und Admin-Buchungen neu, Verwaltung und Tags nicht. In CLAUDE.md eingetragen: nein.

**Probleme / Erkenntnisse:**
- Lücken der Buchungs-API für das Frontend (Notizen in TASKS.md, Fragen an Josef): Eine Reservierung mit abgelaufener Frist sperrt ihren Zeitraum über den Constraint bis zum Freigabe-Job (INT-30), die Oberfläche zeigt den Raum aber frei, Buchen gibt 409. `POST /bookings` liefert keinen Zutritt, und `GET /bookings/{id}` gibt es nicht. Ohne Standort-Pop-up (INT-29) gelten 60 Minuten Vorlauf, Spontanbuchungen gehen also nicht. Der Seeder setzt keine Boxcodes.
- `endsWith('/me')` im Vitest-Ersatz hätte `/bookings/me` als Profil beantwortet.
- Die Uhr des Ersatzes läuft weiter: Ein Prüffall „genau 60 Minuten Vorlauf“ braucht eine Startzeit knapp davor (im Prüfskript 07:59:58).
- Strg+C lässt sich unter Windows nicht per Skript an einen einzelnen Prozess senden; geprüft ist das Beenden über den Prozessbaum.

**KI-Einsatz:**
- Wofür: Backend lesen, Ersatz-Backend und Startskripte, Client, Vitest-Ersatz, Tests, ein Prüfskript mit Josefs Fällen (außerhalb des Repos), Doku.
- Selbst geprüft/angepasst: Gegenprobe der neuen Tests (zwei Rückbauten im Client, beide Male rot). Die fünf roten Prüfungen im ersten Lauf des Prüfskripts lagen am Skript (laufende Uhr, ein Raum doppelt verplant), nicht am Ersatz.

**Getestet:** Prettier für die geänderten Dateien, `npm run lint`, `npx tsc -b`, `npm test` (1386 grün in 98 Dateien), `npm run build` (größtes Paket 437 kB), `npm run check:contrast`. `npm run e2e:fake` mit dem installierten Chrome: 46 Tests, 43 grün, 3 `fixme` übersprungen; Exit-Code 1 bei einer falschen Testdatei; danach keine Prozesse und Ports mehr offen. Ersatz-Backend mit dem Prüfskript: 115 von 115 Prüfungen grün (Anlegen mit jeder Regel, Limit und Überschneidung, Netz-Regel, Meine Buchungen mit Zutritt, Storno, Auschecken, Admin-Liste, Verwaltung, Steuerung). `npm run dev:fake`: `/api` über Vite erreicht den Ersatz. Nicht getestet: Strg+C in einem echten Terminal, macOS und Linux, der Vergleich mit echten Antworten des Backends (Docker fehlt, verglichen nur mit Code und Josefs Tests), Docker-Stack; der Buchungsdialog selbst ist noch nicht gebaut.

**Nächste Schritte:**
- INT-27: Buchungsdialog (Absenden, Vorschau, Fehler an Feldern und bei 409, Bestätigung mit Zutritt, Spontanbuchung) und E2E „Buchen“; mit dem Team klären, wie es ohne INT-29 weitergeht.
- INT-28 im Worktree `mrb-j`: Meine Buchungen und Admin-Übersicht auf dieser Grundlage.
- Josef: Zutritt in der Antwort von `POST /bookings`? Abgelaufene Reservierung und Constraint bis INT-30?

---

## 2026-10-21 · Julian · INT-27 (Buchungsdialog mit Vorschau, Alternativen und Spontanbuchung)

**Dauer:** ca. 4 h · **Branch:** aj8725/int-27-frontend-buchungsdialog-mit-vorschau-alternativen-und · **Commits/PR:** „Part of INT-27: Buchungsdialog mit Vorschau, Alternativen und Spontanbuchung“; kein PR
**KI:** Claude Code (Opus 5.5)

**Ziel:** Den Buchungsdialog fertig bauen: Raum → Zeit → Bestätigen, Live-Vorschau mit verständlichen Regelverstößen, Alternativen bei 409, Bestätigung mit Zugang und Check-in-Frist, „Jetzt buchen“, alle Fehler per Live-Region; E2E „Buchen“ einschalten und einen Konflikt testen.

**Gemacht:**
- Backend gelesen (`BookingService`, DTOs, `BookingExceptionHandler`, `ApiExceptionHandler`, `BookingProperties`, `application.yml`, Timeline) und die Zeichenflächen „Raum“, „Raum am Handy“, „Meine Buchungen“ und „Einchecken“.
- `frontend/src/booking/`: `BookingSheet.tsx` (Sheet mit Formular, Absenden, Bestätigung), `BookingForm.tsx` (Datum, Beginn, Ende, Dauer-Schnellwahl, Standort, Vorschau, Fehler, Live-Region), `BookingAlternatives.tsx` (drei Gruppen), `BookingDone.tsx` (Zugang je Zugangsart, Check-in-Frist), ohne React `rules.ts` (Spiegel von `booking.*`, Regeln in der Reihenfolge des Backends mit der frühesten Zeit, Limit pro Zeitpunkt), `preview.ts`, `alternatives.ts`, `drafts.ts`, `network.ts` (Standort für die Netzwerk-Regel, pro Tab).
- „Jetzt buchen“ rechnet mit dem Vorlauf (`roomNow` mit `earliest`, `RoomDetailPage`, `RoomBookPanel`); „Buchen“ in der Raumzeile ist eine eigene Schaltfläche (`RoomRow`, `RoomGroups`, `RoomsPage`); Timeline-Einstiege ohne `freeFrom`/`freeUntil`; `AuthContext` vergisst den Standort beim Abmelden.
- Tests: neu `booking/rules.test.ts`, `rules.backend.test.mjs` (liest `application.yml` und `BookingService.java`), `preview.test.ts`, `alternatives.test.ts`, `network.test.ts`, `drafts.test.ts`, `BookingSheet.test.tsx` neu (15 Abläufe); angepasst Raumseite, Raumliste (2 neu), Belegung, Zeitplan, `roomNow` (1 neu). E2E: „Buchen“ eingeschaltet, „Konflikt“ neu, `keyboard.spec.ts` und `expectBookingSheet` auf „Beginn“/„Ende“.
- Doku: TASKS.md (INT-27 und Notizen bei INT-21, INT-22, INT-24, INT-25, INT-28, INT-29, INT-30, INT-31, INT-32, INT-35, INT-45), `docs/design/README.md`, README (E2E-Tabelle), Kommentare zu den Testdaten.

**Entscheidungen:**
- Annahmen der KI, im Review bestätigen (Liste in TASKS.md bei INT-27): Sheet (Radix-Dialog) statt zentriertem Dialog; ohne Wahl gilt als Standort das Gebäude des Raums, Wahl pro Tab; eine Minute Luft bei Vorschlägen; „Buchen“ in der Raumzeile nur ab 768 px; bei belegter Zeit, Limit oder Regelverstoß sendet „Buchen“ nicht; „andere Zeit“ höchstens drei, nächstgelegen; kein Toast nach dem Buchen. „Anderer Raum“ und „größerer Raum“ führen bis INT-25 nur in die Raumsuche, ohne vorgetäuschte Vorschläge. In CLAUDE.md eingetragen: nein.

**Probleme / Erkenntnisse:**
- Die Regeln gibt es nur im Backend; das Frontend muss sie spiegeln. Ändert jemand sie zur Laufzeit per Umgebungsvariable, merkt der Spiegel das nicht (Frage an Josef nach einem Endpunkt, Notiz bei INT-24).
- 30 Tage Vorlauf sind im Backend 30 × 24 Stunden: über die Zeitumstellung wird aus 10:42 Sommerzeit 09:42 Winterzeit. Der Dialog nennt deshalb Tag und Uhrzeit.
- Ein Vorschlag „ab jetzt“ mit minutengenauer Uhr war in der Minute vor einer Viertelstunde beim Klick schon zu früh für den Server; deshalb eine Minute Luft bei Vorschlägen, und der Dialog prüft beim Absenden mit der genauen Uhr.
- jsdom berechnet Namen ohne das Leerzeichen am Ende eines Elements („12:00 bis 13:00,Übernehmen“); das Leerzeichen steht jetzt außerhalb.
- Ein Konflikt lässt sich im E2E-Test nur zuverlässig nachstellen, wenn die Seite die neue Buchung noch nicht kennt: `holdTimelines` friert die Timeline-Antworten ein (sonst hängt der Test am 15-s-Polling).

**KI-Einsatz:**
- Wofür: Lesen von Backend und Zeichenflächen, Entwurf und Umsetzung von Dialog, Regeln und Tests, E2E-Tests, Bilder bei 375/768/1280 px zur Sichtprüfung, Doku.
- Selbst geprüft/angepasst: Gegenprobe der neuen Tests (Regelwert geändert, Neuladen nach dem Buchen entfernt, Fehler am Feld nach der genauen Prüfung entfernt: jeweils rot); nach den Bildern zwei Korrekturen (Alternativen als Zeilen statt Kacheln, Leerzeichen beim Gebäude).

**Getestet:** Prettier für die geänderten Dateien, `npm run lint`, `npx tsc -b`, `npm test` (1474 grün in 110 Dateien), `npm run build` (größtes Paket 437 kB), `npm run check:contrast`, `npm run e2e:fake` mit dem installierten Chrome (47 Tests: 45 grün, 2 `fixme` für Einchecken und Auschecken; in einem von vier Läufen zwei Zeitüberschreitungen beim Laden unter Last in `a11y.spec.ts`, Raumseite und Tags, die Wiederholung ohne Änderung grün). Bilder des Dialogs (frei, belegt mit Alternativen, Bestätigung) und der Raumliste gegen `npm run dev:fake` (Ersatz 8202, Vite 5202, danach beendet). Nicht getestet: echter Screenreader (nur Rollen, Namen und Live-Text in Tests und axe), echte Handys, Firefox und WebKit, Chrome mit deutscher Oberfläche, Docker-Stack mit echtem Backend (Docker fehlt), der Dialog am Tag der Zeitumstellung.

**Nächste Schritte:**
- Josef: Endpunkt für die Buchungsregeln, Zutritt in der Antwort von `POST /bookings`, Format der Alternativen (INT-25).
- INT-29 (Pop-up) ersetzt `booking/network.ts`; INT-35 bringt den PIN in die Bestätigung; INT-28 ergänzt den E2E-Test um „Meine Buchungen“.
- Pushen, PR, Review der Annahmen; „Fixes INT-27“ erst, wenn die drei Gruppen mit Vorschlägen des Servers gefüllt sind.

---

## 2026-10-21 · Julian · INT-27 (Prüfung des Buchungsdialogs und Nacharbeit)

**Dauer:** ca. 1,5 h · **Branch:** aj8725/int-27-frontend-buchungsdialog-mit-vorschau-alternativen-und · **Commits/PR:** „Part of INT-27: Nacharbeit aus der Prüfung“; kein PR
**KI:** Claude Code (Opus 5.5)

**Ziel:** Den Buchungsdialog als strenger Prüfer gegen Josefs Backend-Code und im Browser wie ein Nutzer prüfen (Tastatur, Handy-Breite, Fehlerfälle) und gefundene Fehler beheben.

**Gemacht:**
- Gelesen: `BookingService`, `CreateBookingRequest`, `BookingResponse`, `MyBookingResponse`, `BookingListService`, `BookingExceptionHandler`, `ApiExceptionHandler`, `BookingProperties`, `application.yml`, `TimelineService`, Constraint `ex_booking_no_overlap`; dazu der Diff von INT-27 (Dialog, Regeln, Vorschau, Alternativen, Einstiege, Ersatz-Backend).
- Im Browser (Playwright mit installiertem Chrome gegen `npm run dev:fake`, Ersatz 8202, Vite 5202): „Jetzt buchen“ per Tastatur bei 375 px bis zur Bestätigung, Doppelklick, abgebrochene Antwort nach dem Anlegen, 409 bei veralteter Belegung, Standort außerhalb, belegte Zeit mit Übernehmen per Tastatur, „Buchen“ in der Raumliste mit und ohne Zeitfenster, Kontrastmodus mit reduzierter Bewegung.
- Behoben: Doppelklick schickte zwei Buchungen (Sperre in `BookingSheet`); eine verlorene Antwort hieß „nicht geklappt“, obwohl gebucht war, und der zweite Versuch zeigte die eigene Buchung als Konflikt (`bookRoom` in `api/bookings.ts` sieht nach; offener Ausgang wird ehrlich gesagt); „andere Zeit“ ohne Zeiten, an denen das Limit greift; „Frühester Beginn“ nur am Tag, an dem er gilt; „Spontan ab jetzt“ fällt nach einer Änderung weg.
- Tests: 9 neue Tests (je Zone) in `BookingSheet.test.tsx`, `api/bookings.test.ts`, `alternatives.test.ts`. Doku: TASKS.md (INT-27, Notiz bei INT-24), `docs/design/README.md`.

**Entscheidungen:**
- Nach einem Fehler ohne verwertbare Antwort und nach 409 `ROOM_TAKEN`/`LIMIT_REACHED` sieht das Frontend unter `GET /bookings/me` nach, ob genau diese Buchung steht, statt eine Idempotenz im Backend vorauszusetzen (Frage an Josef bei INT-24). In CLAUDE.md eingetragen: nein (Frontend-Detail).

**Probleme / Erkenntnisse:**
- `isPending` von TanStack Query kommt erst nach dem nächsten Zeichnen an; `loading` am Button allein schützt nicht vor einem schnellen zweiten Klick.
- Das Backend prüft das Limit vor der Überschneidung: ein wiederholtes Absenden derselben Buchung kann 409 `LIMIT_REACHED` ergeben, nicht `ROOM_TAKEN`.
- Offen gelassen (in TASKS.md): Check-in-Text verweist auf die Platzhalterseite „Meine Buchungen“; Text auf der Raumseite nach dem eigenen Buchen; gespeicherter Standort mit deaktiviertem Gebäude; Uhr des Geräts gegen die des Servers.

**KI-Einsatz:**
- Wofür: Prüfung gegen den Backend-Code, Browser-Skripte zum Durchspielen der Fälle, Korrekturen, Tests, Doku.
- Selbst geprüft/angepasst: Gegenprobe (ohne Sperre zwei POSTs im Test, mit `createBooking` statt `bookRoom` drei rote Tests); Bildschirmfotos bei 375 und 1280 px angesehen.

**Getestet:** Prettier für die geänderten Dateien, `npm run lint`, `npx tsc -b`, `npm test` (1492 grün in 110 Dateien), `npm run build` (größtes Paket 437 kB), `npm run check:contrast`, `npm run e2e:fake` (47 Tests: 45 grün, 2 `fixme`). Im Browser: Doppelklick 1 POST statt vorher 2, abgebrochene Antwort zeigt „Buchung bestätigt“ statt Fehler. Nicht getestet: echtes Zeitlimit von 20 s und Proxy-5xx gegen das echte Backend, echter Screenreader, echte Handys, Firefox/WebKit, Docker-Stack (Docker fehlt).

**Nächste Schritte:**
- Josef: Idempotenz von `POST /bookings` oder `GET /bookings/{id}`, Regeln-Endpunkt, Zutritt in der Antwort (INT-24); Alternativen (INT-25).
- INT-28 im Worktree `mrb-j` (Meine Buchungen, Admin-Übersicht), danach INT-32 (Check-in-Oberfläche); pushen und PRs, sobald der Gitea-Login geht.
## 2026-10-21 · Julian · INT-28 (Meine Buchungen und Admin-Buchungsübersicht)

**Dauer:** ca. 3 h · **Branch:** aj8725/int-28-frontend-meine-buchungen-und-admin-buchungsubersicht (vom Grundlagen-Commit e0f118a) · **Commits/PR:** „Part of INT-28: Meine Buchungen mit Reitern, Stornieren und Auschecken; Alle Buchungen in der Verwaltung“; kein PR
**KI:** Claude Code (Opus 5.5)

**Ziel:** „Meine Buchungen“ statt des Platzhalters (Reiter Aktuell, Kommend, Vergangen, je Buchung Raum, Gebäude, Zeit, Status, Zutritt und Aktionen, Stornieren mit Rückfrage, leere Reiter mit Link zur Raumsuche) und die Admin-Seite „Alle Buchungen“ mit Filtern (Raum, Zeitraum, Person), Seiten und Stornieren, auf Josefs API aus INT-26.

**Gemacht:**
- Josefs Code gelesen (`BookingService`, `BookingListService`, `BookingController`, `AdminBookingController`, DTOs, `BookingExceptionHandler`, `Booking.isActiveAt`), dazu TASKS.md bei INT-24/INT-26, die Zeichenflächen „Buchungen“, „Phone-Buchungen“, „Phone-Checkin“ und „Verwaltung“.
- `pages/MyBookingsPage.tsx` mit `components/ui/Tabs.tsx` (WAI-ARIA-Muster, Reiter in der Adresse), `booking/MyBookingItems.tsx` (Fläche für „Aktuell“, Zeilen für „Kommend“ und „Vergangen“), `booking/AccessInfo.tsx`, `booking/BookingStatusBadge.tsx`, `booking/bookingState.ts` (Status und Reiter mit der Uhr der Seite, weil `/bookings/me` den gespeicherten Status liefert).
- Stornieren und Auschecken mit Rückfrage für beide Seiten: `booking/BookingActionDialog.tsx`, `booking/useBookingActions.ts` (Cache sofort umstellen, alles neu laden, Fokus, Fehler in Worten statt Statuscodes). „Einchecken“ steht im offenen Check-in-Fenster gesperrt mit Begründung da (Endpoint fehlt, INT-31).
- `admin/AdminBookingsPage.tsx`, `AdminBookingRow.tsx`, `adminBookingSearch.ts`: dritte Unterseite der Verwaltung, Filter genau wie die API, alles in der Adresse, Person über den Namen in einer Zeile (keine Nutzerliste, INT-14).
- „Meine Buchung“ statt „Deine Buchung“ in Timeline und Raumstatus, passend zur Navigation; Regel in `docs/design/README.md`.
- Tests: neu `bookingState.test.ts`, `MyBookingsPage.test.tsx`, `AdminBookingsPage.test.tsx`; `App.test.tsx` und die Tests mit „Deine Buchung“ angepasst. E2E: neu `my-bookings.spec.ts`, Erweiterungen in `a11y.spec.ts` und `forced-colors.spec.ts`, Helfer in `support/api.ts` und `support/clock.ts`, die `fixme` zu Einchecken/Auschecken in `room-booking.spec.ts` an die Oberfläche angepasst.
- Doku: `docs/design/README.md`, README (E2E), `docs/wcag-screenreader-checkliste.md`; TASKS.md bei INT-28 und Notizen bei INT-14, INT-26, INT-27, INT-31, INT-32, INT-33, INT-35, INT-45, INT-46.

**Entscheidungen:**
- Annahmen der KI, im Review bestätigen (Liste in TASKS.md bei INT-28): „Vergangen“ = nicht mehr aktiv, 30 Tage zurück; eingecheckte Buchung nur mit „Auschecken“; Auschecken mit Rückfrage; vergangene ohne Zutritt; keine Kennzahl „2 von 2“; Admin-Liste ab heute; Person über den Namen in einer Zeile; „Meine Buchung“ in der Timeline; „Einchecken“ gesperrt sichtbar statt weggelassen. In CLAUDE.md eingetragen: nein.

**Probleme / Erkenntnisse:**
- Lücken der API für die Oberfläche (Notizen in TASKS.md): `MyBookingResponse` ohne Ebene des Stockwerks (ein Stockwerk ohne Namen fehlt), Admin-Filter `user` ohne Nutzerliste, 409-Meldungen mit Statuscode, kein Check-in (INT-31), kein Tür-PIN (INT-35), keine Benachrichtigung bei Storno durch Admins (INT-33).
- Mit `page.clock.setFixedTime` blieb die Einblendung des Dialogs (motion) im vollen E2E-Lauf bei Deckkraft 0 stehen; allein lief derselbe Test grün. Die Prüfungen von „Meine Buchungen“ laufen deshalb ohne angehaltene Uhr (Notiz INT-45).
- `long-names.spec.ts`: Derselbe Worker führte `beforeAll` zweimal aus, der deaktivierte Raum vom ersten Mal blockierte den Namen (409). Mit der neuen Testdatei kam das öfter vor; der Name zählt jetzt je Lauf hoch.
- Python schreibt unter Windows CRLF; Prettier stellt es wieder auf LF. Prettier auf einen ganzen Ordner (`src/booking`) fasste auch `BookingSheet` an (nur Zeilenenden, zurückgesetzt).

**KI-Einsatz:**
- Wofür: Backend lesen, Umsetzung, Tests, Gegenprobe durch zehn Rückbauten (jeder rot), E2E, Sichtprüfung per Playwright (Ersatz-Backend 8203, Vite 5203) mit Auswertung der Bilder, Fehlersuche beim Dialog mit angehaltener Uhr über Spuren (Trace) des Laufs, Doku.
- Selbst geprüft/angepasst: Erste Fassung von „Einchecken“ war höher als die anderen Schaltflächen (52 statt 44 px), nach dem Bild angeglichen. Der Reiter-Bereich hatte `tabIndex=0`; ESLint (`no-noninteractive-tabindex`) meldete es, jetzt ohne eigenen Tab-Stopp (jeder Bereich hat ein Bedienelement). Zwei E2E-Annahmen waren falsch (gleiche Zeit mehrmals nach Wiederholungen, Rahmenstil des Preflight) und sind berichtigt.

**Getestet:** Prettier, `npm run lint`, `npx tsc -b`, `npm test` (1468 grün in 104 Dateien), `npm run build` (größtes Paket `vendor` 438 kB), `npm run check:contrast`; `npm run e2e:fake` mit Chrome dreimal: 51 Tests, 48 grün, 3 `fixme`. Sichtprüfung bei 320, 375, 768 und 1280 px, im emulierten Kontrastmodus und mit Browser in Los Angeles. Nicht getestet: echtes Backend und Docker-Stack, Screenreader, echte Geräte, Safari/iOS und Firefox, echtes Windows-Kontrastdesign, Polling über längere Zeit im Browser.

**Nächste Schritte:**
- Julian: Annahmen oben gegenlesen, Screenreader-Abschnitt der Checkliste abarbeiten, Branch pushen und PR anlegen.
- Josef: Ebene des Stockwerks in `MyBookingResponse`? Lesbare 409-Meldungen?
- INT-31/INT-32: Einchecken freischalten (Schaltfläche steht bereit), danach `Fixes INT-28`.

---

## 2026-10-21 · Julian · INT-28 (Prüfung: Meine Buchungen und Alle Buchungen)

**Dauer:** ca. 1,5 h · **Branch:** aj8725/int-28-frontend-meine-buchungen-und-admin-buchungsubersicht · **Commits/PR:** „Part of INT-28: Nacharbeit aus der Prüfung“; kein PR
**KI:** Claude Code (Opus 5.5)

**Ziel:** Den Stand von INT-28 (5f23bd9) streng prüfen: Reiter und Aktionen gegen Josefs Regeln (`Booking.isActiveAt`, `BookingService`, `BookingListService`, Controller, Fehlerbehandlung), Grenzfälle der Zeit, alle 403/409, Filter und Seiten der Admin-Liste, Zutritt (kein fremder Code in der Admin-Liste), Neuladen, Polling, Fokus, Wortlaut der Rückfrage, leere Reiter, 375 px, Tastatur, Namen für Screenreader, Kontrastmodus. Gefundenes beheben.

**Gemacht:**
- Backend-Code gelesen und gegen `booking/bookingState.ts`, `useBookingActions`, `AdminBookingsPage` und `adminBookingSearch` abgeglichen; Ersatz-Backend auf 8203 mit Vite auf 5203 gestartet, per Skript Grenzfälle angelegt (Boxcode über die Verwaltung, laufend eingecheckt, Check-in-Fenster offen, Beginn in 5 Minuten, Frist abgelaufen, vor 1 Minute geendet, morgen storniert, fremd eingecheckt) und als Lena, Tom und Admin mit Playwright (Chrome) durchgespielt, dazu die Zeichenflächen „Buchungen“, „Phone-Buchungen“ und „Phone-Checkin“.
- Behoben: Fokus fiel nach der Personenwahl und nach „Alle Personen zeigen“ auf `body` (jetzt Überschrift der Liste); veraltete Trefferzahl bei „Bis“ vor „Von“; Rückfrage nennt eine fremde eingecheckte Buchung als solche und die eigene des Admins ohne „gebucht von“; Stornieren sagt, dass es nicht rückgängig geht; Buchung als Satzteil („… heute von 13:00 bis 14:00“) in Rückfrage, Toast und Namen; „Auschecken“ mit Raum im Namen; „Stornieren“ für eine eingecheckte Buchung vor ihrem Beginn; `aria-controls` nur am gewählten Reiter; keine Platzhalter-Zeilen beim Schlüsselwechsel um Mitternacht.
- Tests: Vitest in `AdminBookingsPage.test.tsx` (mit `AuthProvider` wie in der App), `MyBookingsPage.test.tsx`, `bookingState.test.ts`; E2E neu „Alle Buchungen: Person per Tastatur“ in `e2e/my-bookings.spec.ts`.
- Doku: `docs/design/README.md` (Tabs, Rückfrage), `docs/wcag-screenreader-checkliste.md`; TASKS.md bei INT-28 und Notizen bei INT-26, INT-31, INT-39, INT-45.

**Entscheidungen:**
- Annahme der KI, im Review bestätigen: Eine eingecheckte Buchung vor ihrem Beginn bekommt „Stornieren“ (Auschecken gäbe 409). Die übrigen Annahmen (1) bis (8) bei INT-28 bleiben offen. In CLAUDE.md eingetragen: nein.

**Probleme / Erkenntnisse:**
- Lücke im Backend (Notiz bei INT-26 und INT-39): Admins dürfen eingecheckte Buchungen stornieren, die Person sitzt dann im Raum und wird nicht benachrichtigt; danach steht die Buchung als CANCELLED mit `checked_in_at`, was die Statistik regeln muss.
- Die Datumsfelder zeigen in Chrome mit englischer Oberfläche „mm/dd/yyyy“; das richtet sich nach der Sprache des Browsers, nicht der Seite.
- Git Bash wandelt ein Argument mit führendem „/“ in einen Windows-Pfad um; die Prüfskripte bekommen Pfade ohne Schrägstrich.

**KI-Einsatz:**
- Wofür: Backend lesen, Prüfung im laufenden Ersatz-Backend per Playwright mit Auswertung der Bilder, Korrekturen, Tests, Gegenprobe, Doku.
- Selbst geprüft/angepasst: Gegenprobe mit sieben Rückbauten (jeder macht Vitest rot) und einem Rückbau gegen den neuen E2E-Test (rot). Ein erster eigener Testfall hatte das Ende vor dem Beginn und wurde berichtigt.

**Getestet:** Prettier für die geänderten Dateien, `npm run lint`, `npx tsc -b`, `npm test` (1474 grün in 104 Dateien), `npm run build` (größtes Paket `vendor` 438 kB), `npm run check:contrast`, `npm run e2e:fake` dreimal (52 Tests, 49 grün, 3 `fixme`). Sichtprüfung bei 375 und 1280 px und im emulierten Kontrastmodus. Nicht getestet: echtes Backend und Docker-Stack, Screenreader, echte Geräte, Safari/iOS, Firefox, echtes Windows-Kontrastdesign, Mitternacht im Browser, 403 beim Stornieren in der Oberfläche.

**Nächste Schritte:**
- Julian: Annahmen (1) bis (9) bei INT-28 gegenlesen, Screenreader-Abschnitt der Checkliste abarbeiten, Branch pushen und PR anlegen.
- Josef: Admin-Storno eingecheckter Buchungen gewollt? Wie zählt so eine Buchung in der Statistik (INT-39)? Dazu die offenen Fragen aus der vorigen Sitzung (Ebene des Stockwerks, lesbare 409-Meldungen).
- INT-31/INT-32: Einchecken freischalten, danach `Fixes INT-28`.

---

## 2026-10-21 · Julian · INT-27, INT-28 (Entscheidungen vom 21.10.: Standort nur über das MCI-Netz, Admin-Storno, kein Zutritt in POST)

**Dauer:** ca. 1 h · **Branch:** aj8725/int-28-frontend-meine-buchungen-und-admin-buchungsubersicht · **Commits/PR:** 6d258ee „Part of INT-28: Entscheidungen vom 21.10. festgehalten“, „Part of INT-27: Standort nur über das MCI-Netz, sonst längerer Vorlauf“ (dieser Eintrag); kein PR
**KI:** Claude Code (Opus 5.5)

**Ziel:** Julians Antworten vom 21.10. umsetzen und festhalten: (1) Standort über das MCI-Intranet, sonst längere Sperre beim Buchen; (2) Admins dürfen stornieren; (3) `POST /bookings` ohne Zutritt, weil das Zutrittskonzept noch offen ist (Favorit: PIN-Code für einen Schlüsselsafe vor dem jeweiligen Raum).

**Gemacht:**
- CLAUDE.md „Getroffene Entscheidungen“: drei Einträge (21.10.2026, Julian); der Schlüsselsafe steht als „noch offen, Favorit“ und zusätzlich unter „Offene Fragen“, nicht als Entscheidung. TASKS.md: Fragen bei INT-24, INT-26 und INT-27 als beantwortet markiert, Notizen bei INT-28, INT-35 (Schlüsselsafe, betroffene Texte zu DIGITAL/KEYBOX) und INT-54 (ADR-006 nachziehen).
- Frontend (INT-27): ohne Wahl „nicht im MCI-Netz“ statt des Gebäudes des Raums (`booking/network.ts`), Feld im Dialog „MCI-Netz (Simulation)“ mit „Nicht im MCI-Netz“ zuerst und vorgewählt, Hinweis mit Vorlauf, frühestem Beginn und „Im Betrieb erkennt das MCI-Intranet den Standort selbst.“ (`booking/BookingForm.tsx`, `remoteLeadText` in `booking/rules.ts`). „Jetzt buchen“ und die Raumzeile schlagen ohne Wahl ab jetzt plus 60 Minuten vor; die Raumseite sagt, wenn nur der längere Vorlauf „Jetzt buchen“ verhindert (`rooms/RoomBookPanel.tsx`). Beschreibung „Spontan, so früh wie möglich …“ statt „Spontan ab jetzt …“.
- Tests: Vitest (`network`, `rules`, `BookingSheet`, `RoomDetailPage`, `RoomsPage`; Abläufe vor Ort setzen die Simulation jetzt ausdrücklich), E2E (`room-booking.spec.ts`, neuer Helfer `e2e/support/network.ts`, `buildingIdFor` in `support/api.ts`).
- Doku: `docs/design/README.md`, README, `docs/wcag-screenreader-checkliste.md`, `docs/demo-ohne-maus.md`; TASKS.md bei INT-27, INT-29 (Pop-up ersetzt das Feld; für Josef: im Betrieb Netz aus der Anfrage-IP statt `networkBuildingId` vom Client) und INT-45.

**Entscheidungen:**
- Von Julian (21.10.): siehe oben, in CLAUDE.md eingetragen: ja (Commit 6d258ee, vor dem Code).
- Annahmen der KI, im Review bestätigen: „Spontan, so früh wie möglich“ als neue Beschreibung; der Satz zum Vorlauf bei „Jetzt buchen“ und der neue Grund, wenn nur der Vorlauf „Jetzt buchen“ verhindert; ein gespeichertes Gebäude, das es nicht mehr gibt, zählt im Dialog als „nicht im MCI-Netz“; ein Vorschlag aus „Jetzt buchen“ rückt beim Wechsel des Netzes im Dialog nicht von selbst nach (das Pop-up aus INT-29 fragt vorher). In CLAUDE.md eingetragen: nein.

**Probleme / Erkenntnisse:**
- Mit dem neuen Standard sagte die Raumseite um 21:00 „Der Raum schließt um 22:00, das reicht nicht mehr für 30 Minuten.“, obwohl eine Stunde frei ist; der Grund ist der Vorlauf. Jetzt eigener Satz (siehe oben).
- Arbeitskopie mit `core.autocrlf=true`: Skripte, die Text ersetzen, müssen CRLF beachten (eine erste Fassung fand ihre Anker deshalb nicht); Prettier stellt die Codedateien wieder auf LF, Git normalisiert beim Commit.
- Das Bild des offenen Dialogs bei angehaltener Uhr (`page.clock.setFixedTime`) zeigte bei 1280 px einmal noch die Seite dahinter (Einblendung nicht fertig, wie bei INT-28 beobachtet); das Bild nach der Wahl des Netzes war vollständig.

**KI-Einsatz:**
- Wofür: Entscheidungen einordnen und in CLAUDE.md/TASKS.md eintragen, Umsetzung, Tests mit Gegenprobe, E2E, Sichtprüfung per Playwright mit Auswertung der Bilder, Doku.
- Selbst geprüft/angepasst: Gegenprobe (Standard „vor Ort“ zurück → 14 Vitest-Fehlschläge und der erste E2E-Test rot; ohne neuen Zweig in `RoomBookPanel` und ohne Rückfall für gelöschte Gebäude je der passende Test rot). Ein erster Text für den Vorlauf-Grund („Ab 11:30 bleiben keine 30 Minuten frei“) stimmte nicht, wenn danach wieder freie Zeit kommt; jetzt „Buchungen gehen also frühestens ab …“.

**Getestet:** Prettier für die geänderten Dateien unter `frontend/`, `npm run lint`, `npx tsc -b`, `npm test` (1596 grün in 116 Dateien), `npm run build` (größtes Paket `vendor` 438 kB), `npm run check:contrast`, `npm run e2e:fake` dreimal (53 Tests: 51 grün, 2 `fixme`); vor dem Commit der Entscheidungen dieselben Prüfungen auf dem unveränderten Code (1582 grün, E2E 51 grün, 2 `fixme`). Sichtprüfung bei 375 und 1280 px gegen `dev:fake` ohne seitliches Scrollen und ohne Konsolenfehler. Nicht getestet: echtes Backend und Docker-Stack, Screenreader, echte Geräte, Safari/iOS, Firefox.

**Nächste Schritte:**
- Julian: Annahmen oben gegenlesen; Branch pushen und PR anlegen.
- Josef: Bei INT-29 bzw. im Bericht festhalten, dass das Backend im Betrieb das Netz aus der Anfrage ableitet statt `networkBuildingId` zu trauen; Endpunkt für die Regeln (Notiz bei INT-24) weiter offen.
- Team: Zutrittskonzept (Schlüsselsafe mit PIN pro Buchung oder pro Raum?) vor INT-35 entscheiden.

---

## 2026-10-21 · Julian · INT-27 (Prüfung: Standort nur über das MCI-Netz)

**Dauer:** ca. 1 h · **Branch:** aj8725/int-28-frontend-meine-buchungen-und-admin-buchungsubersicht · **Commits/PR:** „Part of INT-27: Nacharbeit aus der Prüfung“ (dieser Eintrag), geprüft wurden 6d258ee und d633f9f; kein PR
**KI:** Claude Code (Opus 5.5)

**Ziel:** Die Umsetzung der Entscheidungen vom 21.10. (6d258ee, d633f9f) streng prüfen und Gefundenes beheben: nirgends still „vor Ort“ annehmen, Simulation klar gekennzeichnet und bedienbar, ruhige Texte mit der konkreten frühesten Zeit, 60 nur aus `BOOKING_RULES`, `networkBuildingId` nur nach der Simulation, CLAUDE.md nicht überzogen.

**Gemacht:**
- Alle Einstiege durchgesehen („Jetzt buchen“, „Buchen“ in der Raumzeile, Zeitplan, Links aus „Meine Buchungen“, gespeicherte Wahl, deaktiviertes Gebäude): keiner nimmt still an, dass jemand vor Ort ist.
- Behoben: Raumseite und Dialog sagen am Abend nicht mehr „frühestens ab 22:00“ bei Schluss um 22:00, sondern „Frühester Beginn wäre 22:00, der Raum ist heute aber nur bis 22:00 offen.“; nach der Simulation nennt die Raumseite den Grund für den kurzen Vorlauf („Im Netz von MCI I (Simulation) reicht die Gehzeit als Vorlauf.“); ein gespeichertes, inzwischen deaktiviertes Gebäude zählt jetzt auch auf Raumseite und Raumliste als „nicht im MCI-Netz“ (`effectiveNetworkChoice`); Beispielsatz der UI-Übersicht angepasst.
- Doku: CLAUDE.md (Admin-Entscheidung: zum Auschecken fremder Buchungen nichts entschieden; IP-Ableitung als Ausblick), TASKS.md (INT-26, INT-27, INT-28), `docs/design/README.md`, Screenreader-Checkliste.

**Entscheidungen:**
- Keine neuen. Korrigiert: Julian hat zu Admins nur das Stornieren beantwortet; „Admins dürfen fremde Buchungen nicht auschecken“ (INT-26) stand als bestätigt da und ist jetzt wieder offen. In CLAUDE.md eingetragen: ja (Wortlaut korrigiert, keine neue Entscheidung).
- Annahmen der KI, im Review bestätigen: die neuen Sätze (Schluss vor dem frühesten Beginn, Grund „(Simulation)“ auf der Raumseite).

**Probleme / Erkenntnisse:**
- Der Test zu 21:00 aus d633f9f hielt den irreführenden Satz („frühestens ab 22:00“ bei Schluss 22:00) als erwartet fest; Tests mit fertigen Sätzen prüfen nur, dass sich nichts ändert, nicht, ob der Satz stimmt.
- Bilder des offenen Dialogs mit `page.clock.install` zeigten bei 1280 px wieder die Seite dahinter (wie schon beobachtet); bei 375 px war der Dialog vollständig.

**KI-Einsatz:**
- Wofür: Prüfung der beiden Commits gegen die Entscheidung, Korrekturen, Tests mit Gegenprobe, Lauf gegen `dev:fake` per Playwright, Doku.
- Selbst geprüft/angepasst: Gegenprobe (ohne die drei Korrekturen 6 neue Tests rot); Buchung als Lena ohne und mit Simulation gegen das Ersatz-Backend mit gleich gestellter Uhr, dazu ein direkter API-Aufruf, den der Server mit 400 ablehnt.

**Getestet:** Prettier für die geänderten Dateien unter `frontend/`, `npm run lint`, `npx tsc -b`, `npm test` (1604 grün in 116 Dateien, vorher 1596), `npm run build`, `npm run check:contrast`, `npm run e2e:fake` (53 Tests: 51 grün, 2 `fixme`). Lauf gegen `npm run dev:fake` als Lena (Ergebnisse in TASKS.md bei INT-27). Nicht getestet: echtes Backend und Docker-Stack, Screenreader, echte Geräte, Safari/iOS, Firefox.

**Nächste Schritte:**
- Julian: neue Sätze gegenlesen; Branch pushen und PR anlegen.
- Team: Dürfen Admins fremde Buchungen auch auschecken? Zutrittskonzept (Schlüsselsafe mit PIN pro Buchung oder pro Raum?) vor INT-35.
## 2026-10-16 · Julian · INT-53 (Benutzer-Manual als Markdown mit Bildgenerator und PDF)

**Dauer:** ca. 3 h · **Branch:** aj8725/int-53-benutzer-manual-fur-nutzer-student-und-admin-mit-screenshots · **Commits/PR:** 6a005e3 und eine Nacharbeit aus der eigenen Prüfung (beide „Part of INT-53: …“), noch kein PR
**KI:** Claude Code (Opus 5.5)

**Ziel:** Das Benutzer-Manual jetzt schon mit fester Gliederung schreiben (für alle, Studierende, Admins, Technik), alles Vorhandene genau nach der echten Oberfläche, Fehlendes als Platzhalter mit dem geplanten Ablauf aus Linear; Bilder per Skript erzeugen, damit sie nach dem Feature-Freeze (ab 23.11.) mit einem Befehl neu entstehen; PDF ohne neue Abhängigkeiten.

**Gemacht:**
- `docs/manual/README.md`, `nutzer.md`, `studierende.md`, `admin.md`, `technik.md`; `tuerranzeige.md` bleibt (Einleitung verlinkt aufs Manual). Beschriftungen aus dem Code gelesen, Linear-Stories INT-24, -26, -27, -28, -29, -31 bis -36, -38 bis -41 und -14 für die Platzhalter gelesen.
- PWA geprüft, was es wirklich gibt: `vite-plugin-pwa` mit `autoUpdate`, Manifest „MCI Raumbuchung“/„Raumbuchung“, `standalone`, Start bei `/`, Apple-Touch-Icon, Workbox-Precache ohne `/api/`, kein eigener Installationshinweis und noch kein Push. Danach die Anleitung für Android, Computer und iPhone (Safari, Teilen, Zum Home-Bildschirm) mit dem Hinweis, dass Installieren nur über HTTPS (oder localhost) geht und an echten Geräten noch nicht ausprobiert ist.
- Bildgenerator `frontend/e2e/manual/screenshots.spec.ts` (+ `support.ts`, `playwright.manual.config.ts`, `npm run manual:screenshots`), aus dem normalen E2E-Lauf ausgenommen (`testIgnore` in `playwright.config.ts`). 16 Bilder in `docs/manual/bilder/` (rund 1,0 MB).
- PDF-Skript `frontend/scripts/manual-pdf.mjs` (`npm run manual:pdf`): 19 Seiten A4, Abbruch über 20 Seiten; PDF nicht im Repository (`.gitignore`).
- README (Abschnitt „Benutzer-Manual“), TASKS.md bei INT-53 sowie Notizen bei INT-45 und INT-43.
- Danach die eigene Arbeit gegengeprüft: Ein Lauf des Generators nach den E2E-Tests (ohne frische Daten) erzeugte drei Admin-Bilder mit dem deaktivierten Testraum. Neu: Abbruch zu Beginn, wenn `E2E…`-Räume oder -Tags da sind (Gegenprobe nach `admin-room.spec.ts`: scheitert mit dem Namen des Testraums), und Warten auf die Antwort der Raumsuche nach einer Filteränderung (vorher hätte das Bild die alte Zahl zeigen können, wenn die Antwort langsamer ist als der Screenshot).

**Entscheidungen:**
- Annahmen der KI, im Review bestätigen: ein Kapitel „für alle“ statt eines nur für die Rolle USER; die Türanzeige gehört zum Admin-Teil; Markdown ist die Quelle, das PDF wird nur erzeugt und nicht eingecheckt; der Bildgenerator gleicht Status und nächste Buchung an die angehaltene Uhr an (siehe unten). In CLAUDE.md eingetragen: nein.

**Probleme / Erkenntnisse:**
- Mit angehaltener Uhr im Browser (nächster Werktag, 09:50) und echter Uhr auf dem Server stand in der Raumliste „Frei bis Sa., 17.10.“ auf einer Seite vom Montag. Lösung im Generator: `status` und `nextBooking` der Raumsuche und der Raumseite sowie die Antwort der Türanzeige zur angehaltenen Zeit aus der Belegung nachrechnen; alles andere bleibt die Antwort des Servers.
- Ohne `--lang=de-AT` zeigte das installierte Chrome Datums- und Zeitfelder englisch („mm/dd/yyyy“, „10:00 AM“), obwohl die Seite `de-AT` hat (wie schon bei INT-74 gesehen).
- Ein Raum mit Buchung zeigt auf der Raumseite „Jetzt buchen“ ausgegraut; für das Bild der Raumseite deshalb der immer freie Raum, für den Wochenplan der mit den meisten Buchungen.
- Das Seitenbudget ist knapp (zuerst 21 Seiten): Bilder auf 0,12 mm je Pixel, neue Seite nur je Zielgruppe, Technik-Kapitel kürzer.
- In der Bash dieses Rechners werden Backslashes in Heredocs umgedeutet; Hilfsskripte deshalb als Dateien geschrieben.
- Ein Chrome mit eigenem Profil (`launchPersistentContext`) stürzte bei der Prüfung der Installierbarkeit zweimal ab; geprüft wurde deshalb im normalen Testkontext (dort meldet Chrome nur „in-incognito“).

**KI-Einsatz:**
- Wofür: Texte nach dem Code und den Linear-Stories, Bildgenerator, PDF-Umsetzer, Prüfung der Bilder und PDF-Seiten, Satzlängen gezählt, TASKS/SESSIONS.
- Selbst geprüft/angepasst: Jedes Bild und jede PDF-Seite angesehen; dabei gefunden und behoben: englische Datumsfelder, „Frei bis“ mit falschem Tag, ausgegrautes „Jetzt buchen“ im Bild der Raumseite, verschachtelte Anführungszeichen, zwei zu lange Sätze, die Aussage „Bis springt eine Stunde weiter“ (stimmt nur, wenn Bis leer ist).

**Getestet:** Bildgenerator gegen den lokalen Ersatz der API (Port 8198) und Vite (Port 5198) mit Chrome: 12 grün, 5 `fixme`; mehrere Läufe auf frischen Daten, 15 Bilder byteweise gleich, beim Wochenplan in späteren Läufen 87 Pixel einer Strichellinie um einen Farbwert verschieden (Kantenglättung). PDF erzeugt (19 Seiten) und im PDF-Viewer von Chrome Seite für Seite angesehen. Produktionsbuild mit `vite preview` (Port 4198): Service Worker aktiv, Manifest ohne Fehler, Installierbarkeit laut Chrome nur durch das Inkognito-Profil des Testbrowsers verhindert. Prettier auf den Code-Dateien, `npm run lint`, `npx tsc -b`, `npm test` (1276 grün in 80 Dateien), `npm run build`, `npm run check:contrast`, E2E gegen den Ersatz (38 grün, 3 `fixme`). Nicht getestet: echtes Backend und Docker Compose (Generator und PDF), Installation an echten Geräten, Darstellung der Markdown-Dateien in Gitea, PDF mit Edge oder Chromium, Druck auf Papier, Verständlichkeit mit Menschen aus der Zielgruppe.

**Nächste Schritte:**
- Julian: Texte gegenlesen (besonders die Platzhalter gegen die Linear-Stories und die Annahmen oben), Markdown einmal in Gitea ansehen.
- Nach dem Feature-Freeze (ab 23.11.): Platzhalter ersetzen, `fixme` im Generator einschalten, Bilder gegen frische Demo-Daten neu erzeugen, Alternativtexte abgleichen, PDF erzeugen und Seitenzahl prüfen; dann „Fixes INT-53“.
- Wer INT-27, INT-28, INT-32, INT-34, INT-36 oder INT-40 umsetzt: den passenden Platzhalter im Manual gleich mit anpassen (Liste in `docs/manual/README.md`).

---

## 2026-10-16 · Julian · INT-53 (Prüfung des Benutzer-Manuals mit Nacharbeit)

**Dauer:** ca. 2,5 h · **Branch:** aj8725/int-53-benutzer-manual-fur-nutzer-student-und-admin-mit-screenshots · **Commits/PR:** „Part of INT-53: Nacharbeit aus der Prüfung“, noch kein PR
**KI:** Claude Code (Opus 5.5)

**Ziel:** Das Manual dieses Zweigs (seit ce31ae3) kritisch prüfen wie eine neue Nutzerin: jeden Schritt gegen die echte Oberfläche, einfache Sprache, Seitenzahl, Bilder und Alternativtexte, Platzhalter, Technik-Kapitel, gleiche Bilder bei jedem Lauf, Links. Gefundenes beheben.

**Gemacht:**
- Alle Anleitungen mit einem Playwright-Skript außerhalb des Repos Schritt für Schritt nachgegangen (Ersatz der API auf 8198, Vite auf 5198, Chrome, Uhr wie im Generator auf Montag 09:50), am Computer, am Handy, als Studentin und als Admin (Gebäude, Stockwerk und Raum mit Schlüsselbox angelegt, Rückfrage beim Schließen, Tag angelegt und Löschen-Frage). Das meiste stimmte. Abweichungen und Lücken behoben: Schritt 5 „Buchen“ als funktionierender Schritt (Schaltfläche ist aus), Legende der Belegung („Geschlossen“ und „Jetzt“ nur, wenn vorhanden), welches Gebäude die Belegung zuerst zeigt.
- `tuerranzeige.md` in einfacher Sprache neu geschrieben (vorher 13,5 Wörter je Satz, 23 Sätze über 15 Wörter; jetzt 7,6 und 2), `technik.md` gekürzt; Sätze per Skript gezählt.
- `technik.md`: Die Buchungsregeln lassen sich mit Docker Compose nicht über `.env` ändern (`docker-compose.yml` reicht `BOOKING_…` nicht weiter); steht jetzt so da, Notiz bei INT-6. `/actuator/info` als öffentlich ergänzt.
- Platzhalter ohne Dateinamen fürs Team; iPhone-Hinweis auf „Teilen“ hinter den drei Punkten; Satz, dass die Installationsschritte an Geräten nicht ausprobiert sind.
- Bildgenerator: `shoot` über `toHaveScreenshot` mit `updateSnapshots: 'changed'` (Bild wird nur bei sichtbarer Änderung geschrieben; vorher wich der Wochenplan bei 2 von 8 Läufen um einen Farbwert ab und erschien als Änderung in Git). Prüfung auf Testdaten jetzt gegen den ganzen Seed (`differencesFromSeed`) statt nur `E2E…`. Anmeldung, „Gebäude anlegen“ und „Raum anlegen“ als Ausschnitt.
- PDF: mit den Korrekturen zuerst 21 Seiten; mit den Ausschnitten, „Raum anlegen“ und „Zugangsart“ nebeneinander und dem Kapitel für Studierende ohne neue Seite jetzt 18.
- TASKS.md: INT-53 (Nacharbeit, Tests, Seitenbudget), Notizen bei INT-43 (Text der Türanzeige neu), INT-45 (Seed-Vergleich, falsche Zeile in der README-Tabelle) und INT-6 (`BOOKING_…`).

**Entscheidungen:**
- Annahmen der KI, im Review bestätigen: Kapitel für Studierende ohne eigene Seite im PDF; Ausschnitte statt ganzer Fenster; Bilder als Vergleichsbilder von Playwright (Datei bleibt bei unsichtbaren Abweichungen). In CLAUDE.md eingetragen: nein.

**Probleme / Erkenntnisse:**
- Chrome zeichnet die gestrichelten Stundenlinien nicht bei jedem Lauf gleich. `--disable-gpu` machte den Wochenplan gleich, dafür vier andere Bilder wechselnd; `--num-raster-threads=1` half nicht. Der Vergleich mit Schwelle löst es ohne Browser-Schalter.
- `toHaveScreenshot` schreibt im Modus `changed` fehlende und sichtbar geänderte Bilder und bleibt grün; geprüft mit einem gelöschten und einem vertauschten Bild.
- Jede Korrektur am Text kostet Platz: Kurze Sätze und Aufzählungen sind länger als Schachtelsätze. Mit den Korrekturen allein kam das PDF auf 21 Seiten.
- MiKTeX-`pdftoppm` läuft auf diesem Windows nicht; die PDF-Seiten wurden im PDF-Viewer von Chrome angesehen.

**KI-Einsatz:**
- Wofür: Prüfskripte (Ablauf, Satzlängen, Links, Pixelvergleich), Änderungen an Texten, Generator und PDF-Skript, TASKS/SESSIONS.
- Selbst geprüft/angepasst: Jede geänderte Seite des PDFs und jedes neue Bild angesehen; die Abbruchprüfung mit einem eigenen Tag und nach dem E2E-Lauf gegengeprobt; die Behauptung zu `BOOKING_…` nur aus `docker-compose.yml` und `.env.example` abgeleitet.

**Getestet:** Generator dreimal auf frischen Daten: 12 grün, 5 `fixme`, alle 16 Bilder byteweise gleich. Gegenproben (gelöschtes Bild, vertauschtes Bild, zusätzlicher Tag, Testraum nach E2E-Lauf) wie erwartet. `npx playwright test --list` ohne `e2e/manual`. PDF 18 Seiten, Seiten angesehen. 39 Links ohne Fehler. Prettier (Code-Dateien), `npm run lint`, `npx tsc -b`, `npm test` (1276 grün in 80 Dateien), `npm run build`, `npm run check:contrast`, E2E gegen den Ersatz (38 grün, 3 `fixme`). Nicht getestet: echtes Backend und Docker Compose (auch nicht die fehlenden `BOOKING_…` im Container), Safari in iOS 26 am Gerät, Darstellung in Gitea, Druck auf Papier, Lesbarkeit mit Menschen aus der Zielgruppe.

**Nächste Schritte:**
- Julian: die geänderten Kapitel gegenlesen, besonders `tuerranzeige.md` (neu formuliert) und die Annahmen oben; Markdown in Gitea ansehen (zwei Bilder nebeneinander im Admin-Kapitel).
- Maksym oder wer INT-6 übernimmt: `BOOKING_…` in `docker-compose.yml` durchreichen, dann `technik.md` anpassen.
- Nach dem Feature-Freeze wie geplant: Platzhalter ersetzen, `fixme` einschalten, Bilder neu erzeugen (der Lauf schreibt nur geänderte), PDF prüfen.
## 2026-10-16 · Julian · INT-54 (Architecture Decision Records)

**Dauer:** ca. 1,5 h · **Branch:** aj8725/int-54-architecture-decision-records-adr-001-bis-adr-010-laufend · **Commits/PR:** ein Commit „Fixes INT-54: …“, noch kein PR
**KI:** Claude Code (Opus 5.5)

**Ziel:** Die zehn ADRs aus der Story anlegen, mit Quellen statt aus dem Gedächtnis; die Entscheidungen dieser Woche aus der Frontend-Arbeit als eigene ADRs festhalten; Index in `docs/adr/`, vom README verlinkt.

**Gemacht:**
- Quellen gelesen: CLAUDE.md samt Git-Verlauf (erste Fassung vom 14.09., Team-Entscheidungen mit Commit 1dcbc04 / PR #1 am 04.10.), `docs/Projekt_Idee_2026.pdf` (5 Seiten), `docs/MCI_Raumbuchung_Analyse_und_Vorschlag.pdf` (15 Seiten), README, TASKS.md, SESSIONS.md, Linear (INT-54 und die betroffenen Stories, u. a. INT-7, INT-9, INT-10, INT-12, INT-13, INT-24, INT-29 bis INT-31, INT-33 bis INT-37, INT-42 bis INT-45, INT-55, INT-57, INT-58, INT-72) und den Code (Packages, Migrationen, `application.yml`, `BookingProperties`, `SecurityConfig`, Polling-Intervalle, `vite.config.ts`, `timeline/`, `auth/tokenStore.ts`, `lib/zone.ts`, `docs/ci/e2e.yml`).
- `docs/adr/README.md` (Index, Status, Ablauf „laufend pflegen“, nächste ADRs), `docs/adr/vorlage.md`, ADR-001 bis ADR-015 je eine Seite. README: Link in „Projektstruktur“ und Abschnitt „Architekturentscheidungen (ADRs)“.
- TASKS.md: INT-54; Notizen bei INT-37 (Port/Adapter-ADR als nächste Nummer) und INT-45 (veraltete README-Zeile zu `.github/workflows/`).

**Entscheidungen:**
- Status „Angenommen“ nur mit Beleg (Teamabsprache in SESSIONS.md, CLAUDE.md per PR, ausdrückliche Zustimmung im Review); ein gemergter PR allein reicht nicht. Daraus: ADR-001 bis ADR-010 „Angenommen“, ADR-011 bis ADR-015 „Vorgeschlagen“, auch ADR-012 (Token im sessionStorage), obwohl es auf main ist. Regel steht in `docs/adr/README.md` – Annahme der KI, im Review bestätigen. In CLAUDE.md eingetragen: nein.
- Datum eines ADR = Tag der Entscheidung laut Quelle (03.10. Teamabsprache, 04.10. CLAUDE.md), sonst Tag des Eintrags. Dateinamen `adr-NNN-kurzname.md`, Nummern werden nie neu vergeben.
- Kostenrechnung in ADR-004 nur mit Zahlen aus den Quellen; was fehlt (Lizenz je Tür, Zahl der Räume, Schlüsselboxen, Tablets, Personal), steht als „Annahme, mit Team klären“ in der Formel.

**Probleme / Erkenntnisse:**
- Das Analyse-PDF (03.10.) und CLAUDE.md (04.10.) weichen dreimal voneinander ab: Keycloak → eigene Benutzertabelle, SSE Must → Should, Check-in-Standard 10 → 5 Minuten. Für die ersten beiden steht nirgends ein Grund; in ADR-007 und ADR-008 vermerkt.
- Die Türkosten in CLAUDE.md stammen laut SESSIONS.md aus einer KI-gestützten Abschätzung, nicht aus einem Angebot.
- Kleine Widersprüche: Kiosk-Seite in CLAUDE.md einmal Could, einmal Should; Kriterium von INT-13 „Memory“ gegen sessionStorage; `docs/design/README.md` stellt den Leitsystem-Vorschlag als entschieden dar. In TASKS.md notiert, nicht geändert.
- `frontend/.prettierrc` lässt sich für Dateien unter `../docs` nicht als Konfiguration laden („YAML Error“); dieselben Optionen auf der Kommandozeile gehen.
- Im Arbeitsverzeichnis fehlen `frontend/node_modules`; Prettier lief aus einem anderen Worktree (nur gelesen, dort nichts geändert).

**KI-Einsatz:**
- Wofür: Quellen auswerten, ADRs, Index und Vorlage schreiben, Kostenrechnung aufstellen, kritische Gegenlesung (Behauptungen ohne Quelle als „Einschätzung“ gekennzeichnet oder entfernt, z. B. ein frei erfundenes Zitat in ADR-006 und eine unsichere Aussage zu Hibernate in ADR-003).
- Selbst geprüft/angepasst: noch nicht; Julian liest die ADRs vor dem PR gegen, besonders die Status von ADR-001, ADR-003, ADR-007, ADR-008 und die Kostenrechnung in ADR-004.

**Getestet:** Prettier auf `docs/adr/*.md`; relative Links in `docs/adr/` und README per Skript geprüft (alle vorhanden); genannte Code-Pfade im Arbeitsverzeichnis nachgesehen. Kein Code geändert, daher kein Lint und keine Tests. Nicht getestet: Darstellung in Gitea.

**Nächste Schritte:**
- Julian: ADRs gegenlesen, pushen, PR öffnen.
- Team: Status von ADR-001 bis ADR-010 bestätigen, ADR-011 bis ADR-015 entscheiden (PR #24, Token, Wiener Zeit, öffentliche Türanzeige, CI mit INT-9); Gründe für ADR-007 und ADR-008 nachtragen; Vorschlag zu CLAUDE.md („Entscheidungen auch als ADR festhalten“) entscheiden.
- INT-37 schreibt das nächste ADR (Geräte hinter Port/Adapter).

---

## 2026-10-16 · Julian · INT-54 (Prüfung der ADRs und Nacharbeit)

**Dauer:** ca. 2 h · **Branch:** aj8725/int-54-architecture-decision-records-adr-001-bis-adr-010-laufend · **Commits/PR:** ein Commit „Part of INT-54: Nacharbeit aus der Prüfung“, noch kein PR
**KI:** Claude Code (Opus 5.5)

**Ziel:** Die ADRs aus dem letzten Commit (`ce31ae3..HEAD`) wie ein Gutachter prüfen: jede Behauptung gegen Quelle und Code, Status ehrlich, Alternativen fair, Nachteile genannt, eine Seite, keine erfundenen Zahlen; dann beheben.

**Gemacht:**
- Beide PDFs Seite für Seite ausgelesen (`pdftotext`), Verlauf von CLAUDE.md (erste Fassung 14.09., 1dcbc04 und Merge 3e62eb8 am 04.10.), SESSIONS.md 03.10./04.10./08.10., TASKS.md, Linear (INT-13, INT-24, INT-29, INT-31, INT-42, INT-43, INT-45, INT-54, INT-57, INT-58), Code (Imports zwischen den Modulen, Migrationen, `application.yml`, Polling-Intervalle, `vite.config.ts`, `nginx.conf`, `contrast.mjs`, Auth, Türanzeige), PostgreSQL-Doku zu `btree_gist`.
- Gefunden und behoben: kein ADR passte auf eine Seite (1,03 bis 1,69 A4-Seiten); PR #1 wurde von Maksym zwei Minuten nach dem Commit selbst gemergt, die ADRs mit „nur CLAUDE.md“ als Beleg sagten das nicht; ADR-003 „nur mit Superuser“ falsch; ADR-011 „drei Farbpaare“ statt sechs; ADR-007 „14 Abfragen“ ohne Einheit und „Demo geht so nicht“ überzogen; ADR-010 „öffnet den Buchungsdialog“ ohne Hinweis, dass Buchen noch nicht geht; ADR-012 missverständliche Alternative zum Kriterium von INT-13; ADR-006 Gehzeit-Regel ungenau gegenüber INT-29; mehrere Alternativen nur mit Gegenargument. Einzelheiten in TASKS.md, INT-54.
- Alle 15 ADRs gekürzt und korrigiert, Index mit Abschnitt „Belege für „Angenommen““ und geschärfter Statusregel, Vorlage und Index mit der Regel „ein A4-Blatt“. TASKS.md: INT-54, Notizen bei INT-6 (`btree_gist`) und INT-57 (Farbpaare).

**Entscheidungen:**
- ADR-001, ADR-003, ADR-007 und ADR-008 bleiben „Angenommen“, mit offen gelegtem schwachem Beleg (CLAUDE.md ist laut eigener Regel die einzige Quelle der Wahrheit, andere im Team bauen darauf); Annahme der KI, im Review bestätigen. In CLAUDE.md eingetragen: nein.
- „Eine Seite“ heißt: ausgedruckt ein A4-Blatt (10,5 pt, 2 cm Rand). Annahme der KI, steht im Index.

**Probleme / Erkenntnisse:**
- Prettier macht aus einer Zeile, die in einem Listenpunkt mit „+ “ beginnt, eine Unterliste („Spring Boot + JPA“ im Index); umgebrochen, damit kein „+“ am Zeilenanfang steht.
- Chrome 155 übernimmt `sessionStorage` nur bei `window.open` und `rel="opener"` in einen neuen Tab; Strg+Klick und `target="_blank"` starten leer (Testseite, nicht die App).
- Die README im Wurzelverzeichnis ist schon seit vor INT-54 nicht Prettier-sauber.

**KI-Einsatz:**
- Wofür: Quellen gegen die ADRs geprüft, Korrekturen und Kürzungen geschrieben, Seitenlänge und Tab-Verhalten per Playwright in Chrome gemessen, Links und Pfade per Skript geprüft.
- Selbst geprüft/angepasst: noch nicht; Julian liest die ADRs und den Abschnitt „Belege“ vor dem PR gegen.

**Getestet:** Prettier 3.9.9 (`--print-width 100`) auf `docs/adr/*.md`; Seitenlänge aller ADRs in Chrome als A4 gemessen (alle 15 auf einem Blatt); Links, Dateipfade und Testklassen per Skript; Index gegen Titel, Status und Datum der ADRs. Kein Code geändert, daher kein Lint und keine Tests. Nicht getestet: Darstellung in Gitea, sessionStorage beim Duplizieren eines Tabs und in Safari/Firefox, `btree_gist` mit einem Nutzer ohne Superuser (nur Doku).

**Nächste Schritte:**
- Julian: geänderte ADRs gegenlesen, pushen, PR öffnen.
- Team: Belege für ADR-001, ADR-003, ADR-007, ADR-008 bestätigen oder Status auf „Vorgeschlagen“; Gründe für ADR-007 und ADR-008 nachtragen; ADR-011 bis ADR-015 entscheiden.

---

## 2026-10-21 · Julian · INT-54 (Entscheidungen vom 21.10. in ADR-004/006)

**Dauer:** ca. 1 h · **Branch:** aj8725/int-54-architecture-decision-records-adr-001-bis-adr-010-laufend · **Commits/PR:** ein Commit „Part of INT-54: Entscheidungen vom 21.10. in ADR-004/006“, noch kein PR
**KI:** Claude Code (Opus 5.5)

**Ziel:** Julians Antworten vom 21.10. auf offene Fragen ehrlich in die ADRs übernehmen (Netzwerk-Regel, Stornieren durch Admins, Zutrittsinfo), jedes ADR weiter auf einem A4-Blatt.

**Gemacht:**
- Julians Antwort im Wortlaut (Quelle für ADR-006, ADR-016 und CLAUDE.md): „1 standort sollte über das mci intranet gebucht werden, sonst greift eine längere sperre für das buchen; aber ansich; admin darf stornieren, zuganginfo enthält es nicht, da wir im fall der fälle da noch darüber nachdenken müssen wie das funktioniert, am sinnvollsten wäre ein pin code für einen schlüsselsafe vor dem jeweiligen raum“
- Code gelesen (nur `git show`, nichts geändert): `BookingService.checkLeadTime` und `CreateBookingRequest.networkBuildingId` auf Josefs Branch INT-24, `BookingService.cancel` und `BookingListService.access` auf INT-26, `frontend/src/booking/network.ts` auf dem Branch INT-27.
- `docs/adr/adr-006-netzwerk-regel.md`: Klarstellung vom 21.10. als datierter Punkt unter „Entscheidung“ (ohne Wahl „nicht im MCI-Netz“, „im Netz“ nur als gekennzeichnete Simulation, im echten Betrieb bestimmt allein das Backend das Netz); „Umgesetzt“ nachgeführt (Body-Feld `networkBuildingId` statt Header, Branch INT-24, nicht in `main`); gestrafft, damit es auf ein Blatt passt, ohne Aussage zu streichen.
- Neu `docs/adr/adr-016-schluesselsafe-mit-pin.md` (Vorgeschlagen): Schlüsselsafe mit PIN vor dem jeweiligen Raum, Varianten PIN pro Raum oder pro Buchung, Alternativen, Konsequenzen. ADR-004 verweist in der Statuszeile darauf; ein Nachtrag in ADR-004 selbst hätte das Blatt gesprengt (960 von 971 px).
- `docs/adr/README.md`: Zeile ADR-016, Absatz zum 21.10., Regel 4 (datierte Klarstellungen und offene Punkte nachführen erlaubt), „Was als Nächstes ein ADR braucht“ um den Zutritt ergänzt.
- CLAUDE.md: Klarstellung beim Eintrag „Netzwerk-Regel simuliert“, Zutritt als Frage ans Team unter „Offene Fragen“.
- TASKS.md: INT-54; Notizen bei INT-29 (Frontend-Standard „nicht im MCI-Netz“, Hinweis für Josef zum echten Betrieb), INT-35 (Zutritt offen, ADR-016) und INT-37 (nächste freie Nummer ADR-017).

**Entscheidungen:**
- Netzwerk-Regel (Julian, 21.10.): Standort über das MCI-Intranet, sonst greift der längere Vorlauf. Daraus abgeleitet (KI, im Review bestätigen): Die App nimmt nie an, dass jemand vor Ort ist; ohne Wahl gilt „nicht im MCI-Netz“; im echten Betrieb leitet das Backend das Netz aus der Anfrage ab (IP-Bereiche) statt `networkBuildingId` vom Client zu glauben. ADR-006 bleibt „Angenommen im Team“; ob der Auftraggeber die Simulation akzeptiert, ist weiter nicht festgehalten. In CLAUDE.md eingetragen: ja.
- Admins dürfen stornieren (Julian, 21.10.): bestätigt CLAUDE.md („Rollenmodell“) und Josefs INT-26 (jede aktive Buchung, auch fremde eingecheckte). Kein ADR. In CLAUDE.md eingetragen: nein, steht dort schon.
- Zutritt (Julian, 21.10.): `POST /bookings` enthält bewusst keine Zutrittsinfo, weil das Team erst durchdenken muss, wie der Zutritt im echten Betrieb funktioniert. Julians Favorit: PIN für einen Schlüsselsafe vor dem jeweiligen Raum; pro Raum oder pro Buchung offen. Kein Teamentscheid, daher ADR-016 „Vorgeschlagen“. In CLAUDE.md eingetragen: als offene Frage.
- Regel 4 im ADR-Index erweitert (Annahme der KI, im Review bestätigen).

**Probleme / Erkenntnisse:**
- ADR-004 und ADR-006 waren schon fast voll (960 bzw. 957 von 971 px); ADR-006 ließ sich nur durch Straffen ergänzen, für ADR-004 brauchte es ADR-016.
- ADR-006 nannte den Header `X-Simulated-Location` (Plan aus INT-29); Josef hat das Body-Feld `networkBuildingId` gebaut. Steht jetzt unter „Umgesetzt“, die Entscheidung selbst bleibt unverändert.
- `GET /bookings/me` (INT-26) gibt den Boxcode schon aus, solange die Buchung aktiv ist; „ohne Zutrittsinfo“ betrifft nur die Antwort von `POST /bookings`.
- `frontend/src/booking/network.ts` (Branch INT-27) nimmt ohne Wahl das Gebäude des Raums an und widerspricht damit der Klarstellung; nicht hier geändert (anderer Branch), Notiz bei INT-29.
- In diesem Arbeitsverzeichnis gibt es kein `frontend/node_modules`; Prettier und Playwright aus dem Arbeitsverzeichnis von INT-27 aufgerufen, dort nichts geändert.

**KI-Einsatz:**
- Wofür: Antworten ausgewertet, Code auf den Branches gelesen, ADR-006 ergänzt und gestrafft, ADR-016 geschrieben, Index, CLAUDE.md, TASKS.md und dieser Eintrag; Seitenlänge in Chrome gemessen.
- Selbst geprüft/angepasst: noch nicht; Julian liest ADR-006, ADR-016 und den CLAUDE.md-Eintrag vor dem PR gegen, besonders die abgeleiteten Folgerungen.

**Getestet:** Prettier 3.9.9 (`--single-quote --trailing-comma all --print-width 100`) auf `docs/adr/*.md`, alle sauber; Seitenlänge aller ADRs mit dem Skript vom 16.10. in Chrome als A4 (alle 16 je ein Blatt; ADR-004 960 px, ADR-006 957 px, ADR-016 954 px von 971 px); relative Links in `docs/adr/` per Skript (keiner kaputt); genannte Pfade im Arbeitsverzeichnis bzw. per `git show` auf den Branches nachgesehen. Kein Code geändert, daher kein Lint und keine Tests. Nicht getestet: Darstellung in Gitea.

**Nächste Schritte:**
- Julian: gegenlesen, pushen, PR öffnen.
- Team: ADR-016 entscheiden (Safe vor jedem Raum, PIN pro Raum oder pro Buchung, wer PINs wechselt), danach INT-35.
- INT-27/INT-29: `booking/network.ts` auf „nicht im MCI-Netz“ als Standard umstellen; Josef: Feld `networkBuildingId` als reine Simulation kennzeichnen.

## 2026-10-25 · Maksym · Sammel-Merge aller offenen Branches (außerhalb von Stories)

**Dauer:** ca. 1 h · **Branch:** maksymgulenko/sammel-merge-2026-10-25 · **Commits/PR:** Merge-Commits plus „Sammel-Merge: Status und Protokoll“, Sammel-PR
**KI:** Claude Code (Opus 5.5)

**Ziel:** Seit 14.10. war nichts mehr auf `main` gemergt. Alles Fertige sollte zusammenkommen, damit das Team an Sprint 4 weiterarbeiten kann.

**Gemacht:**
- Alle offenen Branches gegen `main` und gegeneinander geprüft: Julians `int-28` enthält die ganze Kette (INT-17, 18, 22, 23, 27, 43, 45, 46, 56, 57, 76 sowie Josefs INT-24/26). `int-53` und `int-54` hängen daneben.
- Lokal zusammengeführt: PR #22 (Sitzungsprotokoll 13.10.), `int-28`, `int-53`, `int-54`, danach das neue `main` (Josef hatte #25/#26 inzwischen gemergt).
- Konflikte gelöst, jeweils beide Seiten behalten: TASKS.md, `frontend/package.json` (Skripte `e2e:fake` und `manual:*`), `frontend/playwright.config.ts` (`testIgnore` plus neuer Kommentar), README.md (Verweise auf ADR-Index und Manual). In CLAUDE.md die Fassung aus INT-54 zur Zutrittsfrage übernommen, weil sie auf ADR-016 verweist.
- Branch-Schutz: Maksym hat die erforderlichen Zustimmungen in Gitea auf 0 gestellt (Wunsch von Josef). In CLAUDE.md als Entscheidung eingetragen.

**Probleme / Erkenntnisse:**
- `DisplayIntegrationTest` (7 Tests) scheitert auf dem Mac: `hibernate.jdbc.time_zone: UTC` verschiebt `LocalTime` (00:00 → 23:00 in MEZ). Den Fehler gab es schon vorher, das Mergen hat ihn nicht ausgelöst. Notiz in TASKS.md unter „Außerhalb von Stories“.

**KI-Einsatz:**
- Wofür: Branch-Analyse, Merges, Konfliktlösung, Testläufe, Einträge in CLAUDE.md, TASKS.md und SESSIONS.md, PR über den Browser.
- Selbst geprüft/angepasst: Maksym hat das Vorgehen freigegeben und den Branch-Schutz selbst umgestellt.

**Getestet:** Frontend auf dem Gesamtstand: `npm ci`, Lint, `tsc`, Vitest (116 Dateien, 1.604 Tests grün), `npm run build` erfolgreich. Backend `./mvnw verify` mit Testcontainers: 115 Tests, 108 grün, 7 Fehler in `DisplayIntegrationTest` (Zeitzone, siehe oben); zweiter Lauf mit `TZ=UTC` (Stand inkl. neuem main): 115 Tests, alle grün, bestätigt die Zeitzone als Ursache. Nicht getestet: Playwright-E2E, `docker compose up` des Gesamtstands.

**Nächste Schritte:**
- Alle: `git switch main && git pull`, eigene Branches auf das neue `main` bringen.
- Zeitzonen-Bug als Story anlegen und beheben.
- Sprint 4: Check-in (INT-31), Status/Freigabe-Job (INT-30), Türsystem-Simulator, Web Push.

## 2026-10-25 · Maksym · INT-90 (Zeitzonen-Bug) und Entscheidung Serienbuchungen

**Dauer:** ca. 45 min · **Branch:** maksymgulenko/int-90-bug-offnungszeiten-localtime-werden-mit · **Commits/PR:** „Fixes INT-90: …“, „Part of INT-93: …“, ein PR
**KI:** Claude Code (Opus 5.5)

**Ziel:** Den beim Sammel-Merge gefundenen Zeitzonen-Bug beheben; Maksyms Entscheidung zu Serienbuchungen festhalten und als Stories anlegen.

**Gemacht:**
- Ursache: `hibernate.jdbc.time_zone: UTC` verschiebt `LocalTime` beim Binden um den Offset der JVM-Zeitzone. `Instant` betrifft das nicht, Hibernate 6.6 bindet es als `TIMESTAMP_UTC`. Andere Zeittypen kommen in Entities nicht vor (geprüft per grep).
- Erst `TimeZoneIntegrationTest` geschrieben (JVM auf Europe/Vienna, Rohwerte in der DB prüfen), der den Fehler reproduziert hat; dann die Einstellung aus `application.yml` entfernt (mit Kommentar).
- Serienbuchungen (Entscheidung Maksym, 25.10.): User und Admin, wöchentlich/14-tägig, max. 16 Wochen, freie Termine buchen und Konflikte in Vorschau zeigen, Auto-Storno nach 2 No-Shows in Folge. CLAUDE.md (Entscheidung, Must/Could, Parameter `booking.series-max-weeks`), Linear INT-93 (Backend) und INT-94 (Frontend), INT-44 auf den Stockwerksplan reduziert.
- TASKS.md: INT-90, INT-89, INT-91 bis INT-94 eingetragen, Sprint-Tabelle ergänzt.

**Entscheidungen:**
- Fix über das Entfernen der Einstellung statt Annotation pro Spalte: eine Stelle, betrifft alle künftigen `LocalTime`-Spalten. In CLAUDE.md eingetragen: nein (keine Architekturänderung, „UTC in der DB“ gilt weiter).
- Serienbuchungen im Must-Umfang. In CLAUDE.md eingetragen: ja. Datenmodell/API in INT-93 nur als Vorschlag.

**Probleme / Erkenntnisse:**
- Die Zeitverschiebung betraf auch den Normalbetrieb ohne Docker: Öffnungszeiten aus dem Admin-Bereich landeten 1–2 h verschoben in der DB. In Docker (JVM in UTC) nicht sichtbar.

**KI-Einsatz:**
- Wofür: Ursachenanalyse, Test, Fix, Testläufe, Linear-Stories, Doku.
- Selbst geprüft/angepasst: Maksym hat die Regeln für Serienbuchungen per Auswahl festgelegt.

**Getestet:** `./mvnw verify` (Testcontainers) dreimal: `TZ=Europe/Vienna`, `TZ=UTC`, `TZ=America/Los_Angeles`, jeweils 117 Tests grün (115 bisherige + 2 neue). Vor dem Fix: neuer Test rot. Frontend nicht betroffen, nicht erneut getestet.

**Nächste Schritte:**
- INT-93/94 Serienbuchungen vergeben (Sprint 5), Datenmodell im Team bestätigen.
- Sprint 4: INT-31 Check-in-Endpoint, INT-30 Freigabe-Job (Josef; Auto-Storno für Serien später dort einbauen).

## 2026-10-25 · Maksym · INT-31 (Check-in-Endpoint)

**Dauer:** ca. 1 h · **Branch:** maksymgulenko/int-31-backend-check-in-endpoint-mit-zeitfenster-und-check-in-quelle · **Commits/PR:** „Fixes INT-31: …“, ein PR
**KI:** Claude Code (Opus 5.5)

**Ziel:** Check-in über die App (`POST /bookings/{id}/checkin`) und einen Service, den später der Türsystem-Simulator nutzt.

**Gemacht:**
- Backend: `CheckInService` (App mit Personenprüfung, Türsystem ohne), Endpoint im `BookingController`, Event `CheckedIn`, 410 über `CheckinExpiredException`, neuer 409-Code `CHECKIN_NOT_OPEN`, `BookingResponse.checkedInAt`.
- Frontend (nur Grundlage, laut Notizen bei INT-31): Client `checkInBooking`/`isCheckinExpired`, Check-in in beiden Ersatz-Backends; Oberfläche bleibt INT-32.
- CLAUDE.md: Entscheidung „Check-in erst ab Buchungsbeginn“. TASKS.md: INT-31, Notiz bei INT-32, INT-90 auf ✅. Linear: Akzeptanzkriterium zum Fenster angepasst.

**Entscheidungen:**
- Fenster [Beginn, Frist) statt [Beginn − 10 Min, Frist] wie in Linear (Maksym): Die Tür soll nicht während der vorherigen Buchung öffnen, und Auschecken vor dem Beginn bleibt ausgeschlossen. In CLAUDE.md eingetragen: ja.
- Zu spät → 410 auch dann, wenn der Freigabe-Job die Buchung noch nicht auf RELEASED gesetzt hat (gleiche Regel wie `Booking.isActiveAt`). Annahme der KI, im Review bestätigen.
- Admins dürfen fremde Buchungen nicht einchecken (wie beim Auschecken). Annahme der KI, im Review bestätigen.

**Probleme / Erkenntnisse:**
- Im Hauptordner fehlten `frontend/node_modules`; mit `npm ci` installiert.

**KI-Einsatz:**
- Wofür: Implementierung, Tests, Ersatz-Backends, Doku.
- Selbst geprüft/angepasst: Maksym hat das Fenster entschieden.

**Getestet:** `CheckInIntegrationTest` (9 Tests) und eine Gegenprobe (Frist absichtlich inklusiv → 1 Test rot, danach zurückgesetzt). `./mvnw verify`: 126 Tests grün. Frontend: Lint, `tsc`, Prettier, Vitest 1.606 Tests grün (neu: Check-in im Client-Test). Nicht getestet: Docker-Stack per Swagger-UI, Playwright-E2E.

**Nächste Schritte:**
- INT-32: „Einchecken“ in „Meine Buchungen“ freischalten, Countdown.
- INT-36: Türsystem-Simulator ruft `CheckInService.checkIn(id, DOOR_SYSTEM)`.
- INT-30 (Josef): Freigabe-Job; `CheckedIn` für Status-Events nutzen.

## 2026-10-25 · Maksym · INT-32 (Check-in-Button, Countdown, Freigabe-Hinweis)

**Dauer:** ca. 1,5 h · **Branch:** maksymgulenko/int-32-frontend-check-in-button-countdown-auschecken-und-freigabe · **Commits/PR:** „Fixes INT-32: …“, ein PR
**KI:** Claude Code (Opus 5.5), Skills `apple-design` und `frontend-design`

**Ziel:** Den Check-in unvergesslich machen: großer Button mit Countdown in „Meine Buchungen“ und auf der Startseite, Hinweis nach der Freigabe.

**Gemacht:**
- `booking/CheckIn.tsx` (Countdown, Check-in-Bereich, Freigabe-Hinweis), `booking/CheckinBanner.tsx` (Startseite), Hooks `useCheckIn`, `useMyBookings` (aus `MyBookingsPage` herausgelöst), `useReleasedNotices`, `lib/useSecondClock.ts`; Hilfsfunktionen in `bookingState.ts`.
- `CurrentBookingCard` nutzt den neuen Check-in statt der gesperrten Schaltfläche.
- Tests: Vitest (Seite und Banner), E2E-Ablauf „Einchecken → Auschecken“ statt der beiden `fixme`.
- TASKS.md: INT-31 ✅, INT-32 🔵. README: Ersatz kann einchecken.

**Entscheidungen:**
- Check-in ohne Rückfrage (nimmt niemandem etwas weg, Auschecken macht es rückgängig). Annahme der KI, im Review bestätigen.
- Screenreader hören den Countdown nur minütlich, nicht jede Sekunde. Annahme der KI.
- Dringlich ab der angezeigten Sekunde 1:59 (sonst stand „2:00“ schon rot).

**Probleme / Erkenntnisse:**
- `react-hooks/set-state-in-effect`: Freigabe-Hinweise werden beim Rendern nachgeführt statt im Effect.
- Sonner-Toasts rufen beim Drücken `setPointerCapture`, das jsdom nicht kennt: im Test `fireEvent.click` für Toast-Aktionen.
- Nach dem Check-in auf der Startseite verschwand der Banner samt fokussierter Schaltfläche (Fokus auf `body`, im Browser gefunden). Jetzt Fokus auf die Überschrift „Räume“.

**KI-Einsatz:**
- Wofür: Umsetzung, Tests, Prüfung im Browser (Testnutzerin Lena im Ersatz-Backend, Buchungen per `/__fake/bookings`).
- Selbst geprüft/angepasst: noch nicht; Maksym prüft im Review.

**Getestet:** Lint, `tsc` (App und E2E), Prettier, Vitest 1.616 Tests grün. E2E gegen Ersatz-Backend: `room-booking`, `my-bookings`, `a11y` 26 grün; Gesamtlauf 47 von 52 grün, die 5 roten sind auf `main` ohne diese Änderung ebenso rot (Notiz in TASKS.md, „Außerhalb von Stories“). Im Browser bei 1280 px und 375 px geprüft. Nicht getestet: Docker Compose, VoiceOver.

**Nächste Schritte:**
- INT-36 Türsystem-Simulator (Check-in mit `DOOR_SYSTEM`), INT-30 Freigabe-Job (Josef).
## 2026-10-26 · Josef · INT-89 (Schnittstelle des KNX-Pi dokumentiert)

**Dauer:** ca. 15 min · **Branch:** wj5336/int-89-backend-KNX-adapter-TASKS-md · **Commits/PR:** noch nicht committet
**KI:** Claude Code (Opus 5.5)

**Ziel:** Für den KNX-Adapter festhalten, wie Laptop und Pi in der Präsentation verbunden sind und welche HTTP-Requests nötig sind, um auf 1/1/1 zu schreiben und die Rückmeldung von 1/1/2 zu empfangen. Noch nichts implementieren.

**Gemacht:**
- Pi-Projekt `KnxWebTestSimple` gelesen (`app.py`, `config.py`, `backend/knx.py`, `backend/state.py`, `frontend/app.js`).
- TASKS.md, INT-89: Netz (Laptop `10.0.0.11`, Pi `10.0.0.12`, direkt per LAN-Kabel), Basis-URL `http://10.0.0.12:8080`, `POST /api/send`, `GET /api/state`, `GET /events` (SSE), `GET /api/config` mit Bodies und Statuscodes, Ablauf in der Demo.

**Entscheidungen:**
- Josef: Das Backend spricht den Pi an (KNX-Adapter hinter `RoomDeviceController`, INT-37), nicht das Frontend. Verworfen: Proxy im Frontend, CORS am Pi. In TASKS.md unter INT-89 eingetragen; in CLAUDE.md eingetragen: ja („Getroffene Entscheidungen“).
- Pi-Projekt: Für diese Lösung keine Änderungen nötig. Die Kopie `KnxWebMeetingRoomBooking` ist identisch mit `KnxWebTestSimple` (`diff -r`) und bleibt unverändert.

**Probleme / Erkenntnisse:**
- Der Pi-Server sendet keine CORS-Header und kennt kein `OPTIONS`; ein direkter Aufruf aus dem Browser-Frontend von MeetingRoomBooking wird deshalb blockiert.

**KI-Einsatz:**
- Wofür: Code des Pi-Projekts lesen, Schnittstelle in TASKS.md beschreiben.
- Selbst geprüft/angepasst: IP-Adressen und Gruppenadressen von Josef vorgegeben.

**Getestet:** Nichts ausgeführt. Requests aus dem Code abgeleitet, nicht gegen den Pi geprüft. Subnetzmaske /24 ist eine Annahme.

**Nächste Schritte:**
- Oleksandr (INT-89, nach INT-37): KNX-Adapter im Backend, Basis-URL des Pi als Konfiguration.
- Josef: Requests am Pi mit `curl` gegen `10.0.0.12` prüfen, sobald der Aufbau steht.

---

## 2026-10-26 · Oleksandr · INT-37 (RoomDeviceController, Simulation, Lüftungsübersteuerung, ADR)

**Dauer:** ca. 2 h · **Branch:** oleksandrdemianov/int-37-backend-roomdevicecontroller-interface-simulations-adapter · **Commits/PR:** siehe Branch
**KI:** Claude Code

**Ziel:** Geräte (Tür, Licht, Lüftung) der DIGITAL-Räume nach der Buchungslage steuern, als Grundlage für den KNX-Adapter (INT-89).

**Gemacht:**
- Port `RoomDeviceController` mit `readState`, `SimulatedDeviceAdapter`, zusammengesetzter `RoutingDeviceController` mit `DeviceRoute`.
- Migration V3 `room_device_state` (Soll, bestätigt, gemeldet, Nachlauf); Listener nach dem Commit auf eigenem Thread; Abgleich-Job mit ShedLock.
- Endpunkte für Gerätezustand, Lüftungsübersteuerung und Admin-Ereignislog; ADR-017; CLAUDE.md (Parameter, Datenmodell, Entscheidung).
- `DevicesIntegrationTest` (9 Tests); `CheckInIntegrationTest` räumt das Geräte-Log auf.

**Entscheidungen:**
- Tabelle `room_device_state` und Parameter `devices.ventilation-follow-up-minutes` (10) statt `devices.simulation.enabled`; `devices.knx.*` kommt mit INT-89 (Oleksandr, 26.10.). In CLAUDE.md eingetragen: ja. Team wird von Oleksandr informiert.
- Befehle nach dem Commit und asynchron, nur senden was nicht bestätigt ist, wiederholen nur nach Fehler/Timeout; abweichende Rückmeldung anzeigen und loggen, nicht erzwingen (Review des Entwurfs, von Oleksandr bestätigt). ADR-017, Status Vorgeschlagen.
- Aufteilung: KNX-Klasse erst in INT-89.

**Probleme / Erkenntnisse:**
- Check-ins in DIGITAL-Räumen schreiben jetzt `device_event`; Tests, die danach Räume löschen, müssen das Log zuerst löschen (FK RESTRICT).
- Ein Ereignis für das reguläre Ende einer Buchung gibt es nicht; der Abgleich-Job erkennt es bis zu 30 s später.
- Docker Desktop lief zu Beginn nicht, ohne Docker scheitern alle Testcontainers-Tests.
- Kein CRLF-Rauschen in `git status` gefunden (Index LF, Arbeitskopie CRLF über `core.autocrlf=true`); nur geänderte Dateien gezielt committet.

**KI-Einsatz:**
- Wofür: Entwurf, Implementierung, Tests, ADR und Doku.
- Selbst geprüft/angepasst: Entwurfsentscheidungen (Tabelle, Parameter, Umgang mit Rückmeldung, Aufteilung INT-37/INT-89) von Oleksandr festgelegt; Code vor dem Merge gegenlesen.

**Getestet:** `./mvnw verify` grün (135 Tests, davon 9 neu in `DevicesIntegrationTest`). Nicht getestet: laufender Docker-Stack, Swagger-UI, echter Thread-Betrieb (Tests laufen synchron).

**Nächste Schritte:**
- INT-89: KNX-Adapter als `DeviceRoute` für das Licht des Demoraums, Parameter `devices.knx.*`.
- INT-38 (Frontend-Gerätepanel) kann auf `GET /api/v1/rooms/{id}/devices` aufbauen.

---

## 2026-10-26 · Josef · INT-30 (Statusberechnung, Status-Events, Freigabe-Job)

**Dauer:** ca. 1,5 h · **Branch:** wj5336/int-30-backend-statusberechnung-status-events-und-freigabe-Job-(shedlock) · **Commits/PR:** noch nicht committet
**KI:** Claude Code (Opus 5.5)

**Ziel:** Raumstatus als Service, `room_state_event` bei jedem Statuswechsel, Freigabe-Job mit ShedLock (RESERVED → RELEASED, CHECKED_IN → COMPLETED), idempotent, Tests mit fester Uhr. Dazu die Notizen bei INT-30 in TASKS.md.

**Gemacht:**
- `roomstate`: `RoomStateSql` (Statusregel als SQL, auch von der Raumsuche genutzt), `RoomStateService` (`currentState`, `record`, `syncAll`), `RoomStateCause`, `RoomStateListener` (nach dem Commit auf `CheckedIn`, `BookingCompleted`, `BookingReleased`, `BookingCancelled`), Abfragen in `RoomStateEventRepository`.
- `booking`: `BookingReleaseService` (Freigabe, Abschluss, Abgleich; Freigabe beim Buchen), `BookingReleaseJob` (`@Scheduled` + `@SchedulerLock`, Profil `!test`), Ereignis `BookingReleased`, Feld `checkedOut` in `BookingCompleted`, drei Abfragen in `BookingRepository`; `BookingService.create` gibt abgelaufene Reservierungen im Zeitraum frei.
- „Belegt bis …“: `RoomResponse.currentBooking` (`facility/CurrentBooking`), Frontend `listStatus` nutzt es ohne Timeline; Ersatz-Backends (`server.cjs`, `fakeApi.ts`, `e2e/manual/support.ts`) nachgezogen.
- Tests: `RoomStateIntegrationTest` (neu, 9), `BookingIntegrationTest` +2, `RoomSearchIntegrationTest` +1, `roomStatus.test.ts` +2; Aufräumen von `room_state_event` in drei Testklassen.
- Doku: TASKS.md (INT-30 und Notizen bei INT-24, INT-33, INT-37, INT-39, INT-45, INT-93), CLAUDE.md (Entscheidung, Datenmodell), README (Ersatz-Backend).

**Entscheidungen:**
- Josef: Abgelaufene Reservierungen gibt auch `POST /bookings` sofort frei (statt bis zu 30 s 409). In CLAUDE.md eingetragen: ja.
- Josef: „Belegt bis …“ (Notiz Maksym 14.10.) in dieser Story mit erledigen, als neues Feld `currentBooking` in `RoomResponse`. In CLAUDE.md eingetragen: ja.
- Josef: Status-Events aus Buchungsereignissen mit fachlichem Zeitpunkt plus Abgleich im Job (statt Schnappschuss alle 30 s). In CLAUDE.md eingetragen: ja.
- KI, mit Josef besprochen: Grenze `<=` statt `<` aus Linear, weil die Frist seit INT-31 exklusiv ist; sonst gäbe es eine Sekunde, in der Check-in 410 sagt, der Job aber noch nicht freigibt. Linear-Kriterium entsprechend anpassen (nicht gemacht).

**Probleme / Erkenntnisse:**
- Mit IDENTITY-Schlüsseln schreibt Hibernate ein `INSERT` sofort, die Statusänderung einer Buchung aber erst beim Flush. Deshalb `bookings.flush()` nach der Freigabe beim Buchen, sonst scheitert die neue Buchung am Constraint.
- Neue Status-Events verweisen per FK RESTRICT auf den Raum; Tests mit `rooms.deleteAll()` müssen sie vorher löschen.
- Im Hauptordner fehlten `frontend/node_modules`; mit `npm ci` installiert. Prettier meldet auf diesem Rechner alle Dateien wegen CRLF (`core.autocrlf=true`); mit `--end-of-line auto` geprüft.

**KI-Einsatz:**
- Wofür: Lesen von Code und Notizen, Entwurf, Implementierung Backend und Frontend, Tests, Gegenproben, Doku.
- Selbst geprüft/angepasst: Die drei Entscheidungen oben hat Josef getroffen; Code vor dem Commit gegenlesen.

**Getestet:** `./mvnw verify` zweimal grün (147 Tests). Gegenproben: ohne Freigabe beim Buchen 1 Test rot, ohne Vergleich mit dem letzten Event 2 Tests rot, danach zurückgesetzt. Frontend: `npx tsc -b`, `npm run lint`, `npm test` (1.610 grün), Prettier auf den geänderten Dateien. Ersatz-Backend per HTTP-Skript gegen `createFakeApi` (eingecheckt → `currentBooking`, Freigabe beim Buchen, 409 bei offener Frist). Danach von Josef manuell im Docker-Stack per Swagger-UI und Frontend geprüft, laut Josef erfolgreich (Anleitung aus der Sitzung): Status reserviert/belegt mit `currentBooking`, „bis …“ in der Raumliste, Check-in, No-Show-Freigabe durch den Job, Auschecken, `room_state_event` per `psql`. Der optionale Test „Freigabe beim Buchen“ ist nicht ausdrücklich bestätigt. Nicht getestet: mehrere Instanzen (ShedLock), Playwright-E2E (Browser nicht installiert).

**Nächste Schritte:**
- Josef: committen (`Fixes INT-30: …`), PR anlegen, mergen; Linear-Kriterium zur Grenze (`<=`) anpassen.
- INT-33: Benachrichtigung bei `BookingReleased`. INT-93: Auto-Storno in `BookingReleaseService.run`. INT-39: Statistik auf `room_state_event`.
## 2026-10-26 · Oleksandr · INT-89 (KNX-Adapter, HTTP an Raspberry Pi) und Nachbesserungen INT-37

**Dauer:** ca. 2 h · **Branch:** oleksandrdemianov/int-89-backend-knx-adapter-http-an-raspberry-pi · **Commits/PR:** siehe Branch
**KI:** Claude Code

**Ziel:** Licht des KNX-Demoraums über den Raspberry Pi schalten; vorher zwei Punkte aus dem Review von INT-37 beheben.

**Gemacht:**
- Review INT-37: Abgleich höchstens einmal in der Warteschlange des Geräte-Threads; abweichende Rückmeldung bleibt im Abgleich und wird neu gelesen.
- `KnxLightAdapter` (nur LIGHT im Demoraum), `KnxStartupCheck`, Parameter `devices.knx.*` in `application.yml`, `.env.example`, `docker-compose.yml`, CLAUDE.md, Smoke-Test.
- README-Abschnitt zur KNX-Demo (Demoraum I-0.12 Besprechung), ADR-017 Nachtrag, TASKS.md (INT-37 fertig, INT-89).
- Tests mit nachgebautem Pi (JDK-HTTP-Server): `KnxLightAdapterTest`, `KnxStartupCheckTest`, `DeviceServiceTest`, `KnxDevicesIntegrationTest`.

**Entscheidungen:**
- HTTP-Client `java.net.http.HttpClient` (HTTP/1.1) statt `HttpURLConnection`, damit kein POST still wiederholt wird. In CLAUDE.md eingetragen: nein (TASKS.md, ADR-017).
- Kurz nach einem Befehl liest der Adapter eine abweichende Rückmeldung bis zu zweimal nach (500 ms), statt eine feste Pause zu machen.
- Demoraum `I-0.12 Besprechung` (DIGITAL, MCI I) aus den vorhandenen Demo-Daten, Seed unverändert.

**Probleme / Erkenntnisse:**
- Ein Test scheiterte nur im Verbund: Der Test-Pi beantwortete einen abgebrochenen Request noch im nächsten Test. `FakePi.reset()` verwirft solche späten Antworten jetzt.
- `ApplicationReadyEvent` für die Startprüfung, weil sie nach den Demo-Daten laufen muss.

**KI-Einsatz:**
- Wofür: Implementierung, Tests, Fehlersuche, Doku.
- Selbst geprüft/angepasst: Vorgaben (Review-Punkte, Parameter, Verhalten bei Fehlern) von Oleksandr; Code vor dem Merge gegenlesen.

**Getestet:** `./mvnw verify` grün (157 Tests, davon 22 neu; auch mit `-Duser.timezone=UTC`), darunter eine Antwort mit HTTP/1.0 ohne Content-Length wie beim Pi. **Nicht getestet:** echter Pi mit knxd, Aktor und Lampe, Netz 10.0.0.11/10.0.0.12, Docker-Container zum Pi (INT-92 mit Josef).

**Nächste Schritte:**
- INT-92 mit Josef: Aufbau, Test am echten Pi, Freigabe 230 V (Andrea).
- INT-38: Gerätepanel im Frontend.

---

## 2026-10-27 · Josef · INT-33 (Web Push, Subscriptions, Erinnerungs-Job, In-App-Benachrichtigungen)

**Dauer:** ca. 3 h · **Branch:** wj5336/int-33-backend-web-push-(vapid)-subscriptions-erinnerungs-scheduler-in-app-benachrichtigungen · **Commits/PR:** noch nicht committet
**KI:** Claude Code (Opus 5.5)

**Ziel:** Web Push mit VAPID, Subscriptions pro Gerät, Erinnerungen vor Beginn und vor Ablauf des Check-ins, Hinweise bei Freigabe und Ende, jede Nachricht nur einmal, In-App-Liste, Tests mit gemocktem Push-Client.

**Gemacht:**
- `pom.xml`: `nl.martijndwars:web-push` 5.1.1 mit BouncyCastle 1.81, jose4j 0.9.6, commons-codec; CLI und HTTP-Clients der Bibliothek ausgeschlossen.
- Paket `notification`: `WebPushClient` (Verschlüsselung/VAPID der Bibliothek, Senden mit `java.net.http` und Zeitlimits), `NotificationService.send`, `PushTaskRunner`/`PushDispatcher` (Push nach dem Commit auf eigenem Thread), `BookingNotifier` (Marker per `UPDATE … WHERE marker IS NULL … RETURNING`), `BookingNotificationListener` (Freigabe, Ende, Admin-Storno), `ReminderService`/`ReminderJob` (ShedLock), `NotificationTexts`, Controller für `/api/v1/push/*` und `/api/v1/notifications`.
- Migration V4: Marker-Spalten an `booking`, Tabelle `notification`.
- Tests: `WebPushClientTest` (5), `NotificationIntegrationTest` (18); `TestcontainersConfiguration` lässt Push im Testthread laufen.
- Doku: CLAUDE.md (Datenmodell, Entscheidung), TASKS.md (INT-33, Notizen bei INT-24, INT-34, INT-48, INT-93), README („Web Push“), `.env.example`, `application.yml`.

**Entscheidungen:**
- Josef: In-App-Liste mit Gelesen-Status (`read_at`, `unreadCount`, `POST /notifications/read`). In CLAUDE.md eingetragen: ja.
- Josef: Storniert ein Admin eine fremde Buchung, wird die Person benachrichtigt. In CLAUDE.md eingetragen: ja.
- Josef: „Buchung beendet“ beim vorzeitigen Auschecken nur bei KEYBOX. In CLAUDE.md eingetragen: ja.
- KI, im Review bestätigen: eigener HTTP-Client statt `PushService.send` (wartet ohne Zeitlimit); zusätzlicher Endpunkt `GET /api/v1/push/public-key`; Einträge 30 Tage aufbewahren, Liste höchstens 50; Erinnerungen im Takt des Freigabe-Jobs; weitere Annahmen in TASKS.md.

**Probleme / Erkenntnisse:**
- Die Bibliothek deklariert BouncyCastle nicht als Abhängigkeit; ohne `bcprov` startet nichts.
- `aud` im VAPID-Token enthält keinen Port; für echte Push-Dienste egal, im Test gegen localhost angepasst.
- Der Race-Test `BookingIntegrationTest.parallelBookingsOfSameRoomLeaveExactlyOneWinner` ist instabil, auch auf `main` (einzeln 2 von 4 rot): PostgreSQL meldet bei gleichzeitigen Buchungen desselben Raums `deadlock detected` (40P01) am Exclusion Constraint statt `23P01`. Nicht in INT-33 geändert, Notiz bei INT-24.
- Python ist auf diesem Rechner nicht installiert (für Skripte `sed`/Node nutzen).

**KI-Einsatz:**
- Wofür: Lesen von Code und Notizen, Entwurf, Implementierung, Tests mit Gegenproben, Fehlersuche am Race-Test (Vergleich mit `main` in einem temporären Worktree), Doku.
- Selbst geprüft/angepasst: die drei Entscheidungen oben hat Josef getroffen; Code vor dem Commit gegenlesen.

**Getestet:** `WebPushClientTest` entschlüsselt die Nachricht selbst nach RFC 8291 und prüft die VAPID-Signatur. Gegenproben (Marker-Prüfung, KEYBOX-Bedingung, Löschen bei 404/410 entfernt) machen je mindestens einen Test rot, danach zurückgesetzt. `./mvnw verify` zweimal: 192 Tests, im ersten Lauf 1 rot (instabiler Race-Test, siehe oben), im zweiten alle grün. Nicht getestet: echter Push an Browser und Push-Dienste (Frontend INT-34 fehlt), Docker-Stack und Swagger-UI, Jobs mit echter Zeitsteuerung und mehreren Instanzen, Push-Thread im Betrieb.

**Nächste Schritte:**
- Josef: Code gegenlesen, committen (`Fixes INT-33: …`), PR, Merge.
- INT-34: Frontend (Push-Abfrage, Service Worker, Glocke); Ersatz-Backends nachziehen.
- Team: Deadlock beim gleichzeitigen Buchen (INT-24) lösen.

---

## 2026-10-27 · Josef · INT-95 (Bug: Deadlock bei parallelen Buchungen)

**Dauer:** ca. 45 min · **Branch:** wj5336/booking-dead-lock-fix · **Commits/PR:** Commit „Fixes INT-95“, PR folgt
**KI:** Claude Code (Opus 5.5)

**Ziel:** Gleichzeitige Buchungen desselben Raums sollen immer genau eine Buchung und sonst 409 `ROOM_TAKEN` ergeben, nie einen Deadlock (gefunden bei INT-33).

**Gemacht:**
- `booking/RoomBookingLock` (Advisory Lock pro Raum, Namensraum 24) und Aufruf in `BookingService.create` nach der Personensperre.
- `BookingIntegrationTest.parallelBookingsOfSameRoomLeaveExactlyOneWinner` als `@RepeatedTest(5)`.
- Doku: CLAUDE.md (Persistenz-Leitplanken), TASKS.md (neuer Bug-Abschnitt, Notizen bei INT-24 und INT-93).

**Entscheidungen:**
- Josef: Advisory Lock pro Raum statt Zeilensperre auf `room` oder 40P01 als 409 werten. In CLAUDE.md eingetragen: ja.
- Josef: eigene Bug-Story in Linear (INT-95).

**Probleme / Erkenntnisse:**
- Der Fehler trat nur in etwa jedem zweiten Lauf auf; als ganze Testklasse lief er auf `main` zufällig 4-mal grün. Deshalb jetzt mehrfache Wiederholung im Test.

**KI-Einsatz:**
- Wofür: Umsetzung, Gegenprobe, Doku; die Ursache stammt aus der Sitzung zu INT-33.
- Selbst geprüft/angepasst: Lösungsweg und Story von Josef gewählt; Code vor dem Commit gegenlesen.

**Getestet:** Race-Test einzeln 10 von 10 grün; Gegenprobe ohne Sperre 3 von 5 rot, danach zurückgesetzt. `./mvnw verify` grün (196 Tests). Nicht getestet: Docker-Stack mit echten parallelen HTTP-Anfragen.

**Nächste Schritte:**
- Josef: pushen, PR, Merge.
- INT-93: Serientermine ebenfalls über `RoomBookingLock` anlegen.

---

## 2026-10-28 · Josef · INT-35 (Tür-PIN, Verschlüsselung, Zugangsinfo, DoorSystemGateway)

**Dauer:** ca. 2 h · **Branch:** wj5336/backend-pin-generierung-verschlüsselte-speicherung-zugangsinfo-je-zugangsart-doorsystemgateway · **Commits/PR:** noch nicht committet
**KI:** Claude Code (Opus 5.5)

**Ziel:** Akzeptanzkriterien von INT-35: Tür-PIN pro Buchung (DIGITAL), Boxcode (KEYBOX), beides verschlüsselt, nur für die buchende Person über `GET /bookings/{id}`, PIN ungültig nach Ende, `DoorSystemGateway` mit Simulation, Ereignislog, Tests.

**Gemacht:**
- Entscheidung festgehalten (CLAUDE.md, ADR-016 angenommen, ADR-Index), danach Umsetzung.
- `config`: `AesGcmSecretCipher`, `EncryptionConfig` (Schlüssel aus `APP_ENCRYPTION_KEY`, Entwicklungsschlüssel nur mit `dev`/`demo`/`test`), `LegacySecretEncryption` (Klartext von vorher beim Start verschlüsseln); `PlaceholderSecretCipher` gelöscht.
- `V5__door_pin.sql` (`door_pin_valid` + Constraint + Teilindex); `Booking.setStatus` setzt das Flag zurück; `booking/DoorPins`; `BookingService.create` vergibt den PIN bei DIGITAL; `GET /api/v1/bookings/{id}` nur für die buchende Person.
- `devices`: `DoorSystemGateway`, `DoorPinBooking`, `SimulatedDoorSystem` (loggt, `DoorPinProvisioned`, `enterPin` für den Simulator von INT-36), `DoorPinService`, `DoorPinListener`, `DoorEventLog`, `DoorEntryResult`; Abfragen in `DeviceBookingQueries`.
- Demo-Daten: Beispiel-Boxcodes, Tür-PINs; Ersatz-Backend im Frontend nachgezogen; `BookingDone`-Text; README, `.env.example`, Admin-Manual.

**Entscheidungen:**
- Josef: Boxcode pro Raum, vom Admin gepflegt und bei Umstellung der Box neu eingetragen; genau 4 Ziffern; Beispielcodes im Seed. In CLAUDE.md eingetragen: ja (ADR-016 angenommen).
- Vorschlag der KI, im Eintrag in CLAUDE.md festgehalten, bitte im Review bestätigen: Tür-PIN 6 Ziffern; ohne Schlüssel fester Entwicklungsschlüssel nur in `dev`/`demo`/`test`; `DoorSystemGateway` bekommt ein Wertobjekt `DoorPinBooking` statt der JPA-Entity (Aufruf nach dem Commit auf dem Geräte-Thread); `GET /bookings/{id}` auch für Admins 403.

**Probleme / Erkenntnisse:**
- Zwei Tests (`BookingManagementIntegrationTest`, `DisplayIntegrationTest`) setzten den Boxcode im Klartext in die Entity; jetzt über `SecretCipher.encrypt`.
- Lokal fehlte `frontend/node_modules`, daher liefen die Frontend-Tests nicht.

**KI-Einsatz:**
- Wofür: Code und Notizen lesen, Entwurf, Implementierung, Tests mit Gegenprobe, Doku.
- Selbst geprüft/angepasst: Entscheidung zum Boxcode von Josef; Code vor dem Commit gegenlesen.

**Getestet:** `AesGcmSecretCipherTest` (8), `DoorPinsTest` (3), `DoorPinIntegrationTest` (10), `DemoDataSeederTest` (3) grün; Gegenprobe ohne Zurücksetzen des Flags: 4 Tests rot, danach zurückgesetzt. `./mvnw verify` grün (218 Tests). Nicht getestet: Frontend-Tests und Playwright (`npm ci` nicht ausgeführt), Docker-Stack, Swagger-UI, Umstellung einer echten Datenbank von vor INT-35.

**Nächste Schritte:**
- Josef: Code gegenlesen, `npm ci && npm test` im Frontend, committen (`Fixes INT-35: …`), PR, Merge.
- INT-36: REST-Endpunkt und Admin-Seite für `SimulatedDoorSystem.enterPin`, Pop-up auf `DoorPinProvisioned`.
- ADR zum Türsystem hinter `DoorSystemGateway`.

---

## 2026-10-28 · Josef · INT-35 (Review und Commit)

**Dauer:** ca. 30 min · **Branch:** wj5336/backend-pin-generierung-verschlüsselte-speicherung-zugangsinfo-je-zugangsart-doorsystemgateway · **Commits/PR:** `Fixes INT-35`, PR folgt
**KI:** Claude Code (Opus 5.5)

**Ziel:** Prüfen, ob INT-35 korrekt umgesetzt ist, und committen.

**Gemacht:**
- Backend- und Frontend-Änderungen gegen TASKS.md und CLAUDE.md gegengelesen (Verschlüsselung, Tür-PIN, Zutrittsinfo, `DoorSystemGateway`, Simulator, Ersatz-Backend).
- Randfälle als Notiz in TASKS.md (INT-35) festgehalten.

**Entscheidungen:**
- Josef: Die Randfälle (Wechsel der Zugangsart, Startfenster der Klartext-Umstellung, Vitest-Ersatz-Backend) bleiben für den MVP offen. In CLAUDE.md eingetragen: nein (keine Architekturentscheidung).

**KI-Einsatz:**
- Wofür: Code-Review, Tests ausführen, Notizen.
- Selbst geprüft/angepasst: Bewertung „reicht für den MVP“ von Josef.

**Getestet:** `./mvnw verify` grün (218 Tests); Frontend `npm ci`, Vitest (1620 Tests), `tsc`, `eslint` grün. Nicht getestet: Playwright, Docker-Stack, Swagger-UI.

**Nächste Schritte:**
- Josef: pushen, PR, Merge.
- INT-36: REST-Endpunkt und Admin-Seite für den Simulator, Pop-up auf `DoorPinProvisioned`.

---

## 2026-10-29 · Josef · INT-39 (Statistik-API mit CSV-Export)

**Dauer:** ca. 2 h · **Branch:** wj5336/int-39-backend-statistik-api-auslastung-stoßzeiten-ghost-rate-top-flop-mit-csv-export · **Commits/PR:** Commit „Fixes INT-39“, PR folgt
**KI:** Claude Code (Opus 5.5)

**Ziel:** Akzeptanzkriterien von INT-39: `GET /api/v1/admin/stats` (nur ADMIN) mit Auslastung, Buchungen und Stunden pro Zeiteinheit, Stoßzeiten, Ghost-Rate, Top/Flop, Ø Dauer; native SQL, nur aggregiert; CSV-Export; unter 500 ms bei 10.000 Buchungen.

**Gemacht:**
- Package `analytics`: `StatsController`, `StatsService`, `StatsRepository` (drei native Abfragen), `StatsResponse`, `StatsCsv`, `Granularity`.
- Tests: `StatsIntegrationTest` (10 Tests inkl. Lasttest mit Testdaten-Generator), `StatsCsvTest` (3).
- Lasttest zuerst rot (ca. 770 ms); Ursache per `EXPLAIN ANALYZE`: Join der Zeitspannen mit den Öffnungsfenstern nur über den Raum. Mit materialisierter Aufteilung nach Tag ca. 280 ms.
- Doku: CLAUDE.md (Entscheidung), TASKS.md (INT-39, Hinweis bei INT-40).

**Entscheidungen:**
- Josef (auf Rückfrage der KI): Auslastung aus belegter Zeit (OCCUPIED-Events); Stornos zählen nirgends, Ghost-Rate = No-Shows / entschiedene Buchungen; Heatmap aus belegter Zeit; CSV für deutsches Excel (`;`, Dezimalkomma, BOM). In CLAUDE.md eingetragen: ja.
- Vorschlag der KI, im Eintrag in CLAUDE.md festgehalten, bitte im Review bestätigen: `from`/`to` als Kalendertage (`to` inklusive, Standard 30 Tage, höchstens 366), Zeitraum endet jetzt, heutige Öffnungszeiten für die Vergangenheit, Räume ohne Öffnungszeit ohne Prozentwert und nicht in Top/Flop, deaktivierte Räume mit Buchungen zählen mit, unbekanntes Gebäude 404.

**Probleme / Erkenntnisse:**
- Docker Desktop lief nicht; Testcontainers brauchte es, von der KI gestartet.
- PostgreSQL schätzt `generate_series` mit 1000 Zeilen und wählte dadurch einen schlechten Join; `AS MATERIALIZED` behebt das.

**KI-Einsatz:**
- Wofür: Code lesen, Rückfragen, Entwurf, Implementierung, Tests, Abfrageplan-Analyse, Doku.
- Selbst geprüft/angepasst: Fachregeln von Josef gewählt; Code vor dem Commit gegenlesen.

**Getestet:** `StatsIntegrationTest` (10) und `StatsCsvTest` (3) grün, Lasttest Median ca. 280 ms. `./mvnw verify` grün (231 Tests, Lasttest dort 264–277 ms). Nicht getestet: Swagger-UI, Docker-Stack, CSV in echtem Excel geöffnet, Frontend (keine Änderung).

**Nächste Schritte:**
- Josef: Code gegenlesen, committen (`Fixes INT-39: …`), PR, Merge.
- INT-40: Dashboard gegen die API (Hinweise in TASKS.md).

---

## 2026-10-29 · Josef · INT-96 (Bug: PINs beim Ändern der Zugangsart)

**Dauer:** ca. 1,5 h · **Branch:** wj5336/int-96-bug-probleme-mit-pins-beim-ändern-der-zugangsart · **Commits/PR:** Commit „Fixes INT-96“, PR folgt
**KI:** Claude Code (Opus 5.5)

**Ziel:** Die beim Review von INT-35 offen gelassenen Probleme beim Wechsel der Zugangsart beheben: PINs von DIGITAL bleiben gültig und am Türsystem, bestehende Buchungen bekommen beim Wechsel zu DIGITAL keinen PIN.

**Gemacht:**
- Ursache im Code nachvollzogen (kein Ereignis beim Raum-Update; `DeviceBookingQueries.doorPin` liest nur DIGITAL-Räume; Wettlauf mit gleichzeitiger Buchung).
- `facility/RoomAccessTypeChanged` aus `RoomService.update`; `booking/AccessTypeChangeHandler` zieht PINs in derselben Transaktion nach (Sperre pro Raum, Buchungszeilen `FOR UPDATE`); Ereignis `BookingAccessChanged` pro Buchung.
- `BookingService.create` liest die Zugangsart nach der Raumsperre frisch.
- Türsystem: `DoorPinListener`/`DoorPinService.revokeAfterAccessChange` bzw. `provision`.
- Benachrichtigung `ACCESS_CHANGED` (Migration V6, Texte, Listener), ohne Code im Text.
- Tests `AccessTypeChangeIntegrationTest` (8); Doku: CLAUDE.md, TASKS.md (INT-96, Hinweise bei INT-35, INT-34, INT-93), Admin-Manual.

**Entscheidungen:**
- Josef (auf Rückfrage der KI): Wechsel bleibt erlaubt, PINs nachziehen und Betroffene benachrichtigen; verworfen: Wechsel mit aktiven Buchungen sperren. In CLAUDE.md eingetragen: ja.
- Vorschlag der KI, bitte im Review bestätigen: Hinweis bei jedem Wechsel, auch KEYBOX↔OPEN; nur für Buchungen, die den Raum noch blockieren; neuer PIN auch für laufende eingecheckte Buchungen; Geräte werden nicht sofort umgestellt (siehe TASKS.md).

**Probleme / Erkenntnisse:**
- Das Ereignis muss vor jeder Änderung am Raum veröffentlicht werden: Sperrt die Transaktion zuerst die Raumzeile (Umbenennen) und wartet dann auf die Buchungssperre, kann sie mit einer gleichzeitigen Buchung verklemmen.

**KI-Einsatz:**
- Wofür: Code lesen, Ursache, Rückfrage, Umsetzung, Tests mit Gegenprobe, Doku.
- Selbst geprüft/angepasst: Variante von Josef gewählt; Code vor dem Commit gegenlesen.

**Getestet:** `AccessTypeChangeIntegrationTest` (8), `DoorPinIntegrationTest` (10), `NotificationIntegrationTest` (18) grün; Gegenprobe ohne Ereignis: 5 von 8 rot, danach zurückgesetzt. `./mvnw verify` grün (239 Tests). Nicht getestet: Wettlauf mit echten parallelen Anfragen, Docker-Stack, Swagger-UI, Push an ein echtes Gerät, Frontend (keine Änderung).

**Nächste Schritte:**
- Josef: pushen, PR, Merge.
- INT-34: neue Art `ACCESS_CHANGED` im Frontend berücksichtigen.
---

## 2026-11-01 · Julian · INT-97 (E2E-Tests am Sonntag)

**Dauer:** ca. 0,5 h · **Branch:** aj8725/int-97-bug-zwei-e2e-tests-scheitern-an-sonntagen-belegung · **Commits/PR:** Fixes INT-97
**KI:** Claude Code (Opus 5.5)

**Ziel:** Nach den Sammel-Merges prüfen, ob `main` grün ist.

**Gemacht:**
- `main` (Stand 4c27ee0) geprüft: lint, `tsc -b`, `npm test` (1620 grün), build grün; `npm run e2e:fake` 50 grün, 2 rot.
- Ursache der 2 roten: Sonntag, das Gebäude ist zu, die Belegung hat keine Raumzeilen. Beide Tests stellen die Uhr jetzt auf den nächsten Werktag (Bug INT-97).

**Entscheidungen:**
- Keine.

**Probleme / Erkenntnisse:**
- Tests mit Belegung oder Öffnungszeiten brauchen immer eine feste Uhr (`e2e/support/clock.ts`).
- Nachtrag (01.11. abends, Probe-Merge aller offenen PRs): `keyboard.spec.ts` „Raum finden …“ drückte den Pfeil im Gebäudefilter, bevor die Gebäude geladen waren (dann gibt es nur „Alle Gebäude“), und scheiterte unter Last (2 von 3 vollen Läufen). Der Test wartet jetzt auf die Option des Gebäudes; danach 3 von 3 volle Läufe grün, auf diesem Branch 52 grün.

**KI-Einsatz:**
- Wofür: Prüflauf, Ursache, Korrektur.
- Selbst geprüft/angepasst: Fehlerbild im Seitenabzug von Playwright gelesen.

**Getestet:** `npx tsc -b`, `npm run lint`, `npm run e2e:fake` (52 grün). Nicht getestet: Docker Compose (Docker Desktop läuft auf dem Rechner nicht).

**Nächste Schritte:**
- Branch mergen; danach offene Frontend-Storys (INT-34, INT-40, INT-36, INT-38, INT-29).

---

## 2026-11-01 · Julian · INT-36 (Türsystem-Simulator und PIN-Übergabe-Pop-up)

**Dauer:** ca. 3 h · **Branch:** aj8725/int-36-tursystem-simulator-im-admin-bereich-und-pin-ubergabe-pop-up · **Commits/PR:** Part of INT-36, PR folgt
**KI:** Claude Code (Opus 5.5)

**Ziel:** INT-36 in Backend und Frontend: Admin-Seite „Türsystem-Simulator“ (Raum, PIN, „An Tür eingeben“, Ereignislog der letzten 20), `POST /api/v1/admin/simulator/door-entry` mit Check-in `DOOR_SYSTEM` und klaren Fehlern, Toast „PIN … für Raum … an Tür-System übergeben (Simulation)“ nach dem Buchen.

**Gemacht:**
- Backend (`devices`): `AdminDoorSimulatorController`, `DoorSimulatorService`, `DoorEntryRequest`/`DoorEntryResponse`/`DoorEntryRejectedException`/`DoorEntry`; `SimulatedDoorSystem.enter` (Ergebnis mit Buchung) und Behandlung eines gleichzeitigen Check-ins bzw. Stornos; `DeviceBookingQueries.doorEntryBooking`; Schalter `devices.door-simulator.enabled` in `DevicesProperties`, `application.yml`, `.env.example`, `docker-compose.yml`.
- Tests Backend: `SimulatedDoorSystemTest`, `DoorSimulatorServiceTest`, `AdminDoorSimulatorControllerTest` (ohne Docker); `DoorSimulatorIntegrationTest`, `DoorSimulatorSwitchedOffIntegrationTest` (Testcontainers).
- Frontend: Seite `admin/DoorSimulatorPage.tsx` mit `admin/doorSimulator.ts` und `api/doorSimulator.ts`, Route, Titel, Unternavigation; Toast `booking/pinHandover.ts` in `BookingDone` (mit Live-Region im Dialog).
- Ersatz-Backends: neues Modul `e2e/fake-api/door.cjs` (in `server.cjs` nur eingehängt, dazu `setNow`), `src/test/fakeDoorApi.ts`.
- Tests Frontend: `admin/doorSimulator.test.ts`, `admin/DoorSimulatorPage.test.tsx`, `booking/PinHandover.test.tsx`, `admin/doorPin.backend.test.mjs`, E2E `e2e/door-simulator.spec.ts` (eigener Ersatz mit verstellbarer Uhr).
- Doku: CLAUDE.md (Parameter, Entscheidung als Vorschlag), TASKS.md (INT-36; Hinweise bei INT-35, INT-37, INT-38, INT-45, INT-53), README (Ersatz), `docs/design/README.md` (Zeile `DoorSimulatorPage`).

**Entscheidungen:**
- Vorschlag der KI, in CLAUDE.md festgehalten, **im Review bestätigen**: Schalter `devices.door-simulator.enabled` statt `devices.simulation.enabled` aus der Story (den globalen Schalter hat INT-37 entfernt, ADR-017); Ablehnungen als Problem Details mit `code` (422 `PIN_INVALID`, 409 `CHECKIN_NOT_OPEN`, 410 `CHECKIN_EXPIRED`, 409 `NO_DOOR_SYSTEM`, 404 `ROOM_NOT_FOUND`/`SIMULATOR_DISABLED`); Log über den bestehenden `GET /admin/devices/events`; Toast aus `GET /bookings/me` statt aus `DoorPinProvisioned`; PIN-Feld mit 6 Ziffern (wie `DoorPins`), nicht 4 wie im Beispiel der Story. In CLAUDE.md eingetragen: ja.

**Probleme / Erkenntnisse:**
- `./mvnw -o` fand `web-push`, `bcprov-jdk18on`, `jose4j` 0.9.6 und `commons-codec` 1.18.0 (INT-33) nicht im lokalen Maven-Repository; einmal ohne `-o` gebaut, Maven hat sie von Maven Central geladen, danach offline.
- Ein gerade gebuchter Termin liegt wegen des Vorlaufs immer in der Zukunft; der E2E-Test braucht deshalb einen eigenen Ersatz, dessen Uhr er vorstellt.
- Der Spinner in Schaltflächen ist selbst eine Live-Region (`role="status"`); die Ergebnis-Region des Simulators hat deshalb einen Namen.

**KI-Einsatz:**
- Wofür: Code und Notizen lesen, Entwurf, Implementierung, Tests mit Gegenproben, Prüfung im Browser (Bildschirmfotos 1280 und 375 px), Doku.
- Selbst geprüft/angepasst: Abweichungen von der Story als Vorschlag markiert, nicht als entschieden.

**Getestet:** Backend ohne Docker 72 Tests grün (23 neu), Gegenprobe ohne Behandlung des gleichzeitigen Check-ins: 1 rot. Frontend: Prettier, `npm run lint`, `npx tsc -b`, `npm test` (1662 grün), `npm run build` (kein Paket über 500 kB), `npm run check:contrast`, `npm run e2e:fake` (53 grün, 1 neu); Gegenprobe ohne Toast: Test rot. Nicht getestet: Integrationstests mit Testcontainers (kein Docker), Docker Compose, Swagger-UI, Screenreader, echtes Handy.

**Nächste Schritte:**
- Review der Vorschläge (Schalter-Name, Statuscodes, Weg des Toasts), danach `Fixes INT-36`.
- Integrationstests mit Docker laufen lassen (`./mvnw verify`).
- INT-38: Ereignislog-Client und Ersatz-Route aus INT-36 übernehmen statt doppelt anlegen.

---

## 2026-11-01 · Julian · INT-36 (Prüfung und Nacharbeit)

**Dauer:** ca. 1,5 h · **Branch:** aj8725/int-36-tursystem-simulator-im-admin-bereich-und-pin-ubergabe-pop-up · **Commits/PR:** Part of INT-36 (Nacharbeit aus der Prüfung), PR folgt
**KI:** Claude Code (Opus 5.5)

**Ziel:** INT-36 als strenger Prüfer gegen Story, Backend-Code und laufende App prüfen und Befunde beheben.

**Gemacht:**
- Geprüft: nur ADMIN (`/api/v1/admin/**`), Schalter aus → 404, Regeln über `SimulatedDoorSystem` und `CheckInService` (Fenster, Frist, schon eingecheckt, storniert), PIN-Vergleich in konstanter Zeit, Log ohne PIN, Meldungen, Toast nur für die buchende Person und nur mit PIN, Wiener Zeit, Live-Regionen, 375/768/1280 px, Forced Colors, Startpaket.
- Befund und Behebung: Nach dem Lauf des Freigabe-Jobs (alle 30 s) sagte der Simulator „PIN ungültig“ statt „Frist abgelaufen“, anders als der Check-in in der App (410 auch bei RELEASED). Jetzt: `DeviceBookingQueries.releasedDoorPins`, `DoorEntry.released`, 410 „Frist abgelaufen: … der Raum wurde freigegeben.“, solange der Zeitraum läuft; die Tür (`enterPin`) bleibt bei `REJECTED_INVALID`.
- Befund und Behebung: `DoorEntryRequest.toString` gab den PIN aus (Spring loggt den Body mit DEBUG); jetzt `pin=***`.
- Befund und Behebung: Die Live-Region „Ergebnis an der Tür“ sagte ein gleiches Ergebnis (zweimal falscher PIN) nicht erneut an; sie leert sich jetzt beim Senden.
- Ersatz-Backends `e2e/fake-api/door.cjs` und `src/test/fakeDoorApi.ts` nachgezogen; Swagger-Texte zu 410/422; CLAUDE.md (Entscheidung INT-36), TASKS.md (INT-36, Hinweis bei INT-35).

**Entscheidungen:**
- Keine neuen. Der Schalter-Name `devices.door-simulator.enabled` bleibt ein Vorschlag, den das Team bestätigen muss; deshalb weiter `Part of`. In CLAUDE.md eingetragen: ja (nur die Meldung bei freigegebenen Buchungen ergänzt).

**Probleme / Erkenntnisse:**
- Das Ersatz-Backend hat keinen Freigabe-Job im Takt, deshalb fiel der Unterschied in E2E nicht auf.
- `TaskStop` beendet unter Windows nur die Shell; die Node-Prozesse von `dev:fake` mussten einzeln beendet werden.

**KI-Einsatz:**
- Wofür: Prüfung von Code und App, Korrekturen, Tests mit Gegenproben, Bildschirmfotos über Playwright, Doku.
- Selbst geprüft/angepasst: Gegenproben (je ein Test rot ohne Korrektur), Ersatz im Prozess mit verstellter Uhr für den freigegebenen PIN.

**Getestet:** Backend ohne Docker 76 grün (4 neu), Gegenproben rot ohne Korrektur. Frontend: Prettier, `npm run lint`, `npx tsc -b`, `npm test` (1664 grün), `npm run build` (kein Paket über 500 kB, Startpaket unverändert), `npm run check:contrast`, `npm run e2e:fake` (53 grün); Chrome über Playwright bei 375/768/1280 px. Nicht getestet: Integrationstests mit Testcontainers (auch der neue Fall in `DoorSimulatorIntegrationTest`; kein Docker), Docker Compose, Swagger-UI, Screenreader (NVDA, VoiceOver), echtes Handy.

**Nächste Schritte:**
- Team: Schalter-Name bestätigen, dann `Fixes INT-36`.
- `./mvnw verify` mit Docker (Integrationstests INT-36).

---

## 2026-11-08 · Julian · INT-36 (Integrationstest Reihenfolge im Log, große Schrift)

**Dauer:** ca. 2 h · **Branch:** aj8725/int-36-tursystem-simulator-im-admin-bereich-und-pin-ubergabe-pop-up · **Commits/PR:** Part of INT-36 (Reihenfolge im Ereignislog, Raster bei großer Schrift), PR #42
**KI:** Claude Code (Opus 5.5)

**Ziel:** Den roten Integrationstest `DoorSimulatorIntegrationTest.validPinInTheWindowChecksInFromTheDoorSystem` (Lauf vom 08.11. gegen PostgreSQL 17) nachstellen und beheben; das seitliche Scrollen des Türsystem-Simulators bei 320 px und 150 % (gemessen in INT-46) untersuchen.

**Gemacht:**
- Fehler nachgestellt auf f3ee029 allein (PostgreSQL 17 lokal, SQL-Log): `UNLOCK`, `ON`, `ON` wurden vor `PIN_ACCEPTED` eingefügt, alle mit derselben Zeit; sortiert nach `at desc, id desc` stand `PIN_ACCEPTED` oben.
- `devices/SimulatedDoorSystem`: „PIN angenommen“ beim Check-in an der Tür in dessen Transaktion (`checkInTx`); `devices/DoorEventLog.recordInCurrentTransaction` (MANDATORY). Abgelehnte und erneute Eingaben wie bisher in eigener Transaktion.
- Tests: `DoorSimulatorIntegrationTest` (Vorbedingung gleiche Zeit, Eingabe ältester Eintrag), `SimulatedDoorSystemTest` (Transaktion, Reihenfolge, Rollback).
- `admin/DoorSimulatorPage.tsx`: Raster am Handy `grid-cols-[minmax(0,1fr)]`; neuer E2E-Test in `e2e/door-simulator.spec.ts` (320 px, 150 %).
- TASKS.md (INT-36).

**Entscheidungen:**
- Behebung im Code statt im Test (Geräte im Test erst nach der Eingabe laufen lassen): Die Reihenfolge hängt jetzt an der Transaktion, nicht am Zeitpunkt des Geräte-Threads, im Test wie im Betrieb. Vorschlag der KI, im Review bestätigen. In CLAUDE.md eingetragen: nein (keine Entscheidung zu Architektur, API oder Scope).
- Die Tabelle des Logs (`EventTable`) nicht angefasst: INT-38 ersetzt sie, eine Änderung gäbe einen Konflikt.

**Probleme / Erkenntnisse:**
- Mit fester Uhr entscheidet bei gleicher Zeit die ID; im Betrieb stimmte die Anzeige bisher nur, weil die Geräte eine spätere Zeit bekommen.
- Eine Spalte `auto` im Raster wird so breit wie das längste Wort oder die breiteste Auswahl darin; bei großer Schrift sprengt das die Seite.
- Mit INT-38 scrollt die Seite nach einem Check-in bei 150 % weiter (137 px, `DeviceEventTable`, gemessen am Probe-Merge); nach den Merges beheben (TASKS.md INT-36, „Achtung (Merge)“).

**KI-Einsatz:**
- Wofür: Nachstellen mit SQL-Log, Ursache, Behebung, Tests mit Gegenproben, Messung mit Playwright (vorher, nachher, Probe-Merge mit INT-38), Doku.
- Selbst geprüft/angepasst: Transaktionsgrenzen im Log von `JpaTransactionManager` nachgelesen (Eintrag und `update booking` in einer Transaktion, Geräte danach in eigenen).

**Getestet:** Backend: `./mvnw -o -q test-compile`, `./mvnw -o test` (271 Tests, 76 grün, 195 Fehler nur in den 22 Klassen mit Testcontainers, kein Docker); gegen PostgreSQL 17.11 lokal (nicht Testcontainers mit PostgreSQL 16 wie in der CI): `DoorSimulatorIntegrationTest`, `DoorSimulatorSwitchedOffIntegrationTest`, `DoorPinIntegrationTest`, `DevicesIntegrationTest`, `CheckInIntegrationTest`, `AccessTypeChangeIntegrationTest` (41 grün). Gegenproben: alter Code mit neuen Tests und Eintrag nach dem Commit, je Integrationstest rot und Unit-Tests rot (3 bzw. 1). Frontend: Prettier, `npm run lint`, `npx tsc -b`, `npm test` (1664 grün), `npm run build`, `npm run check:contrast`, `npm run e2e:fake -- e2e/door-simulator.spec.ts` (2 grün); Gegenprobe ohne die Spalte: neuer Test rot (18 px). Nicht getestet: Testcontainers mit PostgreSQL 16, die übrigen Klassen mit Testcontainers, Docker Compose, ganze E2E-Suite, `npm run manual:pdf`, echte Handys.

**Nächste Schritte:**
- Team: Schalter-Name bestätigen, dann `Fixes INT-36`.
- `./mvnw verify` mit Docker (alle Integrationstests).
- Nach dem Merge von INT-38 und INT-46: Log-Tabelle bei großer Schrift beheben, „An Tür eingeben“ mit `wrap`.

---

## 2026-11-08 · Julian · INT-36 (Nacharbeit nach Probe-Merge 3: große Schrift, Merge-Hinweise)

**Dauer:** ca. 1,5 h · **Branch:** aj8725/int-36-tursystem-simulator-im-admin-bereich-und-pin-ubergabe-pop-up · **Commits/PR:** Part of INT-36 (große Schrift: `wrap`, Merge-Hinweise), PR #42
**KI:** Claude Code (Opus 5.5)

**Ziel:** Die drei Notizen zu INT-36 aus Probe-Merge 3 nachstellen und erledigen: roter Integrationstest am Probe-Merge, seitliches Scrollen des Simulators bei 320 px und großer Schrift, fehlende Merge-Hinweise zu den Testfixes nach INT-29.

**Gemacht:**
- Integrationstest: auf Probe-Merge 3 (4717767) rot wie gemeldet, mit dda7cef zusammengeführt (8883fe1) grün, dazu sechs weitere Klassen rund um Tür und Geräte; keine Änderung am Code.
- Simulator bei großer Schrift am Probe-Merge und auf dem Branch gemessen (Playwright, leeres Log und nach einem Check-in). Ursachen getrennt: Beschriftung von „An Tür eingeben“ (INT-36), `DeviceEventTable` (INT-38), Unternavigation und Innenabstand (INT-46), Raumauswahl (natives `<select>`).
- `admin/DoorSimulatorPage.tsx`: `wrap` an „An Tür eingeben“ und „Zu Gebäude & Räume“. `Button` `wrap` dafür zeilengleich aus INT-41 (`Button.tsx`, `Button.test.tsx`, Zeile im Gestaltungs-README).
- `e2e/door-simulator.spec.ts`: „Große Schrift am Handy“ prüft auch, dass die Beschriftung nicht aus „An Tür eingeben“ ragt.
- TASKS.md (INT-36): Erledigt, Getestet, Nicht getestet, Annahmen (Raumauswahl mit Zahlen, `wrap` als Kopie), Merge-Hinweise zu `wrap`, `DeviceEventTable`, der alten Zahl in INT-46 und den Testfixes nach INT-29.

**Entscheidungen:**
- `wrap` hier mitgebracht statt nur als Merge-Hinweis: Die Zeilen sind dieselben wie in INT-41, INT-14 und INT-46, Git nimmt sie beim Merge einmal. Vorschlag der KI, im Review bestätigen. In CLAUDE.md eingetragen: nein (keine Entscheidung zu Architektur, API oder Scope).
- `DeviceEventTable` nicht angefasst (gehört INT-38), nur als Merge-Hinweis mit Zahlen.
- Raumauswahl: kein Umbau; ein natives Auswahlfeld bricht nicht um, INT-14 ändert `SelectField` gerade; als Annahme mit Zahlen festgehalten.

**Probleme / Erkenntnisse:**
- Die Prüfung „seitliches Scrollen der Seite“ allein sah nicht, dass die Beschriftung bei 150 % aus der Schaltfläche ragte; der Test misst das jetzt eigens.
- `DeviceEventTable` ohne `showRoom` ragt am Probe-Merge schon bei 100 % 4 px über 320 px hinaus, sobald Geräte im Log stehen.
- Die Ports 8734 und 5734 belegte ein anderer Lauf; der Ersatz lief deshalb auf 8746/5746 (Probe-Merge) und 8747/5747 (Branch).

**KI-Einsatz:**
- Wofür: Nachstellen am Probe-Merge (Datenbank und Browser), Messskripte, Behebung, Gegenproben, Merge-Prüfung mit `git merge-tree`, Doku.
- Selbst geprüft/angepasst: `Button.tsx` und `Button.test.tsx` byte-gleich mit 4000ee5 nach jeder Gegenprobe; Konfliktstellen je Branch vor und nach der Änderung gezählt.

**Getestet:** Backend gegen PostgreSQL 17.11 lokal (nicht Testcontainers mit PostgreSQL 16 wie in der CI): 4717767 `DoorSimulatorIntegrationTest` 1 von 4 rot; 8883fe1 sieben Klassen, 46 Tests grün. Frontend: Prettier (geänderte Code-Dateien), `npm run lint`, `npx tsc -b`, `npm test` (1672 grün), `npm run build`, `npm run check:contrast`, `npm run e2e:fake` (53 von 54, rot nur der bekannte INT-32-Test, allein grün), `npm run manual:pdf` (19 Seiten). Gegenproben: ohne `wrap` an „An Tür eingeben“ E2E rot; `wrap` ohne Wirkung 6 Vitest-Tests rot; ohne Standard `whitespace-nowrap` 2 rot; am Probe-Merge ohne die Fixes aus 250e1b3 bzw. e5056f7 die Tests von INT-36 rot. Nicht getestet: Testcontainers mit PostgreSQL 16, `SelectField` nach INT-14, echte Handys, Safari, Firefox, Screenreader.

**Nächste Schritte:**
- Team: Schalter-Name bestätigen, dann `Fixes INT-36`.
- Nach dem Merge von INT-38: `DeviceEventTable` am Handy (Kasten oder Stapeln), dann mit `large-text.spec.ts` (INT-46) messen.
- Nach dem Merge von INT-14: Raumauswahl bei großer Schrift neu messen.

---

## 2026-11-08 · Julian · INT-36 (Gegenprüfung vor dem PR: Ursache und Zahlen bei großer Schrift, Merge-Hinweise)

**Dauer:** ca. 2 h · **Branch:** aj8725/int-36-tursystem-simulator-im-admin-bereich-und-pin-ubergabe-pop-up · **Commits/PR:** Part of INT-36 (Gegenprüfung: Doku und Kommentare), PR #42
**KI:** Claude Code (Opus 5.5)

**Ziel:** Die übrigen Befunde der unabhängigen Prüfung zu INT-36 und die Notizen aus Probe-Merge 4 nachstellen und erledigen, bevor der PR kommt; nur Doku, Kommentare und Merge-Hinweise, keine neue Arbeit.

**Gemacht:**
- Mit geprüfter Schrift der App (Noto Sans Variable, eigene Kopien mit `npm ci --offline`) nachgemessen: f3ee029, dda7cef, dieser Stand, dieser Stand ohne das Raster, Probe-Merge 4 (2f539c7). Im Browser umgestellt, was die Spalte breit macht, und mit blockierter Schrift gegengeprüft.
- Berichtigung zu den beiden Einträgen vom 08.11. darüber (die bleiben, wie sie sind): Nicht die Raumauswahl, sondern „An Tür eingeben“ ohne Umbruch gab der Spalte die Breite. Mit der Schrift der App scrollte f3ee029 bei 150 % 32 px (leeres Log), 43 px (ein abgelehnter PIN) und 88 px (nach dem Check-in), nicht 18, 25 und 67 px; dda7cef bei 200 % 66 px, nicht 48 px. Die Gegenprobe „ohne Raster rot“ gilt nur für dda7cef (32 px, nicht 18); seit `wrap` bleibt der Test ohne das Raster grün. Die Beschriftung ragte bei 150 % 26 px aus der Schaltfläche, nicht 25 (so misst der Test). Die alten Zahlen kamen aus einer Ersatzschrift.
- `admin/DoorSimulatorPage.tsx` und `e2e/door-simulator.spec.ts`: nur Kommentare berichtigt.
- TASKS.md (INT-36): Einträge vom 08.11. berichtigt; Messung bei 200 % nach dem Check-in ergänzt (224 px, auch „Gebäude & Räume“ der Unternavigation); Hashes im Merge-Hinweis zu `wrap` (339ab07 und f60555c statt be355ca und e5f5af3); „Achtung (Merge, INT-46)“ erledigt; Raumauswahl und `DeviceEventTable` am Probe-Merge 4 nachgetragen; neue Einträge Erledigt, Getestet, Nicht getestet (Gegenprüfung); „Offen“ um die späteren Punkte ergänzt.

**Entscheidungen:**
- Alte Einträge in SESSIONS.md nicht geändert (Regel der Datei), die Berichtigung steht hier. In TASKS.md direkt berichtigt und als „berichtigt“ markiert. In CLAUDE.md eingetragen: nein (keine Entscheidung zu Architektur, API oder Scope).
- Kein Verhalten geändert: Die Befunde betrafen nur Doku. Die späteren Punkte (Prüfung der Schrift im E2E-Test, `DeviceEventTable` nach INT-38, 200 % vor INT-46, Annahme (2), Schalter-Name) stehen in TASKS.md unter „Offen“.

**Probleme / Erkenntnisse:**
- Mit blockierter Schrift ergab die Messung genau die alten Zahlen (18, 25, 67 und 48 px, dazu 137 px am Probe-Merge mit INT-38 und 4 px an „Ereignislog“). Ohne `document.fonts.check` sind gemessene Breiten nicht vergleichbar.
- Eine Auswahl mit `w-full` gibt einer Spalte `auto` keine Mindestbreite vor; eine Beschriftung, die nicht umbricht, schon.

**KI-Einsatz:**
- Wofür: Messskripte (Playwright, Schrift geprüft), Eingriffe per CSS im Browser zur Ursache, Gegenprobe mit blockierter Schrift, Integrationstest am Probe-Merge 4, Zählung der Konfliktstellen mit `git merge-tree`, Doku.
- Selbst geprüft/angepasst: Zahlen mit Schrift des Browsers und der Seite gleich; Konfliktstellen je Datei vor und nach der Änderung gezählt.

**Getestet:** Messungen siehe TASKS.md „Getestet (08.11., Gegenprüfung)“. E2E-Test „Große Schrift am Handy“ gegen die Seite von f3ee029 rot („Received: 32“), auf diesem Stand ohne das Raster grün. Probe-Merge 4: `DoorSimulatorIntegrationTest` 4 und `DoorSimulatorSwitchedOffIntegrationTest` 1 grün gegen PostgreSQL 17.11 lokal (nicht Testcontainers mit PostgreSQL 16 wie in der CI). Nach der Änderung: Prettier, `npm run lint`, `npx tsc -b`, `npm test` (1672 grün), `npm run build`, `npm run check:contrast`, E2E 52 von 54 (rot der bekannte INT-32-Test und einmal `connect EADDRINUSE` beim Anmelden, beide allein grün), `npm run manual:pdf` (19 Seiten). Nicht getestet: Testcontainers mit PostgreSQL 16, Backend dieses Branches (nicht geändert), echte Handys, Safari, Firefox, Screenreader.

**Nächste Schritte:**
- Team: Schalter-Name bestätigen, dann `Fixes INT-36`; Annahmen vom 08.11. im Review.
- Push auf PR #42 (Julian).
- Nach dem Merge von INT-38 und INT-46: `DeviceEventTable` am Handy, dann mit `large-text.spec.ts` messen.
## 2026-11-01 · Julian · INT-38 (Gerätepanel mit Lüftungsschalter und Ereignislog)

**Dauer:** ca. 3 h · **Branch:** aj8725/int-38-frontend-geratepanel-turlichtluftung-mit-luftungsschalter (von INT-36 abgezweigt) · **Commits/PR:** Fixes INT-38, PR folgt (nach INT-36)
**KI:** Claude Code (Opus 5.5)

**Ziel:** INT-38 im Frontend: Gerätepanel mit Tür, Licht und Lüftung auf der Karte einer eingecheckten Buchung in einem DIGITAL-Raum, Lüftungsschalter mit sofortiger Rückmeldung, Polling, Hinweis statt Panel bei Schlüsselbox und offenem Raum, Ereignislog je Raum für Admins.

**Gemacht:**
- Backend gelesen (keine Änderung): `DeviceController` (`GET /rooms/{id}/devices`, `POST …/ventilation` nur für die buchende Person während CHECKED_IN, sonst 403/409), `AdminDeviceController` (`GET /admin/devices/events?room=&page=&size=`, höchstens 100), `DeviceService` (Soll-Zustand, `pending`, `reported`, Nachlauf `offAt`, Übersteuerung bis zum Ende der Nutzung), `application.yml` (`devices.ventilation-follow-up-minutes` 10).
- Frontend: `api/devices.ts` (Gerätezustand, Lüftung, Log mit Seiten; Log-Client aus `api/doorSimulator.ts` hierher verschoben), `booking/DevicePanel.tsx` mit `booking/deviceState.ts` (Panel, Hinweis, Polling 10 s bzw. 2 s, Schalter mit sofortiger Wahl und Rücknahme), eingehängt in `CurrentBookingCard`; `components/ui/Switch.tsx` (neu im Kit, unter `/ui`); `admin/DeviceEventsPage.tsx` (Verwaltung → „Ereignislog“, Filter Raum, „Mehr laden“), `admin/DeviceEventTable.tsx` und `admin/deviceEvents.ts` (eine Tabelle für Ereignislog und Simulator; Texte aus `admin/doorSimulator.ts` hierher); Route, Titel, Unternavigation.
- Ersatz-Backends: neues Modul `e2e/fake-api/devices.cjs` (Geräte, Lüftung, Log; `door.cjs` schreibt nur noch hinein, `server.cjs` nur eingehängt), `src/test/fakeDeviceApi.ts` (Vitest; `fakeDoorApi.ts` nutzt es).
- Tests: `booking/DevicePanel.test.tsx`, `booking/deviceState.test.ts`, `components/ui/Switch.test.tsx`, `admin/DeviceEventsPage.test.tsx`, `admin/deviceEvents.test.ts`, `booking/devices.backend.test.mjs` (Spiegel gegen Backend-Dateien), E2E `e2e/devices.spec.ts`; `DoorSimulatorPage.test.tsx` auf die neuen Spalten umgestellt.
- Doku: TASKS.md (INT-38; Hinweise bei INT-36 und INT-37), `docs/design/README.md` (Zeilen `Switch`, `BookingDevices`, `DeviceEventsPage`/`DeviceEventTable`, Simulator), README (Ersatz-Backend).

**Entscheidungen:**
- Vorschlag der KI, im Review bestätigen (nur Oberfläche, keine API): eigene Unterseite „Ereignislog“ unter `/verwaltung/ereignislog`; der Simulator nutzt dieselbe Tabelle mit den Spalten Zeit, Gerät, Aktion, Auslöser; Auslöser „Gerät“ für `REPORTED_*` (das Backend speichert dort SYSTEM). In CLAUDE.md eingetragen: nein (keine Architektur-, Datenmodell- oder API-Entscheidung).

**Probleme / Erkenntnisse:**
- `DevicePanel.tsx` und `devicePanel.ts` im selben Ordner gehen unter Windows nicht (TypeScript sieht nur die Groß- und Kleinschreibung als Unterschied); die Texte heißen deshalb `deviceState.ts`.
- `md:col-span-1` setzt in CSS auch den Spaltenanfang zurück; der Zusatz unter der Lüftung rutschte so in die Spalte des Zeichens. Mit `col-start`/`col-end` behoben, im Bildschirmfoto gefunden.
- Die Tabelle mit Spalte „Raum“ passte bei 320 px nicht (3 px seitliches Scrollen, Raumnamen in Buchstaben zerbrochen; der neue E2E-Test schlug an). Sie scrollt jetzt am Handy in einem eigenen, mit der Tastatur erreichbaren Kasten.
- Das Backend schaltet die Geräte erst nach dem Commit auf dem Geräte-Thread; direkt nach dem Check-in kann `GET /devices` noch „aus“ ohne `pending` liefern. Das Panel fragt deshalb in den ersten 30 s nach dem Check-in alle 2 s.
- `DeviceService` beachtet `room.has_ventilation` nicht (Notiz bei INT-37).

**KI-Einsatz:**
- Wofür: Backend und Notizen lesen, Entwurf, Implementierung, Ersatz-Backends, Tests mit Gegenproben, Prüfung im Browser (Chrome über Playwright bei 320/375/768/1280 px und Forced Colors), Doku.
- Selbst geprüft/angepasst: Gegenproben (ohne sofortige Wahl bzw. mit Polling im Hintergrund je ein Test rot, danach zurückgesetzt); Layout nach Bildschirmfotos zweimal korrigiert (Name und Zustand ab 768 px untereinander, Spaltenaufteilung der Tabelle).

**Getestet:** Prettier, `npm run lint`, `npx tsc -b`, `npm test` (1742 grün, 78 neu über beide Zonen), `npm run build` (kein Paket über 500 kB; Startpaket 128,7 → 137,0 kB, das Ereignislog liegt im Paket der Verwaltung), `npm run check:contrast`, `npm run e2e:fake` (54 grün, 1 neu, axe ohne Befund, kein seitliches Scrollen bei 320 px). Kein Backend-Code geändert, daher keine Backend-Tests. Nicht getestet: echtes Backend mit Docker Compose (Geräte-Thread, Abgleich-Job, KNX mit `reported`), Swagger-UI, Screenreader (NVDA, VoiceOver), echtes Handy und Safari.

**Nächste Schritte:**
- Erst INT-36 mergen, dann diesen Branch (PR).
- Im Review die Vorschläge zur Oberfläche bestätigen (Unterseite „Ereignislog“, Spalten des Simulator-Logs, Auslöser „Gerät“).
- Mit Docker gegen das echte Backend prüfen, am besten mit dem KNX-Demoraum (INT-89/INT-92).
- INT-37: `has_ventilation` im `DeviceService` berücksichtigen (Oleksandr).

---

## 2026-11-01 · Julian · INT-38 (Prüfung und Nacharbeit)

**Dauer:** ca. 1,5 h · **Branch:** aj8725/int-38-frontend-geratepanel-turlichtluftung-mit-luftungsschalter · **Commits/PR:** Fixes INT-38 (Nacharbeit aus der Prüfung), PR folgt (nach INT-36)
**KI:** Claude Code (Opus 5.5)

**Ziel:** INT-38 als strenger Prüfer gegen Story, Backend-Code (`DeviceController`, `AdminDeviceController`, `DeviceService`, `SimulatedDeviceAdapter`, `ApiExceptionHandler`) und laufende App prüfen und Befunde beheben.

**Gemacht:**
- Geprüft: Anfragen und Antworten gegen die DTOs, Fehler als Problem Details, Rechte (Panel nur für die eigene laufende eingecheckte Buchung, Übersteuern nur die buchende Person, Log nur ADMIN), Schalter (`role="switch"`, Name, Beschreibung, Leertaste/Enter, gesperrt, Forced Colors, reduzierte Bewegung), sofortige Wahl und Rücknahme, Polling (verborgene Seite, während des Umschaltens), eine Log-Tabelle für Simulator und Ereignislog, Wiener Zeit, 320/375/768/1280 px, Startpaket.
- Befund und Behebung: Eine Abfrage, die während des Umschaltens losging (Fokus zurück, Verbindung wieder da), kam nach der Antwort an und drehte die Wahl bis zu 10 s zurück. Jetzt verwirft `onSuccess` laufende Abfragen vor dem Schreiben.
- Befund und Behebung: Bei einem Raum, den der Admin während der Buchung deaktiviert (oder Students das Flag nimmt), antwortet das Backend 404; das Panel riet „Lade die Seite neu“, fragte weiter alle 10 s und zeigte einen alten Stand. Jetzt „Gerätezustand nicht verfügbar. Der Raum ist gerade deaktiviert oder für dich nicht mehr freigegeben.“ ohne Polling; beim Umschalten derselbe Satz statt „Raum 12 existiert nicht.“.
- Befund und Behebung: Das Panel vergrößerte das Startpaket um 8 kB; es lädt jetzt als eigenes Paket nach (137,0 → 129,2 kB).
- Ersatz-Backends melden wie die Simulation im Backend den gesendeten Wert (`reported`); Kommentar in `api/devices.ts` korrigiert. TASKS.md (INT-38, Hinweis bei INT-37), `docs/design/README.md` (Zeile `BookingDevices`).

**Entscheidungen:**
- Keine neuen. In CLAUDE.md eingetragen: nein (nur Oberfläche).

**Probleme / Erkenntnisse:**
- `DeviceService.visibleRoom` blendet Geräte eines Raums aus, sobald er deaktiviert ist oder das Student-Flag fehlt, auch für die Person der laufenden Buchung (Notiz bei INT-37).
- Unter Git Bash werden Pfade wie `/verwaltung/ereignislog` als Argument zu Windows-Pfaden umgeschrieben (`MSYS_NO_PATHCONV=1`).

**KI-Einsatz:**
- Wofür: Prüfung von Code und App, Korrekturen, Tests mit Gegenproben, Bildschirmfotos über Playwright, Doku.
- Selbst geprüft/angepasst: Beide neuen Tests zuerst gegen den alten Code laufen lassen (rot), dann behoben (grün).

**Getestet:** Prettier, `npm run lint`, `npx tsc -b`, `npm test` (1746 grün, 4 neu über beide Zonen), `npm run build` (kein Paket über 500 kB; Startpaket 129,2 kB, `DevicePanel` 6,6 kB), `npm run check:contrast`, `npm run e2e:fake` (54 grün). Chrome über Playwright (dev:fake 5213/8213, danach beendet): 320/375/768/1280 px, Forced Colors, Tastatur am Schalter, 404 über umgeleitete Anfrage, Ereignislog. Kein Backend-Code geändert, daher keine Backend-Tests. Nicht getestet: echtes Backend mit Docker Compose (Geräte-Thread, Abgleich-Job, KNX mit `reported`), Screenreader (NVDA, VoiceOver; u. a. `aria-busy` am Schalter), echtes Handy und Safari.

**Nächste Schritte:**
- Erst INT-36 mergen, dann diesen Branch (PR).
- INT-37 (Oleksandr): `has_ventilation` beachten; Geräte für die buchende Person auch bei verborgenem Raum zeigen.
## 2026-11-01 · Julian · INT-34 (Push-Berechtigung, Service Worker, Glocke, iOS-Hinweis)

**Dauer:** ca. 4 h · **Branch:** aj8725/int-34-frontend-push-berechtigung-service-worker-benachrichtigungen · **Commits/PR:** Part of INT-34 (PR folgt)
**KI:** Claude Code (Opus 5.5)

**Ziel:** Akzeptanzkriterien von INT-34: Service Worker zeigt Push mit Titel und Text, Tipp öffnet die Buchung; Berechtigung erst nach dem Anmelden mit Erklärung; Subscription beim Backend an- und beim Abmelden abmelden; Glocke mit Zahl der ungelesenen; iOS-Hinweis nur in Safari ohne installierte App; PWA installierbar mit Offline-Ersatzseite; Hinweis im Manual.

**Gemacht:**
- `vite-plugin-pwa` auf `injectManifest` mit `src/sw.ts` (Cachen wie vorher, `skipWaiting`/`clientsClaim`, Denylist `/api/`, Ersatzseite `public/offline.html`, `push`, `notificationclick`), `tsconfig.sw.json`, Manifest mit `id`.
- `src/notifications/`: `pushMessage.ts` (Inhalt, Mitteilung, Ziel beim Tipp, für App und Service Worker), `pushBrowser.ts` (Erkennung inkl. iOS-Safari), `pushController.ts` (Zustand, Abfrage nur auf Klick, Subscription pro Person und Gerät, Abmelden), `push.ts`, `NotificationBell.tsx` (Glocke, Sheet, gelesen), `PushSettings.tsx` (Abschnitt „Erinnerungen“, `PushOffer` nach dem Buchen), `IosInstallHint.tsx`, `ServiceWorkerBridge.tsx`; `api/notifications.ts`.
- Eingehängt: `Layout` (Glocke, iOS-Hinweis), `App.tsx` (Bridge), `AuthContext` (Abmelden löscht die Subscription), `BookingDone` (Angebot), `RequireAuth` (ohne Netz „Keine Verbindung“).
- Ersatz-Backends: `e2e/fake-api/push.cjs` (in `server.cjs` eingehängt), `src/test/fakeNotificationApi.ts` (in `installFakeApi`).
- Tests: 10 neue Vitest-Dateien bzw. Fälle (siehe TASKS.md), `e2e/notifications.spec.ts`, PWA-Prüfung `npm run e2e:pwa` (`playwright.pwa.config.ts`, `e2e/pwa/installability.pwa.ts`).
- Doku: TASKS.md (INT-34, Notizen bei INT-8, INT-33, INT-45, INT-53), README, Manual (`nutzer.md`, `README.md`), `docs/design/README.md`, ADR-009 (Nachtrag).

**Entscheidungen:**
- KI, im Review bestätigen: `injectManifest` statt `importScripts`; `workbox-core`, `workbox-precaching`, `workbox-routing` (7.4.1, schon über das Plugin installiert) als devDependencies deklariert; Abfrage nur auf Klick in der Glocke und nach dem Buchen; Öffnen der Liste markiert alles gelesen; Abmelden bestellt auch im Browser ab; Subscription einer anderen Person wird beim Anmelden verworfen; Mitteilung auch bei offener App; Polling 30 s. In CLAUDE.md eingetragen: nein (keine Entscheidung eines Menschen).

**Probleme / Erkenntnisse:**
- Die Kategorie „PWA“ gibt es in Lighthouse nicht mehr. Chrome meldet über das DevTools-Protokoll (`Page.getInstallabilityErrors`) in den üblichen Kontexten von Playwright immer „in-incognito“; die Prüfung braucht ein eigenes Profil. Liegt das Profil unter `test-results/`, werden die Pfade des Caches für Windows zu lang und der Service Worker startet nie (deshalb Temp-Ordner).
- Chrome ohne Fenster behält keine Mitteilungen (`getNotifications` bleibt leer); die Prüfung hält `showNotification` im Service Worker fest und löst `notificationclick` dort selbst aus.
- Im Entwicklungsserver gibt es keinen Service Worker; die E2E-Tests ersetzen Service Worker und PushManager.

**KI-Einsatz:**
- Wofür: Code und Backend lesen, Umsetzung, Tests mit Gegenproben, Prüfung im Browser (Bildschirmfotos bei 1280, 768, 390, 320 px), Doku.
- Selbst geprüft/angepasst: Annahmen oben und in TASKS.md vor dem Merge mit dem Team klären.

**Getestet:** lint, `tsc -b`, `npm test` (1746 grün), `npm run build` (Startpaket `index` 142 kB, `vendor` 440 kB, `sw.js` 19 kB), `check:contrast`, `npm run e2e:fake` (56 grün, davon 4 neu), `npm run e2e:pwa` (4 grün). Gegenproben: ohne Prüfung der Person 1 Unit-Test rot, ohne `clientsClaim` alle 4 PWA-Prüfungen rot, danach zurückgesetzt. Nicht getestet: echter Push über FCM/Mozilla/Apple, echtes iPhone/iPad und Android, Safari, Firefox, gegen das echte Backend und Docker Compose (Docker läuft hier nicht), Tipp auf eine echte Mitteilung des Betriebssystems, Lighthouse selbst, Screenreader, Update einer offenen App auf eine neue Version.

**Nächste Schritte:**
- Julian: Annahmen und die neuen devDependencies im Team bestätigen; mit Docker Compose und VAPID-Schlüsseln sowie auf einem echten Handy prüfen; dann `Fixes INT-34`, PR, Merge.
- Team: entscheiden, ob `npm run e2e:pwa` das Kriterium „Lighthouse PWA-Audit besteht“ ersetzt.

---

## 2026-11-01 · Julian · INT-34 (Prüfung und Nacharbeit)

**Dauer:** ca. 1,5 h · **Branch:** aj8725/int-34-frontend-push-berechtigung-service-worker-benachrichtigungen · **Commits/PR:** Part of INT-34 (PR folgt)
**KI:** Claude Code (Opus 5.5)

**Ziel:** Die Umsetzung von INT-34 kritisch gegen alle Akzeptanzkriterien, den Code des Backends und die laufende App prüfen und Gefundenes beheben.

**Gemacht:**
- Vertrag mit dem Backend nachgelesen (`PushSubscriptionController`, `NotificationController`, DTOs, `NotificationService.payload`, `NotificationTexts`, `SecurityConfig`): passt, alle Links der Texte sind Routen der App.
- Gefunden und behoben: `appPath` ließ `/⇥/host` durch (der Browser macht daraus `//host`, der Service Worker hätte eine fremde Seite geöffnet); Browser ohne Push sah bei einem Server ohne VAPID den Satz „Dieser Browser kann keine Erinnerungen anzeigen“; zweite Ansage mit gleichem Text in der Live-Region blieb stumm; eine späte Abfrage brachte nach dem Öffnen der Glocke „1 ungelesen“ zurück; Text bei „an“ passte nicht zum Verhalten beim Schließen der App.
- `npm run e2e:pwa` um das Update mit offenem Tab ergänzt (autoUpdate).
- Doku: Manual (Tipp bei geschlossener App), README (e2e:pwa), TASKS.md (INT-34), Kommentar in `notifications.spec.ts` (Dateiname).

**Entscheidungen:**
- Keine neuen; die Annahmen aus der ersten Sitzung (TASKS.md, INT-34) bleiben im Team zu bestätigen. In CLAUDE.md eingetragen: nein.

**Probleme / Erkenntnisse:**
- `page.route` erreicht die Update-Prüfung eines Service Workers nicht; `vite preview` liest Dateien aber bei jeder Anfrage neu, deshalb ändert der Update-Test kurz `dist/sw.js`.
- Workbox legt die App-Hülle mit `?__WB_REVISION__=…` in den Cache; `caches.match` braucht `ignoreSearch`.
- Startpaket: rund 13 kB von 142 kB sind Glocke und Erinnerungen (Sourcemap), gerechtfertigt, weil die Glocke auf jeder Seite steht.

**KI-Einsatz:**
- Wofür: Review gegen Code, Backend und App, Tests mit Gegenproben, Korrekturen, Sichtprüfung mit Playwright (1280, 768, 375, 320 px, iPhone 390 px, Kontrastmodus, dunkel mit reduzierter Bewegung, axe), Doku.
- Selbst geprüft/angepasst: noch offen (Julian liest die Änderungen vor dem PR gegen).

**Getestet:** prettier, lint, `tsc -b`, `npm test` (1750 grün), `npm run build` (`index` 142 kB, `vendor` 440 kB, `sw.js` 19 kB), `check:contrast`, `npm run e2e:fake` (56 grün), `npm run e2e:pwa` (5 grün). Gegenproben je Korrektur rot, danach zurückgesetzt. Nicht getestet: echter Push über FCM/Mozilla/Apple, echtes iPhone/iPad und Android, Safari, Firefox, echtes Backend und Docker Compose (Docker läuft hier nicht), Screenreader (NVDA/VoiceOver), Lighthouse selbst, Update von einem Stand mit `generateSW` auf diesen.

**Nächste Schritte:**
- Julian: Annahmen und devDependencies im Team bestätigen; Entscheidung zum Lighthouse-Kriterium; Test mit Docker Compose, VAPID-Schlüsseln und echtem Handy; dann `Fixes INT-34`, PR, Merge.
- Offene Punkte aus dem Review (TASKS.md, INT-34): zwei Tabs nach dem Abmelden, `badge`-Icon für Android, iOS vor 16.4, Abmelden ohne Netz.
## 2026-11-01 · Julian · INT-40 (Statistik-Dashboard mit Recharts und Tabellen)

**Dauer:** ca. 3 h · **Branch:** aj8725/int-40-frontend-statistik-dashboard-mit-recharts-und-tabellen · **Commits/PR:** Commit „Fixes INT-40“, PR folgt
**KI:** Claude Code (Opus 5.5)

**Ziel:** Akzeptanzkriterien von INT-40: Admin-Seite „Statistik“ gegen die API aus INT-39 mit Zeitraum (Schnellwahl Woche, Monat, Semester), Zeiteinheit Tag/Woche/Monat, Gebäudefilter; Balken, Linie, Heatmap, Kennzahlen, Top/Flop; zu jedem Diagramm eine Tabelle; CSV-Download; mobil untereinander.

**Gemacht:**
- `pages/StatisticsPage.tsx` (lazy) mit `stats/`: `statsRange.ts` (Zeitraum, Semester, Prüfungen wie `StatsService`), `statsFormat.ts` (Zahlen, Einheiten, Stoßzeiten), `StatsFilters.tsx`, `KpiTiles.tsx`, `UtilizationChart.tsx`, `BookingsChart.tsx`, `PeakHours.tsx`, `TopFlop.tsx`, `StatsParts.tsx` (Umschalter „Diagramm | Tabelle“, Tabelle, scrollender Kasten), `StatsCharts.tsx` (nur hier Recharts, nachgeladen), `saveFile.ts`; `api/stats.ts`, `api/file.ts` (Download mit Token als Blob).
- Recharts 3.10.1 und react-is 18.3.1 fest eingetragen; `vite.config.ts` legt Recharts und alles, was nur Recharts braucht, in das nachgeladene Paket „charts“ (375 kB); `index` und `vendor` bleiben gleich groß (vendor +0,04 kB Exporte), das Stylesheet wächst um 2 kB.
- Heatmap als Tabelle mit Zahl in jeder Zelle und vier Stufen (`heat-1` bis `heat-4` in `index.css`), Kontrastpaare in `scripts/contrast.mjs`, `docs/design/tokens.md` neu erzeugt.
- Ersatz-Backend `e2e/fake-api/stats.cjs` (feste, gewürfelte Zahlen, CSV wie `StatsCsv`), Vitest-Ersatz `src/test/fakeStatsApi.ts`.
- Tests: `statsRange.test.ts`, `statsFormat.test.ts`, `StatisticsPage.test.tsx`, `api/file.test.ts`; E2E `statistics.spec.ts`, `a11y.spec.ts` wartet auf die Kennzahlen.
- Doku: TASKS.md (INT-40, Hinweise bei INT-39, INT-45, INT-53), `docs/design/README.md`, README, Manual „Die Statistik lesen“.

**Entscheidungen:**
- Vorschlag der KI, im Team bestätigen (nicht in CLAUDE.md): „Semester“ = Wintersemester 1. September bis 31. Jänner, Sommersemester 1. Februar bis 31. August; Standard beim Öffnen ist das Semester bis heute, die Zeiteinheit folgt ohne Wahl der Länge (bis 31 Tage Tag, bis 250 Tage Woche, sonst Monat).
- Heatmap ohne Recharts als echte Tabelle (Zahl in jeder Zelle); ihre „Tabelle“ ist die Rangliste der stärksten Stunden. Diagramme in `ink`/`ink-2`, ohne Blau und ohne Statusfarben (Regel in `docs/design/README.md`).

**Probleme / Erkenntnisse:**
- Mit der Seite als Ganzes nachgeladen (inklusive Recharts) dauerte das Laden in Vitest unter Last länger als 1 s, ein App-Test wurde rot; seit Recharts in einem eigenen, nachgeladenen Modul steckt, steht die Seite sofort und die Diagramme kommen nach.
- `wrap-anywhere` in Tabellen ohne Mindestbreite bricht Namen Zeichen für Zeichen um, statt den Kasten scrollen zu lassen; Raumnamen an der Balkenachse brauchen eine großzügige Zeichenbreite (8 px bei 13 px Schrift).
- npm hätte react-is 19 als Peer von Recharts geholt (passt nicht zu React 18), deshalb 18.3.1 fest.

**KI-Einsatz:**
- Wofür: Code und API lesen, Umsetzung, Tests, Ersatz-Backend, Sichtprüfung per Playwright (1440, 768, 375, 320 px), Doku.
- Selbst geprüft/angepasst: Bildschirmfotos angesehen und zwei Fehler behoben (abgeschnittene Raumnamen, Tabellenspalte); Gegenprobe beim Vorlesen von Top/Flop (Test rot ohne Trennzeichen).

**Getestet:** `npm run lint`, `npx tsc -b`, `npm test` (126 Dateien, 1774 Tests), `npm run build` (kein Paket über 500 kB, Start unverändert bis auf 0,04 kB vendor und 2 kB CSS), `npm run check:contrast`, `npm run e2e:fake` (55 grün). Nicht getestet: echtes Backend und Docker Compose (Docker läuft nicht), Safari/iOS, Firefox, Screenreader, Kontrastmodus der Diagramme, CSV in Excel, Download auf iOS.

**Nächste Schritte:**
- Review und Merge; Semester-Definition im Team bestätigen.
- Gegen das echte Backend prüfen (Zahlen, CSV, Fehler), Bild für das Manual nach dem Feature-Freeze.

---

## 2026-11-01 · Julian · INT-40 (Prüfung und Nacharbeit)

**Dauer:** ca. 1,5 h · **Branch:** aj8725/int-40-frontend-statistik-dashboard-mit-recharts-und-tabellen · **Commits/PR:** Commit „Fixes INT-40: Nacharbeit aus der Prüfung“, PR folgt
**KI:** Claude Code (Opus 5.5)

**Ziel:** Das Statistik-Dashboard kritisch gegen die Akzeptanzkriterien, den Code des Backends (INT-39) und die laufende App prüfen und Gefundenes beheben.

**Gemacht:**
- Backend gelesen (`StatsController`, `StatsService`, `StatsRepository`, `StatsResponse`, `StatsCsv`, `ApiExceptionHandler`, `SecurityConfig`) und mit Typen, Anzeige und Ersatz-Backend verglichen: Felder, Einheiten, Ghost-Rate, Wiener Tage und Stunden, Fehler, Rolle, CSV passen. Start-Bundle nachgebaut (`index` unverändert, nur `vendor` vorgeladen, kein Import aus „charts“).
- Kontrastmodus: Schrift, Balken und Linie der Diagramme in Systemfarben (`@utility chart-forced-colors` in `index.css`), Stufen der Heatmap behalten ihre Flächen; neuer Test in `e2e/forced-colors.spec.ts`.
- Fokus nach „Auswahl zurücksetzen“ (auf „Semester“) und „Alle Gebäude zeigen“ (auf „Gebäude“) statt auf `body`.
- „Stand … Uhr“ nur, solange der Zeitraum bis jetzt reicht (vorher „Stand 00:00 Uhr“ bei vergangenen Zeiträumen); Vitest-Ersatz schneidet wie das Backend bei „jetzt“ ab.
- Texte: „Gebucht“ und Ghost-Rate ohne Wert, Beschreibung über dem Balkendiagramm, leere Auswahl. Regel für Diagramme in `docs/design/README.md` um den Kontrastmodus ergänzt; TASKS.md (INT-40, INT-45).

**Entscheidungen:**
- Die Stufen der Heatmap behalten im Kontrastmodus ihre Farben (`forced-color-adjust: none`) wie die Leiste der Belegung, statt alle Zellen in der Farbe der Seite zu zeigen. Die Regel für die Diagramme steht als eine `@utility` in `index.css` statt als Tailwind-Varianten (spart 0,45 kB im Stylesheet jeder Seite).

**Probleme / Erkenntnisse:**
- Chrome färbt SVG im Kontrastmodus nicht um; Attribute wie `fill="var(--ink)"` bleiben. Im dunklen Systemdesign waren Raumnamen und Werte praktisch unsichtbar.
- Recharts 3 zeichnet Achsenbeschriftungen in eigenen Ebenen (`.recharts-yAxis-tick-labels`), nicht unter `.recharts-yAxis`.
- Der Vitest-Ersatz lieferte `to` immer um Mitternacht nach „Bis“; dadurch fiel „Stand 00:00 Uhr“ in keinem Test auf.

**KI-Einsatz:**
- Wofür: Prüfung gegen Backend und Kriterien, Sichtprüfung per Playwright (1280, 768, 375, 320 px, Kontrastmodus hell und dunkel, Tokio und Los Angeles), Korrekturen, Tests, Doku.
- Selbst geprüft/angepasst: Jede neue Prüfung gegen den alten Code laufen lassen (Vitest 8 von 21 Tests je Zone rot, der neue E2E-Test rot), Bildschirmfotos vor und nach der Korrektur angesehen.

**Getestet:** Prettier der geänderten Dateien, `npm run lint`, `npx tsc -b`, `npm test` (126 Dateien, 1778 Tests), `npm run build` (kein Paket über 500 kB; JS des Starts unverändert, Stylesheet 57,67 kB statt 57,24 kB), `npm run check:contrast`, `npm run e2e:fake` (56 grün). Nicht getestet: echtes Backend und Docker Compose, echtes Windows-Kontrastdesign (nur emuliert), Screenreader, Safari/iOS, Firefox, CSV in Excel.

**Nächste Schritte:**
- Offene Punkte aus der Prüfung in TASKS.md (Legende an Stufengrenzen, Ausrichtung der zwei Spalten ab 1280 px) im Team entscheiden; Review und Merge; Semester-Definition bestätigen.

## 2026-11-01 · Julian · INT-40 (zweite Prüfung im Browser)

**Dauer:** ca. 0,5 h · **Branch:** aj8725/int-40-frontend-statistik-dashboard-mit-recharts-und-tabellen · **Commits/PR:** Commit „Fixes INT-40: laufende letzte Woche kennzeichnen, Spalten bündig“, PR folgt
**KI:** Claude Code (Opus 5.5)

**Ziel:** Nach Umsetzung und erster Prüfung das Dashboard selbst im Browser ansehen (Ersatz-Backend, Montag 09:50) und alle Prüfungen unabhängig wiederholen.

**Gemacht:**
- Die laufende Woche fiel im Liniendiagramm auf fast 0 (Montag früh): jetzt gestrichelt mit hohlem Punkt, „läuft noch“ in Tabelle und Hinweis, eigener Satz über dem Diagramm; ebenso eine Woche oder ein Monat, die nach einem vergangenen Zeitraum enden.
- Ab 1280 px beginnen „Buchungen über die Zeit“ und „Stoßzeiten“ gleich hoch (Umschalter immer unter der Überschrift).

**Entscheidungen:**
- Die angebrochene Einheit bleibt in der Reihe (die Zahl stimmt ja), sie wird nur als solche gezeigt und nie als Spitze markiert. Die erste Woche, die vor dem Zeitraum beginnt, bleibt wie bisher nur im Satz erwähnt.

**Probleme / Erkenntnisse:**
- Am Wochenanfang ist der Effekt am stärksten (Montag früh fast 0); die Vitest-Uhr steht auf einem Mittwoch, dort fällt er weniger auf.

**KI-Einsatz:**
- Wofür: Sichtprüfung per Playwright (1280 und 375 px), Korrektur, Tests, Doku.
- Selbst geprüft/angepasst: Gegenprobe (Erkennung ausgeschaltet: 4 Tests rot), Bildschirmfotos vorher und nachher angesehen.

**Getestet:** Prettier der geänderten Dateien, `npm run lint`, `npx tsc -b`, `npm test`, `npm run build`, `npm run e2e:fake`. Nicht getestet: echtes Backend, Screenreader, Kontrastmodus nur über die bestehende Regel (der hohle Punkt hat eine eigene Zeile in `chart-forced-colors`).

**Nächste Schritte:**
- Review und Merge; Semester-Definition im Team bestätigen.
## 2026-11-07 · Julian · INT-41 (ICS-Kalenderexport für Buchungen)

**Dauer:** ca. 5 h, dazu ca. 2,5 h Nacharbeit aus der Prüfung und ca. 1 h Nacharbeit aus der Schlussprüfung · **Branch:** aj8725/int-41-ics-kalenderexport-fur-buchungen · **Commits/PR:** vier Commits „Part of INT-41“, kein Push, PR folgt
**KI:** Claude Code (Opus 5.5)

**Ziel:** Akzeptanzkriterien von INT-41: `GET /api/v1/bookings/{id}.ics` und `GET /api/v1/bookings/me.ics` (Token-Link) liefern gültige iCalendar-Dateien (Titel, Raum, Ort, Zeit mit TZID Europe/Vienna, Zugangshinweis ohne PIN); „Zum Kalender hinzufügen“ an der Buchung; Prüfung in Outlook, Google und Apple (von Hand).

**Gemacht:**
- Backend (`booking`): `IcsWriter` nach RFC 5545 ohne Bibliothek (CRLF, Falten nach 75 Oktetten UTF-8-sicher, TEXT geschützt, `VTIMEZONE` Wien, Ortszeit mit `TZID`, `DTSTAMP` in UTC, zweite doppelte Stunde im Oktober in UTC), `BookingCalendar` (Termin je Buchung: Titel, Ort mit Adresse, Beschreibung mit Zutritt je Zugangsart ohne Code, Check-in-Fenster, Link in die App; `STATUS:CANCELLED` für stornierte und freigegebene; `SEQUENCE`), `CalendarController`, `CalendarFeedService` (Schlüssel 32 Byte, nur SHA-256 gespeichert, Suche über den Hash; der Schutz ist der Zufall, siehe Nacharbeit), `CalendarFeed` mit Migration V7, `CalendarProperties` (`APP_PUBLIC_URL`, `CALENDAR_FEED_PAST_DAYS`), `SecurityConfig` (nur `GET /api/v1/bookings/me.ics` ohne JWT).
- Frontend: „Zum Kalender hinzufügen“ bei jeder kommenden Buchung und in der Bestätigung nach dem Buchen (`AddToCalendarButton`), Abschnitt „Kalender-Abo“ unter „Meine Buchungen“ (`CalendarSubscription`: Link erstellen, kopieren, in Kalender-App öffnen, ersetzen, beenden, mit Rückfrage und Fokusführung), `api/calendar.ts`, `booking/calendarExport.ts`.
- Ersatz-Backends: `e2e/fake-api/calendar.cjs` (in `server.cjs` nur eingehängt), `src/test/fakeCalendarApi.ts` (in `installFakeApi`).
- Tests: Backend `IcsWriterTest`, `BookingCalendarTest`, `CalendarFeedServiceTest`, `CalendarPropertiesTest`, `CalendarControllerTest`, dazu `CalendarIntegrationTest` (Docker); Vitest `calendarExport.test.ts`, `CalendarSubscription.test.tsx`, `AddToCalendarButton.test.tsx`; E2E `calendar.spec.ts` mit axe.
- Doku: TASKS.md (INT-41 mit Checkliste für Kriterium 3), CLAUDE.md (Parameter, Datenmodell, Offene Fragen), README („Kalenderexport (ICS)“), `.env.example`, `docker-compose.yml`, `frontend/nginx.conf` (Abo-Adresse nicht im Zugriffslog), Manual „Buchungen im Kalender“, `docs/design/README.md`, ADR-018, Screenreader-Checkliste.

**Entscheidungen:**
- Keine im Team. Vorschläge der KI, bitte im Review bestätigen (Liste in TASKS.md, Kurzfassung in CLAUDE.md „Offene Fragen“, ADR-018 Vorgeschlagen): Abo über geheimen Link mit nur gespeichertem Hash; 403 statt 404 für fremde Buchungen wie bei den übrigen Buchungs-Endpunkten; Admins dürfen fremde Buchungen exportieren; Abo-Fenster 30 Tage zurück; stornierte und freigegebene als abgesagt im Abo; „Zeit in UTC mit TZID“ als Ortszeit mit `TZID` plus `DTSTAMP` in UTC. In CLAUDE.md eingetragen: ja (Offene Fragen).

**Probleme / Erkenntnisse:**
- `{id}.ics` und `/bookings/{id}` passen beide auf `42.ics`; Spring nimmt das längere Muster, `me.ics` als feste Adresse gewinnt immer (im Web-Test geprüft). Im Ersatz-Backend müssen die Routen vor `GET /bookings/{id}` stehen.
- Unter Last kam `requestAnimationFrame` vor dem Rendern des neuen Feldes, der Fokus ging verloren (E2E einmal rot); jetzt ein Effekt auf den neuen Link.
- axe `target-size` meldet einen Link, der halb unter dem festen Header liegt; das hängt an der Scrollposition. Die E2E-Prüfungen des Abos laufen deshalb von oben.
- Erster Versuch einer Gegenprobe für `application.yml` (Schlüssel `appurl` statt `app-url`) blieb grün: Spring bindet beide Schreibweisen gleich. Ersetzt durch einen falschen Standardwert.

**KI-Einsatz:**
- Wofür: Code und Doku lesen, Entwurf, Umsetzung Backend und Frontend, Tests mit Gegenproben, Sichtprüfung per Playwright (Bildschirmfotos bei 1280, 390, 320 px und im Kontrastmodus), Doku.
- Selbst geprüft/angepasst: Julian liest vor dem Push gegen; Kriterium 3 prüft er selbst (Checkliste in TASKS.md).

**Getestet:** Backend: `./mvnw -o -q test-compile` grün; 63 neue Tests grün (`IcsWriterTest` 19, `BookingCalendarTest` 17, `CalendarFeedServiceTest` 11, `CalendarPropertiesTest` 3, `CalendarControllerTest` 13); `./mvnw -o test` 306 Tests, 0 Fehlschläge, 194 Fehler nur wegen fehlendem Docker. Frontend: `npm run lint`, `npx tsc -b`, `npm test` (1668 grün, 48 neu), `npm run build`, `npm run check:contrast`, Prettier auf den geänderten Code-Dateien und ADR-018 grün (die geänderten Docs scheitern schon auf der Basis); `npm run e2e:fake` 55 Tests (3 neu): 54 grün, 1 rot, das bekannte „Einchecken mit Countdown, danach Auschecken“ (INT-32, auf der Basis schon rot); `calendar.spec.ts` mit `a11y.spec.ts` und `my-bookings.spec.ts` zweimal hintereinander grün. Gegenproben: Backend 15, Vitest 8, E2E 2, jede rot und danach zurückgesetzt. Nicht getestet: Kriterium 3 in Outlook, Google und Apple (von Hand, Checkliste), echtes Backend mit Docker (`CalendarIntegrationTest`, Flyway V7), `nginx.conf`, unabhängiger iCalendar-Validator, Screenreader, Safari/iOS, Android, Firefox, `webcal:` auf echten Geräten.

**Nacharbeit aus der Prüfung (07.11. abends):**
- Ziel: Die 23 Befunde aus drei Prüfungen (Gestaltung G1 bis G10, Logik L1 bis L5, Code C41-CODE-1 bis 8) nachstellen, beheben oder begründet ablehnen, Fragen fürs Team eintragen.
- Ergebnis: Alle nachgestellt, keiner abgelehnt; 22 behoben (G10 und L2 mit vorsichtigerem Text bis zur Prüfung nach Kriterium 3, dazu eine Frage ans Team), 1 nur in der Doku richtiggestellt und als Frage eingetragen (C41-CODE-3: ein deaktiviertes Konto lässt das Abo nur ruhen). Der schwerste Befund (C41-CODE-1): Ein Abruf des Abos schrieb die ganze gelesene Zeile zurück; überschnitt er sich mit „Neuen Link erstellen“, galt der alte Link wieder und der neue nicht. Jetzt schreibt der Abruf nur `last_used_at` per `UPDATE … WHERE id = ? AND token_hash = ?` und gilt nicht, wenn der Hash inzwischen ersetzt ist. Dazu: `HEAD` ohne Anmeldung, eigene Abfrage `findForCalendarFeed` (prüfbar ohne Docker), feste UID-Domain, Dateinamen mit ß und Umlauten, `Button` `wrap` (kein seitliches Scrollen bei großer Schrift), `useLiveMessage` (Ansagen nach Dialogen und wiederholte Sätze), Reihenfolge nach dem Erstellen, „Alten Link behalten“, ehrlichere Texte („geladen“ statt „gespeichert“, 30 Tage, Storniertes, doppelte Termine), Ersatz-Backends mit fester App-Adresse und gültigem Kalender, Doku richtiggestellt (konstanter Vergleich, Prettier, deaktiviertes Konto).
- KI-Nutzung: Claude Code (Opus 5.5) hat jeden Befund nachgestellt (Playwright gegen das Ersatz-Backend, Integrationstest gegen eine lokale PostgreSQL 17 in einer Kopie des Backends), behoben, getestet und Gegenproben gemacht; Julian liest vor dem Push gegen.
- Getestet: Backend `./mvnw -o -q test-compile` grün; 67 Tests ohne Docker grün; `./mvnw -o test` 312 Tests, 0 Fehlschläge, 196 Fehler, alle wegen fehlendem Docker; `CalendarIntegrationTest` (6) gegen lokale PostgreSQL 17 grün. Frontend `npm run lint`, `npx tsc -b`, `npm test` (1704 in 128 Dateien, 36 neu), `npm run build`, `npm run check:contrast`, Prettier auf den geänderten Code-Dateien und ADR-018; `npm run e2e:fake` 55 von 55 grün. Gegenproben: Backend 8, Vitest 14, E2E 5, je rot und zurückgesetzt. Sichtprüfung in Chrome bei 1280 und 320 px (150 %, 200 % Schrift), Live-Regionen über MutationObserver und den Barrierefreiheitsbaum. Nicht getestet: Screenreader selbst (NVDA, VoiceOver), Kriterium 3.
- Erkenntnis: Ein `@Transactional`-Abruf, der eine Entity nur „anfasst“, schreibt beim Commit alle Spalten; für Zähler und Zeitstempel neben sicherheitsrelevanten Spalten ein gezieltes `UPDATE` nehmen. Radix-Dialoge blenden mit `aria-hidden` den Rest der Seite aus, bis sie weg sind; Ansagen dazu erst nach dem Schließen.

**Nacharbeit 07.11. abends (Schlussprüfung):**
- Ziel: Die vier Punkte aus der Schlussprüfung: `...calendar.withBody` im Ersatz-Backend, ein Test für „Zum Kalender hinzufügen“ in der Bestätigung, Merge-Hinweise genau aufschreiben, Checkliste für Kriterium 3 zum Abhaken.
- Ergebnis: `server.cjs` gibt die Handler mit Body des Kalenders weiter wie `door.cjs` in INT-36, an einer Stelle ohne Merge-Konflikt; ein neuer Vitest-Test liest `server.cjs` und hält das für jedes Modul fest. In der Bestätigung nennt der Name der Schaltfläche jetzt die Buchung (vorher nur „Zum Kalender hinzufügen“); Vitest prüft Name, Download genau dieser Buchung über den API-Client und die Live-Region, E2E die Schaltfläche im Dialog „Buchung bestätigt“. „Achtung (Merge)“ in TASKS.md: INT-41 vor INT-14 (V7/V8, `out-of-order` aus), ADR-018 bleibt hier, und was `CalendarControllerTest` nach INT-25 und nach INT-14 braucht (in einer Kopie nachgestellt: je 14 Fehler, danach 14 grün). Checkliste für Kriterium 3 als zehn Punkte mit „Ergebnis:“.
- KI-Nutzung: Claude Code (Opus 5.5) hat umgesetzt, getestet, Gegenproben gemacht, die Merges probehalber in einer Kopie gemacht und die Schritte der Checkliste gegen das Ersatz-Backend nachgestellt; Julian liest vor dem Push gegen und prüft Kriterium 3 selbst.
- Getestet: Backend unverändert, `./mvnw -o -q test-compile` grün, `./mvnw -o test` 312 Tests, 0 Fehlschläge, 196 Fehler, alle wegen fehlendem Docker. Frontend `npm run lint`, `npx tsc -b`, `npm test` (1706 in 130 Dateien), `npm run build`, `npm run check:contrast`, Prettier auf den geänderten Code-Dateien; `npm run e2e:fake` 54 von 55 grün, rot nur das bekannte „Einchecken mit Countdown, danach Auschecken“ (INT-32; im Block mit der Änderung 5 von 7 Läufen rot, ohne sie 3 von 6, allein grün). Gegenproben: Vitest 10, E2E 2, je rot und zurückgesetzt. Nicht getestet: Screenreader selbst, die echten Merges, Kriterium 3.
- Erkenntnis: Vite lehnt Anfragen mit fremdem Hostnamen ab (403 „Blocked request“, `server.allowedHosts`); ein Tunnel für Google und Outlook im Web muss deshalb auf das Ersatz-Backend zeigen (bzw. mit Docker auf das nginx des Frontends), nicht auf Vite.

**Nächste Schritte:**
- Julian: Kriterium 3 nach der Checkliste in TASKS.md prüfen (zehn Punkte, Ergebnis je Punkt eintragen), den Satz zu stornierten Terminen anpassen, dann `Fixes INT-41`, pushen, PR.
- Beim Mergen: INT-41 vor INT-14; nach INT-25 und INT-14 `CalendarControllerTest` wie in TASKS.md „Achtung (Merge)“ ergänzen.
- Im Review: Annahmen (1) bis (18) aus TASKS.md bestätigen, ADR-018 annehmen oder ändern, die drei neuen Offenen Fragen in CLAUDE.md klären; `CalendarIntegrationTest` mit Docker laufen lassen.
- Nach dem Merge von INT-40: `saveCalendarFile` und `stats/saveFile.ts` zusammenlegen.

---

## 2026-11-08 · Julian · INT-41 (Rückfrage „Neuen Link erstellen?“ passt in den Dialog)

**Dauer:** ca. 0,5 h · **Branch:** aj8725/int-41-ics-kalenderexport-fur-buchungen (auf 4000ee5) · **Commits/PR:** „Part of INT-41: Rückfrage „Neuen Link erstellen?“ …“, noch kein PR
**KI:** Claude Code (Opus 5.5)

**Ziel:** Ein Befund aus der Gegenprüfung von INT-46 im Probe-Merge aller Branches: In „Neuen Link erstellen?“ ragte „Alten Link behalten“ ab `sm:` links aus dem Dialog. Auf diesem Branch allein nachstellen und beheben.

**Gemacht:**
- Nachgestellt auf 4000ee5 (Chrome im Browser der Desktop-App gegen `dev:fake`, Lena, 1280 × 800 px, 100 %): Dialog 448 bis 832 px, „Alten Link behalten“ ab 426 px, also 22 px links hinaus. Ursache: Ab `sm:` stehen beide Aktionen nebeneinander, die Schaltflächen sind `shrink-0` und zusammen breiter als `max-w-sm`.
- Die Aktion heißt jetzt „Behalten“ wie in „Kalender-Abo beenden?“ (`CalendarSubscription.tsx`); Vitest-Test, E2E, Manual (`nutzer.md`), Design-README und Screenreader-Checkliste nachgezogen.
- Neu in `e2e/calendar.spec.ts`: `expectButtonsInside` prüft, dass jede Schaltfläche der Rückfrage ganz im Dialog liegt.

**Entscheidungen:**
- Beschriftung statt Umbruch in `ui/Dialog.tsx` (`sm:flex-wrap`): Die Zeile ändern INT-14 und INT-46 ebenfalls, eine Änderung hier gäbe beim Merge einen Konflikt. „Behalten“ ist so konkret wie die zweite Rückfrage derselben Seite. In CLAUDE.md eingetragen: nein.

**KI-Einsatz:**
- Wofür: Nachmessen im Browser, Ursache, Änderung, Test mit Gegenprobe, Doku.
- Selbst geprüft/angepasst: Gegenprobe mit der alten Beschriftung gesehen (E2E rot: 425,8 statt mindestens 447,5 px).

**Getestet:** Prettier und lint auf den geänderten Dateien, `npx tsc -b`, `npm test` 1706 grün (beide Zeitzonen), `npm run e2e:fake -- e2e/calendar.spec.ts` 3 von 3, `npm run manual:pdf` 20 Seiten.

**Nächste Schritte:**
- Julian: Kriterium 3 nach der Checkliste in TASKS.md, danach `Fixes INT-41`, PR.

---

## 2026-11-05 · Julian · INT-29 (Netzwerk-Regel: Standort-Pop-up, Header, Vorlauf im Zeitplan)

**Dauer:** ca. 5 h · **Branch:** aj8725/int-29-netzwerk-regel-als-pop-up-simulation-standortwahl-und (auf INT-97, a80279c) · **Commits/PR:** „Fixes INT-29“, lokal, noch nicht gepusht, kein PR
**KI:** Claude Code (Opus 5.5)

**Ziel:** INT-29 vollständig umsetzen: Standort-Dialog „Wo bist du gerade?“ als Simulation nach dem Anmelden und über den Header, Wahl als Header `X-Simulated-Location` an das Backend, das den frühesten Beginn rechnet, Anzeige und Grund in Buchungsdialog und Zeitplan, Hinweis für den Bericht.

**Gemacht:**
- Backend: `booking/SimulatedLocation` (Header lesen, `remote` ohne Header, 400 bei ungültigem Wert, Vorrang vor dem veralteten Body-Feld `networkBuildingId`), `booking/LeadTime` (Regel und Meldung mit frühester Uhrzeit in Wiener Zeit und Grund), `BookingController`/`BookingService.create` mit Standort, Swagger (Header beschrieben, Feld veraltet). CORS geprüft: nicht konfiguriert, gleiche Herkunft über Proxy, nichts zu ändern. Unit-Tests: `SimulatedLocationTest`, `LeadTimeTest`, `BookingControllerLocationTest` (`@WebMvcTest`).
- Frontend: `booking/LocationSheet` (Dialog mit Schild „Simulation“, `ui/Radio` je Wahl mit Folge), `booking/LocationControl` im Header (fragt beim Start, solange nichts gewählt ist; Stecknadel mit Text, bei Admins Text erst ab 1280 px), Header an jeder Anfrage (`api/client.ts`), Buchungsdialog mit Zeile „Standort (Simulation)“ und „Ändern“ (Standort-Dialog über dem Buchungsdialog, `Sheet nested`), Vorschlag aus „Jetzt buchen“ rückt mit dem Standort nach (`followProposal`), Zeitpläne (Raumseite, Belegung) mit „erst ab … buchbar“ (`slots.ts` Zustand `tooSoon`, Punkte `lead-dots`, Satz mit Beginn und Grund, Liste ohne „Buchen“). Neue Bausteine `ui/Radio`, `ui/SimulationBadge`, in `/ui` zu sehen.
- Ersatz-Backend und Vitest-Ersatz werten den Header wie das Backend aus; E2E-Helfer `signIn`/`signInWithForm` legen „nicht im MCI-Netz“ vorab ab (`{ location: 'ask' }` für den Dialog); neu `e2e/location.spec.ts`; `room-booking.spec.ts`, `keyboard.spec.ts`, App-Tests angepasst.
- Doku: Manual (Abschnitt „Wo du gerade bist (Standort)“ statt Platzhalter), ADR-006 (Umgesetzt, Ausblick IP-Bereiche für den Bericht), CLAUDE.md (Entscheidung Header statt Body-Feld), `docs/design/README.md`, `tokens.md`, README, Screenreader-Checkliste, Demo „ohne Maus“, TASKS.md (INT-29 und Hinweise bei INT-24, INT-27, INT-32, INT-34, INT-51, INT-52, INT-53).

**Entscheidungen:**
- Vorgaben aus Linear INT-29 und der Entscheidung vom 21.10. umgesetzt (Header `X-Simulated-Location`, ohne Wahl „nicht im MCI-Netz“, Wahl im Tab). In CLAUDE.md eingetragen: ja (API-Vertrag: Header statt Body-Feld, Feld veraltet).
- Vorschläge der KI, bitte im Review bestätigen (Liste in TASKS.md bei INT-29): Titel „Standort“ mit der Frage als `legend`; `Sheet` mit „Abbrechen“/„Übernehmen“; Header an jeder Anfrage, auch an die Türanzeige; ungültiger oder leerer Header immer 400, ohne Rückfall auf das Feld; Zeitpläne ab `proposedStart` (eine Minute Luft); Gehzeiten der Belegung aus der Raumsuche; Text des Standorts bei Admins erst ab 1280 px; im Header nur „MCI I“.

**Probleme / Erkenntnisse:**
- Ein Modal beim Start verdeckt in Tests jede Seite: Radix setzt `aria-hidden` auf den Rest, `getByRole` findet dann nichts. Lösung über die Test-Helfer (vorab „none“), nicht über einen Schalter in der App.
- React reicht Ereignisse durch Portale weiter: Der Standort-Dialog im Buchungsdialog hätte mit „Übernehmen“ auch das Formular des Buchungsdialogs abgeschickt. Er liegt deshalb außerhalb des `<form>` und stoppt sein `submit`; ein Test hält das fest.
- Ein zweites Sheet über einem ersten blieb ohne Abdunkelung (beide Ebenen z 40/50); `nested` hebt das obere an.
- Der Text des Standorts im Header ließ ihn bei Admins (vier Navigationseinträge) bei 768 und 1024 px seitlich scrollen (`long-names.spec.ts`).
- Playwrights `page.clock.install` hält Animationen von `motion` an (Sheets bleiben unsichtbar, Ausblenden endet nie); für Bilder mit fester Uhr `setFixedTime` wie die E2E-Tests und in der App navigieren.
- E2E „Einchecken mit Countdown …“ ist schon auf a80279c instabil (volle Läufe rot), nicht von INT-29; Notiz bei INT-32.

**KI-Einsatz:**
- Wofür: Code lesen, Umsetzung Backend und Frontend, Tests mit Gegenproben, Prüfskript für das Ersatz-Backend, Sichtprüfung per Playwright (Bilder bei 1280 und 375 px, Kontrastmodus) mit Korrekturen, Doku.
- Selbst geprüft/angepasst: Vorgaben aus der Story; Bilder angesehen und daraus vier Korrekturen; Annahmen oben offen gelassen.

**Getestet:** Backend: `./mvnw -o test-compile` grün, alle 80 Tests ohne Docker grün (31 neu), Gegenprobe Vorrang Body vor Header rot. Frontend: Prettier (geänderte Dateien), lint, `tsc -b`, `npm test` 1696 grün (vorher 1620), build, `check:contrast`; Gegenproben (ohne `tooSoon`, ohne Header, ohne Nachrücken, ohne Pop-up) rot. `npm run e2e:fake`: 55 Tests, 54 grün, 1 rot (Einchecken, siehe oben; auf a80279c ebenso). Ersatz-Backend: Prüfskript 10/10. Nicht getestet: echtes Backend und Docker-Stack (Integrationstests kompilieren nur), Swagger-UI, Screenreader, echte Handys, Safari/iOS, Firefox, Demo „ohne Maus“ nicht nachgespielt.

**Nacharbeit aus der Prüfung (05.11., danach):** Drei Prüfungen (Gestaltung, Logik, Code) meldeten 19 Befunde; jeder nachgestellt, 18 behoben (CR-4 zum Teil), CR-8 nur notiert (Einzelheiten in TASKS.md bei INT-29):
- Header: langer Gebäudename gekürzt auf 9 rem statt seitlich zu scrollen (G1); bei Admins zwischen 1024 und 1279 px engere Abstände, „Admin Demo“ wieder ganz (G2).
- Eine Zahl für den frühesten Beginn: Hinweis und Meldung im Buchungsdialog und „frühestens ab“ auf der Raumseite nennen `proposedStart` wie der Zeitplan (G3); vor der Öffnung kein Satz zum Vorlauf, der eine Zeit davor nennt (L2); kurz vor Schluss „an diesem Tag nicht mehr buchbar“ statt „erst ab 22:30“ (L3).
- Standort: nach einer abgelaufenen Sitzung fragt der Dialog neu, statt die Wahl der vorigen Person zu übernehmen (L1); Wahl bleibt, wenn nur das Schreiben in den sessionStorage scheitert (L4); Fokus nach „Erneut laden“ auf der gewählten Wahl (G6).
- Bausteine: `Radio` wie `Checkbox` mit dem Feld über der ganzen Zeile, damit die Zeile samt Hinweis über der Fußzeile bleibt (CR-2), Hinweise brechen lange Namen um (G4); jedes `Sheet` scrollt bei sehr wenig Höhe als Ganzes (G5, Variante `low:`).
- Backend: `BookingServiceLocationTest` bringt den Standort durch den echten Dienst bis zur Regel (CR-1); „1 Minute“ statt „1 Minuten“ (CR-3). Drift-Test für Header und Meldungen zwischen Java, `network.ts` und beiden Ersatz-Backends (L5).
- Aufgeräumt: eine Abfrage `buildingsQuery`, `effectiveNetworkBuildingId`, `spontaneousEnd` für „Jetzt buchen“ und das Nachrücken (CR-4, CR-5); Testfall „noch keine Gebäude bekannt“ (CR-7). CLAUDE.md trennt die Vorgabe aus Linear vom Vorschlag der KI (400, Rückfall, jede Anfrage) und führt diesen unter „Offene Fragen“ (CR-6).
- Nur notiert: Header aus dem Cache von React Query statt aus `rememberActiveBuildings` (CR-4, Rest: `api/client.ts` kennt den `QueryClient` nicht, beide Quellen füllt dieselbe Antwort); Commit-Nachrichten „Fixes“ statt „Part of“ in den ersten beiden Commits (CR-8; vor dem Push umbenannt, siehe unten).
- Getestet: Backend 275 Tests, alle 85 ohne Docker grün (5 neu), 190 nur ohne Docker rot, 0 Failures; Gegenproben rot. Frontend lint, `tsc -b`, `npm test` 1726 grün (vorher 1696), build, `check:contrast`, Prettier (Code); Vitest-Gegenproben je Befund rot. `npm run e2e:fake`: 61 Tests, 60 grün, 1 rot (wieder „Einchecken mit Countdown …“, INT-32); die 6 neuen E2E-Tests mit dem alten Stand rot. Sichtprüfung per Playwright (Header bei fünf Breiten, Standort-Dialog normal, Kontrastmodus, 400 % Zoom). Nicht getestet: echtes Backend mit Docker, Integrationstest mit Header, Screenreader, echte Handys, Safari/iOS, Firefox.
- KI: Claude Code (Opus 5.5): Befunde nachgestellt (Messung im Browser, Mutationen), behoben, Tests mit Gegenproben, Doku. Selbst geprüft: Bilder des Headers und des Standort-Dialogs angesehen.

**Eigene Prüfung im Browser (05.11. abends, Julian mit KI):** `dev:fake` mit echter Uhr um 21:30, Lena, 1280 und 375 px.
- Gefunden und behoben: Standortwechsel im Buchungsdialog am Abend rückte den Vorschlag hinter Schluss (22:45 bis 23:45 mit Fehler zur Öffnungszeit); jetzt bleibt die Zeit, und das Feld nennt den frühesten Beginn (`followProposal` gibt `null`; kurz vor Schluss endet der Vorschlag mit dem Schluss).
- Gefunden und behoben (seit INT-27): „Buchen“ in der Raumliste schlug abends außerhalb des MCI-Netzes 22:45 bis 23:45 vor; jetzt der nächste Tag ab 08:00 (`firstFreeHour`).
- Rest aus der Endprüfung: `network.ts` nimmt nur IDs nach dem Muster des Backends an.
- In Ordnung: Dialog nach dem Anmelden, Header mit Stecknadel, verschachtelter Dialog mit Abdunkelung, Raumseite kurz vor Schluss („buchbar ab 22:45 … nur bis 22:00 offen“, „Jetzt buchen“ aus), Handy.
- Getestet: lint, `tsc -b`, Prettier, `npm test` 1734 grün (+8), `npm run e2e:fake` 60 von 61 (nur „Einchecken mit Countdown …“, wie auf a80279c). Commits vor dem Push in „Part of INT-29“ umbenannt, der letzte heißt „Fixes INT-29“ (CR-8).
- KI: Claude Code (Opus 5.5): Prüfung im Browser, Korrekturen mit Tests. Selbst geprüft: Ablauf im Browser angesehen.

**Nächste Schritte:**
- Team: PR prüfen (nach PR #41), Annahmen bestätigen.
- Josef: veraltetes Feld `networkBuildingId` mit den Integrationstests entfernen, Integrationstest mit Header (Notiz bei INT-24/INT-29).
- INT-34: beim Merge die Glocke neben den Standort setzen und den Header am Handy prüfen.

---

## 2026-11-07 · Julian · INT-25 (Alternativvorschläge bei Konflikt: Backend, Endpoint, Buchungsdialog)

**Dauer:** ca. 4 h, Nacharbeit ca. 3 h, abends ca. 1 h · **Branch:** aj8725/int-25-backend-alternativvorschlage-bei-konflikt-zeit (auf INT-29, b4f4fe1) · **Commits/PR:** zwei „Part of INT-25“, dazu die Nacharbeit (zuerst als „Fixes INT-25“, am Abend in „Part of INT-25“ umbenannt), „Part of INT-27“ und zum Schluss „Fixes INT-25: Nacharbeit (stabiler E2E-Test, Doku)“; lokal, noch nicht gepusht, kein PR
**KI:** Claude Code (Opus 5.5)

**Ziel:** INT-25 umsetzen: Bei 409 `ROOM_TAKEN` bis zu drei Vorschläge je Gruppe (gleicher Raum zu anderer Zeit, ähnlicher Raum, größerer Raum), derselbe Inhalt über `GET /api/v1/bookings/alternatives`, native SQL, jeder Vorschlag besteht die Regeln von `POST /bookings`; dazu die Anbindung im Buchungsdialog, auf die INT-27 gewartet hat.

**Gemacht:**
- Backend: `booking/BookingRules` (Regeln ohne Datenbank, von `BookingService.create` und der Auswahl geteilt), `AlternativesRepository` (native SQL: Räume des Gebäudes mit Tags, Plätzen, Gehzeit, Flags, Öffnungszeit des Wochentags; Buchungen, die sie am Tag halten), `AlternativeSelection` (Auswahl in Java), `BookingAlternativesService`, `BookingAlternatives` (DTO), `AlternativesQuery` (Parameter mit deutschen 400ern), `GET /bookings/alternatives` im `BookingController`; die 409 `ROOM_TAKEN` bekommt `alternatives` im Controller nach dem Rollback (`BookingConflictException.withAlternatives`, `BookingExceptionHandler`). Swagger beschrieben.
- Tests Backend: `AlternativeSelectionTest` über die gemeinsamen Fälle `src/test/resources/booking/alternatives-cases.json` (13 Fälle: jede Kategorie, jede Regel, Zeitumstellung, Mitternacht), `BookingRulesTest`, `BookingAlternativesServiceTest`, `BookingControllerAlternativesTest` (`@WebMvcTest`); `BookingAlternativesIntegrationTest` gegen die Demo-Daten mit Zeitmessung (kompiliert, läuft hier nicht).
- Frontend: `api/bookings.ts` (`BookingAlternatives`, `fetchAlternatives`, `conflictAlternatives`, `isBookingAlternatives`, Schlüssel `bookingKeys.alternatives`), `BookingAlternatives` mit Räumen als Zeilen-Schaltflächen und Beschreibung je Gruppe, `BookingForm` (Vorschläge aus der 409 im Cache, sonst entprellt über den Endpoint; `fromServer` lässt weg, was der Dialog anders sieht; Rückfall `otherTimes`), `BookingSheet` (Wechsel in einen anderen Raum, Fokus auf „Buchen“, Ansage), `lib/useDebouncedValue`.
- Ersatz-Backends: neues Modul `e2e/fake-api/alternatives.cjs` (wie `door.cjs` aus INT-36, in `server.cjs` per Spread eingehängt), Vitest-Ersatz `src/test/fakeApi.ts` (`selectAlternatives`, Route, 409); Drift-Test `src/booking/alternatives.backend.test.mjs` lässt beide auf die Fälle aus dem Backend los.
- Tests Frontend: `api/bookings.test.ts` (+2), `BookingSheet.test.tsx` (+4, 1 angepasst), E2E `room-booking.spec.ts` (Konflikt mit den Vorschlägen des Servers, neu: größerer Raum, Wechsel, Buchung mit Tür-PIN, je axe).
- Doku: TASKS.md (INT-25, Hinweise bei INT-24 und INT-27), CLAUDE.md („Getroffene Entscheidungen“ mit dem Vorschlag der KI, „Offene Fragen“), `docs/manual/nutzer.md` (neuer Abschnitt „Wenn die Zeit schon gebucht ist“), `docs/manual/README.md` (geplantes Bild), `docs/design/README.md` (Stand, BookingSheet, Wo liegt was), README (Ersatz-Backend, E2E-Tabelle).

**Entscheidungen:**
- Vorgaben aus Linear INT-25 umgesetzt (drei Gruppen, je 3, Endpoint, native SQL, Regeln). In CLAUDE.md eingetragen: ja, als Vorgabe plus „Vorschlag der KI, noch offen“.
- Vorschläge der KI, bitte im Review bestätigen (Liste in TASKS.md bei INT-25): (b) mindestens die Tags statt genau dieselben; ~~(c) erst ab 3 Plätzen mehr, damit (b) und (c) sich nicht überschneiden~~ (ersetzt in der Nacharbeit: mehr Plätze und nicht schon ähnlich nach (b), mit `missingTags`); ~~keine Vorschläge bei `LIMIT_REACHED`~~ (ersetzt in der Nacharbeit: die 409 trägt die anderen Zeiten, die Raumgruppen sind leer); 400 der Vorschau nur bei unmöglicher Wunschzeit; Vorschläge im Controller nach dem Rollback; ~~letzter Commit „Part of INT-25“, weil die 300 ms ohne Datenbank nicht belegt sind~~ (ersetzt in der Nacharbeit: gegen eine lokale PostgreSQL 17 belegt; der letzte Commit heißt „Fixes INT-25“).

**Probleme / Erkenntnisse:**
- Nach der Verletzung von `ex_booking_no_overlap` ist die Transaktion in PostgreSQL abgebrochen; die Vorschläge für die 409 lassen sich dort nicht mehr abfragen. Deshalb hängt der Controller sie nach dem Rollback an (eigene, lesende Transaktion), und eine scheiternde Suche macht aus der 409 keinen 500.
- Ein `@ControllerAdvice` mit Abhängigkeiten hätte jeden `@WebMvcTest` im Projekt (auch die aus dem PR von INT-36) gebrochen; der Controller ist der bessere Ort.
- Gegenproben zeigten zwei schwache Fälle in den gemeinsamen Fällen: Sortierung nach Gehzeit und Sortierung nach Name ergaben dieselbe Reihenfolge, und kein Fall lag so nah an Mitternacht, dass der Tag in UTC ein anderer ist. Namen umgestellt und einen Fall „kurz nach Mitternacht“ ergänzt; danach rot.
- Gegen das Ersatz-Backend rechnet der Server mit der echten Uhr, die Seite im E2E mit 09:50 am nächsten Werktag: Der Server schlägt 08:00 und 09:00 vor, die Seite lässt beides weg. Im E2E so festgehalten; im Betrieb zeigen beide Uhren dieselbe Zeit.
- Der Name einer Zeilen-Schaltfläche verlor in jsdom das Leerzeichen am Anfang eines `span` („Konferenz,20 Plätze“); das Leerzeichen steht jetzt zwischen den Elementen.

**KI-Einsatz:**
- Wofür: Code lesen, Umsetzung Backend und Frontend, gemeinsame Fälle für Backend und Ersatz-Backends, Tests mit Gegenproben (Skript, außerhalb des Repos), Prüfskript für das Ersatz-Backend, Sichtprüfung per Playwright mit Auswertung der Bilder, Doku.
- Selbst geprüft/angepasst: Erwartungen der gemeinsamen Fälle von Hand nachgerechnet, Bilder bei 1280, 375 und 320 px und im Kontrastmodus angesehen; daraus die Beschreibung von (b) („kürzeste Gehzeit zuerst“ statt „die nächsten zuerst“).

**Getestet:** Backend: `test-compile` grün; `./mvnw -o test` 322 Tests, alle 124 ohne Docker grün (39 neu), 198 nur ohne Docker rot (8 neu); einmal `KnxLightAdapterTest` unter Last rot, einzeln 3/3 grün. 24 Gegenproben rot (zwei erst nach schärferen Fällen). Frontend: lint, `tsc -b`, Prettier (geänderte Code-Dateien), `npm test` 1806 grün (vorher 1734), build, `check:contrast`; 15 Gegenproben in Vitest und 2 im E2E rot. `npm run e2e:fake`: 62 Tests, 61 grün, 1 rot (wieder „Einchecken mit Countdown …“). Prüfskript Ersatz-Backend 17/17. Sichtprüfung per Playwright (1280/375/320 px, Kontrastmodus). Nicht getestet: native SQL, Antwortzeit unter 300 ms, Integrationstests (Docker fehlt), Docker-Stack, Swagger-UI, Screenreader, echte Handys, Safari/iOS, Firefox.

**Nacharbeit aus der Prüfung (07.11., danach):** Drei Prüfungen (Gestaltung G1 bis G10, Logik L1 bis L5, Code C1 bis C6) meldeten 21 Befunde; jeder nachgestellt (Skripte, Browser, Mutationen), alle behoben (Einzelheiten in TASKS.md bei INT-25):
- Regel (c) und Ausstattung: „Größerer Raum“ heißt jetzt „mehr Plätze und nicht schon ähnlich“ (L1, G2); im Seed steht I-1.04 (8 Plätze, ohne Whiteboard) für I-0.12 (6) wieder in der Gruppe. Neues Feld `missingTags` je Raumvorschlag, die Zeile sagt „· ohne Whiteboard“ (G3). Backend (SQL lädt die Tag-Namen), beide Ersatz-Backends, zwei neue gemeinsame Fälle (auch C2: die Wunschzeit selbst ist kein Vorschlag, auch wenn sie frei ist), Integrationstest mit dem Seed.
- Limit: Die 409 `LIMIT_REACHED` trägt die Vorschläge (nur andere Zeiten, L3, Linear Kriterium 1); im Dialog stehen sie neben dem Hinweis. Ist die Zeit belegt und greift zugleich das Limit, steht der Hinweis mit „Meine Buchungen ansehen“, und die Raumgruppen nennen den Grund statt „kein Raum frei“ (G1).
- Zeitlimit: `apiFetch` verbindet ein eigenes Signal jetzt mit dem Zeitlimit (`AbortSignal.any`); vorher hing die Vorschau bei einem stummen Server für immer auf „werden gesucht“ (L2).
- Ansagen und Fokus: Der Satz nach einer 409 zählt, was nach dem Filter wirklich dasteht (L4, C4); „Buchen“ auf belegter Zeit nennt auch Räume (G8); nach dem Raumwechsel spricht nur das Formular, ein Satz mit der Vorschau (G7); verschwindet der fokussierte Vorschlag beim Abruf alle 15 s, geht der Fokus auf die Überschrift der Gruppe mit Ansage (G5).
- Darstellung: Beim Wechsel zwischen zwei belegten Zeiten fällt „Andere Möglichkeiten“ nicht mehr auf eine Zeile zusammen (Zeiten selbst gerechnet, bis der Server antwortet, G6); die Sätze mit den Links brechen um, ein langer Gebäudename ragt bei 320 px nicht mehr hinaus (G4, neuer E2E-Fall in `long-names.spec.ts`); Wortlaut „Mindestens dieselbe Ausstattung …“ und Handbuch angeglichen (G9); nach dem Wechsel sichtbar „Statt …, dort ist die Zeit belegt.“ mit „Zurück zu …“ (G10, Vorschlag der KI).
- Code: drei Tests gegen überlebende Mutationen (C1), der Standort im Entprell-Schlüssel war überflüssig und ist weg; Swagger mit Pflichtparametern, Typen und dem Schema der 409 (C3, `BookingApiDocsTest`); die Regeln von `POST /bookings` stehen in jedem Ersatz-Backend einmal (`e2e/fake-api/booking-rules.cjs`, Funktionen in `fakeApi.ts`), Anlegen und Auswahl nutzen dieselben (C5); der E2E-Test „Konflikt“ leitet die Erwartung aus der 409 ab statt eine von der Uhr verkürzte Liste festzuschreiben (C6). L5: Raum-ID über `Long.MAX_VALUE` in beiden Ersatz-Backends 400.
- Datenbank: Auf dem Rechner ist PostgreSQL 17 installiert. In einer Kopie des Backends ohne die Container-Bean liefen `BookingAlternativesIntegrationTest` (9) und auf dem Endstand alle 21 Klassen mit Datenbank (199 Tests, darunter die von INT-24 nach dem Umbau auf `BookingRules`) gegen einen eigenen Cluster: alle grün; Antwortzeit mit den Demo-Daten: langsamste von 10 Antworten 9 bis 10 ms. Damit ist Kriterium 3 belegt (PostgreSQL 17 statt 16, Locale C), der letzte Commit heißt „Fixes INT-25“ (am Abend in „Part of INT-25“ umbenannt, „Fixes“ trägt jetzt der Commit der Nacharbeit vom Abend, siehe unten).
- Getestet: Backend `test-compile` grün, `./mvnw -o test` 330 Tests, alle 131 ohne Docker grün (7 neu), die übrigen scheitern nur am fehlenden Docker; 8 Gegenproben in den Unit-Tests und 2 im Integrationstest gegen PostgreSQL rot. Frontend lint, `tsc -b`, Prettier (geänderte Code-Dateien), `npm test` 1846 grün (vorher 1806), build, `check:contrast`; 29 Gegenproben in Vitest rot (die unveränderte Fassung grün; zwei erst nach dem neuen Fall „Öffnungszeit einschließlich“), 3 im E2E rot. `npm run e2e:fake`: 63 Tests, 62 grün, rot nur „Einchecken mit Countdown …“ (bekannt). Prüfskript gegen das Ersatz-Backend 17/17; Nachstellung der Prüfung Gestaltung im Browser 10/10, dazu Wechsel und „Zurück zu …“ bei 1280, 375, 320 px und im Kontrastmodus (axe ohne Befund); daraus noch geändert: Abstand in „Zurück zu …“. Nicht getestet: Testcontainers mit PostgreSQL 16, Docker-Stack, Swagger-UI, Screenreader, echte Handys, Safari/iOS, Firefox.
- KI: Claude Code (Opus 5.5): Befunde nachgestellt, behoben, Tests mit Gegenproben, Integrationstests gegen eine lokale PostgreSQL, Doku. Selbst geprüft: Bilder der Sichtprüfung angesehen.

**Nacharbeit 07.11. abends (Folgepunkte der Endprüfung):** Die Endprüfung auf 0dc7275 nannte vier Folgepunkte, alle erledigt (Einzelheiten in TASKS.md bei INT-25 und INT-27):
- Instabiler E2E-Test: „Gebäudename mit 99 Zeichen: leere Raumgruppen nach 409 …“ (`long-names.spec.ts`) war in 1 von 2 vollen Läufen rot („apiResponse.json: Response has been disposed“ aus `renameMciOne`): Eine Abfrage, die zum Schluss noch lief, las ihre Antwort erst nach dem Schließen der Seite. Jetzt nimmt ein `afterEach` die Routen vorher weg (`page.unrouteAll({ behavior: 'ignoreErrors' })`). Gegenprobe: mit einer Abfrage zum Schluss und einer Pause im Handler ohne `unrouteAll` genau dieser Fehler, mit grün; danach `--repeat-each=10` 100 von 100 grün.
- INT-27 (eigener Commit „Part of INT-27“): Der E2E-Test „Buchen“ in `room-booking.spec.ts` geht nach der Bestätigung über die Navigation zu „Meine Buchungen“, Reiter „Kommend“: genau eine Zeile mit „Heute“, 10:00 bis 11:00, II-1.09 Teamraum, „Raum ist offen“ (OPEN, kein PIN), „Reserviert“, „Check-in 10:00 bis 10:05“. Die PIN-Zeile prüft der Test „ein größerer Raum aus den Alternativen …“ (III-0.02, DIGITAL): dieselben sechs Ziffern wie in der Bestätigung. Gegenproben: 3 Rückbauten in der Oberfläche (Zeile ohne Zutritt, PIN mit einer Ziffer weniger, falsches Ende), je die betroffenen Tests rot. TASKS.md bei INT-27: erledigt, offen, Empfehlung.
- Doku: In TASKS.md stimmt die Zahl von `AlternativeSelectionTest` (19 Tests: 16 gemeinsame Fälle und 3 Einzeltests, nicht 16); der gemeinsame Fall „(c) größerer Raum: mehr als 2 Plätze mehr, …“ heißt nach der geltenden Regel „… mehr Plätze als der Wunschraum und nicht schon ähnlich nach (b), …“ (Erwartung unverändert; Gegenprobe: (c) ohne „nicht schon ähnlich“ macht ihn rot); oben unter „Entscheidungen“ sind die Vorschläge von vor der Prüfung als ersetzt markiert.
- Commits: Der Commit der Nacharbeit hieß „Fixes INT-25“ und heißt jetzt „Part of INT-25“ (vor dem Push umbenannt, `git rebase` ohne Editor, Baum unverändert); „Fixes INT-25“ trägt nur der letzte Commit.
- Getestet: Backend `test-compile` grün, `./mvnw -o test` 330 Tests, alle 131 ohne Docker grün, die 199 mit Datenbank nur ohne Docker rot. Frontend lint, `tsc -b`, `npm test` 1846 grün, build, `check:contrast`, Prettier (die beiden E2E-Dateien). `npm run e2e:fake` voll zweimal: 62 von 63 (rot nur „Einchecken mit Countdown …“, bekannt) und 63 von 63. Nicht getestet: Testcontainers mit PostgreSQL 16, Docker-Stack und E2E gegen Compose, Swagger-UI, Screenreader, echte Handys, Safari/iOS, Firefox.
- Nur notiert: `holdTimelines` (`room-booking.spec.ts`), `timeline-phone.spec.ts` und die Bilder des Handbuchs holen Antworten genauso mit `route.fetch`; dort war nichts rot, geändert ist nichts.
- KI: Claude Code (Opus 5.5): Fehler nachgestellt und behoben, E2E-Prüfung für INT-27, Gegenproben, Doku, Commits umbenannt. Selbst geprüft: Meldungen der Gegenproben gelesen.

**Nächste Schritte:**
- Team: Annahmen zu INT-25 bestätigen (TASKS.md, CLAUDE.md „Offene Fragen“: Regel (c), `missingTags`, „Zurück zu …“), PR nach INT-29.
- Mit Docker einmal `./mvnw verify` (Testcontainers mit PostgreSQL 16 wie in CI); hier liefen die Integrationstests gegen PostgreSQL 17.
- ~~INT-27 mit dem Merge schließen, wenn das Team E2E „Meine Buchungen“ nach dem Buchen und den Lauf gegen Compose als Folgearbeit akzeptiert (Notiz bei INT-27).~~ Der E2E-Blick auf „Meine Buchungen“ ist erledigt (Nacharbeit 07.11. abends). Empfehlung: INT-27 mit dem Merge von INT-25 schließen, den Lauf gegen Compose im gemeinsamen Durchgang mit Docker machen.
## 2026-11-07 · Julian · INT-14 (Nutzerverwaltung durch Admin und Passwort ändern)

**Dauer:** ca. 6 h, Nacharbeit ca. 3 h, gemeinsamer Header ca. 3 h, Nacharbeit aus der Prüfung des Headers ca. 1,5 h, Abschluss ca. 4 h, Nacharbeit 08.11. morgens ca. 2 h, Rest 08.11. vormittags ca. 1 h, Rest 08.11. mittags ca. 0,5 h · **Branch:** aj8725/int-14-nutzerverwaltung-durch-admin-und-passwort · **Commits/PR:** 6467e9e (Part of INT-14, Backend), 7e42659 (Part of INT-14, Frontend, Ersatz-Backends, Doku; hieß vor dem Umbenennen f86ec6e „Fixes INT-14“), e2b74fb (Part of INT-14, Nacharbeit aus der Prüfung; hieß 2426aae „Fixes INT-14“), 11574de, f8cb7ff, 3b47340, 7539033 und e97f97e (Part of INT-14: ADR-019, INT-34 und INT-29 hereingeholt, Tests nachgezogen, gemeinsamer Header; vor dem Push 3d3d5e8, 5e5977b, a21222f, 2ef9bf4 und 9a2f736, e97f97e hieß davor 6995b59 „Fixes INT-14“), fd18ae8 (Part of INT-14: Nacharbeit aus der Prüfung des Headers; hieß e5e4e4b „Fixes INT-14“), gepusht bis fd18ae8; Abschluss 08.11.: 754b795, 7805215 (Part of INT-14), f86b8ee (Part of INT-53), 18bad9b (Part of INT-14: Abschluss …; vor dem Push von „Fixes“ in „Part of“ umbenannt, gleicher Inhalt); Nacharbeit 08.11. morgens: eaef60d, ca2c230, 5f9442d und 44da04f (Part of INT-14; 44da04f hieß vor dem Umbenennen 41649fd „Fixes INT-14: Nacharbeit (…)“, gleicher Inhalt); Rest 08.11. vormittags: a219f6d (Part of INT-14: Rest aus der Prüfung (Rückfrage bei großer Schrift, Schrift in den Messungen, Doku); hieß vor dem Umbenennen 6b8056a „Fixes INT-14“, gleicher Inhalt); Rest 08.11. mittags: als letzter Commit „Fixes INT-14: Rest aus der Prüfung der Runde 9 und dem vierten Probe-Merge (Merge-Hinweise, Offen, Doku)“, das einzige „Fixes INT-14“ des Branches; PR folgt
**KI:** Claude Code (Opus 5.5)

**Ziel:** Akzeptanzkriterien von INT-14: Admin legt Nutzer an, ändert die Rolle und deaktiviert (`/api/v1/admin/users`); Nutzer ändert das eigene Passwort; einfache Admin-Seite (Tabelle, Formular); deaktivierte Nutzer können sich nicht einloggen.

**Gemacht:**
- Backend (`identity`): `AdminUserController`/`UserAdminService` (Liste mit Suche, Rolle, Status, Seiten; anlegen; ändern inkl. neuem Passwort; kein DELETE), Schutzregeln `OWN_ACCOUNT` und `LAST_ADMIN` (409 mit `code`, Sperre auf allen aktiven Admins), `POST /api/v1/me/password` mit `PasswordPolicy`, neues Token in der Antwort.
- Lücke gefunden und geschlossen: Ein noch gültiges Token eines deaktivierten Kontos ging bis zu 12 h weiter durch, auch im Admin-Bereich (nur Buchen und Stornieren prüften `active`). Jetzt prüft der `JwtDecoder` das Konto bei jeder Anfrage (`AccountTokenValidator`, `AccountLookup` mit 30 s Gedächtnis, Claim `pwv` als Fingerabdruck des Passworts); neue Rolle und neues Passwort beenden damit ebenfalls die laufenden Sitzungen. ADR-019.
- Deaktivieren storniert die aktiven Buchungen der Person in derselben Transaktion (`UserDeactivated` → `BookingService.cancelAllActiveOf`), damit keine Tür-PINs eines deaktivierten Kontos gelten.
- Frontend: Verwaltung → „Nutzer“ (Liste mit Suche und Filtern in der Adresse, Sheet zum Anlegen und Bearbeiten mit „Passwort vorschlagen“, Rückfrage zum Deaktivieren mit der Zahl der stornierten Buchungen), Seite „Konto“ mit „Passwort ändern“, Header: Name und Rolle als Link zum Konto, darunter ein Zeichen der Person.
- Ersatz-Backends: `e2e/fake-api/users.cjs` (neues Modul, in `server.cjs` per Spread eingehängt; Token mit Rolle und Passwortstand), `src/test/fakeUsersApi.ts`.
- Tests: Backend 63 neu (Unit und `@WebMvcTest`), `UserAdminIntegrationTest` 9 (Testcontainers); Vitest 47 neu je Zeitzone; `e2e/users.spec.ts` 7 mit axe. Gegenproben siehe „Getestet“.
- Doku: TASKS.md (INT-14, Hinweise bei INT-12, INT-29, INT-34), CLAUDE.md (Rollenmodell, Datenmodell, Offene Fragen), ADR-019, Manual (`admin.md`, `nutzer.md`, zwei Bilder), `docs/design/README.md`.

**Entscheidungen:**
- Vorschläge der KI, umgesetzt, im Team bestätigen (CLAUDE.md „Offene Fragen“, TASKS.md „Annahmen“): Token gilt nur bei aktivem Konto mit gleicher Rolle und gleichem Passwort (neue Rolle = neu anmelden); Deaktivieren storniert laufende und künftige Buchungen; Passwortregel mindestens 10 Zeichen, höchstens 72 Byte, nicht die E-Mail; Admin setzt bei vergessenem Passwort ein neues und darf die E-Mail ändern. In CLAUDE.md eingetragen: als offene Fragen, nicht als getroffene Entscheidungen.

**Probleme / Erkenntnisse:**
- `LAST_ADMIN` ist nacheinander nicht erreichbar (wer fragt, ist selbst aktiver Admin), nur bei gleichzeitigen Anfragen; deshalb die Sperre auf allen aktiven Admins vor dem Konto selbst (sonst Deadlock statt 409).
- Bei einer Gegenprobe blieb eine Klasse aus der Probe im Build: Maven kompiliert nach dem Zurückkopieren einer Quelle mit altem Zeitstempel nicht neu. Quellen danach anfassen (`touch`).
- Ein Fokus-Test war zuerst grün, obwohl der Fokus nach dem Deaktivieren mit Filter „Nur aktive“ auf `body` fallen konnte: In jsdom kam die neue Liste vor dem Ende der Ausblendung. Der Test verzögert die Liste jetzt; die Seite wartet auf die neue Liste, bevor die Rückfrage schließt.
- jsx-a11y findet Text in einem `label` nur zwei Ebenen tief; die Radiogruppe „Rolle“ hat Name und Beschreibung deshalb direkt im `label`.
- Am Handy wird der Header eng: Bei 320 px bricht „Verwaltung“ um. INT-29 und INT-34 bringen weitere Zeichen dorthin; beim Merge im Team entscheiden.

**KI-Einsatz:**
- Wofür: Code lesen, Lücke beim Token finden, Umsetzung, Tests mit Gegenproben, Prüfung im Browser bei vier Breiten, Doku.
- Selbst geprüft/angepasst: noch offen, Julian liest vor dem Push gegen.

**Getestet:** Backend `./mvnw -o test`: 306 Tests, 107 grün, 199 Fehler nur wegen fehlendem Docker (21 Klassen mit Testcontainers, darunter der neue `UserAdminIntegrationTest`); die 63 neuen ohne Docker alle grün; 11 Gegenproben rot. Frontend: `npm run lint`, `npx tsc -b`, `npm run build`, `npm run check:contrast` grün; `npm test` 1714 grün (beide Zeitzonen); `npm run e2e:fake` 58 grün, 1 rot (bekannter INT-32-Test); `e2e/users.spec.ts` 7 grün; 14 Gegenproben Vitest und 3 E2E rot; Prettier auf allen geänderten Code-Dateien grün. Nicht getestet: Integrationstests mit Docker, echtes Backend im Browser, Docker Compose, Swagger-UI, mehrere Backend-Instanzen, Screenreader, echte Handys, Safari, Firefox, Silbentrennung im Header bei 320 px.

**Nacharbeit aus der Prüfung (07.11.):**
- Ziel: Die Befunde dreier Prüfungen (Gestaltung, Logik, Code; 21 Punkte) nachstellen, echte beheben, je mit einem Test, der vorher rot und danach grün ist.
- Ergebnis: Ein beendetes Token wurde nach dem Wiederaktivieren (oder einer Rolle hin und zurück) wieder gültig; jetzt trägt jedes Token den Sitzungsstand des Kontos (`sv`, Spalte `session_version`, Migration V8, ADR-019 ergänzt). „Deaktivieren“/„Aktivieren“ in der Liste setzte Rolle, E-Mail und Name eines anderen Admins zurück; jetzt eigene Endpoints nur für den Status (`POST …/deactivate`, `…/activate`), und das Formular schickt keinen Status mehr mit. Dazu: Wettlauf im Gedächtnis von `AccountLookup`, Filter und E-Mail-Regel der Ersatz-Backends wie Spring und Hibernate (dieselben 27 Adressen in Backend- und Frontend-Test), Test für abgelaufene Tokens, `LoginRequest` ohne Passwort im Log, berichtigte Beschreibung der Admin-Sperre. Oberfläche: Uhrzeit im Header am Handy erst ab 360 px (sonst brach „Buchungen“ im Wort um), Konto-Link mit Akzentbalken, Rahmen im Kontrastmodus und Zeichen ab 1024 px, Leerzeichen vor „Dein Konto“, eigene Rolle als Text, kein Link im eigenen Sheet (er verwarf Eingaben), Hinweis zur Rolle an jeder Option, „Deaktiviert lassen“, „Prüfe sie“. Teamfragen statt Änderung: Unternavigation am Handy (INT-36), „wer zuletzt speichert, gewinnt“ im Formular, Header nach INT-29/INT-34 (CLAUDE.md „Offene Fragen“).
- KI-Nutzung: Claude Code (Opus 5.5) hat jeden Befund nachgestellt (Tests, Proben im Browser), behoben, Gegenproben gefahren und die Doku nachgezogen. Zwei der eigenen neuen Tests waren bei der Gegenprobe aus dem falschen Grund grün und wurden schärfer.
- Getestet: Backend ohne Docker 80 Tests der INT-14-Klassen grün, `./mvnw -o test` gesamt 325 Tests, 124 grün, 201 Fehler nur wegen fehlendem Docker (dieselben 21 Klassen mit Testcontainers, 2 Tests mehr in `UserAdminIntegrationTest`); 12 Gegenproben rot. Frontend `npm run lint`, `npx tsc -b`, `npm run build`, `npm run check:contrast` grün; `npm test` 1786 grün in 128 Dateien (beide Zeitzonen, je Zone 36 neu: `users` 27, `passwordChange` 4, `useAuth` 2, `UsersPage` 3); `npm run e2e:fake` 66 grün (7 neu in `e2e/users.spec.ts`, der bekannte INT-32-Test lief diesmal ebenfalls grün; „scrollt nichts seitlich“ war in einem von drei Läufen der Datei unter Last einmal rot, allein und in den beiden anderen grün); Prettier auf allen geänderten Code-Dateien und ADR-019 grün, die übrigen Doku-Dateien ohne neue Abweichungen; 12 Gegenproben Vitest und 7 E2E rot. Im Browser bei 320 bis 375 px, 1280 px und im Kontrastmodus angesehen. Nicht getestet: Integrationstests und Migration V8 mit Docker, die neuen API-Tests in `e2e/users.spec.ts` gegen das echte Backend.

**Nacharbeit 07.11. abends (gemeinsamer Header, vor dem PR):**
- Ziel: Den Header so bauen, dass er mit INT-29 (Standort), INT-34 (Glocke, PR #44) und INT-14 (Konto) zusammen auf main passt, und INT-14 für das Review fertig machen. Auftrag von Julian; die Gestaltung ist ein Vorschlag seiner KI, das Team bestätigt sie im Review.
- Gemacht: ADR-018 dieses Branches in ADR-019 umbenannt (INT-41 kommt wegen Flyway V7 vor V8 und behält ADR-018), Kommentare zum Sitzungsstand (`JwtConfig`, `server.cjs`). INT-34 und danach INT-29 hereingeholt (`merge --no-ff`, rerere), Konflikte nur Ergänzungen, beide Seiten behalten; vier Tests nachgezogen, die erst zusammen scheitern. Vorher gemessen: 6 E2E-Tests rot, 5 davon am zu vollen Header. Dann der Header: rechts Standort, Glocke, Konto; „Abmelden“ auf der Seite „Konto“; am Handy neben dem Titel nur Uhr (ab 360 px), Glocke und Konto, der Standort ohne Schaltfläche, aber weiter mit Frage nach dem Anmelden (Fokus danach auf `#main`) und mit Abschnitt „Standort“ samt „Standort ändern“ auf „Konto“. Mit gemessenem Grund abgewichen: Abstände der Admins bei 768 bis 1023 px (Konto stand 10 px im Seitenrand), Titel in eigener Zeile bei großer Schrift (bei 150 % blieben ihm 82 px, bei 200 % 12 px), Schild „Simulation“ neben „Standort“ statt „(Simulation)“ im Titel (lief bei 200 % über den Rand), „Passwort ändern“ bricht bei 200 % um (lief 33 px über den Rand). Doku: CLAUDE.md (offene Frage INT-14 (3) als Vorschlag umgesetzt, mit verworfenen Alternativen), TASKS.md (INT-14 mit Zahlen und Merge-Reihenfolge, Hinweise bei INT-29 und INT-34), `docs/design/README.md`, Manual (`nutzer.md`, `admin.md`, Liste der Bilder mit altem Header in `docs/manual/README.md`), README (E2E-Tabelle).
- Entscheidungen: Vorschlag der KI, umgesetzt, im Team bestätigen (CLAUDE.md „Offene Fragen“, TASKS.md „Annahmen“ (11) bis (15)). In CLAUDE.md eingetragen: als offene Frage, die mit „Vorschlag umgesetzt“ geschlossen ist, nicht als getroffene Entscheidung.
- Probleme / Erkenntnisse: Eine Media Query in rem rechnet mit der Schriftgröße des Browsers, nicht mit der der Seite; die Schwellen im Header sind deshalb Container Queries auf den Header (`@container/header`). Chrome unter Windows trennt Deutsch hier nicht (`hyphens: auto` wirkt nicht), der Titel brach bei großer Schrift beliebig („Kont|o“). `dom-accessibility-api` (Vitest) verliert das Leerzeichen am Anfang eines `sr-only`-Spans im Namen („Standort(Simulation)“); das Leerzeichen steht jetzt davor. Ein voller E2E-Lauf, während eine Datei der App gespeichert wird, lässt Vite neu laden und einen Test scheitern.
- KI-Nutzung: Claude Code (Opus 5.5) hat zusammengeführt, gemessen (Playwright-Skript über 13 Breiten, beide Rollen, 150/200 % Schrift, langer Gebäudename), umgesetzt, Tests geschrieben und mit Gegenproben geprüft, die Seiten angesehen und die Doku nachgezogen.
- Getestet: Backend `./mvnw -o test` 361 Tests, 160 grün, 201 Fehler nur wegen fehlendem Docker (21 Klassen mit Testcontainers); Frontend `npm run lint`, `npx tsc -b`, `npm run build`, `npm run check:contrast` grün, `npm test` 2042 grün (beide Zeitzonen), `npm run e2e:fake` 88 Tests, 87 grün, 1 rot (bekannter INT-32-Test, auch vorher und allein rot); neu `e2e/header.spec.ts` (9); Gegenproben: Vitest 6, E2E 9, Backend 1, alle rot. Nicht getestet: echtes Backend, Docker Compose, Screenreader, echte Handys, Safari, Firefox, Kontrastmodus des Abschnitts „Standort“, Sprungziele unter dem höheren Header bei großer Schrift.

**Nacharbeit aus der Prüfung des Headers (Nacht zum 08.11.):**
- Ziel: Die Befunde dreier Prüfungen des gemeinsamen Headers (Gestaltung G1 bis G5, Logik L1 bis L4, Code C1 bis C6) nachstellen, echte beheben, je mit einem Test, der vorher rot und danach grün ist.
- Gemacht: G1, L1 und C1 waren derselbe Befund und echt: Bei vergrößerter Schrift ist der Header am Handy zwei Zeilen hoch, `scroll-padding-top` und die Toasts rechneten aber mit der Höhe einer Zeile; der Fokus beim Rückwärtsgehen, die Überschrift nach „Zeit wählen“ und Toasts lagen teils oder ganz darunter. Jetzt misst `Layout` die Höhe des Headers (`components/useHeightProperty`, `ResizeObserver`, Variable `--header-block`), `index.css` und `Toaster` nehmen sie. G2: Der Standort-Dialog sagt, wo man den Standort später ändert („Konto“, beim Buchen). C2: E2E-Test für die Schwellen am Handy (Titel neben Glocke und Konto, Uhr genau ab 360 px). L2: App-Test umbenannt, mit ausdrücklicher Prüfung „nicht auf Konto“. Doku: G3, G4 und C4 (`docs/design/README.md`, CLAUDE.md genauer), G5/C5 und L3 (Kommentare in `navigation.ts` und `booking/network.ts`), G5 und L4 (Manual), C3 (Merge-Hinweis in TASKS.md), C6 (dieser Eintrag: Kopf nachgezogen und ans Ende gestellt, nach INT-29 vom 05.11.). Den letzten Commit des Abends (6995b59 „Fixes INT-14: gemeinsamer Header …“) in „Part of INT-14“ umbenannt (damals 9a2f736, nach dem Umbenennen vor dem Push e97f97e, gleicher Inhalt; der Branch war nicht gepusht, nach dem Commit kam kein Merge-Commit), damit nur der Commit, der alle Kriterien abschließt, „Fixes“ heißt.
- Entscheidungen: Teamfragen statt Änderung (CLAUDE.md „Offene Fragen“): Header bei großer Schrift mitscrollen lassen statt fest oben? Ein sichtbares Zeichen für den Standort am Handy? Nur notiert (TASKS.md INT-14 „Offen“): Die Namen der Tab-Leiste brechen bei Admins mit vergrößerter Schrift im Wort um; eine nur in der Seite vergrößerte Schrift lässt den Header ab 768 px seitlich überlaufen (der Wechsel bei 768 px ist eine Media Query). In CLAUDE.md eingetragen: als offene Fragen.
- Probleme / Erkenntnisse: Ein E2E-Test, der mit der Taste Ende ans Seitenende geht und sofort mit Umschalt+Tab zurück, läuft dem weichen Scrollen von Chrome voraus: Der Fokus stand dann scheinbar unter dem Header, obwohl die App richtig scrollt. Der Test scrollt deshalb ohne Taste und wartet, bis die Lage des Fokus zwei Bilder lang gleich bleibt. Ab 768 px ist der Header 68 px hoch, nicht wie gerechnet 67 px (die Haarlinie liegt dort unter der Zeile); die Messung trifft auch das.
- KI-Nutzung: Claude Code (Opus 5.5) hat jeden Befund mit Playwright nachgestellt (Zahlen vorher und nachher in TASKS.md), behoben, Tests geschrieben, mit Gegenproben geprüft und die Doku nachgezogen.
- Getestet: Backend `./mvnw -o test` 361 Tests, 160 grün, 201 Fehler nur wegen fehlendem Docker (Backend nicht geändert); Frontend `npm run lint`, `npx tsc -b`, `npm run build`, `npm run check:contrast` grün, `npm test` 2048 grün (beide Zeitzonen, 3 neu je Zone), `npm run e2e:fake` 94 Tests, 93 grün, 1 rot (bekannter INT-32-Test), davon 6 neu in `e2e/header.spec.ts`; Gegenproben E2E 5 und Vitest 6, alle rot. Nicht getestet: Firefox mit „Nur Text zoomen“, Safari und echte Handys, Screenreader mit dem neuen Satz im Standort-Dialog, Schrift über 200 %.

**Abschluss 08.11. (große Schrift, Seitenbudget des Manuals, Doku):**
- Ziel: INT-14 abschließen: die eigenen Seiten („Nutzer“ mit Zeilen, Filtern, „Konto anlegen“, Formular und Rückfrage, dazu „Konto“) bei 320 px mit 150 und 200 % Schrift ohne seitliches Scrollen, ohne Abgeschnittenes und ohne Umbruch mitten im Wort; das Manual wieder auf höchstens 20 Seiten (INT-53), möglichst auch im Stand aller offenen Branches; Doku-Korrekturen aus dem Probe-Merge (Tab-Leiste, Unternavigation mit sechs Einträgen, `users.cjs` im README, Integrationsfixes, Commits nach dem Umbenennen). Auftrag von Julian.
- Gemacht: Vorher gemessen (Playwright, Schrift der Seite und Schriftgröße des Browsers, 13 Zustände): „Nutzer“ scrollte 101 bzw. 241 px seitlich, im Formular und in der Rückfrage brachen „bearbeiten“, „anlegen“, „deaktivieren?“ und weitere Wörter im Wort. `Button` `wrap` aus INT-41 übernommen (gleicher Inhalt), Zeile, Seite, Formular, Rückfrage und „Konto“ damit umgebaut; `Sheet` und `Dialog` lassen ihre Ränder am Handy nicht mit der Schrift wachsen, Sheet-Titel bei großer Schrift in eigener Zeile, Dialogtitel eine Stufe kleiner; `SubNav` bricht einen zu breiten Eintrag zwischen den Wörtern um. Danach in allen 52 Fällen 0 px und nur Umbrüche zwischen Wörtern oder am Bindestrich; bei 100 % Bild für Bild gleich. Neu 4 E2E-Tests in `e2e/users.spec.ts`. Manual: eigene Texte knapper, `admin-nutzer.png` und `nutzer-konto.png` als Ausschnitt (60 statt 96 mm und 54 statt 65 mm hoch); das reichte nicht (weiter 22 Seiten), deshalb im eigenen Commit „Part of INT-53“ das Layout in `scripts/manual-pdf.mjs` (Übersicht und „Für alle“ auf einer Seite, Ränder, Zeilenhöhe, Abstände): dieser Branch 20 Seiten, Probe-Merge aller Branches 21 statt 23. Beitrag je Branch gemessen und in TASKS.md (INT-14, INT-53) festgehalten. Doku: `docs/design/README.md`, CLAUDE.md, README, `docs/manual/README.md`, TASKS.md (INT-14, INT-36, INT-46, INT-53), dieser Eintrag (Commits mit den Hashes nach dem Umbenennen).
- Entscheidungen: Vorschläge der KI, umgesetzt, im Review bestätigen (TASKS.md INT-14, Annahmen (18) bis (22)): Dialogtitel bei sehr schmalem Dialog eine Stufe kleiner, Ränder wachsen am Handy nicht mit, Sheet-Titel in eigener Zeile, `wrap` aus INT-41 übernommen, Layout des PDF knapper. Teamfrage neu in CLAUDE.md „Offene Fragen“: Seitenbudget des Manuals (21 Seiten mit allen Branches, nach dem Freeze kommen Bilder dazu). In CLAUDE.md eingetragen: als offene Frage, nicht als getroffene Entscheidung.
- Probleme / Erkenntnisse: Chrome und WebKit von Playwright trennen Deutsch auch mit `hyphens: auto` nicht; Wörter passen deshalb ohne Trennung (Ränder, eigene Zeile, kleinere Stufe), `hyphens-auto` ist nur Zugabe für Browser, die trennen. `wrap-anywhere` vererbt sich: In der Zeile machte es die Schaltflächen schmal genug für eine Zeile, mit „Deaktivie|ren“; `wrap-normal` am Behälter der Schaltflächen. Seiten des Manuals sind ein Stufenmaß: Große Bilder rutschen ganz auf die nächste Seite, gekürzter Text allein spart oft keine Seite (−146 mm in INT-14, weiter 22 Seiten). `MM_PER_PX` blieb unangetastet, weil INT-91 direkt darunter `DIAGRAM_MM` einfügt. Mit nur in der Seite vergrößerter Schrift greift die Variante `low:` der Sheets nicht (Media Query): bei 200 % bleiben dem Formular 43 px; als Notiz für INT-46.
- KI-Nutzung: Claude Code (Opus 5.5) hat gemessen (Prüfskripte mit Playwright für große Schrift, Tab-Leiste in Schritten von 1 %, Höhe des Manuals je Branch, Seitenbilder des PDF), umgesetzt, Tests geschrieben und mit Gegenproben geprüft, das Manual gekürzt und die Doku nachgezogen. Selbst geprüft: Seitenbilder bei 150/200 % und die geänderten Seiten des PDF angesehen.
- Getestet: Backend `./mvnw -o -q test-compile` grün, `./mvnw -o test` 361 Tests, 160 grün, 201 Fehler nur wegen fehlendem Docker, 0 Failures; alle 21 Integrationsklassen (201 Tests) lokal gegen PostgreSQL 17.11 statt Testcontainers mit PostgreSQL 16 wie in der CI: 200 grün auf Anhieb, `FacilityIntegrationTest` zählte wegen der Token-Prüfung von INT-14 ein Statement mehr (Konto beim ersten Aufruf gelesen), Test wärmt jetzt vorher an, Grenze unverändert, 14 von 14 grün, Gegenprobe ohne `@EntityGraph` rot (29 Statements). Frontend `npm run lint`, `npx tsc -b`, `npm run build`, `npm run check:contrast` grün, Prettier auf geänderten Code-Dateien grün, `npm test` 2056 grün (beide Zeitzonen), `npm run e2e:fake` 98 von 98 grün (4 neu), `npm run manual:pdf` 20 Seiten (Probe-Merge 21); 12 Gegenproben E2E rot. Nicht getestet: Silbentrennung in Browsern mit deutschem Wörterbuch, Firefox „Nur Text zoomen“, echte Handys, Screenreader, die übrigen Sheets und Dialoge bei großer Schrift einzeln, Testcontainers mit PostgreSQL 16, echtes Backend im Browser, Docker Compose.

**Nacharbeit 08.11. morgens (Befunde der unabhängigen Prüfung der Runde 7):**
- Ziel: Die fünf Befunde der Prüfung nachstellen und beheben: Auswahlfelder auf „Nutzer“ schneiden bei großer Schrift ihren Text ab, „Abmelden“ ragt bei 320 px und 200 % über die Spalte, der Titel im Header bricht im Wort um, zwei Fokus-Tests sind unter Last rot, Doku. Ziel bei 320 bis 414 px bis 200 % Schrift: kein abgeschnittener Text, nichts über der Spalte, Umbruch nur zwischen Wörtern oder mit Strich. Auftrag von Julian.
- Gemacht: Erst gemessen (Playwright mit Chrome gegen das Ersatz-Backend, Schrift der Seite und des Browsers): Auswahlfelder in 55 von 1.176 Messungen abgeschnitten („Mitarbeiten“, „Nur deaktiv“), „Abmelden“ bis x = 319 in einer Spalte bis 288, dazu neu gefunden: „Filter zurücksetzen“ zog alle Felder 20 px in den Seitenrand, „Deaktivieren“ lief in Zeile und Rückfrage in den Innenabstand. `SelectField`: Innenabstand und Pfeil wachsen am Handy nicht mit der Schrift, unter 9 rem Breite Text eine Stufe kleiner (nie unter 16 px). „Status“ mit „Aktiv“ und „Deaktiviert“. Filter in einem Container mit `grid-cols-1`, nebeneinander ab 40 bzw. 58 rem. Innenabstand höchstens 6,25 % der Breite an „Filter zurücksetzen“, „Abmelden“ (dazu `wrap`), den Schaltflächen der Zeile und der Rückfrage. Titel im Header: auf diesem Branch in 31.152 Messungen kein Umbruch im Wort (die Zahlen aus INT-46 sind vom alten Header auf a80279c); trotzdem Silben als weiche Trennstriche in `components/headerTitle.ts` (Reserve, wie die Tab-Leiste in INT-46) und jedes Wort in einem eigenen Kasten, damit Titel aus mehreren Wörtern zuerst zwischen den Wörtern umbrechen. Fokus-Tests warten nach dem Schließen 5 statt 1 s. Nachher 0 von 1.176 und 0 von 168, Titel unverändert ohne Befund, bei 100 % Bild für Bild gleich bis auf den neuen Wert „Aktiv“. Doku: TASKS.md (INT-14, Notiz bei INT-46), `docs/design/README.md`, dieser Teil.
- Entscheidungen: Vorschläge der KI, umgesetzt, im Review bestätigen (TASKS.md INT-14, Annahmen (23) bis (27)): kürzere Werte für „Status“, kleinere Stufe im schmalen Auswahlfeld, Innenabstände wachsen am Handy nicht mit, Silben im Titel als Reserve, Filter nebeneinander erst ab einer Breite in rem. In CLAUDE.md eingetragen: nein (keine Teamfrage neu).
- Probleme / Erkenntnisse: Ein natives Auswahlfeld bricht nicht um; was nicht passt, schneidet es am Innenabstand ab, und die Abstände in rem wachsen mit der Schrift (bei 200 % 104 px von 256 px). „Mitarbeitende“ passt bei 320 px und 200 % nur in der kleineren Stufe. Eine automatische Spalte im Raster nimmt die Mindestbreite ihres breitesten Inhalts, auch wenn die Seite dadurch über ihren Rand hinaus wächst; `grid-cols-1` hält sie. `wrap` hilft einem einzelnen Wort nicht, es läuft dann in den Innenabstand. Mit weichen Trennstrichen ohne Kasten je Wort trennt der Browser „Alle Bu-|chungen“ schon bei 100 %, statt zwischen den Wörtern umzubrechen. Nach einem Trennstrich meldet Chrome für den ersten Buchstaben der neuen Zeile zwei Rechtecke (auch die Stelle des Strichs); Messungen nehmen das letzte.
- KI-Nutzung: Claude Code (Opus 5.5) hat jeden Befund mit Prüfskripten nachgestellt (Auswahlfelder je Wert, Spalte von „Konto“, Titel in Schritten von 1 %), umgesetzt, Tests geschrieben und mit Gegenproben geprüft, die Seiten bei 200 % und bei 100 % (Bildvergleich) angesehen und die Doku nachgezogen.
- Getestet: Backend unverändert, `./mvnw -o -q test-compile` grün. Frontend `npm run lint`, `npx tsc -b`, `npm run build`, `npm run check:contrast` grün, Prettier auf geänderten Code-Dateien grün, `npm test` 2114 grün in 154 Dateien (beide Zeitzonen), `npm run e2e:fake` 100 von 100 grün (2 neu), `npm run manual:pdf` 20 Seiten; `UsersPage.test.tsx` fünfmal neben zwei vollen `npm test` grün (vorher einmal rot in fünf); Gegenproben E2E 13 und Vitest 4, alle rot; Bildvergleich bei 100 % auf 5 Breiten (90 Bilder): gleich bis auf den Wert im Feld „Status“. Nicht getestet: echte Handys, Safari, Firefox, Screenreader, Schrift über 200 % (außer dem Titel bei 250 %), Kontrastmodus der geänderten Felder, echtes Backend und Docker Compose.

**Rest 08.11. vormittags (Prüfung der Runde 8 und dritter Probe-Merge):**
- Ziel: Die übrigen Befunde der unabhängigen Prüfung der Runde 8 und die Notizen aus dem dritten Probe-Merge aller offenen Branches zu INT-14 nachstellen, echte beheben, falsche mit Grund ablehnen, Merge-Hinweise eintragen. Auftrag von Julian.
- Gemacht: Rückfrage „deaktivieren?“: nachgestellt in Schritten von 1 px (320 bis 430 px, 100 bis 200 % Schrift, mit und ohne Kontrastmodus): „deaktivieren|?“ in 12 bzw. 13 von 1.776 Messungen, immer knapp über der Schwelle der kleineren Titelstufe (9 rem; das Wort braucht 9,06 rem). Schwelle in `ui/Dialog` auf 10 rem, danach 0; neu 2 E2E-Tests, die jede Breite prüfen. Die roten Tests aus dem Probe-Merge (Titel „Buchunge|n“ bei 360 px, „Konto bearbeite|n“, „Alle Konten“ abgeschnitten) kamen aus dem Probe-Merge selbst: Vite lieferte dort die Schrift nicht aus (`node_modules` als Verknüpfung außerhalb des Ordners), alles stand in der Systemschrift; mit blockierter Schrift hier dieselben Zahlen (Titel 131 px, Uhr 57 px). Die Tests mit Messungen warten jetzt auf die Schrift und melden, wenn sie fehlt (`e2e/support/fonts.ts`). „Alle Konten“ ist seit der Nacharbeit morgens nicht mehr abgeschnitten (auch in Schritten von 1 px: 0 von 16.317 je Weg). Lücke im Test: neuer E2E-Test bei 250 % Schrift, der ohne `grid-cols-1` rot wird. Doku: „abends“ in „morgens“ für die Nacharbeit (Commits 07:50 bis 07:58), 41649fd in „Part of INT-14“ umbenannt (jetzt 44da04f), Seitenzahl im Stand aller Branches 22 statt 21, Merge-Hinweise (10) Satz zur Tab-Leiste nach INT-46 und (11) WebMvc-Tests von INT-93, Bestätigung von (1) bis (4) aus dem Probe-Merge, Notiz bei INT-46 (Raumdetails, „Seite nicht gefunden“ und „Kein Zugriff“ scrollen bei 200 %; Änderungen dafür stehen auf dem Branch von INT-46).
- Entscheidungen: Vorschläge der KI, umgesetzt, im Review bestätigen (TASKS.md INT-14, Annahmen (28) und (29)): Dialogtitel schon unter 10 rem eine Stufe kleiner, E2E-Messungen verlangen die Schrift der App. Abgelehnt mit Grund: die roten Tests aus dem Probe-Merge (Umgebung, nicht Branch). In CLAUDE.md eingetragen: nur die neue Seitenzahl in der offenen Frage zu INT-53.
- Probleme / Erkenntnisse: Eine Schwelle in rem knapp unter dem Platzbedarf des längsten Worts trifft auf jeder Schriftgröße ein schmales Band von Breiten (hier 2 px); Messungen an wenigen Breiten (320, 375, 414 px) sehen das nicht, erst Schritte von 1 px. Der Rahmen im Kontrastmodus verschiebt das Band um 2 px. Vite liefert aus einem verknüpften `node_modules` außerhalb des Projekts keine Dateien aus (`server.fs.allow`); JavaScript läuft trotzdem, nur die Schrift fehlt, und die Tests meldeten Umbrüche statt der fehlenden Schrift.
- KI-Nutzung: Claude Code (Opus 5.5) hat die Befunde mit Prüfskripten nachgestellt (Rückfragen, Sheets, Auswahlfelder, Seiten in Schritten von 1 px; Lauf mit blockierter Schrift; Logs des Probe-Merge gelesen), umgesetzt, Tests geschrieben, mit Gegenproben geprüft und die Doku nachgezogen.
- Getestet: Backend nicht geändert. Frontend `npm run lint`, `npx tsc -b`, `npm run build`, `npm run check:contrast` grün, Prettier auf geänderten Code-Dateien grün, `npm test` 2114 grün in 154 Dateien (beide Zeitzonen), `npm run e2e:fake` 103 Tests, 102 grün, 1 rot (der bekannte INT-32-Test „Einchecken mit Countdown“, allein danach grün), 3 neu; `npm run manual:pdf` 20 Seiten; Gegenproben E2E 4, alle rot. Nicht getestet: Safari, Firefox, echte Handys, echtes Kontrastdesign von Windows, Screenreader, die übrigen Dialoge der App bei großer Schrift im Browser.

**Rest 08.11. mittags (Prüfung der Runde 9 und vierter Probe-Merge):**
- Ziel: Die Ergebnisse der unabhängigen Prüfung der Runde 9 und die Notizen aus dem vierten Probe-Merge aller offenen Branches (Stand 6b8056a, mit echtem `npm ci`) zu INT-14 nachstellen, echte Befunde beheben, Merge-Hinweise und Doku nachziehen, die Punkte für später unter „Offen“ eintragen. Auftrag von Julian.
- Gemacht: Die Prüfung meldete nichts, was vor dem PR zu beheben ist; Code und Tests unverändert. Notiz aus dem Probe-Merge nachgestellt: Mit der gemeinsamen Liste der Silben aus `headerTitle.ts` und `tabLabel.ts` (nach INT-46) wird `tabLabel.test.ts` „lässt Namen ohne Eintrag unverändert“ rot (2 von 2, je Zone), weil „Konto“ dort Silben hat; mit „Hilfe“ grün. Als Merge-Hinweis (12) und bei „Achtung (Merge, Nacharbeit morgens)“ eingetragen. Bestätigungen aus dem Probe-Merge eingetragen: (1) bis (4), (10) und (11) nötig und ausreichend, (5) über rerere, (8) und (9) ohne Arbeit, die Zeile `SubNav` braucht weiter Schritt (4), `header.spec` und `users.spec` mit der Schrift der App in beiden vollen Läufen grün (je 38 von 38). Fünf Punkte der Prüfung für später unter „Offen“ (c) bis (g): Wettlauf in `notifications.spec.ts` (INT-34), `expectAppFont` ohne Prüfung, ob die Familie deklariert ist, „Jetzt auschecken?“ und „Stockwerk „…“ löschen?“ bei großer Schrift, seitliches Scrollen weiterer Seiten schon ab 150 % und bei 375/414 px (Zahlen aus den Ergebnissen der Prüfung). 6b8056a „Fixes INT-14“ in a219f6d „Part of INT-14“ umbenannt (Baum gleich).
- Entscheidungen: keine neuen. In CLAUDE.md eingetragen: nichts.
- Probleme / Erkenntnisse: Die Liste der Punkte für später kam abgeschnitten an (der fünfte Punkt brach mitten in den Zahlen ab); die Zahlen stammen deshalb aus der Ergebnisdatei der Prüfung (792 Messungen, Schrift überall geladen). Ein Test, der ein Wort „ohne Eintrag“ prüft, hängt an der Liste: Wird die Liste größer, muss das Beispiel mitwandern.
- KI-Nutzung: Claude Code (Opus 5.5) hat die Notizen nachgestellt (Vitest mit den Dateien aus dem Probe-Merge, danach zurückgesetzt), Logs und Ergebnisse von Prüfung und Probe-Merge ausgewertet, den Commit umbenannt und die Doku nachgezogen.
- Getestet: Nachstellung in Vitest 2 von 2 rot, Gegenprobe mit „Hilfe“ 2 von 2 grün; Prettier auf TASKS.md und SESSIONS.md ohne neue Art von Abweichung (SESSIONS.md eine Zeile mehr, dieselbe wie bei jedem Teil davor: keine Leerzeile nach dem fetten Titel), `git diff --check` ohne Befund. Nicht neu gelaufen (Code seit dem Vormittag unverändert): Backend, `npm run lint`, `npx tsc -b`, `npm test`, `npm run build`, `npm run check:contrast`, `npm run e2e:fake`, `npm run manual:pdf`. Nicht getestet: die Punkte (c) bis (g) nicht selbst nachgemessen, der Wettlauf (c) nicht selbst ausgelöst.
**Nächste Schritte:**
- Julian: gegenlesen, Annahmen im Team klären (CLAUDE.md „Offene Fragen“, INT-14 (1) bis (3), die zwei Fragen aus der Prüfung des Headers, die Annahmen (18) bis (22) des Abschlusses, (23) bis (27) der Nacharbeit und (28), (29) vom Rest), mit Docker `./mvnw verify` und `npm run e2e` gegen das echte Backend laufen lassen, die Commits vom 08.11. pushen, PR, Linear auf In Review.
- Merge-Reihenfolge #41 → #42 → #43 → #44 → #45 → INT-41 → INT-29 → INT-25 → INT-14 → INT-91 → INT-46 → INT-93 → INT-94; die Integrationsfixes für INT-36, INT-38, INT-25, INT-41 und INT-93, die Zeile `SubNav` und der Satz zur Tab-Leiste (nach INT-46) im Design-README und `tabLabel.test.ts` beim Zusammenlegen der Silben (nach INT-46, (12)) stehen in TASKS.md (INT-14, „Merge-Reihenfolge“).
- INT-53 (Freeze 23.11.): Bilder mit dem alten Header neu erzeugen (Liste in `docs/manual/README.md`); Seitenbudget im Team klären (22 Seiten im dritten Probe-Merge mit allen Branches, CLAUDE.md „Offene Fragen“).
- INT-46: Tab-Leiste der Admins bei großer Schrift, `low:` der Sheets bei nur in der Seite vergrößerter Schrift, Raumliste, Verwaltung, „Alle Buchungen“, Raumdetails, „Seite nicht gefunden“ und „Kein Zugriff“ bei 200 % (TASKS.md INT-14 „Offen“); nach dem Merge die Silben aus `headerTitle.ts` und `tabLabel.ts` zu einer Liste machen (in `tabLabel.test.ts` „Hilfe“ statt „Konto“); Raumformular (INT-17) bei 175 und 200 % (Auswahlfelder mit langen Werten); dazu „Offen“ (e) bis (g) vom 08.11. mittags (Rückfragen „Jetzt auschecken?“ und „Stockwerk „…“ löschen?“, „Tags“, aufgeklappte Verwaltung und „Meine Buchungen“ schon ab 150 bzw. 175 %).
- INT-34: Wettlauf in `e2e/notifications.spec.ts` („Glocke: Zahl der ungelesenen …“, TASKS.md INT-14 „Offen“ (c)).
- Später (TASKS.md INT-14 „Offen“ (d)): `expectAppFont` zusätzlich prüfen lassen, dass ein `FontFace` der Familie geladen ist.
## 2026-11-07 · Julian · INT-91 (Diagramme für Präsentation und Bericht)

**Dauer:** ca. 3,5 h, dazu ca. 4,5 h Nacharbeit in zwei Runden · **Branch:** aj8725/int-91-use-case-diagramme-sowie-kontroll-und · **Commits/PR:** Commits „Part of INT-91: Diagramme zu Rollen, Abläufen, Datenfluss und Sonderfällen“, „Part of INT-91: Nacharbeit aus der Prüfung …“ und „Part of INT-91: Nacharbeit (Linie im Statusbild, gestrichelte Pfeile, SVG ohne Entwicklerwort, TASKS)“, kein PR
**KI:** Claude Code (Opus 5.5)

**Ziel:** Wunsch des Auftraggebers vom Zwischenstand umsetzen: Anwendungsfälle je Rolle, der Ablauf von der Buchung bis zur Freigabe je Zugangsart, wohin die Daten gehen und wer den PIN hat, Sonderfälle und die Entscheidungen mit Grund, als editierbare Quelle und als Bild für Folien, Bericht und Manual.

**Gemacht:**
- Code auf `main` (a80279c) und die offenen Branches INT-29, INT-34, INT-36, INT-38 und INT-40 gelesen (`git show`/`git diff`, nichts gemergt), jede Aussage der Diagramme daran geprüft.
- `docs/diagrams/`: 14 Mermaid-Quellen mit SVG und PNG (16:9, 1920 × 1080): drei Anwendungsfall-Diagramme, drei Abläufe (Digital, Schlüsselbox, Offen), Status einer Buchung, Datenfluss, Weg des PINs, fünf Sonderfälle. `README.md` mit Legende, Erklärung je Bild, „Für Folien und Bericht“ und „Was erst mit offenen Pull Requests kommt“; `entscheidungen.md` mit 20 Entscheidungen (Entscheidung, Grund, Folge, Stand).
- `frontend/scripts/render-diagrams.mjs` (Mermaid 11.17.2 außerhalb des Repos, Playwright mit Chrome), `frontend/scripts/diagrams.mjs`, `frontend/scripts/diagrams.test.mjs`.
- Eingebunden: Manual (`nutzer.md` Abschnitt „So läuft eine Buchung ab“, `admin.md`, `studierende.md`, `README.md` für das Team), `manual-pdf.mjs` (Diagramme 130 mm breit), ADR-Index, README, `docs/design/README.md`, CLAUDE.md (Zeile „Doku“, zwei offene Fragen), TASKS.md (INT-91, Notizen bei INT-51, INT-52, INT-53, INT-93).

**Entscheidungen:**
- Keine neuen. Vorschläge der KI (im Review bestätigen, Liste in TASKS.md INT-91): Diagramm je Rolle, Markierung „(in Arbeit)“ für alles aus offenen Pull Requests, Bilder 16:9 mit mindestens 28 px Schrift, Schrift im SVG eingebettet, zwei Bilder im Manual (Seitenbudget jetzt 20 von 20). In CLAUDE.md eingetragen: nur als offene Fragen (fehlende Gründe; Raumseite für Studierende nach Entzug der Freigabe).

**Probleme / Erkenntnisse:**
- Mermaid zeichnet Formen wie das Stadion mit rough.js und Zufall: Ohne `handDrawnSeed` war jedes neu erzeugte Bild anders. Kantenbeschriftungen bricht Mermaid im SVG-Modus nach rund 200 px um; deshalb im Datenfluss Textknoten statt Kantenbeschriftungen. Die Schriftgrößen im Sequenzdiagramm überschreibt `sequence.fontSize`. Pfeilspitzen sind von Haus aus 8 px; das Skript vergrößert sie, Marker ohne `viewBox` (Zustandsdiagramm) bekommen dafür erst eine.
- Ein Ablauf in einer Reihe passt mit 28 px Schrift nicht auf eine Folie; drei Spalten (buchen, ab Beginn, danach) schon.
- Fund beim Prüfen: Nach Entzug der Freigabe sieht eine Studentin mit laufender Buchung die Raumseite nicht mehr (404), mit INT-38 auch das Gerätepanel nicht; Einchecken geht weiter. Nicht geändert, offene Frage in CLAUDE.md.
- Das Manual hatte auf a80279c schon 19 statt 18 Seiten; mit dem neuen Abschnitt sind es 20 (Grenze). Der Platzhalter „Einchecken“ sagte „Ab 10 Minuten vor Beginn“, seit INT-31 gilt „ab Beginn“; direkt unter dem neuen Diagramm korrigiert.
- Playwrights eigener Chromium (1.64.1) ist auf diesem Rechner nicht installiert; Skripte nehmen wie die E2E-Tests das installierte Chrome.

**KI-Einsatz:**
- Wofür: Code und Branches lesen, Diagramme entwerfen und nach Ansicht jedes Bilds überarbeiten, Render-Skript und Test mit Gegenproben, Texte, Einbindung ins Manual, Seiten messen.
- Selbst geprüft/angepasst: jedes PNG angesehen, ein SVG als `<img>` wie in Gitea, beide Diagramme in der Druckansicht des Manuals; Aussagen gegen Code und Oberflächentexte gelesen. Julian liest Diagramme und Entscheidungen vor dem PR gegen.

**Getestet:** Bilder erzeugt (14 von 14, kleinste Schrift 28,1 bis 42 px), zweiter Lauf byteweise gleich; `npm run lint`, `npx tsc -b`, `npm test` (120 Dateien, 1790 grün, je Zone 85 neue in `diagrams.test.mjs`), `npm run build`, `npm run check:contrast`, Prettier für die geänderten Skripte und die neuen Seiten in `docs/diagrams/` (die geänderten bestehenden Dokumente waren schon auf a80279c nicht Prettier-sauber, nicht umformatiert), `npm run e2e:fake` (52 grün), `npm run manual:pdf` (20 Seiten), Backend `./mvnw -o -q test-compile` (grün, kein Backend-Code geändert; `./mvnw -o test` nicht gelaufen). Gegenproben je zurückgesetzt: zwölf Eingriffe, jeder macht 1 bis 3 Tests rot (Liste in TASKS.md); Skript mit zu kleiner Schrift endet mit Fehler. Nicht getestet: Gitea-Darstellung, Beamer, Druck auf Papier, SVG in PowerPoint/Word/LibreOffice, Screenreader mit den SVG-Titeln, andere Mermaid-Versionen.

**Nächste Schritte:**
- Julian: Diagramme und `entscheidungen.md` gegenlesen, Annahmen bestätigen, pushen, PR.
- Team: Gründe für Limits, eigene Benutzertabelle, Admin-Storno und Zugangsart-Wechsel nachtragen; Frage zur Raumseite für Studierende entscheiden (CLAUDE.md).
- Nach dem Merge von INT-34, INT-36, INT-38, INT-40 bzw. INT-93/94 die Markierungen in den Quellen entfernen und die Bilder neu erzeugen; INT-51 und INT-52 nutzen die Bilder, dann „Fixes INT-91“.

**Nacharbeit aus der Prüfung (07.11. abends, ca. 3 h):**

- **Ziel:** Die Befunde aus drei Prüfungen (Fakten F1–F9, Publikum P1–P15, Vollständigkeit V1–V10) nachstellen, die echten beheben, jeden mit einem Test oder einer Messung absichern, die mit einer Gegenprobe vorher rot wird.
- **Ergebnis:** Alle Befunde waren nachstellbar und sind behoben; keiner abgelehnt. Fakten: PIN an der Tür, Hinweise aufs Handy und in der Glocke, Neubuchen nach verpasstem Check-in, Geräte ohne Check-in, „etwa 30 Sekunden“, wo der PIN zu sehen ist und dass er verschlüsselt gespeichert bleibt; der alte Grund gegen Serienbuchungen und weitere Entscheidungen auf `entscheidungen.md`. Folien: Jedes Bild ist jetzt eine ganze Folie mit Titel und mindestens 36 px Schrift (18 pt), gleiche Schrift je Familie, alle Diagramme neu gesetzt; neu `ablauf-buchen`, `zugangsarten` und `legende` (17 Diagramme). Datenfluss mit Pfeilen in Datenrichtung, Status ohne gekreuzte Beschriftungen, PIN-Weg ohne Linie durch Text, Anwendungsfälle mit Systemrahmen. Werkzeug: Das Render-Skript misst Linien durch Beschriftungen, Überlappungen, Pfeile an Notizen und Text aus runden Formen; Fingerabdruck auch im PNG; Attribute für PowerPoint; LF für SVG in `.gitattributes`. Manual: nur noch `status-buchung.png` (Schrift), kein Repository-Pfad mehr im PDF. Zwei neue offene Fragen in CLAUDE.md (Löschen des verschlüsselten PINs; Gründe 5 bis 7).
- **KI-Nutzung:** Claude Code (Opus 5.5): Befunde gegen Code und offene Branches nachgeprüft, Diagramme neu gesetzt und jedes Bild angesehen, Messungen im Render-Skript, Tests mit Gegenproben, PowerPoint-Probe per COM, Texte. Selbst geprüft: jedes PNG, sechs SVG in PowerPoint, Prüfskript der Gutachter erneut laufen lassen.
- **Getestet:** 17 Bilder ohne Fehler, zweiter Lauf byteweise gleich, nach neuem Auschecken der SVG kein Eintrag in `git status`; `npm run lint`, `npx tsc -b`, `npm test` (120 Dateien, 1932 grün, davon 312 in `diagrams.test.mjs`, 156 je Zone), `npm run build`, `npm run check:contrast`, Prettier für die geänderten Skripte und die Seiten in `docs/diagrams/`, `npm run e2e:fake` (52 grün), `npm run manual:pdf` (20 Seiten), Backend `./mvnw -o -q test-compile` (kein Backend-Code geändert); Ergebnisse und alle Gegenproben in TASKS.md (INT-91). Nicht getestet: Word und LibreOffice, Gitea-Darstellung, Beamer, Manual-PDF als Bild.
- **Nächste Schritte:** Julian liest die neuen Bilder und `entscheidungen.md` gegen und bestätigt die Annahmen (9) bis (15) in TASKS.md; Team klärt die offenen Fragen; vor dem 04.12. die Markierungen „(in Arbeit)“ prüfen und die Bilder neu erzeugen; INT-51 und INT-52 nutzen die Bilder, dann „Fixes INT-91“.

**Zweite Nacharbeit aus der Schlussprüfung (07.11. abends, ca. 1,5 h):**

- **Ziel:** Die fünf Punkte der Schlussprüfung von dd72f7d erledigen: Linie unter einer Beschriftung im Statusbild (und die Messung, die das übersah), gestrichelte Pfeile im PIN-Weg, Entwicklerwort im SVG, TASKS.md auf den Stand bringen, Merge-Liste für INT-36.
- **Ergebnis:** Im Status lief eine Linie unter dem weißen Kasten von „Ende oder Auschecken“ durch; die Messung prüfte nur den Text. Sie prüft jetzt auch den Kasten (der Strich darf ihn nicht berühren) und fand dabei eine zweite Stelle im Datenfluss. Beide Bilder neu gesetzt (Status mit mehr Abstand, Datenfluss mit zweizeiligem Server-Kasten), Schrift gleich. Im PIN-Weg sind die beiden Nachrichten „(in Arbeit)“ gestrichelt, die Legende sagt das im Bild. Das SVG ist für Screenreader ein Bild (`role="img"`) ohne Mermaids `aria-roledescription`. TASKS.md: erste Runde mit „überholt“ auf den Stand gebracht, neue Liste „Achtung (Merge)“ für INT-36. Keine neue offene Frage für das Team.
- **KI-Nutzung:** Claude Code (Opus 5.5): Messung erweitert und als Funktion testbar gemacht, Layout probiert und jedes geänderte Bild angesehen, Tests mit Gegenproben, PowerPoint-Probe per COM, Manual-Seite als Bild, Texte. Selbst geprüft: die vier geänderten PNG, die Stelle im Status vergrößert, die vier SVG in PowerPoint, Seite 7 des Manual-PDFs.
- **Getestet:** 17 Bilder ohne Fehler, zwei weitere Läufe byteweise gleich; `npm run lint`, `npx tsc -b`, `npm test` (120 Dateien, 1948 grün, davon 328 in `diagrams.test.mjs`, 164 je Zone), `npm run build`, `npm run check:contrast`, Prettier für die geänderten Skripte und `docs/diagrams/README.md`, `npm run e2e:fake` (52 grün), `npm run manual:pdf` (20 Seiten, Seite 7 angesehen), Backend `./mvnw -o -q test-compile` und `./mvnw -o test` (nur die Klassen mit Docker rot, kein Backend-Code geändert). Gegenproben und Zahlen in TASKS.md (INT-91). Nicht getestet: Screenreader mit dem eingebetteten SVG, Word und LibreOffice, Gitea-Darstellung, Beamer.
- **Nächste Schritte:** Julian bestätigt die Annahmen (16) bis (19); nach dem Merge von INT-36 die Liste „Achtung (Merge)“ in TASKS.md abarbeiten; INT-51 und INT-52 nutzen die Bilder, dann „Fixes INT-91“.
## 2026-11-08 · Julian · INT-46 (Zoom-Teil: große Schrift am Handy)

**Dauer:** ca. 4 h · **Branch:** aj8725/int-46-manueller-wcag-durchgang-tastatur-screenreader-zoom-mit (vorher per Fast-Forward auf a80279c, INT-97) · **Commits/PR:** „Part of INT-46: Große Schrift am Handy: Tab-Leiste, Räume, Verwaltung, Meine Buchungen, Bestätigung“, noch kein PR
**KI:** Claude Code (Opus 5.5)

**Ziel:** Von 320 bis 414 px und bis 200 % Schrift (viele Android-Handys stehen auf 115 bis 130 %): kein seitliches Scrollen, nichts abgeschnitten, Wörter brechen nur zwischen Wörtern oder mit sichtbarem Trennstrich. Ausgangspunkt waren Messungen auf a80279c: Namen der Tab-Leiste brachen bei Admins ab 106 bis 110 % (320 px) mitten im Wort um, bei 200 % scrollten Räume (102 px), Verwaltung (107 px) und „Buchung bestätigt“ seitlich, der Status in „Meine Buchungen“ schrumpfte auf 19 px. Bei 100 % darf sich nichts ändern.

**Gemacht:**
- Messskripte (Playwright, Chrome 156, außerhalb des Repos) gegen den Ersatz der API (Port 8721, Uhr ab Montag 09.11., 09:50) und Vite (Port 5721): 320/360/375/390/414 px, Schrift 100 bis 200 % auf zwei Wegen (`html { font-size }` und `Page.setFontSizes`), alle Seiten des Frontends auf `main` dieses Stands, dazu „Aktuell“ mit laufender und eingecheckter Buchung, Tags mit eigenem Tag, Raumliste nach Schluss; je Wort und Zeichen, in welcher Zeile es steht. Dabei mehr gefunden als bekannt war (Belegung ab 120 %, Raumseite, Tags, Alle Buchungen, „Aktuell“, Raumliste nach Schluss schon bei 100 %).
- Tab-Leiste mit weichen Trennstrichen an den Silben (`components/tabLabel.ts`, vorgelesen ohne), Umschalter und Schaltflächenreihen mit `flex-wrap`, Zeilen mit Spalten über Container Queries in rem (Raumzeile, Gebäude der Liste, Buchungszeilen, Alle Buchungen, Fläche „Aktuell“, Angaben der Raumseite), Schaltflächen mit `wrap`, `Surface lg` sowie Kopf und Fußzeile der Sheets mit Innenabstand höchstens 6,25 % der Breite (berichtigt: der Inhalt der Sheets noch nicht, siehe Eintrag „Nacharbeit nach der Gegenprüfung“), Text neben Icons (`Notice`, Zugang) darunter, wenn daneben keine 8 em bleiben. Einzelheiten in TASKS.md und `docs/design/README.md` („Große Schrift am Handy“).
- Zeilengleich übernommen, damit die Merges ohne Konflikt gehen: `Button` mit `wrap` und seine Tests aus INT-41, `SubNav` und die Zeilen des Sheet-Kopfs aus INT-14 (INT-14 hatte in dieser Nacht dieselben Stellen angefasst; meine eigene Lösung für den Sheet-Kopf kollidierte damit und ist ersetzt).
- Tests: neu `e2e/large-text.spec.ts` (5) mit `e2e/support/textScale.ts`, neu `components/tabLabel.test.ts`, `App.test.tsx` (Tab-Leiste) angepasst, weil sie absichtlich anders rendert.
- Doku: `docs/wcag-pruefung.md` (Abschnitt „Große Schrift am Handy“ mit Befunden vorher und nachher, Zeilen 1.4.4 und 1.4.10), `docs/design/README.md`, TASKS.md bei INT-46.

**Entscheidungen:**
- Keine Entscheidung im Team nötig. Annahmen der KI, im Review bestätigen (TASKS.md INT-46, „Achtung: Annahmen der KI“): Wörter aus Daten, die länger als ihre Zeile sind, brechen weiter irgendwo um; Schwellen aus dem Seed gemessen; „Einchecken“ eine Stufe kleiner bei großer Schrift in schmaler Fläche; Innenabstände von `Surface lg` sowie Kopf und Fußzeile der Sheets wachsen am Handy nicht mit (berichtigt: der Inhalt der Sheets wuchs noch mit); kein eigenes Bug-Issue in Linear. In CLAUDE.md eingetragen: nein.

**Probleme / Erkenntnisse:**
- Chrome unter Windows trennt Deutsch nicht, auch Chrome 156 nicht; `hyphens-auto` hilft dort nichts. Weiche Trennstriche wirken in jedem Browser, landen aber in Chrome im vorgelesenen Namen; deshalb sichtbar `aria-hidden` und vorgelesen `sr-only` wie bei `PageTitle`.
- `overflow-wrap: anywhere` macht die kleinste Breite eines Elements winzig: Grid- und Flex-Spalten schrumpfen dann bis auf einen Buchstaben, statt umzubrechen. Untereinander stellen (Container Query) hilft, `min-width` allein nicht.
- Media Queries in rem sehen nur die Schrift des Browsers, Container Queries in rem auch die der Seite. Die Uhr im Header (Media Query) verschwindet deshalb nur mit der Einstellung im Browser.
- Gegenproben müssen den alten Stand ganz herstellen: Nur die Hälfte einer Behebung zurückzubauen (`flex-wrap` bleibt, Basis weg) ließ zwei Tests grün.
- Der Ersatz der API sammelt stornierte Buchungen; für Bildvergleiche vorher und nachher `POST /__fake/reset` vor jedem Lauf.

**KI-Einsatz:**
- Wofür: Messskripte und Auswertung, Umsetzung, E2E- und Vitest-Tests mit Gegenproben, Bildvergleich bei 100 %, Prüfung der Merges mit `git merge-tree`, Doku.
- Selbst geprüft/angepasst: Jede Behebung einzeln zurückgebaut (Test rot) und wiederhergestellt; eine Behebung ohne Wirkung (Spalte der Raumseite) wieder entfernt; Bilder bei 320 px angesehen.

**Getestet:** `npm run lint`, `npx tsc -b`, `npm test` (1646 grün), `npm run build`, `npm run check:contrast`, Prettier auf den geänderten Dateien, `npm run e2e:fake` (57 grün). Messung nachher in den gemessenen Ansichten ohne seitliches Scrollen und ohne Umbruch mitten in Wörtern der App (berichtigt nach der Gegenprüfung: nicht gemessen waren Filter, die zweite Seite von „Alle Buchungen“, 404 und „Kein Zugriff“, und im Sheet „Raum buchen“ waren die Umschalter „Dauer“ ab 125 % schmaler als ihre Beschriftung; siehe Eintrag „Nacharbeit nach der Gegenprüfung“); bei 100 % (320 bis 1280 px) Pixel für Pixel gleich wie vorher bis auf die Tür-PINs. `git merge-tree` gegen die damals genannten offenen Branches ohne Konflikt (INT-93 und INT-94 waren nicht dabei; gegen den späteren Stand von INT-94, 9a2a623, hat schon 1ec23a5 einen Konflikt in `BookingSheet.tsx`). Nicht getestet: echte Handys, Safari und Firefox, Screenreader, Chrome unter Android mit seiner eigenen Textgröße, Seiten der offenen Branches nach dem Merge, echtes Backend und Docker.

**Nächste Schritte:**
- Julian: Diff gegenlesen, besonders die Schwellen und die übernommenen Zeilen aus INT-41 und INT-14; Annahmen in TASKS.md bestätigen.
- Nach den Merges: Statistik (INT-40) und Türsystem-Simulator (INT-36) bei 320 px und 150 % beheben, Titel im Header (INT-14) und Höhe von Sheets bei 200 % (INT-29, `low:`) neu messen, `e2e/large-text.spec.ts` laufen lassen.
- Screenreader-Prüfung nach der Checkliste (offen seit 16.10.), danach PR.

---

## 2026-11-08 · Julian · INT-46 (Zoom-Teil: Nacharbeit nach der Gegenprüfung)

**Dauer:** ca. 4 h · **Branch:** aj8725/int-46-manueller-wcag-durchgang-tastatur-screenreader-zoom-mit (auf 1ec23a5) · **Commits/PR:** „Part of INT-46: Große Schrift am Handy, Nacharbeit: Raum buchen, Blättern, Filter, 404“ (b589e03), „Part of INT-46: Merge-Notiz auf die neuen Stände von INT-93 und INT-94“ (88128c7; nachgetragen nach der zweiten Gegenprüfung), noch kein PR
**KI:** Claude Code (Opus 5.5)

**Ziel:** Die Befunde einer unabhängigen Gegenprüfung von 1ec23a5 nachstellen und beheben: Umschalter „Dauer“ im Sheet „Raum buchen“ schmaler als ihre Beschriftung, „Vorherige Seite“ in „Alle Buchungen“ mit zwei Seiten und „Zu den Räumen“ auf der 404-Seite über dem Rand, Innenabstand des Sheet-Inhalts anders als Kopf und Fußzeile; Tests dafür; überzogene Aussagen in Prüfprotokoll, TASKS.md und SESSIONS.md berichtigen; Konflikte mit den offenen Branches auflisten.

**Gemacht:**
- Alle vier Befunde auf 1ec23a5 nachgestellt (Zahlen in TASKS.md und `docs/wcag-pruefung.md`, „Nacharbeit nach der Gegenprüfung“). Beim Nachmessen mehr gefunden: Beginn und Ende im Sheet „Raum buchen“ schnitten die Minuten ab, „Kein Zugriff“ wie die 404-Seite, „Filter zurücksetzen“ an drei Stellen und „6 Räume anzeigen“, das Datumsfeld im Filter-Sheet, der Platzhalter des Zugangs in „Buchung bestätigt“.
- Behoben: Formulare im Sheet unter 20 rem (Beginn/Ende untereinander, „Dauer“ in zwei Spalten), Inhalt der Sheets mit demselben Innenabstand wie Kopf und Fußzeile (Zeile zeilengleich wie INT-14), `wrap` an den Schaltflächen, fieldset mit `min-w-0`, `Skeleton` mit `max-w-full`.
- Tests: `e2e/large-text.spec.ts` von 5 auf 8 Tests (Alle Buchungen mit zwei Seiten und Raumfilter, 404 und „Kein Zugriff“, Räume mit Filter), „Buchung bestätigt“ erweitert um das Sheet „Raum buchen“ und eine Prüfung am Dialog selbst, auch während der Zugang lädt; neue Helfer `overflowInDialog` und `fieldsNarrowerThanContent`.
- Messung nachher: 760 Messungen (320 bis 414 px, 100 bis 200 %, beide Wege, 19 Ansichten) am gebauten Stand, Bildvergleich bei 100 % (85 Bilder) gegen 1ec23a5; Probe-Merges mit INT-14 und mit der Kette INT-29 → INT-46 → INT-93 → INT-94 in einem Klon außerhalb des Repos.
- Doku: berichtigt „keine Schaltfläche ist breiter als ihr Rahmen“, „in allen Messungen“, „Alle Buchungen 0 px“, „Sheets wachsen nicht mehr mit“, „Raum buchen“ als behoben, „Buchen“ auch bei 360 × 640 px (23 px); neu der Abschnitt „Nacharbeit nach der Gegenprüfung“ im Prüfprotokoll, Regeln in `docs/design/README.md`, Konflikte mit Lösung in TASKS.md („Achtung (08.11., Merge, Nacharbeit)“).

**Entscheidungen:**
- Keine Entscheidung im Team nötig. Annahmen der KI, im Review bestätigen (TASKS.md INT-46, „Achtung: Annahmen der KI … Nacharbeit“): Schwelle 20 rem, Zeile des Sheet-Inhalts zeilengleich mit INT-14 samt `low:`-Klassen, `Skeleton` überall mit `max-w-full`. Offen für Julian: ein eigenes Auswahlfeld, weil `select` bei großer Schrift den Text abschneidet. In CLAUDE.md eingetragen: nein.

**Probleme / Erkenntnisse:**
- Ein Dialog liegt mit fester Position über der Seite; was an ihm übersteht, sieht das seitliche Scrollen des Dokuments nicht. Gemessen werden muss am Dialog selbst (Elemente, Text, Bereiche, die seitlich scrollen).
- Ein Zeitfeld schneidet seinen Inhalt ab, ohne dass `scrollWidth` etwas merkt; nur der Vergleich mit einer Kopie mit `width: auto` zeigt es. Das Format kommt von der Sprache des Browsers (Chrome ohne Fenster: englisch, „11:30 AM“).
- Der Konflikt in `BookingForm.tsx` mit INT-29/INT-25/INT-14/INT-93/INT-94 lässt sich nicht vermeiden: INT-29 rückt das ganze Formular ein. Die Lösung (zwei Zeilen wieder setzen) steht in TASKS.md.
- Ein Probe-Merge mit Vite aus einem Ordner, dessen `node_modules` nur verlinkt ist, lädt die Schrift nicht (Vite liefert Dateien außerhalb des Ordners nicht aus); die Ersatzschrift ist breiter und machte zwei Tests falsch rot. Gegen den gebauten Stand gemessen, waren sie grün.
- Ein Messlauf ging zuerst an Port 5735/8735, der einem anderen Agenten gehörte (mein Server konnte dort nicht starten); dabei landeten Testbuchungen und ein Tag in dessen Ersatz der API, der danach beendet war. Die Zahlen daraus sind verworfen, gemessen wurde danach nur noch auf den zugeteilten Ports 5732/8732 mit Abbruch, wenn sie belegt sind.

**KI-Einsatz:**
- Wofür: Nachstellen der Befunde, Messskripte und Auswertung, Umsetzung, E2E-Tests mit Gegenproben, Bildvergleich, Probe-Merges, Doku.
- Selbst geprüft/angepasst: jede Behebung einzeln zurückgebaut (13 Gegenproben, alle rot) und wiederhergestellt; Bilder bei 320 px angesehen (Raum buchen, Filter-Sheet, Datumsfelder deutsch und englisch, 404).

**Getestet:** `npm run lint`, `npx tsc -b`, `npm test` (1646 grün), `npm run build`, `npm run check:contrast`, Prettier auf den geänderten Dateien, `npm run manual:pdf` (19 Seiten), `npm run e2e:fake` (60 Tests, 59 grün, rot nur der bekannt unzuverlässige INT-32-Test; berichtigt nach der zweiten Gegenprüfung: dort nicht wiederholbar, siehe nächster Eintrag), Backend `test-compile`. Nicht getestet: echte Handys, Safari und Firefox, Screenreader, die neuen E2E-Tests gegen Docker Compose, der Merge in der geplanten Reihenfolge als Ganzes.

**Nächste Schritte:**
- Julian: Diff gegenlesen, Annahmen bestätigen, über ein eigenes Auswahlfeld entscheiden.
- Beim Merge nach INT-14: `BookingForm.tsx` wie in TASKS.md auflösen, „Erinnerungen aktivieren“ (INT-34) `wrap` geben, `e2e/large-text.spec.ts` laufen lassen; nach INT-94 den Konflikt in `BookingSheet.tsx` (beides behalten).
- Screenreader-Prüfung nach der Checkliste, danach PR.

---

## 2026-11-08 · Julian · INT-46 (Zoom-Teil: zweite Gegenprüfung und Probe-Merges)

**Dauer:** ca. 3 h · **Branch:** aj8725/int-46-manueller-wcag-durchgang-tastatur-screenreader-zoom-mit (auf 88128c7) · **Commits/PR:** „Part of INT-46: Zugang der Schlüsselbox bei großer Schrift, large-text.spec robuster“ (a813bd4), „Part of INT-46: Zugang auf der Raumseite, flex-wrap wieder gesetzt“ (76a4672), „Part of INT-46: large-text.spec, zwei Seiten auch gegen eine bleibende Datenbank“ (e4506c8), „Part of INT-46: Doku nach der zweiten Gegenprüfung“ (3e4bfcb), „Part of INT-46: Merge-Notiz auf den neuen Stand von INT-14“ (2359095; beide Hashes nachgetragen nach der dritten Gegenprüfung), noch kein PR
**KI:** Claude Code (Opus 5.5)

**Ziel:** Die Befunde einer zweiten unabhängigen Gegenprüfung (Stand 88128c7) und die Notizen aus Probe-Merge 3 aller Branches nachstellen, echte Mängel beheben, falsche begründet ablehnen, Merge-Notizen ergänzen.

**Gemacht:**
- Behoben: Zugang auf der Raumseite eines Raums mit Schlüsselbox (Text unter dem Zeichen, wenn daneben keine 8 em bleiben; vorher „Schlüsselbo|x.“ bei 320 px und 200 %). Dazu in `e2e/large-text.spec.ts`: „Buchung bestätigt“ prüft diesen Zugang, „Räume mit Filter“ ohne feste Uhr (mit `page.clock` zog sich das Schließen des Sheets bis über das Zeitlimit), „Aktuell“ zählt nur die Karten (mit INT-38 hat die eingecheckte Karte eigene Listeneinträge, wie Integrationsfix 97aca7b), „zwei Seiten“ verlangt mindestens zwei Seiten statt genau zwei (stornierte Buchungen früherer Läufe bleiben in der Liste).
- Abgelehnt mit Grund: „h2 „Buchungen“ +9 px“ (nur mit der Ersatzschrift, gemessen mit und ohne Webschrift), Raumcode am Bindestrich (erlaubt).
- Gemessen: Kopf und „Raum buchen“ bei 200 % auf diesem Stand allein, auf a80279c (Kopf gleich) und im Probe-Merge mit INT-14; Statistik mit INT-40; Simulator und Gerätepanel mit INT-36 und INT-38; Zeitfelder mit englischer und deutscher Oberfläche im Probe-Merge mit INT-14. Zahlen in TASKS.md und `docs/wcag-pruefung.md` („Zweite Gegenprüfung“).
- Doku berichtigt: „bei 568 px fast ganz“ und „bei 375 bis 414 px ganz zu sehen“ (galt nur für „Buchen“), „Kopf mit INT-14 184 px“ (184 bis 236 px), alte Zahlen zu Statistik und Simulator, die Aussage „60 Tests, 59 grün“, der fehlende Commit 88128c7 im Eintrag davor. Merge-Notizen: Gerätepanel (INT-38), Notiz von INT-36 zu „32 px“ erledigt.

**Entscheidungen:**
- Keine Entscheidung im Team nötig. Annahmen der KI, im Review bestätigen (TASKS.md INT-46, „Achtung: Annahmen der KI … zweite Gegenprüfung“): Schrift der Seite bleibt Prüfweg (mit ihr bleibt „Raum buchen“ auf kleinen Handys auch nach INT-29 teils unerreichbar), „Räume mit Filter“ ohne feste Uhr, Raumcode darf am Bindestrich umbrechen. In CLAUDE.md eingetragen: nein.

**Probleme / Erkenntnisse:**
- `page.clock.setFixedTime` lässt auch die Animationen von `motion` auf der Ersatzuhr von Playwright laufen; das Schließen eines Sheets dauerte damit ein Vielfaches und unter Last über 10 s. Tests, die nicht am Wochentag hängen, brauchen keine feste Uhr.
- Eine Gegenprobe mit zwei Änderungen an derselben Datei hat die Sicherung der halb geänderten Datei zurückgeschrieben; so fehlte `flex-wrap` im ersten Commit. Gefunden hat es erst der Probe-Merge mit INT-14 (rot). Seitdem sichert das Skript jede Datei nur einmal.
- Die Liste „Alle Buchungen“ zeigt stornierte Buchungen; Tests, die dort Seiten zählen, dürfen keine feste Zahl erwarten, wenn die Datenbank zwischen den Läufen bleibt.
- Auf den Ports 5732/8732 liefen bei Beginn verwaiste Server der vorigen Runde (Eltern-Prozesse beendet); beendet, danach eigene Server gestartet.

**KI-Einsatz:**
- Wofür: Nachstellen der Befunde, Messskripte, Behebung, Gegenproben, Probe-Merges, Doku.
- Selbst geprüft/angepasst: Bilder des Zugangs bei 320 px und 200 % angesehen; jede Gegenprobe rot bzw. wie erwartet grün; den eigenen Fehler (fehlendes `flex-wrap`) im Probe-Merge gefunden und behoben.

**Getestet:** `npm run lint`, `npx tsc -b`, `npm test` (1646 grün), `npm run build`, `npm run check:contrast`, Prettier auf den geänderten Dateien unter `frontend/`, `npm run manual:pdf` (19 Seiten), `npm run e2e:fake` zweimal (60 von 60, dann 59 von 60, rot nur der INT-32-Test), Backend `test-compile`; Probe-Merges mit INT-14, mit INT-36 und INT-38 und mit INT-40 gebaut und gemessen, `large-text.spec.ts` mit INT-14 und mit INT-36/INT-38 grün. Nicht getestet: Simulator nach einem Check-in, der Merge in der geplanten Reihenfolge als Ganzes, Compose mit echtem Backend, echte Handys, Safari, Firefox, Screenreader.

**Nächste Schritte:**
- Julian: Diff gegenlesen, Annahmen bestätigen.
- Nach den Merges: Statistik (INT-40) und Gerätepanel (INT-38) beheben, Kopf und „Raum buchen“ am gemergten Stand neu messen, `e2e/large-text.spec.ts` laufen lassen.
- Screenreader-Prüfung nach der Checkliste, danach PR.

---

## 2026-11-08 · Julian · INT-46 (Zoom-Teil: dritte Gegenprüfung, nur Doku)

**Dauer:** ca. 2 h · **Branch:** aj8725/int-46-manueller-wcag-durchgang-tastatur-screenreader-zoom-mit (auf 2359095) · **Commits/PR:** „Part of INT-46: Doku nach der dritten Gegenprüfung“, noch kein PR
**KI:** Claude Code (Opus 5.5)

**Ziel:** Die Befunde einer dritten unabhängigen Gegenprüfung (Stand 2359095, alle Doku) und die Notizen aus Probe-Merge 4 aller Branches nachstellen, die Doku berichtigen, Merge-Notizen ergänzen, Punkte für später unter „Offen“ festhalten.

**Gemacht:**
- „Raum buchen“ bei großer Schrift neu gemessen, diesmal mit dem Ausschnitt des scrollenden Inhalts: Bei 200 % ist der Inhalt bei 640 und 568 px Höhe auf allen Breiten nur 32 px hoch, die Felder bleiben zum größten Teil verdeckt; bei 175 % und 640 px Höhe bis 390 px Breite. Berichtigt in TASKS.md, `docs/wcag-pruefung.md` (Zeile 1.4.4, „Offen“, neuer Abschnitt „Dritte Gegenprüfung“) und `docs/design/README.md`. Im Probe-Merge mit INT-14 (enthält INT-29) mit Schrift des Browsers nichts verdeckt.
- Den Hash des Probe-Merges von INT-36 in TASKS.md ersetzt: Er ist in git ein Baum, kein Commit (Verweis jetzt auf INT-36 in 4e32d5e).
- Im Eintrag davor die Hashes 3e4bfcb und 2359095 nachgetragen; Merge-Notiz „44da04f, nur Doku“ berichtigt (gleicher Baum wie 41649fd; 6b8056a ändert auch Code, gleiches Ergebnis bei `git merge-tree`).
- Raumseite von IV-1.02: der Titel „Raum“ im Header bricht um, in „Getestet (… zweite Gegenprüfung)“ ergänzt.
- Probe-Merge 4: neu der Hinweis auf das Auto-Storno (INT-94), „hintereinande|r“ bei 320 px und 200 %; in einem eigenen Probe-Merge mit INT-94 nachgestellt, Merge-Notiz mit Vorschlag (weicher Trennstrich, gemessen) und dem Hinweis, dass `large-text.spec.ts` „Kommend“ keine Serie hat.
- Unter „Offen“: zitierte Hashes, die auf keinem Branch liegen (auch die heute umbenannten Tips von INT-14, INT-93 und INT-94).

**Entscheidungen:**
- Keine Entscheidung im Team nötig. Kein Code geändert: Die Höhe von „Raum buchen“ behebt INT-29 (mit Schrift des Browsers), der Hinweis auf das Auto-Storno gehört zu INT-94 bzw. zum Merge. In CLAUDE.md eingetragen: nein.

**Probleme / Erkenntnisse:**
- „Lässt sich ins Bild scrollen“ reicht als Messung nicht, wenn ein Element in einem eigenen scrollenden Bereich liegt: Der Bereich kann es abschneiden, obwohl es im Fenster liegt. Gemessen werden muss gegen jeden Vorfahren, der seinen Inhalt abschneidet.
- Mehrere Ports meines Blocks waren von fremden Prozessen belegt (5923, 5924, 5926, 8923, 8924, 8925). Ein erster Messlauf gegen 5923 traf einen fremden Server (nur Anmeldungen und Lesen, nichts gebucht); die Zahlen daraus sind verworfen. Danach jeden Port vorher per Bind geprüft und vor jeder Messung verglichen, ob der Server die eigene `index.html` ausliefert.
- Die Branches von INT-14, INT-93 und INT-94 wurden heute umbenannt (gleiche Bäume); 6b8056a, 339ab07 und f60555c liegen dadurch auf keinem Branch mehr.

**KI-Einsatz:**
- Wofür: Nachstellen der Befunde, Messskripte, zwei Probe-Merges in einem Klon, Doku.
- Selbst geprüft/angepasst: Bild von „Raum buchen“ bei 375 × 640 px und 200 % angesehen (vom Feld „Beginn“ ist nur ein Streifen zu sehen); jede Zahl in der Doku gegen die Messung; jeder Hash in den geänderten Zeilen mit `git cat-file -t`.

**Getestet:** Messungen mit geladener Webschrift (Noto Sans, keine Anfrage gescheitert): „Raum buchen“ auf 2359095 und im Probe-Merge mit INT-14 (je 60 Messungen, 320 bis 414 px × 640 und 568 px × 150, 175 und 200 % × beide Wege), Header der Raumseite, „Kommend“ im Probe-Merge mit INT-94 (50 Messungen, dazu der weiche Trennstrich). `git merge-tree` gegen alle Tips laut Plan und gegen die umbenannten. Prettier auf den geänderten Doku-Dateien (scheitern wie auf 2359095, nicht umformatiert), `git diff --check`. Nicht getestet: Vitest, Build, E2E (kein Code geändert); der Merge in der geplanten Reihenfolge als Ganzes; echte Handys, Safari, Firefox, Screenreader.

**Nächste Schritte:**
- Julian: Doku gegenlesen; beim Merge von INT-94 den Hinweis auf das Auto-Storno und `large-text.spec.ts` „Kommend“ wie in TASKS.md.
- Vor dem PR: Hashes, die auf keinem Branch liegen, ersetzen (TASKS.md, „Offen (08.11., dritte Gegenprüfung)“).
- Screenreader-Prüfung nach der Checkliste, danach PR.

---

## 2026-11-08 · Julian · INT-46 (Fokus beim Umlauf und Rest der Zoom-Prüfung)

**Dauer:** ca. 4 h · **Branch:** aj8725/int-46-manueller-wcag-durchgang-tastatur-screenreader-zoom-mit (auf 87778e3) · **Commits/PR:** dfe37e3, 1925906, 6b84459, 1c163fc und „Part of INT-46: Doku zum Fokus beim Umlauf und zum Rest der Zoom-Prüfung“, noch kein PR
**KI:** Claude Code (Opus 5.5)

**Ziel:** Die restlichen Befunde zu Zoom und Tastatur aus INT-46: Fokus beim Umlauf in Sheets und Rückfragen bei großer Schrift (WCAG 2.4.7, 2.4.11, gemeldet von INT-94), Beschriftungen in Rückfragen, die bisher nicht gemessenen Seiten; jeweils zuerst auf diesem Branch allein und im Merge aller offenen Branches nachstellen.

**Gemacht:**
- Nachgestellt im Merge (Probe-Merge aller offenen Tips in der geplanten Reihenfolge, nur lokal, eigener Worktree mit `npm ci`) und auf 87778e3: Die Fokusfalle von Radix setzt den Fokus beim Umlauf mit `preventScroll`. Im Merge, wo bei großer Schrift das ganze Sheet scrollt (`low:`, INT-29), lag das Ziel in allen sieben Sheets 200 bis 4 344 px außerhalb des Bildes, mit „Jede Woche“ bis 5 768 px; in Rückfragen bis 1 232 px, bei 100 % und 320 × 568 px 34 px. Auf diesem Branch allein waren nur die Rückfragen betroffen.
- Neu `ui/useRevealFocus.ts`, eingebunden in `Sheet` und `Dialog`: scrollt ein Element, das per Tastatur aus dem Fenster selbst den Fokus bekommt und nicht ganz zu sehen ist, im nächsten Frame in jeden Scrollbereich des Fensters. Autofokus beim Öffnen, Maus und Finger und ein gewöhnlicher Tab bleiben wie vorher; die erste Fassung scrollte bei 100 % 5 px weiter als der Browser (Fokusrahmen), behoben in 1925906.
- Rückfragen: `BookingActionDialog` mit `wrap` und kleinerem Innenabstand wie `UserStatusDialog` (INT-14), `DeleteTagDialog` und die Rückfrage in `FloorSheet` mit `wrap`, `ui/Dialog.tsx` mit den Zeilen von INT-14.
- Verwaltung mit aufgeklapptem Gebäude scrollte bei 320 px seitlich (150 %: 47 px, 200 %: 169 px): `admin/FacilityTree.tsx` mit begrenzter Einrückung, `wrap` an „Stockwerk anlegen“ und „Raum anlegen“, „Stock-werk“ mit weichem Trennstrich (Name über `sr-only`, nachdem axe das `aria-label` daneben meldete, 6b84459), Plätze und Zugangsart umbrechend.
- Tags, Konto, Ereignislog und „Aktuell“ im Merge gemessen; was zu INT-38 und INT-40 gehört, steht mit Zahlen unter „Offen (08.11., Fokus beim Umlauf, nach den Merges)“.
- Tests: `useRevealFocus.test.tsx` (5), `large-text.spec.ts` von 8 auf 10 Tests und zwei erweitert; im vollen Lauf war die neue Prüfung der Raumzeilen einmal rot, weil `admin-room.spec.ts` gleichzeitig einen eigenen Raum anlegt, jetzt nur die Räume des Seeds (1c163fc).
- Doku: TASKS.md (INT-46), `docs/wcag-pruefung.md` (Abschnitt „Fokus beim Umlauf und Rest der Zoom-Prüfung“, Zeilen 1.4.4, 1.4.10, 2.4.7, 2.4.11, „Offen“, „Ergebnis in Kürze“), `docs/design/README.md` („Große Schrift am Handy“).

**Entscheidungen:**
- Der Autofokus beim Öffnen bleibt wie bisher (so verlangt); dass er in Rückfragen bei großer Schrift unter dem Bild liegt, ist als offene Entscheidung für Julian notiert. In CLAUDE.md eingetragen: nein.

**Probleme / Erkenntnisse:**
- Mit Schrift des Browsers greift `low:` schon ab 150 % auf 640 px hohen Handys (30 rem sind 720 px); erst damit liegen Kopf und Fußzeile im Scrollbereich, und der Umlauf führt ins Unsichtbare. Auf dem Branch allein war davon nichts zu sehen.
- `npm run e2e:fake` nimmt freie Ports vom System; gelaufen ist dasselbe mit Vite und Ersatz auf festen Ports des eigenen Blocks. „Einchecken mit Countdown“ (INT-32) ist auch auf 87778e3 allein unzuverlässig (4 von 6). `users.spec.ts` (INT-14) wird gegen einen Ersatz ohne Neustart rot.
- Bilder als ganze Seite mit vergrößerter Schrift des Browsers taugen nicht: Playwright misst dafür die Seite neu, die Schrift stimmt dann nicht. Gemessen wurde im Fenster.

**KI-Einsatz:**
- Wofür: Nachstellen, Messskripte (Tab rundherum in 14 Fenstern, Schaltflächen, Seiten), Umsetzung, Tests mit Gegenprobe, Bildvergleich bei 100 %, Probe-Merge, Doku.
- Selbst geprüft/angepasst: jede Gegenprobe rot gesehen; die eigene Änderung bei 100 % mit und ohne Hook verglichen und danach zurückgenommen, was sich änderte; den eigenen Fehler (axe, `aria-label` mit Trennstrich) im vollen Lauf gefunden und behoben.

**Getestet:** `npm run lint`, `npx tsc -b`, `npm test` (1656 grün in 122 Dateien), `npm run build`, `npm run check:contrast`, Prettier auf den geänderten Dateien unter `frontend/`; E2E voll zweimal (62 von 62, dann 61 von 62, rot nur INT-32), im Merge 132 von 132; Messungen wie in TASKS.md. Nicht getestet: Screenreader, echte Handys, Safari, Firefox, Compose mit echtem Backend.

**Nächste Schritte:**
- Julian: Autofokus der Rückfragen entscheiden (beim Öffnen scrollen oder Aktionen kleben lassen).
- Nach den Merges: Gerätepanel und Ereignislog (INT-38), Statistik (INT-40) wie unter „Offen“.
- Screenreader-Prüfung nach der Checkliste, danach PR.

---

## 2026-11-08 · Julian · INT-46 (vierte Gegenprüfung: Verwaltung bei großer Schrift, Test „Raum buchen“)

**Dauer:** ca. 3 h · **Branch:** aj8725/int-46-manueller-wcag-durchgang-tastatur-screenreader-zoom-mit (auf 4dda9e9) · **Commits/PR:** 0170ed8, 94d58dc und „Part of INT-46: Doku nach der vierten Gegenprüfung“, noch kein PR
**KI:** Claude Code (Opus 5.5)

**Ziel:** Die Befunde einer Gegenprüfung des Schritts „Fokus beim Umlauf“ abarbeiten: jeden auf 4dda9e9 und im Merge aller offenen Branches nachstellen, echte Mängel klein beheben, Doku berichtigen, Punkte für später in TASKS.md festhalten.

**Gemacht:**
- Nachgestellt und behoben: Gefahr-Schaltflächen in den Sheets der Verwaltung ohne `wrap` („Gebäude deaktivieren“ bei 320 px und 200 % 105 px über dem Sheet, „Raum deaktivieren“ 58 px, „Stockwerk löschen“ 55 px, dazu „Wieder aktivieren“ 41 px); jetzt `wrap` in `BuildingSheet`, `RoomSheet`, `FloorSheet`.
- Nachgestellt und behoben: In den Öffnungszeiten lag der Tag unter dem Haken (Gebäude ab 150 %, Raum mit „Wie das Gebäude“ ab 125 %); `OpeningHoursField` mit `flex-wrap`, ab `sm:` das Raster wie bisher. Bei 100 % 74 Bilder Pixel für Pixel wie vorher.
- `large-text.spec.ts`: „Raum buchen“ war unzuverlässig (zwei Größen in einer Seite unter der Uhr von Playwright, im Merge dazu die Belegung nach dem Umlauf); jetzt ein Test je Größe, ohne Escape am Ende, mit Warten auf die Belegung. Neu ein Test für „Gebäude bearbeiten“ und „Raum bearbeiten“ bei 125 und 200 %.
- Doku berichtigt: Aussage „jeder Tab-Stopp ganz im Bild“, „bei 100 % unverändert“ (auch der Kommentar in `useRevealFocus.ts`), Gerätepanel, Konto und Ereignislog. Merge-Schritte notiert: `PushSettings` braucht `wrap` (INT-34), „Neuen Link erstellen?“ (INT-41) braucht `sm:flex-wrap` in `ui/Dialog.tsx`.
- Für später in TASKS.md: Testlücke ohne INT-29, nachwachsender Inhalt nach dem Scrollen des Hooks, Fokusrahmen gedrückter Umschalter im Kontrastmodus, Abbruchbedingung in `revealInside`.

**Entscheidungen:**
- `ui/Dialog.tsx` bleibt zeilengleich mit INT-14; die Lösung für die Rückfrage aus INT-41 steht als Vorschlag in TASKS.md statt als Änderung hier (sonst ein neuer Konflikt beim Merge). In CLAUDE.md eingetragen: nein.

**Probleme / Erkenntnisse:**
- Der Ersatz braucht für `calendar.spec.ts` (INT-41) `FAKE_API_APP_URL` auf die Adresse von Vite, wie `launch.cjs` es setzt; ein eigener Starter ohne sie macht den Test rot.
- Unter der Uhr von Playwright hängen Sheets nach Escape eher, wenn dieselbe Seite eine zweite Größe lädt; Tests mit `page.clock` besser je Größe trennen.

**KI-Einsatz:**
- Wofür: Nachstellen mit Messskripten (Sheets der Verwaltung, Umlauf, Gerätepanel), Ursache der unzuverlässigen Tests, Umsetzung, Tests mit Gegenprobe, Bildvergleich bei 100 %, Probe-Merge, Doku.
- Selbst geprüft/angepasst: jede Gegenprobe rot gesehen; die neue Ursache im Merge (Belegung nach dem Umlauf) erst gefunden, als der geteilte Test im Merge 3 von 60 Mal rot war.

**Getestet:** `npm run lint`, `npx tsc -b`, `npm test` (1656 grün in 122 Dateien), `npm run build`, `npm run check:contrast`, Prettier auf den geänderten Dateien unter `frontend/`; E2E voll zweimal je 63 von 64 (rot nur INT-32, allein grün), im Merge 134 von 134; Messungen wie in TASKS.md. Nicht getestet: E2E für „Stockwerk löschen“ und „Wieder aktivieren“ (nur gemessen), Screenreader, echte Handys, Safari, Firefox, Compose mit echtem Backend.

**Nächste Schritte:**
- Beim Merge: `PushSettings` mit `wrap` (INT-34), `sm:flex-wrap` für die Aktionen in `ui/Dialog.tsx` (INT-41/INT-14), wie in TASKS.md.
- Julian: Autofokus der Rückfragen entscheiden; Screenreader-Prüfung nach der Checkliste, danach PR.

**Nachtrag (08.11. abends, Durchsicht vor dem Push):**
- Ziel: Die Gegenprüfung „Tastatur und Fokus“ hatte zehn Befunde zum Beheben; die Liste für die Nacharbeit brach nach dem neunten ab. Der zehnte (axe `scrollable-region-focusable` in Sheets ohne Bedienelement im Inhalt) fehlte deshalb in TASKS.md und im Prüfprotokoll.
- Ergebnis: in TASKS.md INT-46 „Offen (08.11., vierte Gegenprüfung, für später)“ als (5) und im Prüfprotokoll unter „Offen“ eingetragen, nicht nachgemessen. Die Rückfrage „Neuen Link erstellen?“ behebt INT-41 selbst (Aktion „Behalten“); der Merge-Schritt `sm:flex-wrap` in `ui/Dialog.tsx` aus dem Eintrag davor ist damit nicht mehr nötig (TASKS.md und Prüfprotokoll angepasst).
- KI-Nutzung: Claude Code (Opus 5.5) hat die Ergebnisse der Gegenprüfung mit der Liste der Nacharbeit verglichen und die Doku ergänzt; die Rückfrage aus INT-41 im Browser auf dem Branch von INT-41 nachgemessen (22 px links über dem Dialog bei 1280 × 800 px).
- Getestet: nur Doku geändert.

---

## 2026-11-08 · Julian · INT-93, INT-94 (Entwurf Serienbuchungen: ADR-020, API, Regeln)

**Dauer:** ca. 3 h · **Branch:** aj8725/int-93-backend-serienbuchungen-wochentlich14-tagig (auf INT-25, dac3e78) · **Commits/PR:** „Part of INT-93: Entwurf Serienbuchungen (ADR-020, API, Regeln)“, lokal, noch nicht gepusht, kein PR
**KI:** Claude Code (Opus 5.5)

**Ziel:** Serienbuchungen für Backend (INT-93) und Frontend (INT-94) so festlegen, dass beide Seiten danach parallel gegen einen genauen Vertrag bauen können: Endpunkte mit JSON, Status und Fehlern, Regeln je Termin, Datenmodell, Pläne für Oberfläche und beide Ersatz-Backends, Merge-Hinweise.

**Gemacht:**
- Gelesen: Buchungsdomäne (`Booking`, Constraint, `BookingService`, `BookingRules`, `LeadTime`, `AlternativeSelection`, `BookingReleaseService`, `RoomBookingLock`, Benachrichtigungen), Buchungsdialog, „Meine Buchungen“, Stornodialog, beide Ersatz-Backends, Migrationen, dazu die offenen Branches (V7 INT-41, V8 INT-14, `cancelAllActiveOf` aus INT-14, Glocke aus INT-34, Einhängestellen in `server.cjs` und `fakeApi.ts`).
- `docs/serienbuchungen.md`: Begriffe, Regeln (wer, Plan mit Wiener Wanduhr, 16 Wochen, Prüfung der Anfrage in fester Reihenfolge, Status und Grund je Termin mit den Texten aus `BookingRules`, Vorschläge je Termin, Anlegen in einer Transaktion, Stornieren ab einem Termin, Auto-Storno im Freigabe-Job, Hinweis `SERIES_CANCELLED`), API mit Beispielen, V9 als SQL, Pläne Backend, Frontend und Ersatz-Backends, Merge-Hinweise.
- `docs/adr/adr-020-serienbuchungen.md` (Vorgeschlagen) und Zeile im Index, mit dem Hinweis, dass ADR-018 und ADR-019 auf den Branches von INT-41 und INT-14 liegen.
- `backend/src/test/resources/booking/series-cases.json`: 17 gemeinsame Fälle für Backend und beide Ersatz-Backends.
- `booking.series-max-weeks` in `application.yml` und `.env.example` (CLAUDE.md hatte den Parameter schon).
- TASKS.md (INT-93, INT-94: Status, Kriterien, Erledigt, Offen, Annahmen, Merge), CLAUDE.md „Offene Fragen“.

**Entscheidungen:**
- Vorgaben aus Linear INT-93/INT-94 übernommen. Alles darüber hinaus ist ein Vorschlag der KI und steht als Annahme in TASKS.md; die Fragen fürs Team in CLAUDE.md „Offene Fragen“ (Datenmodell, Zählung der 16 Wochen, erster Termin in den 30 Tagen, Auto-Storno mit stornierten Terminen, Vorschläge nur als Hinweis, Konto deaktivieren). In „Getroffene Entscheidungen“ eingetragen: nein, erst nach Bestätigung.

**Probleme / Erkenntnisse:**
- „Höchstens 16 Wochen ab dem ersten Termin“ lässt 16 oder 17 Termine zu; vorgeschlagen sind 16 (Enddatum spätestens am 112. Tag).
- Weil eine Serie immer am selben Wochentag liegt, sind Öffnungszeit, Raum und Student-Flag für alle Termine gleich; je Termin unterscheiden sich nur belegt, Limit und (beim ersten) der Vorlauf.
- Savepoints je Termin wären mit Hibernate riskant; unter der Sperre von Person und Raum reicht die Prüfung vor dem Einfügen, der Constraint bleibt das Netz.
- `BookingCancelled` mit `cancelledBy = null` schickte heute den Text „Die Verwaltung hat …“ (Notiz von Josef); der Entwurf belegt `null` für Serienstornierungen und schickt einen Hinweis je Serie, ohne das Record zu ändern (INT-14 baut es mit sechs Werten).
- Prettier formatiert Code-Blöcke in Markdown mit; eine Zeile, die mit „1. “ oder „2)“ beginnt, wird in einer Liste zur Unterliste. Umgebrochen, damit das nicht passiert.

**KI-Einsatz:**
- Wofür: Code und Branches lesen, Regeln und Vertrag entwerfen, gemeinsame Fälle mit einer Referenz-Umsetzung erzeugen (Skript außerhalb des Repos, mit `time.cjs` und `booking-rules.cjs` des Ersatz-Backends), Doku.
- Selbst geprüft/angepasst: Daten der Fälle über die Zeitumstellung und das späteste Enddatum mit `ZonedDateTime` (Java 21) gegengerechnet, Meldungen mit `de-AT` in Java und Node verglichen („Montag, 1. März 2027“, „Jänner“).

**Getestet:** Entwurf von V9 gegen eine eigene PostgreSQL 17 (Cluster im Scratch-Verzeichnis, nicht der Dienst auf 5432): V1 bis V6 und V9 laufen durch; die Proben auf die Constraints (fehlendes `ended_at`, unbekannter Rhythmus, aktive Serie ohne Person, derselbe Termin zweimal, Überschneidung, Löschen einer Serie mit Terminen) scheitern wie gewollt; die Abfrage für das Auto-Storno findet von vier Serien genau die zwei gemeinten und nutzt den neuen Index. Nicht Testcontainers mit PostgreSQL 16 und nicht mit V7/V8 davor. Prettier für die neuen Dateien und `docs/adr/README.md`. Nicht getestet: Code (es gibt noch keinen), Swagger, Oberfläche.

**Nächste Schritte:**
- Backend (INT-93) und Frontend (INT-94) parallel nach `docs/serienbuchungen.md`, Abschnitte 5 bis 7; beide prüfen die gemeinsamen Fälle.
- Team: Annahmen in TASKS.md und die Fragen in CLAUDE.md „Offene Fragen“ bestätigen.
- Merge: V9 erst nach INT-41 (V7) und INT-14 (V8).

---

## 2026-11-08 · Julian · INT-94 (Frontend Serienbuchungen: Dialog, Terminliste, Meine Buchungen, Ersatz-Backends)

**Dauer:** ca. 4 h, Nacharbeit ca. 2 h · **Branch:** aj8725/int-94-frontend-serienbuchung-im-buchungsdialog-mit (auf dem Entwurf ace6330 von INT-93) · **Commits/PR:** fünf „Part of INT-94“, in der Nacharbeit der Merge von INT-93, zwei „Part of INT-94“ und „Fixes INT-94: Nacharbeit aus der Prüfung (…)“; lokal, noch nicht gepusht, kein PR
**KI:** Claude Code (Opus 5.5)

**Ziel:** INT-94 nach dem Entwurf in `docs/serienbuchungen.md` (Abschnitte 6 und 7) umsetzen: „Wiederholen“ im Buchungsdialog nur für Mitarbeitende und Admins, Terminliste mit Zeichen und Wort je Termin, Buchen der freien Termine mit Ergebnis in einer Live-Region, Schild „Serie“ und Stornieren „Diesen und alle folgenden“ unter „Meine Buchungen“, beide Ersatz-Backends mit Drift-Test, Vitest und E2E mit axe.

**Gemacht:**
- API und Rechnen: `api/series.ts`, Felder in `api/bookings.ts`, `booking/series.ts` (Plan mit Wiener Wanduhr, Enddatum, Prüfung mit den Sätzen des Servers, Wörter und Ansagen), `BOOKING_RULES.seriesMaxWeeks`.
- Dialog: `SeriesFields`, `SeriesPreview`, `SeriesDone`; Serienmodus in `BookingForm` (Liste statt Vorschau und „Andere Möglichkeiten“, entprellt, Live-Region, Fehler nach 6.3, Standortwechsel), `BookingSheet` (Rolle aus `AuthContext`, „3 Termine buchen“, Doppelklick-Sperre, „Serie gebucht“).
- Meine Buchungen: `SeriesBadge`/`SeriesLine`/`SeriesRuleNotice`, `MyBookingItems`, `MyBookingsPage`, Wahl im `BookingActionDialog`, `useBookingActions` mit `DELETE /booking-series/{id}?from=`.
- Ersatz-Backends: `e2e/fake-api/series.cjs` (eingehängt neben INT-25 in `server.cjs`), `leadMessage` in `booking-rules.cjs`, `forOccurrence` in `alternatives.cjs`; `src/test/fakeSeriesApi.ts`, kleine Exporte und Felder in `fakeApi.ts`.
- Tests: Drift-Test `series.backend.test.mjs` (17 gemeinsame Fälle gegen beide Ersatz-Backends und den Plan des Dialogs), `series.test.ts`, `api/series.test.ts`, Blöcke in `BookingSheet.test.tsx` und `MyBookingsPage.test.tsx`, `rules.backend.test.mjs` erweitert; E2E `e2e/series.spec.ts` (6 Tests mit axe).
- Doku: TASKS.md (INT-94), `docs/design/README.md`, `docs/manual/nutzer.md`, README.

**Entscheidungen:**
- Umgesetzt wie im Entwurf; die Annahmen (1) bis (9) stehen weiter in TASKS.md. Neu bei der Umsetzung und ebenfalls im Review zu bestätigen: (10) bis (16) in TASKS.md (Rolle aus `AuthContext`, Hinweise des ersten Tages entfallen im Serienmodus, kurzer Tag in der Liste, „Nicht gebucht“ als `h3`, Ansage nach Standortwechsel, Toast „Termin storniert“, Satz unter „Bestätigen“). In CLAUDE.md eingetragen: nein (keine neue Frage über die vom Entwurf hinaus).

**Probleme / Erkenntnisse:**
- „Di., 1. Dez.“ endet mit einem Punkt: Ein Satz, der mit einem Tag endet, bekam „Dez..“. `sentence()` setzt den Punkt nur, wenn er fehlt.
- Die Fokussprünge nach einer 409 fanden „Termine“ zuerst nicht (Ziel `series` fehlte im Effekt des Formulars); der Vitest-Test fand es.
- Der Standort-Dialog schließt erst nach seiner Animation; bis dahin hat die Vorschau für den neuen Standort oft schon geantwortet. Die Ansage nimmt deshalb die neuen Zahlen gleich mit, sonst löst das nächste Ergebnis sie ab.
- Bei 320 px und 200 % Schrift ragte „3 Termine buchen“ über den Rand (Schaltflächen sind einzeilig); im Serienmodus bricht die Beschriftung jetzt um (`h-auto!`, `whitespace-normal!`).
- `git merge-tree` fand nach dem Doku-Commit einen neuen Konfliktbereich mit INT-14 in `docs/design/README.md` („Wo liegt was“: die Zeile `api/` liegt direkt über der Zeile `auth/`, die INT-14 ändert). Die Zeile `api/` bleibt deshalb wie auf `main`, `api/series.ts` steht in der Zeile `booking/` (fünfter Commit).
- Das Manual hat auf dem Stand vor INT-94 genau 20 Seiten; jede Zeile im Kapitel für Studierende schiebt eine 21. Seite an. Der Satz für Studierende steht deshalb im Abschnitt in `nutzer.md`.
- Die Uhr im Browser steht im E2E auf dem nächsten Werktag, der Server rechnet mit der echten Uhr: Serien beginnen deshalb am Werktag der Uhr abends (20:00, 21:00), nie am Tag danach (könnte Samstag sein, dann Öffnungszeit) und nie vor 09:50 (im Browser schon vorbei).

**KI-Einsatz:**
- Wofür: Code lesen, Umsetzung, Ersatz-Backends, Tests und Gegenproben (Skript außerhalb des Repos), Sichtprüfung per Playwright (1280 px, 320 px mit 100/150/200 % Schrift) mit Auswertung der Bilder, `git merge-tree` gegen die offenen Branches, Doku.
- Selbst geprüft/angepasst: Bilder der Sichtprüfung angesehen (daraus der doppelte Punkt und der Umbruch der Hauptaktion), Seitenzahl des Manuals.

**Getestet:** Frontend lint, `tsc -b`, Prettier (geänderte Code-Dateien; die Doku-Dateien scheitern an Prettier schon auf dem Stand vorher, nicht umformatiert), build, `check:contrast`. `npm test` 2032 Tests (vorher 1846): ein voller Lauf ganz grün, zwei weitere unter Last mit je einem roten Fokus-Test ohne Bezug zu INT-94 (`App.test.tsx`, `Dialog.test.tsx`), beide einzeln je dreimal grün. `npm run e2e:fake` 69 Tests (6 neu): 68 bzw. 67 grün; rot „Einchecken mit Countdown …“ (bekannt) und einmal a11y „Alle Buchungen mit Rückfrage“ (Überschrift nach 10 s nicht da), einzeln grün; `series.spec.ts` mit `my-bookings.spec.ts` einzeln 9 von 9. Gegenproben: 33 in Vitest rot (eine erst nach einem schärferen Test), 5 im E2E rot. Drift-Test: 17 gemeinsame Fälle gegen beide Ersatz-Backends und den Plan des Dialogs grün. `npm run manual:pdf`: 20 Seiten (mit dem Satz in `studierende.md` wären es 21). `git merge-tree --write-tree` gegen alle zehn Branches: keine neuen Konfliktbereiche gegenüber ace6330. Sichtprüfung per Playwright gegen dev:fake (1280 px, 320 px mit 100/150/200 % Schrift; Bilder angesehen). Nicht getestet: gegen das echte Backend (INT-93 entsteht parallel), Docker-Stack, Screenreader, echte Handys, Safari/iOS, Firefox, Kontrastmodus im Browser für die neuen Teile.

**Nacharbeit aus der Prüfung (08.11., danach):** Zuerst das fertige INT-93 (6e2258a) mit `git merge --no-ff` hereingeholt (ohne Konflikt) und Vertrag, Typen und beide Ersatz-Backends Feld für Feld verglichen; dann die Befunde zweier Prüfungen (F1-F1 bis F1-F6, F2-F1 bis F2-F4; die Liste kam nach F2-F4 abgeschnitten an), jeder zuerst nachgestellt (Probe in Vitest rot oder Playwright gegen `dev:fake`), Einzelheiten in TASKS.md bei INT-94:
- Abgleich mit INT-93: Der Drift-Test war nach dem Merge an Fall 18 rot („Ende muss auf einer vollen Minute liegen.“ fehlte in beiden Ersatz-Backends). Jetzt in `series.cjs` und `fakeSeriesApi.ts` direkt nach der Form; dazu stornieren beide eine automatisch stornierte Serie nicht mehr nach `CANCELLED`, schreiben `createdAt`/`endedAt` ohne Bruchteile, und der Vitest-Ersatz nennt bei 403/404 `title`. „Serie storniert: zweimal kein Check-in“ steht bei jedem Termin einer `AUTO_CANCELLED`-Serie (Prüfung von INT-93) und als eigener Absatz (F1-F6).
- Terminliste: „Erneut prüfen“ setzt den Fokus vorher auf „Termine“ (F1-F1, F2-F4: der Knopf verschwand mit dem Fokus, Tab ging zu „Schließen“); ohne Liste kein Abruf im Takt nach einem Fehler, und der Fehler geht über die höfliche Live-Region statt `role="alert"` (F1-F2: Fokus weg und Warnung alle 15 s); eine 400 mit Feld steht am Feld (F2-F2); „Termine buchen“ nach einem Fehler sagt, wie es weitergeht (F1-F3, F2-F2); „Die Termine werden noch geprüft.“ wird vom nächsten Ergebnis abgelöst (F2-F1).
- Wortlaut: „Termine buchen“ statt „0 Termine buchen“ (F1-F4), „Der Termin gehört zu einer Serie.“ statt „Er gehört …“ (F1-F5, Annahme (20)); nach der 409 `SERIES_NOTHING_FREE` zusätzlich eine sichtbare `Notice` (Regel des Sheets).
- Merge mit INT-14 (F2-F3): `auth()` in `BookingSheet.test.tsx` holt `updateSession` aus einem Spread und kompiliert vor und nach INT-14; der Vorschlag `as AuthContextValue` scheiterte am Merge-Baum selbst (TS2352).
- E2E neu: „Scheitert die Terminliste, hilft „Erneut prüfen“ mit der Tastatur weiter“ (503 per `page.route`, axe, Fokus auf „Termine“).
- Geänderte Erwartungen bestehender Tests, alle gewollt: 409-Test in `BookingSheet.test.tsx` erwartet „Termine buchen“ statt „0 Termine buchen“ und zusätzlich die sichtbare `Notice`; `MyBookingsPage.test.tsx` erwartet „Der Termin gehört zu einer Serie.“ und den Satz zum Auto-Storno auch beim laufenden Termin und als eigenen Absatz; der Drift-Test verlangt 18 statt 17 Fälle.
- Getestet: `npm run lint`, `npx tsc -b`, `npm test` 2048 grün (130 Dateien, beide Zonen; vorher 2032), `npm run build`, `npm run check:contrast`, Prettier (geänderte Code-Dateien), `npm run e2e:fake` 70 Tests, 69 grün, rot nur „Einchecken mit Countdown …“ (bekannt), `npm run manual:pdf` 20 Seiten. Gegen das echte Backend (Endstand INT-93 im Profil `dev` mit Demo-Daten, eigene PostgreSQL 17 lokal, nicht Testcontainers oder Compose mit 16; Vite mit Proxy darauf, Uhr im Browser Montag 09:50): `series.spec.ts` 7 von 7 grün mit axe; eigener Rauchtest (Lena bucht vier Dienstage, Max hat den dritten belegt: „3 Termine buchen“, „Serie gebucht“ mit „Nicht gebucht: Di., 24. Nov.“, Schild „Termin 1/2/4 von 4“ unter „Meine Buchungen“, „Diesen und alle folgenden“ ab dem 17.11. storniert 2, Toast „2 Termine storniert“; Sara ohne „Wiederholen“, API 403); Vergleich der vier Endpunkte samt Fehlern zwischen echtem Backend und `series.cjs` (25 gleiche Anfragen, 0 Unterschiede; mit `series.cjs` vor der Nacharbeit 12 Unterschiede). Gegenproben: 16 in Vitest rot, 1 im E2E rot, `tsc -b` des Merge-Baums mit INT-14 ohne Korrektur rot. Backend unverändert gegenüber INT-93: `test-compile` grün, `./mvnw -o test` 429 Tests, 197 ohne Docker grün, 232 in 23 Testcontainers-Klassen scheitern nur am fehlenden Docker. `git merge-tree --write-tree` gegen alle zehn Branches: dieselben Konfliktdateien wie auf ace6330. Nicht getestet: Docker-Stack, Screenreader, echte Handys, Safari/iOS, Firefox.
- KI: Claude Code (Opus 5.5): Merge und Vergleich (Skripte außerhalb des Repos gegen echtes Backend und Ersatz), Befunde nachgestellt und behoben, Tests mit Gegenproben, Rauchtest per Playwright mit Auswertung der Bilder, Doku. Selbst geprüft: jede Gegenprobe gelesen (welcher Test rot), die Bilder des Rauchtests (Liste, Ergebnis, Stornodialog), der Vergleich gegen den alten Ersatz als Probe, dass er Abweichungen findet.

**Nächste Schritte:**
- ~~Gegen das Backend von INT-93 laufen lassen, sobald es steht~~ (erledigt in der Nacharbeit; `series.spec.ts` gegen Compose mit Docker steht noch aus).
- Team: Annahmen (1) bis (22) in TASKS.md bestätigen; nach #44 `SERIES_CANCELLED` in `NotificationKind`.
- Merge: nach INT-93 (V9 erst nach V7/V8); `server.cjs`, `fakeApi.ts`, `docs/design/README.md`, README, TASKS.md wie notiert von Hand zusammenführen.

---

## 2026-11-08 · Julian · INT-93 (Backend Serienbuchungen: V9, Vorschau, Anlegen, Stornieren, Auto-Storno)

**Dauer:** ca. 4 h, Nacharbeit ca. 2 h · **Branch:** aj8725/int-93-backend-serienbuchungen-wochentlich14-tagig (auf dem Entwurf ace6330) · **Commits/PR:** „Part of INT-93: Serienbuchungen im Backend (V9, Vorschau, Anlegen, Stornieren, Auto-Storno)“, danach „Fixes INT-93: Nacharbeit aus der Prüfung (Auto-Storno mit Check-in, Ende auf der Minute, Anonymisierung, Sperren, Swagger)“; lokal, noch nicht gepusht, kein PR
**KI:** Claude Code (Opus 5.5)

**Ziel:** Das Backend von INT-93 genau nach dem Vertrag aus `docs/serienbuchungen.md` (Abschnitte 2 bis 5) bauen: Migration V9, Entity und Repository, Dienst mit den Regeln je Termin aus `BookingRules`, vier Endpunkte mit Swagger, neue Felder an den Buchungsantworten, Auto-Storno im Freigabe-Job mit Hinweis, Parameter `booking.series-max-weeks`; dazu Tests für jedes Kriterium aus Linear.

**Gemacht:**
- Datenmodell: `V9__booking_series.sql` wie im Entwurf, `BookingSeries`, `Booking.series`, `BookingSeriesRepository` (Belegung des Raums und Termine einer Serie, native Abfrage für das Auto-Storno), `"series"` in den drei `@EntityGraph` von `BookingRepository`.
- Regeln ohne Datenbank: `SeriesPlan` (Wiener Wanduhr, Wiener Tage, 16 Wochen), `SeriesRules` (Anfrage Schritte 3 bis 8, Status je Termin, Folge der verpassten Check-ins); aus `BookingRules`/`LeadTime` kommen Form, 30 Tage, Vorlauf, Öffnungszeit, Limit und alle Texte. `RoomOpeningHours` wählt die Öffnungszeit für `BookingService` und Serien; `AlternativeSelection.forSeries` (1 je Gruppe, ohne 30 Tage).
- `BookingSeriesService` und `BookingSeriesController` (Tag „Serien“): Vorschau, Anlegen in einer Transaktion mit Sperre Person → Raum, Lesen, Stornieren ab einem Termin oder ganz; 409 `SERIES_NOTHING_FREE` in `BookingExceptionHandler`; `seriesId`/`series` an `BookingResponse`, `MyBookingResponse`, `AdminBookingResponse`.
- Auto-Storno `SeriesAutoCancel` im Freigabe-Job (`Result.seriesCancelled`), Hinweis `SERIES_CANCELLED` (Auto-Storno und Verwaltung), `BookingCancelled` mit `cancelledBy = null` ohne Hinweis je Termin.
- Tests: 62 ohne Datenbank (Plan, Regeln mit den 17 gemeinsamen Fällen, Vorschläge, Texte, Dienst mit Mockito, Web-Schicht mit der echten `SecurityConfig`, Swagger) und 31 mit Datenbank (`BookingSeriesIntegrationTest` 16, `SeriesAutoCancelIntegrationTest` 7, `SchemaIntegrationTest` 8 neu); bestehende Tests nur um den neuen Wert ergänzt (`new BookingProperties(…, 16)` in vier Tests, `new BookingResponse(…, null)` in `BookingControllerLocationTest`), keine Erwartung geändert.
- Doku: TASKS.md (INT-93), README (Tabelle der Buchungsregeln, Abschnitt „Serienbuchungen“), CLAUDE.md (Datenmodell, Offene Fragen), `docs/serienbuchungen.md` und ADR-020 („Umgesetzt“, drei Punkte der Umsetzung).

**Entscheidungen:**
- Vertrag und Regeln aus dem Entwurf umgesetzt, wie sie dort stehen. Abweichungen nur im Inneren oder wo der Entwurf nichts sagt, als Annahmen (11) bis (16) in TASKS.md bei INT-93: Auto-Storno in eigenem Baustein (sonst ein Kreis mit dem Freigabe-Job), „(1 Termin).“ im Hinweis der Verwaltung, nur eine `ACTIVE`-Serie wird `CANCELLED`, Zeitpunkte ohne Bruchteile, Vorschläge je Termin in eigener lesender Transaktion. In „Getroffene Entscheidungen“ eingetragen: nein, das Team bestätigt erst (CLAUDE.md „Offene Fragen“).
- CLAUDE.md: die Zeile BookingSeries (mit `series_id` an Booking) steht als eigene Zeile nach Booking, damit sie nicht an die geänderte Zeile User aus INT-14 grenzt.

**Probleme / Erkenntnisse:**
- `BookingSeriesService` braucht den Freigabe-Job (`releaseExpiredOverlapping`), der Job braucht das Auto-Storno: als Methode im Dienst wäre das ein Kreis, den Spring Boot ablehnt. Deshalb `SeriesAutoCancel`.
- Eine abgebrochene Abfrage in derselben Transaktion hätte in PostgreSQL alles danach mitgerissen; die Vorschau prüft deshalb die Termine zuerst und holt die Vorschläge je Termin in eigener lesender Transaktion.
- Eine Buchung, die nach der Sperre an der Prüfung „belegt“ vorbei kommt, lässt sich im Test nachstellen: eine zweite Transaktion fügt sie ein und committet erst, wenn das Anlegen nachweislich am Constraint wartet (`pg_stat_activity`, `wait_event_type = 'Lock'`). Ergebnis: 409 `ROOM_TAKEN`, auch Termin 1 zurückgerollt.
- Der erste Lauf der Gegenproben war wertlos: Das Skript fand `mvnw.cmd` nicht und meldete jeden Lauf als rot. Gemerkt, weil alle Zusammenfassungen leer waren und der Lauf zu schnell fertig war; danach mit einer Grundlinie ohne Mutation (alle Gruppen grün) und nur „rot“, wenn wirklich ein Test fehlschlägt.
- AES-GCM verschlüsselt denselben PIN jedes Mal anders; „verschiedene verschlüsselte PINs“ beweist also nichts. Der Test prüft je Termin einen gültigen PIN, nicht dass sie verschieden sind.

**KI-Einsatz:**
- Wofür: Code und Vertrag lesen, Umsetzung, Tests, Integrationstests gegen eine eigene PostgreSQL 17 (Skripte außerhalb des Repos: Kopie des Backends ohne Container-Bean, je Klasse eine frische Datenbank), Gegenproben per Skript, `git merge-tree` gegen die offenen Branches, Doku.
- Selbst geprüft/angepasst: Texte der Hinweise und Meldungen gegen den Vertrag, Ergebnisse jeder Gegenprobe gelesen (Grundlinie grün, Mutation rot), Protokolle der Integrationstests auf Fehler im Hintergrund (nur die zwei gewollten Verletzungen des Constraints).

**Getestet:** Backend `test-compile` grün; `./mvnw -o test` 423 Tests, alle 193 ohne Docker grün (62 neu), die 230 mit Datenbank scheitern dort nur am fehlenden Docker. Gegen eine eigene PostgreSQL 17 (nicht Testcontainers mit 16): alle 24 Klassen mit Datenbank je mit frischer Datenbank in einem Durchgang grün (233 Tests), danach `BookingSeriesIntegrationTest` (16) und `SeriesAutoCancelIntegrationTest` (7) auf dem Endstand noch einmal grün; 16 Termine anlegen 151 bis 157 ms, Vorschau 12 bis 13 ms. 38 Gegenproben, 35 rot, 3 grün und erklärt (je zwei Prüfungen, die sich decken; zusammen gebrochen rot). Frontend unverändert, trotzdem lint, `tsc -b`, `npm test` 1846 grün, build, `check:contrast` (zwei Tests lesen geänderte Backend-Dateien); `e2e:fake` nicht gelaufen. `git merge-tree` gegen die Branches der Merge-Liste und INT-94: keine neue Konfliktdatei gegenüber ace6330. Nicht getestet: Testcontainers mit PostgreSQL 16, V9 nach V7/V8, Swagger-UI im Browser, Push an echte Geräte, mehrere Instanzen (ShedLock), Oberfläche (INT-94), Merge mit INT-14.

**Nacharbeit aus der Prüfung (08.11., danach):** Zwei Prüfungen meldeten 8 Befunde (B1-F1 bis B1-F5, B2-F1 bis B2-F3); jeder zuerst nachgestellt (ein Test nur im Scratch gegen eine lokale PostgreSQL 17 auf dem alten Stand, Mutationen, `/v3/api-docs`), 6 behoben, 2 mit Grund notiert (Einzelheiten in TASKS.md bei INT-93):
- Auto-Storno (B1-F1): Ein Termin mit Check-in, der danach storniert wurde (z. B. von der Verwaltung, solange er lief), zählte nicht; „freigegeben, mit Check-in storniert, freigegeben“ stornierte die Serie mit dem Text „Zweimal hintereinander kein Check-in“. Jetzt unterbricht jeder Termin mit `checked_in_at` die Folge, in Java (`SeriesRules`, `SeriesOccurrenceRow.checkedInAt`) und in der Kandidaten-Abfrage.
- Ende auf der Minute (B1-F2): Ein Ende mit Sekunden wurde gebucht, die Serie speicherte aber nur Minuten. Jetzt 400 an `end` „Ende muss auf einer vollen Minute liegen.“ (nur Serien); gemeinsamer Fall 18 in `series-cases.json`. Folge für INT-94: beide Ersatz-Backends brauchen die Regel, sonst wird der Drift-Test dort nach dem Merge rot (einmal nachgesehen).
- Anonymisierung (B2-F1): `ck_booking_series_active_user` aus V9 entfernt; eine Serie, die von selbst endet, bleibt `ACTIVE` und hätte sich sonst nie anonymisieren lassen. Notiz bei INT-48.
- Sperren (B2-F2, B2-F3): Neuer Integrationstest mit zwei Personen und sich überschneidenden Serien zugleich (beide bekommen ihre Serie, die gemeinsamen Wochen stehen einmal in `skipped`); `InOrder` prüft das Lesen nach der Sperre des Raums; der Doppelklick-Test erwartet jetzt „409 SERIES_NOTHING_FREE“ statt nur 409. Auf dem alten Stand blieben mit verschobener oder fehlender Sperre alle Tests grün.
- Swagger (B1-F5): Fehler 400 bis 404 der vier Endpunkte als `application/problem+json` mit dem neuen Schema `SeriesProblem` statt mit dem Schema der Erfolgsantwort.
- Notiert (B1-F3, B1-F4): 16 Hinweise `ACCESS_CHANGED` für eine Serie mit 16 Terminen, wenn die Zugangsart wechselt (so baut INT-96 es für jede Buchung, Team entscheidet, CLAUDE.md „Offene Fragen“ (7)); die API unterscheidet vom Auto-Storno stornierte Termine nicht von vorher stornierten, deshalb beschreibt „Serie storniert: zweimal kein Check-in“ in INT-94 jetzt die Serie bei jedem ihrer Termine (`docs/serienbuchungen.md` 6.4, „Offene Fragen“ (8)).
- Geänderte Erwartungen bestehender Tests, alle gewollt: `SeriesRulesTest` zählt 18 statt 17 gemeinsame Fälle; `activeSeriesNeedsAPersonEndedOnesNotAfterAnonymising` ist durch `aSeriesThatEndedOnItsOwnCanBeAnonymisedLikeItsBookings` ersetzt (der Constraint ist weg); der Doppelklick-Test prüft schärfer; `twoReleasedInARowAmongTheDecidedOccurrences` bekommt Zeilen statt Status (Erwartungen gleich).
- Getestet: Backend `test-compile` grün, `./mvnw -o test` 429 Tests, alle 197 ohne Docker grün (4 neu), die 232 mit Datenbank scheitern dort nur am fehlenden Docker. Gegen eine eigene PostgreSQL 17 (nicht Testcontainers mit 16): alle 23 Klassen mit Datenbank in einem Durchgang grün (232 Tests), darunter `BookingSeriesIntegrationTest` 17, `SeriesAutoCancelIntegrationTest` 8, `SchemaIntegrationTest` 16, `BookingIntegrationTest` 21, `BookingAlternativesIntegrationTest` 9, `CheckInIntegrationTest` 9, `RoomStateIntegrationTest` 9 (Freigabe-Job), `NotificationIntegrationTest` 18 und `DoorPinIntegrationTest` 10; im Protokoll nur die gewollten Verletzungen der Constraints. 16 Termine anlegen 63 bis 93 ms. 13 Gegenproben-Läufe, 11 rot, 2 grün und erklärt (Prüfung in Java hinter der Abfrage; ohne die Sperre der Person reiht die Sperre des Raums den Doppelklick). Frontend unverändert: `npm run lint`, `npx tsc -b`, `npm test` 1846 grün (124 Dateien, beide Zonen), `npm run build`, `npm run check:contrast`, `npm run e2e:fake` 63 von 63 grün. `git merge-tree` gegen die Branches der Merge-Liste und INT-94: keine neue Konfliktdatei. Nicht getestet: Testcontainers mit PostgreSQL 16, V9 nach V7/V8, Swagger-UI im Browser, INT-94 mit den beiden Folgen.
- KI: Claude Code (Opus 5.5): Befunde nachgestellt, behoben oder notiert, Tests mit Gegenproben, Integrationstests gegen eine lokale PostgreSQL 17, Doku. Selbst geprüft: jede Gegenprobe gelesen (welcher Test rot, mit welcher Meldung), die Ausgabe der Nachstellung auf dem alten Stand.

**Nächste Schritte:**
- Review von INT-93; Annahmen (11) bis (22) in TASKS.md und die Fragen (1) bis (8) in CLAUDE.md „Offene Fragen“ bestätigen.
- Mit Docker einmal `./mvnw verify` (Testcontainers mit PostgreSQL 16 wie in CI).
- PR erst nach INT-41 (V7) und INT-14 (V8); nach INT-14 braucht `BookingSeriesControllerTest`/`BookingSeriesApiDocsTest` `AccountTokenValidator` im `@Import` und `@MockitoBean AccountLookup`.
- INT-94 (Oberfläche, Ersatz-Backends) gegen diesen Stand prüfen; dort die Regel „Ende muss auf einer vollen Minute liegen.“ in beiden Ersatz-Backends (Fall 18) und „Serie storniert: zweimal kein Check-in“ bei jedem Termin einer automatisch stornierten Serie nachziehen.

---

## 2026-11-08 · Julian · INT-93 (Abschluss: Merge-Hinweise und Javadoc)

**Dauer:** ca. 1 h · **Branch:** aj8725/int-93-backend-serienbuchungen-wochentlich14-tagig · **Commits/PR:** „Fixes INT-93: Merge-Hinweise und Javadoc nachgezogen“; der Commit der Nacharbeit heißt seit dem Umbenennen „Part of INT-93: Nacharbeit aus der Prüfung (…)“ (6e2258a, Baum unverändert), damit „Fixes INT-93“ nur im letzten Commit steht; lokal, noch nicht gepusht, kein PR
**KI:** Claude Code (Opus 5.5)

**Ziel:** INT-93 abschließen: veraltete Javadoc zur Person einer Serie, falscher Branch in der Statuszeile von INT-94, Merge-Hinweise mit allem, was `git merge-tree` nicht sieht, an einem echten Probe-Merge mit INT-41 und INT-14 nachgeprüft.

**Gemacht:**
- `BookingSeries.user`: Javadoc sagt jetzt, dass `user_id` in jedem Status leer werden kann, auch bei `ACTIVE` (der Constraint `ck_booking_series_active_user` ist seit der Nacharbeit weg). Weitere Stellen gesucht, keine veraltete gefunden.
- TASKS.md: Statuszeile von INT-94 mit dessen eigenem Branch; bei INT-93 Abschluss (Erledigt, Getestet, Nicht getestet), „Offen“ mit dem neuen letzten Commit, „Achtung (Merge, Abschluss)“ mit (a) bis (d).
- `docs/serienbuchungen.md` 8: Reihenfolge mit INT-46, ADR-Index als einziger Textkonflikt, Punkt 3 mit dem gemessenen Fehler, Punkt 8 neu (was nach dem Deaktivieren eines Kontos API und „Meine Buchungen“ zeigen), neu 11 (`CalendarControllerTest` nach INT-41: `, null`) und 12 (der Probe-Merge). CLAUDE.md „Offene Fragen“ (6) verweist darauf.

**Entscheidungen:**
- Keine neue. Was beim Deaktivieren mit der Serie passiert, bleibt Frage (6) fürs Team; Punkt 8 beschreibt nur den Ist-Zustand nach dem Merge. In CLAUDE.md eingetragen: nur der Verweis bei (6).

**Probleme / Erkenntnisse:**
- `git merge-tree` meldet für INT-41 und INT-93 keinen Konflikt, trotzdem kompiliert der Merge nicht: `CalendarControllerTest` (INT-41) baut `MyBookingResponse` mit 12 Argumenten, INT-93 hängt `series` an. Ein Probe-Merge mit `test-compile` findet so etwas, der Textvergleich nicht.
- Nach dem Deaktivieren bleibt die Serie auf Dauer `ACTIVE` mit `remaining` 0: `DELETE` storniert nichts mehr und setzt sie deshalb nicht auf `CANCELLED`, und das Auto-Storno findet keine künftigen Termine. Die Person sieht das erst nach dem Wiederaktivieren (vorher 401).
- Die Merges von INT-41 und INT-14 auf INT-25 haben eigene Konflikte (`server.cjs`, README, Design- und Manual-README, `useDebouncedValue.ts`, `BookingControllerLocationTest`); für den Probe-Merge nur grob zusammengeführt, das Frontend dort nicht geprüft.

**KI-Einsatz:**
- Wofür: Suche nach veralteten Kommentaren, Probe-Merge im Scratch-Verzeichnis (`git clone --shared`), `test-compile` und Tests darin, eine Nachstellung zum Deaktivieren als Testmethode nur im Probe-Merge gegen eine eigene PostgreSQL 17, eine Probe in Vitest für „Meine Buchungen“ im Worktree von INT-94 (danach mit `git checkout` entfernt), Doku.
- Selbst geprüft/angepasst: die Ausgabe der Nachstellung Zeile für Zeile gegen den Text von Punkt 8, die Fehlermeldungen von `test-compile` und der Kontexte.

**Getestet:** Backend `./mvnw -o -q test-compile` grün; `./mvnw -o test` 429 Tests, alle 197 ohne Docker grün, die 232 mit Datenbank scheitern nur am fehlenden Docker. Gegen eine eigene PostgreSQL 17 (nicht Testcontainers mit 16), je Klasse eine frische Datenbank: `BookingSeriesIntegrationTest` 17 und `SeriesAutoCancelIntegrationTest` 8 grün. Probe-Merge (INT-25, INT-41 4000ee5, INT-14 18bad9b, dann INT-93): Textkonflikt nur `docs/adr/README.md`; `test-compile` rot nur in `CalendarControllerTest`, mit `, null` grün; die zwei Serien-`@WebMvcTest` ohne die Beans von INT-14 mit 12 bzw. 7 Fehlern, mit ihnen 69 Serien-Tests ohne Datenbank grün; `CalendarControllerTest` 14 grün mit `, null` und den Ergänzungen aus INT-14; gegen PostgreSQL 17 Flyway V1 bis V9 der Reihe nach und grün `BookingSeriesIntegrationTest` (17 plus Nachstellung), `SeriesAutoCancelIntegrationTest` 8, `SchemaIntegrationTest` 16, `UserAdminIntegrationTest` 11, `NotificationIntegrationTest` 18. Keine Gegenprobe (kein Test neu oder geändert). Nicht getestet: Testcontainers mit PostgreSQL 16, der Probe-Merge mit den übrigen Branches der Liste, das Frontend im Probe-Merge, Push an echte Geräte.

**Nächste Schritte:**
- INT-94 holt diesen Stand herein (Merge-Hinweise, Javadoc).
- Team: Frage (6) in CLAUDE.md anhand von `docs/serienbuchungen.md` 8, Punkt 8 entscheiden.
- Beim Merge nach INT-41: `, null` in `CalendarControllerTest`; nach INT-14: die zwei `@WebMvcTest` ergänzen; ADR-Index 018, 019, 020.

---

## 2026-11-08 · Julian · INT-94 (Abschluss: INT-93 hereingeholt, „Bis“, Raumcode, große Schrift, Merge-Hinweise)

**Dauer:** ca. 2 h · **Branch:** aj8725/int-94-frontend-serienbuchung-im-buchungsdialog-mit · **Commits/PR:** „Part of INT-94: INT-93-Abschluss hereingeholt (Merge-Hinweise, Javadoc)“ (Merge von be355ca, seit dem Umbenennen 2804175; der Merge heißt jetzt 470faf9, der letzte Commit „Part of INT-94: Nacharbeit (…)“ 3ca8fe1), „Fixes INT-94: Nacharbeit („Bis“ bei Fehler des Servers, Raumcode ohne Umbruch, Titel im Vitest-Ersatz, Merge-Hinweise)“; die Commits der Nacharbeit heißen seit dem Umbenennen „Part of INT-94: …“ (Merge d274139, 106ebcc, f4fac09, 9a2a623), damit „Fixes INT-94“ nur im letzten steht; lokal, noch nicht gepusht, kein PR
**KI:** Claude Code (Opus 5.5)

**Ziel:** INT-94 abschließen: den Abschluss von INT-93 hereinholen, die Restbefunde beheben (Titel im Vitest-Ersatz, widersprüchliche Sätze an „Bis“, Raumcode am Bindestrich getrennt), 320 px mit 200 % Schrift mit der echten Browser-Schrift messen, Merge-Hinweise prüfen.

**Gemacht:**
- INT-93 be355ca (seit dem Umbenennen 2804175) mit `git merge --no-ff` hereingeholt (Konflikt nur in der Statuszeile von INT-94, die von hier bleibt); Hash 06d59a5 → 6e2258a in TASKS.md und SESSIONS.md; `---` vor dem Eintrag von INT-93 (er hing nach dem ersten Merge ohne Trennlinie am Eintrag von INT-94).
- `fakeSeriesApi.ts`: 400 „Failed to read request“ (und die zwei „Failed to convert …“) mit `title` „Bad Request“ wie Spring und `server.cjs`.
- `BookingForm`/`SeriesFields`: Ein Fehler des Servers an „Bis“ steht allein am Feld, ohne den eigenen Hinweis „16 Termine, … Höchstens 16 Wochen …“.
- `SeriesPreview`: Raumcode in „Stattdessen frei“ als eigenes Element mit `whitespace-nowrap` (`RoomInSentence`, `splitRoomName`).
- Tests: drei neue in Vitest, eine Erwartung schärfer (Beschreibung von „Bis“ genau der Satz des Servers).
- Doku: TASKS.md (INT-94 Abschluss, Annahmen (23) und (24), „Achtung (für INT-46)“, „Achtung (Merge, Abschluss)“), `docs/design/README.md` (Serienbuchungen, Liste), `docs/serienbuchungen.md` (6.1, 6.2).

**Entscheidungen:**
- Raumcode im Satz ohne Umbruch, aber nicht als Schild (der Satz bleibt in der Lesestimme); Annahme (24). Hinweis an „Bis“ fällt bei einem Fehler des Servers ganz weg, statt einen gekürzten Hinweis zu zeigen; Annahme (23). In CLAUDE.md eingetragen: nein.
- 320 px mit 200 % Schrift: nichts am Serienteil geändert; was fehlt, liegt im `Sheet` (Fokus beim Umlauf außerhalb des Bildes) und steht als Notiz für INT-46 in TASKS.md.

**Probleme / Erkenntnisse:**
- Mit der Seitenschrift (`html { font-size: 200% }`) greift `low:` nicht, weil Media Queries mit der Schrift des Browsers rechnen; dann scrollt der Inhalt in 32 px Höhe. Mit der Browser-Schrift (CDP `Page.setFontSizes`, wie Chrome Text vergrößert) scrollt das ganze Sheet, und Tab erreicht alles.
- Die Fokusfalle von Radix setzt den Fokus beim Umlauf mit `preventScroll`: Unter `low:` steht „Schließen“ nach Tab vom letzten Element rund 6 400 px über dem Bild, auch ohne Serie (2 600 px). Das ist ein Thema des `Sheet`, nicht der Serie.
- `cn` ist nur `clsx`: Neben `wrap` (setzt `text-left`) wirkt ein `text-center` nicht, weil `.text-left` im CSS danach steht. Für die Merge-Notiz zu `wrap` wichtig.
- Die zugeteilten Ports 8733 und 5733 waren von einem anderen Lauf belegt; Ersatz und Vite liefen deshalb auf 18733 und 15733 (fremde Prozesse nicht angefasst).

**KI-Einsatz:**
- Wofür: Merge, Code und Tests, Gegenproben per Skript (je eine Mutation, danach zurück), Messungen per Playwright gegen `dev:fake` (Zeilen des Raumcodes über `Range.getClientRects`, Tab-Reihenfolge mit Lage im Bild, Breite im Sheet, axe), Probe-Merge mit INT-46 im Scratch, `git merge-tree`, Doku.
- Selbst geprüft/angepasst: Bilder der Zeile „Stattdessen frei“ vorher und nachher (1280 px, 320 px mit 200 %), Bilder des Sheets unter `low:`, die Ursache in `@radix-ui/react-focus-scope` nachgelesen, die Reihenfolge von `.text-left` und `.text-center` im gebauten CSS.

**Getestet:** `npm run lint`, `npx tsc -b`, `npm test` 2054 grün (130 Dateien, beide Zonen; vorher 2048), `npm run build`, `npm run check:contrast`, Prettier (geänderte Code-Dateien und `docs/serienbuchungen.md`), `npm run e2e:fake` 70 von 70 grün, `npm run manual:pdf` 20 Seiten, Backend `./mvnw -o -q test-compile` grün. Gegenproben: 4 Mutationen, alle rot (5 rote Tests). Playwright gegen `dev:fake`: „IV-0.01“ vorher bei 1280 und 768 px auf zwei Zeilen, nachher bei 1280/768/375/320 px in einer; bei 320 px mit 200 % und 150 % Browser-Schrift ragt nichts aus dem Sheet; 320 × 640 und 320 × 568 mit 200 % Browser-Schrift: das ganze Sheet scrollt, Tab erreicht 15 von 15, außer beim Umlauf jedes im Bild; axe ohne Verstöße. Probe-Merge mit INT-46 (1ec23a5): ein Konflikt in `BookingSheet.tsx`, beide Änderungen behalten, `tsc` (App, Node, E2E) grün, `BookingSheet.test.tsx` und `api/series.test.ts` 148 grün; mit `wrap` statt der Klassen ebenfalls grün (128). `git merge-tree --write-tree` gegen alle Branches der Liste: je Datei dieselben Konfliktbereiche wie auf 9a2a623; gegen INT-14, INT-41 und #44 dieselben wie auf INT-93, gegen INT-46 der eine aus INT-94 (`BookingSheet.tsx`). Nicht getestet: `series.spec.ts` gegen das echte Backend (kein API-Code geändert), Screenreader, echte Handys, Safari/iOS, Firefox, Kontrastmodus für die geänderte Zeile, der Merge mit INT-14/INT-41/#44 gebaut.

**Nächste Schritte:**
- Review von INT-93 und INT-94, Annahmen (1) bis (24) bestätigen.
- INT-46: Fokus beim Umlauf im `Sheet` unter `low:` sichtbar machen (TASKS.md INT-94, „Achtung (für INT-46)“).
- Merge: INT-93 vor INT-94; Konflikt mit INT-46 in `BookingSheet.tsx` (beides behalten); nach #44 `SERIES_CANCELLED` in `NotificationKind`.

---

## 2026-11-08 · Julian · INT-93 (Gegenprüfung: Merge-Hinweise zu ADR-Index, push.cjs und der Kette aller Branches)

**Dauer:** ca. 1 h · **Branch:** aj8725/int-93-backend-serienbuchungen-wochentlich14-tagig · **Commits/PR:** „Fixes INT-93: Merge-Hinweise aus der Gegenprüfung (ADR-Index, push.cjs, Kette aller Branches)“ (339ab07; seit dem Probe-Merge 4 „Part of INT-93: …“, 7c89341, Baum unverändert); der Abschluss davor heißt seit dem Umbenennen „Part of INT-93: Merge-Hinweise und Javadoc nachgezogen“ (2804175, vorher be355ca, Baum unverändert), damit „Fixes INT-93“ nur im letzten Commit steht; lokal, noch nicht gepusht, kein PR
**KI:** Claude Code (Opus 5.5)

**Ziel:** Die Restbefunde der Gegenprüfung und des Probe-Merge 3 zu INT-93 nachstellen und in die Merge-Hinweise bringen: fehlender Konflikt in `docs/adr/README.md` in Punkt 12, veralteter Absatz zu ADR-020 nach dem Merge, `SERIES_CANCELLED` in `push.cjs`, `CalendarControllerTest`.

**Gemacht:**
- `docs/serienbuchungen.md` 8: Punkt 2 (Absatz zu ADR-020 nach dem Merge kürzen), Punkt 4 (`KINDS` in `push.cjs`, Kommentar dort, Vorschlag Drift-Test nach dem Merge), Punkt 11 (Zeile 215 nach allen Branches), Punkt 12 (Konflikte je Merge, mit `docs/adr/README.md`), Punkt 13 neu (Kette aller Branches).
- TASKS.md INT-93: Gegenprüfung (Erledigt, Getestet, Nicht getestet), „Offen“ mit dem neuen letzten Commit, „Achtung (Merge, Gegenprüfung)“ (e) bis (h).

**Entscheidungen:**
- Kein Drift-Test für die Arten der Benachrichtigungen auf diesem Branch: `api/notifications.ts` und `push.cjs` gibt es hier nicht, ein Test ohne sie prüfte nichts. Steht als Vorschlag für nach dem Merge in Punkt 4. In CLAUDE.md eingetragen: nein.

**Probleme / Erkenntnisse:**
- Der Absatz zu ADR-020 unter dem Index wird nach dem Merge falsch, ohne dass Git dort einen Konflikt meldet; nur die Tabellenzeilen kollidieren.
- `git merge-tree` in einem bare Clone liest `.gitattributes` nicht und meldet deshalb `SESSIONS.md` als Konflikt, obwohl `merge=union` gilt.
- `CalendarControllerTest` (12 statt 13 Argumente) und die WebMvc-Tests stehen seit dem Abschluss in Punkt 3 und 11; der Probe-Merge 3 hatte dafür eigene Integrationsfixes (87a8dc2, 94e9f1d).

**KI-Einsatz:**
- Wofür: Probe-Merges im Scratch (bare `git clone --shared`, `git merge-tree --write-tree`, `git commit-tree`, ein kleines Skript zum Auflösen nach Regeln), Suche nach Aufzählungen von `NotificationKind` in #44 und INT-14, Lesen des Protokolls von Probe-Merge 3, Doku.
- Selbst geprüft/angepasst: jede Konfliktstelle als Text angesehen (ADR-Zeilen, „Offene Fragen“, `BookingForm.tsx` von INT-46), die Zeilennummer in `CalendarControllerTest` am Integrationsfix des Probe-Merge 3.

**Getestet:** Backend `./mvnw -o -q test-compile` grün; `./mvnw -o test` 429 Tests, 0 Failures, alle 197 ohne Docker grün, die 232 in 23 Klassen mit Datenbank scheitern nur am fehlenden Docker. Mit `git merge-tree`: INT-25 + INT-41 Konflikt nur `server.cjs`, darauf INT-14 sieben Dateien mit `docs/adr/README.md`; Kette aller Branches bis INT-46 88128c7, dann INT-93: nur `docs/adr/README.md` und `CLAUDE.md`. Keine Gegenprobe (kein Test neu oder geändert). Nicht getestet: Testcontainers mit PostgreSQL 16, die Kette gebaut oder mit Tests (die Integrationstests auf PostgreSQL 17 stammen aus dem Protokoll von Probe-Merge 3, einem anderen Lauf).

**Nächste Schritte:**
- INT-94 holt diesen Stand herein.
- Beim Merge: ADR-Index 018, 019, 020 und den Absatz darunter kürzen; nach #44 `SERIES_CANCELLED` in `NotificationKind` und `KINDS`.

---

## 2026-11-08 · Julian · INT-94 (Gegenprüfung: Vitest-Ersatz, Grenze an „Bis“, Manual im Merge, Kette aller Branches)

**Dauer:** ca. 2 h · **Branch:** aj8725/int-94-frontend-serienbuchung-im-buchungsdialog-mit · **Commits/PR:** „Part of INT-94: INT-93-Gegenprüfung hereingeholt (…)“ (Merge von 339ab07, seit dem Probe-Merge 4 7c89341, Merge fb34223), „Fixes INT-94: Gegenprüfung (Text im Vitest-Ersatz, bekannte Grenze an „Bis“, Manual und Kette aller Branches)“ (seit dem Probe-Merge 4 „Part of INT-94: …“, d6868e7); vorher umbenannt, Bäume gleich: der Abschluss von INT-94 e5f5af3 → 3ca8fe1 und der von INT-93 be355ca → 2804175 (beide „Part of“), der Merge 167c898 → 470faf9, damit „Fixes INT-93“ und „Fixes INT-94“ je nur im letzten Commit stehen; lokal, noch nicht gepusht, kein PR
**KI:** Claude Code (Opus 5.5)

**Ziel:** Die Restbefunde der Gegenprüfung und des Probe-Merge 3 zu INT-94 nachstellen, die echten beheben, die übrigen begründen und die Merge-Hinweise auf die Kette aller Branches bringen.

**Gemacht:**
- Commits umbenannt (`git filter-branch --msg-filter` über dac3e78..HEAD), INT-93 auf 2804175 gesetzt, dort die Gegenprüfung 339ab07 (jetzt 7c89341), hier hereingeholt; `---` vor dem Eintrag von INT-93 in SESSIONS.md wieder gesetzt, Hashes nachgezogen.
- `fakeSeriesApi.ts`: unlesbares `from` bei `DELETE /booking-series/{id}` mit dem Text des Backends „Failed to convert 'from' with value: 'gestern'“ (Hilfe `unconvertible`); der Test „Ersatz wie das Backend: unlesbarer Body oder Parameter …“ erwartet ihn.
- „Bis“ bei einer anderen Grenze des Servers: bekannte Grenze in `docs/serienbuchungen.md` 6.1, Frage (9) in CLAUDE.md, Kommentar im Test, der innerhalb der 12 Wochen „16 Wochen“ erwartet.
- Manual im zusammengeführten Stand gemessen: 22 Seiten, ohne den Abschnitt zu Serien 21; Frage (10) in CLAUDE.md, Zahlen in TASKS.md.
- Tab-Umlauf im Sheet auch mit 150 % Browser-Schrift gemessen, Notiz für INT-46 ergänzt.
- Merge-Hinweise: Kette aller Branches (README, Gestaltungs-README, `BookingSheet.tsx`), `KINDS` in `push.cjs`, `wrap` schon mit INT-36; `docs/serienbuchungen.md` 8, Punkt 14.

**Entscheidungen:**
- Manual nicht gekürzt, obwohl eine Kurzfassung in zwei Zeilen den zusammengeführten Stand bei 21 Seiten hielte: Das Seitenbudget ist eine Frage ans Team (INT-53), und ohne INT-94 liegt der Stand auch über 20. In CLAUDE.md eingetragen: als Frage (10).
- „Bis“ nicht umgebaut: Die Grenze vom Server zu holen ändert die API. In CLAUDE.md eingetragen: als Frage (9).
- Fokus beim Umlauf im Sheet nicht geändert (gehört zu `Sheet`, INT-46).

**Probleme / Erkenntnisse:**
- Paarweise mit `git merge-tree` sieht man die Konflikte von INT-94 nur vermischt mit denen der Basis INT-25; erst in der Kette zeigt sich, welche bei diesem Merge bleiben (drei, alle in Doku und `BookingSheet.tsx`).
- `Button.tsx` mit `wrap` ist in INT-36 (4e32d5e), INT-41 und INT-14 byte-gleich; damit kommt `wrap` schon mit #42.
- Die Ports 8733 und 5733 waren wieder von einem anderen Lauf belegt; Ersatz und Vite liefen auf 18733 und 15733 (fremde Prozesse nicht angefasst), danach beendet.

**KI-Einsatz:**
- Wofür: Umbenennen der Commits und Merge, eine Probe im Scratch für den Text des Backends (`BookingSeriesControllerTest` mit Ausgabe des Bodys), Gegenproben per Skript, Playwright gegen `dev:fake` (Tab-Umlauf mit 150 und 200 % Browser-Schrift), Manual des zusammengeführten Stands mit einer Kopie von `manual-pdf.mjs` (Seiten, Höhe des Abschnitts, Leerraum am Ende von „Für alle“, Kurzfassung), Kette aller Branches im Scratch mit `git merge-tree`, Doku.
- Selbst geprüft/angepasst: die Konfliktstellen der Kette als Text, die Auflösung im Probe-Merge 3 für README und Gestaltungs-README, die Zahlen des Tab-Umlaufs gegen die der Gegenprüfung.

**Getestet:** `npm run lint`, `npx tsc -b`, `npm test` 2054 grün (130 Dateien, beide Zonen), `npm run build`, `npm run check:contrast`, Prettier (geänderte Code-Dateien und `docs/serienbuchungen.md`), `npm run e2e:fake` 70 Tests, 69 grün, rot nur „Einchecken mit Countdown …“ (bekannt instabil, INT-32), `npm run manual:pdf` 20 Seiten, Backend `./mvnw -o -q test-compile` grün. Gegenproben: 3 Mutationen im Vitest-Ersatz, alle rot. Text des Backends für `from=gestern` in einer WebMvc-Probe gemessen. Tab-Umlauf: mit 150 % „Schließen“ 3 763 bzw. 3 835 px über dem Bild (320 × 640 bzw. 320 × 568), mit 200 % 6 424 bzw. 6 496 px; axe ohne Verstöße. Manual des zusammengeführten Stands: 22 Seiten, ohne den Abschnitt 21, mit Kurzfassung 21. `git merge-tree` gegen alle Branches der Liste: je Datei dieselben Konfliktbereiche wie auf 3ca8fe1; in der Kette drei Konflikte. Nicht getestet: „Bis“ gegen ein Backend mit 12 Wochen (nur im Vitest-Test), `series.spec.ts` gegen das echte Backend, die Kette gebaut, Screenreader, echte Handys, Safari/iOS, Firefox.

**Nächste Schritte:**
- Team: Fragen (9) und (10) in CLAUDE.md (Grenze an „Bis“, Manual).
- INT-46: Fokus beim Umlauf im `Sheet` unter `low:` sichtbar machen, schon ab 150 %.
- Merge: INT-93 vor INT-94; die drei Konflikte der Kette wie in TASKS.md „Achtung (Merge, Gegenprüfung)“; nach #44 `SERIES_CANCELLED` in `NotificationKind` und `KINDS`.

---

## 2026-11-08 · Julian · INT-93 (Merge-Hinweise nach dem Probe-Merge 4: Zeile in CalendarControllerTest, test-compile, Konflikte der Kette)

**Dauer:** ca. 1 h · **Branch:** aj8725/int-93-backend-serienbuchungen-wochentlich14-tagig · **Commits/PR:** „Fixes INT-93: Merge-Hinweise nach dem Probe-Merge 4 (Zeile in CalendarControllerTest, test-compile, Konflikte der Kette)“; vorher umbenannt: die Gegenprüfung 339ab07 → 7c89341 („Part of INT-93“, Baum unverändert), damit „Fixes INT-93“ nur im letzten Commit steht; lokal, noch nicht gepusht, kein PR
**KI:** Claude Code (Opus 5.5)

**Ziel:** Die Befunde der zweiten Gegenprüfung zu den Merge-Hinweisen von INT-93 nachstellen und korrigieren (Zeile in `CalendarControllerTest`, was `test-compile` braucht, Konflikte in `TASKS.md`) und die Notizen des Probe-Merge 4 eintragen.

**Gemacht:**
- `docs/serienbuchungen.md` 8: Punkt 11 (Zeile 208 auch nach allen Branches davor; 215 erst mit den Ergänzungen von INT-14 für diese Klasse), Punkt 13 (`test-compile` braucht nur Punkt 11, Punkt 3 erst der Testlauf; Kette mit den End-Tips und Ergebnis des Probe-Merge 4), Punkt 9 (`TASKS.md` ohne Konflikt in der Kette).
- TASKS.md INT-93: (h) korrigiert, „Achtung (Merge, nach dem Probe-Merge 4)“ (i) und (j), Erledigt, Getestet, Nicht getestet, „Offen“ mit dem neuen letzten Commit, Frage (6) und dem Drift-Test nach dem Merge.
- Commit 339ab07 in „Part of INT-93: …“ umbenannt (7c89341), Branch mit `git reset --keep` darauf gesetzt.

**Entscheidungen:**
- Nur Doku, kein Code: Alle drei Befunde betrafen den Text der Merge-Hinweise; die Abhilfen selbst (`, null`, Punkt 3) stimmten. In CLAUDE.md eingetragen: nein.

**Probleme / Erkenntnisse:**
- Die Zeile in `CalendarControllerTest` hängt davon ab, ob beim Merge von INT-93 die Ergänzungen von INT-14 für diese Klasse schon drin sind (208 ohne, 211 nach dem Mock von INT-25, 215 nach denen von INT-14); der Probe-Merge 3 hatte sie, die Kette der Gegenprüfung nicht.
- Fehlende Beans in einem `@WebMvcTest` sind kein Fehler beim Übersetzen, erst beim Start des Kontexts.

**KI-Einsatz:**
- Wofür: Kopie des Backends aus der Kette der Gegenprüfung (`git archive`), `test-compile` vor und nach `, null`, die zwei Serien-`@WebMvcTest` ohne Punkt 3, `git merge-tree --write-tree --name-only` in zwei Ketten, Zeilen im Probe-Merge 4 nachgesehen, Umbenennen des Commits, Doku.
- Selbst geprüft/angepasst: die Fehlermeldung von `javac` (`[208,34]`), die 19 Fehler am Kontext, die Konfliktlisten beider Ketten.

**Getestet:** Kette (Kopie im Scratch): `test-compile` rot an `CalendarControllerTest.java:[208,34]`, mit `, null` allein grün; ohne Punkt 3 19 von 19 Serien-WebMvc-Tests mit Fehler am Kontext. Branch: `./mvnw -o -q test-compile` grün; `./mvnw -o test` 429 Tests, 0 Failures, alle 197 ohne Docker grün, die 232 in 23 Klassen mit Datenbank scheitern nur am fehlenden Docker; Prettier für `docs/serienbuchungen.md`. Keine Gegenprobe (kein Test neu oder geändert). Nicht getestet: Testcontainers mit PostgreSQL 16; Integrationstests in diesem Lauf (Zahlen aus dem Protokoll des Probe-Merge 4, eines anderen Laufs).

**Nächste Schritte:**
- INT-94 holt diesen Stand herein.
- Beim Merge: wie in `docs/serienbuchungen.md` 8, Punkte 2, 3, 4 und 11.

---

## 2026-11-08 · Julian · INT-94 (Rest nach dem Probe-Merge 4: Trennstrich im Hinweis zu Serien, Merge-Hinweise zu Gestaltungs-README und Manual)

**Dauer:** ca. 2 h · **Branch:** aj8725/int-94-frontend-serienbuchung-im-buchungsdialog-mit · **Commits/PR:** „Part of INT-94: INT-93 nach dem Probe-Merge 4 hereingeholt (…)“ (Merge von 2e660c5), „Fixes INT-94: Rest nach dem Probe-Merge 4 (Trennstrich im Hinweis zu Serien, Merge-Hinweise zu Gestaltungs-README und Manual)“; vorher umbenannt, Bäume gleich: „Fixes INT-93“ 339ab07 → 7c89341 und „Fixes INT-94“ f60555c → d6868e7 (beide „Part of“), der Merge a9cdd29 → fb34223, damit „Fixes INT-93“ und „Fixes INT-94“ je nur im letzten Commit stehen; lokal, noch nicht gepusht, kein PR
**KI:** Claude Code (Opus 5.5)

**Ziel:** Die Befunde der zweiten Gegenprüfung und die Notizen des Probe-Merge 4 zu INT-94 nachstellen, den echten beheben (Wort bricht im Hinweis unter „Kommend“ mitten drin um), die Merge-Hinweise korrigieren und die Punkte für später unter „Offen“ eintragen.

**Gemacht:**
- Commits umbenannt (`git filter-branch --msg-filter` über dac3e78..HEAD), INT-93 auf 7c89341 gesetzt, dort die Merge-Hinweise nach dem Probe-Merge 4 (2e660c5), hier hereingeholt (Konflikt nur am Ende von Punkt 13 und Punkt 14 in `docs/serienbuchungen.md` 8, beide behalten; `---` vor dem Eintrag von INT-93 in SESSIONS.md wieder gesetzt); Hashes nachgezogen.
- `SeriesRuleNotice`: weicher Trennstrich in „hinter&shy;einander“; `MyBookingsPage.test.tsx` und `series.spec.ts` erwarten das Wort mit U+00AD.
- `docs/serienbuchungen.md`: 6.4 (Trennstrich), 8 Punkt 14 (fünf Stand-Absätze von INT-14, `wrap` an „{n} Termine buchen“ nicht nötig, Manual mit den End-Tips nachgemessen, Liste der Wörter mit Trennstrich nach INT-46); `docs/design/README.md` Zeile `SeriesRuleNotice`.
- TASKS.md INT-94: (f) und „Achtung (Manual, Merge, Gegenprüfung)“ korrigiert, (b) „nicht nötig“, „Achtung (Merge, nach dem Probe-Merge 4)“ (k) und (l), Annahme (25), Erledigt, Getestet, Nicht getestet, „Offen“ mit den Punkten für später (Ersatz-Backends bei unlesbaren Parametern, Fokus im Sheet für INT-46, Fragen (9) und (10), möglicher Flake).

**Entscheidungen:**
- Trennstrich statt neuem Wortlaut: Der Satz steht so im Vertrag, im Manual und in der Gestaltung; die Regel von INT-46 sieht für Wörter, die bei 320 px und 200 % nicht in ihre Zeile passen, weiche Trennstriche vor. Nur im Hinweis unter „Kommend“, weil der gleiche Satz im Dialog und im Ergebnis gemessen passt. In CLAUDE.md eingetragen: nein (Annahme (25) in TASKS.md).
- Die vier Punkte für später nicht angefasst, nur unter „Offen“ eingetragen.

**Probleme / Erkenntnisse:**
- Playwright findet mit `getByText` und einem Regex das Wort mit U+00AD nicht ohne den Trennstrich im Regex; das E2E war nach der Änderung zuerst rot.
- Ein Bildschirmfoto mit Playwright setzte die Browser-Schrift aus CDP `Page.setFontSizes` zeitweise zurück; gemessen wurde deshalb vor jedem Bild, mit der Schriftgröße der Wurzel je Messung (immer 24 bzw. 32 px).
- `npm run e2e:fake` lässt das System die Ports wählen; gelaufen ist dasselbe mit `launch.cjs dev` auf festen Ports und `playwright test` mit `E2E_BASE_URL` und `E2E_FAKE_API_URL`. Port 5924 war von einem anderen Lauf belegt (nicht angefasst).

**KI-Einsatz:**
- Wofür: Umbenennen und Merge, `git merge-tree` in zwei Ketten, `git diff` des Manuals, `manual-pdf.mjs` auf beiden Ständen der Kette, ein Messskript per Playwright (Wörter, die ohne Trennstrich über zwei Zeilen gehen, mit Seiten- und Browser-Schrift) auf diesem Branch und einer Kopie des Probe-Merge 4 mit eigenem `npm ci --offline`, Tests, Gegenproben, Doku.
- Selbst geprüft/angepasst: die Bilder vor und nach dem Trennstrich, die Konfliktlisten, die Zeilen in `docs/manual/README.md`.

**Getestet:** `npm run lint`, `npx tsc -b`, `npm test` 2054 grün (130 Dateien, beide Zonen), `npm run build`, `npm run check:contrast`, Prettier (geänderte Code-Dateien und `docs/serienbuchungen.md`), E2E gegen das Ersatz-Backend auf festen Ports: 70 von 70 auf frischem Ersatz (davor ein Lauf 68 von 70: „Einchecken mit Countdown …“, bekannt instabil, und `series.spec.ts` mit dem alten Regex), `npm run manual:pdf` 20 Seiten, Backend `./mvnw -o -q test-compile` grün. Umbruch: vorher „hinterein|ander“ (Branch) bzw. „hintereinande|r“ (Probe-Merge 4) bei 200 %, nachher nur am Trennstrich, App-Schrift in allen 16 Messungen geladen. Kette: Manual 21 Seiten ohne INT-94, 22 mit. Gegenproben: ohne Trennstrich Vitest (beide Zonen) und E2E rot, zurück grün. Nicht getestet: Screenreader, Safari/iOS, Firefox, echte Handys, die Kette mit diesem Stand gebaut.

**Nächste Schritte:**
- Team: Fragen (9) und (10) in CLAUDE.md (Grenze an „Bis“, Manual).
- INT-46: Fokus beim Umlauf im `Sheet` unter `low:` sichtbar machen (TASKS.md INT-94, „Offen“ und „Achtung (für INT-46)“).
- Später: Ersatz-Backends bei unlesbaren Parametern wie das Backend (TASKS.md INT-94, „Offen“).
- Merge: INT-93 vor INT-94; die drei Konflikte der Kette wie in TASKS.md „Achtung (Merge, Gegenprüfung)“, (f) mit allen fünf Stand-Absätzen von INT-14.

## 2026-11-09 · Maksym · Sammel-Merge aller offenen Branches von Julian (außerhalb von Stories)

**Dauer:** ca. 2 h · **Branch:** maksymgulenko/sammel-merge-2026-11-09 · **Commits/PR:** 13 Merge-Commits, „Sammel-Merge: Integrationsfixes nach Julians Merge-Plan“, ein Sammel-PR
**KI:** Claude Code (Opus 5.5)

**Ziel:** Seit 29.10. war nichts mehr auf `main`; 13 fertige Branches von Julian (01.–08.11.) zusammenführen, bevor sie weiter auseinanderlaufen (Feature-Freeze 22.11.).

**Gemacht:**
- Genau nach Julians Merge-Plan (TASKS.md INT-14 „Merge-Reihenfolge“, `docs/serienbuchungen.md` 8): #41 INT-97, #42 INT-36, #43 INT-38, #44 INT-34, #45 INT-40, INT-41, INT-29, INT-25, INT-14, INT-91, INT-46, INT-93, INT-94.
- Konflikte: fast alle aus Ergänzungen (CLAUDE.md, TASKS.md, README, Design-Doku, `fake-api/server.cjs` mit seinen Modulen), jeweils beide Seiten behalten. Im Code: `BookingDone.tsx` (PIN-Hinweis und Push-Angebot), `index.css` (Heatmap und Punkte „noch nicht buchbar“), `client.ts` (beide Funktionen), `useDebouncedValue` (Fassung von INT-25), `BookingForm.tsx` (Fassung von main plus zwei Raster, wie im Plan), `BookingSheet.tsx` (`wrap` und Ziel der Serie), Admin-Navigation und Routen (alle sechs Einträge), Header-Tests.
- Integrationsfixes aus dem Plan: (1)–(3) und (11) WebMvc-Tests mit `AccountTokenValidator`/`AccountLookup` (Admin-Simulator mit Claims `pwv`/`sv` je Rolle), Serien-Punkt 11 (`, null` in `CalendarControllerTest`), (4) SubNav mit sechs Einträgen, (6) `PinHandover.test.tsx`, (7) Standort in `door-simulator.spec.ts`/`devices.spec.ts`, (10) Absatz zur Tab-Leiste, (12) Silben einmal in `headerTitle.ts`, Serien-Punkt 2 (ADR-Index) und 4 (`SERIES_CANCELLED`), `wrap` an beiden „Erinnerungen aktivieren“.

**Entscheidungen:**
- Merge durch Maksym statt Julian (Maksym, 09.11.), streng nach Julians Plan. Keine eigenen Abweichungen vom Plan.

**Probleme / Erkenntnisse:**
- Mehr Konflikte als in Julians Probe vorhergesagt, weil er gegen einzelne Branches geprüft hat; alle waren Ergänzungen, keine Logik widersprach sich.
- 6 rote E2E-Tests zu großer Schrift in `users.spec.ts` sind auf INT-14 allein ebenfalls rot (dort 8), also maschinenabhängig, nicht vom Merge (Notiz in TASKS.md).

**KI-Einsatz:**
- Wofür: Merges, Konfliktlösung, Integrationsfixes, Testläufe, Doku.
- Selbst geprüft/angepasst: Maksym hat das Vorgehen entschieden; Prüfung im Review durch Julian empfohlen.

**Getestet:** Backend `./mvnw verify` mit Testcontainers: 620 Tests grün. Frontend: Lint, `tsc`, Prettier, Vitest 3.164 Tests grün, Build ok. E2E gegen Ersatz-Backend: 125 grün, 9 rot (3 wie auf main, 6 große Schrift wie auf INT-14 allein). Nicht getestet: `docker compose up` mit dem echten Backend im Browser, Screenreader.

**Nächste Schritte:**
- Julian: Merge gegenlesen, die 6 Tests zu großer Schrift auf dem Mac prüfen.
- Alle: `git switch main && git pull`.

---

### 26.11.2026 · Maksym · INT-47 Usability-Test vorbereiten und Pilotlauf

**Ziel:** Material für den Usability-Test mit Kommilitonen und ein erster Durchlauf, damit der echte Test vor dem 04.12. reibungslos läuft.

**Gemacht:**
- `docs/usability/`: Leitfaden mit 10 Aufgaben, SUS-Fragebogen (deutsch), Protokollvorlage, Auswertung.
- Pilotlauf aller Aufgaben im Browser gegen den echten Stack (Handy-Ansicht), Beobachtungen und Hypothesen in `auswertung.md`, Leitfaden danach angepasst.

**Entscheidungen:**
- Keine. Die Hypothesen aus dem Pilot werden erst nach dem Test mit Menschen zu Stories.

**Probleme / Erkenntnisse:**
- Seit dem Sammel-Merge vom 09.11. keine Commits auf Gitea und keine Bewegung in Linear; Präsentation, Usability-Test und Bericht noch nicht begonnen.

**KI-Einsatz:**
- Wofür: Claude Code für Leitfaden, Fragebogen, Pilotlauf im Browser-Pane und Doku.
- Selbst geprüft/angepasst: Maksym führt den Test mit echten Personen selbst durch.

**Getestet:** Pilot der 10 Aufgaben gegen Docker Compose mit echtem Backend (375 px). Nicht getestet: Test mit Menschen (kein SUS-Wert), optionale Student-Aufgabe, Kalender-Download, echtes Handy.

**Nächste Schritte:**
- 3–5 Kommilitonen bis 03.12. testen, `auswertung.md` füllen, Ergebnis in die Präsentation.

---

### 26.11.2026 · Maksym · INT-53 Manual mit Handybildern aus dem iOS-Simulator

**Ziel:** Manual für die mobile Präsentation mit echten Bildern vom iPhone, veraltete Stellen und Platzhalter ersetzen.

**Gemacht:**
- App im iOS-Simulator (iPhone 18 Pro Max) als PWA installiert, alle Abläufe von Anmelden bis Auschecken durchgespielt, 18 Bilder aufgenommen (`docs/manual/bilder/handy-*.png`).
- `nutzer.md` mobile-first neu, Platzhalter ersetzt; `studierende.md`, `admin.md`, `README.md` des Manuals angepasst. PDF 19 Seiten (vorher 22).

**Entscheidungen:**
- Handybilder aus dem Simulator statt aus dem Playwright-Skript (Wunsch Maksym: echtes iPhone-Aussehen für die mobile Präsentation); das Skript bleibt für Admin- und Studierendenbilder.

**Probleme / Erkenntnisse:**
- iOS-Fehler: Datums- und Zeitfelder ragen über den Rand (eigene Story).
- Am iPhone (Simulator) bietet die Glocke kein „Erinnerungen aktivieren“ an; ob echtes iOS Push anbietet, ist offen.
- Text lässt sich im Simulator nicht einfügen; eingetippt über die Bildschirmtastatur.

**KI-Einsatz:**
- Wofür: Claude Code steuerte den Simulator, nahm die Bilder auf und schrieb die Texte.
- Selbst geprüft/angepasst: Texte gegen die App und CLAUDE.md abgeglichen; Gegenlesen durch Julian offen.

**Getestet:** `npm run manual:pdf` (19 Seiten, angesehen), `vitest run scripts/diagrams.test.mjs` grün. Nicht getestet: echtes iPhone, Android, Screenreader mit den neuen Alternativtexten, PDF gedruckt.

**Nächste Schritte:**
- Nach dem iOS-Fix `handy-filter.png` und `handy-buchen.png` neu aufnehmen.
- Julian: Manual gegenlesen.

---

### 26.11.2026 · Maksym · INT-51 „So funktioniert es“ und Präsentationstermin

**Ziel:** Die Logik der App in einfachen Worten, damit jede Person im Team sie bei Präsentation und Fragen auch Nichttechnikern erklären kann.

**Gemacht:**
- `docs/so-funktioniert-es.md` neu, gegliedert nach den Bewertungskriterien (Umsetzbarkeit/Kosten, Benutzerfreundlichkeit, Skalierbarkeit).
- CLAUDE.md, Termine: Slot der Gruppe 3 am 04.12. (10:15–10:40, 20 + 5 + 5 Min) und Bewertungskriterien aus der Mail von Andrea und Stefan.

**Entscheidungen:**
- Keine.

**KI-Einsatz:**
- Wofür: Claude Code für den Text, abgeglichen mit CLAUDE.md, ADRs und dem Verhalten der App.
- Selbst geprüft/angepasst: Gegenlesen durch das Team offen.

**Getestet:** Nichts ausführbar (nur Doku). Zahlen (Kosten, Limits) aus CLAUDE.md übernommen, nicht neu recherchiert.

**Nächste Schritte:**
- Storyline, Demo-Skript, Fallback-Video, Generalprobe.
### 26.11.2026 · Maksym · INT-99 Datums- und Zeitfelder auf iOS

**Ziel:** Fehler aus der Aufnahme der Manual-Bilder beheben: Datums- und Zeitfelder ragen am iPhone über den Rand, wichtig für die mobile Präsentation am 04.12.

**Gemacht:**
- Story INT-99 in Linear angelegt.
- `frontend/src/index.css`: iOS-Regel für Datum und Uhrzeit (`appearance: none`, `min-width: 0`, Wert links), nur unter `@supports (-webkit-touch-callout: none)`.
- Geprüft im Simulator: Filter, Buchungsdialog, Serie, Statistik, Alle Buchungen, Öffnungszeiten; dazu Seitenzoom 150 % und 200 %.
- `handy-filter.png` und `handy-buchen.png` auf dem Branch von INT-53 neu aufgenommen, damit dieser Fix unabhängig von den Doku-Branches gemergt werden kann.

**Entscheidungen:**
- Regel nur für iOS statt für alle Browser, damit Chrome und Firefox unverändert bleiben (Kriterium der Story).

**Probleme / Erkenntnisse:**
- Nach dem Neubau des Frontends lieferte der Service Worker in Safari zuerst noch das alte CSS; erst nach einem Neuladen griff die Regel. Beim Testen von Frontend-Änderungen am Handy daran denken.
- Lokal fehlte `recharts` in `node_modules` (36 rote Tests in `StatisticsPage.test.tsx`); nach `npm ci` alle grün.

**KI-Einsatz:**
- Wofür: Claude Code für Ursache, CSS-Regel, Prüfung im iOS-Simulator und im Browser-Pane, Bilder, Doku.
- Selbst geprüft/angepasst: Maksym prüft am echten iPhone.

**Getestet:** iOS-Simulator (Filter, Buchungsdialog, Serie „Bis“, Statistik, Alle Buchungen, Öffnungszeiten; Seitenzoom 150 % und 200 %), Chrome (Regel greift nicht), Vitest 3164/3164, ESLint, Prettier. Nicht getestet: echtes iPhone, Geräte mit 320/375 pt, Firefox (startete in der Sandbox nicht).

**Nächste Schritte:**
- Am echten iPhone gegenprüfen, dann PR mergen.

---

### 26.11.2026 · Maksym · INT-100 Öffentliche Testinstanz (Oracle Cloud)

**Ziel:** Alle sollen die App ohne lokale Installation live testen können, auch am Handy als installierte App; kostenlos, mit der Testdomain von Maksym.

**Gemacht:**
- `deploy/oracle/compose.oracle.yml`, `deploy/oracle/Caddyfile`, Anleitung `docs/deployment-oracle.md`, Hinweis in der README.

**Entscheidungen:**
- Oracle Always Free mit Caddy statt Render/Railway/Koyeb (schlafen ein, zu wenig RAM, Datenbank läuft ab); Demo-Passwörter bleiben (Wunsch Maksym: schnell anmelden). Eingetragen in TASKS.md INT-100.

**KI-Einsatz:**
- Wofür: Claude Code für Vergleich der Anbieter, Compose-Ergänzung, Caddyfile und Anleitung.
- Selbst geprüft/angepasst: Maksym richtet die VM nach der Anleitung ein.

**Getestet:** nur `docker compose … config` und die Architektur der Images. Nicht getestet: Start auf der VM, ARM-Build, Anleitung auf Ubuntu 24.04.

**Nächste Schritte:**
- INT-98 mergen, VM einrichten, Akzeptanzkriterien prüfen, Link ans Team.

---

### 27.11.2026 · Maksym · INT-100 Testinstanz auf eigenem Server

**Ziel:** Die App öffentlich erreichbar machen, nachdem Oracle die Anmeldung abgelehnt hat.

**Gemacht:**
- Domain `mg-srv-tst.de`: Nameserver bei INWX auf Cloudflare umgestellt, Park-Einträge von INWX gelöscht, A-Eintrag `mci-book` → eigener Server.
- Auf dem eigenen Server (nginx schon vorhanden): Stack mit `deploy/nginx/compose.nginx.yml`, nginx-Seite, Zertifikat per certbot, `.env` mit zufälligen Geheimnissen.
- Anleitung `docs/deployment-eigener-server.md`, README-Hinweis.

**Entscheidungen:**
- Eigener Server statt Oracle (Wunsch Maksym, nur er hat Zugang); Cloudflare nur für DNS, ohne Proxy (Zertifikat direkt vom Server).

**KI-Einsatz:**
- Wofür: Claude Code für Cloudflare- und INWX-Einstellungen im Browser, Einrichtung des Servers per SSH, Doku.
- Selbst geprüft/angepasst: Maksym hat Server und Domain freigegeben.

**Getestet:** HTTPS und Umleitung, Login, Räume, Push aktiv, Ports von außen zu, andere App auf dem Server unverändert. Nicht getestet: iPhone-Installation, Push-Zustellung, Buchen auf der Instanz.

**Nächste Schritte:**
- INT-98 und INT-100 mergen; danach den Server auf `main` bringen. Link ans Team.
### 26.11.2026 · Maksym · INT-98 Push-Endpoint nur für bekannte Push-Dienste

**Ziel:** Sicherheitslücke schließen (Server-Side Request Forgery über den Push-Endpoint), bevor die App öffentlich erreichbar ist (INT-100).

**Gemacht:**
- `notification/PushEndpoints` mit der Liste der erlaubten Push-Dienste; Prüfung beim Anmelden eines Geräts (400) und vor jedem Senden (alte Einträge werden gelöscht); Weiterleitungen ausdrücklich aus.
- Dieselbe Regel im Ersatz-Backend; Test-Endpoints in Backend- und E2E-Tests auf einen echten Push-Dienst umgestellt.
- Story von Josef übernommen (Wunsch Maksym), Linear angepasst.

**Entscheidungen:**
- Feste Liste im Code statt Konfiguration, wie in der Story vorgeschlagen: Die Push-Dienste der Browser ändern sich selten, und eine Konfiguration wäre wieder eine Stelle, an der man versehentlich alles erlaubt.

**KI-Einsatz:**
- Wofür: Claude Code für Umsetzung, Tests und Doku.
- Selbst geprüft/angepasst: Review durch Maksym/Team im PR.

**Getestet:** Backend 651/651 (Testcontainers), davon neu `PushEndpointsTest` und zwei Fälle in `NotificationIntegrationTest`; E2E `notifications.spec.ts` gegen das Ersatz-Backend 4/4; ESLint. Nicht getestet: Zustellung an echte Push-Dienste.

**Nächste Schritte:**
- PR mergen, dann öffentliche Testinstanz (INT-100). Im Bericht erwähnen.
---

## 2026-11-26 · Josef · INT-101 (Bug: Raspberry PI API Calls, Licht von Hand)

**Dauer:** ca. 1,5 h · **Branch:** wj5336/int-101-Bug-Raspberry-PI-API-Calls · **Commits/PR:** noch keiner
**KI:** Claude Code (Opus 5.5)

**Ziel:** 400 „value muss 0 oder 1 sein“ vom Pi beheben (Pi-Projekt `KnxWebMeetingRoomBooking` bleibt unverändert); Licht während einer Buchung in der Web-App von Hand schalten.

**Gemacht:**
- Ursache: `KnxLightAdapter` schickte den JSON-Body ohne `Content-Length` (`Transfer-Encoding: chunked`); Pythons `http.server` auf dem Pi liest dann 0 Bytes. Fix: Body als Bytes mit Länge.
- `FakePi` verhält sich wie der Pi, HTTP/1.0-Test prüft Header und Body; Fehler damit vor dem Fix nachgestellt (3 rote Tests mit genau der Log-Meldung).
- Backend: `POST /api/v1/rooms/{id}/devices/light`, `DeviceService.override`, `lightOverridable`, `DeviceSwitchRequest`; Wahl der Person gilt bis zum Ende der Nutzung.
- Frontend: Schalter für Licht und Lüftung im Gerätepanel, Ersatz-Backends und E2E-Spec nachgezogen.
- TASKS.md (INT-101), CLAUDE.md (Rollen, Hauptszenario, Must, Entscheidung).

**Entscheidungen:**
- Licht schalten wie Lüftung: nur die eingecheckte buchende Person, Endpunkt je Gerät, am Ende Licht sofort aus (Auftrag Josef, Einzelheiten Vorschlag der KI). In CLAUDE.md eingetragen: ja.

**Probleme / Erkenntnisse:**
- Lokal weder JDK noch `node_modules`; Tests in Docker. Auf dem schwachen Laptop scheitern Zeitmessungen und einige Vitest-Tests unter Last zufällig; bewusst nicht optimiert.

**KI-Einsatz:**
- Wofür: Claude Code für Fehlersuche (Pi-Code gelesen, Test nachgestellt), Fix, Lichtschalter in Backend und Frontend, Tests, Doku.
- Selbst geprüft/angepasst: Josef hat die Lichtsteuerung am echten Pi getestet, funktioniert wie gewünscht.

**Getestet:** Backend 620/621 (Rest Zeitmessung, einzeln grün), Geräte-Tests alle grün; Frontend tsc, ESLint, Prettier grün, Vitest-Geräte grün, 8 andere, wechselnde Tests unter Last rot (unverändert, nicht untersucht). Am echten Pi von Josef getestet: Lichtsteuerung wie gewünscht. Nicht getestet: Playwright, Browser, Docker-Stack.

**Nächste Schritte:**
- Committen (`Fixes INT-101`), PR, Merge.

---

### 27.11.2026 · Maksym · INT-102 Schnell-Login auf der Testinstanz

**Ziel:** Auf der Testinstanz schnell mit den Demo-Konten anmelden, mit einem Zugangspasswort einmal pro Tag; Seite nicht in Suchmaschinen.

**Gemacht:**
- Buttons für die Demo-Konten auf der Anmeldeseite, Tagesabfrage im Dialog, Schalter über Build-Argumente in Docker Compose.
- nginx-Beispiel mit `X-Robots-Tag` und `robots.txt`.
- Tests für den Ablauf.

**Entscheidungen:**
- Prüfung des Zugangspassworts im Browser statt im Backend: Die Demo-Passwörter sind öffentlich, das Passwort soll nur Fremde von den Buttons fernhalten (Wunsch Maksym). Lokal standardmäßig an, ohne Abfrage.

**KI-Einsatz:**
- Wofür: Claude Code für Umsetzung, Tests und Doku.
- Selbst geprüft/angepasst: Maksym prüft auf der Testinstanz.

**Getestet:** Vitest (neue 6 Fälle, gesamt 3179/3180, siehe TASKS.md zum wackligen Sheet-Test), ESLint, Prettier, TypeScript. Nicht getestet: E2E, Screenreader, iPhone.

**Nächste Schritte:**
- PR mergen, auf der Testinstanz einspielen, Gruppe informieren.

---

### 27.11.2026 · Maksym · INT-103 Testdaten für die Testinstanz

**Ziel:** Auf der Testinstanz alles testen können: Statistik, Timeline, Meine Buchungen, Serien, Check-in.

**Gemacht:**
- `TestDataSeeder` mit Schalter `DEMO_TEST_DATA`: 12 weitere Testpersonen, 4 Wochen Verlauf mit Status-Events, 2 Wochen Reservierungen, gerade belegte Räume, 3 Serien (eine automatisch storniert). Ergänzt vorhandene Buchungen ohne Überschneidung.
- Test mit Testcontainers, Doku in README, CLAUDE.md (Parameter), `.env.example`, Anleitung für den Server.

**Entscheidungen:**
- Lokal aus, auf der Testinstanz an: Die E2E- und Integrationstests mit Profil `dev` rechnen mit den bisherigen Demo-Daten (Vorschlag der KI).

**KI-Einsatz:**
- Wofür: Claude Code für Umsetzung, Test, Doku und Einspielen.
- Selbst geprüft/angepasst: Maksym prüft auf der Testinstanz.

**Getestet:** `TestDataSeederTest` 6/6, `DemoDataSeederTest` 3/3, ganzes Backend 658/658. Nicht getestet: E2E, Statistikseite im Browser.

**Nächste Schritte:**
- Erledigt: #53 gemergt, auf der Testinstanz eingespielt, Statistik über die API geprüft (siehe TASKS.md). Offen: im Browser ansehen.

---

### 27.11.2026 · Maksym · INT-104 Schnell-Login schöner

**Ziel:** Die Testkonten auf der Anmeldeseite sahen verschoben aus und die Texte waren unklar.

**Gemacht:**
- Liste statt Buttons: Monogramm, Name, was man mit dem Konto testen kann, Winkel; Spinner in der gewählten Zeile.
- Texte neu (Überschrift, Einleitung, Rollen richtig benannt), Tests angepasst.

**Entscheidungen:**
- Monogrammfarbe nach Rollengruppe, nicht Statusfarben (grün/gelb/rot sind für den Raumstatus reserviert). Vorschlag der KI.

**KI-Einsatz:**
- Wofür: Claude Code für Gestaltung (Skills apple-design, frontend-design), Umsetzung, Prüfung im Browser.
- Selbst geprüft/angepasst: Maksym prüft auf der Testinstanz.

**Getestet:** Vitest 3180/3180, ESLint, Prettier, Kontrast, TypeScript; Browser gegen Ersatz bei 1280 und 320 px, dunkle Palette, Tastatur. Nicht getestet: Screenreader, iPhone, Playwright.

**Nächste Schritte:**
- Erledigt: auf der Testinstanz eingespielt und angesehen; PR mergen.

---

### 27.11.2026 · Maksym · INT-105 Uhrzeit in der Raumliste

**Ziel:** In der Raumliste am Handy erkennen, um welche Uhrzeit es bei den Blöcken geht.

**Gemacht:**
- Stundenskala auf jeder Breite, bleibt beim Scrollen oben; kräftigere Striche zu den geraden Stunden; Vergangenes grau; Beginnzeit im Block, wenn Platz ist.
- Tests für die Leiste, auf der Testinstanz eingespielt.

**Entscheidungen:**
- Nur in der Raumliste (Schalter `readable` an `DayTrack`), Türanzeige und Statistik bleiben gleich. Vorschlag der KI, von Maksym mit „Hauptsache am Handy gut zu erkennen“ freigegeben.

**KI-Einsatz:**
- Wofür: Claude Code für Vorschläge (Entwurf vorher/nachher), Umsetzung, Prüfung im Browser, Einspielen.
- Selbst geprüft/angepasst: Maksym prüft am Handy.

**Getestet:** Vitest (gesamt grün bis auf den bekannten wackligen Sheet-Test, einzeln grün), ESLint, TypeScript, Kontrast; Browser bei 320, 375, 390 und 1440 px. Nicht getestet: echtes iPhone, Screenreader, Playwright.

**Nächste Schritte:**
- PR mergen.

---

### 27.11.2026 · Maksym · INT-106 Stundenskala lesbarer

**Ziel:** Die Skala über den Leisten auch am Mac in Safari gut lesbar machen.

**Gemacht:**
- Jetzt-Zeit als Schild über der Jetzt-Linie, Teilstriche, dunklere Zahlen; ungerade Stunden nur bei genug Platz in der Spalte.
- Test für die Skala, auf der Testinstanz eingespielt.

**Entscheidungen:**
- Ungerade Stunden nach Breite der Spalte statt nach Bildschirmbreite (Vorschlag der KI).

**KI-Einsatz:**
- Wofür: Claude Code für Analyse des Screenshots, Umsetzung, Prüfung im Browser, Einspielen.
- Selbst geprüft/angepasst: Maksym prüft in Safari und am Handy.

**Getestet:** Vitest gesamt grün bis auf den bekannten wackligen Sheet-Test, ESLint, Prettier, TypeScript, Kontrast; Browser bei 1680 und 375 px. Nicht getestet: Safari, echtes iPhone.

**Nächste Schritte:**
- Breite der Leistenspalte ab 1280 px im Team klären (Notiz in TASKS.md, INT-106).

---

### 29.11.2026 · Maksym · INT-51 Doku-Stapel nach main, Plan für Präsentation

**Ziel:** Usability-Material (INT-47), Manual mit Handybildern (INT-53) und „So funktioniert es“ mit Präsentationstermin (INT-51) nach `main` bringen, bevor das Team die PDFs erzeugt.

**Gemacht:**
- `main` in den INT-51-Branch gemergt (er enthält INT-47 und INT-53), keine Konflikte; Statuszeilen INT-51 und INT-53 in `TASKS.md` nachgezogen, Plan aus dem Team-Chat bei INT-51 notiert.
- Lasttest (INT-48) in einer eigenen Sitzung gestartet.

**Entscheidungen:**
- Kein Fallback-Video, Demo live auf der Testinstanz; keine Sprechstunde am 01.12. (Maksym).

**KI-Einsatz:**
- Wofür: Claude Code für Merge, Antwort an das Team, Planung.
- Selbst geprüft/angepasst: Maksym hat die Antwort an das Team angepasst.

**Getestet:** nichts ausgeführt (nur Doku); Merge ohne Konflikte, keine Konfliktmarker in TASKS, SESSIONS, CLAUDE.md, README.

**Nächste Schritte:**
- Usability-Test mit 3–5 echten Personen (INT-47) vor dem 04.12., sonst fehlen die Ergebnisse für die Folie Benutzerfreundlichkeit.
- Präsentation und Sprechtext (INT-51), Ergebnis des Lasttests (INT-48) einbauen.

---

### 29.11.2026 · Maksym · INT-48 Lasttest mit k6 und Datenschutz-Check

**Dauer:** ca. 2 h · **Branch:** maksymgulenko/int-48-lasttest-mit-k6-und-datenschutz-check · **Commits/PR:** siehe Branch, PR folgt
**KI:** Claude Code (Opus 5.5)

**Ziel:** Eine gemessene Zahl für die Folie „Skalierbarkeit“ (Abschlusspräsentation 04.12.) und ein kurzer Datenschutz-Check.

**Gemacht:**
- k6-Szenario und Skripte in `loadtest/`: Anmelden, Raumliste mit Polling 15 s, Raumseite, Buchen/Stornieren, Statistik. k6 als Docker-Image im Compose-Netz.
- Läufe gegen den lokalen Stack mit `DEMO_TEST_DATA=true`: 10/50/100/200/400/800/1600 VUs, 200 VUs über 5 min, Stresslast mit 800 VUs und Polling 3/1,5/0,75 s.
- SQL-Prüfung auf Doppelbuchungen und Limit (`loadtest/checks.sql`), Diagramm (`docs/lasttest/antwortzeit.svg`/`.png`), Bericht `docs/lasttest.md`.
- Datenschutz: Anonymisierung als dokumentiertes SQL (`docs/sql/anonymisierung.sql`), Logs in Code und Laufzeit geprüft.

**Ergebnis:**
- 200 gleichzeitige Nutzer über 5 min: p95 5,7 ms, 0 % Fehler, keine Doppelbuchung.
- Grenze bei etwa 3.250 Anfragen/s (≈ 8.000 Nutzer mit 15 s Polling), Ursache CPU, nicht der DB-Pool.

**Entscheidungen:**
- Kein Umbau beim Datenschutz: Löschkonzept als SQL statt Job, Funde als Vorschläge in TASKS.md (nicht in CLAUDE.md eingetragen).
- Stresslast über 1600 VUs mit kürzerem Polling statt mehr VUs (Speicher von k6), im Bericht umgerechnet und gekennzeichnet.

**KI-Einsatz:**
- Wofür: Claude Code für Szenario und Skripte, Ausführen der Läufe, Auswertung, Diagramm, SQL, Doku.
- Selbst geprüft/angepasst: Maksym prüft Folien-Satz und Zahlen im Review.

**Getestet:** alle Läufe wie oben ausgeführt; `checks.sql` nach allen Läufen (0/0/0); Anonymisierungs-SQL zweimal mit `ROLLBACK` gegen die lokale DB; Diagramm in Chrome gerendert und angesehen. Nicht getestet: mit Netz/TLS/nginx dazwischen, eigener Server, mehrere Backend-Instanzen, mehr Räume, Check-in/Geräte/Serien unter Last, Langzeitlauf, das SQL mit `COMMIT`.

**Nächste Schritte:**
- PR anlegen und mergen.
- Im Team: Anonymisierung als Job? Logger für erwartete 409 leiser? Log-Aufbewahrung im Betrieb?
### 29.11.2026 · Maksym · INT-51 Folien und Sprechtext für die Abschlusspräsentation

**Ziel:** Präsentation für den 04.12. (20 Minuten mit Live-Demo) als .pptx und den vollständigen Sprechtext mit Demo-Skript als .docx erstellen.

**Gemacht:**
- `docs/praesentation/`: `MCI-Raumbuchung-Abschlusspraesentation.pptx` (12 Folien plus Reservefolie, Sprechtext in den Notizen), dasselbe als PDF zum Ansehen, `MCI-Raumbuchung-Sprechtext.docx` (Zeitplan, Text je Folie, Demo Klick für Klick, Vorbereitung, Uhr-Regel, Pannenhilfe, Fragen), README und die Skripte in `quelle/`.
- Demo auf der Testinstanz durchgeklickt, soweit es am Sonntag ging; Testbuchung wieder storniert.
- README (Projektstruktur) und `TASKS.md` (INT-51) nachgezogen.

**Entscheidungen:**
- Zeiten 0:50 / 3:50 / 3:50 / 10:00 / 0:45, zusammen 19:15 (Rahmen aus dem Team-Chat vom 29.11.).
- Gestaltung als Türanzeige der App statt MCI-Vorlage, Diagramme vereinfacht und in PowerPoint änderbar (Vorschlag der KI nach Maksyms Vorgabe „eigenständig und modern“).
- Demo mit vorher angelegter Ankerbuchung und Uhr-Regel für den Check-in (Vorschlag der KI, im Team bestätigen; Begründung in TASKS.md).

**KI-Einsatz:**
- Wofür: Claude Code für Storyline, Texte, Folien und Dokument (per Skript erzeugt), Prüfung der Testinstanz im Browser und über die API.
- Selbst geprüft/angepasst: Maksym liest gegen; das Team probt am 02.12.

**Getestet:** .pptx gegen das Format geprüft (Validator), alle 13 Folien und das Dokument gerendert und angesehen (über Keynote und Pages). Testinstanz: Anmelden, Standort, Liste, Filter, Konflikt mit Vorschlägen, Buchen mit PIN, Meine Buchungen mit Serie, Stornieren, Sicht der Studentin, Statistik, Handybreite, Simulator mit „Zu früh“ und „PIN ungültig“. Nicht getestet: erfolgreicher Check-in am Simulator, Gerätepanel, Ereignislog danach, „Jetzt buchen“ (Gebäude am Sonntag geschlossen), Schnell-Anmeldung mit Zugangspasswort, Darstellung in PowerPoint, gesprochene Zeiten mit Stoppuhr.

**Nächste Schritte:**
- Platzhalter ersetzen: Usability-Test (Folie 6, INT-47), Lasttest (Folie 10, INT-48).
- Demo an einem Werktag ganz durchspielen, Generalprobe am 02.12. mit Stoppuhr.

---

### 29.11.2026 · Maksym · INT-51 QR-Code zur Testinstanz auf der Fazit-Folie

**Ziel:** Das Publikum soll die App während der Fragen selbst testen können.

**Gemacht:**
- QR-Code zu `https://mci-book.mg-srv-tst.de` auf Folie 12, ein Satz dazu im Sprechtext; Folien, PDF und Sprechtext neu erzeugt, Zeiten in README und TASKS nachgezogen (Fazit 0:55, Summe 19:25).

**Entscheidungen:**
- Code nur auf der Fazit-Folie, nicht auf der Demo-Folie, und ohne Zugangsdaten (Vorschlag der KI: Die Testkonten sind dieselben wie in der Demo).

**KI-Einsatz:**
- Wofür: Claude Code für Umsetzung und Prüfung.
- Selbst geprüft/angepasst: Maksym prüft den Code mit dem Handy.

**Getestet:** QR-Code aus der gerenderten Folie mit einem Decoder zurückgelesen (bei 1334 und 534 px Folienbreite), .pptx gegen das Format geprüft. Nicht getestet: Scannen mit einem echten Handy vom Beamer, Darstellung in PowerPoint.

**Nächste Schritte:**
- Im Team klären, wie der Zugang für das Publikum angesagt wird.

---

### 29.11.2026 · Maksym · INT-51 Zahl aus dem Lasttest auf Folie 10

**Ziel:** Den Platzhalter „Zahl folgt aus dem Lasttest“ durch das Ergebnis von INT-48 ersetzen, ohne die Zeiten zu verlängern.

**Gemacht:**
- Folie 10, Fazit-Folie und Sprechtext mit dem Ergebnis aus `docs/lasttest.md` (Branch von INT-48, fbfdc89): 200 gleichzeitige Nutzer, p95 = 6 ms, 0 % Fehler; bis rund 4.000 Nutzer unter 10 ms; Grenze bei rund 6.500 Nutzern; 0 Doppelbuchungen.
- Reservefolie 14 mit dem Diagramm des Lasttests und den Einschränkungen (lokal, ohne Netz und TLS), dazu eine Frage mit Antwort im Sprechtext.
- Folien, PDF und Sprechtext neu erzeugt; README im Ordner und `TASKS.md` nachgezogen.

**Entscheidungen:**
- Auf Folie 10 eine einfache Zahl statt des Diagramms; das Diagramm steht als Reserve für Fragen (Vorschlag der KI).

**KI-Einsatz:**
- Wofür: Claude Code für Abgleich mit `docs/lasttest.md`, Umsetzung und Prüfung.
- Selbst geprüft/angepasst: Maksym liest gegen.

**Getestet:** Zahlen gegen die Tabellen in `docs/lasttest.md` geprüft, .pptx gegen das Format geprüft, Folien 10, 12 und 14 gerendert und angesehen (Keynote), QR-Code auf Folie 12 erneut zurückgelesen. Nicht getestet: der Lasttest selbst (nicht wiederholt), Darstellung in PowerPoint.

**Nächste Schritte:**
- Platzhalter Usability-Test (Folie 6) ersetzen, sobald INT-47 Ergebnisse hat.

---

### 29.11.2026 · Maksym · INT-51 Platzhalter Usability-Test entfernt

**Ziel:** Folien ohne offene Platzhalter.

**Gemacht:**
- Platzhalter „Usability-Test“ von Folie 6 und aus dem Sprechtext entfernt, Frage und Antwort dazu im Sprechtext ergänzt; Folien, PDF und Sprechtext neu erzeugt, README im Ordner und `TASKS.md` nachgezogen.

**Entscheidungen:**
- Keine nachgestellten Testergebnisse: Ohne Testpersonen nennt die Präsentation keine Zahl zum Usability-Test (Maksym, auf Rat der KI).

**KI-Einsatz:**
- Wofür: Claude Code für Umsetzung und Prüfung.
- Selbst geprüft/angepasst: Maksym liest gegen.

**Getestet:** .pptx gegen das Format geprüft, Folie 6 gerendert und angesehen (Keynote). Nicht getestet: Darstellung in PowerPoint.

**Nächste Schritte:**
- Falls bis 04.12. ein Test mit Personen stattfindet (INT-47): Ergebnis in einem Satz auf Folie 6.

---

### 29.11.2026 · Maksym · INT-51 Testinstanz ohne Zugangspasswort

**Ziel:** Das Publikum soll über den QR-Code ohne Passwort testen können.

**Gemacht:**
- Testinstanz: `DEMO_PASSPHRASE_SHA256` in der `.env` auf dem Server geleert, Frontend-Container neu gebaut (`up -d --build frontend`), alte `.env` auf dem Server gesichert.
- Folie 12 („Testkonto antippen, schon angemeldet“), Sprechtext (Fazit, Vorbereitung, Pannenhilfe), README im Ordner und `TASKS.md` (INT-51, Hinweis bei INT-102) angepasst; Folien, PDF und Sprechtext neu erzeugt.

**Entscheidungen:**
- Zugangspasswort der Schnell-Anmeldung aus (Maksym). Der QR-Code bleibt erst auf der Fazit-Folie, weil die Testkonten dieselben wie in der Demo sind.

**KI-Einsatz:**
- Wofür: Claude Code für die Änderung auf dem Server (per SSH), Prüfung im Browser, Folien und Texte.
- Selbst geprüft/angepasst: Maksym hat die Änderung freigegeben.

**Getestet:** Im Browser: Klick auf „Lena“ meldet ohne Dialog an, Container danach „healthy“, Backend und Datenbank ohne Neustart. .pptx gegen das Format geprüft, Folie 12 gerendert, QR-Code zurückgelesen. Nicht getestet: Anmeldung von einem fremden Handy über den QR-Code, Darstellung in PowerPoint.

**Nächste Schritte:**
- Nach der Präsentation entscheiden, ob das Zugangspasswort wieder eingeschaltet wird.

---

### 29.11.2026 · Maksym · INT-51 Folie 10 mit Testumgebung statt Gerätenamen

**Ziel:** Auf der Lasttest-Folie soll die Testumgebung mit ihrer Leistung stehen, ohne Gerätenamen und nicht als „Server“.

**Gemacht:**
- Folie 10: Zeile „Testumgebung“ (eine Backend-Instanz mit Datenbank in Docker, 5 CPU-Kerne, 4,8 GB RAM für alles, Testdaten, was nicht gemessen ist); Sprechtext in einfachen Worten; Fazit-Folie, Reservefolie 14 (neues Diagramm vom INT-48-Branch 74b5ba1) und Antwort für Fragen angepasst.
- Folien, PDF und Sprechtext neu erzeugt; README im Ordner und `TASKS.md` nachgezogen.

**Entscheidungen:**
- Keine (Wortlaut von Maksym über die Lasttest-Sitzung vorgegeben).

**KI-Einsatz:**
- Wofür: Claude Code für Abgleich mit `docs/lasttest.md`, Umsetzung und Prüfung.
- Selbst geprüft/angepasst: Maksym liest gegen.

**Getestet:** Angaben gegen `docs/lasttest.md` (74b5ba1) geprüft, .pptx gegen das Format geprüft, Folien 10, 12 und 14 gerendert und angesehen (Keynote). Nicht getestet: Darstellung in PowerPoint, gesprochene Zeit mit Stoppuhr.

**Nächste Schritte:**
- Generalprobe am 02.12.

---

## 2026-11-30 · Josef · INT-53 (Bedienungsanleitungen für End-User als Word-Dokument)

**Dauer:** ca. 0,5 h · **Branch:** main (nur `TASKS.md` und `SESSIONS.md` geändert, nicht committet) · **Commits/PR:** keine
**KI:** Claude Code (Opus 5.5)

**Ziel:** Erstes der drei Abgabedokumente: Bedienungsanleitungen für Admins, Mitarbeitende/Lehrende und Studierende als Word-Datei.

**Gemacht:**
- „MCI Raumbuchung Bedienungsanleitungen für End-User.docx“ im Projektordner außerhalb des Repos, 20 Seiten, 17 Abbildungen, Inhaltsverzeichnis, Querverweise und Alternativtexte.
- Texte aus `docs/manual` übernommen, gekürzt und mit dem Code auf 9abd62d abgeglichen. App-Bilder neu aufgenommen; nur die drei iOS-Bilder zur Installation stammen aus `docs/manual/bilder`.
- Abweichungen zwischen Manual und Code in `TASKS.md` (INT-53) notiert. `docs/manual` und Code unverändert.

**Entscheidungen:**
- Gemeinsame Grundlagen stehen einmal vorn (Kapitel 1 und 2), danach eine Anleitung je Rolle (Vorschlag der KI, beim Gegenlesen bestätigen). In CLAUDE.md eingetragen: nein.

**Probleme / Erkenntnisse:**
- `git fetch` scheiterte an der Anmeldung bei Gitea. Grundlage war der Klon vom 30.11., 11:55 Uhr (9abd62d); ob es danach neue Commits gab, ist nicht geprüft.
- Admins sehen den Boxcode im Raumformular, und `has_ventilation` hat keinen Einfluss auf die Gerätesteuerung (Einzelheiten in `TASKS.md`, INT-53).

**KI-Einsatz:**
- Wofür: Texte, Abgleich mit dem Code, Bilder mit Playwright und Edge, Word-Datei mit docx-js, Prüfung, diese Einträge.
- Selbst geprüft/angepasst: noch offen, Josef und das Team lesen gegen.

**Getestet:** Bilder gegen Docker Compose mit echtem Backend (eigene Instanz mit eigener Datenbank, danach entfernt): Buchen, Check-in in der App, PIN im Türsystem-Simulator und automatische Freigabe liefen dabei in Echtzeit. Nicht bis zum Ende ausgeführt: Serie buchen, Stornieren, Auschecken sowie Anlegen und Deaktivieren als Admin (nur Formular oder Rückfrage aufgenommen). Word-Datei in Word geöffnet, Verzeichnis und Felder aktualisiert, alle 20 Seiten als PDF angesehen, Schema-Prüfung ohne Fehler. Nicht getestet: echte Handys und Tablets, Screenreader, Ausdruck, LibreOffice.

**Nächste Schritte:**
- Team: Dokument gegenlesen, danach als PDF exportieren.
- `docs/manual` und `docs/so-funktioniert-es.md` korrigieren (Punkte in `TASKS.md`, INT-53).
- Die beiden anderen Dokumente: Betreiber und Käufer, technische Dokumentation.

---

## 2026-11-30 · Josef · INT-52 (Technische Dokumentation als Word-Dokument)

**Dauer:** ca. 0,75 h · **Branch:** main (nur `TASKS.md` und `SESSIONS.md` geändert, nicht committet) · **Commits/PR:** keine
**KI:** Claude Code (Opus 5.5)

**Ziel:** Zweites der drei Abgabedokumente: technische Dokumentation als Word-Datei.

**Gemacht:**
- „MCI Raumbuchung Technische Dokumentation.docx“ im Projektordner außerhalb des Repos, 46 Seiten, 13 Kapitel, 17 Abbildungen, Inhaltsverzeichnis, Querverweise und Alternativtexte.
- Inhalte aus CLAUDE.md, ADRs, README und `docs` mit dem Code auf 9abd62d abgeglichen. Wo beides abwich, gilt im Dokument der Code.
- Use-Case-, ER-, Architektur-, Kontrollfluss- und Sequenzdiagramme neu gezeichnet.
- Tests auf Kopien ausgeführt. Befunde in `TASKS.md` (INT-52) notiert, Code und `docs` unverändert.

**Entscheidungen:**
- Zusätzliche Kapitel und eigene Diagramme statt der Bilder aus `docs/diagrams` (Vorschlag der KI, beim Gegenlesen bestätigen). In CLAUDE.md eingetragen: nein.

**Probleme / Erkenntnisse:**
- Direkt unter Windows endeten 236 von 659 Backend-Tests mit `Unable to establish loopback connection`. Die Vermutung „kurzer TEMP-Pfad“ hat sich nicht bestätigt, die Ursache ist offen. Danach liefen die Tests im Linux-Container.
- Wichtigste Befunde: kein Weg zum ersten Admin-Konto außer SQL, ein leeres Profil ergibt `dev`, `BOOKING_*` aus `.env` wirken in Compose nicht, eine fehlgeschlagene PIN-Übergabe wird nicht wiederholt.
- Grundlage ist der Klon vom 30.11., 11:55 Uhr. Ob es danach neue Commits gab, ist nicht geprüft.
- Das dritte Dokument heißt inzwischen „MCI Raumbuchung Käuferinformationen.docx“. Der Verweis in Kapitel 1 ist angepasst.

**KI-Einsatz:**
- Wofür: Texte, Abgleich mit dem Code, Diagramme (Mermaid und eigene SVG-Skripte), Testläufe, Word-Datei mit docx-js, Prüfung, diese Einträge.
- Selbst geprüft/angepasst: noch offen, Josef und das Team lesen gegen.

**Getestet:** Backend im Linux-Container 657 von 658 grün, die rote Klasse allein danach grün. Frontend 3192 von 3192. E2E in Edge gegen das Ersatz-Backend 131 von 134, die drei betroffenen Dateien allein danach 13 von 13. Ein fehlerfreier Gesamtlauf liegt für Backend und E2E nicht vor. Start mit Profil `prod` und erstes Admin-Konto auf einer eigenen Instanz geprüft (danach entfernt). Verzeichnis und Felder in Word aktualisiert, die Seiten als PDF-Übersichten angesehen, Schema-Prüfung ohne Fehler. Danach nur noch den Verweis auf die Käuferinformationen direkt in der Datei geändert: Schema erneut ohne Fehler, aber nicht neu gerendert. Nicht getestet: TLS, Web Push, Proxy-Dateien, E2E gegen Docker Compose, Funktion der Beispiel-Adapter, Screenreader mit dem Dokument, Ausdruck, LibreOffice. Weitere Einzelheiten in `TASKS.md` (INT-52).

**Nächste Schritte:**
- Team: Dokument gegenlesen, Gründe der Entscheidungen bestätigen, danach als PDF exportieren.
- Aussage zum Boxcode vor der Präsentation am 04.12. korrigieren (`TASKS.md`, INT-53).
- Drittes Dokument: Käuferinformationen.
---

### 02.12.2026 · Maksym · INT-51 Fazit vor die Live-Demo

**Ziel:** Fazit-Folie vor die Demo verschieben, damit die Demo am Ende steht und direkt in die Fragen übergeht (Wunsch Maksym).

**Gemacht:**
- Reihenfolge der Teile und Folien geändert (Fazit Folie 11, Demo Folie 12), Fortschrittsleiste und Folie 2 angepasst, Notizen in der .pptx mitgezogen.
- Sprechtext: Übergänge (Folie 10 → Fazit → Demo), Schluss der Demo mit Überleitung zu den Fragen und Sprung zurück auf Folie 11, Uhr-Regel nachgerechnet, Pannenhilfe für den QR-Code vor der Demo.
- Folien, PDF und Sprechtext neu erzeugt; README im Ordner und `TASKS.md` nachgezogen.

**Entscheidungen:**
- Für die Fragen nach der Demo zurück auf die Fazit-Folie springen, statt eine weitere Folie anzuhängen; der Schluss der Demo (15 s) kommt aus der Reserve der 10 Minuten (Vorschlag der KI).

**KI-Einsatz:**
- Wofür: Claude Code für Umsetzung und Prüfung.
- Selbst geprüft/angepasst: Maksym liest gegen.

**Getestet:** .pptx gegen das Format geprüft, alle 14 Folien gerendert (Keynote) und Folien 1, 2, 7, 10, 11, 12 angesehen, Reihenfolge und Notizen ausgelesen, Zeitplan im Sprechtext gegen die Summe 19:25 geprüft. Nicht getestet: Darstellung in PowerPoint, Sprechzeiten mit Stoppuhr.

**Nächste Schritte:**
- Generalprobe mit der neuen Reihenfolge, PR für den Branch.

## 2026-12-08 · Maksym · INT-54 (ADRs zur Abgabe angenommen, Abschluss fürs Portfolio)

**Dauer:** ca. 1 h · **Branch:** maksymgulenko/int-54-adrs-zur-abgabe · **Commits/PR:** ein Commit, PR auf Gitea
**KI:** Claude Code (Opus 5.5)

**Ziel:** Projekt auf den Stand für die Abgabe am 18.12. bringen.

**Gemacht:**
- Abgabe gegen `lv_1.pdf` (Folien 15/16) geprüft: Code, technische Dokumentation, Bedienungsanleitungen, Käuferinformationen und KI-Transparenzerklärung (Josefs V02 im Drive-Ordner) decken alle Punkte ab.
- ADR-011 bis 015 und 017 bis 020 auf „Angenommen“ gesetzt, Index und CLAUDE.md nachgezogen. Inhalt der Entscheidungen unverändert.
- PR #62 (INT-51, Fazit vor der Demo) gemergt, alten Branch von INT-99 gelöscht, ZIP von `main` für die Abgabe erzeugt (außerhalb des Repos).

**Entscheidungen:**
- Die neun ADRs gelten als angenommen (Maksym, zur Abgabe; das Team wird im Gruppenchat informiert). In CLAUDE.md eingetragen: ja.

**Probleme / Erkenntnisse:**
- Die Word-Dokumente liegen in Josefs Drive-Ordner und lassen sich dort nicht überschreiben. Technische Dokumentation und Käuferinformationen mit neuem Stand, Commit (Merge dieses PR) und ADR-Status als V03 daneben abgelegt; V02 bleibt unverändert.

**KI-Einsatz:**
- Wofür: Abgleich der Dokumente mit der Vorgabe, ADR-Status, Einträge in TASKS.md und SESSIONS.md, ZIP, Nachricht an die Gruppe.
- Selbst geprüft/angepasst: Maksym hat die Übernahme der ADRs bestätigt.

**Getestet:** Kein Code geändert, daher keine Tests. Index und Statuszeilen per `grep` abgeglichen. Nicht getestet: Seitenlänge der ADRs als A4, Darstellung in Gitea.

**Nächste Schritte:**
- Team: V03 kurz ansehen, alle Dokumente als PDF exportieren, mit dem ZIP in Sakai hochladen.

---

### 27.12.2026 · Oleksandr · INT-51 Sprechtext zur Architektur

**Ziel:** Lokalen Sprechtext auf dem aktuellen Stand der Präsentation veröffentlichen.

**Gemacht:** Original in Git-Stash gesichert, main auf fd4e348 aktualisiert und auf `oleksandrdemianov/int-51-sprechtext-architektur` die vier Absätze zu Modulen, Doppelbuchungen, Raumstatus und Geräteanbindung übernommen. TASKS.md ergänzt.

**Entscheidungen:** Reihenfolge vom 02.12. beibehalten, Zusatz wie in der lokalen Fassung am Dokumentende.

**KI-Einsatz:**
- Wofür: OpenAI Codex für Versionsvergleich, Zusammenführung der Word-Datei, Prüfung und Git.
- Selbst geprüft/angepasst: Gegenlesen durch Oleksandr offen.

**Getestet:** ZIP-Integrität, XML und Absatzfolge mit Python geprüft. Alle 432 Absätze aus main und die sieben zusätzlichen Absätze einschließlich Leerzeilen stimmen textlich mit den Vorlagen überein. Nicht getestet: Darstellung in Word und Anwendungstests.

**Nächste Schritte:** Zusatz in Word gegenlesen und vor einer Neuerzeugung in die Quelle übernehmen.
