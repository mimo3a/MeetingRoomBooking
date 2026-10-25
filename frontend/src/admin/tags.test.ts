import { ApiError } from '@/api/client';
import { CONFLICT_FALLBACK } from '@/admin/facilityForms';
import {
  countTagUsage,
  deleteImpact,
  sortTags,
  tagErrorText,
  usageLabel,
  usageOf,
  validateTagName,
} from '@/admin/tags';
import { adminRooms } from '@/test/fakeAdminApi';

describe('validateTagName', () => {
  it('verlangt einen Namen, auch wenn nur Leerzeichen eingegeben sind', () => {
    expect(validateTagName('')).toBe('Gib einen Namen ein.');
    expect(validateTagName('   ')).toBe('Gib einen Namen ein.');
  });

  it('erlaubt 50 Zeichen und nennt bei mehr die Länge', () => {
    expect(validateTagName('x'.repeat(50))).toBeUndefined();
    expect(validateTagName('x'.repeat(57))).toBe('Höchstens 50 Zeichen, du hast 57.');
  });

  it('zählt Leerzeichen am Rand nicht mit, wie das Backend nach dem Trimmen', () => {
    expect(validateTagName(`  ${'x'.repeat(50)}  `)).toBeUndefined();
  });
});

describe('sortTags', () => {
  it('sortiert nach deutschem Alphabet ohne Rücksicht auf Groß- und Kleinschreibung', () => {
    const sorted = sortTags([
      { id: 1, name: 'whiteboard', predefined: false },
      { id: 2, name: 'Ölfarben', predefined: false },
      { id: 3, name: 'Beamer', predefined: true },
    ]);
    expect(sorted.map((tag) => tag.name)).toEqual(['Beamer', 'Ölfarben', 'whiteboard']);
  });
});

describe('countTagUsage', () => {
  it('zählt je Tag alle Räume, deaktivierte eingeschlossen und gesondert', () => {
    const usage = countTagUsage(adminRooms);

    expect(usageOf(usage, 4)).toMatchObject({ total: 3, inactive: 1 });
    expect(usageOf(usage, 1)).toMatchObject({ total: 3, inactive: 0 });
    expect(usageOf(usage, 3)).toMatchObject({ total: 1, inactive: 0 });
    // Tag ohne Raum
    expect(usageOf(usage, 5)).toMatchObject({ total: 0, inactive: 0, rooms: [] });
  });

  it('nennt aktive Räume vor deaktivierten', () => {
    const rooms = usageOf(countTagUsage(adminRooms), 4).rooms;
    expect(rooms.map((room) => room.name)).toEqual([
      'I-1.04 Meeting',
      'I-2.01 Konferenz',
      'I-0.15 Projektraum',
    ]);
  });
});

describe('usageLabel', () => {
  it.each([
    [0, 'In keinem Raum'],
    [1, 'In 1 Raum'],
    [3, 'In 3 Räumen'],
  ])('beschreibt %i Räume als „%s“', (total, text) => {
    expect(usageLabel({ total, inactive: 0, rooms: [] })).toBe(text);
  });
});

describe('deleteImpact', () => {
  const final = 'Das lässt sich nicht rückgängig machen.';

  it.each([
    [{ total: 0, inactive: 0 }, `Kein Raum hat diesen Tag. ${final}`],
    [{ total: 1, inactive: 0 }, `1 Raum hat diesen Tag und verliert ihn. ${final}`],
    [{ total: 1, inactive: 1 }, `1 deaktivierter Raum hat diesen Tag und verliert ihn. ${final}`],
    [{ total: 3, inactive: 0 }, `3 Räume haben diesen Tag und verlieren ihn. ${final}`],
    [
      { total: 3, inactive: 1 },
      `3 Räume haben diesen Tag und verlieren ihn, davon 1 deaktiviert. ${final}`,
    ],
  ])('nennt die betroffenen Räume (%o)', (counts, text) => {
    expect(deleteImpact({ ...counts, rooms: [] }, 'success')).toBe(text);
  });

  it('rät keine Zahl, wenn die Räume nicht geladen werden konnten oder noch laden', () => {
    const usage = { total: 0, inactive: 0, rooms: [] };
    expect(deleteImpact(usage, 'error')).toMatch(/konnte nicht geladen werden/);
    expect(deleteImpact(usage, 'error')).not.toMatch(/Kein Raum/);
    expect(deleteImpact(usage, 'pending')).toMatch(/werden noch gezählt/);
  });
});

describe('tagErrorText', () => {
  it('zeigt einen vergebenen Namen (409) beim Anlegen und Umbenennen am Feld', () => {
    const conflict = new ApiError(409, { detail: 'Ein Tag „Beamer“ existiert bereits.' });
    expect(tagErrorText(conflict, 'create', 'beamer')).toEqual({
      field: 'Einen Tag „beamer“ gibt es schon. Wähle einen anderen Namen.',
    });
    expect(tagErrorText(conflict, 'rename', 'Beamer').field).toMatch(/gibt es schon/);
  });

  it('zeigt ein anderes 409 beim Anlegen mit der Meldung des Servers als Hinweis', () => {
    const integrity = new ApiError(409, { detail: 'Die Änderung widerspricht bestehenden Daten.' });
    expect(tagErrorText(integrity, 'create', 'Flipchart')).toEqual({
      notice: 'Die Änderung widerspricht bestehenden Daten.',
    });
    expect(tagErrorText(new ApiError(409, {}), 'rename', 'Flipchart').notice).toBe(
      CONFLICT_FALLBACK,
    );
  });

  it('übernimmt die Meldung des Backends für das Feld aus einer 400-Antwort', () => {
    const invalid = new ApiError(400, { errors: { name: 'Höchstens 50 Zeichen.' } });
    expect(tagErrorText(invalid, 'create', 'x')).toEqual({ field: 'Höchstens 50 Zeichen.' });
  });

  it('meldet einen vordefinierten Tag beim Löschen (409) als Hinweis', () => {
    expect(tagErrorText(new ApiError(409, {}), 'delete', 'Beamer')).toEqual({
      notice: '„Beamer“ gehört zum Kernset und lässt sich nicht löschen.',
    });
  });

  it('unterscheidet fehlende Verbindung, verschwundenen Tag und Serverfehler', () => {
    expect(tagErrorText(new TypeError('Failed to fetch'), 'create', 'x').notice).toMatch(
      /Keine Verbindung/,
    );
    expect(tagErrorText(new ApiError(404, {}), 'rename', 'x').notice).toMatch(/gibt es nicht mehr/);
    expect(tagErrorText(new ApiError(500, {}), 'delete', 'x').notice).toBe(
      'Der Server konnte den Tag gerade nicht löschen. Versuch es noch einmal.',
    );
  });
});
