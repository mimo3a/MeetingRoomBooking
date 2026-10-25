import { WEEKDAYS, type OpeningHours, type Weekday } from '@/api/admin';

export const weekdayNames: Record<Weekday, string> = {
  MONDAY: 'Montag',
  TUESDAY: 'Dienstag',
  WEDNESDAY: 'Mittwoch',
  THURSDAY: 'Donnerstag',
  FRIDAY: 'Freitag',
  SATURDAY: 'Samstag',
  SUNDAY: 'Sonntag',
};

const weekdayShort: Record<Weekday, string> = {
  MONDAY: 'Mo',
  TUESDAY: 'Di',
  WEDNESDAY: 'Mi',
  THURSDAY: 'Do',
  FRIDAY: 'Fr',
  SATURDAY: 'Sa',
  SUNDAY: 'So',
};

/** Vorschlag für einen Tag, der bisher keine Zeit hat und jetzt eine bekommt. */
const DEFAULT_OPEN = '08:00';
const DEFAULT_CLOSE = '18:00';

/**
 * Ein Wochentag im Formular. `set` heißt beim Gebäude „geöffnet“, beim Raum „eigene Zeit statt
 * der des Gebäudes“. Die Zeiten bleiben stehen, wenn `set` aus ist: wer den Haken wieder setzt,
 * bekommt seine Eingabe zurück.
 */
export interface DayHours {
  weekday: Weekday;
  set: boolean;
  open: string;
  close: string;
}

/** Zeit ohne Sekunden, wie sie das Zeitfeld braucht: „07:00:00“ → „07:00“. */
export function hhmm(time: string): string {
  return time.slice(0, 5);
}

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

/**
 * Sieben Zeilen, Montag zuerst. `hours` sind die eigenen Einträge; Tage ohne Eintrag bekommen als
 * Vorschlag die Zeit aus `fallback` (beim Raum die des Gebäudes), sonst 08:00 bis 18:00.
 */
export function toDayRows(
  hours: readonly OpeningHours[],
  fallback: readonly OpeningHours[] = [],
): DayHours[] {
  return WEEKDAYS.map((weekday) => {
    const own = hours.find((entry) => entry.weekday === weekday);
    const base = own ?? fallback.find((entry) => entry.weekday === weekday);
    return {
      weekday,
      set: Boolean(own),
      open: base ? hhmm(base.open) : DEFAULT_OPEN,
      close: base ? hhmm(base.close) : DEFAULT_CLOSE,
    };
  });
}

/** Einträge für die API: nur Tage mit Haken, ein Eintrag je Tag (wie `OpeningHoursRules`). */
export function fromDayRows(rows: readonly DayHours[]): OpeningHours[] {
  return rows
    .filter((row) => row.set)
    .map(({ weekday, open, close }) => ({ weekday, open, close }));
}

/**
 * Prüft die Tage mit Haken wie das Backend (`OpeningHoursDto`, `OpeningHoursRules`): Beginn und
 * Ende gesetzt, Ende nach Beginn. Ergebnis: Wochentag → Meldung.
 */
export function validateDayRows(rows: readonly DayHours[]): Partial<Record<Weekday, string>> {
  const errors: Partial<Record<Weekday, string>> = {};
  for (const row of rows) {
    if (!row.set) continue;
    if (!TIME.test(row.open) || !TIME.test(row.close)) {
      errors[row.weekday] = 'Gib Beginn und Ende an.';
    } else if (row.close <= row.open) {
      errors[row.weekday] = 'Das Ende muss nach dem Beginn liegen.';
    }
  }
  return errors;
}

/** „07:00 bis 22:00“ für einen Tag, „geschlossen“ ohne Eintrag. */
export function dayText(hours: readonly OpeningHours[], weekday: Weekday): string {
  const entry = hours.find((candidate) => candidate.weekday === weekday);
  return entry ? `${hhmm(entry.open)} bis ${hhmm(entry.close)}` : 'geschlossen';
}

/**
 * Kurzfassung für Hinweise: „Mo bis Fr 07:00 bis 22:00, Sa 08:00 bis 18:00“. Aufeinanderfolgende
 * Tage mit derselben Zeit werden zusammengefasst; Tage ohne Eintrag fehlen (geschlossen).
 */
export function summarizeHours(hours: readonly OpeningHours[]): string {
  // Läufe gleicher Zeiten an aufeinanderfolgenden Tagen; ein geschlossener Tag beendet den Lauf
  const runs: { from: Weekday; to: Weekday; count: number; time: string }[] = [];
  let previous: string | undefined;
  for (const weekday of WEEKDAYS) {
    const time = hours.some((entry) => entry.weekday === weekday)
      ? dayText(hours, weekday)
      : undefined;
    const last = runs.at(-1);
    if (time && last && time === previous) {
      last.to = weekday;
      last.count += 1;
    } else if (time) {
      runs.push({ from: weekday, to: weekday, count: 1, time });
    }
    previous = time;
  }
  if (runs.length === 0) return 'immer geschlossen';
  return runs
    .map(({ from, to, count, time }) => {
      const days =
        count === 1
          ? weekdayShort[from]
          : `${weekdayShort[from]} ${count === 2 ? 'und' : 'bis'} ${weekdayShort[to]}`;
      return `${days} ${time}`;
    })
    .join(', ');
}

/** ID des ersten Zeitfelds eines Tages im Formular; dorthin springt der Fokus bei einem Fehler. */
export function openFieldId(idPrefix: string, weekday: Weekday): string {
  return `${idPrefix}-${weekday}-open`;
}

/** Ersetzt englische Wochentage in Meldungen des Backends („(MONDAY)“ → „(Montag)“). */
export function localizeWeekdays(message: string): string {
  return message.replace(
    /\b(MONDAY|TUESDAY|WEDNESDAY|THURSDAY|FRIDAY|SATURDAY|SUNDAY)\b/g,
    (day) => weekdayNames[day as Weekday],
  );
}
