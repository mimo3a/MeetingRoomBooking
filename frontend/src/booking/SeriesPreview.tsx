import { Ban } from 'lucide-react';
import { forwardRef, useId } from 'react';
import type { BookingAlternatives } from '@/api/bookings';
import type { SeriesOccurrencePreview } from '@/api/series';
import { previewSummary, seriesDay } from '@/booking/series';
import { Button } from '@/components/ui/Button';
import { Notice } from '@/components/ui/Notice';
import { Skeleton } from '@/components/ui/Skeleton';
import { StatusGlyph } from '@/components/ui/StatusBadge';
import { loadErrorText } from '@/lib/loadError';
import { splitRoomName, timeRange } from '@/timeline/labels';

const tagList = new Intl.ListFormat('de', { style: 'long', type: 'conjunction' });

/** Status eines Termins mit Zeichen und Wort (WCAG 1.4.1): nie nur die Farbe. */
function OccurrenceStatus({ status }: { status: SeriesOccurrencePreview['status'] }) {
  if (status === 'FREE') {
    return (
      <span className="inline-flex items-center gap-1.5 text-label font-semibold text-free">
        <StatusGlyph glyph="ring" size={12} />
        Frei
      </span>
    );
  }
  if (status === 'TAKEN') {
    return (
      <span className="inline-flex items-center gap-1.5 text-label font-semibold text-occupied">
        <StatusGlyph glyph="full" size={12} />
        Belegt
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-label font-semibold text-ink-2">
      <Ban className="size-3.5 shrink-0" aria-hidden />
      Nicht möglich
    </span>
  );
}

/** Ein Vorschlag im Satz „Stattdessen frei“: Raum (fehlt bei „hier“) und der Text danach. */
interface OfferPart {
  key: string;
  roomName?: string;
  text: string;
}

/**
 * Vorschläge des Servers zu einem Termin als Satz (docs/serienbuchungen.md 6.2): „Stattdessen frei:
 * 11:00 bis 12:00 hier · I-0.15 Projektraum zur selben Zeit · I-0.20 Seminarraum (größer, ohne
 * Whiteboard)“. Nur Text, nicht wählbar: Die Vorschläge gehören nicht zur Serie; wer einen will,
 * bucht ihn einzeln. Leer ohne Vorschlag.
 */
function offerParts(alternatives: BookingAlternatives | undefined): OfferPart[] {
  if (!alternatives) return [];
  const parts: OfferPart[] = [];
  const time = alternatives.sameRoom[0];
  if (time) {
    parts.push({
      key: 'time',
      text: `${timeRange(new Date(time.start), new Date(time.end))} hier`,
    });
  }
  const other = alternatives.otherRooms[0];
  if (other) parts.push({ key: 'other', roomName: other.roomName, text: ' zur selben Zeit' });
  const larger = alternatives.largerRooms[0];
  if (larger) {
    const missing =
      larger.missingTags.length > 0 ? `, ohne ${tagList.format(larger.missingTags)}` : '';
    parts.push({ key: 'larger', roomName: larger.roomName, text: ` (größer${missing})` });
  }
  return parts;
}

/**
 * Raum im Satz: Code und Name wie überall getrennt (`splitRoomName`), der Code als eigenes Element,
 * das nicht umbricht. Sonst trennt der Browser am Bindestrich („IV-“ am Zeilenende, „0.01 Altbau
 * Salon“ in der nächsten Zeile, gemessen bei 1280 px).
 */
function RoomInSentence({ name }: { name: string }) {
  const { code, label } = splitRoomName(name);
  if (!code) return <>{name}</>;
  return (
    <>
      <span className="whitespace-nowrap">{code}</span>
      {label && ` ${label}`}
    </>
  );
}

/** Ein Termin: Tag und Zeit, Status, darunter bei belegt und nicht möglich Grund und Vorschläge. */
function OccurrenceRow({ occurrence, now }: { occurrence: SeriesOccurrencePreview; now: Date }) {
  const start = new Date(occurrence.start);
  const end = new Date(occurrence.end);
  const offer = offerParts(occurrence.alternatives);
  return (
    <li className="flex flex-col gap-1 border-t border-line py-2.5 wrap-anywhere">
      {/* Am Handy Tag und Zeit in einer Zeile, der Status darunter; ab 640 px alles in einer Zeile */}
      <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
        <p className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
          <span className="tnum text-label font-medium">{seriesDay(start, now)}</span>{' '}
          <span className="schild text-lg">{timeRange(start, end)}</span>
        </p>
        <OccurrenceStatus status={occurrence.status} />
      </div>
      {occurrence.status !== 'FREE' && occurrence.message && (
        <p className="tnum text-meta text-ink-2">{occurrence.message}</p>
      )}
      {offer.length > 0 && (
        <p className="tnum text-meta text-ink-2">
          Stattdessen frei:{' '}
          {offer.map((part, index) => (
            <span key={part.key}>
              {index > 0 && ' · '}
              <bdi>
                {part.roomName && <RoomInSentence name={part.roomName} />}
                {part.text}
              </bdi>
            </span>
          ))}
        </p>
      )}
    </li>
  );
}

/** Wie weit die Vorschau ist: lädt (auch beim Entprellen), Fehler oder fertig. */
export type SeriesPreviewState =
  | { kind: 'loading' }
  | { kind: 'error'; error: unknown }
  | { kind: 'ready'; occurrences: SeriesOccurrencePreview[] };

/**
 * Terminliste einer Serie im Buchungsdialog (INT-94, docs/serienbuchungen.md 6.2): Überschrift
 * „Termine“ (`h3`, per Skript fokussierbar: nach einer 409 springt der Fokus hierher), ein Satz mit
 * den Zahlen und eine geordnete Liste, je Termin Tag, Zeit und Status mit Zeichen und Wort, darunter
 * Grund und Vorschläge des Servers als Text. Kein eigener Scrollbereich: das Sheet scrollt als
 * Ganzes. Vorgelesen wird die Liste in Lesereihenfolge; die Zahlen (und einen Fehler) sagt die
 * Live-Region des Formulars einmal je neuem Ergebnis. „Erneut prüfen“ setzt den Fokus vorher auf die
 * Überschrift, weil der Hinweis beim neuen Versuch verschwindet.
 */
export const SeriesPreview = forwardRef<
  HTMLHeadingElement,
  { state: SeriesPreviewState; now: Date; onRetry: () => void }
>(function SeriesPreview({ state, now, onRetry }, ref) {
  const headingId = useId();
  return (
    <section
      aria-labelledby={headingId}
      aria-busy={state.kind === 'loading' || undefined}
      className="flex flex-col gap-2"
    >
      <h3 id={headingId} ref={ref} tabIndex={-1} className="schild text-xl">
        Termine
      </h3>
      {state.kind === 'loading' && (
        <>
          <p className="text-meta text-ink-2">Termine werden geprüft</p>
          <ul aria-hidden="true">
            {Array.from({ length: 3 }, (_, index) => (
              <li key={index} className="flex gap-3 border-t border-line py-3">
                <Skeleton className="h-5 w-24" />
                <Skeleton className="h-5 w-32" />
              </li>
            ))}
          </ul>
        </>
      )}
      {/* Ohne Rolle: Den Fehler sagt die eine höfliche Live-Region des Formulars, einmal */}
      {state.kind === 'error' && (
        <Notice variant="danger">
          Die Termine lassen sich gerade nicht prüfen. {loadErrorText(state.error)}{' '}
          <Button variant="secondary" size="sm" className="mt-2" onClick={onRetry}>
            Erneut prüfen
          </Button>
        </Notice>
      )}
      {state.kind === 'ready' && (
        <>
          <p className="text-label text-ink">{previewSummary(state.occurrences)}</p>
          <ol aria-labelledby={headingId} className="border-b border-line">
            {state.occurrences.map((occurrence) => (
              <OccurrenceRow key={occurrence.number} occurrence={occurrence} now={now} />
            ))}
          </ol>
        </>
      )}
    </section>
  );
});
