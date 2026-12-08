# ADR-020: Serienbuchungen als Plan mit einer normalen Buchung je Termin

- **Status:** Angenommen (08.12.2026, zur Abgabe bestätigt, siehe „Quellen“)
- **Datum:** 08.11.2026
- **Story:** INT-93 (Backend), INT-94 (Frontend)
- **Entschieden von:** vorgeschlagen von Julian (Entwurf mit KI); Umfang und Regeln aus Linear
  INT-93 (Maksym, 25.10.2026)

## Kontext

Maksym hat Serienbuchungen am 25.10.2026 in den Must-Umfang genommen: Andrea nannte beim
Zwischenstand Lehrende, die jede Woche denselben Raum brauchen (CLAUDE.md, „Getroffene
Entscheidungen“). Linear INT-93 gibt vor: nur User und Admin, wöchentlich oder 14-tägig, höchstens
`booking.series-max-weeks` (16) Wochen ab dem ersten Termin, auch über `booking.max-advance-days`
(30) hinaus; alle anderen Regeln je Termin; eine Vorschau mit Status je Termin; beim Anlegen die
freien buchen und die übrigen nennen; nach 2 verpassten Check-ins in Folge storniert der
Freigabe-Job den Rest; stornieren einzeln oder ab einem Termin. Datenmodell und API stehen dort nur
als Vorschlag. Festgelegt sind schon: Doppelbuchungsschutz per Exclusion Constraint (ADR-003),
Sperren erst Person, dann Raum (Bug INT-95), Freigabe-Job mit ShedLock (INT-30), Hinweise höchstens
einmal (INT-33), Alternativvorschläge (INT-25).

## Entscheidung

Eine Serie ist ein Plan in der Tabelle `booking_series` (Raum, Person, Rhythmus `WEEKLY` oder
`BIWEEKLY`, erster Termin, Dauer, Enddatum, Status `ACTIVE`, `CANCELLED` oder `AUTO_CANCELLED`).
Jeder gebuchte Termin ist eine normale Buchung mit `booking.series_id` (Migration
`V9__booking_series.sql`); Constraint, Check-in, Erinnerungen, PIN, Status und Statistik bleiben,
wie sie sind. Übersprungene Termine haben keine Zeile, sie folgen aus dem Plan. Alle Termine haben
die Wanduhrzeit des ersten in Wien, auch über die Zeitumstellung. „16 Wochen“ heißt: Enddatum
spätestens am 112. Tag, also höchstens 16 bzw. 8 Termine.

Endpunkte unter `/api/v1/booking-series`: `POST /preview` (jeder Termin `FREE`, `TAKEN` oder
`NOT_POSSIBLE` mit Grund und den Texten aus `BookingRules`, bei `ROOM_TAKEN` und `LIMIT_REACHED` je
Gruppe höchstens ein Vorschlag aus INT-25), `POST` (eine Transaktion mit Sperre auf Person und Raum,
bucht alle Termine, die dann frei sind, und nennt die übrigen; ist keiner frei, 409
`SERIES_NOTHING_FREE` und keine Serie), `GET /{id}` und `DELETE /{id}?from=` (alle aktiven Termine
ab `from`, ohne `from` alle; ein einzelner Termin weiter über `DELETE /bookings/{id}`). Students
bekommen 403. Der Freigabe-Job storniert nach dem Freigeben jede aktive Serie, deren letzte zwei
entschiedene Termine `RELEASED` sind: alle noch nicht begonnenen Termine, Serie `AUTO_CANCELLED`, ein
Hinweis `SERIES_CANCELLED`. Vertrag, Regeln und Plan: [docs/serienbuchungen.md](../serienbuchungen.md).

## Alternativen

