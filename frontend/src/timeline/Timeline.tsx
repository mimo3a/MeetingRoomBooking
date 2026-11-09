import { CalendarOff } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Notice } from '@/components/ui/Notice';
import { ToggleButton } from '@/components/ui/ToggleButton';
import { buildTimeline, type SlotSelection, type TimelineRowInput } from '@/timeline/slots';
import { TimelineGrid, type RowKind } from '@/timeline/TimelineGrid';
import { TimelineList } from '@/timeline/TimelineList';
import { TimelineLegend } from '@/timeline/TimelineParts';

export type TimelineView = 'grid' | 'list';

export interface TimelineProps {
  /** Name des Rasters für Screenreader, z. B. „Zeitplan MCI I, Mittwoch, 14. Oktober“. */
  label: string;
  rows: TimelineRowInput[];
  now: Date;
  /** `room`: Zeilen sind Räume (Gebäudeansicht); `day`: Zeilen sind Tage (Raumansicht). */
  rowKind: RowKind;
  /** Jemand hat eine freie Zeit gewählt; die Seite öffnet damit den Buchungsdialog. */
  onSelectSlot: (selection: SlotSelection) => void;
  /** Hinweis, wenn in keiner Zeile geöffnet ist, z. B. „Am Sonntag ist MCI I geschlossen.“ */
  closedText: string;
  /** Darstellung von außen steuern; ohne Angabe merkt sich die Komponente die Wahl selbst. */
  view?: TimelineView;
  onViewChange?: (view: TimelineView) => void;
  /**
   * Frühester Beginn je Zeile nach dem Mindestvorlauf (Netzwerk-Regel, INT-29): Freie Zeit davor
   * ist „erst ab … buchbar“ statt zum Buchen angeboten. Ohne Angabe ab jetzt.
   */
  bookableFrom?: (row: TimelineRowInput) => Date;
  /** Satz dazu, ab wann und warum („Nicht im MCI-Netz: buchbar ab 11:00, 60 Minuten Vorlauf.“). */
  leadNote?: string | null;
}

/**
 * Timeline „Wann ist der Raum frei?“: Raster mit Viertelstunden in der Öffnungszeit oder, per
 * Umschalter, dieselbe Auskunft als Liste. Rechnet selbst nichts mit der API: die Zeilen kommen
 * fertig (`timeline/fromApi.ts`), die Viertelstunden aus `timeline/slots.ts`.
 */
export function Timeline({
  label,
  rows,
  now,
  rowKind,
  onSelectSlot,
  closedText,
  view: controlledView,
  onViewChange,
  bookableFrom,
  leadNote,
}: TimelineProps) {
  const model = useMemo(() => buildTimeline(rows, now, bookableFrom), [rows, now, bookableFrom]);
  const [ownView, setOwnView] = useState<TimelineView>('grid');
  const view = controlledView ?? ownView;

  function changeView(next: TimelineView) {
    setOwnView(next);
    onViewChange?.(next);
  }

  const hasClosed = Boolean(
    model?.rows.some((rowModel) => rowModel.slots.some((slot) => slot.state === 'closed')),
  );
  const hasNow = Boolean(model?.rows.some((rowModel) => rowModel.now !== null));
  const hasFree = Boolean(
    model?.rows.some((rowModel) => rowModel.slots.some((slot) => slot.state === 'free')),
  );
  const hasSoon = Boolean(model?.rows.some((rowModel) => rowModel.soon.length > 0));
  const kinds = useMemo(
    () => new Set(model?.rows.flatMap((rowModel) => rowModel.blocks.map((block) => block.kind))),
    [model],
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-x-8 gap-y-3">
        {/* Sichtbarer Name der Gruppe: auf der Raumliste steht darüber schon „Ansicht: Liste |
            Zeitplan“, hier geht es nur darum, wie der Zeitplan dargestellt wird. Bei großer Schrift
            brechen Beschriftung und Umschalter in eigene Zeilen um, statt dass die Seite seitlich
            scrollt (320 px: ab 120 %, INT-46) */}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <span aria-hidden="true" className="text-sm font-medium text-ink">
            Darstellung
          </span>
          <div role="group" aria-label="Darstellung" className="flex flex-wrap gap-2">
            <ToggleButton pressed={view === 'grid'} onClick={() => changeView('grid')}>
              Zeitplan
            </ToggleButton>
            <ToggleButton pressed={view === 'list'} onClick={() => changeView('list')}>
              Liste
            </ToggleButton>
          </div>
        </div>
        {model && view === 'grid' && (
          <TimelineLegend
            kinds={kinds}
            showFree={hasFree}
            showSoon={hasSoon}
            showNow={hasNow}
            showClosed={hasClosed}
          />
        )}
      </div>

      {/* Ab wann heute gebucht werden kann und warum (Raster und Liste), nur wenn es hier gilt */}
      {model && leadNote && <p className="tnum text-meta text-ink-2">{leadNote}</p>}

      {!model ? (
        <Notice icon={<CalendarOff className="size-4.5" />}>{closedText}</Notice>
      ) : view === 'grid' ? (
        // Neues Raster (anderes Gebäude, anderer Tag): Fokus und Scrollstand beginnen von vorn
        <TimelineGrid
          key={label}
          model={model}
          label={label}
          rowKind={rowKind}
          onSelectSlot={onSelectSlot}
        />
      ) : (
        <TimelineList model={model} rowKind={rowKind} onSelectSlot={onSelectSlot} />
      )}
    </div>
  );
}
