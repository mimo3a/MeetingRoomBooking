# MeetingRoomBooking – Projektkontext

Buchungssystem für Meetingräume am MCI. Integratives Gesamtprojekt (501), Studierendenprojekt,
Wintersemester 2026/27. Auftraggeber-Dokument: Peter Mirski, Andrea Corradini, Stefan Gschirr
(Stand 26.08.2026). Team: Josef, Patrick, Oleksandr, Julian, Maksym.

Diese Datei ist die einzige Quelle der Wahrheit für Scope, Entscheidungen und Technik. Wer etwas
ändert, ändert es hier zuerst (Pull Request), dann im Code. Die Marktanalyse mit Begründungen
liegt in `docs/MCI_Raumbuchung_Analyse_und_Vorschlag.pdf`.

## Pflicht für jede Arbeitssitzung (Mensch und KI)

Diese Regeln gelten für alle im Team und für jeden KI-Assistenten (Claude Code, Cursor, Copilot,
Codex, ChatGPT usw.). `AGENTS.md` verweist für Werkzeuge, die CLAUDE.md nicht automatisch lesen,
auf diese Datei.

**Zu Beginn einer Sitzung**
1. `git switch main && git pull`, dann den eigenen Branch aktualisieren.
2. Diese Datei (CLAUDE.md), `TASKS.md` und die letzten drei Einträge in `SESSIONS.md` lesen.
3. Die Story aus `TASKS.md` bestimmen, an der gearbeitet wird (INT-xx). Ohne Story keine Arbeit am
   Code; fehlt eine Story, zuerst im Team bzw. in Linear klären.
4. Den Namen der Person aus `git config user.name` übernehmen. Eine KI fragt nach, wenn unklar ist,
   für wen sie arbeitet.

**Während der Sitzung**
- Nur an der gewählten Story arbeiten. Auffälligkeiten außerhalb davon als Notiz in `TASKS.md`
  festhalten statt sie nebenbei zu ändern.
- Entscheidungen, die Architektur, Datenmodell, API oder Scope betreffen, nicht allein treffen:
  in der Sitzung beim Menschen nachfragen, danach hier unter „Getroffene Entscheidungen“ eintragen.
- Commit-Nachrichten immer mit Linear-Schlüsselwort: `Part of INT-xx: …` während der Arbeit,
  `Fixes INT-xx: …` im letzten Commit, wenn alle Akzeptanzkriterien erfüllt sind.

**Am Ende einer Sitzung (bevor committet und gepusht wird)**
1. `TASKS.md` aktualisieren: Status, Zuständig, Branch, erledigte und offene Punkte, Stolpersteine.
2. Einen Eintrag am **Ende** von `SESSIONS.md` anhängen (Vorlage steht in der Datei), inklusive
   welche KI benutzt wurde und wofür.
3. Beide Dateien im selben Commit wie die Codeänderung mitschicken.

**Regeln für den Status**
- `✅ Fertig` nur, wenn alle Akzeptanzkriterien aus Linear erfüllt sind, Tests grün laufen und der
  Pull Request gemergt ist. Vorher höchstens `🔵 Review`.
- Linear ist das Board für die Planung; `TASKS.md` ist das technische Gedächtnis im Repo. Ändert
  sich der Status, in beiden nachziehen (Linear bewegt Stories bei Commits mit Schlüsselwort meist
  von selbst).
- Eine KI behauptet nie, etwas getestet zu haben, das sie nicht ausgeführt hat. Nicht geprüfte
  Punkte stehen ausdrücklich als „nicht getestet“ in `TASKS.md` und `SESSIONS.md`.

## Werkzeuge und Repositories

| Werkzeug | Zweck |
|---|---|
| Linear (Team INT) | Stories, Sprints (Cycles), Board |
| Gitea `git.mci4me.at/wj5336/MeetingRoomBooking` | Hauptrepo: Branches, Pull Requests, Reviews |
| GitHub `mci-meetingroombooking/MeetingRoomBooking` | Spiegel (Action holt alle 15 Minuten von Gitea), nur für die Linear-Anbindung; dort nicht direkt arbeiten |
| `TASKS.md` | Stand und Notizen pro Story |
| `SESSIONS.md` | Protokoll jeder Arbeitssitzung inkl. KI-Nutzung |
| `AGENTS.md` | Verweis für KI-Werkzeuge, die CLAUDE.md nicht lesen |

## Leitgedanke

Wir sind die IT-Firma, das MCI ist der Kunde. Das MCI hat sowohl digital ausgestattete Räume als
auch Altbauten mit normalen Türen (z. B. MCI IV). Das System muss deshalb **ohne jede Hardware
vollständig funktionieren**, am Tag 1 in jedem Gebäude einsetzbar sein und pro Raum aufgerüstet
werden können, wenn das MCI das will. Rollout = Räume eintragen, Link verschicken. Jede
Funktion wird an diesem Maßstab gemessen: so einfach wie möglich, für das MCI rentabel.

## Ziel (laut Aufgabenstellung)

Meetingräume unterschiedlicher Größe/Ausstattung sollen einfach und flexibel buchbar sein, mobil
und am Desktop. Spontanbuchungen müssen möglich sein, ungenutzte Reservierungen werden
automatisch freigegeben. Raumfunktionen (Türen, Licht, Lüftung) sollen je nach Raumstatus
automatisiert gesteuert werden können. Raumstatus visuell, Auslastungsstatistik, Gehzeit zum
Raum, WCAG-konform.

## Termine

| Was | Wann |
|---|---|
| Zwischenstand (ca. 20 Min pro Gruppe, BigBlueButton) | Mi 14.10.2026, 18:00–20:30 |
| Sprechstunden (nur nach Bestätigung bis 2 Tage vorher) | 06.10., 27.10., 01.12. jeweils 18:00 |
| Abschlusspräsentation, lauffähige Anwendung (60 %) | Fr 04.12.2026, Präsenz, Gruppe 3: 10:15–10:40 (max. 20 Min Präsentation mit Schwerpunkt laufende App, 5 Min Fragen, 5 Min Benotung durch die anderen Gruppen; Mail Andrea/Stefan). Kriterien: Umsetzbarkeit/Kosten, Benutzerfreundlichkeit, Skalierbarkeit; klarer Ablauf, Struktur, Fokus, Sprache für technisches und nicht technisches Publikum, Zeitmanagement |
| Portfolio: Code, Manual, technischer Bericht (40 %) | Fr 18.12.2026, 23:55 |

## Tech-Stack

- **Backend:** Java 21, Spring Boot 3.x, Maven
- **Persistenz:** Spring Data JPA mit Hibernate (Entscheidung, siehe unten), PostgreSQL 16,
  Flyway-Migrationen
- **Frontend:** React 18 mit TypeScript, Vite, als **PWA** (Manifest + Service Worker,
  installierbar, Web Push)
- **UI:** barrierefreie Komponentenbasis (Radix UI Primitives) + Tailwind CSS; Timeline als
  eigene Komponente; Charts mit Recharts
- **Auth:** Spring Security, eigene Benutzertabelle (Passwort-Hash, BCrypt), Rollen
  Admin/User/Student. Spalte `external_id` (nullable) für spätere MCI-SSO-Anbindung.
- **Echtzeit:** Polling im Frontend (10–30 s, zusätzlich Refetch bei Fokus/Push). SSE sind
  Should, falls Zeit bleibt.
- **Benachrichtigungen:** Web Push (VAPID-Schlüsselpaar, Subscription pro Nutzer und Gerät)
  plus In-App-Hinweise. Hinweis fürs Manual: iOS liefert Push nur bei installierter PWA.
- **Zeitsteuerung:** `@Scheduled` für Auto-Freigabe und Erinnerungen, mit ShedLock, damit der
  Job bei mehreren Instanzen nur einmal läuft.
- **API:** REST unter `/api/v1`, OpenAPI 3 via springdoc (Swagger-UI = lebende Doku).
- **Tests:** JUnit 5 + Testcontainers (echte PostgreSQL), Vitest, Playwright E2E mit axe-core
  für WCAG-Prüfungen.
- **Betrieb:** Docker Compose (postgres, backend, frontend, mailhog), ein Befehl zum Start.
  CI-Pipeline (Build, Tests, Lint) im Gitea-Repo bzw. per GitHub Actions auf dem Spiegel.
- **Doku:** README mit Setup, ADRs in `docs/adr/`, dieses Dokument. Diagramme für Präsentation und
  Bericht (Anwendungsfälle, Abläufe, Datenfluss, Sonderfälle) als Mermaid in `docs/diagrams/`,
  daraus SVG und PNG (je eine ganze 16:9-Folie mit Titel, Schrift mindestens 18 pt) mit
  `frontend/scripts/render-diagrams.mjs` (INT-91).

### Persistenz-Leitplanken (JPA)

- Schema ausschließlich über Flyway, `spring.jpa.hibernate.ddl-auto=validate`.
- `spring.jpa.open-in-view=false`; Beziehungen standardmäßig `LAZY`; Listen mit
  `@EntityGraph` oder `JOIN FETCH` laden (Raumliste: Tags, Stockwerk, Gebäude), um N+1 zu
  vermeiden.
- Komplexe Abfragen (Verfügbarkeitssuche, Alternativvorschläge, Statistik) als native SQL.
- Buchungszeitraum als zwei Spalten `start_ts`, `end_ts` (`timestamptz`). Kein
  `tstzrange`-Feld in der Entity; der Range wird nur im Constraint gebildet.
