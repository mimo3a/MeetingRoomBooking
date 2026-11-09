import type { Problem } from '@/api/admin';
import type { CheckinSource } from '@/api/bookings';
import { ApiError, apiFetch } from '@/api/client';

/**
 * Türsystem-Simulator (INT-36, nur Admins): PIN-Eingabe an der Tür eines Raums mit Zugangsart
 * DIGITAL (`POST /admin/simulator/door-entry`). Das spricht das Backend, nicht die Tür selbst: Ein
 * echtes Türsystem würde den PIN selbst prüfen und den Check-in melden. Das Ereignislog des Raums
 * kommt aus `api/devices.ts`.
 */

/** Ergebnis einer angenommenen Eingabe: eingecheckt, oder die Buchung war schon eingecheckt. */
export type DoorEntryResult = 'CHECKED_IN' | 'OPENED';

/** `DoorEntryResponse`: die Buchung, wie Admins sie in „Alle Buchungen“ sehen, ohne PIN. */
export interface DoorEntry {
  result: DoorEntryResult;
  roomId: number;
  roomName: string;
  bookingId: number;
  /** Leer nach der Anonymisierung. */
  userName: string | null;
  start: string;
  end: string;
  checkedInAt: string;
  checkinSource: CheckinSource | null;
}

/** Codes der Ablehnung (`DoorEntryRejectedException`); die Check-in-Codes wie bei INT-31. */
export type DoorEntryProblemCode =
  | 'PIN_INVALID'
  | 'CHECKIN_NOT_OPEN'
  | 'CHECKIN_EXPIRED'
  | 'NO_DOOR_SYSTEM'
  | 'ROOM_NOT_FOUND'
  | 'SIMULATOR_DISABLED';

export interface DoorEntryProblem extends Problem {
  code?: DoorEntryProblemCode;
}

const PROBLEM_CODES: readonly string[] = [
  'PIN_INVALID',
  'CHECKIN_NOT_OPEN',
  'CHECKIN_EXPIRED',
  'NO_DOOR_SYSTEM',
  'ROOM_NOT_FOUND',
  'SIMULATOR_DISABLED',
];

/** Code einer Ablehnung des Simulators, sonst `undefined` (Netzfehler, 5xx, 400). */
export function doorEntryProblemCode(error: unknown): DoorEntryProblemCode | undefined {
  if (!(error instanceof ApiError)) return undefined;
  const code = (error.body as DoorEntryProblem | undefined)?.code;
  return typeof code === 'string' && PROBLEM_CODES.includes(code)
    ? (code as DoorEntryProblemCode)
    : undefined;
}

/** PIN an der Tür des Raums eingeben (Simulation). Abgelehnt: `ApiError` mit Problem Details. */
export function enterDoorPin(roomId: number, pin: string): Promise<DoorEntry> {
  return apiFetch<DoorEntry>('/admin/simulator/door-entry', {
    method: 'POST',
    body: JSON.stringify({ roomId, pin }),
  });
}

/**
 * So viele Einträge des Ereignislogs zeigt der Simulator (Akzeptanzkriterium: die letzten 20). Das
 * Log selbst kommt aus `api/devices.ts` (`fetchDeviceEvents`, INT-38), das ganze steht unter
 * Verwaltung → „Ereignislog“.
 */
export const DOOR_LOG_SIZE = 20;
