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
| 1 | 05.–11.10. | INT-5, INT-6, INT-7, INT-8, INT-9, INT-10, INT-11, INT-12, INT-13, INT-50 |
| 2 | 12.–18.10. | INT-15, INT-16, INT-17, INT-18, INT-19, INT-21, INT-49, INT-54 |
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
Status: 🟡 In Arbeit · Zuständig: Maksym · Branch: main (Einrichtung) · Backend/Frontend · Must · Sprint 1
- Erledigt: Ordner backend/, frontend/, docs/, .gitignore (IDE, Maven, Vite, Docker) vorhanden.
- Erledigt: GitHub-Spiegel per GitHub Action `.github/workflows/mirror-from-gitea.yml` (alle 15 Min), Secrets GITEA_USER, GITEA_TOKEN, GH_PUSH_TOKEN im GitHub-Repo angelegt (Stand 04.10.).
- Offen: `.env.example`, Branch-Schutz für main in Gitea (1 Genehmigung erforderlich), README-Verweis auf Struktur.

### INT-6 · Docker Compose: PostgreSQL, Backend, Frontend, Mailhog
Status: ⬜ Offen · Zuständig: – · Branch: – · Backend · Must · Sprint 1
- (noch keine Notizen)

### INT-7 · Spring-Boot-Skeleton mit Modulstruktur, Flyway, OpenAPI, Konfiguration
Status: ⬜ Offen · Zuständig: – · Branch: – · Backend · Must · Sprint 1
- (noch keine Notizen)

### INT-8 · Vite/React/TypeScript-Skeleton mit Tailwind, Radix, PWA-Grundgerüst
Status: 🔵 Review · Zuständig: Maksym · Branch: maksymgulenko/int-8-vitereacttypescript-skeleton-mit-tailwind-radix-pwa · Frontend · Must · Sprint 1
- Erledigt: `frontend/` mit Vite 7, React 18.3, TypeScript 5.9 (strict, `noUncheckedIndexedAccess`), React Router 7, TanStack Query 5 (Refetch bei Fokus, staleTime 10 s), Alias `@/` → `src/`.
- Erledigt: Tailwind 4 (`@tailwindcss/vite`) mit Design-Tokens in `src/index.css` (Marke, Statusfarben frei/reserviert/belegt mit Kontrast ≥ 7:1, Fokusfarbe), sichtbarer Fokus, `prefers-reduced-motion`, min. 360 px.
- Erledigt: Radix Dialog für das mobile Menü; `StatusBadge` (Icon + Text, nie nur Farbe).
- Erledigt: ESLint 9 (typescript-eslint, `jsx-a11y` strict, react-hooks), Prettier; Vitest 5 + Testing Library (3 Tests in `src/App.test.tsx`).
- Erledigt: API-Client `src/api/client.ts` (Basis-URL aus `VITE_API_BASE_URL`, Fehler als `ApiError`), Vite-Proxy `/api` → `VITE_BACKEND_URL` (Default `http://localhost:8080`).
- Erledigt: Grundlayout (Skip-Link, Header, Navigation, `main`), Seiten Räume, Meine Buchungen, 404.
- Erledigt: `vite-plugin-pwa` (autoUpdate, Manifest „MCI Raumbuchung“, Theme `#003a5d`, `/api/` nie aus dem Cache), Icons aus `public/favicon.svg` per `npm run icons` erzeugt.
- Getestet: `npm run lint`, `npm test` (3 grün), `npm run build` grün; Ansicht bei 360 px und Desktop sowie mobiles Menü im Browser geprüft; Manifest wird ausgeliefert.
- Achtung: Registrierung des Service Workers im eingebetteten Testbrowser nicht möglich, in Chrome/Safari **nicht getestet**.
- Achtung: Vitest 4.x lässt sich mit npm 10.9 nicht installieren (npm-Fehler „edgesOut“); Vitest 5 läuft. Vitest ≤ 4.1.10 hat bekannte Sicherheitslücken, daher nicht downgraden.
- Achtung: Login-Token im API-Client fehlt noch (INT-13).

### INT-9 · CI-Pipeline (Build, Tests, Lint)
Status: ⬜ Offen · Zuständig: – · Branch: – · Backend/Frontend/Qualität · Must · Sprint 1
- (noch keine Notizen)