- Doppelbuchungsschutz in der DB (Migration):
  `EXCLUDE USING gist (room_id WITH =, tstzrange(start_ts, end_ts) WITH &&) WHERE (status IN ('RESERVED','CHECKED_IN'))`
  (Extension `btree_gist`). Verletzung wird im Service abgefangen und als **409 Conflict mit
  Alternativvorschlägen** beantwortet, nie als 500.
- Paralleles Buchungslimit pro Konto wird in einer Transaktion mit Sperre auf dem Nutzer
  (`SELECT … FOR UPDATE`) geprüft.
- Gleichzeitige Buchungen desselben Raums werden danach mit einem Advisory Lock pro Raum serialisiert
  (`pg_advisory_xact_lock(24, room_id)`, `booking/RoomBookingLock`), sonst enden sie am Exclusion Constraint im
  Deadlock (40P01) statt mit 409. Reihenfolge immer Person → Raum (Bug INT-95, 27.10.2026, Josef).
- Durchgehend UTC in der DB, Umrechnung in lokale Zeit erst im Frontend.

### Konfigurationsparameter (`application.yml`, alle im Bericht dokumentieren)

| Parameter | Default | Bedeutung |
|---|---|---|
| `booking.checkin-window-minutes` | 5 | Frist nach Buchungsbeginn für Check-in (Vorgabe Auftraggeber; Markt: 10–15) |
| `booking.reminder-before-start-minutes` | 5 | Push/In-App-Erinnerung vor Buchungsbeginn |
| `booking.reminder-before-deadline-minutes` | 2 | Erinnerung vor Ablauf des Check-in-Fensters |
| `booking.max-parallel-per-user` | 2 | gleichzeitig laufende aktive Buchungen pro Konto (pro Zeitpunkt, nicht insgesamt) |
| `booking.max-duration-minutes` | 240 | maximale Buchungsdauer |
| `booking.max-advance-days` | 30 | maximaler Vorlauf |
| `booking.series-max-weeks` | 16 | maximale Länge einer Serienbuchung ab dem ersten Termin (INT-93) |
| `booking.min-lead-minutes-remote` | 60 | Mindestvorlauf, wenn Gerät nicht im MCI-Netz (simuliert) |
| `booking.release-job-interval-seconds` | 30 | Intervall des Freigabe-Jobs |
| `devices.ventilation-follow-up-minutes` | 10 | Nachlauf der Lüftung nach dem Ende der Nutzung (Auschecken, Storno, Ablauf) (INT-37) |
| `devices.door-simulator.enabled` | true | Türsystem-Simulator im Admin-Bereich nimmt PIN-Eingaben an (INT-36); ausschalten, sobald ein echtes Türsystem angebunden ist |
| `devices.knx.enabled` | false | Licht von `devices.knx.room-id` über den Raspberry Pi (KNX-Demo, INT-89); alles andere bleibt Simulation |
| `devices.knx.base-url` | `http://10.0.0.12:8080` | Adresse des Pi (Demo-Netz per LAN-Kabel, TASKS.md INT-89) |
| `devices.knx.room-id` | – | ID des KNX-Demoraums; mit `enabled` Pflicht, muss ein DIGITAL-Raum sein (sonst bricht der Start ab) |
| `devices.knx.connect-timeout` | 2s | Verbindungsaufbau zum Pi |
| `devices.knx.read-timeout` | 15s | Antwort des Pi (`POST /api/send` blockiert bis zu 10 s) |
| `calendar.app-url` | `http://localhost:5173` | Öffentliche Adresse der App (`APP_PUBLIC_URL`, mit `/api` dahinter): Abo-Link und Link in jedem Termin des Kalenderexports (nicht die UID, die endet fest auf `@raumbuchung.mci.edu`). Muss von dort erreichbar sein, wo der Kalender abholt: für Google und Outlook im Web aus dem Internet, für ein iPhone mindestens im WLAN; `localhost` geht nur am selben Rechner (INT-41) |
| `calendar.feed-past-days` | 30 | So viele Tage zurück enthält das Kalender-Abo noch beendete, stornierte und freigegebene Buchungen; künftige immer alle (INT-41) |
| `demo.test-data` | false | Nur Profile `dev`/`demo`: einmalig zusätzliche Testdaten (12 Testpersonen, 4 Wochen Verlauf mit Status-Events, 2 Wochen Reservierungen, 3 Serien), additiv auf vorhandenen Buchungen (`DEMO_TEST_DATA`, auf der Testinstanz an; INT-103) |

## Rollenmodell

- **Admin**
    - Gebäude → Stockwerk → Raum anlegen und pflegen, inkl. Ausstattung, Zugangsart, Gehzeit,
      Öffnungszeiten
    - Pro Raum Flag, ob Students buchen dürfen
    - Tags verwalten
    - Alle Buchungen sehen, stornieren
    - Statistiken einsehen
    - Türsystem-Simulator bedienen (nur in der Simulation)
    - Nutzerkonten anlegen, Rolle ändern, deaktivieren und wieder aktivieren, ein neues Passwort
      setzen (INT-14); nie das eigene Konto deaktivieren oder sich selbst die Rolle nehmen
- **User** (Dozierende, Mitarbeitende)
    - Räume suchen und filtern, Timeline sehen
    - Buchen, spontan buchen, stornieren
    - Einchecken, vorzeitig auschecken
    - Zutrittsinformation der eigenen Buchung sehen (PIN bzw. Schlüsselhinweis)
    - Raumsteuerung in digitalen Räumen manuell übersteuern (Licht und Lüftung; Licht seit INT-101)
- **Student**
    - Wie User, aber nur für Räume mit Student-Flag; alle anderen sind ausgeblendet
    - Buchungsprozess, Limits und Check-in identisch
- **Alle Rollen:** eigenes Passwort ändern (Seite „Konto“, INT-14)

## Datenmodell – Grundzüge

- **Building** (name, address, active) → **Floor** (level, name) → **Room**
- **OpeningHours** (building_id oder room_id, weekday, open_time, close_time)
- **Room:** name, seats, doors, display_type, has_ventilation, has_shading, orientation,
  accessible, walk_minutes, opening_hours (optional override), `student_bookable` (bool),
  `access_type` (siehe Zugangsarten), `keybox_pin` (nur bei KEYBOX, verschlüsselt),
  `key_pickup_info` (Text, nur bei KEYBOX/OFFICE), active
- **Tag** (name, predefined) n:m zu Room; Kernset vordefiniert (Beamer, Whiteboard,
  Videokonferenz), Admin erweitert frei
- **User:** id, external_id (nullable), name, email, password_hash, role, active (deaktiviert statt
  gelöscht; INT-14), session_version (zählt bei jeder Änderung hoch, die Sitzungen beendet; INT-14,
  ADR-019)
- **Booking:** room_id, user_id, start_ts, end_ts, status
  (`RESERVED`, `CHECKED_IN`, `COMPLETED`, `CANCELLED`, `RELEASED`), door_pin (verschlüsselt,
  nur DIGITAL), door_pin_valid (false ab CANCELLED/RELEASED/COMPLETED, INT-35), checkin_deadline, checked_in_at, checkin_source
  (`APP`, `DOOR_SYSTEM`), created_at; Marker der Benachrichtigungen (INT-33): reminder_start_sent_at,
  reminder_deadline_sent_at, released_notice_sent_at, ended_notice_sent_at, cancelled_notice_sent_at
- **BookingSeries** (Serienbuchung, INT-93, ADR-020): room_id, user_id (nullable wie bei Booking), rhythm (`WEEKLY`,
  `BIWEEKLY`), first_start, duration_minutes, until_date (Wiener Kalendertag, einschließlich), status (`ACTIVE`,
  `CANCELLED`, `AUTO_CANCELLED`), created_at, ended_at; jeder gebuchte Termin ist eine normale **Booking** mit
  `series_id` (nullable, eindeutig mit start_ts), übersprungene Termine haben keine Zeile (Migration V9)
- **Notification:** user_id, booking_id, kind (`REMINDER_START`, `REMINDER_DEADLINE`, `RELEASED`, `ENDED`,
  `CANCELLED`, `ACCESS_CHANGED`, `SERIES_CANCELLED`), title, body, url, created_at, read_at (In-App-Liste, derselbe
  Inhalt wie der Push; nach 30 Tagen gelöscht, INT-33; `ACCESS_CHANGED` ohne Marker an `booking`, INT-96;
  `SERIES_CANCELLED` ohne Buchung und ohne Marker, INT-93)
- **RoomStateEvent:** room_id, state, cause, at (Quelle für Statistik; nur Wechsel des berechneten
  Status, `cause` aus `RoomStateCause`, `at` = fachlicher Zeitpunkt; ohne Event gilt ein Raum als frei, INT-30)
- **DeviceEvent:** room_id, device, action, actor (`SYSTEM`/`USER`), at (Ereignislog: jeder bestätigt
  gesendete Befehl, dazu abweichende Rückmeldungen `REPORTED_ON/OFF`)
- **RoomDeviceState:** room_id + device (Schlüssel), desired, desired_by (`SYSTEM`/`USER`), confirmed,
  reported, reported_at, off_at (Lüftungsnachlauf), updated_at; nur für DIGITAL-Räume (INT-37, ADR-017)
