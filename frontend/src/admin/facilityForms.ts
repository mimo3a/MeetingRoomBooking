import type {
  AccessType,
  AdminBuilding,
  AdminFloor,
  AdminRoom,
  BuildingRequest,
  DisplayType,
  FloorRequest,
  OpeningHours,
  Orientation,
  RoomRequest,
  Weekday,
} from '@/api/admin';
import { WEEKDAYS, detailMentions, fieldErrors, problemDetail } from '@/api/admin';
import { ApiError } from '@/api/client';
import {
  fromDayRows,
  localizeWeekdays,
  openFieldId,
  toDayRows,
  validateDayRows,
  type DayHours,
} from '@/admin/openingHours';

/**
 * Grenzen wie im Backend (`BuildingRequest`, `FloorRequest`, `RoomRequest`). Das Formular prüft
 * sie vor dem Senden; was nur der Server weiß (Name vergeben, Stockwerk weg), kommt als Antwort
 * und steht dann ebenfalls am Feld.
 */
export const limits = {
  name: 100,
  address: 255,
  floorName: 100,
  level: { min: -10, max: 100 },
  seats: { min: 1, max: 1000 },
  doors: { min: 1, max: 20 },
  walkMinutes: { min: 0, max: 120 },
  keyPickupInfo: 2000,
};

/**
 * Fehler eines Formulars: Feldname wie in der API → Meldung. Tage der Öffnungszeiten stehen als
 * `day:MONDAY`, ein Hinweis ohne Feld als `notice`.
 */
export type FormErrors = Record<string, string>;

export const dayKey = (weekday: Weekday) => `day:${weekday}`;

/**
 * Setzt den Fokus auf das erste Feld mit Fehler, in der Reihenfolge des Formulars
 * (`order`: Fehlerschlüssel → ID des Felds). Felder, die gerade nicht im Dokument stehen, werden
 * übersprungen. Der Screenreader liest dort Feld und Fehler vor (aria-describedby); weitere Fehler
 * zählt `ErrorSummary` (siehe `fieldErrorCount`). Ohne Feldfehler bleibt der Fokus, wo er ist; ein
 * Hinweis ohne Feld wird über `role="alert"` vorgelesen.
 */
export function focusFirstError(errors: FormErrors, order: [key: string, id: string][]) {
  for (const [key, id] of order) {
    const field = errors[key] ? document.getElementById(id) : null;
    if (field) {
      // Mittig scrollen statt an den Rand: sonst steht das Feld oben im Sheet und seine
      // Beschriftung darüber ist abgeschnitten (am Handy gesehen)
      field.focus({ preventScroll: true });
      field.scrollIntoView?.({ block: 'center' });
      return;
    }
  }
}

/**
 * Ob ein Formular noch dem Stand beim Öffnen entspricht. Die Werte sind schlichte Daten (Text,
 * Zahlen als Text, Listen), der Vergleich über JSON reicht.
 */
export function sameValues<T>(a: T, b: T): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

/** Wie viele Fehler an Feldern stehen (der Hinweis ohne Feld zählt nicht mit). */
export function fieldErrorCount(errors: FormErrors): number {
  return Object.keys(errors).filter((key) => key !== 'notice').length;
}

/**
 * Schiebt Fehler zu Feldern, die das Formular gerade nicht zeigt (Boxcode ohne Schlüsselbox), in
 * den Hinweis unter dem Formular; sonst stünden sie nirgends.
 */
export function moveToNotice(errors: FormErrors, fields: readonly string[]): FormErrors {
  const moved = fields.filter((field) => errors[field]);
  if (moved.length === 0) return errors;
  const rest = Object.fromEntries(
    Object.entries(errors).filter(([key]) => !moved.includes(key) && key !== 'notice'),
  );
  return {
    ...rest,
    notice: [errors.notice, ...moved.map((field) => errors[field])].filter(Boolean).join(' '),
  };
}

/** Reihenfolge der Tage für `focusFirstError`: Fehler am Montag vor Fehlern am Dienstag usw. */
export function dayFocusOrder(idPrefix: string): [string, string][] {
  return WEEKDAYS.map((weekday) => [dayKey(weekday), openFieldId(idPrefix, weekday)]);
}

/** Fehler der Öffnungszeiten in die Schlüssel des Formulars übertragen. */
function dayErrors(rows: readonly DayHours[]): FormErrors {
  const errors: FormErrors = {};
  for (const [weekday, message] of Object.entries(validateDayRows(rows))) {
    errors[dayKey(weekday as Weekday)] = message;
  }
  return errors;
}

function checkName(value: string, max: number, required = true): string | undefined {
  const text = value.trim();
  if (!text) return required ? 'Gib einen Namen ein.' : undefined;
  if (text.length > max) return `Höchstens ${max} Zeichen, du hast ${text.length}.`;
  return undefined;
}

