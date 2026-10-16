import { ApiError } from '@/api/client';
import { buildFacilityTree, floorOptions, floorTitle } from '@/admin/facilities';
import { splitRoomName } from '@/timeline/labels';
import {
  buildingValues,
  CONFLICT_FALLBACK,
  focusFirstError,
  moveToNotice,
  removeErrorText,
  roomValues,
  saveErrors,
  TAGS_GONE,
  toBuildingRequest,
  toFloorRequest,
  toRoomRequest,
  validateBuilding,
  validateFloor,
  validateRoom,
  type RoomValues,
} from '@/admin/facilityForms';
import {
  fromDayRows,
  localizeWeekdays,
  summarizeHours,
  toDayRows,
  validateDayRows,
} from '@/admin/openingHours';
import { adminBuildings, adminRooms } from '@/test/fakeAdminApi';

const mciOne = adminBuildings[0]!;

/** Gültige Werte für einen neuen Raum; `patch` ändert einzelne. */
function room(patch: Partial<RoomValues> = {}): RoomValues {
  return {
    ...roomValues(undefined, 100, mciOne.openingHours),
    name: 'I-0.20 Lernraum',
    seats: '6',
    accessType: 'OPEN',
    ...patch,
  };
}

describe('Öffnungszeiten', () => {
  it('macht sieben Zeilen ab Montag, eigene Tage mit Haken und Zeiten ohne Sekunden', () => {
    const rows = toDayRows([{ weekday: 'TUESDAY', open: '09:00:00', close: '17:30:00' }]);

    expect(rows.map((row) => row.weekday)).toEqual([
      'MONDAY',
      'TUESDAY',
      'WEDNESDAY',
      'THURSDAY',
      'FRIDAY',
      'SATURDAY',
      'SUNDAY',
    ]);
    expect(rows[1]).toEqual({ weekday: 'TUESDAY', set: true, open: '09:00', close: '17:30' });
    expect(rows[0]).toEqual({ weekday: 'MONDAY', set: false, open: '08:00', close: '18:00' });
  });

  it('schlägt für Tage ohne eigene Zeit die des Gebäudes vor', () => {
    const rows = toDayRows([], mciOne.openingHours);

    expect(rows[0]).toEqual({ weekday: 'MONDAY', set: false, open: '07:00', close: '22:00' });
    expect(rows[6]).toEqual({ weekday: 'SUNDAY', set: false, open: '08:00', close: '18:00' });
  });

  it('schickt nur Tage mit Haken an die API', () => {
    const rows = toDayRows([], mciOne.openingHours).map((row) => ({
      ...row,
      set: row.weekday === 'MONDAY' || row.weekday === 'SUNDAY',
    }));

    expect(fromDayRows(rows)).toEqual([
      { weekday: 'MONDAY', open: '07:00', close: '22:00' },
      { weekday: 'SUNDAY', open: '08:00', close: '18:00' },
    ]);
  });

  it('verlangt Beginn und Ende und ein Ende nach dem Beginn, nur an Tagen mit Haken', () => {
    const rows = toDayRows([
      { weekday: 'MONDAY', open: '18:00', close: '08:00' },
      { weekday: 'TUESDAY', open: '', close: '12:00' },
      { weekday: 'WEDNESDAY', open: '10:00', close: '10:00' },
    ]);

    expect(validateDayRows(rows)).toEqual({
      MONDAY: 'Das Ende muss nach dem Beginn liegen.',
      TUESDAY: 'Gib Beginn und Ende an.',
      WEDNESDAY: 'Das Ende muss nach dem Beginn liegen.',
    });
    expect(validateDayRows(rows.map((row) => ({ ...row, set: false })))).toEqual({});
  });

  it('fasst gleiche Zeiten an aufeinanderfolgenden Tagen zusammen', () => {
    expect(summarizeHours(mciOne.openingHours)).toBe(
      'Mo bis Fr 07:00 bis 22:00, Sa 08:00 bis 18:00',
    );
    expect(
      summarizeHours([
        { weekday: 'MONDAY', open: '08:00', close: '12:00' },
        { weekday: 'WEDNESDAY', open: '08:00', close: '12:00' },
        { weekday: 'SATURDAY', open: '10:00', close: '14:00' },
        { weekday: 'SUNDAY', open: '10:00', close: '14:00' },
      ]),
    ).toBe('Mo 08:00 bis 12:00, Mi 08:00 bis 12:00, Sa und So 10:00 bis 14:00');
    expect(summarizeHours([])).toBe('immer geschlossen');
  });

  it('übersetzt englische Wochentage in Meldungen des Backends', () => {
    expect(localizeWeekdays('Ende muss nach dem Beginn liegen (MONDAY).')).toBe(
      'Ende muss nach dem Beginn liegen (Montag).',
    );
  });
});