- **PushSubscription:** user_id, endpoint, keys, created_at
- **CalendarFeed:** user_id (eindeutig), token_hash (SHA-256 des Schlüssels im Abo-Link, nie der Schlüssel
  selbst), created_at, last_used_at (Kalender-Abo, INT-41, ADR-018)
- Grundrisse sind optional hinterlegbar, nicht Kernbestandteil.

### Zugangsarten pro Raum (`access_type`)

| Typ | Zutritt | Check-in | Hardware |
|---|---|---|---|
| **DIGITAL** | PIN am vorhandenen Türsystem; nur die buchende Person erhält den PIN | PIN-Eingabe an der Tür ist der Check-in (`DOOR_SYSTEM`), im Projekt über den Türsystem-Simulator ausgelöst; zusätzlich Button in der App (`APP`) als Fallback | vorhanden, simuliert |
| **KEYBOX** | Schlüsselbox mit Zahlencode; Code steht in der App bei der Buchung | Button in der App; Schlüssel zurücklegen = Auschecken | Box ca. 50–150 €, außerhalb des Systems |
| **OPEN** | unversperrter Raum | Button in der App | keine |

Die Buchungslogik ist für alle Typen identisch; nur Check-in-Quelle und Anzeigetext
unterscheiden sich. Nur die buchende Person kann einchecken (verhindert Fehl-/Troll-Check-ins).

### Raumstatus

Der Status wird aus den Buchungsdaten **berechnet**, nicht gespeichert:

- **frei:** keine aktive Buchung, oder RESERVED mit abgelaufener `checkin_deadline`
  (gilt als frei, auch wenn der Job noch nicht gelaufen ist)
- **reserviert:** RESERVED, Buchungsbeginn erreicht, Frist läuft
- **belegt:** CHECKED_IN bis `end_ts` oder bis zum vorzeitigen Auschecken

Der `@Scheduled`-Job setzt abgelaufene RESERVED-Buchungen auf RELEASED, löst Push-Erinnerungen
aus und ruft den Geräte-Adapter. Fällt er aus, bleibt die Anzeige trotzdem korrekt.

## Hauptszenario

1. Nutzer meldet sich an (eigene Benutzertabelle; MCI-SSO ist Ausblick).
2. Beim App-Start simuliert ein Pop-up den Standort: "Gerät im MCI-Netz von Gebäude X" oder
   "nicht im MCI-Netz" (siehe Entscheidung Netzwerk-Regel).
3. System zeigt Räume mit Größe, Ausstattung, Status, Gehzeit; Timeline pro Raum (Tag/Woche,
   Ampelfarben); Filter nach Zeit, Kapazität, Ausstattung, Gebäude. Spontanbuchung
   "Jetzt für 30/60 Min" für freie Räume.
4. Nutzer wählt Raum + Zeitraum. Erlaubte Zeiträume ergeben sich aus Öffnungszeiten,
   Limits und Mindestvorlauf (im Netz: ab jetzt + Gehzeit; außerhalb: ab jetzt +
   `min-lead-minutes-remote`).
5. System prüft Verfügbarkeit (Service + DB-Constraint). Bei Konflikt: Alternativen
   (a) gleicher Raum, nächstes freies Fenster gleicher Dauer am selben Tag,
   (b) Räume mit gleicher Ausstattung und ähnlicher Kapazität zur Wunschzeit, sortiert nach
   Gehzeit, (c) größere Räume im selben Gebäude. Nutzer wählt oder kehrt zur Auswahl zurück.
6. Buchung bestätigt, Status "reserviert" ab Buchungsbeginn. Je nach Zugangsart: PIN erzeugt
   und angezeigt plus Pop-up "PIN an Tür-System übergeben" (DIGITAL), Boxcode und Abholhinweis
   (KEYBOX), nichts weiter (OPEN). Buchung erscheint unter "Meine Buchungen", Kalenderexport
   (ICS) möglich.
7. Push-Erinnerung vor Beginn; ab Beginn läuft die Check-in-Frist mit Countdown in der App,
   zweite Erinnerung vor Ablauf.
8. Check-in: DIGITAL über Türsystem (Simulator) oder Button; KEYBOX/OPEN über Button. Status
   "belegt"; Geräte-Adapter: Tür entriegelt, Licht/Lüftung an (nur DIGITAL, simuliert).
9. Während der Buchung kann der Nutzer Licht und Lüftung manuell übersteuern (DIGITAL) und jederzeit
   vorzeitig auschecken oder stornieren.
10. Nach `end_ts` oder Auschecken: Status "frei", Geräte aus (Lüftung mit Nachlauf), bei KEYBOX
    Hinweis "Schlüssel zurücklegen".

**Alternativszenario (No-Show):** Kein Check-in innerhalb der Frist → Buchung RELEASED, PIN
ungültig, Raum frei, Nutzer wird benachrichtigt.

## Visuelle Statusanzeige

Grün = frei, Gelb = reserviert, Rot = belegt. Anzeige in der Web-App (Liste und Timeline).
Farbe nie als einziges Merkmal: zusätzlich Icon und Text (WCAG). Keine Hardware am Raum.
Optional (Could): eine Kiosk-Seite `/display/{roomId}` für ein beliebiges Tablet an der Tür.

## Nicht-funktionale Anforderungen und Umsetzung

- **Mobilität:** mobile-first ab 360 px, PWA installierbar, keine Browser-APIs mit
  eingeschränkter Verfügbarkeit (keine Web-NFC, keine Kamera-Pflicht).
- **Barrierefreiheit WCAG 2.2 AA, von Anfang an:** semantisches HTML, Radix-Komponenten,
  sichtbarer Fokus, Kontrast ≥ 4,5:1, Schriftgrößen in rem, vollständige Tastaturbedienung
  (Timeline mit Listenansicht als gleichwertiger Alternative), Live-Regions für
  Statusänderungen, `eslint-plugin-jsx-a11y`, axe-Checks in E2E-Tests. Schritt "WCAG-Prüfung"
  in der Roadmap ist eine Kontrolle, kein Nachrüsten.
- **Benutzerfreundlichkeit:** Buchung in drei Schritten (Raum → Zeit → Bestätigen),
  Spontan-Button, Check-in als großer Button mit Countdown. Usability-Test mit 3–5
  Kommilitonen vor dem 04.12.
- **Zuverlässigkeit:** Polling mit Refetch, idempotenter Freigabe-Job, DB-Constraint,
  Health-Endpoint (Actuator).
- **Datenschutz:** minimale Datenhaltung, PIN und Boxcode verschlüsselt (AES, Schlüssel aus
  Umgebung), Statistik nur aggregiert, Buchungen nach 12 Monaten anonymisieren, Logs ohne
  Personenbezug.
- **Skalierbarkeit:** zustandslos, horizontal skalierbar, ShedLock, Indizes auf
  `(room_id, start_ts)`, Pagination.
- **Erweiterbarkeit:** Geräte und Türsystem hinter Interfaces (siehe Architektur), OpenAPI,
  ADRs.

## Architektur

Modularer Monolith (ein Backend-Artefakt), Packages nach Fachlichkeit:

| Package | Verantwortung |
|---|---|
| `identity` | Benutzer, Rollen, Login, PushSubscriptions |
| `facility` | Gebäude, Stockwerke, Räume, Tags, Öffnungszeiten, Gehzeit, Zugangsart |
| `booking` | Buchungen, Verfügbarkeit, Limits, Alternativen, Check-in, Freigabe-Job, PIN |
| `roomstate` | Statusberechnung, Status-Events |
| `devices` | Interface `RoomDeviceController` (Tür, Licht, Lüftung) + `SimulatedDeviceAdapter`; Interface `DoorSystemGateway` (PIN übergeben, Zutritt melden) + Simulator; Ereignislog; manuelle Übersteuerung |
| `notification` | Web Push, In-App-Hinweise, E-Mail (Mailhog in Dev) |
| `analytics` | Statistik-SQL, CSV-Export |

Module kommunizieren über Spring Application Events (`BookingCreated`, `CheckedIn`,
`BookingReleased`, `RoomStateChanged`). Ein echter Adapter (z. B. Nuki, Salto KS, KNX) würde
später nur die Interfaces in `devices` implementieren; die Buchungslogik bleibt unberührt.
Das ist das Kapitel "Erweiterung" im technischen Bericht.

## Getroffene Entscheidungen

- **Hardwareunabhängigkeit und drei Zugangsarten (DIGITAL / KEYBOX / OPEN).** Neue
  Türhardware ist für das MCI nicht rentabel: Nachrüstung einer Altbau-Tür ca. 2.000–3.300 €
  (Tür mit E-Öffner, elektronisches Schloss/Leser, Montage, Brandschutzabnahme) plus Lizenz
  pro Jahr; bei 30 Räumen 60.000–100.000 €. Die Software kostet 0 € Lizenzen und einen Server
  für ca. 30 €/Monat. Daher: Reservieren, Status und Check-in immer in der App; vorhandene
  digitale Räume werden über die Zugangsart DIGITAL eingebunden, analoge über KEYBOX oder
  OPEN. Der Admin setzt die Zugangsart pro Raum.
