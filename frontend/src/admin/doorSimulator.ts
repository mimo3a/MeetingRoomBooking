import { problemDetail, type AdminRoom } from '@/api/admin';
import { doorEntryProblemCode, type DeviceEvent, type DoorEntry } from '@/api/doorSimulator';
import { loadErrorText } from '@/lib/loadError';
import { dateFormat, timeFormat, zonedFormat } from '@/lib/time';
import { isSameDay } from '@/lib/zone';
import { dayParts, timeRange } from '@/timeline/labels';

/**
 * Rechnen und Texte des Türsystem-Simulators (INT-36) ohne React: welche Räume eine Tür haben, was
 * ein Eintrag im Ereignislog bedeutet und was nach einer Eingabe an der Tür dasteht.
 */

/** Länge des Tür-PINs, wie `DoorPins.LENGTH` im Backend (INT-35; geprüft in `doorPin.backend.test.mjs`). */
export const DOOR_PIN_LENGTH = 6;

/** Räume mit Türsystem: Zugangsart DIGITAL und aktiv, nach Gebäude gruppiert wie in „Alle Buchungen“. */
export function doorRoomGroups(
  rooms: readonly AdminRoom[],
): { label: string; options: { value: number; label: string }[] }[] {
  const byName = (a: string, b: string) => a.localeCompare(b, 'de', { numeric: true });
  const groups = new Map<number, { label: string; options: { value: number; label: string }[] }>();
  for (const room of [...rooms].sort((a, b) => byName(a.name, b.name))) {
    if (room.accessType !== 'DIGITAL' || !room.active) continue;
    const group = groups.get(room.buildingId) ?? { label: room.buildingName, options: [] };
    group.options.push({ value: room.id, label: room.name });
    groups.set(room.buildingId, group);
  }
  return [...groups.values()].sort((a, b) => byName(a.label, b.label));
}

/** Prüft den PIN wie das Tastenfeld der Tür: nur Ziffern, genau sechs. Gibt den Fehlertext zurück. */
export function pinError(pin: string): string | undefined {
  const value = pin.trim();
  if (!value) return 'Gib den PIN ein.';
  if (!/^\d+$/.test(value)) return 'Der PIN besteht nur aus Ziffern.';
  if (value.length !== DOOR_PIN_LENGTH) return `Der PIN hat ${DOOR_PIN_LENGTH} Ziffern.`;
  return undefined;
}

const deviceWord: Record<DeviceEvent['device'], string> = {
  DOOR: 'Tür',
  LIGHT: 'Licht',
  VENTILATION: 'Lüftung',
};

/** Eine Zeile des Ereignislogs in Worten: was passiert ist und mit welchem Ergebnis. */
export interface DeviceEventText {
  action: string;
  result: string;
}

/**
 * Bedeutung eines Eintrags (`DeviceEventResponse.action`, INT-35/INT-37). Unbekannte Aktionen
 * stehen mit Gerät und Rohwert da, statt die Zeile zu verlieren.
 */
export function deviceEventText(
  event: Pick<DeviceEvent, 'device' | 'action' | 'actor'>,
): DeviceEventText {
  const device = deviceWord[event.device] ?? event.device;
  switch (event.action) {
    case 'PIN_PROVISIONED':
      return { action: 'PIN an Tür-System übergeben', result: 'übernommen' };
    case 'PIN_REVOKED':
      return { action: 'PIN am Tür-System gelöscht', result: 'gelöscht' };
    case 'PIN_ACCEPTED':
      return { action: 'PIN an der Tür eingegeben', result: 'angenommen' };
    case 'PIN_REJECTED':
      return { action: 'PIN an der Tür eingegeben', result: 'abgelehnt' };
    case 'UNLOCK':
      return { action: device, result: 'entriegelt' };
    case 'LOCK':
      return { action: device, result: 'verriegelt' };
    case 'ON':
    case 'OFF':
      return {
        // Von Hand übersteuert nur die buchende Person die Lüftung (INT-37)
        action: event.actor === 'USER' ? `${device}, von Hand` : device,
        result: event.action === 'ON' ? 'an' : 'aus',
      };
    case 'REPORTED_ON':
    case 'REPORTED_OFF':
      return { action: `${device} meldet`, result: event.action === 'REPORTED_ON' ? 'an' : 'aus' };
    default:
      return { action: device, result: event.action };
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

/** Was nach einer Eingabe an der Tür dasteht: ruhig, mit Überschrift und einem Satz. */
export interface DoorOutcome {
  opened: boolean;
  title: string;
  text: string;
}

/** „heute 10:00 bis 11:00“ bzw. „Dienstag, 3. November, 10:00 bis 11:00“ */
function bookingTime(entry: DoorEntry, now: Date): string {
  const start = new Date(entry.start);
  const range = timeRange(start, new Date(entry.end));
  return isSameDay(start, now) ? `heute ${range}` : `${dateFormat.format(start)}, ${range}`;
}

const sourceWord = { APP: 'in der App', DOOR_SYSTEM: 'an der Tür' } as const;

/** Angenommene Eingabe: wer wann eingecheckt ist (nur Name, wie in „Alle Buchungen“). */
export function openedOutcome(entry: DoorEntry, now: Date): DoorOutcome {
  const who = entry.userName ?? 'Die Person';
  const at = timeFormat.format(new Date(entry.checkedInAt));
  const when = bookingTime(entry, now);
  if (entry.result === 'CHECKED_IN') {
    return {
      opened: true,
      title: 'Tür geöffnet, eingecheckt',
      text: `${who} ist um ${at} an der Tür eingecheckt. Buchung ${when} in ${entry.roomName}.`,
    };
  }
  const source = entry.checkinSource ? ` ${sourceWord[entry.checkinSource]}` : '';
  return {
    opened: true,
    title: 'Tür geöffnet',
    text: `Die Buchung von ${who} ist schon seit ${at}${source} eingecheckt. Buchung ${when} in ${entry.roomName}.`,
  };
}

/**
 * Abgelehnte Eingabe: die Meldung des Servers („PIN ungültig: …“, „Zu früh: …“, „Frist
 * abgelaufen: …“). Ohne Antwort des Simulators sagt der Text, was mit der Verbindung ist.
 */
export function rejectedOutcome(error: unknown): DoorOutcome {
  const detail = doorEntryProblemCode(error) ? problemDetail(error) : undefined;
  if (detail) return { opened: false, title: 'Tür bleibt zu', text: detail };
  return { opened: false, title: 'Eingabe nicht angekommen', text: loadErrorText(error) };
}
