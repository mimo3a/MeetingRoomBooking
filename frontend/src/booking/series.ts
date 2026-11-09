import type { MyBooking } from '@/api/bookings';
import type { SeriesCreated, SeriesOccurrencePreview, SeriesRhythm } from '@/api/series';
import { BOOKING_RULES, checkRules, type LeadTime, type RuleProblem } from '@/booking/rules';
import { isActive } from '@/booking/bookingState';
import { fieldTimes } from '@/booking/preview';
import { zonedFormat } from '@/lib/time';
import { addDays, isoDate, parseIsoDate, startOfDay, viennaTime, wallClock } from '@/lib/zone';
import { timeRange } from '@/timeline/labels';

/*
 * Serienbuchungen im Buchungsdialog (INT-94) ohne React: der Plan wie im Backend (`SeriesPlan`,
 * docs/serienbuchungen.md 2.2), Grenzen und Vorschlag für „Bis“, die Prüfung der Anfrage mit
 * denselben Sätzen wie der Server (2.3) und die Wörter und Sätze der Oberfläche. Entscheiden tut
 * der Server; die Fälle in `backend/src/test/resources/booking/series-cases.json` prüfen den Plan
 * auch hier (`series.backend.test.mjs`).
 *
 * Alle Termine haben die Wanduhrzeit des ersten Termins in Wien (10:00 bleibt über die
 * Zeitumstellung 10:00) und dieselbe Dauer; Tage zählen als Wiener Kalendertage.
 */

/** Wochen zwischen zwei Terminen (`SeriesRhythm` im Backend). */
export const RHYTHM_WEEKS: Record<SeriesRhythm, number> = { WEEKLY: 1, BIWEEKLY: 2 };

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const DAYS_PER_WEEK = 7;
/** Schutz gegen ein Enddatum in ferner Zukunft (etwa beim Tippen eines fünfstelligen Jahres). */
const MAX_PLANNED = 1000;

/** Ein Termin des Plans; `number` ab 1, übersprungene zählen mit. */
export interface PlannedOccurrence {
  number: number;
  start: Date;
  end: Date;
}

/**
 * Termine der Serie: am Wiener Kalendertag `ersterTag + k × 7 × Wochen` zur Wanduhrzeit des ersten
 * Termins, solange der Tag nicht nach `until` liegt (`JJJJ-MM-TT`, einschließlich). Eine Uhrzeit, die
 * es an dem Tag doppelt gibt, gilt die frühere; eine in der Lücke rückt vor (`viennaTime`). Leer bei
 * einem ungültigen Enddatum.
 */
export function seriesPlan({
  start,
  end,
  rhythm,
  until,
}: {
  start: Date;
  end: Date;
  rhythm: SeriesRhythm;
  until: string;
}): PlannedOccurrence[] {
  if (!DATE.test(until)) return [];
  const { year, month, day, hour, minute, second } = wallClock(start);
  const duration = end.getTime() - start.getTime();
  const step = DAYS_PER_WEEK * RHYTHM_WEEKS[rhythm];
  const plan: PlannedOccurrence[] = [];
  for (let k = 0; k < MAX_PLANNED; k++) {
    const begin = viennaTime(year, month, day + k * step, hour, minute, second);
    if (isoDate(begin) > until) break;
    plan.push({ number: k + 1, start: begin, end: new Date(begin.getTime() + duration) });
  }
  return plan;
}

/**
 * Spätestes Enddatum: die `seriesMaxWeeks` Wochen ab dem ersten Termin sind `7 × Wochen` Tage, der
 * erste Tag zählt mit (16 Wochen ab einem Dienstag: der Montag 16 Wochen später). So gibt es
 * höchstens 16 wöchentliche bzw. 8 vierzehntägige Termine.
 */
export function latestUntil(start: Date): string {
  return isoDate(addDays(start, DAYS_PER_WEEK * BOOKING_RULES.seriesMaxWeeks - 1));
}