- **Zutritt nur für die buchende Person.** Nur sie erhält PIN bzw. Boxcode und trägt die
  Verantwortung; Weitergabe an Teilnehmende erfolgt außerhalb des Systems (z. B. Sakai).
  Keine Gruppenverwaltung im MVP.
- **Check-in: PIN-Eingabe am Türsystem (DIGITAL) oder Button in der App.** Der Button
  beweist keine Anwesenheit; sein Zweck ist, nicht beanspruchte Räume nach der Frist
  freizugeben. Ein QR-Code-Scan wurde verworfen (Aufkleber pro Raum pflegen). Begründung gegen
  NFC (nur Chrome/Android) und Bewegungssensor (keine Personenzuordnung) bleibt.
- **Türsystem-Simulator statt echter Anbindung.** Admin-Seite, auf der eine PIN-Eingabe an
  einem Raum simuliert werden kann ("PIN 4711 an Raum 101 eingegeben"); löst denselben
  Check-in aus, den später ein echtes Türsystem melden würde.
- **Netzwerk-Regel simuliert (Wunsch des Auftraggebers: unrealistische Kurzfristbuchungen
  verhindern).** Pop-up beim App-Start mit Auswahl des Gebäudes/Netzes. Im Netz: Buchung ab
  jetzt + Gehzeit; außerhalb: Mindestvorlauf `min-lead-minutes-remote`. Reale Umsetzung
  (Ausblick, Bericht): Vergleich der Anfrage-IP mit vom Admin hinterlegten IP-Bereichen pro
  Gebäude. Grenzen: eduroam heißt überall gleich und ist für Web-Apps nicht auslesbar; mobile
  Daten zählen als "außerhalb", VPN als "innerhalb". Wird beim Termin Mitte Oktober
  angesprochen. Klarstellung (21.10.2026, Julian, ADR-006): Der Standort kommt über das
  MCI-Intranet, sonst greift der längere Vorlauf. Die App nimmt daher nie an, dass jemand vor Ort
  ist: In der Simulation gilt ohne Wahl „nicht im MCI-Netz“ (kein `networkBuildingId`), „im Netz von
  Gebäude X“ ist eine ausdrücklich als Simulation gekennzeichnete Wahl (INT-29). Im echten Betrieb
  bestimmt das Backend das Netz aus der Anfrage (IP-Bereiche), nie aus einem Wert vom Client.
- **Check-in-Fenster 5 Minuten, als Parameter.** Vorgabe des Auftraggebers; Marktstandard
  sind 10–15 Minuten. Konfigurierbar, mit Erinnerung vor Beginn und vor Ablauf.
- **Spring Data JPA mit Hibernate** (statt Spring Data JDBC wie im Bugtracker), mit den
  Persistenz-Leitplanken oben. Vorteil: weniger Boilerplate, verbreitetster Stack.
- **Student-Rolle darf selbst buchen**, eingeschränkt auf Räume mit Student-Flag (Wunsch von
  Andrea). Edge Case: Entfernt der Admin das Flag, bleiben bestehende Student-Buchungen
  gültig; nur neue sind nicht mehr möglich.
- **Statistik mit frei wählbarem Zeitraum** (Tag/Woche/Monat). Kennzahlen: Auslastung pro
  Raum, Stoßzeiten, Ghost-Rate (Buchungen ohne Check-in), Top/Flop-Räume.
- **Ausstattung: feste Felder + Kernset-Tags + Admin-Tags.**
- **Statusanzeige nur in der App.** Keine Hardware; Kiosk-Seite optional.
- **Erreichbarkeit: statische Gehzeit pro Raum** ("5 Min vom Haupteingang"), keine
  GPS-/Lageplan-Berechnung.
- **Grafische Ansicht = Timeline pro Raum.** Stockwerksplan (Kacheln) ist Could, weil er
  gezeichnete Grundrisse pro Gebäude braucht.
- **Kein Postfach, keine Öffnungszeiten-Verlängerung im MVP.** Limits sind fest und gelten
  für alle.
- **Datenmodell-Konventionen (INT-10, 08.10.2026, Maksym):** Primärschlüssel `BIGINT GENERATED ALWAYS
  AS IDENTITY`; Enums als `VARCHAR` mit `CHECK` (JPA `@Enumerated(STRING)`), keine PostgreSQL-ENUM-Typen;
  Öffnungszeiten in eigener Tabelle `opening_hours` (Gebäude oder Raum, ISO-Wochentag 1–7, ein Intervall
  pro Tag, kein Eintrag = geschlossen; Raum-Eintrag überschreibt das Gebäude); Gebäude, Räume und Nutzer
  mit Historie werden über `active=false` deaktiviert statt gelöscht (Fremdschlüssel auf Buchungen und
  Events `RESTRICT`, `room_tag`/`push_subscription`/`opening_hours` `CASCADE`); `booking.user_id` ist
  nullable für die Anonymisierung nach 12 Monaten, aktive Buchungen brauchen aber einen Nutzer.
- **Paralleles Buchungslimit gilt pro Zeitpunkt (INT-24, 19.10.2026, Josef).** Ein Konto darf zu keinem
  Zeitpunkt mehr als `max-parallel-per-user` aktive Buchungen gleichzeitig haben. Beispiel: zwei Räume von
  08:00 bis 09:00 gebucht → keine dritte Buchung, die sich mit 08:00–09:00 überschneidet; außerhalb dieses
  Zeitraums (auch direkt angrenzend) sind weitere Buchungen erlaubt. Die Zahl künftiger Buchungen insgesamt
  ist nicht begrenzt.
- **Stornieren und Admin-Buchungsliste (INT-26, 20.10.2026, Josef).** Stornieren geht für RESERVED und
  CHECKED_IN bis zum Ende der Buchung (Status CANCELLED); vorzeitiges Auschecken setzt COMPLETED und
  `end_ts` = jetzt. Die Admin-Liste `GET /api/v1/admin/bookings` filtert `room` und `user` per ID und ist
  chronologisch nach Beginn aufsteigend sortiert.
- **Standort nur über das MCI-Netz (INT-27, INT-29, 21.10.2026, Julian).** Ob jemand vor Ort ist,
  erkennt das MCI-Intranet; wer nicht im MCI-Netz ist, bucht mit dem längeren Vorlauf
  `min-lead-minutes-remote`. Die App nimmt deshalb nie an, dass jemand vor Ort ist: Ohne Angabe gilt
  „nicht im MCI-Netz“ (kein `networkBuildingId`). Im Prototyp bleibt das Netz simuliert (Netzwerk-Regel
  oben); „im Netz von Gebäude X“ ist eine ausdrückliche, als Simulation gekennzeichnete Wahl. Im
  echten Betrieb (Ausblick, nicht umgesetzt) leitet das Backend das Netz aus der Anfrage ab
  (IP-Bereiche des MCI-Intranets), statt einem Wert des Clients zu trauen.
- **Admins dürfen Buchungen stornieren, auch fremde eingecheckte (INT-26, INT-28, 21.10.2026,
  Julian).** Bestätigt die Umsetzung aus INT-26. Zum Auschecken fremder Buchungen sagt die
  Entscheidung nichts: INT-26 erlaubt es Admins nicht, ob das so bleibt, ist offen.
- **`POST /bookings` liefert bewusst keinen Zutritt (INT-24, INT-35, 21.10.2026, Julian).** Wie der
  Zutritt im echten Betrieb funktionieren soll, muss das Team erst noch klären; bis dahin steht der
  Zutritt nur in `GET /bookings/me`. Noch offen, Favorit von Julian: ein PIN-Code für einen
  Schlüsselsafe vor dem jeweiligen Raum (siehe „Offene Fragen“).
- **Check-in erst ab Buchungsbeginn (INT-31, 25.10.2026, Maksym).** Fenster [Beginn, `checkin_deadline`),
  die Frist ist exklusiv. Vorher 409 `CHECKIN_NOT_OPEN`, damit eine Tür (DIGITAL) nicht während der
  vorherigen Buchung öffnet; nach der Frist oder bei RELEASED 410 Gone (`CHECKIN_EXPIRED`), auch wenn der
  Freigabe-Job noch nicht gelaufen ist. In der App checkt nur die buchende Person ein (auch Admins nicht);
  das Türsystem ruft `CheckInService.checkIn(id, DOOR_SYSTEM)` nach eigener PIN-Prüfung auf.
- **Serienbuchungen im Must-Umfang (25.10.2026, Maksym; ersetzt „Serienbuchungen nicht im MVP“).**
  Andrea hat beim Zwischenstand Serienbuchungen für Lehrende genannt. Regeln: anlegen dürfen User und
  Admin, keine Students; Rhythmus wöchentlich oder 14-tägig, höchstens `series-max-weeks` (16) Wochen,
  darf damit über `max-advance-days` hinausgehen; alle anderen Regeln gelten je Termin. Bei Konflikten
  werden die freien Termine gebucht und die übrigen in einer Vorschau mit Grund angezeigt. Ghost-Schutz:
  nach 2 verpassten Check-ins in Folge storniert der Freigabe-Job die restlichen Termine. Jeder Termin
  bleibt eine normale Buchung (`booking.series_id`), Doppelbuchungsschutz unverändert (INT-93, INT-94).
