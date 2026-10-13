import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { dateFormat } from '@/lib/time';
import { useMinuteClock } from '@/lib/useMinuteClock';

interface PageTitleProps {
  title: string;
  /** Kleine Zeile über dem Titel: das Datum oder worum es auf der Seite geht. */
  context?: ReactNode;
  /** Rechts neben dem Titel: eine Kennzahl oder die Aktion der Seite. */
  aside?: ReactNode;
  /** Für `aria-labelledby` am umgebenden Abschnitt. */
  id?: string;
}

/**
 * Titelblock einer Seite. Ab 768 px steht die Kontextzeile über einer großen Überschrift in der
 * Schildstimme, rechts daneben die Randspalte. Darunter zeigt der Header des Layouts den Titel:
 * die Überschrift bleibt für Screenreader und Gliederung im Dokument, sichtbar sind nur
 * Kontextzeile und Randspalte.
 */
export function PageTitle({ title, context, aside, id }: PageTitleProps) {
  const hasContent = Boolean(context) || Boolean(aside);

  return (
    <div
      className={cn(
        'flex flex-wrap items-end justify-between gap-x-10 gap-y-4 md:pt-7 md:pb-5 lg:pt-10 lg:pb-7',
        // Am Handy ohne Kontext und Randspalte unsichtbar: dann auch kein Abstand
        hasContent && 'pb-4',
      )}
    >
      {/* Abstand über `gap` statt Außenabstand an der Überschrift: `md:not-sr-only` setzt margin auf 0 */}
      <div className="flex min-w-0 flex-col md:gap-2 lg:gap-1.5">
        {context && <p className="text-label text-ink-2">{context}</p>}
        {/* Im Kontrastmodus hinterlegt der Browser Text deckend: bei Zeilenhöhe 1 läge die
            Hinterlegung der Überschrift über den Unterlängen der Kontextzeile */}
        <h1
          id={id}
          className="schild sr-only wrap-break-word md:not-sr-only md:text-5xl lg:text-display forced-colors:leading-[1.2]"
        >
          {title}
        </h1>
      </div>
      {aside && <div className="flex flex-wrap items-end gap-x-8 gap-y-3">{aside}</div>}
    </div>
  );
}

/**
 * Das heutige Datum ausgeschrieben, z. B. „Dienstag, 13. Oktober“: die Kontextzeile der Tagesseiten.
 * Läuft mit der Uhr der App mit, damit nach Mitternacht nicht das Datum von gestern stehen bleibt.
 */
export function Today() {
  const now = useMinuteClock();
  return <>{dateFormat.format(now)}</>;
}
