import { useId } from 'react';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/cn';
import { formatTime, longDay, splitRoomName, timeRange } from '@/timeline/labels';
import {
  listEntries,
  selectionForGap,
  type SlotSelection,
  type TimelineModel,
  type TimelineRowModel,
} from '@/timeline/slots';
import type { RowKind } from '@/timeline/TimelineGrid';
import { EntryStatus } from '@/timeline/TimelineParts';

function Heading({
  id,
  rowModel,
  rowKind,
}: {
  id: string;
  rowModel: TimelineRowModel;
  rowKind: RowKind;
}) {
  if (rowKind === 'room') {
    const { code, label } = splitRoomName(rowModel.row.name);
    return (
      <h3 id={id} className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
        {code && <span className="schild text-xl">{code}</span>}
        {/* Das Leerzeichen trennt Code und Name im vorgelesenen Namen */}
        {code && label && ' '}
        <span className="text-base font-medium">{label}</span>
      </h3>
    );
  }
  return (
    <h3 id={id} className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
      <span className="text-lg font-semibold">{longDay(rowModel.row.day)}</span>
      {rowModel.isToday && ' '}
      {rowModel.isToday && <span className="text-meta font-semibold text-accent">heute</span>}
    </h3>
  );
}

function RowSection({
  rowModel,
  rowKind,
  onSelectSlot,
}: {
  rowModel: TimelineRowModel;
  rowKind: RowKind;
  onSelectSlot: (selection: SlotSelection) => void;
}) {
  const headingId = useId();
  const entries = listEntries(rowModel);
  let empty: string | null = null;
  if (rowModel.open === null) empty = 'Geschlossen';
  else if (entries.length === 0) empty = 'Keine freie Zeit mehr an diesem Tag.';

  return (
    <section aria-labelledby={headingId}>
      <div className="border-b border-ink pb-2">
        <Heading id={headingId} rowModel={rowModel} rowKind={rowKind} />
      </div>
      {empty ? (
        <p className="border-b border-line py-3 text-ink-2">{empty}</p>
      ) : (
        <ul>
          {entries.map((entry) => (
            <li
              key={`${entry.kind}-${entry.from}`}
              className="flex min-h-11 flex-wrap items-center gap-x-5 gap-y-2 border-b border-line py-3"
            >
              <span
                className={cn(
                  'schild min-w-[8.5rem] text-xl',
                  entry.kind === 'past' ? 'text-ink-2' : 'text-ink',
                )}
              >
                {timeRange(entry.start, entry.end)}
              </span>
              <EntryStatus kind={entry.kind} />
              {entry.kind === 'free' && (
                <Button
                  variant="secondary"
                  className="ml-auto"
                  // Sichtbar steht „Buchen“; der Name sagt dazu, was und ab wann (WCAG 2.5.3)
                  aria-label={`Buchen ab ${formatTime(entry.start)}, ${rowModel.row.name}`}
                  onClick={() => onSelectSlot(selectionForGap(rowModel, entry.gap))}
                >
                  Buchen
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export interface TimelineListProps {
  model: TimelineModel;
  rowKind: RowKind;
  onSelectSlot: (selection: SlotSelection) => void;
}

/**
 * Gleichwertige Alternative zum Raster: je Raum oder Tag eine Überschrift, darunter Buchungen und
 * freie Zeiten als Zeilen mit Haarlinien. Jede freie Zeit hat eine eigene Schaltfläche „Buchen“
 * (44 px hoch), die dieselbe Vorauswahl auslöst wie ein Klick ins Raster. Für Screenreader und
 * sehr kleine Bildschirme.
 */
export function TimelineList({ model, rowKind, onSelectSlot }: TimelineListProps) {
  return (
    <div className="flex flex-col gap-8">
      {model.rows.map((rowModel) => (
        <RowSection
          key={rowModel.row.id}
          rowModel={rowModel}
          rowKind={rowKind}
          onSelectSlot={onSelectSlot}
        />
      ))}
    </div>
  );
}