- **Keine Pflicht-Review mehr auf `main` (25.10.2026, Josef und Maksym).** Der Branch-Schutz bleibt
  (kein direkter Push, alles über Pull Requests), verlangt aber 0 Zustimmungen. Wer fertig ist, mergt
  seinen PR selbst, sobald Build und Tests lokal grün sind. Grund: Die Reviews blockierten seit 14.10.
  alle Merges, die Branches stapelten sich (rund 40.000 Zeilen ungemergt). Review bleibt erwünscht,
  ist aber freiwillig.
- **KNX-Demo: Das Backend spricht den Raspberry Pi an, nicht das Frontend (INT-89, 26.10.2026,
  Josef).** Der KNX-Adapter im Backend implementiert `RoomDeviceController` im Package `devices`
  (INT-37) und ruft die HTTP-Schnittstelle des Pi serverseitig auf (`POST /api/send` schreibt auf
  1/1/1, `GET /api/state` bzw. `GET /events` liefert die Rückmeldung von 1/1/2). Das Frontend
  spricht nur mit `/api/v1` und kennt den Pi nicht. Die Basis-URL des Pi ist Konfiguration des
  Backends (Demo: Laptop `10.0.0.11`, Pi `10.0.0.12`, direkt per LAN-Kabel, `http://10.0.0.12:8080`).
  Grund: Der Pi-Server sendet keine CORS-Header, und die Buchungslogik bleibt unberührt (Architektur
  oben). Verworfen: Proxy im Frontend, CORS am Pi. Das Pi-Projekt (`KnxWebMeetingRoomBooking`, außerhalb
  des Repos) braucht dafür keine Änderung. Details und Requests in `TASKS.md` unter INT-89.
- **Geräte: Soll-/Ist-Zustand, asynchron, nur bei Änderung senden (INT-37, 26.10.2026, Oleksandr).**
  Tabelle `room_device_state` (V3) mit Soll-Zustand (`desired`), zuletzt bestätigt gesendetem Wert
  (`confirmed`) und gemeldetem Zustand (`reported`) pro Raum und Gerät. Geräte reagieren erst nach dem
  Commit (`@TransactionalEventListener(AFTER_COMMIT)`) und auf einem eigenen Thread, damit ein langsamer
  Adapter (KNX bis zu Sekunden) weder Anfrage noch DB-Verbindung aufhält. Ein Abgleich-Job (30 s, ShedLock)
  erfasst Buchungen, die ohne Ereignis enden, und den Lüftungsnachlauf. Gesendet wird nur, was noch nicht
  bestätigt ist; wiederholt wird nur nach Fehler oder Timeout des Adapters, nicht wenn das Gerät einen
  anderen Zustand meldet (der wird angezeigt und geloggt, nicht erzwungen). Zusammengesetzter Adapter:
  einzelne Geräte einzelner Räume gehen an einen echten Adapter (KNX: nur das Licht des Demoraums, INT-89),
  alles andere an die Simulation; deshalb kein globaler Schalter `devices.simulation.enabled` mehr.
  Begründung und Alternativen in ADR-017.
- **Freigabe-Job, Status-Events und „Belegt bis …“ (INT-30, 26.10.2026, Josef).** (1) Der Job setzt
  RESERVED mit `checkin_deadline <= now` auf RELEASED (Ereignis `BookingReleased`) und CHECKED_IN mit
  `end_ts <= now` auf COMPLETED (`BookingCompleted`); die Grenze ist wie beim Check-in exklusiv (INT-31).
  Jede Buchung in eigener Transaktion mit Zeilensperre, idempotent. (2) `POST /bookings` gibt abgelaufene
  Reservierungen im gewünschten Raum und Zeitraum sofort frei, statt bis zum nächsten Joblauf 409 zu
  antworten. (3) `room_state_event` entsteht nur bei einer Änderung des berechneten Status: nach dem Commit
  von Check-in, Auschecken, Ende, Freigabe und Storno mit deren Zeitpunkt; der Job trägt den Beginn einer
  Reservierung nach (at = Buchungsbeginn) und fehlende Wechsel. Die Statusregel steht als SQL an einer
  Stelle (`roomstate/RoomStateSql`). (4) `RoomResponse` liefert `currentBooking` (laufende Buchung hinter
  „reserviert“/„belegt“). Verworfen: reiner Schnappschuss alle 30 s (bis 30 s ungenau, kurze Zustände gehen
  verloren).
- **Benachrichtigungen (INT-33, 27.10.2026, Josef).** Push und In-App haben denselben Inhalt; jede Nachricht zu
  einer Buchung geht höchstens einmal raus (Marker-Spalte an `booking`, gesetzt mit `UPDATE … WHERE marker IS NULL`
  in derselben Transaktion wie der In-App-Eintrag). Erinnerungen vor Beginn und vor Ablauf des Check-ins schickt ein
  eigener Job (ShedLock, Takt `release-job-interval-seconds`), nur solange sie noch Sinn ergeben; Hinweise bei
  Freigabe, Ende und Storno kommen aus den Ereignissen nach dem Commit. (1) Die In-App-Liste hat einen
  Gelesen-Status (`read_at`, `unreadCount`, `POST /api/v1/notifications/read`) für die Glocke (INT-34). (2) Storniert
  ein Admin eine fremde Buchung, wird die Person benachrichtigt; die eigene Stornierung nicht. (3) Der Hinweis
  „Buchung beendet“ kommt beim regulären Ende für jede Zugangsart, beim vorzeitigen Auschecken nur bei KEYBOX
  („Schlüssel zurücklegen“). Push wird nicht wiederholt; ungültige Subscriptions (404/410) werden gelöscht. Ohne
  VAPID-Schlüssel gibt es nur In-App. Gesendet wird mit eigenem HTTP-Client und Zeitlimits; von
  `nl.martijndwars:web-push` werden nur Verschlüsselung und VAPID-Signatur genutzt (deren `send` wartet ohne
  Zeitlimit).
- **Zutritt je Zugangsart: Boxcode pro Raum vom Admin, Tür-PIN pro Buchung vom System (INT-35, 28.10.2026,
  Josef; nimmt ADR-016 an).** KEYBOX ist eine analoge Schlüsselbox: Ein Code pro Raum ginge pro Buchung nur, wenn
  zwischen zwei Buchungen jemand die Box umstellt. Deshalb hinterlegt der Admin in der Raumverwaltung den Code, der
  gerade an der Box eingestellt ist (genau 4 Ziffern), und trägt ihn neu ein, wenn er die Box von Zeit zu Zeit
  umstellt; das System erzeugt bei KEYBOX keinen Code und kann ihn nicht ungültig machen, es zeigt ihn nur der
  buchenden Person, solange ihre Buchung aktiv ist. DIGITAL: Das System erzeugt pro Buchung einen 6-stelligen PIN
  (`SecureRandom`), übergibt ihn nach dem Commit über `DoorSystemGateway` an das Türsystem und macht ihn mit dem
  Ende der Buchung ungültig (Flag `booking.door_pin_valid`, CANCELLED/RELEASED/COMPLETED). Boxcode und Tür-PIN
  werden mit AES-256-GCM verschlüsselt gespeichert (`APP_ENCRYPTION_KEY`, Base64, 32 Byte); ohne Schlüssel startet
  das Backend nur in den Profilen `dev`, `demo` und `test` (fester, öffentlich bekannter Entwicklungsschlüssel mit
  Warnung). Die Zutrittsinfo einer Buchung liefert `GET /api/v1/bookings/{id}` nur der buchenden Person (auch
  Admins nicht); `POST /bookings` bleibt ohne Zutritt.
- **Zugangsart ändern bei bestehenden Buchungen (INT-96, 29.10.2026, Josef).** Der Admin darf die Zugangsart eines
  Raums auch mit aktiven Buchungen ändern; das System zieht die Tür-PINs in derselben Transaktion nach (Ereignis
  `RoomAccessTypeChanged`, Sperre `RoomBookingLock` wie beim Buchen). Weg von DIGITAL: Die PINs aller noch nicht
  abgeschlossenen Buchungen gelten nicht mehr und werden nach dem Commit am Türsystem gelöscht. Hin zu DIGITAL: Jede
  Buchung, die den Raum noch blockiert (auch eingecheckt), bekommt einen neuen PIN, der ans Türsystem geht. Die
  Personen mit aktiven Buchungen bekommen bei jedem Wechsel einen Hinweis `ACCESS_CHANGED` (Push und In-App, ohne
  Code; den gibt es nur unter „Meine Buchungen“). Verworfen: Wechsel mit aktiven Buchungen sperren (409).
- **Statistik: Kennzahlen und CSV (INT-39, 29.10.2026, Josef).** `GET /api/v1/admin/stats` und
  `/api/v1/admin/stats/export.csv` (nur ADMIN), Parameter `from`/`to` als Kalendertage in Europe/Vienna
  (`to` inklusive, Standard: letzte 30 Tage, höchstens 366 Tage), `granularity` day|week|month, `building`. Der
  Zeitraum endet spätestens jetzt (rückblickend). (1) **Auslastung** = belegte Zeit (Status OCCUPIED aus
  `room_state_event`) geschnitten mit der Öffnungszeit, in % der Öffnungszeit; zusätzlich „gebucht %“ aus `booking`.
  Es gelten die heutigen Öffnungszeiten (keine Historie); Räume ohne Öffnungszeit haben keinen Prozentwert und fehlen
  in Top/Flop. (2) **Gezählte Buchungen** (Anzahl, gebuchte Stunden, Ø Dauer, Zeitreihe nach Beginn): alle außer
  CANCELLED. (3) **Ghost-Rate** = No-Shows / entschiedene Buchungen; No-Show = RELEASED oder RESERVED mit abgelaufener
  Frist, entschieden = No-Show, CHECKED_IN, COMPLETED. (4) **Stoßzeiten** = belegte Zeit (OCCUPIED) je Wochentag ×
  Stunde in Ortszeit, auch außerhalb der Öffnungszeit, plus Ø gleichzeitig belegte Räume. (5) **Top/Flop** je 5 Räume
  nach Auslastung. (6) **CSV** eine Datei für deutsches Excel: Abschnitte untereinander, `;`, Dezimalkomma, UTF-8 mit
  BOM, Formelschutz für Text. Deaktivierte Räume zählen mit, wenn sie im Zeitraum Buchungen hatten.
