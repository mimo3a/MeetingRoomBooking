import { useCallback, useSyncExternalStore } from 'react';
import { BOOKING_RULES } from '@/booking/rules';

/*
 * Standort für die Netzwerk-Regel (INT-27, INT-29): Die Buchungs-API fragt, in welchem Gebäudenetz
 * das Gerät ist (Header `X-Simulated-Location`, `building:<id>` oder `remote`). Im Netz des Gebäudes,
 * in dem der Raum liegt, reicht die Gehzeit als Vorlauf, sonst gilt der längere Vorlauf
 * (`min-lead-minutes-remote`).
 *
 * Entscheidung (Julian, 21.10.2026, CLAUDE.md): Den Standort erkennt das MCI-Intranet; wer nicht
 * im MCI-Netz ist, bucht mit dem längeren Vorlauf. Die App nimmt deshalb nie an, dass jemand vor
 * Ort ist: Ohne Wahl gilt „nicht im MCI-Netz“. Im Prototyp ist das Netz simuliert; „im MCI-Netz von
 * MCI I“ ist eine ausdrückliche Wahl im Standort-Dialog (`LocationSheet`), der nach dem Anmelden
 * fragt (INT-29); geändert wird sie ab 768 px über den Header, auf jeder Breite auf der Seite
 * „Konto“ und im Buchungsdialog (INT-14). Die Wahl gilt für diesen Tab (sessionStorage, wie das
 * Token); schließt jemand den Dialog ohne Wahl, steht hier „nicht im
 * MCI-Netz“, damit der Tab nicht erneut fragt. Jede Anfrage an die API trägt die Wahl als Header
 * (`api/client.ts`). Im Betrieb leitet das Backend das Netz aus der Anfrage ab (IP-Bereiche des
 * MCI-Intranets), statt dem Wert des Clients zu trauen.
 */

const KEY = 'mrb.network';
/** Wert für „nicht im MCI-Netz“. */
const OUTSIDE = 'none';

/** Gebäude-ID oder `'none'` (nicht im MCI-Netz); `null` = noch nichts gewählt. */
export type NetworkChoice = number | 'none';

const listeners = new Set<() => void>();
// Rückfall, wenn sessionStorage wirft (privater Modus, gesperrte Website-Daten, Speicher voll)
let memory: string | null = null;
// Das letzte Schreiben in den sessionStorage ist gescheitert: Dort steht dann nicht die Wahl (nur
// ein alter Wert oder nichts), sie gilt nur aus dem Speicher. Sonst ginge sie verloren, wenn nur
// `setItem` wirft und `getItem` funktioniert (Speicher voll, älteres Safari im privaten Modus).
let memoryOnly = false;

function read(): string | null {
  if (memoryOnly) return memory;
  try {
    return window.sessionStorage.getItem(KEY);
  } catch {
    return memory;
  }
}

function parse(raw: string | null): NetworkChoice | null {
  if (raw === OUTSIDE) return 'none';
  // Wie das Muster im Backend (SimulatedLocation): sonst ginge aus einem verstellten Wert wie „0“
  // `building:0` hinaus, und die Buchung scheiterte mit 400 am Header statt mit „remote“ zu rechnen
  if (raw && /^[1-9]\d{0,17}$/.test(raw)) return Number(raw);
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
    memoryOnly = false;
  } catch {
    // Nur im Speicher. Ein älterer Wert im sessionStorage darf nach dem Neuladen nicht wieder
    // gelten (er wäre nicht mehr die Wahl): entfernen, dann fragt der Standort-Dialog neu
    memoryOnly = true;
    try {
      window.sessionStorage.removeItem(KEY);
    } catch {
      // nichts zu tun
    }
  }
  for (const listener of listeners) listener();
}

