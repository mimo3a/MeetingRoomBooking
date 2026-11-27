import { apiFetch } from '@/api/client';

/*
 * Geräte der Räume (Backend `devices/DeviceController`, `AdminDeviceController`; INT-37, INT-89).
 * Nur Räume mit Zugangsart DIGITAL haben eine Gerätesteuerung: Tür, Licht und Lüftung, simuliert
 * oder (Licht des KNX-Demoraums) über den Raspberry Pi. Das Backend schaltet nach der Buchungslage
 * (Check-in: alles an; Ende: Tür und Licht aus, Lüftung nach `devices.ventilation-follow-up-minutes`)
 * und schickt Befehle asynchron: Ein neuer Soll-Zustand ist `pending`, bis der Adapter ihn bestätigt.
 * Licht (INT-101) und Lüftung darf nur die buchende Person während ihrer eingecheckten Buchung
 * übersteuern (403 für alle anderen, auch Admins; 409 ohne Gerätesteuerung oder ohne laufende
 * eingecheckte Buchung). Die Tür schaltet nur das System.
 */

export type Device = 'DOOR' | 'LIGHT' | 'VENTILATION';

/** Geräte, die die eingecheckte buchende Person selbst schalten darf. */
export type SwitchableDevice = Exclude<Device, 'DOOR'>;

/** Wer einen Zustand oder Befehl ausgelöst hat: die Buchungslage oder eine Person von Hand. */
export type DeviceActor = 'SYSTEM' | 'USER';

/** Reihenfolge wie im Backend (`Device`): Tür, Licht, Lüftung. */
export const DEVICES: readonly Device[] = ['DOOR', 'LIGHT', 'VENTILATION'];

/** `DeviceStateResponse`: Soll- und Ist-Zustand eines Geräts; Tür `on = true` heißt entriegelt. */
export interface DeviceState {
  device: Device;
  /** Soll-Zustand. */
  on: boolean;
  /** SYSTEM (Buchungslage) oder USER (manuelle Übersteuerung von Licht oder Lüftung). */
  changedBy: DeviceActor;
  /** Befehl noch nicht bestätigt gesendet; das Backend wiederholt ihn. */
  pending: boolean;
  /**
   * Zustand laut Gerät, gelesen nach jedem Befehl und vom Abgleich-Job; `null`, solange nichts
   * gemeldet ist. Die Simulation meldet den zuletzt gesendeten Wert, abweichen kann nur ein echtes
   * Gerät (KNX-Licht, etwa nach dem Taster am Aktor).
   */
  reported: boolean | null;
  /** Lüftung: Ende des Nachlaufs (UTC), sonst `null`. */
  offAt: string | null;
}

/** `RoomDevicesResponse` (`GET /rooms/{id}/devices`, auch Antwort auf das Übersteuern). */
export interface RoomDevices {
  roomId: number;
  /** Nur DIGITAL-Räume haben eine Gerätesteuerung; sonst ist `devices` leer. */
  controlled: boolean;
  /** Die angemeldete Person darf die Lüftung gerade übersteuern (eigene eingecheckte Buchung läuft). */
  ventilationOverridable: boolean;
  /** Die angemeldete Person darf das Licht gerade schalten (gleiche Regel wie die Lüftung, INT-101). */
  lightOverridable: boolean;
  devices: DeviceState[];
}

/** Zustand von Tür, Licht und Lüftung eines sichtbaren Raums (Students: nur mit Student-Flag, sonst 404). */
export function fetchRoomDevices(roomId: number): Promise<RoomDevices> {
  return apiFetch<RoomDevices>(`/rooms/${roomId}/devices`);
}

const switchPath: Record<SwitchableDevice, string> = {
  LIGHT: 'light',
  VENTILATION: 'ventilation',
};

/**
 * Licht oder Lüftung von Hand ein- oder ausschalten (`POST /rooms/{id}/devices/light` bzw.
 * `…/ventilation`). Gilt bis zum Ende der Nutzung; die Antwort ist der neue Soll-Zustand, meist
 * noch `pending`.
 */
export function switchDevice(
  roomId: number,
  device: SwitchableDevice,
  on: boolean,
): Promise<RoomDevices> {
  return apiFetch<RoomDevices>(`/rooms/${roomId}/devices/${switchPath[device]}`, {
    method: 'POST',
    body: JSON.stringify({ on }),
  });
}

/** Ob die angemeldete Person dieses Gerät gerade schalten darf. */
export function isOverridable(data: RoomDevices, device: SwitchableDevice): boolean {
  return device === 'LIGHT' ? data.lightOverridable : data.ventilationOverridable;
}

/** Abfrage-Schlüssel des Gerätezustands, eigener Bereich neben `['rooms']` und `['room']`. */
export const deviceKeys = {
  all: ['devices'] as const,
  room: (roomId: number) => ['devices', roomId] as const,
  /**
   * Schlüssel einer Übersteuerung; `useIsMutating` mit `room(roomId)` findet alle des Raums (Teil-
   * Schlüssel): Polling ruht, solange eine läuft.
   */
  switch: (roomId: number, device: SwitchableDevice) => ['devices', roomId, device] as const,
};

/** Eintrag im Geräte-Ereignislog (`DeviceEventResponse`). */
export interface DeviceEvent {
  id: number;
  roomId: number;
  roomName: string;
  device: Device;
  /**
   * UNLOCK/LOCK (Tür), ON/OFF (Licht, Lüftung), REPORTED_ON/REPORTED_OFF (Rückmeldung), am
   * Türsystem PIN_PROVISIONED/PIN_REVOKED und PIN_ACCEPTED/PIN_REJECTED. Als Text, weil weitere
   * dazukommen können.
   */
  action: string;
  actor: DeviceActor;
  at: string;
}

/** `DeviceEventPageResponse`: eine Seite, neueste zuerst. */
export interface DeviceEventPage {
  content: DeviceEvent[];
  /** Seitennummer ab 0. */
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

/** Größte Seite des Logs (`DeviceService.MAX_PAGE_SIZE`). */
export const DEVICE_EVENTS_MAX_SIZE = 100;

/**
 * Ereignislog für Admins (`GET /admin/devices/events`), neueste zuerst; ohne `room` alle Räume.
 * `size` 1 bis 100, Standard 20.
 */
export function fetchDeviceEvents({
  room,
  page = 0,
  size = 20,
}: { room?: number; page?: number; size?: number } = {}): Promise<DeviceEventPage> {
  const search = new URLSearchParams();
  if (room !== undefined) search.set('room', String(room));
  search.set('page', String(page));
  search.set('size', String(size));
  return apiFetch<DeviceEventPage>(`/admin/devices/events?${search.toString()}`);
}

/** Abfrage-Schlüssel des Logs unter `['admin', …]` wie die übrigen Admin-Abfragen. */
export const deviceEventKeys = {
  all: ['admin', 'devices', 'events'] as const,
  /** Die letzten Einträge eines Raums im Türsystem-Simulator. */
  room: (roomId: number) => ['admin', 'devices', 'events', roomId] as const,
  /** Das Ereignislog der Verwaltung, seitenweise; `null` = alle Räume. */
  log: (roomId: number | null) => ['admin', 'devices', 'events', 'log', roomId] as const,
};
