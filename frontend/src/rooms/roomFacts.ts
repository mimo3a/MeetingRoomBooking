import type { AccessType, DisplayType, Orientation, RoomDetails } from '@/api/rooms';

/*
 * Wörter für die Angaben eines Raums auf der Raumseite. Die API liefert Codes (`KEYBOX`, `SW`);
 * hier stehen sie so, wie man sie im Gang sagen würde.
 */

/**
 * Zugangsart in einem Satz: was nach dem Buchen passiert und wie man hineinkommt. Codes und PINs
 * stehen nie hier, nur bei der eigenen Buchung (CLAUDE.md, „Zutritt nur für die buchende Person“).
 */
export const accessInfo: Record<AccessType, { title: string; text: string }> = {
  DIGITAL: {
    title: 'Zutritt per PIN',
    text: 'Nach dem Buchen bekommst nur du einen PIN für die Tür; gibst du ihn dort ein, bist du auch gleich eingecheckt.',
  },
  KEYBOX: {
    title: 'Schlüssel in der Box',
    text: 'Nach dem Buchen siehst nur du bei deiner Buchung den Code der Schlüsselbox; leg den Schlüssel danach wieder zurück.',
  },
  OPEN: {
    title: 'Raum ist offen',
    text: 'Die Tür ist nicht versperrt; checke nach Beginn in der App ein, sonst wird der Raum wieder frei.',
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

/** „4 Min ab Haupteingang“ (CLAUDE.md: statische Gehzeit pro Raum). */
export function walkLabel(minutes: number): string {
  return `${minutes} Min ab Haupteingang`;
}

/** Tags als Aufzählung; ohne Tags „Keine eingetragen“. */
export function equipmentLabel(room: Pick<RoomDetails, 'tags'>): string {
  return room.tags.length > 0 ? room.tags.map((tag) => tag.name).join(', ') : 'Keine eingetragen';
}

export function yesNo(value: boolean): string {
  return value ? 'Ja' : 'Nein';
}

/** Wer den Raum buchen darf; Students sehen nur Räume mit Student-Flag. */
export function bookableByLabel(studentBookable: boolean): string {
  return studentBookable ? 'Alle, auch Studierende' : 'Nur Mitarbeitende';
}
