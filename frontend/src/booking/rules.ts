import type { BookingStatus } from '@/api/timeline';
import { dateFormat, timeFormat } from '@/lib/time';
import { isSameDay } from '@/lib/zone';
import { formatWhen } from '@/rooms/roomTime';

/*
 * Buchungsregeln im Frontend, als Vorschau im Buchungsdialog (INT-27). Entscheiden tut immer der
 * Server (`BookingService.create`); hier steht dieselbe Prüfung in derselben Reihenfolge, damit der
 * Dialog vor dem Absenden in Worten sagt, was nicht geht und ab wann es geht.
 *
 * Die Zahlen sind ein Spiegel von `booking.*` in `backend/src/main/resources/application.yml`
 * (`BookingProperties`) und von `BookingService.GRID`. Die API liefert sie bisher nicht (Frage an
 * Josef nach einem Endpunkt für die Regeln, TASKS.md INT-24); bis dahin stehen sie nur hier. Wer
 * dort einen Wert ändert, ändert ihn hier und im Ersatz-Backend (`e2e/fake-api/server.cjs`, RULES).
 */
export const BOOKING_RULES = {
  /** Buchungen beginnen zur vollen Viertelstunde (`BookingService.GRID`). */
  gridMinutes: 15,
  /** `booking.checkin-window-minutes` */
  checkinWindowMinutes: 5,
  /** `booking.max-parallel-per-user`: gleichzeitig, pro Zeitpunkt (nicht insgesamt) */
  maxParallelPerUser: 2,
  /** `booking.max-duration-minutes` */
  maxDurationMinutes: 240,
  /** `booking.max-advance-days` */
  maxAdvanceDays: 30,
  /**
   * `booking.min-lead-minutes-remote`: Vorlauf außerhalb des Gebäudenetzes des Raums, auch ohne
   * Wahl des MCI-Netzes (Standard, `booking/network.ts`)
   */
  minLeadMinutesRemote: 60,
  /**
   * `booking.series-max-weeks`: Eine Serie läuft höchstens so viele Wochen ab dem ersten Termin
   * (INT-93, INT-94; der erste Tag zählt mit, `booking/series.ts`)
   */
  seriesMaxWeeks: 16,
} as const;

const MS_PER_MINUTE = 60_000;
const MS_PER_DAY = 86_400_000;
const GRID_MS = BOOKING_RULES.gridMinutes * MS_PER_MINUTE;

/** Liegt auf dem Raster: volle Viertelstunde, ohne Sekunden (wie `start.getEpochSecond() % 900`). */
export function isOnGrid(date: Date): boolean {
  return date.getTime() % GRID_MS === 0;
}

/** Auf die nächste volle Viertelstunde aufgerundet; ein Zeitpunkt darauf bleibt, wie er ist. */
export function ceilToGrid(date: Date): Date {
  return new Date(Math.ceil(date.getTime() / GRID_MS) * GRID_MS);
}

/**
 * Mindestvorlauf nach der Netzwerk-Regel (`BookingService.checkLeadTime`): Ist das Gerät im Netz
 * des Gebäudes, in dem der Raum liegt, reicht die Gehzeit (`walk`); sonst gilt
 * `min-lead-minutes-remote`, egal ob in einem anderen Gebäude (`otherBuilding`) oder außerhalb des
 * MCI-Netzes (`remote`).
 */
export interface LeadTime {
  minutes: number;
  basis: 'walk' | 'otherBuilding' | 'remote';
}

export function leadTime(
  room: { buildingId: number; walkMinutes: number },
  networkBuildingId: number | null,
): LeadTime {
  if (networkBuildingId === room.buildingId) return { minutes: room.walkMinutes, basis: 'walk' };
  return {
    minutes: BOOKING_RULES.minLeadMinutesRemote,
    basis: networkBuildingId === null ? 'remote' : 'otherBuilding',
  };
}

