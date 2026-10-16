# ADR-001: Modularer Monolith mit Spring Boot

- **Status:** Angenommen (Beleg nur CLAUDE.md, siehe Index „Belege“)
- **Datum:** 04.10.2026 (Eintrag in CLAUDE.md, PR #1; Vorschlag im Analyse-PDF vom 03.10.)
- **Story:** INT-7 (Gerüst)
- **Entschieden von:** Team laut CLAUDE.md, eingetragen von Maksym

## Kontext

Fünf Personen haben rund acht Wochen bis zur Abschlusspräsentation am 04.12.2026; bewertet werden
u. a. „Umsetzbarkeit/Kosten“ und „Skalierbarkeit“ (PDF S. 2). Das Team kennt Spring Boot und React
aus dem Ticket-System-Projekt (PDF S. 10). Die Fachlichkeit zerfällt in trennbare Teile, und die
Geräte sollen später gegen echte Hardware tauschbar sein (CLAUDE.md, „Architektur“).

## Entscheidung

Ein Backend-Artefakt (Spring Boot 3.x, Java 21, Maven) mit Packages nach Fachlichkeit unter
`at.mci.meetingroombooking`: `identity`, `facility`, `booking`, `roomstate`, `devices`,
`notification`, `analytics`, dazu `config`. Module sprechen über Spring Application Events
(`BookingCreated`, `CheckedIn`, `BookingReleased`, `RoomStateChanged`); Tür, Licht und Lüftung
stehen hinter Interfaces in `devices`. Zustandslos (JWT) und Jobs mit ShedLock, damit mehrere
Instanzen hinter einem Load Balancer möglich bleiben.

## Alternativen

| Alternative                        | Warum nicht                                                                                                                   |
| ---------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Microservices                      | Zeit fließt in Infrastruktur statt in Funktionen; zu viel für 5–6 Personen und acht Wochen (PDF Kap. 9.1).                    |
| Packages nach Schichten            | Nicht in den Quellen. Einschätzung: fachliche Grenzen im Code unsichtbar, ein Geräte-Adapter ginge quer durch alle Schichten. |
| Anderes Framework (NestJS, Django) | Weniger Teamerfahrung bzw. kein Java-Bezug (PDF S. 10).                                                                       |

## Konsequenzen

- **Positiv:** Ein Build, ein Container, ein `docker compose up` (INT-6); Transaktionen über Module
  ohne verteilte Konsistenz; horizontal skalierbar, weil zustandslos.
- **Negativ:** Modulgrenzen sind nur Konvention (kein Spring Modulith, kein ArchUnit in
  `backend/pom.xml`). Schon jetzt hängen `facility` und `roomstate` gegenseitig voneinander ab
  (`facility/RoomSearchRepository.java` ↔ `roomstate/RoomStateEvent.java`), der Raumstatus wird in
  `facility` berechnet statt in `roomstate`, und `booking/DisplayService.java` ruft
  `facility.RoomService` direkt. Ein Fehler in einem Modul kann das ganze Backend stoppen.
- **Umgesetzt:** Packages mit `package-info.java` (INT-7); Fachcode in `identity`, `facility`,
  `booking`; `roomstate` und `devices` nur Entities, `notification` und `analytics` leer; noch keine
  Application Events (INT-24, INT-30). `requests` aus dem PDF entfällt (kein Postfach im MVP).
- **Offen:** Modulgrenzen per Test prüfen (ArchUnit oder Spring Modulith); eigene Story.

## Quellen

- [CLAUDE.md](../../CLAUDE.md) „Architektur“, „Tech-Stack“ (Commit 1dcbc04, PR #1); Analyse-PDF S. 2,
  10–12; [SESSIONS.md](../../SESSIONS.md) 2026-10-04 · Maksym, 2026-10-08 · Maksym · INT-7; Linear
  [INT-7](https://linear.app/integratives-gesamtprojekt/issue/INT-7)
- Code: `backend/src/main/java/at/mci/meetingroombooking/*/package-info.java`, `backend/pom.xml`,
  `config/SchedulingConfig.java`, `config/SecurityConfig.java`
