# Architecture Decision Records (ADRs)

Hier steht, **warum** das System so gebaut ist, wie es ist: eine Datei pro Entscheidung, eine Seite
lang, mit Kontext, Entscheidung, Alternativen, Konsequenzen und Quellen. Die ADRs sind die
Grundlage für den technischen Bericht (INT-52) und für Rückfragen im Review. Verbindlich für Scope
und Technik bleibt [CLAUDE.md](../../CLAUDE.md); ein ADR erklärt eine Entscheidung, es ersetzt den
Eintrag dort nicht.

Für Präsentation und Bericht gibt es eine Kurzfassung in einfacher Sprache (Entscheidung, Grund,
Folge): [Entscheidungen kurz erklärt](../diagrams/entscheidungen.md). Wie Buchung, Check-in und
Freigabe in der echten Welt ablaufen und wohin die Daten gehen, zeigen die
[Diagramme](../diagrams/README.md) (INT-91).

## Index

| Nr                                                     | Titel                                                              | Status        | Datum      |
| ------------------------------------------------------ | ------------------------------------------------------------------ | ------------- | ---------- |
| [ADR-001](adr-001-modularer-monolith.md)               | Modularer Monolith mit Spring Boot                                 | Angenommen    | 04.10.2026 |
| [ADR-002](adr-002-spring-data-jpa.md)                  | Spring Data JPA statt Spring Data JDBC, mit Leitplanken            | Angenommen    | 03.10.2026 |
| [ADR-003](adr-003-exclusion-constraint.md)             | Doppelbuchungsschutz per Exclusion Constraint                      | Angenommen    | 04.10.2026 |
| [ADR-004](adr-004-zugangsarten-hardwareunabhaengig.md) | Drei Zugangsarten und Hardware-Unabhängigkeit (mit Kostenrechnung) | Angenommen    | 03.10.2026 |
| [ADR-005](adr-005-check-in.md)                         | Check-in per App-Button und Türsystem, Fenster als Parameter       | Angenommen    | 03.10.2026 |
| [ADR-006](adr-006-netzwerk-regel.md)                   | Netzwerk-Regel simuliert, reale Umsetzung über IP-Bereiche         | Angenommen    | 03.10.2026 |
| [ADR-007](adr-007-polling-statt-sse.md)                | Polling statt SSE im MVP                                           | Angenommen    | 04.10.2026 |
| [ADR-008](adr-008-eigene-benutzertabelle.md)           | Eigene Benutzertabelle statt SSO, external_id vorbereitet          | Angenommen    | 04.10.2026 |
| [ADR-009](adr-009-pwa-web-push.md)                     | PWA mit Web Push statt nativer App                                 | Angenommen    | 03.10.2026 |
| [ADR-010](adr-010-timeline.md)                         | Timeline statt Stockwerksplan                                      | Angenommen    | 03.10.2026 |
| [ADR-011](adr-011-gestaltung-leitsystem.md)            | Gestaltung „Leitsystem“ mit MCI-Bezug, hell als Standard           | Angenommen    | 13.10.2026 |
| [ADR-012](adr-012-token-sessionstorage.md)             | Login-Token im sessionStorage                                      | Angenommen    | 13.10.2026 |
| [ADR-013](adr-013-wiener-zeit.md)                      | Alle Zeiten im Frontend fest in Europe/Vienna                      | Angenommen    | 16.10.2026 |
| [ADR-014](adr-014-oeffentliche-tueranzeige.md)         | Öffentlicher Endpunkt für die Türanzeige                           | Angenommen    | 15.10.2026 |
| [ADR-015](adr-015-e2e-gegen-docker-compose.md)         | E2E-Tests gegen Docker Compose, CI-Vorlage in docs/ci/e2e.yml      | Angenommen    | 15.10.2026 |
| [ADR-016](adr-016-schluesselsafe-mit-pin.md)           | Zutritt über Schlüsselsafe mit PIN                                 | Angenommen    | 28.10.2026 |
| [ADR-017](adr-017-geraete-hinter-port-adapter.md)      | Geräte hinter Port/Adapter mit Soll- und Ist-Zustand               | Angenommen    | 26.10.2026 |
| [ADR-018](adr-018-kalender-abo-geheimer-link.md)       | Kalender-Abo über einen geheimen Link statt Anmeldung              | Angenommen    | 07.11.2026 |
| [ADR-019](adr-019-token-gegen-konto-pruefen.md)        | Jedes Login-Token gegen den Stand des Kontos prüfen                | Angenommen    | 07.11.2026 |
| [ADR-020](adr-020-serienbuchungen.md)                  | Serienbuchungen als Plan mit einer normalen Buchung je Termin      | Angenommen    | 08.11.2026 |

