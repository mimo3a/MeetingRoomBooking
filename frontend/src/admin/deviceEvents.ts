import type { AdminRoom } from '@/api/admin';
import type { DeviceActor, DeviceEvent } from '@/api/devices';
import { roomOptionGroups, type RoomOptionGroup } from '@/admin/adminBookingSearch';
import { deviceName } from '@/booking/deviceState';
import { zonedFormat } from '@/lib/time';
import { isSameDay } from '@/lib/zone';
import { dayParts } from '@/timeline/labels';

/**
 * Texte des Geräte-Ereignislogs ohne React (INT-36, INT-38): eine Tabelle an zwei Stellen, im
 * Türsystem-Simulator (die letzten 20 eines Raums) und unter Verwaltung → „Ereignislog“ (alle
 * Einträge, nach Raum gefiltert, seitenweise). Spalten Zeit (Wiener Zeit), Gerät, Aktion, Auslöser.
 */

/** Eine Zeile des Logs in Worten. */
export interface DeviceEventText {
  device: string;
  action: string;
  actor: string;
}

/** Wer etwas ausgelöst hat: die Buchungslage (System) oder jemand von Hand (Person). */
export const actorWord: Record<DeviceActor, string> = {
  SYSTEM: 'System',
  USER: 'Person',
};

/**
 * Bedeutung eines Eintrags (`DeviceEventResponse.action`, INT-35/INT-37). Eine abweichende
 * Rückmeldung (`REPORTED_ON/OFF`) speichert das Backend mit SYSTEM; ausgelöst hat sie aber das
 * Gerät (etwa ein Taster am Aktor), deshalb steht dort „Gerät“. Unbekannte Aktionen stehen mit dem
 * Rohwert da, statt die Zeile zu verlieren.
 */
export function deviceEventText(
  event: Pick<DeviceEvent, 'device' | 'action' | 'actor'>,
): DeviceEventText {
  const device = deviceName[event.device] ?? event.device;
  const actor = actorWord[event.actor] ?? event.actor;
  const row = (action: string, by = actor) => ({ device, action, actor: by });
  switch (event.action) {
    case 'PIN_PROVISIONED':
      return row('PIN an Tür-System übergeben');
    case 'PIN_REVOKED':
      return row('PIN am Tür-System gelöscht');
    case 'PIN_ACCEPTED':
      return row('PIN eingegeben, angenommen');
    case 'PIN_REJECTED':
      return row('PIN eingegeben, abgelehnt');
    case 'UNLOCK':
      return row('entriegelt');
    case 'LOCK':
      return row('verriegelt');
    case 'ON':
      return row('an');
    case 'OFF':
      return row('aus');
    case 'REPORTED_ON':
      return row('meldet an', 'Gerät');
    case 'REPORTED_OFF':
      return row('meldet aus', 'Gerät');
    default:
      return row(event.action);
  }
}

const timeWithSeconds = zonedFormat({ hour: '2-digit', minute: '2-digit', second: '2-digit' });

/** Zeit eines Eintrags: heute nur die Uhrzeit mit Sekunden, sonst davor der Tag („Mo. 02.11.“). */
export function eventTime(at: Date, now: Date): { day?: string; time: string } {
  const time = timeWithSeconds.format(at);
  if (isSameDay(at, now)) return { time };
  const { weekday, date } = dayParts(at);
  return { day: `${weekday} ${date}`, time };
}

/**
 * Räume für den Filter des Ereignislogs: nur Zugangsart „Digital“ (nur sie haben Geräte und ein
 * Türsystem), nach Gebäude gruppiert, deaktivierte mit Hinweis (ihr Log gibt es weiter). Räume, die
 * früher digital waren, findet „Alle Räume“.
 */
export function logRoomGroups(rooms: readonly AdminRoom[]): RoomOptionGroup[] {
  return roomOptionGroups(rooms.filter((room) => room.accessType === 'DIGITAL'));
}

/** Raum aus der Adresse (`?raum=12`); ohne gültige Zahl alle Räume (`null`). */
export function logRoomParam(value: string | null): number | null {
  if (value === null || !/^\d+$/.test(value)) return null;
  const id = Number(value);
  return id > 0 && Number.isSafeInteger(id) ? id : null;
}

/** „1 Eintrag“, „57 Einträge“ */
export function entryCount(count: number): string {
  return count === 1 ? '1 Eintrag' : `${count} Einträge`;
}

/**
 * Einträge mehrerer Seiten ohne doppelte: Kommt zwischen zwei Seiten ein neuer Eintrag dazu,
 * rutscht der letzte der ersten Seite auf die zweite (das Log ist neueste zuerst nach Versatz
 * geblättert). Lücken entstehen so nicht, nur Doppelte.
 */
export function uniqueEvents(pages: readonly { content: DeviceEvent[] }[]): DeviceEvent[] {
  const seen = new Set<number>();
  const events: DeviceEvent[] = [];
  for (const page of pages) {
    for (const event of page.content) {
      if (seen.has(event.id)) continue;
      seen.add(event.id);
      events.push(event);
    }
  }
  return events;
}
