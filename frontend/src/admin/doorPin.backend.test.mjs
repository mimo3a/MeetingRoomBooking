// Der Simulator prüft die Länge des Tür-PINs schon vor dem Senden (`admin/doorSimulator.ts`), weil
// die API sie nicht liefert. Dieser Test liest `DoorPins.java` des Backends (INT-35) und fällt um,
// sobald der PIN dort anders lang ist. Als .mjs wie `booking/rules.backend.test.mjs`: er liest mit
// Node von der Platte, die App-Typen kennen Node bewusst nicht.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DOOR_PIN_LENGTH } from '@/admin/doorSimulator';

const here = path.dirname(fileURLToPath(import.meta.url));
const backend = path.resolve(here, '../../../backend/src/main/java/at/mci/meetingroombooking');

describe('Tür-PIN wie im Backend', () => {
  it('ist so lang wie DoorPins.LENGTH', () => {
    const source = readFileSync(path.resolve(backend, 'booking/DoorPins.java'), 'utf8');
    expect(source).toContain(`public static final int LENGTH = ${DOOR_PIN_LENGTH};`);
  });
});
