# ADR-002: Spring Data JPA statt Spring Data JDBC, mit Leitplanken

- **Status:** Angenommen
- **Datum:** 03.10.2026 (Teamabsprache laut SESSIONS.md; Leitplanken seit 04.10.2026 in CLAUDE.md)
- **Story:** INT-7, INT-10 (Umsetzung)
- **Entschieden von:** Team (Vorschlag von „Alex“ laut SESSIONS.md)

## Kontext

Das Bugtracker-Projekt, an dem sich der Stack orientiert, nutzt Spring Data JDBC (CLAUDE.md). Das
Raumbuchungssystem hat viele einfache CRUD-Fälle (Gebäude, Stockwerke, Räume, Tags) und einige
schwere Abfragen (Verfügbarkeit, Alternativen, Statistik). Das Analyse-PDF schlägt JPA für CRUD und
native SQL für Statistik vor und verwirft jOOQ (mehr Setup, PDF S. 10). Bekannte Risiken von JPA:
N+1-Abfragen, Lazy-Loading-Fehler, ein Schema, das Hibernate selbst anlegt.

## Entscheidung

Spring Data JPA mit Hibernate, mit festen Leitplanken (CLAUDE.md, „Persistenz-Leitplanken“):

- Schema nur über Flyway, `spring.jpa.hibernate.ddl-auto=validate`; `spring.jpa.open-in-view=false`.
- Beziehungen `LAZY`; Listen mit `@EntityGraph` oder `JOIN FETCH` laden.
- Komplexe Abfragen (Verfügbarkeit, Alternativen, Statistik) als native SQL.
- Zeitraum als `start_ts`/`end_ts` (`timestamptz`), kein `tstzrange`-Feld in der Entity; UTC in der DB.
- Paralleles Buchungslimit in einer Transaktion mit `SELECT … FOR UPDATE` auf dem Nutzer.

## Alternativen

| Alternative                          | Warum nicht                                                                                                                    |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------ |
| Spring Data JDBC (wie im Bugtracker) | Mehr Boilerplate; JPA ist der verbreitetste Stack (CLAUDE.md, „Getroffene Entscheidungen“).                                    |
| jOOQ                                 | Mehr Setup (PDF S. 10).                                                                                                        |
| Nur `JdbcTemplate`                   | In den Quellen nicht diskutiert. Einschätzung: jedes Mapping von Hand; wird nur dort genutzt, wo native SQL ohnehin nötig ist. |

## Konsequenzen

- **Positiv:** Wenig Code für CRUD. Beim Start prüft Hibernate jede Entity gegen das Flyway-Schema
  (`validate`), Abweichungen fallen sofort auf. Dank `open-in-view=false` keine versteckten
  Abfragen beim Serialisieren.
- **Negativ:** Zwei Abfragewege: JPA-Repositories und `NamedParameterJdbcTemplate` in
  `facility/RoomSearchRepository.java`. Die Hibernate-Statistik zählt Abfragen über `JdbcTemplate`
  nicht mit; der N+1-Test aus INT-15 sieht die Suchabfrage deshalb nicht (SESSIONS.md, 12.10.).
  Lazy-Zugriffe außerhalb einer Transaktion scheitern; Services müssen laden, was sie brauchen.
  Enums stehen doppelt (Java-Enum und `CHECK` in der Migration) und müssen gleich bleiben.
- **Umgesetzt:** `backend/src/main/resources/application.yml` (`ddl-auto: validate`,
  `open-in-view: false`, `jdbc.time_zone: UTC`); Entities mit `LAZY` z. B. in `facility/Room.java`,
  `booking/Booking.java`; `@EntityGraph` in `facility/RoomRepository.java`; native SQL in
  `facility/RoomSearchRepository.java` (INT-19); Timeline als JPQL-Projektion
  (`booking/TimelineBookingRow.java`, INT-20). Konventionen aus INT-10 (BIGINT-IDs, VARCHAR mit
  CHECK, deaktivieren statt löschen) in CLAUDE.md. Tests: `SchemaIntegrationTest`, Abfragezählung
  in `FacilityIntegrationTest` und `TimelineIntegrationTest` (Testcontainers).
- **Offen:** `SELECT … FOR UPDATE` für das parallele Limit kommt mit INT-24.

## Quellen

- [CLAUDE.md](../../CLAUDE.md), „Tech-Stack“, „Persistenz-Leitplanken (JPA)“, „Getroffene
  Entscheidungen“ (Spring Data JPA, Datenmodell-Konventionen INT-10)
- `docs/MCI_Raumbuchung_Analyse_und_Vorschlag.pdf`, S. 10 (ORM / Zugriff)
- [SESSIONS.md](../../SESSIONS.md), 2026-10-03 · Maksym („Team einigt sich auf: Spring Boot +
  JPA/Hibernate (Vorschlag Alex)“), 2026-10-08 · Maksym · INT-10, 2026-10-12 · Oleksandr · INT-19
- [TASKS.md](../../TASKS.md), INT-7, INT-10, INT-19; Linear
  [INT-7](https://linear.app/integratives-gesamtprojekt/issue/INT-7),
  [INT-10](https://linear.app/integratives-gesamtprojekt/issue/INT-10)
- Code: siehe „Umgesetzt“