describe('Baum und Beschriftungen', () => {
  it('ordnet Gebäude nach Namen, Stockwerke nach Ebene und Räume nach Namen mit Zahlen', () => {
    const rooms = [
      ...adminRooms,
      { ...adminRooms[0]!, id: 90, name: 'I-1.10 Fokus' },
      { ...adminRooms[0]!, id: 91, name: 'I-1.9 Nische' },
    ];
    const tree = buildFacilityTree([...adminBuildings].reverse(), rooms);

    expect(tree.map((node) => node.building.name)).toEqual(['MCI I', 'MCI IV', 'MCI V']);
    expect(tree[0]!.floors.map((node) => node.floor.level)).toEqual([0, 1, 2]);
    expect(tree[0]!.floors[1]!.rooms.map((entry) => entry.name)).toEqual([
      'I-1.04 Meeting',
      'I-1.9 Nische',
      'I-1.10 Fokus',
    ]);
    expect(tree[0]!.roomCount).toBe(5);
    expect(tree[2]!.floors).toEqual([]);
  });

  it('nennt ein Stockwerk ohne Namen nach seiner Ebene', () => {
    expect(floorTitle({ level: 0, name: null })).toBe('Erdgeschoss');
    expect(floorTitle({ level: 3, name: '  ' })).toBe('3. Obergeschoss');
    expect(floorTitle({ level: -1, name: null })).toBe('1. Untergeschoss');
    expect(floorTitle({ level: 1, name: '1. OG' })).toBe('1. OG');
  });

  it('trennt den Raumcode vom Namen wie überall in der App, auch bei einem Code allein', () => {
    expect(splitRoomName('I-0.12 Besprechung')).toEqual({ code: 'I-0.12', label: 'Besprechung' });
    expect(splitRoomName('Aula Nord')).toEqual({ code: '', label: 'Aula Nord' });
    // Vorher zerlegte die Verwaltung das anders: „I-1.04“ stand dort in der Lesestimme
    expect(splitRoomName('I-1.04')).toEqual({ code: 'I-1.04', label: '' });
  });

  it('gruppiert die Stockwerke im Raumformular nach Gebäude, das Stockwerk vorn, deaktivierte gekennzeichnet', () => {
    const options = floorOptions([
      ...adminBuildings,
      {
        ...mciOne,
        id: 9,
        name: 'Altbau',
        active: false,
        floors: [{ ...mciOne.floors[0]!, id: 900 }],
      },
    ]);

    expect(options.map((group) => group.label)).toEqual([
      'Altbau (Gebäude deaktiviert)',
      'MCI I',
      'MCI IV',
    ]);
    expect(options.flatMap((group) => group.options.map((option) => option.label))).toEqual([
      'Erdgeschoss · Altbau',
      'Erdgeschoss · MCI I',
      '1. Obergeschoss · MCI I',
      '2. Obergeschoss · MCI I',
      'Erdgeschoss · MCI IV',
      '1. Obergeschoss · MCI IV',
    ]);
  });
});

