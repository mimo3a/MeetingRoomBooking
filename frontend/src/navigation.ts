import { BarChart3, CalendarCheck, DoorOpen, Settings2, type LucideIcon } from 'lucide-react';
import type { Role } from '@/auth/types';

export interface NavItem {
  to: string;
  /** Voller Name in der Desktop-Navigation. */
  label: string;
  /** Kurzform für die Tab-Leiste am Handy. */
  shortLabel?: string;
  icon: LucideIcon;
  end?: boolean;
  /** Nur für diese Rollen sichtbar; leer = alle Angemeldeten. */
  roles?: Role[];
}

/** Hauptbereiche. Verwaltung und Statistik nur für Admins (CLAUDE.md, Rollenmodell). */
export const navItems: NavItem[] = [
  { to: '/', label: 'Räume', icon: DoorOpen, end: true },
  { to: '/buchungen', label: 'Meine Buchungen', shortLabel: 'Buchungen', icon: CalendarCheck },
  { to: '/verwaltung', label: 'Verwaltung', icon: Settings2, roles: ['ADMIN'] },
  { to: '/statistik', label: 'Statistik', icon: BarChart3, roles: ['ADMIN'] },
];

/** Einträge, die eine Rolle sehen darf. */
export function navItemsFor(role: Role | undefined): NavItem[] {
  return navItems.filter(
    (item) => !item.roles || (role !== undefined && item.roles.includes(role)),
  );
}
