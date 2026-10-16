import { ApiError } from '@/api/client';

/**
 * Was ein Ladefehler bedeutet, in einem Satz mit dem nächsten Schritt. Vorher hieß jeder Fehler
 * „Der Server antwortet nicht“, auch ein 500 oder 403, bei dem der Server sehr wohl geantwortet hat
 * (Bug INT-88). Unterschieden wird wie auf der Türanzeige: Antwort mit Fehler, Zeitlimit, keine
 * Verbindung.
 */
export function loadErrorText(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 401 || error.status === 403) {
      return 'Dafür fehlt dir gerade die Berechtigung. Melde dich ab und wieder an.';
    }
    if (error.status >= 500) {
      return 'Der Server hat einen Fehler gemeldet. Versuch es gleich noch einmal.';
    }
    return 'Der Server hat die Anfrage abgelehnt. Lade die Seite neu und versuch es noch einmal.';
  }
  if (error instanceof DOMException && error.name === 'TimeoutError') {
    return 'Der Server antwortet nicht. Prüfe deine Verbindung und versuch es noch einmal.';
  }
  return 'Keine Verbindung zum Server. Prüfe deine Verbindung und versuch es noch einmal.';
}
