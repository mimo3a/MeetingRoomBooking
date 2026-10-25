/**
 * Muster für den Namen einer zusammengesetzten Zeile in der Verwaltung: Er beginnt mit dem
 * sichtbaren Namen, dann folgen nach Kommas die Angaben („MCI I, Universitätsstraße 15, …“,
 * „I-0.12 Besprechung, 6 Plätze, Digital, bearbeiten“). „MCI I,“ passt so nicht auf „MCI II, …“.
 */
export function rowNamed(name: string): RegExp {
  return new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')},`);
}
