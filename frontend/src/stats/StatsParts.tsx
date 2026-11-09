import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Skeleton } from '@/components/ui/Skeleton';
import { ToggleButton } from '@/components/ui/ToggleButton';
import { cn } from '@/lib/cn';
import { NO_VALUE } from '@/stats/statsFormat';

/*
 * Bausteine der Statistik (INT-40): Abschnitt mit Umschalter „Diagramm | Tabelle“, Kasten, der
 * breite Inhalte in sich scrollen lässt, und die Klassen der Tabellen.
 */

export type ChartView = 'chart' | 'table';

/**
 * Kasten, der breiten Inhalt (Tabellen, die Zeitreihe am Handy) waagrecht in sich scrollen lässt,
 * statt die Seite (WCAG 1.4.10). Erst wenn er wirklich scrollt, ist er ein benannter Bereich mit
 * eigenem Tab-Stopp: Sonst erreichte ihn die Tastatur nicht (axe „scrollable-region-focusable“),
 * und ohne Überlauf wäre der Tab-Stopp leer.
 */
export function ScrollBox({
  label,
  children,
  className,
}: {
  label: string;
  children: ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [scrollable, setScrollable] = useState(false);

  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const update = () => setScrollable(element.scrollWidth > element.clientWidth + 1);
    update();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(update);
    observer.observe(element);
    for (const child of element.children) observer.observe(child);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      className={cn('overflow-x-auto overscroll-x-contain', className)}
      {...(scrollable ? { role: 'region', 'aria-label': label, tabIndex: 0 } : {})}
    >
      {children}
    </div>
  );
}

/** Platzhalter in der Höhe eines Diagramms, solange Recharts lädt: Darunter springt nichts. */
export function ChartPlaceholder({ height }: { height: number }) {
  return (
    <div style={{ height }}>
      <Skeleton className="h-full w-full" />
    </div>
  );
}

/**
 * Tabelle mit Beschriftung; scrollt in ihrem eigenen Kasten, wenn sie zu breit ist. Spalten mit
 * Namen brauchen eine Mindestbreite (`min-w-…`), sonst bricht `wrap-anywhere` sie Zeichen für
 * Zeichen um, statt den Kasten scrollen zu lassen.
 */
export function DataTable({
  caption,
  label,
  children,
  className,
}: {
  /** Beschriftung (`<caption>`, sichtbar darüber): was die Tabelle zeigt, wie sie sortiert ist. */
  caption: ReactNode;
  /** Name des Kastens, wenn er scrollt. */
  label: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-3">
      {/* Die Beschriftung steht sichtbar über dem Kasten, damit sie beim seitlichen Scrollen
          stehen bleibt; vorgelesen wird sie als `<caption>` der Tabelle (einmal, nicht doppelt) */}
      <p aria-hidden="true" className="max-w-prose text-sm text-ink-2">
        {caption}
      </p>
      <ScrollBox label={label}>
        <table className={cn('w-full border-collapse text-left text-sm', className)}>
          <caption className="sr-only">{caption}</caption>
          {children}
        </table>
      </ScrollBox>
    </div>
  );
}

/** Kopfzelle: Linie in `ink` darunter wie die Kopfzeile des Zeitplans. */
export const headCell =
  'border-b border-ink py-2 pr-4 align-bottom text-meta font-semibold text-ink-2 last:pr-0';
/** Datenzelle: Zeilen mit Haarlinien, keine Streifen. */
export const bodyCell = 'border-b border-line py-2.5 pr-4 align-top last:pr-0';
/** Zahlen rechtsbündig in tabellarischen Ziffern, damit Spalten bündig bleiben. */
export const numberCell = 'text-right tnum whitespace-nowrap';

/** „–“ für „nicht berechenbar“; vorgelesen als Wort statt als Strich. */
export function NoValue() {
  return (
    <>
      <span aria-hidden="true">{NO_VALUE}</span>
      <span className="sr-only">kein Wert</span>
    </>
  );
}

/** Text eines Werts oder `NoValue`, wenn er fehlt. */
export function Value({ text }: { text: string }) {
  return text === NO_VALUE ? <NoValue /> : <>{text}</>;
}

/**
 * Abschnitt mit Überschrift (h2) und dem Umschalter „Darstellung: Diagramm | Tabelle“ wie beim
 * Zeitplan („Zeitplan | Liste“). Die Tabelle ist die gleichwertige Alternative für Screenreader
 * und für alle, die Zahlen lieber lesen; ihre Beschriftung ist dieselbe Beschreibung, die über dem
 * Diagramm steht. Die Wahl bleibt stehen, wenn sich der Zeitraum ändert. `halfWidth`: Der Abschnitt
 * steht ab 1280 px neben einem zweiten; der Umschalter steht dort immer unter der Überschrift, damit
 * beide Spalten gleich beginnen (sonst passte er nur neben die kürzere).
 */
export function ChartSection({
  id,
  title,
  description,
  chart,
  table,
  halfWidth = false,
  className,
}: {
  id: string;
  title: string;
  description: ReactNode;
  chart: ReactNode;
  /** Die Tabelle; bekommt die Beschreibung als Beschriftung. */
  table: (caption: ReactNode) => ReactNode;
  halfWidth?: boolean;
  className?: string;
}) {
  const [view, setView] = useState<ChartView>('chart');
  return (
    <section aria-labelledby={id} className={cn('flex min-w-0 flex-col gap-4', className)}>
      <div
        className={cn(
          'flex flex-wrap items-center justify-between gap-x-6 gap-y-3',
          halfWidth && 'xl:flex-col xl:items-start',
        )}
      >
        <h2 id={id} className="schild text-2xl wrap-anywhere">
          {title}
        </h2>
        <div className="flex items-center gap-3">
          <span aria-hidden="true" className="text-sm font-medium text-ink">
            Darstellung
          </span>
          <div role="group" aria-label={`Darstellung ${title}`} className="flex gap-2">
            <ToggleButton pressed={view === 'chart'} onClick={() => setView('chart')}>
              Diagramm
            </ToggleButton>
            <ToggleButton pressed={view === 'table'} onClick={() => setView('table')}>
              Tabelle
            </ToggleButton>
          </div>
        </div>
      </div>
      {view === 'chart' ? (
        <>
          <p className="max-w-prose text-sm text-ink-2">{description}</p>
          {chart}
        </>
      ) : (
        table(description)
      )}
    </section>
  );
}