/**
 * Der Satz zum längeren Vorlauf außerhalb des Gebäudenetzes (Raumseite, Buchungsdialog); bei der
 * Gehzeit `null`. Ohne Wahl ist das Gerät „nicht im MCI-Netz“ (Entscheidung 21.10.2026,
 * `booking/network.ts`), dieser Satz steht also meistens da.
 */
export function remoteLeadText(lead: LeadTime): string | null {
  switch (lead.basis) {
    case 'walk':
      return null;
    case 'otherBuilding':
      return `Aus dem Netz eines anderen Gebäudes gilt ein Vorlauf von ${lead.minutes} Minuten.`;
    case 'remote':
      return `Außerhalb des MCI-Netzes gilt ein Vorlauf von ${lead.minutes} Minuten.`;
  }
}

/** Frühester Beginn: jetzt plus Vorlauf, auf die nächste Viertelstunde aufgerundet. */
export function earliestStart(now: Date, lead: LeadTime): Date {
  return ceilToGrid(new Date(now.getTime() + lead.minutes * MS_PER_MINUTE));
}

/**
 * Luft für Vorschläge („Jetzt buchen“, „Buchen“ in der Raumliste, Alternativen): Die Seiten rechnen
 * mit einer minutengenauen Uhr, der Server auf die Sekunde. Ohne Luft war ein Vorschlag in der
 * Minute vor einer Viertelstunde schon beim Klick zu früh (12:26:20 plus 4 Min Gehzeit ist nach
 * 12:30); eine Minute deckt das ab und auch eine leicht nachgehende Uhr des Geräts.
 */
export const PROPOSAL_MARGIN_MINUTES = 1;

/** Beginn eines Vorschlags: frühester Beginn mit einer Minute Luft, auf die Viertelstunde gerundet. */
export function proposedStart(now: Date, lead: LeadTime): Date {
  return earliestStart(now, { ...lead, minutes: lead.minutes + PROPOSAL_MARGIN_MINUTES });
}

/**
 * Satz an einem Zeitplan, der freie Zeiten zum Buchen anbietet (INT-29): ab wann heute gebucht
 * werden kann und warum, etwa „Nicht im MCI-Netz: buchbar ab 11:00, 60 Minuten Vorlauf.“ oder „Im
 * Netz von MCI I (Simulation): buchbar ab 10:00, Gehzeit 4 Min.“. `from` ist der früheste Beginn,
 * den der Zeitplan anbietet (`proposedStart`, auf der Viertelstunde). Im Netz des Gebäudes steht
 * „(Simulation)“ dabei, damit der kurze Vorlauf nie so aussieht, als wüsste die App, dass man vor
 * Ort ist. `open` ist die Öffnung heute: Liegt `from` dort oder davor, begrenzt nicht der Vorlauf,
 * sondern die Öffnung, und es gibt keinen Satz (`null`; vorher hieß es um 05:30 „buchbar ab 06:45“
 * für einen Raum, der um 07:00 öffnet). `close` ist der Schluss heute: Liegt `from` dort oder
 * danach, sagt ein zweiter Satz, dass heute nichts mehr geht. In der Gebäudeansicht (`building`)
 * hat jeder Raum seine Gehzeit: `walkRange` nennt dann die kleinste und die größte statt einer
 * Zahl; `open` ist dort die früheste Öffnung der Räume.
 */
export function leadNote({
  lead,
  from,
  now,
  open,
  close,
  buildingName,
  building = false,
  walkRange,
}: {
  lead: LeadTime;
  from: Date;
  now: Date;
  open?: Date | null;
  close?: Date | null;
  /** Gebäude des Raums bzw. der Gebäudeansicht. */
  buildingName: string;
  /** Gebäudeansicht (Zeilen sind Räume) statt Raumansicht. */
  building?: boolean;
  walkRange?: { min: number; max: number };
}): string | null {
  if (open && from.getTime() <= open.getTime() && isSameDay(open, now)) return null;
  const reason =
    lead.basis !== 'walk'
      ? `${lead.minutes} Minuten Vorlauf`
      : walkRange && walkRange.min !== walkRange.max
        ? `Gehzeit ${walkRange.min} bis ${walkRange.max} Min je nach Raum`
        : lead.minutes > 0
          ? `Gehzeit ${lead.minutes} Min`
          : null;
  const where =
    lead.basis === 'walk'
      ? `Im Netz von ${buildingName} (Simulation)`
      : lead.basis === 'otherBuilding'
        ? 'Im Netz eines anderen Gebäudes'
        : 'Nicht im MCI-Netz';
  const late =
    close && from.getTime() >= close.getTime() && isSameDay(close, now)
      ? ` Heute ist ${building ? buildingName : 'der Raum'} aber nur bis ${timeFormat.format(close)} offen.`
      : '';
  return `${where}: buchbar ab ${formatWhen(from, now)}${reason ? `, ${reason}` : ''}.${late}`;
}

