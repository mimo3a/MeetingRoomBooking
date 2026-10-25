# ADR-002: Spring Data JPA statt Spring Data JDBC, mit Leitplanken

- **Status:** Angenommen
- **Datum:** 03.10.2026 (Teamabsprache laut SESSIONS.md; Leitplanken seit 04.10. in CLAUDE.md)
- **Story:** INT-7, INT-10 (Umsetzung)
- **Entschieden von:** Team (Vorschlag von „Alex“ laut SESSIONS.md)

## Kontext

Das Bugtracker-Projekt, an dem sich der Stack orientiert, nutzt laut CLAUDE.md Spring Data JDBC.
Das Raumbuchungssystem hat viele einfache CRUD-Fälle und einige schwere Abfragen (Verfügbarkeit,
Alternativen, Statistik). Das Analyse-PDF schlägt JPA für CRUD und natives SQL für Statistik vor
(S. 10). Risiken von JPA: N+1-Abfragen und Lazy-Loading-Fehler.

## Entscheidung

Spring Data JPA mit Hibernate und festen Leitplanken (CLAUDE.md, „Persistenz-Leitplanken“): Schema
nur über Flyway (`ddl-auto=validate`), `open-in-view=false`; Beziehungen `LAZY`, Listen mit
`@EntityGraph` oder `JOIN FETCH`; Verfügbarkeit, Alternativen und Statistik als natives SQL;
Zeitraum als `start_ts`/`end_ts` (`timestamptz`, UTC), kein `tstzrange` in der Entity; paralleles
Buchungslimit in einer Transaktion mit `SELECT … FOR UPDATE` auf dem Nutzer.

## Alternativen

| Alternative                          | Warum nicht                                                                                                                                   |
| ------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Spring Data JDBC (wie im Bugtracker) | Einschätzung: dem Team vertraut, ohne Lazy Loading und N+1-Fallen. Dagegen laut CLAUDE.md: mehr Boilerplate, JPA ist der verbreitetste Stack. |
| jOOQ                                 | Mehr Setup (PDF S. 10).                                                                                                                       |
| Nur `JdbcTemplate`                   | Nicht in den Quellen. Einschätzung: jedes Mapping von Hand; wird nur dort genutzt, wo natives SQL ohnehin nötig ist.                          |

## Konsequenzen

- **Positiv:** Wenig Code für CRUD; `validate` prüft beim Start jede Entity gegen das Schema.
- **Negativ:** Zwei Abfragewege: JPA-Repositories und `NamedParameterJdbcTemplate` in
  `facility/RoomSearchRepository.java`; die Hibernate-Statistik zählt Abfragen über `JdbcTemplate`
  nicht, der N+1-Test aus INT-15 sieht die Suche deshalb nicht (SESSIONS.md, 12.10.). Lazy-Zugriffe
  ohne Transaktion scheitern. Enums stehen doppelt (Java-Enum und `CHECK`).
- **Umgesetzt:** `application.yml` (`validate`, `open-in-view: false`, UTC); `@EntityGraph` in
  `facility/RoomRepository.java`; natives SQL in `facility/RoomSearchRepository.java` (INT-19);
  JPQL-Projektion `booking/TimelineBookingRow.java` (INT-20); Abfragen gezählt in
  `FacilityIntegrationTest` und `TimelineIntegrationTest`.
- **Offen:** `SELECT … FOR UPDATE` für das parallele Limit kommt mit INT-24.

## Quellen

- [CLAUDE.md](../../CLAUDE.md) „Persistenz-Leitplanken (JPA)“, „Getroffene Entscheidungen“;
  Analyse-PDF S. 10
- [SESSIONS.md](../../SESSIONS.md) 2026-10-03 · Maksym („Team einigt sich auf: Spring Boot +
  JPA/Hibernate (Vorschlag Alex)“), 2026-10-08 · Maksym · INT-10, 2026-10-12 · Oleksandr · INT-19
