import { ApiError } from '@/api/client';
import type { DeviceState, RoomDevices } from '@/api/devices';
import {
  AFTER_CHECKIN_FAST_MS,
  bookingChangedMeanwhile,
  DEVICE_FAST_POLL_MS,
  DEVICE_POLL_MS,
  devicePollInterval,
  noDevicesText,
  roomHidden,
  stateDetail,
  stateOf,
  stateWord,
  switchFailure,
  switchHint,
} from '@/booking/deviceState';
import { viennaTime } from '@/lib/zone';

/** Montag, 2. November 2026, 10:12 in Wien. */
const NOW = viennaTime(2026, 11, 2, 10, 12);

function state(patch: Partial<DeviceState> & Pick<DeviceState, 'device'>): DeviceState {
  return { on: true, changedBy: 'SYSTEM', pending: false, reported: null, offAt: null, ...patch };
}

function room(devices: DeviceState[], patch: Partial<RoomDevices> = {}): RoomDevices {
  return {
    roomId: 12,
    controlled: true,
    ventilationOverridable: true,
    lightOverridable: true,
    devices,
    ...patch,
  };
}

describe('Gerätepanel: Rechnen und Texte', () => {
  it('nennt den Zustand in einem Wort: Tür entriegelt oder verriegelt, sonst an oder aus', () => {
    expect(stateWord('DOOR', true)).toBe('Entriegelt');
    expect(stateWord('DOOR', false)).toBe('Verriegelt');
    expect(stateWord('LIGHT', true)).toBe('An');
    expect(stateWord('VENTILATION', false)).toBe('Aus');
  });

  it('sagt, was gerade passiert: Befehl unterwegs vor abweichender Meldung vor Nachlauf', () => {
    expect(stateDetail(state({ device: 'DOOR', pending: true }))).toBe('Wird entriegelt …');
    expect(stateDetail(state({ device: 'DOOR', on: false, pending: true }))).toBe(
      'Wird verriegelt …',
    );
    expect(stateDetail(state({ device: 'LIGHT', pending: true, reported: false }))).toBe(
      'Wird eingeschaltet …',
    );
    expect(stateDetail(state({ device: 'VENTILATION', on: false, pending: true }))).toBe(
      'Wird ausgeschaltet …',
    );
    // Gemeldet anders als gesendet, etwa ein Taster am Aktor (KNX): angezeigt, nicht erzwungen
    expect(stateDetail(state({ device: 'LIGHT', reported: false }))).toBe('Meldet: aus');
    expect(stateDetail(state({ device: 'DOOR', reported: false }))).toBe('Meldet: verriegelt');
    expect(stateDetail(state({ device: 'LIGHT', reported: true }))).toBeUndefined();
    expect(
      stateDetail(
        state({ device: 'VENTILATION', offAt: viennaTime(2026, 11, 2, 10, 25).toISOString() }),
      ),
    ).toBe('Nachlauf bis 10:25');
    expect(stateDetail(state({ device: 'VENTILATION', on: false, changedBy: 'USER' }))).toBe(
      'Von dir geschaltet',
    );
    expect(stateDetail(state({ device: 'LIGHT', on: false, changedBy: 'USER' }))).toBe(
      'Von dir geschaltet',
    );
    expect(stateDetail(state({ device: 'VENTILATION' }))).toBeUndefined();
  });

  it('nimmt ein fehlendes Gerät als aus, statt die Zeile zu verlieren', () => {
    expect(stateOf(room([]), 'LIGHT')).toEqual({
      device: 'LIGHT',
      on: false,
      changedBy: 'SYSTEM',
      pending: false,
      reported: null,
      offAt: null,
    });
  });

  it('fragt alle 10 s nach, schneller solange ein Befehl unterwegs ist oder der Check-in gerade war', () => {
    const calm = room([state({ device: 'DOOR' }), state({ device: 'VENTILATION' })]);
    const busy = room([state({ device: 'DOOR' }), state({ device: 'VENTILATION', pending: true })]);
    const longAgo = new Date(NOW.getTime() - 10 * 60_000);
    expect(devicePollInterval(calm, longAgo, NOW.getTime())).toBe(DEVICE_POLL_MS);
    expect(devicePollInterval(busy, longAgo, NOW.getTime())).toBe(DEVICE_FAST_POLL_MS);
    expect(devicePollInterval(undefined, null, NOW.getTime())).toBe(DEVICE_POLL_MS);
    // Das Backend schaltet nach dem Commit auf eigenem Thread: kurz nach dem Check-in schneller
    const justNow = new Date(NOW.getTime() - 5_000);
    expect(devicePollInterval(calm, justNow, NOW.getTime())).toBe(DEVICE_FAST_POLL_MS);
    expect(
      devicePollInterval(calm, new Date(NOW.getTime() - AFTER_CHECKIN_FAST_MS), NOW.getTime()),
    ).toBe(DEVICE_POLL_MS);
    expect(DEVICE_POLL_MS).toBe(10_000);
    expect(DEVICE_FAST_POLL_MS).toBe(2_000);
  });

  it('erklärt unter den Schaltern Wahl und Nachlauf, oder warum sie gesperrt sind', () => {
    expect(switchHint(true)).toBe(
      'Licht und Lüftung schaltest du selbst, solange deine Buchung läuft. Am Ende geht das Licht aus, eine laufende Lüftung noch 10 Minuten später.',
    );
    expect(switchHint(false)).toBe(
      'Licht und Lüftung lassen sich nur während deiner eingecheckten Buchung schalten.',
    );
  });

  it('sagt nach einem Fehler, welcher Zustand bleibt und warum', () => {
    expect(switchFailure('VENTILATION', new TypeError('Failed to fetch'), true)).toBe(
      'Die Lüftung bleibt an. Keine Verbindung zum Server. Prüfe deine Verbindung und versuch es noch einmal.',
    );
    const ended = new ApiError(409, {
      status: 409,
      detail: 'Die Lüftung lässt sich nur während einer eingecheckten Buchung steuern.',
    });
    expect(switchFailure('VENTILATION', ended, false)).toBe(
      'Die Lüftung bleibt aus. Die Lüftung lässt sich nur während einer eingecheckten Buchung steuern.',
    );
    const foreign = new ApiError(403, {
      detail: 'Nur die eingecheckte buchende Person kann die Lüftung steuern.',
    });
    expect(switchFailure('VENTILATION', foreign, true)).toBe(
      'Die Lüftung bleibt an. Nur die eingecheckte buchende Person kann die Lüftung steuern.',
    );
    // 5xx: nicht die Meldung des Servers, sondern was zu tun ist
    expect(
      switchFailure('VENTILATION', new ApiError(500, { detail: 'NullPointerException' }), true),
    ).toBe(
      'Die Lüftung bleibt an. Der Server hat einen Fehler gemeldet. Versuch es gleich noch einmal.',
    );
    // 404: Raum deaktiviert oder Student-Flag weg; „Raum 12 existiert nicht.“ stimmt für die Person nicht
    const hidden = new ApiError(404, { detail: 'Raum 12 existiert nicht.' });
    expect(switchFailure('VENTILATION', hidden, true)).toBe(
      'Die Lüftung bleibt an. Der Raum ist gerade deaktiviert oder für dich nicht mehr freigegeben.',
    );
    expect(switchFailure('LIGHT', new TypeError('Failed to fetch'), false)).toBe(
      'Das Licht bleibt aus. Keine Verbindung zum Server. Prüfe deine Verbindung und versuch es noch einmal.',
    );
    expect(roomHidden(hidden)).toBe(true);
    expect(roomHidden(ended)).toBe(false);
    expect(bookingChangedMeanwhile(ended)).toBe(true);
    expect(bookingChangedMeanwhile(foreign)).toBe(true);
    expect(bookingChangedMeanwhile(hidden)).toBe(true);
    expect(bookingChangedMeanwhile(new TypeError('Failed to fetch'))).toBe(false);
  });

  it('nennt statt des Panels die Zugangsart', () => {
    expect(noDevicesText('KEYBOX')).toEqual({
      title: 'Keine Gerätesteuerung.',
      text: 'Der Raum hat eine Schlüsselbox, Licht und Lüftung bedienst du im Raum selbst.',
    });
    expect(noDevicesText('OPEN').text).toBe(
      'Der Raum ist offen, Licht und Lüftung bedienst du im Raum selbst.',
    );
    expect(noDevicesText('DIGITAL').text).toMatch(
      /^Für diesen Raum meldet das System gerade keine/,
    );
  });
});
