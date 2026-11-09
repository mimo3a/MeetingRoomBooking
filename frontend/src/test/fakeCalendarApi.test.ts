import { viennaTime } from '@/lib/zone';
import { fakeBooking, rooms, users } from '@/test/fakeApi';
import { createFakeCalendarApi, fakeIcs, UID_DOMAIN } from '@/test/fakeCalendarApi';

/*
 * Der Vitest-Ersatz des Kalenderexports (INT-41) liefert, was er verspricht: einen gültigen Kalender
 * nach RFC 5545 und dieselben Regeln wie das Backend (Status, Dateiname, UID). Sonst prüften Tests
 * der Oberfläche gegen etwas, das es so nicht gibt (Prüfung INT-41).
 */

const NOW = viennaTime(2026, 11, 9, 9, 50);
const LENA = users.USER.id;
const salon = rooms.find((room) => room.id === 41)!;

function unfolded(text: string): string[] {
  return text.replace(/\r\n /g, '').split('\r\n');
}

describe('fakeCalendarApi', () => {
  it('schreibt einen gültigen Kalender: CRLF, 75 Oktette, VTIMEZONE zur TZID, DTSTAMP je Termin', () => {
    const booking = fakeBooking({
      id: 7,
      roomId: salon.id,
      userId: LENA,
      start: viennaTime(2026, 11, 10, 10, 0),
      end: viennaTime(2026, 11, 10, 11, 0),
    });

    const text = fakeIcs(
      [{ booking, room: { ...salon, name: `${salon.name}, ${'Ä'.repeat(40)}` } }],
      undefined,
      NOW,
    );

    expect(text.startsWith('BEGIN:VCALENDAR\r\nVERSION:2.0\r\n')).toBe(true);
    expect(text.endsWith('END:VCALENDAR\r\n')).toBe(true);
    expect(text).not.toMatch(/[^\r]\n/);
    for (const line of text.split('\r\n')) {
      expect(new TextEncoder().encode(line).length, line).toBeLessThanOrEqual(75);
    }
    const lines = unfolded(text);
    expect(lines).toContain('BEGIN:VTIMEZONE');
    expect(lines).toContain('TZID:Europe/Vienna');
    expect(lines).toContain('DTSTAMP:20261109T085000Z');
    expect(lines).toContain(`UID:buchung-7@${UID_DOMAIN}`);
    expect(lines).toContain('DTSTART;TZID=Europe/Vienna:20261110T100000');
    expect(lines).toContain('SEQUENCE:0');
    expect(lines).toContain('STATUS:CONFIRMED');
    expect(lines).toContain('TRANSP:OPAQUE');
    // Komma geschützt wie TEXT verlangt
    expect(lines.find((line) => line.startsWith('SUMMARY:'))).toContain('Altbau Salon\\, ÄÄ');
  });

  it('nimmt Status wie das Backend: abgelaufene Reservierung freigegeben, stornierte abgesagt', () => {
    const start = viennaTime(2026, 11, 9, 9, 0);
    const expired = fakeBooking({
      id: 8,
      roomId: salon.id,
      userId: LENA,
      start,
      end: viennaTime(2026, 11, 9, 11, 0),
    });
    const cancelled = fakeBooking({
      id: 9,
      roomId: salon.id,
      userId: LENA,
      start: viennaTime(2026, 11, 10, 9, 0),
      end: viennaTime(2026, 11, 10, 10, 0),
      status: 'CANCELLED',
    });

    const lines = unfolded(
      fakeIcs(
        [
          { booking: expired, room: salon },
          { booking: cancelled, room: salon },
        ],
        'MCI Raumbuchung',
        NOW,
      ),
    );

    expect(lines).toContain('SUMMARY:Freigegeben: Raumbuchung IV-0.01 Altbau Salon');
    expect(lines).toContain('SUMMARY:Storniert: Raumbuchung IV-0.01 Altbau Salon');
    expect(lines.filter((line) => line === 'STATUS:CANCELLED')).toHaveLength(2);
    expect(lines.filter((line) => line === 'SEQUENCE:1')).toHaveLength(2);
    expect(lines.filter((line) => line === 'TRANSP:TRANSPARENT')).toHaveLength(2);
  });

  it('nennt die Datei wie BookingCalendar.filename und beantwortet HEAD auf das Abo', async () => {
    const booking = fakeBooking({
      id: 10,
      roomId: salon.id,
      userId: LENA,
      start: viennaTime(2026, 11, 10, 10, 0),
      end: viennaTime(2026, 11, 10, 11, 0),
    });
    const api = createFakeCalendarApi({
      bookings: () => [booking],
      rooms: () => [{ ...salon, name: 'Großer Hörsaal' }],
      users: () => Object.values(users),
    });
    const headers = new Headers({ Authorization: `Bearer token-${LENA}` });

    const file = (await api.handle({ url: new URL('http://x/api/v1/bookings/10.ics'), headers }))!;
    expect(file.headers.get('Content-Disposition')).toBe(
      'attachment; filename="raumbuchung-2026-11-10-Grosser-Hoersaal.ics"',
    );

    api.feeds.set(LENA, { token: 'z'.repeat(43), createdAt: NOW, lastUsedAt: null });
    const head = (await api.handle({
      url: new URL(`http://x/api/v1/bookings/me.ics?token=${'z'.repeat(43)}`),
      init: { method: 'HEAD' },
      headers: new Headers(),
    }))!;
    expect(head.status).toBe(200);
    expect(head.headers.get('Content-Type')).toBe('text/calendar;charset=UTF-8');
  });
});
