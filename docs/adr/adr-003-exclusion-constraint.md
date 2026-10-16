# ADR-003: Doppelbuchungsschutz per Exclusion Constraint

- **Status:** Angenommen
- **Datum:** 04.10.2026 (in CLAUDE.md eingetragen, PR #1; vorgeschlagen im Analyse-PDF vom 03.10.2026; umgesetzt 08.10.2026 mit INT-10)
- **Story:** INT-10 (Constraint), INT-24 (409 bei Konflikt), INT-25 (Alternativen)
- **Entschieden von:** Team

## Kontext

Zwei Personen dürfen denselben Raum nie zur selben Zeit bekommen, auch nicht bei gleichzeitigen
Anfragen. Eine Prüfung nur im Service hat ein Zeitfenster zwischen „frei?“ und dem Speichern, in
dem eine zweite Anfrage durchrutscht. Am Markt führen parallele Buchungswege zu Doppelbuchungen
(Outlook, PDF S. 5). PostgreSQL kann Überschneidungen von Zeitbereichen per Exclusion Constraint
verbieten, MySQL nicht (PDF S. 10); H2 kennt solche Constraints nicht (PDF S. 11).

## Entscheidung

Zweistufig: Der Service prüft die fachlichen Regeln (Öffnungszeiten, Limits, Rolle), die Datenbank
verhindert Überschneidungen. Migration mit Extension `btree_gist` und

```sql
CONSTRAINT ex_booking_no_overlap EXCLUDE USING gist (
    room_id WITH =, tstzrange(start_ts, end_ts) WITH &&
) WHERE (status IN ('RESERVED', 'CHECKED_IN'))
```

Der Bereich entsteht nur im Constraint, die Entity hat `start_ts`/`end_ts`. Eine Verletzung fängt
der Service ab und antwortet mit **409 Conflict und Alternativvorschlägen**, nie mit 500.

## Alternativen

| Alternative                                 | Warum nicht                                                                                                                                     |
| ------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| Nur Prüfung im Service                      | Lücke zwischen Prüfen und Speichern bei gleichzeitigen Anfragen (PDF Kap. 9.4: zweistufig).                                                     |
| Sperre auf dem Raum (`SELECT … FOR UPDATE`) | In den Quellen nicht diskutiert. Einschätzung: wirkt nur, wenn jeder Schreibweg daran denkt; der Constraint gilt auch für Seeder, Jobs und SQL. |
| `tstzrange`-Spalte in der Entity            | CLAUDE.md legt zwei Spalten fest. Einschätzung: zwei `timestamptz` sind in JPA, JSON und SQL einfacher zu lesen und zu schreiben.               |

## Konsequenzen

- **Positiv:** Eine Doppelbuchung ist in der Datenbank unmöglich, auch bei Fehlern im Service.
  Stornierte und freigegebene Buchungen (`CANCELLED`, `RELEASED`) blockieren nicht; direkt
  aneinander anschließende Buchungen sind erlaubt (`tstzrange` ist standardmäßig `[)`).
- **Negativ:** Bindet an PostgreSQL; Tests brauchen eine echte Datenbank (Testcontainers, also
  Docker). `btree_gist` legt Flyway nur mit Superuser-Rechten an; auf einem Server mit
  eingeschränktem Nutzer muss ein Admin die Extension vorab anlegen (TASKS.md, INT-6). Heute
  übersetzt `config/ApiExceptionHandler.java` jede `DataIntegrityViolationException` in ein
  allgemeines 409 („Die Änderung widerspricht bestehenden Daten.“); den Constraint-Namen
  erkennen und Alternativen liefern muss erst INT-24/INT-25.
- **Umgesetzt:** `backend/src/main/resources/db/migration/V1__init.sql` (`btree_gist`),
  `V2__schema.sql` (`ex_booking_no_overlap`, `ck_booking_range`, Index `(room_id, start_ts)`);
  `booking/Booking.java` verweist darauf. `SchemaIntegrationTest`: Überschneidung scheitert,
  angrenzende Buchungen gehen, `CANCELLED`/`RELEASED` blockieren nicht (INT-10, auf main).
- **Offen:** Buchungs-API mit 409 und Test mit zwei parallelen Threads (INT-24), Alternativen
  (INT-25). Noch gibt es keinen Endpunkt, der Buchungen anlegt.

## Quellen

- [CLAUDE.md](../../CLAUDE.md), „Persistenz-Leitplanken (JPA)“ (Doppelbuchungsschutz)
- `docs/MCI_Raumbuchung_Analyse_und_Vorschlag.pdf`, S. 5 (Outlook), S. 10–11 (Datenbank, Tests),
  S. 12–13 (Kap. 9.3 Datenmodell, 9.4 Buchungsalgorithmus)
- [SESSIONS.md](../../SESSIONS.md), 2026-10-08 · Maksym · INT-10
- [TASKS.md](../../TASKS.md), INT-6, INT-10 (Achtung zu `ex_booking_no_overlap`); Linear
  [INT-10](https://linear.app/integratives-gesamtprojekt/issue/INT-10),
  [INT-24](https://linear.app/integratives-gesamtprojekt/issue/INT-24)
- Code: siehe „Umgesetzt“
