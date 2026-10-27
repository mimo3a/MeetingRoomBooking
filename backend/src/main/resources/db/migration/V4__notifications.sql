-- Benachrichtigungen (INT-33): Web Push und In-App-Liste.

-- Marker an der Buchung: Zeitpunkt, zu dem die jeweilige Nachricht angelegt wurde. Gesetzt wird er mit
-- UPDATE … WHERE <marker> IS NULL in derselben Transaktion wie der Eintrag in notification; so geht jede Nachricht
-- pro Buchung höchstens einmal raus, auch bei mehreren Instanzen oder wiederholten Jobläufen.
-- Bestehende Buchungen bekommen keinen Wert: Erinnerungen gelten nur vor Beginn bzw. vor Ablauf der Frist, die
-- übrigen Hinweise entstehen nur aus neuen Ereignissen. Nach dem Einspielen gehen also keine alten Nachrichten raus.
ALTER TABLE booking
    ADD COLUMN reminder_start_sent_at    TIMESTAMPTZ,
    ADD COLUMN reminder_deadline_sent_at TIMESTAMPTZ,
    ADD COLUMN released_notice_sent_at   TIMESTAMPTZ,
    ADD COLUMN ended_notice_sent_at      TIMESTAMPTZ,
    ADD COLUMN cancelled_notice_sent_at  TIMESTAMPTZ;

-- In-App-Benachrichtigungen, dieselben Einträge wie per Push. Abgeleitete Daten: Sie verschwinden mit der Person
-- oder der Buchung (CASCADE) und werden nach 30 Tagen vom Erinnerungs-Job gelöscht.
CREATE TABLE notification (
    id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id    BIGINT       NOT NULL REFERENCES app_user (id) ON DELETE CASCADE,
    booking_id BIGINT       REFERENCES booking (id) ON DELETE CASCADE,
    kind       VARCHAR(20)  NOT NULL
        CHECK (kind IN ('REMINDER_START', 'REMINDER_DEADLINE', 'RELEASED', 'ENDED', 'CANCELLED')),
    title      VARCHAR(120) NOT NULL,
    body       VARCHAR(500) NOT NULL,
    url        VARCHAR(255),
    created_at TIMESTAMPTZ  NOT NULL,
    read_at    TIMESTAMPTZ
);

CREATE INDEX ix_notification_user_created ON notification (user_id, created_at DESC, id DESC);
CREATE INDEX ix_notification_booking ON notification (booking_id);