- **Türsystem-Simulator und PIN-Hinweis (INT-36, 01.11.2026, Julian; Vorschlag der KI, im Review
  bestätigen).** `POST /api/v1/admin/simulator/door-entry` `{roomId, pin}` (nur ADMIN) spielt die PIN-Eingabe
  an der Tür eines DIGITAL-Raums nach; geprüft und eingecheckt wird über `SimulatedDoorSystem` und
  `CheckInService.checkIn(id, DOOR_SYSTEM)`, ohne eigene Regeln. Angenommen: 200 mit Buchung (Name der Person,
  Zeiten, Check-in; ohne PIN und E-Mail). Abgelehnt: Problem Details mit `code`: 422 `PIN_INVALID` („PIN
  ungültig“), 409 `CHECKIN_NOT_OPEN` („zu früh“), 410 `CHECKIN_EXPIRED` („Frist abgelaufen“, wie beim Check-in
  in der App auch nach der Freigabe, solange der Zeitraum der Buchung läuft; die Tür selbst kennt den PIN dann
  nicht mehr), 409 `NO_DOOR_SYSTEM`, 404 `ROOM_NOT_FOUND`, 404 `SIMULATOR_DISABLED`. Der Schalter heißt
  `devices.door-simulator.enabled` (Standard true) statt `devices.simulation.enabled` aus der Story: den
  globalen Schalter hat INT-37 bewusst entfernt (ADR-017), der neue gilt nur für diesen Endpunkt. Jede Eingabe
  an einer Tür steht im Ereignislog (`PIN_ACCEPTED`/`PIN_REJECTED`, ohne Grund); die Seite zeigt die letzten 20
  Einträge des Raums aus `GET /api/v1/admin/devices/events`. Den Toast „PIN … für Raum … an Tür-System übergeben
  (Simulation)“ zeigt das Frontend nach dem Buchen, sobald `GET /bookings/me` den PIN liefert; das Ereignis
  `DoorPinProvisioned` erreicht das Frontend nicht (kein Push, keine In-App-Nachricht). Verworfen: Ablehnung als
  200 mit Ergebnis, eigener Endpunkt fürs Log.
- **Standort als Header `X-Simulated-Location` statt Feld `networkBuildingId` (INT-29, 05.11.2026; so in
  Linear INT-29 vorgegeben).** Das Frontend schickt den simulierten Standort aus dem Standort-Dialog als
  `building:<id>` oder `remote`; fehlt der Header, gilt `remote` (Entscheidung „Standort nur über das MCI-Netz“
  oben). `POST /bookings` rechnet damit den Mindestvorlauf (Gehzeit nur im Gebäude des Raums); der Buchungsdialog
  und die Zeitpläne nennen den frühesten Beginn und den Grund. Im Betrieb ersetzt die Erkennung über IP-Bereiche
  den Header (Ausblick, ADR-006).
  **Vorschlag der KI, noch offen (Julian/Josef bestätigen, TASKS.md INT-29, Annahme 4):** ein ungültiger, leerer
  oder groß geschriebener Header ist 400 an `errors.X-Simulated-Location`, auch wenn das Body-Feld gültig wäre;
  das Feld `networkBuildingId` im Body zählt nur noch ohne Header (Rückfall, damit die Integrationstests von
  INT-24 unverändert laufen) und wird später entfernt; der Header geht an jede Anfrage, nicht nur an
  `POST /bookings`. So ist es umgesetzt; wer es anders will, ändert es hier und in `booking/SimulatedLocation`.
- **Alternativvorschläge bei Konflikt (INT-25, 07.11.2026; so in Linear INT-25 vorgegeben).** Eine 409
  `ROOM_TAKEN` oder `LIMIT_REACHED` von `POST /bookings` trägt die Property `alternatives` mit drei Gruppen zu je
  höchstens 3 Vorschlägen: `sameRoom` (gleicher Raum, gleiche Dauer, selber Tag), `otherRooms` (selbes Gebäude, gleiche
  Tags, Plätze ±2, nach Gehzeit), `largerRooms` (größere Räume im selben Gebäude); beim Limit sind die Raumgruppen leer
  (das Limit gilt zur Wunschzeit in jedem Raum). `GET /api/v1/bookings/alternatives?roomId=&start=&end=` liefert
  dieselbe Form für die Vorschau im Buchungsdialog. Jeder Vorschlag besteht die Regeln von `POST /bookings`
  (Öffnungszeit, Student-Flag, aktive Räume, Limit, 30 Tage, Mindestvorlauf vom Standort im Header); die Regeln stehen
  dafür einmal in `booking/BookingRules`. Kandidaten als native SQL (`AlternativesRepository`), Auswahl in Java
  (`AlternativeSelection`). Die 409 bekommt ihre Vorschläge im Controller nach dem Rollback der abgelehnten Buchung.
  **Vorschlag der KI, noch offen (Team bestätigen, TASKS.md INT-25, Annahmen):** (b) „gleiche Tags“ heißt mindestens
  die Tags des Wunschraums; (c) „größer“ heißt mehr Plätze als der Wunschraum und nicht schon ähnlich nach (b), Tags
  egal, der kleinste zuerst (so steht kein Raum in (b) und (c), und keiner mit mehr Plätzen fehlt); jeder Raumvorschlag
  nennt in `missingTags` die Tags des Wunschraums, die ihm fehlen; (a) die Fenster, die der Wunschzeit am nächsten
  liegen, davor oder danach; `GET` antwortet 400 nur für eine Wunschzeit, die keine Buchung sein kann (Ende, Raster,
  Dauer), nicht bei Vorlauf, Öffnungszeit oder 30 Tagen; nach dem Wechsel in einen vorgeschlagenen Raum führt
  „Zurück zu …“ in den vorigen Raum. Geändert in der Prüfung (07.11.): (c) vorher „mehr als 2 Plätze mehr“ (ein Raum
  mit 1 bis 2 Plätzen mehr ohne die Tags stand in keiner Gruppe), die 409 `LIMIT_REACHED` vorher ohne Vorschläge.

- **Licht von Hand schalten und KNX-Body mit Länge (INT-101, 26.11.2026, Josef; Einzelheiten Vorschlag der
  KI).** (1) Wie die Lüftung darf die eingecheckte buchende Person während ihrer Buchung auch das Licht schalten:
  `POST /api/v1/rooms/{id}/devices/light` `{on}`, gleiche Regeln und Fehler wie `…/ventilation` (403 für alle
  anderen, auch Admins; 409 ohne Steuerung oder ohne eingecheckte Buchung), `RoomDevicesResponse.lightOverridable`.
  Check-in schaltet weiter alles an, die Wahl gilt bis zum Ende der Nutzung, dann schaltet das System das Licht
  sofort aus (kein Nachlauf); die Tür schaltet nur das System. Im Ereignislog als `LIGHT ON/OFF` mit Auslöser
  `USER`. (2) `KnxLightAdapter` schickt `{"value": 0|1}` als fertige Bytes mit `Content-Length`; vorher ging der
  Body als Stream mit `Transfer-Encoding: chunked` hinaus, Pythons `http.server` auf dem Pi las 0 Bytes und
  antwortete 400 „value muss 0 oder 1 sein“. Das Pi-Projekt bleibt unverändert.

- **ADR-011 bis 015 und 017 bis 020 angenommen (INT-54, 08.12.2026, Maksym, zur Abgabe).** Gestaltung „Leitsystem“,
  Token im sessionStorage, Wiener Zeit, öffentliche Türanzeige, E2E gegen Docker Compose, Geräte hinter Port/Adapter,
  Kalender-Abo per geheimem Link, Token gegen den Kontostand prüfen, Serienbuchungen: alle so umgesetzt und auf `main`,
  bisher ohne festgehaltenen Teamentscheid. Inhalt unverändert; der CI-Workflow aus ADR-015 (`docs/ci/e2e.yml`) ist
  nicht aktiv.

## Offene Fragen

- Beim Auftraggeber (Termin Mitte Oktober): Netzwerk-Regel in der simulierten Form
  akzeptabel? 5-Minuten-Fenster fix oder 10 Minuten erlaubt?
- Im Team (INT-41, Vorschlag der KI, umgesetzt, siehe TASKS.md und ADR-018): Kalender-Abo über einen geheimen
  Link ohne Anmeldung (`GET /api/v1/bookings/me.ics?token=…`, nur Hash gespeichert, ein Link pro Person) als zweiter
  Endpunkt ohne JWT; Admins dürfen fremde Buchungen als `.ics` laden, andere bekommen 403 wie bei den übrigen
  Buchungs-Endpunkten (nicht 404); stornierte und freigegebene Buchungen stehen 30 Tage im Abo als abgesagt.
