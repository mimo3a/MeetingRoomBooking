# ADR-001: Modularer Monolith mit Spring Boot

- **Status:** Angenommen
- **Datum:** 04.10.2026 (in CLAUDE.md eingetragen, PR #1; vorgeschlagen im Analyse-PDF vom 03.10.2026)
- **Story:** INT-7 (Umsetzung des Gerüsts)
- **Entschieden von:** Team

## Kontext

Fünf Personen haben rund acht Wochen bis zur Abschlusspräsentation am 04.12.2026. Bewertet werden
unter anderem „Umsetzbarkeit/Kosten“ und „Skalierbarkeit“ (PDF S. 2). Das Team kennt Spring Boot
und React aus dem Ticket-System-Projekt, dem Bugtracker (PDF S. 10, CLAUDE.md). Die Fachlichkeit zerfällt in klar trennbare
Teile (Räume, Buchungen, Status, Geräte, Benachrichtigungen, Statistik), und die Geräte sollen
später gegen echte Hardware tauschbar sein (Kapitel „Erweiterung“ im Bericht, CLAUDE.md).

## Entscheidung

Ein Backend-Artefakt (Spring Boot 3.x, Java 21, Maven) mit Packages nach Fachlichkeit unter
`at.mci.meetingroombooking`: `identity`, `facility`, `booking`, `roomstate`, `devices`,
`notification`, `analytics`, dazu `config`. Module sprechen über Spring Application Events
(`BookingCreated`, `CheckedIn`, `BookingReleased`, `RoomStateChanged`); Tür, Licht und Lüftung
stehen hinter Interfaces in `devices`. Das Backend ist zustandslos (JWT), Jobs laufen mit ShedLock,
damit mehrere Instanzen hinter einem Load Balancer möglich bleiben.

## Alternativen

| Alternative                                                     | Warum nicht                                                                                                                                                       |
| --------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Microservices                                                   | Zeit fließt in Infrastruktur statt in Funktionen; zu viel für 5–6 Personen und acht Wochen (PDF Kap. 9.1).                                                        |
| Packages nach Schichten (`controller`, `service`, `repository`) | In den Quellen nicht diskutiert. Einschätzung: Die fachlichen Grenzen wären im Code nicht sichtbar, ein späterer Geräte-Adapter müsste quer durch alle Schichten. |
| Anderes Framework (NestJS, Django)                              | Weniger Teamerfahrung bzw. kein Java-Bezug (PDF S. 10).                                                                                                           |

## Konsequenzen

- **Positiv:** Ein Build, ein Container, ein `docker compose up` (INT-6). Transaktionen über
  Module hinweg ohne verteilte Konsistenz. Horizontal skalierbar, weil zustandslos.
- **Negativ:** Die Modulgrenzen sind nur Konvention, nichts prüft sie (kein Spring Modulith, kein
  ArchUnit in `backend/pom.xml`). Schon jetzt hängen `facility` und `roomstate` gegenseitig
  voneinander ab (`facility/RoomResponse.java` und `facility/RoomSearchRepository.java` nutzen
  `roomstate.RoomState`, `roomstate/RoomStateEvent.java` nutzt `facility.Room`); der Raumstatus
  wird als SQL in `facility/RoomSearchRepository.java` berechnet, nicht in `roomstate`; `booking`
  ruft Services aus `facility` direkt auf (`booking/DisplayService.java` → `RoomService`). Ein
  Fehler in einem Modul kann das ganze Backend stoppen.
- **Umgesetzt:** Packages mit `package-info.java` (INT-7); Fachcode in `identity` (Login),
  `facility` (Verwaltung, Suche), `booking` (Timeline, Türanzeige); in `roomstate` und `devices` nur
  Entities; `notification` und `analytics` leer. Application Events gibt es noch nicht (kommen mit
  INT-24, INT-30, INT-31). Das Modul `requests` aus dem PDF entfällt, weil es im MVP kein Postfach
  gibt (CLAUDE.md, „Getroffene Entscheidungen“).
- **Offen:** Vorschlag: Modulgrenzen mit einem Test prüfen (ArchUnit oder Spring Modulith), eigene
  Story; die gegenseitige Abhängigkeit `facility` ↔ `roomstate` dabei auflösen.

## Quellen

- [CLAUDE.md](../../CLAUDE.md), „Architektur“ und „Tech-Stack“ (seit Commit 1dcbc04 „CLAUDE.md mit
  Team-Entscheidungen aktualisieren“, gemergt als PR #1 am 04.10.2026)
- `docs/MCI_Raumbuchung_Analyse_und_Vorschlag.pdf`, S. 2 (Bewertung), S. 10 (Tech-Stack), S. 11–12
  (Kap. 9.1 Architekturstil, Module)
- [SESSIONS.md](../../SESSIONS.md), 2026-10-04 · Maksym (CLAUDE.md mit allen Team-Entscheidungen,
  PR #1) und 2026-10-08 · Maksym · INT-7
- [TASKS.md](../../TASKS.md), INT-7; Linear
  [INT-7](https://linear.app/integratives-gesamtprojekt/issue/INT-7)
- Code: `backend/src/main/java/at/mci/meetingroombooking/*/package-info.java`, `backend/pom.xml`,
  `config/SchedulingConfig.java`, `config/SecurityConfig.java` (zustandslos)
