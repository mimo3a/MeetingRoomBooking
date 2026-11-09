-- Kalender-Abo (INT-41): ein geheimer Link pro Person, über den Kalender-Apps (Outlook, Google, Apple) die eigenen
-- Buchungen als iCalendar abholen (GET /api/v1/bookings/me.ics?token=…). Kalender-Apps können kein Bearer-Token
-- schicken, deshalb steht ein zufälliger Schlüssel (32 Byte) im Link. Gespeichert wird nur sein SHA-256-Hash
-- (64 Hex-Zeichen), nie der Schlüssel selbst; wer die Datenbank liest, kann den Link nicht nachbauen.
-- Ein neuer Link ersetzt den alten (gleiche Zeile, neuer Hash), Löschen beendet das Abo.
CREATE TABLE calendar_feed (
    id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id      BIGINT      NOT NULL REFERENCES app_user (id) ON DELETE CASCADE,
    token_hash   VARCHAR(64) NOT NULL CHECK (token_hash ~ '^[0-9a-f]{64}$'),
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    -- zuletzt von einer Kalender-App abgeholt (Anzeige „zuletzt abgerufen“), leer bis zum ersten Abruf
    last_used_at TIMESTAMPTZ,
    CONSTRAINT uq_calendar_feed_user UNIQUE (user_id),
    CONSTRAINT uq_calendar_feed_token_hash UNIQUE (token_hash)
);