describe('Gebäude und Stockwerk prüfen', () => {
  it('verlangt beim Gebäude einen Namen und begrenzt Name und Adresse wie das Backend', () => {
    const values = buildingValues();
    expect(validateBuilding({ ...values, name: '  ' })).toEqual({ name: 'Gib einen Namen ein.' });
    expect(
      validateBuilding({ ...values, name: 'x'.repeat(101), address: 'y'.repeat(256) }),
    ).toEqual({
      name: 'Höchstens 100 Zeichen, du hast 101.',
      address: 'Höchstens 255 Zeichen, du hast 256.',
    });
  });

  it('schlägt für ein neues Gebäude Mo bis Fr 07:00 bis 22:00 und Sa 08:00 bis 18:00 vor', () => {
    const request = toBuildingRequest(
      { ...buildingValues(), name: ' MCI VI ', address: ' ' },
      true,
    );

    expect(request.name).toBe('MCI VI');
    expect(request.address).toBeNull();
    expect(summarizeHours(request.openingHours)).toBe(
      'Mo bis Fr 07:00 bis 22:00, Sa 08:00 bis 18:00',
    );
  });

  it('meldet Fehler der Öffnungszeiten je Tag', () => {
    const values = buildingValues(mciOne);
    values.hours[0] = { ...values.hours[0]!, close: '06:00' };

    expect(validateBuilding(values)).toEqual({
      'day:MONDAY': 'Das Ende muss nach dem Beginn liegen.',
    });
  });

  it('prüft die Ebene als ganze Zahl zwischen -10 und 100', () => {
    expect(validateFloor({ level: '', name: '' })).toEqual({
      level: 'Gib die Ebene ein, 0 ist das Erdgeschoss.',
    });
    expect(validateFloor({ level: '1.5', name: '' })).toEqual({
      level: 'Gib eine ganze Zahl ein.',
    });
    expect(validateFloor({ level: '-11', name: '' }).level).toBe(
      'Die Ebene liegt zwischen -10 und 100.',
    );
    expect(validateFloor({ level: '-10', name: '' })).toEqual({});
    expect(toFloorRequest({ level: ' 2 ', name: ' ' }, 4)).toEqual({
      buildingId: 4,
      level: 2,
      name: null,
    });
  });
});

describe('Raum prüfen und senden', () => {
  it('verlangt Name, Stockwerk, Plätze und Zugangsart; ohne Vorauswahl der Zugangsart', () => {
    const empty = roomValues(undefined, undefined, []);
    expect(empty.accessType).toBe('');
    expect(validateRoom(empty)).toEqual({
      name: 'Gib einen Namen ein.',
      floorId: 'Wähle ein Stockwerk.',
      seats: 'Gib die Zahl der Plätze ein.',
      accessType: 'Wähle eine Zugangsart.',
    });
  });

  it('prüft die Grenzen wie RoomRequest', () => {
    expect(validateRoom(room({ seats: '0', doors: '21', walkMinutes: '121' }))).toEqual({
      seats: 'Zwischen 1 und 1000 Plätze.',
      doors: 'Zwischen 1 und 20 Türen.',
      walkMinutes: 'Zwischen 0 und 120 Minuten.',
    });
    expect(validateRoom(room({ seats: '1000', doors: '20', walkMinutes: '0' }))).toEqual({});
  });

  it('prüft den Boxcode nur bei Schlüsselbox und dann auf genau 4 Ziffern', () => {
    expect(validateRoom(room({ keyboxPin: '12' }))).toEqual({});
    expect(validateRoom(room({ accessType: 'KEYBOX', keyboxPin: '12a4' }))).toEqual({
      keyboxPin: 'Der Boxcode hat genau 4 Ziffern, z. B. 4711.',
    });
    expect(validateRoom(room({ accessType: 'KEYBOX', keyboxPin: '' }))).toEqual({});
    expect(validateRoom(room({ accessType: 'KEYBOX', keyPickupInfo: 'x'.repeat(2001) }))).toEqual({
      keyPickupInfo: 'Höchstens 2000 Zeichen, du hast 2001.',
    });
  });

  it('schickt Boxcode und Abholhinweis nur bei Schlüsselbox, sonst null', () => {
    const values = room({ keyboxPin: '4711', keyPickupInfo: 'Box links' });

    expect(toRoomRequest({ ...values, accessType: 'KEYBOX' }, true)).toMatchObject({
      accessType: 'KEYBOX',
      keyboxPin: '4711',
      keyPickupInfo: 'Box links',
    });
    expect(toRoomRequest({ ...values, accessType: 'DIGITAL' }, true)).toMatchObject({
      keyboxPin: null,
      keyPickupInfo: null,
    });
  });

  it('schickt alle festen Felder, Tags und nur gewählte eigene Öffnungszeiten', () => {
    const existing = adminRooms.find((entry) => entry.id === 12)!;
    const values = roomValues(existing, undefined, mciOne.openingHours);

    expect(values.ownHours).toBe(true);
    expect(toRoomRequest(values, existing.active)).toEqual({
      floorId: 102,
      name: 'I-2.01 Konferenz',
      seats: 20,
      doors: 2,
      displayType: 'SCREEN',
      hasVentilation: false,
      hasShading: false,
      orientation: null,
      accessible: true,
      walkMinutes: 6,
      accessType: 'DIGITAL',
      studentBookable: false,
      keyPickupInfo: null,
      keyboxPin: null,
      active: true,
      openingHours: [{ weekday: 'FRIDAY', open: '08:00', close: '12:00' }],
      tagIds: [1, 2, 3, 4],
    });
    expect(toRoomRequest({ ...values, ownHours: false }, true).openingHours).toEqual([]);
  });

  it('prüft eigene Öffnungszeiten nur, wenn sie gewählt sind', () => {
    const values = room();
    values.hours[0] = { ...values.hours[0]!, set: true, open: '20:00', close: '08:00' };

    expect(validateRoom(values)).toEqual({});
    expect(validateRoom({ ...values, ownHours: true })).toEqual({
      'day:MONDAY': 'Das Ende muss nach dem Beginn liegen.',
    });
  });
});

