// Gerätepanel und Ereignislog (INT-38) rechnen mit Werten, die die API nicht liefert: dem Nachlauf
// der Lüftung (`devices.ventilation-follow-up-minutes`), den Geräten und den Aktionen im Log. Dieser
// Test liest die Dateien des Backends (INT-37, INT-35) und fällt um, sobald dort etwas anders ist
// als hier. Als .mjs wie `booking/rules.backend.test.mjs`: er liest mit Node von der Platte, die
// App-Typen kennen Node bewusst nicht.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { deviceEventText } from '@/admin/deviceEvents';
import { DEVICE_EVENTS_MAX_SIZE, DEVICES } from '@/api/devices';
import { VENTILATION_FOLLOW_UP_MINUTES } from '@/booking/deviceState';

const here = path.dirname(fileURLToPath(import.meta.url));
const backend = path.resolve(here, '../../../backend/src/main');
const devices = path.resolve(backend, 'java/at/mci/meetingroombooking/devices');
const read = (file) => readFileSync(path.resolve(devices, file), 'utf8');

describe('Geräte wie im Backend', () => {
  it('nennt denselben Nachlauf der Lüftung wie application.yml (Standardwert)', () => {
    const yml = readFileSync(path.resolve(backend, 'resources/application.yml'), 'utf8');
    const line = yml
      .split(/\r?\n/)
      .find((text) => text.trim().startsWith('ventilation-follow-up-minutes:'));
    const match = line && /:(\d+)\}\s*$/.exec(line);
    expect(match, 'ventilation-follow-up-minutes').not.toBeNull();
    expect(Number(match[1])).toBe(VENTILATION_FOLLOW_UP_MINUTES);
  });

  it('kennt dieselben Geräte in derselben Reihenfolge wie Device.java', () => {
    const match = /enum Device \{\s*([A-Z_,\s]+?)\s*\}/.exec(read('Device.java'));
    expect(match).not.toBeNull();
    expect(match[1].split(',').map((name) => name.trim())).toEqual([...DEVICES]);
  });

  it('blättert höchstens so weit wie DeviceService', () => {
    expect(read('DeviceService.java')).toContain(`MAX_PAGE_SIZE = ${DEVICE_EVENTS_MAX_SIZE};`);
  });

  it('beschreibt jede Aktion, die das Backend ins Log schreibt, in Worten', () => {
    const service = read('DeviceService.java');
    const door = read('DoorEventLog.java');
    const actions = [
      ...[...door.matchAll(/static final String \w+ = "([A-Z_]+)";/g)].map((m) => m[1]),
      // `DeviceService.action` und `reportedAction`
      ...(service.includes('return on ? "UNLOCK" : "LOCK";') ? ['UNLOCK', 'LOCK'] : []),
      ...(service.includes('return on ? "ON" : "OFF";') ? ['ON', 'OFF'] : []),
      ...(service.includes('"REPORTED_" + (actual ? "ON" : "OFF")')
        ? ['REPORTED_ON', 'REPORTED_OFF']
        : []),
    ];
    expect(actions).toHaveLength(10);
    for (const action of actions) {
      // Eine unbekannte Aktion stünde roh da (der Code selbst statt Worten)
      expect(deviceEventText({ device: 'DOOR', action, actor: 'SYSTEM' }).action, action).not.toBe(
        action,
      );
    }
  });
});
