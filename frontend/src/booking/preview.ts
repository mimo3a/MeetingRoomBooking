import type { RoomTimeline } from '@/api/timeline';
import {
  checkRules,
  overlapping,
  parallelCount,
  proposedStart,
  BOOKING_RULES,
  type BookingField,
  type BusyTime,
  type LeadTime,
  type OwnBooking,
} from '@/booking/rules';
import { atClockTime, parseIsoDate, startOfDay } from '@/lib/zone';
import { spontaneousEnd } from '@/timeline/roomNow';
import { DEFAULT_BOOKING_MINUTES } from '@/timeline/slots';

/*
 * Vorschau des Buchungsdialogs ohne React: aus den Feldern (Tag, Beginn, Ende), der Uhr, dem
 * Vorlauf und der Belegung des Tages, ob die Zeit frei ist, belegt, am Limit scheitert oder gegen
 * eine Regel verstößt. Dieselbe Rechnung läuft beim Absenden noch einmal mit der genauen Uhr.
 */

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Was der Dialog zur gewählten Zeit sagt. */
export type Preview =
  | { kind: 'problem'; field: BookingField; message: string }
  | { kind: 'loading'; start: Date; end: Date }
  | {
      kind: 'taken';
      start: Date;
      end: Date;
      /** Buchungen aus der Timeline, die die Zeit überschneiden. */
      blocks: BusyTime[];
      /**
       * Der Server hat die Zeit abgelehnt (409), die Timeline zeigt aber nichts: etwa eine
       * Reservierung mit abgelaufener Frist, die erst der Freigabe-Job löst (INT-30), oder eine
       * Buchung seit dem letzten Laden.
       */
      onlyServer: boolean;
    }
  | { kind: 'limit'; start: Date; end: Date }
  | { kind: 'free'; start: Date; end: Date };

export interface DayContext {
  /** Öffnungszeit des Tages; `null` = geschlossen, `undefined` = Belegung noch nicht geladen. */
  opening: { open: Date; close: Date } | null | undefined;
  /** Buchungen des Tages, die den Raum halten können. */
  busy: BusyTime[];
}

/** Öffnungszeit und Buchungen des Tages `date` aus der Timeline (ein Tag, `days=1`). */
export function dayContext(timeline: RoomTimeline | undefined, date: string): DayContext {
  if (!timeline) return { opening: undefined, busy: [] };
  const hours = timeline.openingHours.find((entry) => entry.date === date);
  return {
    opening: hours ? { open: new Date(hours.open), close: new Date(hours.close) } : null,
    busy: timeline.bookings.map((booking) => ({
      start: new Date(booking.start),
      end: new Date(booking.end),
      status: booking.status,
      mine: booking.mine,
    })),
  };
}

export interface PreviewInput {
  /** Felder des Dialogs: `JJJJ-MM-TT`, `HH:MM`, `HH:MM` (Wiener Zeit). */
  date: string;
  from: string;
  to: string;
  now: Date;
  /** Vorlauf; `null`, solange der Raum lädt. */
  lead: LeadTime | null;
  day: DayContext;
  /** Zeit, die der Server mit 409 `ROOM_TAKEN` abgelehnt hat; zählt als belegt. */
  serverTaken: { start: Date; end: Date } | null;
  /** Eigene Buchungen des Tages (Limit); `undefined`, solange sie laden. */
  own: OwnBooking[] | undefined;
}

/** Beginn und Ende aus den Feldern; `null`, wo ein Feld leer oder ungültig ist. */
export function fieldTimes(
  date: string,
  from: string,
  to: string,
): { day: Date | null; start: Date | null; end: Date | null } {
  const day = DATE.test(date) ? parseIsoDate(date) : null;
  return {
    day,
    start: day ? atClockTime(day, from) : null,
    end: day ? atClockTime(day, to) : null,
  };
}

