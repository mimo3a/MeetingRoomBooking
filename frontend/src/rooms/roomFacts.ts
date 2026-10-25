import type { AccessType, DisplayType, Orientation, RoomDetails } from '@/api/rooms';

/*
 * Wörter für die Angaben eines Raums auf der Raumseite. Die API liefert Codes (`KEYBOX`, `SW`);
 * hier stehen sie so, wie man sie im Gang sagen würde.
 */

/**
 * Zugangsart in zwei kurzen Sätzen: wie man hineinkommt und wie man eincheckt (ohne Check-in wird
 * der Raum nach Beginn wieder frei). Codes und PINs stehen nie hier, nur bei der eigenen Buchung
 * (CLAUDE.md, „Zutritt nur für die buchende Person“ und „Zugangsarten pro Raum“).
 */
export const accessInfo: Record<AccessType, { title: string; text: string }> = {
  DIGITAL: {
    title: 'Zutritt per PIN',
    text: 'Nach dem Buchen bekommst nur du einen PIN für die Tür. Gibst du ihn dort ein, bist du gleich eingecheckt.',
  },
  KEYBOX: {
    title: 'Schlüssel in der Box',
    text: 'Nach dem Buchen siehst nur du bei deiner Buchung den Code der Schlüsselbox. Checke nach Beginn in der App ein, sonst wird der Raum wieder frei, und leg den Schlüssel am Ende zurück.',
  },
  OPEN: {
    title: 'Raum ist offen',
    text: 'Die Tür ist nicht versperrt. Checke nach Beginn in der App ein, sonst wird der Raum wieder frei.',
  },
};

export const displayLabel: Record<DisplayType, string> = {
  NONE: 'Kein Bildschirm',
  SCREEN: 'Bildschirm',
  PROJECTOR: 'Beamer',
  INTERACTIVE_DISPLAY: 'Interaktives Display',
};

const orientationWord: Record<Orientation, string> = {
  N: 'Norden',
  NE: 'Nordosten',
  E: 'Osten',
  SE: 'Südosten',
  S: 'Süden',
  SW: 'Südwesten',
  W: 'Westen',
  NW: 'Nordwesten',
};

/** „nach Süden“; ohne Eintrag „Keine Angabe“. */
export function orientationLabel(orientation: Orientation | null | undefined): string {
  return orientation ? `nach ${orientationWord[orientation]}` : 'Keine Angabe';
}

/**
 * Name eines Stockwerks: der eingetragene, sonst aus der Ebene („Erdgeschoss“, „2. Obergeschoss“,
 * „1. Untergeschoss“). Der Name ist im Backend optional und kommt dann als `null` (Bug INT-83).
 */
export function floorLabel(level: number, name: string | null | undefined): string {
  const trimmed = name?.trim();
  if (trimmed) return trimmed;
  if (level === 0) return 'Erdgeschoss';
  return level > 0 ? `${level}. Obergeschoss` : `${-level}. Untergeschoss`;
}

/** „1 Raum“, „3 Räume“: in Raumliste, Belegung und Verwaltung dieselben Wörter. */
export function roomCountLabel(count: number): string {
  return count === 1 ? '1 Raum' : `${count} Räume`;
}

/**
 * „4 Min ab Haupteingang“ (CLAUDE.md: statische Gehzeit pro Raum). 0 Minuten heißt, der Raum liegt
 * am Eingang: „0 Min ab Haupteingang“ läse sich wie ein Fehler.
 */
export function walkLabel(minutes: number): string {
  return minutes === 0 ? 'Direkt am Haupteingang' : `${minutes} Min ab Haupteingang`;
}

/** Kurzform für die Raumkarte: „4 Min Gehzeit“, bei 0 „Direkt am Haupteingang“. */
export function walkShortLabel(minutes: number): string {
  return minutes === 0 ? 'Direkt am Haupteingang' : `${minutes} Min Gehzeit`;
}

/** Tags als Aufzählung; ohne Tags „Keine eingetragen“. */
export function equipmentLabel(room: Pick<RoomDetails, 'tags'>): string {
  return room.tags.length > 0 ? room.tags.map((tag) => tag.name).join(', ') : 'Keine eingetragen';
}

export function yesNo(value: boolean): string {
  return value ? 'Ja' : 'Nein';
}

/** Wer den Raum buchen darf (CLAUDE.md, Rollenmodell); Students sehen nur Räume mit Student-Flag. */
export function bookableByLabel(studentBookable: boolean): string {
  return studentBookable ? 'Alle, auch Studierende' : 'Lehrende und Mitarbeitende';
}
