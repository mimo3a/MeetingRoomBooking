-- Benachrichtigung „Neuer Zutritt“ (INT-96): Ein Admin hat die Zugangsart eines Raums mit aktiven Buchungen geändert.
-- Ohne Marker-Spalte an booking, weil die Zugangsart mehrmals wechseln kann; jeder Wechsel löst genau einen Hinweis aus.
ALTER TABLE notification DROP CONSTRAINT notification_kind_check;

ALTER TABLE notification
    ADD CONSTRAINT notification_kind_check CHECK (
        kind IN ('REMINDER_START', 'REMINDER_DEADLINE', 'RELEASED', 'ENDED', 'CANCELLED', 'ACCESS_CHANGED'));