describe('Antworten des Servers', () => {
  const badRequest = (errors: Record<string, string>) =>
    new ApiError(400, { status: 400, detail: 'Die Eingaben sind ungültig.', errors });

  it('legt Feldfehler aus 400 an ihr Feld, auch verschachtelte Schlüssel', () => {
    expect(
      saveErrors(
        badRequest({
          seats: 'Höchstens 1000 Sitzplätze.',
          'openingHours[0].close': 'Ende fehlt.',
          tagIds: 'Tag existiert nicht: [5]',
        }),
        'room',
        { name: 'X' },
      ),
    ).toEqual({
      seats: 'Höchstens 1000 Sitzplätze.',
      openingHours: 'Ende fehlt.',
      // Statt der Meldung des Servers ein Satz, der sagt, was passiert ist und was zu tun ist
      tagIds: TAGS_GONE,
    });
  });

  it('macht aus unbekannten Feldern und 400 ohne Felder einen Hinweis', () => {
    expect(saveErrors(badRequest({ buildingId: 'Gebäude existiert nicht.' }), 'floor', {})).toEqual(
      { notice: 'Gebäude existiert nicht.' },
    );
    // Auswahlfelder ohne Fehlerzeile: die Meldung gehört in den Hinweis, sonst stünde sie nirgends
    expect(
      saveErrors(
        badRequest({ displayType: 'Unbekannte Anzeige.', orientation: 'Unbekannte Richtung.' }),
        'room',
        {},
      ),
    ).toEqual({ notice: 'Unbekannte Anzeige. Unbekannte Richtung.' });
    expect(saveErrors(new ApiError(400, { detail: 'Failed to read request' }), 'room', {})).toEqual(
      {
        notice:
          'Der Server hat die Eingaben nicht angenommen. Prüfe sie und versuch es noch einmal.',
      },
    );
  });

  it('meldet 409 als vergebenen Namen bzw. vergebene Ebene am Feld, wenn der Server sie nennt', () => {
    // Meldungen wie in BuildingService, RoomService und FloorService
    expect(
      saveErrors(
        new ApiError(409, { detail: 'Ein Gebäude mit dem Namen „MCI I“ existiert bereits.' }),
        'building',
        { name: 'MCI I' },
      ),
    ).toEqual({ name: 'Ein Gebäude „MCI I“ gibt es schon. Wähle einen anderen Namen.' });
    expect(
      saveErrors(
        new ApiError(409, {
          detail: 'Auf diesem Stockwerk gibt es bereits einen Raum „I-1.04 Meeting“.',
        }),
        'room',
        { name: 'I-1.04 Meeting' },
      ),
    ).toEqual({
      name: 'Auf diesem Stockwerk gibt es schon einen Raum „I-1.04 Meeting“. Wähle einen anderen Namen.',
    });
    expect(
      saveErrors(
        new ApiError(409, { detail: 'Das Gebäude hat bereits ein Stockwerk auf Ebene 1.' }),
        'floor',
        { level: 1 },
      ),
    ).toEqual({ level: 'Dieses Gebäude hat schon ein Stockwerk auf Ebene 1.' });
  });

  it('zeigt ein anderes 409 mit der Meldung des Servers, nicht als vergebenen Namen', () => {
    // ApiExceptionHandler bei DataIntegrityViolationException (zwei Anfragen gleichzeitig)
    const integrity = new ApiError(409, {
      title: 'Konflikt',
      detail: 'Die Änderung widerspricht bestehenden Daten.',
    });
    for (const kind of ['building', 'room', 'floor'] as const) {
      expect(saveErrors(integrity, kind, { name: 'MCI I', level: 1 })).toEqual({
        notice: 'Die Änderung widerspricht bestehenden Daten.',
      });
    }
    expect(saveErrors(new ApiError(409, {}), 'room', { name: 'X' })).toEqual({
      notice: CONFLICT_FALLBACK,
    });
  });

  it('sagt ohne Verbindung und ohne Admin-Rechte, was los ist', () => {
    expect(saveErrors(new TypeError('Failed to fetch'), 'room', {}).notice).toMatch(
      /^Keine Verbindung zum Server/,
    );
    expect(saveErrors(new ApiError(403, {}), 'room', {}).notice).toBe(
      'Dafür brauchst du eine gültige Anmeldung als Admin.',
    );
    expect(saveErrors(new ApiError(500, {}), 'room', {}).notice).toBe(
      'Der Server konnte gerade nicht speichern. Versuch es noch einmal.',
    );
  });

  it('erklärt eine abgelehnte Deaktivierung mit den Buchungen, beim Stockwerk mit den Räumen', () => {
    const conflict = new ApiError(409, {});
    expect(removeErrorText(conflict, 'room')).toBe(
      'Der Raum hat laufende oder künftige Buchungen. Deaktivieren geht erst, wenn sie vorbei oder storniert sind.',
    );
    expect(removeErrorText(conflict, 'building')).toMatch(/^Räume in diesem Gebäude haben/);
    expect(removeErrorText(conflict, 'floor')).toMatch(/auch deaktivierte zählen/);
  });

  it('schiebt Fehler zu ausgeblendeten Feldern in den Hinweis', () => {
    expect(
      moveToNotice({ name: 'A.', keyboxPin: 'B.', notice: 'C.' }, ['keyboxPin', 'keyPickupInfo']),
    ).toEqual({ name: 'A.', notice: 'C. B.' });
    const unchanged = { name: 'A.' };
    expect(moveToNotice(unchanged, ['keyboxPin'])).toBe(unchanged);
  });
});

describe('Fokus nach Fehlern', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('springt zum ersten Feld mit Fehler, das gerade im Dokument steht', () => {
    document.body.innerHTML = '<input id="b" /><input id="c" />';

    // „a“ hat einen Fehler, steht aber nicht im Dokument (z. B. ausgeblendet); „b“ hat keinen
    focusFirstError({ a: 'Fehlt.', c: 'Fehlt.' }, [
      ['a', 'a'],
      ['b', 'b'],
      ['c', 'c'],
    ]);

    expect(document.getElementById('c')).toHaveFocus();
  });
});
