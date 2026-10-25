import { useCallback, useSyncExternalStore } from 'react';

/*
 * Netzwerk-Regel, kleinste Form (INT-27): Die Buchungs-API fragt, in welchem Gebäudenetz das
 * Gerät ist (`networkBuildingId`, leer = nicht im MCI-Netz; INT-24). Im Netz des Gebäudes, in dem
 * der Raum liegt, reicht die Gehzeit als Vorlauf, sonst gilt der längere Vorlauf
 * (`min-lead-minutes-remote`).
 *
 * Entscheidung (Julian, 21.10.2026, CLAUDE.md): Den Standort erkennt das MCI-Intranet; wer nicht
 * im MCI-Netz ist, bucht mit dem längeren Vorlauf. Die App nimmt deshalb nie an, dass jemand vor
 * Ort ist: Ohne Wahl gilt „nicht im MCI-Netz“, und die API bekommt kein Gebäude. Im Prototyp ist
 * das Netz simuliert; „im Netz von MCI I“ ist eine ausdrückliche Wahl im Buchungsdialog („MCI-Netz
 * (Simulation)“), bis das Pop-up beim App-Start kommt (INT-29, es ersetzt nur diese Datei). Die Wahl
 * gilt für diesen Tab (sessionStorage, wie das Token), damit nicht jeder Dialog neu fragt. Im
 * Betrieb leitet das Backend das Netz aus der Anfrage ab (IP-Bereiche des MCI-Intranets), statt
 * dem Wert des Clients zu trauen.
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
    // nur im Speicher; nach dem Neuladen gilt wieder „nicht im MCI-Netz“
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
 * Die Wahl, mit der gerechnet wird: Ein gespeichertes Gebäude, das es nicht mehr gibt
 * (deaktiviert, fehlt in `GET /buildings`), zählt wie keine Wahl, also „nicht im MCI-Netz“.
 * Sonst stünde in der Auswahl des Dialogs „Nicht im MCI-Netz“, Raumseite und Raumliste rechneten
 * aber mit „anderes Gebäude“. Solange die Gebäude laden (`undefined`), gilt die gespeicherte Wahl.
 */
export function effectiveNetworkChoice(
  choice: NetworkChoice | null,
  buildings: readonly { id: number }[] | undefined,
): NetworkChoice | null {
  if (typeof choice !== 'number' || buildings === undefined) return choice;
  return buildings.some((building) => building.id === choice) ? choice : null;
}

/**
 * `networkBuildingId` für die API: das gewählte Gebäude; `null` für „nicht im MCI-Netz“, auch
 * ohne Wahl (siehe oben: die App nimmt nie an, dass jemand vor Ort ist).
 */
export function networkBuildingIdFor(choice: NetworkChoice | null): number | null {
  return choice === null || choice === 'none' ? null : choice;
}