/**
 * Spätester Beginn: jetzt plus `max-advance-days` volle Tage zu 24 Stunden, wie
 * `now.plus(Duration.ofDays(30))` im Backend (auch über die Zeitumstellung).
 */
export function latestStart(now: Date): Date {
  return new Date(now.getTime() + BOOKING_RULES.maxAdvanceDays * MS_PER_DAY);
}

/** Feld, an dem ein Problem steht. */
export type BookingField = 'date' | 'start' | 'end';

export interface RuleProblem {
  field: BookingField;
  message: string;
}

/** „240 Minuten (4 Stunden)“; ohne volle Stunden nur die Minuten. */
function durationText(minutes: number): string {
  if (minutes % 60 !== 0) return `${minutes} Minuten`;
  const hours = minutes / 60;
  return `${minutes} Minuten (${hours === 1 ? '1 Stunde' : `${hours} Stunden`})`;
}

/**
 * Warum es nicht früher geht, mit der konkreten Uhrzeit (am Tag von `start` ohne Datum). Genannt
 * wird der früheste Beginn, den auch Zeitplan, Liste und „Jetzt buchen“ anbieten (`proposedStart`,
 * eine Minute Luft): eine Zahl an allen Stellen. Geprüft wird weiter genau wie im Backend.
 */
function leadText(earliest: Date, start: Date, lead: LeadTime): string {
  const when = formatWhen(earliest, start);
  switch (lead.basis) {
    case 'walk':
      return lead.minutes > 0
        ? `Buchungen sind frühestens ab ${when} möglich (Gehzeit ${lead.minutes} Min).`
        : `Buchungen sind frühestens ab ${when} möglich.`;
    case 'otherBuilding':
      return `Aus einem anderen Gebäude sind Buchungen frühestens ab ${when} möglich (${lead.minutes} Minuten Vorlauf).`;
    case 'remote':
      return `Außerhalb des MCI-Netzes sind Buchungen frühestens ab ${when} möglich (${lead.minutes} Minuten Vorlauf).`;
  }
}

export interface RuleInput {
  start: Date;
  end: Date;
  now: Date;
  lead: LeadTime;
  /**
   * Öffnungszeit am Tag des Beginns (Raum vor Gebäude, aus der Timeline); `null` = geschlossen,
   * `undefined` = noch nicht geladen (dann prüft der Server allein).
   */
  opening: { open: Date; close: Date } | null | undefined;
}

/**
 * Erste verletzte Regel in der Reihenfolge des Backends (`checkTimes`, `checkLeadTime`,
 * `checkOpeningHours`), mit dem Feld, an dem sie steht, und einem Satz, der sagt, was geht; sonst
 * `null`. Limit und Überschneidung prüfen `parallelCount` und `overlapping`.
 */
