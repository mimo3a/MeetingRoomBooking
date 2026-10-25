import type { QueryClient } from '@tanstack/react-query';
import { ApiError } from '@/api/client';
import { detailMentions, fieldError, problemDetail, type AdminRoom } from '@/api/admin';
import { CONFLICT_FALLBACK } from '@/admin/facilityForms';
import type { Tag } from '@/api/rooms';

/**
 * Schlüssel der Abfragen. `tags` teilt sich die Verwaltung mit dem Raumfilter: was hier angelegt,
 * umbenannt oder gelöscht wird, sieht der Filter beim nächsten Öffnen ohne Umweg.
 */
export const tagsKey = ['tags'] as const;
export const adminRoomsKey = ['admin', 'rooms'] as const;
/** Raumsuche (`RoomsPage`): die Karten zeigen Tag-Namen. */
export const roomsKey = ['rooms'] as const;

/**
 * Nach einer Änderung neu laden: die Tags (Verwaltung und Raumfilter) und, wenn sich Räume
 * ändern (Umbenennen, Löschen), die Raumsuche und die Admin-Liste der Räume. Inaktive Abfragen
 * werden nur als veraltet markiert und laden beim nächsten Öffnen.
 */
export function refreshTagData(client: QueryClient, { rooms }: { rooms: boolean }) {
  void client.invalidateQueries({ queryKey: tagsKey });
  if (!rooms) return;
  void client.invalidateQueries({ queryKey: roomsKey });
  void client.invalidateQueries({ queryKey: adminRoomsKey });
}

/**
 * Nimmt einen gelöschten (oder schon verschwundenen) Tag sofort aus der Liste; der Abgleich mit
 * dem Server folgt über `refreshTagData`.
 */
export function dropTagFromCache(client: QueryClient, tagId: number) {
  client.setQueryData<Tag[]>(tagsKey, (old) => old?.filter((entry) => entry.id !== tagId));
}

/** IDs der Schaltflächen einer Zeile; die Seite gibt ihnen nach Dialog und Bearbeiten den Fokus zurück. */
export function tagActionId(tagId: number, action: 'rename' | 'delete'): string {
  return `tag-${tagId}-${action}`;
}

/** Stand der Raumzählung aus der Admin-Liste der Räume. */
export type UsageStatus = 'pending' | 'error' | 'success';

/** Wie `TagRequest` im Backend (`@Size(max = 50)`). */
export const TAG_NAME_MAX = 50;

/** Tags wie im Deutschen sortiert; das Backend sortiert nach der Sortierung der Datenbank. */
export function sortTags(tags: readonly Tag[]): Tag[] {
  return [...tags].sort((a, b) => a.name.localeCompare(b.name, 'de', { sensitivity: 'base' }));
}

/**
 * Prüft einen Namen, bevor er zum Server geht, mit denselben Grenzen wie das Backend (nicht leer,
 * höchstens 50 Zeichen). Eindeutigkeit prüft nur der Server (409).
 */
export function validateTagName(raw: string): string | undefined {
  const name = raw.trim();
  if (!name) return 'Gib einen Namen ein.';
  if (name.length > TAG_NAME_MAX) {
    return `Höchstens ${TAG_NAME_MAX} Zeichen, du hast ${name.length}.`;
  }
  return undefined;
}

/** In wie vielen Räumen ein Tag steckt, und wie viele davon deaktiviert sind. */
export interface TagUsage {
  total: number;
  inactive: number;
  /** Raumnamen, aktive zuerst. */
  rooms: { id: number; name: string; active: boolean }[];
}

const NO_USAGE: TagUsage = { total: 0, inactive: 0, rooms: [] };

/**
 * Zählt je Tag die Räume aus der Admin-Liste. Die Liste enthält auch deaktivierte Räume, und
 * genau aus allen diesen Räumen entfernt die Datenbank den Tag beim Löschen (`room_tag` mit
 * ON DELETE CASCADE): die Zahl stimmt also mit dem überein, was das Löschen trifft.
 */
