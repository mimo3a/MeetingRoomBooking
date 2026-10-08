-- Grundlage für den Doppelbuchungsschutz (EXCLUDE USING gist mit room_id und tstzrange), siehe INT-10
CREATE EXTENSION IF NOT EXISTS btree_gist;

-- Sperrtabelle für ShedLock (geplante Jobs laufen nur auf einer Instanz)
CREATE TABLE shedlock (
    name       VARCHAR(64)  NOT NULL PRIMARY KEY,
    lock_until TIMESTAMPTZ  NOT NULL,
    locked_at  TIMESTAMPTZ  NOT NULL,
    locked_by  VARCHAR(255) NOT NULL
);
