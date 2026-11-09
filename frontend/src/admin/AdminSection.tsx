import type { ReactNode } from 'react';
import { PageTitle } from '@/components/PageTitle';
import { SubNav, type SubNavItem } from '@/components/SubNav';

/**
 * Unterseiten der Verwaltung. Die Titel stehen zusätzlich in `navigation.ts` (`pages`), damit
 * Header am Handy und Dokumenttitel dasselbe sagen wie die Überschrift.
 */
const adminPages: SubNavItem[] = [
  { to: '/verwaltung', label: 'Gebäude & Räume', end: true },
  { to: '/verwaltung/tags', label: 'Tags' },
  { to: '/verwaltung/buchungen', label: 'Alle Buchungen' },
  { to: '/verwaltung/tuersystem', label: 'Türsystem-Simulator' },
  { to: '/verwaltung/ereignislog', label: 'Ereignislog' },
  { to: '/verwaltung/nutzer', label: 'Nutzer' },
];

/**
 * Rahmen jeder Unterseite der Verwaltung: Titelblock, darunter die Unternavigation, dann der
 * Inhalt. Jede Unterseite bringt ihn selbst mit, damit die Seite mit ihrem `PageTitle` beginnt
 * und eine unbekannte Adresse unter /verwaltung nur die Seite „nicht gefunden“ zeigt.
 */
export function AdminSection({
  id,
  title,
  context,
  aside,
  children,
}: {
  /** Für `aria-labelledby` am Abschnitt und die Überschrift. */
  id: string;
  title: string;
  context: ReactNode;
  /** Hauptaktion der Unterseite rechts im Titelblock (z. B. „Gebäude anlegen“). */
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={id}>
      <PageTitle id={id} title={title} context={context} aside={aside} />
      <SubNav label="Bereiche der Verwaltung" items={adminPages} />
      <div className="pt-6 md:pt-8">{children}</div>
    </section>
  );
}
