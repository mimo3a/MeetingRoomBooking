import { BOOKING_RULES, ceilToGrid, type BusyTime } from '@/booking/rules';

/*
 * Alternativen, solange es den Endpunkt dafür nicht gibt (INT-25). Der Dialog rechnet nur die
 * Gruppe „andere Zeit“ selbst, aus der Belegung, die er ohnehin geladen hat: dasselbe Fenster wie
 * die Wunschzeit (gleiche Dauer, gleicher Raum, gleicher Tag), wie Alternative (a) in CLAUDE.md
 * („Hauptszenario“, Schritt 5). Andere und größere Räume sucht erst der Server; der Dialog täuscht
 * sie nicht vor, sondern verweist auf die Raumsuche.
 */

const GRID_MS = BOOKING_RULES.gridMinutes * 60_000;

export interface TimeOption {
  start: Date;
  end: Date;
}

export interface OtherTimesInput {
  /** Wunschzeit; ihre Dauer gilt für die Vorschläge, sie selbst ist keiner. */
  wish: TimeOption;
  /** Öffnungszeit des Tages; ohne sie gibt es keine Vorschläge. */
  opening: { open: Date; close: Date } | null | undefined;
  /** Belegte Zeiten des Tages (aus der Timeline, dazu die Zeit, die der Server abgelehnt hat). */
  busy: readonly Pick<BusyTime, 'start' | 'end'>[];
  /** Frühester erlaubter Beginn (Vorlauf), spätester (30 Tage). */
  earliest: Date;
  latest: Date;
  /** Höchstens so viele Vorschläge (Standard 3). */
  limit?: number;
  /** Weitere Bedingung je Vorschlag, etwa das Limit gleichzeitiger Buchungen; Standard: alle. */
  allowed?: (option: TimeOption) => boolean;
}

/**
 * Freie Fenster mit der Dauer der Wunschzeit am selben Tag, auf dem Raster, ab dem frühesten
 * Beginn und in der Öffnungszeit. Gewählt werden die, die der Wunschzeit am nächsten liegen,
 * davor oder danach, ohne sich gegenseitig zu überschneiden (sonst stünden 11:00, 11:15 und 11:30
 * nebeneinander); angezeigt in zeitlicher Reihenfolge.
 */
export function otherTimes({
  wish,
  opening,
  busy,
  earliest,
  latest,
  limit = 3,
  allowed = () => true,
}: OtherTimesInput): TimeOption[] {
  if (!opening) return [];
  const duration = wish.end.getTime() - wish.start.getTime();
  if (duration <= 0) return [];
  const first = ceilToGrid(
    new Date(Math.max(opening.open.getTime(), earliest.getTime())),
  ).getTime();
  const lastStart = Math.min(opening.close.getTime() - duration, latest.getTime());

  const candidates: TimeOption[] = [];
  for (let start = first; start <= lastStart; start += GRID_MS) {
    const end = start + duration;
    if (start === wish.start.getTime()) continue;
    const free = busy.every(
      (block) => block.end.getTime() <= start || end <= block.start.getTime(),
    );
    const option = { start: new Date(start), end: new Date(end) };
    if (free && allowed(option)) candidates.push(option);
  }

  const distance = (option: TimeOption) => Math.abs(option.start.getTime() - wish.start.getTime());
  const picked: TimeOption[] = [];
  for (const option of [...candidates].sort((a, b) => distance(a) - distance(b))) {
    if (picked.length >= limit) break;
    if (picked.some((other) => other.start < option.end && option.start < other.end)) continue;
    picked.push(option);
  }
  return picked.sort((a, b) => a.start.getTime() - b.start.getTime());
}
