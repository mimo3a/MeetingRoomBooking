/**
 * Hält das Login-Token. Im Speicher für schnelle Zugriffe, zusätzlich in sessionStorage, damit ein
 * Reload angemeldet bleibt; beim Schließen des Tabs bzw. der App ist es weg (Entscheidung INT-13).
 * Zugriffe auf sessionStorage können werfen (privater Modus, gesperrte Website-Daten).
 */
const KEY = 'mrb.token';

let memoryToken: string | null = null;

export const tokenStore = {
  get(): string | null {
    if (memoryToken) return memoryToken;
    try {
      memoryToken = window.sessionStorage.getItem(KEY);
    } catch {
      memoryToken = null;
    }
    return memoryToken;
  },
  set(token: string) {
    memoryToken = token;
    try {
      window.sessionStorage.setItem(KEY, token);
    } catch {
      // nur im Speicher; nach Reload neu anmelden
    }
  },
  clear() {
    memoryToken = null;
    try {
      window.sessionStorage.removeItem(KEY);
    } catch {
      // nichts zu tun
    }
  },
};