/** Frühestes sinnvolles Enddatum: der Tag des zweiten Termins (eine Serie hat mindestens zwei). */
export function earliestUntil(start: Date, rhythm: SeriesRhythm): string {
  return isoDate(addDays(start, DAYS_PER_WEEK * RHYTHM_WEEKS[rhythm]));
}

/**
 * Vorschlag für „Bis“: der Tag des letzten möglichen Termins (wöchentlich der erste Tag + 105,
 * alle 2 Wochen + 98 Tage), nicht das späteste Enddatum, damit das Feld einen echten Termin zeigt.
 */
export function defaultUntil(start: Date, rhythm: SeriesRhythm): string {
  const step = DAYS_PER_WEEK * RHYTHM_WEEKS[rhythm];
  const last = Math.floor((DAYS_PER_WEEK * BOOKING_RULES.seriesMaxWeeks - 1) / step) * step;
  return isoDate(addDays(start, last));
}

/** Tag ausgeschrieben mit Jahr wie im Backend (`EEEE, d. MMMM yyyy`, de-AT): „Montag, 1. März 2027“. */
const longDate = zonedFormat({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

/**
 * Was am Enddatum nicht passt, mit genau den Sätzen des Servers (Schritte 6 bis 8 in
 * docs/serienbuchungen.md 2.3), sonst `null`. `start` ist der Beginn des ersten Termins.
 */
export function untilProblem({
  start,
  end,
  rhythm,
  until,
}: {
  start: Date;
  end: Date;
  rhythm: SeriesRhythm;
  until: string;
}): string | null {
  if (!DATE.test(until)) return 'Enddatum fehlt.';
  if (until < isoDate(start)) return 'Das Enddatum liegt vor dem ersten Termin.';
  const latest = latestUntil(start);
  if (until > latest) {
    return `Eine Serie läuft höchstens ${BOOKING_RULES.seriesMaxWeeks} Wochen ab dem ersten Termin, also bis spätestens ${longDate.format(parseIsoDate(latest))}.`;
  }
  if (seriesPlan({ start, end, rhythm, until }).length < 2) {
    return 'Bis zu diesem Enddatum gibt es nur einen Termin. Eine Serie hat mindestens zwei.';
  }
  return null;
}

/** Ohne Vorlauf: so prüft `checkRules` nur Form und 30 Tage. */
const NO_LEAD: LeadTime = { minutes: 0, basis: 'walk' };

/**
 * Was am ersten Termin das Senden verhindert (docs/serienbuchungen.md 6.1): leere Felder und ein
 * vergangener Tag wie in der Vorschau des Dialogs, die Form (Ende nach Beginn, Viertelstunde,
 * höchstens 240 Minuten), ein Beginn vor jetzt und mehr als 30 Tage voraus. Vorlauf, Öffnungszeit,
 * Limit und „belegt“ verhindern es nicht: Die Terminliste sagt sie je Termin.
 */
export function firstOccurrenceProblem({
  date,
  from,
  to,
  now,
}: {
  date: string;
  from: string;
  to: string;
  now: Date;
}): RuleProblem | null {
  const times = fieldTimes(date, from, to);
  if (!times.day) return { field: 'date', message: 'Wähle einen Tag.' };
  if (times.day.getTime() < startOfDay(now).getTime()) {
    return {
      field: 'date',
      message: 'Dieser Tag ist vorbei. Wähle heute oder einen späteren Tag.',
    };
  }
  if (!times.start) return { field: 'start', message: 'Wähle eine Uhrzeit für den Beginn.' };
  if (!times.end) return { field: 'end', message: 'Wähle eine Uhrzeit für das Ende.' };
  const { start, end } = times;
  // Erst die Form (mit `now = start` fallen 30 Tage und Vorlauf weg), dann vergangen, dann 30 Tage
  const shape = checkRules({ start, end, now: start, lead: NO_LEAD, opening: undefined });
  if (shape) return shape;
  if (start < now) {
    return { field: 'start', message: 'Der erste Termin liegt in der Vergangenheit.' };
  }
  return checkRules({ start, end, now, lead: NO_LEAD, opening: undefined });
}

// ----- Wörter und Sätze -----

const weekdayName = zonedFormat({ weekday: 'long' });
const shortDay = zonedFormat({ weekday: 'short', day: 'numeric', month: 'short' });
const shortDayWithYear = zonedFormat({
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

/** „jede Woche“, „alle 2 Wochen“ (Schild „Serie“, Umschalter). */
export function rhythmWord(rhythm: SeriesRhythm): string {
  return rhythm === 'WEEKLY' ? 'jede Woche' : 'alle 2 Wochen';
}

/**
 * Rhythmus am Wochentag des ersten Termins wie im Hinweis des Servers: „dienstags“ bzw. „jeden
 * zweiten Dienstag“.
 */
export function rhythmPhrase(rhythm: SeriesRhythm, start: Date): string {
  const name = weekdayName.format(start);
  return rhythm === 'WEEKLY' ? `${name.toLowerCase()}s` : `jeden zweiten ${name}`;
}

/** Tag eines Termins kurz: „Di., 17. Nov.“, mit Jahr, wenn es nicht das Jahr von `now` ist. */
export function seriesDay(start: Date, now: Date): string {
  return wallClock(start).year === wallClock(now).year
    ? shortDay.format(start)
    : shortDayWithYear.format(start);
}

/**
 * Satzende: ein Punkt, außer der Text endet schon mit einem (Abkürzung wie „1. Dez.“). Sonst stünde
 * „Di., 1. Dez..“ im Satz.
 */
export function sentence(text: string): string {
  return text.endsWith('.') ? text : `${text}.`;
}

/** „1 Termin“, „3 Termine“. */
export function occurrencesText(count: number): string {
  return count === 1 ? '1 Termin' : `${count} Termine`;
}

/** „a“, „a und b“, „a, b und c“. */
const listFormat = new Intl.ListFormat('de', { style: 'long', type: 'conjunction' });
const joined = (parts: readonly string[]) => listFormat.format(parts);

/**
 * Hinweis an „Bis“: wie viele Termine es werden, an welchem Tag und zu welcher Zeit, und die
 * Grenze. Ohne gültiges Enddatum nur die Grenze.
 */
export function untilHint({
  start,
  end,
  rhythm,
  until,
}: {
  start: Date;
  end: Date;
  rhythm: SeriesRhythm;
  until: string;
}): string {
  const limit = `Höchstens ${BOOKING_RULES.seriesMaxWeeks} Wochen ab dem ersten Termin.`;
  if (untilProblem({ start, end, rhythm, until })) return limit;
  const count = seriesPlan({ start, end, rhythm, until }).length;
  return `${occurrencesText(count)}, ${rhythmPhrase(rhythm, start)} ${timeRange(start, end)}. ${limit}`;
}

/** Zahl der Termine je Status in der Vorschau. */
export function occurrenceCounts(occurrences: readonly Pick<SeriesOccurrencePreview, 'status'>[]) {
  const count = (status: SeriesOccurrencePreview['status']) =>
    occurrences.filter((occurrence) => occurrence.status === status).length;
  return {
    total: occurrences.length,
    free: count('FREE'),
    taken: count('TAKEN'),
    notPossible: count('NOT_POSSIBLE'),
  };
}

/** „14 frei, 1 belegt, 1 nicht möglich“; Status ohne Termin fehlen, alle frei heißt „alle frei“. */
function countParts(occurrences: readonly Pick<SeriesOccurrencePreview, 'status'>[]): string {
  const { total, free, taken, notPossible } = occurrenceCounts(occurrences);
  if (total > 0 && free === total) return 'alle frei';
  return [
    free > 0 ? `${free} frei` : null,
    taken > 0 ? `${taken} belegt` : null,
    notPossible > 0 ? `${notPossible} nicht möglich` : null,
  ]
    .filter(Boolean)
    .join(', ');
}

/** Satz über der Terminliste: „16 Termine: 14 frei, 1 belegt, 1 nicht möglich.“ */
export function previewSummary(occurrences: readonly SeriesOccurrencePreview[]): string {
  const parts = countParts(occurrences);
  return parts === 'alle frei'
    ? `${occurrencesText(occurrences.length)}, alle frei.`
    : `${occurrencesText(occurrences.length)}: ${parts}.`;
}

/** Ansage der Live-Region des Formulars je neuem Ergebnis der Vorschau. */
export function previewAnnouncement(occurrences: readonly SeriesOccurrencePreview[]): string {
  return `Vorschau der Serie: ${occurrencesText(occurrences.length)}, ${countParts(occurrences)}.`;
}

/**
 * Hauptaktion im Serienmodus: „3 Termine buchen“, „1 Termin buchen“; ohne Vorschau und ohne freien
 * Termin „Termine buchen“ (nicht „0 Termine buchen“: die Schaltfläche sagt, was man tun kann; ein
 * Klick sagt dann, dass keiner frei ist).
 */
export function bookButtonLabel(free: number | null): string {
  return free === null || free === 0 ? 'Termine buchen' : `${occurrencesText(free)} buchen`;
}

/** Was Zeit und Rhythmus einer Serie sind: „dienstags 10:00 bis 11:00“. */
export function seriesWhen(rhythm: SeriesRhythm, start: Date, end: Date): string {
  return `${rhythmPhrase(rhythm, start)} ${timeRange(start, end)}`;
}

/**
 * Ansage nach dem Anlegen (Live-Region des Sheets): „Serie gebucht: 14 Termine in I-0.12
 * Besprechung, dienstags 10:00 bis 11:00. Nicht gebucht: 2 Termine, Di., 17. Nov. und Di., 1. Dez.“
 * Ohne übersprungene endet der Satz nach der Zeit.
 */
export function bookedAnnouncement({
  booked,
  skipped,
  roomName,
  rhythm,
  start,
  end,
  now,
}: {
  booked: number;
  skipped: readonly { start: string }[];
  roomName: string;
  rhythm: SeriesRhythm;
  start: Date;
  end: Date;
  now: Date;
}): string {
  const head = `Serie gebucht: ${occurrencesText(booked)} in ${roomName}, ${seriesWhen(rhythm, start, end)}.`;
  if (skipped.length === 0) return head;
  const days = skipped.map((occurrence) => seriesDay(new Date(occurrence.start), now));
  return `${head} ${sentence(`Nicht gebucht: ${occurrencesText(skipped.length)}, ${joined(days)}`)}`;
}

/** Zum Schild „Serie“: „jede Woche, Termin 3 von 16“. */
export function seriesPosition(ref: { rhythm: SeriesRhythm; number: number; count: number }) {
  return `${rhythmWord(ref.rhythm)}, Termin ${ref.number} von ${ref.count}`;
}

/** Die gebuchten Termine einer neuen Serie (mit Buchung), nach Nummer. */
export function bookedOccurrences({ series }: SeriesCreated) {
  return series.occurrences.filter((occurrence) => occurrence.bookingId !== null);
}

/** „Diesen und alle folgenden“ eines Termins: Serie, wie viele, Beginn des letzten. */
export interface FollowingOccurrences {
  seriesId: number;
  count: number;
  lastStart: string;
}

/**
 * Was „Diesen und alle folgenden“ stornieren würde, aus der geladenen Liste der eigenen Buchungen
 * (docs/serienbuchungen.md 6.4): die aktiven Termine derselben Serie, die nicht vor diesem
 * beginnen, dieser eingeschlossen. Unter zwei gibt es keine Wahl (`undefined`), der Dialog bleibt
 * der normale.
 */
export function followingOccurrences(
  booking: MyBooking,
  bookings: readonly MyBooking[],
  now: Date,
): FollowingOccurrences | undefined {
  const { series } = booking;
  if (!series) return undefined;
  const from = Date.parse(booking.start);
  const following = bookings
    .filter(
      (candidate) =>
        candidate.series?.id === series.id &&
        isActive(candidate, now) &&
        Date.parse(candidate.start) >= from,
    )
    .sort((a, b) => Date.parse(a.start) - Date.parse(b.start));
  if (following.length < 2) return undefined;
  return { seriesId: series.id, count: following.length, lastStart: following.at(-1)!.start };
}