ADR-001 bis ADR-010 halten fest, was am 03.10.2026 im Team abgesprochen (SESSIONS.md) und in der
Nacht darauf von Maksym in CLAUDE.md eingetragen wurde (PR #1, 04.10.). Sie wurden am 16.10.2026
nachträglich aufgeschrieben; wo eine Quelle keinen Grund nennt, steht das im ADR, und eigene
Einschätzungen sind als solche markiert. ADR-011 bis ADR-015 sind Entscheidungen aus der
Frontend-Arbeit vom 13. bis 16.10.2026, die noch niemand im Team bestätigt hat.

Am 21.10.2026 hat Julian offene Fragen beantwortet: ADR-006 hat dazu eine Klarstellung (Standort nur
über das MCI-Netz, ohne Wahl gilt „nicht im MCI-Netz“; Entscheidung und Status unverändert), ADR-016
hält seinen Vorschlag zum Zutritt fest (kein Teamentscheid, ADR-004 verweist darauf). Seine Antwort
„Admin darf stornieren“ bestätigt CLAUDE.md („Rollenmodell“) und Josefs INT-26 (Admins stornieren
jede aktive Buchung, auch fremde eingecheckte); dafür braucht es kein ADR.

ADR-020 (Serienbuchungen, INT-93/INT-94) ist ein Entwurf vom 08.11.2026, gegen den Backend und
Frontend gebaut werden.

## Belege für „Angenommen“

- **Teamabsprache vom 03.10.2026** (SESSIONS.md, Eintrag Maksym: „Team einigt sich auf: Spring
  Boot + JPA/Hibernate (Vorschlag Alex), React/TypeScript, PostgreSQL, drei Zugangsarten …, Check-in
  per App bzw. Türsystem, keine neue Hardware, Netzwerk-Regel als Pop-up-Simulation, Timeline als
  grafische Ansicht, echte Web-Push-Nachrichten“): ADR-002, ADR-004, ADR-005 (Check-in-Weg),
  ADR-006, ADR-009 (Web Push), ADR-010.
- **Nur CLAUDE.md:** ADR-001, ADR-003, ADR-007, ADR-008, dazu das 5-Minuten-Fenster in ADR-005 und
  die PWA in ADR-009. Maksym hat CLAUDE.md am 04.10. um 00:42 geändert (Commit 1dcbc04) und PR #1
  um 00:44 selbst gemergt (3e62eb8); ein Review ist nirgends festgehalten, der Branch-Schutz mit
  Pflicht-Genehmigung kam erst am 08.10. „Angenommen“ trotzdem, weil CLAUDE.md laut eigener Regel
  die einzige Quelle der Wahrheit ist, SESSIONS.md den Inhalt „alle Team-Entscheidungen“ nennt und
  andere seither darauf bauen (Polling in INT-21 von Josef, Raumsuche INT-19 von Oleksandr, CRUD
  INT-15 von Patrick). Im Review bestätigen; wer widerspricht, setzt das ADR auf „Vorgeschlagen“.

## Status

| Status                | Bedeutung                                                                                                                                                                                                                                                 |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Vorgeschlagen         | Jemand schlägt die Entscheidung vor oder hat sie schon umgesetzt, aber keine Quelle belegt einen Teamentscheid.                                                                                                                                           |
| Angenommen            | Eine Quelle belegt, dass das Team entschieden hat: Teamabsprache in SESSIONS.md, ausdrückliche Zustimmung im Review oder Eintrag in CLAUDE.md (dann im ADR sagen, wie der Eintrag zustande kam). Ein gemergter Pull Request mit Code allein reicht nicht. |
| Ersetzt durch ADR-NNN | Ein neueres ADR gilt. Das alte bleibt unverändert stehen, nur der Status ändert sich. So wird auch ein abgelehnter Vorschlag abgelöst.                                                                                                                    |

## Laufend pflegen

Entscheidungen werden während der Arbeit festgehalten, nicht am Ende rekonstruiert:

1. **Neue Entscheidung → neues ADR im selben Pull Request** wie der Code, der sie umsetzt. Betrifft
   sie Architektur, Datenmodell, API oder Scope, vorher im Team fragen (CLAUDE.md, „Während der
   Sitzung“).
2. [vorlage.md](vorlage.md) kopieren nach `adr-NNN-kurzname.md`, nächste freie Nummer aus dem
   Index (Nummern werden nie neu vergeben), alle Abschnitte füllen, eine Zeile im Index ergänzen.
   Eine Seite heißt: ausgedruckt passt das ADR auf ein A4-Blatt (10,5 pt, 2 cm Rand); lieber
   Quellen bündeln als Gründe oder Nachteile streichen.
3. Status zuerst „Vorgeschlagen“. Stimmt das Team zu, Status „Angenommen“, Datum und Ort der
   Zustimmung in „Quellen“ nennen und die Entscheidung in CLAUDE.md unter „Getroffene
   Entscheidungen“ eintragen.
4. Ein angenommenes ADR wird inhaltlich nicht mehr geändert. Ändert sich die Entscheidung: neues
   ADR schreiben, beim alten „Ersetzt durch ADR-NNN“ setzen. Tippfehler und tote Links darf man
   korrigieren; ein Nachtrag unter „Umgesetzt“ ist erlaubt, wenn Code dazukommt. Ebenso darf man
   offene Punkte nachführen und eine datierte Klarstellung mit Quelle ergänzen, die die Entscheidung
   nicht ändert (Beispiel ADR-006, 21.10.); damit es eine Seite bleibt, darf man dafür straffen,
   aber keine Aussage streichen.
5. Quellen immer angeben: CLAUDE.md, die beiden PDFs in `docs/`, README, TASKS.md, SESSIONS.md,
   Linear-Stories, Code mit Pfad. Was keine Quelle hat, als „Einschätzung“ oder „Annahme, mit Team
   klären“ kennzeichnen.

## Was als Nächstes ein ADR braucht

- **Türsystem hinter Port/Adapter** (`DoorSystemGateway`, INT-35/INT-36): `RoomDeviceController`
  steht seit 26.10. in ADR-017; das Türsystem (PIN übergeben, Zutritt melden) gibt es seit INT-35 als
  Interface mit Simulation, ein ADR dazu fehlt noch.
- **Lebensdauer der Sitzung** (Bug INT-72, WCAG 2.2.1): 20 Stunden oder Warnung mit Verlängerung.
- **Ort und Auslöser der CI** (INT-9): ändert den Status von ADR-015.
- **Check-in-Fenster 5 oder 10 Minuten** und **Netzwerk-Regel**: Antwort des Auftraggebers
  nachtragen (ADR-005, ADR-006). Bei ADR-006 steht seit 21.10. Julians Klarstellung; ob der
  Auftraggeber die Simulation akzeptiert, ist weiter nicht festgehalten.
- ~~**Zutritt im echten Betrieb** (INT-35)~~: ADR-016 am 28.10. angenommen (PIN pro Raum, vom Admin
  gepflegt).
