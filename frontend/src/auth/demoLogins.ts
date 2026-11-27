import { isoDate } from '@/lib/zone';

/**
 * Schnell-Login mit den Demo-Konten (INT-102), nur für Testinstanz, Usability-Test und Präsentation.
 * Die Konten und `demo1234` stehen ohnehin öffentlich in der README; die Buttons sparen nur das Tippen.
 *
 * Eingeschaltet nur mit `VITE_DEMO_LOGINS=true` beim Build (Docker Compose: Standard an, wie die
 * Demo-Daten). Ist zusätzlich `VITE_DEMO_PASSPHRASE_SHA256` gesetzt, fragt der erste Klick an einem
 * Tag ein Zugangspasswort ab; danach meldet jeder Button an diesem Tag auf diesem Gerät direkt an.
 * Geprüft wird im Browser gegen den SHA-256-Wert: Das hält Fremde und Zufallsbesucher von den
 * Buttons fern, ist aber keine Sicherheitsgrenze (wer `demo1234` kennt, meldet sich auch so an).
 */

/** Rollengruppe für das Monogramm: gleiche Rechte, gleiche Farbe. */
export type DemoGroup = 'staff' | 'student' | 'admin';

export interface DemoAccount {
  email: string;
  /** Name in der Liste */
  name: string;
  /** Rolle und was man mit dem Konto ausprobieren kann, unter dem Namen */
  hint: string;
  group: DemoGroup;
}

export const DEMO_ACCOUNTS: readonly DemoAccount[] = [
  {
    email: 'lena@demo.mci.local',
    name: 'Lena',
    hint: 'Lehrende, bucht alle Räume und Serien',
    group: 'staff',
  },
  {
    email: 'max@demo.mci.local',
    name: 'Max',
    hint: 'Mitarbeiter, bucht alle Räume und Serien',
    group: 'staff',
  },
  {
    email: 'sara@demo.mci.local',
    name: 'Sara',
    hint: 'Studentin, nur freigegebene Räume',
    group: 'student',
  },
  {
    email: 'tom@demo.mci.local',
    name: 'Tom',
    hint: 'Student, nur freigegebene Räume',
    group: 'student',
  },
  {
    email: 'admin@demo.mci.local',
    name: 'Admin',
    hint: 'Verwaltung, Statistik und Türsystem',
    group: 'admin',
  },
];

export const DEMO_PASSWORD = 'demo1234';

/** Schlüssel im localStorage: Wiener Kalendertag (`JJJJ-MM-TT`), an dem das Passwort stimmte. */
export const UNLOCK_KEY = 'mrb.demo-unlocked-day';

interface DemoEnv {
  VITE_DEMO_LOGINS?: string;
  VITE_DEMO_PASSPHRASE_SHA256?: string;
}

export function demoLoginsEnabled(env: DemoEnv = import.meta.env): boolean {
  return env.VITE_DEMO_LOGINS === 'true';
}

/** SHA-256 des Zugangspassworts in Hex (klein), leer = keine Abfrage. */
export function demoPassphraseHash(env: DemoEnv = import.meta.env): string {
  return (env.VITE_DEMO_PASSPHRASE_SHA256 ?? '').trim().toLowerCase();
}

export function isUnlockedToday(now: Date = new Date()): boolean {
  try {
    return window.localStorage.getItem(UNLOCK_KEY) === isoDate(now);
  } catch {
    // Privater Modus ohne Speicher: dann eben bei jedem Klick fragen
    return false;
  }
}

export function rememberUnlock(now: Date = new Date()): void {
  try {
    window.localStorage.setItem(UNLOCK_KEY, isoDate(now));
  } catch {
    // Ohne Speicher fragt der nächste Klick wieder; kein Fehler für die Person
  }
}

export async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

/** Stimmt das eingegebene Passwort? Leerzeichen am Rand zählen nicht (Kopieren aus dem Chat). */
export async function passphraseMatches(input: string, hash: string): Promise<boolean> {
  return (await sha256Hex(input.trim())) === hash;
}
