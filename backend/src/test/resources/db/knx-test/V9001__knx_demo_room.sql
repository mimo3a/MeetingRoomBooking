-- Nur für KnxDevicesIntegrationTest: DIGITAL-Raum mit fester ID, damit devices.knx.room-id schon beim Start
-- (KnxStartupCheck) auf einen vorhandenen Raum zeigt.
INSERT INTO building (id, name, address) OVERRIDING SYSTEM VALUE VALUES (9001, 'KNX-Testgebäude', NULL);
INSERT INTO floor (id, building_id, level, name) OVERRIDING SYSTEM VALUE VALUES (9001, 9001, 0, 'Erdgeschoss');
INSERT INTO room (id, floor_id, name, seats, access_type) OVERRIDING SYSTEM VALUE
    VALUES (9001, 9001, 'KNX-Demo', 6, 'DIGITAL');
