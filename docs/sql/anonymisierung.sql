-- Löschkonzept (INT-48): Buchungen und Serien nach 12 Monaten anonymisieren (CLAUDE.md, Datenschutz).
-- Noch kein Scheduled-Job, sondern dokumentiertes SQL für den Betrieb (z. B. monatlich per cron/psql).
-- Beschreibung und Probelauf: docs/lasttest.md, Abschnitt „Datenschutz-Check“.
--
-- Aufruf (Stichtag als Variable, im Betrieb 12 Monate vor jetzt):
--   psql -v cutoff="'$(date -u -d '12 months ago' +%Y-%m-%dT%H:%M:%SZ)'" -f docs/sql/anonymisierung.sql   (GNU date, Linux)
--   psql -v cutoff="'$(date -u -v-12m +%Y-%m-%dT%H:%M:%SZ)'" -f docs/sql/anonymisierung.sql      (BSD date, macOS)
-- Im Compose-Stack: … | docker exec -i meetingroombooking-postgres-1 sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -v cutoff=…'
-- Zum Ausprobieren ohne Änderung das COMMIT am Ende durch ROLLBACK ersetzen.

\set ON_ERROR_STOP on
BEGIN;

-- 1. Abgeschlossene Buchungen, die vor dem Stichtag endeten: Person entfernen, Tür-PIN löschen.
--    Aktive Buchungen (RESERVED, CHECKED_IN) behalten die Person; ck_booking_active_user verlangt das ohnehin.
UPDATE booking
SET user_id            = NULL,
    door_pin_encrypted = NULL
WHERE end_ts < :cutoff::timestamptz
  AND status IN ('COMPLETED', 'CANCELLED', 'RELEASED')
  AND (user_id IS NOT NULL OR door_pin_encrypted IS NOT NULL);

-- 2. Serien ohne Termin nach dem Stichtag und mit Ende vor dem Stichtag (letzter geplanter Tag oder Storno):
--    sonst führte booking.series_id von den anonymisierten Terminen zur Person zurück (Notiz INT-93).
UPDATE booking_series s
SET user_id = NULL
WHERE s.user_id IS NOT NULL
  AND (s.until_date < (:cutoff::timestamptz AT TIME ZONE 'Europe/Vienna')::date OR s.ended_at < :cutoff::timestamptz)
  AND NOT EXISTS (SELECT 1 FROM booking b WHERE b.series_id = s.id AND b.end_ts >= :cutoff::timestamptz);

-- 3. In-App-Benachrichtigungen löscht der Erinnerungs-Job schon nach 30 Tagen (INT-33); hier nur zur Sicherheit.
DELETE FROM notification WHERE created_at < :cutoff::timestamptz;

COMMIT;