- Im Team (INT-41, nach der Prüfung vom 07.11.): (1) Stornierte und freigegebene Buchungen im Abo als
  `STATUS:CANCELLED` lassen (so verlangt; ob Outlook, Google und Apple sie dann ausblenden oder durchgestrichen
  zeigen, prüft Julian mit Kriterium 3) oder ganz weglassen (ein Abo ist ein vollständiger Stand, alle drei
  Kalender löschen dann, was fehlt)? Bis dahin sagt die App „verschwinden oder stehen dort als ‚Storniert‘“.
  (2) Deaktiviertes Konto: Das Abo ruht nur (404, die Zeile bleibt, nach dem Reaktivieren gilt der Link wieder).
  Soll INT-14 beim Deaktivieren die Zeile in `calendar_feed` löschen, wie beim Passwortwechsel zu klären?
  (3) UID der Termine fest `buchung-<id>@raumbuchung.mci.edu`, unabhängig von `APP_PUBLIC_URL`: passt der Name?
- ~~Im Team: Länge des Boxcodes (KEYBOX).~~ Entschieden: genau 4 Ziffern (INT-35, Josef, 28.10.2026).
- ~~Im Team: Zutritt im echten Betrieb, PIN pro Raum oder pro Buchung.~~ Entschieden: Boxcode pro Raum
  vom Admin gepflegt, Tür-PIN pro Buchung (INT-35, Josef, 28.10.2026, siehe „Getroffene Entscheidungen“,
  ADR-016 angenommen).
- Im Team (INT-14, Vorschläge von Julian mit KI, umgesetzt, Details in TASKS.md und ADR-019):
  (1) Ein Login-Token gilt nur, solange das Konto aktiv ist, Rolle und Passwort dieselben sind wie
  beim Anmelden und seither keine Änderung die Sitzungen beendet hat (Sitzungsstand, Spalte
  `session_version`, Migration V8); sonst 401 (Prüfung im `JwtDecoder`, Stand je Konto 30 s
  gemerkt). Eine neue Rolle gilt damit sofort, über eine neue Anmeldung; ein beendetes Token gilt
  auch nach dem Wiederaktivieren nicht wieder. (2) Deaktivieren storniert die laufenden und künftigen
  Buchungen der Person (PINs ungültig, Räume frei), statt es wie bei Räumen mit 409 zu verweigern.
  (3) Passwortregel: mindestens 10 Zeichen, höchstens 72 Byte, nicht die E-Mail oder ihr Teil vor dem
  @, keine Pflicht zu Ziffern oder Sonderzeichen; gilt nur für neue Passwörter (das Demo-Passwort ist
  kürzer). (4) Passwort vergessen: Der Admin setzt ein neues, einen Ablauf per E-Mail gibt es nicht.
  (5) Ein Admin darf die E-Mail eines Kontos ändern (sie ist die Anmeldung).
- Im Team (INT-14, aus der Prüfung): (1) Das Formular „Konto bearbeiten“ speichert wie alle Sheets
  der Verwaltung nach „wer zuletzt speichert, gewinnt“: Ändern zwei Admins dasselbe Konto
  gleichzeitig, überschreibt der zweite Name, E-Mail und Rolle des ersten (den Status nicht mehr,
  der geht nur über `POST …/deactivate` und `…/activate`). Optimistische Sperre (`@Version`, 409
  „inzwischen geändert“) für alle Formulare der Verwaltung einführen? (2) Die Unternavigation der
  Verwaltung bricht mit „Nutzer“ am Handy auf jeder Breite in zwei Zeilen um. Nach #42 und #43
  (INT-36, INT-38) hat sie sechs Einträge (Gebäude & Räume, Tags, Alle Buchungen,
  Türsystem-Simulator, Ereignislog, Nutzer), im Probe-Merge gemessen 4 Zeilen bei 320 px, 2 bei
  375 px, eine erst ab 768 px: am Handy waagrecht scrollbar machen (ein Tab-Stopp je Link, aktuelle
  Seite ins Bild) oder kürzere Namen? (3) ~~Header am Handy: Von 320 bis 359 px fehlt jetzt die Uhrzeit, damit
  der Titel neben „Konto“ und „Abmelden“ nicht im Wort umbricht; mit Standort (INT-29) und Glocke
  (INT-34) reicht der Platz auch darüber nicht mehr.~~ Vorschlag umgesetzt (KI, 07.11.2026, Julian hat
  ihn in Auftrag gegeben), Team bestätigt im Review: Rechts im Header stehen Standort (ab 768 px),
  Glocke und Konto, in dieser Reihenfolge; „Abmelden“ ist auf die Seite „Konto“ umgezogen (Randspalte
  des Titels). Am Handy stehen neben dem Titel nur Uhr (ab 360 px), Glocke und Konto; der Standort
  fragt dort weiter nach dem Anmelden und lässt sich auf „Konto“ und im Buchungsdialog ändern.
  Begründung (gemessen im Probe-Merge aller offenen Branches): Mit allen vier Teilen brach am Handy
  jeder Titel im Wort um („Buch|unge|n“), bei 320 px mit 150 % Schrift scrollte die Seite 50 bis
  101 px seitlich, bei 768 px lag „Abmelden“ bei Admins 100 px außerhalb, bei 1024 px war „Admin Demo“
  auf 0 px gekürzt. Danach auf 13 Breiten von 320 bis 1440 px für beide Rollen nichts davon (Zahlen
  in TASKS.md, INT-14). Abmelden braucht man selten, die Glocke und das Konto oft; ein Schritt mehr
  zum Abmelden kostet weniger als ein Titel, der im Wort bricht. Verworfen: ein Konto-Menü mit Konto
  und Abmelden (neue Menü-Komponente mit eigenem Tastatur- und Screenreader-Muster, ein Tipp mehr
  auch zum Konto), Konto als Tab in der Tab-Leiste (nur am Handy, bei Admins fünf Tabs; der Header
  ab 768 px wäre damit nicht gelöst), Titel am Handy in einer eigenen Zeile unter dem Header (rund
  40 px weniger Inhalt auf jeder Seite; umgesetzt nur bei vergrößerter Schrift: bei 320 px ab 104 %,
  bei 375 px ab 122 %, bei 412 px ab 134 %).
- Im Team (INT-14, aus der Prüfung des Headers, 07.11.): (1) Bei 200 % Schrift nehmen am Handy der
  Header (184 px bei 320 px, Titel in eigener Zeile) und die Tab-Leiste (128 bis 145 px) zusammen
  fast die Hälfte der Höhe ein. Den Header bei großer Schrift mitscrollen lassen statt fest oben,
  damit mehr Inhalt sichtbar bleibt? Umgesetzt ist nur, dass nichts mehr darunter verschwindet
  (gemessene Höhe `--header-block` für `scroll-padding-top` und Toasts). (2) Am Handy zeigt außer
  „Konto“ und dem Buchungsdialog nichts den Standort; der Standort-Dialog sagt jetzt, wo man ihn
  später ändert. Reicht das, oder soll am Handy ein sichtbares Zeichen den Standort zeigen?
- Im Team (INT-53, Seitenbudget des Manuals, 08.11.): Mit allen offenen Branches hat das PDF 22
  Seiten (dritter Probe-Merge am 08.11., mit INT-94; Grenze 20, Vorgabe INT-53), obwohl INT-14
  gekürzt und das Layout knapper gesetzt ist; nach dem Freeze ersetzen fünf bis sechs Bilder die
  Platzhalter. Bilder kleiner (`MM_PER_PX`), weniger oder kleinere Ausschnitte, Texte kürzen oder
  die Grenze anheben? Zahlen in TASKS.md bei INT-53.
- Im Team (Julian, Josef): Standort-Header `X-Simulated-Location` bei ungültigem oder leerem Wert 400 statt
  stiller Rückfall, Feld `networkBuildingId` als Rückfall bis zum Entfernen, Header an jeder Anfrage (Vorschlag
  der KI, umgesetzt in INT-29, siehe „Getroffene Entscheidungen“).
- Im Team (Julian, Josef): Alternativvorschläge (INT-25): (b) mindestens die Tags statt genau dieselben; (c) jeder
  Raum mit mehr Plätzen, der nicht unter (b) steht, Tags egal, mit den fehlenden Tags (`missingTags`, neues Feld), oder
  soll (c) die Tags verlangen; 400 der Vorschau nur bei unmöglicher Wunschzeit; „Zurück zu …“ nach dem Raumwechsel
  (Vorschlag der KI, umgesetzt in INT-25, siehe „Getroffene Entscheidungen“).
- Im Team (für Präsentation und Bericht, INT-91): Gründe festhalten, die nirgends stehen. (1) Feste
  Limits (2 gleichzeitig, 240 Minuten, 30 Tage); (2) eigene Benutzertabelle statt Keycloak aus der
  Analyse (ADR-008); (3) Admins stornieren auch eingecheckte Buchungen; (4) Wechsel der Zugangsart
  trotz Buchungen (INT-96); (5) Stornieren bis zum Ende und vorzeitiges Auschecken (INT-26); (6)
  Polling statt SSE (ADR-007); (7) Ausstattung als feste Felder plus Tags. In
  `docs/diagrams/entscheidungen.md` steht dort ein vermuteter Grund mit „vom Team noch zu bestätigen“.
