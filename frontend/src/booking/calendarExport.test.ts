import { fetchBookingIcs, webcalUrl } from '@/api/calendar';
import { tokenStore } from '@/auth/tokenStore';
import { addToCalendarLabel, icsFilename, saveCalendarFile } from '@/booking/calendarExport';
import { viennaTime } from '@/lib/zone';
import { json } from '@/test/fakeApi';

/** Montag, 9. November 2026, 09:50 in Wien. */
const NOW = viennaTime(2026, 11, 9, 9, 50);

describe('icsFilename', () => {
  it('nennt Tag in Wien und Raum wie das Backend', () => {
    expect(
      icsFilename({
        roomName: 'I-0.15 Projektraum',
        start: viennaTime(2026, 11, 10, 10, 0).toISOString(),
      }),
    ).toBe('raumbuchung-2026-11-10-I-0.15-Projektraum.ics');
  });

  it('nimmt den Wiener Tag, auch wenn in UTC noch der Vortag ist', () => {
    // 00:30 in Wien ist 23:30 UTC am Vortag; die Zone des Geräts (Los Angeles, Tokio) spielt keine Rolle
    expect(icsFilename({ roomName: 'X', start: '2026-11-08T23:30:00Z' })).toBe(
      'raumbuchung-2026-11-09-X.ics',
    );
  });

  it('macht Umlaute und Sonderzeichen zu ASCII und lässt leere Namen weg', () => {
    const start = '2026-11-09T09:00:00Z';
    expect(icsFilename({ roomName: 'Bürö „Süd“ / 3', start })).toBe(
      'raumbuchung-2026-11-09-Bueroe-Sued-3.ics',
    );
    expect(icsFilename({ roomName: '会议室', start })).toBe('raumbuchung-2026-11-09.ics');
    expect(icsFilename({ roomName: 'A'.repeat(60), start })).toBe(
      `raumbuchung-2026-11-09-${'A'.repeat(40)}.ics`,
    );
  });

  it('schreibt ß und Umlaute wie im Deutschen, wie das Backend', () => {
    const start = '2026-11-09T09:00:00Z';
    // Wie BookingCalendarTest#filenameHasViennaDayAndRoomInAscii, auch groß und zerlegt (u + Trema)
    expect(icsFilename({ roomName: 'Großer Hörsaal ÄÖÜ ẞ Café', start })).toBe(
      'raumbuchung-2026-11-09-Grosser-Hoersaal-AeOeUe-SS-Cafe.ics',
    );
    expect(icsFilename({ roomName: 'Büro', start })).toBe('raumbuchung-2026-11-09-Buero.ics');
  });
});

describe('addToCalendarLabel', () => {
  it('beginnt mit dem sichtbaren Text und nennt die Buchung', () => {
    expect(
      addToCalendarLabel(
        {
          roomName: 'I-0.15 Projektraum',
          start: viennaTime(2026, 11, 10, 10, 0).toISOString(),
          end: viennaTime(2026, 11, 10, 11, 0).toISOString(),
        },
        NOW,
      ),
    ).toBe('Zum Kalender hinzufügen: I-0.15 Projektraum morgen von 10:00 bis 11:00');
  });
});

describe('saveCalendarFile', () => {
  // jsdom kennt keine Blob-Adressen: ersetzt und danach zurückgesetzt
  const original = { create: URL.createObjectURL, revoke: URL.revokeObjectURL };
  afterEach(() => {
    vi.restoreAllMocks();
    URL.createObjectURL = original.create;
    URL.revokeObjectURL = original.revoke;
  });

  it('gibt den Text als text/calendar mit Dateinamen an den Download', async () => {
    let blob: Blob | undefined;
    const create = vi.fn((value: Blob) => {
      blob = value;
      return 'blob:kalender';
    });
    URL.createObjectURL = create;
    URL.revokeObjectURL = vi.fn();
    const clicks: HTMLAnchorElement[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      clicks.push(this);
    });

    saveCalendarFile('BEGIN:VCALENDAR\r\nEND:VCALENDAR\r\n', 'raumbuchung.ics');

    expect(clicks).toHaveLength(1);
    expect(clicks[0]!.download).toBe('raumbuchung.ics');
    expect(clicks[0]!.getAttribute('href')).toBe('blob:kalender');
    // Der Link ist danach wieder weg
    expect(document.querySelector('a[download]')).toBeNull();
    expect(blob?.type).toBe('text/calendar;charset=utf-8');
    expect(await blob?.text()).toBe('BEGIN:VCALENDAR\r\nEND:VCALENDAR\r\n');
  });
});

describe('fetchBookingIcs', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    tokenStore.clear();
  });

  it('holt die Datei mit Token und erlaubt Problem Details', async () => {
    tokenStore.set('token-2');
    const fetchMock = vi.fn(
      async () =>
        new Response('BEGIN:VCALENDAR\r\nEND:VCALENDAR\r\n', {
          status: 200,
          headers: { 'Content-Type': 'text/calendar;charset=UTF-8' },
        }),
    );
    vi.stubGlobal('fetch', fetchMock);

    await expect(fetchBookingIcs(42)).resolves.toBe('BEGIN:VCALENDAR\r\nEND:VCALENDAR\r\n');

    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('/api/v1/bookings/42.ics');
    const headers = init.headers as Record<string, string>;
    expect(headers.Authorization).toBe('Bearer token-2');
    expect(headers.Accept).toBe('text/calendar, application/problem+json');
  });

  it('lehnt eine Antwort ab, die kein Kalender ist', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => json(200, { id: 42 })),
    );

    await expect(fetchBookingIcs(42)).rejects.toThrow('keine Kalenderdatei');
  });
});

describe('webcalUrl', () => {
  it('ersetzt https und http durch webcal', () => {
    expect(webcalUrl('https://raumbuchung.example.org/api/v1/bookings/me.ics?token=abc')).toBe(
      'webcal://raumbuchung.example.org/api/v1/bookings/me.ics?token=abc',
    );
    expect(webcalUrl('http://localhost:5173/api/v1/bookings/me.ics?token=abc')).toBe(
      'webcal://localhost:5173/api/v1/bookings/me.ics?token=abc',
    );
  });
});