function checkText(value: string, max: number): string | undefined {
  const length = value.trim().length;
  return length > max ? `Höchstens ${max} Zeichen, du hast ${length}.` : undefined;
}

/** Ganze Zahl im Bereich; `empty` ist die Meldung für ein leeres Feld. */
function checkInt(
  value: string,
  { min, max }: { min: number; max: number },
  empty: string,
  range: string,
): string | undefined {
  const text = value.trim();
  if (!text) return empty;
  if (!/^-?\d+$/.test(text)) return 'Gib eine ganze Zahl ein.';
  const number = Number(text);
  return number < min || number > max ? range : undefined;
}

function compact(errors: Record<string, string | undefined>): FormErrors {
  return Object.fromEntries(
    Object.entries(errors).filter((entry): entry is [string, string] => Boolean(entry[1])),
  );
}

const trimmedOrNull = (value: string) => value.trim() || null;

// ---------- Gebäude ----------

export interface BuildingValues {
  name: string;
  address: string;
  hours: DayHours[];
}

/** Vorschlag für ein neues Gebäude: die üblichen Zeiten am MCI (wie in den Demodaten). */
const NEW_BUILDING_HOURS: OpeningHours[] = [
  ...(['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY'] as const).map((weekday) => ({
    weekday,
    open: '07:00',
    close: '22:00',
  })),
  { weekday: 'SATURDAY', open: '08:00', close: '18:00' },
];

export function buildingValues(building?: AdminBuilding): BuildingValues {
  return {
    name: building?.name ?? '',
    address: building?.address ?? '',
    hours: toDayRows(building ? building.openingHours : NEW_BUILDING_HOURS),
  };
}

export function validateBuilding(values: BuildingValues): FormErrors {
  return {
    ...compact({
      name: checkName(values.name, limits.name),
      address: checkText(values.address, limits.address),
    }),
    ...dayErrors(values.hours),
  };
}

export function toBuildingRequest(values: BuildingValues, active: boolean): BuildingRequest {
  return {
    name: values.name.trim(),
    address: trimmedOrNull(values.address),
    active,
    openingHours: fromDayRows(values.hours),
  };
}

// ---------- Stockwerk ----------

export interface FloorValues {
  level: string;
  name: string;
}

export function floorValues(floor?: AdminFloor): FloorValues {
  return { level: floor ? String(floor.level) : '', name: floor?.name ?? '' };
}

export function validateFloor(values: FloorValues): FormErrors {
  return compact({
    level: checkInt(
      values.level,
      limits.level,
      'Gib die Ebene ein, 0 ist das Erdgeschoss.',
      `Die Ebene liegt zwischen ${limits.level.min} und ${limits.level.max}.`,
    ),
    name: checkName(values.name, limits.floorName, false),
  });
}

export function toFloorRequest(values: FloorValues, buildingId: number): FloorRequest {
  return { buildingId, level: Number(values.level.trim()), name: trimmedOrNull(values.name) };
}

// ---------- Raum ----------

export interface RoomValues {
  /** Wert des Auswahlfelds; leer, solange kein Stockwerk gewählt ist. */
  floorId: string;
  name: string;
  seats: string;
  doors: string;
  displayType: DisplayType;
  walkMinutes: string;
  orientation: Orientation | '';
  accessType: AccessType | '';
  keyboxPin: string;
  keyPickupInfo: string;
  studentBookable: boolean;
  accessible: boolean;
  hasVentilation: boolean;
  hasShading: boolean;
  tagIds: number[];
  /** Eigene Öffnungszeiten statt der des Gebäudes. */
  ownHours: boolean;
  hours: DayHours[];
}

/**
 * Werte für das Formular: aus einem bestehenden Raum oder leer für einen neuen auf `floorId`.
 * Tage ohne eigene Zeit schlagen die des Gebäudes vor (`buildingHours`).
 */
export function roomValues(
  room: AdminRoom | undefined,
  floorId: number | undefined,
  buildingHours: readonly OpeningHours[],
): RoomValues {
  return {
    floorId: String(room?.floorId ?? floorId ?? ''),
    name: room?.name ?? '',
    seats: room ? String(room.seats) : '',
    doors: room ? String(room.doors) : '1',
    displayType: room?.displayType ?? 'NONE',
    walkMinutes: room ? String(room.walkMinutes) : '0',
    orientation: room?.orientation ?? '',
    // Bewusst ohne Vorauswahl: die Zugangsart entscheidet, was Buchende an der Tür brauchen
    accessType: room?.accessType ?? '',
    keyboxPin: room?.keyboxPin ?? '',
    keyPickupInfo: room?.keyPickupInfo ?? '',
    studentBookable: room?.studentBookable ?? false,
    accessible: room?.accessible ?? false,
    hasVentilation: room?.hasVentilation ?? false,
    hasShading: room?.hasShading ?? false,
    tagIds: room?.tags.map((tag) => tag.id) ?? [],
    ownHours: (room?.openingHours.length ?? 0) > 0,
    hours: toDayRows(room?.openingHours ?? [], buildingHours),
  };
}