### INT-10 · Datenbankschema (Flyway) und JPA-Entities inkl. Exclusion Constraint
Status: ⬜ Offen · Zuständig: – · Branch: – · Backend · Must · Sprint 1
- (noch keine Notizen)

### INT-11 · Seed-Daten: MCI-Gebäude, Räume, Tags, Testnutzer, Beispielbuchungen
Status: ⬜ Offen · Zuständig: – · Branch: – · Backend · Must · Sprint 1
- (noch keine Notizen)

## 02 Auth & Rollen

### INT-12 · Backend: Login mit JWT, Rollen Admin/User/Student, /me-Endpoint
Status: ⬜ Offen · Zuständig: – · Branch: – · Backend · Must · Sprint 1
- (noch keine Notizen)

### INT-13 · Frontend: Login-Seite, Auth-Context, geschützte Routen, rollenabhängige Navigation
Status: ⬜ Offen · Zuständig: – · Branch: – · Frontend · Must · Sprint 1
- (noch keine Notizen)

### INT-14 · Nutzerverwaltung durch Admin und Passwort ändern
Status: ⬜ Offen · Zuständig: – · Branch: – · Backend/Frontend · Should · Sprint 6
- (noch keine Notizen)

## 03 Gebäude- & Raumverwaltung (Admin)

### INT-15 · Backend: CRUD-API für Gebäude, Stockwerke, Räume inkl. Zugangsart und Student-Flag
Status: ⬜ Offen · Zuständig: – · Branch: – · Backend · Must · Sprint 2
- (noch keine Notizen)

### INT-16 · Backend: Tag-Verwaltung (Kernset + Admin-Tags)
Status: ⬜ Offen · Zuständig: – · Branch: – · Backend · Must · Sprint 2
- (noch keine Notizen)

### INT-17 · Frontend: Admin-Bereich Gebäude/Stockwerke/Räume mit Formularen
Status: ⬜ Offen · Zuständig: – · Branch: – · Frontend · Must · Sprint 2
- (noch keine Notizen)

### INT-18 · Frontend: Tag-Verwaltung im Admin-Bereich
Status: ⬜ Offen · Zuständig: – · Branch: – · Frontend · Must · Sprint 2
- (noch keine Notizen)

## 04 Raumsuche & Timeline

### INT-19 · Backend: Raumsuche mit Filtern und berechnetem Status
Status: ⬜ Offen · Zuständig: – · Branch: – · Backend · Must · Sprint 2
- (noch keine Notizen)

### INT-20 · Backend: Timeline-Endpoint pro Raum und pro Gebäude
Status: ⬜ Offen · Zuständig: – · Branch: – · Backend · Must · Sprint 3
- (noch keine Notizen)

### INT-21 · Frontend: Raumliste mit Filterleiste und Statusbadges
Status: ⬜ Offen · Zuständig: – · Branch: – · Frontend · Must · Sprint 2
- (noch keine Notizen)

### INT-22 · Frontend: Raumdetailseite mit Status, Ausstattung, Gehzeit, Zugangsart
Status: ⬜ Offen · Zuständig: – · Branch: – · Frontend · Must · Sprint 3
- (noch keine Notizen)

### INT-23 · Frontend: Timeline-Komponente (Tag/Woche) mit Ampelstatus und Listen-Alternative
Status: ⬜ Offen · Zuständig: – · Branch: – · Frontend · Must · Sprint 3
- (noch keine Notizen)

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
- (noch keine Notizen)

### INT-28 · Frontend: Meine Buchungen und Admin-Buchungsübersicht
Status: ⬜ Offen · Zuständig: – · Branch: – · Frontend · Must · Sprint 4
- (noch keine Notizen)

### INT-29 · Netzwerk-Regel als Pop-up-Simulation: Standortwahl und Mindestvorlauf
Status: ⬜ Offen · Zuständig: – · Branch: – · Backend/Frontend · Must · Sprint 4
- (noch keine Notizen)

## 06 Check-in, Status & Benachrichtigungen

### INT-30 · Backend: Statusberechnung, Status-Events und Freigabe-Job (ShedLock)
Status: ⬜ Offen · Zuständig: – · Branch: – · Backend · Must · Sprint 4
- (noch keine Notizen)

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
- (noch keine Notizen)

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
