import { BarChart3, CalendarCheck, DoorOpen, Settings2, type LucideIcon } from 'lucide-react';
import { matchPath } from 'react-router-dom';
import type { Role } from '@/auth/types';

export interface NavItem {
  to: string;
  /** Routenmuster wie in App.tsx, wenn der Bereich Unterseiten hat; sonst gilt `to`. */
  route?: string;
  /** Voller Name in der Desktop-Navigation, zugleich der Seitentitel. */
  label: string;
  /** Kurzform für die Tab-Leiste am Handy. */
  shortLabel?: string;
  icon: LucideIcon;
  end?: boolean;
  /** Nur für diese Rollen sichtbar; leer = alle Angemeldeten. */
  roles?: Role[];
  /** Unterseiten mit eigenem Titel, die zum Bereich gehören (Rechte wie der Bereich). */
  pages?: { route: string; title: string }[];
}

/** Hauptbereiche. Verwaltung und Statistik nur für Admins (CLAUDE.md, Rollenmodell). */
export const navItems: NavItem[] = [
  {
    to: '/',
    label: 'Räume',
    icon: DoorOpen,
    end: true,
    pages: [{ route: '/raeume/:roomId', title: 'Raumdetails' }],
  },
  { to: '/buchungen', label: 'Meine Buchungen', shortLabel: 'Buchungen', icon: CalendarCheck },
  {
    to: '/verwaltung',
    route: '/verwaltung/*',
    label: 'Verwaltung',
    icon: Settings2,
    roles: ['ADMIN'],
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

/**
 * Titel der Seite hinter einem Pfad. Die Hauptbereiche heißen wie in der Navigation; wer einen
 * Bereich mit seiner Rolle nicht sehen darf, bekommt den Titel der Sperrseite. Antwortet der Server
 * beim Start nicht (`serverDown`), steht auf jeder geschützten Seite der Hinweis aus RequireAuth.
 */
export function pageTitleFor(pathname: string, role?: Role, serverDown = false): string {
  if (matchPath('/login', pathname)) return 'Anmelden';
  if (import.meta.env.DEV && matchPath('/ui', pathname)) return 'UI-Grundlage';
  if (serverDown) return 'Server nicht erreichbar';

  const area = areaFor(pathname);
  if (!area) return 'Seite nicht gefunden';
  // Ohne Rolle (Prüfung läuft noch) bleibt es beim Namen des Bereichs.
  if (role && !canSee(area, role)) return 'Kein Zugriff';
  const path = decoded(pathname);
  return area.pages?.find((page) => matchPath(page.route, path))?.title ?? area.label;
}

/** Text für `document.title`: Seitentitel, Halbgeviertstrich, Name der App. */
export function documentTitleFor(pathname: string, role?: Role, serverDown = false): string {
  return `${pageTitleFor(pathname, role, serverDown)} – ${APP_NAME}`;
}
