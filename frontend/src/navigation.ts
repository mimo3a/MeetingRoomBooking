import { CalendarCheck, DoorOpen, type LucideIcon } from 'lucide-react';

export interface NavItem {
  to: string;
  /** Voller Name in der Desktop-Navigation. */
  label: string;
  /** Kurzform für die Tab-Leiste am Handy. */
  shortLabel?: string;
  icon: LucideIcon;
  end?: boolean;
}

/** Hauptbereiche. Rollenabhängige Einträge (Verwaltung, Statistik) kommen mit INT-13 dazu. */
export const navItems: NavItem[] = [
  { to: '/', label: 'Räume', icon: DoorOpen, end: true },
  { to: '/buchungen', label: 'Meine Buchungen', shortLabel: 'Buchungen', icon: CalendarCheck },
];
