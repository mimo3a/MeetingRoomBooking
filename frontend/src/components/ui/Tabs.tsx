import { useRef, type HTMLAttributes, type KeyboardEvent } from 'react';
import { tabIds } from '@/components/ui/tabIds';
import { cn } from '@/lib/cn';

export interface TabItem<T extends string> {
  id: T;
  label: string;
  /** Zahl der Einträge hinter dem Reiter; fehlt, solange sie nicht bekannt ist. */
  count?: number;
}

/**
 * Reiter innerhalb einer Seite (Muster „Tabs“ der WAI-ARIA Authoring Practices): eine `tablist`
 * mit einem Tab-Stopp, Pfeil links/rechts wechselt und wählt zugleich (automatische Aktivierung),
 * Pos1 und Ende springen an Anfang und Ende. Für Unterseiten mit eigener Adresse und eigenem Titel
 * gibt es stattdessen `SubNav`; Reiter zeigen Teile einer Liste („Meine Buchungen“: Aktuell,
 * Kommend, Vergangen). Gestaltet wie `SubNav`: der gewählte Reiter in `ink`, halbfett, mit einem
 * 3 px hohen Balken in `accent` auf der Haarlinie (Rahmen eines ::before, damit er im Kontrastmodus
 * bleibt); die Zahl dahinter in `ink-2`. Reicht der Platz nicht, brechen die Reiter um.
 */
export function Tabs<T extends string>({
  label,
  items,
  value,
  onChange,
  idBase,
  className,
}: {
  /** Name der Reiterleiste für Screenreader. */
  label: string;
  items: readonly TabItem<T>[];
  value: T;
  onChange: (id: T) => void;
  idBase: string;
  className?: string;
}) {
  const buttons = useRef(new Map<T, HTMLButtonElement>());

  function select(index: number) {
    const item = items[(index + items.length) % items.length];
    if (!item) return;
    onChange(item.id);
    buttons.current.get(item.id)?.focus();
  }

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const target = {
      ArrowRight: index + 1,
      ArrowLeft: index - 1,
      Home: 0,
      End: items.length - 1,
    }[event.key];
    if (target === undefined) return;
    event.preventDefault();
    select(target);
  }

  return (
    <div className={cn('border-b border-line', className)}>
      {/* Nach links verschoben, damit der erste Reiter bündig mit dem Titel darüber steht */}
      <div role="tablist" aria-label={label} className="-ml-3 flex flex-wrap">
        {items.map((item, index) => {
          const selected = item.id === value;
          const ids = tabIds(idBase, item.id);
          return (
            <button
              key={item.id}
              ref={(element) => {
                if (element) buttons.current.set(item.id, element);
                else buttons.current.delete(item.id);
              }}
              type="button"
              role="tab"
              id={ids.tab}
              aria-selected={selected}
              // Es gibt nur den Bereich des gewählten Reiters (`TabPanel`); ein Verweis auf einen
              // Bereich, der nicht im Dokument steht, wäre ein ungültiges `aria-controls`
              aria-controls={selected ? ids.panel : undefined}
              tabIndex={selected ? 0 : -1}
              onClick={() => onChange(item.id)}
              onKeyDown={(event) => onKeyDown(event, index)}
              className={cn(
                'pressable relative flex min-h-11 cursor-pointer items-center gap-1.5 px-3 text-label whitespace-nowrap active:bg-surface-2',
                selected
                  ? 'font-semibold text-ink before:absolute before:inset-x-3 before:-bottom-px before:border-b-[3px] before:border-accent'
                  : 'font-medium text-ink-2 hover:text-ink',
              )}
            >
              {item.label}
              {/* Das Leerzeichen trennt Wort und Zahl im vorgelesenen Namen („Kommend 3“) */}
              {item.count !== undefined && ' '}
              {item.count !== undefined && (
                <span className="tnum font-medium text-ink-2">{item.count}</span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Bereich zu einem Reiter, benannt nach ihm. Ohne eigenen Tab-Stopp: Tab führt vom Reiter zum ersten
 * Bedienelement im Bereich (jeder Bereich hat eines: Raum, Stornieren oder „Raum suchen“);
 * Screenreader lesen den Text davor im Lesemodus.
 */
export function TabPanel({
  idBase,
  id,
  ...rest
}: { idBase: string; id: string } & HTMLAttributes<HTMLDivElement>) {
  const ids = tabIds(idBase, id);
  return <div role="tabpanel" id={ids.panel} aria-labelledby={ids.tab} {...rest} />;
}
