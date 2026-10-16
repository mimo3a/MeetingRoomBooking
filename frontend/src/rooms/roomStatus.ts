import type { Building, Room } from '@/api/rooms';
import type { RoomStatus } from '@/components/ui/StatusBadge';
import { timeFormat } from '@/lib/time';
import { addDays, atMinutes, minutesInDay, startOfDay, weekIndex } from '@/lib/zone';
import { openingText, weekHours, type DayHours } from '@/rooms/openingHours';
import { formatWhen } from '@/rooms/roomTime';
import { roomNow } from '@/timeline/roomNow';
import type { TimelineRowInput } from '@/timeline/slots';

/*
 * Status eines Raums in der Liste, so wie Raumseite und Türanzeige ihn nennen. Der Server rechnet
 * den Status nur aus Buchungen (INT-19; Öffnungszeiten erst mit INT-24): „frei“ heißt dort auch
 * um 23 Uhr frei. Hier kommt deshalb „geschlossen“ dazu, und die Zeit zum Status kommt aus der
 * Belegung von heute (Timeline des Gebäudes): bis wann frei, bis wann belegt.
 */

export type ListStatusKind = RoomStatus | 'CLOSED';

export interface ListStatus {
  kind: ListStatusKind;
  /** Zeit zum Status: „bis 11:30“, „öffnet morgen um 07:00“; `null`, wenn sie nicht bekannt ist. */
  detail: string | null;
}

/** Öffnungszeiten der Woche eines Raums; `null`, solange das Gebäude (mit seinen Zeiten) fehlt. */
export function roomWeek(
  room: Pick<Room, 'buildingId' | 'openingHours'>,
  buildings: readonly Building[] | undefined,
): (DayHours | null)[] | null {
  const building = buildings?.find((candidate) => candidate.id === room.buildingId);
  return building ? weekHours(room.openingHours, building.openingHours) : null;
}

/** Jetzt in der Öffnungszeit von heute? */
function openNow(week: (DayHours | null)[], now: Date): boolean {
  const hours = week[weekIndex(now)];
  if (!hours) return false;
  const minutes = minutesInDay(now, startOfDay(now));
  return hours.open <= minutes && minutes < hours.close;
}

/** Nächste Öffnung nach jetzt in den kommenden sieben Tagen; `null`, wenn keine. */
export function nextOpening(week: (DayHours | null)[], now: Date): Date | null {
  const today = startOfDay(now);
  for (let offset = 0; offset <= 7; offset += 1) {
    const day = addDays(today, offset);
    const hours = week[weekIndex(day)];
    if (!hours) continue;
    const opens = atMinutes(day, hours.open);
    if (opens.getTime() > now.getTime()) return opens;
  }
  return null;
}

/**
 * Hat der Raum am Tag von `from` von `from` bis `to` geöffnet? Für die Suche mit Zeitfenster: Die
 * API prüft bis INT-24 nur Buchungen und meldet auch geschlossene Räume als frei.
 */
export function openDuring(week: (DayHours | null)[], from: Date, to: Date): boolean {
  const day = startOfDay(from);
  const hours = week[weekIndex(day)];
  if (!hours) return false;
  return hours.open <= minutesInDay(from, day) && minutesInDay(to, day) <= hours.close;
}

/**
 * Status für die Raumliste. `week` sind die Öffnungszeiten (ohne sie zählt nur der Server), `today`
 * die Zeile von heute aus der Timeline des Gebäudes (ohne sie fehlt die Zeit, außer bei „frei“ bis
 * zur nächsten Buchung des Servers).
 */
export function listStatus(
  room: Pick<Room, 'status' | 'nextBooking'>,
  week: (DayHours | null)[] | null,
  today: TimelineRowInput | undefined,
  now: Date,
): ListStatus {
  if (room.status === 'FREE' && week && !openNow(week, now)) {
    const opens = nextOpening(week, now);
    return { kind: 'CLOSED', detail: opens ? `öffnet ${openingText(opens, now)}` : null };
  }

  const state = today ? roomNow(today, now) : null;
  if (room.status === 'FREE') {
    if (state?.freeUntil)
      return { kind: 'FREE', detail: `bis ${timeFormat.format(state.freeUntil)}` };
    if (!state && room.nextBooking) {
      return { kind: 'FREE', detail: `bis ${formatWhen(new Date(room.nextBooking.start), now)}` };
    }
    return { kind: 'FREE', detail: null };
  }
  // Belegt oder reserviert: bis zum Ende der laufenden Buchung, wie auf der Raumseite. Laden Liste
  // und Timeline kurz versetzt und widersprechen sich, steht keine Zeit da.
  const end = state?.current?.end;
  return { kind: room.status, detail: end ? `bis ${timeFormat.format(end)}` : null };
}
