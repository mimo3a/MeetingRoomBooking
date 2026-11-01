import { ApiError } from '@/api/client';
import type { DoorEntry } from '@/api/doorSimulator';
import {
  deviceEventText,
  doorRoomGroups,
  eventTime,
  openedOutcome,
  pinError,
  rejectedOutcome,
} from '@/admin/doorSimulator';
import { pinHandoverText } from '@/booking/pinHandover';
import { viennaTime } from '@/lib/zone';
import { adminRoom, adminRooms } from '@/test/fakeAdminApi';

/** Montag, 2. November 2026, 10:02 in Wien. */
const NOW = viennaTime(2026, 11, 2, 10, 2);

function entry(patch: Partial<DoorEntry> = {}): DoorEntry {
  return {
    result: 'CHECKED_IN',
    roomId: 11,
    roomName: 'I-1.04 Meeting',
    bookingId: 501,
    userName: 'Lena Lehrende',
    start: viennaTime(2026, 11, 2, 10, 0).toISOString(),
    end: viennaTime(2026, 11, 2, 11, 0).toISOString(),
    checkedInAt: viennaTime(2026, 11, 2, 10, 1).toISOString(),
    checkinSource: 'DOOR_SYSTEM',
    ...patch,
  };
}

describe('Türsystem-Simulator: Rechnen und Texte', () => {
  it('bietet nur aktive Räume mit Türsystem an, nach Gebäude gruppiert', () => {
    const rooms = [
      ...adminRooms,
      adminRoom({ id: 42, name: 'IV-0.04 Lernnische', buildingId: 4, buildingName: 'MCI IV' }),
    ];
    expect(doorRoomGroups(rooms)).toEqual([
      {
        label: 'MCI I',
        options: [
          { value: 11, label: 'I-1.04 Meeting' },
          { value: 12, label: 'I-2.01 Konferenz' },
        ],
      },
      { label: 'MCI IV', options: [{ value: 42, label: 'IV-0.04 Lernnische' }] },
    ]);
  });

  it('prüft den PIN wie das Tastenfeld: Pflicht, nur Ziffern, sechs Stück', () => {
    expect(pinError('')).toBe('Gib den PIN ein.');
    expect(pinError('   ')).toBe('Gib den PIN ein.');
    expect(pinError('12a456')).toBe('Der PIN besteht nur aus Ziffern.');
    expect(pinError('4711')).toBe('Der PIN hat 6 Ziffern.');
    expect(pinError(' 012345 ')).toBeUndefined();
  });

  it('beschreibt jeden Eintrag des Ereignislogs in Worten', () => {
    const text = (device: 'DOOR' | 'LIGHT' | 'VENTILATION', action: string, actor = 'SYSTEM') =>
      deviceEventText({ device, action, actor: actor as 'SYSTEM' | 'USER' });
    expect(text('DOOR', 'PIN_PROVISIONED')).toEqual({
      action: 'PIN an Tür-System übergeben',
      result: 'übernommen',
    });
    expect(text('DOOR', 'PIN_REVOKED')).toEqual({
      action: 'PIN am Tür-System gelöscht',
      result: 'gelöscht',
    });
    expect(text('DOOR', 'PIN_ACCEPTED', 'USER')).toEqual({
      action: 'PIN an der Tür eingegeben',
      result: 'angenommen',
    });
    expect(text('DOOR', 'PIN_REJECTED', 'USER')).toEqual({
      action: 'PIN an der Tür eingegeben',
      result: 'abgelehnt',
    });
    expect(text('DOOR', 'UNLOCK')).toEqual({ action: 'Tür', result: 'entriegelt' });
    expect(text('DOOR', 'LOCK')).toEqual({ action: 'Tür', result: 'verriegelt' });
    expect(text('LIGHT', 'ON')).toEqual({ action: 'Licht', result: 'an' });
    expect(text('VENTILATION', 'OFF')).toEqual({ action: 'Lüftung', result: 'aus' });
    expect(text('VENTILATION', 'ON', 'USER')).toEqual({
      action: 'Lüftung, von Hand',
      result: 'an',
    });
    expect(text('LIGHT', 'REPORTED_OFF')).toEqual({ action: 'Licht meldet', result: 'aus' });
    // Was die Oberfläche noch nicht kennt, steht roh da statt zu fehlen
    expect(text('LIGHT', 'DIMMED')).toEqual({ action: 'Licht', result: 'DIMMED' });
  });

  it('zeigt heute nur die Uhrzeit mit Sekunden, an anderen Tagen den Tag davor', () => {
    expect(eventTime(viennaTime(2026, 11, 2, 9, 58, 7), NOW)).toEqual({ time: '09:58:07' });
    // Kurzform des Wochentags je nach ICU mit oder ohne Punkt
    expect(eventTime(viennaTime(2026, 10, 30, 17, 4, 0), NOW)).toEqual({
      day: expect.stringMatching(/^Fr\.? 30\.10\.$/),
      time: '17:04:00',
    });
  });

  it('sagt nach dem Check-in an der Tür, wer wann eingecheckt ist', () => {
    expect(openedOutcome(entry(), NOW)).toEqual({
      opened: true,
      title: 'Tür geöffnet, eingecheckt',
      text: 'Lena Lehrende ist um 10:01 an der Tür eingecheckt. Buchung heute 10:00 bis 11:00 in I-1.04 Meeting.',
    });
  });

  it('sagt bei einer schon eingecheckten Buchung, seit wann und wo', () => {
    expect(openedOutcome(entry({ result: 'OPENED', checkinSource: 'APP' }), NOW)).toEqual({
      opened: true,
      title: 'Tür geöffnet',
      text: 'Die Buchung von Lena Lehrende ist schon seit 10:01 in der App eingecheckt. Buchung heute 10:00 bis 11:00 in I-1.04 Meeting.',
    });
  });

  it('nimmt bei einer Ablehnung die Meldung des Servers', () => {
    const rejected = new ApiError(422, {
      code: 'PIN_INVALID',
      detail: 'PIN ungültig: Er gehört zu keiner laufenden oder kommenden Buchung in diesem Raum.',
    });
    expect(rejectedOutcome(rejected)).toEqual({
      opened: false,
      title: 'Tür bleibt zu',
      text: 'PIN ungültig: Er gehört zu keiner laufenden oder kommenden Buchung in diesem Raum.',
    });
  });

  it('sagt ohne Antwort des Simulators, was mit der Verbindung ist', () => {
    expect(rejectedOutcome(new TypeError('Failed to fetch'))).toEqual({
      opened: false,
      title: 'Eingabe nicht angekommen',
      text: 'Keine Verbindung zum Server. Prüfe deine Verbindung und versuch es noch einmal.',
    });
    expect(rejectedOutcome(new ApiError(500, { detail: 'Fehler' })).title).toBe(
      'Eingabe nicht angekommen',
    );
  });

  it('formuliert den Hinweis zur PIN-Übergabe wie die Story, mit Raumcode', () => {
    expect(pinHandoverText('482913', 'I-1.04 Meeting')).toBe(
      'PIN 482913 für Raum I-1.04 an Tür-System übergeben (Simulation)',
    );
    // Ohne Code im Namen steht der ganze Name
    expect(pinHandoverText('482913', 'Aula')).toBe(
      'PIN 482913 für Raum Aula an Tür-System übergeben (Simulation)',
    );
  });
});
