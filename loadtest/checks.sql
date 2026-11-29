-- Prüfungen nach dem Lasttest (INT-48): Haben gleichzeitige Buchungen die Regeln umgangen?
--   docker exec -i meetingroombooking-postgres-1 sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"' < loadtest/checks.sql
-- Jede Abfrage muss 0 liefern.

-- 1. Doppelbuchung: zwei aktive Buchungen desselben Raums überschneiden sich
SELECT count(*) AS doppelbuchungen_aktiv
FROM booking a
JOIN booking b ON a.room_id = b.room_id AND a.id < b.id
WHERE a.status IN ('RESERVED', 'CHECKED_IN') AND b.status IN ('RESERVED', 'CHECKED_IN')
  AND tstzrange(a.start_ts, a.end_ts) && tstzrange(b.start_ts, b.end_ts);

-- 2. Wie 1, zusätzlich mit genutzten (COMPLETED) Buchungen: kein Raum war je doppelt belegt
SELECT count(*) AS doppelbuchungen_inkl_genutzt
FROM booking a
JOIN booking b ON a.room_id = b.room_id AND a.id < b.id
WHERE a.status IN ('RESERVED', 'CHECKED_IN', 'COMPLETED') AND b.status IN ('RESERVED', 'CHECKED_IN', 'COMPLETED')
  AND tstzrange(a.start_ts, a.end_ts) && tstzrange(b.start_ts, b.end_ts);

-- 3. Limit pro Konto (booking.max-parallel-per-user = 2): kein Zeitpunkt mit mehr als 2 aktiven Buchungen
--    einer Person; geprüft am Beginn jeder aktiven Buchung
SELECT count(*) AS limit_ueberschritten
FROM booking a
WHERE a.status IN ('RESERVED', 'CHECKED_IN')
  AND (SELECT count(*) FROM booking b
       WHERE b.user_id = a.user_id AND b.status IN ('RESERVED', 'CHECKED_IN')
         AND b.start_ts <= a.start_ts AND b.end_ts > a.start_ts) > 2;

