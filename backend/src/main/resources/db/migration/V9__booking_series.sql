-- Serienbuchungen (INT-93, ADR-020): Plan einer Serie; jeder gebuchte Termin ist eine normale Zeile in booking
-- mit series_id, der Doppelbuchungsschutz (ex_booking_no_overlap) bleibt unverändert. Übersprungene Termine
-- (beim Anlegen nicht frei) haben keine Zeile, sie ergeben sich aus first_start, rhythm und until_date.
-- V7 (INT-41) und V8 (INT-14) kommen aus anderen Branches.
CREATE TABLE booking_series (
    id               BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    room_id          BIGINT      NOT NULL REFERENCES room (id) ON DELETE RESTRICT,
    -- wie booking.user_id: wird bei der Anonymisierung nach 12 Monaten auf NULL gesetzt, in jedem Status (eine Serie,
    -- die von selbst zu Ende geht, bleibt ACTIVE); eine Person beim Anlegen sichert der Dienst
    user_id          BIGINT      REFERENCES app_user (id) ON DELETE RESTRICT,
    rhythm           VARCHAR(10) NOT NULL CHECK (rhythm IN ('WEEKLY', 'BIWEEKLY')),
    -- Beginn des ersten Termins; alle Termine haben seine Wanduhrzeit in Europe/Vienna
    first_start      TIMESTAMPTZ NOT NULL,
    duration_minutes INTEGER     NOT NULL CHECK (duration_minutes > 0),
    -- letzter möglicher Tag (Wiener Kalendertag, einschließlich)
    until_date       DATE        NOT NULL,
    status           VARCHAR(16) NOT NULL DEFAULT 'ACTIVE'
        CHECK (status IN ('ACTIVE', 'CANCELLED', 'AUTO_CANCELLED')),
    created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
    ended_at         TIMESTAMPTZ,
    CONSTRAINT ck_booking_series_ended CHECK ((status = 'ACTIVE') = (ended_at IS NULL))
);

ALTER TABLE booking
    ADD COLUMN series_id BIGINT REFERENCES booking_series (id) ON DELETE RESTRICT;

-- Ein Termin einer Serie gibt es höchstens einmal; zugleich der Index für die Termine einer Serie
CREATE UNIQUE INDEX uq_booking_series_start ON booking (series_id, start_ts) WHERE series_id IS NOT NULL;

-- Hinweis „Serie storniert“ (Auto-Storno oder Verwaltung), ohne Marker-Spalte wie ACCESS_CHANGED (V6)
ALTER TABLE notification DROP CONSTRAINT notification_kind_check;

ALTER TABLE notification
    ADD CONSTRAINT notification_kind_check CHECK (
        kind IN ('REMINDER_START', 'REMINDER_DEADLINE', 'RELEASED', 'ENDED', 'CANCELLED', 'ACCESS_CHANGED',
                 'SERIES_CANCELLED'));
