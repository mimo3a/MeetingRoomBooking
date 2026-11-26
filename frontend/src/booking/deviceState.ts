import { problemDetail } from '@/api/admin';
import { ApiError } from '@/api/client';
import type { Device, DeviceState, RoomDevices, SwitchableDevice } from '@/api/devices';
import type { AccessType } from '@/api/rooms';
import { loadErrorText } from '@/lib/loadError';
import { timeFormat } from '@/lib/time';

/*
 * Rechnen und Texte des Gerätepanels auf der Karte „Aktuell“ in „Meine Buchungen“ (INT-38), ohne
 * React: wie ein Gerät heißt, was sein Zustand in Worten ist, was gerade passiert (Befehl unterwegs,
 * abweichende Rückmeldung, eigene Übersteuerung) und wie oft das Panel nachfragt.
 */

/**
 * Nachlauf der Lüftung nach dem Ende der Nutzung, wie `devices.ventilation-follow-up-minutes` im
 * Backend (INT-37; geprüft in `devices.backend.test.mjs`). Die API liefert ihn erst, wenn er läuft
 * (`offAt`), der Hinweis nennt ihn aber vorher.
 */
export const VENTILATION_FOLLOW_UP_MINUTES = 10;

/** So oft fragt das Panel nach (CLAUDE.md: Polling 10–30 s), wie der Türsystem-Simulator. */
export const DEVICE_POLL_MS = 10_000;

/**
 * So oft, solange ein Befehl unterwegs ist (`pending`) oder der Check-in gerade erst war: Das
 * Backend schaltet nach dem Commit auf einem eigenen Thread, ein echter Adapter (KNX) braucht dafür
 * Sekunden. Ohne schnelleres Nachfragen stünde bis zu 10 s ein veralteter Zustand da.
 */
export const DEVICE_FAST_POLL_MS = 2_000;

/** So lange nach dem Check-in fragt das Panel schnell nach. */
export const AFTER_CHECKIN_FAST_MS = 30_000;

/** Abstand bis zur nächsten Abfrage; `nowMs` aus `Date.now()` (die Abfrage selbst kennt keine Seitenuhr). */
export function devicePollInterval(
  data: RoomDevices | undefined,
  checkedInAt: Date | null,
  nowMs: number,
): number {
  if (data?.devices.some((state) => state.pending)) return DEVICE_FAST_POLL_MS;
  if (checkedInAt && nowMs - checkedInAt.getTime() < AFTER_CHECKIN_FAST_MS) {
    return DEVICE_FAST_POLL_MS;
  }
  return DEVICE_POLL_MS;
}

/** Name eines Geräts, wie er im Panel und im Ereignislog steht. */
export const deviceName: Record<Device, string> = {
  DOOR: 'Tür',
  LIGHT: 'Licht',
  VENTILATION: 'Lüftung',
};

/** Zustand in einem Wort: Tür entriegelt oder verriegelt, Licht und Lüftung an oder aus. */
export function stateWord(device: Device, on: boolean): string {
  if (device === 'DOOR') return on ? 'Entriegelt' : 'Verriegelt';
  return on ? 'An' : 'Aus';
}

/**
 * Was zum Zustand dazugehört, in der Reihenfolge der Wichtigkeit: ein Befehl ist unterwegs, das
 * Gerät meldet etwas anderes (etwa ein Taster am Aktor), der Nachlauf läuft, oder Licht bzw. Lüftung
 * stehen so, weil die Person sie selbst geschaltet hat. Sonst nichts.
 */
export function stateDetail(state: DeviceState): string | undefined {
  if (state.pending) {
    if (state.device === 'DOOR') return state.on ? 'Wird entriegelt …' : 'Wird verriegelt …';
    return state.on ? 'Wird eingeschaltet …' : 'Wird ausgeschaltet …';
  }
  if (state.reported !== null && state.reported !== state.on) {
    return `Meldet: ${stateWord(state.device, state.reported).toLowerCase()}`;
  }
  if (state.offAt) return `Nachlauf bis ${timeFormat.format(new Date(state.offAt))}`;
  if (state.device !== 'DOOR' && state.changedBy === 'USER') return 'Von dir geschaltet';
  return undefined;
}

