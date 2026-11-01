/*
 * Maße der Diagramme (INT-40) ohne Recharts: Die Abschnitte brauchen sie für den Platzhalter,
 * solange `StatsCharts.tsx` nachlädt; ein Import von dort zöge Recharts sofort mit.
 */

/** Höhe einer Zeile (eines Raums) im Balkendiagramm. */
export const ROW_HEIGHT = 36;
/** Höhe der Achse mit den Prozentwerten über den Balken. */
export const AXIS_HEIGHT = 32;
/** Höhe der Zeitreihe. */
export const LINE_HEIGHT = 240;

/** Höhe des Balkendiagramms für so viele Räume. */
export function barsHeight(rooms: number): number {
  return rooms * ROW_HEIGHT + AXIS_HEIGHT;
}
