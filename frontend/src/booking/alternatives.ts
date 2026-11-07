import type { BookingAlternatives } from '@/api/bookings';
import { BOOKING_RULES, ceilToGrid, type BusyTime } from '@/booking/rules';

/*
 * Alternativen im Buchungsdialog (INT-25). Die Vorschläge macht der Server, mit allen Regeln von
 * `POST /bookings` (`AlternativeSelection`): nach einem 409 in der Antwort, in der Vorschau über
 * `GET /bookings/alternatives`. `fromServer` macht daraus die Optionen des Dialogs und lässt weg,
 * was nach dem Wissen des Dialogs gerade nicht mehr geht (Uhr, neuere Belegung).
 *
 * Nur wenn der Server nicht antwortet, rechnet der Dialog die Gruppe „andere Zeit“ selbst
 * (`otherTimes`), aus der Belegung, die er ohnehin geladen hat: dasselbe Fenster wie die Wunschzeit
 * (gleiche Dauer, gleicher Raum, gleicher Tag), wie Alternative (a) in CLAUDE.md („Hauptszenario“,
 * Schritt 5). Andere und größere Räume täuscht er dann nicht vor, sondern verweist auf die
 * Raumsuche.
 */

const GRID_MS = BOOKING_RULES.gridMinutes * 60_000;

export interface TimeOption {
  start: Date;
  end: Date;
}

/** Ein anderer Raum zur Wunschzeit (Gruppen „anderer Raum“ und „größerer Raum“). */
export interface RoomOption extends TimeOption {
  roomId: number;
  roomName: string;
  buildingName: string;
  seats: number;
  walkMinutes: number;
  /** Tags des Wunschraums, die diesem Raum fehlen (nur bei größeren Räumen möglich). */
  missingTags: string[];
}

export interface ServerOptions {
  times: TimeOption[];
  otherRooms: RoomOption[];
  largerRooms: RoomOption[];
}

/**
 * Die Vorschläge des Servers als Optionen des Dialogs. Er hat mit seiner Uhr und seiner Belegung
 * gerechnet; der Dialog lässt weg, was er selbst schon anders sieht: eine Zeit, die nach seiner Uhr
 * zu früh ist (`allowedFrom` je Raum, mit der Minute Luft wie alle Vorschläge), die seine Belegung
 * schon als gebucht kennt (`busy`, nur im Wunschraum) oder an der das Limit greift (`allowed`, für
 * Zeiten und Räume). Sonst böte er etwas an, das seine eigene Vorschau gleich darauf ablehnt.
 */
export function fromServer(
  alternatives: BookingAlternatives,
  {
    busy,
    allowedFrom,
    allowed = () => true,
  }: {
    busy: readonly Pick<BusyTime, 'start' | 'end'>[];
    /** Frühester Beginn im Wunschraum bzw. in einem Raum mit dieser Gehzeit. */
    allowedFrom: (walkMinutes: number | null) => Date;
    allowed?: (option: TimeOption) => boolean;
  },
): ServerOptions {
  const time = ({ start, end }: { start: string; end: string }): TimeOption => ({
    start: new Date(start),
    end: new Date(end),
  });
  const free = (option: TimeOption) =>
    busy.every((block) => block.end <= option.start || option.end <= block.start);
  const rooms = (options: BookingAlternatives['otherRooms']): RoomOption[] =>
    options
      .map((option) => ({ ...option, ...time(option) }))
      .filter((option) => option.start >= allowedFrom(option.walkMinutes) && allowed(option));
  return {
    times: alternatives.sameRoom
      .map(time)
      .filter((option) => option.start >= allowedFrom(null) && free(option) && allowed(option)),
    otherRooms: rooms(alternatives.otherRooms),
    largerRooms: rooms(alternatives.largerRooms),
  };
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