/** Zustand eines Geräts aus der Antwort; fehlt es (älteres Backend), gilt es als aus. */
export function stateOf(data: RoomDevices, device: Device): DeviceState {
  return (
    data.devices.find((state) => state.device === device) ?? {
      device,
      on: false,
      changedBy: 'SYSTEM',
      pending: false,
      reported: null,
      offAt: null,
    }
  );
}

/** Hinweis unter den Schaltern: was die eigene Wahl bewirkt und was danach passiert. */
export function switchHint(overridable: boolean): string {
  if (!overridable) {
    return 'Licht und Lüftung lassen sich nur während deiner eingecheckten Buchung schalten.';
  }
  return `Licht und Lüftung schaltest du selbst, solange deine Buchung läuft. Am Ende geht das Licht aus, eine laufende Lüftung noch ${VENTILATION_FOLLOW_UP_MINUTES} Minuten später.`;
}

/** „Das Licht“ bzw. „Die Lüftung“: Satzanfang für Meldungen. */
const subject: Record<SwitchableDevice, string> = {
  LIGHT: 'Das Licht',
  VENTILATION: 'Die Lüftung',
};

/**
 * Der Raum ist für die Person gerade nicht abrufbar: 404 aus `DeviceService.visibleRoom`, weil der
 * Admin ihn deaktiviert oder (bei Students) das Student-Flag entfernt hat, während die eigene Buchung
 * weiterläuft (bestehende Buchungen bleiben gültig, CLAUDE.md). Neu fragen hilft dann nicht, und die
 * Meldung des Servers („Raum 12 existiert nicht.“) stimmt aus Sicht der Person nicht.
 */
export function roomHidden(error: unknown): boolean {
  return error instanceof ApiError && error.status === 404;
}

/** Warum es bei einem verborgenen Raum (`roomHidden`) keine Geräte gibt. */
export const ROOM_HIDDEN_TEXT =
  'Der Raum ist gerade deaktiviert oder für dich nicht mehr freigegeben.';

/**
 * Ruhige Meldung, wenn das Umschalten nicht geklappt hat: welcher Zustand bleibt und warum. Hat der
 * Server abgelehnt (403 fremde Buchung, 409 nicht mehr eingecheckt oder keine Steuerung), steht
 * seine Meldung da, bei 404 der Satz zum verborgenen Raum, sonst was mit der Verbindung ist.
 */
export function switchFailure(device: SwitchableDevice, error: unknown, kept: boolean): string {
  const refused = roomHidden(error)
    ? ROOM_HIDDEN_TEXT
    : error instanceof ApiError && error.status !== 401 && error.status < 500
      ? problemDetail(error)
      : undefined;
  return `${subject[device]} bleibt ${kept ? 'an' : 'aus'}. ${refused ?? loadErrorText(error)}`;
}

/**
 * Ob nach einer Ablehnung Buchung oder Raum nicht mehr stimmen (beendet, fremd, Raum verborgen):
 * dann Panel und Buchungen neu laden.
 */
export function bookingChangedMeanwhile(error: unknown): boolean {
  return (
    error instanceof ApiError &&
    (error.status === 403 || error.status === 404 || error.status === 409)
  );
}

/**
 * Hinweis statt Panel, je Zugangsart (KEYBOX, OPEN, oder ein DIGITAL-Raum, für den das Backend
 * gerade keine Steuerung meldet): Zutritt und Geräte laufen dort ohne das System.
 */
export function noDevicesText(type: AccessType): { title: string; text: string } {
  const title = 'Keine Gerätesteuerung.';
  if (type === 'KEYBOX') {
    return {
      title,
      text: 'Der Raum hat eine Schlüsselbox, Licht und Lüftung bedienst du im Raum selbst.',
    };
  }
  if (type === 'OPEN') {
    return { title, text: 'Der Raum ist offen, Licht und Lüftung bedienst du im Raum selbst.' };
  }
  return {
    title,
    text: 'Für diesen Raum meldet das System gerade keine Geräte, Licht und Lüftung bedienst du im Raum selbst.',
  };
}