export function preview({
  date,
  from,
  to,
  now,
  lead,
  day,
  serverTaken,
  own,
}: PreviewInput): Preview {
  const times = fieldTimes(date, from, to);
  if (!times.day) return { kind: 'problem', field: 'date', message: 'Wähle einen Tag.' };
  if (times.day.getTime() < startOfDay(now).getTime()) {
    return {
      kind: 'problem',
      field: 'date',
      message: 'Dieser Tag ist vorbei. Wähle heute oder einen späteren Tag.',
    };
  }
  if (!times.start) {
    return { kind: 'problem', field: 'start', message: 'Wähle eine Uhrzeit für den Beginn.' };
  }
  if (!times.end) {
    return { kind: 'problem', field: 'end', message: 'Wähle eine Uhrzeit für das Ende.' };
  }
  const { start, end } = times;
  if (!lead) return { kind: 'loading', start, end };

  const problem = checkRules({ start, end, now, lead, opening: day.opening });
  if (problem) return { kind: 'problem', ...problem };
  if (day.opening === undefined) return { kind: 'loading', start, end };

  const blocks = overlapping(day.busy, start, end);
  const serverHit = serverTaken !== null && serverTaken.start < end && start < serverTaken.end;
  if (blocks.length > 0 || serverHit) {
    return { kind: 'taken', start, end, blocks, onlyServer: blocks.length === 0 };
  }
  if (own && parallelCount(own, start, end, now) >= BOOKING_RULES.maxParallelPerUser) {
    return { kind: 'limit', start, end };
  }
  return { kind: 'free', start, end };
}

/**
 * Bis wann der Raum ab `start` frei ist und was danach kommt: die nächste Buchung, die ihn hält,
 * oder der Schluss (`next` leer). `null`, wenn die Belegung fehlt oder `start` nicht in einer freien
 * Zeit der Öffnung liegt.
 */
export function freeWindow(
  day: DayContext,
  start: Date | null,
  serverTaken: { start: Date; end: Date } | null,
): { until: Date; next: BusyTime | null } | null {
  if (!start || !day.opening) return null;
  if (start < day.opening.open || start >= day.opening.close) return null;
  const holding = overlapping(
    [
      ...day.busy,
      ...(serverTaken ? [{ ...serverTaken, status: 'RESERVED' as const, mine: false }] : []),
    ],
    day.opening.open,
    day.opening.close,
  );
  if (holding.some((block) => block.start <= start && start < block.end)) return null;
  const next = holding.find((block) => block.start > start) ?? null;
  return next && next.start < day.opening.close
    ? { until: next.start, next }
    : { until: day.opening.close, next: null };
}

const MS_PER_MINUTE = 60_000;

/**
 * Vorschlag aus „Jetzt buchen“ nach einem Wechsel des Standorts (INT-29, Lücke aus INT-27): Hat die
 * Person den Beginn nicht selbst geändert, rückt er auf den neuen frühesten Beginn (jetzt plus
 * Vorlauf mit einer Minute Luft, wie `roomNow`). Das Ende rechnet wie „Jetzt buchen“ mit derselben
 * Funktion (`spontaneousEnd`): eine Stunde, höchstens bis zur nächsten Buchung, wenn dann noch
 * 30 Minuten bleiben. Bleiben bis zur nächsten Buchung weniger, rückt der Vorschlag trotzdem nach,
 * mit einer Stunde, und die Vorschau sagt, was im Weg ist, samt anderen Zeiten („Jetzt buchen“ böte hier nichts an; der
 * Dialog ist aber schon offen, Annahme in TASKS.md INT-29). Hat die Person die Dauer gewählt
 * (`duration`), bleibt sie. Kurz vor Schluss endet der Vorschlag mit dem Schluss.
 *
 * Liegt der neue früheste Beginn erst nach Schluss des Tages, gibt es nichts nachzurücken (`null`):
 * Die Zeit bleibt, und die Vorschau sagt, dass sie mit diesem Standort zu früh ist und heute nichts
 * mehr geht. Sonst stünde dort eine Zeit nach Schluss samt Fehler zur Öffnungszeit, die die Person
 * nicht gewählt hat.
 */
export function followProposal({
  now,
  lead,
  day,
  serverTaken,
  duration,
}: {
  now: Date;
  lead: LeadTime;
  day: DayContext;
  serverTaken: { start: Date; end: Date } | null;
  /** Gewählte Dauer in Minuten; `null`, solange die vorgeschlagene gilt. */
  duration: number | null;
}): { start: Date; end: Date } | null {
  const start = proposedStart(now, lead);
  if (day.opening && start >= day.opening.close) return null;
  const at = (minutes: number) => new Date(start.getTime() + minutes * MS_PER_MINUTE);
  if (duration !== null) return { start, end: at(duration) };
  const free = freeWindow(day, start, serverTaken);
  // Weniger als 30 Minuten bis Schluss (keine Buchung im Weg): bis Schluss statt einer Stunde, die
  // über die Öffnungszeit hinausginge; Alternativen am selben Tag gäbe es dann keine
  const end =
    (free && (spontaneousEnd(start, free.until) ?? (free.next ? null : free.until))) ??
    at(DEFAULT_BOOKING_MINUTES);
  return { start, end };
}
