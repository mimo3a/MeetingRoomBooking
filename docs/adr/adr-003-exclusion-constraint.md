# ADR-003: Doppelbuchungsschutz per Exclusion Constraint

- **Status:** Angenommen (Beleg nur CLAUDE.md, siehe Index „Belege“)
- **Datum:** 04.10.2026 (Eintrag in CLAUDE.md, PR #1; Vorschlag im Analyse-PDF vom 03.10.)
- **Story:** INT-10 (Constraint), INT-24 (409 bei Konflikt), INT-25 (Alternativen)
- **Entschieden von:** Team laut CLAUDE.md, eingetragen von Maksym

## Kontext

Zwei Personen dürfen denselben Raum nie zur selben Zeit bekommen, auch bei gleichzeitigen Anfragen
nicht; prüft nur der Service, rutscht zwischen „frei?“ und dem Speichern eine zweite Anfrage durch.
PostgreSQL verbietet überlappende Zeitbereiche per Exclusion Constraint, MySQL und H2 können das
nicht (PDF S. 10–11).

## Entscheidung

Zweistufig: Der Service prüft die fachlichen Regeln (Öffnungszeiten, Limits, Rolle), die Datenbank
verhindert Überschneidungen (Extension `btree_gist`):

```sql
CONSTRAINT ex_booking_no_overlap EXCLUDE USING gist (
    room_id WITH =, tstzrange(start_ts, end_ts) WITH &&
) WHERE (status IN ('RESERVED', 'CHECKED_IN'))
```

Der Bereich entsteht nur im Constraint, die Entity hat `start_ts`/`end_ts`. Eine Verletzung
beantwortet der Service mit **409 Conflict und Alternativvorschlägen**, nie mit 500.

## Alternativen

| Alternative               | Warum nicht                                                                                                 |
| ------------------------- | ----------------------------------------------------------------------------------------------------------- |
| Nur Prüfung im Service    | Lücke zwischen Prüfen und Speichern (PDF Kap. 9.4: zweistufig).                                             |
| Sperre auf dem Raum       | Nicht in den Quellen. Einschätzung: ohne Erweiterung möglich, wirkt aber nur, wenn jeder Schreibweg sperrt. |
| `tstzrange` in der Entity | CLAUDE.md legt zwei Spalten fest; Einschätzung: in JPA und JSON einfacher.                                  |

## Konsequenzen

- **Positiv:** Doppelbuchung ist in der Datenbank unmöglich, auch bei Fehlern im Service, in Jobs
  oder im Seeder. `CANCELLED`/`RELEASED` blockieren nicht; angrenzende Buchungen gehen (`[)`).
- **Negativ:** Bindet an PostgreSQL; Tests brauchen Docker (Testcontainers). Für `btree_gist`
  braucht der DB-Nutzer das Recht `CREATE` auf der Datenbank (in PostgreSQL 16 „trusted“), sonst
  legt ein Admin sie an. Heute wird aus jeder `DataIntegrityViolationException` ein allgemeines
  409 (`config/ApiExceptionHandler.java`).
- **Umgesetzt (INT-10, 08.10., auf main):** `V1__init.sql`, `V2__schema.sql`
  (`ex_booking_no_overlap`, Index `(room_id, start_ts)`), `SchemaIntegrationTest`.
- **Offen:** Noch legt kein Endpunkt Buchungen an: 409 und Test mit zwei Threads (INT-24),
  Alternativen (INT-25).

## Quellen

- [CLAUDE.md](../../CLAUDE.md) „Persistenz-Leitplanken (JPA)“; Analyse-PDF S. 10–13 (Kap. 9.3, 9.4);
  [SESSIONS.md](../../SESSIONS.md) 2026-10-08 · Maksym · INT-10; [TASKS.md](../../TASKS.md) INT-6;
  Linear
  [INT-10](https://linear.app/integratives-gesamtprojekt/issue/INT-10),
  [INT-24](https://linear.app/integratives-gesamtprojekt/issue/INT-24); PostgreSQL 16,
  [`btree_gist`](https://www.postgresql.org/docs/16/btree-gist.html) („trusted“)