export function validateRoom(values: RoomValues): FormErrors {
  const keybox = values.accessType === 'KEYBOX';
  return {
    ...compact({
      // Reihenfolge wie im Formular: der Fokus springt zum ersten Fehler
      name: checkName(values.name, limits.name),
      floorId: values.floorId ? undefined : 'Wähle ein Stockwerk.',
      seats: checkInt(
        values.seats,
        limits.seats,
        'Gib die Zahl der Plätze ein.',
        `Zwischen ${limits.seats.min} und ${limits.seats.max} Plätze.`,
      ),
      doors: checkInt(
        values.doors,
        limits.doors,
        'Gib die Zahl der Türen ein.',
        `Zwischen ${limits.doors.min} und ${limits.doors.max} Türen.`,
      ),
      walkMinutes: checkInt(
        values.walkMinutes,
        limits.walkMinutes,
        'Gib die Gehzeit ein, 0 heißt direkt am Eingang.',
        `Zwischen ${limits.walkMinutes.min} und ${limits.walkMinutes.max} Minuten.`,
      ),
      accessType: values.accessType ? undefined : 'Wähle eine Zugangsart.',
      keyboxPin:
        keybox && values.keyboxPin.trim() && !/^\d{4}$/.test(values.keyboxPin.trim())
          ? 'Der Boxcode hat genau 4 Ziffern, z. B. 4711.'
          : undefined,
      keyPickupInfo: keybox ? checkText(values.keyPickupInfo, limits.keyPickupInfo) : undefined,
    }),
    ...(values.ownHours ? dayErrors(values.hours) : {}),
  };
}

/**
 * Anfrage aus den Werten. Boxcode und Abholhinweis gehen nur bei KEYBOX mit (sonst `null`), eigene
 * Öffnungszeiten nur, wenn sie gewählt sind; leer heißt „wie das Gebäude“.
 */
export function toRoomRequest(values: RoomValues, active: boolean): RoomRequest {
  const keybox = values.accessType === 'KEYBOX';
  return {
    floorId: Number(values.floorId),
    name: values.name.trim(),
    seats: Number(values.seats.trim()),
    doors: Number(values.doors.trim()),
    displayType: values.displayType,
    hasVentilation: values.hasVentilation,
    hasShading: values.hasShading,
    orientation: values.orientation || null,
    accessible: values.accessible,
    walkMinutes: Number(values.walkMinutes.trim()),
    accessType: values.accessType as AccessType,
    studentBookable: values.studentBookable,
    keyPickupInfo: keybox ? trimmedOrNull(values.keyPickupInfo) : null,
    keyboxPin: keybox ? trimmedOrNull(values.keyboxPin) : null,
    active,
    openingHours: values.ownHours ? fromDayRows(values.hours) : [],
    tagIds: values.tagIds,
  };
}

// ---------- Antworten des Servers ----------

export type FacilityKind = 'building' | 'floor' | 'room';

/**
 * Felder, an denen ein Formular Fehler zeigen kann; andere Schlüssel aus `errors` werden zum
 * Hinweis. Anzeige und Fensterseite fehlen bewusst: ihre Auswahlfelder haben keine Fehlerzeile,
 * eine Meldung dazu stünde sonst nirgends.
 */
const knownFields: Record<FacilityKind, string[]> = {
  building: ['name', 'address', 'openingHours'],
  floor: ['level', 'name'],
  room: [
    'floorId',
    'name',
    'seats',
    'doors',
    'walkMinutes',
    'accessType',
    'keyboxPin',
    'keyPickupInfo',
    'tagIds',
    'openingHours',
  ],
};

const NO_CONNECTION =
  'Keine Verbindung zum Server. Prüfe deine Verbindung und versuch es noch einmal.';
const NO_ADMIN = 'Dafür brauchst du eine gültige Anmeldung als Admin.';
/**
 * 400 zu `tagIds`: Das Formular schickt nur Tags aus der geladenen Liste, der Server kennt einen
 * davon also nicht mehr (inzwischen gelöscht). Seine Meldung („Tag existiert nicht: [5]“) hilft
 * niemandem; das Raumformular lädt die Tags neu und lässt den fehlenden beim nächsten Speichern weg.
 */
export const TAGS_GONE =
  'Einen der gewählten Tags gibt es nicht mehr. Die Liste ist neu geladen, speichere noch einmal.';