export function countTagUsage(rooms: readonly AdminRoom[]): Map<number, TagUsage> {
  const usage = new Map<number, TagUsage>();
  for (const room of rooms) {
    for (const tag of room.tags) {
      const entry = usage.get(tag.id) ?? { total: 0, inactive: 0, rooms: [] };
      entry.total += 1;
      if (!room.active) entry.inactive += 1;
      entry.rooms.push({ id: room.id, name: room.name, active: room.active });
      usage.set(tag.id, entry);
    }
  }
  for (const entry of usage.values()) {
    entry.rooms.sort(
      (a, b) => Number(b.active) - Number(a.active) || a.name.localeCompare(b.name, 'de'),
    );
  }
  return usage;
}

export function usageOf(usage: Map<number, TagUsage> | undefined, tagId: number): TagUsage {
  return usage?.get(tagId) ?? NO_USAGE;
}

/** Kurz für die Zeile: „In 3 Räumen“, „In 1 Raum“, „In keinem Raum“. */
export function usageLabel(usage: TagUsage): string {
  if (usage.total === 0) return 'In keinem Raum';
  return usage.total === 1 ? 'In 1 Raum' : `In ${usage.total} Räumen`;
}

/**
 * Satz für den Löschdialog: wie viele Räume den Tag verlieren. Ohne verlässliche Zahl (lädt
 * noch, Fehler) sagt er das, statt eine Zahl zu raten.
 */
export function deleteImpact(usage: TagUsage, state: UsageStatus): string {
  const final = 'Das lässt sich nicht rückgängig machen.';
  if (state === 'pending') {
    return `Die betroffenen Räume werden noch gezählt. Jeder Raum mit diesem Tag verliert ihn. ${final}`;
  }
  if (state === 'error') {
    return `Wie viele Räume diesen Tag haben, konnte nicht geladen werden. Jeder Raum mit diesem Tag verliert ihn. ${final}`;
  }
  if (usage.total === 0) return `Kein Raum hat diesen Tag. ${final}`;
  if (usage.total === 1) {
    return usage.inactive === 1
      ? `1 deaktivierter Raum hat diesen Tag und verliert ihn. ${final}`
      : `1 Raum hat diesen Tag und verliert ihn. ${final}`;
  }
  const inactive = usage.inactive > 0 ? `, davon ${usage.inactive} deaktiviert` : '';
  return `${usage.total} Räume haben diesen Tag und verlieren ihn${inactive}. ${final}`;
}

/** Was die Oberfläche zu einem Fehler sagt: am Namensfeld oder als Hinweis. */
export interface TagErrorText {
  field?: string;
  notice?: string;
}

/**
 * Übersetzt eine Fehlerantwort des Backends (`TagService`, `ApiExceptionHandler`) in Text für die
 * Oberfläche. 400 und ein 409, das den Namen nennt („Ein Tag „…“ existiert bereits.“), betreffen
 * beim Anlegen und Umbenennen den Namen und stehen am Feld; ein anderes 409 (zwei Anfragen
 * gleichzeitig: „Die Änderung widerspricht bestehenden Daten.“) ist ein Hinweis mit der Meldung des
 * Servers, ebenso alles andere. Ohne Antwort (kein Netz) ist `error` kein `ApiError`.
 */
export function tagErrorText(
  error: unknown,
  action: 'create' | 'rename' | 'delete',
  name: string,
): TagErrorText {
  if (!(error instanceof ApiError)) {
    return {
      notice: 'Keine Verbindung zum Server. Prüfe deine Verbindung und versuch es noch einmal.',
    };
  }
  if (error.status === 400 && action !== 'delete') {
    return { field: fieldError(error, 'name') ?? 'Dieser Name geht nicht. Prüfe deine Eingabe.' };
  }
  if (error.status === 409) {
    if (action === 'delete') {
      return { notice: `„${name}“ gehört zum Kernset und lässt sich nicht löschen.` };
    }
    return detailMentions(error, `„${name}“`)
      ? { field: `Einen Tag „${name}“ gibt es schon. Wähle einen anderen Namen.` }
      : { notice: problemDetail(error) ?? CONFLICT_FALLBACK };
  }
  if (error.status === 404) {
    return { notice: 'Diesen Tag gibt es nicht mehr. Die Liste ist jetzt wieder aktuell.' };
  }
  if (error.status === 401 || error.status === 403) {
    return { notice: 'Dafür brauchst du eine gültige Anmeldung als Admin.' };
  }
  const verb = { create: 'anlegen', rename: 'umbenennen', delete: 'löschen' }[action];
  return { notice: `Der Server konnte den Tag gerade nicht ${verb}. Versuch es noch einmal.` };
}