| Alternative                                                          | Warum nicht                                                                                                                            |
| -------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| Nur die Regel speichern (wie `RRULE`), Termine beim Lesen ausrechnen | Der Constraint schützt nur gespeicherte Zeilen; Check-in, PIN, Erinnerungen, Timeline und Statistik müssten Serien eigens kennen.      |
| Ganze Serie ablehnen, sobald ein Termin nicht geht                   | Linear verlangt das Gegenteil: freie buchen, übrige nennen.                                                                            |
| Übersprungene Termine als Buchung mit eigenem Status                 | Neuer Wert in `booking.status`, den jede Abfrage ausschließen müsste; der Plan liefert sie ohne Zeile.                                 |
| Jeder Termin in eigener Transaktion (wie der Freigabe-Job)           | Bricht etwas ab, bleibt eine halbe Serie. Unter der Sperre von Person und Raum ist die Prüfung vor dem Einfügen sicher (Einschätzung). |
| Savepoint je Termin, Constraint entscheidet                          | Nach einer Ausnahme beim `flush` ist die Hibernate-Sitzung nicht mehr verlässlich.                                                     |
| Ein Hinweis je storniertem Termin                                    | Bis zu 15 gleiche Nachrichten; einer für die Serie sagt dasselbe.                                                                      |
| Drei Vorschläge je Gruppe und Termin wie INT-25                      | Bis zu 144 Vorschläge in einer Vorschau; einer je Gruppe zeigt, dass es eine Möglichkeit gibt.                                         |

## Konsequenzen

- **Positiv:** Ein Termin verhält sich überall wie eine Buchung; nur Anlegen, Stornieren ab einem
  Termin und der Ghost-Schutz sind neu. Die Regeln bleiben an einer Stelle (`BookingRules`,
  `LeadTime`, `AlternativeSelection`), die gemeinsamen Fälle (`series-cases.json`) halten Backend und
  Ersatz-Backends gleich.
- **Negativ:** Eine Serie lässt sich nicht verschieben, nur stornieren und neu anlegen. Lehrende
  halten Räume bis 16 Wochen voraus; das Auto-Storno gibt sie erst nach zwei verpassten Terminen
  frei. Das Anlegen hält die Sperre von Person und Raum für bis zu 16 Einfügungen. Die Vorschau
  fragt für jeden Termin mit Vorschlägen einmal die Räume des Gebäudes ab.
- **Umgesetzt:** Backend in INT-93 (08.11.2026): `V9__booking_series.sql`, `BookingSeries`,
  `SeriesPlan`, `SeriesRules`, `BookingSeriesService`, `BookingSeriesController` (Swagger-Tag
  „Serien“), Auto-Storno `SeriesAutoCancel` im Freigabe-Job, Hinweis `SERIES_CANCELLED`, Parameter
  `booking.series-max-weeks`. Vertrag und Regeln in `docs/serienbuchungen.md`, gemeinsame Fälle in
  `backend/src/test/resources/booking/series-cases.json`. Oberfläche und Ersatz-Backends: INT-94.
- **Geändert in der Prüfung (08.11.2026):** Ein Termin mit Check-in unterbricht die Folge des
  Auto-Stornos auch, wenn er danach storniert wurde; das Ende des ersten Termins muss auf einer
  vollen Minute liegen (die Serie speichert die Dauer in Minuten); V9 ohne
  `ck_booking_series_active_user`, damit eine Serie, die von selbst zu Ende geht (bleibt `ACTIVE`),
  anonymisiert werden kann. Einzelheiten in `docs/serienbuchungen.md` (2.3, 2.8, 4, 6.4).
- **Offen:** Annahmen in TASKS.md (INT-93, INT-94) und CLAUDE.md „Offene Fragen“; V9 erst nach V7
  (INT-41) und V8 (INT-14) auf `main`.

## Quellen

- Zustimmung: am 08.12.2026 zur Abgabe von Maksym bestätigt, das Team im Gruppenchat informiert;
  [SESSIONS.md](../../SESSIONS.md) 2026-12-08 · Maksym · INT-54
- [CLAUDE.md](../../CLAUDE.md), „Getroffene Entscheidungen“ (Serienbuchungen 25.10., Freigabe-Job,
  Benachrichtigungen, Alternativvorschläge), „Persistenz-Leitplanken“, „Konfigurationsparameter“
- [ADR-003](adr-003-exclusion-constraint.md); [TASKS.md](../../TASKS.md), INT-93 (Notizen von Josef
  zu INT-30, INT-33, INT-95, INT-96), INT-94
- Linear [INT-93](https://linear.app/integratives-gesamtprojekt/issue/INT-93),
  [INT-94](https://linear.app/integratives-gesamtprojekt/issue/INT-94)
- Code: `backend/src/main/java/at/mci/meetingroombooking/booking/` (`BookingService`,
  `BookingRules`, `BookingReleaseService`, `RoomBookingLock`, `AlternativeSelection`)
