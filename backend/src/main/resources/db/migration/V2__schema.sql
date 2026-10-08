-- Datenmodell laut CLAUDE.md. Alle Zeitpunkte als timestamptz (UTC).
-- Löschregel: Gebäude, Räume und Nutzer mit Historie werden über "active" deaktiviert, nicht gelöscht
-- (Fremdschlüssel auf Buchungen und Events RESTRICT). Enums als VARCHAR mit CHECK.

-- ---------- facility ----------

CREATE TABLE building (
    id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name       VARCHAR(100) NOT NULL,
    address    VARCHAR(255),
    active     BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CONSTRAINT uq_building_name UNIQUE (name)
);

CREATE TABLE floor (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    building_id BIGINT       NOT NULL REFERENCES building (id) ON DELETE RESTRICT,
    level       INTEGER      NOT NULL,
    name        VARCHAR(100),
    CONSTRAINT uq_floor_building_level UNIQUE (building_id, level)
);

CREATE TABLE room (
    id                   BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    floor_id             BIGINT       NOT NULL REFERENCES floor (id) ON DELETE RESTRICT,
    name                 VARCHAR(100) NOT NULL,
    seats                INTEGER      NOT NULL CHECK (seats > 0),
    doors                INTEGER      NOT NULL DEFAULT 1 CHECK (doors >= 1),
    display_type         VARCHAR(30)  NOT NULL DEFAULT 'NONE'
        CHECK (display_type IN ('NONE', 'SCREEN', 'PROJECTOR', 'INTERACTIVE_DISPLAY')),
    has_ventilation      BOOLEAN      NOT NULL DEFAULT FALSE,
    has_shading          BOOLEAN      NOT NULL DEFAULT FALSE,
    orientation          VARCHAR(2)
        CHECK (orientation IN ('N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW')),
    accessible           BOOLEAN      NOT NULL DEFAULT FALSE,
    walk_minutes         INTEGER      NOT NULL DEFAULT 0 CHECK (walk_minutes >= 0),
    student_bookable     BOOLEAN      NOT NULL DEFAULT FALSE,
    access_type          VARCHAR(10)  NOT NULL DEFAULT 'OPEN'
        CHECK (access_type IN ('DIGITAL', 'KEYBOX', 'OPEN')),
    -- AES-verschlüsselt (INT-35), nur bei KEYBOX
    keybox_pin_encrypted VARCHAR(255),
    key_pickup_info      TEXT,
    active               BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at           TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CONSTRAINT uq_room_floor_name UNIQUE (floor_id, name),
    CONSTRAINT ck_room_keybox_pin CHECK (access_type = 'KEYBOX' OR keybox_pin_encrypted IS NULL)
);

-- Öffnungszeiten pro Gebäude; ein Eintrag pro Raum überschreibt das Gebäude für diesen Wochentag.
-- Wochentag nach ISO 8601: 1 = Montag … 7 = Sonntag. Kein Eintrag = an diesem Tag geschlossen.
CREATE TABLE opening_hours (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    building_id BIGINT   REFERENCES building (id) ON DELETE CASCADE,
    room_id     BIGINT   REFERENCES room (id) ON DELETE CASCADE,
    weekday     SMALLINT NOT NULL CHECK (weekday BETWEEN 1 AND 7),
    open_time   TIME     NOT NULL,
    close_time  TIME     NOT NULL,
    CONSTRAINT ck_opening_hours_owner CHECK ((building_id IS NULL) <> (room_id IS NULL)),
    CONSTRAINT ck_opening_hours_range CHECK (close_time > open_time)
);

CREATE UNIQUE INDEX uq_opening_hours_building_day ON opening_hours (building_id, weekday) WHERE building_id IS NOT NULL;
CREATE UNIQUE INDEX uq_opening_hours_room_day ON opening_hours (room_id, weekday) WHERE room_id IS NOT NULL;

CREATE TABLE tag (
    id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name       VARCHAR(50) NOT NULL,
    predefined BOOLEAN     NOT NULL DEFAULT FALSE
);

CREATE UNIQUE INDEX uq_tag_name ON tag (lower(name));

CREATE TABLE room_tag (
    room_id BIGINT NOT NULL REFERENCES room (id) ON DELETE CASCADE,
    tag_id  BIGINT NOT NULL REFERENCES tag (id) ON DELETE CASCADE,
    PRIMARY KEY (room_id, tag_id)
);

