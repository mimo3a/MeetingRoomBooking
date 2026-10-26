-- Gerätezustand pro Raum und Gerät (INT-37). Nur Räume mit access_type = DIGITAL bekommen Zeilen.
-- desired:   Soll-Zustand laut Buchungslage bzw. manueller Übersteuerung (Tür: true = entriegelt).
-- confirmed: zuletzt vom Adapter bestätigt gesendeter Wert; NULL = noch nie gesendet. Weicht er von desired
--            ab, wiederholt der Abgleich-Job den Befehl (z. B. nach Fehler oder Timeout des Adapters).
-- reported:  tatsächlicher Zustand laut Gerät (nur Adapter mit Rückmeldung); wird angezeigt, nie erzwungen.
-- off_at:    Nachlauf der Lüftung: ab diesem Zeitpunkt ist der Soll-Zustand AUS.

CREATE TABLE room_device_state (
    room_id     BIGINT      NOT NULL REFERENCES room (id) ON DELETE CASCADE,
    device      VARCHAR(12) NOT NULL CHECK (device IN ('DOOR', 'LIGHT', 'VENTILATION')),
    desired     BOOLEAN     NOT NULL,
    desired_by  VARCHAR(6)  NOT NULL CHECK (desired_by IN ('SYSTEM', 'USER')),
    confirmed   BOOLEAN,
    reported    BOOLEAN,
    reported_at TIMESTAMPTZ,
    off_at      TIMESTAMPTZ,
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (room_id, device),
    CONSTRAINT ck_room_device_state_off_at CHECK (off_at IS NULL OR device = 'VENTILATION')
);
