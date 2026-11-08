import { NavLink } from 'react-router-dom';
import { cn } from '@/lib/cn';

export interface SubNavItem {
  to: string;
  label: string;
  /** Nur bei genau diesem Pfad aktiv, nicht auf Unterpfaden (wie bei `NavLink`). */
  end?: boolean;
}

/**
 * Unterseiten eines Bereichs (Verwaltung: Gebäude & Räume, Tags) als Reihe von Links unter dem
 * Titelblock, auf jeder Breite gleich. Gebaut wie die Navigation im Header: die aktive Seite trägt
 * `aria-current="page"` (setzt `NavLink`), kräftigere Schrift und einen 3 px hohen Balken in
 * `accent` auf der Haarlinie, nicht nur einen Farbton. Der Balken ist der Rahmen eines ::before,
 * damit er im Kontrastmodus (forced-colors) sichtbar bleibt. Reicht der Platz nicht (stark
 * vergrößerte Schrift), brechen die Einträge in eine zweite Zeile um, statt seitlich zu scrollen;
 * ist ein Eintrag allein zu breit für die Zeile („Gebäude & Räume“ bei 320 px und 200 % Schrift,
 * vorher 4 px seitliches Scrollen), bricht er zwischen seinen Wörtern um.
 */
export function SubNav({ label, items }: { label: string; items: SubNavItem[] }) {
  return (
    <nav aria-label={label} className="border-b border-line">
      {/* Nach links verschoben, damit der erste Eintrag bündig mit dem Titel darüber steht */}
      <ul className="-ml-3 flex flex-wrap">
        {items.map((item) => (
          <li key={item.to} className="flex">
            <NavLink
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  'pressable relative flex min-h-11 items-center px-3 text-label active:bg-surface-2',
                  isActive
                    ? 'font-semibold text-ink before:absolute before:inset-x-3 before:-bottom-px before:border-b-[3px] before:border-accent'
                    : 'font-medium text-ink-2 hover:text-ink',
                )
              }
            >
              {item.label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