- Im Team (INT-91, Weg des PINs): Der verschlüsselte Tür-PIN bleibt nach dem Ende einer Buchung in
  `booking.door_pin_encrypted` stehen (nur `door_pin_valid` wird false, V5__door_pin.sql: „damit das
  Türsystem ihn widerrufen kann“). Wann wird er gelöscht: beim Ende, nach einer Frist oder mit der
  Anonymisierung nach 12 Monaten (INT-48)? Die Diagramme sagen bisher „bleibt verschlüsselt
  gespeichert, gilt nicht mehr“.
- Im Team (INT-91, Sonderfall „Raum für Studierende gesperrt“): Eine Studentin mit bestehender
  Buchung in einem Raum, dessen Freigabe der Admin entfernt hat, kann weiter einchecken und
  stornieren, sieht aber die Raumseite nicht mehr („Diesen Raum gibt es nicht“, 404 in
  `RoomService.getVisible`) und mit INT-38 auch das Gerätepanel nicht (404 in
  `DeviceService.visibleRoom`). So lassen, oder den Raum für die eigene laufende Buchung zeigen?
- Im Team (INT-93/INT-94, Entwurf von Julian mit KI vom 08.11.2026, ADR-020, Einzelheiten in
  `docs/serienbuchungen.md`; Backend so umgesetzt in INT-93, Oberfläche in INT-94): (1) Datenmodell bestätigen: Tabelle `booking_series` als Plan
  (Raum, Person, Rhythmus, erster Termin, Dauer, `until_date`, Status `ACTIVE`/`CANCELLED`/`AUTO_CANCELLED`,
  `ended_at`), jeder gebuchte Termin eine normale Buchung mit `booking.series_id`, keine Zeile für übersprungene
  Termine, `user_id` in jedem Status anonymisierbar (in der Prüfung am 08.11. ohne Constraint „aktive Serie braucht
  eine Person“, weil eine Serie, die von selbst endet, `ACTIVE` bleibt); Migration V9 nach V7 (INT-41) und V8
  (INT-14). (2) „Höchstens 16 Wochen ab dem ersten Termin“ heißt
  höchstens 16 wöchentliche bzw. 8 vierzehntägige Termine (Enddatum spätestens am 112. Tag), nicht 17. (3) Der erste
  Termin muss wie jede Buchung in den 30 Tagen liegen, nur die folgenden dürfen weiter weg. (4) Auto-Storno: Ein
  stornierter Termin zwischen zwei verpassten unterbricht die Folge nicht, außer es war vorher jemand eingecheckt
  (ein Check-in unterbricht immer, auch wenn der Termin danach storniert wurde; ergänzt in der Prüfung am 08.11.).
  (5) Die Vorschläge je belegtem Termin sind
  nur ein Hinweis; ein Ersatztermin wird einzeln gebucht und gehört nicht zur Serie. (6) Deaktiviert ein Admin ein
  Konto (INT-14), werden dessen Termine einzeln storniert, mit je einem Hinweis, und die Serie bleibt `ACTIVE`: so
  lassen, oder die Serie `CANCELLED` setzen und einen Hinweis für die ganze Serie schicken? (Was API und „Meine
  Buchungen“ dann zeigen, im Probe-Merge nachgestellt: `docs/serienbuchungen.md` 8, Punkt 8.) (7) Ändert die Verwaltung
  die Zugangsart eines Raums (INT-96), bekommt jeder aktive Termin einer Serie einen eigenen Hinweis `ACCESS_CHANGED`
  (16 Termine, 16 Hinweise mit Push): so lassen (wie bei mehreren Einzelbuchungen), oder ein Hinweis je Person und
  Raum? (8) Unter „Meine Buchungen“ sagt jeder Termin einer automatisch stornierten Serie „Serie storniert: zweimal
  kein Check-in“, weil die API nicht unterscheidet, welche Termine das Auto-Storno und welche vorher die Person
  storniert hat: reicht das, oder soll das Backend die vom Auto-Storno stornierten Termine markieren? (9) Die
  Oberfläche kennt nur 16 Wochen (Spiegel in `booking/rules.ts` wie alle Regeln, die API liefert sie nicht). Steht
  `BOOKING_SERIES_MAX_WEEKS` im Betrieb auf weniger (nachgestellt mit 12), beginnt jede neue Serie mit dem Fehler des
  Servers an „Bis“, und innerhalb der Grenze nennt der Hinweis am Feld weiter 16 Wochen
  (`docs/serienbuchungen.md` 6.1): Wert fest bei 16 lassen, oder liefert die API die Grenze (etwa in der Vorschau)?
  (10) Manual (INT-53): Mit allen offenen Branches hat das PDF ohne INT-94 21, mit INT-94 22 Seiten (Grenze 20); der
  Abschnitt „Jede Woche denselben Raum (Serie)“ ist rund 35 mm hoch, am Ende von „Für alle“ passen ohne ihn noch
  8 mm, 11 mm nicht mehr. Als zwei Zeilen unter „Gut zu wissen“ bliebe es bei 21 (gemessen), dann ohne Terminliste,
  Schild und Stornieren. Zusammen mit der Frage zum Seitenbudget (INT-53, kommt mit INT-14) entscheiden.

## Funktionsumfang nach Priorität

**Must (bis 04.12.):** Login und Rollen; Admin-Verwaltung Gebäude/Stockwerke/Räume/Tags inkl.
Zugangsart und Student-Flag; Raumsuche mit Filter; Timeline pro Raum; Buchung mit Konfliktprüfung
und Alternativen; Spontanbuchung; Stornieren; Check-in (Button + Türsystem-Simulator), Countdown,
vorzeitiges Auschecken; Serienbuchungen mit Auto-Storno; Auto-Freigabe; Web-Push-Erinnerungen; Zutrittsinfo je Zugangsart;
Geräte-Simulation mit Ereignislog und Übersteuerung von Licht und Lüftung; Statistik; Gehzeit; PWA; WCAG.

**Should:** SSE statt Polling; ICS-Export; Kiosk-Seite; CSV-Export der Statistik.

**Could:** Stockwerksplan; Grundriss-Upload.

**Ausblick (nur Bericht):** MCI-SSO (Entra ID), echte Tür-/Geräteanbindung (Nuki, Salto, KNX),
IP-basierte Netzwerk-Erkennung, Outlook-/Google-Kalender-Sync.

## Roadmap

Wochensprints, jeder Schritt eigenständig testbar, als eigener Merge Request.

| Sprint | Zeitraum | Ziel |
|---|---|---|
| 1 | 06.–12.10. | Setup: Repo, Docker Compose, Spring-/Vite-Skeleton, CI, Flyway-Grundschema, Seed-Daten (MCI-Gebäude), Login, PWA-Grundgerüst |
| 2 | 13.–14.10. | Admin-CRUD Gebäude/Räume/Tags, Raumliste mit Filter. **Zwischenstand 14.10.** |
| 3 | 15.–25.10. | Buchungslogik, Constraint, Alternativen, Timeline, Spontanbuchung, Stornieren |
| 4 | 26.10.–01.11. | Check-in, Countdown, Auto-Freigabe, Statusberechnung, Türsystem-Simulator, Web Push. Sprechstunde 27.10. |
| 5 | 02.–08.11. | Zugangsarten (PIN/Boxcode/Hinweise), Geräte-Simulation, Lüftungs-Übersteuerung, Ereignislog, Netzwerk-Pop-up |
| 6 | 09.–15.11. | Statistik-Dashboard, Gehzeit, "Meine Buchungen", Should-Funktionen |
| 7 | 16.–22.11. | WCAG-Durchgang, Usability-Test, Bugfixing. **Feature-Freeze 22.11.** |
| 8 | 23.–30.11. | Präsentation (Storyline, Demo-Skript, Fallback-Video), Lasttest, Manual-Entwurf. Sprechstunde 01.12. |
| – | 04.12. | **Abschlusspräsentation** |
| 9–10 | 05.–18.12. | Technischer Bericht, Manual, Erweiterungskapitel. **Abgabe 18.12.** |

## Hinweise für die Zusammenarbeit

- Bei architektonischen Entscheidungen (z. B. wie Zutritt/Geräte real angebunden würden)
  vorher Rückfrage im Team; Entscheidung hier eintragen.
- Jede Story als eigener Branch und Merge Request; Review durch eine zweite Person freiwillig
  (siehe Entscheidung vom 25.10.2026).
- `main` ist immer lauffähig (`docker compose up` startet alles).
- Keine Secrets im Repo; `.env.example` pflegen.
- `TASKS.md` und `SESSIONS.md` werden in jeder Sitzung gepflegt (siehe „Pflicht für jede
  Arbeitssitzung“). `SESSIONS.md` ist per `.gitattributes` mit `merge=union` versehen, damit
  gleichzeitige Einträge mehrerer Personen nicht zu Merge-Konflikten führen.
- KI-generierter Code wird wie fremder Code behandelt: lesen, verstehen, testen, erst dann
  committen. Im Portfolio wird die KI-Nutzung offen ausgewiesen; `SESSIONS.md` ist die Grundlage.
- README enthält Installation, Konfiguration und Start, weil sie Teil des Portfolios ist.