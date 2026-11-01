import type { DeviceEvent } from '@/api/devices';
import {
  deviceEventText,
  entryCount,
  eventTime,
  logRoomGroups,
  logRoomParam,
  uniqueEvents,
} from '@/admin/deviceEvents';
import { viennaTime } from '@/lib/zone';
import { adminRoom, adminRooms } from '@/test/fakeAdminApi';

/** Montag, 2. November 2026, 10:02 in Wien. */
const NOW = viennaTime(2026, 11, 2, 10, 2);

function event(id: number, patch: Partial<DeviceEvent> = {}): DeviceEvent {
  return {
    id,
    roomId: 11,
    roomName: 'I-1.04 Meeting',
    device: 'VENTILATION',
    action: 'OFF',
    actor: 'USER',
    at: NOW.toISOString(),
    ...patch,
  };
}

describe('Ereignislog: Texte und Rechnen', () => {
  it('beschreibt jeden Eintrag mit Gerät, Aktion und Auslöser', () => {
    const text = (device: DeviceEvent['device'], action: string, actor = 'SYSTEM') =>
      deviceEventText({ device, action, actor: actor as DeviceEvent['actor'] });
    expect(text('DOOR', 'PIN_PROVISIONED')).toEqual({
      device: 'Tür',
      action: 'PIN an Tür-System übergeben',
      actor: 'System',
    });
    expect(text('DOOR', 'PIN_REVOKED').action).toBe('PIN am Tür-System gelöscht');
    expect(text('DOOR', 'PIN_ACCEPTED', 'USER')).toEqual({
      device: 'Tür',
      action: 'PIN eingegeben, angenommen',
      actor: 'Person',
    });
    expect(text('DOOR', 'PIN_REJECTED', 'USER').action).toBe('PIN eingegeben, abgelehnt');
    expect(text('DOOR', 'UNLOCK')).toEqual({
      device: 'Tür',
      action: 'entriegelt',
      actor: 'System',
    });
    expect(text('DOOR', 'LOCK').action).toBe('verriegelt');
    expect(text('LIGHT', 'ON')).toEqual({ device: 'Licht', action: 'an', actor: 'System' });
    // Von Hand schaltet nur die buchende Person die Lüftung (INT-37)
    expect(text('VENTILATION', 'OFF', 'USER')).toEqual({
      device: 'Lüftung',
      action: 'aus',
      actor: 'Person',
    });
    // Eine abweichende Rückmeldung speichert das Backend mit SYSTEM, ausgelöst hat sie das Gerät
    expect(text('LIGHT', 'REPORTED_OFF')).toEqual({
      device: 'Licht',
      action: 'meldet aus',
      actor: 'Gerät',
    });
    expect(text('LIGHT', 'REPORTED_ON').action).toBe('meldet an');
    // Was die Oberfläche noch nicht kennt, steht roh da statt zu fehlen
    expect(text('LIGHT', 'DIMMED')).toEqual({ device: 'Licht', action: 'DIMMED', actor: 'System' });
  });

  it('zeigt heute nur die Uhrzeit mit Sekunden, an anderen Tagen den Tag davor', () => {
    expect(eventTime(viennaTime(2026, 11, 2, 9, 58, 7), NOW)).toEqual({ time: '09:58:07' });
    // Kurzform des Wochentags je nach ICU mit oder ohne Punkt
    expect(eventTime(viennaTime(2026, 10, 30, 17, 4, 0), NOW)).toEqual({
      day: expect.stringMatching(/^Fr\.? 30\.10\.$/),
      time: '17:04:00',
    });
  });

  it('bietet im Filter nur Räume mit Zugangsart „Digital“ an, deaktivierte mit Hinweis', () => {
    // I-0.15 ist deaktiviert, IV-0.01 eine Schlüsselbox, II-0.03 offen
    const rooms = [
      ...adminRooms,
      adminRoom({ id: 21, name: 'II-0.03 Lernraum', buildingId: 2, accessType: 'OPEN' }),
    ];
    expect(logRoomGroups(rooms)).toEqual([
      {
        label: 'MCI I',
        options: [
          { value: 13, label: 'I-0.15 Projektraum (deaktiviert)' },
          { value: 11, label: 'I-1.04 Meeting' },
          { value: 12, label: 'I-2.01 Konferenz' },
        ],
      },
    ]);
  });

  it('liest den Raum aus der Adresse und nimmt sonst alle Räume', () => {
    expect(logRoomParam('12')).toBe(12);
    expect(logRoomParam(null)).toBeNull();
    expect(logRoomParam('')).toBeNull();
    expect(logRoomParam('abc')).toBeNull();
    expect(logRoomParam('0')).toBeNull();
    expect(logRoomParam('-3')).toBeNull();
    expect(logRoomParam('99999999999999999999')).toBeNull();
  });

  it('zählt Einträge in Worten', () => {
    expect(entryCount(0)).toBe('0 Einträge');
    expect(entryCount(1)).toBe('1 Eintrag');
    expect(entryCount(57)).toBe('57 Einträge');
  });

  it('lässt beim Blättern doppelte Einträge weg, die durch neue Einträge auf die nächste Seite rutschten', () => {
    const pages = [
      { content: [event(9), event(8), event(7)] },
      // Inzwischen kam Nummer 10 dazu: 7 steht jetzt auch oben auf der zweiten Seite
      { content: [event(7), event(6), event(5)] },
    ];
    expect(uniqueEvents(pages).map((entry) => entry.id)).toEqual([9, 8, 7, 6, 5]);
  });
});
