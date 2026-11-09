import { BarChart3, Calendar, DoorClosed, Settings2, type LucideIcon } from 'lucide-react';
import { matchPath } from 'react-router-dom';
import type { Role } from '@/auth/types';

export interface NavItem {
  to: string;
  /** Routenmuster wie in App.tsx, wenn der Bereich Unterseiten hat; sonst gilt `to`. */
  route?: string;
  /** Voller Name in der Desktop-Navigation, zugleich der Seitentitel. */
  label: string;
  /** Kurzform für die Tab-Leiste und den Header am Handy. */
  shortLabel?: string;
  icon: LucideIcon;
  end?: boolean;
  /** Nur für diese Rollen sichtbar; leer = alle Angemeldeten. */
  roles?: Role[];
  /**
   * Unterseiten mit eigenem Titel, die zum Bereich gehören (Rechte wie der Bereich). `shortTitle`
   * steht im Header am Handy, wo es eine Kurzform gibt.
   */
  pages?: { route: string; title: string; shortTitle?: string }[];
}

/** Hauptbereiche. Verwaltung und Statistik nur für Admins (CLAUDE.md, Rollenmodell). */
export const navItems: NavItem[] = [
  {
    to: '/',
    label: 'Räume',
    icon: DoorClosed,
    end: true,
    // Den Raum selbst nennt die Seite, sobald er geladen ist: als großes Schild und im
    // Dokumenttitel. Der Header am Handy sagt nur, was für eine Seite es ist, wie im Entwurf.
    pages: [{ route: '/raeume/:roomId', title: 'Raumdetails', shortTitle: 'Raum' }],
  },
  { to: '/buchungen', label: 'Meine Buchungen', shortLabel: 'Buchungen', icon: Calendar },
  {
    to: '/verwaltung',
    route: '/verwaltung/*',
    label: 'Verwaltung',
    icon: Settings2,
    roles: ['ADMIN'],
    // Wie die Routen in pages/AdminPage.tsx; „Gebäude & Räume“ ist die Startseite /verwaltung
    pages: [
      { route: '/verwaltung/tags', title: 'Tags' },
      { route: '/verwaltung/buchungen', title: 'Alle Buchungen' },
      { route: '/verwaltung/tuersystem', title: 'Türsystem-Simulator', shortTitle: 'Simulator' },
      { route: '/verwaltung/ereignislog', title: 'Ereignislog' },
      { route: '/verwaltung/nutzer', title: 'Nutzer' },
    ],
  },
  { to: '/statistik', label: 'Statistik', icon: BarChart3, roles: ['ADMIN'] },
];

/** Ob eine Rolle einen Bereich sehen darf; Bereiche ohne `roles` stehen allen Angemeldeten offen. */
export function canSee(area: NavItem, role: Role | undefined): boolean {
  return !area.roles || (role !== undefined && area.roles.includes(role));
}

/** Einträge, die eine Rolle sehen darf. */
export function navItemsFor(role: Role | undefined): NavItem[] {
  return navItems.filter((item) => canSee(item, role));
}

/**
 * Hauptbereich hinter einem Pfad. Vergleicht wie der Router: Groß- und Kleinschreibung egal,
 * Prozentkodierung aufgelöst. Seitentitel und Ziel nach der Anmeldung fragen beide hier nach,
 * damit sie zum selben Ergebnis kommen wie die Routen in App.tsx.
 */
export function areaFor(pathname: string): NavItem | undefined {
  const path = decoded(pathname);
  return navItems.find(
    (item) =>
      matchPath(item.route ?? item.to, path) ||
      item.pages?.some((page) => matchPath(page.route, path)),
  );
}

function decoded(pathname: string): string {
  try {
    return decodeURI(pathname);
  } catch {
    // ungültige Kodierung: unverändert vergleichen
    return pathname;
  }
}

const APP_NAME = 'MCI Raumbuchung';

/** Name einer Seite: voll als Hauptüberschrift und Dokumenttitel, kurz für den Header am Handy. */
type PageName = Pick<NavItem, 'label' | 'shortLabel'>;

const NOT_FOUND: PageName = { label: 'Seite nicht gefunden', shortLabel: 'Nicht gefunden' };

/**
 * Titeltabelle: welche Seite hinter einem Pfad steht. Die Hauptbereiche heißen wie in der
 * Navigation; wer einen Bereich mit seiner Rolle nicht sehen darf, bekommt den Titel der Sperrseite.
 * Antwortet der Server beim Start nicht (`serverDown`), steht auf jeder geschützten Seite der
 * Hinweis aus RequireAuth.
 */
function pageFor(pathname: string, role?: Role, serverDown = false): PageName {
  if (matchPath('/login', pathname)) return { label: 'Anmelden' };
  // Die Türanzeige läuft ohne Anmeldung und nennt den Raum selbst, sobald er geladen ist
  if (matchPath('/display/*', pathname)) return { label: 'Türanzeige' };
  if (import.meta.env.DEV && matchPath('/ui', pathname)) return { label: 'UI-Grundlage' };
  if (serverDown) return { label: 'Server nicht erreichbar' };
  // Eigenes Konto (INT-14): keine Navigation, erreichbar über Name und Rolle im Header
  if (matchPath('/konto', pathname)) return { label: 'Konto' };

  const area = areaFor(pathname);
  if (!area) return NOT_FOUND;
  // Ohne Rolle (Prüfung läuft noch) bleibt es beim Namen des Bereichs.
  if (role && !canSee(area, role)) return { label: 'Kein Zugriff' };
  const path = decoded(pathname);
  const page = area.pages?.find((sub) => matchPath(sub.route, path));
  if (page) return { label: page.title, shortLabel: page.shortTitle };
  // Ein Bereich mit eigenen Routen darunter (`route` mit /*) kennt dort nur seine Startseite und
  // die eingetragenen Unterseiten; jede andere Adresse zeigt „Seite nicht gefunden“ (AdminPage)
  if (area.route && !matchPath(area.to, path)) return NOT_FOUND;
  return area;
}

/** Titel der Seite hinter einem Pfad: die Hauptüberschrift. */
export function pageTitleFor(pathname: string, role?: Role, serverDown = false): string {
  return pageFor(pathname, role, serverDown).label;
}

/**
 * Titel im Header am Handy. Dort stehen daneben noch Zeichen, Uhrzeit (ab 360 px), Glocke und
 * Konto, deshalb die Kurzform, wo es eine gibt: „Buchungen“ wie in der Tab-Leiste statt „Meine
 * Buchungen“.
 */
export function headerTitleFor(pathname: string, role?: Role): string {
  const page = pageFor(pathname, role);
  return page.shortLabel ?? page.label;
}

/** Text für `document.title`: Seitentitel, Halbgeviertstrich, Name der App. */
export function documentTitleFor(pathname: string, role?: Role, serverDown = false): string {
  return withAppName(pageTitleFor(pathname, role, serverDown));
}

/**
 * Dokumenttitel aus einem eigenen Seitentitel, etwa dem Namen eines Raums, den die Titeltabelle
 * nicht kennen kann. Gleiche Form wie `documentTitleFor`.
 */
export function withAppName(title: string): string {
  return `${title} – ${APP_NAME}`;
}
