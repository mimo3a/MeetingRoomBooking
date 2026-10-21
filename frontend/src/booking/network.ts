import { useCallback, useSyncExternalStore } from 'react';

/*
 * Netzwerk-Regel, kleinste Form (INT-27): Die Buchungs-API fragt, in welchem Gebäudenetz das
 * Gerät ist (`networkBuildingId`, leer = nicht im MCI-Netz; INT-24). Das Pop-up beim App-Start
 * mit der Standortwahl ist INT-29. Bis dahin fragt der Buchungsdialog „Wo bist du gerade?“ und
 * merkt sich die Wahl für diesen Tab (sessionStorage, wie das Token), damit nicht jeder Dialog neu
 * fragt. INT-29 entscheidet, wo die Wahl künftig lebt; es ersetzt dann nur diese Datei.
 *
 * Ohne Wahl gilt das Gebäude des Raums: Die App wird vor allem am Campus benutzt („Wo kann ich jetzt
 * hin?“), und mit „nicht im MCI-Netz“ ginge keine Spontanbuchung. Der Dialog zeigt die Annahme
 * sichtbar an und lässt sie ändern.
 */

const KEY = 'mrb.network';
/** Wert für „nicht im MCI-Netz“. */
const OUTSIDE = 'none';

/** Gebäude-ID oder `'none'` (nicht im MCI-Netz); `null` = noch nichts gewählt. */
export type NetworkChoice = number | 'none';

const listeners = new Set<() => void>();
// Rückfall, wenn sessionStorage wirft (privater Modus, gesperrte Website-Daten)
let memory: string | null = null;

function read(): string | null {
  try {
    return window.sessionStorage.getItem(KEY);
  } catch {
    return memory;
  }
}

function parse(raw: string | null): NetworkChoice | null {
  if (raw === OUTSIDE) return 'none';
  if (raw && /^\d+$/.test(raw)) return Number(raw);
  return null;
}

export function readNetworkChoice(): NetworkChoice | null {
  return parse(read());
}

export function saveNetworkChoice(choice: NetworkChoice): void {
  const raw = choice === 'none' ? OUTSIDE : String(choice);
  memory = raw;
  try {
    window.sessionStorage.setItem(KEY, raw);
  } catch {
    // nur im Speicher; nach dem Neuladen gilt wieder die Annahme
  }
  for (const listener of listeners) listener();
}

/** Vergisst die Wahl (Abmelden, Tests). */
export function clearNetworkChoice(): void {
  memory = null;
  try {
    window.sessionStorage.removeItem(KEY);
  } catch {
    // nichts zu tun
  }
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Gewählter Standort dieses Tabs und eine Funktion zum Ändern; alle Stellen sehen dieselbe Wahl. */
export function useNetworkChoice(): [NetworkChoice | null, (choice: NetworkChoice) => void] {
  // Der Rohwert ist ein String und damit über Aufrufe hinweg gleich (useSyncExternalStore)
  const raw = useSyncExternalStore(subscribe, read, () => null);
  const set = useCallback((choice: NetworkChoice) => saveNetworkChoice(choice), []);
  return [parse(raw), set];
}

/**
 * `networkBuildingId` für die API: die Wahl, ohne Wahl das Gebäude des Raums (siehe oben),
 * `null` für „nicht im MCI-Netz“.
 */
export function networkBuildingIdFor(
  choice: NetworkChoice | null,
  room: { buildingId: number },
): number | null {
  if (choice === null) return room.buildingId;
  return choice === 'none' ? null : choice;
}