export function checkRules({ start, end, now, lead, opening }: RuleInput): RuleProblem | null {
  if (end.getTime() <= start.getTime()) {
    return { field: 'end', message: 'Das Ende muss nach dem Beginn liegen.' };
  }
  if (!isOnGrid(start)) {
    return { field: 'start', message: 'Wähle als Beginn eine volle Viertelstunde.' };
  }
  if (end.getTime() - start.getTime() > BOOKING_RULES.maxDurationMinutes * MS_PER_MINUTE) {
    return {
      field: 'end',
      message: `Eine Buchung dauert höchstens ${durationText(BOOKING_RULES.maxDurationMinutes)}.`,
    };
  }
  const latest = latestStart(now);
  if (start.getTime() > latest.getTime()) {
    return {
      field: isSameDay(start, latest) ? 'start' : 'date',
      message: `Buchen geht höchstens ${BOOKING_RULES.maxAdvanceDays} Tage im Voraus, also bis ${dateFormat.format(latest)}, ${timeFormat.format(latest)}.`,
    };
  }
  if (start.getTime() < now.getTime() + lead.minutes * MS_PER_MINUTE) {
    return { field: 'start', message: leadText(proposedStart(now, lead), start, lead) };
  }
  if (opening === null) {
    return { field: 'date', message: 'Der Raum ist an diesem Tag geschlossen.' };
  }
  if (opening) {
    const hours = `Der Raum ist an diesem Tag von ${timeFormat.format(opening.open)} bis ${timeFormat.format(opening.close)} Uhr geöffnet.`;
    if (start < opening.open || start >= opening.close) return { field: 'start', message: hours };
    if (end > opening.close) return { field: 'end', message: hours };
  }
  return null;
}

/** Eine Buchung, die den Raum hält (Timeline: reserviert mit laufender Frist, eingecheckt). */
export interface BusyTime {
  start: Date;
  end: Date;
  status: BookingStatus;
  mine: boolean;
}

/**
 * Buchungen, die den Zeitraum überschneiden und den Raum halten (wie `ex_booking_no_overlap`:
 * RESERVED und CHECKED_IN, angrenzende zählen nicht). Abgeschlossene, stornierte und freigegebene
 * halten ihn nicht; abgelaufene Reservierungen liefert die Timeline gar nicht erst.
 */
export function overlapping(busy: readonly BusyTime[], start: Date, end: Date): BusyTime[] {
  return busy
    .filter(
      (booking) =>
        (booking.status === 'RESERVED' || booking.status === 'CHECKED_IN') &&
        booking.start < end &&
        start < booking.end,
    )
    .sort((a, b) => a.start.getTime() - b.start.getTime());
}

/** Eigene Buchung für das Limit (aus `GET /bookings/me`). */
export interface OwnBooking {
  start: Date;
  end: Date;
  status: BookingStatus;
  checkinDeadline: Date;
}

/**
 * Wie viele eigene Buchungen im Zeitraum höchstens gleichzeitig laufen (`TimeSlot.maxConcurrent`):
 * zählen nur aktive (eingecheckt, oder reserviert mit laufender Frist), angrenzende laufen nicht
 * gleichzeitig. Erreicht das `max-parallel-per-user`, antwortet der Server 409 `LIMIT_REACHED`.
 */
export function parallelCount(
  own: readonly OwnBooking[],
  start: Date,
  end: Date,
  now: Date,
): number {
  const changes: [number, number][] = [];
  for (const booking of own) {
    const active =
      booking.end > now &&
      (booking.status === 'CHECKED_IN' ||
        (booking.status === 'RESERVED' && booking.checkinDeadline > now));
    if (!active) continue;
    const from = Math.max(booking.start.getTime(), start.getTime());
    const to = Math.min(booking.end.getTime(), end.getTime());
    if (from < to) changes.push([from, 1], [to, -1]);
  }
  // Bei gleicher Zeit zuerst die Enden: angrenzende Buchungen laufen nicht gleichzeitig
  changes.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  let running = 0;
  let max = 0;
  for (const [, delta] of changes) {
    running += delta;
    max = Math.max(max, running);
  }
  return max;
}

/** Der Satz zum Limit, für Vorschau und 409 `LIMIT_REACHED`. */
export function limitText(): string {
  const max = BOOKING_RULES.maxParallelPerUser;
  return `Zu dieser Zeit hast du schon ${max} Buchungen. Mehr als ${max} gleichzeitig gehen nicht.`;
}
