-- Tür-PIN (INT-35): pro Buchung in DIGITAL-Räumen, AES-GCM-verschlüsselt in door_pin_encrypted (V2).
-- door_pin_valid ist das Flag, ob das Türsystem den PIN annimmt. Es wird mit dem Status der Buchung zurückgesetzt
-- (CANCELLED, RELEASED, COMPLETED); der Constraint stellt sicher, dass keine beendete Buchung einen gültigen PIN behält.
-- Der verschlüsselte PIN bleibt gespeichert, damit das Türsystem ihn widerrufen kann.
ALTER TABLE booking
    ADD COLUMN door_pin_valid BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE booking
    ADD CONSTRAINT ck_booking_door_pin_valid CHECK (
        NOT door_pin_valid OR (door_pin_encrypted IS NOT NULL AND status IN ('RESERVED', 'CHECKED_IN')));

-- Türsystem-Simulator: gültige PINs eines Raums schnell finden
CREATE INDEX ix_booking_room_door_pin ON booking (room_id, start_ts) WHERE door_pin_valid;