/** Ob es das Gebäude, Stockwerk oder den Raum nicht mehr gibt (404). */
export function isGone(error: unknown): boolean {
  return error instanceof ApiError && error.status === 404;
}

/**
 * Text für ein 409, das kein vergebener Name und keine vergebene Ebene ist: die Meldung des Servers
 * (etwa „Die Änderung widerspricht bestehenden Daten.“ aus `ApiExceptionHandler`, wenn zwei
 * Anfragen gleichzeitig kamen), sonst ein allgemeiner Satz.
 */
export const CONFLICT_FALLBACK =
  'Die Änderung passt nicht zu den gespeicherten Daten. Lade die Seite neu und versuch es noch einmal.';

/**
 * Übersetzt die Antwort auf Speichern (POST/PUT) in Fehler am Feld. 400 bringt die Felder mit
 * (`errors`; `openingHours[0].open` und `tagIds[1]` zählen zu ihrem Feld). 409 heißt Name bzw.
 * Ebene vergeben, wenn die Meldung des Servers den Namen („…“) bzw. die Ebene nennt (so schreiben
 * sie `BuildingService`, `RoomService`, `FloorService`); jedes andere 409 ist ein Hinweis mit der
 * Meldung des Servers. Alles andere wird ein Hinweis unter dem Formular.
 */
export function saveErrors(
  error: unknown,
  kind: FacilityKind,
  sent: { name?: string; level?: number },
): FormErrors {
  if (!(error instanceof ApiError)) return { notice: NO_CONNECTION };
  if (error.status === 400) {
    const errors: FormErrors = {};
    const notices: string[] = [];
    for (const [key, message] of Object.entries(fieldErrors(error) ?? {})) {
      const field = key.replace(/[[.].*$/, '');
      const text = kind === 'room' && field === 'tagIds' ? TAGS_GONE : localizeWeekdays(message);
      if (knownFields[kind].includes(field)) errors[field] ??= text;
      else notices.push(text);
    }
    if (notices.length > 0 || Object.keys(errors).length === 0) {
      errors.notice =
        notices.join(' ') ||
        'Der Server hat die Eingaben nicht angenommen. Prüfe sie und versuch es noch einmal.';
    }
    return errors;
  }
  if (error.status === 409) {
    if (kind === 'floor' && detailMentions(error, `Ebene ${sent.level}`)) {
      return { level: `Dieses Gebäude hat schon ein Stockwerk auf Ebene ${sent.level}.` };
    }
    if (kind !== 'floor' && sent.name && detailMentions(error, `„${sent.name}“`)) {
      return kind === 'building'
        ? { name: `Ein Gebäude „${sent.name}“ gibt es schon. Wähle einen anderen Namen.` }
        : {
            name: `Auf diesem Stockwerk gibt es schon einen Raum „${sent.name}“. Wähle einen anderen Namen.`,
          };
    }
    return { notice: problemDetail(error) ?? CONFLICT_FALLBACK };
  }
  if (error.status === 401 || error.status === 403) return { notice: NO_ADMIN };
  return { notice: 'Der Server konnte gerade nicht speichern. Versuch es noch einmal.' };
}

/**
 * Text zu einer abgelehnten Deaktivierung (Gebäude, Raum) oder Löschung (Stockwerk). 409 heißt beim
 * Raum und beim Gebäude: laufende oder künftige Buchungen; beim Stockwerk: es liegen noch Räume
 * darauf, auch deaktivierte (`FloorService.delete` zählt alle).
 */
export function removeErrorText(error: unknown, kind: FacilityKind): string {
  if (!(error instanceof ApiError)) return NO_CONNECTION;
  if (error.status === 409) {
    if (kind === 'floor') {
      return 'Auf diesem Stockwerk liegen noch Räume, auch deaktivierte zählen. Verschiebe sie zuerst auf ein anderes Stockwerk.';
    }
    return kind === 'room'
      ? 'Der Raum hat laufende oder künftige Buchungen. Deaktivieren geht erst, wenn sie vorbei oder storniert sind.'
      : 'Räume in diesem Gebäude haben laufende oder künftige Buchungen. Deaktivieren geht erst, wenn sie vorbei oder storniert sind.';
  }
  if (error.status === 401 || error.status === 403) return NO_ADMIN;
  return kind === 'floor'
    ? 'Der Server konnte das Stockwerk gerade nicht löschen. Versuch es noch einmal.'
    : 'Der Server konnte gerade nicht deaktivieren. Versuch es noch einmal.';
}

/** Text, wenn es das Objekt beim Speichern nicht mehr gibt (404). */
export function goneText(kind: FacilityKind): string {
  const what = { building: 'Dieses Gebäude', floor: 'Dieses Stockwerk', room: 'Diesen Raum' }[kind];
  return `${what} gibt es nicht mehr. Die Liste ist jetzt wieder aktuell.`;
}