/** Vergisst die Wahl (Abmelden, abgelaufene Sitzung, Tests). */
export function clearNetworkChoice(): void {
  memory = null;
  try {
    window.sessionStorage.removeItem(KEY);
    memoryOnly = false;
  } catch {
    // nichts zu tun; `memory` ist leer, ein gesperrter sessionStorage liest sich ebenso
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
 * Sonst stünde im Standort-Dialog „Nicht im MCI-Netz“, Raumseite und Raumliste rechneten aber mit
 * „anderes Gebäude“. Solange die Gebäude laden (`undefined`), gilt die gespeicherte Wahl.
 */
export function effectiveNetworkChoice(
  choice: NetworkChoice | null,
  buildings: readonly { id: number }[] | undefined,
): NetworkChoice | null {
  if (typeof choice !== 'number' || buildings === undefined) return choice;
  return buildings.some((building) => building.id === choice) ? choice : null;
}

/**
 * Das Gebäude, in dessen Netz das Gerät laut Wahl ist; `null` für „nicht im MCI-Netz“, auch ohne
 * Wahl (siehe oben: die App nimmt nie an, dass jemand vor Ort ist). Damit rechnen die Regeln
 * (`booking/rules.ts` `leadTime`).
 */
export function networkBuildingIdFor(choice: NetworkChoice | null): number | null {
  return choice === null || choice === 'none' ? null : choice;
}

/**
 * Das Gebäude für die Regeln aus einer gespeicherten Wahl und den aktiven Gebäuden: ein Gebäude, das
 * es nicht mehr gibt, zählt wie keine Wahl (`effectiveNetworkChoice`), dann `networkBuildingIdFor`.
 * Eine Stelle für Raumseite, Raumliste, Belegung und Buchungsdialog, damit keine den ersten Schritt
 * vergisst.
 */
export function effectiveNetworkBuildingId(
  choice: NetworkChoice | null,
  buildings: readonly { id: number }[] | undefined,
): number | null {
  return networkBuildingIdFor(effectiveNetworkChoice(choice, buildings));
}

// ----- Header für die API -----

/** Name des Headers, mit dem jede Anfrage den simulierten Standort mitschickt (INT-29). */
export const SIMULATED_LOCATION_HEADER = 'X-Simulated-Location';

/**
 * Aktive Gebäude laut letzter Antwort von `GET /buildings` (`fetchBuildings` meldet sie hier);
 * `undefined`, solange keine da ist. Damit zählt ein gespeichertes Gebäude, das es nicht mehr gibt,
 * auch im Header wie keine Wahl (`effectiveNetworkChoice`), nicht nur in den Seiten.
 */
let activeBuildings: ReadonlySet<number> | undefined;

/**
 * Nach jedem `GET /buildings`: welche Gebäude es gibt (`fetchBuildings`). Bewusst ein Wert hier und
 * nicht der Cache von React Query: `api/client.ts` kennt den `QueryClient` der App nicht (Tests
 * haben je einen eigenen), und beide füllt dieselbe Antwort. Nach `queryClient.clear()` (Abmelden)
 * bleibt hier die letzte Liste, bis zur nächsten Antwort die richtige Annahme.
 */
export function rememberActiveBuildings(buildings: readonly { id: number }[]): void {
  activeBuildings = new Set(buildings.map((building) => building.id));
}

/** Nur für Tests: wie beim Start, noch keine Antwort von `GET /buildings`. */
export function forgetActiveBuildings(): void {
  activeBuildings = undefined;
}

/** Die Wahl, mit der eine Anfrage jetzt rechnet: gespeichert, ohne Gebäude, die es nicht mehr gibt. */
export function currentNetworkChoice(): NetworkChoice | null {
  const choice = readNetworkChoice();
  if (typeof choice !== 'number' || !activeBuildings) return choice;
  return activeBuildings.has(choice) ? choice : null;
}

/** Wert des Headers: `building:<id>` im Netz eines Gebäudes, sonst `remote` (auch ohne Wahl). */
export function simulatedLocationValue(choice: NetworkChoice | null): string {
  return typeof choice === 'number' ? `building:${choice}` : 'remote';
}

// ----- Texte -----

/**
 * Standort in Worten: „Nicht im MCI-Netz“ bzw. „Im MCI-Netz von MCI I“; `short` nur das Gebäude
 * („MCI I“, für den Header). Fehlt der Name noch (Gebäude laden), „Im MCI-Netz“ bzw. „MCI-Netz“.
 */
export function locationText(
  choice: NetworkChoice | null,
  buildings: readonly { id: number; name: string }[] | undefined,
  { short = false }: { short?: boolean } = {},
): string {
  if (typeof choice !== 'number') return 'Nicht im MCI-Netz';
  const name = buildings?.find((building) => building.id === choice)?.name;
  if (short) return name ?? 'MCI-Netz';
  return name ? `Im MCI-Netz von ${name}` : 'Im MCI-Netz';
}

/** Was die Wahl „nicht im MCI-Netz“ bewirkt (Standort-Dialog); die Zahl aus dem Spiegel der Regeln. */
export function remoteConsequence(): string {
  return `Buchungen frühestens ${BOOKING_RULES.minLeadMinutesRemote} Minuten im Voraus.`;
}

/** Was die Wahl „im MCI-Netz von …“ bewirkt (Standort-Dialog). */
export function buildingConsequence(name: string): string {
  return `Gehzeit als Vorlauf für Räume in ${name}, sonst ${BOOKING_RULES.minLeadMinutesRemote} Minuten.`;
}
