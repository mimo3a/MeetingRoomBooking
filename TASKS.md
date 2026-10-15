# TASKS.md – Stand aller Stories

Technisches Gedächtnis des Projekts. Linear (Team **INT**) ist das Board für die Planung; diese
Datei hält im Repo fest, **was bei jeder Story tatsächlich gemacht wurde, was offen ist und worauf
man achten muss**. Jede Person und jeder KI-Assistent liest sie zu Beginn einer Sitzung und
aktualisiert sie am Ende (siehe CLAUDE.md, „Pflicht für jede Arbeitssitzung“).

Die vollständigen Akzeptanzkriterien stehen in der jeweiligen Linear-Story
(`https://linear.app/integratives-gesamtprojekt/issue/INT-xx`).

## Legende

| Status | Bedeutung |
|---|---|
| ⬜ Offen | noch nicht begonnen |
| 🟡 In Arbeit | Branch existiert, Arbeit läuft |
| 🔵 Review | Pull Request offen, wartet auf Review |
| ✅ Fertig | Kriterien erfüllt, Tests grün, PR gemergt |
| ⛔ Blockiert | wartet auf etwas anderes (Grund in den Notizen) |

## So wird eine Story aktualisiert

```
### INT-xx · Titel
Status: 🟡 In Arbeit · Zuständig: Name · Branch: name/int-xx-titel · Bereich · Prio · Sprint n
- Erledigt: … (konkret: Dateien, Endpoints, Komponenten)
- Offen: …
- Achtung: … (Stolpersteine, Annahmen, nicht getestete Punkte)
- KI: welches Werkzeug, wofür (kurz)
```

Regeln: Notizen kurz und konkret, ältere Punkte nicht löschen, sondern abhaken oder als „erledigt“
markieren. Nur die eigene Story bearbeiten; Auffälligkeiten bei anderen Stories als „Achtung:“-Punkt
mit Namen und Datum ergänzen.

## Überblick nach Sprint

| Sprint | Zeitraum | Stories |
|---|---|---|
| 1 | 05.–11.10. | INT-5, INT-6, INT-7, INT-8, INT-9, INT-10, INT-11, INT-12, INT-13, INT-50, INT-55 |
| 2 | 12.–18.10. | INT-15, INT-16, INT-17, INT-18, INT-19, INT-21, INT-49, INT-54, INT-56, INT-57 |
| 3 | 19.–25.10. | INT-20, INT-22, INT-23, INT-24, INT-25, INT-26 |
| 4 | 26.10.–01.11. | INT-27, INT-28, INT-29, INT-30, INT-31, INT-32 |
| 5 | 02.–08.11. | INT-33, INT-34, INT-35, INT-36, INT-37, INT-38 |
| 6 | 09.–15.11. | INT-14, INT-39, INT-40, INT-41, INT-42 |
| 7 | 16.–22.11. | INT-43, INT-45, INT-46, INT-47, INT-48 |
| 8 | 23.–29.11. | INT-51 |
| 9 | 30.11.–06.12. | INT-53 |
| 10 | 07.–13.12. | INT-52 |
| – | ohne Sprint | INT-44 |

Termine: Zwischenstand Mi 14.10. · Feature-Freeze So 22.11. · Präsentation Fr 04.12. · Abgabe Fr 18.12., 23:55.

## 01 Setup & Infrastruktur

