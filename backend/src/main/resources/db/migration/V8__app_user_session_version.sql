-- Sitzungsstand eines Kontos (INT-14, ADR-019): zählt hoch, wenn ein Admin das Konto deaktiviert oder aktiviert, die
-- Rolle oder das Passwort ändert und wenn die Person ihr Passwort ändert. Jedes Login-Token trägt den Stand von seiner
-- Ausstellung (Claim sv); passt er nicht mehr, gilt das Token nicht mehr. So wird ein beendetes Token auch nach dem
-- Wiederaktivieren oder einer zurückgesetzten Rolle nicht wieder gültig. V7 ist für INT-41 reserviert.
ALTER TABLE app_user ADD COLUMN session_version INTEGER NOT NULL DEFAULT 0;