CREATE INDEX ix_room_tag_tag ON room_tag (tag_id);

-- ---------- identity ----------

CREATE TABLE app_user (
    id            BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    -- für spätere MCI-SSO-Anbindung
    external_id   VARCHAR(255),
    name          VARCHAR(100) NOT NULL,
    email         VARCHAR(255) NOT NULL,
    -- BCrypt; leer nur bei SSO-Nutzern
    password_hash VARCHAR(100),
    role          VARCHAR(10)  NOT NULL CHECK (role IN ('ADMIN', 'USER', 'STUDENT')),
    active        BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at    TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CONSTRAINT uq_app_user_external_id UNIQUE (external_id),
    CONSTRAINT ck_app_user_login CHECK (password_hash IS NOT NULL OR external_id IS NOT NULL)
);

CREATE UNIQUE INDEX uq_app_user_email ON app_user (lower(email));

CREATE TABLE push_subscription (
    id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id    BIGINT      NOT NULL REFERENCES app_user (id) ON DELETE CASCADE,
    endpoint   TEXT        NOT NULL,
    p256dh     VARCHAR(255) NOT NULL,
    auth       VARCHAR(255) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_push_subscription_endpoint UNIQUE (endpoint)
);

CREATE INDEX ix_push_subscription_user ON push_subscription (user_id);

-- ---------- booking ----------

CREATE TABLE booking (
    id                 BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    room_id            BIGINT      NOT NULL REFERENCES room (id) ON DELETE RESTRICT,
    -- wird bei der Anonymisierung nach 12 Monaten auf NULL gesetzt
    user_id            BIGINT      REFERENCES app_user (id) ON DELETE RESTRICT,
    start_ts           TIMESTAMPTZ NOT NULL,
    end_ts             TIMESTAMPTZ NOT NULL,
    status             VARCHAR(12) NOT NULL DEFAULT 'RESERVED'
        CHECK (status IN ('RESERVED', 'CHECKED_IN', 'COMPLETED', 'CANCELLED', 'RELEASED')),
    -- AES-verschlüsselt (INT-35), nur bei DIGITAL
    door_pin_encrypted VARCHAR(255),
    checkin_deadline   TIMESTAMPTZ NOT NULL,
    checked_in_at      TIMESTAMPTZ,
    checkin_source     VARCHAR(12) CHECK (checkin_source IN ('APP', 'DOOR_SYSTEM')),
    created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT ck_booking_range CHECK (end_ts > start_ts),
    CONSTRAINT ck_booking_checkin CHECK ((checked_in_at IS NULL) = (checkin_source IS NULL)),
    CONSTRAINT ck_booking_active_user CHECK (user_id IS NOT NULL OR status IN ('COMPLETED', 'CANCELLED', 'RELEASED')),
    -- Doppelbuchungsschutz: aktive Buchungen eines Raums dürfen sich nicht überschneiden
    CONSTRAINT ex_booking_no_overlap EXCLUDE USING gist (
        room_id WITH =,
        tstzrange(start_ts, end_ts) WITH &&
    ) WHERE (status IN ('RESERVED', 'CHECKED_IN'))
);

CREATE INDEX ix_booking_room_start ON booking (room_id, start_ts);
CREATE INDEX ix_booking_user_start ON booking (user_id, start_ts);
-- Freigabe-Job: abgelaufene Reservierungen schnell finden
CREATE INDEX ix_booking_reserved_deadline ON booking (checkin_deadline) WHERE status = 'RESERVED';

-- ---------- roomstate / devices ----------

CREATE TABLE room_state_event (
    id      BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    room_id BIGINT      NOT NULL REFERENCES room (id) ON DELETE RESTRICT,
    state   VARCHAR(10) NOT NULL CHECK (state IN ('FREE', 'RESERVED', 'OCCUPIED')),
    cause   VARCHAR(50) NOT NULL,
    at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX ix_room_state_event_room_at ON room_state_event (room_id, at);

CREATE TABLE device_event (
    id      BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    room_id BIGINT      NOT NULL REFERENCES room (id) ON DELETE RESTRICT,
    device  VARCHAR(12) NOT NULL CHECK (device IN ('DOOR', 'LIGHT', 'VENTILATION')),
    action  VARCHAR(30) NOT NULL,
    actor   VARCHAR(6)  NOT NULL CHECK (actor IN ('SYSTEM', 'USER')),
    at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX ix_device_event_room_at ON device_event (room_id, at);
