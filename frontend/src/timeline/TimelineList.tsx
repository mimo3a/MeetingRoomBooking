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
      <h3 id={id} className="flex min-w-0 flex-wrap items-baseline gap-x-2.5 gap-y-1">
        {code && <span className="schild min-w-0 text-xl wrap-anywhere">{code}</span>}
        {/* Das Leerzeichen trennt Code und Name im vorgelesenen Namen */}
        {code && label && ' '}
        <span className="min-w-0 text-base font-medium wrap-anywhere hyphens-auto">{label}</span>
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
  // Was das Raster nur durch fehlende freie Flächen zeigt, sagt die Liste in Worten
  let note: string | null = null;
  if (rowModel.open === null) note = 'Geschlossen';
  else if (rowModel.isPast) note = 'Dieser Tag ist vorbei.';
  // Frei wäre noch etwas, aber erst nach dem Mindestvorlauf, und dann ist zu (INT-29)
  else if (rowModel.gaps.length === 0 && rowModel.soon.length > 0) {
    note = 'Mit dem Vorlauf ist an diesem Tag nichts mehr buchbar.';
  } else if (rowModel.gaps.length === 0) note = 'Keine freie Zeit mehr an diesem Tag.';

  return (
    // Kein <section> mit Namen: bei 30 Räumen wären das 30 Landmarken; die Überschriften und die
    // benannten Listen reichen zum Springen
    <div>
      <div className="border-b border-ink pb-2">
        <Heading id={headingId} rowModel={rowModel} rowKind={rowKind} />
      </div>
      {entries.length > 0 && (
        <ul aria-labelledby={headingId}>
          {entries.map((entry) => (
            <li
              key={`${entry.kind}-${entry.from}`}
              className="flex min-h-11 flex-wrap items-center gap-x-5 gap-y-2 border-b border-line py-3"
            >
              <span
                className={cn(
                  'schild min-w-[8.5rem] text-xl',
                  entry.kind === 'past' || entry.kind === 'tooSoon' ? 'text-ink-2' : 'text-ink',
                )}
              >
                {timeRange(entry.start, entry.end)}
              </span>
              {entry.kind === 'tooSoon' ? (
                <EntryStatus kind="tooSoon" bookableFrom={entry.bookableFrom} on={entry.start} />
              ) : (
                <EntryStatus kind={entry.kind} />
              )}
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
      {note && <p className="border-b border-line py-3 text-ink-2">{note}</p>}
    </div>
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
 * (44 px hoch), die dieselbe Vorauswahl auslöst wie ein Klick ins Raster. Freie Zeit vor dem
 * frühesten Beginn (Mindestvorlauf, INT-29) steht als eigene Zeile „Erst ab 11:00 buchbar“ ohne
 * „Buchen“. Für Screenreader und sehr kleine Bildschirme.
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