### INT-5 · Repo-Struktur, Branch-Regeln und .env.example anlegen
Status: ✅ Fertig · Zuständig: Maksym · Branch: gemergt (PR #3, PR für PDF/Branch-Schutz) · Backend/Frontend · Must · Sprint 1
- Erledigt: Ordner backend/, frontend/, docs/, .gitignore (IDE, Maven, Vite, Docker) vorhanden.
- Erledigt: GitHub-Spiegel per GitHub Action `.github/workflows/mirror-from-gitea.yml` (alle 15 Min), Secrets GITEA_USER, GITEA_TOKEN, GH_PUSH_TOKEN im GitHub-Repo angelegt (Stand 04.10.).
- Erledigt (08.10.): Branch `master` gelöscht, Standardbranch in Gitea = `main`.
- Erledigt (08.10.): `.env.example` (DB, JWT, AES-Schlüssel, VAPID, Mail, optionale Buchungsparameter, VITE_API_BASE_URL); README mit Projektstruktur, Konfiguration und Arbeitsweise.
- Erledigt (08.10.): Analyse-PDF `docs/MCI_Raumbuchung_Analyse_und_Vorschlag.pdf` (Stand 03.10.2026) abgelegt.
- Erledigt (08.10.): Branch-Schutz für `main` in Gitea wird direkt nach dem Merge dieses PRs aktiviert: kein direkter Push, Merge nur per PR mit mindestens 1 Genehmigung (Entscheidung Maksym).
- Geprüft (08.10., ca. 23:00): Branch-Schutz in Gitea gespeichert (Schutz an, Push-Whitelist leer = kein direkter Push, 1 erforderliche Zustimmung). Direkter Push auf main nicht praktisch getestet.
- Achtung: Ab jetzt braucht jeder PR die Zustimmung einer zweiten Person, bevor er gemergt werden kann (Gitea: „Genehmigen“ im Review).
- Achtung (Oleksandr, 11.10.): Im Branch-Schutz von `main` war „Whitelisted reviewers“ leer, dadurch zählte keine Genehmigung („0 of 1 approvals granted“) und kein PR war mergebar. Alle fünf Teammitglieder eingetragen; „Required approvals = 1“ und Push-Verbot unverändert. Bitte gegenprüfen (Maksym).
- Achtung: Variablennamen in `.env.example` sind die Vorgabe für `application.yml` (INT-7) und `docker-compose.yml` (INT-6); bei Änderungen beide nachziehen.

### INT-6 · Docker Compose: PostgreSQL, Backend, Frontend, Mailhog
Status: ✅ Fertig · Zuständig: Maksym · Branch: maksymgulenko/int-6-docker-compose-postgresql-backend-frontend-mailhog (enthält INT-5, INT-7, INT-8, INT-10) · Backend · Must · Sprint 1
- Erledigt: `docker-compose.yml` mit `postgres` (16-alpine, Volume `pgdata`, Healthcheck), `backend` (wartet auf gesunde DB, Healthcheck auf `/actuator/health`), `frontend` (nginx, Port 5173), `mailhog` (Web-UI 8025). Ohne `.env` lauffähig (Defaults).
- Erledigt: `backend/Dockerfile` (Temurin 21, Multi-Stage, eigener Nutzer), `frontend/Dockerfile` (Node 22 Build → nginx), `frontend/nginx.conf` (SPA-Fallback, `/api/` → backend:8080, kein Cache für `sw.js`/Manifest).
- Erledigt: README mit Schnellstart, Adressen, lokaler Entwicklung und Tests.
- Getestet (08.10.): `docker compose up --build` → alle Dienste laufen, Health UP, Swagger 200, Frontend 200, SPA-Fallback 200, `/api/v1/rooms` über nginx 401 (erwartet, kein Login), Mailhog 200, Flyway V1+V2 erfolgreich.
- Achtung: `btree_gist` legt Flyway an; das klappt, weil der Compose-DB-Nutzer Superuser ist. Auf einem Server mit eingeschränktem Nutzer muss die Extension vorab ein Admin anlegen.
- Achtung: Mailhog gibt es nur als amd64-Image (auf Apple Silicon per Emulation). Falls Probleme: Mailpit (`axllent/mailpit`) ist ein kompatibler Ersatz (gleiche Ports) – Teamentscheidung.
- Erledigt (08.10.): PR #7 gemergt (enthielt #3–#6); auf main geprüft: `./mvnw verify` 13 Tests grün, Frontend Lint/Tests/Build grün, `docker compose up --build` alle Dienste gesund.
- Achtung: Service Worker auch über nginx im eingebetteten Testbrowser nicht registrierbar; in Chrome/Safari **nicht getestet** (siehe INT-8).

### INT-7 · Spring-Boot-Skeleton mit Modulstruktur, Flyway, OpenAPI, Konfiguration
Status: ✅ Fertig · Zuständig: Maksym · Branch: maksymgulenko/int-7-spring-boot-skeleton-mit-modulstruktur-flyway-openapi · Backend · Must · Sprint 1
- Erledigt: Maven-Projekt `backend/` (Spring Boot 3.5.16, Java 21, Maven-Wrapper 3.9.11), Basis-Package `at.mci.meetingroombooking` mit `identity`, `facility`, `booking`, `roomstate`, `devices`, `notification`, `analytics`, `config` (je `package-info.java`).
- Erledigt: Abhängigkeiten Web, Security, Data JPA, Validation, Actuator, Flyway (+ PostgreSQL-Modul), PostgreSQL-Treiber, springdoc 2.8.17, ShedLock 7.10.1 (JDBC), Testcontainers.
- Erledigt: `application.yml` mit allen `booking.*`/`devices.*`-Parametern (Env-Variablen wie in `.env.example`), gebunden an `BookingProperties` und `DevicesProperties`; `ddl-auto=validate`, `open-in-view=false`, Hibernate/Jackson in UTC; Platzhalter `app.jwt`, `app.encryption-key`, `app.vapid`.
- Erledigt: `SecurityConfig` (zustandslos, Health/Swagger öffentlich, sonst 401), `OpenApiConfig`, `SchedulingConfig` (`@EnableScheduling`, ShedLock mit DB-Zeit).
- Erledigt: `V1__init.sql`: Extension `btree_gist`, Tabelle `shedlock`.
- Erledigt: `ApplicationSmokeTest` (Testcontainers, postgres:16-alpine): Health UP, Swagger-UI/API-Docs öffentlich, `/api/v1/**` ohne Login 401, Migration angewendet, Konfig-Defaults = CLAUDE.md. `./mvnw verify` lokal grün (5 Tests).
- Erledigt (08.10.): über PR #7 auf main gemergt (PR #4 dadurch automatisch geschlossen), Tests auf main grün.
- Achtung: Swagger-UI unter `/swagger-ui` (leitet auf `/swagger-ui/index.html`), API-Doku unter `/v3/api-docs`.
- Achtung: Beim Start loggt Spring ein generiertes Passwort (Standard-UserDetailsService); verschwindet mit dem eigenen Login in INT-12.
- Achtung: Start ohne Docker nur mit laufender lokaler PostgreSQL (`DB_URL` etc.); Compose folgt in INT-6. Tests brauchen laufendes Docker.
- Achtung: Lokal ist JDK 25 installiert; Build zielt per `<java.version>21</java.version>` auf Java 21 (release 21). Mit JDK 21 nicht getestet.

### INT-8 · Vite/React/TypeScript-Skeleton mit Tailwind, Radix, PWA-Grundgerüst
Status: ✅ Fertig · Zuständig: Maksym · Branch: maksymgulenko/int-8-vitereacttypescript-skeleton-mit-tailwind-radix-pwa · Frontend · Must · Sprint 1
- Erledigt: `frontend/` mit Vite 7, React 18.3, TypeScript 5.9 (strict, `noUncheckedIndexedAccess`), React Router 7, TanStack Query 5 (Refetch bei Fokus, staleTime 10 s), Alias `@/` → `src/`.
- Erledigt: Tailwind 4 (`@tailwindcss/vite`) mit Design-Tokens in `src/index.css` (Marke, Statusfarben frei/reserviert/belegt mit Kontrast ≥ 7:1, Fokusfarbe), sichtbarer Fokus, `prefers-reduced-motion`, min. 360 px.
- Erledigt: Radix Dialog für das mobile Menü; `StatusBadge` (Icon + Text, nie nur Farbe).
- Erledigt: ESLint 9 (typescript-eslint, `jsx-a11y` strict, react-hooks), Prettier; Vitest 5 + Testing Library (3 Tests in `src/App.test.tsx`).
- Erledigt: API-Client `src/api/client.ts` (Basis-URL aus `VITE_API_BASE_URL`, Fehler als `ApiError`), Vite-Proxy `/api` → `VITE_BACKEND_URL` (Default `http://localhost:8080`).
- Erledigt: Grundlayout (Skip-Link, Header, Navigation, `main`), Seiten Räume, Meine Buchungen, 404.
- Erledigt: `vite-plugin-pwa` (autoUpdate, Manifest „MCI Raumbuchung“, Theme `#003a5d`, `/api/` nie aus dem Cache), Icons aus `public/favicon.svg` per `npm run icons` erzeugt.
- Getestet: `npm run lint`, `npm test` (3 grün), `npm run build` grün; Ansicht bei 360 px und Desktop sowie mobiles Menü im Browser geprüft; Manifest wird ausgeliefert.
- Erledigt (08.10.): über PR #7 auf main gemergt (PR #6 automatisch geschlossen).
- Achtung: Registrierung des Service Workers im eingebetteten Testbrowser nicht möglich, in Chrome/Safari **nicht getestet**. Status bleibt 🔵, bis das geprüft ist; danach ✅.
- Erledigt (08.10., Maksym): Service Worker im Produktionsbuild (`vite preview`, Port 4173) im eingebetteten Chromium-Browser geprüft: registriert, Scope `/`, Zustand `activated`, Seite wird vom SW kontrolliert; Manifest wird ausgeliefert (4 Icons, `standalone`). Damit alle Kriterien erfüllt → ✅. Safari (iPhone) weiterhin **nicht getestet**, bei Gelegenheit am echten Gerät prüfen (Push braucht dort die installierte PWA).
- Achtung: Vitest 4.x lässt sich mit npm 10.9 nicht installieren (npm-Fehler „edgesOut“); Vitest 5 läuft. Vitest ≤ 4.1.10 hat bekannte Sicherheitslücken, daher nicht downgraden.
- Achtung: Login-Token im API-Client fehlt noch (INT-13).

### INT-9 · CI-Pipeline (Build, Tests, Lint)
Status: ⬜ Offen · Zuständig: – · Branch: – · Backend/Frontend/Qualität · Must · Sprint 1
- (noch keine Notizen)

### INT-10 · Datenbankschema (Flyway) und JPA-Entities inkl. Exclusion Constraint
Status: ✅ Fertig · Zuständig: Maksym · Branch: maksymgulenko/int-10-datenbankschema-flyway-und-jpa-entities-inkl-exclusion (baut auf INT-7 auf) · Backend · Must · Sprint 1
- Erledigt: `V2__schema.sql` mit `building`, `floor`, `room`, `opening_hours`, `tag`, `room_tag`, `app_user`, `push_subscription`, `booking`, `room_state_event`, `device_event`; Exclusion Constraint `ex_booking_no_overlap`, Indizes `(room_id, start_ts)`, `(user_id, start_ts)`, Teilindex für den Freigabe-Job, Fremdschlüssel mit ON-DELETE-Regeln.
- Erledigt: Entities mit LAZY-Beziehungen und Repositories je Package (`facility`, `identity`, `booking`, `roomstate`, `devices`), Enums als Java-Enums, Wochentag per `WeekdayConverter` (ISO 1–7).
- Erledigt: `SchemaIntegrationTest` (Testcontainers): Speichern/Laden aller Entities, Überschneidung → Fehler, angrenzende Buchungen erlaubt, CANCELLED/RELEASED blockieren nicht, Ende > Beginn, Boxcode nur bei KEYBOX, E-Mail eindeutig (Groß-/Kleinschreibung egal), Raum mit Buchungen nicht löschbar. `./mvnw verify` grün (13 Tests).
- Entscheidungen (mit Maksym abgestimmt, in CLAUDE.md eingetragen): BIGINT-IDs, VARCHAR+CHECK, Tabelle `opening_hours`, deaktivieren statt löschen.
- Erledigt (08.10.): über PR #7 auf main gemergt (PR #5 dadurch automatisch geschlossen), Tests auf main grün.
- Achtung: `display_type`-Werte (`NONE`, `SCREEN`, `PROJECTOR`, `INTERACTIVE_DISPLAY`) und `orientation` (8 Himmelsrichtungen) sind ein Vorschlag, in CLAUDE.md nicht festgelegt; im Review bestätigen.
- Achtung: CLAUDE.md nennt `key_pickup_info` „nur bei KEYBOX/OFFICE“, eine Zugangsart OFFICE gibt es aber nicht; Spalte deshalb ohne Constraint. Klären (Maksym, 08.10.).
- Achtung: Verletzung des Exclusion Constraints kommt als `DataIntegrityViolationException` mit Name `ex_booking_no_overlap`; INT-24 muss sie in 409 mit Alternativen übersetzen.

### INT-11 · Seed-Daten: MCI-Gebäude, Räume, Tags, Testnutzer, Beispielbuchungen
Status: ✅ Fertig · Zuständig: Maksym · Branch: maksymgulenko/int-11-seed-daten-mci-gebaude-raume-tags-testnutzer · Backend · Must · Sprint 1
- Erledigt: `config/DemoDataSeeder` (`ApplicationRunner`, nur Profile `dev`/`demo`): MCI I–IV mit Stockwerken und Öffnungszeiten (Mo–Fr 7–22, Sa 8–18), 15 Räume (6 DIGITAL, 4 KEYBOX, 5 OPEN, 8 für Students buchbar), Tags Beamer/Whiteboard/Videokonferenz, 5 Testnutzer (1 Admin, 2 User, 2 Students, Passwort `demo1234`), 13 Buchungen (vergangen: COMPLETED/RELEASED/CANCELLED, zukünftig: RESERVED), Zeiten relativ zu „heute“ in Europe/Vienna.
- Erledigt: Idempotent (existiert ein Gebäude, wird nichts angelegt). Compose startet das Backend mit `SPRING_PROFILES_ACTIVE=dev`; README mit Testnutzern.
- Getestet: `DemoDataSeederTest` (Inhalt + zweiter Lauf ohne Duplikate), `./mvnw verify` 15 Tests grün; `docker compose up` → „Demo-Daten angelegt: 4 Gebäude, 15 Räume, 5 Nutzer, 13 Buchungen“, nach Neustart „Seed übersprungen“, Zählung in der DB unverändert.
- Erledigt (08.10.): PR #9 gemergt.
- Achtung: Adressen MCI II–IV und Raumnamen sind Annahmen, bitte mit echten MCI-Daten abgleichen.
- Achtung: Boxcodes (KEYBOX) werden erst mit INT-35 (Verschlüsselung) gesetzt; `key_pickup_info` ist gefüllt.
- Achtung: Bestehende Docker-Volumes mit leerer DB bekommen die Daten beim nächsten Start; wer alte Daten hat: `docker compose down -v`.

### INT-55 · Frontend: UI-Grundlage – Design-Tokens (hell/dunkel), Typografie, Basiskomponenten, Motion
Status: ✅ Fertig · Zuständig: Maksym · Branch: maksymgulenko/int-55-frontend-ui-grundlage-design-tokens-helldunkel-typografie · Frontend · Must · Sprint 1
- Entscheidungen (08.10., Maksym): eigenständige, moderne Gestaltung statt MCI-CI-Anlehnung; Dark Mode folgt dem System (`prefers-color-scheme`, kein Umschalter); Design-Fundament als eigene Story statt in INT-13.
- Erledigt: Tokens in `frontend/src/index.css` (Flächen, Text, Akzent „Enzian“, Statusampel, Fokus, Radien, Typo-Skala, Kurven) als CSS-Variablen hell/dunkel, über `@theme inline` an Tailwind 4 gebunden; Utilities `tnum`, `pressable`, `material`, `duration-*`.
- Erledigt: Schrift Instrument Sans Variable selbst gehostet (`@fontsource-variable/instrument-sans`), tabellarische Ziffern im Browser geprüft (gleiche Breite für 1111/0000 mit `tnum`).
- Erledigt: Komponenten in `src/components/ui/`: `Button` (4 Varianten, 3 Größen, Ladezustand mit stabiler Breite, `asChild`), `TextField` (Label, Hinweis, Fehler per `aria-describedby`, 16 px), `Surface`, `Sheet` (Radix Dialog + `motion`: am Handy von unten mit Zieh-Griff und Wisch-Schließen, am Desktop mittig), `Dialog` (mittig, für unumkehrbare Entscheidungen), `Toaster` (Sonner, oben zentriert), `StatusBadge` (lucide-Icons, 3 Größen), `Skeleton`, `EmptyState`, `Spinner`, `Scrim`.
- Erledigt: Layout mit durchscheinendem Header (Desktop-Navigation) und Tab-Leiste am Handy (`TabBar`, Safe-Area), `Wordmark`, zentrale `navigation.ts`; Theme-Color für hell/dunkel in `index.html`, Manifest-Farben angepasst.
- Erledigt: Schaufenster `/ui` (nur Dev-Build, `lazy` + `import.meta.env.DEV`; im Produktionsbuild 404), `docs/design/README.md` (Leitidee, Farben, Typo, Layout, Komponenten-, Motion- und Schreibregeln), `docs/design/tokens.md` (Kontrasttabelle), Skript `npm run check:contrast` (liest `index.css`, Exit 1 bei Verstößen).
- Getestet: `npm run lint`, `npm test` (9 Tests: Button 3, TextField 3, App 3), `npm run build`, `check:contrast` (27 Paare, alle ≥ Mindestwert) grün. Im eingebetteten Browser geprüft: `/ui` bei 375 px und Desktop, hell und dunkel; Sheet, Dialog, Toast öffnen/schließen (Escape); Produktionsbuild via `vite preview`.
- Achtung: Wisch-Geste des Sheets nur per Maus-Drag geprüft, **nicht am echten Handy**. Reduced Motion / Reduced Transparency **nicht getestet** (nur per Code). Kein Vitest-Test für Sheet/Dialog (jsdom ohne Layout; `matchMedia`-Ersatz in `src/test/setup.ts`).
- Achtung: Neue Abhängigkeiten `motion` 14, `sonner` 2, `lucide-react` 1.53, `@radix-ui/react-label`, `clsx`, `@fontsource-variable/instrument-sans`. Alte Komponente `src/components/StatusBadge.tsx` nach `ui/` verschoben.
- Achtung: Skills `review-animations`, `prototype`, `pick-ui-library` (Emil Kowalski) sind lokal nicht installiert; verwendet wurden `apple-design`, `frontend-design`, `emil-design-eng`.
- Achtung (Josef, 13.10.): Beim Öffnen des `Sheet` meldet React in der Konsole „Function components cannot be given refs … at Scrim“ (Radix reicht eine Ref an `Scrim` durch, die Komponente nimmt keine an). Funktioniert trotzdem; bei INT-21 aufgefallen, dort nicht geändert. Behoben in INT-57 (Julian, 14.10.): `Scrim` nimmt die Ref mit `forwardRef` an, Test in `ui/Sheet.test.tsx`.
- KI: Claude Code (Fable 5.1) für Konzept, Tokens, Komponenten, Tests, Doku; Entscheidungen Richtung/Dark Mode/Story-Zuschnitt von Maksym.

### INT-57 · Frontend: Neue Gestaltung „Leitsystem“ (hell, MCI-Bezug) für Grundlage, Rahmen und Login
Status: 🔵 Review · Zuständig: Julian · Branch: aj8725/int-57-frontend-neue-gestaltung-leitsystem-hell-mci-bezug-fur (PR #24, baut auf INT-56 und PR #23 auf) · Frontend · Must · Sprint 2
- Achtung, Teamentscheid nötig: Die Story ändert zwei Entscheidungen vom 08.10. (INT-55): Bezug zum MCI-Erscheinungsbild statt eigenständiger Gestaltung, und Hell als Standard statt „Dark Mode folgt dem System“. Der Pull Request ist ein Vorschlag.
- Erledigt (Grundlage): Tokens in `index.css`: weißer Grund, MCI-Blau `#004983` als Akzent, MCI-Orange `#F49B00` nur als Markenlinie und als Punkt im Zeichen, Statusfarben. Die dunkle Palette bleibt unter `:root[data-theme='dark']`; nichts setzt das Attribut. Schrift Noto Sans Variable (nur latin und latin-ext, mit Breiten-Achse), Utility `schild` für die schmale, fette Stimme (Uhrzeiten, Raumnummern, Seitentitel). Radien 4/6/8 px.
- Erledigt (Bausteine): alle Bausteine in `ui/` im neuen Look. `StatusBadge` zeigt Zeichen, Wort und optional eine Zeit (`detail`) statt einer getönten Pille. Neu: `ui/DayTrack` (Tagesspur mit Blöcken und Jetzt-Linie), `ui/ToggleButton`. Der `danger`-Button ist umrandet statt gefüllt.
- Erledigt (Rahmen): orange Markenlinie, Header nach den Breakpoints 768 und 1024 px (am Handy Zeichen, Seitentitel, Uhrzeit und Abmelden als Icon), Tab-Leiste, neue Marke `components/Brand` (ein M als Linie mit orangem Punkt), `components/PageTitle`, Favicon und App-Icons neu erzeugt. Login zweispaltig mit blauer Fläche und großer Uhrzeit, am Handy gestapelt.
- Erledigt (Login): Testzugänge von der Login-Seite entfernt (Entscheidung Julian, 13.10.), samt Schalter `VITE_SHOW_DEMO_USERS` in `.env.example`, `docker-compose.yml` und `frontend/Dockerfile`. Das Demo-Passwort steht nicht mehr im ausgelieferten Code; für die Demo meldet man sich mit den Daten aus dem README an.
- Erledigt (Doku): `docs/design/README.md` und `docs/design/tokens.md` neu geschrieben. Der Entwurf liegt als Design-Canvas mit 16 Zeichenflächen vor (Desktop, Tablet, Handy, Grundlagen, Breakpoints, Logo); den Link hat Julian.
- Erledigt (Raumliste, 14.10., nach Merge von INT-21): Josefs Raumliste in den neuen Look übernommen: `PageTitle` mit Datum und Uhrzeit (am Handy „Filter“ in der Randspalte), Raum- und Gebäudenamen in der Schildstimme, Ausstattung als eckige Marken statt Pillen, `SelectField` und `Checkbox` mit Maßen, Rahmen und Fokusrahmen von `TextField` (Radius 4 px statt Pille). `/raeume/:roomId` heißt „Raumdetails“, „Räume“ bleibt dort in Header und Tab-Leiste markiert (ohne `aria-current`). Zeilen mit Tagesspur statt Karten (Entwurf „Main“) sind noch offen, gehören zu INT-22/INT-23.
- Getestet (14.10.): `npm run lint`, `npx tsc -b`, `npm test` (279 Tests in 18 Dateien), `npm run check:contrast`, `npm run build` grün; Raumliste, Filter-Sheet und Raumdetails im Browser (Chromium, 1024 px und 375 px) gegen einen lokalen Ersatz für die API.
- Getestet: `npm run lint`, `npx tsc -b`, `npm test` (243 Tests in 14 Dateien), `npm run check:contrast`, `npm run build` grün. Im Browser (Chromium) gegen einen lokalen Ersatz für `/auth/login` und `/me`: Login bei 1280 und 390 px, Anmelden als Admin, Handy-Header, Tab-Leiste, Statuszeichen. Die KI-Prüfer haben zusätzlich bei 320, 360, 390, 768, 1024 und 1440 px gemessen.
- Nicht getestet: echtes Backend, Docker-Build nach der Änderung an Dockerfile und Compose, echte Handys, Safari, Firefox, Screenreader, Windows-Kontrastmodus. Die dunkle Palette ist nur rechnerisch geprüft.
- Achtung: Drei Farbpaare liegen bewusst unter dem Mindestkontrast und stehen im Kontrast-Skript als „nicht verwenden“: `free` auf `free-soft`, `line-strong` auf `surface-2`, `reserved-solid` ohne Schraffur.
- Achtung für INT-21 (Josef, 13.10.): main in den eigenen Branch mergen, nicht umgekehrt. Konflikte sind in `fakeApi.ts`, `App.tsx`, `RoomsPage.tsx` und `docs/design/README.md` zu erwarten. `StatusBadge` ist keine Pille mehr (die Zeit kommt über `detail`), `SelectField` und `Checkbox` brauchen 44 px und den globalen Fokusrahmen, der Seitentitel kommt aus `PageTitle`, die Route `raeume/:roomId` gehört in die Titel-Tabelle in `navigation.ts`. Karten und runde Chips widersprechen den neuen Regeln (Zeilen mit Haarlinien); das wäre eine Folge-Story.
- Neue Abhängigkeit: `@fontsource-variable/noto-sans` ersetzt `@fontsource-variable/instrument-sans`.
- Achtung (Julian, 14.10.): `Dialog` und `Sheet` werden ohne Radix-Auslöser (`Trigger`) geöffnet; Radix gibt den Fokus beim Schließen dann an niemanden zurück, er landet auf `body` (im Browser geprüft: Filter-Sheet der Raumliste, Escape). `Dialog` hat seit INT-18 die Prop `onCloseAutoFocus`, mit der die aufrufende Stelle den Fokus setzt; für `Sheet` fehlt das noch (Raumliste, Filter).
- Achtung (Julian, 14.10.): Seit INT-17 hat auch `Sheet` die Prop `onCloseAutoFocus` (an Radix durchgereicht, sonst unverändert). Das Filter-Sheet der Raumliste nutzt sie noch nicht; dort fällt der Fokus nach Escape weiter auf `body`.
- KI: Claude Code und Claude Design – Entwurf, Umsetzung, unabhängige Prüfung. Richtung (weiß, modern, MCI-Bezug), Logo und das Entfernen der Testzugänge von Julian entschieden.
- Achtung (Julian, 14.10.): INT-22 ändert `components/ui/Sheet.tsx`: Das Sheet merkt sich beim Öffnen das fokussierte Element und gibt ihm beim Schließen den Fokus zurück (`onOpenAutoFocus`/`onCloseAutoFocus` am Radix-`Content`). Radix macht das nur mit einem `Dialog.Trigger`; unsere Sheets öffnen über `open`, der Fokus fiel nach dem Schließen auf die Seite. Test in `Sheet.test.tsx`, Zeile `Sheet` in `docs/design/README.md` ergänzt.

## 02 Auth & Rollen

### INT-12 · Backend: Login mit JWT, Rollen Admin/User/Student, /me-Endpoint
Status: ✅ Fertig · Zuständig: Maksym · Branch: maksymgulenko/int-12-backend-login-mit-jwt-rollen-adminuserstudent-me-endpoint · Backend · Must · Sprint 1
- Erledigt: `POST /api/v1/auth/login` (`LoginRequest` E-Mail + Passwort) → `LoginResponse` (`accessToken`, `tokenType` Bearer, `expiresAt`, `user` mit Rolle); `GET /api/v1/me` → `UserResponse`.
- Erledigt: JWT HS256 über Spring Security OAuth2 Resource Server (`JwtConfig`: Encoder/Decoder, Claim `role` → `ROLE_ADMIN/USER/STUDENT`), Subject = Nutzer-ID, Gültigkeit `JWT_EXPIRATION_MINUTES` (Default 720 = 12 h). Ohne `JWT_SECRET` zufälliger Schlüssel pro Start (Warnung im Log), sonst mind. 32 Zeichen Pflicht.
- Erledigt: `SecurityConfig`: Login, Health, Swagger öffentlich; `/api/v1/admin/**` nur ADMIN; Rest angemeldet; `@EnableMethodSecurity` für `@PreAuthorize` in späteren Stories; Swagger-Schema „bearer“.
- Erledigt: Einheitliche Fehlermeldung „E-Mail oder Passwort ist falsch.“ (Problem Details, 401) für falsches Passwort, unbekannte E-Mail und deaktiviertes Konto; Dummy-Hash-Prüfung gegen Timing-Unterschiede.
- Getestet: `AuthIntegrationTest` (8 Tests: Login ok inkl. Groß-/Kleinschreibung der E-Mail, falsch, unbekannt, inaktiv, leer = 400, ohne Token 401, manipuliertes Token 401, `/me`, Admin-Bereich 403 für User/Student). `./mvnw verify` grün.
- Getestet (08.10., nach Merge von INT-11): im Docker-Stack Login `admin@demo.mci.local` über nginx → Token, `/me` liefert Admin, falsches Passwort 401; `./mvnw verify` 23 Tests grün.
- Erledigt (08.10.): PR #10 gemergt; Login von Maksym lokal per Swagger mit Demo-Nutzer bestätigt.
- Achtung: Admin-Endpunkte in späteren Stories unter `/api/v1/admin/...` anlegen, dann greift die Rollenprüfung automatisch. Student-Einschränkung auf `student_bookable` gehört in die Fach-Services (INT-19/24).
- Achtung: Kein Refresh-Token und kein Logout-Endpunkt (Token läuft nach 12 h ab; Logout = Token im Frontend löschen, INT-13).

### INT-13 · Frontend: Login-Seite, Auth-Context, geschützte Routen, rollenabhängige Navigation
Status: 🔵 Review · Zuständig: Maksym · Branch: maksymgulenko/int-13-frontend-login-seite-auth-context-geschutzte-routen · Frontend · Must · Sprint 1
- Erledigt: Login-Seite `/login` mit `TextField`/`Button` (Feldfehler per `aria-describedby` und `role="alert"`, Fokus springt aufs fehlerhafte Feld, Passwort anzeigen/verbergen, Ladezustand), große Uhrzeit als Leitmotiv; Testzugänge (Admin, Mitarbeiterin, Studentin) als Ausfüll-Knöpfe nur im Dev-Server oder mit `VITE_SHOW_DEMO_USERS=true` (Compose: Standard `true`).
- Erledigt: `auth/tokenStore.ts` (Speicher + sessionStorage, Entscheidung Maksym 13.10.), `auth/AuthContext.tsx` (`AuthProvider`: Start prüft Token über `/me`, `login`, `logout` leert auch den Query-Cache), `auth/useAuth.ts`, `auth/RequireAuth.tsx` (Weiterleitung zum Login mit Rücksprung, Rollenprüfung).
- Erledigt: `api/client.ts` schickt das Bearer-Token mit; 401 auf eine Anfrage mit Token meldet ab.
- Erledigt: Rollenabhängige Navigation (`navigation.ts`: Verwaltung und Statistik nur ADMIN) in Header und Tab-Leiste; Header zeigt Name/Rolle und „Abmelden“. Platzhalterseiten `/verwaltung`, `/statistik` (nur Admin), `ForbiddenPage` für andere Rollen.
- Getestet: `npm run lint`, `tsc -b`, `npm test` (20 Tests, davon 6 für `useAuth` und 8 für App/Login), `npm run build` grün. Im Browser gegen das echte Backend (Docker): Login Studentin und Admin, Reload bleibt angemeldet, `/verwaltung` als Studentin gesperrt, Abmelden, falsches Passwort zeigt Fehler am Feld, Handy-Ansicht 375 px mit 4 Tabs für Admin.
- Achtung: `/ui` (Komponenten-Schaufenster) liegt jetzt außerhalb des Layouts und ohne Login.
- Achtung: `RoomsPage`/`MyBookingsPage`/`NotFoundPage` nutzen noch alte Klassen (`text-slate-700`, `text-brand`), im Dark Mode zu blass; wird mit INT-21/INT-28 ersetzt (Maksym, 13.10.).
- Nicht getestet: Safari/iOS, Screenreader.
- Achtung (Julian, 13.10.): PR #20 ist seit 13.10. auf main gemergt, der Status hier steht noch auf Review. Die Punkte aus dem Review (u. a. Abmelden merkt sich die letzte Seite, Start-Check verwirft gültige Sitzungen) und die Token-Farben der drei Seiten sind in INT-56 behoben.

### INT-14 · Nutzerverwaltung durch Admin und Passwort ändern
Status: ⬜ Offen · Zuständig: – · Branch: – · Backend/Frontend · Should · Sprint 6
- (noch keine Notizen)

## 03 Gebäude- & Raumverwaltung (Admin)

### INT-15 · Backend: CRUD-API für Gebäude, Stockwerke, Räume inkl. Zugangsart und Student-Flag
Status: 🟡 In Arbeit · Zuständig: Patrick · Branch: lp4650/int-15-backend-crud-api-fur-gebaude-stockwerke-raume-inkl · Backend · Must · Sprint 2
- Erledigt (10.10.): Für alle Rollen `GET /api/v1/buildings` (aktive Gebäude mit Stockwerken und Öffnungszeiten), `GET /api/v1/rooms`, `GET /api/v1/rooms/{id}` (`FacilityController`). Nur aktive Räume in aktiven Gebäuden; Students sehen nur `student_bookable`-Räume, andere ergeben 404.
- Erledigt (10.10.): Nur ADMIN `GET/POST/PUT/DELETE /api/v1/admin/buildings`, `/floors` (optional `?buildingId=`), `/rooms` (`AdminBuildingController`, `AdminFloorController`, `AdminRoomController`), Logik in `BuildingService`, `FloorService`, `RoomService`.
- Erledigt (10.10.): `RoomResponse` mit allen festen Feldern, `accessType`, `studentBookable`, `keyPickupInfo`, Tags und abweichenden Öffnungszeiten; `keyboxPin` nur in Admin-Antworten. PUT ersetzt den Raum bzw. das Gebäude vollständig inkl. Öffnungszeiten.
- Erledigt (10.10.): Validierung per Bean Validation plus `InvalidFieldException` für feldübergreifende Regeln (Boxcode nur bei KEYBOX, Öffnungszeit Ende > Beginn, ein Eintrag pro Wochentag); Antwort 400 mit `errors` (Feld → Meldung).
- Erledigt (10.10.): DELETE Raum: mit aktiven Buchungen (RESERVED/CHECKED_IN, `end_ts` in der Zukunft) 409, sonst `active=false`. DELETE Gebäude: gleiche Regel. DELETE Stockwerk: nur ohne Räume (sonst 409). Doppelte Namen/Ebenen: 409.
- Erledigt (10.10.): Raumlisten per `@EntityGraph` (Stockwerk, Gebäude, Tags), Öffnungszeiten mit einer Zusatzabfrage (`OwnedOpeningHours`); OpenAPI mit Beispielen an allen DTOs und Antwortcodes.
- Getestet (10.10.): `FacilityIntegrationTest` (14 Tests, u. a. N+1-Prüfung per Hibernate-Statistik: 18 Räume ≤ 2 Statements); `./mvnw verify` 37 Tests grün. Build lokal getestet, mit Demo-Daten: 4 Gebäude, 15 Räume für User ohne Boxcode, 8 für Student, Admin-Bereich als User 403, ungültiger Raum 400 mit `errors`, alle 9 Pfade in Swagger.
- Offen: Boxcode wird noch **unverschlüsselt** gespeichert (`PlaceholderSecretCipher`, `TODO(INT-35)`); Kriterium „verschlüsselt gespeichert“ erst mit INT-35 erfüllt, daher noch nicht ✅.
- Achtung: Boxcode vorläufig genau 4 Ziffern; Länge steht nirgends fest, im Team klären (siehe CLAUDE.md „Offene Fragen“).
- Achtung: `config/ApiExceptionHandler` erweitert jetzt `ResponseEntityExceptionHandler` (gilt für das ganze Backend): Validierungsfehler mit `errors`, `InvalidFieldException` → 400, `DataIntegrityViolationException` → 409 statt 500.
- Achtung: DELETE deaktiviert immer, auch Räume/Gebäude ohne jede Buchung; endgültiges Löschen gibt es nicht. Deaktivierte Räume/Gebäude sieht nur der Admin und kann sie per PUT (`active: true`) wieder aktivieren.
- Achtung: Das Gebäude eines Stockwerks kann nach dem Anlegen nicht geändert werden (400); Räume können per PUT auf ein anderes Stockwerk verschoben werden.
- Achtung (Julian, 14.10., aus INT-17): (1) `PUT /admin/rooms/{id}` und `PUT /admin/buildings/{id}` mit `active: false` deaktivieren ohne die Prüfung auf laufende oder künftige Buchungen, die `DELETE` macht (409). Das Frontend schickt beim Speichern immer den bisherigen Wert und deaktiviert nur über `DELETE`; über die API bleibt die Lücke. Vorschlag: dieselbe Prüfung in `RoomService.update`/`BuildingService.update`, wenn `active` von true auf false wechselt. (2) Die 409 von `DELETE /admin/floors/{id}` sagt „Räume zuerst verschieben oder deaktivieren“, `existsByFloor_Id` zählt aber auch deaktivierte Räume: Deaktivieren hilft nicht. Das Frontend zeigt deshalb einen eigenen Text („auch deaktivierte zählen, verschiebe sie zuerst“). (3) Ein Raum-Eintrag in `opening_hours` überschreibt das Gebäude je Wochentag; „an diesem Tag geschlossen, obwohl das Gebäude offen ist“ lässt sich für einen Raum nicht ausdrücken. Das Formular bietet je Tag deshalb nur „Wie das Gebäude“ oder eine eigene Zeit.
- KI: Claude Code (Implementierung, Tests, Prüfung gegen den Docker-Stack).

### INT-16 · Backend: Tag-Verwaltung (Kernset + Admin-Tags)
Status: 🟡 In Arbeit · Zuständig: Patrick · Branch: lp4650/int-16-backend-tag-verwaltung-kernset-admin-tags (baut auf INT-15 auf) · Backend · Must · Sprint 2
- Erledigt (10.10.): `GET /api/v1/tags` für alle Rollen (alphabetisch, in `FacilityController`); `GET/POST/PUT/DELETE /api/v1/admin/tags` nur ADMIN (`AdminTagController`, `TagService`, `TagRequest`). Neue Tags sind immer `predefined=false`.
- Erledigt (10.10.): Vordefinierte Tags (Kernset) lassen sich nicht löschen (409). Namen eindeutig ohne Rücksicht auf Groß-/Kleinschreibung (409), leerer Name 400 mit `errors`.
- Erledigt (10.10.): Zuordnung über das Raum-Update: `RoomRequest.tagIds` ersetzt die bisherige Zuordnung (POST und PUT); unbekannte IDs ergeben 400 für `tagIds`. Platzhalter `TODO(INT-16)` aus INT-15 entfernt.
- Erledigt (10.10.): Löschen eines Tags entfernt die Zuordnungen über `ON DELETE CASCADE` auf `room_tag` (Schema aus INT-10, unverändert).
- Getestet (10.10.): `TagIntegrationTest` (9 Tests: Liste für alle Rollen, Anlegen/Umbenennen/Löschen, 403 für User/Student, Kernset nicht löschbar, Namen eindeutig, 400, Zuordnen/Entfernen über Raum-Update, unbekannte Tag-ID, Zuordnungen nach dem Löschen weg). `./mvnw verify` 46 Tests grün.
- Achtung: Vordefinierte Tags können umbenannt werden; die Story verbietet nur das Löschen. Falls das Kernset unveränderlich sein soll, im Team klären.
- Achtung (Julian, 14.10.): Das Frontend (INT-18) zeigt vordefinierte Tags nur lesbar, wie es das Kriterium von INT-18 verlangt („vordefinierte nur lesbar“): keine Schaltflächen zum Umbenennen und Löschen. `PUT /admin/tags/{id}` benennt sie aber weiter um. Soll das Kernset auch über die API fest sein, hier eine 409 ergänzen; das Frontend braucht dafür keine Änderung.
- Achtung: PUT auf einen Raum ersetzt die Tags vollständig; fehlt `tagIds`, hat der Raum danach keine Tags. Das Frontend (INT-17/INT-18) muss beim Bearbeiten die vorhandenen Tag-IDs mitschicken.
- Getestet (10.10., Patrick): Build lokal getestet, Tag-Endpunkte mit Demo-Daten in der Swagger-UI durchgeklickt.
- KI: Claude Code (Implementierung und Tests).

### INT-17 · Frontend: Admin-Bereich Gebäude/Stockwerke/Räume mit Formularen
Status: 🟡 In Arbeit · Zuständig: Julian · Branch: aj8725/int-17-frontend-admin-bereich-gebaudestockwerkeraume-mit-formularen (baut auf INT-18 auf) · Frontend · Must · Sprint 2
- Erledigt (14.10., Baum): `/verwaltung` („Gebäude & Räume“, `admin/FacilitiesPage.tsx`) zeigt Gebäude → Stockwerk → Raum als Zeilen mit Haarlinien (`admin/FacilityTree.tsx`). Gebäude sind Überschriften (h2) mit Schaltfläche (`aria-expanded`, `aria-controls`, Muster wie `rooms/RoomGroups.tsx`, kein `role="tree"`), zu Beginn zugeklappt; Enter und Leertaste klappen auf. Darin Stockwerke von unten nach oben (h3 mit Ebene und Zahl der Räume), darunter die Räume nach Namen (Ziffern als Zahl). Jeder Raum ist eine Schaltfläche, die sein Formular öffnet: Code in der Schildstimme, Name, Plätze, Zugangsart, „Deaktiviert“ als Wort. Aktionen: „Gebäude anlegen“ im Titelblock (neue Prop `aside` an `admin/AdminSection.tsx`), „Bearbeiten“ je Gebäude und Stockwerk, „Raum anlegen“ je Stockwerk, „Stockwerk anlegen“ am Ende jedes Gebäudes. Zusammengesetzte Zeilen haben ein `aria-label`, das mit dem sichtbaren Namen beginnt („I-1.04 Meeting, 8 Plätze, Digital, bearbeiten“). Laden (Skeleton), Fehler mit „Erneut laden“, leerer Zustand.
- Erledigt (Formulare): alle drei im `Sheet` (am Handy von unten und einspaltig, ab 768 px kurze Felder zu zweit), Rahmen `admin/FormSheet.tsx` mit „Abbrechen“/„Speichern“. Gebäude (`admin/BuildingSheet.tsx`): Name, Adresse (optional), Öffnungszeiten je Wochentag mit „Geschlossen“; neue Gebäude mit Vorschlag Mo–Fr 07:00–22:00, Sa 08:00–18:00. Stockwerk (`admin/FloorSheet.tsx`): Ebene, Name (optional, Hinweis, wie es ohne Namen heißt). Raum (`admin/RoomSheet.tsx`): alle festen Felder aus `RoomRequest` (Name, Stockwerk als Auswahl „MCI I · Erdgeschoss“, Plätze, Türen, Anzeige, Gehzeit, Fensterseite), Zugangsart als Radiogruppe mit einem Erklärsatz je Option (als `aria-describedby`), Boxcode und Abholhinweis nur bei Schlüsselbox (wer davon weg wechselt, sieht, dass beide beim Speichern entfernt werden), Eigenschaften (Für Studierende buchbar, Barrierefrei, Lüftung steuerbar, Beschattung), Ausstattung als Checkbox-Chips aus `GET /tags`, Öffnungszeiten „Wie das Gebäude“ (mit Zusammenfassung der Gebäudezeiten) oder „Eigene Zeiten“ je Tag. Ein Baustein für Gebäude und Raum: `admin/OpeningHoursField.tsx`.
- Erledigt (Prüfung, Fehler): vor dem Senden mit den Grenzen des Backends (`admin/facilityForms.ts`: Pflichtfelder, Längen 100/255/2000, Plätze 1–1000, Türen 1–20, Gehzeit 0–120, Ebene -10–100, Boxcode genau 4 Ziffern, Ende nach Beginn je Tag); Fehler stehen am Feld (bzw. am Tag), der Fokus springt zum ersten. Antworten des Servers: 400 `errors` an ihr Feld (`openingHours[0].close` und `tagIds[1]` zählen zu ihrem Feld, englische Wochentage übersetzt, unbekannte Felder als Hinweis), 409 als vergebener Name bzw. vergebene Ebene am Feld, 404 schließt mit Toast, keine Verbindung/401/403/5xx als Hinweis. Erfolg per Toast („Raum „…“ gespeichert“). Nach dem Speichern liegt der Fokus auf der bearbeiteten oder neuen Zeile (ein in ein zugeklapptes Gebäude verschobener Raum klappt es auf), nach Abbrechen/Escape auf der Schaltfläche, die das Sheet geöffnet hat. Während einer Anfrage lässt sich das Sheet nicht schließen.
- Erledigt (Deaktivieren statt Löschen, wie das Backend es kann): Räume und Gebäude werden nie gelöscht. „Raum deaktivieren“ ruft `DELETE /admin/rooms/{id}` (setzt `active=false`), der Hinweis darunter erklärt das; mit laufenden oder künftigen Buchungen antwortet das Backend 409 und das Sheet sagt, dass es erst danach geht. Deaktivierte Räume zeigen den Hinweis und „Wieder aktivieren“ (PUT mit den Eingaben und `active: true`); normales Speichern lässt sie deaktiviert. Gebäude genauso. Stockwerke werden endgültig gelöscht, nur ohne Räume (auch deaktivierte zählen): dann mit Rückfrage im `Dialog`, sonst steht statt der Schaltfläche, was zu tun ist; eine 409 des Servers erscheint im Dialog.
- Erledigt (Technik): `api/admin.ts` mit allen Typen und Aufrufen (`AdminBuilding`, `AdminFloor`, volles `AdminRoom`, Requests, `fieldErrors`); Abfragen `['admin','buildings']` und `['admin','rooms']`, nach Änderungen zusätzlich `['rooms']` und `['buildings']` (Raumliste) invalidiert, Antworten sofort in den Cache, damit die Zeile beim Schließen schon da ist. PUT schickt immer alle Felder mit, auch Tags und Öffnungszeiten (INT-16: PUT ersetzt). `test/fakeAdminApi.ts` kennt jetzt Gebäude, Stockwerke und Räume mit den Regeln der Services (inkl. `bookedRoomIds` für die 409).
- Erledigt (Bausteine, minimal): `ui/Sheet.tsx` bekommt die Prop `onCloseAutoFocus` (an Radix durchgereicht), nötig für den Fokus nach dem Schließen; neu `ui/TextAreaField.tsx` (wie `TextField`, für den Abholhinweis). Beides in `docs/design/README.md`.
- Erledigt (14.10., Nacharbeit aus der Prüfung): (1) Meldungen des Servers zu Feldern ohne Fehlerzeile gingen verloren (nach der 400 war nichts zu sehen): `displayType` und `orientation` immer, Boxcode und Abholhinweis, wenn die Zugangsart nicht Schlüsselbox ist; sie stehen jetzt im Hinweis unter dem Formular (`moveToNotice` in `admin/facilityForms.ts`). (2) `focusFirstError` blieb beim ersten Fehler stehen, auch wenn dessen Feld gerade nicht im Dokument stand; jetzt das erste vorhandene. (3) Eine Meldung des Servers zu allen Öffnungszeiten des Gebäudes (`openingHours`) bekam keinen Fokus; die Gruppe in `admin/OpeningHoursField.tsx` trägt jetzt die ID und ist fokussierbar. (4) Der Fehler „Wähle eine Zugangsart.“ hing nur an der Gruppe; jede Option hat ihn jetzt zusätzlich in `aria-describedby` (`aria-invalid` ist an `radio` nicht erlaubt). (5) Der Hinweis, dass Boxcode und Abholhinweis ohne Schlüsselbox wegfallen, kam nur bei Räumen, die vorher Schlüsselbox waren; jetzt auch bei gerade eingetippten Werten und bei einem Abholhinweis, den ein Raum mit anderer Zugangsart über die API hat. (6) 400 zu `tagIds` (Tag inzwischen gelöscht) zeigte „Tag existiert nicht: [5]“ und ließ sich nicht beheben; jetzt ein Satz mit dem, was zu tun ist, die Tags werden neu geladen, und beim nächsten Speichern fällt der fehlende weg. (7) Lange Namen ohne Leerzeichen im Baum konnten die Zeile über den Rand schieben (Flex-Elemente ohne `min-w-0`). (8) Ein Fokusziel, das nach dem Schließen eines Sheets nicht erschienen ist, konnte den Fokus später wegziehen; Auf- und Zuklappen verwirft es. (9) Text unter „Wieder aktivieren“ beim Gebäude: einzeln deaktivierte Räume bleiben deaktiviert. (10) Ungenutztes `treeIds.heading` entfernt.
- Getestet (14.10.): `npm run lint`, `npx tsc -b`, `npm test` (400 Tests in 23 Dateien, 56 neu: `admin/facilityForms.test.ts` 25, `admin/FacilitiesPage.test.tsx` 31; dazu `pages/AdminPage.test.tsx` und ein Test in `admin/TagsPage.test.tsx` angepasst), `npm run build`, `npm run check:contrast`, `prettier --check` der geänderten Dateien grün. Im Browser (Chromium headless über Playwright) gegen den Vite-Entwicklungsserver mit `test/fakeAdminApi.ts` als Ersatz-Backend: Baum bei 1280, 768, 375 und 320 px ohne seitliches Scrollen, Raum- und Gebäudeformular bei 1280, 375 und 320 px; Abläufe Raum per Tastatur öffnen und speichern (Fokus zurück auf der Zeile), 409 beim Deaktivieren mit Hinweis, Escape (Fokus zurück), Stockwerk löschen mit Rückfrage (Escape im Dialog schließt nur den Dialog, danach Fokus auf „Stockwerk anlegen“), Raum mit Schlüsselbox und eigener Sonntagszeit anlegen (Anfrage geprüft, Fokus auf der neuen Zeile).
- Getestet (14.10., Nachprüfung): `npm run lint`, `npx tsc -b`, `npm test` (408 Tests in 23 Dateien, 8 neu: `admin/facilityForms.test.ts` jetzt 27, `admin/FacilitiesPage.test.tsx` jetzt 37; zwei bestehende Tests erweitert bzw. an den neuen Text zu `tagIds` angepasst), `npm run build`, `npm run check:contrast`, `prettier --check` der geänderten Dateien grün. Die Tests zu (1) bis (6) schlagen mit dem Stand vor der Nacharbeit fehl (geprüft); der neue Test zum Wechsel des Stockwerks (Vorschlag der Gebäudezeiten) sichert bestehendes Verhalten ab. Die Nacharbeit ist nicht im Browser geprüft, nur in jsdom; (7) ist aus den Klassen abgeleitet, nicht bei 320 px angesehen.
- Nicht getestet: echtes Backend (Docker lief nicht), echte Handys, Safari/iOS, Firefox, Screenreader, Ziehen und Wischen am Sheet, reduzierte Bewegung über die Systemeinstellung, Windows-Kontrastmodus, die dunkle Palette.
- Achtung: Abweichung vom Entwurf (`Verwaltung.dc.html`): Dort steht das Raumformular am Desktop neben dem Baum; hier öffnen alle Formulare im `Sheet` (so beauftragt, eine Bedienung für Gebäude, Stockwerk und Raum auf jeder Breite). „Tag anlegen“ aus dem Entwurf fehlt im Raumformular (ein Link würde das offene Formular verlassen); dort steht der Hinweis auf „Tags“. „Verwerfen“ heißt „Abbrechen“ wie im Rest der App. Die Wahl „wie Gebäude“/„eigene Zeiten“ ist ein Auswahlfeld statt der zwei Zeilen aus dem Entwurf (die Zusammenfassung der Gebäudezeiten steht darunter). „Gebäude anlegen“ ist blau gefüllt statt umrandet wie im Entwurf: dort ist „Speichern“ im Formular daneben die Hauptaktion, hier hat die Seite keine andere (wie „Anlegen“ auf der Seite „Tags“).
- Achtung: Der Hinweis im Entwurf („Bestehende Buchungen bleiben gültig“) stimmt nicht mit dem Backend überein: mit laufenden oder künftigen Buchungen lehnt es das Deaktivieren ab (409). Der Text sagt deshalb, was wirklich passiert.
- Achtung: Lücken im Backend stehen als Notiz bei INT-15 (PUT mit `active: false` umgeht die Buchungsprüfung; irreführender Text der 409 beim Stockwerk; ein Raum kann einen Tag nicht schließen, an dem das Gebäude offen hat).
- Achtung: Schließt man ein Sheet mit ungespeicherten Eingaben (Abbrechen, Escape, Wisch), sind sie ohne Rückfrage weg. „Raum deaktivieren“ verwirft ungespeicherte Änderungen im Formular ebenfalls. Der Fokus landet beim Öffnen eines Sheets auf „Schließen“ (Verhalten des Bausteins), nicht im ersten Feld.
- Achtung (offen, Bausteine, bei der Prüfung gefunden, nicht geändert): `ui/Button.tsx` deaktiviert eine Schaltfläche im Ladezustand; der Fokus auf „Speichern“ fällt dabei aus dem Element, und nach einer Meldung ohne Feld (keine Verbindung, 5xx) liegt er vermutlich nicht mehr im Sheet, bis man Tab drückt (aus dem Code von Button und Radix abgeleitet, nicht im Browser geprüft). Jeder Feldfehler in `ui/TextField.tsx` ist ein eigenes `role="alert"`; nach einem Speichern mit mehreren Fehlern werden alle auf einmal vorgelesen. Beides betrifft die ganze App (auch Anmeldung und Tags). `roomCountLabel` steht privat auch in `rooms/RoomGroups.tsx` (INT-21) und in `admin/facilities.ts`.
- Achtung: Der Boxcode ist optional wie im Backend (die Demo-Räume mit Schlüsselbox haben keinen); er wird noch unverschlüsselt gespeichert (INT-35).
- Offen: Nicht gepusht, kein PR; Status bleibt 🟡 bis zum PR (nach PR #24 und INT-18). Gegen das echte Backend im Docker-Stack prüfen.
- KI: Claude Code (Opus 5.5) – Umsetzung, Tests, Prüfung im Browser, Doku; danach eigene Prüfung mit Nacharbeit (Abstände der Namen für Screenreader, Layout am Handy, Hinweistexte); zweiter Durchgang als Prüfung gegen Kriterien, DTOs, Entwurf und Barrierefreiheit mit Nacharbeit (siehe oben).
- Achtung (Julian, 14.10.): Seit INT-18 hat die Verwaltung Unterseiten. Der Platzhalter für Gebäude und Räume ist `admin/FacilitiesPage.tsx` unter `/verwaltung` (Route `index` in `pages/AdminPage.tsx`); dort mit Inhalt füllen und den Rahmen `admin/AdminSection.tsx` (Titelblock und Unternavigation) behalten. Weitere Routen in `AdminPage.tsx` eintragen und ihre Titel in `navigation.ts` unter `pages`, sonst heißen sie „Seite nicht gefunden“. `api/admin.ts` hat schon `AdminRoom` (nur die Felder für die Tag-Zählung) und `fetchAdminRooms` mit dem Abfrageschlüssel `['admin', 'rooms']`: erweitern statt doppelt anlegen. Wer die Tags eines Raums ändert, invalidiert `['admin', 'rooms']`; daran hängt die Zahl der Räume auf der Seite „Tags“.
- Erledigt (Julian, 14.10., Sichtprüfung): Nach einem Fehler beim Speichern landete das Feld am Handy am oberen Rand des Sheets, die Beschriftung darüber war abgeschnitten. `focusFirstError` scrollt das Feld jetzt in die Mitte. Im Browser bei 375 und 1280 px geprüft: Raumformular, Wechsel der Zugangsart (Boxcode-Felder verschwinden), Fehler am Feld mit Fokus.

### INT-18 · Frontend: Tag-Verwaltung im Admin-Bereich
Status: 🟡 In Arbeit · Zuständig: Julian · Branch: aj8725/int-18-frontend-tag-verwaltung-im-admin-bereich (baut auf INT-57 auf, PR #24) · Frontend · Must · Sprint 2
- Erledigt (14.10., Rahmen): Die Verwaltung hat Unterseiten. `pages/AdminPage.tsx` enthält die Routen: `/verwaltung` = „Gebäude & Räume“ (Platzhalter für INT-17, `admin/FacilitiesPage.tsx`), `/verwaltung/tags`, jede andere Adresse darunter „Seite nicht gefunden“. Jede Unterseite beginnt mit `PageTitle`, darunter die Unternavigation (`admin/AdminSection.tsx` mit dem neuen Baustein `components/SubNav.tsx`: Links mit `aria-current`, Balken wie im Header). `App.tsx` unverändert. `navigation.ts`: `/verwaltung/tags` heißt „Tags“ (Header am Handy, Dokumenttitel); unbekannte Unterpfade unter einem Bereich mit `route` `/*` heißen jetzt „Seite nicht gefunden“ statt „Verwaltung“ (Tests in `App.test.tsx` angepasst).
- Erledigt (Tags): `admin/TagsPage.tsx`: Liste aus `GET /tags` als Zeilen mit Haarlinien, deutsch sortiert; je Zeile Name, „In n Räumen“ und bei eigenen Tags „Umbenennen“ und „Löschen“ (für Screenreader mit Namen, z. B. „Flipchart löschen“). Vordefinierte Tags haben keine Aktionen; an ihrer Stelle stehen Schloss und „Vordefiniert, nicht änderbar“, über der Liste ein Hinweis zum Kernset.
- Erledigt (Anlegen, Umbenennen): Feld und „Anlegen“ über der Liste (`admin/TagCreateForm.tsx`), Umbenennen in der Zeile (`admin/TagRow.tsx`; Escape im Feld und auf beiden Schaltflächen bricht ab, während des Speicherns nicht mehr; ein unveränderter Name schließt ohne Anfrage). Fehler am Feld: leer und über 50 Zeichen schon vor dem Senden (Grenzen wie `TagRequest`), ein vergebener Name aus der 409 des Servers, 400 mit `errors.name`; keine Verbindung und 5xx als Hinweis unter dem Formular. Erfolg per `toast()`. Mutationen mit TanStack Query; danach wird `['tags']` invalidiert (denselben Schlüssel nutzt der Raumfilter), beim Umbenennen und Löschen auch `['rooms']` und `['admin', 'rooms']`.
- Erledigt (Löschen): Rückfrage im `Dialog` (`admin/DeleteTagDialog.tsx`), Fokus auf „Behalten“. Die Beschreibung nennt die betroffenen Räume („3 Räume haben diesen Tag und verlieren ihn, davon 1 deaktiviert.“), darunter bis zu 5 Raumnamen, der Rest als „und n weitere“. Läuft das Löschen, schließen weder „Behalten“ (dann deaktiviert) noch Escape den Dialog, weil der Tag trotzdem gelöscht würde. Danach liegt der Fokus wieder auf „Löschen“ (abgebrochen) bzw. auf der Überschrift der Liste (gelöscht, auch bei 404), die dabei den Fokusrahmen zeigt.
- Erledigt (Raumzahl): Quelle ist `GET /api/v1/admin/rooms` (alle Räume inkl. deaktivierter, mit Tags), beim Öffnen der Seite geladen und je Tag gezählt (`countTagUsage` in `admin/tags.ts`); beim Öffnen des Löschdialogs neu geladen, wenn älter als die `staleTime` (10 s), damit die Zahl auch nach Änderungen anderer stimmt. Die Zahl stimmt mit dem Löschen überein, weil die Datenbank den Tag über `room_tag` ON DELETE CASCADE aus allen Räumen entfernt, auch aus deaktivierten. Die Raumsuche `GET /rooms?tags=` wäre falsch (nur aktive Räume, höchstens 100 je Seite). Ohne Raumliste steht in den Zeilen keine Zahl und im Dialog „konnte nicht geladen werden“, nie eine geratene Zahl.
- Erledigt (Technik): API-Funktionen in `api/admin.ts` (`fetchAdminRooms`, `createTag`, `renameTag`, `deleteTag`, `fieldError`); Testbackend `test/fakeAdminApi.ts` (eigener Speicher je Test, Regeln wie `TagService`), eingehängt über `installFakeApi({ other })`; `test/fakeApi.ts` unverändert. `docs/design/README.md`: Zeile `SubNav` nach `Dialog`.
- Erledigt (Baustein geändert, minimal): `ui/Dialog.tsx` bekommt die Prop `onCloseAutoFocus` (an Radix durchgereicht). Nötig, weil der Dialog ohne Radix-Auslöser geöffnet wird und Radix den Fokus beim Schließen sonst auf `body` fallen lässt; der Test „Behalten“ schlägt ohne sie fehl. Satz dazu in der Zeile `Dialog` in `docs/design/README.md`.
- Erledigt (14.10., Nacharbeit aus der Prüfung): (1) Eine späte Antwort aufs Umbenennen schloss ein inzwischen geöffnetes anderes Bearbeiten und zog den Fokus dorthin, auch aus dem Löschdialog; `endEdit` in `TagsPage.tsx` prüft jetzt, ob noch derselbe Tag bearbeitet wird. (2) „Behalten“ und Escape schlossen den Dialog während des Löschens, der Tag war danach trotzdem weg und der Fokus auf einer verschwundenen Schaltfläche. (3) Die Überschrift „Alle Tags“ hatte `outline-none`; nach dem Löschen per Tastatur war kein Fokus zu sehen (Regel in `docs/design/README.md`: ohne Rahmen nur Behälter). (4) Raumzahl beim Öffnen des Dialogs neu laden (siehe oben). (5) Escape auch auf „Speichern“/„Abbrechen“; „Abbrechen“ während des Speicherns deaktiviert. (6) 404 beim Umbenennen/Löschen nimmt den Tag sofort aus der Liste (`dropTagFromCache` in `admin/tags.ts`). (7) Ein während des Anlegens neu getippter Name bleibt stehen. (8) Am Handy steht „Räume neu zählen“ unter dem Hinweis. (9) `AdminRoom` ohne die ungenutzten Felder `buildingName`/`floorName`; `deleteImpact` mit dem Typ `UsageStatus`.
- Getestet (14.10., Nachprüfung): `npm run lint`, `npx tsc -b`, `npm test` (344 Tests in 21 Dateien; `admin/TagsPage.test.tsx` jetzt 34, 12 neu: Leerzustand, 400 vom Server am Feld, Escape auf „Speichern“, kein Abbrechen beim Speichern, späte Antwort, 404 beim Umbenennen und Löschen, 409 im Dialog, „und 2 weitere“, Neuzählen beim Öffnen, Dialog bleibt beim Löschen offen, Name beim Anlegen bleibt), `npm run build`, `npm run check:contrast` grün, `prettier --check` der geänderten Dateien grün. Die fünf Tests zu (1), (2), (4) und (5) schlagen mit dem Stand vor der Nacharbeit fehl. Die Nacharbeit ist nicht im Browser geprüft, nur in jsdom.
- Getestet (14.10.): `npm run lint`, `npx tsc -b`, `npm test` (332 Tests in 21 Dateien, 53 neu: `admin/tags.test.ts` 19, `admin/TagsPage.test.tsx` 22, `pages/AdminPage.test.tsx` 4, `App.test.tsx` 8), `npm run build`, `npm run check:contrast` grün; `prettier --check` für alle geänderten Dateien grün. Im Browser (Chromium headless über Playwright) gegen einen lokalen API-Ersatz bei 1280, 768, 375 und 320 px: Liste, Umbenennen, Fehler am Feld, Löschdialog, Startseite der Verwaltung, nirgends seitliches Scrollen; Ablauf Anlegen → Umbenennen → Löschen mit Toasts und den tatsächlichen Anfragen; Fokus nach Anlegen (Feld), Umbenennen (Schaltfläche), Löschen (Überschrift) und Abbrechen (Löschen-Schaltfläche); Fokusrahmen in der Unternavigation.
- Nicht getestet: echtes Backend (Docker), echte Handys, Safari/iOS, Firefox, Screenreader, reduzierte Bewegung über die Systemeinstellung, Windows-Kontrastmodus.
- Achtung: Nur lesbar sind vordefinierte Tags bisher nur im Frontend; `PUT /admin/tags/{id}` benennt sie im Backend weiter um (Notiz bei INT-16).
- Achtung: Beim Prüfen im Browser gefunden und behoben: `setQueryData` rendert die Seite, bevor das Bearbeiten endet; der Fokus nach dem Umbenennen wartet deshalb, bis die Schaltfläche wieder im Dokument steht (`pendingFocus` in `TagsPage.tsx`). In jsdom tritt das nicht auf, ein Test dafür fehlt.
- Achtung (offen, klein): Sehr lange Namen ohne Leerzeichen (bis 50 Zeichen) laufen im Titel des Löschdialogs über, der Dialog scrollt dann seitlich in sich (`ui/Dialog.tsx` bricht den Titel nicht um; nicht geändert, weil Baustein). Beim Umbenennen bricht die Beschriftung „Neuer Name für …“ dann um, und „Speichern“/„Abbrechen“ sitzen ab 768 px eine Zeile zu hoch. Die leeren Zustände der Liste bringen über `EmptyState` eine eigene `<h2>` unter der `<h2>` „Alle Tags“ mit.
- Achtung (für `test/fakeApi.ts`): Dessen Standardantwort für Pfade auf `/rooms` greift auch für `/admin/rooms` und liefert dort ein Seitenobjekt. `fetchAdminRooms` weist alles ab, was keine Liste ist (Hinweis statt Absturz). Tests mit Admin-Räumen nutzen `createFakeAdminApi()`.
- Offen: Tags einem Raum zuweisen gehört zum Raumformular (INT-17, `RoomRequest.tagIds`). Nicht gepusht, kein PR; Status bleibt 🟡 bis zum PR.
- Achtung (Julian, 14.10.): Mit INT-17 ist `AdminRoom` in `api/admin.ts` die volle Admin-Antwort (alle Felder von `RoomResponse`); Tests bauen Räume mit `adminRoom({...})` aus `test/fakeAdminApi.ts` (ein Test in `admin/TagsPage.test.tsx` umgestellt). Das Zuweisen von Tags ist im Raumformular erledigt.
- KI: Claude Code (Opus 5.5) – Umsetzung, Tests, Prüfung im Browser, Doku; zweiter Durchgang als Prüfung mit Nacharbeit.

## 04 Raumsuche & Timeline

### INT-19 · Backend: Raumsuche mit Filtern und berechnetem Status
Status: 🔵 Review · Zuständig: Oleksandr · Branch: oleksandrdemianov/int-19-backend-raumsuche-mit-filtern-und-berechnetem-status (PR #19; baut auf INT-15/INT-16 auf, erst nach PR #16 und #17 mergen) · Backend · Must · Sprint 2
- Achtung (Patrick, 10.10.): `GET /api/v1/rooms` gibt es seit INT-15 ohne Filter (`FacilityController`, `RoomRepository.findVisible`, `TODO(INT-19)`); dort erweitern. Student-Filter auf `student_bookable` ist schon umgesetzt.
- Erledigt (12.10.): Branch von INT-16 (enthält INT-15) in den eigenen Branch gemergt, mit Patrick im Chat abgestimmt; Konflikte mit INT-20 in `RoomRepository` und `OpeningHoursRepository` gelöst (beide Methodensätze behalten).
- Erledigt (12.10.): `GET /api/v1/rooms?building=&from=&to=&minSeats=&tags=&accessible=&sort=&page=&size=` (`FacilityController`). Alle Filter optional und kombinierbar: `building` = Gebäude-ID, `tags` = Tag-IDs mit Komma (Raum muss alle haben), `accessible=true` = nur barrierefreie, `from`/`to` = UTC-Zeitpunkte, nur gemeinsam.
- Erledigt: **Antwortformat geändert** von Liste auf Seite: `RoomPageResponse` (`content`, `page`, `size`, `totalElements`, `totalPages`). `RoomResponse` hat zusätzlich `status` (`FREE`/`RESERVED`/`OCCUPIED`) und `nextBooking` (`start`, `end`, fehlt wenn keine ansteht); beide auch bei `GET /api/v1/rooms/{id}`, nicht in Admin-Antworten.
- Erledigt: Suche als native SQL in `RoomSearchRepository` (`NamedParameterJdbcTemplate`); Status berechnet laut CLAUDE.md „Raumstatus“ (belegt = CHECKED_IN und läuft; reserviert = RESERVED, begonnen, Frist läuft; RESERVED mit abgelaufener Frist zählt als frei). Zeitfilter: Raum bleibt, wenn im Intervall keine aktive Buchung liegt (angrenzende Buchungen stören nicht).
- Erledigt: Sortierung `sort=walkMinutes|name|seats`, optional `,asc`/`,desc` (Default `walkMinutes`), Spalten nur aus fester Liste; Pagination `page` ab 0, `size` 1–100 (Default 20). Ungültige Parameter → 400 mit `errors` (`RoomSearchCriteria`, `InvalidFieldException`).
- Erledigt: Drei Abfragen unabhängig von der Trefferzahl (Suche, Räume per `@EntityGraph`, Öffnungszeiten). `RoomRepository.findVisible` und `RoomService.listVisible` ersetzt.
- Getestet (12.10.): `RoomSearchIntegrationTest` (13 Tests, Testcontainers: Status in allen Fällen, nächste Buchung, jeder Filter einzeln und kombiniert, Zeitfilter inkl. abgelaufener Frist, Students, deaktivierte Räume/Gebäude, Sortierung, Pagination, 400er). `./mvnw verify` grün (68 Tests). Im laufenden Docker-Stack und per Swagger **nicht getestet**.
- Achtung: In `FacilityIntegrationTest` (INT-15, Patrick) wurden sechs Stellen an das Seitenformat angepasst (`getBody().get("content")`). Der N+1-Test dort zählt nur Hibernate-Statements; die native Suchabfrage läuft über JDBC und zählt nicht mit.
- Achtung: Annahmen zur API, im Review bestätigen: (1) Seitenobjekt statt Liste; (2) `tags` als IDs, nicht Namen; (3) `accessible=false` filtert nicht (wie weggelassen); (4) Default-Sortierung Gehzeit; (5) Zeitfilter prüft nur Buchungen, keine Öffnungszeiten (das macht INT-24); (6) `facility` nutzt das Enum `roomstate.RoomState`.
- Achtung: Frontend (INT-21) muss `content` aus der Antwort lesen.
- Achtung (Josef, 14.10.): Die Raumliste (INT-21) lädt eine Seite mit `size=100` (= `RoomSearchCriteria.MAX_SIZE`) ohne Seitennavigation; bei mehr Treffern stimmen die Zähler je Gebäude nicht. Laut Maksym (PR INT-21) reicht das vorerst, später klären (z. B. `MAX_SIZE` auf 1000 anheben).
- KI: Claude Code – Merge, Implementierung und Tests.

### INT-20 · Backend: Timeline-Endpoint pro Raum und pro Gebäude
Status: ✅ Fertig · Zuständig: Oleksandr · Branch: gemergt (PR #15) · Backend · Must · Sprint 3
- Erledigt (10.10.): `GET /api/v1/rooms/{id}/timeline?date=JJJJ-MM-TT&days=1|7` → `RoomTimelineResponse` (`roomId`, `roomName`, `from`, `to`, `openingHours[]` mit `date`/`open`/`close`, `bookings[]` mit `id`/`start`/`end`/`status`/`mine`); `GET /api/v1/buildings/{id}/timeline?date=` → `BuildingTimelineResponse` mit allen aktiven Räumen (sortiert nach Stockwerk, Name). Klassen in `booking`: `TimelineController`, `TimelineService`, `TimelineBookingRow`; neue Abfragen in `BookingRepository`, `RoomRepository`, `OpeningHoursRepository`.
- Erledigt: Alle Zeitpunkte als UTC-Instant. `date` ist ein Kalendertag in Europe/Vienna (Öffnungszeiten sind Ortszeit), `from`/`to` = Mitternacht bis Mitternacht dieser Zone.
- Erledigt: Fremde Buchungen ohne Personendaten und ohne `id` (`mine=false`), eigene mit `id` und `mine=true`. Sichtbar sind RESERVED (solange die Check-in-Frist nicht abgelaufen ist), CHECKED_IN und COMPLETED; CANCELLED/RELEASED nicht.
- Erledigt: Kein N+1 – pro Gebäude immer 4 Abfragen (Gebäude, Räume, Öffnungszeiten, Buchungen), pro Raum 3; Buchungen als JPQL-Projektion ohne Laden von Nutzern.
- Erledigt: Students sehen nur `student_bookable`-Räume (Raum sonst 404, in der Gebäudeübersicht ausgeblendet); deaktivierte Räume/Gebäude 404; `days` außer 1/7 oder fehlendes/ungültiges `date` → 400.
- Getestet (10.10.): `TimelineIntegrationTest` (9 Tests, Testcontainers), darunter 50 Räume + 500 Buchungen: 4 SQL-Statements, schnellste von 5 Antworten < 200 ms. `./mvnw verify` grün (32 Tests).
- Erledigt (10.10.): PR #15 angelegt.
- Erledigt (11.10.): PR #15 von wj5336 genehmigt und auf main gemergt. Laut Review-Kommentar von wj5336 wurden die Annahmen im laufenden Docker-Stack und über Swagger getestet (von Oleksandr selbst dort nicht getestet).
- Achtung (11.10.): PR #16 und #17 (INT-15, INT-16) haben seit dem Merge Konflikte in `RoomRepository.java` und `OpeningHoursRepository.java`; die Methoden überschneiden sich nicht, beide Sätze behalten.
- Achtung: Annahmen zur API, im Review bestätigen: (1) `status` wird auch bei fremden Buchungen geliefert (kein Personenbezug, nötig für Gelb/Rot in INT-23) – das Kriterium sagt „nur belegt“; (2) vergangene COMPLETED-Buchungen erscheinen in der Timeline; (3) Zeitzone `Europe/Vienna` als Konstante in `TimelineService` (wie im `DemoDataSeeder`), kein Konfigurationsparameter.
- Achtung: Das Kriterium nennt „50 Räume und 500 Buchungen (Seed)“; der Demo-Seed (INT-11) hat 15 Räume/13 Buchungen und wurde nicht verändert, die Datenmenge legt der Test selbst an.
- KI: Claude Code – Implementierung und Tests.

### INT-21 · Frontend: Raumliste mit Filterleiste und Statusbadges
Status: 🔵 Review · Zuständig: Josef · Branch: wj5336/int-21-frontend-raumliste-mit-filterleiste-und-statusbadges (PR offen, von Maksym getestet und freigegeben) · Frontend · Must · Sprint 2
- Erledigt (13.10.): `pages/RoomsPage.tsx` als Startseite: lädt `GET /api/v1/rooms` (liest `content`/`totalElements` aus dem Seitenobjekt), Gebäude und Tags für die Filter über `/buildings` und `/tags`. API-Funktionen und Typen in `api/rooms.ts`.
- Erledigt: Filter Gebäude, Datum mit Von/Bis, Sitzplätze mindestens, Ausstattung (Tags, Mehrfachauswahl), nur barrierefreie Räume (`rooms/RoomFilterForm.tsx`). Jede Änderung gilt sofort, kein „Anwenden“.
- Erledigt: Filter stehen in der URL und sind als Link teilbar: `?gebaeude=1&datum=2026-10-14&von=09:00&bis=10:00&plaetze=8&tags=1,3&barrierefrei=1` (`rooms/roomFilters.ts`: lesen, schreiben, in API-Parameter umrechnen). Ungültige Werte im Link zählen als nicht gesetzt. Datum/Uhrzeit sind Ortszeit des Geräts und gehen als UTC an die API; ohne Datum gilt heute; „Bis“ wird beim Setzen von „Von“ mit +1 h vorbelegt.
- Erledigt: Raumkarten (`rooms/RoomCard.tsx`) mit Name, Gebäude/Stockwerk, Sitzplätzen, Gehzeit, „Barrierefrei“, Tags und `StatusBadge` (Farbe + Icon + Text); darunter eine Zeitzeile („Frei bis 14:00“, „Nächste Buchung ab …“, `rooms/roomTime.ts`). Zeile über der Liste nennt die Trefferzahl („4 Räume frei am Mi., 14.10. von 09:00 bis 10:00“) als Live-Region (`role="status"`).
- Erledigt (13.10., Wunsch Josef): Liste als aufklappbare Bereiche Gebäude → Stockwerke → Räume (`rooms/RoomGroups.tsx`). Gebäude alphabetisch mit „n Räume, m frei“, Stockwerke von unten nach oben (`floorLevel`), darin die Raumkarten in der Reihenfolge der API (Gehzeit). Überschriften h2/h3 mit Schaltfläche (`aria-expanded`, `aria-controls`), Raumname jetzt h4. Zu Beginn ist alles zugeklappt (nur die Gebäude sichtbar, Stockwerke in einem geöffneten Gebäude ebenfalls zu); die Schaltflächen „Alle aufklappen“ und „Alle zuklappen“ über der Liste schalten alle Bereiche auf einmal. Geöffnetes bleibt beim Polling offen, wird aber nicht gespeichert (nach Reload wieder zu).
- Erledigt (14.10., Wunsch Josef): Sobald die Liste gefiltert ist (`isFiltering` in `roomFilters.ts`: Gebäude, gültiges Zeitfenster, Sitzplätze, Tags oder barrierefrei), ist alles aufgeklappt, auch beim Öffnen eines Links mit Filter. Jeder Filterwechsel setzt den Auf-/Zu-Zustand zurück (`key={apiQuery}` an `RoomGroups`); ohne Filter, z. B. nach „Filter zurücksetzen“, ist wieder alles zu. Ein Datum ohne Von/Bis oder ein unvollständiges Zeitfenster zählt nicht als Filter. Getestet: `npm test` 51 grün (4 neu), `tsc -b`, Lint, Build; im Browser **nicht getestet** (Stack war gestoppt).
- Erledigt: Ladezustand (Skeleton-Karten, Text für Screenreader), leerer Zustand mit „Filter zurücksetzen“, Fehlerzustand mit „Erneut laden“; schlägt nur eine Aktualisierung fehl, bleibt die Liste stehen und ein Hinweis erscheint.
- Erledigt: Handy (< 768 px): Schaltfläche „Filter“ mit Zahl der aktiven Filter öffnet die Filter im `Sheet` (Escape und „n Räume anzeigen“ schließen), Karten einspaltig. Desktop: Filter als Seitenspalte, Karten je Stockwerk ab 1024 px zweispaltig.
- Erledigt: Tastatur: alle Filter sind native Felder; die Karte ist über den Link im Raumnamen erreichbar, der Fokusring liegt um die ganze Karte.
- Erledigt: Polling alle 15 s (`refetchInterval`) und Refetch bei Fenster-Fokus (`refetchOnWindowFocus: 'always'`); beim Filterwechsel bleibt die alte Liste stehen, bis die neue da ist (`keepPreviousData`).
- Erledigt: Neue Basiskomponenten `ui/SelectField.tsx` (natives `<select>`) und `ui/Checkbox.tsx` (Varianten `row` und `chip`), in `docs/design/README.md` eingetragen. README um den Abschnitt „Raumliste und Filter-Links“ ergänzt. `test/fakeApi.ts` kennt jetzt `/buildings`, `/tags`, `/rooms`.
- Getestet (13.10.): `tsc -b`, `npm run lint`, `npm test` (47 Tests, davon 27 neu: `roomFilters` 8, `roomTime` 3, `RoomsPage` 16), `npm run build`, `npm run check:contrast` grün. Im eingebetteten Browser gegen das echte Backend (Docker, Demo-Daten, Nutzerin Lena): Liste mit 15 Räumen, Filter-Link mit allen Parametern (Anfrage an die API geprüft), leerer Zustand, Handy 375 px mit Sheet, hell und dunkel, Gebäude und Stockwerk auf- und zuklappen, „Alle aufklappen“/„Alle zuklappen“ (Desktop, hell), Tab-Reihenfolge bis zur ersten Karte (Fokusring per berechnetem Stil geprüft), Polling (zweite Anfrage nach 15–16 s).
- Nicht getestet: echtes Handy, Safari/iOS, Screenreader, reduzierte Bewegung; Status „Reserviert“/„Belegt“ nur mit Testdaten in Vitest (im Demo-Seed sind gerade alle Räume frei); Hinweis bei mehr als 100 Räumen; Refetch bei Fenster-Fokus nur in Vitest, nicht im Browser; Rolle Student im Browser.
- Getestet (14.10., Maksym, im PR): lokal mit `docker compose` als Mitarbeiterin und Studentin, alle 12 Punkte der PR-Checkliste passen: Liste, Auf-/Zuklappen, Filter einzeln und kombiniert inkl. Link im neuen Tab, Zeitfenster-Fehler, leerer Zustand, Handy mit Sheet, Tastatur, hell/dunkel, Polling, Studentin sieht nur 8 Räume; „Reserviert“ und „Belegt“ mit laufenden Testbuchungen geprüft. Dazu lint, tsc, 47 Tests, build, `check:contrast` grün. Geprüft wurde der Stand von Commit c0662f1, ohne den Folge-Commit zum Aufklappen.
- Offen: Folge-Commit (Aufklappen bei aktivem Filter, 14.10.) committen und pushen; nach dem Merge Status auf ✅.
- Geklärt im PR (Maksym, 14.10.): (1) Filter am Handy im `Sheet` passt (so in `docs/design/README.md`); (2) bei aktivem Filter alle Gebäude mit Treffern automatisch aufklappen → umgesetzt als Folge-Commit (siehe oben), blockiert den Merge nicht; (3) Aufklapp-Zustand nach Reload nicht speichern reicht; (4) Limit 100 Räume (`size=100`, keine Seitennavigation) reicht für jetzt, später klären (Notiz bei INT-19); (5) „Belegt bis …“ später mit INT-30 (Notiz dort); (6) Pfad `/raeume/:roomId` passt für INT-22.
- Ohne Rückmeldung im PR, bleiben wie umgesetzt: deutsche URL-Parameter (`gebaeude`, `datum`, `von`, `bis`, `plaetze`, `tags`, `barrierefrei`); keine Sortierauswahl (Standardsortierung Gehzeit); Zeile „Gebäude, Stockwerk“ in jeder Karte trotz Gliederung; Zeitfilter wird nur vollständig gesendet, bei „Bis“ ≤ „Von“ Fehler am Feld.
- Achtung: Die Karten verlinken auf `/raeume/{id}`. Dort liegt bis INT-22 nur ein Platzhalter (`pages/RoomDetailPage.tsx`), damit der Klick in der Demo nicht auf „Seite nicht gefunden“ führt. INT-22 ersetzt die Seite; der Pfad ist bestätigt (Maksym, 14.10.).
- Achtung: Die API liefert nur die nächste Buchung **nach** jetzt, nicht das Ende der laufenden. Bei reservierten/belegten Räumen steht deshalb nicht „Belegt bis …“, sondern nur die nächste Buchung. Für „bis wann“ bräuchte `RoomResponse` ein Feld für die laufende Buchung; Entscheidung (Maksym, 14.10.): später mit INT-30.
- Achtung: Der Badge zeigt immer den Status **jetzt**, auch wenn nach einem Zeitfenster gefiltert wird; die Zeile über der Liste sagt, für welche Zeit die Räume frei sind.
- Achtung: `SelectField` und `Checkbox` stehen noch nicht im Schaufenster `/ui`.
- Achtung: `git pull` zu Sitzungsbeginn scheiterte (Gitea fragt in der KI-Shell nach Zugangsdaten); gearbeitet wurde auf dem lokalen Stand von `main` (ccc0a09). Vor dem PR selbst `git pull` ausführen.
- KI: Claude Code (Opus 5.5) mit dem lokalen Skill `frontend-design`: Umsetzung, Tests, Browserprüfung, Doku.
- Achtung (Julian, 14.10.): INT-23 ergänzt `pages/RoomsPage.tsx` um den Umschalter „Ansicht: Räume | Belegung“ (`?ansicht=belegung`, `setFilters` behält ihn bei). In der Listenansicht ist alles wie bisher, `RoomsPage.test.tsx` ist unverändert grün; die Tests zum Zeitplan stehen in `pages/RoomsPageSchedule.test.tsx`.
- Achtung (Julian, 14.10.): INT-22 gibt in `rooms/RoomCard.tsx` den Suchteil der Liste als Router-State mit (`state={{ roomsSearch }}`), damit „Zurück zur Raumliste“ die Filter wiederherstellt; dazu `RoomsListState` und `roomsListPath` am Ende von `rooms/roomFilters.ts`. `test/fakeApi.ts` liefert jetzt alle Raumfelder und `Building.openingHours`; `RoomsPage.test.tsx` ist unverändert grün.
- Achtung (Julian, 14.10.): Mit der Nacharbeit zu INT-22 gibt das Filter-Sheet am Handy beim Schließen den Fokus an „Filter“ zurück (Änderung in `components/ui/Sheet.tsx`); vorher landete er auf der Seite. `RoomsPage.test.tsx` unverändert grün.

### INT-22 · Frontend: Raumdetailseite mit Status, Ausstattung, Gehzeit, Zugangsart
Status: 🟡 In Arbeit · Zuständig: Julian · Branch: aj8725/int-22-frontend-raumdetailseite-mit-status-ausstattung-gehzeit (baut auf INT-23 auf) · Frontend · Must · Sprint 3
- Achtung (Josef, 13.10.): Route `/raeume/:roomId` und Platzhalter `pages/RoomDetailPage.tsx` gibt es seit INT-21 (Ziel der Raumkarten); hier mit Inhalt füllen. Typen und `fetch`-Funktionen für Räume liegen in `api/rooms.ts`.
- Achtung (Julian, 14.10.): Mit INT-23 zeigt `pages/RoomDetailPage.tsx` schon die Belegung: `timeline/RoomSchedule` (Woche Montag bis Sonntag oder ein Tag, Blättern, Buchungsdialog) unter einem Hinweis „Status, Ausstattung und Zugang des Raums stehen bald hier“. Die Seite darf frei umgebaut werden; `RoomSchedule` einfach einsetzen (`<RoomSchedule roomId={id} />`, lädt per `lazy`). Neu in `api/rooms.ts`: `fetchRoom(id)` für `GET /rooms/{id}` (Typ `Room` ist noch die Teilmenge aus der Suche), `test/fakeApi.ts` beantwortet `GET /rooms/{id}` (404 für Unbekannte). Der Entwurf zeichnet auf der Raumseite einen senkrechten Tagesplan (Stundenzeilen 44 px) neben dem Buchungsformular; das ist nicht gebaut, die Timeline ist waagrecht. Nachtrag (Julian, 14.10.): Die Seite lädt den Raum jetzt mit `fetchRoom` (Query-Key `['room', id]`) und nennt ihn in der Kontextzeile von `PageTitle`; bei 404 steht nur „Diesen Raum gibt es nicht“. Die Überschrift bleibt „Raumdetails“ (Titel aus `navigation.ts`); Raumcode als großer Titel wie im Entwurf gehört zu INT-22. Tests in `pages/RoomDetailPage.test.tsx`.
- Erledigt (14.10.): `pages/RoomDetailPage.tsx` ersetzt den Platzhalter, nach den Zeichenflächen „Raum“, „Tablet-Raum“ und „Phone-Raum“: „Zurück zur Raumliste“, Kontextzeile (Gebäude, Stockwerk, Adresse aus `GET /buildings`), Raumcode als großes Schild mit dem Namen daneben (`<h1>`, auch am Handy sichtbar, 56/48/56 px), daneben bzw. darunter der Status groß (`rooms/RoomStatusNow`: `StatusBadge` `lg` mit „bis 13:00“; nicht frei: „Frei ab 12:00“, „Frei ab morgen um 07:00“ (gesucht in den sieben Tagen ab heute), sonst „Die nächsten sieben Tage ausgebucht“, bei eigener Buchung „Deine Buchung, …“; Live-Region). Angaben als Zeilen mit Haarlinien (`rooms/RoomInfo`: Plätze, Anzeige, Ausstattung = Tags, Gehzeit „4 Min ab Haupteingang“, Zugang, Barrierefrei; am Handy 2, am Tablet 3 Spalten, ab 1024 px eine Zeile, ab dem Tablet mit senkrechten Haarlinien zwischen den Spalten wie gezeichnet), Abschnitte „Zugang“ (Art plus zwei kurze Sätze: wie man hineinkommt und wie man eincheckt; bei der Schlüsselbox `keyPickupInfo` als „Hinweis“), „Öffnungszeiten“ (Woche, gleiche Tage zusammengefasst, „heute“ markiert, „geschlossen“) und „Weitere Angaben“ (Fenster, Türen, Lüftung, Beschattung, Buchbar für). Darunter die Woche (`RoomSchedule` aus INT-23).
- Erledigt: Bereich „Buchen“ (`rooms/RoomBookPanel`): „Jetzt buchen“ öffnet den `BookingSheet` aus INT-23 ab der nächsten Viertelstunde für eine Stunde, höchstens bis zur nächsten Buchung, mindestens 30 Minuten; sonst bleibt die Schaltfläche fokussierbar (`aria-disabled`) und sagt per `aria-describedby`, warum („Gerade belegt bis 12:00.“, „Gerade geschlossen, der Raum öffnet morgen um 07:00.“, „Nur bis 13:00 frei, das reicht nicht für 30 Minuten.“, „Der Raum schließt um 22:00, das reicht nicht mehr für 30 Minuten.“). Nach dem Schließen des Dialogs steht der Fokus wieder auf „Jetzt buchen“. „Zeit wählen“ scrollt zum Wochenplan (bei reduzierter Bewegung ohne Animation) und setzt den Fokus auf seine Überschrift (`RoomSchedule` bekommt dafür `headingRef`, die `<h2>` hat `tabIndex={-1}`). Am Handy und Tablet steht „Buchen“ vor den übrigen Angaben, ab 1024 px rechts daneben.
- Erledigt: Rechnen ohne React neben der Timeline: `timeline/roomNow.ts` (laufende Buchung, frei bis, Schluss heute, nächste freie Zeit heute oder an den Folgetagen, nächste Öffnung, Vorschlag für die Spontanbuchung, `isClosedNow`; nutzt `buildRow`/`selectionForGap` aus `slots.ts`), `rooms/openingHours.ts` (Wochentag-Zeiten wie im Backend: ein Raum-Eintrag ersetzt das Gebäude je Wochentag; Zusammenfassen, Wochentage de-AT, Texte „morgen um 07:00“/„am Montag um 07:00“), `rooms/roomFacts.ts` (Wörter für Zugangsart, Anzeige, Himmelsrichtung). Zeiten, „Jetzt buchen“, nächste freie Zeit und nächste Öffnung kommen aus `GET /rooms/{id}/timeline?date=<heute>&days=7` (eigener Query-Key, lädt neben dem Raum, alle 15 s wie die Raumliste), der Status selbst aus `GET /rooms/{id}`; die Tabelle der Öffnungszeiten aus Raum und `GET /buildings`.
- Erledigt: „Zurück zur Raumliste“ behält die Filter: `RoomCard` gibt den Suchteil der Liste als Router-State mit (`RoomsListState`, `roomsListPath` in `rooms/roomFilters.ts`); ohne State (geteilter Link) führt er zu `/`. Zurück im Browser behält die Filter, weil sie in der URL stehen (Test).
- Erledigt: Laden (Platzhalter in Form von Titel und Angaben), 404 („Diesen Raum gibt es nicht“, „Zur Raumliste“ mit Filtern), Fehler mit „Erneut laden“, gescheiterte Aktualisierung als Hinweis über den Angaben; Öffnungszeiten und Belegung von heute haben eigene Lade- und Fehlerzustände.
- Erledigt: Titel: `<h1>` und Dokumenttitel nennen den Raum („I-1.04 Meeting – MCI Raumbuchung“, `withAppName` in `navigation.ts`); der Header am Handy sagt „Raum“ wie auf der Zeichenfläche (`shortTitle` in `pages`); „Räume“ bleibt markiert. `PageTitle` hat dafür drei neue, optionale Eigenschaften: `back`, `heading` (sichtbare Form, vorgelesen wird `title`) und `showOnPhone` (in `docs/design/README.md` beschrieben). Die Raumseite lädt per `lazy` nach (Hauptbundle 479,65 kB statt 503 kB).
- Erledigt: `api/rooms.ts` hat `RoomDetails` mit allen Feldern von `RoomResponse` (ohne `keyboxPin`), `Building.openingHours`, Typen für Zugangsart, Anzeige, Himmelsrichtung, Wochentag. `test/fakeApi.ts` liefert alle Raumfelder, Öffnungszeiten der Gebäude (wie im Seed) und eine eigene Freitagszeit für IV-0.01; die Timelines rechnen ihre Öffnungszeiten jetzt aus denselben Daten. README um einen Absatz zur Raumseite ergänzt.
- Erledigt (Nacharbeit nach der Prüfung, 14.10.): „Jetzt buchen“ war zu jeder vollen Viertelstunde eine Minute lang aus und nannte einen falschen Grund („Nur bis 22:00 frei, das reicht nicht für 30 Minuten.“): Die Uhr tickt knapp nach dem Minutenwechsel, `roomNow` rundete mit Minuten, das Raster mit Millisekunden; jetzt dieselbe Regel wie im Raster (erste Viertelstunde, die nicht vor jetzt beginnt). Nächste freie Zeit auch an den Folgetagen statt „Heute nicht mehr frei“ (Kriterium „nächste freie Zeit“); „öffnet …“ aus den Öffnungszeiten der Timeline-Antwort statt aus `GET /buildings` nach der Wanduhr (`nextOpening` in `openingHours.ts` entfällt). Fokus nach dem Buchungsdialog zurück auf „Jetzt buchen“ (fiel vorher auf die Seite; Ursache und Abhilfe in `components/ui/Sheet.tsx`, siehe Achtung). Schlüsselbox-Text sagt jetzt, dass man in der App einchecken muss (sonst wird der Raum frei); alle drei Zugangstexte in zwei kurzen Sätzen. „Frei bis …“ nur, wenn der Server „frei“ sagt (laden Raum und Belegung versetzt, stand sonst kurz das Ende einer fremden Buchung da). Kurz vor Schluss nennt „Jetzt buchen“ den Schluss als Grund. „Jetzt buchen“ im Kontrastmodus mit GrayText, wenn es nicht geht. Belegung lädt neben dem Raum statt danach; `RoomSchedule` direkt statt per `lazy` (die Seite selbst lädt schon nach; vorher zwei Ladeschritte hintereinander, und „Zeit wählen“ hatte vor dem zweiten kein Ziel). Senkrechte Haarlinien in den Angaben ab dem Tablet, „Buchbar für: Lehrende und Mitarbeitende“ statt „Nur Mitarbeitende“, doppelter Abstand vor „heute“ weg; `RoomBookPanel` ohne doppelte Eigenschaften (`status`, `week`).
- Getestet (Nacharbeit, 14.10.): `npm run lint`, `npx tsc -b`, `npm test` (391 Tests in 26 Dateien; neu: `timeline/roomNow.test.ts` 3 (Takt der Uhr zur Viertelstunde, Folgetage, nächste Öffnung), `pages/RoomDetailPage.test.tsx` 3 (frei ab morgen, Schluss als Grund, Fokus nach dem Dialog), `components/ui/Sheet.test.tsx` 1 (schlägt ohne die Änderung fehl); `rooms/openingHours.test.ts` prüft die Texte statt `nextOpening`), `npm run build` (Hauptbundle 479,82 kB), `npm run check:contrast` grün; geänderte Dateien Prettier-sauber. Im Browser (Chromium, Browser-Bereich der Desktop-App) gegen einen lokalen Ersatz für die API: bei 375, 768 und 1024 px kein seitliches Scrollen, Haarlinien nur ab 768 px, „Reserviert bis 22:00 / Frei ab morgen um 07:00“, „Jetzt buchen“ per Eingabetaste geöffnet und mit Escape geschlossen, Fokus danach sichtbar auf „Jetzt buchen“, „Zurück zur Raumliste“ behält `?plaetze=10`.
- Getestet (14.10.): `npm run lint`, `npx tsc -b`, `npm test` (384 Tests in 26 Dateien, davon 34 neu: `pages/RoomDetailPage.test.tsx` 20 statt 3, `timeline/roomNow.test.ts` 9, `rooms/openingHours.test.ts` 4, `components/PageTitle.test.tsx` 3, `rooms/roomFilters.test.ts` 1), `npm run build`, `npm run check:contrast` grün; geänderte Dateien Prettier-sauber. Im Browser (Chromium, Playwright) gegen einen lokalen Ersatz für die API bei 1280, 1024, 768, 375 und 320 px: kein seitliches Scrollen, Raum frei, belegt, reserviert mit eigener Buchung und Schlüsselbox, geschlossen (vor Öffnung), „Jetzt buchen“ füllt den Dialog vor, „Zeit wählen“ per Tastatur (Fokus mit Rahmen auf „Woche“) und mit reduzierter Bewegung, „Zurück zur Raumliste“ und Zurück im Browser behalten `?plaetze=6`, keine Bedienelemente unter 44 px außerhalb des Rasters, Boxcode nie sichtbar.
- Nicht getestet: echtes Backend (Docker), echte Handys, Safari/iOS, Firefox, Screenreader (Ansage der Live-Region und von „Jetzt buchen“ mit `aria-disabled`), Windows-Kontrastmodus (auch nicht das GrayText der Nacharbeit; der Browser-Bereich kann ihn nicht nachstellen), Geräte außerhalb von Europe/Vienna, das Format von `LocalTime` aus dem echten Backend (gelesen wird `HH:MM` und `HH:MM:SS`); die Nacharbeit nicht bei 320 px und nicht mit reduzierter Bewegung im Browser.
- Achtung: Buchen geht weiterhin nicht: „Jetzt buchen“ öffnet den Dialog aus INT-23, dessen „Buchen“ bis INT-24/INT-27 aus ist und das sagt. Die Spontanbuchung prüft noch keinen Mindestvorlauf (Gehzeit im Netz bzw. 60 Minuten außerhalb, INT-29) und keine Limits (INT-27).
- Achtung: Der Server rechnet den Status nur aus Buchungen; nach Schluss hieße er „frei“. Die Raumseite zeigt dann „Geschlossen, öffnet …“ (aus der Öffnungszeit von heute), die Raumliste (INT-21) zeigt weiter „Frei“. Gehört zu INT-30 bzw. einer Folge-Story für die Liste.
- Achtung: Statt des senkrechten Tagesplans neben dem Buchungsformular (Zeichenfläche „Raum“) steht wie in der Story vorgesehen die waagrechte Woche aus INT-23; Datum, Beginn und Dauer wählt man im `BookingSheet`, nicht im Bereich „Buchen“. Der Hinweis „Du bist im MCI I. Vor Ort kannst du auch sofort buchen“ der Zeichenflächen gehört zu INT-29.
- Achtung: Kontextzeile mit Kommas statt „·“ der Zeichenflächen (Schreibregel „keine Zierpunkte“, und Screenreader lesen den Punkt vor). Der Rückweg-Link ist unterstrichen (Regel „Links unterstrichen oder als Schaltfläche“), auf den Zeichenflächen nicht.
- Achtung: Der Aufklapp-Zustand der Raumliste (INT-21) wird nicht gespeichert; ohne Filter ist nach dem Zurückkommen alles wieder zu, mit Filter alles offen.
- Achtung: Die Nacharbeit ändert eine Datei des Baukastens: `components/ui/Sheet.tsx` merkt sich beim Öffnen, wo der Fokus stand, und gibt ihn beim Schließen dorthin zurück. Radix tut das nur für einen `Dialog.Trigger`, unsere Sheets öffnen aber über `open`; der Fokus fiel bei jedem Sheet auf die Seite (auch Filter der Raumliste und Buchungsdialog aus der Timeline). Gilt damit für alle Sheets; Test in `Sheet.test.tsx`, Notiz in `docs/design/README.md`.
- Achtung: `pages/RoomDetailPage.test.tsx` räumt in `afterEach` erst ab und lässt ausstehende Timer laufen, bevor es auf echte Timer zurückschaltet: jsdom zeichnet Frames über die falschen Timer, ein verlorener Frame ließ in späteren Tests das Schließen des Sheets hängen. Wer in anderen Dateien mit falschen Timern ein Sheet schließt, braucht dasselbe.
- Offen (klein, aus der Prüfung): Der Vorschlag „Vorschlag: 10:45 bis 11:45“ rechnet mit der Minutenuhr; klickt man in der Minute einer vollen Viertelstunde nach Sekunde 0, rechnet „Jetzt buchen“ frisch und schlägt 11:00 vor, und reicht die Lücke dann nicht mehr, passiert beim Klick nichts, bis die Uhr weiterspringt (selten). „Zurück zur Raumliste“ ist ein Link und legt einen neuen Eintrag in den Verlauf (Zurück im Browser führt danach wieder zum Raum). Ändert sich Rolle oder Serverstatus, während die Raumseite offen ist, setzt `RouteAnnouncer` den Dokumenttitel zurück auf „Raumdetails“. Gehzeit 0 (nicht eingetragen) steht als „0 Min ab Haupteingang“ wie auf der Raumliste.
- KI: Claude Code (Opus 5.5) – Umsetzung, Tests, Sichtprüfung per Playwright, Doku; Gestaltung nach den Zeichenflächen „Raum“, „Tablet-Raum“ und „Phone-Raum“. Danach eine zweite, kritische Prüfung mit Nacharbeit (siehe oben).

### INT-23 · Frontend: Timeline-Komponente (Tag/Woche) mit Ampelstatus und Listen-Alternative
Status: 🟡 In Arbeit · Zuständig: Julian · Branch: aj8725/int-23-frontend-timeline-komponente-tagwoche-mit-ampelstatus-und (baut auf INT-57 auf) · Frontend · Must · Sprint 3
- Erledigt (14.10.): Rechnen ohne React in `timeline/slots.ts`: Viertelstunden innerhalb der Öffnungszeit (Raster = alle Öffnungszeiten der Zeilen, auf Viertelstunden gerundet), Buchungen als Blöcke (auf die Öffnungszeit beschnitten, gleiche Art aneinanderstoßend zusammengefasst, bei Überschneidung gewinnt der wichtigere Block), freie Lücken, Tagesgrenzen in Ortszeit nach der Wanduhr (auch an den Tagen der Zeitumstellung), Jetzt-Linie, Vorauswahl (eine Stunde ab der gewählten Viertelstunde, höchstens bis zur nächsten Buchung). Abgeschlossene Buchungen (ausgecheckt) zählen nur bis jetzt; danach ist der Raum frei.
- Erledigt: `api/timeline.ts` (Typen und Abrufe für `GET /rooms/{id}/timeline?date=&days=1|7` und `GET /buildings/{id}/timeline?date=`, Felder wie `RoomTimelineResponse`/`BuildingTimelineResponse`), `timeline/fromApi.ts` macht daraus Zeilen.
- Erledigt: Komponente `timeline/Timeline` (eigenes CSS-Grid mit Subgrid je Zeile, keine Bibliothek): Zeilen = Räume (`rowKind="room"`) oder Tage (`"day"`), Blöcke in Ampelfarben mit Muster (Schraffur für reserviert), Zeichen (voll, halb, Person) und Wort („Belegt“, „Reserviert“, „Deine Buchung“, „Vorbei“), Jetzt-Linie, sichtbare Legende. `role="grid"`, ein Tab-Stopp, Pfeiltasten, Pos1/Ende (mit Strg fürs ganze Raster), Eingabe/Leertaste startet die Buchung; jede Zelle hat einen Namen („11:00 bis 11:15, belegt von 10:00 bis 11:30“), nicht buchbare Zellen `aria-disabled`. Umschalter „Darstellung: Zeitplan | Liste“; die Liste (`TimelineList`) zeigt Buchungen und freie Zeiten mit „Buchen“ je freier Zeit. Am Handy und auf Touch-Geräten scrollt das Raster in sich (Viertelstunde 24 px), Zeilenköpfe bleiben stehen, zu Beginn steht „jetzt“ vorn.
- Erledigt: Gebäudeansicht `timeline/BuildingSchedule` auf der Raumliste: Umschalter „Ansicht: Räume | Belegung“ (Räume bleibt Standard, `?ansicht=belegung` in der URL), ein Gebäude auf einmal (Umschalter „Gebäude der Belegung“ setzt den Gebäudefilter), Tag aus dem Datumsfilter (sonst heute); die übrigen Filter gelten auch im Zeitplan (nur Räume aus der Trefferliste). Raumansicht `timeline/RoomSchedule` (Woche Montag bis Sonntag oder Tag, Blättern, „Heute“) auf der Platzhalterseite `/raeume/:id`. Beide werden per `lazy` nachgeladen, das Hauptbundle bleibt unter 500 kB.
- Erledigt: `booking/BookingSheet` „Raum buchen“: Raum, Tag, Von/Bis (Zeitfelder, Viertelstunden, änderbar, geprüft gegen die freie Lücke), „Deine Auswahl“. „Buchen“ ist aus, ein Hinweis sagt, dass Buchen noch nicht freigeschaltet ist; kein Absenden, kein Toast.
- Erledigt: `test/fakeApi.ts` kennt `GET /rooms/{id}`, `/rooms/{id}/timeline` und `/buildings/{id}/timeline` (Öffnungszeiten wie im Seed, Buchungen `timelineBookings`, eigene mit `id` und `mine`). Schaufenster `/ui` hat einen Abschnitt „Zeitplan“ mit Beispieldaten. `docs/design/README.md`: Zeilen für `Timeline` und `BookingSheet`.
- Erledigt (Nacharbeit nach der Prüfung, 14.10.): Spaltenköpfe im Raster (`columnheader` „Raum“/„Tag“ und je Stunde einer mit `aria-colspan` über ihre Viertelstunden, `hourColumns` in `slots.ts`); Leertaste wählt erst beim Loslassen (sonst konnte das Loslassen „Schließen“ im eben geöffneten Dialog auslösen), gehaltene Eingabetaste wählt nur einmal; gewählte Darstellung (Raster/Liste) bleibt beim Gebäude-, Filter- und Wochenwechsel stehen (State in `BuildingSchedule`/`RoomSchedule` statt in der Timeline, die beim Laden kurz verschwindet); „Heute“ in `RoomSchedule` mit `aria-disabled` statt `disabled` (der Fokus ging nach dem Klick sonst an die Seite verloren); vergangene Tage sagen „Vorbei“ im Zeilenkopf (sahen auf der Spur aus wie freie Tage); die Liste sagt „Keine freie Zeit mehr an diesem Tag.“ bzw. „Dieser Tag ist vorbei.“ auch, wenn es Buchungen gibt, und macht nicht mehr jede Zeile zur Landmarke (Überschrift plus benannte Liste statt `<section>`); Legende zeigt die Zeichen der Blöcke (schmale Blöcke tragen nur das Zeichen); der Name eines Blocks steht als `title` an den Zellen (am Block selbst kam er wegen `pointer-events: none` nie an); `blocksFor` rechnet Überschneidungen abschnittsweise, eine umschließende Buchung verliert ihren Rest nach der wichtigeren nicht mehr; der Dialog meldet einen Beginn hinter der freien Lücke schon am Feld „Von“. `pages/RoomDetailPage` lädt den Raum (`fetchRoom`) und nennt ihn in der Kontextzeile („I-1.04 Meeting, MCI I“), vorher stand nirgends, welcher Raum zu sehen ist; bei 404 nur der leere Zustand ohne den Hinweis „stehen bald hier“.
- Getestet (14.10.): `npm run lint`, `npx tsc -b`, `npm test`, `npm run build`, `npm run check:contrast` grün; Josefs `RoomsPage.test.tsx` unverändert grün. Nach der Nacharbeit 350 Tests in 24 Dateien, davon 71 zu INT-23: `timeline/slots.test.ts` 35 (Rechnung inkl. Zeitumstellung, Buchungen über Mitternacht, ganz außerhalb der Öffnungszeit, umschließende Überschneidung, Spaltenköpfe, vergangene Tage), `timeline/Timeline.test.tsx` 15 (Raster, Spaltenköpfe, Tastatur inkl. Leertaste beim Loslassen, Liste), `timeline/RoomSchedule.test.tsx` 5, `booking/BookingSheet.test.tsx` 5, `pages/RoomsPageSchedule.test.tsx` 8, `pages/RoomDetailPage.test.tsx` 3. Im Browser (Chromium, Playwright) gegen einen lokalen Ersatz für die API bei 1280, 1024, 768, 375 und 320 px: Zeitplan der Raumliste, Gebäudewechsel, Liste, Buchungsdialog per Klick und aus der Liste, Pfeiltasten mit sichtbarem Fokus, Wochenansicht auf `/raeume/:id`, kein seitliches Scrollen der Seite bei 375 und 320 px, reduzierte Bewegung (Dialog öffnet ohne Bewegung). Nach der Nacharbeit nur das Schaufenster `/ui` (headless Chromium) bei 375, 768 und 1280 px: Legende mit Zeichen, „Vorbei“ an vergangenen Tagen, kein seitliches Scrollen der Seite, Raster scrollt bei 375 px in sich und beginnt kurz vor „jetzt“; die Liste nur bei 375 px angesehen.
- Nicht getestet: echtes Backend (Docker), echte Handys, Safari/iOS, Firefox, Screenreader (NVDA/VoiceOver: Ansage von Zeilen- und Spaltenkopf mit `aria-colspan` und Zelle), Windows-Kontrastmodus, Wisch-Geste am Handy über dem Raster, Geräte außerhalb der Zeitzone Europe/Vienna; die Nacharbeit nicht auf der Raumliste und der Raumseite im Browser, nur in Vitest und im Schaufenster.
- Achtung: Rechnet in Ortszeit des Geräts (wie die Raumliste), die API meint mit „Tag“ einen Kalendertag in Europe/Vienna. Auf einem Gerät in einer anderen Zone verschieben sich Tage und Öffnungszeiten. Die Vitest-Tests laufen deshalb fest in Europe/Vienna (`test.env.TZ` in `vite.config.ts`, gilt für alle Tests).
- Achtung: Statt „meine Buchung“ steht wie auf den Zeichenflächen „Deine Buchung“ (Du-Form). Erkannt wird sie am Feld `mine` der API.
- Achtung: Mit Maus ab 768 px ist eine Viertelstunde nur 8 bis 18 px breit (der ganze Tag passt in die Breite); das unterschreitet die 24 px aus WCAG 2.5.8. Gedeckt über die Ausnahme „gleichwertige Alternative“: die Liste mit 44 px hohen Schaltflächen. Ein Fehlklick verschiebt nur den Beginn um eine Viertelstunde, der Dialog lässt ihn ändern.
- Erledigt (Julian, 14.10., Sichtprüfung): Auf der Raumliste standen zwei Umschalter mit denselben Wörtern übereinander („Ansicht: Liste | Zeitplan“ und „Darstellung: Zeitplan | Liste“). Der Umschalter der Seite heißt jetzt „Ansicht: Räume | Belegung“ (`?ansicht=belegung`), der der Timeline bleibt „Darstellung: Zeitplan | Liste“. Im Usability-Test (INT-47) trotzdem prüfen.
- Achtung: Buchen geht noch nicht: `POST /bookings` kommt mit INT-24, der echte Dialog mit Vorschau, Alternativen und Spontanbuchung mit INT-27. Bis dahin ist „Buchen“ im Dialog aus und der Hinweis sagt das (ohne Ticketnummer, Schreibregel).
- Achtung: Buchungen außerhalb der Öffnungszeit zeigt die Timeline nicht (beschnitten). Die Zahl „n Räume“ über dem Zeitplan zählt weiter die ganze Trefferliste aller Gebäude.
- Erledigt (Julian, 14.10., Sichtprüfung): Die Stundenzahlen stehen jetzt rechts neben ihrem Strich in der eigenen Stundenspalte und kleben beim waagrechten Scrollen neben den Zeilenköpfen (`sticky`), statt halb darunter zu rutschen („4“ statt „14“). Offen (klein): Der Anfang eines Blocks (Wort und Zeit) rutscht am Handy weiterhin unter die Zeilenköpfe, weil Blöcke ihren Text abschneiden (`overflow-hidden`) und so kein `sticky` zulassen.
- Offen (klein, aus der Prüfung): Unter dem Mauszeiger ist nur die eine Viertelstunde gestrichelt, gewählt wird eine Stunde. Ein 404 beim Gebäude-Zeitplan zeigt den Text für „Server antwortet nicht“ (kommt über die Raumliste nicht vor). `slots.isoDate` und `rooms/roomFilters.todayIso` sind dieselbe Funktion; zusammenlegen, wenn jemand an beiden arbeitet.
- KI: Claude Code (Opus 5.5) – Umsetzung, Tests, Sichtprüfung per Playwright, Doku; Gestaltung nach den Zeichenflächen „Räume“, „Raum“ und „Grundlagen“.
- Achtung (Julian, 14.10.): INT-22 gibt `timeline/RoomSchedule` die Eigenschaft `headingRef` (die Überschrift „Woche“/„Tag“ ist per Skript fokussierbar, `tabIndex={-1}`) und rechnet „jetzt“ in `timeline/roomNow.ts` mit `buildRow`/`selectionForGap` aus `slots.ts`. Nachtrag aus der Prüfung: `pages/RoomDetailPage` bindet `RoomSchedule` jetzt direkt ein (die Seite selbst lädt per `lazy`); der Buchungsdialog aus dem Raster gibt beim Schließen den Fokus an die gewählte Zelle zurück (Änderung in `components/ui/Sheet.tsx`, vorher fiel er auf die Seite).

## 05 Buchungslogik

### INT-24 · Backend: Buchung anlegen mit Regelprüfung, Limits und Doppelbuchungsschutz
Status: ⬜ Offen · Zuständig: – · Branch: – · Backend · Must · Sprint 3
- (noch keine Notizen)

### INT-25 · Backend: Alternativvorschläge bei Konflikt (Zeit, Raum, Größe)
Status: ⬜ Offen · Zuständig: – · Branch: – · Backend · Must · Sprint 3
- (noch keine Notizen)

### INT-26 · Backend: Meine Buchungen, Stornieren, vorzeitiges Auschecken, Admin-Buchungsliste
Status: ⬜ Offen · Zuständig: – · Branch: – · Backend · Must · Sprint 3
- (noch keine Notizen)

### INT-27 · Frontend: Buchungsdialog mit Vorschau, Alternativen und Spontanbuchung
Status: ⬜ Offen · Zuständig: – · Branch: – · Frontend · Must · Sprint 4
- Achtung (Julian, 14.10.): Mit INT-23 gibt es `booking/BookingSheet` („Raum buchen“, `BookingDraft` mit Raum, Beginn, Ende und der freien Lücke), geöffnet aus der Timeline (Raumliste im Zeitplan und `/raeume/:id`). Hier das Absenden einbauen: „Buchen“ ist bis dahin `disabled`, der Hinweis „Buchen ist noch nicht freigeschaltet …“ muss dann weg. Die Vorauswahl (eine Stunde, höchstens bis zur nächsten Buchung) steht in `timeline/slots.ts` (`DEFAULT_BOOKING_MINUTES`); Limits (240 Minuten, 30 Tage Vorlauf, Mindestvorlauf) prüft der Dialog noch nicht.
- Achtung (Julian, 14.10.): Mit INT-22 öffnet auch „Jetzt buchen“ auf `/raeume/:id` den `BookingSheet` (`rooms/RoomBookPanel`, eigene Instanz neben der in `RoomSchedule`). Die Regel der Spontanbuchung (ab der nächsten Viertelstunde, 30 bis 60 Minuten in der freien Zeit) steht in `timeline/roomNow.ts` (`SPONTANEOUS_MIN_MINUTES`); den Mindestvorlauf (INT-29) beachtet sie noch nicht. Hier entscheiden: Um 10:46 schlägt „Jetzt buchen“ 11:00 vor, wer vor der Tür steht, wartet also bis zu 14 Minuten auf den Beginn (und damit auf den Check-in). Ob eine Spontanbuchung „ab jetzt“ beginnen darf, hängt an den Regeln der Buchungs-API (INT-24).

### INT-28 · Frontend: Meine Buchungen und Admin-Buchungsübersicht
Status: ⬜ Offen · Zuständig: – · Branch: – · Frontend · Must · Sprint 4
- (noch keine Notizen)

### INT-29 · Netzwerk-Regel als Pop-up-Simulation: Standortwahl und Mindestvorlauf
Status: ⬜ Offen · Zuständig: – · Branch: – · Backend/Frontend · Must · Sprint 4
- (noch keine Notizen)

## 06 Check-in, Status & Benachrichtigungen

### INT-30 · Backend: Statusberechnung, Status-Events und Freigabe-Job (ShedLock)
Status: ⬜ Offen · Zuständig: – · Branch: – · Backend · Must · Sprint 4
- Achtung (Josef, 14.10.): Die Raumliste (INT-21) kann bei reservierten/belegten Räumen nicht „Belegt bis …“ anzeigen, weil `RoomResponse` nur `nextBooking` (nächste Buchung **nach** jetzt) liefert. Laut Maksym (PR INT-21, 14.10.) hier mit erledigen: Ende der laufenden Buchung mitliefern, Frontend in `rooms/roomTime.ts` (`availabilityText`) anpassen.

### INT-31 · Backend: Check-in-Endpoint mit Zeitfenster und Check-in-Quelle
Status: ⬜ Offen · Zuständig: – · Branch: – · Backend · Must · Sprint 4
- (noch keine Notizen)

### INT-32 · Frontend: Check-in-Button, Countdown, Auschecken und Freigabe-Hinweis
Status: ⬜ Offen · Zuständig: – · Branch: – · Frontend · Must · Sprint 4
- (noch keine Notizen)

### INT-33 · Backend: Web Push (VAPID), Subscriptions, Erinnerungs-Scheduler, In-App-Benachrichtigungen
Status: ⬜ Offen · Zuständig: – · Branch: – · Backend · Must · Sprint 5
- (noch keine Notizen)

### INT-34 · Frontend: Push-Berechtigung, Service-Worker-Benachrichtigungen, In-App-Glocke, iOS-Install-Hinweis
Status: ⬜ Offen · Zuständig: – · Branch: – · Frontend · Must · Sprint 5
- (noch keine Notizen)

## 07 Zugang & Geräte-Simulation

### INT-35 · Backend: PIN-Generierung, verschlüsselte Speicherung, Zugangsinfo je Zugangsart, DoorSystemGateway
Status: ⬜ Offen · Zuständig: – · Branch: – · Backend · Must · Sprint 5
- Achtung (Patrick, 10.10.): Interface `config/SecretCipher` gibt es seit INT-15; `PlaceholderSecretCipher` speichert den Boxcode bisher unverschlüsselt (`TODO(INT-35)`). Durch eine AES-GCM-Implementierung ersetzen, dann ist auch INT-15 fertig. Bereits gespeicherte Boxcodes müssen dabei verschlüsselt werden.

### INT-36 · Türsystem-Simulator im Admin-Bereich und PIN-Übergabe-Pop-up
Status: ⬜ Offen · Zuständig: – · Branch: – · Backend/Frontend · Must · Sprint 5
- (noch keine Notizen)

### INT-37 · Backend: RoomDeviceController-Interface, Simulations-Adapter, Lüftungs-Übersteuerung, ADR
Status: ⬜ Offen · Zuständig: – · Branch: – · Backend/Doku · Must · Sprint 5
- (noch keine Notizen)

### INT-38 · Frontend: Gerätepanel (Tür/Licht/Lüftung) mit Lüftungsschalter und Admin-Ereignislog
Status: ⬜ Offen · Zuständig: – · Branch: – · Frontend · Must · Sprint 5
- (noch keine Notizen)

## 08 Statistik & Should-Funktionen

### INT-39 · Backend: Statistik-API (Auslastung, Stoßzeiten, Ghost-Rate, Top/Flop) mit CSV-Export
Status: ⬜ Offen · Zuständig: – · Branch: – · Backend · Must · Sprint 6
- (noch keine Notizen)

### INT-40 · Frontend: Statistik-Dashboard mit Recharts und Tabellen-Alternativen
Status: ⬜ Offen · Zuständig: – · Branch: – · Frontend · Must · Sprint 6
- (noch keine Notizen)

### INT-41 · ICS-Kalenderexport für Buchungen
Status: ⬜ Offen · Zuständig: – · Branch: – · Backend/Frontend · Should · Sprint 6
- (noch keine Notizen)

### INT-42 · Server-Sent Events für Echtzeit-Status statt Polling
Status: ⬜ Offen · Zuständig: – · Branch: – · Backend/Frontend · Should · Sprint 6
- (noch keine Notizen)

### INT-43 · Kiosk-Seite „Türanzeige“ pro Raum
Status: ⬜ Offen · Zuständig: – · Branch: – · Frontend · Should · Sprint 7
- (noch keine Notizen)

### INT-44 · Could: Stockwerksplan (Kacheln) und Serienbuchungen
Status: ⬜ Offen · Zuständig: – · Branch: – · Backend/Frontend · Could · kein Sprint
- (noch keine Notizen)

## 09 Qualität, WCAG & Stabilisierung

### INT-56 · Frontend: Login-Nacharbeiten und UI-Grundlage härten
Status: 🔵 Review · Zuständig: Julian · Branch: aj8725/int-56-frontend-login-nacharbeiten-und-ui-grundlage-harten (PR #23) · Frontend · Must · Sprint 2
- Anlass: Review von INT-13 (PR #20) und Prüfung der UI-Grundlage INT-55 (PR #13) am 12./13.10. Beide PRs waren schon gemergt, deshalb als Folge-Story. Keine neue Gestaltungsrichtung, keine neuen Abhängigkeiten.
- Erledigt (Login): Abmelden merkt sich kein Rücksprungziel mehr; nach der Anmeldung geht es nur zurück, wenn die Rolle den Bereich sehen darf, sonst zu den Räumen (`navigation.ts`: `areaFor`, `canSee`; `LoginPage.tsx`: `targetAfterLogin`). Der Start-Check meldet nur bei 401 ab; sonst Status `error` mit `retry()` und der Seite „Der Server antwortet gerade nicht“ (`AuthContext.tsx`, `RequireAuth.tsx`), Zeitlimit 10 s. Login-Fehler getrennt: 401 am Passwortfeld, Serverfehler und fehlende Verbindung als `Notice` mit `role="alert"`. Nach erzwungenem Logout steht auf der Login-Seite „Deine Sitzung ist abgelaufen. Melde dich erneut an.“ Die Login-Anfrage geht ohne Token raus (`apiFetch(…, { auth: false })`). Bei 360 × 640 passt die ganze Login-Seite ohne Scrollen; die Testzugänge stehen unter der Karte statt darin.
- Erledigt (Grundlage): Ladender `Button` behält seine Variante, die Beschriftung wird unsichtbar, der Spinner steht allein. `pressable` besitzt die Übergänge allein (Skalierung 120 ms, Farben 160 ms), gedrückte Farben je Variante, neues Token `danger-hover`. Reduzierte Bewegung greift jetzt für Skeleton und Spinner (Regeln außerhalb von `@layer`); gedrückt dann Deckkraft 0,85 statt Skalierung. Keine Mindestbreite 360 px mehr, `Dialog` scrollt in sich. `TextField` mit globalem Fokusrahmen, sichtbaren Zuständen read-only und disabled, `optional` statt Sternchen. `hit-44` für kleine Trefferflächen, `scroll-padding` gegen verdeckten Fokus. Neuer Baustein `ui/Notice` (Hinweis mit Icon und Text).
- Erledigt (Rahmen): `RouteAnnouncer` setzt den Seitentitel pro Route, scrollt nach oben und legt den Fokus auf `#main`. Tab-Leiste und Desktop-Header zeigen den aktiven Bereich mit Akzentbalken statt nur über den Farbton. Räume, Meine Buchungen und 404 nutzen Tokens; Platzhaltertexte ohne Ticketnummern. Der Marken-Link trägt kein `aria-current` mehr.
- Getestet: `npm run lint`, `npx tsc -b`, `npm test` (163 Tests in 7 Dateien), `npm run check:contrast` (31 Paare), `npm run build` grün. Im eingebetteten Browser (Chromium) gegen einen lokalen Ersatz für `/auth/login` und `/me`, hell und dunkel, 360 × 640 und Desktop: Login, Rollenwechsel Admin → Abmelden → Studentin landet auf Räume, Reload bleibt angemeldet, Serverfehler beim Start mit „Erneut versuchen“, abgelaufene Sitzung, Serverfehler beim Login, Tab-Leiste, Header, Ladezustand auf `/ui`.
- Nicht getestet: echtes Backend (Docker lief auf Julians Rechner noch nicht), echte Handys, Safari, iOS, Firefox, Screenreader, `forced-colors`. Reduzierte Bewegung nur im erzeugten CSS und per Chrome-Emulation geprüft, nicht mit der Systemeinstellung.
- Achtung: Sichtbare Änderungen an Bausteinen aus INT-55: Tab-Leiste ohne Pille, Header-Navigation mit Balken, Ladezustand ohne Beschriftung, `TextField` ohne Sternchen, Seitentitel in `text-3xl`. `docs/design/README.md` ist angepasst, u. a. die Bewegungsregel (Farbe und Rahmen dürfen übergehen, Layout-Eigenschaften nie).
- Achtung: `npx prettier --check .` meldet auf Windows-Checkouts mit `core.autocrlf=true` 25 unveränderte Dateien (CRLF im Arbeitsverzeichnis, im Repo LF); mit `--end-of-line auto` ist es grün. Vorschlag fürs Team: `* text=auto eol=lf` in `.gitattributes`.
- Achtung (offen, bewusst nicht Teil der Story): Auf der Seite „Der Server antwortet gerade nicht“ fehlt „Abmelden“. Der Header braucht bei 125 % Schriftgröße mehr als 360 px. `/verwaltung/*` zeigt die Verwaltungsseite für jeden Unterpfad. Die Seitentitel in `navigation.ts` müssen zu den Routen in `App.tsx` passen.
- Achtung (Julian, 14.10.): Erledigt in INT-18: Unter `/verwaltung` zeigt eine unbekannte Adresse jetzt „Seite nicht gefunden“ (Routen in `pages/AdminPage.tsx`), und `navigation.ts` nennt sie ebenso; `/verwaltung/tags` heißt „Tags“.
- KI: Claude Code – Review beider PRs, Umsetzung, unabhängige Gegenprüfung und Browserprüfung. Story-Zuschnitt und Token-Ablage (sessionStorage) von Julian entschieden.

### INT-45 · Playwright-E2E-Tests mit axe-core für die Hauptflüsse
Status: ⬜ Offen · Zuständig: – · Branch: – · Qualität/Frontend · Must · Sprint 7
- (noch keine Notizen)

### INT-46 · Manueller WCAG-Durchgang (Tastatur, Screenreader, Zoom) mit Prüfprotokoll
Status: ⬜ Offen · Zuständig: – · Branch: – · Qualität/Doku · Must · Sprint 7
- (noch keine Notizen)

### INT-47 · Usability-Test mit 3–5 Kommilitonen (SUS) und Auswertung
Status: ⬜ Offen · Zuständig: – · Branch: – · Qualität/Doku · Must · Sprint 7
- (noch keine Notizen)

### INT-48 · Lasttest mit k6 und Datenschutz-Check (Anonymisierung, Logs)
Status: ⬜ Offen · Zuständig: – · Branch: – · Qualität/Backend · Should · Sprint 7
- (noch keine Notizen)

## 10 Präsentation & Portfolio

### INT-49 · Zwischenstand 14.10.: Folien, Demo-Durchstich, Fragen an Auftraggeber
Status: ⬜ Offen · Zuständig: – · Branch: – · Doku · Must · Sprint 2
- (noch keine Notizen)

### INT-50 · README mit Installation, Konfiguration und Parametern laufend pflegen; MR-Template
Status: ⬜ Offen · Zuständig: – · Branch: – · Doku · Must · Sprint 1
- Nur ein leerer Test-Commit („Part of INT-50“) zum Prüfen der Linear-Anbindung; inhaltlich noch nichts gemacht. In Linear deshalb fälschlich auf In Progress, ggf. zurücksetzen.

### INT-51 · Abschlusspräsentation 04.12.: Storyline, Demo-Skript, Fallback-Video, Generalproben
Status: ⬜ Offen · Zuständig: – · Branch: – · Doku · Must · Sprint 8
- (noch keine Notizen)

### INT-52 · Technischer Bericht (Portfolio): Gliederung, Kapitel, Diagramme, Abgabe 18.12.
Status: ⬜ Offen · Zuständig: – · Branch: – · Doku · Must · Sprint 10
- (noch keine Notizen)

### INT-53 · Benutzer-Manual für Nutzer, Student und Admin mit Screenshots
Status: ⬜ Offen · Zuständig: – · Branch: – · Doku · Must · Sprint 9
- (noch keine Notizen)

### INT-54 · Architecture Decision Records (ADR-001 bis ADR-010) laufend pflegen
Status: ⬜ Offen · Zuständig: – · Branch: – · Doku · Must · Sprint 2
- Hinweis: Der CLAUDE.md-Commit vom 04.10. trug versehentlich den Key INT-54; die ADRs selbst sind noch nicht angelegt. Entscheidungen stehen bereits in CLAUDE.md unter „Getroffene Entscheidungen“ und können als Vorlage dienen.

## Außerhalb von Stories

Kleinere Aufgaben, die keiner Story zugeordnet sind (Format: Datum · Name · Aufgabe · Status).

- 04.10. · Maksym · Linear-Workspace mit 10 Projekten, 50 Stories und 11 Wochen-Cycles angelegt · ✅
- 04.10. · Maksym · Gitea: Issues-Tab auf Linear umgeleitet (externer Tracker, alphanumerisch) · ✅
- 04.10. · Maksym · GitHub-Organisation mci-meetingroombooking, Linear-GitHub-Integration, Webhook „Link commits to issues“ · ✅
- offen · Maksym · Teammitglieder in Linear einladen · ⬜
- offen · Josef · Branch-Schutz für main in Gitea aktivieren (1 Genehmigung) · ⬜
